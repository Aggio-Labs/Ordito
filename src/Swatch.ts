// Swatch.ts - draws a small picture of a material, for the lists where one chooses it
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { finishingOf, standardOf, type Finish, type Laying, type Look } from './Language/Catalogue'
import { drawPattern } from './Language/Patterns'

/** What a picture shows. */
export interface Sample {
    look: Look
    colour: number
    laying?: Laying
    finish?: Finish
}

/** The side of a picture, in pixels: sharp on the screen of a tablet. */
const side = 144

/** How wide a piece of wall a picture shows at least, and at most, in metres. */
const [least, most] = [0.3, 1.2]

/**
 * Draws a material on a square of its own.
 *
 * @param sample - The material.
 */
export function drawSwatch({ look, colour, laying, finish }: Sample): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = side
    canvas.className = 'material-swatch'
    const pen = canvas.getContext('2d')
    if (!pen) {
        return canvas
    }
    const { grain, edge, tones, isUneven, opacity, isMirror, metalness = 0, roughness } = standardOf(look)
    const finishing = finish && finishingOf(finish)
    const style = `#${colour.toString(16).padStart(6, '0')}`
    if (opacity !== undefined) {
        // What one sees through it.
        pen.fillStyle = '#ffffff'
        pen.fillRect(0, 0, side, side)
        pen.strokeStyle = '#5b6572'
        pen.lineWidth = 14
        for (let at = -side; at < side; at += 40) {
            pen.beginPath()
            pen.moveTo(at, side)
            pen.lineTo(at + side, 0)
            pen.stroke()
        }
        pen.globalAlpha = opacity
    }
    pen.fillStyle = style
    pen.fillRect(0, 0, side, side)
    const pattern = { grain, edge, tones, isUneven, laying, strength: finishing?.grain }
    const drawn = drawPattern(pattern, laying ? colour : undefined)
    if (drawn) {
        const { canvas: texture, size } = drawn
        // About four pieces, or a wide view of a grain.
        const span = Math.min(most, Math.max(least, laying ? Math.max(laying.height * 4, laying.length) / 1000 : 0.8))
        const step = [(side * size[0]) / span, (side * size[1]) / span]
        pen.globalCompositeOperation = laying ? 'source-over' : 'multiply'
        for (let x = 0; x < side; x += step[0]) {
            for (let y = 0; y < side; y += step[1]) {
                pen.drawImage(texture, x, y, step[0], step[1])
            }
        }
        pen.globalCompositeOperation = 'source-over'
        // A tablet has little room for drawings: this one is given back at once.
        texture.width = texture.height = 0
    }
    pen.globalAlpha = 1
    const shine = isMirror ? 0.75 : Math.max(0, 0.5 - (finishing?.roughness ?? roughness)) * (0.7 + metalness)
    if (shine > 0.02) {
        const light = pen.createLinearGradient(0, 0, side, side)
        light.addColorStop(0.15, 'rgba(255, 255, 255, 0)')
        light.addColorStop(0.4, `rgba(255, 255, 255, ${shine})`)
        light.addColorStop(0.55, 'rgba(255, 255, 255, 0)')
        pen.fillStyle = light
        pen.fillRect(0, 0, side, side)
    }
    return canvas
}
