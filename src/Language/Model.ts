// Language/Model.ts - turns the syntax tree of a .vbm file into the model of the project it
// describes, and checks it: the syntax, the names, what each line refers to, and the openings
// that fit their wall
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Node, Tree } from 'web-tree-sitter'

/** A length, in millimetres. */
export type Millimetres = number

/** A point of the plan, in millimetres: x to the east, y to the north. */
export interface Point {
    x: Millimetres
    y: Millimetres
}

/** A grid line, at an x (running south to north) or at a y (running west to east). */
export interface Grid {
    name: string
    axis: 'x' | 'y'
    at: Millimetres
}

/** A level and its elevation. */
export interface Level {
    name: string
    text: string
    elevation: Millimetres
}

/** A layer of a wall type, from the exterior to the interior. */
export interface Layer {
    thickness: Millimetres
    role: string
    text: string
}

/** A property of an object, in the words of its text; one with no value is a plain word (*porteur*). */
export interface Property {
    name: string
    value?: string
}

/** The kinds of objects that have a type. */
export type TypeKind = 'wall' | 'door' | 'window'

/** A type of wall, door or window. */
export interface ObjectType {
    kind: TypeKind
    name: string
    text: string
    layers: Layer[]
    width?: Millimetres
    height?: Millimetres
    sill?: Millimetres
    properties: Property[]
    line: number
}

/** A door or a window placed in a wall. */
export interface Opening {
    kind: 'door' | 'window'
    name: string
    type: string
    /** The distance from the start of the wall to its centre, along the wall. */
    at: Millimetres
    sill?: Millimetres
    properties: Property[]
    guid?: string
    line: number
}

/** A wall placed on a level. */
export interface Wall {
    name: string
    type: string
    level: string
    from: string
    to: string
    justify: 'exterior' | 'interior' | 'centre'
    topLevel?: string
    height?: Millimetres
    openings: Opening[]
    properties: Property[]
    guid?: string
    line: number
}

/** A roof with two slopes, placed on a level. */
export interface Roof {
    name: string
    level: string
    walls: string[]
    ridgeFrom: string
    ridgeTo: string
    /** The pitch, as rise over run. */
    pitch: number
    overhang: Millimetres
    thickness: Millimetres
    properties: Property[]
    guid?: string
    line: number
}

/** The project a .vbm file describes. */
export interface Project {
    name: string
    language: 'fr' | 'en'
    grids: Grid[]
    levels: Level[]
    types: ObjectType[]
    walls: Wall[]
    roofs: Roof[]
}

/** What the check found wrong, by its code; Text.ts gives the sentence of each. */
export type ProblemCode =
    | 'syntax'
    | 'missing'
    | 'duplicate'
    | 'unknownGrid'
    | 'unknownLevel'
    | 'unknownType'
    | 'wrongType'
    | 'unknownWall'
    | 'misplaced'
    | 'emptyWall'
    | 'openingOutside'
    | 'openingTooHigh'
    | 'noSize'

/** A problem found by the check, on a line of the text (from 0). */
export interface Problem {
    code: ProblemCode
    /** The words the sentence of the problem names: the text at fault, a name. */
    words: string[]
    line: number
    from: number
    to: number
}

/** The model read from a text, and the problems found in it. */
export interface Reading {
    project: Project
    problems: Problem[]
}

/** The kinds of objects, by their words in either language. */
const kinds: Record<string, TypeKind> = {
    mur: 'wall',
    wall: 'wall',
    porte: 'door',
    door: 'door',
    fenêtre: 'window',
    window: 'window',
}

/** A statement and what it makes, kept while the indented lines under it are read. */
interface Parent {
    column: number
    node: Node
    object?: ObjectType | Wall | Opening | Roof | { level: string }
}

/**
 * Reads the model of a project from its syntax tree, and checks it.
 *
 * @param tree - The syntax tree of the text, from VbmParser.parse.
 */
export function read(tree: Tree): Reading {
    const project: Project = { name: '', language: 'fr', grids: [], levels: [], types: [], walls: [], roofs: [] }
    const problems: Problem[] = []
    const report = (code: ProblemCode, node: Node, ...words: string[]): void => {
        problems.push({ code, words, line: node.startPosition.row, from: node.startIndex, to: node.endIndex })
    }

    findSyntaxErrors(tree.rootNode, report)

    // The indentation says what belongs to what: a line belongs to the last line above it that is
    // less indented.
    const stack: Parent[] = []
    for (const node of tree.rootNode.namedChildren) {
        if (node.type === 'comment' || node.type === 'ERROR') {
            continue
        }
        const column = node.startPosition.column
        while (stack.length > 0 && stack[stack.length - 1].column >= column) {
            stack.pop()
        }
        const parent = stack[stack.length - 1]
        const object = readStatement(node, parent, project, report)
        stack.push({ column, node, object })
    }

    checkReferences(project, tree, report)
    return { project, problems }
}

/** Reports each part of the text the grammar could not read. */
function findSyntaxErrors(node: Node, report: (code: ProblemCode, node: Node, ...words: string[]) => void): void {
    if (!node.hasError) {
        return
    }
    if (node.type === 'ERROR') {
        report('syntax', node, node.text.trim())
        return
    }
    if (node.isMissing) {
        report('missing', node, node.type)
        return
    }
    for (const child of node.children) {
        findSyntaxErrors(child, report)
    }
}

/** Reads one statement into the project; returns what it made, for the lines under it. */
function readStatement(
    node: Node,
    parent: Parent | undefined,
    project: Project,
    report: (code: ProblemCode, node: Node, ...words: string[]) => void,
): Parent['object'] {
    const field = (name: string): Node | null => node.childForFieldName(name)
    const parentType = parent?.node.type
    switch (node.type) {
        case 'project':
            project.name = textOf(field('text'))
            project.language = field('language')?.text === 'in English' ? 'en' : 'fr'
            return undefined
        case 'grid':
            project.grids.push({
                name: field('name')?.text ?? '',
                axis: field('axis')?.text === 'y' ? 'y' : 'x',
                at: lengthOf(field('at')),
            })
            return undefined
        case 'level':
            project.levels.push({
                name: field('name')?.text ?? '',
                text: textOf(field('text')),
                elevation: lengthOf(field('elevation')),
            })
            return undefined
        case 'type': {
            const kindWords = node.childrenForFieldName('kind')
            const type: ObjectType = {
                kind: kinds[kindWords[kindWords.length - 1]?.text ?? ''] ?? 'wall',
                name: field('name')?.text ?? '',
                text: textOf(field('text')),
                layers: [],
                properties: [],
                line: node.startPosition.row,
            }
            project.types.push(type)
            return type
        }
        case 'layers':
            if (parentType !== 'type') {
                report('misplaced', node, node.text)
            }
            return parent?.object
        case 'layer': {
            const type = parentType === 'layers' ? (parent?.object as ObjectType | undefined) : undefined
            if (!type) {
                report('misplaced', node, node.text)
                return undefined
            }
            type.layers.push({
                thickness: lengthOf(field('thickness')),
                role: field('role')?.text ?? '',
                text: textOf(field('text')),
            })
            return undefined
        }
        case 'geometry': {
            const owner = parent?.object
            if (parentType === 'type' && owner) {
                const type = owner as ObjectType
                const size = node.namedChildren.find((child) => child.type === 'size')
                if (size) {
                    type.width = lengthOf(size.childForFieldName('width'))
                    type.height = lengthOf(size.childForFieldName('height'))
                }
                const sill = node.namedChildren.find((child) => child.type === 'sill')
                if (sill) {
                    type.sill = lengthOf(sill.namedChildren.find((child) => child.type === 'length') ?? null)
                }
            } else if (parentType === 'roof' && owner) {
                const roof = owner as Roof
                for (const item of node.namedChildren) {
                    const value = item.namedChildren[0] ?? null
                    if (item.type === 'pitch') {
                        roof.pitch = value?.type === 'slope' ? slopeOf(value.text) : lengthOf(value) / 1000
                    } else if (item.type === 'overhang') {
                        roof.overhang = lengthOf(value)
                    } else if (item.type === 'thickness') {
                        roof.thickness = lengthOf(value)
                    }
                }
            } else {
                report('misplaced', node, node.text)
            }
            return undefined
        }
        case 'properties':
            // Kept as written: they are shown with the object, and will go to IFC.
            if (parentType !== 'type' && parentType !== 'roof' && parentType !== 'wall' && parentType !== 'opening') {
                report('misplaced', node, firstLine(node.text))
            } else if (parent?.object) {
                ;(parent.object as ObjectType | Wall | Opening | Roof).properties.push(...propertiesOf(node))
            }
            return undefined
        case 'placement':
            return { level: field('level')?.text ?? '' }
        case 'wall': {
            if (parentType !== 'placement') {
                report('misplaced', node, firstLine(node.text))
                return undefined
            }
            const path = node.namedChildren.find((child) => child.type === 'path')
            const justify = field('justify')?.text ?? ''
            const top = field('top')
            const wall: Wall = {
                name: field('name')?.text ?? '',
                type: field('type')?.text ?? '',
                level: (parent?.object as { level: string }).level,
                from: path?.childForFieldName('from')?.text ?? '',
                to: path?.childForFieldName('to')?.text ?? '',
                justify: /extérieure|exterior/.test(justify)
                    ? 'exterior'
                    : /intérieure|interior/.test(justify)
                      ? 'interior'
                      : 'centre',
                topLevel: top?.childForFieldName('level')?.text,
                height: top?.childForFieldName('height') ? lengthOf(top.childForFieldName('height')) : undefined,
                openings: [],
                properties: [],
                guid: guidOf(node),
                line: node.startPosition.row,
            }
            project.walls.push(wall)
            return wall
        }
        case 'opening': {
            if (parentType !== 'wall') {
                report('misplaced', node, firstLine(node.text))
                return undefined
            }
            const sill = node.namedChildren.find((child) => child.type === 'sill')
            const opening: Opening = {
                kind: kinds[field('kind')?.text ?? ''] === 'window' ? 'window' : 'door',
                name: field('name')?.text ?? '',
                type: field('type')?.text ?? '',
                at: lengthOf(field('at')),
                sill: sill ? lengthOf(sill.namedChildren.find((child) => child.type === 'length') ?? null) : undefined,
                properties: [],
                guid: guidOf(node),
                line: node.startPosition.row,
            }
            ;(parent?.object as Wall).openings.push(opening)
            return opening
        }
        case 'roof': {
            if (parentType !== 'placement') {
                report('misplaced', node, firstLine(node.text))
                return undefined
            }
            const roof: Roof = {
                name: field('name')?.text ?? '',
                level: (parent?.object as { level: string }).level,
                walls: node
                    .childrenForFieldName('walls')
                    .filter((wall) => wall.type === 'identifier')
                    .map((wall) => wall.text),
                ridgeFrom: field('from')?.text ?? '',
                ridgeTo: field('to')?.text ?? '',
                pitch: 0.5,
                overhang: 0,
                thickness: 200,
                properties: [],
                guid: guidOf(node),
                line: node.startPosition.row,
            }
            project.roofs.push(roof)
            return roof
        }
        default:
            return undefined
    }
}

/** Checks that each name is used once in its kind and that each reference names something. */
function checkReferences(
    project: Project,
    tree: Tree,
    report: (code: ProblemCode, node: Node, ...words: string[]) => void,
): void {
    const lines = tree.rootNode.namedChildren
    const lineNode = (line: number): Node => lines.find((node) => node.startPosition.row === line) ?? tree.rootNode

    const once = (names: { name: string; line?: number }[]): void => {
        const seen = new Set<string>()
        for (const item of names) {
            if (seen.has(item.name)) {
                report('duplicate', item.line === undefined ? tree.rootNode : lineNode(item.line), item.name)
            }
            seen.add(item.name)
        }
    }
    once(project.grids)
    once(project.levels)
    once(project.types)
    once([...project.walls, ...project.walls.flatMap((wall) => wall.openings), ...project.roofs])

    const grids = new Set(project.grids.map((grid) => grid.name))
    const levels = new Set(project.levels.map((level) => level.name))
    const types = new Map(project.types.map((type) => [type.name, type]))
    const walls = new Map(project.walls.map((wall) => [wall.name, wall]))
    const point = (crossing: string, node: Node): void => {
        for (const name of crossing.split('/')) {
            if (!grids.has(name)) {
                report('unknownGrid', node, name)
            }
        }
    }

    for (const wall of project.walls) {
        const node = lineNode(wall.line)
        if (!levels.has(wall.level)) {
            report('unknownLevel', node, wall.level)
        }
        if (wall.topLevel !== undefined && !levels.has(wall.topLevel)) {
            report('unknownLevel', node, wall.topLevel)
        }
        point(wall.from, node)
        point(wall.to, node)
        const type = types.get(wall.type)
        if (!type) {
            report('unknownType', node, wall.type)
        } else if (type.kind !== 'wall') {
            report('wrongType', node, wall.type)
        }
        const length = wallLength(project, wall)
        if (length === 0) {
            report('emptyWall', node, wall.name)
        }
        const height = wallHeight(project, wall)
        for (const opening of wall.openings) {
            const openingNode = lineNode(opening.line)
            const openingType = types.get(opening.type)
            if (!openingType) {
                report('unknownType', openingNode, opening.type)
                continue
            }
            if (openingType.kind !== opening.kind) {
                report('wrongType', openingNode, opening.type)
                continue
            }
            if (openingType.width === undefined || openingType.height === undefined) {
                report('noSize', openingNode, opening.type)
                continue
            }
            if (opening.at - openingType.width / 2 < 0 || opening.at + openingType.width / 2 > length) {
                report('openingOutside', openingNode, opening.name, wall.name)
            }
            const sill = opening.kind === 'window' ? (opening.sill ?? openingType.sill ?? 0) : 0
            if (height !== undefined && sill + openingType.height > height) {
                report('openingTooHigh', openingNode, opening.name, wall.name)
            }
        }
    }

    for (const roof of project.roofs) {
        const node = lineNode(roof.line)
        if (!levels.has(roof.level)) {
            report('unknownLevel', node, roof.level)
        }
        for (const name of roof.walls) {
            if (!walls.has(name)) {
                report('unknownWall', node, name)
            }
        }
        for (const name of [roof.ridgeFrom, roof.ridgeTo]) {
            if (!grids.has(name)) {
                report('unknownGrid', node, name)
            }
        }
    }
}

/**
 * The point of a grid crossing (`A/1`), or undefined when a grid is unknown.
 *
 * @param project - The project and its grids.
 * @param crossing - The crossing, two grid names parted by a slash.
 */
export function pointOf(project: Project, crossing: string): Point | undefined {
    const point: Partial<Point> = {}
    for (const name of crossing.split('/')) {
        const grid = project.grids.find((candidate) => candidate.name === name)
        if (!grid) {
            return undefined
        }
        point[grid.axis] = grid.at
    }
    return point.x === undefined || point.y === undefined ? undefined : { x: point.x, y: point.y }
}

/** The length of a wall along its path, 0 when its ends are unknown. */
export function wallLength(project: Project, wall: Wall): Millimetres {
    const from = pointOf(project, wall.from)
    const to = pointOf(project, wall.to)
    return from && to ? Math.hypot(to.x - from.x, to.y - from.y) : 0
}

/** The height of a wall: up to its top level, or as written; undefined when unknown. */
export function wallHeight(project: Project, wall: Wall): Millimetres | undefined {
    const base = project.levels.find((level) => level.name === wall.level)
    if (wall.height !== undefined) {
        return wall.height
    }
    const top = project.levels.find((level) => level.name === wall.topLevel)
    return base && top ? top.elevation - base.elevation : undefined
}

/** The thickness of a wall type, the sum of its layers; 200 mm when it has none. */
export function thicknessOf(type: ObjectType | undefined): Millimetres {
    const sum = type?.layers.reduce((total, layer) => total + layer.thickness, 0) ?? 0
    return sum > 0 ? sum : 200
}

/** The text between the parentheses of a free text. */
function textOf(node: Node | null): string {
    return node ? node.text.slice(1, -1) : ''
}

/** The guid written at the end of a line, after its semicolon. */
function guidOf(node: Node): string | undefined {
    return node.namedChildren.find((child) => child.type === 'guid')?.childForFieldName('value')?.text
}

/** The properties of a line `propriétés:`, in its own words. */
function propertiesOf(node: Node): Property[] {
    return node.namedChildren
        .filter((child) => child.type === 'property')
        .map((property) => ({
            name: (property.childForFieldName('flag') ?? property.childForFieldName('name'))?.text ?? property.text,
            value: property.childForFieldName('value')?.text,
        }))
}

/** A length in millimetres, from a node `length` (a number and its unit). */
function lengthOf(node: Node | null): Millimetres {
    if (!node) {
        return 0
    }
    const number = Number(node.namedChildren.find((child) => child.type === 'number')?.text ?? node.text)
    const unit = node.namedChildren.find((child) => child.type === 'unit')?.text
    return number * (unit === 'm' ? 1000 : unit === 'cm' ? 10 : 1)
}

/** A pitch as rise over run, from `6/12`. */
function slopeOf(text: string): number {
    const [rise, run] = text.split('/').map(Number)
    return run ? rise / run : 0
}

/** The first line of a text, for a statement that goes on over several. */
function firstLine(text: string): string {
    return text.split('\n')[0]
}
