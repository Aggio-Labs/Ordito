// Snap.ts - brings a touch of the model to the corner or the edge beside it, as a finger is wider than
// what it aims at; where a solid is cut, its edges are those of the cut face
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'

/** What a touch was brought to. */
export type Snapped = 'corner' | 'edge'

/** An edge, by its ends. */
export type Edge = [THREE.Vector3, THREE.Vector3]

/** Two places closer than this are the same one, in metres. */
const grain = 1e-4

/**
 * Finds the corner beside a place, or else the edge.
 *
 * @param place - The place touched.
 * @param edges - The edges of what was touched.
 * @param reach - How far they are looked for, in metres.
 * @param isSeen - Whether a place can be taken, as one that no cut hides.
 */
export function snap(
    place: THREE.Vector3,
    edges: Edge[],
    reach: number,
    isSeen: (place: THREE.Vector3) => boolean,
): { place: THREE.Vector3; to: Snapped } | undefined {
    const corner = nearestOf(place, edges.flat(), reach, isSeen)
    if (corner) {
        return { place: corner, to: 'corner' }
    }
    const feet = edges.map(([from, to]) =>
        new THREE.Line3(from, to).closestPointToPoint(place, true, new THREE.Vector3()),
    )
    // A corner is aimed at more often than a place along an edge, so it is felt from farther.
    const foot = nearestOf(place, feet, reach / 2, isSeen)
    return foot && { place: foot, to: 'edge' }
}

/**
 * Works out the edges of the cut face of a solid. A line of the face is one edge, however many
 * triangles of the solid it goes through.
 *
 * @param solid - The solid.
 * @param at - Where it is.
 * @param plane - What cuts it.
 */
export function sectionOf(solid: THREE.BufferGeometry, at: THREE.Matrix4, plane: THREE.Plane): Edge[] {
    const position = solid.getAttribute('position')
    const count = solid.index?.count ?? position.count
    const corners = [0, 1, 2].map(() => new THREE.Vector3())
    const lines = new Map<string, Edge[]>()
    for (let index = 0; index + 2 < count; index += 3) {
        corners.forEach((corner, turn) => {
            corner.fromBufferAttribute(position, solid.index?.getX(index + turn) ?? index + turn).applyMatrix4(at)
        })
        const edge = crossing(corners, plane)
        if (edge) {
            const key = lineOf(edge)
            lines.set(key, [...(lines.get(key) ?? []), edge])
        }
    }
    return [...lines.values()].flatMap(joined)
}

// The nearest of some places within reach.
function nearestOf(
    place: THREE.Vector3,
    places: THREE.Vector3[],
    reach: number,
    isSeen: (place: THREE.Vector3) => boolean,
): THREE.Vector3 | undefined {
    let nearest: THREE.Vector3 | undefined
    let least = reach
    for (const each of places) {
        const distance = each.distanceTo(place)
        if (distance <= least && isSeen(each)) {
            nearest = each
            least = distance
        }
    }
    return nearest?.clone()
}

// Where a triangle goes through a plane.
function crossing(corners: THREE.Vector3[], plane: THREE.Plane): Edge | undefined {
    const heights = corners.map((corner) => plane.distanceToPoint(corner))
    const ends: THREE.Vector3[] = []
    for (let turn = 0; turn < 3; turn++) {
        const [from, to] = [turn, (turn + 1) % 3]
        // A corner on the plane is on one side of it, always the same, so it is met once.
        if (heights[from] >= 0 !== heights[to] >= 0) {
            ends.push(corners[from].clone().lerp(corners[to], heights[from] / (heights[from] - heights[to])))
        }
    }
    return ends.length === 2 && ends[0].distanceTo(ends[1]) > grain ? [ends[0], ends[1]] : undefined
}

// Names the endless line an edge is on, the same for every edge on it.
function lineOf([from, to]: Edge): string {
    const way = to.clone().sub(from).normalize()
    const main = way.toArray().find((share) => Math.abs(share) > 1e-3) ?? 1
    way.multiplyScalar(Math.sign(main))
    const moment = new THREE.Vector3().crossVectors(from, way)
    return [...way.toArray(), ...moment.toArray()].map((value) => Math.round(value * 1000) + 0).join(' ')
}

// Joins the edges of one line that touch or cover each other.
function joined(edges: Edge[]): Edge[] {
    const [origin, end] = edges[0]
    const way = end.clone().sub(origin).normalize()
    const along = (place: THREE.Vector3): number => place.clone().sub(origin).dot(way)
    const spans = edges
        .map((edge) => edge.map(along).sort((a, b) => a - b))
        .sort((a, b) => a[0] - b[0])
        .reduce<number[][]>((made, [start, stop]) => {
            const last = made.at(-1)
            if (last && start <= last[1] + grain) {
                last[1] = Math.max(last[1], stop)
            } else {
                made.push([start, stop])
            }
            return made
        }, [])
    return spans.map(([start, stop]) => [
        origin.clone().addScaledVector(way, start),
        origin.clone().addScaledVector(way, stop),
    ])
}
