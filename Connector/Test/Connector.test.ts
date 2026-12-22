// Connector.test.ts - tries the connector as it runs on Cloudflare: starts it on this computer with
// wrangler, opens a project as the page of Ordito does, and changes it as Claude does
// (npm run connector:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { WebSocket } from 'undici'
import { unstable_startWorker } from 'wrangler'
import { forgottenCode, type RoomMessage } from '../Protocol.ts'

const origin = 'https://ordito.aggiolabs.app'
const example = await readFile(new URL('../../Language/Examples/SmallHouse.fr.vbm', import.meta.url), 'utf8')

let worker: Awaited<ReturnType<typeof unstable_startWorker>>
let address: string
let storage: string

before(async () => {
    storage = await mkdtemp(join(tmpdir(), 'ordito-connector-'))
    worker = await unstable_startWorker({
        config: new URL('../wrangler.jsonc', import.meta.url).pathname,
        dev: { server: { port: 0 }, inspector: false, persist: storage, logLevel: 'error' },
    })
    address = (await worker.url).origin
})

after(async () => {
    await worker.dispose()
    await rm(storage, { recursive: true, force: true })
})

/** A page of Ordito: its WebSocket, and the messages received and not read yet. */
class Page {
    private readonly received: RoomMessage[] = []
    private waiting: ((message: RoomMessage) => void) | undefined

    private readonly socket: WebSocket

    private constructor(socket: WebSocket) {
        this.socket = socket
        socket.addEventListener('message', (event) => {
            const message = JSON.parse(String(event.data)) as RoomMessage
            if (this.waiting) {
                this.waiting(message)
                this.waiting = undefined
            } else {
                this.received.push(message)
            }
        })
    }

    /** Opens the project of a key. */
    static async open(key: string): Promise<Page> {
        const socket = new WebSocket(`${address.replace('http', 'ws')}/${key}/live`, { headers: { origin } })
        const page = new Page(socket)
        await new Promise((resolve, reject) => {
            socket.addEventListener('open', resolve)
            socket.addEventListener('error', () => reject(new Error('The WebSocket did not open')))
        })
        return page
    }

    /** Gives the next message of the connector. */
    next(): Promise<RoomMessage> {
        const message = this.received.shift()
        return message ? Promise.resolve(message) : new Promise((resolve) => (this.waiting = resolve))
    }

    /** Sends the text of the page. */
    change(base: number, text: string): void {
        this.socket.send(JSON.stringify({ type: 'change', base, text }))
    }

    /** Disconnects the project. */
    forget(): void {
        this.socket.send(JSON.stringify({ type: 'forget' }))
    }

    /** Waits for the connector to close the page, and gives its code. */
    closed(): Promise<number> {
        return new Promise((resolve) => this.socket.addEventListener('close', (event) => resolve(event.code)))
    }

    /** Closes the page. */
    close(): void {
        this.socket.close()
    }
}

// A new key, of its own project.
function newKey(): string {
    return Array.from({ length: 32 }, () => 'abcdefghijklmnopqrstuvwxyz234567'[randomInt(32)]).join('')
}

// Connects to a project as Claude does.
async function claude(key: string): Promise<Client> {
    const client = new Client({ name: 'test', version: '1' })
    await client.connect(new StreamableHTTPClientTransport(new URL(`${address}/${key}/mcp`)))
    return client
}

// Calls a tool, and gives its text and whether it refused.
async function call(client: Client, name: string, input: object = {}): Promise<{ text: string; refused: boolean }> {
    const result = await client.callTool({ name, arguments: { ...input } })
    const [content] = result.content as { text: string }[]
    return { text: content.text, refused: result.isError === true }
}

// Opens a page and gives the example to the connector.
async function openExample(key: string): Promise<Page> {
    const page = await Page.open(key)
    assert.deepEqual(await page.next(), { type: 'project', version: 0, text: '', writer: 'page' })
    page.change(0, example)
    assert.deepEqual(await page.next(), { type: 'accepted', version: 1 })
    return page
}

void test('Claude reads the project, and its change reaches the page', async () => {
    const key = newKey()
    const page = await openExample(key)
    const client = await claude(key)

    const read = await call(client, 'read_project')
    assert.match(read.text, /Version 1\. Ordito shows it now\. No problem found\./)
    assert.ok(read.text.includes(example))

    const edit = { old_text: 'F-101 en F1, centrée à 5750', new_text: 'F-101 en F1, centrée à 5000' }
    const changed = await call(client, 'edit_project', { edits: [edit] })
    assert.match(changed.text, /Version 2\. .*No problem found/)
    const message = await page.next()
    assert.ok(message.type === 'project' && message.writer === 'claude' && message.version === 2)
    assert.equal(message.text, example.replace('centrée à 5750', 'centrée à 5000'))

    assert.equal((await call(client, 'undo_last_change')).refused, false)
    const undone = await page.next()
    assert.ok(undone.type === 'project' && undone.text === example)
    page.close()
})

void test('A change that makes a problem says where', async () => {
    const key = newKey()
    const page = await openExample(key)
    const edits = [{ old_text: 'F-101 en F1, centrée à 5750', new_text: 'F-101 en F1, centrée à 9900' }]
    const { text } = await call(await claude(key), 'edit_project', { edits })
    assert.match(text, /line \d+: openingOutside \(F-101, sud\): fenêtre F-101/)
    page.close()
})

void test('A lintel has its height, and one that does not fit is said', async () => {
    const key = newKey()
    const page = await openExample(key)
    const client = await claude(key)
    const change = (from: string, to: string): Promise<{ text: string }> =>
        call(client, 'edit_project', { edits: [{ old_text: from, new_text: to }] })
    const fits = await change('centrée à 5750', 'centrée à 5750, linteau 286, montants doublés')
    assert.match(fits.text, /No problem found/)
    const high = await change('linteau 286', 'linteau 600')
    assert.match(high.text, /line \d+: lintelTooHigh \(F-101, sud\)/)
    page.close()
})

void test('An edit that is not found, or found twice, changes nothing', async () => {
    const key = newKey()
    const page = await openExample(key)
    const client = await claude(key)
    const good = { old_text: 'centrée à 5750', new_text: 'centrée à 5000' }
    const missing = await call(client, 'edit_project', { edits: [good, { old_text: 'mur lune', new_text: '' }] })
    assert.ok(missing.refused && missing.text.includes('edit 2 is not in the text'))
    const twice = await call(client, 'edit_project', { edits: [{ old_text: 'en M1', new_text: 'en M2' }] })
    assert.ok(twice.refused && twice.text.includes('4 times'))
    assert.match((await call(client, 'read_project')).text, /Version 1\./)
    page.close()
})

void test('A change made from an older version is refused, on either side', async () => {
    const key = newKey()
    const page = await openExample(key)
    const client = await claude(key)
    page.change(1, `${example}# Un\n`)
    assert.deepEqual(await page.next(), { type: 'accepted', version: 2 })
    assert.ok((await call(client, 'replace_project', { version: 1, text: '# Deux' })).refused)
    assert.ok((await call(client, 'undo_last_change')).refused)
    page.change(1, '# Trois')
    const refused = await page.next()
    assert.ok(refused.type === 'refused' && refused.version === 2 && refused.text === `${example}# Un\n`)
    page.close()
})

void test('Claude can change the project while Ordito is closed, and the page finds it again', async () => {
    const key = newKey()
    const first = await openExample(key)
    first.close()
    const client = await claude(key)
    await call(client, 'replace_project', { version: 1, text: 'projet (Vide), en français\n' })
    const again = await Page.open(key)
    const message = await again.next()
    assert.ok(message.type === 'project' && message.version === 2 && message.text === 'projet (Vide), en français\n')
    again.close()
})

void test('A project disconnected is deleted, and its pages are told', async () => {
    const key = newKey()
    const page = await openExample(key)
    const other = await Page.open(key)
    const closed = other.closed()
    page.forget()
    assert.equal(await closed, forgottenCode)
    assert.ok((await call(await claude(key), 'read_project')).refused)
})

void test('Two projects never meet, and one never opened asks for Ordito', async () => {
    const page = await openExample(newKey())
    const other = await call(await claude(newKey()), 'read_project')
    assert.ok(other.refused && other.text.includes('open Ordito'))
    page.close()
})

void test('The guide of the language is given in both languages', async () => {
    const client = await claude(newKey())
    assert.match((await call(client, 'read_language_guide', { language: 'fr' })).text, /Petite maison/)
    assert.match((await call(client, 'read_language_guide', { language: 'en' })).text, /Small house/)
})

void test('A wrong address and another page are turned away', async () => {
    assert.equal((await fetch(`${address}/short/mcp`)).status, 404)
    assert.equal((await fetch(`${address}/${newKey()}/other`)).status, 404)
    assert.equal((await fetch(`${address}/${newKey()}/live`)).status, 426)
    const socket = new WebSocket(`${address.replace('http', 'ws')}/${newKey()}/live`, {
        headers: { origin: 'https://example.com' },
    })
    await new Promise((resolve) => socket.addEventListener('error', resolve))
    assert.notEqual(socket.readyState, WebSocket.OPEN)
})
