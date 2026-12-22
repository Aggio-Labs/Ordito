// Language/Objects.ts - draws the objects of a project of Voice Building Modeling that are neither
// walls nor roofs: slabs, glazings, parapets, stairs, furniture, and those of the site
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { buildFurniture } from './Furniture'
import type { Item } from './Geometry'
import { layJoists, type Strip } from './Joists'
import type { Look } from './Catalogue'
import { cutColourOf, finishOf, type Palette } from './Materials'
import {
    pointOf,
    thicknessOf,
    undersideOf,
    uprightOf,
    type Justify,
    type Layer,
    type Millimetres,
    type ObjectType,
    type Place,
    type PlacedObject,
    type Point,
    type Project,
    type RunKind,
} from './Model'
import { randomFrom } from './Random'
import { addRun } from './Runs'
import {
    box,
    frameOf,
    isInside,
    layDownSlope,
    parapetProfile,
    Pieces,
    raise,
    sweep,
    toScene,
    turnTexture,
    withTextureInMetres,
    type Range,
} from './Shapes'
import { addStair } from './Stairs'
import { buildRock, buildTrees, buildWaterfall, Ground, type Dig, type Planting } from './Site'

/** The size of the bars of a window when its type gives none. */
export const usualFrame = 50

/** How what is laid along a path looks when its type names no material. */
const runFinishes: Record<RunKind, [Look, number]> = {
    footing: ['concrete', 0xa9a59c],
    plate: ['wood', 0xe3c08a],
    flashing: ['metal', 0x8f969c],
    anchor: ['metal', 0x8f969c],
    pipe: ['plain', 0xf0f0ec],
    duct: ['metal', 0xb9bfc4],
    cable: ['plain', 0xf4e04d],
    curb: ['concrete', 0xb9b6ae],
    marking: ['plain', 0xf2f2ee],
}

/** What the objects of a project share while they are drawn. */
interface Drawing {
    project: Project
    palette: Palette
    types: Map<string, ObjectType>
    grounds: Ground[]
}

/**
 * Draws every object of a project that has the parts it needs; the check reports the others.
 *
 * @param project - The project.
 * @param palette - Its materials.
 */
export function buildObjects(project: Project, palette: Palette): THREE.Object3D[] {
    const drawing: Drawing = {
        project,
        palette,
        types: new Map(project.types.map((type) => [`${type.kind} ${type.name}`, type])),
        grounds: [],
    }
    const objects: THREE.Object3D[] = []
    const draw = (object: PlacedObject): void => {
        const drawn = buildObject(drawing, object)
        if (drawn) {
            drawn.name = object.name
            drawn.userData.item = { kind: 'object', object } satisfies Item
            objects.push(drawn)
        }
    }
    // The ground first: the rocks and the trees stand on it.
    project.objects.filter((object) => object.kind === 'terrain').forEach(draw)
    project.objects.filter((object) => object.kind !== 'terrain').forEach(draw)
    return objects
}

/**
 * The two faces of a wall, a glazing or a parapet across its path, its right (the exterior) first
 * towards the positive.
 *
 * @param justify - Which part follows the path.
 * @param thickness - The thickness.
 * @param toStructure - How far its structure is from its exterior face.
 */
export function acrossOf(justify: Justify, thickness: Millimetres, toStructure = 0): Range {
    if (justify === 'structure') {
        return [toStructure - thickness, toStructure]
    }
    return justify === 'exterior'
        ? [-thickness, 0]
        : justify === 'interior'
          ? [0, thickness]
          : [-thickness / 2, thickness / 2]
}

/**
 * Adds a pane of glass and its bars to pieces: bars around it and between its panes.
 *
 * @param pieces - The pieces to add to.
 * @param frame - The frame of the wall or of the glazing.
 * @param along - The ends of the window along it.
 * @param up - Its bottom and its top.
 * @param middle - Where the pane is, across the wall.
 * @param panes - The number of panes, across and up.
 * @param bar - The width of a bar.
 * @param materials - What the bars and the pane are made of.
 */
export function addGlass(
    pieces: Pieces,
    frame: THREE.Matrix4,
    along: Range,
    up: Range,
    middle: Millimetres,
    panes: [number, number],
    bar: Millimetres,
    materials: { bars: THREE.Material; glass: THREE.Material },
    depth = bar,
): void {
    const across: Range = [middle - depth / 2, middle + depth / 2]
    pieces.add(box(frame, along, [middle - 4, middle + 4], up), materials.glass)
    for (let index = 0; index <= panes[0]; index++) {
        const at = along[0] + (index / panes[0]) * (along[1] - along[0] - bar)
        pieces.add(box(frame, [at, at + bar], across, up), materials.bars)
    }
    for (let index = 0; index <= panes[1]; index++) {
        const at = up[0] + (index / panes[1]) * (up[1] - up[0] - bar)
        pieces.add(box(frame, along, across, [at, at + bar]), materials.bars)
    }
}

// Draws one object, or nothing when a part it needs is missing.
function buildObject(drawing: Drawing, object: PlacedObject): THREE.Object3D | undefined {
    const { project, palette } = drawing
    const level = project.levels.find((candidate) => candidate.name === object.level)
    if (!level) {
        return undefined
    }
    const type = drawing.types.get(`${object.kind} ${object.type}`)
    const outline = pointsOf(project, object.outline)
    const along = pointsOf(project, object.along)
    const from = object.from && pointOf(project, object.from)
    const to = object.to && pointOf(project, object.to)
    const at = object.place && pointOf(project, object.place)
    const base = level.elevation + (object.base ?? 0)
    const topLevel = project.levels.find((candidate) => candidate.name === object.topLevel)
    const top = object.height !== undefined ? base + object.height : topLevel?.elevation
    const raised = level.elevation + (object.raised ?? 0)
    const pieces = new Pieces()

    switch (object.kind) {
        case 'slab':
            return outline && type && buildSlab(drawing, object, type, outline, raised)
        case 'slope': {
            const type = drawing.types.get(`roof ${object.type}`)
            const underside = undersideOf(project, object)
            if (!type || !underside || !object.descent) {
                return undefined
            }
            // Laid flat, as thick as it is measured upright, then tilted.
            const upright = uprightOf(object.descent.pitch)
            const flat = buildSlab(drawing, object, type, underside.outline, thicknessOf(type) * upright, upright)
            tilt(flat, underside.elevationAt)
            return flat
        }
        case 'mass':
            if (!outline || top === undefined || top <= base) {
                return undefined
            }
            pieces.add(raise(outline, [], [base, top]), palette.get(object.type, 'stone', 0x9a9184))
            break
        case 'parapet': {
            if (!along || !type) {
                return undefined
            }
            const across = acrossOf(object.justify, type.width ?? 150)
            const profile = parapetProfile(across, [0, type.height ?? 900], type.rounding ?? 0)
            pieces.add(sweep(along, profile, base), palette.get(type.material, 'concrete', 0xd9c9a8))
            break
        }
        case 'glazing':
            if (!along || !type || top === undefined || top <= base) {
                return undefined
            }
            addGlazing(drawing, pieces, type, along, object.justify, [base, top])
            break
        case 'column': {
            if (!at || !type || top === undefined || top <= base) {
                return undefined
            }
            const material = palette.get(type.material, 'concrete', 0xd9c9a8)
            if (type.round !== undefined) {
                const radius = type.round / 2000
                const shaft = new THREE.CylinderGeometry(radius, radius, (top - base) / 1000, 24)
                pieces.add(shaft.translate(...toScene(at.x, at.y, (base + top) / 2).toArray()), material)
            } else {
                const [width, depth] = [type.width ?? 300, type.height ?? 300]
                const frame = turnedFrame(at, base, object.turned)
                pieces.add(box(frame, [-width / 2, width / 2], [-depth / 2, depth / 2], [0, top - base]), material)
            }
            break
        }
        case 'beam': {
            if (!from || !to || !type) {
                return undefined
            }
            const [width, height] = [type.width ?? 200, type.height ?? 400]
            const length = Math.hypot(to.x - from.x, to.y - from.y)
            const frame = frameOf(from, to, raised - height)
            const beam = box(frame, [0, length], [-width / 2, width / 2], [0, height])
            pieces.add(beam, palette.get(type.material, 'concrete', 0xd9c9a8))
            break
        }
        case 'stair':
            if (!from || !to || !type || !object.steps || top === undefined || top <= base) {
                return undefined
            }
            addStair(palette, pieces, type, object, [from, to], [base, top])
            break
        case 'footing':
        case 'plate':
        case 'flashing':
        case 'anchor':
        case 'pipe':
        case 'duct':
        case 'cable':
        case 'curb':
        case 'marking': {
            if (!along || along.length < 2 || !type) {
                return undefined
            }
            // A curb is laid by its top, level with the sidewalk it holds.
            const foot = object.raised === undefined ? base : raised - (type.height ?? 0)
            const points = along.map((point, index) => ({ ...point, z: foot + (object.along?.[index].up ?? 0) }))
            const across = acrossOf(object.justify, type.width ?? 0)
            const [look, colour] = runFinishes[object.kind]
            const material = palette.get(type.material, look, colour)
            addRun(pieces, object.kind, type, points, across, object.every ?? 0, material)
            break
        }
        case 'device':
        case 'furniture':
            return type && at && buildFurniture(object.name, type, palette, at, base, object.turned)
        case 'terrain': {
            if (!outline || object.contours.length === 0) {
                return undefined
            }
            const lines = object.contours.flatMap((contour) => {
                const points = pointsOf(project, contour.points)
                return points ? [{ elevation: level.elevation + contour.elevation, points }] : []
            })
            const ground = Ground.of(outline, lines)
            drawing.grounds.push(ground)
            const digs = digsOf(project, drawing.types)
            return ground.draw(palette.get(object.type, 'grass', 0x6f7f4a), digs, deepestOf(project, drawing.types))
        }
        case 'water': {
            if (!outline) {
                return undefined
            }
            pieces.add(raise(outline, [], [raised - 20, raised]), palette.get(object.type, 'water', 0x4f7f8c))
            // The visitor wades: the bed carries them, not the water.
            const water = pieces.build(object.name)
            water.userData.isPassable = true
            return water
        }
        case 'waterfall':
            return along && along.length > 1 && object.height !== undefined
                ? buildWaterfall(along, [raised - object.height, raised], palette.get(object.type, 'water', 0x4f7f8c))
                : undefined
        case 'rock': {
            if (!at || !object.size) {
                return undefined
            }
            const foot = object.base === undefined ? (groundAt(drawing, at) ?? level.elevation) : base
            const rock = buildRock(object.name, at, foot, object.size, object.turned)
            pieces.add(rock, palette.get(object.type, 'rock', 0x8a8276))
            break
        }
        case 'tree': {
            if (!at || object.height === undefined) {
                return undefined
            }
            const elevation = object.base === undefined ? (groundAt(drawing, at) ?? level.elevation) : base
            return plant(drawing, object, [{ at, elevation, height: object.height }])
        }
        case 'woods':
            return outline && object.height !== undefined
                ? plant(drawing, object, plantingsOf(drawing, object, outline, level.elevation, object.height))
                : undefined
    }
    return pieces.build(object.name)
}

// Where the ground is dug for what is laid on it: its slabs, its slopes and its curbs.
function digsOf(project: Project, types: Map<string, ObjectType>): Dig[] {
    return project.objects.flatMap((object): Dig[] => {
        const level = project.levels.find((candidate) => candidate.name === object.level)
        const type = types.get(`${object.kind === 'slope' ? 'roof' : object.kind} ${object.type}`)
        if (!level || !type || (object.kind !== 'slab' && object.kind !== 'slope' && object.kind !== 'curb')) {
            return []
        }
        if (object.kind === 'curb') {
            const height = type.height ?? 0
            const bottom = level.elevation + (object.raised === undefined ? (object.base ?? 0) : object.raised - height)
            const along = pointsOf(project, object.along) ?? []
            const across = acrossOf(object.justify, type.width ?? 0)
            return stripsOf(along, across).map((outline) => ({
                outline,
                holes: [],
                thickness: height,
                undersideAt: () => bottom,
            }))
        }
        const thickness = thicknessOf(type)
        if (object.kind === 'slope') {
            const underside = undersideOf(project, object)
            const upright = object.descent ? thickness * uprightOf(object.descent.pitch) : thickness
            return underside
                ? [{ outline: underside.outline, holes: [], thickness: upright, undersideAt: underside.elevationAt }]
                : []
        }
        const outline = pointsOf(project, object.outline)
        const holes = object.voids.flatMap((hole) => {
            const points = pointsOf(project, hole.outline)
            return points ? [points] : []
        })
        const bottom = level.elevation + (object.raised ?? 0) - thickness
        return outline ? [{ outline, holes, thickness, undersideAt: () => bottom }] : []
    })
}

// What each straight part of a path covers in plan, drawn out at the corners so that they are covered too.
function stripsOf(along: Point[], [inner, outer]: Range): Point[][] {
    const reach = Math.max(Math.abs(inner), Math.abs(outer))
    return along.slice(1).flatMap((to, index) => {
        const from = along[index]
        const length = Math.hypot(to.x - from.x, to.y - from.y)
        if (length === 0) {
            return []
        }
        const [x, y] = [(to.x - from.x) / length, (to.y - from.y) / length]
        const start = index > 0 ? -reach : 0
        const end = length + (index + 2 < along.length ? reach : 0)
        const at = (forward: Millimetres, aside: Millimetres): Point => ({
            x: from.x + x * forward - y * aside,
            y: from.y + y * forward + x * aside,
        })
        return [[at(start, inner), at(end, inner), at(end, outer), at(start, outer)]]
    })
}

// The bottom of the deepest manhole or catch basin, which the ground is drawn down to.
function deepestOf(project: Project, types: Map<string, ObjectType>): Millimetres {
    const bottoms = project.objects.flatMap((object) => {
        const shape = types.get(`${object.kind} ${object.type}`)?.shape
        const level = project.levels.find((candidate) => candidate.name === object.level)
        return level && (shape === 'manhole' || shape === 'catchBasin') ? [level.elevation + (object.base ?? 0)] : []
    })
    return Math.min(...bottoms)
}

/**
 * The points of places, or undefined when there are none or one is unknown.
 *
 * @param project - The project and its grids.
 * @param places - The places.
 */
export function pointsOf(project: Project, places: Place[] | undefined): Point[] | undefined {
    const points = places?.map((place) => pointOf(project, place))
    return points && points.length > 0 && points.every((point) => point !== undefined) ? points : undefined
}

// The frame of an object turned around its centre.
function turnedFrame(at: Point, elevation: Millimetres, turned: number): THREE.Matrix4 {
    return new THREE.Matrix4().makeRotationY((turned * Math.PI) / 180).setPosition(toScene(at.x, at.y, elevation))
}

// The height of the ground at a point, when a terrain covers it.
function groundAt(drawing: Drawing, at: Point): Millimetres | undefined {
    for (const ground of drawing.grounds) {
        const height = ground.heightAt(at)
        if (height !== undefined) {
            return height
        }
    }
    return undefined
}

// A slab, one piece a layer from the top down, with its holes; only its thickest layer is rounded. Its
// layers are stretched when it is then tilted, to keep their thickness across the slope.
function buildSlab(
    drawing: Drawing,
    object: PlacedObject,
    type: ObjectType,
    outline: Point[],
    top: Millimetres,
    stretch = 1,
): THREE.Object3D {
    const pieces = new Pieces()
    const holes = object.voids.flatMap((hole) => {
        const points = pointsOf(drawing.project, hole.outline)
        return points ? [points] : []
    })
    const layers = type.layers.length > 0 ? type.layers : [undefined]
    const thickest = Math.max(...type.layers.map((layer) => layer.thickness))
    let under = top
    for (const layer of layers) {
        const isThickest = !layer || layer.thickness === thickest
        const thickness = (layer?.thickness ?? thicknessOf(type)) * stretch
        const name = layer?.material ?? type.material
        const material = drawing.palette.get(name, 'concrete', 0xd9c9a8, cutColourOf(layer))
        const alongX = joistsAlongX(drawing.project, object)
        if (layer?.studs && alongX !== undefined) {
            // Seen from below when nothing is under them, or from above when nothing covers them; the
            // rafters of a slope show at its edges.
            const isEnclosed = !object.descent && layer !== layers[0] && layer !== layers[layers.length - 1]
            addJoists(drawing, pieces, layer, alongX, outline, holes, [under - thickness, under], isEnclosed)
            under -= thickness
            continue
        }
        const rounding = isThickest ? (type.rounding ?? 0) : 0
        pieces.add(raise(outline, holes, [under - thickness, under], rounding), material, layer)
        under -= thickness
    }
    const slab = pieces.build(object.name)
    // What lies on the joists, as the boards of a deck, runs across them.
    if (!object.descent && joistsAlongX(drawing.project, object) === true) {
        for (const part of slab.children as THREE.Mesh[]) {
            if (!(part.userData.layer as Layer | undefined)?.studs) {
                turnTexture(part.geometry)
            }
        }
    }
    return slab
}

// Whether the joists of a slab run east-west, as from one x grid towards another, or north-south; the
// rafters of a slope run down it. Undefined when it does not say.
export function joistsAlongX(project: Project, { joists, descent }: PlacedObject): boolean | undefined {
    if (descent) {
        return descent.towards === 'east' || descent.towards === 'west'
    }
    return joists && project.grids.find((grid) => grid.name === joists[0])?.axis === 'x'
}

// Tilts a flat slab: each of its points rises to the elevation of the slope over its place.
function tilt(slab: THREE.Object3D, elevationAt: (point: Point) => Millimetres): void {
    for (const part of slab.children as THREE.Mesh[]) {
        const position = part.geometry.getAttribute('position')
        for (let index = 0; index < position.count; index++) {
            const place = { x: position.getX(index) * 1000, y: -position.getZ(index) * 1000 }
            position.setY(index, position.getY(index) + elevationAt(place) / 1000)
        }
        part.geometry.computeVertexNormals()
        layDownSlope(withTextureInMetres(part.geometry))
    }
}

// The joists of a layer of a slab, or the rafters of a slope, and what is between them.
function addJoists(
    drawing: Drawing,
    pieces: Pieces,
    layer: Layer,
    alongX: boolean,
    outline: Point[],
    holes: Point[][],
    up: Range,
    isEnclosed: boolean,
): void {
    const turn = (points: Point[]): Point[] => (alongX ? points : points.map(({ x, y }) => ({ x: y, y: x })))
    const { joists, between } = layJoists(turn(outline), holes.map(turn), layer.studs!)
    const plan = new THREE.Matrix4()
    const put = (strips: Strip[], part: Layer): void => {
        const [look, colour] = finishOf(part)
        const material = drawing.palette.get(part.material, look, colour, cutColourOf(part))
        for (const { along, across } of strips) {
            const [xs, ys] = alongX ? [along, across] : [across, along]
            pieces.add(box(plan, xs, [-ys[1], -ys[0]], up), material, part, isEnclosed)
        }
    }
    put(joists, layer)
    if (layer.between) {
        put(between, layer.between)
    }
}

// A glazing along a path, cut in panes no larger than its module.
function addGlazing(
    drawing: Drawing,
    pieces: Pieces,
    type: ObjectType,
    along: Point[],
    justify: Justify,
    up: Range,
): void {
    const bar = type.frame ?? usualFrame
    const module = type.module ?? [1200, 1200]
    const materials = {
        bars: drawing.palette.get(type.material, 'metal', 0x4a4a4a),
        glass: drawing.palette.get(type.second, 'glass', 0xa9cfd6),
    }
    const across = acrossOf(justify, bar)
    const rows = Math.max(1, Math.ceil((up[1] - up[0]) / module[1] - 0.05))
    for (let index = 0; index < along.length - 1; index++) {
        const length = Math.hypot(along[index + 1].x - along[index].x, along[index + 1].y - along[index].y)
        if (length < bar) {
            continue
        }
        const columns = Math.max(1, Math.ceil(length / module[0] - 0.05))
        const frame = frameOf(along[index], along[index + 1], up[0])
        const middle = (across[0] + across[1]) / 2
        addGlass(pieces, frame, [0, length], [0, up[1] - up[0]], middle, [columns, rows], bar, materials)
    }
}

// The trees of a line, their leaves of the material it names.
function plant(drawing: Drawing, object: PlacedObject, plantings: Planting[]): THREE.Object3D {
    const leaves = drawing.project.materials.find((material) => material.name === object.type)?.colour
    return buildTrees(object.name, object.species ?? 'broadleaf', plantings, leaves)
}

// Where the trees of a wood stand: by chance in its outline, away from the slabs, the masses and
// the water, and from each other.
function plantingsOf(
    drawing: Drawing,
    object: PlacedObject,
    outline: Point[],
    elevation: Millimetres,
    height: Millimetres,
): Planting[] {
    const { project } = drawing
    const random = randomFrom(object.name)
    const xs = outline.map((point) => point.x)
    const ys = outline.map((point) => point.y)
    const [west, south] = [Math.min(...xs), Math.min(...ys)]
    const [width, depth] = [Math.max(...xs) - west, Math.max(...ys) - south]
    const built = project.objects.flatMap((other) => {
        const points = other.kind === 'slab' || other.kind === 'mass' ? pointsOf(project, other.outline) : undefined
        return points ? [points] : []
    })
    const waters = project.objects.flatMap((other) => {
        const points = other.kind === 'water' ? pointsOf(project, other.outline) : undefined
        const level = project.levels.find((candidate) => candidate.name === other.level)
        return points && level ? [{ points, top: level.elevation + (other.raised ?? 0) }] : []
    })
    const wanted = object.trees ?? 12
    const clearance = object.species === 'shrub' ? 600 : 1800
    const plantings: Planting[] = []
    for (let attempt = 0; attempt < wanted * 30 && plantings.length < wanted; attempt++) {
        const at = { x: west + random() * width, y: south + random() * depth }
        const around = [0, 1, 2, 3].map((quarter) => ({
            x: at.x + clearance * Math.cos((quarter * Math.PI) / 2),
            y: at.y + clearance * Math.sin((quarter * Math.PI) / 2),
        }))
        const foot = groundAt(drawing, at) ?? elevation
        if (
            !isInside(at, outline) ||
            built.some((points) => [at, ...around].some((point) => isInside(point, points))) ||
            waters.some((water) => water.top > foot && isInside(at, water.points)) ||
            plantings.some((other) => Math.hypot(other.at.x - at.x, other.at.y - at.y) < clearance)
        ) {
            continue
        }
        plantings.push({ at, elevation: foot, height: height * (0.75 + random() * 0.45) })
    }
    return plantings
}
