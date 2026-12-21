// Worker.ts - the entry of the connector of Claude, a Cloudflare Worker: leads each request to the
// room of its project, by the key in its address (/<key>/mcp for Claude, /<key>/live for Ordito)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { keyShape } from './Protocol'
import type { Env } from './Room'

export { Room } from './Room'

export default {
    /** Leads a request to the room of its project. */
    async fetch(request, env): Promise<Response> {
        const [, key = '', door, ...rest] = new URL(request.url).pathname.split('/')
        if (!keyShape.test(key) || rest.length > 0 || (door !== 'mcp' && door !== 'live')) {
            return new Response('Not found', { status: 404 })
        }
        if (door === 'live') {
            if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
                return new Response('A WebSocket is expected', { status: 426 })
            }
            // A browser always says which page opens a WebSocket: only Ordito may.
            if (!env.ORIGINS.split(' ').includes(request.headers.get('Origin') ?? '')) {
                return new Response('Forbidden', { status: 403 })
            }
        }
        return env.ROOMS.get(env.ROOMS.idFromName(key)).fetch(request)
    },
} satisfies ExportedHandler<Env>
