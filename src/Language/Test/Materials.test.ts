// Materials.test.ts - tries the standard looks and colours of Voice Building Modeling: the grammar
// knows each one in both languages, and a project may lay them its own way (npm run language:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Language, Parser } from 'web-tree-sitter'
import { type catalogue, finishNames, layingOf, standardOf, type Laying } from '../Catalogue.ts'
import { colourNames, colourOf } from '../Colours.ts'
import { format } from '../Format.ts'
import { groupNames, library, standingOf } from '../Library.ts'
import { materialList } from '../List.ts'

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

void test('the grammar reads every standard material, and gives its twin in the other language', () => {
    const french = section(
        'matériaux',
        library.map(({ french }) => `aspect ${french}`),
    )
    const english = section(
        'materials',
        library.map(({ english }) => `look ${english}`),
    )
    assert.equal(translated(french, 'en'), english)
    assert.equal(translated(english, 'fr'), french)
})

void test('there are more than 350 standard materials, each with a name of its own', () => {
    assert.ok(library.length >= 350, String(library.length))
    for (const standing of library) {
        assert.equal(standingOf(standing.french), standing)
        assert.equal(standingOf(standing.english), standing)
        assert.ok(standing.group in groupNames)
    }
    assert.equal(standingOf('kryptonite'), undefined)
})

void test('the pages of the guide list every standard material', async () => {
    for (const [language, name] of [
        ['fr', 'Materials.fr.md'],
        ['en', 'Materials.md'],
    ] as const) {
        const page = await readFile(new URL(`../../../Language/${name}`, import.meta.url), 'utf8')
        assert.equal(page, materialList(language), `${name}: npm run materials:list`)
    }
})

void test('a material has a finish, a laying and a second colour in both languages', () => {
    const layings = ['en chevrons', 'en panier', 'en hexagones', 'en pastilles', 'en écailles']
    const inEnglish = ['in chevrons', 'in basket weave', 'in hexagons', 'in rounds', 'in scales']
    const french = section('matériaux', [
        ...finishNames.map(([name]) => `aspect chêne blanc, ${name}, couleur sauge`),
        ...layings.map((name) => `aspect céramique 100, mat, ${name}`),
        'aspect céramique 300, joint 3 gris, damier noir foncé, couleur blanc',
    ])
    const english = section('materials', [
        ...finishNames.map(([, name]) => `look white oak, ${name}, colour sage`),
        ...inEnglish.map((name) => `look tile 100, matte, ${name}`),
        'look tile 300, joint 3 grey, chequered dark black, colour white',
    ])
    assert.equal(translated(french, 'en'), english)
    assert.equal(translated(english, 'fr'), french)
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

// How a look is usually laid.
function usual(look: keyof typeof catalogue): Laying | undefined {
    return standardOf(look).laying
}

void test('a material is laid as its look, but for what the project says', () => {
    assert.equal(layingOf(usual('concrete'), {}), undefined)
    assert.equal(layingOf(usual('siding'), { height: 200 })?.height, 200)
    assert.equal(layingOf(usual('siding'), { height: 200 })?.length, layingOf(usual('siding'), {})?.length)
    assert.equal(layingOf(usual('marble'), { height: 300 })?.length, 300)
    assert.deepEqual(
        layingOf(usual('wood'), { length: 900, height: 150, joint: 2, courses: 'herringbone', isVertical: undefined }),
        {
            length: 900,
            height: 150,
            joint: 2,
            courses: 'herringbone',
            isVertical: undefined,
            jointColour: undefined,
            otherColour: undefined,
        },
    )
})
