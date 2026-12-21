// Walk.ts - the visit: walks through the model at the height of a person, stopped by the walls and
// carried by the floors and the stairs, with the keyboard and the mouse or with the fingers
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'

/** The height of the eyes above the feet, in metres. */
const eyeHeight = 1.65
/** The height of the visitor. */
const bodyHeight = 1.75
/** The room the visitor takes around their centre; a door 700 mm wide lets them through. */
const bodyRadius = 0.25
/** The highest step climbed without stopping. */
const stepHeight = 0.35
/** The speeds, in metres a second: walking, running (Shift), and how fast the eyes climb a step. */
const speed = { walk: 2.2, run: 5, climb: 3 }
/** The turn of the head: radians for a pixel dragged, radians a second for a key held. */
const turn = { drag: 0.0045, key: 1.8 }
/** The distance at which a door opens. */
const doorDistance = 1.6
/** How far a door opens. */
const doorAngle = THREE.MathUtils.degToRad(95)

/** The keys, by their place on the keyboard, so that WASD is ZQSD on a French one. */
const keys = {
    forward: ['KeyW', 'ArrowUp'],
    back: ['KeyS', 'ArrowDown'],
    left: ['KeyA'],
    right: ['KeyD'],
    turnLeft: ['ArrowLeft'],
    turnRight: ['ArrowRight'],
    run: ['ShiftLeft', 'ShiftRight'],
} as const

/**
 * Gathers the triangles of a solid that stops or carries the visitor.
 *
 * @param positions - The corners of its triangles, three numbers each, in the space of the view.
 */
export function makeObstacle(positions: Float32Array): MeshBVH | undefined {
    if (positions.length === 0) {
        return undefined
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return new MeshBVH(geometry)
}

/** The visitor: where they stand, where they look, and what moves them. */
export class Walk {
    /** The solids that stop and carry the visitor. */
    obstacles: MeshBVH[] = []
    /** The doors that open before the visitor, each a group that turns about its hinge. */
    doors: THREE.Object3D[] = []

    /** The place of the feet. */
    private readonly feet = new THREE.Vector3()
    /** The turn of the head, to the left, from the north (-z). */
    private yaw = 0
    /** The tilt of the head, upwards. */
    private pitch = 0
    /** The speed of the fall. */
    private fall = 0
    /** The box of the model: past it the ground is flat, under it nothing carries the visitor. */
    private readonly bounds = new THREE.Box3()
    /** The height of the zero of the project. */
    private zero = 0
    /** The keys held. */
    private readonly held = new Set<string>()
    /** Where the thumb pushes the stick: x to the right, y forwards, from -1 to 1. */
    private readonly push = new THREE.Vector2()
    /** Stops listening to the keyboard, the mouse and the fingers. */
    private listeners?: AbortController

    /**
     * @param surface - The canvas, dragged to look around.
     * @param stick - The stick shown to a finger, whose first child is its knob.
     */
    constructor(
        private readonly surface: HTMLElement,
        private readonly stick: HTMLElement,
    ) {}

    /** Whether a visit is under way. */
    get active(): boolean {
        return this.listeners !== undefined
    }

    /** The place of the eyes. */
    get eye(): THREE.Vector3 {
        return this.feet.clone().setY(this.feet.y + eyeHeight)
    }

    /** The direction of the look. */
    get direction(): THREE.Vector3 {
        return new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'))
    }

    /**
     * Starts a visit: from where the camera is when it is inside the house, or else outside, in
     * front of the side the camera sees.
     *
     * @param bounds - The box of the model.
     * @param house - The box of its walls, smaller than the model when it has a site.
     * @param zero - The height of the zero of the project, where the ground around it is.
     * @param camera - The place of the camera.
     * @param look - The direction it looks in.
     */
    start(bounds: THREE.Box3, house: THREE.Box3, zero: number, camera: THREE.Vector3, look: THREE.Vector3): void {
        this.bounds.copy(bounds)
        this.zero = zero
        const heading = look.clone()
        if (house.containsPoint(camera)) {
            this.feet.copy(camera).setY(Math.max(bounds.min.y, camera.y - eyeHeight))
        } else {
            // From the centre towards the camera, two metres and a half past the box.
            const centre = house.getCenter(new THREE.Vector3())
            const away = camera.clone().sub(centre).setY(0)
            if (away.lengthSq() < 1e-6) {
                away.set(0, 0, 1)
            }
            away.normalize()
            const half = house.getSize(new THREE.Vector3()).multiplyScalar(0.5)
            const reach = Math.min(half.x / Math.abs(away.x || 1e-9), half.z / Math.abs(away.z || 1e-9))
            this.feet.copy(centre).addScaledVector(away, reach + 2.5)
            // On the ground of the site, found from the top of the house down.
            this.feet.y = house.max.y
            this.feet.y = this.floor()
            heading.copy(away).negate()
        }
        this.yaw = Math.atan2(-heading.x, -heading.z)
        this.pitch = 0
        this.fall = 0
        this.listen()
    }

    /** Ends the visit and closes the doors. */
    stop(): void {
        this.listeners?.abort()
        this.listeners = undefined
        this.held.clear()
        this.setPush(0, 0)
        for (const door of this.doors) {
            this.turnDoor(door, 0)
        }
    }

    /**
     * Moves the visitor and the doors.
     *
     * @param elapsed - The time since the last call, in seconds.
     */
    update(elapsed: number): void {
        // A long pause, as when the page was hidden, is not walked at once.
        const seconds = Math.min(elapsed, 0.1)
        this.yaw += (this.axis('turnLeft') - this.axis('turnRight')) * turn.key * seconds

        const side = THREE.MathUtils.clamp(this.axis('right') - this.axis('left') + this.push.x, -1, 1)
        const ahead = THREE.MathUtils.clamp(this.axis('forward') - this.axis('back') + this.push.y, -1, 1)
        const move = new THREE.Vector3(side, 0, -ahead).clampLength(0, 1)
        move.multiplyScalar((this.axis('run') ? speed.run : speed.walk) * seconds)
        move.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.yaw)

        // In steps shorter than the visitor is wide, so that no wall is jumped over.
        const steps = Math.max(1, Math.ceil(move.length() / (bodyRadius / 2)))
        for (let i = 0; i < steps; i++) {
            this.feet.addScaledVector(move, 1 / steps)
            this.pushOut()
        }
        this.settle(seconds)
        this.swingDoors(seconds)
    }

    /** 1 when a key of a move is held, or else 0. */
    private axis(move: keyof typeof keys): number {
        return keys[move].some((key) => this.held.has(key)) ? 1 : 0
    }

    /** Pushes the visitor out of the walls, sideways only; what is lower than a step is climbed. */
    private pushOut(): void {
        const body = new THREE.Line3()
        const box = new THREE.Box3()
        const onTriangle = new THREE.Vector3()
        const onBody = new THREE.Vector3()
        for (const obstacle of this.obstacles) {
            body.start.copy(this.feet).setY(this.feet.y + stepHeight + bodyRadius)
            body.end.copy(this.feet).setY(this.feet.y + bodyHeight - bodyRadius)
            obstacle.shapecast({
                intersectsBounds: (bounds) => {
                    box.setFromPoints([body.start, body.end]).expandByScalar(bodyRadius)
                    return bounds.intersectsBox(box)
                },
                intersectsTriangle: (triangle) => {
                    const distance = triangle.closestPointToSegment(body, onTriangle, onBody)
                    if (distance < bodyRadius) {
                        const out = onBody.sub(onTriangle).setY(0)
                        if (out.lengthSq() > 1e-12) {
                            out.setLength(bodyRadius - distance)
                            body.start.add(out)
                            body.end.add(out)
                        }
                    }
                    return false
                },
            })
            this.feet.x = body.start.x
            this.feet.z = body.start.z
        }
    }

    /** Sets the feet on the floor under them, climbs to it, or falls to it. */
    private settle(seconds: number): void {
        const floor = this.floor()
        if (this.feet.y <= floor) {
            this.feet.y = Math.min(floor, this.feet.y + speed.climb * seconds)
            this.fall = 0
        } else if (this.feet.y - floor <= stepHeight && this.fall === 0) {
            this.feet.y = Math.max(floor, this.feet.y - speed.climb * seconds)
        } else {
            this.fall += 9.81 * seconds
            this.feet.y = Math.max(floor, this.feet.y - this.fall * seconds)
            if (this.feet.y === floor) {
                this.fall = 0
            }
        }
    }

    /** The height of the highest floor under the visitor, no higher than a step. */
    private floor(): number {
        const above = stepHeight + 0.05
        const ray = new THREE.Ray(this.feet.clone().setY(this.feet.y + above), new THREE.Vector3(0, -1, 0))
        let floor = this.ground()
        for (const obstacle of this.obstacles) {
            const hit = obstacle.raycastFirst(ray, THREE.DoubleSide)
            if (hit) {
                floor = Math.max(floor, hit.point.y)
            }
        }
        return floor
    }

    /**
     * The height of the ground where the model has no floor: the zero of the project around it, when
     * it stands there, and its lowest point inside it, so that one can go down to a basement.
     */
    private ground(): number {
        const { min, max } = this.bounds
        const { x, z } = this.feet
        const isInside = x > min.x && x < max.x && z > min.z && z < max.z
        return isInside || min.y > this.zero || max.y < this.zero ? min.y : this.zero
    }

    /** Opens the doors near the visitor, away from them, and closes the others. */
    private swingDoors(seconds: number): void {
        for (const door of this.doors) {
            const leaf = door.children[0]
            // The middle of the closed leaf, and the visitor, seen from the hinge of the closed door.
            const angle = (door.userData.angle as number | undefined) ?? 0
            const place = door.worldToLocal(this.feet.clone())
            place.applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle)
            const isNear =
                Math.hypot(place.x - leaf.position.x, place.z - leaf.position.z) < doorDistance &&
                Math.abs(place.y) < bodyHeight
            const target = isNear ? (angle === 0 ? Math.sign(place.z || 1) : Math.sign(angle)) * doorAngle : 0
            const reach = 3.5 * seconds
            this.turnDoor(door, angle + THREE.MathUtils.clamp(target - angle, -reach, reach))
        }
    }

    /** Turns a door about its hinge, to an angle from closed. */
    private turnDoor(door: THREE.Object3D, angle: number): void {
        const last = (door.userData.angle as number | undefined) ?? 0
        door.rotateY(angle - last)
        door.userData.angle = angle
    }

    /** Moves the stick, from -1 to 1 each way, and its knob. */
    private setPush(x: number, y: number): void {
        this.push.set(x, y).clampLength(0, 1)
        const knob = this.stick.firstElementChild as HTMLElement
        const reach = (this.stick.clientWidth - knob.offsetWidth) / 2
        knob.style.translate = `${this.push.x * reach}px ${-this.push.y * reach}px`
    }

    /** Listens to the keyboard, to the drags on the view, and to the stick. */
    private listen(): void {
        this.listeners?.abort()
        this.listeners = new AbortController()
        const { signal } = this.listeners
        const known = new Set<string>(Object.values(keys).flat())

        window.addEventListener(
            'keydown',
            (event) => {
                const target = event.target as HTMLElement
                const isTyping = target.isContentEditable || target.tagName === 'INPUT'
                if (known.has(event.code) && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
                    this.held.add(event.code)
                    event.preventDefault()
                }
            },
            { signal },
        )
        window.addEventListener('keyup', (event) => this.held.delete(event.code), { signal })
        window.addEventListener('blur', () => this.held.clear(), { signal })

        // One finger, or the mouse, looks around: the view follows it.
        let looking: { id: number; x: number; y: number } | undefined
        this.surface.addEventListener(
            'pointerdown',
            (event) => {
                looking ??= { id: event.pointerId, x: event.clientX, y: event.clientY }
                this.surface.setPointerCapture(event.pointerId)
            },
            { signal },
        )
        this.surface.addEventListener(
            'pointermove',
            (event) => {
                if (looking?.id !== event.pointerId) {
                    return
                }
                this.yaw += (event.clientX - looking.x) * turn.drag
                this.pitch = THREE.MathUtils.clamp(this.pitch + (event.clientY - looking.y) * turn.drag, -1.45, 1.45)
                looking = { id: event.pointerId, x: event.clientX, y: event.clientY }
            },
            { signal },
        )
        const release = (event: PointerEvent): void => {
            if (looking?.id === event.pointerId) {
                looking = undefined
            }
        }
        this.surface.addEventListener('pointerup', release, { signal })
        this.surface.addEventListener('pointercancel', release, { signal })

        // Another finger pushes the stick at the same time.
        const slide = (event: PointerEvent): void => {
            const box = this.stick.getBoundingClientRect()
            const half = box.width / 2
            this.setPush((event.clientX - box.left - half) / half, -(event.clientY - box.top - half) / half)
        }
        this.stick.addEventListener(
            'pointerdown',
            (event) => {
                this.stick.setPointerCapture(event.pointerId)
                slide(event)
            },
            { signal },
        )
        this.stick.addEventListener(
            'pointermove',
            (event) => {
                if (this.stick.hasPointerCapture(event.pointerId)) {
                    slide(event)
                }
            },
            { signal },
        )
        this.stick.addEventListener('lostpointercapture', () => this.setPush(0, 0), { signal })
    }
}
