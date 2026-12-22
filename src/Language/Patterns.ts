// Language/Patterns.ts - draws the textures of the materials: the grain of a surface, and the pieces it
// is laid in, at the sizes the project says. All is drawn by the code: no image is downloaded
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { Edge, Grain, Laying } from './Catalogue'
import { randomFrom } from './Random'

type Pen = CanvasRenderingContext2D

/** A texture drawn, and the width and height of what it covers, in metres. */
export interface Drawn {
    canvas: HTMLCanvasElement
    size: [number, number]
}

/** What a texture shows. */
export interface Pattern {
    grain: Grain
    laying?: Laying
    edge?: Edge
    tones?: [number, number]
    isUneven?: boolean
}

/** The side of a texture, in pixels. */
const side = 1024

/** The side of the square each grain covers, in metres, and what draws it. */
const grains: Record<Grain, [size: number, draw: (pen: Pen, side: number) => void]> = {
    plain: [1, drawPlain],
    concrete: [3, drawConcrete],
    formed: [1.6, drawFormed],
    stone: [3, drawStone],
    paving: [4.5, drawPaving],
    slab: [2, drawSlab],
    veined: [2.4, drawVeined],
    chips: [0.8, drawChips],
    rock: [5, drawRock],
    wood: [1.6, drawWood],
    flakes: [1.2, drawFlakes],
    mineral: [1.2, drawMineral],
    fibre: [0.6, drawFibre],
    brushed: [1, drawBrushed],
    holes: [0.2, drawHoles],
    bars: [0.24, drawBars],
    studs: [0.24, drawStuds],
    fabric: [0.4, drawFabric],
    pile: [0.5, drawPile],
    gravel: [1.5, drawGravel],
    sand: [1, drawSand],
    grass: [6, drawGrass],
    water: [6, drawWater],
}

/** The grains drawn so far. */
const drawnGrains = new Map<Grain, HTMLCanvasElement>()

/**
 * Draws a pattern, in grey for the colour of a material to tint, or in its own colours when its
 * joints have one.
 *
 * @param pattern - What to draw.
 * @param colour - The colour of the pieces, to draw them in their colours; without it, in grey.
 */
export function drawPattern(pattern: Pattern, colour?: number): Drawn | undefined {
    const { grain, laying } = pattern
    if (!laying) {
        return grain === 'plain' ? undefined : { canvas: grainOf(grain), size: [grains[grain][0], grains[grain][0]] }
    }
    const [canvas, pen] = newCanvas()
    if (!pen) {
        return undefined
    }
    if (laying.isVertical) {
        // The same drawing, its two axes exchanged.
        pen.setTransform(0, 1, 1, 0, 0, 0)
    }
    const [along, up] =
        laying.courses === 'herringbone'
            ? drawHerringbone(pen, pattern, laying, colour)
            : drawLaid(pen, pattern, laying, colour)
    return { canvas, size: laying.isVertical ? [up, along] : [along, up] }
}

// A canvas and its pen, which only a browser has.
function newCanvas(): [HTMLCanvasElement, Pen | null] {
    const canvas = document.createElement('canvas')
    canvas.width = side
    canvas.height = side
    return [canvas, canvas.getContext('2d')]
}

function grainOf(grain: Grain): HTMLCanvasElement {
    let canvas = drawnGrains.get(grain)
    if (!canvas) {
        const [drawn, pen] = newCanvas()
        canvas = drawn
        if (pen) {
            grains[grain][1](pen, side)
        }
        drawnGrains.set(grain, canvas)
    }
    return canvas
}

// Lays the ground the joints show: their colour, or a shade of the material.
function drawJoints(pen: Pen, { edge }: Pattern, laying: Laying, colour: number | undefined): void {
    if (colour !== undefined && laying.jointColour !== undefined) {
        pen.fillStyle = styleOf(laying.jointColour)
    } else {
        pen.fillStyle = grey(edge === 'gap' ? 0.07 : 0.4)
    }
    pen.fillRect(0, 0, side, side)
}

// Draws one piece: a part of the grain, lighter or darker than the next piece, in its colour.
function drawPiece(
    pen: Pen,
    { grain, tones = [1, 1] }: Pattern,
    [x, y, width, height]: [number, number, number, number],
    scale: [number, number],
    random: () => number,
    colour: number | undefined,
    isTurned = false,
): void {
    const tone = tones[0] + (tones[1] - tones[0]) * random()
    const [startX, startY] = [random(), random()]
    // A piece goes on at the other edge of the texture.
    for (const shiftX of x + width > side ? [0, -side] : [0]) {
        for (const shiftY of y + height > side ? [0, -side] : [0]) {
            pen.save()
            pen.translate(x + shiftX, y + shiftY)
            pen.beginPath()
            pen.rect(0, 0, width, height)
            pen.clip()
            pen.fillStyle = grey(tone * 0.94)
            pen.fillRect(0, 0, width, height)
            if (grain !== 'plain') {
                const ratio = side / grains[grain][0]
                const [long, high] = isTurned
                    ? [height / scale[1], width / scale[0]]
                    : [width / scale[0], height / scale[1]]
                const [cutLong, cutHigh] = [Math.min(side, long * ratio), Math.min(side, high * ratio)]
                if (isTurned) {
                    pen.transform(0, 1, 1, 0, 0, 0)
                }
                pen.globalCompositeOperation = 'multiply'
                const cut = [
                    startX * (side - cutLong),
                    startY * (side - cutHigh),
                    Math.max(1, cutLong),
                    Math.max(1, cutHigh),
                ] as const
                pen.drawImage(grainOf(grain), ...cut, 0, 0, isTurned ? height : width, isTurned ? width : height)
                if (isTurned) {
                    pen.transform(0, 1, 1, 0, 0, 0)
                }
            }
            if (colour !== undefined) {
                pen.globalCompositeOperation = 'multiply'
                pen.fillStyle = styleOf(colour)
                pen.fillRect(0, 0, width, height)
            }
            pen.restore()
        }
    }
}

// Courses of pieces, one over the other. Gives the size of what is drawn, in metres.
function drawLaid(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    const [length, height] = [Math.max(laying.length, 5) / 1000, Math.max(laying.height, 5) / 1000]
    const joint = Math.max(0, laying.joint) / 1000
    const step = { aligned: 1, half: 2, third: 3, random: 1, herringbone: 1 }[laying.courses]
    // Enough courses and pieces for the eye not to see the texture come back, and few enough to be sharp.
    const rows = step * Math.min(48, Math.max(2, Math.ceil(1.5 / height / step)))
    const across = Math.min(64, Math.max(1, Math.ceil(1.2 / length)))
    const size: [number, number] = [across * length, rows * height]
    const scale: [number, number] = [side / size[0], side / size[1]]
    const random = randomFrom(`${pattern.grain} ${length} ${height}`)
    const [gapX, gapY] = scale.map((ratio) => (joint > 0 ? Math.max(1.6, joint * ratio) : 0))
    const course = height * scale[1]
    drawJoints(pen, pattern, laying, colour)
    for (let row = 0; row < rows; row++) {
        const y = row * course
        const shift =
            laying.courses === 'random'
                ? ((row * 5) % 12) / 12 + (across > 1 ? random() * 0.3 : 0)
                : (row % step) / step
        const widths = Array.from({ length: across }, () => (pattern.isUneven ? 0.6 + 0.9 * random() : 1))
        const unit = side / widths.reduce((sum, width) => sum + width, 0)
        let x = (shift % 1) * unit
        for (const width of widths) {
            const place: [number, number, number, number] = [
                (x % side) + gapX / 2,
                y + gapY / 2,
                width * unit - gapX,
                Math.max(1, course - gapY),
            ]
            drawPiece(pen, pattern, place, scale, random, colour)
            x += width * unit
        }
        drawEdge(pen, pattern.edge ?? 'joint', y, course, gapY)
    }
    return size
}

// Pieces laid square to each other, in stairs. The pattern comes back after twice as many heights as
// there are in a length.
function drawHerringbone(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    const height = Math.max(laying.height, 5) / 1000
    const count = Math.min(12, Math.max(2, Math.round(laying.length / laying.height)))
    const size = 2 * count * height
    const scale: [number, number] = [side / size, side / size]
    const cell = side / (2 * count)
    const gap = laying.joint > 0 ? Math.max(1.6, (laying.joint / 1000) * scale[0]) : 0
    const random = randomFrom(`herringbone ${laying.length} ${laying.height}`)
    drawJoints(pen, pattern, laying, colour)
    for (let index = 0; index < 2 * count; index++) {
        const [x, y] = [index * cell + gap / 2, index * cell + gap / 2]
        const [long, high] = [count * cell - gap, cell - gap]
        drawPiece(pen, pattern, [x, y, long, high], scale, random, colour)
        drawPiece(pen, pattern, [x, (y + cell) % side, high, long], scale, random, colour, true)
    }
    return [size, size]
}

// Draws what parts a course from the one above it, over its whole length.
function drawEdge(pen: Pen, edge: Edge, y: number, course: number, gap: number): void {
    const shade = (from: number, to: number, stops: [number, number, number][]): void => {
        const gradient = pen.createLinearGradient(0, from, 0, to)
        for (const [at, value, alpha] of stops) {
            gradient.addColorStop(at, grey(value, alpha))
        }
        pen.fillStyle = gradient
        pen.fillRect(0, from, side, to - from)
    }
    if (edge === 'lap') {
        // The lower edge of the course above leaves the top of this one in the shade.
        shade(y, y + course * 0.17, [
            [0, 0.05, 0.9],
            [0.45, 0.05, 0.7],
            [1, 0.05, 0],
        ])
    } else if (edge === 'batten') {
        for (const at of [y, y + course]) {
            pen.fillStyle = grey(0.06, 0.75)
            pen.fillRect(0, at - gap / 2 - 3, side, gap + 6)
            pen.fillStyle = grey(0.95)
            pen.fillRect(0, at - gap / 2, side, gap)
        }
    } else if (edge === 'seam') {
        for (const at of [y, y + course]) {
            pen.fillStyle = grey(0.12, 0.7)
            pen.fillRect(0, at, side, gap * 0.5)
            pen.fillStyle = grey(1)
            pen.fillRect(0, at - gap * 0.5, side, gap * 0.5)
        }
    } else if (edge === 'rib') {
        shade(y, y + course, [
            [0, 0.72, 1],
            [0.28, 0.72, 1],
            [0.36, 0.42, 1],
            [0.44, 1, 1],
            [0.84, 0.97, 1],
            [0.92, 0.86, 1],
            [1, 0.72, 1],
        ])
    } else if (edge === 'wave') {
        shade(y, y + course, [
            [0, 0.45, 1],
            [0.25, 0.72, 1],
            [0.5, 1, 1],
            [0.75, 0.76, 1],
            [1, 0.45, 1],
        ])
    }
}

function styleOf(colour: number): string {
    return new THREE.Color(colour).getStyle()
}

// A grey, from 0 (black) to 1 (white): the colour of the material tints it.
function grey(value: number, alpha = 1): string {
    const level = Math.round(Math.min(1, Math.max(0, value)) * 255)
    return `rgba(${level}, ${level}, ${level}, ${alpha})`
}

// Draws something as many times as it takes for it to go on past the edges of the texture.
function wrapped(side: number, draw: (shiftX: number, shiftY: number) => void): void {
    for (const shiftX of [-side, 0, side]) {
        for (const shiftY of [-side, 0, side]) {
            draw(shiftX, shiftY)
        }
    }
}

// Soft stains, lighter and darker, over the whole texture.
function drawStains(pen: Pen, side: number, count: number, radius: number, strength: number, flatness = 1): void {
    const random = randomFrom(`stains ${count} ${radius}`)
    for (let index = 0; index < count; index++) {
        const [x, y, reach] = [random() * side, random() * side, radius * (0.4 + random())]
        const tone = random() < 0.5 ? 0 : 1
        const alpha = strength * random()
        wrapped(side, (shiftX, shiftY) => {
            if (x + shiftX < -reach || x + shiftX > side + reach || y + shiftY < -reach || y + shiftY > side + reach) {
                return
            }
            pen.save()
            pen.translate(x + shiftX, y + shiftY)
            pen.scale(1, flatness)
            const stain = pen.createRadialGradient(0, 0, 0, 0, 0, reach)
            stain.addColorStop(0, grey(tone, alpha))
            stain.addColorStop(1, grey(tone, 0))
            pen.fillStyle = stain
            pen.fillRect(-reach, -reach, reach * 2, reach * 2)
            pen.restore()
        })
    }
}

// Fine grains, lighter and darker.
function drawGrains(pen: Pen, side: number, count: number, size: number, strength: number): void {
    const random = randomFrom(`grains ${count} ${size}`)
    for (let index = 0; index < count; index++) {
        pen.fillStyle = grey(random() < 0.5 ? 0 : 1, strength * random())
        pen.fillRect(random() * side, random() * side, size * (0.5 + random()), size * (0.5 + random()))
    }
}

function drawConcrete(pen: Pen, side: number): void {
    pen.fillStyle = grey(0.96)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 60, 180, 0.05)
    drawGrains(pen, side, 9000, 2, 0.06)
}

// Courses of stones laid flat, of uneven heights and lengths, parted by dark joints.
function drawCourses(
    pen: Pen,
    side: number,
    heights: [number, number],
    lengths: [number, number],
    joint: number,
    tones: [number, number],
    jointTone: number,
): void {
    const random = randomFrom(`courses ${heights.join(' ')}`)
    const between = ([low, high]: [number, number]): number => low + (high - low) * random() ** 1.4
    pen.fillStyle = grey(jointTone)
    pen.fillRect(0, 0, side, side)
    let y = 0
    while (y < side) {
        let height = between(heights)
        if (side - y - height < heights[0]) {
            height = side - y
        }
        const start = random() * lengths[1]
        let x = start
        while (x < start + side) {
            let length = between(lengths)
            if (start + side - x - length < lengths[0]) {
                length = start + side - x
            }
            const tone = tones[0] + (tones[1] - tones[0]) * random()
            for (const shift of [-side, 0]) {
                pen.fillStyle = grey(tone)
                pen.beginPath()
                const inset = joint * (0.5 + random() * 0.7)
                pen.roundRect(x + shift + inset / 2, y + inset / 2, length - inset, height - inset, joint)
                pen.fill()
            }
            x += length
        }
        y += height
    }
}

function drawStone(pen: Pen, side: number): void {
    drawCourses(pen, side, [16, 62], [50, 330], 4, [0.58, 1], 0.3)
    drawStains(pen, side, 220, 60, 0.16, 0.4)
    drawGrains(pen, side, 26000, 3, 0.14)
}

function drawPaving(pen: Pen, side: number): void {
    drawCourses(pen, side, [80, 190], [90, 300], 5, [0.7, 1], 0.42)
    drawStains(pen, side, 160, 80, 0.14)
    drawGrains(pen, side, 12000, 2, 0.08)
}

function drawRock(pen: Pen, side: number): void {
    pen.fillStyle = grey(0.82)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 420, 110, 0.32, 0.25)
    drawStains(pen, side, 200, 60, 0.25)
    drawGrains(pen, side, 30000, 3, 0.18)
}

// The grain runs along the texture, in long streaks.
function drawWood(pen: Pen, side: number): void {
    const random = randomFrom('wood')
    pen.fillStyle = grey(0.88)
    pen.fillRect(0, 0, side, side)
    for (let index = 0; index < 900; index++) {
        pen.fillStyle = grey(random() < 0.6 ? 0.2 : 1, 0.16 * random())
        const [x, y, length] = [random() * side, random() * side, side * (0.2 + random() * 0.6)]
        const height = 1 + random() * 4
        pen.fillRect(x, y, length, height)
        pen.fillRect(x - side, y, length, height)
    }
}

function drawFabric(pen: Pen, side: number): void {
    pen.fillStyle = grey(0.9)
    pen.fillRect(0, 0, side, side)
    for (let line = 0; line < side; line += 16) {
        pen.fillStyle = grey(0, 0.12)
        pen.fillRect(line, 0, 6, side)
        pen.fillRect(0, line, side, 6)
    }
    drawGrains(pen, side, 8000, 4, 0.1)
}

function drawGravel(pen: Pen, side: number): void {
    const random = randomFrom('gravel')
    pen.fillStyle = grey(0.55)
    pen.fillRect(0, 0, side, side)
    for (let index = 0; index < 9000; index++) {
        pen.fillStyle = grey(0.6 + random() * 0.4)
        pen.beginPath()
        pen.ellipse(random() * side, random() * side, 5 + random() * 7, 4 + random() * 5, random() * 3, 0, 7)
        pen.fill()
    }
}

function drawGrass(pen: Pen, side: number): void {
    pen.fillStyle = grey(0.82)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 300, 90, 0.28)
    drawGrains(pen, side, 60000, 5, 0.3)
}

function drawWater(pen: Pen, side: number): void {
    pen.fillStyle = grey(0.85)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 500, 90, 0.2, 0.22)
}

function fill(pen: Pen, side: number, value: number): void {
    pen.fillStyle = grey(value)
    pen.fillRect(0, 0, side, side)
}

function drawPlain(pen: Pen, side: number): void {
    fill(pen, side, 1)
}

// Concrete that keeps the grain of the boards it was cast against.
function drawFormed(pen: Pen, side: number): void {
    drawWood(pen, side)
    drawStains(pen, side, 40, 140, 0.12)
    drawGrains(pen, side, 9000, 3, 0.12)
}

// A smooth face, hardly stained.
function drawSlab(pen: Pen, side: number): void {
    fill(pen, side, 0.97)
    drawStains(pen, side, 90, 120, 0.05)
    drawGrains(pen, side, 9000, 2, 0.05)
}

// Marble: thin veins that wander across it.
function drawVeined(pen: Pen, side: number): void {
    const random = randomFrom('veins')
    fill(pen, side, 0.98)
    drawStains(pen, side, 60, 180, 0.08)
    for (let vein = 0; vein < 26; vein++) {
        pen.strokeStyle = grey(0.35, 0.1 + 0.3 * random())
        pen.lineWidth = 1 + random() * 3
        let [x, y] = [random() * side, random() * side]
        const heading = 0.5 + random() * 0.6
        const points: [number, number][] = [[x, y]]
        for (let step = 0; step < 24; step++) {
            x += Math.cos(heading + (random() - 0.5) * 1.6) * 34
            y += Math.sin(heading + (random() - 0.5) * 1.6) * 34
            points.push([x, y])
        }
        wrapped(side, (shiftX, shiftY) => {
            pen.beginPath()
            points.forEach(([atX, atY]) => pen.lineTo(atX + shiftX, atY + shiftY))
            pen.stroke()
        })
    }
}

// Chips of stone in a smooth ground, as terrazzo and granite have.
function drawChips(pen: Pen, side: number): void {
    const random = randomFrom('chips')
    fill(pen, side, 0.9)
    for (let index = 0; index < 5200; index++) {
        pen.fillStyle = grey(random() < 0.55 ? 0.35 + random() * 0.4 : 1, 0.75)
        pen.beginPath()
        const [reachX, reachY] = [2 + random() * 6, 2 + random() * 4]
        pen.ellipse(random() * side, random() * side, reachX, reachY, random() * 3, 0, 7)
        pen.fill()
    }
}

// Flakes of wood pressed together, turned every way.
function drawFlakes(pen: Pen, side: number): void {
    const random = randomFrom('flakes')
    fill(pen, side, 0.8)
    for (let index = 0; index < 3600; index++) {
        const [x, y, turn] = [random() * side, random() * side, random() * Math.PI]
        const [long, high] = [30 + random() * 60, 8 + random() * 16]
        pen.fillStyle = grey(0.62 + random() * 0.38, 0.85)
        for (const [atX, atY] of [
            [x, y],
            [x - side, y],
            [x, y - side],
        ]) {
            pen.save()
            pen.translate(atX, atY)
            pen.rotate(turn)
            pen.fillRect(-long / 2, -high / 2, long, high)
            pen.restore()
        }
    }
}

// A face a little rough, as clay and cement have.
function drawMineral(pen: Pen, side: number): void {
    fill(pen, side, 0.96)
    drawStains(pen, side, 80, 70, 0.045)
    drawGrains(pen, side, 26000, 3, 0.12)
}

// A moulded sheet, its finish grained so that it does not slip.
function drawFibre(pen: Pen, side: number): void {
    fill(pen, side, 0.92)
    drawGrains(pen, side, 40000, 5, 0.16)
}

function drawBrushed(pen: Pen, side: number): void {
    const random = randomFrom('brushed')
    fill(pen, side, 0.93)
    for (let index = 0; index < 5000; index++) {
        pen.fillStyle = grey(random() < 0.5 ? 0.3 : 1, 0.14 * random())
        const [x, length] = [random() * side, side * (0.1 + random() * 0.4)]
        const y = random() * side
        pen.fillRect(x, y, length, 1)
        pen.fillRect(x - side, y, length, 1)
    }
}

// Round holes in staggered rows, 20 mm apart.
function drawHoles(pen: Pen, side: number): void {
    fill(pen, side, 1)
    pen.fillStyle = grey(0.08)
    const step = side / 10
    for (let row = 0; row < 10; row++) {
        for (let index = 0; index <= 10; index++) {
            pen.beginPath()
            pen.arc((index + (row % 2) / 2) * step, (row + 0.5) * step, step * 0.27, 0, 7)
            pen.fill()
        }
    }
}

// A grating: bearing bars every 30 mm, and thinner ones across them.
function drawBars(pen: Pen, side: number): void {
    fill(pen, side, 0.06)
    const step = side / 8
    for (let index = 0; index < 8; index++) {
        pen.fillStyle = grey(0.75)
        pen.fillRect(0, index * step, side, step * 0.16)
        pen.fillStyle = grey(1)
        pen.fillRect(index * step, 0, step * 0.24, side)
    }
}

// Raised tears, turned one way then the other.
function drawStuds(pen: Pen, side: number): void {
    fill(pen, side, 0.76)
    const step = side / 8
    for (let row = 0; row < 8; row++) {
        for (let index = 0; index < 8; index++) {
            const turn = (row + index) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4
            const [x, y] = [(index + 0.5) * step, (row + 0.5) * step]
            for (const [shift, value] of [
                [5, 0.4],
                [0, 1],
            ]) {
                pen.fillStyle = grey(value)
                pen.beginPath()
                pen.ellipse(x + shift, y + shift, step * 0.42, step * 0.12, turn, 0, 7)
                pen.fill()
            }
        }
    }
}

// Short tufts, as those of a carpet.
function drawPile(pen: Pen, side: number): void {
    fill(pen, side, 0.84)
    drawGrains(pen, side, 60000, 8, 0.24)
}

function drawSand(pen: Pen, side: number): void {
    fill(pen, side, 0.9)
    drawGrains(pen, side, 60000, 5, 0.3)
}
