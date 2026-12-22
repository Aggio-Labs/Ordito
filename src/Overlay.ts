// Overlay.ts - where the places of the model are seen in the view, for the buttons laid over it, and
// the lines drawn over the model
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'

/** The view, by which a place of the model is found on the page. */
export class Overlay {
    /** The camera at the last frame. */
    camera?: THREE.PerspectiveCamera

    /** @param view - The element of the view. */
    constructor(readonly view: HTMLElement) {}

    /** How many pixels a metre takes at a place, or nothing behind the camera. */
    pixelsAt(place: THREE.Vector3): number | undefined {
        if (!this.camera) {
            return undefined
        }
        const depth = -place.clone().applyMatrix4(this.camera.matrixWorldInverse).z
        const height = this.view.clientHeight
        return depth > 0 ? (this.camera.projectionMatrix.elements[5] * height) / 2 / depth : undefined
    }

    /** Where a place is seen, in pixels from the top left corner of the view, or nothing behind the camera. */
    spotOf(place: THREE.Vector3): THREE.Vector2 | undefined {
        if (!this.camera || this.pixelsAt(place) === undefined) {
            return undefined
        }
        const spot = place.clone().project(this.camera)
        return new THREE.Vector2(
            ((spot.x + 1) / 2) * this.view.clientWidth,
            ((1 - spot.y) / 2) * this.view.clientHeight,
        )
    }

    /** Whether a spot is in the view. */
    isInView({ x, y }: THREE.Vector2): boolean {
        return x >= 0 && y >= 0 && x <= this.view.clientWidth && y <= this.view.clientHeight
    }

    /**
     * Lays an element over a place of the model, or hides it when the place is not seen.
     *
     * @param element - The element, drawn around its own corner.
     * @param place - The place, or nothing to hide it.
     * @returns Whether it is shown.
     */
    lay(element: HTMLElement, place: THREE.Vector3 | undefined): boolean {
        const spot = place && this.spotOf(place)
        const isSeen = spot !== undefined && this.isInView(spot)
        element.hidden = !isSeen
        if (isSeen) {
            element.style.translate = `${spot.x}px ${spot.y}px`
        }
        return isSeen
    }
}

/**
 * Makes lines drawn over the model, whatever hides them. ShaderMaterial leaves out the planes of the
 * renderer unless it is told to follow them, so they are not cut by the cuts.
 *
 * @param color - Their colour.
 */
export function makeLines(color: number): LineSegments2 {
    const material = new LineMaterial({ color, linewidth: 2, transparent: true, depthTest: false })
    material.clipping = false
    material.toneMapped = false
    const lines = new LineSegments2(new LineSegmentsGeometry(), material)
    lines.renderOrder = 1000
    lines.frustumCulled = false
    return lines
}

/**
 * Draws lines by their ends, in the place of those they had.
 *
 * @param lines - The lines, from makeLines.
 * @param ends - The two ends of each.
 */
export function drawLines(lines: LineSegments2, ends: THREE.Vector3[]): void {
    // The size of the buffers never changes, but three.js wants another geometry to draw it again.
    lines.geometry.dispose()
    lines.geometry = new LineSegmentsGeometry().setPositions(ends.flatMap((end) => end.toArray()))
}

/**
 * Takes lines out of the scene for good.
 *
 * @param lines - The lines, from makeLines.
 */
export function discardLines(lines: LineSegments2): void {
    lines.removeFromParent()
    lines.geometry.dispose()
    lines.material.dispose()
}
