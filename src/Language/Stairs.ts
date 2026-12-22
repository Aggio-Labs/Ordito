// Language/Stairs.ts - draws the straight stairs of Voice Building Modeling, with their guards and
// their handrails
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { Palette } from './Materials'
import type { Millimetres, ObjectType, PlacedObject, Point } from './Model'
import { box, frameOf, join, type Pieces, type Range } from './Shapes'

/** How deep the boards that hold a stair are: those of a 2x12. */
const stringerDepth = 286

/** The board that closes the front of a step. */
const riserThickness = 16

/** How far a tread goes past the riser under it. */
const nosing = 25

/** The height of a guard whose type says none, which can also be held: the one of the Code for a flight. */
const usualGuard = 920

/** The height of a handrail above the noses of the steps, which the Code wants from 865 to 965. */
const handrailHeight = 920

/** The highest guard whose top one can hold as a handrail. */
const highestHandrail = 965

/** The side of a handrail, of the top of a guard and of its posts. */
const railSide = 40

/** The side of a baluster, and the space two of them leave, less than the 100 mm of the Code. */
const balusterSide = 14
const balusterGap = 95

/** The most two posts of a guard, or two brackets of a handrail, are apart. */
const postSpacing = 1500

/** The space between a handrail and what holds it. */
const handrailGap = 50

/** A point of the side of a stair: how far along it, and how high above its foot. */
type SidePoint = [along: Millimetres, up: Millimetres]

/** What the parts of a stair share: its steps, and the frame they are in. */
interface Flight {
    frame: THREE.Matrix4
    steps: number
    run: Millimetres
    rise: Millimetres
    /** Where the last riser stands. */
    end: Millimetres
    /** The height of the line of the noses at a distance along. */
    over: (along: Millimetres) => Millimetres
}

/**
 * Draws a straight stair that climbs from the first point to the second, the edge of the floor it
 * goes to. On stringers, its last step is that floor, which its last riser touches; hung, its steps
 * are held by rods from above; or else it is full down to its foot, its last step level with the floor.
 *
 * @param palette - The materials of the project.
 * @param pieces - The pieces the stair is added to.
 * @param type - Its type.
 * @param object - The stair, for its number of steps, its guards and its handrails.
 * @param path - Its foot and its top, in plan.
 * @param up - The elevations of both.
 */
export function addStair(
    palette: Palette,
    pieces: Pieces,
    type: ObjectType,
    object: PlacedObject,
    [from, to]: [Point, Point],
    up: Range,
): void {
    const steps = object.steps ?? 1
    const width = type.width ?? 900
    const length = Math.hypot(to.x - from.x, to.y - from.y)
    const run = length / (type.stringers ? Math.max(1, steps - 1) : steps)
    const rise = (up[1] - up[0]) / steps
    const flight: Flight = {
        frame: frameOf(from, to, up[0]),
        steps,
        run,
        rise,
        end: (steps - 1) * run,
        over: (along) => (along * rise) / run + rise,
    }
    const across: Range = [-width / 2, width / 2]
    if (type.stringers) {
        addStepsOnStringers(palette, pieces, type, flight, across, type.stringers)
    } else {
        addFullSteps(palette, pieces, type, flight, across, up[1] - up[0])
    }
    const metal = palette.get(type.guardMaterial ?? type.second, 'metal', 0x4a4a4a)
    // The boards on each side of the steps carry the guards; or else they stand on the steps.
    const beside = type.stringers && !type.cutStringers ? type.stringers : 0
    for (const { kind, side } of object.railings) {
        // Across the frame goes to the right of a person going up.
        for (const towards of side === 'both' ? [-1, 1] : [side === 'left' ? -1 : 1]) {
            const edge = towards * (width / 2)
            if (kind === 'guard') {
                const line = edge + towards * (beside ? beside / 2 : -railSide / 2)
                addGuard(pieces, metal, flight, line, towards, type.guard ?? usualGuard, beside > 0)
            } else {
                addHandrail(pieces, metal, flight, edge + towards * beside, towards)
            }
        }
    }
}

// The treads and the risers of a stair, and the two boards that hold them.
function addStepsOnStringers(
    palette: Palette,
    pieces: Pieces,
    type: ObjectType,
    flight: Flight,
    across: Range,
    board: Millimetres,
): void {
    const { frame, steps, run, rise, end, over } = flight
    const thickness = type.thickness ?? 60
    const material = palette.get(type.material, 'concrete', 0xd9c9a8)
    const boards = palette.get(type.second, 'metal', 0x7f2a1f)
    // The front of a step: the last one stops at the edge of the floor.
    const front = (step: number): Range => {
        const start = step === steps - 1 ? end - riserThickness : step * run
        return [start, start + riserThickness]
    }
    // Each board is as deep as a 2x12, under the line of the noses; it is cut level at its foot.
    const deep = stringerDepth * Math.hypot(1, rise / run)
    const under: SidePoint[] = [
        [end, over(end) - deep],
        [Math.max(0, ((deep - rise) * run) / rise), Math.max(0, over(0) - deep)],
    ]
    if (over(0) < deep) {
        under.push([0, 0])
    }
    const top: SidePoint[] = type.cutStringers
        ? Array.from({ length: steps - 1 }, (_, step): SidePoint[] => {
              const height = (step + 1) * rise - thickness
              return [
                  [front(step)[1], height],
                  [step === steps - 2 ? end : front(step + 1)[1], height],
              ]
          }).flat()
        : [
              [0, over(0)],
              [end, over(end)],
          ]
    if (type.cutStringers) {
        under[under.length - 1][0] = riserThickness
    }
    const outside = type.cutStringers ? 0 : board
    for (const side of [across[0] - outside, across[1] + outside - board]) {
        pieces.add(plate(frame, [...top, ...under], [side, side + board]), boards)
    }
    for (let step = 0; step < steps; step++) {
        const height = (step + 1) * rise
        const isLast = step === steps - 1
        if (!isLast) {
            const back = step === steps - 2 ? end - riserThickness : (step + 1) * run
            pieces.add(box(frame, [step * run - nosing, back], across, [height - thickness, height]), material)
        }
        pieces.add(box(frame, front(step), across, [step * rise, height - (isLast ? 0 : thickness)]), material)
    }
}

// The steps of a stair that is full down to its foot, or hung by rods.
function addFullSteps(
    palette: Palette,
    pieces: Pieces,
    type: ObjectType,
    { frame, steps, run, rise }: Flight,
    across: Range,
    height: Millimetres,
): void {
    const material = palette.get(type.material, 'concrete', 0xd9c9a8)
    const rods = palette.get(type.second, 'metal', 0x7f2a1f)
    for (let step = 0; step < steps; step++) {
        const top = (step + 1) * rise
        const start = step * run
        const bottom = type.hanging ? top - (type.thickness ?? 60) : 0
        pieces.add(box(frame, [start, start + run + (type.hanging ? 40 : 0)], across, [bottom, top]), material)
        if (type.hanging && step % 2 === 0) {
            for (const side of [across[0] + 30, across[1] - 30]) {
                const rod: Range = [start + run / 2 - 10, start + run / 2 + 10]
                pieces.add(box(frame, rod, [side - 10, side + 10], [top, height]), rods)
            }
        }
    }
}

// A guard along a side of a stair: its top, its posts, and the balusters between them. One too high
// to be held has a handrail on its inner face.
function addGuard(
    pieces: Pieces,
    material: THREE.Material,
    flight: Flight,
    line: Millimetres,
    towards: number,
    height: Millimetres,
    isOnStringer: boolean,
): void {
    const { frame, run, rise, end, over, steps } = flight
    // What is under a place of the guard: the board, or the step.
    const foot = (along: Millimetres): Millimetres =>
        isOnStringer ? over(along) : Math.min(steps, Math.floor(along / run + 1e-6) + 1) * rise
    const upright = (at: Millimetres, side: Millimetres): void => {
        const along: Range = [at - side / 2, at + side / 2]
        const bottom = Math.min(foot(along[0]), foot(at))
        const top = over(at) + height - railSide
        pieces.add(box(frame, along, [line - side / 2, line + side / 2], [bottom, top]), material)
    }
    addRail(pieces, material, flight, line, height)
    const [first, last] = [railSide / 2, end - railSide / 2]
    const spans = Math.max(1, Math.ceil((last - first) / postSpacing))
    const span = (last - first) / spans
    const balusters = Math.ceil((span - railSide) / (balusterGap + balusterSide))
    for (let post = 0; post <= spans; post++) {
        upright(first + post * span, railSide)
        for (let baluster = 1; post < spans && baluster < balusters; baluster++) {
            upright(first + (post + baluster / balusters) * span, balusterSide)
        }
    }
    if (height > highestHandrail) {
        addHandrail(pieces, material, flight, line - (towards * railSide) / 2, towards)
    }
}

// A handrail held by brackets to a wall or to a guard, whose face is at a place across the stair.
function addHandrail(
    pieces: Pieces,
    material: THREE.Material,
    flight: Flight,
    face: Millimetres,
    towards: number,
): void {
    const { frame, end, over } = flight
    const line = face - towards * (handrailGap + railSide / 2)
    addRail(pieces, material, flight, line, handrailHeight)
    const spans = Math.max(1, Math.ceil(end / postSpacing))
    for (let bracket = 0; bracket <= spans; bracket++) {
        const at = railSide + (bracket / spans) * (end - 2 * railSide)
        const up = over(at) + handrailHeight - railSide
        const across: Range = towards > 0 ? [line, face] : [face, line]
        pieces.add(box(frame, [at - 8, at + 8], across, [up - 16, up]), material)
    }
}

// A rail that follows the noses of the steps, its top at a height above them.
function addRail(
    pieces: Pieces,
    material: THREE.Material,
    { frame, end, over }: Flight,
    line: Millimetres,
    height: Millimetres,
): void {
    const ends: SidePoint[] = [
        [0, over(0) + height],
        [end, over(end) + height],
        [end, over(end) + height - railSide],
        [0, over(0) + height - railSide],
    ]
    pieces.add(plate(frame, ends, [line - railSide / 2, line + railSide / 2]), material)
}

// A flat piece seen from the side of a stair, between two places across it.
function plate(frame: THREE.Matrix4, outline: SidePoint[], across: Range): THREE.BufferGeometry {
    const flat = outline.map(([along, up]) => new THREE.Vector2(along, up))
    if (THREE.ShapeUtils.isClockWise(flat)) {
        flat.reverse()
    }
    const [near, far] = across.map((side) =>
        flat.map(({ x, y }) => new THREE.Vector3(x / 1000, y / 1000, side / 1000).applyMatrix4(frame)),
    )
    const faces = THREE.ShapeUtils.triangulateShape(flat, []).map(([a, b, c]) =>
        THREE.ShapeUtils.area([flat[a], flat[b], flat[c]]) < 0 ? [a, c, b] : [a, b, c],
    )
    return join([near], [far], faces)
}
