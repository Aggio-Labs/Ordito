// Language/Furniture.ts - draws the furniture of a project of Voice Building Modeling: the text gives
// a shape (a table, a bed, a bench) and a size, and the pieces are worked out here
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { materialOf, type Palette } from './Materials'
import type { FurnitureShape, Millimetres, ObjectType, Point } from './Model'
import { randomFrom } from './Random'
import { box, Pieces, toScene, type Range } from './Shapes'
import { addStreetShape, isStreetShape, streetSizes } from './Street'

/** The size of each shape when its type gives none: its width, its depth and its height. */
const usualSizes: Record<FurnitureShape, [Millimetres, Millimetres, Millimetres]> = {
    table: [1800, 900, 740],
    desk: [1500, 700, 740],
    chair: [450, 480, 850],
    stool: [400, 400, 430],
    armchair: [800, 800, 780],
    bench: [2000, 750, 700],
    bed: [1500, 2000, 500],
    shelf: [1200, 300, 1800],
    cabinet: [1200, 600, 1800],
    counter: [1800, 620, 900],
    lamp: [350, 350, 1400],
    rug: [2400, 1600, 15],
    sphere: [500, 500, 500],
    box: [500, 500, 500],
    cylinder: [500, 500, 500],
    bathtub: [1600, 750, 520],
    toilet: [380, 680, 760],
    sink: [560, 460, 850],
    ...streetSizes,
}

/** The colours of the books on the shelves. */
const bookColours = [0x7f2a1f, 0x3f5a6b, 0xc9a45c, 0x4d5b3a, 0xd9d2c0, 0x5b4636]

/**
 * Draws a piece of furniture at its place. It faces the south; `turned` turns it counterclockwise.
 *
 * @param name - Its name.
 * @param type - Its type: its shape, its size and what it is made of.
 * @param palette - The materials of the project.
 * @param at - Its centre.
 * @param elevation - The elevation it stands on.
 * @param turned - Its angle, in degrees.
 */
export function buildFurniture(
    name: string,
    type: ObjectType,
    palette: Palette,
    at: Point,
    elevation: Millimetres,
    turned: number,
): THREE.Object3D {
    const shape = type.shape ?? 'box'
    const usual = usualSizes[shape]
    const [width, depth, height] = [type.width ?? usual[0], type.height ?? usual[1], type.third ?? usual[2]]
    const main = palette.get(type.material, 'wood', 0x7a5236)
    const soft = palette.get(type.second, 'fabric', 0xd3c3a3)

    // The frame of the piece: x along its width, y up, z towards its front.
    const frame = new THREE.Matrix4()
        .makeRotationY((turned * Math.PI) / 180)
        .setPosition(toScene(at.x, at.y, elevation))
    const pieces = new Pieces()
    if (isStreetShape(shape)) {
        const steel = palette.get(type.material, 'metal', 0x6d7276)
        const second = type.second === undefined ? undefined : soft
        addStreetShape(shape, { pieces, frame, size: [width, depth, height], main: steel, second })
        return pieces.build(name)
    }
    const [halfWidth, halfDepth] = [width / 2, depth / 2]
    const put = (along: Range, across: Range, up: Range, material: THREE.Material = main): void => {
        if (along[1] > along[0] && across[1] > across[0] && up[1] > up[0]) {
            pieces.add(box(frame, along, across, up), material)
        }
    }
    const round = (
        radii: [number, number],
        up: Range,
        material: THREE.Material = main,
        x = 0,
        z = 0,
        stretch = 1,
    ): void => {
        const geometry = new THREE.CylinderGeometry(radii[1] / 1000, radii[0] / 1000, (up[1] - up[0]) / 1000, 24)
            .scale(1, 1, stretch)
            .translate(x / 1000, (up[0] + up[1]) / 2000, z / 1000)
            .applyMatrix4(frame)
        pieces.add(geometry, material)
    }
    const legs = (thickness: number, top: number, inset = 40): void => {
        for (const x of [-halfWidth + inset, halfWidth - inset - thickness]) {
            for (const z of [-halfDepth + inset, halfDepth - inset - thickness]) {
                put([x, x + thickness], [z, z + thickness], [0, top])
            }
        }
    }
    const full: Range = [-halfWidth, halfWidth]
    const deep: Range = [-halfDepth, halfDepth]
    // Cushions side by side, none wider than 800 mm.
    const cushions = (across: Range, up: Range, along: Range = full): void => {
        const count = Math.max(1, Math.round((along[1] - along[0]) / 800))
        const step = (along[1] - along[0]) / count
        for (let index = 0; index < count; index++) {
            const start = along[0] + index * step
            put([start + 8, start + step - 8], across, up, soft)
        }
    }

    switch (shape) {
        case 'table':
            put(full, deep, [height - 45, height])
            legs(55, height - 45)
            break
        case 'desk':
            put(full, deep, [height - 45, height])
            put([-halfWidth, -halfWidth + 40], deep, [0, height - 45])
            put([halfWidth - 420, halfWidth], deep, [120, height - 45])
            put([halfWidth - 40, halfWidth], deep, [0, 120])
            break
        case 'chair': {
            const seat = height * 0.52
            legs(35, seat - 40, 10)
            put(full, deep, [seat - 40, seat])
            put([-halfWidth + 20, halfWidth - 20], [-halfDepth + 40, halfDepth - 20], [seat, seat + 40], soft)
            put(full, [-halfDepth, -halfDepth + 30], [seat, height])
            break
        }
        case 'stool':
            round([halfWidth * 0.9, halfWidth], [height - 90, height], soft)
            round([halfWidth * 0.95, halfWidth * 0.95], [height - 120, height - 90])
            for (let leg = 0; leg < 3; leg++) {
                const angle = (leg * 2 * Math.PI) / 3
                const reach = halfWidth * 0.7
                round([18, 18], [0, height - 120], main, reach * Math.cos(angle), reach * Math.sin(angle))
            }
            break
        case 'armchair':
            put(full, deep, [80, 220])
            put([-halfWidth, -halfWidth + 60], deep, [220, height * 0.72])
            put([halfWidth - 60, halfWidth], deep, [220, height * 0.72])
            put([-halfWidth + 60, halfWidth - 60], [-halfDepth, -halfDepth + 40], [220, height])
            put([-halfWidth + 65, halfWidth - 65], [-halfDepth + 40, halfDepth], [220, 400], soft)
            put([-halfWidth + 65, halfWidth - 65], [-halfDepth + 40, -halfDepth + 190], [400, height], soft)
            break
        case 'bench':
            // The base is set back, so the bench floats above the floor.
            put([-halfWidth + 60, halfWidth - 60], [-halfDepth, halfDepth - 160], [0, 180])
            put(full, deep, [180, 240])
            cushions([-halfDepth + 20, halfDepth - 10], [240, 400])
            put(full, [-halfDepth, -halfDepth + 20], [240, height])
            cushions([-halfDepth + 20, -halfDepth + 170], [400, height])
            break
        case 'bed': {
            const mattress = Math.min(height, 480)
            put(full, deep, [120, mattress - 200])
            put([-halfWidth + 100, halfWidth - 100], [-halfDepth, halfDepth - 150], [0, 120])
            put([-halfWidth + 20, halfWidth - 20], [-halfDepth + 60, halfDepth - 20], [mattress - 200, mattress], soft)
            put(full, [-halfDepth, -halfDepth + 50], [120, mattress + 380])
            const pillows = width > 1200 ? [-width / 4, width / 4] : [0]
            for (const x of pillows) {
                put(
                    [x - 280, x + 280],
                    [-halfDepth + 90, -halfDepth + 450],
                    [mattress, mattress + 110],
                    materialOf('fabric', 0xf1ece0),
                )
            }
            break
        }
        case 'shelf': {
            const board = 28
            put([-halfWidth, -halfWidth + board], deep, [0, height])
            put([halfWidth - board, halfWidth], deep, [0, height])
            put(full, [-halfDepth, -halfDepth + 12], [0, height])
            const rows = Math.max(1, Math.round(height / 340))
            const step = (height - board) / rows
            const random = randomFrom(name)
            for (let row = 0; row <= rows; row++) {
                put(full, deep, [row * step, row * step + board])
                if (row === rows) {
                    continue
                }
                // Books by groups, which leave room for other things.
                let x = -halfWidth + board + 20
                while (x < halfWidth - board - 160) {
                    const group = 60 + random() * 170
                    if (random() < 0.72) {
                        const colour = bookColours[Math.floor(random() * bookColours.length)]
                        const tall = Math.min(step - board - 30, 170 + random() * 90)
                        put(
                            [x, x + group],
                            [-halfDepth + 20, halfDepth - 50],
                            [row * step + board, row * step + board + tall],
                            materialOf('fabric', colour),
                        )
                    }
                    x += group + 6
                }
            }
            break
        }
        case 'cabinet': {
            put([-halfWidth + 30, halfWidth - 30], [-halfDepth, halfDepth - 60], [0, 80])
            put(full, [-halfDepth, halfDepth - 22], [80, height])
            const doors = Math.max(1, Math.round(width / 500))
            for (let door = 0; door < doors; door++) {
                const start = -halfWidth + (door * width) / doors
                put([start + 4, start + width / doors - 4], [halfDepth - 22, halfDepth], [86, height - 6])
            }
            break
        }
        case 'counter': {
            put(full, [-halfDepth, halfDepth - 60], [0, 90])
            put(full, [-halfDepth, halfDepth - 42], [90, height - 40])
            const doors = Math.max(1, Math.round(width / 550))
            for (let door = 0; door < doors; door++) {
                const start = -halfWidth + (door * width) / doors
                put([start + 4, start + width / doors - 4], [halfDepth - 42, halfDepth - 20], [96, height - 46])
            }
            put(full, deep, [height - 40, height], soft)
            break
        }
        case 'lamp':
            round([halfWidth * 0.55, halfWidth * 0.55], [0, 25])
            round([12, 12], [25, height * 0.75])
            round([halfWidth, halfWidth * 0.7], [height * 0.75, height], soft)
            break
        case 'rug':
            put(full, deep, [2, Math.max(8, height)], soft)
            break
        case 'sphere': {
            const geometry = new THREE.SphereGeometry(0.5, 32, 20)
                .scale(width / 1000, height / 1000, depth / 1000)
                .translate(0, height / 2000, 0)
                .applyMatrix4(frame)
            pieces.add(geometry, main)
            break
        }
        case 'cylinder':
            round([halfWidth, halfWidth], [0, height], main, 0, 0, depth / width)
            break
        case 'bathtub': {
            const edge = 60
            put(full, deep, [0, 120])
            put([-halfWidth, -halfWidth + edge], deep, [120, height])
            put([halfWidth - edge, halfWidth], deep, [120, height])
            put(full, [-halfDepth, -halfDepth + edge], [120, height])
            put(full, [halfDepth - edge, halfDepth], [120, height])
            break
        }
        case 'toilet':
            put([-halfWidth, halfWidth], [-halfDepth, -halfDepth + 190], [340, height])
            round([halfWidth * 0.55, halfWidth * 0.95], [0, 390], main, 0, halfDepth * 0.35, 1.25)
            round([halfWidth, halfWidth], [390, 420], main, 0, halfDepth * 0.35, 1.25)
            break
        case 'sink':
            round([halfWidth * 0.3, halfWidth * 0.3], [0, height - 150])
            put(full, deep, [height - 150, height - 60])
            put(full, [-halfDepth, -halfDepth + 60], [height - 60, height])
            put(full, [halfDepth - 40, halfDepth], [height - 60, height])
            put([-halfWidth, -halfWidth + 40], deep, [height - 60, height])
            put([halfWidth - 40, halfWidth], deep, [height - 60, height])
            break
        default:
            put(full, deep, [0, height])
    }
    return pieces.build(name)
}
