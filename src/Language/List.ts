// Language/List.ts - the list of the standard materials, as a page of the guide of the language
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Group } from './Catalogue.ts'
import { groupNames, library } from './Library.ts'

const words = {
    fr: {
        languages: '[English](Materials.md) | **Français**',
        title: 'Les matériaux de base',
        intro: (count: number) =>
            `Les ${count} matériaux que le langage connaît, à nommer après \`aspect\` ([le guide](README.fr.md)). Chacun a sa couleur, son fini et ses dimensions, que le projet peut changer. Cette page est écrite par \`npm run materials:list\`.`,
    },
    en: {
        languages: '**English** | [Français](Materials.fr.md)',
        title: 'The Standard Materials',
        intro: (count: number) =>
            `The ${count} materials the language knows, to name after \`look\` ([the guide](README.md)). Each one has its colour, its finish and its sizes, which the project may change. This page is written by \`npm run materials:list\`.`,
    },
}

/**
 * Writes the page that lists every standard material by its family.
 *
 * @param language - The language of the page.
 */
export function materialList(language: 'fr' | 'en'): string {
    const { languages, title, intro } = words[language]
    const families = (Object.keys(groupNames) as Group[]).map((group) => {
        const names = library
            .filter((standing) => standing.group === group)
            .map((standing) => `\`${language === 'fr' ? standing.french : standing.english}\``)
        const heading = groupNames[group][language === 'fr' ? 0 : 1]
        return `## ${heading}\n\n${wrap(`${names.join(', ')}.`)}`
    })
    return [`# ${title}`, languages, wrap(intro(library.length)), ...families].join('\n\n') + '\n'
}

// Breaks a paragraph at 80 columns, never inside a name or a link.
function wrap(paragraph: string): string {
    const lines = ['']
    for (const piece of paragraph.match(/(`[^`]*`|\[[^\]]*\]\([^)]*\)|\S)+/g) ?? []) {
        const line = lines[lines.length - 1]
        if (line !== '' && line.length + 1 + piece.length > 80) {
            lines.push(piece)
        } else {
            lines[lines.length - 1] = line === '' ? piece : `${line} ${piece}`
        }
    }
    return lines.join('\n')
}
