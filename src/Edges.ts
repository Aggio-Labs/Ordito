// Edges.ts - works out the lines a solid is drawn with: its sharp edges, the edges of its round parts
// that make its outline from where one looks, and the lines of equal height of a ground
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'

/** Two corners closer than this are the same one, in metres. */
const grain = 1e-4
/** The cosine of the angle from which an edge is sharp: 30 degrees. */
const sharpCosine = Math.cos(Math.PI / 6)
/** The cosine of the angle under which two faces are one and the same flat face. */
const flatCosine = 0.99999
/** The steps between two lines of equal height, in metres; the first that gives few enough is taken. */
const heightSteps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 25]
/** The most lines of equal height a ground is drawn with. */
const mostHeights = 30

/** A face beside an edge: where it faces, and the way it goes from the edge. */
interface Side {
    normal: THREE.Vector3
    away: THREE.Vector3
}

/** An edge between two corners, with the faces beside it. */
interface Edge {
    from: THREE.Vector3
    to: THREE.Vector3
    sides: Side[]
}

/**
 * Works out the lines of a solid. Each line keeps the way its two faces look, in the attributes
 * `faceA` and `faceB`, so that LineMaterials draws the edge of a round part only where it is an
 * outline; they are zero for a sharp edge, always drawn. Two pieces that touch side by side, as
 * those of a wall around a window, are drawn as one, without a line where they meet.
 *
 * @param geometry - The solid.
 * @param isRound - Whether all of it is round, as leaves, and has only an outline.
 */
export function linesOf(geometry: THREE.BufferGeometry, isRound = false): THREE.BufferGeometry {
    const lines = new LineBuffer()
    const sharp: Edge[] = []
    for (const edge of edgesOf(geometry)) {
        const [a, b] = edge.sides
        const cosine = edge.sides.length === 2 ? a.normal.dot(b.normal) : -1
        if (edge.sides.length === 2 && (isRound || cosine > sharpCosine)) {
            if (cosine < flatCosine) {
                lines.add(edge.from, edge.to, a.normal, b.normal)
            }
        } else {
            sharp.push(edge)
        }
    }
    for (const edges of byLine(sharp)) {
        if (edges.length === 1) {
            if (isSharp(edges[0].sides)) {
                lines.add(edges[0].from, edges[0].to)
            }
        } else {
            addTogether(edges, lines)
        }
    }
    return lines.build()
}

/**
 * Works out the lines of equal height of a ground, and the line around it.
 *
 * @param geometry - The surface of the ground.
 */
export function heightLinesOf(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
    const lines = new LineBuffer()
    for (const edge of edgesOf(geometry)) {
        if (edge.sides.length === 1) {
            lines.add(edge.from, edge.to)
        }
    }
    const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    const position = geometry.getAttribute('position')
    const count = geometry.index?.count ?? position.count
    const cornerAt = (index: number): number => geometry.index?.getX(index) ?? index
    let [lowest, highest] = [Infinity, -Infinity]
    for (let index = 0; index < count; index++) {
        const height = position.getY(cornerAt(index))
        lowest = Math.min(lowest, height)
        highest = Math.max(highest, height)
    }
    const step = heightSteps.find((each) => (highest - lowest) / each <= mostHeights) ?? 50
    for (let index = 0; index < count; index += 3) {
        corners.forEach((corner, place) => corner.fromBufferAttribute(position, cornerAt(index + place)))
        const [low, middle, high] = [...corners].sort((a, b) => a.y - b.y)
        for (let height = Math.ceil(low.y / step) * step; height < high.y; height += step) {
            // The line enters by the long side of the triangle, and leaves by one of the two others.
            const [start, end] = height < middle.y ? [low, middle] : [middle, high]
            if (end.y > start.y) {
                lines.add(
                    low.clone().lerp(high, (height - low.y) / (high.y - low.y)),
                    start.clone().lerp(end, (height - start.y) / (end.y - start.y)),
                )
            }
        }
    }
    return lines.build()
}

/** The lines worked out so far. */
class LineBuffer {
    private readonly positions: number[] = []
    private readonly facesA: number[] = []
    private readonly facesB: number[] = []

    /**
     * Adds a line.
     *
     * @param from - Its start.
     * @param to - Its end.
     * @param faceA - Where one of its faces looks, when it is drawn only as an outline.
     * @param faceB - Where the other looks.
     */
    add(from: THREE.Vector3, to: THREE.Vector3, faceA?: THREE.Vector3, faceB?: THREE.Vector3): void {
        this.positions.push(from.x, from.y, from.z, to.x, to.y, to.z)
        for (let end = 0; end < 2; end++) {
            this.facesA.push(faceA?.x ?? 0, faceA?.y ?? 0, faceA?.z ?? 0)
            this.facesB.push(faceB?.x ?? 0, faceB?.y ?? 0, faceB?.z ?? 0)
        }
    }

    /** Puts the lines in a geometry. */
    build(): THREE.BufferGeometry {
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
        geometry.setAttribute('faceA', new THREE.Float32BufferAttribute(this.facesA, 3))
        geometry.setAttribute('faceB', new THREE.Float32BufferAttribute(this.facesB, 3))
        return geometry
    }
}

// The edges of the triangles of a shape, each once, with the faces beside it.
function edgesOf(geometry: THREE.BufferGeometry): Edge[] {
    const position = geometry.getAttribute('position')
    const count = geometry.index?.count ?? position.count
    const numbers = new Map<string, number>()
    const points: THREE.Vector3[] = []
    const numberOf = (index: number): number => {
        const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)]
        const key = `${Math.round(x / grain)} ${Math.round(y / grain)} ${Math.round(z / grain)}`
        let number = numbers.get(key)
        if (number === undefined) {
            number = points.push(new THREE.Vector3(x, y, z)) - 1
            numbers.set(key, number)
        }
        return number
    }

    const edges = new Map<number, Edge>()
    const across = new THREE.Vector3()
    for (let index = 0; index < count; index += 3) {
        const corners = [0, 1, 2].map((place) => numberOf(geometry.index?.getX(index + place) ?? index + place))
        const [a, b, c] = corners.map((number) => points[number])
        const normal = new THREE.Vector3().subVectors(b, a).cross(across.subVectors(c, a))
        if (normal.lengthSq() === 0) {
            continue
        }
        normal.normalize()
        for (let place = 0; place < 3; place++) {
            const [start, end] = [corners[place], corners[(place + 1) % 3]]
            const [first, second] = start < end ? [start, end] : [end, start]
            const key = first * position.count + second
            let edge = edges.get(key)
            if (!edge) {
                edge = { from: points[first], to: points[second], sides: [] }
                edges.set(key, edge)
            }
            // The corners turn around the normal, so the face is on the left of its edge.
            const away = new THREE.Vector3().subVectors(points[end], points[start]).normalize()
            edge.sides.push({ normal, away: away.crossVectors(normal, away) })
        }
    }
    return [...edges.values()]
}

// The edges put together by the endless line each lies on.
function byLine(edges: Edge[]): Edge[][] {
    const lines = new Map<string, Edge[]>()
    const [way, moment] = [new THREE.Vector3(), new THREE.Vector3()]
    for (const edge of edges) {
        way.subVectors(edge.to, edge.from).normalize()
        // Both ways along a line are the same line.
        const main = Math.abs(way.x) > 1e-3 ? way.x : Math.abs(way.y) > 1e-3 ? way.y : way.z
        if (main < 0) {
            way.negate()
            ;[edge.from, edge.to] = [edge.to, edge.from]
        }
        moment.crossVectors(edge.from, way)
        const key = [...way.toArray(), ...moment.toArray()].map((value) => Math.round(value * 2000)).join(' ')
        const known = lines.get(key)
        if (known) {
            known.push(edge)
        } else {
            lines.set(key, [edge])
        }
    }
    return [...lines.values()]
}

// Draws the edges of one line, cut where any of them starts or ends: each part is drawn when the
// faces of all the edges there still make a sharp edge.
function addTogether(edges: Edge[], lines: LineBuffer): void {
    const origin = edges[0].from
    const way = new THREE.Vector3().subVectors(edges[0].to, origin).normalize()
    const placed = edges.map((edge) => ({
        sides: edge.sides,
        start: edge.from.clone().sub(origin).dot(way),
        end: edge.to.clone().sub(origin).dot(way),
    }))
    const stops = placed.flatMap(({ start, end }) => [start, end]).sort((a, b) => a - b)
    let drawnFrom: number | undefined
    for (let index = 0; index < stops.length - 1; index++) {
        const [start, end] = [stops[index], stops[index + 1]]
        if (end - start < grain) {
            continue
        }
        const middle = (start + end) / 2
        const sides = placed.flatMap((edge) => (edge.start < middle && middle < edge.end ? edge.sides : []))
        if (isSharp(sides)) {
            drawnFrom ??= start
        } else if (drawnFrom !== undefined) {
            lines.add(at(drawnFrom), at(start))
            drawnFrom = undefined
        }
    }
    if (drawnFrom !== undefined) {
        lines.add(at(drawnFrom), at(stops[stops.length - 1]))
    }

    // A point of the line, by its distance from the origin.
    function at(distance: number): THREE.Vector3 {
        return origin.clone().addScaledVector(way, distance)
    }
}

// Whether the faces beside an edge make a line: not when they are one flat face, once those where
// two pieces touch, back to back, are left out.
function isSharp(sides: Side[]): boolean {
    const left: Side[] = []
    for (const side of sides) {
        const isBeside = (other: Side): boolean => other.away.dot(side.away) > 0.999
        const back = left.findIndex((other) => isBeside(other) && other.normal.dot(side.normal) < -0.999)
        if (back >= 0) {
            left.splice(back, 1)
        } else if (!left.some((other) => isBeside(other) && other.normal.dot(side.normal) > 0.999)) {
            left.push(side)
        }
    }
    return left.length === 1 || left.some((side) => side.normal.dot(left[0].normal) < sharpCosine)
}
