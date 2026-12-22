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
    /** Whether the fingers hold the sticks; or else one turns the head, and two come closer. */
    hasSticks = false
    /** How strongly the camera answers: 1 as it is made, 2 twice as fast. */
    readonly sensitivity = { move: 1, look: 1 }
    /** The keys held. */
    private readonly held = new Set<string>()
    /** The fingers that hold a stick, by their number. */
    private readonly holding = new Map<number, Stick>()
    /** The mouse and the other fingers on the view, by their number. */
    private readonly pointers = new Map<number, Pointer>()
    /** What was asked and not yet used. */
    private asked: Gestures = nothing()

    /**
     * @param surface - The canvas.
     * @param moveStick - The stick of the left half, that moves: ahead, back and to the sides.
     * @param lookStick - The stick of the right half, that turns the head.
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
        const pace = push.length() * turn.stick * this.sensitivity.look * seconds
        taken.yaw -= push.x * pace
        taken.pitch += push.y * pace
        return taken
    }

    /** The move the keys and the stick ask for: to the right, up, and ahead; each is one at most. */
    get move(): THREE.Vector3 {
        const { push } = this.moveStick
        return new THREE.Vector3(
            this.axis('right') - this.axis('left'),
            this.axis('up') - this.axis('down'),
            this.axis('forward') - this.axis('back'),
        )
            .clampLength(0, 1)
            .addScaledVector(new THREE.Vector3(push.x, 0, push.y), this.sensitivity.move)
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

    /**
     * With the sticks, a finger holds the one of its half of the view, and two in the same half slide
     * the view. Without them, one finger turns the head, and two slide the view and come closer. The
     * mouse turns the head, or slides the view with its right button.
     */
    private listenToView(): void {
        const { surface, pointers } = this
        surface.addEventListener('pointerdown', (event) => {
            // The keys go to the view, no longer to the list or the text last used.
            ;(document.activeElement as HTMLElement | null)?.blur()
            window.getSelection()?.removeAllRanges()
            surface.setPointerCapture(event.pointerId)
            const isMouse = event.pointerType === 'mouse'
            if (!isMouse && this.hasSticks && this.holdStick(event)) {
                return
            }
            const isSliding = isMouse ? event.button !== 0 || event.shiftKey : this.hasSticks
            pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, isSliding })
            if (isSliding || pointers.size === 2) {
                const { middle } = this.pair()
                this.onAim?.(middle.x, middle.y)
            }
        })
        surface.addEventListener('pointermove', (event) => {
            const stick = this.holding.get(event.pointerId)
            if (stick) {
                stick.follow(event.clientX, event.clientY)
                return
            }
            const pointer = pointers.get(event.pointerId)
            if (!pointer) {
                return
            }
            const before = this.pair()
            const [x, y] = [event.clientX - pointer.x, event.clientY - pointer.y]
            pointer.x = event.clientX
            pointer.y = event.clientY
            if (pointers.size === 1 && !pointer.isSliding) {
                // The view follows the mouse or the finger.
                this.asked.yaw += x * turn.drag * this.sensitivity.look
                this.asked.pitch += y * turn.drag * this.sensitivity.look
                return
            }
            const after = this.pair()
            this.asked.slide.add(after.middle).sub(before.middle)
            // With the sticks, the thumbs would come closer without meaning to.
            if (!this.hasSticks && before.spread > 0 && after.spread > 0) {
                this.asked.zoom += Math.log(after.spread / before.spread)
                this.aim.copy(after.middle)
            }
        })
        const release = (event: PointerEvent): void => {
            this.holding.get(event.pointerId)?.release()
            this.holding.delete(event.pointerId)
            pointers.delete(event.pointerId)
        }
        surface.addEventListener('pointerup', release)
        surface.addEventListener('pointercancel', release)
        // A finger held still would select the text around the view on an iPad.
        surface.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false })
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

    /**
     * Gives a finger that lands the stick of its half. When another finger holds it already, both
     * let it go to slide the view together: returns false.
     */
    private holdStick(event: PointerEvent): boolean {
        if (this.pointers.size > 0) {
            return false
        }
        const view = this.surface.getBoundingClientRect()
        const stick = event.clientX < view.left + view.width / 2 ? this.moveStick : this.lookStick
        for (const [id, held] of this.holding) {
            if (held === stick) {
                const { x, y } = held.finger
                held.release()
                this.holding.delete(id)
                this.pointers.set(id, { x, y, isSliding: true })
                return false
            }
        }
        this.holding.set(event.pointerId, stick)
        stick.hold(event.clientX, event.clientY)
        return true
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
