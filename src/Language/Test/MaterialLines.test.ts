// MaterialLines.test.ts - tries the materials changed by hand: their line says what was chosen, and the
// rest of the text stays as it is (npm run language:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Language, Parser, type Tree } from 'web-tree-sitter'
import { library } from '../Library.ts'
import {
    addMaterial,
    changeMaterial,
    isUsed,
    nameFrom,
    placeMaterial,
    placesOf,
    removeMaterial,
    wordsOfMaterial,
    type MaterialWords,
} from '../MaterialLines.ts'

const root = new URL('../../../', import.meta.url)
await Parser.init()
const parser = new Parser()
parser.setLanguage(await Language.load(new URL('public/tree-sitter-vbm.wasm', root).pathname))

const example = (name: string): Promise<string> => readFile(new URL(`Language/Examples/${name}.vbm`, root), 'utf8')

function treeOf(source: string): Tree {
    const tree = parser.parse(source)
    assert.ok(tree)
    assert.equal(tree.rootNode.hasError, false, source.slice(0, 2000))
    return tree
}

// The lines of a text that are not in another one.
function newLines(before: string, after: string): string[] {
    const known = new Set(before.split('\n'))
    return after.split('\n').filter((line) => !known.has(line))
}

void test('a material says every part of its line, and is written the same', () => {
    const lines = {
        fr: 'c (Carreaux) aspect céramique 600 x 300, mat, joint 3 gris foncé, joints au tiers, damier noir, vertical, couleur blanc',
        en: 'c (Tiles) look tile 600 x 300, matte, joint 3 dark grey, joints at a third, chequered black, vertical, colour white',
    }
    for (const [language, line] of Object.entries(lines)) {
        const head = language === 'fr' ? 'projet (P), en français\n\nmatériaux' : 'project (P), in English\n\nmaterials'
        const source = `${head}\n    ${line} # noté\n`
        const words = wordsOfMaterial(treeOf(source), 'c')
        assert.ok(words)
        assert.equal(words.length, 600)
        assert.equal(words.height, 300)
        assert.equal(words.jointColour, language === 'fr' ? 'gris foncé' : 'dark grey')
        assert.equal(changeMaterial(treeOf(source), source, 'c', words), source)
        assert.equal(
            changeMaterial(treeOf(source), source, 'c', { text: 'Bois', look: 'x' }),
            `${head}\n    c (Bois) ${language === 'fr' ? 'aspect' : 'look'} x # noté\n`,
        )
    }
})

void test('every material of the examples is written as it was read', async () => {
    for (const name of ['Bungalow.fr', 'Bungalow.en', 'CondoTower.fr', 'Fallingwater.en', 'SmallHouse.fr']) {
        const source = await example(name)
        const tree = treeOf(source)
        const names = tree.rootNode.namedChildren
            .filter(({ type }) => type === 'material')
            .map((node) => node.childForFieldName('name')?.text ?? '')
        assert.ok(names.length > 3)
        for (const each of names) {
            const words = wordsOfMaterial(tree, each)
            assert.ok(words)
            assert.equal(changeMaterial(tree, source, each, words), source, `${name}: ${each}`)
        }
    }
})

void test('a material is added after the others, under a name of its own, then taken away', async () => {
    const source = await example('Bungalow.fr')
    const words: MaterialWords = { text: 'Chêne (blanc)', look: 'chêne blanc', finish: 'verni' }
    const first = addMaterial(treeOf(source), source, words)
    assert.equal(first.name, 'chene-blanc')
    assert.deepEqual(newLines(source, first.source), ['    chene-blanc (Chêne blanc) aspect chêne blanc, verni'])
    assert.equal(isUsed(treeOf(first.source), 'chene-blanc'), false)
    assert.equal(isUsed(treeOf(first.source), 'beton'), true)
    assert.equal(addMaterial(treeOf(first.source), first.source, words).name, 'chene-blanc-2')
    assert.equal(removeMaterial(treeOf(first.source), first.source, 'chene-blanc'), source)
})

void test('a material goes to a layer or to a whole type, in the place of another one or of none', async () => {
    for (const [name, of] of [
        ['Bungalow.fr', 'en'],
        ['Bungalow.en', 'of'],
        ['New.fr', 'en'],
    ]) {
        const source = await example(name)
        const places = placesOf(treeOf(source))
        assert.ok(places.length > 3)
        for (const { row, type, layer, material } of places) {
            assert.ok(type)
            const placed = placeMaterial(treeOf(source), source, row, 'essai')
            const line = placed.split('\n')[row]
            assert.deepEqual(newLines(source, placed), [line])
            assert.match(line, layer === undefined ? /: essai/ : new RegExp(`\\) ${of} essai(,|$)`))
            const after = placesOf(treeOf(placed)).find((place) => place.row === row)
            assert.equal(after?.material, 'essai', `${line} (${material})`)
        }
    }
})

void test('a project without materials gets its section', async () => {
    for (const language of ['fr', 'en']) {
        const source = await example(`New.${language}`)
        const look = language === 'fr' ? 'brique' : 'brick'
        const made = addMaterial(treeOf(source), source, { text: 'B', look })
        assert.deepEqual(
            newLines(source, made.source),
            language === 'fr'
                ? ['matériaux', '    brique (B) aspect brique']
                : ['materials', '    brick (B) look brick'],
        )
        assert.ok(wordsOfMaterial(treeOf(made.source), look))
    }
})

void test('every standard material gives a name the grammar reads', () => {
    for (const [header, look, at] of [
        ['matériaux', 'aspect', 'french'],
        ['materials', 'look', 'english'],
    ] as const) {
        treeOf(`${header}\n${library.map((each) => `    ${nameFrom(each[at])} (x) ${look} ${each[at]}`).join('\n')}\n`)
    }
})
