// GitHub.ts - the sign-in with GitHub of the home page of Ordito: exchanges the code of GitHub for a
// token with the secret of the GitHub App, and keeps the token in cookies that no page can read
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** What the sign-in is given by the settings of the Worker (wrangler.jsonc) and its secrets. */
export interface GitHubEnv {
    /** The pages that may ask for the token, parted by spaces; the first one is where a sign-in ends by default. */
    ORIGINS: string
    /** The address of GitHub, another one only in the tests. */
    GITHUB_SITE: string
    /** The address of the API of GitHub, another one only in the tests. */
    GITHUB_API: string
    /** The name of the GitHub App in its address (github.com/apps/<name>). */
    GITHUB_APP: string
    /** The client id of the GitHub App; empty while there is none. */
    GITHUB_CLIENT_ID: string
    /** The secret of the GitHub App, a secret of the Worker; absent while there is none. */
    GITHUB_CLIENT_SECRET?: string
}

/** What GitHub answers when it gives a token, or refuses it with a code 200 and an error. */
interface TokenAnswer {
    access_token?: string
    expires_in?: number
    refresh_token?: string
    refresh_token_expires_in?: number
    error?: string
}

/** The cookies: the token and what renews it, then the two secrets of a sign-in under way and its page. */
const cookies = {
    access: '__Host-github-access',
    refresh: '__Host-github-refresh',
    state: '__Host-github-state',
    verifier: '__Host-github-verifier',
    from: '__Host-github-from',
}

/** How long a cookie lives, in seconds: a sign-in under way, and a token GitHub gives no end to. */
const lives = { signIn: 600, endless: 180 * 24 * 60 * 60 }

/** A token is renewed this long before its end, in seconds, so that no request meets it. */
const margin = 300

/**
 * Answers a request of the sign-in.
 *
 * @param door - What follows /github/ in the address.
 */
export async function signIn(door: string, request: Request, env: GitHubEnv): Promise<Response> {
    if (request.method === 'GET') {
        switch (door) {
            case 'connect':
                return connect(request, env)
            case 'callback':
                return callback(request, env)
            case 'install':
                return redirect(`${env.GITHUB_SITE}/apps/${env.GITHUB_APP}/installations/new`)
        }
    }
    if (request.method === 'POST' && (door === 'token' || door === 'leave')) {
        // A browser always says which page sends a POST: only Ordito may read the token.
        const origin = request.headers.get('Origin') ?? ''
        if (!env.ORIGINS.split(' ').includes(origin)) {
            return new Response('Forbidden', { status: 403 })
        }
        const answer = door === 'token' ? await token(request, env) : await leave(request, env)
        answer.headers.set('Access-Control-Allow-Origin', origin)
        answer.headers.set('Access-Control-Allow-Credentials', 'true')
        answer.headers.set('Cache-Control', 'no-store')
        return answer
    }
    return new Response('Not found', { status: 404 })
}

// Sends the browser to GitHub, which asks the person, with the two secrets that prove the way back.
async function connect(request: Request, env: GitHubEnv): Promise<Response> {
    const from = pageOf(env, new URL(request.url).searchParams.get('from'))
    if (!isReady(env)) {
        return back(from, 'failed')
    }
    const state = randomText()
    const verifier = randomText()
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
    const address = new URL(`${env.GITHUB_SITE}/login/oauth/authorize`)
    address.search = new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        redirect_uri: callbackOf(request),
        state,
        code_challenge: base64Url(new Uint8Array(digest)),
        code_challenge_method: 'S256',
    }).toString()
    // Lax, since the way back is a link followed from GitHub.
    return redirect(address.href, [
        cookie(cookies.state, state, lives.signIn, 'Lax'),
        cookie(cookies.verifier, verifier, lives.signIn, 'Lax'),
        cookie(cookies.from, encodeURIComponent(from), lives.signIn, 'Lax'),
    ])
}

// Receives the browser back from GitHub, and exchanges the code it brings for a token.
async function callback(request: Request, env: GitHubEnv): Promise<Response> {
    const done = [cookies.state, cookies.verifier, cookies.from].map((name) => cookie(name, '', 0, 'Lax'))
    const from = pageOf(env, decodeURIComponent(readCookie(request, cookies.from) ?? ''))
    const answer = new URL(request.url).searchParams
    const code = answer.get('code')
    const state = readCookie(request, cookies.state)
    const verifier = readCookie(request, cookies.verifier)
    if (!code || !state || !verifier || answer.get('state') !== state) {
        // The person said no, or this way back was not started here.
        return back(from, answer.get('error') === 'access_denied' ? 'refused' : 'failed', done)
    }
    const given = await exchange(env, { code, code_verifier: verifier, redirect_uri: callbackOf(request) })
    return given?.access_token ? back(from, 'connected', [...done, ...keep(given)]) : back(from, 'failed', done)
}

// Gives the page its token, renewed when it is over or when the page says GitHub refuses it (?renew).
async function token(request: Request, env: GitHubEnv): Promise<Response> {
    if (!isReady(env)) {
        return new Response('No GitHub App yet', { status: 503 })
    }
    const access = readCookie(request, cookies.access)
    if (access && !new URL(request.url).searchParams.has('renew')) {
        return Response.json({ token: access })
    }
    const refresh = readCookie(request, cookies.refresh)
    if (!refresh) {
        return withCookies(new Response('Not connected', { status: 401 }), forgotten())
    }
    const given = await exchange(env, { grant_type: 'refresh_token', refresh_token: refresh })
    if (!given) {
        // GitHub does not answer: what is kept may still serve later.
        return new Response('GitHub does not answer', { status: 502 })
    }
    if (!given.access_token) {
        return withCookies(new Response('Not connected', { status: 401 }), forgotten())
    }
    return withCookies(Response.json({ token: given.access_token }), keep(given))
}

// Disconnects: asks GitHub to end the token, and forgets it here whatever the answer.
async function leave(request: Request, env: GitHubEnv): Promise<Response> {
    const access = readCookie(request, cookies.access)
    if (access && isReady(env)) {
        await fetch(`${env.GITHUB_API}/applications/${env.GITHUB_CLIENT_ID}/token`, {
            method: 'DELETE',
            headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET ?? ''}`)}`,
                'User-Agent': 'Ordito',
            },
            body: JSON.stringify({ access_token: access }),
        }).catch(() => undefined)
    }
    return withCookies(new Response(null, { status: 204 }), forgotten())
}

// Asks GitHub for a token; gives undefined when it does not answer as it should.
async function exchange(env: GitHubEnv, asked: Record<string, string>): Promise<TokenAnswer | undefined> {
    try {
        const response = await fetch(`${env.GITHUB_SITE}/login/oauth/access_token`, {
            method: 'POST',
            headers: { Accept: 'application/json', 'User-Agent': 'Ordito' },
            body: new URLSearchParams({
                client_id: env.GITHUB_CLIENT_ID,
                client_secret: env.GITHUB_CLIENT_SECRET ?? '',
                ...asked,
            }),
        })
        return response.ok ? await response.json<TokenAnswer>() : undefined
    } catch (error) {
        console.error('The exchange with GitHub failed', error instanceof Error ? error.message : error)
        return undefined
    }
}

// Whether the GitHub App exists: its id and its secret are set.
function isReady(env: GitHubEnv): boolean {
    return env.GITHUB_CLIENT_ID !== '' && Boolean(env.GITHUB_CLIENT_SECRET)
}

// The address GitHub sends the browser back to, registered in the GitHub App.
function callbackOf(request: Request): string {
    return `${new URL(request.url).origin}/github/callback`
}

// The cookies that keep a token. Strict: they come only with the requests of the pages of aggiolabs.app.
function keep(given: TokenAnswer): string[] {
    const life = given.expires_in ? Math.max(given.expires_in - margin, 0) : lives.endless
    const kept = [cookie(cookies.access, given.access_token ?? '', life, 'Strict')]
    if (given.refresh_token) {
        kept.push(
            cookie(cookies.refresh, given.refresh_token, given.refresh_token_expires_in ?? lives.endless, 'Strict'),
        )
    }
    return kept
}

// The cookies that forget a token.
function forgotten(): string[] {
    return [cookie(cookies.access, '', 0, 'Strict'), cookie(cookies.refresh, '', 0, 'Strict')]
}

// Writes a cookie that no page can read, for this server only.
function cookie(name: string, value: string, life: number, sameSite: 'Lax' | 'Strict'): string {
    return `${name}=${value}; Path=/; Max-Age=${life}; HttpOnly; Secure; SameSite=${sameSite}`
}

// Reads a cookie of a request.
function readCookie(request: Request, name: string): string | undefined {
    const pairs = (request.headers.get('Cookie') ?? '').split('; ')
    return pairs.find((pair) => pair.startsWith(`${name}=`))?.slice(name.length + 1) || undefined
}

// Gives the page a sign-in ends on: the one it started from when it is a page of Ordito, or the main one.
function pageOf(env: GitHubEnv, from: string | null): string {
    const origins = env.ORIGINS.split(' ')
    const page = from ? URL.parse(from) : null
    return page && origins.includes(page.origin) ? page.origin + page.pathname : `${origins[0]}/`
}

// Sends the browser back to the page of Ordito, which says how the sign-in ended.
function back(page: string, outcome: 'connected' | 'refused' | 'failed', kept: string[] = []): Response {
    return redirect(`${page}?github=${outcome}`, kept)
}

// Sends the browser to another address.
function redirect(address: string, kept: string[] = []): Response {
    return withCookies(
        new Response(null, { status: 302, headers: { Location: address, 'Cache-Control': 'no-store' } }),
        kept,
    )
}

// Adds cookies to an answer.
function withCookies(response: Response, kept: string[]): Response {
    for (const one of kept) {
        response.headers.append('Set-Cookie', one)
    }
    return response
}

// Makes a text by chance, of 256 bits.
function randomText(): string {
    return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

// Writes bytes in base 64, in the letters that an address takes.
function base64Url(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '')
}
