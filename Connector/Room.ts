// Room.ts - the room of a project: keeps its text, sends each change to the pages of Ordito that
// show it, and answers the tools of Claude
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { DurableObject } from 'cloudflare:workers'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { forgottenCode, longestText, type PageMessage, type RoomMessage, type Writer } from './Protocol'
import { toolsOf, type Project } from './Tools'

/** What the Worker is given by its settings (wrangler.jsonc). */
export interface Env {
    ROOMS: DurableObjectNamespace<Room>
    /** The pages that may open a project, parted by spaces. */
    ORIGINS: string
}

/** The text of a project and its version, as it is stored. */
interface Stored {
    version: number
    text: string
    writer: Writer
}

/** A project nobody opened for this long is deleted, in milliseconds (90 days). */
const forgottenAfter = 90 * 24 * 60 * 60 * 1000

/** The room of one project, found by its key. */
export class Room extends DurableObject<Env> implements Project {
    private stored: Stored = { version: 0, text: '', writer: 'page' }

    /** Reads the text kept before the first request is answered. */
    constructor(context: DurableObjectState, env: Env) {
        super(context, env)
        void context.blockConcurrencyWhile(async () => {
            this.stored = (await context.storage.get<Stored>('project')) ?? this.stored
        })
        // Answers the page that asks if the line is alive, without waking the room.
        context.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    }

    /** The version of the text, 0 while no page has opened the project. */
    get version(): number {
        return this.stored.version
    }

    /** The text of the project. */
    get text(): string {
        return this.stored.text
    }

    /** Whether a page of Ordito shows the project now. */
    get shown(): boolean {
        return this.ctx.getWebSockets().length > 0
    }

    /** Opens the WebSocket of a page (/live), or answers a request of Claude (/mcp). */
    async fetch(request: Request): Promise<Response> {
        if (new URL(request.url).pathname.endsWith('/live')) {
            return this.open()
        }
        // Each request stands alone: nothing is kept of the conversation, only the project.
        const transport = new WebStandardStreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
        })
        await toolsOf(this).connect(transport)
        return transport.handleRequest(request)
    }

    /** Keeps a new text written by Claude, and shows it in the pages open. */
    async write(text: string): Promise<void> {
        const before = this.stored.text
        await this.keep(text, 'claude')
        await this.ctx.storage.put('before', before)
        this.tell(this.project())
    }

    /** Takes back the last change of Claude; false when there is none, or the text changed since. */
    async undo(): Promise<boolean> {
        const before = await this.ctx.storage.get<string>('before')
        if (before === undefined || this.stored.writer !== 'claude') {
            return false
        }
        await this.keep(before, 'claude')
        await this.ctx.storage.delete('before')
        this.tell(this.project())
        return true
    }

    /** Receives a message of a page; a change is kept when it was made from the text as it is now. */
    async webSocketMessage(page: WebSocket, data: string | ArrayBuffer): Promise<void> {
        const message = messageOf(data)
        if (!message) {
            page.close(1003, 'Unknown message')
            return
        }
        if (message.type === 'forget') {
            await this.forget()
            return
        }
        if (message.text.length > longestText) {
            send(page, { type: 'tooLong', limit: longestText })
            return
        }
        if (message.base !== this.stored.version) {
            send(page, { ...this.project(), type: 'refused' })
            return
        }
        await this.keep(message.text, 'page')
        send(page, { type: 'accepted', version: this.stored.version })
        this.tell(this.project(), page)
    }

    /** Forgets the project once nobody opened it for a long time. */
    async alarm(): Promise<void> {
        if (this.shown) {
            await this.ctx.storage.setAlarm(Date.now() + forgottenAfter)
            return
        }
        await this.forget()
    }

    // Deletes the project, and tells the pages open that it is disconnected.
    private async forget(): Promise<void> {
        this.stored = { version: 0, text: '', writer: 'page' }
        await this.ctx.storage.deleteAlarm()
        await this.ctx.storage.deleteAll()
        for (const page of this.ctx.getWebSockets()) {
            page.close(forgottenCode, 'Disconnected')
        }
    }

    // Opens the WebSocket of a page and gives it the text as it is now.
    private async open(): Promise<Response> {
        const [theirs, ours] = Object.values(new WebSocketPair())
        this.ctx.acceptWebSocket(ours)
        send(ours, this.project())
        if (this.stored.version > 0) {
            await this.ctx.storage.setAlarm(Date.now() + forgottenAfter)
        }
        return new Response(null, { status: 101, webSocket: theirs })
    }

    // Stores a new version of the text.
    private async keep(text: string, writer: Writer): Promise<void> {
        this.stored = { version: this.stored.version + 1, text, writer }
        await this.ctx.storage.put('project', this.stored)
        await this.ctx.storage.setAlarm(Date.now() + forgottenAfter)
    }

    // The message that gives the text as it is now.
    private project(): RoomMessage & { type: 'project' } {
        return { type: 'project', ...this.stored }
    }

    // Sends a message to every page open, but the one it comes from.
    private tell(message: RoomMessage, but?: WebSocket): void {
        for (const page of this.ctx.getWebSockets()) {
            if (page !== but) {
                send(page, message)
            }
        }
    }
}

// Sends a message to a page; one that is closing needs none.
function send(page: WebSocket, message: RoomMessage): void {
    if (page.readyState === WebSocket.READY_STATE_OPEN) {
        page.send(JSON.stringify(message))
    }
}

// Reads a message of a page, or gives undefined when it is not one of its messages.
function messageOf(data: string | ArrayBuffer): PageMessage | undefined {
    if (typeof data !== 'string') {
        return undefined
    }
    let value: unknown
    try {
        value = JSON.parse(data)
    } catch (error) {
        if (error instanceof SyntaxError) {
            return undefined
        }
        throw error
    }
    const message = value as { type?: unknown; base?: unknown; text?: unknown } | null
    if (message?.type === 'forget') {
        return { type: 'forget' }
    }
    return message?.type === 'change' && typeof message.base === 'number' && typeof message.text === 'string'
        ? { type: 'change', base: message.base, text: message.text }
        : undefined
}
