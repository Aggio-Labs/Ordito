// Language/Street.ts - draws what stands along a street or in a parking lot in a project of Voice
// Building Modeling: its street lights, fire hydrants, manholes, catch basins, poles, signs, tree
// grates, benches and bike racks
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { materialOf } from './Materials'
import type { Millimetres, StreetShape } from './Model'
import { box, type Pieces, type Range } from './Shapes'

/** The size of each shape when its type gives none: its width, its depth and its height. */
export const streetSizes: Record<StreetShape, [Millimetres, Millimetres, Millimetres]> = {
    streetLight: [180, 1500, 8000],
    hydrant: [400, 400, 900],
    manhole: [1200, 1200, 3000],
    catchBasin: [600, 600, 1800],
    utilityPole: [2400, 300, 10500],
    sign: [450, 60, 2600],
    stopSign: [600, 60, 2700],
    reservedSign: [300, 60, 2400],
    noParkingSign: [300, 60, 2600],
    treeGrate: [1500, 1500, 40],
    parkBench: [1800, 600, 850],
    bikeRack: [1600, 60, 850],
}

/** What a piece is drawn with: where it stands, its size and what it is made of. */
interface Site {
    pieces: Pieces
    frame: THREE.Matrix4
    size: [Millimetres, Millimetres, Millimetres]
    main: THREE.Material
    /** The second material of its type, when it names one. */
    second?: THREE.Material
}

/** A stroke of a letter or of a drawing on a sign: its two ends. */
type Stroke = [number, number, number, number]

/** The letters of the signs, their strokes in a box 4 wide and 6 high. */
const letters: Record<string, Stroke[]> = {
    A: [
        [0, 0, 2, 6],
        [2, 6, 4, 0],
        [0.8, 2.2, 3.2, 2.2],
    ],
    R: [
        [0.3, 0, 0.3, 6],
        [0.3, 5.7, 3, 5.7],
        [3.3, 5.5, 3.3, 3.2],
        [0.3, 3, 3, 3],
        [1.8, 3, 3.6, 0],
    ],
    Ê: [
        [0.3, 0, 0.3, 6],
        [0.3, 5.7, 3.6, 5.7],
        [0.3, 3, 3, 3],
        [0.3, 0.3, 3.6, 0.3],
        [0.8, 6.8, 2, 7.8],
        [2, 7.8, 3.2, 6.8],
    ],
    T: [
        [2, 0, 2, 6],
        [0, 5.7, 4, 5.7],
    ],
    P: [
        [0.5, 0, 0.5, 6],
        [0.5, 5.7, 3, 5.7],
        [3.4, 5.5, 3.4, 3],
        [0.5, 2.8, 3, 2.8],
    ],
}

/** The colours the signs always have. */
const signColours = { white: 0xf4f4f0, red: 0xb3202a, black: 0x1b1c1e, blue: 0x1d4f9c }

/**
 * Tells whether a shape is one of a street.
 *
 * @param shape - The shape.
 */
export function isStreetShape(shape: string): shape is StreetShape {
    return shape in streetSizes
}

/**
 * Adds a thing of the street to pieces.
 *
 * @param shape - Its shape.
 * @param site - Where it stands, its size and what it is made of; its front is towards z.
 */
export function addStreetShape(shape: StreetShape, site: Site): void {
    switch (shape) {
        case 'streetLight':
            addLight(site)
            break
        case 'hydrant':
            addHydrant(site)
            break
        case 'manhole':
        case 'catchBasin':
            addChamber(site, shape === 'catchBasin')
            break
        case 'utilityPole':
            addPole(site)
            break
        case 'treeGrate':
            addGrate(site)
            break
        case 'parkBench':
            addBench(site)
            break
        case 'bikeRack':
            addRack(site)
            break
        default:
            addSign(shape, site)
    }
}

// Puts a box, its ends along the width, the depth and the height of the piece.
function put({ pieces, frame, main }: Site, along: Range, across: Range, up: Range, material = main): void {
    pieces.add(box(frame, along, across, up), material)
}

// Puts a round bar from one point to another, of a radius at each end; the points are across, up and forward.
function bar(
    { pieces, frame, main }: Site,
    from: [number, number, number],
    to: [number, number, number],
    radii: [Millimetres, Millimetres],
    material = main,
    sides = 14,
): void {
    const [start, end] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
    const way = end.clone().sub(start)
    const geometry = new THREE.CylinderGeometry(radii[1], radii[0], way.length(), sides)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()))
        .translate(...start.add(end).multiplyScalar(0.5).toArray())
        .scale(0.001, 0.001, 0.001)
        .applyMatrix4(frame)
    pieces.add(geometry, material)
}

// Puts a solid turned around the upright axis, from the points of its section: how far out, how high.
function turn({ pieces, frame, main }: Site, section: [number, number][], material = main): void {
    const points = [...section, section[0]].map(([out, up]) => new THREE.Vector2(out / 1000, up / 1000))
    pieces.add(new THREE.LatheGeometry(points, 24).applyMatrix4(frame), material)
}

// A light at the end of an arm, towards its front, or on top of its post when it has no room for an arm.
function addLight(site: Site): void {
    const [width, depth, height] = site.size
    const lens = site.second ?? materialOf('plain', 0xfff4d6)
    const radius = width / 2
    bar(site, [0, 0, 0], [0, 400, 0], [radius * 1.7, radius * 1.7], materialOf('concrete', 0xb9b6ae))
    if (depth <= 2 * width) {
        bar(site, [0, 400, 0], [0, height - 500, 0], [radius, radius * 0.6])
        bar(site, [0, height - 500, 0], [0, height - 80, 0], [radius * 1.3, radius * 1.9], lens)
        bar(site, [0, height - 80, 0], [0, height, 0], [radius * 2.3, radius * 0.8])
        return
    }
    const head = Math.min(650, depth * 0.45)
    bar(site, [0, 400, 0], [0, height - 100, 0], [radius, radius * 0.55])
    bar(site, [0, height - 200, 0], [0, height - 50, depth - head], [radius * 0.4, radius * 0.35])
    put(site, [-130, 130], [depth - head, depth], [height - 90, height])
    put(site, [-100, 100], [depth - head + 60, depth - 40], [height - 102, height - 90], lens)
}

// A hydrant: its barrel on a flange, two outlets on its sides and a larger one towards the street.
function addHydrant(site: Site): void {
    const [width, depth, height] = site.size
    const bonnet = site.second ?? site.main
    const radius = Math.min(width, depth) * 0.27
    turn(site, [
        [0, 0],
        [radius * 1.6, 0],
        [radius * 1.6, 50],
        [radius, 50],
        [radius, height * 0.72],
        [0, height * 0.72],
    ])
    turn(
        site,
        [
            [0, height * 0.72],
            [radius * 1.35, height * 0.72],
            [radius * 1.35, height * 0.77],
            [radius * 1.05, height * 0.77],
            [radius * 0.85, height * 0.88],
            [radius * 0.35, height * 0.94],
            [0, height * 0.94],
        ],
        bonnet,
    )
    bar(site, [0, height * 0.93, 0], [0, height, 0], [22, 18], bonnet, 5)
    const outlet = height * 0.57
    bar(site, [-width / 2, outlet, 0], [width / 2, outlet, 0], [radius * 0.45, radius * 0.45])
    for (const side of [-1, 1]) {
        bar(site, [side * width * 0.42, outlet, 0], [side * width * 0.52, outlet, 0], [58, 58], bonnet, 8)
    }
    bar(site, [0, outlet - 30, 0], [0, outlet - 30, depth / 2], [radius * 0.65, radius * 0.65])
    bar(site, [0, outlet - 30, depth * 0.42], [0, outlet - 30, depth * 0.54], [80, 80], bonnet, 8)
}

// A chamber of concrete under the ground, and its cover or its grate, whose top is that of the piece.
function addChamber(site: Site, hasGrate: boolean): void {
    const [width, , height] = site.size
    const iron = site.second ?? materialOf('metal', 0x4b4a48)
    const outer = width / 2
    const wall = Math.min(120, outer * 0.25)
    const neck = Math.min(outer, 420)
    const top = height - 60
    turn(site, [
        [0, 0],
        [outer, 0],
        [outer, Math.max(300, top - 900)],
        [neck, Math.max(400, top - 250)],
        [neck, top],
        [neck - wall, top],
        [neck - wall, Math.max(400, top - 250)],
        [outer - wall, Math.max(300, top - 900)],
        [outer - wall, 150],
        [0, 150],
    ])
    if (!hasGrate) {
        turn(
            site,
            [
                [335, top],
                [neck, top],
                [neck, height - 4],
                [335, height - 4],
            ],
            iron,
        )
        turn(
            site,
            [
                [0, top + 10],
                [325, top + 10],
                [325, height],
                [0, height],
            ],
            iron,
        )
        return
    }
    // The bars stand over a dark bottom: the water falls between them.
    const half = Math.min(outer, 305)
    put(site, [-half, half], [-half, half], [top, height - 5], materialOf('plain', 0x151617))
    for (const side of [-1, 1]) {
        const edge: Range = side < 0 ? [-half, -half + 40] : [half - 40, half]
        put(site, edge, [-half, half], [top, height], iron)
        put(site, [-half, half], edge, [top, height], iron)
    }
    for (let at = -half + 75; at < half - 60; at += 60) {
        put(site, [at, at + 28], [-half + 40, half - 40], [top, height], iron)
    }
}

// A wood pole, its crossarm along its width with three insulators, and a transformer when it has a
// second material.
function addPole(site: Site): void {
    const [width, depth, height] = site.size
    const porcelain = materialOf('plain', 0xb9bcc0)
    const arm = height - 500
    bar(site, [0, 0, 0], [0, height, 0], [depth / 2, depth * 0.32])
    put(site, [-width / 2, width / 2], [depth * 0.3, depth * 0.3 + 100], [arm - 60, arm + 60])
    for (const at of [-width / 2 + 120, width * 0.18, width / 2 - 120]) {
        bar(site, [at, arm + 60, depth * 0.3 + 50], [at, arm + 260, depth * 0.3 + 50], [45, 30], porcelain, 10)
    }
    bar(site, [0, height - 2000, depth * 0.3], [0, height - 2000, depth * 0.3 + 120], [40, 40], porcelain, 10)
    if (site.second) {
        const out = depth * 0.4 + 280
        bar(site, [out, height - 2500, 0], [out, height - 1500, 0], [270, 270], site.second, 20)
        bar(site, [out, height - 1500, 0], [out, height - 1250, 0], [50, 35], porcelain, 10)
        put(site, [0, out], [-40, 40], [height - 1800, height - 1700], site.second)
    }
}

// Bars with narrow slots, in a frame, that leave a round opening for the trunk.
function addGrate(site: Site): void {
    const [width, depth, height] = site.size
    const [halfWidth, halfDepth] = [width / 2, depth / 2]
    const opening = Math.min(width, depth) * 0.17
    for (const side of [-1, 1]) {
        const ends = (half: number): Range => (side < 0 ? [-half, -half + 50] : [half - 50, half])
        put(site, ends(halfWidth), [-halfDepth, halfDepth], [0, height])
        put(site, [-halfWidth, halfWidth], ends(halfDepth), [0, height])
        // The two halves meet in the middle.
        put(site, side < 0 ? [-halfWidth, -opening] : [opening, halfWidth], [-30, 30], [0, height])
    }
    const step = 43
    const count = Math.floor((halfWidth - 60) / step)
    for (let index = -count; index <= count; index++) {
        const at = index * step
        const reach = Math.abs(at) < opening ? Math.sqrt(opening ** 2 - at ** 2) : 0
        put(site, [at - 15, at + 15], [reach, halfDepth - 50], [0, height])
        put(site, [at - 15, at + 15], [-halfDepth + 50, -reach], [0, height])
    }
    turn(site, [
        [opening - 10, 0],
        [opening + 35, 0],
        [opening + 35, height],
        [opening - 10, height],
    ])
}

// A bench of slats on two legs, its back away from its front.
function addBench(site: Site): void {
    const [width, depth, height] = site.size
    const legs = site.second ?? materialOf('metal', 0x3a3d40)
    const [half, back, front] = [width / 2, -depth / 2, depth / 2]
    const seat = 440
    for (const at of [-half + 200, half - 260]) {
        put(site, [at, at + 60], [back + 60, back + 120], [0, height], legs)
        put(site, [at, at + 60], [front - 120, front - 60], [0, seat - 40], legs)
        put(site, [at, at + 60], [back + 60, front - 20], [seat - 90, seat - 40], legs)
    }
    for (let at = back + 130; at + 85 <= front; at += 100) {
        put(site, [-half, half], [at, at + 85], [seat - 40, seat])
    }
    for (let at = seat + 110; at + 85 <= height; at += 110) {
        put(site, [-half, half], [back + 120, back + 155], [at, at + 85])
    }
}

// Hoops 800 mm apart, each to lock two bicycles, across the width of the piece.
function addRack(site: Site): void {
    const [width, depth, height] = site.size
    const radius = Math.max(20, Math.min(depth / 2, 40))
    const reach = 350
    const count = Math.max(1, Math.round(width / 800))
    for (let index = 0; index < count; index++) {
        const at = ((index + 0.5) / count - 0.5) * width
        const path = [
            [-reach, 0],
            [-reach, height - 150],
            [-reach + 150, height],
            [reach - 150, height],
            [reach, height - 150],
            [reach, 0],
        ]
        for (let part = 0; part < path.length - 1; part++) {
            const [[z, y], [nextZ, nextY]] = [path[part], path[part + 1]]
            bar(site, [at, y, z], [at, nextY, nextZ], [radius, radius])
        }
    }
}

// A sign on its post: its plate faces its front.
function addSign(shape: StreetShape, site: Site): void {
    const [width, depth, height] = site.size
    const { white, red, black, blue } = signColours
    const colour = (value: number): THREE.Material => materialOf('plain', value)
    const tall = shape === 'stopSign' ? width : width * 1.4
    const middle = height - tall / 2
    const post = Math.min(depth, 60) / 2
    put(site, [-post, post], [-post, post], [0, height - 40])
    const plate = (material: THREE.Material): void =>
        put(site, [-width / 2, width / 2], [post, post + 4], [height - tall, height], material)
    // A stroke drawn on the plate, a little in front of it.
    const strokes = (list: Stroke[], scale: number, at: Range, thick: number, material: THREE.Material): void => {
        for (const [x1, y1, x2, y2] of list) {
            const [startX, startY] = [at[0] + x1 * scale, at[1] + y1 * scale]
            const [spanX, spanY] = [(x2 - x1) * scale, (y2 - y1) * scale]
            const length = Math.hypot(spanX, spanY) + thick * 0.6
            const geometry = new THREE.BoxGeometry(length / 1000, thick / 1000, 0.003)
                .rotateZ(Math.atan2(spanY, spanX))
                .translate((startX + spanX / 2) / 1000, (startY + spanY / 2) / 1000, (post + 6) / 1000)
                .applyMatrix4(site.frame)
            site.pieces.add(geometry, material)
        }
    }
    const circle = (radius: number, at: Range, from = 0, to = 360): Stroke[] =>
        Array.from({ length: 16 }, (_, index): Stroke => {
            const angles = [index, index + 1].map((part) => ((from + ((to - from) * part) / 16) * Math.PI) / 180)
            const [start, end] = angles.map((angle) => [
                at[0] + radius * Math.cos(angle),
                at[1] + radius * Math.sin(angle),
            ])
            return [start[0], start[1], end[0], end[1]]
        })

    if (shape === 'stopSign') {
        const octagon = (across: number, out: number, material: THREE.Material): void => {
            const geometry = new THREE.CylinderGeometry(1, 1, 0.004, 8)
                .rotateY(Math.PI / 8)
                .rotateX(Math.PI / 2)
                .scale(across / 2000 / Math.cos(Math.PI / 8), across / 2000 / Math.cos(Math.PI / 8), 1)
                .translate(0, middle / 1000, out / 1000)
                .applyMatrix4(site.frame)
            site.pieces.add(geometry, material)
        }
        octagon(width, post + 2, colour(white))
        octagon(width * 0.94, post + 4, colour(red))
        const scale = width / 32
        const word = [...'ARRÊT']
        const span = word.length * 5 - 1
        word.forEach((letter, index) =>
            strokes(
                letters[letter],
                scale,
                [(index * 5 - span / 2) * scale, middle - 3 * scale],
                scale * 0.85,
                colour(white),
            ),
        )
        return
    }
    plate(site.second ?? colour(white))
    if (shape === 'noParkingSign') {
        const radius = width * 0.36
        strokes(letters.P, radius / 5, [-radius * 0.4, middle - radius * 0.6], radius * 0.22, colour(black))
        const slash = radius * Math.SQRT1_2
        strokes([...circle(radius, [0, 0]), [-slash, slash, slash, -slash]], 1, [0, middle], radius * 0.16, colour(red))
    } else if (shape === 'reservedSign') {
        // A person in a wheelchair: the head, the back, the seat, the leg and the wheel.
        const unit = width / 10
        const person: Stroke[] = [
            [-1, 3, -0.8, 0.2],
            [-0.8, 0.2, 1.6, 0.2],
            [1.6, 0.2, 2.4, -2.4],
            [2.4, -2.4, 3.2, -2.2],
            [-0.9, 1.8, 1.2, 1.8],
            ...circle(2.4, [0, -1.4], 130, 340),
        ]
        strokes(person, unit, [0, middle], unit * 0.7, colour(blue))
        strokes(circle(0.35, [-1, 4]), unit, [0, middle], unit * 0.75, colour(blue))
    }
}
