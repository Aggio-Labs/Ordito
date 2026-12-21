// Language/Objects.ts - draws the objects of a project of Voice Building Modeling that are neither
// walls nor roofs: slabs, glazings, parapets, stairs, furniture, and those of the site
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { buildFurniture } from './Furniture'
import type { Item } from './Geometry'
import { cutColourOf, type Palette } from './Materials'
import {
    pointOf,
    thicknessOf,
    type Justify,
    type Millimetres,
    type ObjectType,
    type Place,
    type PlacedObject,
    type Point,
    type Project,
} from './Model'
import { randomFrom } from './Random'
import { box, frameOf, isInside, parapetProfile, Pieces, raise, sweep, toScene, type Range } from './Shapes'
import { buildRock, buildTrees, buildWaterfall, Ground, type Planting } from './Site'

/** The size of the bars of a window when its type gives none. */
export const usualFrame = 50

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
 */
export function acrossOf(justify: Justify, thickness: Millimetres): Range {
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
): void {
    const across: Range = [middle - bar / 2, middle + bar / 2]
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
            addStair(drawing, pieces, type, [from, to], object.steps, [base, top])
            break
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
            return ground.draw(palette.get(object.type, 'grass', 0x6f7f4a))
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

// The points of places, or undefined when there are none or one is unknown.
function pointsOf(project: Project, places: Place[] | undefined): Point[] | undefined {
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

// A slab, one piece a layer from the top down, with its holes; only its thickest layer is rounded.
function buildSlab(
    drawing: Drawing,
    object: PlacedObject,
    type: ObjectType,
    outline: Point[],
    top: Millimetres,
): THREE.Object3D {
    const pieces = new Pieces()
    const holes = object.voids.flatMap((places) => {
        const points = pointsOf(drawing.project, places)
        return points ? [points] : []
    })
    const layers = type.layers.length > 0 ? type.layers : [undefined]
    const thickest = Math.max(...type.layers.map((layer) => layer.thickness))
    let under = top
    for (const layer of layers) {
        const thickness = layer?.thickness ?? thicknessOf(type)
        const name = layer?.material ?? type.material
        const material = drawing.palette.get(name, 'concrete', 0xd9c9a8, cutColourOf(layer))
        const rounding = !layer || thickness === thickest ? (type.rounding ?? 0) : 0
        pieces.add(raise(outline, holes, [under - thickness, under], rounding), material, layer)
        under -= thickness
    }
    return pieces.build(object.name)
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

// A straight stair that climbs from the first point to the second; hung, its steps are held by
// rods from above, or else it is full down to the floor.
function addStair(
    drawing: Drawing,
    pieces: Pieces,
    type: ObjectType,
    [from, to]: [Point, Point],
    steps: number,
    up: Range,
): void {
    const width = type.width ?? 900
    const thickness = type.thickness ?? 60
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const [run, rise] = [length / steps, (up[1] - up[0]) / steps]
    const frame = frameOf(from, to, up[0])
    const across: Range = [-width / 2, width / 2]
    const material = drawing.palette.get(type.material, 'concrete', 0xd9c9a8)
    const rods = drawing.palette.get(type.second, 'metal', 0x7f2a1f)
    for (let step = 0; step < steps; step++) {
        const top = (step + 1) * rise
        const start = step * run
        const bottom = type.hanging ? top - thickness : 0
        pieces.add(box(frame, [start, start + run + (type.hanging ? 40 : 0)], across, [bottom, top]), material)
        if (type.hanging && step % 2 === 0) {
            for (const side of [across[0] + 30, across[1] - 30]) {
                const rod: Range = [start + run / 2 - 10, start + run / 2 + 10]
                pieces.add(box(frame, rod, [side - 10, side + 10], [top, up[1] - up[0]]), rods)
            }
        }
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
