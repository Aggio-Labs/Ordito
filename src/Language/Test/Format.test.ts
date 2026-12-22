// Format.test.ts - tries the formatter of Voice Building Modeling and the translation of a project
// from one language to the other, on short texts and on the examples (npm run language:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Language, Parser } from 'web-tree-sitter'
import { format } from '../Format.ts'
import { isGuid } from '../Guid.ts'
import { wordIn } from '../Words.ts'

const root = new URL('../../../', import.meta.url)
await Parser.init()
const parser = new Parser()
const grammar = await Language.load(new URL('public/tree-sitter-vbm.wasm', root).pathname)
parser.setLanguage(grammar)

const guid = '2Tgm86dQDbijTx4Hb9xMwh'
const examples = [
    'SmallHouse',
    'WoodHouse',
    'Fallingwater',
    'Bungalow',
    'Triplex',
    'RowHouses',
    'School',
    'CondoTower',
    'TimberOffice',
    'Factory',
]

/** The text of an example. */
const example = (name: string): Promise<string> =>
    readFile(new URL(`Language/Examples/${name}.vbm`, root), 'utf8').then((text) => text.replaceAll('\r\n', '\n'))

// Formats a text, in its language or in another one.
function formatted(source: string, language?: 'fr' | 'en'): string {
    const tree = parser.parse(source)
    assert.ok(tree)
    return format(tree, source, language)
}

// A text without what is not translated: its comments and what is between parentheses.
function wordsOf(source: string): string[] {
    return source
        .split('\n')
        .filter((line) => !/^\s*(#|$)/.test(line))
        .map((line) => line.replace(/\(([^()]|\([^()]*\))*\)/g, '()'))
}

void test('the examples are written as the formatter writes them', async () => {
    for (const name of examples) {
        for (const language of ['fr', 'en']) {
            const source = await example(`${name}.${language}`)
            assert.equal(formatted(source), source, `${name}.${language}: npm run vbm:format`)
        }
    }
})

void test('an example translated is its twin', async () => {
    for (const name of examples) {
        const [french, english] = [await example(`${name}.fr`), await example(`${name}.en`)]
        assert.deepEqual(wordsOf(formatted(french, 'en')), wordsOf(english), `${name}, to English`)
        assert.deepEqual(wordsOf(formatted(english, 'fr')), wordsOf(french), `${name}, to French`)
        assert.equal(formatted(formatted(french, 'en'), 'fr'), french, `${name}, there and back`)
    }
})

void test('every word of the grammar has its twin', () => {
    const known = new Set<string>()
    for (let id = 0; id < grammar.nodeTypeCount; id++) {
        const word = grammar.nodeTypeForId(id)
        if (
            word &&
            !grammar.nodeTypeIsNamed(id) &&
            /\p{L}{2}|^à$/u.test(word) &&
            !/_(token|repeat)\d+$|^(_.*|end)$/.test(word)
        ) {
            known.add(word)
        }
    }
    assert.ok(known.size > 200)
    // Words that are only read as part of a phrase, and the units.
    const parts =
        'min mm cm W/m²K sur on to the axis at up face centré centrée centred centered with two slopes deux versants'
    const rules = ['look', 'finish', 'object_kind', 'roof', 'path', 'outline', 'contour', 'placement']
    assert.deepEqual(
        [...known].filter(
            (word) => !parts.split(' ').includes(word) && !rules.some((rule) => wordIn(word, rule, 'fr') !== undefined),
        ),
        [],
    )
})

void test('spaces, indentation, lengths and apostrophes take one form', () => {
    const source = [
        '',
        `projet (Essai),en français ;${guid}`,
        'niveaux',
        '  rdc (Rez)   à 0 ; 0TVkZW3sP8Jf1rYyZbQn4a',
        '  etage (Étage) à 2700.0 mm ; 0TVkZW3sP8Jf1rYyZbQn4b',
        '',
        '',
        'type porte P1 (Porte ,  dite "d’entrée")',
        '  géométrie: 0914 x 2032 mm',
        '  propriétés: extérieur,',
        '   transmission thermique 1.80 W/m²K   ',
        'au rdc',
        '  mur sud en M1, de A/1  à B/1 décalé 1.50 m est, face extérieure sur l’axe, jusqu’au etage ; 0TVkZW3sP8Jf1rYyZbQn4c',
        '      # La porte',
        '      porte P-1 en P1, centré à 900 ; 0TVkZW3sP8Jf1rYyZbQn4d # à voir',
        '',
        '',
    ].join('\n')
    const expected = [
        `projet (Essai), en français; ${guid}`,
        '',
        'niveaux',
        '    rdc (Rez) à 0; 0TVkZW3sP8Jf1rYyZbQn4a',
        '    etage (Étage) à 2700; 0TVkZW3sP8Jf1rYyZbQn4b',
        '',
        'type porte P1 (Porte ,  dite "d’entrée")',
        '    géométrie: 914 x 2032',
        '    propriétés: extérieure,',
        '            transmission thermique 1.80 W/m²K',
        '',
        'au rdc',
        "    mur sud en M1, de A/1 à B/1 décalé 1.5 m est, face extérieure sur l'axe, jusqu'à etage; 0TVkZW3sP8Jf1rYyZbQn4c",
        '        # La porte',
        '        porte P-1 en P1, centrée à 900; 0TVkZW3sP8Jf1rYyZbQn4d # à voir',
        '',
    ].join('\n')
    assert.equal(formatted(source), expected)
    assert.equal(formatted(expected), expected)
})

void test('what differs between the languages is translated', () => {
    const french = [
        `projet (Essai), en français; ${guid}`,
        '',
        'matériaux',
        '    roc (Grès) aspect roche, couleur gris clair',
        '    mare (Eau) aspect eau, couleur A9CFD6',
        '',
        'à mezzanine',
        '    versant V-1 en TC, contour A/1, C/1 et C/2,',
        "            pente 4/12 vers l'est, pied à 2600; 0TVkZW3sP8Jf1rYyZbQn4a",
        "    plan d'eau E1 en mare, contour A/1, C/1 et C/2; 0TVkZW3sP8Jf1rYyZbQn4b",
        '    rocher R1 en roc, à C/2, 2500 x 1800 x 1200; 0TVkZW3sP8Jf1rYyZbQn4c',
        "    semelle S1 en SE, le long de A/1 et C/1, centrée sur l'axe; 0TVkZW3sP8Jf1rYyZbQn4d",
        '    terrain T1 en roc, contour A/1, C/1 et C/2; 0TVkZW3sP8Jf1rYyZbQn4e',
        '        courbe à -3000, par A/1 et C/2',
        '',
    ].join('\n')
    const english = [
        `project (Essai), in English; ${guid}`,
        '',
        'materials',
        '    roc (Grès) look rock, colour light grey',
        '    mare (Eau) look water, colour A9CFD6',
        '',
        'on mezzanine',
        '    slope V-1 of TC, outline A/1, C/1 and C/2,',
        '            pitch 4/12 down to the east, foot at 2600; 0TVkZW3sP8Jf1rYyZbQn4a',
        '    water E1 of mare, outline A/1, C/1 and C/2; 0TVkZW3sP8Jf1rYyZbQn4b',
        '    rock R1 of roc, at C/2, 2500 x 1800 x 1200; 0TVkZW3sP8Jf1rYyZbQn4c',
        '    footing S1 of SE, along A/1 and C/1, centred on the axis; 0TVkZW3sP8Jf1rYyZbQn4d',
        '    terrain T1 of roc, outline A/1, C/1 and C/2; 0TVkZW3sP8Jf1rYyZbQn4e',
        '        contour at -3000, through A/1 and C/2',
        '',
    ].join('\n')
    assert.equal(formatted(french), french)
    assert.equal(formatted(french, 'en'), english)
    // The gender of a level is not known: `au mezzanine` is put right by hand, and then kept.
    assert.equal(formatted(english, 'fr'), french.replace('à mezzanine', 'au mezzanine'))
})

void test('an object without a guid gets its own, and a guid copied is replaced', () => {
    const wall = (name: string, end: string): string => `    wall ${name} of M, from A/1 to B/1, height 2400${end}`
    const source = [
        'project (Test), in English',
        '    building (House)',
        'on rdc',
        wall('one', `; ${guid} # kept`),
        wall('two', `; ${guid}`),
        wall('three', ' # new'),
        '    slab D of P, outline A/1, B/1,',
        '        B/2 and A/2',
        '        void T, outline A/1, B/1 and B/2',
        `    tree A, conifer, at A/1, height 9 m; 9${guid.slice(1)}`,
    ].join('\n')
    const text = formatted(source)
    const guids = [...text.matchAll(/; ([\w$]{22})(?= #|$)/gm)].map(([, found]) => found)
    assert.equal(guids.length, 8)
    assert.equal(new Set(guids).size, 8)
    assert.ok(guids.every(isGuid))
    assert.match(text, new RegExp(`wall one .*; ${guid} # kept`))
    assert.match(text, /wall three .*; [\w$]{22} # new/)
    assert.match(text, /B\/2 and A\/2; /)
    assert.equal(formatted(text), text)
})

void test('a line that cannot be read keeps its words, and the lines under it their place', () => {
    const source = [
        `project (Test), in English; ${guid}`,
        'on rdc',
        '  wall  sud of,  from A/1 up  to',
        `      door D of P, centred at 900; 0TVkZW3sP8Jf1rYyZbQn4a`,
        '',
    ].join('\n')
    assert.equal(
        formatted(source),
        [
            `project (Test), in English; ${guid}`,
            '',
            'on rdc',
            '    wall  sud of,  from A/1 up  to',
            '        door D of P, centred at 900; 0TVkZW3sP8Jf1rYyZbQn4a',
            '',
        ].join('\n'),
    )
    assert.equal(formatted(''), '\n')
})
