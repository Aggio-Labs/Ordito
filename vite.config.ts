// vite.config.ts - how Vite builds Ordito, and the web app installed on a tablet or a phone
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
    // The address the application is served under: / by default and on ordito.aggiolabs.app; another
    // one, such as /pr-12/ on ordito-dev.aggiolabs.app, through ORDITO_BASE.
    base: process.env.ORDITO_BASE ?? '/',
    build: {
        target: 'es2023',
        chunkSizeWarningLimit: 4000,
    },
    plugins: [
        // web-ifc is served under wasm/, with its own names: the IFC importer of That Open Engine
        // takes only the folder of its WASM files, not their address.
        viteStaticCopy({
            targets: [
                {
                    src: ['node_modules/web-ifc/web-ifc.wasm', 'node_modules/web-ifc/web-ifc-mt.wasm'],
                    dest: 'wasm',
                    rename: { stripBase: true },
                },
            ],
        }),
        VitePWA({
            // A preview (preview.yml) is never kept on the device: it would show the change before the last.
            disable: process.env.ORDITO_PREVIEW === 'true',
            registerType: 'autoUpdate',
            includeAssets: ['icon.svg', 'mark.svg', 'icon-192.png', 'icon-512.png'],
            manifest: {
                name: 'Ordito',
                short_name: 'Ordito',
                description: "Visionneuse de modèles IFC pour le chantier, d'Aggio Labs.",
                lang: 'fr',
                theme_color: '#5c260b',
                background_color: '#f6f8fc',
                display: 'standalone',
                icons: [
                    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            // The viewer is kept on the device, with web-ifc and the worker of the fragments, so it
            // opens again on a site with no network.
            workbox: {
                globPatterns: ['**/*.{js,mjs,css,html,svg,png,ttf,wasm}'],
                maximumFileSizeToCacheInBytes: 20 * 1024 * 1024,
            },
        }),
    ],
})
