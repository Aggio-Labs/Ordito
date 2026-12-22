// Language/Patterns.ts - draws the textures of the materials: the grain of a surface, and the pieces it
// is laid in, at the sizes the project says. All is drawn by the code: no image is downloaded
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { Courses, Edge, Grain, Laying } from './Catalogue'
import { randomFrom } from './Random'

type Pen = CanvasRenderingContext2D

/** A place in a drawing: its corner, its width and its height. */
type Quad = [x: number, y: number, width: number, height: number]

/** Draws the pieces of a pattern, and gives the size of what is drawn, in metres. */
type Layer = (pen: Pen, pattern: Pattern, laying: Laying, colour?: number) => [number, number]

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
    /** How much of the grain shows, where 1 is all of it. */
    strength?: number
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
    raw: [2.44, drawRaw],
    hammered: [0.4, drawHammered],
    pebbles: [1.4, drawPebbles],
    broomed: [1, drawBroomed],
    pitted: [1.2, drawPitted],
    cathedral: [1.6, drawCathedral],
    knots: [1.6, drawKnots],
    burl: [0.8, drawBurl],
    cork: [0.5, drawCork],
    bamboo: [1.2, drawBamboo],
    charred: [0.8, drawCharred],
    rings: [0.4, drawRings],
    linen: [0.12, drawLinen],
    twill: [0.08, drawTwill],
    tweed: [0.25, drawTweed],
    knit: [0.16, drawKnit],
    loops: [0.25, drawLoops],
    velvet: [1.6, drawVelvet],
    leather: [0.3, drawLeather],
    stripes: [0.4, drawStripes],
    plaid: [0.4, drawPlaid],
    zigzag: [0.16, drawZigzag],
    fur: [0.5, drawFur],
    rust: [1.2, drawRust],
    patina: [1.6, drawPatina],
    mesh: [0.2, drawMesh],
    flutes: [0.2, drawFlutes],
    ripples: [0.4, drawRipples],
    wires: [0.2, drawWires],
    dots: [0.16, drawDots],
    cells: [1, drawCells],
    leaves: [0.8, drawLeaves],
}

/** What draws each way of laying pieces. */
const layers: Record<Courses, Layer> = {
    aligned: drawLaid,
    half: drawLaid,
    third: drawLaid,
    random: drawLaid,
    herringbone: drawHerringbone,
    chevron: drawChevron,
    basket: drawBasket,
    hexagon: drawHexagons,
    round: drawRounds,
    scale: drawScales,
}

/** How many grains are kept: a tablet has little room for drawings. */
const keptGrains = 12

/** The grains last drawn, from the oldest. */
const drawnGrains = new Map<Grain, HTMLCanvasElement>()

/**
 * Draws a pattern, in grey for the colour of a material to tint, or in its own colours when its
 * joints have one.
 *
 * @param pattern - What to draw.
 * @param colour - The colour of the pieces, to draw them in their colours; without it, in grey.
 */
export function drawPattern(pattern: Pattern, colour?: number): Drawn | undefined {
    const { grain, laying, strength = 1 } = pattern
    if (grain === 'plain' && !laying) {
        return undefined
    }
    const [canvas, pen] = newCanvas()
    if (!pen) {
        return undefined
    }
    if (!laying) {
        pen.fillStyle = grey(1)
        pen.fillRect(0, 0, side, side)
        stamp(pen, grain, strength, [0, 0, side, side], [0, 0, side, side])
        return { canvas, size: [grains[grain][0], grains[grain][0]] }
    }
    if (laying.isVertical) {
        // The same drawing, its two axes exchanged.
        pen.setTransform(0, 1, 1, 0, 0, 0)
    }
    const [along, up] = layers[laying.courses](pen, pattern, laying, colour)
    return { canvas, size: laying.isVertical ? [up, along] : [along, up] }
}

// A canvas and its pen, which only a browser has.
function newCanvas(): [HTMLCanvasElement, Pen | null] {
    const canvas = document.createElement('canvas')
    canvas.width = side
    canvas.height = side
    return [canvas, canvas.getContext('2d')]
}

// Prints a part of a grain on what is drawn, faint or strong.
function stamp(pen: Pen, grain: Grain, strength: number, cut: Quad, place: Quad): void {
    if (grain === 'plain') {
        return
    }
    pen.globalCompositeOperation = 'multiply'
    for (let left = strength; left > 0.01; left--) {
        pen.globalAlpha = Math.min(1, left)
        pen.drawImage(grainOf(grain), ...cut, ...place)
    }
    pen.globalAlpha = 1
    pen.globalCompositeOperation = 'source-over'
}

function grainOf(grain: Grain): HTMLCanvasElement {
    let canvas = drawnGrains.get(grain)
    if (!canvas) {
        const [drawn, pen] = newCanvas()
        canvas = drawn
        if (pen) {
            grains[grain][1](pen, side)
        }
        const [oldest] = drawnGrains
        if (drawnGrains.size >= keptGrains) {
            drawnGrains.delete(oldest[0])
            oldest[1].width = oldest[1].height = 0
        }
    }
    // The one just used is the last to go.
    drawnGrains.delete(grain)
    drawnGrains.set(grain, canvas)
    return canvas
}

// The ground the joints show: their colour, or a shade of the material.
function jointStyle({ edge }: Pattern, laying: Laying, colour: number | undefined): string {
    if (colour === undefined) {
        return grey(edge === 'gap' ? 0.07 : 0.4)
    }
    return laying.jointColour === undefined
        ? new THREE.Color(colour).multiplyScalar(edge === 'gap' ? 0.05 : 0.3).getStyle()
        : styleOf(laying.jointColour)
}

function drawJoints(pen: Pen, pattern: Pattern, laying: Laying, colour: number | undefined): void {
    pen.fillStyle = jointStyle(pattern, laying, colour)
    pen.fillRect(0, 0, side, side)
}

/** How a piece is drawn, but for its place. */
interface PieceStyle {
    scale: [number, number]
    random: () => number
    colour: number | undefined
    /** Whether its grain runs up. */
    isTurned?: boolean
    /** Its outline, when it is not a rectangle. */
    outline?: (pen: Pen, width: number, height: number) => void
    /** How much it leans: how far it rises for each pixel along. */
    lean?: number
    /** Whether what goes past the edge of the texture is drawn by another piece. */
    isAlone?: boolean
}

// Draws one piece: a part of the grain, lighter or darker than the next piece, in its colour.
function drawPiece(
    pen: Pen,
    { grain, tones = [1, 1], strength = 1 }: Pattern,
    [x, y, width, height]: Quad,
    { scale, random, colour, isTurned = false, outline, lean = 0, isAlone = false }: PieceStyle,
): void {
    const tone = tones[0] + (tones[1] - tones[0]) * random()
    const [startX, startY] = [random(), random()]
    const ratio = side / grains[grain][0]
    const [long, high] = isTurned ? [height / scale[1], width / scale[0]] : [width / scale[0], height / scale[1]]
    const [cutLong, cutHigh] = [Math.min(side, long * ratio), Math.min(side, high * ratio)]
    const rise = lean * width
    const [top, bottom] = [y + Math.min(0, rise), y + height + Math.max(0, rise)]
    // A piece goes on at the other edge of the texture.
    for (const shiftX of [-side, 0, side]) {
        for (const shiftY of [-side, 0, side]) {
            if (isAlone && (shiftX !== 0 || shiftY !== 0)) {
                continue
            }
            if (x + shiftX >= side || x + width + shiftX <= 0 || top + shiftY >= side || bottom + shiftY <= 0) {
                continue
            }
            pen.save()
            pen.translate(x + shiftX, y + shiftY)
            pen.transform(1, lean, 0, 1, 0, 0)
            pen.beginPath()
            if (outline) {
                outline(pen, width, height)
            } else {
                pen.rect(0, 0, width, height)
            }
            pen.clip()
            pen.fillStyle = grey(tone * 0.94)
            pen.fillRect(0, 0, width, height)
            if (isTurned) {
                pen.transform(0, 1, 1, 0, 0, 0)
            }
            const [across, up] = isTurned ? [height, width] : [width, height]
            const cut: Quad = [
                startX * (side - cutLong),
                startY * (side - cutHigh),
                Math.max(1, cutLong),
                Math.max(1, cutHigh),
            ]
            stamp(pen, grain, strength, cut, [0, 0, across, up])
            if (colour !== undefined) {
                pen.globalCompositeOperation = 'multiply'
                pen.fillStyle = styleOf(colour)
                pen.fillRect(0, 0, across, up)
            }
            if (colour !== undefined && grain === 'veined' && isDark(colour)) {
                pen.globalCompositeOperation = 'screen'
                pen.drawImage((lightVeins ??= invert(grainOf(grain))), ...cut, 0, 0, across, up)
            }
            pen.restore()
        }
    }
}

/** The veins, white on black, for the dark marbles. */
let lightVeins: HTMLCanvasElement | undefined

/**
 * Whether a stone is so dark that its veins are lighter than it is.
 *
 * @param colour - The colour of the stone.
 */
export function isDark(colour: number): boolean {
    return new THREE.Color(colour).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l < 0.22
}

// What is light turned dark, and what is dark turned light.
function invert(drawing: HTMLCanvasElement): HTMLCanvasElement {
    const [canvas, pen] = newCanvas()
    if (pen) {
        pen.fillStyle = grey(1)
        pen.fillRect(0, 0, side, side)
        pen.globalCompositeOperation = 'difference'
        pen.drawImage(drawing, 0, 0)
    }
    return canvas
}

// Courses of pieces, one over the other. Gives the size of what is drawn, in metres.
function drawLaid(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    const [length, height] = [Math.max(laying.length, 5) / 1000, Math.max(laying.height, 5) / 1000]
    const joint = Math.max(0, laying.joint) / 1000
    const step = laying.courses === 'half' ? 2 : laying.courses === 'third' ? 3 : 1
    // The two colours of a chessboard take an even number of pieces both ways.
    const pair = laying.otherColour === undefined ? 1 : 2
    // Enough courses and pieces for the eye not to see the texture come back, and few enough to be sharp.
    const rows = step * pair * Math.min(48 / pair, Math.max(1, Math.ceil(1.5 / height / step / pair)))
    const across = pair * Math.min(64 / pair, Math.max(1, Math.ceil(1.2 / length / pair)))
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
        for (const [index, width] of widths.entries()) {
            const place: [number, number, number, number] = [
                (x % side) + gapX / 2,
                y + gapY / 2,
                width * unit - gapX,
                Math.max(1, course - gapY),
            ]
            const isOther = laying.otherColour !== undefined && (row + index) % 2 === 1
            drawPiece(pen, pattern, place, {
                scale,
                random,
                colour: isOther && colour !== undefined ? laying.otherColour : colour,
            })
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
        drawPiece(pen, pattern, [x, y, long, high], { scale, random, colour })
        drawPiece(pen, pattern, [x, (y + cell) % side, high, long], { scale, random, colour, isTurned: true })
    }
    return [size, size]
}

// How many times a unit goes in a texture that covers about 1.2 m, at least once.
function countOf(unit: number, most = 40): number {
    return Math.min(most, Math.max(1, Math.round(1.2 / unit)))
}

// Pieces cut at 45 degrees that meet in points, one column up and the next one down.
function drawChevron(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    const column = (laying.length / 1000) * Math.SQRT1_2
    const step = (Math.max(laying.height, 5) / 1000) * Math.SQRT2
    const [pairs, rows] = [countOf(2 * column), countOf(step)]
    const size: [number, number] = [pairs * 2 * column, rows * step]
    const scale: [number, number] = [side / size[0], side / size[1]]
    const random = randomFrom(`chevron ${laying.length} ${laying.height}`)
    const [gapX, gapY] = scale.map((ratio) => Math.max(1.4, (laying.joint / 1000) * ratio))
    const lean = scale[1] / scale[0]
    drawJoints(pen, pattern, laying, colour)
    for (let index = 0; index < 2 * pairs; index++) {
        for (let row = 0; row < rows; row++) {
            const isUp = index % 2 === 0
            const y = row * step * scale[1] + (isUp ? 0 : column * scale[1])
            const place: Quad = [
                index * column * scale[0] + gapX / 2,
                (y % side) + gapY / 2,
                column * scale[0] - gapX,
                step * scale[1] - gapY * Math.SQRT2,
            ]
            drawPiece(pen, pattern, place, { scale, random, colour, lean: isUp ? lean : -lean })
        }
    }
    return size
}

// Squares of pieces side by side, those of a square across those of the next one.
function drawBasket(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    const count = Math.max(1, Math.round(laying.length / laying.height))
    const block = (count * laying.height) / 1000
    const blocks = 2 * countOf(2 * block, 20)
    const size = blocks * block
    const scale: [number, number] = [side / size, side / size]
    const random = randomFrom(`basket ${laying.length} ${laying.height}`)
    const [long, cell] = [side / blocks, side / blocks / count]
    const gap = Math.max(1.2, (laying.joint / 1000) * scale[0])
    drawJoints(pen, pattern, laying, colour)
    for (let row = 0; row < blocks; row++) {
        for (let column = 0; column < blocks; column++) {
            const isTurned = (row + column) % 2 === 1
            for (let index = 0; index < count; index++) {
                const [x, y] = [column * long + gap / 2, row * long + gap / 2]
                const place: Quad = isTurned
                    ? [x + index * cell, y, cell - gap, long - gap]
                    : [x, y + index * cell, long - gap, cell - gap]
                drawPiece(pen, pattern, place, { scale, random, colour, isTurned })
            }
        }
    }
    return [size, size]
}

// Pieces set as in a honeycomb: each course is half a piece past the one under it, and fits in it.
function drawComb(
    pen: Pen,
    pattern: Pattern,
    laying: Laying,
    colour: number | undefined,
    [stepUp, high]: [number, number],
    outline: (pen: Pen, width: number, height: number) => void,
): [number, number] {
    const width = Math.max(laying.height, 5) / 1000
    const [across, pairs] = [countOf(width), countOf(2 * stepUp * width, 20)]
    const size: [number, number] = [across * width, pairs * 2 * stepUp * width]
    const scale: [number, number] = [side / size[0], side / size[1]]
    const random = randomFrom(`comb ${laying.height} ${stepUp}`)
    const gap = Math.max(1, (laying.joint / 1000) * scale[0])
    drawJoints(pen, pattern, laying, colour)
    for (let row = 0; row < 2 * pairs; row++) {
        for (let index = 0; index < across; index++) {
            const place: Quad = [
                (index + (row % 2) / 2) * width * scale[0] + gap / 2,
                row * stepUp * width * scale[1] + gap / 2,
                width * scale[0] - gap,
                high * width * scale[1] - gap,
            ]
            drawPiece(pen, pattern, place, { scale, random, colour, outline })
        }
    }
    return size
}

function drawHexagons(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    const edge = 1 / Math.sqrt(3)
    return drawComb(pen, pattern, laying, colour, [1.5 * edge, 2 * edge], (path, width, height) => {
        path.moveTo(width / 2, 0)
        path.lineTo(width, height / 4)
        path.lineTo(width, (height * 3) / 4)
        path.lineTo(width / 2, height)
        path.lineTo(0, (height * 3) / 4)
        path.lineTo(0, height / 4)
        path.closePath()
    })
}

function drawRounds(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    return drawComb(pen, pattern, laying, colour, [Math.sqrt(3) / 2, 1], (path, width, height) => {
        path.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, 7)
    })
}

// Rounded pieces that hang over those of the course under them.
function drawScales(pen: Pen, pattern: Pattern, laying: Laying, colour?: number): [number, number] {
    const width = Math.max(laying.height, 10) / 1000
    const [across, pairs] = [countOf(width), countOf(width)]
    const size: [number, number] = [across * width, pairs * width]
    const scale: [number, number] = [side / size[0], side / size[1]]
    const [wide, high] = [width * scale[0], width * scale[1]]
    const gap = Math.max(1, (laying.joint / 1000) * scale[0])
    const round = (path: Pen, breadth: number, height: number): void => {
        path.ellipse(breadth / 2, height / 2, breadth / 2, height / 2, 0, 0, 7)
    }
    // From the lowest course up, so that each one covers the top of the one under it.
    for (let row = 2 * pairs + 1; row >= -2; row--) {
        for (let index = -1; index <= across; index++) {
            const [x, y] = [(index + (Math.abs(row) % 2) / 2) * wide, (row * high) / 2]
            pen.fillStyle = jointStyle(pattern, laying, colour)
            pen.beginPath()
            pen.ellipse(x + wide / 2, y + high / 2, wide / 2 + gap / 2, high / 2 + gap / 2, 0, 0, 7)
            pen.fill()
            // The same piece at both edges of the texture has the same shade.
            const place = `${(row + 2 * pairs) % (2 * pairs)} ${(index + across) % across}`
            const random = randomFrom(`scale ${place}`)
            drawPiece(pen, pattern, [x + gap / 2, y + gap / 2, wide - gap, high - gap], {
                scale,
                random,
                colour,
                outline: round,
                isAlone: true,
            })
        }
    }
    return size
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
    drawStains(pen, side, 420, 110, 0.12, 0.35)
    drawStains(pen, side, 260, 45, 0.14)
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

// Something drawn many times at random places, and again where it goes past the edges.
function scatter(
    side: number,
    seed: string,
    count: number,
    draw: (x: number, y: number, random: () => number) => void,
): void {
    for (let index = 0; index < count; index++) {
        const place = randomFrom(`${seed} ${index}`)
        const [x, y] = [place() * side, place() * side]
        for (const shiftX of [0, x > side / 2 ? -side : side]) {
            for (const shiftY of [0, y > side / 2 ? -side : side]) {
                draw(x + shiftX, y + shiftY, randomFrom(`${seed} ${index} again`))
            }
        }
    }
}

// Concrete as it comes out of its forms: bubbles, stains, and the holes of the ties.
function drawRaw(pen: Pen, side: number): void {
    fill(pen, side, 0.94)
    drawStains(pen, side, 90, 200, 0.12)
    scatter(side, 'bubbles', 700, (x, y, random) => {
        pen.fillStyle = grey(0.3, 0.7)
        pen.beginPath()
        pen.arc(x, y, 0.6 + random() * 2.2, 0, 7)
        pen.fill()
    })
    for (const x of [0.25, 0.75]) {
        for (const y of [0.25, 0.75]) {
            pen.fillStyle = grey(0.35)
            pen.beginPath()
            pen.arc(x * side, y * side, side * 0.0065, 0, 7)
            pen.fill()
        }
    }
}

function drawHammered(pen: Pen, side: number): void {
    fill(pen, side, 0.85)
    scatter(side, 'dents', 1500, (x, y, random) => {
        const reach = 10 + random() * 16
        const dent = pen.createRadialGradient(x - reach * 0.3, y - reach * 0.3, 0, x, y, reach)
        dent.addColorStop(0, grey(0.45, 0.5))
        dent.addColorStop(0.7, grey(0.95, 0.4))
        dent.addColorStop(1, grey(1, 0))
        pen.fillStyle = dent
        pen.fillRect(x - reach, y - reach, reach * 2, reach * 2)
    })
}

function drawPebbles(pen: Pen, side: number): void {
    fill(pen, side, 0.4)
    scatter(side, 'pebbles', 3200, (x, y, random) => {
        pen.fillStyle = grey(0.55 + random() * 0.45)
        pen.beginPath()
        pen.ellipse(x, y, 7 + random() * 12, 6 + random() * 8, random() * 3, 0, 7)
        pen.fill()
    })
}

// Fine lines left across a pavement by a broom.
function drawBroomed(pen: Pen, side: number): void {
    const random = randomFrom('broomed')
    fill(pen, side, 0.93)
    for (let x = 0; x < side; x += 3) {
        pen.fillStyle = grey(random() < 0.5 ? 0.35 : 1, 0.3 * random())
        pen.fillRect(x, 0, 2, side)
    }
    drawStains(pen, side, 30, 160, 0.06)
}

// Layers of stone, with small holes along them.
function drawPitted(pen: Pen, side: number): void {
    fill(pen, side, 0.95)
    drawStains(pen, side, 200, 130, 0.12, 0.1)
    scatter(side, 'pits', 900, (x, y, random) => {
        pen.fillStyle = grey(0.35, 0.65)
        pen.beginPath()
        pen.ellipse(x, y, 2 + random() * 9, 1 + random() * 2, 0, 0, 7)
        pen.fill()
    })
}

// Wood sawn flat: its rings show as long arches, one in the other.
function drawCathedral(pen: Pen, side: number): void {
    drawWood(pen, side)
    const random = randomFrom('arches')
    for (let row = 0; row < 7; row++) {
        const [middle, start] = [((row + 0.5) / 7) * side, random() * side]
        for (let ring = 1; ring < 9; ring++) {
            pen.strokeStyle = grey(0.2, 0.28)
            pen.lineWidth = 1 + random() * 2
            const [reach, half] = [side * (0.1 + ring * 0.09), ring * side * 0.0075]
            for (const shift of [-side, 0, side]) {
                pen.beginPath()
                pen.moveTo(start + shift - reach, middle - half)
                pen.quadraticCurveTo(start + shift + reach, middle - half * 0.6, start + shift + reach, middle)
                pen.quadraticCurveTo(start + shift + reach, middle + half * 0.6, start + shift - reach, middle + half)
                pen.stroke()
            }
        }
    }
}

function drawKnots(pen: Pen, side: number): void {
    drawWood(pen, side)
    scatter(side, 'knots', 26, (x, y, random) => {
        const reach = 7 + random() * 13
        for (let ring = 5; ring >= 0; ring--) {
            pen.strokeStyle = grey(0.2, 0.3)
            pen.lineWidth = 2
            pen.beginPath()
            pen.ellipse(x, y, reach * (1 + ring * 0.5), reach * (0.7 + ring * 0.17), 0, 0, 7)
            pen.stroke()
        }
        pen.fillStyle = grey(0.22, 0.85)
        pen.beginPath()
        pen.ellipse(x, y, reach, reach * 0.7, 0, 0, 7)
        pen.fill()
    })
}

// Swirls of small eyes, as in the burl of a tree.
function drawBurl(pen: Pen, side: number): void {
    fill(pen, side, 0.88)
    drawStains(pen, side, 420, 46, 0.2)
    scatter(side, 'burl', 420, (x, y, random) => {
        const [reach, turn] = [4 + random() * 22, random() * 3]
        pen.strokeStyle = grey(0.2, 0.32)
        for (let ring = 1; ring < 4; ring++) {
            pen.beginPath()
            pen.ellipse(x, y, (reach * ring) / 2, (reach * ring) / 3, turn, 0, 7)
            pen.stroke()
        }
    })
}

function drawCork(pen: Pen, side: number): void {
    fill(pen, side, 0.8)
    scatter(side, 'cork', 3600, (x, y, random) => {
        pen.fillStyle = grey(random() < 0.2 ? 0.35 : 0.7 + random() * 0.3, 0.7)
        pen.beginPath()
        pen.ellipse(x, y, 4 + random() * 10, 3 + random() * 7, random() * 3, 0, 7)
        pen.fill()
    })
}

function drawBamboo(pen: Pen, side: number): void {
    const random = randomFrom('bamboo')
    drawWood(pen, side)
    const strip = side / 48
    for (let row = 0; row < 48; row++) {
        pen.fillStyle = grey(0.2, 0.18 * random())
        pen.fillRect(0, row * strip, side, strip)
        pen.fillStyle = grey(0.2, 0.4)
        for (let node = 0; node < 3; node++) {
            pen.fillRect(((node + random() * 0.8) / 3) * side, row * strip, 5, strip)
        }
    }
}

// Burnt wood, cracked in small scales.
function drawCharred(pen: Pen, side: number): void {
    const random = randomFrom('charred')
    fill(pen, side, 0.25)
    for (let y = 0; y < side; y += 16) {
        for (let x = 0; x < side;) {
            const width = Math.min(side - x, 14 + random() * 46)
            pen.fillStyle = grey(0.5 + random() * 0.5)
            pen.beginPath()
            pen.roundRect(x + 1.5, y + 1.5, width - 3, 13, 4)
            pen.fill()
            x += width
        }
    }
}

function drawRings(pen: Pen, side: number): void {
    fill(pen, side, 0.92)
    scatter(side, 'rings', 14, (x, y, random) => {
        for (let ring = 1; ring < 26; ring++) {
            pen.strokeStyle = grey(0.25, 0.08 + 0.16 * random())
            pen.lineWidth = 1 + random() * 2
            pen.beginPath()
            pen.arc(x, y, ring * 9, 0, 7)
            pen.stroke()
        }
    })
}

// A plain weave: threads over and under, some thicker than the others.
function drawLinen(pen: Pen, side: number): void {
    const random = randomFrom('linen')
    const step = side / 64
    fill(pen, side, 0.5)
    const [warp, weft] = [0, 1].map(() => Array.from({ length: 64 }, () => 0.72 + 0.28 * random()))
    for (let row = 0; row < 64; row++) {
        for (let index = 0; index < 64; index++) {
            const isOver = (row + index) % 2 === 0
            pen.fillStyle = grey(isOver ? warp[index] : weft[row] * 0.9)
            const [x, y] = [index * step, row * step]
            pen.beginPath()
            pen.roundRect(
                x + (isOver ? 2 : 0),
                y + (isOver ? 0 : 2),
                step - (isOver ? 4 : 0),
                step - (isOver ? 0 : 4),
                4,
            )
            pen.fill()
        }
    }
}

// Diagonal ribs, as in denim.
function drawTwill(pen: Pen, side: number): void {
    const step = side / 32
    fill(pen, side, 0.62)
    pen.strokeStyle = grey(1)
    pen.lineWidth = step * 0.45
    for (let index = -33; index < 66; index++) {
        pen.beginPath()
        pen.moveTo(index * step, side)
        pen.lineTo(index * step + side, 0)
        pen.stroke()
    }
    drawGrains(pen, side, 30000, 5, 0.25)
}

function drawTweed(pen: Pen, side: number): void {
    const random = randomFrom('tweed')
    const step = side / 96
    for (let row = 0; row < 96; row++) {
        for (let index = 0; index < 96; index++) {
            pen.fillStyle = grey(random() < 0.12 ? 0.25 + random() * 0.3 : 0.68 + random() * 0.32)
            pen.fillRect(index * step, row * step, step, step)
        }
    }
}

// Rows of stitches, each one a small V.
function drawKnit(pen: Pen, side: number): void {
    const step = side / 20
    fill(pen, side, 0.45)
    pen.strokeStyle = grey(0.95)
    pen.lineWidth = step * 0.36
    pen.lineCap = 'round'
    for (let row = -1; row <= 20; row++) {
        for (let index = 0; index < 20; index++) {
            const [x, y] = [index * step, row * step]
            pen.beginPath()
            pen.moveTo(x + step * 0.2, y)
            pen.lineTo(x + step * 0.5, y + step * 0.85)
            pen.lineTo(x + step * 0.8, y)
            pen.stroke()
        }
    }
}

function drawLoops(pen: Pen, side: number): void {
    fill(pen, side, 0.7)
    scatter(side, 'loops', 2200, (x, y, random) => {
        pen.strokeStyle = grey(0.45 + random() * 0.55, 0.9)
        pen.lineWidth = 5
        pen.beginPath()
        pen.arc(x, y, 7 + random() * 9, random() * 6, random() * 6 + 4)
        pen.stroke()
    })
}

// Large soft shades, as the hand leaves on velvet and a trowel on plaster.
function drawVelvet(pen: Pen, side: number): void {
    fill(pen, side, 0.94)
    drawStains(pen, side, 260, 120, 0.045, 0.8)
    drawGrains(pen, side, 20000, 2, 0.06)
}

function drawLeather(pen: Pen, side: number): void {
    fill(pen, side, 0.72)
    scatter(side, 'leather', 4200, (x, y, random) => {
        pen.fillStyle = grey(0.86 + random() * 0.14, 0.9)
        pen.strokeStyle = grey(0.35, 0.5)
        pen.lineWidth = 1.5
        pen.beginPath()
        pen.ellipse(x, y, 7 + random() * 8, 6 + random() * 6, random() * 3, 0, 7)
        pen.fill()
        pen.stroke()
    })
}

function drawStripes(pen: Pen, side: number): void {
    fill(pen, side, 1)
    for (const [from, width, value] of [
        [0, 0.25, 0.62],
        [0.3, 0.02, 0.4],
        [0.5, 0.25, 0.82],
        [0.8, 0.02, 0.4],
    ]) {
        pen.fillStyle = grey(value)
        pen.fillRect(from * side, 0, width * side, side)
    }
}

function drawPlaid(pen: Pen, side: number): void {
    fill(pen, side, 1)
    for (const [from, width, value] of [
        [0, 0.24, 0.3],
        [0.31, 0.03, 0.15],
        [0.5, 0.24, 0.3],
        [0.88, 0.02, 0.15],
    ]) {
        pen.fillStyle = grey(value, 0.45)
        pen.fillRect(from * side, 0, width * side, side)
        pen.fillRect(0, from * side, side, width * side)
    }
}

// A twill that turns back at every column.
function drawZigzag(pen: Pen, side: number): void {
    const [column, step] = [side / 8, side / 32]
    fill(pen, side, 0.55)
    pen.strokeStyle = grey(1)
    pen.lineWidth = step * 0.5
    for (let row = -5; row < 37; row++) {
        pen.beginPath()
        for (let index = 0; index <= 8; index++) {
            pen.lineTo(index * column, row * step + (index % 2) * column)
        }
        pen.stroke()
    }
}

function drawFur(pen: Pen, side: number): void {
    fill(pen, side, 0.7)
    scatter(side, 'fur', 9000, (x, y, random) => {
        pen.strokeStyle = grey(0.4 + random() * 0.6, 0.6)
        pen.lineWidth = 2
        pen.beginPath()
        pen.moveTo(x, y)
        pen.quadraticCurveTo(x + (random() - 0.5) * 30, y + 20, x + (random() - 0.5) * 50, y + 30 + random() * 30)
        pen.stroke()
    })
}

function drawRust(pen: Pen, side: number): void {
    fill(pen, side, 0.86)
    drawStains(pen, side, 700, 45, 0.16)
    drawGrains(pen, side, 40000, 4, 0.22)
}

function drawPatina(pen: Pen, side: number): void {
    fill(pen, side, 0.92)
    drawStains(pen, side, 420, 90, 0.075, 1.3)
    drawGrains(pen, side, 9000, 3, 0.08)
}

function drawMesh(pen: Pen, side: number): void {
    const step = side / 16
    fill(pen, side, 0.05)
    pen.lineWidth = step * 0.2
    pen.strokeStyle = grey(1)
    for (let index = 0; index < 16; index++) {
        const at = (index + 0.5) * step
        pen.beginPath()
        pen.moveTo(at, 0)
        pen.lineTo(at, side)
        pen.moveTo(0, at)
        pen.lineTo(side, at)
        pen.stroke()
    }
}

// Upright flutes, 10 mm wide.
function drawFlutes(pen: Pen, side: number): void {
    const step = side / 20
    for (let index = 0; index < 20; index++) {
        const flute = pen.createLinearGradient(index * step, 0, (index + 1) * step, 0)
        flute.addColorStop(0, grey(0.5))
        flute.addColorStop(0.35, grey(1))
        flute.addColorStop(1, grey(0.62))
        pen.fillStyle = flute
        pen.fillRect(index * step, 0, step + 1, side)
    }
}

function drawRipples(pen: Pen, side: number): void {
    fill(pen, side, 0.9)
    drawStains(pen, side, 700, 42, 0.3)
}

function drawWires(pen: Pen, side: number): void {
    fill(pen, side, 1)
    pen.fillStyle = grey(0.25)
    for (let index = 0; index < 16; index++) {
        pen.fillRect((index * side) / 16, 0, 4, side)
        pen.fillRect(0, (index * side) / 16, side, 4)
    }
}

function drawDots(pen: Pen, side: number): void {
    const step = side / 16
    fill(pen, side, 0.62)
    pen.fillStyle = grey(1)
    for (let row = 0; row < 16; row++) {
        for (let index = 0; index <= 16; index++) {
            pen.beginPath()
            pen.arc((index + (row % 2) / 2) * step, (row + 0.5) * step, step * 0.3, 0, 7)
            pen.fill()
        }
    }
}

// Solar cells, with their fine wires.
function drawCells(pen: Pen, side: number): void {
    const step = side / 6
    fill(pen, side, 1)
    for (let row = 0; row < 6; row++) {
        for (let index = 0; index < 6; index++) {
            pen.fillStyle = grey(0.5)
            pen.beginPath()
            pen.roundRect(index * step + 3, row * step + 3, step - 6, step - 6, 14)
            pen.fill()
            pen.fillStyle = grey(0.85)
            for (const at of [0.25, 0.5, 0.75]) {
                pen.fillRect((index + at) * step, row * step, 2, step)
            }
        }
    }
}

function drawLeaves(pen: Pen, side: number): void {
    fill(pen, side, 0.35)
    scatter(side, 'leaves', 2600, (x, y, random) => {
        pen.fillStyle = grey(0.45 + random() * 0.55)
        pen.beginPath()
        pen.ellipse(x, y, 10 + random() * 16, 5 + random() * 7, random() * 6, 0, 7)
        pen.fill()
    })
}
