// Language/References.ts - draws what the text of a project of Voice Building Modeling refers to: its
// grid lines, its levels, and the names of both
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { pointOf, type Grid, type Level, type Millimetres, type Project } from './Model'
import { toScene } from './Shapes'

/** What the text refers to, kept in `userData.reference` of its object. */
export type Reference = 'grids' | 'levels'

/** The colour of each, as in the text: that of the references and that of the names. */
const colours: Record<Reference, string> = { grids: '#0f766e', levels: '#1d4ed8' }

/** How far the lines go past the project, in millimetres: the levels go around the names of the grid lines. */
const margins: Record<Reference, Millimetres> = { grids: 2000, levels: 4000 }

/** The height of a name, as a share of the distance to the camera: it is as large near and far. */
const nameHeight: Record<Reference, number> = { grids: 0.038, levels: 0.04 }

/**
 * When the lines and the names are drawn: after the solids, which hide the names behind them, but
 * before the see-through ones (see Display.ts), through which they are seen.
 */
const order = { lines: 4, names: 5 }

/** The lines of each: light where they are seen, barely drawn where something hides them. */
const lineMaterials = {
    grids: linesOf(colours.grids),
    levels: linesOf(colours.levels),
}

/** The names drawn so far: a change of the text draws none again. */
const names = new Map<string, THREE.SpriteMaterial>()

/**
 * Draws the grid lines and the levels of a project, one object each, which say which they are in
 * `userData.reference`. The grid lines are drawn at a height of zero, to be moved to that of a level.
 *
 * @param project - The project read from its text.
 */
export function buildReferences(project: Project): THREE.Object3D[] {
    const ends = project.walls.flatMap((wall) => [pointOf(project, wall.from), pointOf(project, wall.to)])
    const points = ends.filter((point) => point !== undefined)
    const span = (axis: Grid['axis']): [Millimetres, Millimetres] | undefined => {
        const places = [
            ...project.grids.filter((grid) => grid.axis === axis).map((grid) => grid.at),
            ...points.map((point) => point[axis]),
        ]
        return places.length > 0 ? [Math.min(...places), Math.max(...places)] : undefined
    }
    const [x, y] = [span('x'), span('y')]
    return x && y ? [buildGrids(project.grids, x, y), buildLevels(project.levels, x, y)] : []
}

/**
 * The elevation the grid lines are drawn at when no level is chosen: that of the level closest to
 * the zero of the project, its ground floor.
 *
 * @param levels - The levels of the project.
 */
export function groundOf(levels: Level[]): Millimetres {
    return levels.reduce(
        (closest, { elevation }) => (Math.abs(elevation) < Math.abs(closest) ? elevation : closest),
        levels.at(0)?.elevation ?? 0,
    )
}

// The grid lines, each with its name at both ends.
function buildGrids(grids: Grid[], x: [number, number], y: [number, number]): THREE.Object3D {
    const object = new THREE.Group()
    object.name = object.userData.reference = 'grids' satisfies Reference
    const margin = margins.grids
    for (const grid of grids) {
        const ends =
            grid.axis === 'x'
                ? [toScene(grid.at, y[0] - margin, 0), toScene(grid.at, y[1] + margin, 0)]
                : [toScene(x[0] - margin, grid.at, 0), toScene(x[1] + margin, grid.at, 0)]
        addLine(object, ends, 'grids')
        ends.forEach((end) => object.add(nameAt(end, grid.name, 'grids')))
    }
    return object
}

// The levels, each a frame around the project with its name at two corners.
function buildLevels(levels: Level[], x: [number, number], y: [number, number]): THREE.Object3D {
    const object = new THREE.Group()
    object.name = object.userData.reference = 'levels' satisfies Reference
    const [west, east] = [x[0] - margins.levels, x[1] + margins.levels]
    const [south, north] = [y[0] - margins.levels, y[1] + margins.levels]
    for (const { name, elevation } of levels) {
        const corners = [
            toScene(west, south, elevation),
            toScene(east, south, elevation),
            toScene(east, north, elevation),
            toScene(west, north, elevation),
        ]
        addLine(object, [...corners, corners[0]], 'levels')
        const words = `${name} · ${elevation}`
        object.add(nameAt(corners[0], words, 'levels'), nameAt(corners[2], words, 'levels'))
    }
    return object
}

// Adds a line, drawn twice: light where it is seen, fainter through what hides it.
function addLine(object: THREE.Object3D, points: THREE.Vector3[], reference: Reference): void {
    for (const material of lineMaterials[reference]) {
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material)
        line.computeLineDistances()
        line.renderOrder = order.lines
        object.add(line)
    }
}

// The two materials of lines of a colour.
function linesOf(color: string): THREE.LineDashedMaterial[] {
    const look = { color, dashSize: 0.4, gapSize: 0.2, toneMapped: false, transparent: true, depthWrite: false }
    return [
        new THREE.LineDashedMaterial({ ...look, opacity: 0.45 }),
        new THREE.LineDashedMaterial({ ...look, opacity: 0.12, depthTest: false }),
    ]
}

// A name that faces the camera, hidden by what is in front of it: in a circle for a grid line, as on
// a plan. It stands on its place, so that the ground at that height does not cut it.
function nameAt(place: THREE.Vector3, words: string, reference: Reference): THREE.Sprite {
    const key = `${reference} ${words}`
    let material = names.get(key)
    if (!material) {
        material = drawName(words, reference)
        names.set(key, material)
    }
    const sprite = new THREE.Sprite(material)
    const { width, height } = material.map!.image as HTMLCanvasElement
    sprite.position.copy(place)
    sprite.center.set(0.5, 0)
    sprite.scale.set((nameHeight[reference] * width) / height, nameHeight[reference], 1)
    sprite.renderOrder = order.names
    return sprite
}

// Draws a name: in a thin circle for a grid line, on its own with a pale edge for a level.
function drawName(words: string, reference: Reference): THREE.SpriteMaterial {
    const height = 96
    const canvas = document.createElement('canvas')
    const font = `600 ${reference === 'grids' ? 58 : 60}px system-ui, sans-serif`
    const measure = canvas.getContext('2d')
    if (measure) {
        measure.font = font
    }
    canvas.width = Math.max(height, Math.ceil((measure?.measureText(words).width ?? 0) + 52))
    canvas.height = height
    const pen = canvas.getContext('2d')
    if (pen) {
        pen.font = font
        pen.textAlign = 'center'
        pen.textBaseline = 'middle'
        pen.lineJoin = 'round'
        if (reference === 'grids') {
            pen.fillStyle = '#ffffff'
            pen.strokeStyle = colours.grids
            pen.lineWidth = 4
            pen.beginPath()
            pen.roundRect(4, 4, canvas.width - 8, height - 8, height / 2)
            pen.fill()
            pen.stroke()
        } else {
            pen.strokeStyle = 'rgb(255 255 255 / 0.85)'
            pen.lineWidth = 8
            pen.strokeText(words, canvas.width / 2, height / 2 + 3)
        }
        pen.fillStyle = colours[reference]
        pen.fillText(words, canvas.width / 2, height / 2 + 3)
    }
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    return new THREE.SpriteMaterial({
        map,
        opacity: 0.9,
        depthWrite: false,
        sizeAttenuation: false,
        toneMapped: false,
    })
}
