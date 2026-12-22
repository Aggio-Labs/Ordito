// Street.test.ts - tries what a street is made of: its curbs, its markings, its shapes in both
// languages, and the ground dug under what is laid on it (npm run language:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { Box3, Mesh, Raycaster, Vector3, type Group, type Object3D } from 'three'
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

// Draws the objects of a lot of 20 m by 10 m, whose text has no problem.
function draw(types: string, objects: string, language: 'fr' | 'en' = 'fr'): Group {
    const [header, on] =
        language === 'fr'
            ? [
                  'projet (Essai), en français\n\ngrilles\n    A à x 0\n    B à x 20000\n    1 à y 0\n    2 à y 10000\n\nniveaux\n    rdc (Rez-de-chaussée) à 0',
                  'au rdc',
              ]
            : [
                  'project (Trial), in English\n\ngrids\n    A at x 0\n    B at x 20000\n    1 at y 0\n    2 at y 10000\n\nlevels\n    rdc (Ground floor) at 0',
                  'on rdc',
              ]
    const tree = parser.parse(`${header}\n\n${types}\n\n${on}\n${objects}\n`)
    assert.ok(tree)
    const { project, problems } = model.read(tree)
    assert.deepEqual(problems, [])
    return geometry.build(project)
}

function named(group: Group, name: string): Object3D {
    const found = group.getObjectByName(name)
    assert.ok(found, name)
    return found
}

// The box around an object, in millimetres.
function boxOf(object: Object3D): { size: number[]; bottom: number; top: number } {
    const { min, max } = new Box3().setFromObject(object)
    const round = (value: number): number => Math.round(value * 1000)
    return {
        size: [round(max.x - min.x), round(max.z - min.z), round(max.y - min.y)],
        bottom: round(min.y),
        top: round(max.y),
    }
}

void test('a curb is laid by its top, level with the sidewalk', () => {
    const type = 'type bordure BO (Bordure)\n    géométrie: 150 x 450'
    const group = draw(type, "    bordure BO-1 en BO, le long de A/1 et B/1, centrée sur l'axe, dessus à -20")
    assert.deepEqual(boxOf(named(group, 'BO-1')), { size: [20000, 150, 450], bottom: -470, top: -20 })
})

void test('a marking is a line along its path, or strokes at a step', () => {
    const line = draw(
        'type marquage LI (Ligne)\n    géométrie: largeur 100',
        '    marquage LI-1 en LI, le long de A/1 et B/1, base -170',
    )
    assert.deepEqual(boxOf(named(line, 'LI-1')).size, [20000, 100, 4])

    // Lines of stalls: 8 strokes from 0 to 18200, each 100 wide and 5500 long.
    const stalls = draw(
        'type marquage CA (Cases)\n    géométrie: 100 x 5500',
        '    marquage CA-1 en CA, le long de A/1 et B/1, base -170, aux 2600',
    )
    assert.deepEqual(boxOf(named(stalls, 'CA-1')), { size: [18300, 5500, 4], bottom: -170, top: -166 })
})

const shapes: [string, string, string][] = [
    ['lampadaire', 'street light', '180 x 1900 x 8000'],
    ["borne d'incendie", 'fire hydrant', '400 x 400 x 900'],
    ['regard', 'manhole', '1200 x 1200 x 3000'],
    ['puisard', 'catch basin', '600 x 600 x 1800'],
    ['poteau électrique', 'utility pole', '2400 x 300 x 10500'],
    ['panneau', 'sign', '600 x 60 x 2700'],
    ["panneau d'arrêt", 'stop sign', '600 x 60 x 2700'],
    ['panneau réservé', 'reserved parking sign', '300 x 60 x 2400'],
    ["panneau d'interdiction", 'no parking sign', '300 x 60 x 2600'],
    ["grille d'arbre", 'tree grate', '1500 x 1500 x 40'],
    ['banc', 'park bench', '1800 x 600 x 850'],
    ['support à vélos', 'bike rack', '2400 x 60 x 850'],
]

void test('each shape of a street is drawn the same from both languages, at its height', () => {
    for (const [french, english, size] of shapes) {
        const fr = draw(
            `type appareil AP (Essai)\n    géométrie: forme ${french}, ${size}`,
            '    appareil AP-1 en AP, à A/1, base -20',
        )
        const en = draw(
            `type device AP (Trial)\n    geometry: shape ${english}, ${size}`,
            '    device AP-1 of AP, at A/1, base -20',
            'en',
        )
        const box = boxOf(named(fr, 'AP-1'))
        assert.deepEqual(boxOf(named(en, 'AP-1')), box, english)
        const height = Number(size.split(' x ')[2])
        assert.ok(Math.abs(box.size[2] - height) <= height * 0.05, `${english}: ${box.size[2]} for ${height}`)
    }
})

// The elevation of the ground under a point, in millimetres.
function groundAt(ground: Object3D, x: number, y: number): number {
    ground.updateMatrixWorld(true)
    const ray = new Raycaster(new Vector3(x / 1000, 50, -y / 1000), new Vector3(0, -1, 0))
    const hit = ray.intersectObject(ground, true).find(({ object }) => object instanceof Mesh)
    assert.ok(hit)
    return Math.round(hit.point.y * 1000)
}

void test('the ground is dug under a slab and a curb, not in a void nor beside them', () => {
    const types = `matériaux
    gazon (Gazon) aspect herbe

type dalle TR (Trottoir)
    géométrie: épaisseur 150

type bordure BO (Bordure)
    géométrie: 150 x 450

type appareil RE (Regard)
    géométrie: forme regard, 1200 x 1200 x 3000`
    const objects = `    terrain TE en gazon, contour A/1, B/1, B/2 et A/2
        courbe à 0, par A/1, B/1, B/2, A/2 et A/1
    dalle TR-1 en TR, contour A/1 décalé 5000 est 3000 nord, A/1 décalé 15000 est 3000 nord,
            A/1 décalé 15000 est 7000 nord et A/1 décalé 5000 est 7000 nord, dessus à -20
        trémie T-1, contour A/1 décalé 9000 est 4000 nord, A/1 décalé 11000 est 4000 nord,
                A/1 décalé 11000 est 6000 nord et A/1 décalé 9000 est 6000 nord
    bordure BO-1 en BO, le long de A/1 décalé 5000 est 2925 nord et A/1 décalé 15000 est 2925 nord,
            centrée sur l'axe, dessus à -20
    appareil RE-1 en RE, à A/1 décalé 2000 est 8000 nord, base -3000`
    const ground = named(draw(types, objects), 'TE')
    assert.equal(groundAt(ground, 7000, 5000), -170)
    assert.equal(groundAt(ground, 7010, 2925), -470)
    for (const [x, y] of [
        [10000, 5000],
        [7000, 2500],
        [17000, 5000],
    ]) {
        assert.ok(Math.abs(groundAt(ground, x, y)) <= 25, `${x}, ${y}`)
    }
    // It is cut 300 under the deepest manhole.
    assert.equal(boxOf(ground).bottom, -3300)
})

void test('the ground of an example stays light, however many pavings lie on it', async () => {
    for (const name of ['RowHouses', 'TimberOffice']) {
        const tree = parser.parse(await readFile(new URL(`Language/Examples/${name}.fr.vbm`, root), 'utf8'))
        assert.ok(tree)
        let faces = 0
        named(geometry.build(model.read(tree).project), 'TER').traverse((part) => {
            if (part instanceof Mesh) {
                const { index, attributes } = (part as Mesh).geometry
                faces += (index ?? attributes.position).count / 3
            }
        })
        assert.ok(faces < 100_000, `${name}: ${faces}`)
    }
})
