// Claude.ts - the line between the project open and the connector of Claude (Connector/README.md):
// sends the text as it is written, receives what Claude changes, and opens again after a cut
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { forgottenCode, longestText, type PageMessage, type RoomMessage } from '../Connector/Protocol'

/** Where the line is: off, being opened, open, or open with a text too long to be sent. */
export type LinkState = 'off' | 'opening' | 'open' | 'tooLong'

/** What the line needs of the page. */
export interface ClaudePage {
    /** The text of the project as it is now. */
    readonly text: string
    /**
     * Puts the text received in the place of the one shown.
     *
     * @param text - The text as it is in the connector.
     * @param isClash - Whether changes of this page, not sent yet, are replaced by it.
     */
    receive(text: string, isClash: boolean): void
    /** Shows where the line is. */
    showState(state: LinkState): void
}

/** The connector, or the one run on this computer when VITE_CONNECTOR gives its address. */
const connector = (import.meta.env.VITE_CONNECTOR as string | undefined) ?? 'https://ordito-claude.aggiolabs.app'

/** What is kept on the device: the key, the last version seen, and whether changes wait to be sent. */
const stored = { key: 'ordito.claude.key', version: 'ordito.claude.version', waiting: 'ordito.claude.waiting' }

/** How long to wait, in milliseconds: before sending, between two calls, for an answer, to open again. */
const delays = { send: 400, call: 25_000, answer: 4_000, retry: 1_000, longestRetry: 30_000 }

/** The line to the connector of Claude, for the project open in this page. */
export class ClaudeLink {
    private readonly page: ClaudePage
    private socket: WebSocket | undefined
    private retries = 0
    /** Whether a change was sent and has no answer yet: one goes at a time. */
    private isSending = false
    /** The text the connector is known to have. */
    private known: string | undefined
    private sendTimer: number | undefined
    private retryTimer: number | undefined
    private answerTimer: number | undefined

    /** @param page - The page that shows the project. */
    constructor(page: ClaudePage) {
        this.page = page
        window.setInterval(() => this.call(), delays.call)
        // A tablet cuts the line of a page it hides, without always saying so.
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.wake()
            }
        })
        window.addEventListener('online', () => this.wake())
    }

    /** Whether the project is connected to Claude, even while the line is cut. */
    get isOn(): boolean {
        return localStorage.getItem(stored.key) !== null
    }

    /** The address to give to Claude, or an empty text while the project is not connected. */
    get address(): string {
        const key = localStorage.getItem(stored.key)
        return key ? `${connector}/${key}/mcp` : ''
    }

    /** Opens the line of a project connected before; does nothing for another. */
    resume(): void {
        if (this.isOn) {
            this.open()
        }
    }

    /** Connects the project, with a new key. */
    turnOn(): void {
        localStorage.setItem(stored.key, newKey())
        localStorage.removeItem(stored.version)
        localStorage.setItem(stored.waiting, 'yes')
        this.open()
    }

    /** Disconnects the project: the connector forgets it, and its address answers no more. */
    turnOff(): void {
        this.send({ type: 'forget' })
        this.stop()
    }

    /** Sends the text a moment after it changes. */
    changed(): void {
        if (!this.isOn || this.page.text === this.known) {
            return
        }
        localStorage.setItem(stored.waiting, 'yes')
        window.clearTimeout(this.sendTimer)
        this.sendTimer = window.setTimeout(() => this.sendText(), delays.send)
    }

    // Opens the WebSocket of the project.
    private open(): void {
        this.close()
        const key = localStorage.getItem(stored.key)
        if (!key) {
            return
        }
        this.page.showState('opening')
        const socket = new WebSocket(`${connector.replace(/^http/, 'ws')}/${key}/live`)
        this.socket = socket
        socket.addEventListener('message', (event) => {
            if (this.socket !== socket) {
                return
            }
            window.clearTimeout(this.answerTimer)
            this.answerTimer = undefined
            if (event.data !== 'pong') {
                this.receive(JSON.parse(event.data as string) as RoomMessage)
            }
        })
        socket.addEventListener('close', (event) => {
            if (this.socket !== socket) {
                return
            }
            if (event.code === forgottenCode) {
                // Another page disconnected the project.
                this.stop()
                return
            }
            this.close()
            this.page.showState('opening')
            const wait = Math.min(delays.retry * 2 ** this.retries, delays.longestRetry)
            this.retries++
            this.retryTimer = window.setTimeout(() => this.open(), wait)
        })
    }

    // Leaves the WebSocket and what waits on it.
    private close(): void {
        for (const timer of [this.sendTimer, this.retryTimer, this.answerTimer]) {
            window.clearTimeout(timer)
        }
        this.answerTimer = undefined
        this.isSending = false
        const socket = this.socket
        this.socket = undefined
        socket?.close()
    }

    // Forgets the key on this device.
    private stop(): void {
        this.close()
        this.known = undefined
        for (const name of Object.values(stored)) {
            localStorage.removeItem(name)
        }
        this.page.showState('off')
    }

    // Sees at once if the line still stands, and opens it again otherwise.
    private wake(): void {
        if (!this.isOn) {
            return
        }
        this.retries = 0
        if (this.socket?.readyState === WebSocket.OPEN) {
            this.call()
        } else {
            this.open()
        }
    }

    // Asks the connector for an answer; without one, the line is cut and is opened again.
    private call(): void {
        if (this.socket?.readyState !== WebSocket.OPEN || this.answerTimer !== undefined) {
            return
        }
        this.socket.send('ping')
        this.answerTimer = window.setTimeout(() => this.open(), delays.answer)
    }

    // Follows a message of the connector.
    private receive(message: RoomMessage): void {
        this.retries = 0
        switch (message.type) {
            case 'project':
                this.page.showState('open')
                if (message.version > 0) {
                    this.take(message.version, message.text)
                } else {
                    // The connector has nothing yet, or forgot a project left for long.
                    this.keepVersion(0)
                    localStorage.setItem(stored.waiting, 'yes')
                }
                this.sendText()
                break
            case 'accepted':
                this.isSending = false
                this.page.showState('open')
                this.keepVersion(message.version)
                if (this.page.text === this.known) {
                    localStorage.removeItem(stored.waiting)
                } else {
                    this.sendText()
                }
                break
            case 'refused':
                this.isSending = false
                this.take(message.version, message.text)
                this.sendText()
                break
            case 'tooLong':
                this.isSending = false
                this.known = undefined
                this.page.showState('tooLong')
                break
        }
    }

    // Takes a version of the connector, unless this page has it already.
    private take(version: number, text: string): void {
        const isWaiting = localStorage.getItem(stored.waiting) !== null
        if (version === Number(localStorage.getItem(stored.version))) {
            // Nothing changed there; what was written here since is sent.
            this.known = text
            return
        }
        const isClash = isWaiting && this.page.text !== text && this.page.text !== this.known
        this.keepVersion(version)
        this.known = text
        if (this.page.text !== text) {
            this.page.receive(text, isClash)
            // The editor writes the ends of lines its own way: that is no change to send.
            this.known = this.page.text
        }
        localStorage.removeItem(stored.waiting)
    }

    // Sends the text of the page when the connector does not have it.
    private sendText(): void {
        const text = this.page.text
        if (this.isSending || this.socket?.readyState !== WebSocket.OPEN) {
            return
        }
        if (localStorage.getItem(stored.waiting) === null) {
            return
        }
        if (text.length > longestText) {
            this.page.showState('tooLong')
            return
        }
        this.isSending = true
        this.known = text
        this.send({ type: 'change', base: Number(localStorage.getItem(stored.version)), text })
    }

    // Sends a message, when the line is open.
    private send(message: PageMessage): void {
        if (this.socket?.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify(message))
        }
    }

    // Keeps the last version seen on the device.
    private keepVersion(version: number): void {
        localStorage.setItem(stored.version, String(version))
    }
}

// Makes a key of 32 characters of base 32, by chance.
function newKey(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    return Array.from(bytes, (byte) => 'abcdefghijklmnopqrstuvwxyz234567'[byte % 32]).join('')
}
