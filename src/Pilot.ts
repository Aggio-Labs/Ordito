// Pilot.ts - what the person asks of the camera, with the fingers, the mouse, the sticks or the
// keyboard: to turn, to move, to slide, to come closer; Fly.ts and Walk.ts make a move of it
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import type { Stick } from './Stick'

/** The turn of the head: radians for a pixel dragged, radians a second for a key held or a stick pushed. */
const turn = { drag: 0.0045, key: 1.8, stick: 1.7 }
/** How much closer a pixel of the wheel comes, or a pixel of a pinch on a trackpad. */
const wheel = { scroll: 0.0012, pinch: 0.01 }
/** The steepest look, up or down: straight up, the camera would not know which way it faces. */
export const steepest = 1.5

/** The keys, by their place on the keyboard, so that WASD is ZQSD on a French one. */
const keys = {
    forward: ['KeyW', 'ArrowUp'],
    back: ['KeyS', 'ArrowDown'],
    left: ['KeyA'],
    right: ['KeyD'],
    up: ['KeyE', 'PageUp'],
    down: ['KeyQ', 'PageDown'],
    turnLeft: ['ArrowLeft'],
    turnRight: ['ArrowRight'],
    fast: ['ShiftLeft', 'ShiftRight'],
} as const

/** What was asked since the last time: each is used once. */
export interface Gestures {
    /** The turn of the head, to the left and upwards, in radians. */
    yaw: number
    pitch: number
    /** The slide of the view under two fingers or the right button, in pixels. */
    slide: THREE.Vector2
    /** How much closer to come, as the logarithm of the growth of what is seen. */
    zoom: number
}

/** A finger or the mouse on the view. */
interface Pointer {
    x: number
    y: number
    /** Whether it slides the view instead of turning the head. */
    isSliding: boolean
}

/** The hands of the person on the view. */
export class Pilot {
    /** Called with the point of the page a slide or a zoom starts at. */
    onAim?: (x: number, y: number) => void
    /** The point of the page the last zoom was made at. */
    readonly aim = new THREE.Vector2()
    /** The keys held. */
    private readonly held = new Set<string>()
    /** The fingers on the view, by their number. */
    private readonly pointers = new Map<number, Pointer>()
    /** What was asked and not yet used. */
    private asked: Gestures = nothing()

    /**
     * @param surface - The canvas, dragged to look around.
     * @param moveStick - The stick that moves: ahead, back and to the sides.
     * @param lookStick - The stick that turns the head.
     */
    constructor(
        private readonly surface: HTMLElement,
        private readonly moveStick: Stick,
        private readonly lookStick: Stick,
    ) {
        this.listenToKeys()
        this.listenToView()
    }

    /** Gives what the fingers and the mouse asked since the last call, and what the stick and the keys turn. */
    take(seconds: number): Gestures {
        const taken = this.asked
        this.asked = nothing()
        taken.yaw += (this.axis('turnLeft') - this.axis('turnRight')) * turn.key * seconds
        // Pushed a little, the stick turns slowly, to aim with care.
        const { push } = this.lookStick
        const pace = push.length() * turn.stick * seconds
        taken.yaw -= push.x * pace
        taken.pitch += push.y * pace
        return taken
    }

    /** The move the stick and the keys ask for: to the right, up, and ahead, one at most in all. */
    get move(): THREE.Vector3 {
        return new THREE.Vector3(
            this.axis('right') - this.axis('left') + this.moveStick.push.x,
            this.axis('up') - this.axis('down'),
            this.axis('forward') - this.axis('back') + this.moveStick.push.y,
        ).clampLength(0, 1)
    }

    /** Whether to go fast. */
    get isFast(): boolean {
        return this.axis('fast') === 1
    }

    /** 1 when a key of a move is held, or else 0. */
    private axis(move: keyof typeof keys): number {
        return keys[move].some((key) => this.held.has(key)) ? 1 : 0
    }

    /** Listens to the keys, but for those typed in the text or that change a list or a slider. */
    private listenToKeys(): void {
        const known = new Set<string>(Object.values(keys).flat())
        window.addEventListener('keydown', (event) => {
            const target = event.target as HTMLElement
            const isTyping = target.isContentEditable || target.matches('input, select, textarea')
            if (known.has(event.code) && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
                this.held.add(event.code)
                event.preventDefault()
            }
        })
        window.addEventListener('keyup', (event) => this.held.delete(event.code))
        window.addEventListener('blur', () => this.held.clear())
    }

    /** One finger turns the head, two slide the view and come closer; so do the mouse and its wheel. */
    private listenToView(): void {
        const { surface, pointers } = this
        surface.addEventListener('pointerdown', (event) => {
            // The keys go to the view, no longer to the list or the text last used.
            ;(document.activeElement as HTMLElement | null)?.blur()
            const isSliding = event.pointerType === 'mouse' && (event.button !== 0 || event.shiftKey)
            pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, isSliding })
            surface.setPointerCapture(event.pointerId)
            if (isSliding || pointers.size === 2) {
                const { middle } = this.pair()
                this.onAim?.(middle.x, middle.y)
            }
        })
        surface.addEventListener('pointermove', (event) => {
            const pointer = pointers.get(event.pointerId)
            if (!pointer) {
                return
            }
            const before = this.pair()
            const [x, y] = [event.clientX - pointer.x, event.clientY - pointer.y]
            pointer.x = event.clientX
            pointer.y = event.clientY
            if (pointers.size === 1 && !pointer.isSliding) {
                // The view follows the finger.
                this.asked.yaw += x * turn.drag
                this.asked.pitch += y * turn.drag
                return
            }
            const after = this.pair()
            this.asked.slide.add(after.middle).sub(before.middle)
            if (before.spread > 0 && after.spread > 0) {
                this.asked.zoom += Math.log(after.spread / before.spread)
                this.aim.copy(after.middle)
            }
        })
        const release = (event: PointerEvent): void => void pointers.delete(event.pointerId)
        surface.addEventListener('pointerup', release)
        surface.addEventListener('pointercancel', release)
        surface.addEventListener('contextmenu', (event) => event.preventDefault())

        let lastWheel = -Infinity
        surface.addEventListener(
            'wheel',
            (event) => {
                event.preventDefault()
                // The turns of a wheel less than a moment apart are one gesture.
                if (event.timeStamp - lastWheel > 250) {
                    this.onAim?.(event.clientX, event.clientY)
                }
                lastWheel = event.timeStamp
                const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY
                // A browser tells a pinch on a trackpad as a wheel turned with Ctrl.
                this.asked.zoom -= pixels * (event.ctrlKey ? wheel.pinch : wheel.scroll)
                this.aim.set(event.clientX, event.clientY)
            },
            { passive: false },
        )
    }

    /** The middle of the first two fingers, and how far apart they are, 0 for one alone. */
    private pair(): { middle: THREE.Vector2; spread: number } {
        const [first, second = first] = this.pointers.values()
        return {
            middle: new THREE.Vector2((first.x + second.x) / 2, (first.y + second.y) / 2),
            spread: Math.hypot(first.x - second.x, first.y - second.y),
        }
    }
}

// Nothing asked.
function nothing(): Gestures {
    return { yaw: 0, pitch: 0, slide: new THREE.Vector2(), zoom: 0 }
}
