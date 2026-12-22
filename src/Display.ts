// Display.ts - the ways the 3D view draws the models: with their materials, in plain colours, with
// hidden lines or as wires, each element as see-through and as tinted as one asks
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { CutBubble } from './CutBubble'
import { heightLinesOf, linesOf } from './Edges'
import type { Item } from './Language/Geometry'
import { colourOf } from './Language/Materials'
import type { Layer } from './Language/Model'
import type { Appearance, Visibility } from './Visibility'

/** The ways the models are drawn, in the order they are offered. */
export const displayModes = ['materials', 'colours', 'hidden', 'wires'] as const

/** A way the models are drawn. */
export type DisplayMode = (typeof displayModes)[number]

/** The colour of the element touched, the brand blue of Aggio Labs, lighter. */
export const pickedColor = 0x3f7bff
/** The colour of the paper the lines are drawn on. */
export const paperColor = 0xfbfbf9
/** The colour of the lines. */
const lineColor = 0x1c2430
/** How faint a line may get: that of an element nearly see-through is still seen. */
const faintest = 0.15

/** How strong the lines are among wires, where all are seen at once: those of leaves, water and studs would hide the rest. */
const wires = { usual: 0.6, faint: 0.15 }

/** What the drawing of a solid depends on. */
interface Drawing {
    mode: DisplayMode
    appearance: Appearance
    isPicked: boolean
}

/** The solid of a mesh as it was built, and what is drawn with it. */
interface Dress {
    material: THREE.Material
    castShadow: boolean
    /** Its lines, worked out the first time they are drawn. */
    lines?: THREE.LineSegments
    /** The twin that fills the depth of a see-through solid, so that only its nearest face shows. */
    veil?: THREE.Mesh
}

/** Draws the models in the mode chosen. */
export class Display {
    /** The mode chosen. */
    mode: DisplayMode = 'materials'
    /** The materials made, by the one they come from and what they are drawn with. */
    private readonly surfaces = new Map<THREE.Material, Map<string, THREE.Material>>()
    /** The materials of the lines, by their colour and their strength. */
    private readonly lines = new Map<string, THREE.LineBasicMaterial>()
    /** The solids drawn so far. */
    private readonly dresses = new WeakMap<THREE.Mesh, Dress>()
    /** The materials of the IFC models, each with its look in colours. */
    private readonly ifcMaterials = new Map<THREE.MeshLambertMaterial, THREE.Color>()

    /** @param bubble - The cut bubble, which every material follows. */
    constructor(private readonly bubble: CutBubble) {}

    /** Whether the mode draws lines. */
    get hasLines(): boolean {
        return this.mode === 'hidden' || this.mode === 'wires'
    }

    /**
     * Draws the model of a text in the mode chosen, each element as its appearance says.
     *
     * @param model - The model of a text.
     * @param visibility - What says how each element appears.
     */
    apply(model: THREE.Object3D, visibility: Visibility): void {
        const visit = (object: THREE.Object3D, above: Item | undefined): void => {
            const item = (object.userData.item as Item | undefined) ?? above
            // What is drawn with a solid is added to its children: it is not one of the model.
            const children = object.children.filter((child) => !child.userData.isDrawing)
            if (object instanceof THREE.Mesh) {
                this.draw(object as THREE.Mesh, {
                    mode: this.mode,
                    appearance: item ? visibility.appearanceOf(item, object.userData.layer as Layer | undefined) : {},
                    isPicked: object.userData.isPicked === true,
                })
            }
            children.forEach((child) => visit(child, item))
        }
        visit(model, undefined)
    }

    // Draws one solid: its surface, its lines and its veil.
    private draw(mesh: THREE.Mesh, drawing: Drawing): void {
        let dress = this.dresses.get(mesh)
        if (!dress) {
            dress = { material: mesh.material as THREE.Material, castShadow: mesh.castShadow }
            this.dresses.set(mesh, dress)
        }
        const opacity = drawing.appearance.opacity ?? 1
        const isDimmed = opacity < 1
        mesh.material = this.surfaceOf(dress.material, drawing)
        mesh.castShadow = dress.castShadow && !isDimmed
        // The most solid first: what is behind a fainter one shows through it. The veils of all
        // those as solid come before their faces, over which the lines are drawn.
        const order = isDimmed ? 10 + Math.round((1 - opacity) * 100) * 3 : 0
        mesh.renderOrder = order && order + 1

        const hasVeil = isDimmed && drawing.mode !== 'wires' && !dress.material.transparent
        if (hasVeil && !dress.veil) {
            dress.veil = veilOf(mesh)
            mesh.add(dress.veil)
        }
        if (dress.veil) {
            dress.veil.visible = hasVeil
            dress.veil.renderOrder = order
            if (hasVeil) {
                dress.veil.material = this.surfaceOf(dress.material, drawing, true)
            }
        }

        const hasLines = drawing.mode === 'hidden' || drawing.mode === 'wires'
        if (hasLines && !dress.lines) {
            dress.lines = drawLines(mesh)
            mesh.add(dress.lines)
        }
        if (dress.lines) {
            dress.lines.visible = hasLines
            dress.lines.renderOrder = order && order + 2
            if (hasLines) {
                const isFaint = mesh.userData.isRound === true || mesh.userData.isEnclosed === true
                const strength = isFaint && !drawing.isPicked ? wires.faint : wires.usual
                dress.lines.material = this.lineMaterial(drawing, drawing.mode === 'wires' ? strength : 1)
            }
        }
    }

    // The material of a surface in a drawing, made once; its own when nothing changes it. The one of
    // its veil fills the depth and shows nothing.
    private surfaceOf(base: THREE.Material, drawing: Drawing, isVeil = false): THREE.Material {
        const { mode, isPicked } = drawing
        const { opacity = 1, tint } = drawing.appearance
        if (mode === 'materials' && !isPicked && opacity === 1 && tint === undefined) {
            return base
        }
        let made = this.surfaces.get(base)
        if (!made) {
            made = new Map()
            this.surfaces.set(base, made)
        }
        const key = mode === 'wires' ? mode : [mode, isPicked, opacity, tint, isVeil].join(' ')
        let material = made.get(key)
        if (!material) {
            material = this.makeSurface(base as THREE.MeshStandardMaterial, drawing)
            material.colorWrite = !isVeil
            made.set(key, material)
        }
        return material
    }

    // Makes the material of a surface for a drawing.
    private makeSurface(base: THREE.MeshStandardMaterial, drawing: Drawing): THREE.Material {
        const { mode, isPicked } = drawing
        const { opacity = 1, tint } = drawing.appearance
        const colour = tint === undefined ? base.color.clone() : new THREE.Color(tint)
        const cutColor = cutColorOf(base, tint)
        let material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial
        if (mode === 'hidden' || mode === 'wires') {
            // The paper is not lit: it is as white in the shade as in the sun.
            const paper = new THREE.Color(paperColor)
            if (tint !== undefined) {
                paper.lerp(colour, 0.45)
            }
            material = new THREE.MeshLambertMaterial({
                color: 0x000000,
                emissive: isPicked ? paper.lerp(new THREE.Color(pickedColor), 0.35) : paper,
                toneMapped: false,
                transparent: base.transparent,
                opacity: base.opacity,
                depthWrite: base.depthWrite,
                userData: { isSheet: base.userData.isSheet as boolean | undefined },
                // The lines lie on the edges of the surface: it is drawn a little behind them, but not so
                // far that the lines behind a thin layer come through it.
                polygonOffset: true,
                polygonOffsetFactor: 0.4,
                polygonOffsetUnits: 1,
            })
            // A surface that is not drawn still answers a touch.
            material.visible = mode === 'hidden'
        } else {
            material = base.clone()
            material.color.copy(colour)
            if (tint !== undefined) {
                // The colours given at the corners, as those of a ground, would change the tint.
                material.vertexColors = false
            }
            if (mode === 'colours') {
                material.map = null
                material.bumpMap = null
            }
            if (base.userData.colour !== undefined && (mode === 'colours' || tint !== undefined)) {
                // Its texture has the colours: without it, the material takes its own, or the tint.
                material.map = null
                material.color.copy(tint === undefined ? colourOf(base) : colour)
            }
            if (isPicked) {
                material.color.lerp(new THREE.Color(pickedColor), 0.6)
            }
        }
        material.side = base.userData.isSheet ? THREE.DoubleSide : this.bubble.sideOf(base)
        material.userData.cutColor = cutColor
        if (opacity < 1) {
            material.userData.isDimmed = !base.transparent
            material.transparent = true
            material.opacity = base.opacity * opacity
        }
        this.bubble.add(material)
        return material
    }

    // The material of the lines in a drawing, of a given strength, made once.
    private lineMaterial({ mode, appearance, isPicked }: Drawing, strength = 1): THREE.LineBasicMaterial {
        const { opacity = 1, tint } = appearance
        // On white paper the surface has the tint, and its lines are the same as the others.
        const colour = isPicked ? pickedColor : mode === 'wires' && tint !== undefined ? tint : lineColor
        const solidity = Math.max(faintest, opacity * strength)
        const key = `${colour} ${solidity}`
        let material = this.lines.get(key)
        if (!material) {
            material = makeLineMaterial(colour, solidity)
            this.bubble.add(material)
            this.lines.set(key, material)
        }
        return material
    }

    /** The material of the lines of an IFC model. */
    get ifcLines(): THREE.LineBasicMaterial {
        return this.lineMaterial({ mode: this.mode, appearance: {}, isPicked: false })
    }

    /**
     * Makes a material of an IFC model follow the mode, from now on. The models make their own
     * materials, which are changed in place.
     *
     * @param material - A material of the model; one of its lines seen from afar is left as it is.
     */
    addIfc(material: THREE.Material): void {
        if (material instanceof THREE.MeshLambertMaterial) {
            this.ifcMaterials.set(material, material.color.clone())
            material.addEventListener('dispose', () => this.ifcMaterials.delete(material))
            this.drawIfc(material)
        }
    }

    /** Draws the IFC models in the mode chosen; they have only colours, and no texture. */
    applyIfc(): void {
        for (const material of this.ifcMaterials.keys()) {
            this.drawIfc(material)
        }
    }

    // Changes a material of an IFC model to the mode chosen.
    private drawIfc(material: THREE.MeshLambertMaterial): void {
        const colour = this.ifcMaterials.get(material)!
        const isPaper = this.hasLines
        material.color.copy(isPaper ? new THREE.Color(0x000000) : colour)
        material.emissive.set(isPaper ? paperColor : 0x000000)
        if (isPaper && colour.equals(new THREE.Color(pickedColor))) {
            material.emissive.lerp(colour, 0.35)
        }
        material.toneMapped = !isPaper
        material.visible = this.mode !== 'wires'
        material.polygonOffset = isPaper
        material.polygonOffsetFactor = isPaper ? 0.4 : 0
        material.polygonOffsetUnits = isPaper ? 1 : 0
        material.needsUpdate = true
    }
}

// The colour a solid is cut in: its own, darkened, unless it has one or it is tinted.
function cutColorOf(base: THREE.MeshStandardMaterial, tint: number | undefined): number {
    if (tint !== undefined) {
        return tint
    }
    return (base.userData.cutColor as number | undefined) ?? colourOf(base).multiplyScalar(0.15).getHex()
}

// Makes something drawn with a solid: it is neither touched, nor walked on, nor a part of the model.
function asDrawing<T extends THREE.Object3D>(object: T): T {
    object.userData.isDrawing = true
    object.raycast = () => undefined
    return object
}

// The veil of a solid: the same solid, or the same copies of it.
function veilOf(mesh: THREE.Mesh): THREE.Mesh {
    if (!(mesh instanceof THREE.InstancedMesh)) {
        return asDrawing(new THREE.Mesh(mesh.geometry))
    }
    const veil = new THREE.InstancedMesh(mesh.geometry as THREE.BufferGeometry, undefined, 0)
    veil.instanceMatrix = mesh.instanceMatrix
    veil.count = mesh.count
    return asDrawing(veil)
}

// The lines of a solid, as many times as it has copies.
function drawLines(mesh: THREE.Mesh): THREE.LineSegments {
    const lines = asDrawing(
        new THREE.LineSegments(
            mesh.userData.isGround
                ? heightLinesOf(mesh.geometry)
                : linesOf(mesh.geometry, mesh.userData.isRound === true),
        ),
    )
    if (mesh instanceof THREE.InstancedMesh) {
        // The renderer draws the copies of anything that says it has some, lines as well.
        Object.assign(lines, {
            isInstancedMesh: true,
            instanceMatrix: mesh.instanceMatrix,
            instanceColor: null,
            morphTexture: null,
            count: mesh.count,
        })
        lines.frustumCulled = false
    }
    return lines
}

// Makes the material of lines, which leaves out the edges of round parts that are not an outline:
// those whose two faces are both seen, or both hidden (see Edges.ts).
function makeLineMaterial(colour: number, opacity: number): THREE.LineBasicMaterial {
    const material = new THREE.LineBasicMaterial({
        color: colour,
        toneMapped: false,
        transparent: opacity < 1,
        opacity,
    })
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
            .replace(
                'void main() {',
                `attribute vec3 faceA;
                attribute vec3 faceB;
                varying float vIsInside;
                float turnedToEye(vec3 face, vec4 place) {
                    #ifdef USE_INSTANCING
                        mat3 copy = mat3(instanceMatrix);
                        face /= vec3(dot(copy[0], copy[0]), dot(copy[1], copy[1]), dot(copy[2], copy[2]));
                        face = copy * face;
                    #endif
                    return dot(normalMatrix * face, isOrthographic ? vec3(0.0, 0.0, 1.0) : -place.xyz);
                }
                void main() {`,
            )
            .replace(
                '#include <project_vertex>',
                `#include <project_vertex>
                vIsInside = turnedToEye(faceA, mvPosition) * turnedToEye(faceB, mvPosition) > 0.0 ? 1.0 : 0.0;`,
            )
        shader.fragmentShader = shader.fragmentShader.replace(
            'void main() {',
            `varying float vIsInside;
            void main() {
                if (vIsInside > 0.5) discard;`,
        )
    }
    return material
}
