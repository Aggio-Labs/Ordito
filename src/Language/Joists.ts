// Language/Joists.ts - works out the joists of a slab of Voice Building Modeling, the framing of its
// holes, and what fills the room between them
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Point, Studs } from './Model'
import { isInside, type Range } from './Shapes'

/** A rectangle of the plan: its ends along the joists, and across them. */
export interface Strip {
    along: Range
    across: Range
}

/** The parts of a framed slab. */
export interface Joists {
    joists: Strip[]
    between: Strip[]
}

/**
 * Lays the joists of a slab as a carpenter does: one at each edge, one at each step between them,
 * and around each hole two joists on each side and two headers at each end. The outline is read
 * across the middle of each joist, so its sides are best along the joists or square to them.
 *
 * With a rim, the joists stop against one that runs across their ends, along each side of the outline
 * square to them, and one more lies along each other side. Furring only stops at the holes.
 *
 * @param outline - The points around the slab, x along the joists and y across them.
 * @param holes - Those around its holes, which are framed as rectangles.
 * @param studs - The thickness of the joists and their step.
 */
export function layJoists(outline: Point[], holes: Point[][], { width, spacing, isFurring, rim = 0 }: Studs): Joists {
    const edges = spanOf(outline.map((point) => point.y))
    const double = isFurring ? 0 : 2 * width
    /** The room each hole takes with its headers, and the doubled joists beside it. */
    const framed = holes.map((hole) => {
        const [along, across] = [spanOf(hole.map((point) => point.x)), spanOf(hole.map((point) => point.y))]
        return { hole: { along, across }, along: [along[0] - double, along[1] + double] as Range }
    })
    const beside = framed.flatMap(({ hole: { across } }): Range[] => [
        [across[0] - double, across[0]],
        [across[1], across[1] + double],
    ])
    const held = beside.filter((range) => !isFurring && range[0] >= edges[0] && range[1] <= edges[1])

    const laid: Range[] = [[edges[0], edges[0] + width], [edges[1] - width, edges[1]], ...held]
    const isTaken = (joist: Range): boolean => laid.some((other) => other[0] < joist[1] && other[1] > joist[0])
    const sides = rim > 0 ? sidesOf(outline, rim, width) : { rims: [], joists: [] }
    for (const joist of sides.joists) {
        if (!isTaken(joist)) {
            laid.push(joist)
        }
    }
    for (let at = edges[0] + spacing; at < edges[1] - width; at += spacing) {
        const joist: Range = [at - width / 2, at + width / 2]
        if (!isTaken(joist)) {
            laid.push(joist)
        }
    }
    laid.sort((a, b) => a[0] - b[0])

    /** What is left of a strip in the outline, away from the holes it crosses. */
    const cut = (across: Range): Strip[] => {
        const middle = (across[0] + across[1]) / 2
        const taken = framed.filter(({ hole }) => hole.across[0] < middle && hole.across[1] > middle)
        return crossings(outline, middle).flatMap((edge) => {
            const whole: Range = [edge[0] + rim, edge[1] - rim]
            let start = whole[0]
            const strips: Strip[] = []
            for (const { along } of taken.sort((a, b) => a.along[0] - b.along[0])) {
                strips.push({ along: [start, Math.min(along[0], whole[1])], across })
                start = Math.max(start, along[1])
            }
            strips.push({ along: [start, whole[1]], across })
            return strips.filter((strip) => strip.along[1] - strip.along[0] > 0.01)
        })
    }
    const headers = (isFurring ? [] : framed).flatMap(({ hole: { along, across } }) =>
        (
            [
                [along[0] - double, along[0]],
                [along[1], along[1] + double],
            ] as Range[]
        ).flatMap((ends) =>
            crossings(outline, (across[0] + across[1]) / 2)
                .filter((whole) => ends[0] >= whole[0] && ends[1] <= whole[1])
                .map((): Strip => ({ along: ends, across })),
        ),
    )
    const between: Strip[] = []
    let reached = edges[0]
    for (const joist of laid) {
        if (joist[0] - reached > 0.01) {
            between.push(...cut([reached, joist[0]]))
        }
        reached = Math.max(reached, joist[1])
    }
    return { joists: [...laid.flatMap(cut), ...headers, ...sides.rims], between }
}

/**
 * What closes the sides of an outline: the rim along those square to the joists, and the place of a
 * joist along the others, all inside it.
 */
function sidesOf(outline: Point[], rim: number, width: number): { rims: Strip[]; joists: Range[] } {
    const [rims, joists]: [Strip[], Range[]] = [[], []]
    for (const [index, a] of outline.entries()) {
        const b = outline[(index + 1) % outline.length]
        const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        if (Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) > 1) {
            const isStart = isInside({ x: middle.x + 1, y: middle.y }, outline)
            rims.push({ along: isStart ? [a.x, a.x + rim] : [a.x - rim, a.x], across: spanOf([a.y, b.y]) })
        } else if (Math.abs(a.y - b.y) < 1 && Math.abs(a.x - b.x) > 1) {
            const isLow = isInside({ x: middle.x, y: middle.y + 1 }, outline)
            joists.push(isLow ? [a.y, a.y + width] : [a.y - width, a.y])
        }
    }
    return { rims, joists }
}

/** The lowest and the highest of some values. */
function spanOf(values: number[]): Range {
    return [Math.min(...values), Math.max(...values)]
}

/** Where a line across the joists' step meets an outline: the ranges inside it, along the joists. */
function crossings(outline: Point[], y: number): Range[] {
    const xs = outline
        .flatMap((a, index) => {
            const b = outline[(index + 1) % outline.length]
            return a.y > y !== b.y > y ? [a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)] : []
        })
        .sort((a, b) => a - b)
    return xs.flatMap((x, index): Range[] => (index % 2 === 0 ? [[x, xs[index + 1]]] : []))
}
