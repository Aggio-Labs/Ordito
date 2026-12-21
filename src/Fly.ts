// Fly.ts - the flight: the camera turns on itself and goes where it looks, through everything, as a
// bird would; it is how the model is looked at when it is not visited on foot
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { steepest, type Pilot } from './Pilot'

/** The speed of the stick and the keys, in metres a second: near the model, and at most. */
const speed = { near: 3, far: 60, fast: 3 }
/** The least and the most distance a slide and a zoom go by, in metres. */
const reach = { least: 2, most: 300 }

/** The camera in flight. */
export class Fly {
    /** The distance of what the last gesture was made on: a slide keeps it under the fingers. */
    private depth = 20

    /**
     * @param pilot - What the person asks for.
     */
    constructor(private readonly pilot: Pilot) {}

    /** Sets the distance of what a gesture is made on. */
    aimAt(depth: number): void {
        this.depth = THREE.MathUtils.clamp(depth, reach.least, reach.most)
    }

    /**
     * Moves a camera as it was asked to.
     *
     * @param camera - The camera, moved in place.
     * @param surface - The place of the view on the page.
     * @param distance - How far the model is, 0 inside it: the farther, the faster.
     * @param seconds - The time since the last call.
     * @returns Whether it moved.
     */
    update(camera: THREE.PerspectiveCamera, surface: DOMRect, distance: number, seconds: number): boolean {
        const { yaw, pitch, slide, zoom } = this.pilot.take(seconds)
        const { move } = this.pilot
        if (!yaw && !pitch && !zoom && slide.lengthSq() === 0 && move.lengthSq() === 0) {
            return false
        }

        // What is under the cursor, or between the fingers, stays there while it comes closer.
        if (zoom) {
            const { aim } = this.pilot
            const towards = new THREE.Vector3(
                ((aim.x - surface.left) / surface.width) * 2 - 1,
                1 - ((aim.y - surface.top) / surface.height) * 2,
                0.5,
            )
            towards.unproject(camera).sub(camera.position).normalize()
            camera.position.addScaledVector(towards, zoom * this.depth)
        }
        const height = 2 * this.depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
        const pixel = height / surface.height
        camera.translateX(-slide.x * pixel)
        camera.translateY(slide.y * pixel)

        const turned = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
        turned.set(THREE.MathUtils.clamp(turned.x + pitch, -steepest, steepest), turned.y + yaw, 0)
        camera.quaternion.setFromEuler(turned)

        const pace = THREE.MathUtils.clamp(distance * 0.6, speed.near, speed.far)
        move.multiplyScalar(pace * (this.pilot.isFast ? speed.fast : 1) * seconds)
        camera.translateX(move.x)
        camera.translateZ(-move.z)
        // Up is up, wherever the camera looks.
        camera.position.y += move.y
        camera.updateMatrixWorld()
        return true
    }
}
