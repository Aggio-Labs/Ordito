// Viewer.ts - the 3D view of Ordito: the IFC models and the model of the text it shows, the cut
// bubble around the camera, the flight and the visit on foot, and the element one touches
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
import { Fly } from './Fly'
import { Pilot } from './Pilot'
import { Stick } from './Stick'
import { nameOf, Visibility } from './Visibility'
import { makeObstacle, Walk } from './Walk'

/** An element touched in the view: one of the text, with the layer touched, or one of an IFC model. */
export type Picked =
    { source: 'text'; item: Item; layer?: Layer } | { source: 'ifc'; data: FRAGS.ItemData; typeSets: FRAGS.ItemData[] }

/** The near distance of the camera, in metres: one can come close to a wall before it is cut. */
const near = 0.1
/** The colour of the element touched, the brand blue of Aggio Labs, lighter. */
const pickedColor = 0x3f7bff
/** Two touches of the view closer than this, in milliseconds and in pixels, are a double one. */
const doubleTouch = { time: 400, distance: 30 }
/** The ways an element is looked at, tried in turn until nothing hides it: turned from the present way, and how steeply. */
const looks = [
    ...[0, 35, -35, 70, -70, 110, -110, 145, -145, 180].map((turn) => ({ turn, slope: -20 })),
    ...[0, 90, -90, 180].map((turn) => ({ turn, slope: -50 })),
    { turn: 0, slope: -80 },
]

/** A part of the view, in pixels from its top left corner. */
export interface Area {
    x: number
    y: number
    width: number
    height: number
}

/** What the visitor walks through in an IFC model: the doors, and what is not a solid. */
const notObstacles = [/^IFCDOOR/, /^IFCOPENING/, /^IFCSPACE$/, /^IFCSPATIALZONE$/, /^IFCANNOTATION$/, /^IFCGRID$/]

/** What is seen at a point: a solid of the text or an element of an IFC model, and its distance. */
interface Found {
    distance: number
    solid?: THREE.Object3D
    ifc?: FRAGS.RaycastResult
}

type ViewerWorld = OBC.SimpleWorld<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>

/**
 * The 3D view: a scene, a camera that flies with the mouse or the fingers, and the IFC models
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
    /** The bubble around the camera inside which nothing is drawn. */
    private readonly bubble = new CutBubble(near)
    /** What is hidden in the model of the text. */
    readonly visibility = new Visibility()
    /** What the person asks of the camera. */
    private readonly pilot: Pilot
    /** The flight, when there is no visit. */
    private readonly fly: Fly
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
    /** The box of what is marked, to frame it. */
    private pickedBox = new THREE.Box3()
    /** What is chosen, drawn over what hides it. */
    private readonly hiddenPart = new THREE.MeshBasicMaterial({
        color: pickedColor,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        depthFunc: THREE.GreaterDepth,
    })
    /** Called after onPick when an element is touched twice, to frame it. */
    onDoublePick?: () => void
    /** The number of the last touch: an answer that comes after another touch is dropped. */
    private pickNumber = 0
    /** The box of the house, by which the flight is slow near it and fast far from it. */
    private house = new THREE.Box3()
    /** The time of the last frame, and of the last update of the fragments during a move. */
    private readonly times = { frame: 0, fragments: 0 }
    /** Whether the camera moved at the last frame. */
    private isMoving = false

    /**
     * @param container - The element the view fills.
     * @param moveStick - The dot of the stick that moves the camera or the visitor.
     * @param lookStick - The dot of the stick that turns them.
     * @param onPick - Called with the element touched, or with nothing when none is.
     */
    constructor(
        container: HTMLElement,
        moveStick: HTMLElement,
        lookStick: HTMLElement,
        private readonly onPick: (picked: Picked | undefined) => void,
    ) {
        const worlds = this.components.get(OBC.Worlds)
        this.world = worlds.create<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>()
        this.world.scene = new OBC.SimpleScene(this.components)
        this.world.scene.setup()
        this.world.renderer = new OBC.SimpleRenderer(this.components, container)
        this.world.camera = new OBC.OrthoPerspectiveCamera(this.components)
        this.world.camera.threePersp.near = near
        this.world.camera.threePersp.updateProjectionMatrix()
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
        this.fragments.core.models.materials.list.onItemSet.add(({ value }) => this.bubble.add(value))

        const canvas = this.world.renderer.three.domElement
        // The camera turns on itself, and not around a point: it follows the pilot, and its own
        // controls only take it to a view, as the one that shows everything.
        this.world.camera.controls.disconnect()
        this.pilot = new Pilot(canvas, new Stick(moveStick), new Stick(lookStick))
        this.fly = new Fly(this.pilot)
        this.walk = new Walk(this.pilot)
        this.pilot.onAim = (x, y) => {
            void this.find(x, y).then((found) => found && this.fly.aimAt(found.distance))
        }
        this.world.renderer.onBeforeUpdate.add(() => this.step())
        this.listenToTouches(canvas)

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
        this.cutPlane.set(new THREE.Vector3(0, -1, 0), (elevation ?? 0) / 1000)
        this.setPlane(elevation !== undefined)
    }

    /**
     * Cuts the models straight up and down, so their joints are seen as in a section drawing.
     *
     * @param towards - Which way one looks at the section; what is before it is not drawn.
     * @param at - Where it is, in millimetres: an x when one looks east, a y when one looks north.
     */
    cutAcross(towards: 'north' | 'east', at: number): void {
        const normal = towards === 'north' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0)
        this.cutPlane.set(normal, -at / 1000)
        this.setPlane(true)
    }

    /**
     * Brings the camera before a section, square to it.
     *
     * @param towards - Which way one looks at it.
     * @param middle - The middle of what is looked at, in millimetres: x, y and the elevation.
     * @param width - How wide it is, in millimetres.
     */
    async faceCut(towards: 'north' | 'east', middle: [number, number, number], width: number): Promise<void> {
        const [x, y, z] = [middle[0] / 1000, middle[2] / 1000, -middle[1] / 1000]
        const away = width / 1000
        const eye = towards === 'north' ? [x, y, z + away] : [x - away, y, z]
        await this.world.camera.controls.setLookAt(eye[0], eye[1], eye[2], x, y, z, true)
    }

    /** Starts or ends the cut by the plane, once it is in its place. */
    private setPlane(isCut: boolean): void {
        const renderer = this.world.renderer?.three
        if (renderer) {
            renderer.clippingPlanes = isCut ? [this.cutPlane] : []
            this.bubble.planeEnabled = isCut
            void this.renewVisibility()
        }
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
        this.measure()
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
        if (frame) {
            this.visibility.clear()
        }
        this.visibility.apply(model, this.bubble.cuts)
        model.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                this.bubble.add(object.material as THREE.Material)
            }
        })
        this.world.scene.three.add(model)
        this.grid.visible = !hasGround
        this.aimSun(model)
        this.measure()
        if (this.walk.active) {
            // The visit goes on in the model as it is now written.
            this.walk.obstacles = await this.obstacles()
            this.walk.doors = this.doors()
        }
        if (frame) {
            await this.frameWalls(model)
        }
    }

    // Looks at the walls of a model from the south-west, a little from above, and not at the whole of
    // its site; a model without walls is framed whole.
    private async frameWalls(model: THREE.Object3D): Promise<void> {
        const box = wallsOf(model)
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
        void this.renewVisibility()
    }

    /** Whether the fingers hold the sticks. */
    get hasSticks(): boolean {
        return this.pilot.hasSticks
    }

    set hasSticks(hasSticks: boolean) {
        this.pilot.hasSticks = hasSticks
    }

    /** How strongly the camera answers the sticks and the mouse: 1 as it is made, 2 twice as fast. */
    get sensitivity(): Pilot['sensitivity'] {
        return this.pilot.sensitivity
    }

    /** Whether a visit on foot is under way. */
    get walking(): boolean {
        return this.walk.active
    }

    /** Whether the visitor goes through the walls and the objects, until the end of the visit. */
    get ghost(): boolean {
        return this.walk.isGhost
    }

    set ghost(isGhost: boolean) {
        this.walk.isGhost = isGhost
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
        this.walk.obstacles = obstacles
        this.walk.doors = this.doors()
        this.walk.start(box, this.house, await this.zero(), place, camera.getWorldDirection(new THREE.Vector3()))
    }

    /** Ends the visit, and goes back to the view before it. */
    async stopWalk(): Promise<void> {
        if (!this.walk.active || !this.viewBefore) {
            return
        }
        this.walk.stop()
        const [place, target] = this.viewBefore
        const { controls } = this.world.camera
        await controls.setLookAt(place.x, place.y, place.z, target.x, target.y, target.z, false)
        await this.fragments.core.update(true)
    }

    /** Shows the model of the text as its visibility now is. */
    async renewVisibility(): Promise<void> {
        if (!this.textModel) {
            return
        }
        this.visibility.apply(this.textModel, this.bubble.cuts)
        this.renewShadows()
        if (this.walk.active) {
            this.walk.obstacles = await this.obstacles()
        }
    }

    /** The model of the text, for what it holds. */
    get model(): THREE.Object3D | undefined {
        return this.textModel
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

    /**
     * Marks elements of the text chosen outside of the view; they show through what hides them.
     *
     * @param items - The elements.
     * @returns Whether any of them is drawn.
     */
    select(items: Item[]): boolean {
        this.unpick()
        const objects = this.objectsOf(items)
        if (objects.length === 0) {
            return false
        }
        const unmark = this.mark(objects.flatMap(partsOf))
        const overlays = objects.flatMap(partsOf).map((part) => {
            const overlay =
                part instanceof THREE.InstancedMesh
                    ? copiesOf(part as THREE.InstancedMesh)
                    : new THREE.Mesh(part.geometry)
            overlay.material = this.hiddenPart
            overlay.visible = part.visible
            overlay.renderOrder = 1
            overlay.raycast = () => undefined
            part.parent?.add(overlay)
            return overlay
        })
        this.unmark = () => {
            unmark()
            overlays.forEach((overlay) => overlay.removeFromParent())
        }
        this.pickedBox = boxOf(objects)
        return true
    }

    /**
     * Whether the cut at a level leaves nothing to see of some elements.
     *
     * @param items - The elements.
     */
    isCutAway(items: Item[]): boolean {
        const box = boxOf(this.objectsOf(items))
        const cuts = this.world.renderer?.three.clippingPlanes ?? []
        return !box.isEmpty() && cuts.some((plane) => plane.distanceToPoint(box.min) <= 0)
    }

    /**
     * Brings the camera to elements, from a side where nothing hides them if there is one.
     *
     * @param items - The elements of the text, or nothing for what is marked.
     * @param area - The part of the view to frame them in, clear of the panels.
     */
    async zoomTo(items: Item[] | undefined, area: Area): Promise<void> {
        const objects = items ? this.objectsOf(items) : []
        const box = items ? boxOf(objects) : this.pickedBox
        const canvas = this.world.renderer?.three.domElement
        if (box.isEmpty() || !canvas) {
            return
        }
        const camera = this.world.camera.threePersp
        const view = canvas.getBoundingClientRect()
        const sphere = box.getBoundingSphere(new THREE.Sphere())
        // Room is left around a small thing, to see where it is.
        const radius = Math.max(sphere.radius * 1.15, 0.6)
        // What one pixel is a metre away, then how far the sphere fits in the area.
        const pixel = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / view.height
        const half = Math.atan((Math.min(area.width, area.height) / 2) * pixel)
        const distance = radius / Math.sin(half)
        const aside = new THREE.Vector2(
            (area.x + area.width / 2 - view.width / 2) * pixel * distance,
            (view.height / 2 - area.y - area.height / 2) * pixel * distance,
        )

        const present = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ')
        const marked = new Set(items ? objects : this.pickedParents())
        const solids = this.solids((object) => marked.has(object))
        const ways = [
            ...facesOf(box, present.y),
            ...looks.map(({ turn, slope }) => ({ yaw: present.y + THREE.MathUtils.degToRad(turn), slope })),
        ]
        const places = ways.map(({ yaw, slope }) => {
            const way = new THREE.Quaternion().setFromEuler(
                new THREE.Euler(THREE.MathUtils.degToRad(slope), yaw, 0, 'YXZ'),
            )
            // The camera is moved to the side, so that the element comes to the middle of the area.
            const back = new THREE.Vector3(-aside.x, -aside.y, distance).applyQuaternion(way)
            return { eye: sphere.center.clone().add(back), way }
        })
        // Its middle may be seen through a window of another wall: some of its ends are looked at too.
        const points = [
            [0, 0, 0],
            ...[-1, 1].flatMap((x) =>
                [-1, 1].flatMap((y) => [
                    [x, y, x],
                    [x, y, -x],
                ]),
            ),
        ].map(([x, y, z]) =>
            box
                .getSize(new THREE.Vector3())
                .multiply(new THREE.Vector3(x, y, z))
                .multiplyScalar(0.35)
                .add(sphere.center),
        )
        let [best] = places
        let mostSeen = 0
        for (const place of places) {
            const seen = points.filter((point) => this.isClear(point, place.eye, solids)).length
            if (seen > mostSeen) {
                best = place
                mostSeen = seen
            }
            if (seen === points.length) {
                break
            }
        }
        const { eye, way } = best
        const target = new THREE.Vector3(0, 0, -distance).applyQuaternion(way).add(eye)
        this.fly.aimAt(distance)
        await this.world.camera.controls.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, true)
        await this.fragments.core.update(true)
    }

    /** The objects of the model of the text that stand for some elements. */
    private objectsOf(items: Item[]): THREE.Object3D[] {
        const names = new Set(items.map(nameOf))
        const objects: THREE.Object3D[] = []
        this.textModel?.traverse((object) => {
            const item = object.userData.item as Item | undefined
            if (item && names.has(nameOf(item))) {
                objects.push(object)
            }
        })
        return objects
    }

    /** The objects of the text that hold what is marked. */
    private pickedParents(): THREE.Object3D[] {
        const twins = new Set(this.pickedMaterials.values())
        const parents: THREE.Object3D[] = []
        this.textModel?.traverse((object) => {
            if (object instanceof THREE.Mesh && twins.has(object.material as THREE.Material) && object.parent) {
                parents.push(object.parent)
            }
        })
        return parents
    }

    /** The solids of the text that are drawn, without those of the objects left out and what they hold. */
    private solids(isLeftOut: (object: THREE.Object3D) => boolean = () => false): THREE.Object3D[] {
        const solids: THREE.Object3D[] = []
        const gather = (object: THREE.Object3D): void => {
            if (!object.visible || isLeftOut(object)) {
                return
            }
            if (object instanceof THREE.Mesh) {
                solids.push(object)
            }
            object.children.forEach(gather)
        }
        if (this.textModel) {
            gather(this.textModel)
        }
        return solids
    }

    /** Whether nothing solid stands between two points; glass does not hide, nor what a level cuts. */
    private isClear(from: THREE.Vector3, to: THREE.Vector3, solids: THREE.Object3D[]): boolean {
        const way = to.clone().sub(from)
        const caster = new THREE.Raycaster(from, way.clone().normalize(), 0, way.length())
        const cuts = this.world.renderer?.three.clippingPlanes ?? []
        return !caster
            .intersectObjects(solids, false)
            .some(
                ({ object, point }) =>
                    !((object as THREE.Mesh).material as THREE.Material).transparent &&
                    cuts.every((plane) => plane.distanceToPoint(point) >= 0),
            )
    }

    /** Moves the camera before each frame, in flight or with the visitor. */
    private step(): void {
        const now = performance.now()
        const elapsed = Math.min((now - this.times.frame) / 1000, 0.1)
        this.times.frame = now
        const hasMoved = this.walk.active ? this.stepWalk(elapsed) : this.stepFly(elapsed)
        // The fragments choose what they draw by the camera: a few times a second while it moves,
        // and once it has stopped.
        const isDue = hasMoved ? now - this.times.fragments > 200 : this.isMoving
        if (isDue && this.fragments.list.size > 0) {
            this.times.fragments = now
            void this.fragments.core.update(true)
        }
        this.isMoving = hasMoved
    }

    /** Moves the visitor, and the camera with them; returns whether they moved. */
    private stepWalk(elapsed: number): boolean {
        const before = [this.walk.eye, this.walk.direction]
        this.walk.update(elapsed)
        const { eye, direction } = this.walk
        this.look(eye, direction)
        return !before[0].equals(eye) || !before[1].equals(direction)
    }

    /** Moves the camera in flight; returns whether it moved. */
    private stepFly(elapsed: number): boolean {
        const camera = this.world.camera.threePersp
        const surface = this.world.renderer!.three.domElement.getBoundingClientRect()
        const distance = this.house.isEmpty() ? 0 : this.house.distanceToPoint(camera.position)
        if (!this.fly.update(camera, surface, distance, elapsed)) {
            return false
        }
        this.look(camera.position, camera.getWorldDirection(new THREE.Vector3()))
        return true
    }

    /** Puts the camera at a place, looking in a direction. */
    private look(eye: THREE.Vector3, direction: THREE.Vector3): void {
        const target = eye.clone().add(direction)
        void this.world.camera.controls.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, false)
    }

    /** Works out the box of the house: the walls of a text on its site, or else all of the models. */
    private measure(): void {
        const walls = this.fragments.list.size === 0 && this.textModel ? wallsOf(this.textModel) : new THREE.Box3()
        this.house = walls.isEmpty() ? this.box() : walls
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

    /** The solids that stop and carry the visitor: everything but the doors, the leaves, the water and what is hidden. */
    private async obstacles(): Promise<MeshBVH[]> {
        const obstacles: MeshBVH[] = []
        const positions: number[] = []
        const corner = new THREE.Vector3()
        const gather = (object: THREE.Object3D): void => {
            if (object.userData.door || object.userData.isPassable || !object.visible) {
                return
            }
            if (object instanceof THREE.Mesh) {
                const geometry = object.geometry as THREE.BufferGeometry
                const place = geometry.getAttribute('position')
                const count = geometry.index?.count ?? place.count
                for (const matrix of placesOf(object as THREE.Mesh)) {
                    for (let i = 0; i < count; i++) {
                        corner.fromBufferAttribute(place, geometry.index?.getX(i) ?? i).applyMatrix4(matrix)
                        positions.push(corner.x, corner.y, corner.z)
                    }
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
        let last = { x: 0, y: 0, time: -Infinity }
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
                const isDouble =
                    event.timeStamp - last.time < doubleTouch.time &&
                    Math.hypot(event.clientX - last.x, event.clientY - last.y) < doubleTouch.distance
                last = { x: event.clientX, y: event.clientY, time: isDouble ? -Infinity : event.timeStamp }
                void this.pick(event.clientX, event.clientY).then(() => {
                    // The visitor stays on their feet.
                    if (isDouble && this.unmark && !this.walk.active) {
                        this.onDoublePick?.()
                    }
                })
            }
            start = undefined
        })
    }

    /** Marks the element at a point of the page, past the bubble, and gives it to onPick. */
    private async pick(x: number, y: number): Promise<void> {
        this.unpick()
        const number = this.pickNumber
        const found = await this.find(x, y)
        if (!found || number !== this.pickNumber) {
            return
        }
        if (found.ifc) {
            await this.pickIfc(found.ifc, number)
        } else if (found.solid) {
            this.pickText(found.solid)
        }
    }

    /** Finds what is seen at a point of the page, past the bubble, and how far it is. */
    private async find(x: number, y: number): Promise<Found | undefined> {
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

        const solids = this.solids()
        // What the cut at a level hides is not touched.
        const cuts = this.world.renderer!.three.clippingPlanes
        const hits = caster
            .intersectObjects(solids, false)
            .filter((hit) => cuts.every((plane) => plane.distanceToPoint(hit.point) >= 0))
        // Where a solid is cut one sees its inside: of two layers that touch each other, the one the
        // ray comes out of is the one seen.
        const textHit =
            hits.find(
                (hit) => hit.distance - hits[0].distance < 1e-4 && this.bubble.cuts && isFromInside(hit, caster),
            ) ?? hits.at(0)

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
        const ifcDistance = ifcHit ? caster.near + ifcHit.point.distanceTo(edge.position) : Infinity
        if (ifcHit && ifcDistance <= (textHit?.distance ?? Infinity)) {
            return { distance: ifcDistance, ifc: ifcHit }
        }
        return textHit && { distance: textHit.distance, solid: textHit.object }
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
        // A wall is marked without its doors and windows, which are elements of their own, and by the
        // layer touched when it has some.
        const layer = solid.userData.layer as Layer | undefined
        this.unmark = this.mark(partsOf(element).filter((part) => part.userData.layer === layer))
        this.pickedBox = boxOf([element])
        this.onPick({
            source: 'text',
            item: element.userData.item as Item,
            layer,
        })
    }

    /** Tints solids; the function returned puts them back as they were. */
    private mark(parts: THREE.Mesh[]): () => void {
        const materials = parts.map((part) => part.material as THREE.Material)
        parts.forEach((part, index) => (part.material = this.pickedMaterial(materials[index])))
        return () => parts.forEach((part, index) => (part.material = materials[index]))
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
        const box = await model.getMergedBox([localId])
        if (number !== this.pickNumber || !data) {
            return
        }
        this.pickedBox = box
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
            twin.side = material.userData.isSheet ? THREE.DoubleSide : THREE.FrontSide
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

// The box around the walls of the model of a text, empty when it has none.
function wallsOf(model: THREE.Object3D): THREE.Box3 {
    const box = new THREE.Box3()
    for (const object of model.children) {
        if ((object.userData.item as Item | undefined)?.kind === 'wall') {
            box.expandByObject(object)
        }
    }
    return box
}

// The solids of an element, without the elements it holds, as the doors of a wall.
function partsOf(element: THREE.Object3D): THREE.Mesh[] {
    return element.children.filter((part): part is THREE.Mesh => part instanceof THREE.Mesh)
}

// The ways to look at something thin, as a wall or a window: nearly square to its faces, the one that
// is the nearest to the present way first; none for a thing that is not thin.
function facesOf(box: THREE.Box3, present: number): { yaw: number; slope: number }[] {
    const size = box.getSize(new THREE.Vector3())
    if (Math.min(size.x, size.z) > Math.max(size.x, size.z) / 3 || size.y < Math.min(size.x, size.z)) {
        return []
    }
    const square = size.x < size.z ? Math.PI / 2 : 0
    const faces = Math.cos(present - square) >= 0 ? [square, square + Math.PI] : [square + Math.PI, square]
    const aside = THREE.MathUtils.degToRad(25)
    return faces.flatMap((face) => [face + aside, face - aside, face].map((yaw) => ({ yaw, slope: -12 })))
}

// The box around objects, empty when there are none.
function boxOf(objects: THREE.Object3D[]): THREE.Box3 {
    const box = new THREE.Box3()
    objects.forEach((object) => box.expandByObject(object))
    return box
}

// A solid drawn at the same places as another that is drawn many times.
function copiesOf(mesh: THREE.InstancedMesh): THREE.InstancedMesh {
    const copies = new THREE.InstancedMesh(mesh.geometry, undefined, mesh.count)
    copies.instanceMatrix = mesh.instanceMatrix
    return copies
}

// Whether a ray comes out of a solid where it hits it.
function isFromInside(hit: THREE.Intersection, caster: THREE.Raycaster): boolean {
    const normal = hit.face?.normal.clone().transformDirection(hit.object.matrixWorld)
    return normal !== undefined && normal.dot(caster.ray.direction) > 0
}

// Where a solid is drawn: once, or at each of its copies.
function placesOf(mesh: THREE.Mesh): THREE.Matrix4[] {
    if (!(mesh instanceof THREE.InstancedMesh)) {
        return [mesh.matrixWorld]
    }
    return Array.from({ length: mesh.count }, (_, index) => {
        const matrix = new THREE.Matrix4()
        mesh.getMatrixAt(index, matrix)
        return matrix.premultiply(mesh.matrixWorld)
    })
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
