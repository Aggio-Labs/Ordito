// Language/Materials.ts - turns the materials of a project of Voice Building Modeling (a look and a
// colour) into those of the 3D view, with textures drawn by the code: no image is downloaded
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { Layer, Look, Material } from './Model'
import { randomFrom } from './Random'

/** How a look is drawn: the size its texture covers, its relief and how much it shines. */
interface Finish {
    /** The side of the square of wall or floor the texture covers, in metres, or its width and height. */
    size: number | [number, number]
    relief: number
    roughness: number
    metalness?: number
    draw?: (pen: CanvasRenderingContext2D, side: number) => void
    /** Draws it in its own colours, when one colour over the whole would not do; `draw` then gives its relief. */
    paint?: (pen: CanvasRenderingContext2D, side: number, colour: number) => void
}

/**
 * A modular brick with its joint, in metres: 203 mm long, three courses in 203 mm; the brick itself
 * is 194 x 57 mm.
 */
const brick = { length: 0.2032, course: 0.2032 / 3, joint: 0.0095 }
/** How many bricks and courses the texture of brick covers. */
const [bricksAcross, coursesUp] = [8, 24]
/** The colour of the mortar. */
const mortarColour = 0xb9b4aa

/** A board of a deck with its gap, 114 mm (4.5 inches) and 5 mm, and the step of the joists its ends meet on, in metres. */
const deck = { board: 0.119, gap: 0.005, joists: 0.4 }
/** How many boards and joists the texture of boards covers: a board is 4.8 m long, under 16 feet. */
const [boardsAcross, joistsAlong] = [10, 12]

/** A course of lapped siding: how much of it shows, and the step of the studs its ends meet on, in metres. */
const lap = { exposure: 0.125, studs: 0.4 }
/** How many courses and studs the texture of siding covers. */
const [lapsUp, studsAlong] = [12, 12]

/** An extruded plank of aluminium, 152 mm, and the ribs on it. */
const plank = { width: 0.152, ribs: 16 }
/** How many planks the texture of ribbed aluminium covers. */
const planksAcross = 6

/** The side of a texture, in pixels. */
const textureSide = 1024

const finishes: Record<Look, Finish> = {
    plain: { size: 1, relief: 0, roughness: 0.85 },
    concrete: { size: 3, relief: 0.4, roughness: 0.9, draw: drawConcrete },
    stone: { size: 3, relief: 6, roughness: 0.95, draw: drawStone },
    brick: {
        size: bricksAcross * brick.length,
        relief: 3,
        roughness: 0.92,
        draw: (pen, side) => drawBrick(pen, side),
        paint: drawBrick,
    },
    paving: { size: 4.5, relief: 2, roughness: 0.45, draw: drawPaving },
    rock: { size: 5, relief: 8, roughness: 1, draw: drawRock },
    wood: { size: 1.6, relief: 0.4, roughness: 0.55, draw: drawWood },
    boards: {
        size: [joistsAlong * deck.joists, boardsAcross * deck.board],
        relief: 2,
        roughness: 0.7,
        draw: drawBoards,
    },
    siding: {
        size: [studsAlong * lap.studs, lapsUp * lap.exposure],
        relief: 4,
        roughness: 0.75,
        draw: drawSiding,
    },
    fibreglass: { size: 0.6, relief: 0.8, roughness: 0.55, draw: drawFibreglass },
    ribbed: { size: planksAcross * plank.width, relief: 2, roughness: 0.4, metalness: 0.35, draw: drawRibbed },
    metal: { size: 1, relief: 0, roughness: 0.45, metalness: 0.35 },
    glass: { size: 1, relief: 0, roughness: 0.05 },
    fabric: { size: 0.4, relief: 1, roughness: 1, draw: drawFabric },
    gravel: { size: 1.5, relief: 4, roughness: 1, draw: drawGravel },
    grass: { size: 6, relief: 3, roughness: 1, draw: drawGrass },
    water: { size: 6, relief: 3, roughness: 0.12, draw: drawWater },
}

/** The textures drawn so far, one a look, or a look and a colour. */
const textures = new Map<string, THREE.Texture>()

/** The materials made so far, by look and colour: a change of the text makes none again. */
const made = new Map<string, THREE.MeshStandardMaterial>()

/**
 * The material of the view for a look and a colour, made once.
 *
 * @param look - What the surface looks like.
 * @param colour - Its colour.
 * @param cutColor - The colour CutBubble.ts shows where it is cut, or none for its own, darkened.
 */
export function materialOf(look: Look, colour: number, cutColor?: number): THREE.MeshStandardMaterial {
    const key = `${look} ${colour} ${cutColor ?? ''}`
    const known = made.get(key)
    if (known) {
        return known
    }
    const finish = finishes[look]
    const material = new THREE.MeshStandardMaterial({
        color: colour,
        roughness: finish.roughness,
        metalness: finish.metalness ?? 0,
        side: THREE.DoubleSide,
    })
    material.name = key
    if (cutColor !== undefined) {
        material.userData.cutColor = cutColor
    }
    const texture = textureOf(look)
    if (texture) {
        material.map = texture
        material.bumpMap = texture
        material.bumpScale = finish.relief
    }
    if (finish.paint) {
        // The texture has the colours: the material says its own to what draws it without one.
        material.map = textureOf(look, colour) ?? null
        material.color.set(0xffffff)
        material.userData.colour = colour
    }
    if (look === 'glass') {
        material.transparent = true
        material.opacity = 0.2
        material.depthWrite = false
    } else if (look === 'water') {
        material.transparent = true
        material.opacity = 0.86
    }
    made.set(key, material)
    return material
}

/**
 * The colour a material is known by, even when its texture is what gives it.
 *
 * @param material - A material of the view.
 */
export function colourOf(material: THREE.MeshStandardMaterial): THREE.Color {
    const colour = material.userData.colour as number | undefined
    return colour === undefined ? material.color.clone() : new THREE.Color(colour)
}

/** The colours of the layers of a wall or a slab where it is cut, by their role in either language. */
const layerColours: Record<string, number> = {
    ...both('revêtement', 'cladding', 0x9a5b34),
    ...both('support', 'sheathing', 0xd0a04f),
    ...both('structure', 'structure', 0xf0d58c),
    ...both('isolation', 'insulation', 0xf0a3b5),
    ...both('membrane', 'membrane', 0x3b6fb5),
    ...both('finition', 'finish', 0x8d99a8),
}

/**
 * How a layer that names no material looks once those before it are hidden, by its role; the
 * others are plain, as painted.
 */
const layerFinishes: Record<string, [Look, number]> = {
    ...both<[Look, number]>('support', 'sheathing', ['wood', 0xd2ab6c]),
    ...both<[Look, number]>('isolation', 'insulation', ['fabric', 0xeaa9b4]),
    ...both<[Look, number]>('membrane', 'membrane', ['plain', 0x6f94c4]),
}

/**
 * How a layer looks when it names no material: a look and a colour.
 *
 * @param layer - The layer, or undefined for a solid that has none.
 */
export function finishOf(layer: Layer | undefined): [Look, number] {
    return layerFinishes[layer?.role ?? ''] ?? (layer?.studs ? ['wood', 0xe3c08a] : ['plain', 0xe7e2da])
}

/**
 * The colour of a layer where it is cut.
 *
 * @param layer - The layer, or undefined for a solid that has none.
 */
export function cutColourOf(layer: Layer | undefined): number {
    return layerColours[layer?.role ?? ''] ?? 0x7a7f87
}

// An entry under its French word and its English one.
function both<T>(french: string, english: string, value: T): Record<string, T> {
    return { [french]: value, [english]: value }
}

/** The materials of a project, by their names. */
export class Palette {
    private readonly materials: Map<string, Material>

    /** @param materials - The materials the project names. */
    constructor(materials: Material[]) {
        this.materials = new Map(materials.map((material) => [material.name, material]))
    }

    /**
     * The material of a name, or the one of a look and a colour when there is none of that name.
     *
     * @param name - The name of a material of the project.
     * @param look - The look to fall back to.
     * @param colour - The colour to fall back to.
     * @param cutColor - The colour shown where it is cut.
     */
    get(name: string | undefined, look: Look, colour: number, cutColor?: number): THREE.MeshStandardMaterial {
        const material = name === undefined ? undefined : this.materials.get(name)
        return material ? materialOf(material.look, material.colour, cutColor) : materialOf(look, colour, cutColor)
    }
}

// Draws the texture of a look, in grey or in the colours of a material, the first time it is asked for.
function textureOf(look: Look, colour?: number): THREE.Texture | undefined {
    const finish = finishes[look]
    if (!finish.draw) {
        return undefined
    }
    const key = colour === undefined ? look : `${look} ${colour}`
    const known = textures.get(key)
    if (known) {
        return known
    }
    const canvas = document.createElement('canvas')
    canvas.width = textureSide
    canvas.height = textureSide
    const pen = canvas.getContext('2d')
    if (!pen) {
        return undefined
    }
    if (colour !== undefined && finish.paint) {
        finish.paint(pen, textureSide, colour)
    } else {
        finish.draw(pen, textureSide)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const [width, height] = typeof finish.size === 'number' ? [finish.size, finish.size] : finish.size
    texture.repeat.set(1 / width, 1 / height)
    textures.set(key, texture)
    return texture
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
function drawStains(
    pen: CanvasRenderingContext2D,
    side: number,
    count: number,
    radius: number,
    strength: number,
    flatness = 1,
): void {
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
function drawGrains(pen: CanvasRenderingContext2D, side: number, count: number, size: number, strength: number): void {
    const random = randomFrom(`grains ${count} ${size}`)
    for (let index = 0; index < count; index++) {
        pen.fillStyle = grey(random() < 0.5 ? 0 : 1, strength * random())
        pen.fillRect(random() * side, random() * side, size * (0.5 + random()), size * (0.5 + random()))
    }
}

function drawConcrete(pen: CanvasRenderingContext2D, side: number): void {
    pen.fillStyle = grey(0.96)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 60, 180, 0.05)
    drawGrains(pen, side, 9000, 2, 0.06)
}

// Courses of stones laid flat, of uneven heights and lengths, parted by dark joints.
function drawCourses(
    pen: CanvasRenderingContext2D,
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

function drawStone(pen: CanvasRenderingContext2D, side: number): void {
    drawCourses(pen, side, [16, 62], [50, 330], 4, [0.58, 1], 0.3)
    drawStains(pen, side, 220, 60, 0.16, 0.4)
    drawGrains(pen, side, 26000, 3, 0.14)
}

// Modular bricks in running bond: courses of stretchers, each half a brick past the one under it.
// Without a colour, the relief alone: the joints are hollow.
function drawBrick(pen: CanvasRenderingContext2D, side: number, colour?: number): void {
    const random = randomFrom('brick')
    const scale = side / (bricksAcross * brick.length)
    const [length, course, joint] = [brick.length * scale, brick.course * scale, brick.joint * scale]
    const clay = new THREE.Color(colour ?? 0xffffff)
    pen.fillStyle = colour === undefined ? grey(0.35) : new THREE.Color(mortarColour).getStyle()
    pen.fillRect(0, 0, side, side)
    drawGrains(pen, side, 20000, 2, 0.12)
    for (let row = 0; row < coursesUp; row++) {
        for (let index = 0; index < bricksAcross; index++) {
            const [x, y] = [(index + (row % 2) / 2) * length, row * course]
            const tone = 0.62 + 0.45 * random()
            pen.fillStyle = colour === undefined ? grey(0.9) : clay.clone().multiplyScalar(tone).getStyle()
            // The last brick of every other course goes on at the other edge.
            for (const shift of [0, -side]) {
                pen.beginPath()
                pen.roundRect(x + shift + joint / 2, y + joint / 2, length - joint, course - joint, 1.5)
                pen.fill()
            }
        }
    }
    drawGrains(pen, side, 26000, 3, 0.1)
}

function drawPaving(pen: CanvasRenderingContext2D, side: number): void {
    drawCourses(pen, side, [80, 190], [90, 300], 5, [0.7, 1], 0.42)
    drawStains(pen, side, 160, 80, 0.14)
    drawGrains(pen, side, 12000, 2, 0.08)
}

function drawRock(pen: CanvasRenderingContext2D, side: number): void {
    pen.fillStyle = grey(0.82)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 420, 110, 0.32, 0.25)
    drawStains(pen, side, 200, 60, 0.25)
    drawGrains(pen, side, 30000, 3, 0.18)
}

// The grain runs along the texture, in long streaks.
function drawWood(pen: CanvasRenderingContext2D, side: number): void {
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

// The boards of a deck, along the texture, parted by open gaps; their ends meet on a joist, and not on
// the same one from a board to the next.
function drawBoards(pen: CanvasRenderingContext2D, side: number): void {
    const random = randomFrom('boards')
    const board = side / boardsAcross
    const [gapUp, gapAlong] = [board * (deck.gap / deck.board), (deck.gap / (joistsAlong * deck.joists)) * side]
    for (let row = 0; row < boardsAcross; row++) {
        const y = row * board
        pen.save()
        pen.beginPath()
        pen.rect(0, y, side, board)
        pen.clip()
        pen.fillStyle = grey(0.78 + 0.2 * random())
        pen.fillRect(0, y, side, board)
        for (let streak = 0; streak < 70; streak++) {
            pen.fillStyle = grey(random() < 0.6 ? 0.2 : 1, 0.14 * random())
            const [x, length] = [random() * side, side * (0.1 + random() * 0.4)]
            const [at, height] = [y + random() * board, 1 + random() * 3]
            pen.fillRect(x, at, length, height)
            pen.fillRect(x - side, at, length, height)
        }
        pen.fillStyle = grey(0.08)
        pen.fillRect(0, y, side, gapUp)
        const joist = (row * 5) % joistsAlong
        pen.fillRect((joist / joistsAlong) * side, y, Math.max(2, gapAlong), board)
        pen.restore()
    }
}

// Horizontal siding: each course laps over the one under it, which its lower edge leaves in the shade;
// the ends of the boards meet on a stud, and not on the same one from a course to the next.
function drawSiding(pen: CanvasRenderingContext2D, side: number): void {
    const random = randomFrom('siding')
    const course = side / lapsUp
    for (let row = 0; row < lapsUp; row++) {
        const y = row * course
        const tone = 0.84 + 0.12 * random()
        pen.save()
        pen.beginPath()
        pen.rect(0, y, side, course)
        pen.clip()
        const face = pen.createLinearGradient(0, y, 0, y + course)
        face.addColorStop(0, grey(tone * 0.86))
        face.addColorStop(1, grey(tone * 1.05))
        pen.fillStyle = face
        pen.fillRect(0, y, side, course)
        for (let streak = 0; streak < 40; streak++) {
            pen.fillStyle = grey(random() < 0.6 ? 0.2 : 1, 0.08 * random())
            const [x, length] = [random() * side, side * (0.1 + random() * 0.4)]
            const [at, height] = [y + random() * course, 1 + random() * 2]
            pen.fillRect(x, at, length, height)
            pen.fillRect(x - side, at, length, height)
        }
        pen.fillStyle = grey(0.3)
        pen.fillRect((((row * 5) % studsAlong) / studsAlong) * side, y, 2, course)
        const shade = pen.createLinearGradient(0, y, 0, y + course * 0.16)
        shade.addColorStop(0, grey(0.05, 0.9))
        shade.addColorStop(0.45, grey(0.05, 0.75))
        shade.addColorStop(1, grey(0.05, 0))
        pen.fillStyle = shade
        pen.fillRect(0, y, side, course * 0.16)
        pen.restore()
    }
}

// A moulded sheet without a joint, its finish grained so that it does not slip.
function drawFibreglass(pen: CanvasRenderingContext2D, side: number): void {
    pen.fillStyle = grey(0.92)
    pen.fillRect(0, 0, side, side)
    drawGrains(pen, side, 40000, 5, 0.16)
}

// Extruded planks fitted one in the other: fine ribs along them, and no gap, only the line where they meet.
function drawRibbed(pen: CanvasRenderingContext2D, side: number): void {
    const width = side / planksAcross
    const rib = width / plank.ribs
    pen.fillStyle = grey(0.95)
    pen.fillRect(0, 0, side, side)
    for (let index = 0; index < planksAcross * plank.ribs; index++) {
        pen.fillStyle = grey(index % plank.ribs === 0 ? 0.45 : 0.74)
        pen.fillRect(0, index * rib, side, rib * 0.35)
    }
}

function drawFabric(pen: CanvasRenderingContext2D, side: number): void {
    pen.fillStyle = grey(0.9)
    pen.fillRect(0, 0, side, side)
    for (let line = 0; line < side; line += 16) {
        pen.fillStyle = grey(0, 0.12)
        pen.fillRect(line, 0, 6, side)
        pen.fillRect(0, line, side, 6)
    }
    drawGrains(pen, side, 8000, 4, 0.1)
}

function drawGravel(pen: CanvasRenderingContext2D, side: number): void {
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

function drawGrass(pen: CanvasRenderingContext2D, side: number): void {
    pen.fillStyle = grey(0.82)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 300, 90, 0.28)
    drawGrains(pen, side, 60000, 5, 0.3)
}

function drawWater(pen: CanvasRenderingContext2D, side: number): void {
    pen.fillStyle = grey(0.85)
    pen.fillRect(0, 0, side, side)
    drawStains(pen, side, 500, 90, 0.2, 0.22)
}
