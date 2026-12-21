// Viewer.ts - the 3D view of Ordito: the IFC models and the model of the text it shows, the cut
// bubble around the camera, the visit on foot, and the element one touches
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as OBC from '@thatopen/components'
import type * as FRAGS from '@thatopen/fragments'
import workerUrl from '@thatopen/fragments/worker?url'
import type { MeshBVH } from 'three-mesh-bvh'
import * as THREE from 'three'
import { CutBubble } from './CutBubble'
import { related, typeOfIfc } from './Details'
import type { Item } from './Language/Geometry'
import type { Layer } from './Language/Model'
import { makeObstacle, Walk } from './Walk'

/** An element touched in the view: one of the text, with the layer touched, or one of an IFC model. */
export type Picked =
    { source: 'text'; item: Item; layer?: Layer } | { source: 'ifc'; data: FRAGS.ItemData; typeSets: FRAGS.ItemData[] }

/** The near distance of the camera, in metres: one can come close to a wall before it is cut. */
const near = 0.1
/** The colour of the element touched, the brand blue of Aggio Labs, lighter. */
const pickedColor = 0x3f7bff
/** What the visitor walks through in an IFC model: the doors, and what is not a solid. */
const notObstacles = [/^IFCDOOR/, /^IFCOPENING/, /^IFCSPACE$/, /^IFCSPATIALZONE$/, /^IFCANNOTATION$/, /^IFCGRID$/]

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
    /** The bubble around the camera inside which nothing is drawn. */
    private readonly bubble = new CutBubble(near)
    /** The visit on foot. */
    private readonly walk: Walk
    /** The obstacles of each IFC model, gathered at its first visit. */
    private readonly ifcObstacles = new Map<string, MeshBVH[]>()
    /** The view before the visit, found again after it: the place of the camera and its target. */
    private viewBefore?: [THREE.Vector3, THREE.Vector3]
    /** The materials of the text model, each with its twin for the element touched. */
    private readonly pickedMaterials = new Map<THREE.Material, THREE.Material>()
    /** Puts the element touched back as it was. */
    private unmark?: () => void
    /** The number of the last touch: an answer that comes after another touch is dropped. */
    private pickNumber = 0
    /** The time of the last frame, and of the last update of the fragments during a visit. */
    private readonly times = { frame: 0, fragments: 0 }

    /**
     * @param container - The element the view fills.
     * @param stick - The stick that moves the visitor with a finger.
     * @param onPick - Called with the element touched, or with nothing when none is.
     */
    constructor(
        container: HTMLElement,
        stick: HTMLElement,
        private readonly onPick: (picked: Picked | undefined) => void,
    ) {
        const worlds = this.components.get(OBC.Worlds)
        this.world = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>()
        this.world.scene = new OBC.SimpleScene(this.components)
        this.world.scene.setup()
        this.world.scene.three.background = null
        this.world.renderer = new OBC.SimpleRenderer(this.components, container)
        this.world.camera = new OBC.OrthoPerspectiveCamera(this.components)
        this.world.camera.threePersp.near = near
        this.world.camera.threePersp.updateProjectionMatrix()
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
        this.fragments.core.models.materials.list.onItemSet.add(({ value }) => this.bubble.add(value))

        const canvas = this.world.renderer.three.domElement
        this.walk = new Walk(canvas, stick)
        this.world.renderer.onBeforeUpdate.add(() => this.step())
        this.listenToTouches(canvas)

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
        this.unpick()
        if (this.textModel) {
            this.world.scene.three.remove(this.textModel)
            this.textModel.traverse((object) => {
                if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
                    ;(object.geometry as THREE.BufferGeometry).dispose()
                }
            })
        }
        this.textModel = model
        model.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                this.bubble.add(object.material as THREE.Material)
            }
        })
        this.world.scene.three.add(model)
        if (this.walk.active) {
            // The visit goes on in the model as it is now written.
            this.walk.obstacles = await this.obstacles()
            this.walk.doors = this.doors()
        }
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

    /** The radius of the cut bubble, in metres. */
    get bubbleRadius(): number {
        return this.bubble.radius
    }

    set bubbleRadius(radius: number) {
        this.bubble.radius = radius
    }

    /** Whether the bubble cuts the models around the camera. */
    get bubbleEnabled(): boolean {
        return this.bubble.enabled
    }

    set bubbleEnabled(enabled: boolean) {
        this.bubble.enabled = enabled
    }

    /** Whether a visit on foot is under way. */
    get walking(): boolean {
        return this.walk.active
    }

    /** Starts the visit of the models open; the first one of a large IFC model takes a moment. */
    async startWalk(): Promise<void> {
        const obstacles = await this.obstacles()
        const box = this.box()
        if (this.walk.active || box.isEmpty()) {
            return
        }
        const { controls, three: camera } = this.world.camera
        const place = controls.getPosition(new THREE.Vector3())
        this.viewBefore = [place, controls.getTarget(new THREE.Vector3())]
        // It no longer answers the fingers, but still follows what it is told.
        controls.disconnect()
        this.walk.obstacles = obstacles
        this.walk.doors = this.doors()
        this.walk.start(box, await this.zero(), place, camera.getWorldDirection(new THREE.Vector3()))
    }

    /** Ends the visit, and goes back to the view before it. */
    async stopWalk(): Promise<void> {
        if (!this.walk.active || !this.viewBefore) {
            return
        }
        this.walk.stop()
        const [place, target] = this.viewBefore
        const { controls } = this.world.camera
        controls.connect(this.world.renderer!.three.domElement)
        await controls.setLookAt(place.x, place.y, place.z, target.x, target.y, target.z, false)
        await this.fragments.core.update(true)
    }

    /** Leaves the element touched, if there is one. */
    unpick(): void {
        this.pickNumber++
        if (this.unmark) {
            this.unmark()
            this.unmark = undefined
            this.onPick(undefined)
        }
    }

    /** Moves the visitor and the camera before each frame of a visit. */
    private step(): void {
        const now = performance.now()
        const elapsed = (now - this.times.frame) / 1000
        this.times.frame = now
        if (!this.walk.active) {
            return
        }
        const before = [this.walk.eye, this.walk.direction]
        this.walk.update(elapsed)
        const { eye, direction } = this.walk
        const target = eye.clone().add(direction)
        void this.world.camera.controls.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, false)
        // The fragments choose what they draw by the camera: a few times a second while it moves.
        const hasMoved = !before[0].equals(eye) || !before[1].equals(direction)
        if (hasMoved && this.fragments.list.size > 0 && now - this.times.fragments > 200) {
            this.times.fragments = now
            void this.fragments.core.update(true)
        }
    }

    /** The box around the models open, without the grid lines. */
    private box(): THREE.Box3 {
        const box = new THREE.Box3()
        for (const model of this.fragments.list.values()) {
            box.union(model.box)
        }
        this.textModel?.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                box.expandByObject(object)
            }
        })
        return box
    }

    /** The height of the zero of the project: an IFC model is moved to the middle of the view. */
    private async zero(): Promise<number> {
        const [model] = this.fragments.list.values()
        if (!model) {
            return 0
        }
        const placed = (await model.getCoordinationMatrix()).invert()
        return new THREE.Vector3().setFromMatrixPosition(placed).applyMatrix4(model.object.matrixWorld).y
    }

    /** The doors of the text model, which open before the visitor. */
    private doors(): THREE.Object3D[] {
        const doors: THREE.Object3D[] = []
        this.textModel?.traverse((object) => {
            if (object.userData.door) {
                doors.push(object)
            }
        })
        return doors
    }

    /** The solids that stop and carry the visitor: everything but the doors. */
    private async obstacles(): Promise<MeshBVH[]> {
        const obstacles: MeshBVH[] = []
        const positions: number[] = []
        const corner = new THREE.Vector3()
        const gather = (object: THREE.Object3D): void => {
            if (object.userData.door) {
                return
            }
            if (object instanceof THREE.Mesh) {
                const geometry = object.geometry as THREE.BufferGeometry
                const place = geometry.getAttribute('position')
                const count = geometry.index?.count ?? place.count
                for (let i = 0; i < count; i++) {
                    corner.fromBufferAttribute(place, geometry.index?.getX(i) ?? i).applyMatrix4(object.matrixWorld)
                    positions.push(corner.x, corner.y, corner.z)
                }
            }
            object.children.forEach(gather)
        }
        if (this.textModel) {
            this.textModel.updateMatrixWorld(true)
            gather(this.textModel)
        }
        const text = makeObstacle(new Float32Array(positions))
        if (text) {
            obstacles.push(text)
        }
        for (const [id, model] of this.fragments.list) {
            let known = this.ifcObstacles.get(id)
            if (!known) {
                known = await gatherIfc(model)
                this.ifcObstacles.set(id, known)
            }
            obstacles.push(...known)
        }
        return obstacles
    }

    /** Listens to the short touches of the view, apart from the drags that move the camera. */
    private listenToTouches(canvas: HTMLElement): void {
        let start: { id: number; x: number; y: number; time: number } | undefined
        canvas.addEventListener('pointerdown', (event) => {
            // A second finger makes a gesture of it.
            const isAlone = event.isPrimary && event.button === 0
            start = isAlone
                ? { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp }
                : undefined
        })
        canvas.addEventListener('pointerup', (event) => {
            if (
                start?.id === event.pointerId &&
                Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8 &&
                event.timeStamp - start.time < 500
            ) {
                void this.pick(event.clientX, event.clientY)
            }
            start = undefined
        })
    }

    /** Finds the element at a point of the page, past the bubble; marks it, and gives it to onPick. */
    private async pick(x: number, y: number): Promise<void> {
        this.unpick()
        const number = this.pickNumber
        const canvas = this.world.renderer!.three.domElement
        const camera = this.world.camera.threePersp
        const frame = canvas.getBoundingClientRect()
        const point = new THREE.Vector2(
            ((x - frame.left) / frame.width) * 2 - 1,
            1 - ((y - frame.top) / frame.height) * 2,
        )
        const caster = new THREE.Raycaster()
        caster.setFromCamera(point, camera)
        caster.near = this.bubble.enabled ? this.bubble.radius : 0

        const solids: THREE.Object3D[] = []
        this.textModel?.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                solids.push(object)
            }
        })
        const [textHit] = caster.intersectObjects(solids, false)

        // The fragments are asked from the edge of the bubble: a camera moved there along the ray.
        const edge = camera.clone()
        edge.position.addScaledVector(caster.ray.direction, caster.near)
        let ifcHit: FRAGS.RaycastResult | undefined
        for (const model of this.fragments.list.values()) {
            const hit = await model.raycast({ camera: edge, mouse: new THREE.Vector2(x, y), dom: canvas })
            if (hit && hit.point.distanceTo(edge.position) < (ifcHit?.point.distanceTo(edge.position) ?? Infinity)) {
                ifcHit = hit
            }
        }
        if (number !== this.pickNumber) {
            return
        }

        if (ifcHit && !(textHit && textHit.distance - caster.near < ifcHit.point.distanceTo(edge.position))) {
            await this.pickIfc(ifcHit, number)
        } else if (textHit) {
            this.pickText(textHit.object)
        }
    }

    /** Marks an element of the text, and gives it to onPick. */
    private pickText(solid: THREE.Object3D): void {
        let element: THREE.Object3D | null = solid
        while (element && !element.userData.item) {
            element = element.parent
        }
        if (!element) {
            return
        }
        // A wall is marked without its doors and windows, which are elements of their own.
        const marked: [THREE.Mesh, THREE.Material][] = []
        for (const part of element.children) {
            if (part instanceof THREE.Mesh) {
                const material = part.material as THREE.Material
                marked.push([part as THREE.Mesh, material])
                part.material = this.pickedMaterial(material)
            }
        }
        this.unmark = () => marked.forEach(([part, material]) => (part.material = material))
        this.onPick({
            source: 'text',
            item: element.userData.item as Item,
            layer: solid.userData.layer as Layer | undefined,
        })
    }

    /** Marks an element of an IFC model, reads its data, and gives it to onPick. */
    private async pickIfc(hit: FRAGS.RaycastResult, number: number): Promise<void> {
        const { fragments: model, localId } = hit
        const [data] = await model.getItemsData([localId], {
            attributesDefault: true,
            relations: {
                IsDefinedBy: { attributes: true, relations: true },
                HasAssociations: { attributes: true, relations: false },
                ContainedInStructure: { attributes: true, relations: false },
            },
        })
        // The property sets of its type come without their properties, asked for apart.
        const sets = related(typeOfIfc(data ?? {}) ?? {}, 'HasPropertySets')
        const setIds = sets.map((set) => (set._localId as FRAGS.ItemAttribute).value as number)
        const typeSets = setIds.length
            ? await model.getItemsData(setIds, {
                  attributesDefault: true,
                  relations: { HasProperties: { attributes: true, relations: false } },
              })
            : []
        if (number !== this.pickNumber || !data) {
            return
        }
        this.unmark = () => {
            void model.resetHighlight([localId]).then(() => this.fragments.core.update(true))
        }
        this.onPick({ source: 'ifc', data, typeSets })
        await model.highlight([localId], {
            color: new THREE.Color(pickedColor),
            renderedFaces: 0,
            opacity: 1,
            transparent: false,
        })
        await this.fragments.core.update(true)
    }

    /** The twin of a material for the element touched: tinted, but cut in the same colour. */
    private pickedMaterial(material: THREE.Material): THREE.Material {
        let twin = this.pickedMaterials.get(material)
        if (!twin) {
            twin = material.clone()
            twin.side = THREE.FrontSide
            if (twin instanceof THREE.MeshStandardMaterial) {
                twin.color.lerp(new THREE.Color(pickedColor), 0.6)
                twin.userData.cutColor ??= (material as THREE.MeshStandardMaterial).color
                    .clone()
                    .multiplyScalar(0.15)
                    .getHex()
            }
            this.bubble.add(twin)
            this.pickedMaterials.set(material, twin)
        }
        return twin
    }
}

// Gathers the solids of an IFC model that stop and carry the visitor, by groups of elements.
async function gatherIfc(model: FRAGS.FragmentsModel): Promise<MeshBVH[]> {
    const passed = new Set(Object.values(await model.getItemsOfCategories(notObstacles)).flat())
    const ids = (await model.getItemsIdsWithGeometry()).filter((id) => !passed.has(id))
    model.object.updateMatrixWorld(true)

    const obstacles: MeshBVH[] = []
    const place = new THREE.Matrix4()
    const corner = new THREE.Vector3()
    const groupSize = 500
    for (let start = 0; start < ids.length; start += groupSize) {
        const meshes = (await model.getItemsGeometry(ids.slice(start, start + groupSize))).flat()
        const count = meshes.reduce((total, mesh) => total + (mesh.positions ? (mesh.indices?.length ?? 0) : 0), 0)
        const positions = new Float32Array(count * 3)
        let next = 0
        for (const { positions: corners, indices, transform } of meshes) {
            if (!corners || !indices) {
                continue
            }
            place.multiplyMatrices(model.object.matrixWorld, transform)
            for (const index of indices) {
                corner.fromArray(corners, index * 3).applyMatrix4(place)
                corner.toArray(positions, next)
                next += 3
            }
        }
        const obstacle = makeObstacle(positions)
        if (obstacle) {
            obstacles.push(obstacle)
        }
    }
    return obstacles
}
