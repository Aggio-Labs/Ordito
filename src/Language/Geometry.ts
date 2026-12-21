// Language/Geometry.ts - works out the 3D geometry of a project of Voice Building Modeling: its
// walls with the holes of their openings, its doors and windows, its roofs and its grid lines
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { pointOf, thicknessOf, wallHeight, type Project, type Roof, type Wall } from './Model'

/** The materials of the drawing, made once. */
const materials = {
    wall: new THREE.MeshStandardMaterial({ color: 0xe7e2da, roughness: 0.9 }),
    door: new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9cc8e8, transparent: true, opacity: 0.45, roughness: 0.1 }),
    frame: new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.6 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x6b4f43, roughness: 0.8, side: THREE.DoubleSide }),
    grid: new THREE.LineDashedMaterial({ color: 0x0f766e, dashSize: 0.4, gapSize: 0.25 }),
}

/** The thickness of a door leaf and of a window pane, in millimetres. */
const leafThickness = 45

/**
 * Turns a point of the plan and an elevation, in millimetres, into the 3D space of the view,
 * in metres: x to the east, y up, and the north towards -z.
 */
function toScene(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x / 1000, z / 1000, -y / 1000)
}

/**
 * Builds the 3D objects of a project: one object a wall, opening and roof, named after it, and
 * the grid lines; what cannot be worked out (an unknown grid or type) is left out.
 *
 * @param project - The project read from its text.
 */
export function build(project: Project): THREE.Group {
    const group = new THREE.Group()
    group.name = project.name
    for (const wall of project.walls) {
        const object = buildWall(project, wall)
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
    group.add(buildGrids(project))
    return group
}

/**
 * A box between two offsets along a wall, two offsets across it and two heights, in the frame
 * of the wall (millimetres).
 */
function boxInWall(
    frame: THREE.Matrix4,
    along: [number, number],
    across: [number, number],
    up: [number, number],
    material: THREE.Material,
): THREE.Mesh {
    const size = [along[1] - along[0], up[1] - up[0], across[1] - across[0]].map((value) => value / 1000)
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material)
    mesh.position.set((along[0] + along[1]) / 2000, (up[0] + up[1]) / 2000, (across[0] + across[1]) / 2000)
    mesh.applyMatrix4(frame)
    return mesh
}

/** A wall, cut around its openings, with its doors and windows. */
function buildWall(project: Project, wall: Wall): THREE.Object3D | undefined {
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
    const thickness = thicknessOf(type)

    // The frame of the wall: along it from its start, across it towards its exterior side (its
    // right), and up from its level. The exterior face on the axis puts the wall on its left.
    const across: [number, number] =
        wall.justify === 'exterior'
            ? [-thickness, 0]
            : wall.justify === 'interior'
              ? [0, thickness]
              : [-thickness / 2, thickness / 2]
    const origin = toScene(from.x, from.y, level.elevation)
    const alongAxis = toScene(to.x - from.x, to.y - from.y, 0).normalize()
    const upAxis = new THREE.Vector3(0, 1, 0)
    const acrossAxis = new THREE.Vector3().crossVectors(alongAxis, upAxis)
    const frame = new THREE.Matrix4().makeBasis(alongAxis, upAxis, acrossAxis).setPosition(origin)

    const object = new THREE.Group()
    object.name = wall.name

    // The holes, along the wall, each with its bottom and top.
    const holes = wall.openings
        .map((opening) => {
            const openingType = project.types.find((candidate) => candidate.name === opening.type)
            if (!openingType?.width || !openingType.height) {
                return undefined
            }
            const bottom = opening.kind === 'window' ? (opening.sill ?? openingType.sill ?? 0) : 0
            return {
                opening,
                start: Math.max(0, opening.at - openingType.width / 2),
                end: Math.min(length, opening.at + openingType.width / 2),
                bottom,
                top: Math.min(height, bottom + openingType.height),
            }
        })
        .filter((hole) => hole !== undefined && hole.end > hole.start)
        .sort((a, b) => a!.start - b!.start) as {
        opening: Wall['openings'][number]
        start: number
        end: number
        bottom: number
        top: number
    }[]

    let done = 0
    for (const hole of holes) {
        if (hole.start > done) {
            object.add(boxInWall(frame, [done, hole.start], across, [0, height], materials.wall))
        }
        const start = Math.max(done, hole.start)
        if (hole.end > start) {
            if (hole.bottom > 0) {
                object.add(boxInWall(frame, [start, hole.end], across, [0, hole.bottom], materials.wall))
            }
            if (hole.top < height) {
                object.add(boxInWall(frame, [start, hole.end], across, [hole.top, height], materials.wall))
            }
            const middle = (across[0] + across[1]) / 2
            const leaf: [number, number] = [middle - leafThickness / 2, middle + leafThickness / 2]
            const filling = boxInWall(
                frame,
                [hole.start, hole.end],
                leaf,
                [hole.bottom, hole.top],
                hole.opening.kind === 'door' ? materials.door : materials.glass,
            )
            filling.name = hole.opening.name
            object.add(filling)
        }
        done = Math.max(done, hole.end)
    }
    if (done < length) {
        object.add(boxInWall(frame, [done, length], across, [0, height], materials.wall))
    }
    return object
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

/** A closed slab between two outlines of four points, the top and the bottom. */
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
    const positions: number[] = []
    for (const [a, b, c, d] of faces) {
        for (const index of [a, b, c, a, c, d]) {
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
