// Language/Model.ts - turns the syntax tree of a .vbm file into the model of the project it
// describes, and checks it: the syntax, the names, what each line refers to, and the openings
// that fit their wall
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Node, Tree } from 'web-tree-sitter'
import { isAskable } from '../Ifc/Classes'
import { finishNamed, layingOf, type AskedLaying, type Courses, type Finish, type Laying, type Look } from './Catalogue'
import { colourOf, type Shade } from './Colours'
import { standingOf, type Standing } from './Library'
import { readLocation, type Location } from './Location'

/** A length, in millimetres. */
export type Millimetres = number

/** A point of the plan, in millimetres: x to the east, y to the north. */
export interface Point {
    x: Millimetres
    y: Millimetres
}

/** A place written in the text: a crossing of two grids, and how far from it. */
export interface Place {
    grids: string[]
    east: Millimetres
    north: Millimetres
    /** How far above the level it is, for what runs from one height to another. */
    up: Millimetres
    /** The place as it is written. */
    text: string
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
    guid?: string
}

/** A material: its look, the way it is laid and its colour. */
export interface Material {
    name: string
    text: string
    look: Look
    /** How its pieces are laid, when it has any. */
    laying?: Laying
    finish?: Finish
    colour: number
    line: number
}

/** A layer of a wall type, from the exterior to the interior, or of a slab or a roof type, from the top down. */
export interface Layer {
    thickness: Millimetres
    role: string
    text: string
    material?: string
    /** Its place in its type, by which it is found again when the text has changed. */
    place: string
    /** The studs of a framed layer. */
    studs?: Studs
    /** What fills the room between its studs, as thick as they are deep. */
    between?: Layer
}

/** The studs, the joists or the trusses of a framed layer: their thickness, and the step from one to the next. */
export interface Studs {
    width: Millimetres
    spacing: Millimetres
    /** Strips laid side by side, with no plate, lintel or header. */
    isFurring: boolean
    /** Rafters, laid down the slope of a roof as joists are across a floor; the other pieces of a roof are trusses. */
    isRafters: boolean
    /** The thickness of the joist that closes a slab, across the ends of its joists; none when not written. */
    rim?: Millimetres
}

/** A property of an object, in the words of its text; one with no value is a plain word (*porteur*). */
export interface Property {
    name: string
    value?: string
}

/** The kinds of objects that have a type. */
export type TypeKind =
    | 'wall'
    | 'door'
    | 'window'
    | 'roof'
    | 'glazing'
    | 'slab'
    | 'parapet'
    | 'column'
    | 'beam'
    | 'stair'
    | 'furniture'
    | RunKind
    | 'device'

/** The kinds of objects laid along a path: those of the structure and of the joints, those of the networks,
 * then those of the street. */
export type RunKind = 'footing' | 'plate' | 'flashing' | 'anchor' | 'pipe' | 'duct' | 'cable' | 'curb' | 'marking'

/** The shapes of what stands along a street or in a parking lot, drawn by Street.ts. */
export type StreetShape =
    | 'streetLight'
    | 'hydrant'
    | 'manhole'
    | 'catchBasin'
    | 'utilityPole'
    | 'sign'
    | 'stopSign'
    | 'reservedSign'
    | 'noParkingSign'
    | 'treeGrate'
    | 'parkBench'
    | 'bikeRack'

/** The shapes of furniture Ordito draws. */
export type FurnitureShape =
    | 'table'
    | 'desk'
    | 'chair'
    | 'stool'
    | 'armchair'
    | 'bench'
    | 'bed'
    | 'shelf'
    | 'cabinet'
    | 'counter'
    | 'lamp'
    | 'rug'
    | 'sphere'
    | 'box'
    | 'cylinder'
    | 'bathtub'
    | 'toilet'
    | 'sink'
    | StreetShape

/** A type of object: its layers, or its measures and what it is made of. */
export interface ObjectType {
    kind: TypeKind
    name: string
    text: string
    layers: Layer[]
    width?: Millimetres
    height?: Millimetres
    sill?: Millimetres
    /** The height of the lintel over a door or a window; the thickness of a stud when not written. */
    lintel?: Millimetres
    /** Two studs on each side of a door or a window: one that carries its lintel, one beside it. */
    doubled?: boolean
    /** The third measure of a size: the height of a piece of furniture. */
    third?: Millimetres
    /** The diameter of a round column. */
    round?: Millimetres
    thickness?: Millimetres
    /** The radius of a rounded edge. */
    rounding?: Millimetres
    /** The panes of a window, across and up. */
    division?: [number, number]
    /** The largest pane of a glazing, its width and height. */
    module?: [Millimetres, Millimetres]
    frame?: Millimetres
    shape?: FurnitureShape
    /** A stair hung from above by rods. */
    hanging?: boolean
    /** The thickness of the boards that line the hole of an opening. */
    lining?: Millimetres
    /** The panels of a door slide one before the other, in place of turning on hinges. */
    sliding?: boolean
    /** The height of the aluminium threshold of a door. */
    threshold?: Millimetres
    /** The thickness of the two boards that hold a stair. */
    stringers?: Millimetres
    /** Whether these boards are cut in steps, under the treads, rather than on each side of them. */
    cutStringers?: boolean
    /** How high the guards of a stair are above the noses of its steps. */
    guard?: Millimetres
    /** What these guards are made of. */
    guardMaterial?: string
    /** How high the trusses of a roof are at the face of the walls. */
    heel?: Millimetres
    material?: string
    second?: string
    properties: Property[]
    /** The IFC class of its objects, when it is not the one of their kind. */
    ifcClass?: string
    line: number
}

/** A door or a window placed in a wall. */
export interface Opening {
    kind: 'door' | 'window'
    name: string
    type: string
    /** The level it opens on, worked out from its height: a tall wall holds those of several levels. */
    level: string
    /** The distance from the start of the wall to its centre, along the wall. */
    at: Millimetres
    sill?: Millimetres
    /** The height of its lintel, when not the one of its type. */
    lintel?: Millimetres
    /** Its studs are doubled, even when those of its type are not. */
    doubled?: boolean
    properties: Property[]
    /** Its IFC class, when it is not the one of its kind. */
    ifcClass?: string
    guid?: string
    line: number
}

/** Which part of a wall follows its path; `structure` is the exterior face of its first structural layer. */
export type Justify = 'exterior' | 'interior' | 'centre' | 'structure'

/** A wall placed on a level. */
export interface Wall {
    name: string
    type: string
    level: string
    from: Place
    to: Place
    justify: Justify
    topLevel?: string
    height?: Millimetres
    /** The slopes of the roof it goes up to, when it has neither. */
    under: string[]
    /** The slopes of a roof it stands on, instead of its base. */
    on: string[]
    /** How far above its level the wall starts. */
    base: Millimetres
    openings: Opening[]
    properties: Property[]
    /** Its IFC class, when it is not the one of its kind. */
    ifcClass?: string
    guid?: string
    line: number
}

/** A roof with two slopes, placed on a level. */
export interface Roof {
    name: string
    level: string
    /** Its type, which gives its layers and its trusses; one without is a solid of its thickness. */
    type?: string
    /** The type of the walls that close its two ends. */
    gables?: string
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

/** The kinds of objects made of a type or a material and of parts. */
export type ObjectKind =
    | 'glazing'
    | 'slab'
    | 'slope'
    | 'parapet'
    | 'column'
    | 'beam'
    | 'stair'
    | 'furniture'
    | 'mass'
    | 'terrain'
    | 'water'
    | 'waterfall'
    | 'rock'
    | 'tree'
    | 'woods'
    | RunKind
    | 'device'

/** A side of the plan. */
export type Side = 'north' | 'south' | 'east' | 'west'

/** The species of a tree, by its shape. */
export type Species = 'broadleaf' | 'conifer' | 'shrub'

/** A hole through a slab. */
export interface Void {
    name: string
    outline: Place[]
    guid?: string
}

/** A line of equal height of a terrain. */
export interface Contour {
    elevation: Millimetres
    points: Place[]
}

/** A guard or a handrail of a stair, on the sides of a person going up. */
export interface Railing {
    kind: 'guard' | 'handrail'
    side: 'left' | 'right' | 'both'
}

/** An object placed on a level, with the parts its line gives. */
export interface PlacedObject {
    kind: ObjectKind
    name: string
    level: string
    /** Its type, or its material for the kinds that have no type. */
    type?: string
    outline?: Place[]
    along?: Place[]
    from?: Place
    to?: Place
    place?: Place
    justify: Justify
    topLevel?: string
    height?: Millimetres
    base?: Millimetres
    /** The elevation of its top, from its level. */
    raised?: Millimetres
    /** The angle it is turned by, in degrees, counterclockwise. */
    turned: number
    steps?: number
    /** The guards and the handrails of a stair. */
    railings: Railing[]
    trees?: number
    species?: Species
    size?: [Millimetres, Millimetres, Millimetres]
    /** The two grids the joists of a slab run between. */
    joists?: [string, string]
    /** How steep a slope of a roof is, as rise over run, and the side it goes down towards. */
    descent?: { pitch: number; towards: Side }
    /** The elevation of the underside of a slope at its lowest edge, from its level. */
    foot?: Millimetres
    /** The step between the pieces laid along its path. */
    every?: Millimetres
    voids: Void[]
    contours: Contour[]
    properties: Property[]
    /** Its IFC class, when it is not the one of its kind. */
    ifcClass?: string
    guid?: string
    line: number
}

/** A remark left at a place of the building; it is not built, and says nothing of the shape. */
export interface Note {
    name: string
    text: string
    level: string
    place: Place
    guid?: string
    line: number
}

/** The project a .vbm file describes. */
export interface Project {
    name: string
    guid?: string
    building?: { name: string; guid?: string }
    /** Where it is on Earth, and its climate, when the text says it. */
    location?: Location
    language: 'fr' | 'en'
    grids: Grid[]
    levels: Level[]
    materials: Material[]
    types: ObjectType[]
    walls: Wall[]
    roofs: Roof[]
    objects: PlacedObject[]
    notes: Note[]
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
    | 'unknownSlope'
    | 'noSlopeAbove'
    | 'misplaced'
    | 'emptyWall'
    | 'openingOutside'
    | 'openingTooHigh'
    | 'lintelTooHigh'
    | 'noSize'
    | 'unknownMaterial'
    | 'unknownColour'
    | 'unknownLook'
    | 'missingPart'
    | 'noContours'
    | 'studsTooClose'
    | 'unknownClass'
    | 'outOfRange'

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

/** The kinds laid along a path, and the devices, by their words in either language. */
const laidKinds: Record<string, RunKind | 'device'> = {
    semelle: 'footing',
    footing: 'footing',
    lisse: 'plate',
    plate: 'plate',
    solin: 'flashing',
    flashing: 'flashing',
    ancrage: 'anchor',
    anchor: 'anchor',
    tuyau: 'pipe',
    pipe: 'pipe',
    conduit: 'duct',
    duct: 'duct',
    câble: 'cable',
    cable: 'cable',
    appareil: 'device',
    device: 'device',
    bordure: 'curb',
    curb: 'curb',
    marquage: 'marking',
    marking: 'marking',
}

/** The word of the pieces of a framed layer, by the kind of type it is in. */
const framedWords: Partial<Record<TypeKind, RegExp>> = {
    wall: /montants|studs|fourrures|furring/,
    slab: /solives|joists|fourrures|furring/,
    roof: /fermes|trusses|chevrons|rafters/,
}

/** The kinds of objects, by their words in either language. */
const kinds: Record<string, TypeKind> = {
    mur: 'wall',
    wall: 'wall',
    porte: 'door',
    door: 'door',
    fenêtre: 'window',
    window: 'window',
    vitrage: 'glazing',
    glazing: 'glazing',
    dalle: 'slab',
    slab: 'slab',
    parapet: 'parapet',
    poteau: 'column',
    column: 'column',
    poutre: 'beam',
    beam: 'beam',
    escalier: 'stair',
    stair: 'stair',
    meuble: 'furniture',
    furniture: 'furniture',
    toit: 'roof',
    roof: 'roof',
    ...laidKinds,
}

/** The kinds of objects that are not walls, openings or roofs, by their words in either language. */
const objectKinds: Record<string, ObjectKind> = {
    vitrage: 'glazing',
    glazing: 'glazing',
    dalle: 'slab',
    slab: 'slab',
    versant: 'slope',
    slope: 'slope',
    parapet: 'parapet',
    poteau: 'column',
    column: 'column',
    poutre: 'beam',
    beam: 'beam',
    escalier: 'stair',
    stair: 'stair',
    meuble: 'furniture',
    furniture: 'furniture',
    massif: 'mass',
    mass: 'mass',
    terrain: 'terrain',
    "plan d'eau": 'water',
    water: 'water',
    "chute d'eau": 'waterfall',
    waterfall: 'waterfall',
    rocher: 'rock',
    rock: 'rock',
    arbre: 'tree',
    tree: 'tree',
    boisé: 'woods',
    woods: 'woods',
    ...laidKinds,
}

/** The sides of the plan, by their words in either language. */
const sides: Record<string, Side> = {
    nord: 'north',
    north: 'north',
    sud: 'south',
    south: 'south',
    est: 'east',
    east: 'east',
    ouest: 'west',
    west: 'west',
}

/** The parts each kind cannot do without; `top` is a top level or a height. */
const neededParts: Record<
    ObjectKind,
    ('outline' | 'along' | 'path' | 'place' | 'top' | 'steps' | 'size' | 'type' | 'every' | 'descent' | 'foot')[]
> = {
    glazing: ['type', 'along', 'top'],
    slab: ['type', 'outline'],
    slope: ['type', 'outline', 'descent', 'foot'],
    parapet: ['type', 'along'],
    column: ['type', 'place', 'top'],
    beam: ['type', 'path'],
    stair: ['type', 'path', 'top', 'steps'],
    furniture: ['type', 'place'],
    mass: ['type', 'outline', 'top'],
    terrain: ['type', 'outline'],
    water: ['type', 'outline'],
    waterfall: ['type', 'along', 'top'],
    rock: ['type', 'place', 'size'],
    tree: ['place', 'top'],
    woods: ['outline', 'top'],
    footing: ['type', 'along'],
    plate: ['type', 'along'],
    flashing: ['type', 'along'],
    anchor: ['type', 'along', 'every'],
    pipe: ['type', 'along'],
    duct: ['type', 'along'],
    cable: ['type', 'along'],
    device: ['type', 'place'],
    curb: ['type', 'along'],
    marking: ['type', 'along'],
}

/** The kinds that name a type; the others name a material. */
const typedKinds = new Set<ObjectKind>([
    'glazing',
    'slab',
    'slope',
    'parapet',
    'column',
    'beam',
    'stair',
    'furniture',
    ...Object.values(laidKinds),
])

/** The measures the type of a run needs, any of them. */
const runSizes: Record<RunKind, ('width' | 'round')[]> = {
    footing: ['width'],
    plate: ['width'],
    flashing: ['width'],
    anchor: ['width'],
    pipe: ['round'],
    duct: ['width', 'round'],
    cable: ['round'],
    curb: ['width'],
    marking: ['width'],
}

/** The kinds that run from one height to another. */
const risingKinds = new Set<ObjectKind>(['pipe', 'duct', 'cable'])

/** The shapes of furniture, by their words in either language. */
const shapes: Record<string, FurnitureShape> = {
    table: 'table',
    bureau: 'desk',
    desk: 'desk',
    chaise: 'chair',
    chair: 'chair',
    tabouret: 'stool',
    stool: 'stool',
    fauteuil: 'armchair',
    armchair: 'armchair',
    banquette: 'bench',
    bench: 'bench',
    lit: 'bed',
    bed: 'bed',
    étagère: 'shelf',
    shelf: 'shelf',
    armoire: 'cabinet',
    cabinet: 'cabinet',
    comptoir: 'counter',
    counter: 'counter',
    lampe: 'lamp',
    lamp: 'lamp',
    tapis: 'rug',
    rug: 'rug',
    sphère: 'sphere',
    sphere: 'sphere',
    boîte: 'box',
    box: 'box',
    cylindre: 'cylinder',
    cylinder: 'cylinder',
    baignoire: 'bathtub',
    bathtub: 'bathtub',
    toilette: 'toilet',
    toilet: 'toilet',
    lavabo: 'sink',
    sink: 'sink',
    lampadaire: 'streetLight',
    'street light': 'streetLight',
    "borne d'incendie": 'hydrant',
    'fire hydrant': 'hydrant',
    regard: 'manhole',
    manhole: 'manhole',
    puisard: 'catchBasin',
    'catch basin': 'catchBasin',
    'poteau électrique': 'utilityPole',
    'utility pole': 'utilityPole',
    panneau: 'sign',
    sign: 'sign',
    "panneau d'arrêt": 'stopSign',
    'stop sign': 'stopSign',
    'panneau réservé': 'reservedSign',
    'reserved parking sign': 'reservedSign',
    "panneau d'interdiction": 'noParkingSign',
    'no parking sign': 'noParkingSign',
    "grille d'arbre": 'treeGrate',
    'tree grate': 'treeGrate',
    banc: 'parkBench',
    'park bench': 'parkBench',
    'support à vélos': 'bikeRack',
    'bike rack': 'bikeRack',
}

/** The species of trees, by their words in either language. */
const species: Record<string, Species> = {
    feuillu: 'broadleaf',
    broadleaf: 'broadleaf',
    conifère: 'conifer',
    conifer: 'conifer',
    arbuste: 'shrub',
    shrub: 'shrub',
}

/** A statement and what it makes, kept while the indented lines under it are read. */
interface Parent {
    column: number
    node: Node
    object?: ObjectType | Layer | Wall | Opening | Roof | PlacedObject | { level: string }
}

/**
 * Reads the model of a project from its syntax tree, and checks it.
 *
 * @param tree - The syntax tree of the text, from VbmParser.parse.
 */
export function read(tree: Tree): Reading {
    const project: Project = {
        name: '',
        language: 'fr',
        grids: [],
        levels: [],
        materials: [],
        types: [],
        walls: [],
        roofs: [],
        objects: [],
        notes: [],
    }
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

    // Once every level and every type is read, wherever they are in the text.
    for (const wall of project.walls) {
        wall.openings.forEach((opening) => (opening.level = openingLevel(project, wall, opening)))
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
            project.guid = guidOf(node)
            return undefined
        case 'building':
            project.building = { name: textOf(field('text')), guid: guidOf(node) }
            return undefined
        case 'site':
        case 'address':
        case 'position':
        case 'orientation':
        case 'climate':
        case 'temperatures':
        case 'precipitation':
        case 'winds':
        case 'design':
        case 'heating':
        case 'cooling':
        case 'loads':
            readLocation(node, parentType, project, report)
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
                guid: guidOf(node),
            })
            return undefined
        case 'material': {
            const look = field('look')
            const standing = standingOf(look?.text.replaceAll('’', "'").replace(/\s+/g, ' ') ?? '')
            if (look && !standing) {
                report('unknownLook', look, look.text)
            }
            const { look: base, laying, finish, colour } = standing ?? plain
            const asked = node.namedChildren.find((child) => child.type === 'finish')?.text
            project.materials.push({
                name: field('name')?.text ?? '',
                text: textOf(field('text')),
                look: base,
                laying: layingOf(laying, askedLayingOf(node, report)),
                finish: finishNamed(asked ?? '') ?? finish,
                colour: writtenColour(node, report) ?? colour,
                line: node.startPosition.row,
            })
            return undefined
        }
        case 'type': {
            const kindWords = node.childrenForFieldName('kind')
            const type: ObjectType = {
                kind: kinds[kindWords[kindWords.length - 1]?.text ?? ''] ?? 'wall',
                name: field('name')?.text ?? '',
                text: textOf(field('text')),
                layers: [],
                properties: [],
                ifcClass: classOf(node),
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
            const layer: Layer = {
                thickness: lengthOf(field('thickness')),
                role: field('role')?.text ?? '',
                text: textOf(field('text')),
                material: field('material')?.text,
                place: String(type.layers.length),
            }
            type.layers.push(layer)
            const studs = node.namedChildren.find((child) => child.type === 'studs')
            if (studs) {
                const width = lengthOf(studs.childForFieldName('width'))
                const spacing = lengthOf(studs.childForFieldName('spacing'))
                const rim = studs.namedChildren.find((child) => child.type === 'rim')
                if (!framedWords[type.kind]?.test(studs.text)) {
                    report('misplaced', studs, studs.text)
                } else if (rim && !/^(solives|joists)/.test(studs.text)) {
                    report('misplaced', rim, rim.text)
                } else if (width <= 0 || spacing <= width) {
                    report('studsTooClose', studs, studs.text)
                } else {
                    layer.studs = {
                        width,
                        spacing,
                        isFurring: /fourrures|furring/.test(studs.text),
                        isRafters: /chevrons|rafters/.test(studs.text),
                        rim: rim && lengthOf(rim.namedChildren[0] ?? null),
                    }
                }
            }
            return layer
        }
        case 'between': {
            const layer = parentType === 'layer' ? (parent?.object as Layer | undefined) : undefined
            const studs = parent?.node.namedChildren.find((child) => child.type === 'studs')
            // `entre les solives` goes under `solives`: both lines say the same word.
            const word = field('kind')?.text.split(' ').pop() ?? ''
            if (!layer || !studs?.text.startsWith(word)) {
                report('misplaced', node, node.text)
                return undefined
            }
            layer.between = {
                thickness: layer.thickness,
                role: field('role')?.text ?? '',
                text: textOf(field('text')),
                material: field('material')?.text,
                place: `${layer.place} between`,
            }
            return undefined
        }
        case 'geometry': {
            const owner = parent?.object
            if (parentType === 'type' && owner) {
                readTypeGeometry(node, owner as ObjectType)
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
        case 'made_of': {
            if (parentType !== 'type' || !parent?.object) {
                report('misplaced', node, node.text)
                return undefined
            }
            const type = parent.object as ObjectType
            type.material = field('material')?.text
            type.second = field('second')?.text
            return undefined
        }
        case 'properties':
            // Kept as written: they are shown with the object, and will go to IFC.
            if (!['type', 'roof', 'wall', 'opening', 'object'].includes(parentType ?? '')) {
                report('misplaced', node, firstLine(node.text))
            } else if (parent?.object) {
                ;(parent.object as ObjectType | Wall | Opening | Roof | PlacedObject).properties.push(
                    ...propertiesOf(node),
                )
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
            const base = node.namedChildren.find((child) => child.type === 'base')
            const top = field('top')
            const standing = node.namedChildren.find((child) => child.type === 'standing')
            /** The names in a list of slopes, without the words between them. */
            const slopesOf = (list: Node | null | undefined, name: string): string[] =>
                (list?.childrenForFieldName(name) ?? [])
                    .filter((slope) => slope.type === 'identifier')
                    .map((slope) => slope.text)
            const wall: Wall = {
                name: field('name')?.text ?? '',
                type: field('type')?.text ?? '',
                level: (parent?.object as { level: string }).level,
                from: placeOf(path?.childForFieldName('from') ?? null),
                to: placeOf(path?.childForFieldName('to') ?? null),
                justify: justifyOf(field('justify')?.text ?? ''),
                base: lengthOf(base?.namedChildren[0] ?? null),
                topLevel: top?.childForFieldName('level')?.text,
                height: top?.childForFieldName('height') ? lengthOf(top.childForFieldName('height')) : undefined,
                under: slopesOf(top, 'under'),
                on: slopesOf(standing, 'on'),
                openings: [],
                properties: [],
                ifcClass: classOf(node),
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
            const part = (kind: string): Millimetres | undefined => {
                const found = node.namedChildren.find((child) => child.type === kind)
                return found && lengthOf(found.namedChildren.find((child) => child.type === 'length') ?? null)
            }
            const opening: Opening = {
                kind: kinds[field('kind')?.text ?? ''] === 'window' ? 'window' : 'door',
                name: field('name')?.text ?? '',
                type: field('type')?.text ?? '',
                level: (parent?.object as Wall).level,
                at: lengthOf(field('at')),
                sill: part('sill'),
                lintel: part('lintel'),
                doubled: node.namedChildren.some((child) => child.type === 'doubled') || undefined,
                properties: [],
                ifcClass: classOf(node),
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
                type: field('type')?.text,
                gables: field('gables')?.text,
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
        case 'object': {
            if (parentType !== 'placement') {
                report('misplaced', node, firstLine(node.text))
                return undefined
            }
            const object = readObject(node, (parent?.object as { level: string }).level)
            project.objects.push(object)
            return object
        }
        case 'note': {
            if (parentType !== 'placement') {
                report('misplaced', node, firstLine(node.text))
                return undefined
            }
            const place = node.namedChildren.find((child) => child.type === 'place')
            project.notes.push({
                name: field('name')?.text ?? '',
                text: textOf(field('text')),
                level: (parent?.object as { level: string }).level,
                place: placeOf(place?.namedChildren.find((child) => child.type === 'point') ?? null),
                guid: guidOf(node),
                line: node.startPosition.row,
            })
            return undefined
        }
        case 'void': {
            const slab = parentType === 'object' ? (parent?.object as PlacedObject | undefined) : undefined
            if (slab?.kind !== 'slab' && slab?.kind !== 'slope') {
                report('misplaced', node, firstLine(node.text))
                return undefined
            }
            const outline = node.namedChildren.find((child) => child.type === 'outline')
            slab.voids.push({
                name: field('name')?.text ?? '',
                outline: outline ? placesOf(outline) : [],
                guid: guidOf(node),
            })
            return undefined
        }
        case 'contour': {
            const terrain = parentType === 'object' ? (parent?.object as PlacedObject | undefined) : undefined
            if (terrain?.kind !== 'terrain') {
                report('misplaced', node, firstLine(node.text))
                return undefined
            }
            terrain.contours.push({ elevation: lengthOf(field('elevation')), points: placesOf(node) })
            return undefined
        }
        default:
            return undefined
    }
}

/** Reads the `géométrie:` line of a type into it. */
function readTypeGeometry(node: Node, type: ObjectType): void {
    for (const item of node.namedChildren) {
        const field = (name: string): Node | null => item.childForFieldName(name)
        const value = lengthOf(item.namedChildren.find((child) => child.type === 'length') ?? null)
        switch (item.type) {
            case 'size':
                type.width = lengthOf(field('width'))
                type.height = lengthOf(field('height'))
                type.third = field('third') ? lengthOf(field('third')) : undefined
                break
            case 'sill':
                type.sill = value
                break
            case 'lintel':
                type.lintel = value
                break
            case 'doubled':
                type.doubled = true
                break
            case 'round':
                type.round = value
                break
            case 'thickness':
                type.thickness = value
                break
            case 'width':
                type.width = value
                break
            case 'rounding':
                type.rounding = value
                break
            case 'frame':
                type.frame = value
                break
            case 'heel':
                type.heel = value
                break
            case 'stringers':
                type.stringers = value
                break
            case 'cut_stringers':
                type.stringers = value
                type.cutStringers = true
                break
            case 'guard':
                type.guard = value
                type.guardMaterial = field('material')?.text
                break
            case 'lining':
                type.lining = value
                break
            case 'sliding':
                type.sliding = true
                break
            case 'threshold':
                type.threshold = value
                break
            case 'hanging':
                type.hanging = true
                break
            case 'division':
                type.division = [Number(field('across')?.text ?? 1), Number(field('up')?.text ?? 1)]
                break
            case 'module':
                type.module = [lengthOf(field('width')), lengthOf(field('height'))]
                break
            case 'shape':
                type.shape = shapes[field('shape')?.text ?? '']
                break
        }
    }
}

/** Reads a line made of a kind, a name and parts. */
function readObject(node: Node, level: string): PlacedObject {
    const object: PlacedObject = {
        kind: objectKinds[(node.childForFieldName('kind')?.text ?? '').replace('’', "'")] ?? 'mass',
        name: node.childForFieldName('name')?.text ?? '',
        level,
        type: node.childForFieldName('type')?.text,
        justify: 'centre',
        turned: 0,
        railings: [],
        voids: [],
        contours: [],
        properties: [],
        ifcClass: classOf(node),
        guid: guidOf(node),
        line: node.startPosition.row,
    }
    for (const part of node.namedChildren) {
        const field = (name: string): Node | null => part.childForFieldName(name)
        const first = part.namedChildren[0] ?? null
        switch (part.type) {
            case 'outline':
                object.outline = placesOf(part)
                break
            case 'along':
                object.along = placesOf(part)
                break
            case 'path':
                object.from = placeOf(field('from'))
                object.to = placeOf(field('to'))
                break
            case 'place':
                object.place = placeOf(first)
                break
            case 'justify':
                object.justify = justifyOf(part.text)
                break
            case 'top':
                object.topLevel = field('level')?.text
                object.height = field('height') ? lengthOf(field('height')) : undefined
                break
            case 'base':
                object.base = lengthOf(first)
                break
            case 'raised':
                object.raised = lengthOf(first)
                break
            case 'turned':
                object.turned = Number(first?.text ?? 0)
                break
            case 'joists':
                object.joists = [field('from')?.text ?? '', field('to')?.text ?? '']
                break
            case 'descent':
                object.descent = {
                    pitch: slopeOf(field('pitch')?.text ?? ''),
                    towards: sides[field('towards')?.text ?? ''] ?? 'south',
                }
                break
            case 'foot':
                object.foot = lengthOf(first)
                break
            case 'every':
                object.every = lengthOf(first)
                break
            case 'steps':
                object.steps = Number(first?.text ?? 0)
                break
            case 'railing':
                object.railings.push({
                    kind: /^garde|^guard/.test(field('kind')?.text ?? '') ? 'guard' : 'handrail',
                    side: /gauche|left/.test(part.text) ? 'left' : /droite|right/.test(part.text) ? 'right' : 'both',
                })
                break
            case 'trees':
                object.trees = Number(first?.text ?? 0)
                break
            case 'species':
                object.species = species[part.text]
                break
            case 'size':
                object.size = [
                    lengthOf(field('width')),
                    lengthOf(field('height')),
                    lengthOf(field('third') ?? field('height')),
                ]
                break
        }
    }
    return object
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
    once(project.materials)
    once([...project.walls, ...project.walls.flatMap((wall) => wall.openings), ...project.roofs, ...project.objects])
    once(project.notes)

    const grids = new Set(project.grids.map((grid) => grid.name))
    const levels = new Set(project.levels.map((level) => level.name))
    const types = new Map(project.types.map((type) => [type.name, type]))
    const walls = new Map(project.walls.map((wall) => [wall.name, wall]))
    const materials = new Set(project.materials.map((material) => material.name))
    const point = (place: Place, node: Node): void => {
        for (const name of place.grids) {
            if (!grids.has(name)) {
                report('unknownGrid', node, name)
            }
        }
    }

    const material = (name: string | undefined, line: number): void => {
        if (name !== undefined && !materials.has(name)) {
            report('unknownMaterial', lineNode(line), name)
        }
    }

    const askedClass = (item: { ifcClass?: string; line: number; kind?: string }): void => {
        const isOpening = item.kind === 'door' || item.kind === 'window'
        if (item.ifcClass !== undefined && !isAskable(item.ifcClass, isOpening)) {
            report('unknownClass', lineNode(item.line), item.ifcClass)
        }
    }
    const { types: allTypes, walls: allWalls, objects } = project
    ;[...allTypes, ...allWalls, ...allWalls.flatMap((wall) => wall.openings), ...objects].forEach(askedClass)

    for (const type of project.types) {
        material(type.material, type.line)
        material(type.second, type.line)
        material(type.guardMaterial, type.line)
        for (const layer of type.layers) {
            material(layer.material, type.line)
            material(layer.between?.material, type.line)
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
        for (const name of [...wall.under, ...wall.on]) {
            if (!project.objects.some((object) => object.kind === 'slope' && object.name === name)) {
                report('unknownSlope', node, name)
            }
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
        const wallTop = wallHeight(project, wall)
        if (wall.under.length > 0 && wallTop === undefined) {
            report('noSlopeAbove', node, wall.name)
        }
        const tops = wallTops(project, wall)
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
            // Under a slope, the lowest place over the opening counts.
            const sides = [opening.at - openingType.width / 2, opening.at + openingType.width / 2]
            const over = tops.flatMap(({ along, heightAt }) => {
                const [start, end] = [Math.max(along[0], sides[0]), Math.min(along[1], sides[1])]
                return end > start ? [heightAt(start, 0), heightAt(end, 0)] : []
            })
            const height = over.length > 0 ? Math.min(...over) : wallTop
            if (height !== undefined && sill + openingType.height > height) {
                report('openingTooHigh', openingNode, opening.name, wall.name)
                continue
            }
            // A lintel goes under the double top plate.
            const lintel = opening.lintel ?? openingType.lintel
            const studs = type?.layers.find((layer) => layer.studs && !layer.studs.isFurring)?.studs
            if (
                height !== undefined &&
                lintel !== undefined &&
                studs &&
                sill + openingType.height + lintel > height - 2 * studs.width
            ) {
                report('lintelTooHigh', openingNode, opening.name, wall.name)
            }
        }
    }

    for (const object of project.objects) {
        const node = lineNode(object.line)
        if (!levels.has(object.level)) {
            report('unknownLevel', node, object.level)
        }
        if (object.topLevel !== undefined && !levels.has(object.topLevel)) {
            report('unknownLevel', node, object.topLevel)
        }
        const has = {
            outline: object.outline,
            along: object.along,
            path: object.from,
            place: object.place,
            top: object.topLevel ?? object.height,
            steps: object.steps,
            size: object.size,
            type: object.type,
            every: object.every,
            descent: object.descent,
            foot: object.foot,
        }
        for (const part of neededParts[object.kind]) {
            if (has[part] === undefined) {
                report('missingPart', node, object.name, part)
            }
        }
        if (object.kind === 'terrain' && object.contours.length === 0) {
            report('noContours', node, object.name)
        }
        for (const name of object.joists ?? []) {
            if (!grids.has(name)) {
                report('unknownGrid', node, name)
            }
        }
        const places = [object.from, object.to, object.place].filter((place) => place !== undefined)
        const lists = [object.outline ?? [], object.along ?? [], ...object.voids.map((hole) => hole.outline)]
        for (const place of [...places, ...lists.flat(), ...object.contours.flatMap((contour) => contour.points)]) {
            point(place, node)
            if (place.up !== 0 && !risingKinds.has(object.kind)) {
                report('misplaced', node, place.text)
            }
        }
        if (object.type === undefined) {
            continue
        }
        if (typedKinds.has(object.kind)) {
            const type = types.get(object.type)
            if (!type) {
                report('unknownType', node, object.type)
            } else if (type.kind !== typeKindOf(object.kind)) {
                report('wrongType', node, object.type)
            } else if (object.kind === 'slope') {
                // A slope has rafters: trusses hold two of them.
                if (type.layers.some((layer) => layer.studs && !layer.studs.isRafters)) {
                    report('wrongType', node, object.type)
                }
            } else if (type.layers.some((layer) => layer.studs) && !object.joists) {
                report('missingPart', node, object.name, 'joists')
            } else if (type.kind in runSizes && !runSizes[type.kind as RunKind].some((name) => type[name])) {
                report('noSize', node, object.type)
            }
        } else {
            material(object.type, object.line)
        }
    }

    for (const note of project.notes) {
        const node = lineNode(note.line)
        if (!levels.has(note.level)) {
            report('unknownLevel', node, note.level)
        }
        point(note.place, node)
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
        for (const [name, kind] of [
            [roof.type, 'roof'],
            [roof.gables, 'wall'],
        ]) {
            const type = types.get(name ?? '')
            if (name !== undefined && !type) {
                report('unknownType', node, name)
            } else if (name !== undefined && type?.kind !== kind) {
                report('wrongType', node, name)
            } else if (kind === 'roof' && type?.layers.some((layer) => layer.studs?.isRafters)) {
                report('wrongType', node, type.name)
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
 * The point of a place (`A/1 décalé 1200 est`), or undefined when a grid is unknown.
 *
 * @param project - The project and its grids.
 * @param place - The place, a crossing of two grids and how far from it.
 */
export function pointOf(project: Project, place: Place): Point | undefined {
    const point: Partial<Point> = {}
    for (const name of place.grids) {
        const grid = project.grids.find((candidate) => candidate.name === name)
        if (!grid) {
            return undefined
        }
        point[grid.axis] = grid.at
    }
    return point.x === undefined || point.y === undefined
        ? undefined
        : { x: point.x + place.east, y: point.y + place.north }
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
    if (wall.under.length > 0) {
        const tops = wallTops(project, wall).flatMap(({ along, heightAt }) => along.map((at) => heightAt(at, 0)))
        return tops.length > 0 ? Math.max(...tops) : undefined
    }
    const top = project.levels.find((level) => level.name === wall.topLevel)
    return base && top ? top.elevation - base.elevation - wall.base : undefined
}

// The level an opening of a wall is on: the highest one its foot reaches, and never under the level
// of its wall, whose foot may go down below its floor.
function openingLevel(project: Project, wall: Wall, opening: Opening): string {
    const base = project.levels.find((level) => level.name === wall.level)
    if (!base) {
        return wall.level
    }
    const type = project.types.find(({ kind, name }) => kind === opening.kind && name === opening.type)
    const sill = opening.kind === 'window' ? (opening.sill ?? type?.sill ?? 0) : 0
    const foot = base.elevation + wall.base + sill
    return project.levels
        .filter((level) => level.elevation > base.elevation && level.elevation <= foot)
        .reduce((highest, level) => (level.elevation > highest.elevation ? level : highest), base).name
}

/** The kind of type an object of a kind names: a slope is of a type of roof. */
export function typeKindOf(kind: ObjectKind): ObjectKind | 'roof' {
    return kind === 'slope' ? 'roof' : kind
}

/** How much higher a slope is than its thickness, measured upright. */
export function uprightOf(pitch: number): number {
    return Math.hypot(1, pitch)
}

/**
 * The underside of a slope of a roof: the points around it, and its elevation over a point of the
 * plan. Undefined when a part of the slope is missing.
 */
export function undersideOf(
    project: Project,
    slope: PlacedObject,
): { outline: Point[]; elevationAt: (point: Point) => Millimetres } | undefined {
    const level = project.levels.find(({ name }) => name === slope.level)
    const outline = (slope.outline ?? []).map((place) => pointOf(project, place))
    const known = outline.filter((point) => point !== undefined)
    const { descent, foot } = slope
    if (!level || !descent || foot === undefined || known.length < 3 || known.length < outline.length) {
        return undefined
    }
    const { pitch, towards } = descent
    // How far a point is down the slope; the lowest edge is the farthest.
    const down = ({ x, y }: Point): Millimetres =>
        towards === 'north' ? y : towards === 'south' ? -y : towards === 'east' ? x : -x
    const lowest = Math.max(...known.map(down))
    return { outline: known, elevationAt: (point) => level.elevation + foot + (lowest - down(point)) * pitch }
}

/** A part of the top of a wall that goes up to a slope of a roof. */
export interface WallTop {
    /** Its ends along the wall. */
    along: [Millimetres, Millimetres]
    /** The height of the underside of the slope over the foot of the wall, at a place along it and across it. */
    heightAt: (along: Millimetres, across: Millimetres) => Millimetres
    /** How much higher the top of the rafters is, or 0 when the slope goes on past the wall. */
    depth: Millimetres
    /** The height of its foot there, when it stands on a slope. */
    footAt?: (along: Millimetres, across: Millimetres) => Millimetres
}

/** A slope over or under a wall: the parts of the wall it meets, and its height along and across it. */
interface Cover {
    ranges: [Millimetres, Millimetres][]
    heightAt: (along: Millimetres, across: Millimetres) => Millimetres
}

/**
 * The top of a wall that goes up to slopes of a roof, or that stands on some, part by part from its
 * start: over each, the lowest slope, and under it, the highest. Nothing where no slope is over it,
 * nor where the one it stands on is higher than the one it goes up to.
 */
export function wallTops(project: Project, wall: Wall): WallTop[] {
    const from = pointOf(project, wall.from)
    const to = pointOf(project, wall.to)
    const level = project.levels.find(({ name }) => name === wall.level)
    const length = wallLength(project, wall)
    if (!from || !to || !level || length === 0) {
        return []
    }
    const [east, north] = [(to.x - from.x) / length, (to.y - from.y) / length]
    // The exterior is on the right of the path.
    const at = (along: Millimetres, across: Millimetres): Point => ({
        x: from.x + east * along + north * across,
        y: from.y + north * along - east * across,
    })
    // Looked for over the middle of the structure: a slope often stops at its exterior face.
    const type = project.types.find(({ kind, name }) => kind === 'wall' && name === wall.type)
    const structure = type?.layers.find(({ role }) => role === 'structure')?.thickness ?? thicknessOf(type)
    const past = depthToStructure(type)
    const outside = { exterior: 0, interior: thicknessOf(type), centre: thicknessOf(type) / 2, structure: past }
    const middle = outside[wall.justify] - past - structure / 2

    /** A slope as the wall meets it, how much higher its rafters and its own top are, and where it goes on past the wall. */
    const meet = (name: string): (Cover & { past: Cover['ranges']; depth: Millimetres; whole: Millimetres })[] => {
        const slope = project.objects.find((object) => object.kind === 'slope' && object.name === name)
        const underside = slope && undersideOf(project, slope)
        if (!underside) {
            return []
        }
        const type = project.types.find(({ kind, name }) => kind === 'roof' && name === slope.type)
        const layers = type?.layers ?? []
        const framed = layers.findIndex((layer) => layer.studs)
        const depth = framed < 0 ? 0 : layers.slice(framed).reduce((sum, layer) => sum + layer.thickness, 0)
        const upright = uprightOf(slope.descent?.pitch ?? 0)
        const heightAt = (along: Millimetres, across: Millimetres): Millimetres =>
            underside.elevationAt(at(along, across)) - level.elevation - wall.base
        const rangesAt = (across: Millimetres): [Millimetres, Millimetres][] =>
            rangesInside(at(0, across), at(length, across), underside.outline).map(([start, end]) => [
                start * length,
                end * length,
            ])
        return [
            {
                ranges: rangesAt(middle),
                past: rangesAt(outside[wall.justify] + 1),
                heightAt,
                depth: depth * upright,
                whole: thicknessOf(type) * upright,
            },
        ]
    }

    const whole: [Millimetres, Millimetres][] = [[0, length]]
    const flat = wall.under.length === 0 && wall.on.length > 0 ? wallHeight(project, wall) : undefined
    const covers = [
        ...wall.under.flatMap(meet),
        ...(flat === undefined ? [] : [{ ranges: whole, past: whole, heightAt: () => flat, depth: 0 }]),
    ]
    // It stands on the top of a slope, not on its underside.
    const feet = wall.on.flatMap(meet).map(({ ranges, heightAt, whole }): Cover => ({
        ranges,
        heightAt: (along, across) => heightAt(along, across) + whole,
    }))

    // Where the slope over or under the wall may change: at the edges of each, and where two of them cross.
    const all: Cover[] = [...covers, ...feet]
    const marks = all.flatMap(({ ranges }) => ranges.flat())
    for (const [index, one] of all.entries()) {
        for (const other of all.slice(index + 1)) {
            const gap = (along: Millimetres): Millimetres => one.heightAt(along, 0) - other.heightAt(along, 0)
            const change = gap(length) - gap(0)
            marks.push(...(change === 0 ? [] : [(-gap(0) / change) * length]))
        }
    }
    const steps = [...marks].filter((mark) => mark >= 0 && mark <= length).sort((a, b) => a - b)
    return steps.slice(1).flatMap((end, index): WallTop[] => {
        const start = steps[index]
        const half = (start + end) / 2
        const isOver = (ranges: [Millimetres, Millimetres][]): boolean =>
            ranges.some((range) => range[0] <= half && range[1] >= half)
        const [lowest] = covers
            .filter(({ ranges }) => isOver(ranges))
            .sort((a, b) => a.heightAt(half, 0) - b.heightAt(half, 0))
        const [foot] = feet
            .filter(({ ranges }) => isOver(ranges))
            .sort((a, b) => b.heightAt(half, 0) - a.heightAt(half, 0))
        if (end - start <= 0.01 || !lowest || (foot && foot.heightAt(half, 0) >= lowest.heightAt(half, 0))) {
            return []
        }
        const { heightAt, past, depth } = lowest
        return [{ along: [start, end], heightAt, depth: isOver(past) ? 0 : depth, footAt: foot?.heightAt }]
    })
}

/** The parts of a line that are inside an outline, from 0 at its start to 1 at its end. */
function rangesInside(from: Point, to: Point, outline: Point[]): [number, number][] {
    const [dx, dy] = [to.x - from.x, to.y - from.y]
    const side = (point: Point): number => dx * (point.y - from.y) - dy * (point.x - from.x)
    const crossings = outline
        .flatMap((a, index) => {
            const b = outline[(index + 1) % outline.length]
            const [sideA, sideB] = [side(a), side(b)]
            if (sideA > 0 === sideB > 0) {
                return []
            }
            const part = sideA / (sideA - sideB)
            const [x, y] = [a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part]
            return [((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy)]
        })
        .sort((a, b) => a - b)
    return crossings.flatMap((start, index): [number, number][] => {
        const range: [number, number] = [Math.max(0, start), Math.min(1, crossings[index + 1] ?? 0)]
        return index % 2 === 0 && range[1] > range[0] ? [range] : []
    })
}

/** The thickness of a type, the sum of its layers or as written; 200 mm when it has none. */
export function thicknessOf(type: ObjectType | undefined): Millimetres {
    const sum = type?.layers.reduce((total, layer) => total + layer.thickness, 0) ?? 0
    return sum > 0 ? sum : (type?.thickness ?? 200)
}

/** How far the exterior face of a wall type is from its first structural layer; 0 when it has none. */
export function depthToStructure(type: ObjectType | undefined): Millimetres {
    const index = type?.layers.findIndex((layer) => layer.role === 'structure') ?? -1
    return type && index > 0 ? type.layers.slice(0, index).reduce((sum, layer) => sum + layer.thickness, 0) : 0
}

/** The place a node `point` writes. */
function placeOf(node: Node | null): Place {
    const place: Place = {
        grids: [node?.childForFieldName('x')?.text ?? '', node?.childForFieldName('y')?.text ?? ''],
        east: 0,
        north: 0,
        up: 0,
        text: node?.text ?? '',
    }
    for (const offset of node?.namedChildren.filter((child) => child.type === 'offset') ?? []) {
        const distance = lengthOf(offset.childForFieldName('distance'))
        const towards = offset.childForFieldName('towards')?.text ?? ''
        if (/^(est|east)$/.test(towards)) {
            place.east += distance
        } else if (/^(ouest|west)$/.test(towards)) {
            place.east -= distance
        } else if (/^(haut|up)$/.test(towards)) {
            place.up += distance
        } else if (/^(nord|north)$/.test(towards)) {
            place.north += distance
        } else {
            place.north -= distance
        }
    }
    return place
}

/** The places of a list of points. */
function placesOf(node: Node): Place[] {
    return node.namedChildren.filter((child) => child.type === 'point').map(placeOf)
}

/** Which part follows the path, from its words. */
function justifyOf(text: string): Justify {
    return /structure/.test(text)
        ? 'structure'
        : /extérieure|exterior/.test(text)
          ? 'exterior'
          : /intérieure|interior/.test(text)
            ? 'interior'
            : 'centre'
}

/** What a material whose look is not known is drawn as. */
const plain: Standing = { french: 'uni', english: 'plain', group: 'paint', look: 'plain', colour: 0xcccccc }

/** The layings of a material, by their words in either language. */
const courses: Record<string, Courses> = {
    'joints alignés': 'aligned',
    'aligned joints': 'aligned',
    'joints décalés': 'half',
    'staggered joints': 'half',
    'joints au tiers': 'third',
    'joints at a third': 'third',
    'joints au hasard': 'random',
    'random joints': 'random',
    'en bâtons rompus': 'herringbone',
    'in herringbone': 'herringbone',
    'en chevrons': 'chevron',
    'in chevrons': 'chevron',
    'en panier': 'basket',
    'in basket weave': 'basket',
    'en hexagones': 'hexagon',
    'in hexagons': 'hexagon',
    'en pastilles': 'round',
    'in rounds': 'round',
    'en écailles': 'scale',
    'in scales': 'scale',
}

/** The colour written on a line, reported when the language has none of that name; undefined when it says none. */
function writtenColour(
    node: Node,
    report: (code: ProblemCode, node: Node, ...words: string[]) => void,
): number | undefined {
    const colour = node.childForFieldName('colour')
    if (!colour) {
        return undefined
    }
    const shade = node.childForFieldName('shade')?.text
    const value = colourOf(
        colour.text,
        shade === undefined ? undefined : /clair|light/.test(shade) ? 'light' : ('dark' satisfies Shade),
    )
    if (value === undefined) {
        report('unknownColour', colour, colour.text)
    }
    return value ?? 0xcccccc
}

/** What the line of a material says of the way it is laid. */
function askedLayingOf(node: Node, report: (code: ProblemCode, node: Node, ...words: string[]) => void): AskedLaying {
    const find = (type: string): Node | undefined => node.namedChildren.find((child) => child.type === type)
    const [piece, joint, direction] = [find('piece'), find('joint'), find('direction')]
    const checks = find('checks')
    const [size, height] = [piece?.childForFieldName('size'), piece?.childForFieldName('height')]
    return {
        length: size && height ? lengthOf(size) : undefined,
        height: height ? lengthOf(height) : size ? lengthOf(size) : undefined,
        joint: joint && lengthOf(joint.childForFieldName('width')),
        jointColour: joint && writtenColour(joint, report),
        otherColour: checks && writtenColour(checks, report),
        courses: courses[find('laying')?.text ?? ''],
        isVertical: direction && direction.text === 'vertical',
    }
}

/** The text between the parentheses of a free text. */
export function textOf(node: Node | null): string {
    return node ? node.text.slice(1, -1) : ''
}

/** The guid written at the end of a line, after its semicolon. */
function guidOf(node: Node): string | undefined {
    return node.namedChildren.find((child) => child.type === 'guid')?.childForFieldName('value')?.text
}

/** The IFC class written at the end of a line, in place of the one of its kind. */
function classOf(node: Node): string | undefined {
    return node.namedChildren.find((child) => child.type === 'ifc_class')?.childForFieldName('class')?.text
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
export function lengthOf(node: Node | null): Millimetres {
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
export function firstLine(text: string): string {
    return text.split('\n')[0]
}
