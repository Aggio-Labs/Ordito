// Language/Geometry.ts - works out the 3D geometry of a project of Voice Building Modeling: its
// walls, layer by layer, with the holes of their openings, its doors and windows, its roofs, its other objects
// (Objects.ts) and its grid lines
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { cutAround, frameWall, trimOpenings, type FramedHole, type Panel, type Trim } from './Framing'
import { cutColourOf, finishOf, Palette } from './Materials'
import {
    pointOf,
    thicknessOf,
    wallHeight,
    type Layer,
    type ObjectType,
    type Opening,
    type PlacedObject,
    type Point,
    type Project,
    type Roof,
    type Wall,
} from './Model'
import { acrossOf, addGlass, buildObjects, usualFrame } from './Objects'
import { box, frameOf, Pieces, slopedBox, toScene, type Range } from './Shapes'

/** What a 3D object stands for, kept in its `userData.item`. */
export type Item =
    | { kind: 'wall'; wall: Wall }
    | { kind: 'opening'; wall: Wall; opening: Opening }
    | { kind: 'roof'; roof: Roof }
    | { kind: 'object'; object: PlacedObject }

/** The material of the roofs and of the grid lines, made once. */
const materials = {
    roof: new THREE.MeshStandardMaterial({ color: 0x6b4f43, roughness: 0.8 }),
    grid: new THREE.LineDashedMaterial({ color: 0x0f766e, dashSize: 0.4, gapSize: 0.25 }),
}

/** The thickness of a door leaf, in millimetres. */
const leafThickness = 45

/**
 * Builds the 3D objects of a project: one object a wall, opening, roof and placed object, named
 * after it, and the grid lines; what cannot be worked out (an unknown grid or type) is left out.
 * The object of an element holds what it stands for in `userData.item` (an Item), a part of a wall
 * or a slab its layer in `userData.layer`, a door that swings on its hinge `userData.door`, and
 * what the visitor goes through `userData.isPassable`.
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
        const object = buildRoof(project, roof)
        if (object) {
            group.add(object)
        }
    }
    buildObjects(project, palette).forEach((object) => group.add(object))
    // The ground of a site would hide the grid lines in places, and leave them in the air in others.
    if (!project.objects.some((object) => object.kind === 'terrain')) {
        group.add(buildGrids(project))
    }
    return group
}

/** The part of a wall one of its openings takes, along the wall and up. */
interface Hole extends FramedHole {
    opening: Opening
    type: ObjectType
}

/** A wall, cut around its openings, with its doors and windows. */
function buildWall(project: Project, palette: Palette, wall: Wall): THREE.Object3D | undefined {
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
    const across = acrossOf(wall.justify, thicknessOf(type))
    const frame = frameOf(from, to, level.elevation + wall.base)
    const pieces = new Pieces()

    // The layers, from the exterior face inwards; a type with none is one solid.
    const slices: { layer?: Layer; across: Range }[] = []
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

    const face: Panel = { along: [0, length], up: [0, height] }
    const corners = cornersOf(project, wall)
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

    const middle = (across[0] + across[1]) / 2
    const fillings = holes.map((hole) => buildFilling(palette, wall, frame, hole, middle))
    const object = pieces.build(wall.name)
    object.userData.item = { kind: 'wall', wall } satisfies Item
    fillings.forEach((filling) => object.add(filling))
    const trims = trimOpenings(
        face,
        holes.map(({ along, up, type: { casing, lining } }) => ({
            along,
            up,
            casing: casing?.width,
            lining: lining?.thickness,
        })),
    )
    holes.forEach((hole, index) => {
        const trim = buildTrim(palette, wall, frame, hole, trims[index], across)
        if (trim) {
            object.add(trim)
        }
    })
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
            return other !== wall && other.level === wall.level && touches ? [[ends[0]!, ends[1]!, other]] : []
        })
        const [next] = others
        // Only a plain corner: two walls, one after the other, of the same thickness and height.
        if (
            others.length !== 1 ||
            !next[0] ||
            !next[1] ||
            !meets(isStart ? next[1] : next[0], end) ||
            next[2].justify !== wall.justify ||
            next[2].base !== wall.base ||
            thickness(next[2]) !== thickness(wall) ||
            wallHeight(project, next[2]) !== wallHeight(project, wall)
        ) {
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
 */
function squareEnds(length: number, across: Range, corners: [number, number]): Range {
    return [Math.max(...across.map((at) => at * corners[0])), length + Math.max(...across.map((at) => at * corners[1]))]
}

/** The door or the window in a hole: a leaf, or glass with its bars when it has some. */
function buildFilling(palette: Palette, wall: Wall, frame: THREE.Matrix4, hole: Hole, middle: number): THREE.Object3D {
    const { opening, type } = hole
    const pieces = new Pieces()
    if (opening.kind === 'door' && !type.second) {
        const leaf: Range = [middle - leafThickness / 2, middle + leafThickness / 2]
        pieces.add(box(frame, hole.along, leaf, hole.up), palette.get(type.material, 'wood', 0x8a5a33))
    } else {
        addGlass(pieces, frame, hole.along, hole.up, middle, type.division ?? [1, 1], type.frame ?? usualFrame, {
            bars: palette.get(type.material, 'plain', 0xf5f5f4),
            glass: palette.get(type.second, 'glass', 0x9cc8e8),
        })
    }
    const object = pieces.build(opening.name)
    object.userData.item = { kind: 'opening', wall, opening } satisfies Item
    if (opening.kind === 'door') {
        object.userData.door = true
        hinge(
            object,
            frame.clone().multiply(new THREE.Matrix4().makeTranslation(hole.along[0] / 1000, 0, middle / 1000)),
        )
    }
    return object
}

/** The casing and the lining of a hole, apart from its door, which swings without them. */
function buildTrim(
    palette: Palette,
    wall: Wall,
    frame: THREE.Matrix4,
    { opening, type }: Hole,
    trim: Trim,
    across: Range,
): THREE.Object3D | undefined {
    if (trim.casing.length + trim.lining.length === 0) {
        return undefined
    }
    const pieces = new Pieces()
    const put = (panels: Panel[], slice: Range, material: string | undefined): void =>
        panels.forEach(({ along, up }) =>
            pieces.add(box(frame, along, slice, up), palette.get(material, 'plain', 0xf5f5f4)),
        )
    const interior = across[0]
    put(trim.casing, [interior - (type.casing?.thickness ?? 0), interior], type.casing?.material)
    const filling = opening.kind === 'door' && !type.second ? leafThickness : (type.frame ?? usualFrame)
    const back = (across[0] + across[1] - filling) / 2
    if (back > interior) {
        put(trim.lining, [interior, back], type.lining?.material)
    }
    const object = pieces.build(opening.name)
    object.userData.item = { kind: 'opening', wall, opening } satisfies Item
    object.userData.isPassable = true
    return object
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

/**
 * A roof with two slopes over the walls it names: its eaves rest on the exterior faces of the
 * walls at the elevation of its level, its ridge runs halfway between them.
 */
function buildRoof(project: Project, roof: Roof): THREE.Object3D | undefined {
    const level = project.levels.find((candidate) => candidate.name === roof.level)
    const from = project.grids.find((grid) => grid.name === roof.ridgeFrom)
    const to = project.grids.find((grid) => grid.name === roof.ridgeTo)
    if (!level || !from || !to) {
        return undefined
    }

    // The outline of the walls under the roof: the box of their ends.
    const points = roof.walls.flatMap((name) => {
        const wall = project.walls.find((candidate) => candidate.name === name)
        return wall ? [pointOf(project, wall.from), pointOf(project, wall.to)] : []
    })
    const known = points.filter((point) => point !== undefined)
    if (known.length === 0) {
        return undefined
    }
    const xs = known.map((point) => point.x)
    const ys = known.map((point) => point.y)
    const box = { west: Math.min(...xs), east: Math.max(...xs), south: Math.min(...ys), north: Math.max(...ys) }

    // A ridge from one x grid to another runs east-west, from one y grid to another north-south.
    const alongX = from.axis === 'x'
    const span = alongX ? box.north - box.south : box.east - box.west
    const run = span / 2 + roof.overhang
    const rise = run * roof.pitch
    const eave = level.elevation - roof.overhang * roof.pitch
    const ridge = eave + rise
    const lengthStart = (alongX ? box.west : box.south) - roof.overhang
    const lengthEnd = (alongX ? box.east : box.north) + roof.overhang
    const middle = alongX ? (box.south + box.north) / 2 : (box.west + box.east) / 2
    const crossStart = middle - run
    const crossEnd = middle + run

    // A point of the roof by its place along the ridge, across it, and its height.
    const at = (along: number, cross: number, height: number): THREE.Vector3 =>
        alongX ? toScene(along, cross, height) : toScene(cross, along, height)

    const object = new THREE.Group()
    object.name = roof.name
    object.userData.item = { kind: 'roof', roof } satisfies Item
    const depth = roof.thickness / Math.cos(Math.atan(roof.pitch))
    for (const edge of [crossStart, crossEnd]) {
        const top = [
            at(lengthStart, middle, ridge),
            at(lengthEnd, middle, ridge),
            at(lengthEnd, edge, eave),
            at(lengthStart, edge, eave),
        ]
        const bottom = top.map((point) => point.clone().add(new THREE.Vector3(0, -depth / 1000, 0)))
        object.add(new THREE.Mesh(slab(top, bottom), materials.roof))
    }
    return object
}

/** A closed slab between two outlines of four points, the top and the bottom, its faces turned outwards. */
function slab(top: THREE.Vector3[], bottom: THREE.Vector3[]): THREE.BufferGeometry {
    const corners = [...top, ...bottom]
    const faces = [
        [0, 1, 2, 3],
        [7, 6, 5, 4],
        [0, 4, 5, 1],
        [1, 5, 6, 2],
        [2, 6, 7, 3],
        [3, 7, 4, 0],
    ]
    // The top may turn either way, by the slope of the roof it is; the faces follow it, since the
    // cut tells the inside of a solid by the back of its faces.
    const [first, second, third] = top
    const normal = second.clone().sub(first).cross(third.clone().sub(first))
    const outwards = normal.y > 0
    const positions: number[] = []
    for (const [a, b, c, d] of faces) {
        for (const index of outwards ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
            positions.push(corners[index].x, corners[index].y, corners[index].z)
        }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.computeVertexNormals()
    return geometry
}

/** The grid lines, dashed on the ground, a little past the others. */
function buildGrids(project: Project): THREE.Object3D {
    const object = new THREE.Group()
    object.name = 'grids'
    const xs = project.grids.filter((grid) => grid.axis === 'x').map((grid) => grid.at)
    const ys = project.grids.filter((grid) => grid.axis === 'y').map((grid) => grid.at)
    if (xs.length === 0 || ys.length === 0) {
        return object
    }
    const margin = 1500
    const [west, east] = [Math.min(...xs) - margin, Math.max(...xs) + margin]
    const [south, north] = [Math.min(...ys) - margin, Math.max(...ys) + margin]
    const lowest = Math.min(0, ...project.levels.map((level) => level.elevation))
    for (const grid of project.grids) {
        const ends =
            grid.axis === 'x'
                ? [toScene(grid.at, south, lowest), toScene(grid.at, north, lowest)]
                : [toScene(west, grid.at, lowest), toScene(east, grid.at, lowest)]
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ends), materials.grid)
        line.computeLineDistances()
        line.name = grid.name
        object.add(line)
    }
    return object
}
