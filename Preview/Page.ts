// Page.ts - writes the first page of the preview site, which lists the open pull requests with a
// link to the application built from each, and adds to each application a menu that leads to the
// others (node Preview/Page.ts <folder>, the list in PULLS)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** An open pull request, as preview.yml lists it. */
interface Pull {
    number: number
    title: string
    /** The commit it was built from. */
    sha: string
    /** Its address on GitHub. */
    address: string
}

const folder = process.argv[2] ?? 'dist'
const pulls = JSON.parse(process.env.PULLS ?? '[]') as Pull[]

// Writes a text in HTML: anyone who opens a pull request chooses its title.
function escape(text: string): string {
    return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

// Gives the page of the application built from a pull request.
function pageOf(pull: Pull): string {
    return join(folder, `pr-${pull.number}`, 'index.html')
}

// Gives the menu of the application of a pull request: the other ones, the list and the main site. It
// keeps what follows the # in the address, so a project that is open stays open.
function menu(current: Pull): string {
    const options = pulls
        .filter((pull) => existsSync(pageOf(pull)))
        .map((pull) => {
            const selected = pull === current ? ' selected' : ''
            return `<option value="/pr-${pull.number}/"${selected}>PR ${pull.number} : ${escape(pull.title)}</option>`
        })
    return `<select id="preview-menu" aria-label="Version à l'essai" autocomplete="off"
            onchange="location.href = this.value + location.hash">
            ${options.join('\n            ')}
            <option value="/">Liste des versions</option>
            <option value="https://ordito.aggiolabs.app/">Site principal</option>
        </select>
        <style>
            #preview-menu {
                position: fixed;
                right: max(0.5rem, env(safe-area-inset-right));
                bottom: max(0.25rem, env(safe-area-inset-bottom));
                z-index: 100;
                width: 11rem;
                min-height: 2.5rem;
                border: 2px solid #e8590c;
                border-radius: 0.5rem;
                padding: 0 0.5rem;
                font: 1rem system-ui, sans-serif;
                text-overflow: ellipsis;
            }
        </style>
    `
}

// Gives the line of a pull request; one that did not build has no application to open.
function line(pull: Pull): string {
    const title = escape(pull.title)
    const name = existsSync(pageOf(pull))
        ? `<a class="open" href="/pr-${pull.number}/">${title}</a>`
        : `<span class="open">${title} (la construction a échoué)</span>`
    const source = `<a href="${escape(pull.address)}">PR ${pull.number}</a>, commit ${pull.sha.slice(0, 7)}`
    return `            <li>${name}<small>${source}</small></li>`
}

const now = new Date().toLocaleString('fr-CA', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Toronto',
})
const list =
    pulls.length > 0
        ? `<ul>\n${pulls.map(line).join('\n')}\n        </ul>`
        : '<p>Aucune modification en attente : tout est déjà sur le site principal.</p>'

mkdirSync(folder, { recursive: true })
writeFileSync(
    join(folder, 'index.html'),
    `<!DOCTYPE html>
<html lang="fr">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Ordito, site d'essai</title>
        <style>
            :root { color-scheme: light dark; }
            body { max-width: 40rem; margin: 0 auto; padding: 2rem 1rem; font: 1.0625rem/1.5 system-ui, sans-serif; }
            ul { padding: 0; list-style: none; }
            li { margin: 0 0 0.75rem; border: 1px solid #8886; border-radius: 0.75rem; }
            .open { display: block; padding: 1rem 1rem 0.25rem; font-weight: 600; }
            small { display: block; padding: 0 1rem 1rem; }
        </style>
    </head>
    <body>
        <h1>Ordito, site d'essai</h1>
        <p>Chaque modification en attente, à essayer avant sa fusion dans
            <a href="https://ordito.aggiolabs.app">le site principal</a>.</p>
        ${list}
        <p><small>Publié le ${now}.</small></p>
    </body>
</html>
`,
)
for (const pull of pulls.filter((one) => existsSync(pageOf(one)))) {
    const page = readFileSync(pageOf(pull), 'utf8')
    writeFileSync(
        pageOf(pull),
        page.replace('</body>', () => `${menu(pull)}</body>`),
    )
}
// The previews are for trying, not for search engines.
writeFileSync(join(folder, '_headers'), '/*\n  X-Robots-Tag: noindex\n')
