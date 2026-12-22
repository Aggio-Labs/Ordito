// Language/Slopes.ts - draws the walls of a project of Voice Building Modeling that go up to the slopes
// of a roof: each layer and each stud cut under them, with plates that follow the slope
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { frameWall, type Panel } from './Framing'
import { squareEnds, type Hole, type Slice } from './Geometry'
import { cutColourOf, finishOf, type Palette } from './Materials'
import type { Layer, Millimetres, ObjectType, WallTop } from './Model'
import { join, type Pieces, type Range } from './Shapes'

/** What a wall under slopes is drawn from. */
export interface UnderSlopes {
    type?: ObjectType
    slices: Slice[]
    holes: Hole[]
    tops: WallTop[]
    frame: THREE.Matrix4
    length: Millimetres
    /** How far its two ends move along for a step across. */
    corners: [number, number]
}

/** The height of a slope at a place along a wall and across it. */
type HeightAt = WallTop['heightAt']

/** A point of the face of a wall: how far along it, and how high, or the slope it follows. */
interface FacePoint {
    along: Millimetres
    up: Millimetres
    heightAt?: HeightAt
}

/** The points around a shape on the face of a wall, then around each of its holes. */
type Face = FacePoint[][]

/**
 * Adds the layers of a wall that goes up to slopes. The structure and what is inside it stop under
 * the slope, which rests on two plates; what covers the structure goes on past the ends of the
 * rafters, up to the sheathing of the roof, so that the insulation of the wall meets that of the
 * roof. Where the slope goes on past the wall, all stops under it. A wall that stands on slopes is cut
 * along them too.
 *
 * @param pieces - The pieces to add to.
 * @param palette - The materials of the project.
 * @param wall - The wall.
 */
export function addUnderSlopes(pieces: Pieces, palette: Palette, wall: UnderSlopes): void {
    const { type, slices, holes, tops, frame, length, corners } = wall
    const structure = slices.findIndex(({ layer }) => layer?.role === 'structure')

    for (const [index, { layer, across }] of slices.entries()) {
        const rise = (top: WallTop): Millimetres => (index < structure ? top.depth : 0)
        const add = (face: Face, ends: [number, number], part = layer, isEnclosed = false): void => {
            const faces = trianglesOf(face)
            if (faces.length === 0) {
                return
            }
            const [near, far] = across.map((at) =>
                face.map((ring) =>
                    ring.map(({ along, up, heightAt }) => {
                        const x = along + at * (along < 0.01 ? ends[0] : along > length - 0.01 ? ends[1] : 0)
                        const y = heightAt ? heightAt(x, at) : up
                        return new THREE.Vector3(x, y, at).divideScalar(1000).applyMatrix4(frame)
                    }),
                ),
            )
            const [look, colour] = finishOf(part)
            const material = palette.get(part?.material ?? type?.material, look, colour, cutColourOf(part))
            pieces.add(join(near, far, faces), material, part, isEnclosed)
        }

        const middle = (across[0] + across[1]) / 2
        if (!layer?.studs) {
            for (const run of runsOf(tops)) {
                const raised = run.map((top): WallTop => ({
                    ...top,
                    heightAt: (x, at) => top.heightAt(x, at) + rise(top),
                }))
                add(faceUnder(raised, holes, middle), corners)
            }
            continue
        }

        const { width, isFurring } = layer.studs
        const [start, end] = squareEnds(length, across, corners)
        const framed = tops.map((top): WallTop => {
            const [from, to] = top.along
            return { ...top, along: [from < 0.01 ? start : from, to > length - 0.01 ? end : to] }
        })
        for (const top of framed) {
            // The lower of the heights over the two faces of the layer.
            const line = (at: Millimetres): Millimetres =>
                Math.min(...across.map((face) => top.heightAt(at, face))) + rise(top)
            // The higher of the feet under them.
            const foot = (at: Millimetres): Millimetres =>
                top.footAt ? Math.max(...across.map((face) => top.footAt!(at, face))) : 0
            const [from, to] = top.along
            const [first, last] = [line(from), line(to)]
            const plate = width * Math.hypot(1, (last - first) / (to - from))
            const plates = isFurring ? 0 : 2 * plate
            // Framed higher than the slope, so that the plates laid level fall off with what is cut.
            const lowest = top.footAt ? Math.min(foot(from), foot(to)) - 2 * width : 0
            const face: Panel = { along: [start, end], up: [lowest, Math.max(first, last) + 2 * width] }
            const sole = top.footAt && !isFurring ? width * Math.hypot(1, (foot(to) - foot(from)) / (to - from)) : 0
            const { members, studs, between } = frameWall(face, holes, layer.studs)
            const cut = (panels: Panel[], part: Layer, isEnclosed = false): void =>
                panels.forEach((panel) => {
                    const under = cutUnder(cornersOf(panel, top.along), (at) => line(at) - plates)
                    add([top.footAt ? cutOver(under, (at) => foot(at) + sole) : under], [0, 0], part, isEnclosed)
                })
            cut(members, layer)
            cut(studs, layer, true)
            if (layer.between) {
                cut(between, layer.between, true)
            }
            const raked = [
                ...(isFurring ? [] : [0, plate].map((under) => [first - under, last - under, plate])),
                ...(sole > 0 ? [[foot(from) + sole, foot(to) + sole, sole]] : []),
            ]
            for (const [left, right, thick] of raked) {
                const piece = [
                    { along: from, up: left - thick },
                    { along: to, up: right - thick },
                    { along: to, up: right },
                    { along: from, up: left },
                ]
                // Where a slope runs into the other, the plates stop on the one below.
                add([top.footAt ? cutOver(piece, foot) : piece], [0, 0])
            }
        }
    }
}

/** The tops of a wall that follow each other without a gap. */
function runsOf(tops: WallTop[]): WallTop[][] {
    const runs: WallTop[][] = []
    for (const top of tops) {
        const run = runs[runs.length - 1]
        if (run && top.along[0] - run[run.length - 1].along[1] < 0.02) {
            run.push(top)
        } else {
            runs.push([top])
        }
    }
    return runs
}

/** The face of a wall under some slopes, in one piece: its holes, and the doors that cut its bottom. */
function faceUnder(run: WallTop[], holes: Hole[], middle: Millimetres): Face {
    const follow = (heightOf: (top: WallTop) => HeightAt): FacePoint[] =>
        run.flatMap((top) => {
            const heightAt = heightOf(top)
            return top.along.map((along): FacePoint => ({ along, up: heightAt(along, middle), heightAt }))
        })
    const [start, end] = [run[0].along[0], run[run.length - 1].along[1]]
    const inside = holes
        .map(({ along, up }): Panel => ({ along: [Math.max(start, along[0]), Math.min(end, along[1])], up }))
        .filter(({ along }) => along[1] > along[0])
    const doors = inside
        .filter(({ up }) => up[0] <= 0)
        .flatMap(({ along, up }): FacePoint[] => [
            { along: along[0], up: 0 },
            { along: along[0], up: up[1] },
            { along: along[1], up: up[1] },
            { along: along[1], up: 0 },
        ])
    const under = follow((top) => top.heightAt).reverse()
    const windows = inside
        .filter(({ up }) => up[0] > 0)
        .map(({ along, up }): FacePoint[] => [
            { along: along[0], up: up[0] },
            { along: along[0], up: up[1] },
            { along: along[1], up: up[1] },
            { along: along[1], up: up[0] },
        ])
    const stands = run.some((top) => top.footAt)
    const foot = stands
        ? follow((top) => top.footAt ?? (() => 0))
        : [{ along: start, up: 0 }, ...doors, { along: end, up: 0 }]
    return [[...foot, ...under], ...windows]
}

/** The triangles that fill a shape with holes, all turning anticlockwise. */
function trianglesOf(face: Face): number[][] {
    if (face[0].length < 3) {
        return []
    }
    const [outline, ...holes] = face.map((ring) => ring.map(({ along, up }) => new THREE.Vector2(along, up)))
    const points = [outline, ...holes].flat()
    return THREE.ShapeUtils.triangulateShape(outline, holes).map(([a, b, c]) =>
        THREE.ShapeUtils.area([points[a], points[b], points[c]]) < 0 ? [a, c, b] : [a, b, c],
    )
}

/** The corners of the part of a panel between two places along the wall. */
function cornersOf(panel: Panel, along: Range): FacePoint[] {
    const [start, end] = [Math.max(panel.along[0], along[0]), Math.min(panel.along[1], along[1])]
    const [bottom, top] = panel.up
    return end - start < 0.01
        ? []
        : [
              { along: start, up: bottom },
              { along: end, up: bottom },
              { along: end, up: top },
              { along: start, up: top },
          ]
}

/** What is left of a convex shape under a line. */
function cutUnder(shape: FacePoint[], line: (at: Millimetres) => Millimetres): FacePoint[] {
    return cut(shape, ({ along, up }) => line(along) - up)
}

/** What is left of a convex shape over a line. */
function cutOver(shape: FacePoint[], line: (at: Millimetres) => Millimetres): FacePoint[] {
    return cut(shape, ({ along, up }) => up - line(along))
}

/** The points around the part of a convex shape on the side of a straight line where a measure from it is positive. */
function cut(shape: FacePoint[], from: (point: FacePoint) => number): FacePoint[] {
    return shape.flatMap((corner, index): FacePoint[] => {
        const next = shape[(index + 1) % shape.length]
        const [here, there] = [from(corner), from(next)]
        const kept = here >= 0 ? [corner] : []
        if (here >= 0 === there >= 0) {
            return kept
        }
        const part = here / (here - there)
        const between = (a: Millimetres, b: Millimetres): Millimetres => a + (b - a) * part
        return [...kept, { along: between(corner.along, next.along), up: between(corner.up, next.up) }]
    })
}
