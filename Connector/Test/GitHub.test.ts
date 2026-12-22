// GitHub.test.ts - tries the sign-in with GitHub as it runs on Cloudflare: starts the connector on
// this computer with wrangler, beside a small server that answers as GitHub does
// (npm run connector:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, beforeEach, test } from 'node:test'
import { unstable_startWorker } from 'wrangler'

const origin = 'https://ordito.aggiolabs.app'

let worker: Awaited<ReturnType<typeof unstable_startWorker>>
let address: string
let github: Server

/** What the false GitHub was asked, and what it answers to a demand of a token. */
let asked: { method?: string; path?: string; body: string }[] = []
let answer: { status: number; body: object } = { status: 200, body: {} }

/** A token as GitHub gives it. */
const given = {
    access_token: 'ghu_first',
    expires_in: 28_800,
    refresh_token: 'ghr_first',
    refresh_token_expires_in: 15_897_600,
}

before(async () => {
    github = createServer((request, response) => {
        let body = ''
        request.on('data', (part: Buffer) => (body += part.toString()))
        request.on('end', () => {
            asked.push({ method: request.method, path: request.url, body })
            response.writeHead(answer.status, { 'Content-Type': 'application/json' })
            response.end(JSON.stringify(answer.body))
        })
    })
    await new Promise<void>((resolve) => github.listen(0, '127.0.0.1', resolve))
    const site = `http://127.0.0.1:${(github.address() as AddressInfo).port}`
    worker = await unstable_startWorker({
        config: new URL('../wrangler.jsonc', import.meta.url).pathname,
        bindings: {
            GITHUB_SITE: { type: 'plain_text', value: site },
            GITHUB_API: { type: 'plain_text', value: site },
            GITHUB_CLIENT_ID: { type: 'plain_text', value: 'Iv1.test' },
            GITHUB_CLIENT_SECRET: { type: 'plain_text', value: 'secret' },
        },
        dev: { server: { port: 0 }, inspector: false, persist: false, logLevel: 'error' },
    })
    address = (await worker.url).origin
})

after(async () => {
    await worker.dispose()
    github.close()
})

beforeEach(() => {
    asked = []
    answer = { status: 200, body: given }
})

// Asks the connector, without following where it leads.
function ask(path: string, kept = '', method = 'GET', from = origin): Promise<Response> {
    const headers: Record<string, string> = { Cookie: kept }
    if (method === 'POST') {
        headers.Origin = from
    }
    return fetch(`${address}/github/${path}`, { method, headers, redirect: 'manual' })
}

// Gives the cookies an answer keeps, as a browser sends them back.
function keptBy(response: Response): string {
    return response.headers
        .getSetCookie()
        .filter((line) => !line.includes('Max-Age=0'))
        .map((line) => line.split(';')[0])
        .join('; ')
}

void test('The sign-in goes to GitHub and comes back with a token that no page can read', async () => {
    const start = await ask('connect')
    assert.equal(start.status, 302)
    const asking = new URL(start.headers.get('Location') ?? '')
    assert.equal(asking.pathname, '/login/oauth/authorize')
    assert.equal(asking.searchParams.get('client_id'), 'Iv1.test')

    const state = asking.searchParams.get('state') ?? ''
    const end = await ask(`callback?code=abc&state=${state}`, keptBy(start))
    assert.equal(end.headers.get('Location'), `${origin}/?github=connected`)
    for (const line of end.headers.getSetCookie()) {
        assert.match(line, /; HttpOnly; Secure; SameSite=/)
    }

    const sent = new URLSearchParams(asked[0].body)
    assert.equal(sent.get('code'), 'abc')
    assert.equal(sent.get('client_secret'), 'secret')
    assert.equal(sent.get('redirect_uri'), asking.searchParams.get('redirect_uri'))
    const digest = createHash('sha256')
        .update(sent.get('code_verifier') ?? '')
        .digest('base64url')
    assert.equal(digest, asking.searchParams.get('code_challenge'))

    const token = await ask('token', keptBy(end), 'POST')
    assert.equal(token.headers.get('Access-Control-Allow-Origin'), origin)
    assert.equal(token.headers.get('Access-Control-Allow-Credentials'), 'true')
    assert.deepEqual(await token.json(), { token: 'ghu_first' })
    assert.equal(asked.length, 1)
})

void test('The sign-in comes back to the preview it started from, and to no other site', async () => {
    const ends = async (from: string): Promise<string | null> => {
        const start = await ask(`connect?from=${encodeURIComponent(from)}`)
        const state = new URL(start.headers.get('Location') ?? '').searchParams.get('state') ?? ''
        return (await ask(`callback?code=abc&state=${state}`, keptBy(start))).headers.get('Location')
    }
    const preview = 'https://ordito-dev.aggiolabs.app'
    assert.equal(await ends(`${preview}/pr-12/`), `${preview}/pr-12/?github=connected`)
    assert.equal(await ends('https://example.com/'), `${origin}/?github=connected`)
    assert.equal(await ends(`${preview}.example.com/`), `${origin}/?github=connected`)
    assert.equal(await ends('nothing'), `${origin}/?github=connected`)
    const token = await ask('token', '__Host-github-access=ghu_first', 'POST', preview)
    assert.equal(token.headers.get('Access-Control-Allow-Origin'), preview)
})

void test('A way back that was not started here is refused, and asks GitHub nothing', async () => {
    const start = await ask('connect')
    const end = await ask('callback?code=abc&state=other', keptBy(start))
    assert.equal(end.headers.get('Location'), `${origin}/?github=failed`)
    assert.equal(keptBy(end), '')
    const alone = await ask('callback?code=abc&state=')
    assert.equal(alone.headers.get('Location'), `${origin}/?github=failed`)
    const no = await ask('callback?error=access_denied')
    assert.equal(no.headers.get('Location'), `${origin}/?github=refused`)
    assert.equal(asked.length, 0)
})

void test('A token that is over is renewed, and one that cannot be is forgotten', async () => {
    const refresh = '__Host-github-refresh=ghr_first'
    answer.body = { ...given, access_token: 'ghu_second', refresh_token: 'ghr_second' }
    const renewed = await ask('token', refresh, 'POST')
    assert.deepEqual(await renewed.json(), { token: 'ghu_second' })
    assert.match(keptBy(renewed), /ghr_second/)
    assert.equal(new URLSearchParams(asked[0].body).get('refresh_token'), 'ghr_first')

    const forced = await ask('token?renew', `__Host-github-access=ghu_old; ${refresh}`, 'POST')
    assert.deepEqual(await forced.json(), { token: 'ghu_second' })

    answer = { status: 503, body: {} }
    const silent = await ask('token', refresh, 'POST')
    assert.equal(silent.status, 502)
    assert.deepEqual(silent.headers.getSetCookie(), [])

    answer = { status: 200, body: { error: 'bad_refresh_token' } }
    const over = await ask('token', refresh, 'POST')
    assert.equal(over.status, 401)
    assert.match(over.headers.getSetCookie().join(), /github-refresh=;.*Max-Age=0/)
})

void test('Leaving ends the token at GitHub and forgets it', async () => {
    const left = await ask('leave', '__Host-github-access=ghu_first', 'POST')
    assert.equal(left.status, 204)
    assert.equal(left.headers.getSetCookie().length, 2)
    assert.equal(keptBy(left), '')
    assert.deepEqual(asked[0], {
        method: 'DELETE',
        path: '/applications/Iv1.test/token',
        body: '{"access_token":"ghu_first"}',
    })
})

void test('Another page gets no token', async () => {
    const kept = '__Host-github-access=ghu_first'
    assert.equal((await ask('token', kept, 'POST', 'https://example.com')).status, 403)
    assert.equal((await ask('leave', kept, 'POST', 'https://example.com')).status, 403)
    assert.equal((await ask('token', kept)).status, 404)
    assert.equal((await ask('other')).status, 404)
})
