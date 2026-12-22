// Stairs.test.ts - tries the drawing of the stairs: each one touches the floor it goes to, is as
// wide as its type says, and has its guards on the sides the text gives (npm run language:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { Box3, type Group } from 'three'
import { createServer } from 'vite'
import { Language, Parser } from 'web-tree-sitter'
import type { build } from '../Geometry'
import type { read } from '../Model'

// The textures are drawn on a canvas, which only a browser has.
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => null }) } })

const root = new URL('../../../', import.meta.url)
const server = await createServer({
    root: root.pathname,
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    logLevel: 'error',
})
after(() => server.close())
const model = (await server.ssrLoadModule('/src/Language/Model.ts')) as { read: typeof read }
const geometry = (await server.ssrLoadModule('/src/Language/Geometry.ts')) as { build: typeof build }

await Parser.init()
const parser = new Parser()
parser.setLanguage(await Language.load(new URL('public/tree-sitter-vbm.wasm', root).pathname))

// Draws a stair of 16 steps that goes 4500 east and 2800 up, and gives the box around it, in
// millimetres: the south is the right of a person going up.
function boxOf(shape: string, railings = ''): Record<'east' | 'top' | 'north' | 'south', number> {
    const tree = parser.parse(`projet (Essai), en français

grilles
    A à x 0
    B à x 4500
    1 à y 0

niveaux
    rdc (Rez-de-chaussée) à 0

type escalier ES (Escalier)
    géométrie: ${shape}

au rdc
    escalier E-1 en ES, de A/1 à B/1, hauteur 2800, 16 marches${railings}
`)
    assert.ok(tree)
    const { project, problems } = model.read(tree)
    assert.deepEqual(problems, [])
    const group: Group = geometry.build(project)
    const stair = group.getObjectByName('E-1')
    assert.ok(stair)
    const { min, max } = new Box3().setFromObject(stair)
    const [east, top, north, south] = [max.x, max.y, -min.z, max.z].map((value) => Math.round(value * 1000))
    return { east, top, north, south }
}

void test('the last step of a stair touches the floor it goes to', () => {
    for (const shape of ['largeur 915, limons 12', 'largeur 915, limons crantés 38', 'largeur 915']) {
        const { east, top } = boxOf(shape)
        assert.deepEqual([east, top], [4500, 2800], shape)
    }
})

void test('the width of a stair is the one of its steps: the boards are beside them, or under them', () => {
    assert.equal(boxOf('largeur 915, limons 12').south, 470)
    assert.equal(boxOf('largeur 915, limons crantés 38').south, 458)
})

void test('a guard and a handrail stand on the side the text says, at their height', () => {
    const left = boxOf('largeur 915, limons 12, garde-corps 920', ', garde-corps à gauche')
    assert.deepEqual([left.north, left.south, left.top], [484, 470, 3720])
    const both = boxOf('largeur 915, limons 12, garde-corps 1070', ', garde-corps des deux côtés')
    assert.deepEqual([both.north, both.south, both.top], [484, 484, 3870])
    const handrail = boxOf('largeur 915, limons 12', ', main courante à droite')
    assert.deepEqual([handrail.north, handrail.south, handrail.top], [470, 470, 3720])
})
