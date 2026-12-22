// CutBubble.ts - the cut bubble: a sphere around the camera inside which nothing is drawn, so that
// one sees into the walls it goes through
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'

/** How much closer than its true place a cut face is drawn, in metres; thinner than any layer. */
const cutOffset = 0.0005

/**
 * The cut bubble. Each material it is given leaves out what is closer to the camera than its
 * radius, and shows the solids it goes through as cut: from the centre of a sphere, the back of a
 * face is seen only where the sphere is inside a solid, so the backs are painted flat, in the cut
 * colour of the material (`userData.cutColor`, or else its own colour darkened).
 */
export class CutBubble {
    /** The materials that follow the bubble, each with the side it draws without it. */
    private readonly materials = new Map<THREE.Material, THREE.Side>()
    /** The radius, shared by the shaders of every material. */
    private readonly radiusUniform = { value: 0 }
    /** Whether the materials now show the solids as cut. */
    private isPainted = false
    /** The near distance of the camera, by which the shaders move the cut faces closer. */
    private readonly nearUniform = { value: 0.1 }
    /** The radius asked for; the shaders get none while the bubble does not cut. */
    private range = 2
    /** Whether the bubble cuts. */
    private isEnabled = false
    /** Whether a plane cuts the models too. */
    private hasPlane = false

    /**
     * @param near - The near distance of the camera.
     */
    constructor(near: number) {
        this.nearUniform.value = near
    }

    /** The radius of the bubble, in metres. */
    get radius(): number {
        return this.range
    }

    set radius(radius: number) {
        this.range = radius
        this.follow()
    }

    /** Whether the bubble cuts. */
    get enabled(): boolean {
        return this.isEnabled
    }

    set enabled(enabled: boolean) {
        this.isEnabled = enabled
        this.follow()
    }

    /** Whether a plane cuts the models, whose solids are then shown as cut in the same way. */
    set planeEnabled(enabled: boolean) {
        this.hasPlane = enabled
        this.follow()
    }

    /** Whether anything cuts the models: the bubble, a plane, or both. */
    get cuts(): boolean {
        return this.isEnabled || this.hasPlane
    }

    // Gives the shaders the radius; the materials are compiled again when the cut starts or ends.
    private follow(): void {
        this.radiusUniform.value = this.isEnabled ? this.range : 0
        if (this.cuts === this.isPainted) {
            return
        }
        this.isPainted = this.cuts
        for (const [material, side] of this.materials) {
            material.side = this.cuts ? THREE.DoubleSide : side
            material.needsUpdate = true
        }
    }

    /**
     * The side a material draws when nothing cuts it.
     *
     * @param material - A material of a solid.
     */
    sideOf(material: THREE.Material): THREE.Side {
        return this.materials.get(material) ?? material.side
    }

    /**
     * Makes a material follow the bubble, from now on; one it already has, or one that is neither
     * lit nor that of lines, is left as it is.
     *
     * @param material - A material of a solid, or of its lines.
     */
    add(material: THREE.Material): void {
        if (material instanceof THREE.LineBasicMaterial && !(material instanceof THREE.LineDashedMaterial)) {
            this.addLines(material)
            return
        }
        const isLit = material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshLambertMaterial
        if (!isLit || this.materials.has(material)) {
            return
        }
        this.materials.set(material, material.side)
        material.addEventListener('dispose', () => this.materials.delete(material))

        const written = material.userData.cutColor as THREE.ColorRepresentation | undefined
        const cutColor =
            written === undefined
                ? new THREE.Color((material.userData.colour as number | undefined) ?? material.color).multiplyScalar(
                      0.15,
                  )
                : new THREE.Color(written)
        // A sheet, as a leaf, has a back but no inside. A see-through solid, as a pane of glass, has no
        // cut face, unless it is one that was made so to look through it.
        const hasInside =
            material.userData.isSheet !== true && (!material.transparent || material.userData.isDimmed === true)
        material.onBeforeCompile = (shader) => {
            if (!this.cuts) {
                return
            }
            shader.uniforms.bubbleRadius = this.radiusUniform
            shader.uniforms.bubbleNear = this.nearUniform
            shader.uniforms.bubbleColor = { value: cutColor }
            shader.fragmentShader = shader.fragmentShader
                .replace(
                    'void main() {',
                    `uniform float bubbleRadius;
                    uniform float bubbleNear;
                    uniform vec3 bubbleColor;
                    void main() {
                        if (length(vViewPosition) < bubbleRadius) discard;
                        bool isCut = ${hasInside} && !gl_FrontFacing;
                        gl_FragDepth = gl_FragCoord.z;
                        if (isCut) {
                            gl_FragDepth -= bubbleNear * ${cutOffset} * gl_FragCoord.w * gl_FragCoord.w;
                        }`,
                )
                .replace(
                    '#include <opaque_fragment>',
                    'if (isCut) outgoingLight = bubbleColor;\n#include <opaque_fragment>',
                )
        }
        material.customProgramCacheKey = () => (this.cuts ? `cut-bubble ${hasInside}` : '')
        if (this.cuts) {
            material.side = THREE.DoubleSide
            material.needsUpdate = true
        }
    }

    // Makes lines stop at the bubble.
    private addLines(material: THREE.LineBasicMaterial): void {
        // What the lines already do to their shader is done first.
        const compile = material.onBeforeCompile.bind(material)
        material.onBeforeCompile = (shader, renderer) => {
            compile(shader, renderer)
            shader.uniforms.bubbleRadius = this.radiusUniform
            shader.vertexShader = shader.vertexShader
                .replace('void main() {', 'varying vec3 vBubblePlace;\nvoid main() {')
                .replace('#include <project_vertex>', '#include <project_vertex>\nvBubblePlace = mvPosition.xyz;')
            shader.fragmentShader = shader.fragmentShader.replace(
                'void main() {',
                `uniform float bubbleRadius;
                varying vec3 vBubblePlace;
                void main() {
                    if (length(vBubblePlace) < bubbleRadius) discard;`,
            )
        }
    }
}
