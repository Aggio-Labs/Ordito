// Language/Materials.ts - turns the materials of a project of Voice Building Modeling (a look, the way
// it is laid and a colour) into those of the 3D view, with the textures of Patterns.ts
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { standardOf, type Laying, type Look } from './Catalogue'
import type { Layer, Material } from './Model'
import { drawPattern } from './Patterns'

/** The textures drawn so far, by what they show. */
const textures = new Map<string, THREE.Texture | undefined>()

/** The materials made so far, by look, laying and colour: a change of the text makes none again. */
const made = new Map<string, THREE.MeshStandardMaterial>()

/**
 * The material of the view for a look and a colour, made once.
 *
 * @param look - What the surface looks like.
 * @param colour - Its colour.
 * @param cutColor - The colour CutBubble.ts shows where it is cut, or none for its own, darkened.
 * @param laying - How its pieces are laid, or none for the usual way of its look.
 */
export function materialOf(
    look: Look,
    colour: number,
    cutColor?: number,
    laying: Laying | undefined = standardOf(look).laying,
): THREE.MeshStandardMaterial {
    const key = `${look} ${colour} ${cutColor ?? ''} ${JSON.stringify(laying)}`
    const known = made.get(key)
    if (known) {
        return known
    }
    const standard = standardOf(look)
    const material = new THREE.MeshStandardMaterial({
        color: colour,
        roughness: standard.roughness,
        metalness: standard.metalness ?? 0,
        side: THREE.DoubleSide,
    })
    material.name = key
    if (cutColor !== undefined) {
        material.userData.cutColor = cutColor
    }
    const texture = textureOf(look, laying)
    if (texture) {
        material.map = texture
        material.bumpMap = texture
        material.bumpScale = standard.relief ?? 1
    }
    if (texture && laying?.jointColour !== undefined) {
        // The texture has the colours: the material says its own to what draws it without one.
        material.map = textureOf(look, laying, colour) ?? null
        material.color.set(0xffffff)
        material.userData.colour = colour
    }
    if (look === 'glass') {
        material.transparent = true
        material.opacity = 0.2
        material.depthWrite = false
    } else if (look === 'frosted glass' || look === 'glass block') {
        material.transparent = true
        material.opacity = 0.75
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
    ...both<[Look, number]>('support', 'sheathing', ['plywood', 0xd2ab6c]),
    ...both<[Look, number]>('isolation', 'insulation', ['wool', 0xeaa9b4]),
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
        return material
            ? materialOf(material.look, material.colour, cutColor, material.laying)
            : materialOf(look, colour, cutColor)
    }
}

// Draws the texture of a look, in grey or in the colours of a material, the first time it is asked for.
function textureOf(look: Look, laying: Laying | undefined, colour?: number): THREE.Texture | undefined {
    const key = `${look} ${JSON.stringify(laying)} ${colour ?? ''}`
    if (textures.has(key)) {
        return textures.get(key)
    }
    const { grain, edge, tones, isUneven } = standardOf(look)
    const drawn = drawPattern({ grain, edge, tones, isUneven, laying }, colour)
    let texture: THREE.Texture | undefined
    if (drawn) {
        texture = new THREE.CanvasTexture(drawn.canvas)
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 8
        texture.repeat.set(1 / drawn.size[0], 1 / drawn.size[1])
    }
    textures.set(key, texture)
    return texture
}
