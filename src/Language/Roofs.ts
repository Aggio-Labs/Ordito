// Language/Roofs.ts - draws the roofs of a project of Voice Building Modeling: their slopes, layer by
// layer, the trusses that hold them, and the walls that close their two ends
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { Item } from './Geometry'
import { cutColourOf, finishOf, type Palette } from './Materials'
import { depthToStructure, pointOf, type Layer, type Millimetres, type Project, type Roof } from './Model'
import { Pieces, push, toScene, type Range } from './Shapes'

/** The material of a roof that has no type, made once. */
const plainRoof = new THREE.MeshStandardMaterial({ color: 0x6b4f43, roughness: 0.8 })

/** A point across the roof, and its height. */
type Profile = [cross: Millimetres, height: Millimetres][]

/**
 * A roof with two slopes over the walls it names, its ridge halfway between them. One without a
 * type is a solid whose top meets the exterior faces of the walls at its level. One with a type
 * stands on trusses, whose foot is at its level, and its layers are laid on them.
 *
 * @param project - The project.
 * @param palette - Its materials.
 * @param roof - The roof.
 */
export function buildRoof(project: Project, palette: Palette, roof: Roof): THREE.Object3D | undefined {
    const level = project.levels.find((candidate) => candidate.name === roof.level)
    const from = project.grids.find((grid) => grid.name === roof.ridgeFrom)
    const to = project.grids.find((grid) => grid.name === roof.ridgeTo)
    if (!level || !from || !to) {
        return undefined
    }

    // The outline of the walls under the roof: the box of their ends.
    const walls = project.walls.filter((wall) => roof.walls.includes(wall.name))
    const points = walls.flatMap((wall) => [pointOf(project, wall.from), pointOf(project, wall.to)])
    const known = points.filter((point) => point !== undefined)
    if (known.length === 0) {
        return undefined
    }
    const xs = known.map((point) => point.x)
    const ys = known.map((point) => point.y)
    // A ridge from one x grid to another runs east-west, from one y grid to another north-south.
    const alongX = from.axis === 'x'
    const inset = depthToStructure(project.types.find(({ name }) => name === walls[0].type))
    // Walls set by their structure go past their axis by what covers it.
    const past = walls[0].justify === 'structure' ? inset : 0
    const [ends, sides] = (alongX ? [xs, ys] : [ys, xs]).map((all): Range => [
        Math.min(...all) - past,
        Math.max(...all) + past,
    ])
    const middle = (sides[0] + sides[1]) / 2
    const run = middle - sides[0] + roof.overhang

    // A point of the roof by its place along the ridge, across it, and its height.
    const at = (along: number, cross: number, height: number): THREE.Vector3 =>
        alongX ? toScene(along, cross, height) : toScene(cross, along, height)
    const pieces = new Pieces()
    const add = (along: Range, profile: Profile, material: THREE.Material, layer?: Layer, isEnclosed = false): void => {
        const by = at(along[1], 0, 0).sub(at(along[0], 0, 0))
        const shape = profile.map(([cross, height]) => at(along[0], cross, height))
        pieces.add(push(shape, by), material, layer, isEnclosed)
    }
    /** The height, at a place across, of a line that has a height at the face of the walls. */
    const slope = (cross: Millimetres, atWalls: Millimetres): Millimetres =>
        level.elevation + atWalls + (middle - sides[0] - Math.abs(cross - middle)) * roof.pitch
    /** How much higher a slope is than its thickness, measured upright. */
    const upright = Math.hypot(1, roof.pitch)
    const eaves: Range = [ends[0] - roof.overhang, ends[1] + roof.overhang]

    const type = project.types.find(({ kind, name }) => kind === 'roof' && name === roof.type)
    const laid = type?.layers.filter((layer) => !layer.studs) ?? []
    const heel = type?.heel ?? 0
    let under = heel
    const slopes: { layer?: Layer; up: Range }[] = [...laid].reverse().map((layer) => {
        const up: Range = [under, under + layer.thickness * upright]
        under = up[1]
        return { layer, up }
    })
    if (slopes.length === 0) {
        slopes.push({ up: [-roof.thickness * upright, 0] })
    }
    for (const { layer, up } of slopes) {
        const [look, colour] = finishOf(layer)
        const material = layer ? palette.get(layer.material, look, colour, cutColourOf(layer)) : plainRoof
        for (const edge of [middle - run, middle + run]) {
            const profile: Profile = [
                [middle, slope(middle, up[1])],
                [edge, slope(edge, up[1])],
                [edge, slope(edge, up[0])],
                [middle, slope(middle, up[0])],
            ]
            add(eaves, profile, material, layer)
        }
    }

    const gable = project.types.find(({ kind, name }) => kind === 'wall' && name === roof.gables)
    const inside: Range = [...ends]
    for (const layer of gable?.layers ?? []) {
        const [look, colour] = finishOf(layer)
        const material = palette.get(layer.material, look, colour, cutColourOf(layer))
        const profile: Profile = [
            [sides[0], level.elevation],
            [sides[1], level.elevation],
            [sides[1], slope(sides[1], slopes[0].up[0])],
            [middle, slope(middle, slopes[0].up[0])],
            [sides[0], slope(sides[0], slopes[0].up[0])],
        ]
        add([inside[0], inside[0] + layer.thickness], profile, material, layer)
        add([inside[1] - layer.thickness, inside[1]], profile, material, layer)
        inside[0] += layer.thickness
        inside[1] -= layer.thickness
    }

    const trusses = type?.layers.find((layer) => layer.studs)
    if (trusses?.studs) {
        const [look, colour] = finishOf(trusses)
        const material = palette.get(trusses.material, look, colour, cutColourOf(trusses))
        const members = trussOf(
            [sides[0] + inset, sides[1] - inset],
            [middle - run, middle + run],
            level.elevation,
            [trusses.thickness, trusses.thickness * upright],
            (cross) => slope(cross, heel),
        )
        const { width, spacing } = trusses.studs
        const last = inside[1] - width
        for (let start = inside[0]; start < last + spacing; start += spacing) {
            const along = Math.min(start, last)
            members.forEach((member) => add([along, along + width], member, material, trusses))
        }
    }

    const object = pieces.build(roof.name)
    object.userData.item = { kind: 'roof', roof } satisfies Item
    return object
}

/**
 * The members of a truss, each as the points around it: a bottom chord on the walls, two top chords
 * under the slopes, a post over each wall, and four webs between them. They show where the trusses
 * are and what room they leave; their maker gives the real ones.
 *
 * @param seat - Where the truss rests on the walls, across the roof.
 * @param eaves - Its two ends, past the walls.
 * @param foot - The elevation it rests at.
 * @param depths - The depth of its members, and that of its top chords measured upright.
 * @param under - The elevation of the underside of the slopes at a place across.
 */
function trussOf(
    seat: Range,
    eaves: Range,
    foot: Millimetres,
    [depth, upright]: [Millimetres, Millimetres],
    under: (cross: Millimetres) => Millimetres,
): Profile[] {
    const middle = (seat[0] + seat[1]) / 2
    const span = seat[1] - seat[0]
    const top = foot + depth
    const chord = (edge: Millimetres): Profile => [
        [middle, under(middle)],
        [edge, under(edge)],
        [edge, under(edge) - upright],
        [middle, under(middle) - upright],
    ]
    const web = (cross: Millimetres, high: Millimetres): Profile => {
        const [across, up] = [high - cross, under(high) - upright - top]
        const half = depth / 2 / Math.hypot(across, up)
        const [x, y] = [up * half, across * half]
        return [
            [cross - x, top + y],
            [cross + x, top - y],
            [high + x, top + up - y],
            [high - x, top + up + y],
        ]
    }
    const post = (cross: Millimetres): Profile => [
        [cross, top],
        [cross + depth, top],
        [cross + depth, under(cross) - upright],
        [cross, under(cross) - upright],
    ]
    const bottom: Profile = [
        [seat[0], foot],
        [seat[1], foot],
        [seat[1], top],
        [seat[0], top],
    ]
    return [
        bottom,
        ...eaves.map(chord),
        ...(under(seat[0]) - upright > top ? [post(seat[0]), post(seat[1] - depth)] : []),
        ...[seat[0] + span / 3, seat[1] - span / 3].flatMap((cross) => [
            web(cross, middle),
            web(cross, cross < middle ? seat[0] + span / 4 : seat[1] - span / 4),
        ]),
    ]
}
