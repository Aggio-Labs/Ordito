// Language/Site.ts - draws the site of a project of Voice Building Modeling: the ground worked out
// from its lines of equal height, the water, the rocks and the trees that stand on it
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { materialOf } from './Materials'
import type { Millimetres, Point, Species } from './Model'
import { randomFrom } from './Random'
import { isInside, toScene, withTextureInMetres, type Range } from './Shapes'

/** A line of equal height of the ground, its places worked out. */
export interface HeightLine {
    elevation: Millimetres
    points: Point[]
}

/** Where the ground is dug to lay something: what is laid, seen in plan, and its thickness. */
export interface Dig {
    outline: Point[]
    holes: Point[][]
    thickness: Millimetres
    /** The elevation of its underside at a point. */
    undersideAt: (point: Point) => Millimetres
}

/** A tree to plant: its foot and its height. */
export interface Planting {
    at: Point
    elevation: Millimetres
    height: Millimetres
}

/** The most squares the ground is cut in along its longest side. */
const squaresAcross = 150

/** How far under the ground the top of something may be for the ground over it to be taken away. */
const deepestDig = 600

/** The smallest part of the ground that is dug, in square millimetres: less is only a rounding. */
const leastArea = 1

/** How far from the edge of what is laid its neighbour is looked for. */
const nudge = 5

/** The colours of the leaves when no material is named. */
const usualLeaves: Record<Species, number> = { broadleaf: 0x6d8240, conifer: 0x35523a, shrub: 0x55753a }

/** The material of every leaf, whose colour each tree gives. */
const leafMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    side: THREE.DoubleSide,
    userData: { isSheet: true },
})

/** How the ground is told from another, so it is worked out again only when its lines change. */
let lastGround: { key: string; ground: Ground } | undefined

/**
 * The ground of a project: its height at any point, worked out from its lines of equal height, as
 * a sheet stretched between them.
 */
export class Ground {
    private readonly west: number
    private readonly south: number
    private readonly step: number
    private readonly columns: number
    private readonly rows: number
    private readonly heights: Float64Array

    /**
     * @param outline - The edge of the ground.
     * @param lines - Its lines of equal height.
     */
    constructor(
        private readonly outline: Point[],
        lines: HeightLine[],
    ) {
        const xs = outline.map((point) => point.x)
        const ys = outline.map((point) => point.y)
        this.west = Math.min(...xs)
        this.south = Math.min(...ys)
        const [width, depth] = [Math.max(...xs) - this.west, Math.max(...ys) - this.south]
        this.step = Math.max(100, Math.max(width, depth) / squaresAcross)
        this.columns = Math.ceil(width / this.step) + 1
        this.rows = Math.ceil(depth / this.step) + 1
        this.heights = this.stretch(lines)
    }

    /**
     * Gives the ground of an outline and lines, the last one again when they have not changed.
     *
     * @param outline - The edge of the ground.
     * @param lines - Its lines of equal height.
     */
    static of(outline: Point[], lines: HeightLine[]): Ground {
        const key = JSON.stringify([outline, lines])
        if (lastGround?.key !== key) {
            lastGround = { key, ground: new Ground(outline, lines) }
        }
        return lastGround.ground
    }

    /**
     * The elevation of the ground at a point, or undefined outside of it.
     *
     * @param point - The point of the plan.
     */
    heightAt(point: Point): Millimetres | undefined {
        if (!isInside(point, this.outline)) {
            return undefined
        }
        const x = Math.min(this.columns - 1.001, Math.max(0, (point.x - this.west) / this.step))
        const y = Math.min(this.rows - 1.001, Math.max(0, (point.y - this.south) / this.step))
        const [column, row] = [Math.floor(x), Math.floor(y)]
        const [right, up] = [x - column, y - row]
        const at = (dx: number, dy: number): number => this.heights[(row + dy) * this.columns + column + dx]
        return (at(0, 0) * (1 - right) + at(1, 0) * right) * (1 - up) + (at(0, 1) * (1 - right) + at(1, 1) * right) * up
    }

    /**
     * Draws the ground as a model cut in its site: its surface, rock where it is steep, and its
     * sides down to a flat bottom. It is dug under the pavings, so that a lawn stops at their edges.
     *
     * @param material - What the ground is made of.
     * @param digs - What is laid on it.
     * @param deepest - The elevation its bottom goes down to, when it is lower than usual.
     */
    draw(material: THREE.MeshStandardMaterial, digs: Dig[] = [], deepest: Millimetres = Infinity): THREE.Object3D {
        const { columns, rows, heights } = this
        const corner = (column: number, row: number): THREE.Vector3 =>
            toScene(this.west + column * this.step, this.south + row * this.step, heights[row * columns + column])
        const kept = (column: number, row: number): boolean =>
            column >= 0 &&
            row >= 0 &&
            column < columns - 1 &&
            row < rows - 1 &&
            isInside(
                { x: this.west + (column + 0.5) * this.step, y: this.south + (row + 0.5) * this.step },
                this.outline,
            )

        const positions: number[] = []
        const indices: number[] = []
        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) {
                positions.push(...corner(column, row).toArray())
            }
        }
        const lowest = heights.reduce((least, height) => Math.min(least, height), Infinity) - 1500
        const bottom = Math.min(lowest, deepest - 300) / 1000
        const dug = digs.flatMap(trianglesOf)
        const sides: number[] = []
        const side = (a: THREE.Vector3, b: THREE.Vector3): void => {
            const [c, d] = [b.clone().setY(bottom), a.clone().setY(bottom)]
            for (const point of [a, d, c, a, c, b]) {
                sides.push(point.x, point.y, point.z)
            }
        }
        for (let row = 0; row < rows - 1; row++) {
            for (let column = 0; column < columns - 1; column++) {
                if (!kept(column, row)) {
                    continue
                }
                const first = row * columns + column
                const faces = [
                    [first, first + 1, first + columns + 1],
                    [first, first + columns + 1, first + columns],
                ]
                const near = dug.filter(({ west, east, south, north }) => {
                    const [x, y] = [this.west + column * this.step, this.south + row * this.step]
                    const margin = 2 * nudge
                    return (
                        west < x + this.step + margin &&
                        east > x - margin &&
                        south < y + this.step + margin &&
                        north > y - margin
                    )
                })
                for (const face of faces) {
                    if (near.length === 0) {
                        indices.push(...face)
                        continue
                    }
                    const corners = face.map((index) => ({
                        x: this.west + (index % columns) * this.step,
                        y: this.south + Math.floor(index / columns) * this.step,
                        z: heights[index],
                    }))
                    for (const part of digOut(corners, near)) {
                        const start = positions.length / 3
                        part.forEach(({ x, y, z }) => positions.push(...toScene(x, y, z).toArray()))
                        for (let index = 2; index < part.length; index++) {
                            indices.push(start, start + index - 1, start + index)
                        }
                    }
                }
                if (!kept(column, row - 1)) {
                    side(corner(column, row), corner(column + 1, row))
                }
                if (!kept(column + 1, row)) {
                    side(corner(column + 1, row), corner(column + 1, row + 1))
                }
                if (!kept(column, row + 1)) {
                    side(corner(column + 1, row + 1), corner(column, row + 1))
                }
                if (!kept(column - 1, row)) {
                    side(corner(column, row + 1), corner(column, row))
                }
            }
        }

        const surface = new THREE.BufferGeometry()
        surface.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
        surface.setIndex(indices)
        surface.computeVertexNormals()
        const normal = surface.getAttribute('normal')
        const rock = new THREE.Color(0x8a8276)
        const colours: number[] = []
        const uv: number[] = []
        for (let index = 0; index < normal.count; index++) {
            const steep = THREE.MathUtils.smoothstep(1 - normal.getY(index), 0.12, 0.4)
            colours.push(...material.color.clone().lerp(rock, steep).toArray())
            uv.push(positions[index * 3], positions[index * 3 + 2])
        }
        surface.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
        surface.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))

        const group = new THREE.Group()
        const top = new THREE.Mesh(surface, paintedOf(material))
        top.receiveShadow = true
        top.castShadow = true
        top.userData.isGround = true
        const edge = new THREE.BufferGeometry()
        edge.setAttribute('position', new THREE.Float32BufferAttribute(sides, 3))
        group.add(top, new THREE.Mesh(withTextureInMetres(edge), materialOf('rock', 0x75695c, { cutColor: 0x4a3d30 })))
        return group
    }

    // Works out the height of each corner: those near a line take its height, the others the
    // average of their neighbours, again and again until the sheet is still.
    private stretch(lines: HeightLine[]): Float64Array {
        const { columns, rows, step } = this
        const count = columns * rows
        const sums = new Float64Array(count)
        const hits = new Uint16Array(count)
        for (const line of lines) {
            for (let index = 0; index < line.points.length - 1; index++) {
                const [a, b] = [line.points[index], line.points[index + 1]]
                const parts = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (step / 2)))
                for (let part = 0; part <= parts; part++) {
                    const column = Math.round((a.x + ((b.x - a.x) * part) / parts - this.west) / step)
                    const row = Math.round((a.y + ((b.y - a.y) * part) / parts - this.south) / step)
                    if (column >= 0 && row >= 0 && column < columns && row < rows) {
                        sums[row * columns + column] += line.elevation
                        hits[row * columns + column]++
                    }
                }
            }
        }

        // The start: each corner takes the height of the nearest line, found step by step.
        const heights = new Float64Array(count)
        const reached = new Uint8Array(count)
        let front: number[] = []
        for (let index = 0; index < count; index++) {
            if (hits[index] > 0) {
                heights[index] = sums[index] / hits[index]
                reached[index] = 1
                front.push(index)
            }
        }
        while (front.length > 0) {
            const next: number[] = []
            for (const index of front) {
                for (const neighbour of this.neighbours(index)) {
                    if (!reached[neighbour]) {
                        reached[neighbour] = 1
                        heights[neighbour] = heights[index]
                        next.push(neighbour)
                    }
                }
            }
            front = next
        }

        const speed = 1.9
        for (let turn = 0; turn < 260; turn++) {
            for (let index = 0; index < count; index++) {
                if (hits[index] > 0) {
                    continue
                }
                const column = index % columns
                const left = heights[column > 0 ? index - 1 : index + 1]
                const right = heights[column < columns - 1 ? index + 1 : index - 1]
                const below = heights[index >= columns ? index - columns : index + columns]
                const above = heights[index < count - columns ? index + columns : index - columns]
                heights[index] += speed * ((left + right + below + above) / 4 - heights[index])
            }
        }

        // A ground is never smooth: a few centimetres up and down, less for a lot levelled at one height.
        const isLevelled = new Set(lines.map((line) => line.elevation)).size === 1
        const most = isLevelled ? 40 : 140
        const random = randomFrom('ground')
        for (let index = 0; index < count; index++) {
            heights[index] += (random() - 0.5) * Math.min(most, step * 0.35)
        }
        return heights
    }

    // The corners beside a corner, on its four sides.
    private neighbours(index: number): number[] {
        const { columns, rows } = this
        const column = index % columns
        return [
            ...(column > 0 ? [index - 1] : []),
            ...(column < columns - 1 ? [index + 1] : []),
            ...(index >= columns ? [index - columns] : []),
            ...(index < columns * (rows - 1) ? [index + columns] : []),
        ]
    }
}

/** A point of the ground and its elevation. */
interface GroundPoint extends Point {
    z: Millimetres
}

/** A triangle of what is laid on the ground, its corners counterclockwise, and the box around it. */
interface DigPart {
    dig: Dig
    corners: Point[]
    west: Millimetres
    east: Millimetres
    south: Millimetres
    north: Millimetres
}

// What is laid on the ground cut in triangles, its holes left out.
function trianglesOf(dig: Dig): DigPart[] {
    const flat = (points: Point[], isClockwise: boolean): THREE.Vector2[] => {
        const path = points.map(({ x, y }) => new THREE.Vector2(x, y))
        return THREE.ShapeUtils.isClockWise(path) === isClockwise ? path : path.reverse()
    }
    const outline = flat(dig.outline, false)
    const holes = dig.holes.map((hole) => flat(hole, true))
    const all = [outline, ...holes].flat()
    return THREE.ShapeUtils.triangulateShape(outline, holes).map((face) => {
        const path = face.map((index) => all[index])
        const corners = THREE.ShapeUtils.isClockWise(path) ? path.reverse() : path
        const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)]
        return {
            dig,
            corners,
            west: Math.min(...xs),
            east: Math.max(...xs),
            south: Math.min(...ys),
            north: Math.max(...ys),
        }
    })
}

// A face of the ground cut by what is laid on it: the part under each paving goes down to its
// underside, the rest stays.
function digOut(face: GroundPoint[], parts: DigPart[]): GroundPoint[][] {
    const done: GroundPoint[][] = []
    let left = [face]
    for (const { dig, corners } of parts) {
        const next: GroundPoint[][] = []
        for (const piece of left) {
            let inside = piece
            const around: GroundPoint[][] = []
            for (let index = 0; index < 3 && inside.length > 0; index++) {
                const [kept, away] = splitBy(inside, corners[index], corners[(index + 1) % 3])
                if (away.length > 0) {
                    around.push(away)
                }
                inside = kept
            }
            // What is beside this part stays in one piece: cut for nothing by each of the parts around
            // it, a ground would end up in millions of faces.
            if (areaOf(inside) < leastArea) {
                next.push(piece)
                continue
            }
            next.push(...around)
            const isDug = inside.some((point) => {
                const underside = dig.undersideAt(point)
                return underside < point.z && underside + dig.thickness > point.z - deepestDig
            })
            if (isDug) {
                const floor = inside.map((point) => ({ ...point, z: Math.min(point.z, dig.undersideAt(point)) }))
                done.push(floor, ...bankOf(inside, floor, parts))
            } else {
                next.push(inside)
            }
        }
        left = next
    }
    return [...done, ...left]
}

// The bank around a face that was dug: the ground seen on its side, where nothing else is laid beyond.
function bankOf(face: GroundPoint[], floor: GroundPoint[], parts: DigPart[]): GroundPoint[][] {
    return face.flatMap((from, index) => {
        const next = (index + 1) % face.length
        const to = face[next]
        const length = Math.hypot(to.x - from.x, to.y - from.y)
        if (length < 1) {
            return []
        }
        const beyond = {
            x: (from.x + to.x) / 2 + ((to.y - from.y) / length) * nudge,
            y: (from.y + to.y) / 2 - ((to.x - from.x) / length) * nudge,
        }
        return parts.some((part) => holds(part, beyond)) ? [] : [[floor[index], from, to, floor[next]]]
    })
}

// Whether a point is in a triangle of what is laid on the ground.
function holds({ corners }: DigPart, { x, y }: Point): boolean {
    return corners.every((from, index) => {
        const to = corners[(index + 1) % corners.length]
        return (to.x - from.x) * (y - from.y) - (to.y - from.y) * (x - from.x) >= 0
    })
}

// The area of a face seen from above.
function areaOf(face: Point[]): number {
    const twice = face.reduce((sum, { x, y }, index) => {
        const next = face[(index + 1) % face.length]
        return sum + x * next.y - next.x * y
    }, 0)
    return Math.abs(twice) / 2
}

// Cuts a convex face along a line: what is on its left, then what is on its right.
function splitBy(face: GroundPoint[], from: Point, to: Point): [GroundPoint[], GroundPoint[]] {
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const sideOf = (point: Point): number =>
        ((to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x)) / length
    const [left, right]: [GroundPoint[], GroundPoint[]] = [[], []]
    face.forEach((point, index) => {
        const next = face[(index + 1) % face.length]
        const [here, there] = [sideOf(point), sideOf(next)]
        if (here >= 0) {
            left.push(point)
        }
        if (here <= 0) {
            right.push(point)
        }
        if (here * there < 0) {
            const share = here / (here - there)
            const cut = {
                x: point.x + (next.x - point.x) * share,
                y: point.y + (next.y - point.y) * share,
                z: point.z + (next.z - point.z) * share,
            }
            left.push(cut)
            right.push(cut)
        }
    })
    // A face that only touches the line has nothing on its other side.
    return [left.length > 2 ? left : [], right.length > 2 ? right : []]
}

/** The grounds painted by their corners, made once for each material. */
const painted = new Map<THREE.Material, THREE.Material>()

// The material of a ground whose colour is given at each corner.
function paintedOf(material: THREE.MeshStandardMaterial): THREE.Material {
    let made = painted.get(material)
    if (!made) {
        const copy = material.clone()
        copy.color.set(0xffffff)
        copy.vertexColors = true
        copy.userData.cutColor = 0x4a3d30
        made = copy
        painted.set(material, made)
    }
    return made
}

/**
 * Draws a waterfall along the edge it leaves: a sheet of water that falls on the right of the
 * edge, with the foam at its foot.
 *
 * @param edge - The points of its edge.
 * @param up - The elevation of its foot and of its edge.
 * @param material - The water.
 */
export function buildWaterfall(edge: Point[], up: Range, material: THREE.Material): THREE.Object3D {
    // The edge cut in short parts, each point with the way the water leaves it.
    const curve = new THREE.CatmullRomCurve3(edge.map((point) => toScene(point.x, point.y, 0)))
    const across = Math.max(8, Math.round(curve.getLength() / 0.15))
    const starts = curve.getSpacedPoints(across)
    const above = new THREE.Vector3(0, 1, 0)
    const ways = starts.map((_, index) => {
        const along = starts[Math.min(across, index + 1)].clone().sub(starts[Math.max(0, index - 1)])
        return along.cross(above).normalize()
    })
    const random = randomFrom(`${edge[0].x} ${edge[0].y}`)
    const reach = starts.map(() => random())
    const down = 16
    const positions: number[] = []
    const indices: number[] = []
    for (let row = 0; row <= down; row++) {
        for (let column = 0; column <= across; column++) {
            const fall = row / down
            const out = 0.15 + Math.sqrt(fall) * (0.7 + 0.45 * reach[column]) + 0.06 * (random() - 0.5)
            const point = starts[column].clone().addScaledVector(ways[column], out)
            positions.push(point.x, (up[1] + (up[0] - up[1]) * fall) / 1000, point.z)
            if (row < down && column < across) {
                const first = row * (across + 1) + column
                indices.push(first, first + across + 1, first + 1, first + 1, first + across + 1, first + across + 2)
            }
        }
    }
    const sheet = new THREE.BufferGeometry()
    sheet.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    sheet.setIndex(indices)
    const drops = starts.flatMap((start, index) =>
        [0, 1].map(() => {
            const point = start.clone().addScaledVector(ways[index], 0.9 + random() * 0.9)
            return new THREE.IcosahedronGeometry(0.12 + random() * 0.26, 1)
                .scale(1.5, 0.35, 1.5)
                .translate(point.x, up[0] / 1000 + 0.02, point.z)
        }),
    )
    const group = new THREE.Group()
    group.userData.isPassable = true
    const water = new THREE.Mesh(withTextureInMetres(sheet), foam(material))
    const spray = new THREE.Mesh(mergeGeometries(drops), materialOf('plain', 0xf2f6f6))
    for (const mesh of [water, spray]) {
        mesh.userData.isRound = true
        group.add(mesh)
    }
    return group
}

/** The water as it falls, made once for each water. */
const foams = new Map<THREE.Material, THREE.Material>()

// Water that falls is whiter and lets less light through.
function foam(water: THREE.Material): THREE.Material {
    const known = foams.get(water)
    if (known) {
        return known
    }
    const made = (water as THREE.MeshStandardMaterial).clone()
    made.color.lerp(new THREE.Color(0xffffff), 0.8)
    made.opacity = 0.88
    made.roughness = 0.6
    made.userData.isSheet = true
    foams.set(water, made)
    return made
}

/**
 * Draws a rock, a block worn by the water, its shape drawn from its name.
 *
 * @param name - Its name.
 * @param at - Its centre.
 * @param elevation - The elevation of its foot.
 * @param size - Its width, its depth and its height.
 * @param turned - Its angle, in degrees.
 */
export function buildRock(
    name: string,
    at: Point,
    elevation: Millimetres,
    size: [Millimetres, Millimetres, Millimetres],
    turned: number,
): THREE.BufferGeometry {
    const random = randomFrom(name)
    const waves = Array.from({ length: 5 }, (_, index) => ({
        direction: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
        pace: 1.5 + index * 1.7,
        phase: random() * 7,
        strength: 0.12 / (1 + index * 0.6),
    }))
    const geometry = new THREE.IcosahedronGeometry(1, 5)
    const position = geometry.getAttribute('position')
    const point = new THREE.Vector3()
    const square = (value: number): number => Math.sign(value) * Math.abs(value) ** 0.55
    for (let index = 0; index < position.count; index++) {
        point.fromBufferAttribute(position, index)
        const swell = waves.reduce(
            (total, wave) => total + wave.strength * Math.sin(point.dot(wave.direction) * wave.pace + wave.phase),
            1,
        )
        point.set(square(point.x), square(point.y), square(point.z)).multiplyScalar(swell / 2)
        position.setXYZ(index, point.x * size[0], point.y * size[2], point.z * size[1])
    }
    geometry.scale(0.001, 0.001, 0.001)
    geometry.computeVertexNormals()
    return geometry
        .rotateY((turned * Math.PI) / 180)
        .translate(0, size[2] / 2500, 0)
        .translate(...toScene(at.x, at.y, elevation).toArray())
}

/**
 * Draws trees of one species, each a little different, as copies of a few models.
 *
 * @param name - The name of the wood or of the tree.
 * @param species - Their shape.
 * @param plantings - Where they stand and how high they are.
 * @param leaves - The colour of their leaves, when a material gives it.
 */
export function buildTrees(
    name: string,
    species: Species,
    plantings: Planting[],
    leaves: number = usualLeaves[species],
): THREE.Object3D {
    const group = new THREE.Group()
    group.name = name
    const random = randomFrom(`${name} trees`)
    const models = 3
    for (let model = 0; model < models; model++) {
        const mine = plantings.filter((_, index) => index % models === model)
        if (mine.length === 0) {
            continue
        }
        const shape = treeShape(species, model)
        const foliage = new THREE.InstancedMesh(shape.leaves, leafMaterial, mine.length)
        const trunks = new THREE.InstancedMesh(shape.trunk, materialOf('wood', 0x7c6a58), mine.length)
        mine.forEach((planting, index) => {
            const size = planting.height / 1000
            const matrix = new THREE.Matrix4().compose(
                toScene(planting.at.x, planting.at.y, planting.elevation - 100),
                new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), random() * Math.PI * 2),
                new THREE.Vector3(size * (0.85 + random() * 0.3), size, size * (0.85 + random() * 0.3)),
            )
            foliage.setMatrixAt(index, matrix)
            trunks.setMatrixAt(index, matrix)
            const colour = new THREE.Color(leaves)
                .offsetHSL((random() - 0.5) * 0.05, 0, 0)
                .multiplyScalar(0.75 + random() * 0.5)
            foliage.setColorAt(index, colour)
        })
        foliage.userData.isPassable = true
        foliage.userData.isRound = true
        for (const mesh of [foliage, trunks]) {
            mesh.castShadow = true
            mesh.receiveShadow = true
            mesh.name = name
            group.add(mesh)
        }
    }
    return group
}

// The model of a tree one metre high: its leaves and its trunk.
function treeShape(species: Species, model: number): { leaves: THREE.BufferGeometry; trunk: THREE.BufferGeometry } {
    const random = randomFrom(`${species} ${model}`)
    const clumps: THREE.BufferGeometry[] = []
    if (species === 'conifer') {
        for (let layer = 0; layer < 7; layer++) {
            const height = 0.22 + layer * 0.115
            const radius = 0.19 * (1 - layer / 7.6)
            clumps.push(
                new THREE.ConeGeometry(radius, 0.2, 9, 1, true)
                    .rotateY(random() * 6)
                    .rotateZ((random() - 0.5) * 0.08)
                    .translate(0, height, 0)
                    .toNonIndexed(),
            )
        }
    } else {
        const count = species === 'shrub' ? 14 : 48
        for (let clump = 0; clump < count; clump++) {
            // The clumps fill an egg, wider than high for a shrub.
            const angle = random() * Math.PI * 2
            const rise = random()
            const [low, high, width] = species === 'shrub' ? [0.25, 0.75, 0.55] : [0.42, 0.9, 0.24]
            const reach = width * Math.sqrt(random()) * Math.sin(Math.PI * (0.2 + 0.7 * rise))
            const radius = (species === 'shrub' ? 0.2 : 0.062) * (0.7 + random() * 0.7)
            clumps.push(
                leafy(radius, random).translate(
                    Math.cos(angle) * reach,
                    low + (high - low) * rise,
                    Math.sin(angle) * reach,
                ),
            )
        }
    }
    const leaves = mergeGeometries(clumps.map((clump) => bare(clump)))
    soften(leaves, species)
    const top = species === 'shrub' ? 0.3 : 0.8
    const width = species === 'shrub' ? 0.02 : 0.016
    const trunk = withTextureInMetres(new THREE.CylinderGeometry(width * 0.35, width, top, 7).translate(0, top / 2, 0))
    return { leaves, trunk }
}

// Turns the light on the leaves as on one round mass, half towards its outside: leaves have no
// sharp faces.
function soften(leaves: THREE.BufferGeometry, species: Species): void {
    leaves.computeVertexNormals()
    const position = leaves.getAttribute('position')
    const normal = leaves.getAttribute('normal')
    const centre = new THREE.Vector3(0, species === 'shrub' ? 0.3 : 0.6, 0)
    const [face, outside] = [new THREE.Vector3(), new THREE.Vector3()]
    for (let index = 0; index < position.count; index++) {
        outside.fromBufferAttribute(position, index).sub(centre).normalize()
        face.fromBufferAttribute(normal, index).lerp(outside, 0.6).normalize()
        normal.setXYZ(index, face.x, face.y, face.z)
    }
}

// A clump of leaves, a ball with an uneven surface.
function leafy(radius: number, random: () => number): THREE.BufferGeometry {
    const geometry = new THREE.IcosahedronGeometry(radius, 1)
    const position = geometry.getAttribute('position')
    const pushes = new Map<string, number>()
    for (let index = 0; index < position.count; index++) {
        const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)]
        const key = [x, y, z].map((value) => value.toFixed(4)).join(' ')
        const push = pushes.get(key) ?? 0.65 + random() * 0.7
        pushes.set(key, push)
        position.setXYZ(index, x * push, y * push * 0.8, z * push)
    }
    return geometry
}

// Keeps only the positions of a shape, so all can be put together.
function bare(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
    const kept = new THREE.BufferGeometry()
    kept.setAttribute('position', geometry.getAttribute('position'))
    return kept
}
