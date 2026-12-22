// Language/Format.ts - the formatter of Voice Building Modeling: writes each line of a text in one
// way, gives a guid to the objects that have none, and writes a project in the other language
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Node, Tree, TreeCursor } from 'web-tree-sitter'
import { isGuid, newGuid } from './Guid.ts'
import { isFeminine, longestPhrase, wordIn, type Language } from './Words.ts'

/** A piece of a line: a word of the language, or what a person wrote. */
interface Token {
    text: string
    /** The rule of the grammar: of the piece itself for what a person wrote, else of what it is in. */
    rule: string
    /** Whether it is a word of the language, which is written in one language or the other. */
    isWord: boolean
}

/** A line of the text: what it is made of, or its text as it is when the grammar cannot read it. */
interface Row {
    column: number
    tokens: Token[]
    raw?: string
    /** The line goes on with the statement of the line above. */
    isRest: boolean
    /** The kind of the object the line makes, in the words of the text. */
    kind?: string
}

/** What a person writes, kept as it is: its words are not those of the language. */
const written = new Set(['identifier', 'text', 'comment', 'number', 'slope', 'unit', 'guid_value'])

/** The statements that take a guid. */
const identified = new Set(['project', 'building', 'level', 'wall', 'opening', 'roof', 'object', 'note', 'void'])

/**
 * Gives the language of a project, French when its first line does not say it.
 *
 * @param tree - The syntax tree of the text.
 */
export function languageOf(tree: Tree): Language {
    const project = tree.rootNode.namedChildren.find((node) => node.type === 'project')
    return project?.childForFieldName('language')?.text === 'in English' ? 'en' : 'fr'
}

/**
 * Writes a text again, each line in its one form: the indentation, the spaces, the lengths, the
 * agreement of the words, one empty line at most. An object without a guid gets one, and so does one
 * whose guid is already that of another line. The comments, the texts between parentheses and the
 * places where a long line is cut are kept. A line the grammar cannot read keeps its words as they
 * are.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param language - The language to write the words in, which is that of the project when not given;
 *     the texts between parentheses and the comments are not translated.
 */
export function format(tree: Tree, source: string, language: Language = languageOf(tree)): string {
    const rows = rowsOf(tree, source)
    const lines: string[] = []
    /** The lines the next one may belong to: a line belongs to the last one above that is less indented. */
    const parents: { column: number; kind?: string }[] = []
    let depth = 0
    for (const row of rows) {
        if (row.tokens.length === 0 && row.raw === undefined) {
            lines.push('')
            continue
        }
        if (!row.isRest) {
            while (parents.length > 0 && parents[parents.length - 1].column >= row.column) {
                parents.pop()
            }
            depth = parents.length
            if (row.raw !== undefined || row.tokens[0].rule !== 'comment') {
                parents.push({ column: row.column, kind: row.kind ?? parents[parents.length - 1]?.kind })
            }
        }
        // Two steps more for the rest of a line, one more than the lines that belong to it.
        const indent = ' '.repeat(4 * (row.isRest ? depth + 2 : depth))
        const kind = parents[parents.length - 1]?.kind ?? ''
        lines.push(indent + (row.raw ?? join(inLanguage(row.tokens, language, isFeminine(kind)))))
    }
    return `${spaced(lines).join('\n')}\n`
}

/**
 * Whether a French word before this one is written for a vowel: `à etage`, but `au rdc`.
 *
 * @param word - The word after it.
 */
export function startsWithVowel(word: string): boolean {
    return /^[aeiouyàâéèêëîïôûœ]/i.test(word)
}

// Reads the lines of a text, with the pieces of each one.
function rowsOf(tree: Tree, source: string): Row[] {
    const texts = source.split('\n').map((text) => text.trimEnd())
    const rows: Row[] = texts.map((text) => ({ column: text.search(/\S|$/), tokens: [], isRest: false }))
    const guids = new Set<string>()
    for (const node of tree.rootNode.children) {
        const [first, last] = [node.startPosition.row, node.endPosition.row]
        if (node.type === 'ERROR' || node.hasError || node.isMissing) {
            for (let index = first; index <= last && index < rows.length; index++) {
                rows[index].raw = texts[index].trim() || undefined
            }
            continue
        }
        const pieces = piecesOf(node, source)
        for (const [line, token] of pieces) {
            rows[first + line].tokens.push(token)
        }
        for (let index = first + 1; index <= last; index++) {
            rows[index].isRest = rows[index].tokens.length > 0
        }
        const kinds = node.childrenForFieldName('kind')
        if (node.type !== 'properties' && node.type !== 'geometry' && kinds.length > 0) {
            rows[first].kind = straight(kinds[kinds.length - 1]?.text ?? '')
        }
        if (identified.has(node.type)) {
            identify(rows[first + (pieces.at(-1)?.[0] ?? 0)].tokens, guids)
        }
    }
    // A line may hold a part that is read and another that is not.
    for (const row of rows) {
        if (row.raw !== undefined) {
            row.tokens = []
            row.isRest = false
        }
    }
    return rows
}

// Gives its guid to an object that has none, or another one when its own is taken or not of IFC.
function identify(tokens: Token[], guids: Set<string>): void {
    const own = tokens.find((token) => token.rule === 'guid_value')
    const guid = own && isGuid(own.text) && !guids.has(own.text) ? own.text : newGuid()
    guids.add(guid)
    if (own) {
        own.text = guid
    } else {
        // A comment ends the line.
        const end = tokens.at(-1)?.rule === 'comment' ? tokens.length - 1 : tokens.length
        tokens.splice(
            end,
            0,
            { text: ';', rule: 'guid', isWord: true },
            { text: guid, rule: 'guid_value', isWord: false },
        )
    }
}

// Lists the pieces of a statement, each with its line in it (from 0).
function piecesOf(node: Node, source: string): [number, Token][] {
    const pieces: [number, Token][] = []
    let line = 0
    let end = node.startIndex
    // The words with an apostrophe have no node of their own in the tree: they are what is left
    // between two nodes.
    const readUpTo = (index: number, rule: string): void => {
        for (const [part, text] of source.slice(end, index).split('\n').entries()) {
            line += part > 0 ? 1 : 0
            if (text.trim() !== '') {
                pieces.push([line, { text: straight(text), rule, isWord: true }])
            }
        }
        end = index
    }
    const visit = (cursor: TreeCursor, parent: string): void => {
        const rule = cursor.nodeType
        // The word `slope` of the language has the name of a rule.
        const isWritten = cursor.nodeIsNamed && written.has(rule)
        if (!isWritten && cursor.gotoFirstChild()) {
            do {
                visit(cursor, rule)
            } while (cursor.gotoNextSibling())
            cursor.gotoParent()
            readUpTo(cursor.endIndex, rule)
            return
        }
        readUpTo(cursor.startIndex, parent)
        const text = source.slice(cursor.startIndex, cursor.endIndex).trimEnd()
        end = cursor.endIndex
        if (cursor.currentFieldName === 'colour') {
            const isHex = /^[0-9a-f]{6}$/i.test(text)
            pieces.push([line, { text: isHex ? text.toUpperCase() : text.toLowerCase(), rule: 'colour', isWord: true }])
        } else if (isWritten) {
            const isLength = parent === 'length' && (rule === 'number' || rule === 'unit')
            pieces.push([line, { text: rule === 'number' && isLength ? plain(text) : text, rule, isWord: false }])
            if (isLength && text === 'mm') {
                // Lengths are in millimetres unless another unit is written.
                pieces.pop()
            }
        } else if (text !== '') {
            pieces.push([line, { text: straight(text), rule: cursor.nodeIsNamed ? rule : parent, isWord: true }])
        }
    }
    const cursor = node.walk()
    visit(cursor, node.type)
    cursor.delete()
    return pieces
}

// Writes a word with the straight apostrophe and single spaces.
function straight(text: string): string {
    return text.trim().replaceAll('’', "'").replace(/\s+/g, ' ')
}

// Writes a length without the zeros that say nothing: `0900` and `900.0` are 900.
function plain(text: string): string {
    const number = text
        .replace(/(\.\d*?)0+$/, '$1')
        .replace(/\.$/, '')
        .replace(/^(-?)0+(?=\d)/, '$1')
    return number === '-0' ? '0' : number
}

// Writes the words of a line in a language, the longest phrases first, and makes them agree.
function inLanguage(tokens: Token[], language: Language, isOwnerFeminine: boolean): Token[] {
    const said: Token[] = []
    for (let index = 0; index < tokens.length; index++) {
        const token = tokens[index]
        let count = token.isWord ? Math.min(longestPhrase, tokens.length - index) : 0
        let found: string | undefined
        for (; count > 0 && found === undefined; count--) {
            const phrase = tokens.slice(index, index + count)
            if (phrase.every((part) => part.isWord)) {
                found = wordIn(phrase.map((part) => part.text).join(' '), token.rule, language)
            }
            if (found !== undefined) {
                break
            }
        }
        if (found === undefined) {
            said.push(token)
            continue
        }
        const next = tokens[index + count]?.text ?? ''
        said.push({ ...token, text: language === 'fr' ? agree(found, token, next, isOwnerFeminine) : found })
        index += count - 1
    }
    // `couleur gris clair`, but `colour light grey`.
    for (let index = 1; index < said.length; index++) {
        const [first, second] = [said[index - 1], said[index]]
        const isShadeFirst = first.rule === 'shade' && second.rule === 'colour'
        const isColourFirst = first.rule === 'colour' && second.rule === 'shade'
        if (language === 'fr' ? isShadeFirst : isColourFirst) {
            ;[said[index - 1], said[index]] = [second, first]
            index++
        }
    }
    return said
}

// Makes a French word agree with what it is said of, and with the word after it.
function agree(word: string, token: Token, next: string, isOwnerFeminine: boolean): string {
    switch (word) {
        case 'au':
            // `au rdc`, `à etage`; a person may also have written `à mezzanine`.
            return startsWithVowel(next) || token.text === 'à' ? 'à' : word
        case "jusqu'au":
            return startsWithVowel(next) || token.text === "jusqu'à" ? "jusqu'à" : word
        case 'vers le':
            return /^(est|ouest|east|west)$/.test(next) ? "vers l'" : word
        case 'extérieur':
        case 'intérieur':
            return isOwnerFeminine ? `${word}e` : word
        case 'porteur':
            return isOwnerFeminine ? 'porteuse' : word
        case "centré sur l'axe":
            return isOwnerFeminine ? "centrée sur l'axe" : word
        default:
            return word
    }
}

// Puts the pieces of a line together, with one space between them but where none is written.
function join(tokens: Token[]): string {
    return tokens.reduce((line, { text }, index) => {
        const before = tokens[index - 1]?.text ?? ''
        const isTight = index === 0 || /^[,;/]$/.test(text) || before === '/' || before.endsWith("vers l'")
        return `${line}${isTight ? '' : ' '}${text}`
    }, '')
}

// Leaves one empty line at most between two lines, none at the ends, and one before each part of the
// project, above its comment when it has one.
function spaced(lines: string[]): string[] {
    const kept: string[] = []
    for (const line of lines) {
        if (line === '') {
            if (kept.length > 0 && kept[kept.length - 1] !== '') {
                kept.push('')
            }
            continue
        }
        if (/^[^\s#]/.test(line)) {
            let start = kept.length
            while (start > 0 && kept[start - 1].startsWith('#')) {
                start--
            }
            if (start > 0 && kept[start - 1] !== '') {
                kept.splice(start, 0, '')
            }
        }
        kept.push(line)
    }
    while (kept[kept.length - 1] === '') {
        kept.pop()
    }
    return kept
}
