// Stick.ts - a stick drawn over the view, pushed with a thumb
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'

/** A stick and where the thumb pushes it. */
export class Stick {
    /** The push: x to the right, y upwards, from -1 to 1. */
    readonly push = new THREE.Vector2()

    /**
     * @param element - The element of the stick, whose first child is its knob.
     */
    constructor(private readonly element: HTMLElement) {
        const slide = (event: PointerEvent): void => {
            const box = element.getBoundingClientRect()
            const half = box.width / 2
            this.set((event.clientX - box.left - half) / half, -(event.clientY - box.top - half) / half)
        }
        element.addEventListener('pointerdown', (event) => {
            element.setPointerCapture(event.pointerId)
            slide(event)
        })
        element.addEventListener('pointermove', (event) => {
            if (element.hasPointerCapture(event.pointerId)) {
                slide(event)
            }
        })
        element.addEventListener('lostpointercapture', () => this.set(0, 0))
    }

    /** Moves the stick and its knob. */
    private set(x: number, y: number): void {
        this.push.set(x, y).clampLength(0, 1)
        const knob = this.element.firstElementChild as HTMLElement
        const reach = (this.element.clientWidth - knob.offsetWidth) / 2
        knob.style.translate = `${this.push.x * reach}px ${-this.push.y * reach}px`
    }
}
