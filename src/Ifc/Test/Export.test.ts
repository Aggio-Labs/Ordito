// Export.test.ts - tries the export to IFC on the example projects: opens each model with web-ifc,
// as another tool would, and checks what is in it and that its guids stay the same (npm run ifc:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import * as WebIfc from 'web-ifc'
import { Language, Parser } from 'web-tree-sitter'
import type { exportIfc, IfcModel } from '../Export'
import type { read } from '../../Language/Model'

// The textures are drawn on a canvas, which only a browser has: the export does not use them.
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => null }) } })

const root = new URL('../../../', import.meta.url)
// Vite reads the code of the application as the page does.
const server = await createServer({
    root: root.pathname,
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    logLevel: 'error',
})
after(() => server.close())
const model = (await server.ssrLoadModule('/src/Language/Model.ts')) as { read: typeof read }
const exporter = (await server.ssrLoadModule('/src/Ifc/Export.ts')) as { exportIfc: typeof exportIfc }

await Parser.init()
const parser = new Parser()
parser.setLanguage(await Language.load(new URL('public/tree-sitter-vbm.wasm', root).pathname))

const api = new WebIfc.IfcAPI()
await api.Init()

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

// Reads the project of a text, and its problems.
function readProject(source: string): ReturnType<typeof read> {
    const tree = parser.parse(source)
    assert.ok(tree)
    return model.read(tree)
}

// Exports the project of a text, always at the same date.
function exported(source: string): IfcModel {
    return exporter.exportIfc(readProject(source).project, 'test.ifc', new Date(0))
}

// The guids of a model, each with its class and its name.
function guidsOf(text: string): Map<string, string> {
    const lines = [...text.matchAll(/^#\d+=(IFC\w+)\('([0-3][\w$]{21})',\$,('(?:[^']|'')*'|\$)/gm)]
    const guids = new Map(lines.map(([, entity, guid, name]) => [guid, `${entity} ${name}`]))
    assert.equal(guids.size, lines.length, 'each guid is used once')
    return guids
}

// How many lines of a class a model has, once opened by web-ifc.
function countIn(text: string, ...types: number[]): number[] {
    const id = api.OpenModel(new TextEncoder().encode(text))
    const counts = types.map((type) => api.GetLineIDsWithType(id, type).size())
    api.CloseModel(id)
    return counts
}

void test('the examples open in another reader, with every object', async () => {
    for (const name of examples) {
        const source = await example(`${name}.fr`)
        const { project, problems } = readProject(source)
        assert.deepEqual(problems, [], name)
        const { text, missing } = exported(source)
        assert.deepEqual(missing, [], name)
        const openings = project.walls.flatMap((wall) => wall.openings)
        const doors = openings.filter((opening) => opening.kind === 'door').length
        // Each roof closed by gables has two walls more.
        const walls = project.walls.length + 2 * project.roofs.filter((roof) => roof.gables).length
        const voids = project.objects.flatMap((object) => object.voids).length
        assert.deepEqual(
            countIn(
                text,
                ...[WebIfc.IFCWALL, WebIfc.IFCDOOR, WebIfc.IFCWINDOW],
                ...[WebIfc.IFCOPENINGELEMENT, WebIfc.IFCBUILDINGSTOREY],
            ),
            [walls, doors, openings.length - doors, openings.length + voids, project.levels.length],
            name,
        )
    }
})

void test('a guid is the same at each export, in French and in English', async () => {
    for (const name of ['SmallHouse', 'WoodHouse', 'Fallingwater']) {
        const [french, english] = [await example(`${name}.fr`), await example(`${name}.en`)]
        assert.equal(exported(french).text, exported(french).text)
        // What says that things are made of a material without a name is known by its words, which are translated.
        const [ours, theirs] = [french, english].map((source) =>
            [...guidsOf(exported(source).text)]
                .filter(([, name]) => !name.startsWith('IFCRELASSOCIATESMATERIAL'))
                .map(([guid]) => guid)
                .sort(),
        )
        assert.deepEqual(ours, theirs, name)
    }
})

void test('the guids of the text are those of the model', async () => {
    const source = await example('WoodHouse.fr')
    const guids = guidsOf(exported(source).text)
    const written = [...source.matchAll(/; ([0-3][\w$]{21})$/gm)].map(([, guid]) => guid)
    assert.ok(written.length > 300)
    assert.deepEqual(
        written.filter((guid) => !guids.has(guid)),
        [],
    )
})

void test('a change leaves the guids of the rest as they were', async () => {
    const source = await example('SmallHouse.fr')
    const before = guidsOf(exported(source).text)
    const longer = source.replace('B à x 10000', 'B à x 12000')
    assert.notEqual(longer, source)
    const after = guidsOf(exported(longer).text)
    const named = [...before].filter(([, name]) => /^IFC(WALL|DOOR|WINDOW|SLAB|ROOF|WALLTYPE) /.test(name))
    assert.ok(named.length > 10)
    for (const [guid, name] of named) {
        assert.equal(after.get(guid), name)
    }
})

void test('a line may ask for its class, and a guid copied is replaced', () => {
    const wall = (name: string, end: string): string =>
        `    wall ${name} of M, from A/1 to B/1, height 2400${end}; 2Tgm86dQDbijTx4Hb9xMwh`
    const { text, count } = exported(
        [
            "project (Client's café), in English",
            'grids\n    A at x 0\n    B at x 4000\n    1 at y 0\n    2 at y 3000',
            'levels\n    rdc (Ground) at 0',
            'type wall M (Glass)\n    layers, from the outside in\n        24 finish (Glass)\n    properties: exterior',
            `on rdc\n${wall('one', '')}\n${wall('two', ', IFC class IfcCurtainWall')}\n`,
        ].join('\n'),
    )
    assert.equal(count, 2)
    assert.deepEqual(countIn(text, WebIfc.IFCWALL, WebIfc.IFCCURTAINWALL, WebIfc.IFCCURTAINWALLTYPE), [1, 1, 1])
    assert.match(text, /IFCPROJECT\('[^']+',\$,'Client''s caf\\X2\\00E9\\X0\\'/)
    assert.match(guidsOf(text).get('2Tgm86dQDbijTx4Hb9xMwh') ?? '', /'one'/)
})

void test('a slope has its rafters and its holes, and the wall under it is cut on the rake', () => {
    const { text, count, missing } = exported(
        [
            'project (Shed), in English',
            'grids\n    A at x 0\n    B at x 4000\n    1 at y 0\n    2 at y 3000',
            'levels\n    rdc (Ground) at 0',
            'type wall M (Framed)\n    layers, from the outside in\n        11 sheathing (OSB)',
            '        140 structure (2x6), studs 38 every 400',
            'type wall S (Solid)\n    layers, from the outside in\n        190 structure (Block)',
            'type roof T (Rafters)\n    layers, from the top down\n        16 sheathing (Plywood)',
            '        286 structure (2x12), rafters 38 every 600',
            'on rdc',
            '    slope V of T, outline A/1, B/1, B/2 and A/2, pitch 6/12 down to the west, foot at 2400',
            '        void O, outline A/1 offset 1000 east 1000 north, A/1 offset 2000 east 1000 north, ' +
                'A/1 offset 2000 east 2000 north and A/1 offset 1000 east 2000 north',
            '    wall one of M, from A/1 to B/1, under V',
            '    wall two of S, from B/2 to A/2, under V\n',
        ].join('\n'),
    )
    assert.deepEqual([count, missing], [3, []])
    const [walls, slabs, holes] = countIn(text, WebIfc.IFCWALL, WebIfc.IFCSLAB, WebIfc.IFCOPENINGELEMENT)
    assert.deepEqual([walls, slabs, holes], [2, 1, 1])
    assert.match(text, /=IFCSLABTYPE\(.*\.ROOF\.\);/)
    // The edges of the roof and one each 600 mm, and the wall framed as the others are.
    assert.ok((text.match(/=IFCMEMBER\(.*\.RAFTER\.\);/g) ?? []).length >= 6)
    assert.ok((text.match(/=IFCMEMBER\(.*\.STUD\.\);/g) ?? []).length >= 11)
    // The highest point of the block wall is the underside of the slope at its high end.
    const heights = [...text.matchAll(/IFCCARTESIANPOINTLIST3D\(\((.*)\)\);/g)].flatMap(([, points]) =>
        [...points.matchAll(/,([-\d.]+)\)/g)].map(([, height]) => Number(height)),
    )
    assert.ok(Math.max(...heights) >= 4400)
})

void test('the site keeps its place, its true north and its climate', async () => {
    const { text } = exported(await example('Triplex.fr'))
    const [site] = /^#\d+=IFCSITE\(.*$/m.exec(text) ?? []
    assert.match(site ?? '', /\(45,31,30,0\),\(-73,-34,-48,0\),48000\.,\$,#\d+\);$/)
    assert.match(text, /=IFCPOSTALADDRESS\(\.SITE\.,/)
    assert.match(text, /=IFCDIRECTION\(\(0\.838670568,0\.544639035\)\);/)
    assert.match(text, /'HeatingDryBulb',\$,IFCTHERMODYNAMICTEMPERATUREMEASURE\(250\.15\)/)
    assert.match(text, /'PrevailingWindDirection',\$,IFCPLANEANGLEMEASURE\(3\.926990817\)/)
})

void test('a line of the site out of its place, or an angle too large, is a problem', () => {
    const codes = (...lines: string[]): string[] =>
        readProject(['projet (Essai), en français', ...lines, ''].join('\n')).problems.map(({ code }) => code)
    const site = '    site (Dune), dans le désert'
    const position = '        position: latitude 23.4, longitude 5.1'
    assert.deepEqual(codes(site, position), [])
    assert.deepEqual(codes(site, position.replace('23.4', '123.4')), ['outOfRange'])
    assert.deepEqual(codes(position), ['misplaced'])
    assert.deepEqual(codes(site, site), ['misplaced'])
    assert.deepEqual(codes(site, '        vents: 12 km/h'), ['misplaced'])
})

void test('a sliding door says which way it slides, and its brick wall keeps the colour of the clay', () => {
    const { text } = exported(
        [
            'project (House), in English',
            'grids\n    A at x 0\n    B at x 6000\n    1 at y 0\n    2 at y 3000',
            'levels\n    rdc (Ground) at 0',
            'materials\n    clay (Red brick) look brick, colour FF0000\n    clear (Glass) look glass, colour A9CFD6',
            'type wall M (Brick)\n    layers, from the outside in\n        90 cladding (Clay brick) of clay',
            'type door P (Patio door)\n    geometry: 1524 x 2083, divided in 2 x 1, sliding, threshold 30\n    material: clay and clear',
            'type door Q (Wide patio door)\n    geometry: 2400 x 2083, divided in 4 x 1, sliding',
            'on rdc\n    wall one of M, from A/1 to B/1, height 2400',
            '        door D1 of P, centred at 1000\n        door D2 of Q, centred at 4000\n',
        ].join('\n'),
    )
    assert.match(text, /IFCDOORTYPE\([^\n]*\.SLIDING_TO_LEFT\./)
    assert.match(text, /IFCDOORTYPE\([^\n]*\.DOUBLE_DOOR_SLIDING\./)
    assert.match(text, /IFCCOLOURRGB\(\$,1\.,0\.,0\.\)/)
})

void test('a deck is closed by a rim across the ends of its joists', () => {
    const deck = (rim: string): string =>
        [
            'project (Deck), in English',
            'grids\n    A at x 0\n    B at x 3000\n    1 at y 0\n    2 at y 2000',
            'levels\n    rdc (Ground) at 0',
            `type slab TE (Deck)\n    layers, from the top down\n        184 structure (Joists), joists 38 every 400${rim}`,
            'on rdc\n    slab one of TE, outline A/1, B/1, B/2 and A/2, top at 0, joists from 1 to 2\n',
        ].join('\n')
    const joists = (text: string): number => [...text.matchAll(/=IFC(BEAM|MEMBER)\(/g)].length
    assert.equal(joists(exported(deck(', rim joist 76')).text), joists(exported(deck('')).text) + 2)
})
