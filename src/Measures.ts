// Measures.ts - the distances one measures in the model: two ends placed by a touch, each moved with a
// finger, the line between them and its length over the view
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type * as THREE from 'three'
import type { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { make } from './Element'
import { discardLines, drawLines, makeLines, Overlay } from './Overlay'
import type { Snapped } from './Snap'
import { text } from './Text'

/** The colour of a measure. */
const measureColor = 0xe8590c
/** How far above the finger an end is while it is dragged, in pixels: a finger hides what it is on. */
const lift = 56
/** How far a finger moves before it drags, in pixels. */
const leastDrag = 8
/** The cosine of the most two faces lean from each other to be taken as parallel. */
const parallel = 0.9995
/** The cosine of the most a measure between two parallel faces leans to be set square: 25 degrees. */
const nearlySquare = 0.906

/** A place of the model touched. */
export interface Touched {
    place: THREE.Vector3
    /** The way the surface faces, when it is known. */
    normal?: THREE.Vector3
    /** What the place was brought to, when it is not in the middle of a surface. */
    snapped?: Snapped
}

/** What a measure says. */
export interface Length {
    /** The distance, in millimetres. */
    whole: number
    /** How much of it is level, and how much is upright. */
    level: number
    upright: number
    /** Whether it was set square between two parallel faces. */
    isSquare: boolean
}

/** A measure: one end while the second is waited for, then two. */
export interface Measure {
    ends: End[]
    line: LineSegments2
    label: HTMLElement
    /** Nothing until it has its two ends. */
    length?: Length
}

/** An end of a measure, with its handle. */
interface End {
    touched: Touched
    /** Where it is drawn: moved along its face when the measure is set square. */
    place: THREE.Vector3
    handle: HTMLButtonElement
}

/** The measures taken in the model. */
export class Measures {
    /** The measures, in the order they were taken. */
    readonly all: Measure[] = []
    /** Called when a measure is taken, changed or removed. */
    onChange?: () => void
    /** Whether the ends can be moved, or placed. */
    private isActive = false
    /** Where the places of the model are seen. */
    private readonly overlay: Overlay

    /**
     * @param view - The element of the view, which the lengths are laid over.
     * @param scene - The scene the lines are drawn in.
     * @param find - Finds what is seen at a point of the page.
     */
    constructor(
        private readonly view: HTMLElement,
        private readonly scene: THREE.Scene,
        private readonly find: (x: number, y: number) => Promise<Touched | undefined>,
    ) {
        this.overlay = new Overlay(view)
    }

    /** Whether the ends are shown, to be moved; the lengths stay when they are not. */
    get active(): boolean {
        return this.isActive
    }

    set active(isActive: boolean) {
        this.isActive = isActive
        const last = this.all.at(-1)
        if (!isActive && last && !last.length) {
            this.remove(last)
        }
    }

    /** Whether a measure waits for its second end. */
    get isWaiting(): boolean {
        return this.all.length > 0 && this.all[this.all.length - 1].length === undefined
    }

    /**
     * Places the next end: the first of a new measure, or the second of the one that waits for it.
     *
     * @param touched - The place touched.
     */
    place(touched: Touched): void {
        let measure = this.all.at(-1)
        if (!measure || measure.length) {
            measure = { ends: [], line: makeLines(measureColor), label: make('output', '', 'measure-label') }
            measure.label.hidden = true
            this.view.append(measure.label)
            this.scene.add(measure.line)
            this.all.push(measure)
        } else if (measure.ends[0].place.distanceTo(touched.place) < 5e-4) {
            // The same place again measures nothing.
            return
        }
        const handle = make('button', '', 'measure-end')
        handle.type = 'button'
        handle.ariaLabel = text.measures.moveEnd
        handle.hidden = true
        const end = { touched, place: touched.place, handle }
        measure.ends.push(end)
        this.view.append(handle)
        this.listenToHandle(measure, end)
        this.follow(measure)
    }

    /** Takes a measure away. */
    remove(measure: Measure): void {
        this.all.splice(this.all.indexOf(measure), 1)
        this.discard(measure)
        this.onChange?.()
    }

    /** Takes all the measures away. */
    clear(): void {
        this.all.splice(0).forEach((measure) => this.discard(measure))
        this.onChange?.()
    }

    /** Lays the ends and the lengths over their places in the model, after each frame. */
    lay(camera: THREE.PerspectiveCamera): void {
        this.overlay.camera = camera
        for (const { ends, label, length } of this.all) {
            for (const { handle, place } of ends) {
                this.overlay.lay(handle, this.isActive ? place : undefined)
            }
            this.overlay.lay(label, length && middleSeen(ends[0].place, ends[1].place, camera))
        }
    }

    // Works out a measure from where its ends now are, and shows it.
    private follow(measure: Measure): void {
        const [first, second] = measure.ends
        for (const { touched, handle } of measure.ends) {
            handle.dataset.snapped = touched.snapped ?? 'face'
        }
        first.place = first.touched.place
        if (second) {
            const square = squareEnd(first.touched, second.touched)
            second.place = square ?? second.touched.place
            measure.length = lengthOf(first.place, second.place, square !== undefined)
            measure.label.textContent = text.measures.length(measure.length.whole)
        }
        drawLines(measure.line, second ? [first.place, second.place] : [])
        measure.line.visible = second !== undefined
        this.onChange?.()
    }

    // Takes what a measure draws out of the view.
    private discard({ ends, label, line }: Measure): void {
        ends.forEach(({ handle }) => handle.remove())
        label.remove()
        discardLines(line)
    }

    // Moves an end with a finger or the mouse; a touch of it starts or ends another measure there.
    private listenToHandle(measure: Measure, end: End): void {
        const { handle } = end
        let start: { id: number; x: number; y: number } | undefined
        let isDragged = false
        // Only the last place asked for is looked for, once the one before it is found.
        let asked: [number, number] | undefined
        let isLooking = false
        const look = async (): Promise<void> => {
            if (isLooking) {
                return
            }
            isLooking = true
            try {
                while (asked) {
                    const [x, y] = asked
                    asked = undefined
                    const found = await this.find(x, y)
                    if (found && this.all.includes(measure)) {
                        end.touched = found
                        this.follow(measure)
                    }
                }
            } finally {
                isLooking = false
            }
        }
        handle.addEventListener('pointerdown', (event) => {
            if (start || event.button !== 0) {
                return
            }
            handle.setPointerCapture(event.pointerId)
            start = { id: event.pointerId, x: event.clientX, y: event.clientY }
            isDragged = false
        })
        handle.addEventListener('pointermove', (event) => {
            if (start?.id !== event.pointerId) {
                return
            }
            isDragged ||= Math.hypot(event.clientX - start.x, event.clientY - start.y) > leastDrag
            if (isDragged) {
                asked = [event.clientX, event.clientY - (event.pointerType === 'mouse' ? 0 : lift)]
                void look()
            }
        })
        const release = (event: PointerEvent): void => {
            if (start?.id === event.pointerId) {
                start = undefined
            }
        }
        handle.addEventListener('pointerup', (event) => {
            if (start?.id === event.pointerId && !isDragged) {
                this.place({ ...end.touched, place: end.place.clone() })
            }
            release(event)
        })
        handle.addEventListener('pointercancel', release)
        // A finger held still would select the text around the view on an iPad.
        handle.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false })
        handle.addEventListener('contextmenu', (event) => event.preventDefault())
    }
}

// Where the second end goes for the measure to be square to two parallel faces, both touched in their
// middle; nothing when it is not between two such faces.
function squareEnd(first: Touched, second: Touched): THREE.Vector3 | undefined {
    if (!first.normal || !second.normal || first.snapped || second.snapped) {
        return undefined
    }
    const between = second.place.clone().sub(first.place)
    const across = between.dot(first.normal)
    const isBetween = Math.abs(across) > between.length() * nearlySquare
    return Math.abs(first.normal.dot(second.normal)) > parallel && isBetween
        ? first.place.clone().addScaledVector(first.normal, across)
        : undefined
}

// What there is between two places.
function lengthOf(from: THREE.Vector3, to: THREE.Vector3, isSquare: boolean): Length {
    const between = to.clone().sub(from).multiplyScalar(1000)
    return {
        whole: between.length(),
        level: Math.hypot(between.x, between.z),
        upright: Math.abs(between.y),
        isSquare,
    }
}

// The middle of the part of a line that is before the camera, so that its length is read from close.
function middleSeen(
    from: THREE.Vector3,
    to: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
): THREE.Vector3 | undefined {
    const ends = [from, to].map((place) => place.clone().applyMatrix4(camera.matrixWorldInverse))
    let [start, stop] = [0, 1]
    // What is on the inner side of each side of the view, and past the near distance.
    const [across, up] = [1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]]
    const sides = [
        ({ z }: THREE.Vector3) => -z - camera.near,
        ({ x, z }: THREE.Vector3) => -z * across - x,
        ({ x, z }: THREE.Vector3) => -z * across + x,
        ({ y, z }: THREE.Vector3) => -z * up - y,
        ({ y, z }: THREE.Vector3) => -z * up + y,
    ]
    for (const side of sides) {
        const [a, b] = ends.map(side)
        if (a < 0 && b < 0) {
            return undefined
        }
        if (a < 0) {
            start = Math.max(start, a / (a - b))
        } else if (b < 0) {
            stop = Math.min(stop, a / (a - b))
        }
    }
    return start < stop ? from.clone().lerp(to, (start + stop) / 2) : undefined
}
