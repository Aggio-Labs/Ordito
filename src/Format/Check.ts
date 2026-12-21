// Check.ts - checks a project in the text format of Ordito: its YAML, schemas, key order and references
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import Ajv2020, { type ValidateFunction } from 'ajv/dist/2020.js'
import { isAlias, isMap, isScalar, isSeq, parseDocument, visit, type Node } from 'yaml'

/** A file of the project: its path from the project folder, with / between folders, and its text. */
export interface ProjectFile {
    path: string
    text: string
}

/** A problem found in a file. */
export interface Problem {
    path: string
    message: string
}

/** The kinds of file of the format, each checked by its schema (Format/Schema/<kind>.schema.json). */
type Kind = 'project' | 'grids' | 'levels' | 'wall-type' | 'door-type' | 'window-type' | 'wall' | 'dimension'

/** Where each kind of file lives in a project; the level of a wall or a dimension is the name of its folder. */
const places: { pattern: RegExp; kind: Kind }[] = [
    { pattern: /^project\.yaml$/, kind: 'project' },
    { pattern: /^grids\.yaml$/, kind: 'grids' },
    { pattern: /^levels\.yaml$/, kind: 'levels' },
    { pattern: /^types\/walls\/[^/]+\.yaml$/, kind: 'wall-type' },
    { pattern: /^types\/doors\/[^/]+\.yaml$/, kind: 'door-type' },
    { pattern: /^types\/windows\/[^/]+\.yaml$/, kind: 'window-type' },
    { pattern: /^levels\/[^/]+\/walls\/[^/]+\.yaml$/, kind: 'wall' },
    { pattern: /^levels\/[^/]+\/dimensions\/[^/]+\.yaml$/, kind: 'dimension' },
]

/**
 * The order of the keys of each map, so that a change always gives the same lines and Git shows only what changed.
 * A map is found by the key that holds it; the root of each kind of file by its kind.
 */
const keyOrders: Record<string, string[]> = {
    project: ['format', 'name', 'units', 'ifc'],
    'wall-type': ['id', 'class', 'name', 'layers'],
    'door-type': ['id', 'class', 'name', 'width', 'height'],
    'window-type': ['id', 'class', 'name', 'width', 'height', 'sill'],
    wall: ['id', 'class', 'type', 'axis', 'justify', 'top', 'height', 'openings'],
    dimension: ['id', 'class', 'between', 'line'],
    grids: ['id', 'x', 'y'],
    levels: ['id', 'name', 'elevation'],
    layers: ['material', 'thickness', 'function'],
    openings: ['id', 'type', 'from', 'offset', 'sill', 'flip'],
    axis: ['from', 'to'],
    from: ['at', 'dx', 'dy'],
    to: ['at', 'dx', 'dy'],
    line: ['at', 'dx', 'dy'],
}

/** A point in plan, in millimetres. */
interface Xy {
    x: number
    y: number
}

type Point = string | { at: string; dx?: string; dy?: string } | [string, string]

interface Opening {
    id: string
    type: string
    from?: Point
    offset: string
}

/** What a file holds once read, with its kind, and its level for a wall or a dimension. */
interface Entry {
    path: string
    kind: Kind
    level?: string
    data: Record<string, unknown>
    /** False when the file breaks its schema: only its id is then used, so that what names it is still found. */
    valid: boolean
}

/**
 * Reads a length kept as written (1200mm, 3.2m, 3'-6", 4 1/2") and gives it in millimetres.
 *
 * @returns The length in millimetres, or NaN when it is not a length.
 */
export function millimetres(length: string): number {
    const metric = /^(-?\d+(?:\.\d+)?)(mm|cm|m)$/.exec(length)
    if (metric) {
        return Number(metric[1]) * { mm: 1, cm: 10, m: 1000 }[metric[2] as 'mm' | 'cm' | 'm']
    }
    const imperial = /^(-?)(?:(\d+)')?-?(?:(\d+)?(?: ?(\d+)\/(\d+))?")?$/.exec(length)
    if (imperial && length !== '' && length !== '-') {
        const [, sign, feet, inches, top, bottom] = imperial
        const total = Number(feet ?? 0) * 12 + Number(inches ?? 0) + (top ? Number(top) / Number(bottom) : 0)
        return (sign ? -1 : 1) * total * 25.4
    }
    return Number.NaN
}

/**
 * Checks every file of a project, and the project as a whole.
 *
 * @param files - The files of the project; only the .yaml files are read.
 * @param schemas - The JSON Schemas of Format/Schema, common.schema.json among them.
 * @returns The problems found, none when the project is right.
 */
export function checkProject(files: ProjectFile[], schemas: object[]): Problem[] {
    const problems: Problem[] = []
    const ajv = new Ajv2020({ allErrors: true, strict: false, schemas })
    const validators = new Map<Kind, ValidateFunction>()
    const base = 'https://raw.githubusercontent.com/Aggio-Labs/Ordito/main/Format/Schema/'
    for (const { kind } of places) {
        const validate = ajv.getSchema(`${base}${kind}.schema.json`)
        if (!validate) {
            throw new Error(`The schema of ${kind} is missing`)
        }
        validators.set(kind, validate)
    }

    const entries: Entry[] = []
    for (const file of files.filter((file) => file.path.endsWith('.yaml'))) {
        const place = places.find(({ pattern }) => pattern.test(file.path))
        if (!place) {
            problems.push({ path: file.path, message: 'this file has no place in the format' })
            continue
        }
        const data = readYaml(file, place.kind, problems)
        if (data === undefined) {
            continue
        }
        const validate = validators.get(place.kind)!
        const valid = validate(data)
        for (const error of validate.errors ?? []) {
            problems.push({ path: file.path, message: `${error.instancePath || '/'} ${error.message}` })
        }
        const level = place.kind === 'wall' || place.kind === 'dimension' ? file.path.split('/')[1] : undefined
        if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
            entries.push({ path: file.path, kind: place.kind, level, data: data as Record<string, unknown>, valid })
        }
    }

    checkReferences(entries, problems)
    return problems
}

// Reads a file in the strict YAML of the format, and checks the order of its keys.
function readYaml(file: ProjectFile, kind: Kind, problems: Problem[]): unknown {
    const document = parseDocument(file.text, { version: '1.2', schema: 'core', uniqueKeys: true })
    if (document.errors.length > 0) {
        for (const error of document.errors) {
            problems.push({ path: file.path, message: error.message.split('\n')[0] })
        }
        return undefined
    }
    // The strict YAML of the format: no anchor, no alias, no tag, so that each line says all it means.
    let strict = true
    visit(document, {
        Node(_key, node) {
            if (isAlias(node) || ((isScalar(node) || isMap(node) || isSeq(node)) && (node.anchor || node.tag))) {
                strict = false
            }
        },
    })
    if (!strict) {
        problems.push({ path: file.path, message: 'anchors, aliases and tags are not allowed' })
        return undefined
    }
    checkOrder(document.contents, kind, file.path, problems)
    return document.toJS()
}

// Checks that the keys of each map come in their order of keyOrders.
function checkOrder(node: Node | null, holder: string, path: string, problems: Problem[]): void {
    if (isMap(node)) {
        const keys = node.items.map((pair) => String(isScalar(pair.key) ? pair.key.value : pair.key))
        const order = keyOrders[holder]
        if (order) {
            const ranks = keys.map((key) => order.indexOf(key)).filter((rank) => rank >= 0)
            if (ranks.some((rank, index) => index > 0 && rank < ranks[index - 1])) {
                problems.push({ path, message: `the keys of ${holder} go in this order: ${order.join(', ')}` })
            }
        }
        for (const pair of node.items) {
            const key = String(isScalar(pair.key) ? pair.key.value : pair.key)
            checkOrder(pair.value as Node | null, key, path, problems)
        }
    } else if (isSeq(node)) {
        for (const item of node.items) {
            checkOrder(item as Node | null, holder, path, problems)
        }
    }
}

// Checks what the files say of each other: names, types, levels, grid lines, and openings that fit their wall.
function checkReferences(entries: Entry[], problems: Problem[]): void {
    const only = (kind: Kind) => entries.filter((entry) => entry.kind === kind && entry.valid)
    const named = (kind: Kind) => entries.filter((entry) => entry.kind === kind && typeof entry.data.id === 'string')
    for (const kind of ['project', 'grids', 'levels'] as Kind[]) {
        if (only(kind).length === 0) {
            problems.push({ path: `${kind}.yaml`, message: 'this file is missing' })
        }
    }

    // The grid lines, by name, with the x or the y they stand at.
    const gridX = new Map<string, number>()
    const gridY = new Map<string, number>()
    for (const grid of (only('grids')[0]?.data.grids ?? []) as { id: string | number; x?: string; y?: string }[]) {
        if (grid.x !== undefined) {
            gridX.set(String(grid.id), millimetres(grid.x))
        } else if (grid.y !== undefined) {
            gridY.set(String(grid.id), millimetres(grid.y))
        }
    }
    const levels = new Map<string, number>()
    for (const level of (only('levels')[0]?.data.levels ?? []) as { id: string; elevation: string }[]) {
        levels.set(level.id, millimetres(level.elevation))
    }

    // A file of a type or an element is named after it, and a name is used once in the project.
    const names = new Map<string, string>()
    const claim = (name: string, path: string) => {
        const owner = names.get(name)
        if (owner) {
            problems.push({ path, message: `the name ${name} is already used in ${owner}` })
        }
        names.set(name, path)
    }
    for (const entry of entries.filter((entry) => typeof entry.data.id === 'string')) {
        const stem = entry.path
            .split('/')
            .pop()!
            .replace(/\.yaml$/, '')
        if (entry.data.id !== stem) {
            problems.push({ path: entry.path, message: `its id is ${String(entry.data.id)} but the file is ${stem}` })
        }
        claim(entry.data.id as string, entry.path)
    }

    const typeIds = (kind: Kind) => new Set(named(kind).map((entry) => entry.data.id as string))
    const wallTypes = typeIds('wall-type')
    const openingTypes = new Map<string, Entry>()
    for (const entry of [...only('door-type'), ...only('window-type')]) {
        openingTypes.set(entry.data.id as string, entry)
    }

    /** Places a point in plan, or says why it cannot. */
    const locate = (point: Point, path: string): Xy | undefined => {
        if (Array.isArray(point)) {
            return { x: millimetres(point[0]), y: millimetres(point[1]) }
        }
        const crossing = typeof point === 'string' ? point : point.at
        const [first, second] = crossing.split('/')
        const x = gridX.get(first) ?? gridX.get(second)
        const y = gridY.get(first) ?? gridY.get(second)
        if (x === undefined || y === undefined || (gridX.has(first) && gridX.has(second))) {
            problems.push({ path, message: `${crossing} is not the crossing of a grid line x and a grid line y` })
            return undefined
        }
        if (typeof point === 'string') {
            return { x, y }
        }
        return { x: x + millimetres(point.dx ?? '0mm'), y: y + millimetres(point.dy ?? '0mm') }
    }

    const wallIds = new Set(named('wall').map((entry) => entry.data.id as string))
    const openingIds = new Set<string>()
    for (const wall of only('wall')) {
        const data = wall.data as { id: string; type: string; axis: { from: Point; to: Point }; top?: string }
        if (!levels.has(wall.level!)) {
            problems.push({ path: wall.path, message: `the level ${wall.level} is not in levels.yaml` })
        }
        if (!wallTypes.has(data.type)) {
            problems.push({ path: wall.path, message: `the wall type ${data.type} is not in types/walls` })
        }
        if (data.top !== undefined) {
            const top = levels.get(data.top)
            if (top === undefined) {
                problems.push({ path: wall.path, message: `the level ${data.top} is not in levels.yaml` })
            } else if (top <= (levels.get(wall.level!) ?? Number.NEGATIVE_INFINITY)) {
                problems.push({ path: wall.path, message: `the wall goes up to ${data.top}, which is not above it` })
            }
        }
        const start = locate(data.axis.from, wall.path)
        const end = locate(data.axis.to, wall.path)
        for (const opening of (wall.data.openings ?? []) as Opening[]) {
            claim(opening.id, wall.path)
            openingIds.add(opening.id)
            const type = openingTypes.get(opening.type)
            if (!type) {
                const message = `${opening.id}: the type ${opening.type} is not a door or a window`
                problems.push({ path: wall.path, message })
                continue
            }
            if (start && end) {
                checkFit(opening, millimetres(type.data.width as string), start, end, wall.path, locate, problems)
            }
        }
    }

    for (const dimension of only('dimension')) {
        if (!levels.has(dimension.level!)) {
            problems.push({ path: dimension.path, message: `the level ${dimension.level} is not in levels.yaml` })
        }
        for (const reference of dimension.data.between as string[]) {
            const [name, face] = reference.split('.')
            const edge = face === undefined || face === 'start' || face === 'end'
            const known = name.startsWith('grid:')
                ? gridX.has(name.slice(5)) || gridY.has(name.slice(5))
                : wallIds.has(name) || (openingIds.has(name) && edge)
            if (!known) {
                const message = `${reference} is not a wall face, an opening or a grid line`
                problems.push({ path: dimension.path, message })
            }
        }
        locate(dimension.data.line as Point, dimension.path)
    }
}

// Checks that an opening lies wholly on the axis of its wall.
function checkFit(
    opening: Opening,
    width: number,
    start: Xy,
    end: Xy,
    path: string,
    locate: (point: Point, path: string) => Xy | undefined,
    problems: Problem[],
): void {
    const length = Math.hypot(end.x - start.x, end.y - start.y)
    const origin = opening.from === undefined ? start : locate(opening.from, path)
    if (!origin || length === 0) {
        return
    }
    // The distance along the axis of the point the offset is measured from, then of the centre of the opening.
    const along = ((origin.x - start.x) * (end.x - start.x) + (origin.y - start.y) * (end.y - start.y)) / length
    const centre = along + millimetres(opening.offset)
    if (centre - width / 2 < -0.5 || centre + width / 2 > length + 0.5) {
        problems.push({ path, message: `${opening.id} goes past the end of the wall (${Math.round(length)} mm long)` })
    }
}
