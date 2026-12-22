// Language/Framing.ts - cuts a wall of Voice Building Modeling around its openings, and works out the
// studs, the plates and the lintels of a framed layer, with what fills the room between them
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Millimetres, Studs } from './Model'
import type { Range } from './Shapes'

/** A rectangle of the face of a wall: its ends along the wall, and its bottom and top. */
export interface Panel {
    along: Range
    up: Range
}

/** The hole of an opening, with the height of its lintel when the text gives it, and whether its studs are doubled. */
export interface FramedHole extends Panel {
    lintel?: Millimetres
    doubled?: boolean
}

/** The parts of a framed layer. */
export interface Framing {
    /** The plates, the sills, the lintels and the studs that hold them. */
    members: Panel[]
    /** The studs of the step, which nothing shows as long as the layers around them are. */
    studs: Panel[]
    /** The room between them. */
    between: Panel[]
}

/**
 * Cuts the face of a wall in rectangles around what is taken out of it, side by side, with none
 * over another.
 *
 * @param face - The whole face.
 * @param taken - What is taken out of it.
 */
export function cutAround(face: Panel, taken: Panel[]): Panel[] {
    const inside = (at: Millimetres): boolean => at > face.along[0] && at < face.along[1]
    const ends = [...face.along, ...taken.flatMap((panel) => panel.along).filter(inside)].sort((a, b) => a - b)
    const panels: Panel[] = []
    /** The rectangles that end where the next strip starts, which may go on in it. */
    let open: Panel[] = []
    for (let index = 0; index < ends.length - 1; index++) {
        const strip: Range = [ends[index], ends[index + 1]]
        if (strip[1] - strip[0] < 0.01) {
            continue
        }
        const middle = (strip[0] + strip[1]) / 2
        const across = taken
            .filter((panel) => panel.along[0] < middle && panel.along[1] > middle)
            .sort((a, b) => a.up[0] - b.up[0])
        const next: Panel[] = []
        const keep = (bottom: Millimetres, top: Millimetres): void => {
            if (top - bottom < 0.01) {
                return
            }
            const same = open.find((panel) => panel.up[0] === bottom && panel.up[1] === top)
            if (same) {
                same.along[1] = strip[1]
                next.push(same)
            } else {
                const panel: Panel = { along: [...strip], up: [bottom, top] }
                panels.push(panel)
                next.push(panel)
            }
        }
        let bottom = face.up[0]
        for (const panel of across) {
            keep(bottom, Math.min(panel.up[0], face.up[1]))
            bottom = Math.max(bottom, panel.up[1])
        }
        keep(bottom, face.up[1])
        open = next
    }
    return panels
}

/**
 * Works out a framed layer, as a carpenter lays it out: a plate at the bottom and two at the top, a
 * stud at each step from the start of the wall and one at its end, and around each opening a stud
 * on each side, a lintel, and a sill under a window. The lintel is one piece, as high as the text
 * says, or as a stud is thick when it does not. Where the studs are doubled, the one against the
 * opening stops under the lintel, which rests on it, and the other goes up beside them. Furring is only
 * its strips: the air goes up between them.
 *
 * @param face - The whole face of the layer.
 * @param holes - The holes of the openings.
 * @param studs - The thickness of the studs and their step.
 */
export function frameWall(face: Panel, holes: FramedHole[], studs: Studs): Framing {
    const { width, isFurring } = studs
    const [start, end] = face.along
    const [bottom, top] = face.up
    const free = isFurring ? [bottom, top] : [bottom + width, top - 2 * width]

    /** The ends of a lintel, which rests on the studs against the opening when they are doubled. */
    const lintelOf = ({ along, doubled }: FramedHole): Range =>
        doubled && !isFurring ? [along[0] - width, along[1] + width] : [...along]

    // The studs that hold something come first; a stud of the step gives way to them.
    const upright: Range[] = [
        [start, start + width],
        [end - width, end],
        ...holes.flatMap((hole): Range[] => {
            const [left, right] = lintelOf(hole)
            return [
                [left - width, left],
                [right, right + width],
            ]
        }),
    ]
    const carrying: Panel[] = holes
        .filter((hole) => hole.doubled && !isFurring)
        .flatMap(({ along, up }): Panel[] => [
            { along: [along[0] - width, along[0]], up: [free[0], up[1]] },
            { along: [along[1], along[1] + width], up: [free[0], up[1]] },
        ])
    const kept = [...upright, ...carrying.map((stud) => stud.along)]
    const steps: Range[] = []
    for (let at = start + studs.spacing; at < end - width; at += studs.spacing) {
        const stud: Range = [at - width / 2, at + width / 2]
        if (!kept.some((other) => other[0] < stud[1] && other[1] > stud[0])) {
            steps.push(stud)
        }
    }

    const plates: Panel[] = [
        { along: [start, end], up: [bottom, bottom + width] },
        { along: [start, end], up: [top - 2 * width, top - width] },
        { along: [start, end], up: [top - width, top] },
    ]
    const around: Panel[] = holes.flatMap((hole) => {
        const { along, up, lintel = width } = hole
        return [
            { along: lintelOf(hole), up: [up[1], Math.min(up[1] + lintel, free[1])] as Range },
            ...(up[0] - width > free[0] ? [{ along: [...along] as Range, up: [up[0] - width, up[0]] as Range }] : []),
        ]
    })
    const standing = (along: Range): Panel => ({ along, up: [free[0], free[1]] })

    // Each piece is cut where another one, laid before it, already is: nothing is drawn twice.
    const members: Panel[] = []
    const stepped: Panel[] = []
    const lay = (piece: Panel, laid: Panel[]): void => {
        const held: Panel = {
            along: [Math.max(start, piece.along[0]), Math.min(end, piece.along[1])],
            up: [Math.max(bottom, piece.up[0]), Math.min(top, piece.up[1])],
        }
        if (held.along[1] - held.along[0] > 0.01 && held.up[1] - held.up[0] > 0.01) {
            laid.push(...cutAround(held, [...holes, ...members, ...stepped]))
        }
    }
    const pieces = [...(isFurring ? [] : [...plates, ...around, ...carrying]), ...upright.map(standing)]
    pieces.forEach((piece) => lay(piece, members))
    steps.map(standing).forEach((piece) => lay(piece, stepped))
    return { members, studs: stepped, between: cutAround(face, [...holes, ...members, ...stepped]) }
}
