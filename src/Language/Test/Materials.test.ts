// Materials.test.ts - tries the standard looks and colours of Voice Building Modeling: the grammar
// knows each one in both languages, and a project may lay them its own way (npm run language:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Language, Parser } from 'web-tree-sitter'
import { layingOf, lookNames, lookOf } from '../Catalogue.ts'
import { colourNames, colourOf } from '../Colours.ts'
import { format } from '../Format.ts'

await Parser.init()
const parser = new Parser()
const grammar = new URL('../../../public/tree-sitter-vbm.wasm', import.meta.url).pathname
parser.setLanguage(await Language.load(grammar))

// Writes a text in a language, once it is sure that the grammar reads it.
function translated(source: string, language: 'fr' | 'en'): string {
    const tree = parser.parse(source)
    assert.ok(tree)
    assert.equal(tree.rootNode.hasError, false, source)
    return format(tree, source, language)
}

// The materials section of a project, each material after its number.
function section(header: string, materials: string[]): string {
    return `${header}\n${materials.map((material, index) => `    m${index} (x) ${material}`).join('\n')}\n`
}

void test('the grammar reads every look, and gives its twin in the other language', () => {
    const french = section(
        'matériaux',
        lookNames.map(([name]) => `aspect ${name}`),
    )
    const english = section(
        'materials',
        lookNames.map(([, name]) => `look ${name}`),
    )
    assert.equal(translated(french, 'en'), english)
    assert.equal(translated(english, 'fr'), french)
    assert.ok(lookNames.every(([french, english]) => lookOf(french) === english && lookOf(english) === english))
})

void test('every colour has its twin, light or dark on its own side', () => {
    const french = section(
        'matériaux',
        colourNames.map(([name]) => `aspect brique, joint 10 ${name} clair, couleur ${name} foncé`),
    )
    const english = section(
        'materials',
        colourNames.map(([, name]) => `look brick, joint 10 light ${name}, colour dark ${name}`),
    )
    assert.equal(translated(french, 'en'), english)
    assert.equal(translated(english, 'fr'), french)
    assert.ok(colourNames.every(([french, english]) => colourOf(french) === colourOf(english)))
})

void test('a material is laid as its look, but for what the project says', () => {
    assert.equal(layingOf('concrete', {}), undefined)
    assert.equal(layingOf('siding', { height: 200 })?.height, 200)
    assert.equal(layingOf('siding', { height: 200 })?.length, layingOf('siding', {})?.length)
    assert.equal(layingOf('marble', { height: 300 })?.length, 300)
    assert.deepEqual(
        layingOf('wood', { length: 900, height: 150, joint: 2, courses: 'herringbone', isVertical: undefined }),
        {
            length: 900,
            height: 150,
            joint: 2,
            courses: 'herringbone',
            isVertical: undefined,
            jointColour: undefined,
        },
    )
})
