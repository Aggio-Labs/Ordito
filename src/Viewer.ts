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
    /** The sun, which casts the shadows of the model of a text. */
    private readonly sun = new THREE.DirectionalLight(0xfff1dc, 2.6)
    /** Hides what is above the height a project is cut at. */
    private readonly cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    /** The grid of the floor, hidden under a model that has its own ground. */
    private readonly grid: OBC.SimpleGrid
    /** The model worked out from the text of a .vbm project, replaced at each change. */
    private textModel?: THREE.Object3D

    constructor(container: HTMLElement) {
        const worlds = this.components.get(OBC.Worlds)
        this.world = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>()
        this.world.scene = new OBC.SimpleScene(this.components)
        this.world.scene.setup()
        this.world.renderer = new OBC.SimpleRenderer(this.components, container)
        this.world.camera = new OBC.OrthoPerspectiveCamera(this.components)
        this.components.init()
        this.grid = this.components.get(OBC.Grids).create(this.world)
        this.setUpLight()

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

    // Lights the scene as on a clear day: the sky from above, the ground from below, and a sun whose
    // shadows are worked out only when the model changes.
    private setUpLight(): void {
        const scene = this.world.scene.three
        scene.background = skyTexture(['#7fa9cc', '#c9dbe6', '#eef0ec', '#cfd0c6', '#8f9084'])
        // The light of the sky is paler than the sky itself, or the shadows would turn blue.
        scene.environment = skyTexture(['#dcdcd8', '#ecebe6', '#f6f2ea', '#cdc8bc', '#9a9486'])
        scene.environmentIntensity = 0.55
        this.world.scene.config.ambientLight.intensity = 0.25
        this.world.scene.config.directionalLight.intensity = 0
        scene.add(this.sun, this.sun.target)
        this.sun.castShadow = true
        this.sun.shadow.mapSize.set(4096, 4096)
        this.sun.shadow.normalBias = 0.06
        this.sun.shadow.bias = -0.0004
        const renderer = this.world.renderer?.three
        if (renderer) {
            renderer.shadowMap.enabled = true
            renderer.shadowMap.type = THREE.PCFSoftShadowMap
            renderer.shadowMap.autoUpdate = false
            renderer.toneMapping = THREE.ACESFilmicToneMapping
            renderer.toneMappingExposure = 1.05
        }
    }

    // Puts the sun around the model, high in the south-east, its shadows as wide as the model.
    private aimSun(model: THREE.Object3D): void {
        const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere())
        const radius = Math.max(5, sphere.radius)
        this.sun.target.position.copy(sphere.center)
        this.sun.position.copy(sphere.center).add(new THREE.Vector3(0.45, 0.75, 0.6).multiplyScalar(radius * 2))
        const camera = this.sun.shadow.camera
        camera.left = camera.bottom = -radius
        camera.right = camera.top = radius
        camera.near = 0.1
        camera.far = radius * 4
        camera.updateProjectionMatrix()
        this.renewShadows()
    }

    // Asks for the shadows to be worked out again at the next image.
    private renewShadows(): void {
        if (this.world.renderer) {
            this.world.renderer.three.shadowMap.needsUpdate = true
        }
    }

    /**
     * Cuts the models at a height, so the rooms under it are seen from above.
     *
     * @param elevation - The height, in millimetres, or undefined to show everything.
     */
    cutAt(elevation: number | undefined): void {
        const renderer = this.world.renderer?.three
        if (!renderer) {
            return
        }
        this.cutPlane.constant = (elevation ?? 0) / 1000
        renderer.clippingPlanes = elevation === undefined ? [] : [this.cutPlane]
        this.renewShadows()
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
     * @param frame - Whether to frame its walls, as when a project is first shown.
     * @param hasGround - Whether it has its own ground, in place of the grid of the floor.
     */
    async showText(model: THREE.Object3D, frame: boolean, hasGround: boolean): Promise<void> {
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
        this.grid.visible = !hasGround
        this.aimSun(model)
        if (frame) {
            await this.frameWalls(model)
        }
    }

    // Looks at the walls of a model from the south-west, a little from above, and not at the whole of
    // its site; a model without walls is framed whole.
    private async frameWalls(model: THREE.Object3D): Promise<void> {
        const box = new THREE.Box3()
        for (const object of model.children.filter((child) => child.userData.isWall === true)) {
            box.expandByObject(object)
        }
        const { controls } = this.world.camera
        const sphere = box.isEmpty()
            ? new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere())
            : box.getBoundingSphere(new THREE.Sphere())
        // Room is left around the walls, for the terraces and the eaves that go past them.
        sphere.radius *= 1.3
        const { center, radius } = sphere
        const eye = center.clone().add(new THREE.Vector3(-0.6, 0.42, 0.9).multiplyScalar(radius * 2.4))
        await controls.setLookAt(eye.x, eye.y, eye.z, center.x, center.y, center.z)
        await controls.fitToSphere(sphere, false)
        await this.fragments.core.update(true)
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

// The sky all around the scene, drawn by the code from its top to the ground below, by five colours.
function skyTexture(colours: [string, string, string, string, string]): THREE.Texture {
    const canvas = document.createElement('canvas')
    canvas.width = 16
    canvas.height = 512
    const pen = canvas.getContext('2d')
    if (pen) {
        const sky = pen.createLinearGradient(0, 0, 0, canvas.height)
        const stops = [0, 0.42, 0.5, 0.56, 1]
        colours.forEach((colour, index) => sky.addColorStop(stops[index], colour))
        pen.fillStyle = sky
        pen.fillRect(0, 0, canvas.width, canvas.height)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.mapping = THREE.EquirectangularReflectionMapping
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
}
