// Language/Geometry.ts - works out the 3D geometry of a project of Voice Building Modeling: its
// walls, layer by layer, with the holes of their openings, its doors and windows, its roofs
// (Roofs.ts), its other objects (Objects.ts), its grid lines and its levels (References.ts)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { cutAround, frameWall, type FramedHole, type Panel } from './Framing'
import { cutColourOf, finishOf, Palette } from './Materials'
import {
    depthToStructure,
    pointOf,
    thicknessOf,
    wallHeight,
    wallTops,
    type Layer,
    type Millimetres,
    type ObjectType,
    type Opening,
    type PlacedObject,
    type Point,
    type Project,
    type Roof,
    type Wall,
    type WallTop,
} from './Model'
import { acrossOf, addGlass, buildObjects, usualFrame } from './Objects'
import { buildReferences } from './References'
import { buildRoof } from './Roofs'
import { addUnderSlopes } from './Slopes'
import { box, frameOf, Pieces, slopedBox, type Range } from './Shapes'

/** What a 3D object stands for, kept in its `userData.item`. */
export type Item =
    | { kind: 'wall'; wall: Wall }
    | { kind: 'opening'; wall: Wall; opening: Opening }
    | { kind: 'roof'; roof: Roof }
    | { kind: 'object'; object: PlacedObject }

/** The thickness of a door leaf, in millimetres. */
const leafThickness = 45

/**
 * Builds the 3D objects of a project: one object a wall, opening, roof and placed object, named
 * after it, the grid lines and the levels; what cannot be worked out (an unknown grid or type) is left out.
 * The object of an element holds what it stands for in `userData.item` (an Item), a part of a wall
 * or a slab its layer in `userData.layer`, a door that swings on its hinge `userData.door`, what
 * the visitor goes through `userData.isPassable`, and what Display.ts draws in lines of its own
 * way `userData.isGround` or `userData.isRound`.
 *
 * @param project - The project read from its text.
 */
export function build(project: Project): THREE.Group {
    const group = new THREE.Group()
    group.name = project.name
    const palette = new Palette(project.materials)
    for (const wall of project.walls) {
        const object = buildWall(project, palette, wall)
        if (object) {
            group.add(object)
        }
    }
    for (const roof of project.roofs) {
        const object = buildRoof(project, palette, roof)
        if (object) {
            group.add(object)
        }
    }
    buildObjects(project, palette).forEach((object) => group.add(object))
    buildReferences(project).forEach((object) => group.add(object))
    return group
}

/** The part of a wall one of its openings takes, along the wall and up. */
export interface Hole extends FramedHole {
    opening: Opening
    type: ObjectType
}

/** A layer of a wall and its two faces, across the wall. */
export interface Slice {
    layer?: Layer
    across: Range
}

/** Where a wall is, and how it is made: its layers across it, its holes, the way its ends are cut. */
export interface WallLayout {
    from: Point
    to: Point
    /** The elevation of its bottom. */
    elevation: Millimetres
    length: Millimetres
    height: Millimetres
    type?: ObjectType
    /** Its two faces across its path, the exterior one last. */
    across: Range
    /** Its layers, from the exterior face inwards; one solid when its type has none. */
    slices: Slice[]
    holes: Hole[]
    /** How far each end moves along the wall for a step across it. */
    corners: [number, number]
    /** Its top, part by part, when it goes up to slopes of a roof or stands on some. */
    tops: WallTop[]
}

/**
 * Works out where a wall is and how it is made, or nothing when a grid or a level it needs is
 * unknown.
 *
 * @param project - The project.
 * @param wall - The wall.
 */
export function layOutWall(project: Project, wall: Wall): WallLayout | undefined {
    const from = pointOf(project, wall.from)
    const to = pointOf(project, wall.to)
    const level = project.levels.find((candidate) => candidate.name === wall.level)
    const height = wallHeight(project, wall)
    if (!from || !to || !level || height === undefined || height <= 0) {
        return undefined
    }
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    if (length === 0) {
        return undefined
    }
    const type = project.types.find((candidate) => candidate.name === wall.type)
    const across = acrossOf(wall.justify, thicknessOf(type), depthToStructure(type))

    const slices: Slice[] = []
    let outer = across[1]
    for (const layer of type?.layers ?? []) {
        if (layer.thickness > 0) {
            slices.push({ layer, across: [outer - layer.thickness, outer] })
            outer -= layer.thickness
        }
    }
    if (slices.length === 0) {
        slices.push({ across })
    }
    // The holes, along the wall, each with its bottom and top.
    const holes = wall.openings
        .flatMap((opening): Hole[] => {
            const openingType = project.types.find((candidate) => candidate.name === opening.type)
            if (!openingType?.width || !openingType.height) {
                return []
            }
            const bottom = opening.kind === 'window' ? (opening.sill ?? openingType.sill ?? 0) : 0
            const along: Range = [
                Math.max(0, opening.at - openingType.width / 2),
                Math.min(length, opening.at + openingType.width / 2),
            ]
            const up: Range = [bottom, Math.min(height, bottom + openingType.height)]
            const lintel = opening.lintel ?? openingType.lintel
            const doubled = opening.doubled ?? openingType.doubled
            return along[1] > along[0] ? [{ opening, type: openingType, along, up, lintel, doubled }] : []
        })
        .sort((a, b) => a.along[0] - b.along[0])
    const [elevation, corners] = [level.elevation + wall.base, cornersOf(project, wall)]
    const tops = wallTops(project, wall)
    return { from, to, elevation, length, height, type, across, slices, holes, corners, tops }
}

/**
 * Draws a wall, cut around its openings, with its doors and windows.
 *
 * @param project - The project.
 * @param palette - Its materials.
 * @param wall - The wall.
 */
export function buildWall(project: Project, palette: Palette, wall: Wall): THREE.Object3D | undefined {
    const layout = layOutWall(project, wall)
    if (!layout) {
        return undefined
    }
    const { length, height, type, across, slices, holes, corners, tops } = layout
    const frame = frameOf(layout.from, layout.to, layout.elevation)
    const pieces = new Pieces()
    if (tops.length > 0) {
        addUnderSlopes(pieces, palette, { ...layout, frame })
        return finishWall(pieces, wall, palette, frame, holes, across)
    }
    const face: Panel = { along: [0, length], up: [0, height] }
    for (const { layer, across: slice } of slices) {
        const put = (panels: Panel[], part: Layer | undefined, slopes: [number, number], isEnclosed = false): void => {
            const [look, colour] = finishOf(part)
            const material = palette.get(part?.material ?? type?.material, look, colour, cutColourOf(part))
            for (const { along, up } of panels) {
                const ends: [number, number] = [
                    along[0] === face.along[0] ? slopes[0] : 0,
                    along[1] === face.along[1] ? slopes[1] : 0,
                ]
                pieces.add(slopedBox(frame, along, slice, up, ends), material, part, isEnclosed)
            }
        }
        if (layer?.studs) {
            const framed: Panel = { along: squareEnds(length, slice, corners), up: face.up }
            const { members, studs, between } = frameWall(framed, holes, layer.studs)
            put(members, layer, [0, 0])
            put(studs, layer, [0, 0], true)
            if (layer.between) {
                put(between, layer.between, [0, 0], true)
            }
        } else {
            put(cutAround(face, holes), layer, corners)
        }
    }

    return finishWall(pieces, wall, palette, frame, holes, across)
}

/** Puts the pieces of a wall together, with what fills its openings. */
function finishWall(
    pieces: Pieces,
    wall: Wall,
    palette: Palette,
    frame: THREE.Matrix4,
    holes: Hole[],
    across: Range,
): THREE.Object3D {
    const fillings = holes.flatMap((hole) => buildFilling(palette, wall, frame, hole, across))
    const object = pieces.build(wall.name)
    object.userData.item = { kind: 'wall', wall } satisfies Item
    fillings.forEach((filling) => object.add(filling))
    return object
}

/**
 * How the two ends of a wall are cut where it turns a corner with one like it, so that each layer
 * meets its own: how far the end moves along the wall for a step across it, 0 for a square end.
 */
function cornersOf(project: Project, wall: Wall): [number, number] {
    const [from, to] = [pointOf(project, wall.from), pointOf(project, wall.to)]
    if (!from || !to) {
        return [0, 0]
    }
    const thickness = (one: Wall): number => thicknessOf(project.types.find((type) => type.name === one.type))
    const meets = (a: Point, b: Point): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 1
    const turnTo = (a: [Point, Point], b: [Point, Point]): number => {
        const [ax, ay, bx, by] = [a[1].x - a[0].x, a[1].y - a[0].y, b[1].x - b[0].x, b[1].y - b[0].y]
        return Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
    }
    const slope = (end: Point, isStart: boolean): number => {
        const others = project.walls.flatMap((other): [Point, Point, Wall][] => {
            const ends = [pointOf(project, other.from), pointOf(project, other.to)]
            const touches = ends.some((point) => point && meets(point, end))
            // The walls over or under it, and the partitions, do not count.
            const isLike =
                other.justify === wall.justify &&
                other.base === wall.base &&
                thickness(other) === thickness(wall) &&
                (other.under.length > 0 ||
                    wall.under.length > 0 ||
                    wallHeight(project, other) === wallHeight(project, wall))
            return other !== wall && other.level === wall.level && touches && isLike
                ? [[ends[0]!, ends[1]!, other]]
                : []
        })
        const [next] = others
        // Only a plain corner: two walls, one after the other, of the same thickness and height.
        if (others.length !== 1 || !next[0] || !next[1] || !meets(isStart ? next[1] : next[0], end)) {
            return 0
        }
        const turn = isStart ? turnTo([next[0], next[1]], [from, to]) : turnTo([from, to], [next[0], next[1]])
        return Math.abs(turn) > 2 ? 0 : (isStart ? -1 : 1) * Math.tan(turn / 2)
    }
    return [slope(from, true), slope(to, false)]
}

/**
 * The ends of a framed layer, which are square: at a corner, the wall that comes to it goes through,
 * and the one that leaves it stops against the first.
 *
 * @param length - The length of the wall.
 * @param across - The two faces of the layer.
 * @param corners - How far each end of the wall moves along it for a step across it.
 */
export function squareEnds(length: number, across: Range, corners: [number, number]): Range {
    return [Math.max(...across.map((at) => at * corners[0])), length + Math.max(...across.map((at) => at * corners[1]))]
}

/**
 * The door or the window in a hole: a leaf, or glass with its bars when it has some, inside the
 * boards that line the hole. The boards stay in place when the door opens.
 */
function buildFilling(palette: Palette, wall: Wall, frame: THREE.Matrix4, hole: Hole, across: Range): THREE.Object3D[] {
    const { opening, type } = hole
    const middle = (across[0] + across[1]) / 2
    const item: Item = { kind: 'opening', wall, opening }
    const objects: THREE.Object3D[] = []
    const lining = type.lining ?? 0
    const [along, up] = [hole.along, hole.up]
    if (lining > 0) {
        const boards = new Pieces()
        const material = palette.get(type.material, 'plain', 0xf5f5f4)
        // A little past the faces of the wall, over the edge of its layers.
        const through: Range = [across[0] - 4, across[1] + 4]
        const foot = opening.kind === 'window' ? up[0] + lining : up[0]
        boards.add(box(frame, [along[0], along[0] + lining], through, up), material)
        boards.add(box(frame, [along[1] - lining, along[1]], through, up), material)
        boards.add(box(frame, [along[0] + lining, along[1] - lining], through, [up[1] - lining, up[1]]), material)
        if (foot > up[0]) {
            boards.add(box(frame, [along[0] + lining, along[1] - lining], through, [up[0], foot]), material)
        }
        const lined = boards.build(opening.name)
        lined.userData.item = item
        objects.push(lined)
    }
    const inside = {
        along: [along[0] + lining, along[1] - lining] as Range,
        up: [opening.kind === 'window' ? up[0] + lining : up[0], up[1] - lining] as Range,
    }

    const pieces = new Pieces()
    if (opening.kind === 'door' && !type.second) {
        const leaf: Range = [middle - leafThickness / 2, middle + leafThickness / 2]
        pieces.add(box(frame, inside.along, leaf, inside.up), palette.get(type.material, 'wood', 0x8a5a33))
    } else {
        addGlass(pieces, frame, inside.along, inside.up, middle, type.division ?? [1, 1], type.frame ?? usualFrame, {
            bars: palette.get(type.material, 'plain', 0xf5f5f4),
            glass: palette.get(type.second, 'glass', 0x9cc8e8),
        })
    }
    const object = pieces.build(opening.name)
    object.userData.item = item
    if (opening.kind === 'door') {
        object.userData.door = true
        hinge(
            object,
            frame.clone().multiply(new THREE.Matrix4().makeTranslation(inside.along[0] / 1000, 0, middle / 1000)),
        )
    }
    objects.push(object)
    return objects
}

/**
 * Moves the origin of a door to its hinge, so that it turns about y, and that of each of its parts
 * to their middle, by which Walk.ts tells how near the visitor is.
 */
function hinge(door: THREE.Object3D, place: THREE.Matrix4): void {
    door.applyMatrix4(place)
    const inverse = place.clone().invert()
    for (const part of door.children as THREE.Mesh[]) {
        part.geometry.applyMatrix4(inverse).computeBoundingBox()
        part.geometry.boundingBox!.getCenter(part.position)
        part.geometry.translate(-part.position.x, -part.position.y, -part.position.z)
    }
}
