// Compare.test.ts - tries what is found to have changed between two versions of a project, and what
// each side shows of it (npm run view:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { Language, Parser } from 'web-tree-sitter'
import type * as Compare from '../Compare'
import type { Item } from '../Language/Geometry'
import type { Project, read } from '../Language/Model'
import { format } from '../Language/Format.ts'
import { merge } from '../Merge.ts'
import { nameOf } from '../Visibility.ts'

const root = new URL('../../', import.meta.url)
// Vite reads the code of the application as the page does.
const server = await createServer({
    root: root.pathname,
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    logLevel: 'error',
})
after(() => server.close())
const { compare, buildSide, elementOf, straysOf } = (await server.ssrLoadModule('/src/Compare.ts')) as typeof Compare
const model = (await server.ssrLoadModule('/src/Language/Model.ts')) as { read: typeof read }

// The materials draw their patterns on a canvas, which this computer has not: what they draw is of no
// use here.
const pen: unknown = new Proxy(() => undefined, {
    get: (_, name) => (name === 'width' ? 1 : name === 'data' ? [] : pen),
    apply: () => pen,
})
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } })

await Parser.init()
const parser = new Parser()
parser.setLanguage(await Language.load(new URL('public/tree-sitter-vbm.wasm', root).pathname))

const example = (name: string): Promise<string> =>
    readFile(new URL(`Language/Examples/${name}.vbm`, root), 'utf8').then((source) => source.replaceAll('\r\n', '\n'))
const house = await example('SmallHouse.fr')

// Reads a text, in a language when one is given.
function readText(source: string, language?: 'fr' | 'en'): Project {
    let tree = parser.parse(source)
    assert.ok(tree)
    if (language) {
        tree = parser.parse(format(tree, source, language))
        assert.ok(tree)
    }
    return model.read(tree).project
}

// Replaces a part of the house, which must be there.
function change(from: string | RegExp, to: string, source = house): string {
    const changed = source.replace(from, to)
    assert.notEqual(changed, source, `nothing to change: ${from}`)
    return changed
}

// Says each change in a few words: `changed sud size`.
function said(before: string, after: string): string[] {
    return compare(readText(before), readText(after))
        .map(({ status, before: old, after: next, aspects }) => [status, nameOf((next ?? old)!), ...aspects].join(' '))
        .sort()
}

void test('two versions that build the same have no change', () => {
    assert.deepEqual(said(house, house), [])
    assert.deepEqual(said(house, change('# Porte arrière à confirmer avec le client.', '# Confirmée.')), [])
    // The same places, written from other grids.
    assert.deepEqual(said(house, change('de A/1 à B/1', 'de B/1 décalé -10000 est à B/1')), [])
    // A type with a new name.
    assert.deepEqual(said(house, house.replaceAll('F2', 'F20')), [])
})

void test('a window and a wall added, changed or removed are found', () => {
    const window = /\n {8}fenêtre F-102 .*/
    assert.deepEqual(said(house, change(window, '')), ['removed F-102'])
    assert.deepEqual(said(change(window, ''), house), ['added F-102'])
    assert.deepEqual(said(house, change('F-102 en F2, centrée à 3600', 'F-102 en F2, centrée à 3900')), [
        'changed F-102 place',
    ])
    const inner = "\n    mur cloison en M1, de A/1 décalé 0 est 4000 nord à B/1 décalé 0 est 4000 nord, jusqu'au toit"
    assert.deepEqual(said(house, change(/(?=\n {4}note N-1)/, inner)), ['added cloison'])
})

void test('a new name is a change of the same element', () => {
    assert.deepEqual(said(house, change('fenêtre F-102', 'fenêtre F-900')), ['changed F-900 name'])
})

void test('an element whose guid was written again is found by its name', () => {
    assert.deepEqual(said(house, change('28xOADLVnBTv0As74UPxbm', '28xOADLVnBTv0As74UPxbn')), [])
})

void test('what a grid, a level or a type changes shows on the elements', () => {
    const wider = said(house, change('B à x 10000', 'B à x 10300'))
    assert.ok(wider.includes('changed sud size'), wider.join())
    assert.ok(wider.includes('changed est place'), wider.join())
    assert.ok(wider.includes('changed F-102 place'), wider.join())
    assert.ok(!wider.some((words) => words.includes('ouest')), wider.join())

    const higher = said(house, change('toit (Toit) à 2700', 'toit (Toit) à 3000'))
    assert.ok(higher.includes('changed sud size'), higher.join())
    assert.ok(higher.includes('changed T1 place'), higher.join())
    assert.ok(!higher.some((words) => words.includes('F-10')), higher.join())

    const layers = said(house, change('140 structure', '184 structure'))
    assert.deepEqual(layers, ['changed est make', 'changed nord make', 'changed ouest make', 'changed sud make'])
    assert.deepEqual(said(house, change('géométrie: 1200 x 1000', 'géométrie: 1200 x 1100')), ['changed F-102 size'])
    assert.deepEqual(said(house, change('allège 900, linteau', 'allège 800, linteau')), ['changed F-101 place'])
})

void test('a project translated has no change', async () => {
    for (const name of ['SmallHouse', 'WoodHouse', 'Fallingwater', 'Triplex']) {
        const source = await example(`${name}.fr`)
        const translated = format(parser.parse(source)!, source, 'en')
        assert.deepEqual(compare(readText(source, 'en'), readText(translated)), [], name)
    }
})

void test('the newer side also shows what was removed, once and at its place', () => {
    const [before, after] = [readText(house), readText(change(/\n {8}fenêtre F-102 .*/, ''))]
    const changes = compare(before, after)
    const namesOf = (side: Compare.Side): string[] => {
        const names: string[] = []
        buildSide(before, after, changes, side).traverse((object) => {
            const item = object.userData.item as Item | undefined
            if (item && !names.includes(nameOf(item))) {
                names.push(nameOf(item))
            }
        })
        return names.sort()
    }
    assert.deepEqual(namesOf('after'), namesOf('before'))

    // A wall removed goes with its windows; the others stay the ones of the newer version.
    const without = readText(change(/\n {4}mur est en M1.*\n.*F-102.*/, ''))
    const gone = compare(before, without).filter(({ status }) => status === 'removed')
    assert.deepEqual(gone.map((one) => nameOf(one.before!)).sort(), ['F-102', 'est'])
    const shown = buildSide(before, without, compare(before, without), 'after')
    const walls = shown.children.filter((object) => (object.userData.item as Item | undefined)?.kind === 'wall')
    assert.equal(walls.length, 4)
    const east = walls.find((object) => elementOf(object.userData.item as Item) === elementOf(gone[0].before!))
    assert.ok(east)
})

void test('the changes of a version are taken out of a later one, which keeps its own', () => {
    const moved = change('F-102 en F2, centrée à 3600', 'F-102 en F2, centrée à 3900')
    const later = change('fenêtre F-103 en F3, centrée à 3100', 'fenêtre F-103 en F3, centrée à 3300', moved)
    const undone = merge(moved, later, house)
    assert.ok(undone)
    assert.deepEqual(said(house, undone), ['changed F-103 place'])
    assert.equal(merge(moved, house, house), house, 'what is already undone stays so')

    const again = change('F-102 en F2, centrée à 3900', 'F-102 en F2, centrée à 4200', moved)
    assert.equal(merge(moved, again, house), undefined, 'the same line changed since')
})

void test('a window added since in a wall taken out does not go to another wall', () => {
    const wall =
        "    mur cloison en M1, de A/1 décalé 0 est 4000 nord à B/1 décalé 0 est 4000 nord, jusqu'au toit; 1URNaxUIb8w8sMlLTiB7xe\n"
    const window = '        fenêtre F-200 en F2, centrée à 3000; 1URNaxUIb8w8sMlLTiB7xf\n'
    const before = house
    const added = change(/(?= {4}note N-1)/, wall)
    const later = change(wall, wall + window, added)
    const undone = merge(added, later, before)
    assert.ok(undone, 'no line is changed twice')
    const strays = straysOf(readText(later), readText(undone), compare(readText(before), readText(added)))
    assert.deepEqual(strays.map(nameOf), ['F-200'])

    const other = change('F-102 en F2, centrée à 3600', 'F-102 en F2, centrée à 3900', added)
    const fine = merge(added, other, before)
    assert.ok(fine)
    assert.deepEqual(straysOf(readText(other), readText(fine), compare(readText(before), readText(added))), [])
})
