// Viewer.ts - the 3D view of Ordito and the IFC models it shows
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as OBC from '@thatopen/components'
import workerUrl from '@thatopen/fragments/worker?url'
import * as THREE from 'three'

type ViewerWorld = OBC.SimpleWorld<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>

/**
 * The 3D view: a scene, a camera that orbits with the mouse or the fingers, and the IFC models
 * opened in it. The models are turned into fragments (the format of That Open Engine) in a worker,
 * so the page stays responsive while a large model loads.
 */
export class Viewer {
    /** The components of That Open Engine, which own the world, the fragments and the loader. */
    private readonly components = new OBC.Components()
    /** The scene, the camera and the renderer of the view. */
    private readonly world: ViewerWorld
    /** The models opened, as fragments drawn in a worker. */
    private readonly fragments: OBC.FragmentsManager
    /** Turns an IFC file into fragments with web-ifc. */
    private readonly ifcLoader: OBC.IfcLoader
    /** Settles once web-ifc is set up; a model is opened only after. */
    private readonly ready: Promise<void>
    /** The model worked out from the text of a .vbm project, replaced at each change. */
    private textModel?: THREE.Object3D

    constructor(container: HTMLElement) {
        const worlds = this.components.get(OBC.Worlds)
        this.world = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>()
        this.world.scene = new OBC.SimpleScene(this.components)
        this.world.scene.setup()
        this.world.scene.three.background = null
        this.world.renderer = new OBC.SimpleRenderer(this.components, container)
        this.world.camera = new OBC.OrthoPerspectiveCamera(this.components)
        this.components.init()
        this.components.get(OBC.Grids).create(this.world)

        // The fragments are drawn in a worker served with the application, so the viewer works
        // offline on a site once it has been opened.
        this.fragments = this.components.get(OBC.FragmentsManager)
        this.fragments.init(workerUrl)
        this.world.camera.controls.addEventListener('rest', () => void this.fragments.core.update(true))
        this.fragments.list.onItemSet.add(({ value: model }) => {
            model.useCamera(this.world.camera.three)
            this.world.scene.three.add(model.object)
            void this.fragments.core.update(true)
        })

        this.ifcLoader = this.components.get(OBC.IfcLoader)
        this.ready = this.setUp()
    }

    /** Sets up web-ifc with its WASM files, served with the application under wasm/ (see vite.config.ts). */
    private async setUp(): Promise<void> {
        await this.world.camera.controls.setLookAt(30, 20, 30, 0, 0, 0)
        const wasmFolder = new URL(`${import.meta.env.BASE_URL}wasm/`, window.location.href).href
        await this.ifcLoader.setup({ autoSetWasm: false, wasm: { path: wasmFolder, absolute: true } })
    }

    /**
     * Opens an IFC model and frames it.
     *
     * @param bytes - The content of the IFC file.
     * @param name - The name of the file, shown to the user and kept with the model.
     * @param onProgress - Called with the share of the model prepared, from 0 to 1.
     */
    async open(bytes: Uint8Array, name: string, onProgress: (share: number) => void): Promise<void> {
        await this.ready
        await this.ifcLoader.load(bytes, false, name, {
            processData: { progressCallback: (share) => onProgress(share) },
        })
        await this.fitAll()
    }

    /**
     * Shows the model worked out from the text of a project, in place of the last one.
     *
     * @param model - The 3D objects of the project.
     * @param frame - Whether to frame it, as when a project is first shown.
     */
    async showText(model: THREE.Object3D, frame: boolean): Promise<void> {
        if (this.textModel) {
            this.world.scene.three.remove(this.textModel)
            this.textModel.traverse((object) => {
                if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
                    ;(object.geometry as THREE.BufferGeometry).dispose()
                }
            })
        }
        this.textModel = model
        this.world.scene.three.add(model)
        if (frame) {
            await this.fitAll()
        }
    }

    /** Frames every model open: the IFC models, or else the model of the text. */
    async fitAll(): Promise<void> {
        if (this.fragments.list.size > 0) {
            await this.world.camera.fitToItems()
        } else if (this.textModel) {
            const sphere = new THREE.Box3().setFromObject(this.textModel).getBoundingSphere(new THREE.Sphere())
            if (sphere.radius > 0) {
                await this.world.camera.controls.fitToSphere(sphere, true)
            }
        }
        await this.fragments.core.update(true)
    }
}
