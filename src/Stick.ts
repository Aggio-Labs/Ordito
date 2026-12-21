// Stick.ts - a stick that starts under a finger wherever it lands on the view, and is pushed from
// there; a small grey dot follows the finger, and nothing shows until it lands
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'

/** How far from where the finger landed, in pixels, the push starts and is the strongest. */
const reach = { least: 6, most: 64 }

/** A stick, and where the finger pushes it. */
export class Stick {
    /** The push: x to the right, y upwards, from -1 to 1. */
    readonly push = new THREE.Vector2()
    /** Where the finger is, on the page. */
    readonly finger = new THREE.Vector2()
    /** Where the finger landed, on the page. */
    private readonly start = new THREE.Vector2()

    /** @param dot - The dot that follows the finger, hidden until it lands. */
    constructor(private readonly dot: HTMLElement) {}

    /** Starts the stick under a finger that lands; it pushes nothing yet. */
    hold(x: number, y: number): void {
        this.start.set(x, y)
        this.dot.hidden = false
        this.follow(x, y)
    }

    /** Follows the finger. */
    follow(x: number, y: number): void {
        this.finger.set(x, y)
        this.push.set(x - this.start.x, this.start.y - y)
        const strength = (this.push.length() - reach.least) / (reach.most - reach.least)
        this.push.setLength(THREE.MathUtils.clamp(strength, 0, 1))
        const view = this.dot.offsetParent?.getBoundingClientRect() ?? new DOMRect()
        this.dot.style.translate = `${x - view.left}px ${y - view.top}px`
    }

    /** Lets the stick go: it pushes nothing, and its dot is hidden. */
    release(): void {
        this.push.set(0, 0)
        this.dot.hidden = true
    }
}
