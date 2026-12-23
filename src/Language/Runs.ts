// Language/Runs.ts - draws what is laid along a path in a project of Voice Building Modeling: the
// footings, the plates, the flashings and the anchors of its joints, its pipes, its ducts and its cables,
// the curbs and the markings of its street
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { Millimetres, ObjectType, Point, RunKind } from './Model'
import { box, frameOf, sweep, toScene, type Pieces, type Range } from './Shapes'

/** A point of a run, and its elevation. */
export interface RunPoint extends Point {
    z: Millimetres
}

/** How far the first and the last anchor of a line are from its ends. */
const anchorMargin = 300

/** How high the paint of a marking stands, so that it is seen over what it is laid on. */
const paintThickness = 4

/**
 * Adds a run to pieces.
 *
 * @param pieces - The pieces to add to.
 * @param kind - The kind of the run.
 * @param type - Its type, which gives its section.
 * @param points - The points of its path; only the pipes, the ducts and the cables change height.
 * @param across - Its two faces across the path, its right first towards the positive.
 * @param every - The step between its pieces, for the anchors and the strokes of a marking.
 * @param material - What it is made of.
 */
export function addRun(
    pieces: Pieces,
    kind: RunKind,
    type: ObjectType,
    points: RunPoint[],
    across: Range,
    every: Millimetres,
    material: THREE.Material,
): void {
    const [width, height] = [type.width ?? 0, type.height ?? 0]
    const base = points[0].z
    switch (kind) {
        case 'footing':
        case 'plate':
            pieces.add(sweep(points, rectangle(across, [0, height]), base), material)
            break
        case 'curb':
            pieces.add(sweep(points, curbProfile(across, height), base), material)
            break
        case 'marking':
            addMarking(pieces, points, [width, height], every, base, material)
            break
        case 'flashing': {
            // An upright leg on the path, and one that goes out under it, to the right.
            const sheet = type.thickness ?? 1
            const profile: [number, number][] = [
                [0, 0],
                [width, 0],
                [width, sheet],
                [sheet, sheet],
                [sheet, height],
                [0, height],
            ]
            pieces.add(sweep(points, profile, base), material)
            break
        }
        case 'anchor':
            eachSpan(points, (from, to, length) => {
                const room = length - 2 * anchorMargin
                const count = room > 0 ? Math.ceil(room / Math.max(every, 50)) : 0
                const frame = frameOf(from, to, base)
                for (let index = 0; index <= count; index++) {
                    const at = count > 0 ? anchorMargin + (index / count) * room : length / 2
                    addBolt(pieces, frame, at, [width, height], material)
                }
            })
            break
        default:
            addNetwork(pieces, type, points, material)
    }
}

/** An anchor bolt that stands on its frame, with its washer and its nut near its top. */
function addBolt(
    pieces: Pieces,
    frame: THREE.Matrix4,
    at: Millimetres,
    [diameter, length]: [Millimetres, Millimetres],
    material: THREE.Material,
): void {
    const shank = new THREE.CylinderGeometry(diameter / 2000, diameter / 2000, length / 1000, 10)
    pieces.add(shank.translate(at / 1000, length / 2000, 0).applyMatrix4(frame), material)
    const washer = length - 2 * diameter
    pieces.add(box(frame, [at - 25, at + 25], [-25, 25], [washer - 5, washer]), material)
    const nut = new THREE.CylinderGeometry(diameter / 1000, diameter / 1000, (diameter * 0.8) / 1000, 6)
    pieces.add(nut.translate(at / 1000, (washer + diameter * 0.4) / 1000, 0).applyMatrix4(frame), material)
}

/** A pipe, a duct or a cable: a straight piece from each point to the next, and an elbow at each turn. */
function addNetwork(pieces: Pieces, type: ObjectType, points: RunPoint[], material: THREE.Material): void {
    const places = points.map(({ x, y, z }) => toScene(x, y, z))
    const radius = (type.round ?? 0) / 2000
    const upwards = new THREE.Vector3(0, 1, 0)
    /** Across the last piece that was not upright: an upright duct keeps the way it was turned. */
    let side = new THREE.Vector3(0, 0, 1)
    for (let index = 0; index < places.length - 1; index++) {
        const [from, to] = [places[index], places[index + 1]]
        const way = to.clone().sub(from)
        const length = way.length()
        if (length < 0.001) {
            continue
        }
        way.normalize()
        if (radius > 0) {
            // A building has thousands of elbows of pipe and cable: the thinner, the fewer their faces.
            const [around, along] =
                radius < 0.014 ? [6, 3] : radius < 0.02 ? [8, 4] : radius < 0.06 ? [12, 6] : [20, 10]
            const pipe = new THREE.CylinderGeometry(radius, radius, length, around)
            pipe.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(upwards, way))
            pipe.translate(...from.clone().add(to).multiplyScalar(0.5).toArray())
            pieces.add(pipe, material)
            if (index > 0) {
                const elbow = new THREE.SphereGeometry(radius, Math.min(around, 16), along)
                pieces.add(elbow.translate(...from.toArray()), material)
            }
            continue
        }
        if (Math.abs(way.y) < 0.99) {
            side = new THREE.Vector3().crossVectors(way, upwards).normalize()
        }
        const [width, height] = [type.width ?? 200, type.height ?? 200]
        const frame = new THREE.Matrix4()
            .makeBasis(way, new THREE.Vector3().crossVectors(side, way), side)
            .setPosition(from)
        // Each piece goes on past a turn by half its width, which closes the corner.
        const along: Range = [index > 0 ? -width / 2 : 0, length * 1000 + (index < places.length - 2 ? width / 2 : 0)]
        pieces.add(box(frame, along, [-width / 2, width / 2], [-height / 2, height / 2]), material)
    }
}

/** The section of a curb: its two upper edges are blunt, so no wheel or ice breaks them. */
function curbProfile([inner, outer]: Range, height: Millimetres): [number, number][] {
    const edge = Math.min(20, (outer - inner) / 4, height / 4)
    return [
        [inner, 0],
        [outer, 0],
        [outer, height - edge],
        [outer - edge, height],
        [inner + edge, height],
        [inner, height - edge],
    ]
}

/**
 * Paint on the ground: one line along the path, or, with a step, strokes laid at that step from its
 * start: as long along the path and across it as its type says.
 */
function addMarking(
    pieces: Pieces,
    points: RunPoint[],
    [along, across]: [Millimetres, Millimetres],
    every: Millimetres,
    base: Millimetres,
    material: THREE.Material,
): void {
    const up: Range = [0, paintThickness]
    if (every <= 0) {
        pieces.add(sweep(points, rectangle([-along / 2, along / 2], up), base), material)
        return
    }
    eachSpan(points, (from, to, length) => {
        const frame = frameOf(from, to, base)
        for (let index = 0; index <= Math.floor(length / every + 0.01); index++) {
            const at = index * every
            pieces.add(box(frame, [at - along / 2, at + along / 2], [-across / 2, across / 2], up), material)
        }
    })
}

/** The points around a rectangle. */
function rectangle(across: Range, up: Range): [number, number][] {
    return [
        [across[0], up[0]],
        [across[1], up[0]],
        [across[1], up[1]],
        [across[0], up[1]],
    ]
}

/** Calls a function for each straight part of a path. */
function eachSpan(points: Point[], call: (from: Point, to: Point, length: Millimetres) => void): void {
    for (let index = 0; index < points.length - 1; index++) {
        const [from, to] = [points[index], points[index + 1]]
        const length = Math.hypot(to.x - from.x, to.y - from.y)
        if (length > 1) {
            call(from, to, length)
        }
    }
}
