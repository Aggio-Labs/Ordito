// Sections.ts - the cuts one places in the model: planes and a box, each with handles over the view
// that a finger drags to move it
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { make } from './Element'
import { text } from './Text'

const up = new THREE.Vector3(0, 1, 0)
/** The colour of the outline of a cut. */
const outlineColor = 0x2f6bff
/** How far into the surface touched a plane is placed, in metres: past the first layers of a wall. */
const depthPlaced = 0.05
/** Half of each side of a new box, and the least it can be made, in metres. */
const boxHalf = { placed: 1.5, least: 0.05 }
/** How far a key moves a handle, in metres. */
const keyStep = 0.1
/** An axis seen shorter than this share of its length is followed by moving up and down. */
const leastSeen = 0.35
/** How close to a handle a touch is taken for a missed one, in pixels. */
const nearHandle = 56

/** What is cut: all that is on one side of a plane, or all that is out of a box. */
export type CutKind = 'plane' | 'box'

/** A cut placed in the model. */
export interface Cut {
    kind: CutKind
    /** What hides the model: the half behind each plane is not drawn. */
    planes: THREE.Plane[]
    /** The handles that move it, over the view. */
    handles: Handle[]
    outline: LineSegments2
    /** Puts the planes and the outline where the cut now is. */
    follow: () => void
    /** Lays a plane another way through the same place; a box has no other way. */
    turn?: () => void
    /** Shows the other side of a plane. */
    flip?: () => void
}

/** A handle of a cut. */
interface Handle {
    button: HTMLButtonElement
    /** Where it is in the model. */
    place: () => THREE.Vector3
    /** The way it goes, or nothing when it follows the finger in every way. */
    axis?: () => THREE.Vector3
    /** Whether it is on a face, that one can see from behind. */
    hasBack?: boolean
    /** Moves it by a step in the model. */
    move: (step: THREE.Vector3) => void
}

/** The cuts one places in the model. */
export class Sections {
    /** The cuts, in the order they were placed. */
    readonly cuts: Cut[] = []
    /** What the next touch of the model places. */
    placing?: CutKind
    /** Called once a cut is placed by a touch. */
    onPlace?: (kind: CutKind) => void
    /** Called when a cut is added or taken away. */
    onChange?: () => void
    /** Whether the handles and the outlines are shown. */
    private isShown = false
    /** Whether a cut moved since it was last asked. */
    private hasMoved = false
    /** The camera at the last frame, by which a finger moves the handles. */
    private camera?: THREE.PerspectiveCamera

    /**
     * @param view - The element of the view, which the handles are laid over.
     * @param scene - The scene the outlines are drawn in.
     * @param bounds - Gives the box of what is cut, by which the outline of a plane is as wide.
     */
    constructor(
        private readonly view: HTMLElement,
        private readonly scene: THREE.Scene,
        private readonly bounds: () => THREE.Box3,
    ) {}

    /** The planes of all the cuts. */
    get planes(): THREE.Plane[] {
        return this.cuts.flatMap((cut) => cut.planes)
    }

    /** Whether there is a box: a second one would leave only what both hold. */
    get hasBox(): boolean {
        return this.cuts.some((cut) => cut.kind === 'box')
    }

    /** Whether the handles and the outlines are shown; the cuts stay when they are not. */
    get shown(): boolean {
        return this.isShown
    }

    set shown(isShown: boolean) {
        this.isShown = isShown
        for (const cut of this.cuts) {
            cut.outline.visible = isShown
        }
        if (this.camera) {
            this.layHandles(this.camera)
        }
    }

    /** Whether a cut moved since the last call. */
    takeMoved(): boolean {
        const { hasMoved } = this
        this.hasMoved = false
        return hasMoved
    }

    /**
     * Places what is waiting to be, on a surface.
     *
     * @param point - The point touched.
     * @param normal - The way the surface faces.
     * @param eye - Where one looks from: a plane hides what is on this side.
     */
    place(point: THREE.Vector3, normal: THREE.Vector3, eye: THREE.Vector3): void {
        const kind = this.placing
        this.placing = undefined
        if (kind === 'plane') {
            this.add(this.makePlane(point, normal, eye))
        } else if (kind === 'box') {
            this.add(this.makeBox(point, normal))
        }
        if (kind) {
            this.onPlace?.(kind)
        }
    }

    /** Takes a cut away. */
    remove(cut: Cut): void {
        this.cuts.splice(this.cuts.indexOf(cut), 1)
        this.discard(cut)
        this.onChange?.()
    }

    /** Takes all the cuts away, as when another project is opened. */
    clear(): void {
        this.placing = undefined
        this.cuts.splice(0).forEach((cut) => this.discard(cut))
        this.onChange?.()
    }

    /** Whether a point of the page is so close to a handle that it was meant for it. */
    isNearHandle(x: number, y: number): boolean {
        return this.cuts
            .flatMap((cut) => cut.handles)
            .filter(({ button }) => !button.hidden)
            .some(({ button }) => {
                const box = button.getBoundingClientRect()
                return Math.hypot(x - box.x - box.width / 2, y - box.y - box.height / 2) < nearHandle
            })
    }

    /** Lays the handles over their places in the model, after each frame. */
    layHandles(camera: THREE.PerspectiveCamera): void {
        this.camera = camera
        for (const { button, place, axis, hasBack } of this.cuts.flatMap((cut) => cut.handles)) {
            const spot = this.isShown ? this.spotOf(place()) : undefined
            const isSeen = spot !== undefined && this.isInView(spot)
            button.hidden = !isSeen
            if (!isSeen) {
                continue
            }
            button.style.translate = `${spot.x}px ${spot.y}px`
            // The handles of the faces seen are over those of the faces behind.
            button.classList.toggle('behind', hasBack === true && axis !== undefined && isAway(axis(), place(), camera))
            const way = axis && this.wayOf(place(), axis())
            if (way) {
                const angle = way.isAcross ? Math.atan2(way.seen.y, way.seen.x) : Math.PI / 2
                button.style.setProperty('--way', `${angle}rad`)
            }
        }
    }

    // Adds a cut and shows it.
    private add(cut: Cut): void {
        cut.follow()
        cut.outline.visible = this.isShown
        this.scene.add(cut.outline)
        this.view.append(...cut.handles.map(({ button }) => button))
        this.cuts.push(cut)
        this.onChange?.()
    }

    // Takes what a cut draws out of the view.
    private discard(cut: Cut): void {
        cut.handles.forEach(({ button }) => button.remove())
        cut.outline.removeFromParent()
        cut.outline.geometry.dispose()
        cut.outline.material.dispose()
    }

    // Makes a plane laid on a surface, which can be turned across it.
    private makePlane(point: THREE.Vector3, surface: THREE.Vector3, eye: THREE.Vector3): Cut {
        const ways = waysFrom(surface)
        let way = 0
        // The side that is hidden, first the one of the camera.
        const hidden = new THREE.Vector3()
        const face = (from: THREE.Vector3): void => {
            hidden.copy(ways[way])
            if (hidden.dot(from.clone().sub(anchor)) < 0) {
                hidden.negate()
            }
        }
        const anchor = point.clone()
        face(eye)
        anchor.addScaledVector(hidden, -depthPlaced)

        const plane = new THREE.Plane()
        const outline = makeOutline()
        const follow = (): void => {
            plane.setFromNormalAndCoplanarPoint(hidden.clone().negate(), anchor)
            draw(outline, frameOf(this.bounds(), anchor, hidden))
            this.hasMoved = true
        }
        // A handle out of the view comes back to its middle, on the same plane.
        const place = (): THREE.Vector3 => {
            const spot = this.spotOf(anchor)
            if ((spot && this.isInView(spot)) || !this.camera) {
                return anchor
            }
            const ahead = new THREE.Ray(this.camera.position, this.camera.getWorldDirection(new THREE.Vector3()))
            const met = ahead.intersectPlane(plane, new THREE.Vector3())
            return met && this.bounds().expandByScalar(1).containsPoint(met) ? met : anchor
        }
        const handle: Handle = {
            button: this.makeHandle(text.cuts.movePlane, 'cut-handle'),
            place,
            axis: () => hidden,
            move: (step) => {
                anchor.add(step)
                follow()
            },
        }
        this.listenToHandle(handle)
        return {
            kind: 'plane',
            planes: [plane],
            handles: [handle],
            outline,
            follow,
            turn: () => {
                anchor.copy(place())
                way = (way + 1) % ways.length
                face(this.camera?.position ?? eye)
                follow()
            },
            flip: () => {
                hidden.negate()
                follow()
            },
        }
    }

    // Makes a box around a point, square to the wall touched, with a handle on each face and one in
    // its middle.
    private makeBox(point: THREE.Vector3, surface: THREE.Vector3): Cut {
        const [heading, side] = level(surface)
        const axes = [side, up.clone(), heading]
        const half = [boxHalf.placed, boxHalf.placed, boxHalf.placed]
        const middle = point.clone()
        const faces = axes.flatMap((axis, index) =>
            [-1, 1].map((sign) => ({ index, out: axis.clone().multiplyScalar(sign) })),
        )
        const planes = faces.map(() => new THREE.Plane())
        const outline = makeOutline()
        const placeOf = ({ index, out }: (typeof faces)[number]): THREE.Vector3 =>
            middle.clone().addScaledVector(out, half[index])
        const follow = (): void => {
            faces.forEach((face, index) => {
                planes[index].setFromNormalAndCoplanarPoint(face.out.clone().negate(), placeOf(face))
            })
            draw(outline, edgesOf(middle, axes, half))
            this.hasMoved = true
        }
        const handles: Handle[] = faces.map((face) => ({
            button: this.makeHandle(text.cuts.moveFace, 'cut-handle'),
            place: () => placeOf(face),
            axis: () => face.out,
            hasBack: true,
            move: (step) => {
                // The face across from it stays where it is.
                const by = Math.max(step.dot(face.out) / 2, boxHalf.least - half[face.index])
                half[face.index] += by
                middle.addScaledVector(face.out, by)
                follow()
            },
        }))
        handles.push({
            button: this.makeHandle(text.cuts.moveBox, 'cut-handle whole'),
            place: () => middle,
            move: (step) => {
                middle.add(step)
                follow()
            },
        })
        handles.forEach((handle) => this.listenToHandle(handle))
        return { kind: 'box', planes, handles, outline, follow }
    }

    // Makes the button of a handle, hidden until it is laid.
    private makeHandle(words: string, className: string): HTMLButtonElement {
        const button = make('button', '', className)
        button.type = 'button'
        button.title = words
        button.ariaLabel = words
        button.hidden = true
        return button
    }

    // Moves a handle with a finger, the mouse or the arrows of the keyboard.
    private listenToHandle(handle: Handle): void {
        const { button, place, axis, move } = handle
        let last: { id: number; x: number; y: number; isAcross: boolean } | undefined
        button.addEventListener('pointerdown', (event) => {
            if (last || event.button !== 0) {
                return
            }
            button.setPointerCapture(event.pointerId)
            // The way the finger is followed stays the same until it leaves.
            const isAcross = axis ? this.wayOf(place(), axis())?.isAcross === true : false
            last = { id: event.pointerId, x: event.clientX, y: event.clientY, isAcross }
        })
        button.addEventListener('pointermove', (event) => {
            if (last?.id !== event.pointerId) {
                return
            }
            const drag = new THREE.Vector2(event.clientX - last.x, event.clientY - last.y)
            last.x = event.clientX
            last.y = event.clientY
            const step = this.stepOf(drag, place(), axis?.(), last.isAcross)
            if (step) {
                move(step)
            }
        })
        const release = (event: PointerEvent): void => {
            if (last?.id === event.pointerId) {
                last = undefined
            }
        }
        button.addEventListener('pointerup', release)
        button.addEventListener('pointercancel', release)
        // A finger held still would select the text around the view on an iPad.
        button.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false })
        button.addEventListener('contextmenu', (event) => event.preventDefault())
        button.addEventListener('keydown', (event) => {
            const sign = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key]
            if (sign !== undefined && axis) {
                event.preventDefault()
                event.stopPropagation()
                move(
                    axis()
                        .clone()
                        .multiplyScalar(sign * keyStep),
                )
            }
        })
    }

    // Works out how far a drag of the finger, in pixels, moves a place in the model.
    private stepOf(
        drag: THREE.Vector2,
        place: THREE.Vector3,
        axis: THREE.Vector3 | undefined,
        isAcross: boolean,
    ): THREE.Vector3 | undefined {
        const { camera } = this
        const pixels = this.pixelsAt(place)
        if (!camera || pixels === undefined) {
            return undefined
        }
        if (!axis) {
            return new THREE.Vector3(drag.x, -drag.y, 0).divideScalar(pixels).applyQuaternion(camera.quaternion)
        }
        const way = this.wayOf(place, axis)
        if (isAcross && way && way.seen.lengthSq() > 0) {
            // No faster than the axis is seen at its shortest, when it is turned to the eye meanwhile.
            const least = (pixels * leastSeen) ** 2
            return axis.clone().multiplyScalar(drag.dot(way.seen) / Math.max(way.seen.lengthSq(), least))
        }
        // Seen from its end, the axis is followed by pushing up, away from the eye, and pulling down.
        const isAway = axis.dot(camera.getWorldDirection(new THREE.Vector3())) >= 0
        return axis.clone().multiplyScalar(((isAway ? -1 : 1) * drag.y) / pixels)
    }

    // How an axis is seen from a place: the pixels a metre of it takes, and whether that is enough to
    // follow it.
    private wayOf(place: THREE.Vector3, axis: THREE.Vector3): { seen: THREE.Vector2; isAcross: boolean } | undefined {
        const pixels = this.pixelsAt(place)
        if (pixels === undefined) {
            return undefined
        }
        const step = 1 / pixels
        const from = this.spotOf(place)
        const to = this.spotOf(place.clone().addScaledVector(axis, step))
        if (!from || !to) {
            return undefined
        }
        const seen = to.sub(from).divideScalar(step)
        return { seen, isAcross: seen.length() > pixels * leastSeen }
    }

    // How many pixels a metre takes at a place, or nothing behind the camera.
    private pixelsAt(place: THREE.Vector3): number | undefined {
        if (!this.camera) {
            return undefined
        }
        const depth = -place.clone().applyMatrix4(this.camera.matrixWorldInverse).z
        const height = this.view.clientHeight
        return depth > 0 ? (this.camera.projectionMatrix.elements[5] * height) / 2 / depth : undefined
    }

    // Where a place is seen, in pixels from the top left corner of the view, or nothing behind the camera.
    private spotOf(place: THREE.Vector3): THREE.Vector2 | undefined {
        if (!this.camera || this.pixelsAt(place) === undefined) {
            return undefined
        }
        const spot = place.clone().project(this.camera)
        return new THREE.Vector2(
            ((spot.x + 1) / 2) * this.view.clientWidth,
            ((1 - spot.y) / 2) * this.view.clientHeight,
        )
    }

    // Whether a spot is in the view.
    private isInView({ x, y }: THREE.Vector2): boolean {
        return x >= 0 && y >= 0 && x <= this.view.clientWidth && y <= this.view.clientHeight
    }
}

// Whether a face looks away from the camera.
function isAway(out: THREE.Vector3, place: THREE.Vector3, camera: THREE.Camera): boolean {
    return out.dot(place.clone().sub(camera.position)) > 0
}

// The way a surface faces on the level, and the way to its side; those of the grid for a floor.
function level(surface: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
    const isFlat = Math.abs(surface.y) > 0.966
    const heading = isFlat ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(surface.x, 0, surface.z).normalize()
    return [heading, new THREE.Vector3().crossVectors(up, heading)]
}

// The ways a plane can be laid through a surface: along it first, then across it, then level. A
// nearly flat surface, as a rough ground, is taken as level.
function waysFrom(surface: THREE.Vector3): THREE.Vector3[] {
    const [heading, side] = level(surface)
    if (Math.abs(surface.y) > 0.966) {
        return [up.clone(), heading, side]
    }
    const ways = [heading, side, up.clone()]
    return Math.abs(surface.y) > 0.1 ? [surface.clone().normalize(), ...ways] : ways
}

// Makes the outline of a cut: ShaderMaterial leaves out the planes of the renderer unless it is told
// to follow them, so the outline is not cut by its own cut.
function makeOutline(): LineSegments2 {
    const material = new LineMaterial({ color: outlineColor, linewidth: 2, transparent: true, depthTest: false })
    material.clipping = false
    material.toneMapped = false
    const outline = new LineSegments2(new LineSegmentsGeometry(), material)
    outline.renderOrder = 1000
    outline.frustumCulled = false
    return outline
}

// Draws an outline by the ends of its lines.
function draw(outline: LineSegments2, ends: THREE.Vector3[]): void {
    // The size of the buffers never changes, but three.js wants another geometry to draw it again.
    outline.geometry.dispose()
    outline.geometry = new LineSegmentsGeometry().setPositions(ends.flatMap((end) => end.toArray()))
}

// The frame of a plane, as wide as what it cuts.
function frameOf(bounds: THREE.Box3, anchor: THREE.Vector3, normal: THREE.Vector3): THREE.Vector3[] {
    const across = new THREE.Vector3().crossVectors(Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up, normal)
    across.normalize()
    const along = new THREE.Vector3().crossVectors(normal, across)
    const box = bounds.clone().expandByPoint(anchor).expandByScalar(0.3)
    const spans = [across, along].map((axis) => {
        const reaches = cornersOf(box).map((corner) => corner.sub(anchor).dot(axis))
        return [Math.min(...reaches), Math.max(...reaches)]
    })
    const [[left, right], [low, high]] = spans
    const corners = [
        [left, low],
        [right, low],
        [right, high],
        [left, high],
    ].map(([x, y]) => anchor.clone().addScaledVector(across, x).addScaledVector(along, y))
    return corners.flatMap((corner, index) => [corner, corners[(index + 1) % 4]])
}

// The corners of a box.
function cornersOf({ min, max }: THREE.Box3): THREE.Vector3[] {
    return [min.x, max.x].flatMap((x) =>
        [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))),
    )
}

// The twelve edges of a turned box, by their ends.
function edgesOf(middle: THREE.Vector3, axes: THREE.Vector3[], half: number[]): THREE.Vector3[] {
    const at = (signs: number[]): THREE.Vector3 =>
        signs.reduce((point, sign, index) => point.addScaledVector(axes[index], sign * half[index]), middle.clone())
    return [0, 1, 2].flatMap((axis) =>
        [-1, 1].flatMap((first) =>
            [-1, 1].flatMap((second) =>
                [-1, 1].map((end) => {
                    const signs = [first, second]
                    signs.splice(axis, 0, end)
                    return at(signs)
                }),
            ),
        ),
    )
}
