// Language/Notes.ts - writes the notes of a project in its text: adds the line of a new one at a place
// of the building, changes its words, or takes it away; the other lines stay as they are
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Node, Tree } from 'web-tree-sitter'
import { languageOf, startsWithVowel } from './Format.ts'
import { newGuid } from './Guid.ts'
import type { Grid, Level, Millimetres, Project } from './Model.ts'
import { wordIn, type Language } from './Words.ts'

/** A place of the building, in millimetres: to the east, to the north, and up. */
export interface Spot {
    x: Millimetres
    y: Millimetres
    z: Millimetres
}

/** The text with a new note, and the name of the note. */
export interface NewNote {
    source: string
    name: string
}

/**
 * Adds a note to a text, at the end of what is placed on the level it is above.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param project - The project read from the text.
 * @param words - What the note says.
 * @param spot - Where it is.
 * @returns Nothing when the project has no level, or no grids to say where the note is.
 */
export function addNote(tree: Tree, source: string, project: Project, words: string, spot: Spot): NewNote | undefined {
    const level = levelUnder(project.levels, spot.z)
    const [x, y] = [nearest(project.grids, 'x', spot.x), nearest(project.grids, 'y', spot.y)]
    if (!level || !x || !y) {
        return undefined
    }
    const language = languageOf(tree)
    const say = (french: string, rule: string): string => wordIn(french, rule, language) ?? french
    const offsets = [
        offsetOf(spot.x - x.at, 'est', 'ouest', language),
        offsetOf(spot.y - y.at, 'nord', 'sud', language),
        offsetOf(spot.z - level.elevation, 'haut', undefined, language),
    ].filter((offset) => offset !== undefined)
    const place = [`${x.name}/${y.name}`, ...(offsets.length > 0 ? [say('décalé', 'point'), ...offsets] : [])]
    const name = nextName(project.notes.map((note) => note.name))
    const line = `note ${name} ${textOf(words)}, ${say('à', 'place')} ${place.join(' ')}; ${newGuid()}`

    const lines = source.split('\n')
    const blocks = tree.rootNode.namedChildren.filter(({ type }) => type === 'placement')
    const block = blocks.findLast((node) => node.childForFieldName('level')?.text === level.name)
    if (block) {
        lines.splice(lastLineOf(tree, block) + 1, 0, `${indentOf(tree, block)}${line}`)
    } else {
        while (lines.at(-1)?.trim() === '') {
            lines.pop()
        }
        const on = language === 'fr' && startsWithVowel(level.name) ? 'à' : say('au', 'placement')
        lines.push('', `${on} ${level.name}`, `    ${line}`, '')
    }
    return { source: lines.join('\n'), name }
}

/**
 * Changes what a note says.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param name - The name of the note.
 * @param words - What it says from now on.
 */
export function changeNote(tree: Tree, source: string, name: string, words: string): string {
    const text = noteOf(tree, name)?.childForFieldName('text')
    return text ? source.slice(0, text.startIndex) + textOf(words) + source.slice(text.endIndex) : source
}

/**
 * Takes a note away, with its line.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param name - The name of the note.
 */
export function removeNote(tree: Tree, source: string, name: string): string {
    const note = noteOf(tree, name)
    const lines = source.split('\n')
    if (note) {
        lines.splice(note.startPosition.row, 1)
    }
    return lines.join('\n')
}

/**
 * Gives the first name of a note that is not taken: N-1, N-2...
 *
 * @param names - The names taken.
 */
export function nextName(names: string[]): string {
    let number = 1
    while (names.includes(`N-${number}`)) {
        number++
    }
    return `N-${number}`
}

// Finds the line of a note.
function noteOf(tree: Tree, name: string): Node | undefined {
    return tree.rootNode.namedChildren.find(
        (node) => node.type === 'note' && node.childForFieldName('name')?.text === name,
    )
}

// The level a height is above, or the lowest one under all of them.
function levelUnder(levels: Level[], height: Millimetres): Level | undefined {
    const rising = [...levels].sort((a, b) => a.elevation - b.elevation)
    return rising.findLast((level) => level.elevation <= height + 1) ?? rising[0]
}

// The grid the nearest to a place along an axis.
function nearest(grids: Grid[], axis: Grid['axis'], at: Millimetres): Grid | undefined {
    return grids
        .filter((grid) => grid.axis === axis)
        .sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))
        .at(0)
}

// Says how far a place is from a grid or from its level: `1200 est`; nothing when it is on it.
function offsetOf(
    distance: Millimetres,
    ahead: string,
    back: string | undefined,
    language: Language,
): string | undefined {
    const rounded = Math.round(distance)
    if (rounded === 0) {
        return undefined
    }
    const isBack = rounded < 0 && back !== undefined
    return `${isBack ? -rounded : rounded} ${wordIn(isBack ? back : ahead, 'offset', language)}`
}

// Writes what a person said as a text of the language: on one line, between parentheses, where a
// parenthesis that is not closed, or too deep for the grammar, would end it too soon.
function textOf(words: string): string {
    const line = words.replace(/\s+/g, ' ').trim()
    let [depth, isFair] = [0, true]
    for (const character of line) {
        depth += character === '(' ? 1 : character === ')' ? -1 : 0
        isFair &&= depth >= 0 && depth <= 2
    }
    return `(${isFair && depth === 0 ? line : line.replaceAll('(', '[').replaceAll(')', ']')})`
}

// The last line of what belongs to a block: the lines more indented than it, comments included.
function lastLineOf(tree: Tree, block: Node): number {
    let last = block.endPosition.row
    for (const node of tree.rootNode.namedChildren) {
        if (node.startIndex <= block.startIndex) {
            continue
        }
        if (node.startPosition.column <= block.startPosition.column) {
            break
        }
        last = node.endPosition.row
    }
    return last
}

// The indentation of what a block already holds, or the usual one.
function indentOf(tree: Tree, block: Node): string {
    const first = tree.rootNode.namedChildren.find((node) => node.startIndex > block.startIndex)
    const column = first && first.startPosition.column > block.startPosition.column ? first.startPosition.column : 4
    return ' '.repeat(column)
}
