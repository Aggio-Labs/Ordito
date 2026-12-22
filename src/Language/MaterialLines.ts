// Language/MaterialLines.ts - reads what the line of a material says, word by word, and writes it again:
// changes a material of the text, adds one or takes it away; the other lines stay as they are
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Node, Tree } from 'web-tree-sitter'
import { languageOf } from './Format.ts'
import type { Millimetres } from './Model.ts'
import { wordIn, type Language } from './Words.ts'

/** What the line of a material says, in the words of its language; what it leaves out is not there. */
export interface MaterialWords {
    /** The description, between the parentheses. */
    text: string
    look: string
    finish?: string
    length?: Millimetres
    height?: Millimetres
    joint?: Millimetres
    jointColour?: string
    /** How the joints fall: `en chevrons`. */
    laying?: string
    /** The colour of every other piece. */
    otherColour?: string
    /** `vertical` or `horizontal`. */
    direction?: string
    colour?: string
}

/** The text with a new material, and the name of the material. */
export interface NewMaterial {
    source: string
    name: string
}

/**
 * Reads what the line of a material says.
 *
 * @param tree - The syntax tree of the text.
 * @param name - The name of the material.
 * @returns Nothing when the text has no material of that name.
 */
export function wordsOfMaterial(tree: Tree, name: string): MaterialWords | undefined {
    const node = materialOf(tree, name)
    if (!node) {
        return undefined
    }
    const find = (type: string): Node | undefined => node.namedChildren.find((child) => child.type === type)
    const [piece, joint, checks] = [find('piece'), find('joint'), find('checks')]
    const [size, height] = [lengthOf(piece, 'size'), lengthOf(piece, 'height')]
    return {
        text: node.childForFieldName('text')?.text.slice(1, -1) ?? '',
        look: node.childForFieldName('look')?.text.replaceAll('’', "'") ?? '',
        finish: find('finish')?.text,
        // One number is the height of a course.
        length: height === undefined ? undefined : size,
        height: height ?? size,
        joint: lengthOf(joint, 'width'),
        jointColour: colourIn(joint),
        laying: find('laying')?.text,
        otherColour: colourIn(checks),
        direction: find('direction')?.text,
        colour: colourIn(node),
    }
}

/**
 * Changes what the line of a material says.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param name - The name of the material.
 * @param words - What it says from now on.
 */
export function changeMaterial(tree: Tree, source: string, name: string, words: MaterialWords): string {
    const node = materialOf(tree, name)
    const end = node?.lastNamedChild?.endIndex
    return node && end !== undefined
        ? source.slice(0, node.startIndex) + lineOf(name, words, languageOf(tree)) + source.slice(end)
        : source
}

/**
 * Adds a material at the end of those of the text, under a name made from its look.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param words - What its line says.
 */
export function addMaterial(tree: Tree, source: string, words: MaterialWords): NewMaterial {
    const language = languageOf(tree)
    const nodes = tree.rootNode.namedChildren
    const names = new Set(tree.rootNode.descendantsOfType('identifier').map((node) => node?.text))
    const base = nameFrom(words.look)
    let name = base
    for (let number = 2; names.has(name); number++) {
        name = `${base}-${number}`
    }
    const line = `    ${lineOf(name, words, language)}`
    const lines = source.split('\n')
    const last = nodes.findLast(({ type }) => type === 'material') ?? nodes.find(({ type }) => type === 'materials')
    if (last) {
        lines.splice(last.startPosition.row + 1, 0, line)
    } else {
        // The materials come after the levels, or else after the project.
        const before = nodes.findLast(({ type }) => ['project', 'building', 'grid', 'level'].includes(type))
        const row = before ? before.startPosition.row + 1 : 0
        lines.splice(row, 0, '', wordIn('matériaux', 'materials', language) ?? 'matériaux', line)
    }
    return { source: lines.join('\n'), name }
}

/**
 * Takes a material away, with its line.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param name - The name of the material.
 */
export function removeMaterial(tree: Tree, source: string, name: string): string {
    const node = materialOf(tree, name)
    const lines = source.split('\n')
    if (node) {
        lines.splice(node.startPosition.row, 1)
    }
    return lines.join('\n')
}

/**
 * Whether something of the project names a material, so that it cannot be taken away.
 *
 * @param tree - The syntax tree of the text.
 * @param name - The name of the material.
 */
export function isUsed(tree: Tree, name: string): boolean {
    return tree.rootNode.descendantsOfType('identifier').filter((node) => node?.text === name).length > 1
}

/** A place of the types where a material goes: a layer, or all of what is made of one material. */
export interface MaterialPlace {
    /** The row of its line in the text. */
    row: number
    /** The description of the type. */
    type: string
    /** What the layer says; nothing for a type made of one material. */
    layer?: string
    /** The name of the material that is there. */
    material?: string
}

/**
 * Lists where a material can go in the types of a text, in the order of the text.
 *
 * @param tree - The syntax tree of the text.
 */
export function placesOf(tree: Tree): MaterialPlace[] {
    const places: MaterialPlace[] = []
    const said = (node: Node): string => node.childForFieldName('text')?.text.slice(1, -1) ?? ''
    let type = ''
    for (const node of tree.rootNode.namedChildren) {
        if (node.type === 'type') {
            type = said(node) || (node.childForFieldName('name')?.text ?? '')
        } else if (['layer', 'between', 'made_of'].includes(node.type)) {
            places.push({
                row: node.startPosition.row,
                type,
                layer:
                    node.type === 'made_of'
                        ? undefined
                        : [node.childForFieldName('role')?.text, said(node)].filter(Boolean).join(', '),
                material: node.childForFieldName('material')?.text,
            })
        }
    }
    return places
}

/**
 * Puts a material where another one is, or where there is none.
 *
 * @param tree - The syntax tree of the text.
 * @param source - The text.
 * @param row - The row of the line of the place.
 * @param name - The name of the material.
 */
export function placeMaterial(tree: Tree, source: string, row: number, name: string): string {
    const node = tree.rootNode.namedChildren.find(
        (each) => each.startPosition.row === row && ['layer', 'between', 'made_of'].includes(each.type),
    )
    const old = node?.childForFieldName('material')
    if (old) {
        return source.slice(0, old.startIndex) + name + source.slice(old.endIndex)
    }
    const after = node?.childForFieldName('text')?.endIndex
    const of = wordIn('en', 'layer', languageOf(tree)) ?? 'en'
    return after === undefined ? source : `${source.slice(0, after)} ${of} ${name}${source.slice(after)}`
}

/**
 * A name for a material, from its look: `chene-blanc` for `chêne blanc`.
 *
 * @param look - The look.
 */
export function nameFrom(look: string): string {
    const name = look
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[^a-z]+/g, '-')
        .replace(/^-|-$/g, '')
    // A word of the language, like `water`, cannot be a name.
    return wordIn(name, 'object_kind', 'fr') === undefined ? name : `${name}-1`
}

// Finds the line of a material.
function materialOf(tree: Tree, name: string): Node | undefined {
    return tree.rootNode.namedChildren.find(
        (node) => node.type === 'material' && node.childForFieldName('name')?.text === name,
    )
}

// Writes the line of a material, without its indentation.
function lineOf(name: string, words: MaterialWords, language: Language): string {
    const { look, length, height, joint, jointColour } = words
    const say = (french: string, rule: string): string => wordIn(french, rule, language) ?? french
    const size = [length, height].filter((each) => each !== undefined).join(' x ')
    const description = words.text
        .replace(/[()\n]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    const parts = [
        [name, `(${description || look})`, say('aspect', 'material'), look, size].filter(Boolean).join(' '),
        words.finish,
        joint === undefined ? undefined : ['joint', joint, jointColour].filter((each) => each !== undefined).join(' '),
        words.laying,
        words.otherColour && `${say('damier', 'checks')} ${words.otherColour}`,
        words.direction,
        words.colour && `${say('couleur', 'material')} ${words.colour}`,
    ]
    return parts.filter(Boolean).join(', ')
}

// The colour written in a node, with its shade when it has one: `gris foncé`.
function colourIn(node: Node | undefined): string | undefined {
    const words = [node?.childForFieldName('colour'), node?.childForFieldName('shade')].filter((each) => each != null)
    return words.length === 0
        ? undefined
        : words
              .sort((a, b) => a.startIndex - b.startIndex)
              .map((each) => each.text)
              .join(' ')
}

// A length of a node, in millimetres.
function lengthOf(node: Node | undefined, field: string): Millimetres | undefined {
    const [, number, unit] = /^([\d.]+)\s*(mm|cm|m)?/.exec(node?.childForFieldName(field)?.text ?? '') ?? []
    return number === undefined ? undefined : Number(number) * (unit === 'm' ? 1000 : unit === 'cm' ? 10 : 1)
}
