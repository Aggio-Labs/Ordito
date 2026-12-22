// Language/Shapes.ts - the shapes the objects of a project of Voice Building Modeling are made of:
// boxes, outlines raised to a height, profiles swept along a path, put together by material
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layer, Millimetres, Point } from './Model'

/** The two ends of a measure, in millimetres. */
export type Range = [Millimetres, Millimetres]

/**
 * Turns a point of the plan and an elevation, in millimetres, into the 3D space of the view,
 * in metres: x to the east, y up, and the north towards -z.
 */
export function toScene(x: Millimetres, y: Millimetres, z: Millimetres): THREE.Vector3 {
    return new THREE.Vector3(x / 1000, z / 1000, -y / 1000)
}

/** The pieces of an object, drawn as one mesh a material and a layer: a house of a thousand pieces stays light. */
export class Pieces {
    private readonly groups: {
        material: THREE.Material
        layer?: Layer
        isEnclosed: boolean
        shapes: THREE.BufferGeometry[]
    }[] = []

    /**
     * Adds a piece, already in its place.
     *
     * @param geometry - The shape of the piece, a closed solid.
     * @param material - What it is made of.
     * @param layer - The layer of the wall or the slab it is a part of.
     * @param isEnclosed - Whether the other layers hide it on every side.
     */
    add(geometry: THREE.BufferGeometry, material: THREE.Material, layer?: Layer, isEnclosed = false): void {
        let group = this.groups.find(
            (known) => known.material === material && known.layer === layer && known.isEnclosed === isEnclosed,
        )
        if (!group) {
            group = { material, layer, isEnclosed, shapes: [] }
            this.groups.push(group)
        }
        group.shapes.push(withTextureInMetres(outwards(geometry)))
    }

    /**
     * Puts the pieces together in an object; each mesh keeps its layer in `userData.layer`, and
     * `userData.isEnclosed`, by which Visibility.ts draws it only when something shows it, and the number
     * of corners of each piece in `userData.pieces`, by which the export tells them apart.
     *
     * @param name - The name of the object.
     */
    build(name: string): THREE.Group {
        const object = new THREE.Group()
        object.name = name
        for (const { material, layer, isEnclosed, shapes } of this.groups) {
            const mesh = new THREE.Mesh(mergeGeometries(shapes), material)
            mesh.userData.pieces = shapes.map((shape) => shape.getAttribute('position').count)
            shapes.forEach((shape) => shape.dispose())
            mesh.name = name
            mesh.castShadow = !material.transparent
            mesh.receiveShadow = true
            mesh.userData.layer = layer
            mesh.userData.isEnclosed = isEnclosed
            object.add(mesh)
        }
        return object
    }
}

/**
 * Turns the faces of a closed solid outwards, whichever way its path runs: the cut tells the inside
 * of a solid by the back of its faces.
 *
 * @param source - The solid.
 */
export function outwards(source: THREE.BufferGeometry): THREE.BufferGeometry {
    const geometry = source.index ? source.toNonIndexed() : source
    const position = geometry.getAttribute('position')
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    // Measured from one of its corners, or the volume of a small solid far away would be lost.
    const origin = new THREE.Vector3().fromBufferAttribute(position, 0)
    let volume = 0
    for (let index = 0; index < position.count; index += 3) {
        a.fromBufferAttribute(position, index).sub(origin)
        b.fromBufferAttribute(position, index + 1).sub(origin)
        c.fromBufferAttribute(position, index + 2).sub(origin)
        volume += a.dot(b.cross(c))
    }
    if (volume >= 0) {
        return geometry
    }
    for (let index = 0; index < position.count; index += 3) {
        b.fromBufferAttribute(position, index + 1)
        c.fromBufferAttribute(position, index + 2)
        position.setXYZ(index + 1, c.x, c.y, c.z)
        position.setXYZ(index + 2, b.x, b.y, b.z)
    }
    geometry.computeVertexNormals()
    return geometry
}

/**
 * Lays the textures in metres on the faces of a shape, along the two axes each face runs the most
 * along, so the stones have the same size on every wall.
 *
 * @param source - The shape, in its place in the scene.
 */
export function withTextureInMetres(source: THREE.BufferGeometry): THREE.BufferGeometry {
    const geometry = source.index ? source.toNonIndexed() : source
    if (!geometry.getAttribute('normal')) {
        geometry.computeVertexNormals()
    }
    const position = geometry.getAttribute('position')
    const normal = geometry.getAttribute('normal')
    const uv = new Float32Array(position.count * 2)
    for (let index = 0; index < position.count; index += 3) {
        // The three corners of a triangle share their axes, or the texture would tear.
        const sum = (axis: 'getX' | 'getY' | 'getZ'): number =>
            Math.abs(normal[axis](index) + normal[axis](index + 1) + normal[axis](index + 2))
        const [x, y, z] = [sum('getX'), sum('getY'), sum('getZ')]
        for (let corner = index; corner < index + 3; corner++) {
            const flat = y >= x && y >= z
            uv[corner * 2] = !flat && x > z ? position.getZ(corner) : position.getX(corner)
            uv[corner * 2 + 1] = flat ? position.getZ(corner) : position.getY(corner)
        }
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    for (const name of Object.keys(geometry.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') {
            geometry.deleteAttribute(name)
        }
    }
    return geometry
}

/**
 * Lays the textures of the sloping faces of a shape down their slope, at their full size: the courses
 * of a roof are level, and its seams run down.
 *
 * @param geometry - The shape, its textures already in metres.
 */
export function layDownSlope(geometry: THREE.BufferGeometry): void {
    const [position, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')]
    const normal = new THREE.Vector3()
    const triangle = new THREE.Triangle()
    for (let index = 0; index + 2 < position.count; index += 3) {
        triangle.setFromAttributeAndIndices(position, index, index + 1, index + 2).getNormal(normal)
        const rise = Math.hypot(normal.x, normal.z)
        if (Math.abs(normal.y) < 0.3 || rise < 0.01) {
            continue
        }
        for (let corner = index; corner < index + 3; corner++) {
            const along = Math.abs(normal.x) > Math.abs(normal.z) ? position.getZ(corner) : position.getX(corner)
            uv.setXY(corner, along, position.getY(corner) / rise)
        }
    }
}

/**
 * Turns the texture a quarter on the flat faces of a shape: it then runs north-south.
 *
 * @param geometry - The shape, its textures already in metres.
 */
export function turnTexture(geometry: THREE.BufferGeometry): void {
    const [normal, uv] = [geometry.getAttribute('normal'), geometry.getAttribute('uv')]
    for (let index = 0; index < uv.count; index++) {
        if (Math.abs(normal.getY(index)) > 0.9) {
            uv.setXY(index, uv.getY(index), uv.getX(index))
        }
    }
}

/**
 * A box between two ends along each axis of a frame, in millimetres.
 *
 * @param frame - The frame the box is in: x along, y up, z across.
 * @param along - Its ends along the frame.
 * @param across - Its ends across it.
 * @param up - Its bottom and its top.
 */
export function box(frame: THREE.Matrix4, along: Range, across: Range, up: Range): THREE.BufferGeometry {
    const size = [along[1] - along[0], up[1] - up[0], across[1] - across[0]].map((value) => value / 1000)
    return new THREE.BoxGeometry(size[0], size[1], size[2])
        .translate((along[0] + along[1]) / 2000, (up[0] + up[1]) / 2000, (across[0] + across[1]) / 2000)
        .applyMatrix4(frame)
}

/**
 * A flat shape pushed along a line: the member of a truss, the layer of a gable.
 *
 * @param points - The points around the shape, which is convex.
 * @param by - Which way it is pushed, and how far.
 */
export function push(points: THREE.Vector3[], by: THREE.Vector3): THREE.BufferGeometry {
    const far = points.map((point) => point.clone().add(by))
    const corners = points.map((_, index) => index)
    return join(
        [points],
        [far],
        corners.slice(2).map((corner) => [0, corner - 1, corner]),
    )
}

/**
 * A solid between two flat shapes, each point of one joined to that of the other: a layer of a wall
 * under a slope, whose ends may be cut at an angle.
 *
 * @param rings - The points around the first shape, then around each of its holes, the other way round.
 * @param far - Those of the other shape, in the same order.
 * @param faces - The triangles that fill the shape, by the places of their points in all the rings, turning as the
 * first ring does.
 */
export function join(rings: THREE.Vector3[][], far: THREE.Vector3[][], faces: number[][]): THREE.BufferGeometry {
    const [near, across] = [rings.flat(), far.flat()]
    const points = faces.flatMap(([a, b, c]) => [near[a], near[c], near[b], across[a], across[b], across[c]])
    for (const [ring, one] of rings.entries()) {
        const other = far[ring]
        for (let index = 0; index < one.length; index++) {
            const next = (index + 1) % one.length
            points.push(one[index], one[next], other[next], one[index], other[next], other[index])
        }
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    geometry.computeVertexNormals()
    return geometry
}

/**
 * A box whose two ends along its frame are cut at an angle, as the layers of a wall at a corner.
 *
 * @param frame - The frame the box is in.
 * @param along - Its ends along the frame, on its line.
 * @param across - Its ends across it.
 * @param up - Its bottom and its top.
 * @param slopes - How far each end moves along for a step across; 0 for a square end.
 */
export function slopedBox(
    frame: THREE.Matrix4,
    along: Range,
    across: Range,
    up: Range,
    slopes: [number, number],
): THREE.BufferGeometry {
    if (slopes[0] === 0 && slopes[1] === 0) {
        return box(frame, along, across, up)
    }
    const geometry = box(new THREE.Matrix4(), along, across, up)
    const position = geometry.getAttribute('position')
    const middle = (along[0] + along[1]) / 2000
    for (let index = 0; index < position.count; index++) {
        const slope = position.getX(index) < middle ? slopes[0] : slopes[1]
        position.setX(index, position.getX(index) + slope * position.getZ(index))
    }
    geometry.computeVertexNormals()
    return geometry.applyMatrix4(frame)
}

/**
 * The frame of a line of the plan: along it from its start, up from an elevation, and across it
 * towards its right, which is the exterior of a wall.
 *
 * @param from - The start of the line.
 * @param to - Its end.
 * @param elevation - The elevation the frame starts from.
 */
export function frameOf(from: Point, to: Point, elevation: Millimetres): THREE.Matrix4 {
    const along = toScene(to.x - from.x, to.y - from.y, 0).normalize()
    const up = new THREE.Vector3(0, 1, 0)
    const across = new THREE.Vector3().crossVectors(along, up)
    return new THREE.Matrix4().makeBasis(along, up, across).setPosition(toScene(from.x, from.y, elevation))
}

/**
 * An outline of the plan raised between two elevations, with its holes.
 *
 * @param outline - The points around it.
 * @param holes - The outlines of its holes.
 * @param up - Its bottom and its top.
 * @param rounding - The radius of its edges, 0 when they are sharp.
 */
export function raise(outline: Point[], holes: Point[][], up: Range, rounding = 0): THREE.BufferGeometry {
    const path = (points: Point[]): THREE.Vector2[] =>
        points.map((point) => new THREE.Vector2(point.x / 1000, point.y / 1000))
    const shape = new THREE.Shape(path(outline))
    shape.holes = holes.map((hole) => new THREE.Path(path(hole)))
    const height = (up[1] - up[0]) / 1000
    const radius = Math.min(rounding / 1000, height * 0.49)
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: height - 2 * radius,
        bevelEnabled: radius > 0,
        bevelThickness: radius,
        bevelSize: radius,
        bevelOffset: -radius,
        bevelSegments: 4,
    })
    return geometry
        .translate(0, 0, radius)
        .rotateX(-Math.PI / 2)
        .translate(0, up[0] / 1000, 0)
}

/**
 * A profile swept along a path of the plan, its corners mitred. A path that ends where it starts
 * is closed.
 *
 * @param path - The points of the path.
 * @param profile - The points around the profile, across the path (its right first) and up.
 * @param elevation - The elevation the profile is measured from.
 */
export function sweep(path: Point[], profile: [number, number][], elevation: Millimetres): THREE.BufferGeometry {
    const points = path.filter(
        (point, index) => index === 0 || Math.hypot(point.x - path[index - 1].x, point.y - path[index - 1].y) > 1,
    )
    const last = points.length - 1
    const closed = last > 2 && Math.hypot(points[last].x - points[0].x, points[last].y - points[0].y) <= 1
    const right = (index: number): Point => {
        const [start, end] = [points[index], points[index + 1]]
        const length = Math.hypot(end.x - start.x, end.y - start.y)
        return { x: (end.y - start.y) / length, y: -(end.x - start.x) / length }
    }
    // At a corner, the profile is stretched along the bisector so both sides keep their width.
    const rings = points.map((point, index) => {
        const before = right(index > 0 ? index - 1 : closed ? last - 1 : 0)
        const after = right(index < last ? index : closed ? 0 : last - 1)
        const stretch = 1 / Math.max(0.2, 1 + before.x * after.x + before.y * after.y)
        const [x, y] = [(before.x + after.x) * stretch, (before.y + after.y) * stretch]
        return profile.map(([across, up]) => toScene(point.x + x * across, point.y + y * across, elevation + up))
    })
    const positions: number[] = []
    const face = (...corners: THREE.Vector3[]): void => corners.forEach(({ x, y, z }) => positions.push(x, y, z))
    for (let ring = 0; ring < last; ring++) {
        for (let index = 0; index < profile.length; index++) {
            const next = (index + 1) % profile.length
            const [a, b, c, d] = [rings[ring][index], rings[ring + 1][index], rings[ring + 1][next], rings[ring][next]]
            face(a, b, c)
            face(a, c, d)
        }
    }
    if (!closed) {
        for (let index = 1; index < profile.length - 1; index++) {
            face(rings[0][0], rings[0][index], rings[0][index + 1])
            face(rings[last][0], rings[last][index + 1], rings[last][index])
        }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.computeVertexNormals()
    return geometry
}

/**
 * The profile of a parapet, a rectangle whose top is rounded.
 *
 * @param across - Its two faces, across the path.
 * @param up - Its bottom and its top.
 * @param rounding - The radius of its two top edges.
 */
export function parapetProfile(across: Range, up: Range, rounding: Millimetres): [number, number][] {
    const radius = Math.min(rounding, (across[1] - across[0]) / 2, up[1] - up[0])
    if (radius <= 0) {
        return [
            [across[0], up[0]],
            [across[1], up[0]],
            [across[1], up[1]],
            [across[0], up[1]],
        ]
    }
    const steps = 5
    const arc = (centre: number, start: number): [number, number][] =>
        Array.from({ length: steps + 1 }, (_, step) => {
            const angle = start + (step / steps) * (Math.PI / 2)
            return [centre + radius * Math.cos(angle), up[1] - radius + radius * Math.sin(angle)]
        })
    return [
        [across[0], up[0]],
        [across[1], up[0]],
        ...arc(across[1] - radius, 0),
        ...arc(across[0] + radius, Math.PI / 2),
    ]
}

/**
 * Whether a point is inside an outline.
 *
 * @param point - The point.
 * @param outline - The points around the outline.
 */
export function isInside(point: Point, outline: Point[]): boolean {
    let inside = false
    for (let index = 0, before = outline.length - 1; index < outline.length; before = index++) {
        const [a, b] = [outline[index], outline[before]]
        if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
            inside = !inside
        }
    }
    return inside
}
