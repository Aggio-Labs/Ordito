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
    private readonly radiusUniform = { value: 2 }
    /** The near distance of the camera, by which the shaders move the cut faces closer. */
    private readonly nearUniform = { value: 0.1 }
    /** Whether the bubble cuts. */
    private isEnabled = false

    /**
     * @param near - The near distance of the camera.
     */
    constructor(near: number) {
        this.nearUniform.value = near
    }

    /** The radius of the bubble, in metres. */
    get radius(): number {
        return this.radiusUniform.value
    }

    set radius(radius: number) {
        this.radiusUniform.value = radius
    }

    /** Whether the bubble cuts; the materials are compiled again when it changes. */
    get enabled(): boolean {
        return this.isEnabled
    }

    set enabled(enabled: boolean) {
        if (enabled === this.isEnabled) {
            return
        }
        this.isEnabled = enabled
        for (const [material, side] of this.materials) {
            material.side = enabled ? THREE.DoubleSide : side
            material.needsUpdate = true
        }
    }

    /**
     * Makes a material follow the bubble, from now on; one it already has, or one that is not lit
     * (a line), is left as it is.
     *
     * @param material - A material of a solid.
     */
    add(material: THREE.Material): void {
        const isLit = material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshLambertMaterial
        if (!isLit || this.materials.has(material)) {
            return
        }
        this.materials.set(material, material.side)
        material.addEventListener('dispose', () => this.materials.delete(material))

        const written = material.userData.cutColor as THREE.ColorRepresentation | undefined
        const cutColor = written === undefined ? material.color.clone().multiplyScalar(0.15) : new THREE.Color(written)
        // A sheet, as a leaf, has a back but no inside.
        const hasInside = material.userData.isSheet !== true
        material.onBeforeCompile = (shader) => {
            if (!this.isEnabled) {
                return
            }
            shader.uniforms.bubbleRadius = this.radiusUniform
            shader.uniforms.bubbleNear = this.nearUniform
            shader.uniforms.bubbleColor = { value: cutColor }
            // A see-through solid, as a pane of glass, has no cut face.
            shader.fragmentShader = shader.fragmentShader
                .replace(
                    'void main() {',
                    `uniform float bubbleRadius;
                    uniform float bubbleNear;
                    uniform vec3 bubbleColor;
                    void main() {
                        if (length(vViewPosition) < bubbleRadius) discard;
                        bool isCut = ${hasInside} && !gl_FrontFacing && opacity >= 1.0;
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
        material.customProgramCacheKey = () => (this.isEnabled ? `cut-bubble ${hasInside}` : '')
        if (this.isEnabled) {
            material.side = THREE.DoubleSide
            material.needsUpdate = true
        }
    }
}
