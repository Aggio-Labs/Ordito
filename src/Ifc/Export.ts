// Ifc/Export.ts - writes a project of Voice Building Modeling as an IFC4 model, for any other tool of
// BIM: its levels, its grids, its walls with their openings, its roofs, its other objects, their types,
// their layers, their framing piece by piece, their properties and their colours
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { cutAround, frameWall, type Panel } from '../Language/Framing'
import { buildWall, layOutWall, slidesOf, squareEnds, type Item, type WallLayout } from '../Language/Geometry'
import { isGuid } from '../Language/Guid'
import type { Location } from '../Language/Location'
import { layJoists, type Strip } from '../Language/Joists'
import { finishOf, Palette } from '../Language/Materials'
import {
    pointOf,
    thicknessOf,
    typeKindOf,
    undersideOf,
    uprightOf,
    type Layer,
    type Millimetres,
    type ObjectType,
    type PlacedObject,
    type Point,
    type Project,
    type Property,
    type Roof,
    type Side,
    type StreetShape,
    type Studs,
    type Void,
    type Wall,
} from '../Language/Model'
import { buildObjects, joistsAlongX, pointsOf } from '../Language/Objects'
import { groundOf } from '../Language/References'
import { layOutRoof, type Pushed } from '../Language/Roofs'
import { frameOf, outwards, Pieces, push, raise, toScene, type Range } from '../Language/Shapes'
import { addUnderSlopes } from '../Language/Slopes'
import {
    classes,
    climateSets,
    furniture,
    isAskable,
    propertySets,
    street,
    type IfcClass,
    type IfcProperty,
} from './Classes'
import { guidFrom, orditoGuid } from './Guid'
import { paintOf, ShapeWriter, type Body, type Box, type Frame, type Paint } from './Shape'
import { derived, StepFile, typed, whole, word, type Ref, type Value } from './Step'

/** An IFC model, and what could not be put in it. */
export interface IfcModel {
    text: string
    /** How many objects of the project it holds, their parts not counted. */
    count: number
    /** The names of the objects that could not be worked out. */
    missing: string[]
}

/** A thing in the file: its line, its guid, and where it is. */
interface Written {
    ref: Ref
    guid: string
    frame: Frame
}

/** What a line of the file says of an object. */
interface Description {
    guid: string
    name: string
    /** What it is, in words. */
    says?: string
    frame: Frame
    shape: Ref | null
    /** The attributes its class has besides those of any element, in place of its `PredefinedType`. */
    attributes?: Value[]
}

/** How a slab lies: flat, or as a slope of a roof. */
interface Lie {
    /** Where a point of the plan is in the frame of the slab. */
    place: (point: Point) => Point
    /** How far it is raised along the y axis of its frame for a step up: the pitch of a slope. */
    lean: number
}

/** What relates a thing to others: the class of the relation, and the way it is written. */
type Links = Map<Ref, { guid: string; others: Ref[] }>

/** The class of a roof with two slopes. */
const roofClass: IfcClass = { name: 'IfcRoof', predefined: 'GABLE_ROOF' }

/** A slab that is not a slope. */
const flat: Lie = { place: (point) => point, lean: 0 }

/** How far the grid lines go past the project. */
const gridMargin = 2000

/** What a layer is for, in the words IFC gives as examples, by its role in either language. */
const layerCategories: [RegExp, string][] = [
    [/^structure$/, 'LoadBearing'],
    [/^(isolation|insulation)$/, 'Insulation'],
    [/^(revêtement|cladding)$/, 'Outer finish'],
    [/^(finition|finish)$/, 'Inner finish'],
    [/^(support|sheathing)$/, 'Sheathing'],
    [/^membrane$/, 'Membrane'],
]

/**
 * Writes a project as an IFC4 model. What has a guid in the text keeps it; the others have one worked
 * out from what they belong to and their name, the same at each export.
 *
 * @param project - The project read from its text; what it cannot work out is left out.
 * @param name - The name of the file.
 * @param date - When it is written.
 */
export function exportIfc(project: Project, name: string, date = new Date()): IfcModel {
    return new Exporter(project).write(name, date)
}

/** Writes one project. */
class Exporter {
    private readonly file = new StepFile()
    private readonly shapes: ShapeWriter
    private readonly palette: Palette
    /** The guids given so far: a line copied with its guid gets another one. */
    private readonly guids = new Set<string>()
    private readonly projectGuid: string
    private readonly storeys = new Map<string, Written>()
    private readonly missing: string[] = []
    private count = 0

    private readonly types = new Map<string, { ref: Ref; guid: string; objects: Ref[] }>()
    private readonly materials = new Map<string, Ref>()
    private readonly layerSets = new Map<ObjectType, Ref>()
    private readonly made = new Map<string, { ref: Ref; objects: Ref[] }>()
    private readonly contents: Links = new Map()
    private readonly parts: Links = new Map()

    constructor(private readonly project: Project) {
        this.shapes = new ShapeWriter(this.file, project.location?.trueNorth)
        this.palette = new Palette(project.materials)
        this.projectGuid = this.guidOf(project.guid, orditoGuid, `project ${project.name}`)
    }

    /** Writes the whole model. */
    write(name: string, date: Date): IfcModel {
        const { project, file } = this
        const root = file.add(
            'IfcProject',
            this.projectGuid,
            null,
            project.name,
            ...[null, null, null, null],
            [this.shapes.context],
            this.units(),
        )
        const site = this.writeSite(root)
        this.writeGrids()
        // The drawn objects first: the rocks and the trees among them stand on the ground.
        const drawn = new Map<PlacedObject, THREE.Object3D>()
        for (const object of buildObjects(project, this.palette)) {
            const item = object.userData.item as Item
            if (item.kind === 'object') {
                drawn.set(item.object, object)
            }
        }
        project.walls.forEach((wall) => this.tell(wall.name, this.writeWall(wall)))
        project.roofs.forEach((roof) => this.tell(roof.name, this.writeRoof(roof)))
        project.objects.forEach((object) => this.tell(object.name, this.writeObject(object, drawn.get(object), site)))
        this.writeLinks()
        const text = file.toText('IFC4', 'DesignTransferView_V1.0', name, date)
        return { text, count: this.count, missing: this.missing }
    }

    // Counts an object, or keeps its name when it could not be worked out.
    private tell(name: string, isWritten: boolean): void {
        if (isWritten) {
            this.count++
        } else {
            this.missing.push(name)
        }
    }

    // The site, the building and the levels, one in another.
    private writeSite(root: Ref): Written {
        const { project, file, shapes, projectGuid } = this
        const siteFrame = shapes.place(new THREE.Matrix4())
        const site: Written = { guid: this.guidOf(undefined, projectGuid, 'site'), frame: siteFrame, ref: root }
        const element = word('ELEMENT')
        const { location } = project
        const address = this.addressOf(location)
        const elevation = location?.elevation ?? null
        site.ref = file.add(
            'IfcSite',
            ...[site.guid, null, project.name, location?.text, null, siteFrame.ref, null, null, element],
            ...[angleOf(location?.latitude), angleOf(location?.longitude), elevation, null, address],
        )
        link(this.parts, root, projectGuid, site.ref)

        const building = project.building ?? { name: project.name }
        const buildingFrame = shapes.place(new THREE.Matrix4(), siteFrame)
        const buildingGuid = this.guidOf(building.guid, projectGuid, 'building')
        const buildingRef = file.add(
            'IfcBuilding',
            ...[buildingGuid, null, building.name, null, null, buildingFrame.ref, null, null, element],
            ...[elevation, null, address],
        )
        link(this.parts, site.ref, site.guid, buildingRef)
        if (location) {
            const sets = climateSets(location)
            this.describe(buildingRef, buildingGuid, 'Pset_OutsideDesignCriteria', sets.building)
            this.describe(site.ref, site.guid, 'Ordito', sets.site)
        }

        for (const level of [...project.levels].sort((a, b) => a.elevation - b.elevation)) {
            if (this.storeys.has(level.name)) {
                continue
            }
            const frame = shapes.place(at({ x: 0, y: 0 }, level.elevation), buildingFrame)
            const guid = this.guidOf(level.guid, projectGuid, `level ${level.name}`)
            const ref = file.add(
                'IfcBuildingStorey',
                ...[guid, null, level.text || level.name, level.name, null, frame.ref, null, null, element],
                level.elevation,
            )
            this.storeys.set(level.name, { ref, guid, frame })
            link(this.parts, buildingRef, buildingGuid, ref)
        }
        return site
    }

    // The address of the project, or null when the text does not say it.
    private addressOf(location: Location | undefined): Value {
        const address = location?.address
        return address
            ? this.file.add(
                  'IfcPostalAddress',
                  ...[word('SITE'), null, null, null, [address.street], null],
                  ...[address.town, address.region, address.postalCode, address.country],
              )
            : null
    }

    // Gives a set of properties to the site or to the building, unless it is empty.
    private describe(of: Ref, guid: string, name: string, properties: IfcProperty[]): void {
        if (properties.length > 0) {
            const set = this.addPropertySet(guid, name, properties)
            this.file.add(
                'IfcRelDefinesByProperties',
                this.guidOf(undefined, guid, `${name} link`),
                ...[null, null, null],
                [of],
                set,
            )
        }
    }

    // The grid lines, on the ground floor; IFC wants some each way.
    private writeGrids(): void {
        const { project, file, shapes } = this
        const ground = project.levels.find((level) => level.elevation === groundOf(project.levels))
        const storey = this.storeys.get(ground?.name ?? '')
        const [across, along] = (['x', 'y'] as const).map((axis) => project.grids.filter((grid) => grid.axis === axis))
        if (!storey || across.length === 0 || along.length === 0) {
            return
        }
        const ends = project.walls.flatMap((wall) => [pointOf(project, wall.from), pointOf(project, wall.to)])
        const reach = (axis: 'x' | 'y', grids: { at: number }[]): Range => {
            const places = [...grids.map((grid) => grid.at), ...ends.flatMap((end) => (end ? [end[axis]] : []))]
            return [Math.min(...places) - gridMargin, Math.max(...places) + gridMargin]
        }
        const [x, y] = [reach('x', across), reach('y', along)]
        const lines: Ref[] = []
        const axis = (name: string, from: Point, to: Point): Ref => {
            const line = shapes.line([from, to])
            lines.push(line)
            return file.add('IfcGridAxis', name, line, true)
        }
        const u = across.map((grid) => axis(grid.name, { x: grid.at, y: y[0] }, { x: grid.at, y: y[1] }))
        const v = along.map((grid) => axis(grid.name, { x: x[0], y: grid.at }, { x: x[1], y: grid.at }))
        const frame = shapes.place(storey.frame.matrix, storey.frame)
        const guid = this.guidOf(undefined, this.projectGuid, 'grids')
        const isSquare = word('RECTANGULAR')
        const grid = file.add(
            'IfcGrid',
            ...[guid, null, project.name, null, null, frame.ref],
            ...[shapes.planShape(lines), u, v, null, isSquare],
        )
        link(this.contents, storey.ref, storey.guid, grid)
    }

    // A wall. One with studs is made of its parts; the others are one solid, with their layers beside
    // it, which is the wall every tool reads as its own.
    private writeWall(wall: Wall): boolean {
        const layout = layOutWall(this.project, wall)
        const storey = this.storeys.get(wall.level)
        if (!layout || !storey) {
            return false
        }
        const { length, height, type, across, slices, corners, tops } = layout
        const frame = this.shapes.place(frameOf(layout.from, layout.to, layout.elevation), storey.frame)
        const isFramed = slices.some(({ layer }) => layer?.studs)
        const kind = this.classOf(wall.ifcClass ?? type?.ifcClass, wallClass(type))
        const face: Panel = { along: [0, length], up: [0, height] }
        let body: Body | undefined = { type: 'SweptSolid', items: [] }
        if (!isFramed && tops.length > 0) {
            // Cut under the slopes; its holes are openings.
            body = this.meshes([this.wallUnderSlopes({ ...layout, holes: [] }, frame)], frame)
        } else if (!isFramed) {
            body.items = this.shapes.paint(
                [this.shapes.raise(outlineOf(face, across, corners, face), [], [0, height])],
                this.paintOf(slices[0].layer, type),
            )
        }
        const axis: [Point, Point] = [
            { x: 0, y: 0 },
            { x: length, y: 0 },
        ]
        const written = this.addElement(kind, type, wall.properties, {
            guid: this.guidOf(wall.guid, this.projectGuid, `wall ${wall.name}`),
            name: wall.name,
            says: type?.text,
            frame,
            shape: this.shapes.shape(body, axis),
        })
        link(this.contents, storey.ref, storey.guid, written.ref)
        if (isFramed && tops.length > 0) {
            this.writePartsUnderSlopes(written, layout)
        } else if (isFramed) {
            this.writeWallParts(written, layout)
        } else if (type && slices[0].layer && tops.length > 0) {
            this.make(`layers ${type.name}`, written.ref, () => this.layerSet(type))
        } else if (type && slices[0].layer) {
            // The layers go from the exterior face, on the right of the path, to the left.
            const set = this.layerSet(type)
            this.make(`usage ${type.name} ${across[1]}`, written.ref, () =>
                this.file.add('IfcMaterialLayerSetUsage', set, word('AXIS2'), word('POSITIVE'), -across[1], null),
            )
        }
        this.writeOpenings(wall, layout, written, storey)
        return true
    }

    // The layers of a framed wall, and each of its studs, its plates and its lintels.
    private writeWallParts(wall: Written, { length, height, type, slices, holes, corners }: WallLayout): void {
        const face: Panel = { along: [0, length], up: [0, height] }
        for (const { layer, across } of slices) {
            if (!layer) {
                continue
            }
            const y: Range = [-across[1], -across[0]]
            if (!layer.studs) {
                const solids = cutAround(face, holes).map((panel) =>
                    this.shapes.raise(outlineOf(panel, across, corners, face), [], panel.up),
                )
                this.addPart(wall, layer, type, solids)
                continue
            }
            const framed: Panel = { along: squareEnds(length, across, corners), up: face.up }
            const { members, studs, between } = frameWall(framed, holes, layer.studs)
            for (const piece of [...members, ...studs]) {
                const kind = memberClass(piece, layer.studs, holes)
                this.addMember(wall, layer, kind, { x: piece.along, y, z: piece.up })
            }
            if (layer.between) {
                const solids = between.map(({ along, up }) => this.shapes.box({ x: along, y, z: up }))
                this.addPart(wall, layer.between, type, solids)
            }
        }
    }

    // The layers of a wall cut under slopes, as they are drawn.
    private wallUnderSlopes(layout: WallLayout, frame: Frame): THREE.Object3D {
        const pieces = new Pieces()
        addUnderSlopes(pieces, this.palette, { ...layout, frame: frame.matrix })
        return pieces.build('')
    }

    // The parts of a framed wall that goes up to slopes: its layers, and its studs and its plates cut on the rake.
    private writePartsUnderSlopes(wall: Written, layout: WallLayout): void {
        const framed = layout.slices.flatMap(({ layer }) => (layer?.studs ? [layer] : []))
        const drawn = this.wallUnderSlopes(layout, wall.frame)
        const inWall = wall.frame.matrix.clone().invert()
        // What is hidden between the others is drawn apart: a layer may be in two meshes.
        const byLayer = new Map<Layer, THREE.BufferGeometry[]>()
        for (const { geometry, userData } of drawn.children as THREE.Mesh[]) {
            const layer = userData.layer as Layer
            byLayer.set(layer, [...(byLayer.get(layer) ?? []), ...solidsOf(geometry, userData.pieces as number[])])
        }
        for (const [layer, solids] of byLayer) {
            const items = (solid: THREE.BufferGeometry, frame: Frame): Ref[] =>
                this.shapes.mesh(solid, new THREE.Matrix4(), frame)
            if (!framed.includes(layer)) {
                const refs = solids.flatMap((solid) => items(solid, wall.frame))
                this.addPart(wall, layer, layout.type, refs, 'Tessellation')
                continue
            }
            for (const solid of solids) {
                const { min, max } = new THREE.Box3().setFromBufferAttribute(
                    solid.clone().applyMatrix4(inWall).getAttribute('position') as THREE.BufferAttribute,
                )
                const range = (axis: 'x' | 'y' | 'z'): Range => [min[axis] * 1000, max[axis] * 1000]
                const kind = memberClass({ along: range('x'), up: range('y') }, layer.studs!, layout.holes)
                const frame = this.shapes.place(wall.frame.matrix, wall.frame)
                const place = [min.x, -max.z, min.y].map((value) => Math.round(value * 1000)).join(' ')
                this.addPiece(wall, layer, kind, place, frame, { type: 'Tessellation', items: items(solid, frame) })
            }
        }
    }

    // The holes of a wall, each filled by its door or its window as it is drawn.
    private writeOpenings(wall: Wall, layout: WallLayout, written: Written, storey: Written): void {
        if (layout.holes.length === 0) {
            return
        }
        const drawn = buildWall(this.project, this.palette, wall)
        drawn?.updateMatrixWorld(true)
        for (const hole of layout.holes) {
            const { opening, type, along, up } = hole
            const corner = written.frame.matrix
                .clone()
                .multiply(new THREE.Matrix4().makeTranslation(along[0] / 1000, up[0] / 1000, layout.across[1] / 1000))
            const frame = this.shapes.place(corner, written.frame)
            const [width, height] = [along[1] - along[0], up[1] - up[0]]
            const solid = this.shapes.hole(width, height, layout.across[1] - layout.across[0])
            const guid = this.guidOf(opening.guid, this.projectGuid, `${opening.kind} ${opening.name}`)
            const cut = this.addHole(written, this.guidOf(undefined, guid, 'opening'), opening.name, frame, solid)

            const fillingFrame = this.shapes.place(corner, frame)
            const parts = drawn?.children.filter((part) => {
                const item = part.userData.item as Item | undefined
                return item?.kind === 'opening' && item.opening === opening
            })
            const filling = this.addElement(
                this.classOf(
                    opening.ifcClass ?? type.ifcClass,
                    opening.kind === 'door' ? { name: 'IfcDoor' } : { name: 'IfcWindow' },
                    true,
                ),
                type,
                opening.properties,
                {
                    guid,
                    name: opening.name,
                    says: type.text,
                    frame: fillingFrame,
                    shape: this.shapes.shape(this.meshes(parts ?? [], fillingFrame)),
                    attributes: [height, width, null, null, null],
                },
            )
            this.file.add(
                'IfcRelFillsElement',
                ...[this.guidOf(undefined, guid, 'fills'), null, null, null, cut, filling.ref],
            )
            // A tall wall holds the openings of several levels.
            const own = this.storeys.get(opening.level) ?? storey
            link(this.contents, own.ref, own.guid, filling.ref)
            this.count++
        }
    }

    // A roof, made of its two slopes and its trusses; the walls that close its ends are walls.
    private writeRoof(roof: Roof): boolean {
        const layout = layOutRoof(this.project, roof)
        const storey = this.storeys.get(roof.level)
        if (!layout || !storey) {
            return false
        }
        const { type, gable } = layout
        const frame = this.shapes.place(storey.frame.matrix, storey.frame)
        const written = this.addElement(this.classOf(type?.ifcClass, roofClass), type, roof.properties, {
            guid: this.guidOf(roof.guid, this.projectGuid, `roof ${roof.name}`),
            name: roof.name,
            says: type?.text,
            frame,
            shape: null,
        })
        link(this.contents, storey.ref, storey.guid, written.ref)

        const solid = (layer: Layer | undefined, { points, by }: Pushed, within: Frame): Ref[] =>
            this.shapes.paint(
                this.shapes.mesh(outwards(push(points, by)), new THREE.Matrix4(), within),
                layer ? this.paintOf(layer) : { colour: 0x6b4f43, transparency: 0 },
            )
        layout.slopes.forEach((layers, index) => {
            const own = this.shapes.place(frame.matrix, frame)
            const items = layers.flatMap(({ layer, shape }) => solid(layer, shape, own))
            const slope = this.addElement({ name: 'IfcSlab', predefined: 'ROOF' }, undefined, [], {
                guid: this.guidOf(undefined, written.guid, `slope ${index + 1}`),
                name: `${roof.name}-${index + 1}`,
                frame: own,
                shape: this.shapes.shape({ type: 'Tessellation', items }),
            })
            link(this.parts, written.ref, written.guid, slope.ref)
            if (type && layers[0].layer) {
                this.make(`layers ${type.name}`, slope.ref, () => this.layerSet(type))
            }
        })
        layout.gables.forEach((layers, index) => {
            const own = this.shapes.place(frame.matrix, storey.frame)
            const items = layers.flatMap(({ layer, shape }) => solid(layer, shape, own))
            const wall = this.addElement(this.classOf(gable?.ifcClass, wallClass(gable)), gable, [], {
                guid: this.guidOf(undefined, written.guid, `gable ${index + 1}`),
                name: `${roof.name}-G${index + 1}`,
                says: gable?.text,
                frame: own,
                shape: this.shapes.shape({ type: 'Tessellation', items }),
            })
            link(this.contents, storey.ref, storey.guid, wall.ref)
        })
        const roles = { chord: 'CHORD', post: 'POST', web: 'BRACE' } as const
        layout.trusses.forEach(({ at: place, layer, members }, index) => {
            const own = this.shapes.place(frame.matrix, frame)
            const truss = this.addElement({ name: 'IfcElementAssembly' }, undefined, [], {
                guid: this.guidOf(undefined, written.guid, `truss ${Math.round(place)}`),
                name: `${roof.name}-T${index + 1}`,
                says: layer.text,
                frame: own,
                shape: null,
                attributes: [word('FACTORY'), word('TRUSS')],
            })
            link(this.parts, written.ref, written.guid, truss.ref)
            members.forEach(({ role, shape }, member) => {
                const inner = this.shapes.place(own.matrix, own)
                const piece = this.addElement({ name: 'IfcMember', predefined: roles[role] }, undefined, [], {
                    guid: this.guidOf(undefined, truss.guid, `member ${member + 1}`),
                    name: layer.text,
                    frame: inner,
                    shape: this.shapes.shape({ type: 'Tessellation', items: solid(layer, shape, inner) }),
                })
                link(this.parts, truss.ref, truss.guid, piece.ref)
                this.makeOf(layer, piece.ref)
            })
        })
        return true
    }

    // Any other object: a slab with its layers, a post and a beam as solids, the others as drawn.
    private writeObject(object: PlacedObject, drawn: THREE.Object3D | undefined, site: Written): boolean {
        const storey = this.storeys.get(object.level)
        if (!drawn || !storey) {
            return false
        }
        const { project: read } = this
        const type = read.types.find(({ kind, name }) => kind === typeKindOf(object.kind) && name === object.type)
        const shape = type?.shape
        const usual = { ...(shape && shape in street ? street[shape as StreetShape] : classes[object.kind]) }
        if (object.kind === 'furniture' && usual.name === 'IfcFurniture') {
            usual.predefined = furniture[shape ?? 'box'] ?? usual.predefined
        }
        const kind = this.classOf(object.ifcClass ?? type?.ifcClass, usual)
        const isOnSite = usual.name === 'IfcGeographicElement'
        const holder = isOnSite ? site : storey

        const level = read.levels.find(({ name }) => name === object.level)!.elevation
        const base = level + (object.base ?? 0)
        const start = [object.place, object.from, object.along?.[0], object.outline?.[0]].find((place) => place)
        const from = start && pointOf(read, start)
        const to = object.to && pointOf(read, object.to)
        let place = at(from ?? { x: 0, y: 0 }, base)
        let body: Body | undefined
        let frame: Frame
        const lie = object.kind === 'slope' ? lieOf(object) : flat
        const underside = object.kind === 'slope' && undersideOf(read, object)
        if (type && (object.kind === 'slab' || underside)) {
            const origin = { x: 0, y: 0 }
            place = at(
                origin,
                underside ? underside.elevationAt(origin) : level + (object.raised ?? 0) - thicknessOf(type),
            )
            if (object.descent) {
                place.multiply(tiltOf(object.descent))
            }
            frame = this.shapes.place(place, holder.frame)
            body = this.slabBody(object, type, frame, lie)
        } else if (object.kind === 'column' && type) {
            place.multiply(new THREE.Matrix4().makeRotationY((object.turned * Math.PI) / 180))
            frame = this.shapes.place(place, holder.frame)
            const top = read.levels.find(({ name }) => name === object.topLevel)?.elevation
            const height = object.height ?? (top ?? base) - base
            const [width, depth] = [type.width ?? 300, type.height ?? 300]
            const solid = type.round
                ? this.shapes.shaft(type.round, height)
                : this.shapes.box({ x: [-width / 2, width / 2], y: [-depth / 2, depth / 2], z: [0, height] })
            body = { type: 'SweptSolid', items: [solid] }
        } else if (object.kind === 'beam' && type && from && to) {
            const [width, height] = [type.width ?? 200, type.height ?? 400]
            frame = this.shapes.place(frameOf(from, to, level + (object.raised ?? 0) - height), holder.frame)
            const length = Math.hypot(to.x - from.x, to.y - from.y)
            const box = { x: [0, length] as Range, y: [-width / 2, width / 2] as Range, z: [0, height] as Range }
            body = { type: 'SweptSolid', items: [this.shapes.box(box)] }
        } else {
            frame = this.shapes.place(place, holder.frame)
            body = this.meshes([drawn], frame)
        }
        if (body?.type === 'SweptSolid' && object.kind !== 'slab' && object.kind !== 'slope') {
            this.shapes.paint(body.items, this.paintOf(undefined, type, 0xd9c9a8))
        }

        const attributes: Record<string, Value[]> = {
            IfcMechanicalFastener: [type?.width, type?.height, word('ANCHORBOLT')],
            IfcDistributionElement: [],
            // Of the steel in the concrete, only the diameter is known.
            IfcTendon: [null, null, type?.round, null, null, null, null, null, null],
            IfcReinforcingBar: [null, type?.round, null, null, null, null],
        }
        const written = this.addElement(kind, type, object.properties, {
            guid: this.guidOf(object.guid, this.projectGuid, `${object.kind} ${object.name}`),
            name: object.name,
            says: type?.text,
            frame,
            shape: this.shapes.shape(body),
            attributes: attributes[kind.name],
        })
        link(this.contents, holder.ref, holder.guid, written.ref)
        if (!type && object.type !== undefined) {
            this.makeOf({ material: object.type }, written.ref)
        }
        if ((object.kind === 'slab' || object.kind === 'slope') && type) {
            this.writeSlabParts(object, type, written, !body, lie)
        }
        return true
    }

    // The solid of a slab or a slope, whole: its holes are openings. One with joists has none, but its parts.
    private slabBody(object: PlacedObject, type: ObjectType, frame: Frame, { place, lean }: Lie): Body | undefined {
        const outline = pointsOf(this.project, object.outline)?.map(place)
        if (!outline || type.layers.some((layer) => layer.studs)) {
            return undefined
        }
        const paint = this.paintOf(type.layers.at(0), type, 0xd9c9a8)
        if (!type.rounding || object.descent) {
            const solid = this.shapes.raise(outline, [], [0, thicknessOf(type)], lean)
            return { type: 'SweptSolid', items: this.shapes.paint([solid], paint) }
        }
        const thickness = thicknessOf(type)
        const solid = outwards(raise(outline, [], [0, thickness], type.rounding))
        return { type: 'Tessellation', items: this.shapes.paint(this.shapes.mesh(solid, frame.matrix, frame), paint) }
    }

    // The layers of a slab: beside its solid, or each apart when it has joists; and its holes.
    private writeSlabParts(object: PlacedObject, type: ObjectType, slab: Written, isFramed: boolean, lie: Lie): void {
        const outline = pointsOf(this.project, object.outline) ?? []
        const thickness = thicknessOf(type)
        const holes = object.voids.flatMap((hole): (Void & { points: Point[] })[] => {
            const points = pointsOf(this.project, hole.outline)
            return points ? [{ ...hole, points }] : []
        })
        if (!isFramed && type.layers.length > 0) {
            const set = this.layerSet(type)
            this.make(`usage ${type.name}`, slab.ref, () =>
                this.file.add('IfcMaterialLayerSetUsage', set, word('AXIS3'), word('NEGATIVE'), thickness, null),
            )
        }
        let top = thickness
        for (const layer of isFramed ? type.layers : []) {
            const z: Range = [top - layer.thickness, top]
            top = z[0]
            const alongX = joistsAlongX(this.project, object)
            if (layer.studs && alongX !== undefined) {
                this.writeJoists(slab, layer, alongX, outline, holes, z, lie)
            } else if (layer.thickness > 0) {
                const solid = this.shapes.raise(
                    outline.map(lie.place),
                    holes.map(({ points }) => points.map(lie.place)),
                    z,
                    lie.lean,
                )
                this.addPart(slab, layer, type, [solid])
            }
        }
        for (const hole of holes) {
            const guid = this.guidOf(hole.guid, slab.guid, `void ${hole.name}`)
            const frame = this.shapes.place(slab.frame.matrix, slab.frame)
            const solid = this.shapes.raise(hole.points.map(lie.place), [], [0, thickness], lie.lean)
            this.addHole(slab, guid, hole.name, frame, solid)
        }
    }

    // The joists of a layer of a slab or the rafters of a slope, each apart, and what is between them.
    private writeJoists(
        slab: Written,
        layer: Layer,
        alongX: boolean,
        outline: Point[],
        holes: { points: Point[] }[],
        z: Range,
        lie: Lie,
    ): void {
        const { place, lean } = lie
        const turn = (points: Point[]): Point[] => (alongX ? points : points.map(({ x, y }) => ({ x: y, y: x })))
        const holesTurned = holes.map(({ points }) => turn(points))
        const { joists, between } = layJoists(turn(outline), holesTurned, layer.studs!)
        const box = ({ along, across }: Strip): Box =>
            alongX ? { x: along, y: across, z } : { x: across, y: along, z }
        const kind: IfcClass = layer.studs!.isFurring
            ? { name: 'IfcMember', predefined: 'FURRING', isOwn: true }
            : lie !== flat
              ? { name: 'IfcMember', predefined: 'RAFTER' }
              : { name: 'IfcBeam', predefined: 'JOIST' }
        const leaning = (strip: Strip): Ref => {
            const { x, y } = box(strip)
            const [near, far] = y.map((end) => x.map((side) => place({ x: side, y: end })))
            return this.shapes.raise([...near, ...far.reverse()], [], z, lean)
        }
        for (const strip of joists) {
            if (lie === flat) {
                this.addMember(slab, layer, kind, box(strip))
                continue
            }
            const start = [box(strip).x[0], box(strip).y[0], z[0]].map(Math.round).join(' ')
            const frame = this.shapes.place(slab.frame.matrix, slab.frame)
            this.addPiece(slab, layer, kind, start, frame, { type: 'SweptSolid', items: [leaning(strip)] })
        }
        if (layer.between) {
            const solids = between.map((strip) => (lie === flat ? this.shapes.box(box(strip)) : leaning(strip)))
            this.addPart(slab, layer.between, undefined, solids)
        }
    }

    // A layer, as a part of the wall or the slab it is in.
    private addPart(
        parent: Written,
        layer: Layer,
        type: ObjectType | undefined,
        solids: Ref[],
        as: Body['type'] = 'SweptSolid',
    ): void {
        const isInsulation = /^(isolation|insulation)$/.test(layer.role)
        const kind: IfcClass = isInsulation
            ? { name: 'IfcBuildingElementPart', predefined: 'INSULATION' }
            : { name: 'IfcBuildingElementPart', predefined: 'NOTDEFINED' }
        const frame = this.shapes.place(parent.frame.matrix, parent.frame)
        const items = this.shapes.paint(solids, this.paintOf(layer, type))
        const part = this.addElement(kind, undefined, [], {
            guid: this.guidOf(undefined, parent.guid, `layer ${layer.place}`),
            name: layer.text,
            frame,
            shape: this.shapes.shape({ type: as, items }),
        })
        link(this.parts, parent.ref, parent.guid, part.ref)
        this.makeOf(layer, part.ref)
    }

    // A stud, a plate, a lintel or a joist, square.
    private addMember(parent: Written, layer: Layer, kind: IfcClass, { x, y, z }: Box): void {
        const corner = parent.frame.matrix
            .clone()
            .multiply(new THREE.Matrix4().makeTranslation(x[0] / 1000, z[0] / 1000, -y[0] / 1000))
        const frame = this.shapes.place(corner, parent.frame)
        const solid = this.shapes.box({ x: [0, x[1] - x[0]], y: [0, y[1] - y[0]], z: [0, z[1] - z[0]] })
        const place = [x[0], y[0], z[0]].map(Math.round).join(' ')
        this.addPiece(parent, layer, kind, place, frame, { type: 'SweptSolid', items: [solid] })
    }

    // A piece of the framing; its guid comes from its place in the wall or the slab, so it changes only
    // when the piece moves.
    private addPiece(parent: Written, layer: Layer, kind: IfcClass, place: string, frame: Frame, body: Body): void {
        this.shapes.paint(body.items, this.paintOf(layer))
        const piece = this.addElement(kind, undefined, [], {
            guid: this.guidOf(undefined, parent.guid, `layer ${layer.place} piece ${place}`),
            name: layer.text,
            frame,
            shape: this.shapes.shape(body),
        })
        link(this.parts, parent.ref, parent.guid, piece.ref)
        this.makeOf(layer, piece.ref)
    }

    // A hole in a wall or a slab. That of a wall has a guid of its own: the one of the text is for the
    // door or the window that fills it.
    private addHole(parent: Written, guid: string, name: string, frame: Frame, solid: Ref): Ref {
        const shape = this.shapes.shape({ type: 'SweptSolid', items: [solid] })
        const hole = this.file.add(
            'IfcOpeningElement',
            ...[guid, null, name, null, null],
            ...[frame.ref, shape, name, word('OPENING')],
        )
        this.file.add('IfcRelVoidsElement', this.guidOf(undefined, guid, 'voids'), null, null, null, parent.ref, hole)
        return hole
    }

    // Writes an object, with its type and its properties.
    private addElement(
        kind: IfcClass,
        type: ObjectType | undefined,
        written: Property[],
        { guid, name, says, frame, shape, attributes }: Description,
    ): Written {
        const own = kind.isOwn ? kind.predefined : undefined
        // An object that has a type leaves it to say which one of its class it is.
        const predefined = type || !kind.predefined ? null : word(own ? 'USERDEFINED' : kind.predefined)
        const ref = this.file.add(
            kind.name,
            ...[guid, null, name, null, own ?? says, frame.ref, shape, name],
            ...(attributes ?? [predefined]),
        )
        if (type) {
            this.typeOf(type, kind).objects.push(ref)
        }
        for (const set of this.propertySets(guid, kind, written)) {
            const relation = this.guidOf(undefined, guid, `has ${set.name}`)
            this.file.add('IfcRelDefinesByProperties', relation, null, null, null, [ref], set.ref)
        }
        return { ref, guid, frame }
    }

    // The type of an object, written the first time one of its objects is.
    private typeOf(type: ObjectType, kind: IfcClass): { ref: Ref; guid: string; objects: Ref[] } {
        const key = `${kind.name} ${type.name}`
        const known = this.types.get(key)
        if (known) {
            return known
        }
        const guid = this.guidOf(undefined, this.projectGuid, `type ${type.kind} ${type.name}`)
        const predefined = word(kind.isOwn ? 'USERDEFINED' : (kind.predefined ?? 'NOTDEFINED'))
        const attributes: Record<string, Value[]> = {
            IfcDoor: [word('DOOR'), word(doorOperation(type)), null, null],
            IfcWindow: [word('WINDOW'), word('NOTDEFINED'), null, null],
            IfcFurniture: [word('NOTDEFINED'), predefined],
            IfcMechanicalFastener: [predefined, type.width, type.height],
            IfcDistributionElement: [],
            IfcTendon: [predefined, type.round, null, null],
            IfcReinforcingBar: [predefined, type.round, null, null, null, null, null],
        }
        const sets = this.propertySets(guid, kind, type.properties).map((set) => set.ref)
        const ref = this.file.add(
            `${kind.name}Type`,
            ...[guid, null, type.name, type.text, null, sets.length > 0 ? sets : null, null, type.name],
            kind.isOwn ? kind.predefined : null,
            ...(attributes[kind.name] ?? [predefined]),
        )
        const written = { ref, guid, objects: [] }
        this.types.set(key, written)

        const [first, second] = [type.material, type.second].map((name) => name && this.materialOf({ material: name }))
        if (type.layers.length > 0) {
            this.make(`layers ${type.name}`, ref, () => this.layerSet(type))
        } else if (first && second && first !== second) {
            this.make(`${type.material} and ${type.second}`, ref, () => {
                const parts = [type.material, type.second].map((name, index) =>
                    this.file.add('IfcMaterialConstituent', name, null, index === 0 ? first : second, null, null),
                )
                return this.file.add('IfcMaterialConstituentSet', null, null, parts)
            })
        } else if (type.material) {
            this.makeOf({ material: type.material }, ref)
        }
        return written
    }

    // The sets of properties of an object or a type.
    private propertySets(guid: string, kind: IfcClass, written: Property[]): { name: string; ref: Ref }[] {
        return [...propertySets(kind.name, written)].map(([name, properties]) => ({
            name,
            ref: this.addPropertySet(guid, name, properties),
        }))
    }

    // One set of properties, whose guid comes from the one of what it describes.
    private addPropertySet(guid: string, name: string, properties: IfcProperty[]): Ref {
        return this.file.add(
            'IfcPropertySet',
            ...[this.guidOf(undefined, guid, name), null, name, null],
            properties.map((property) =>
                this.file.share(
                    'IfcPropertySingleValue',
                    ...[property.name, null, typed(property.type, property.value), null],
                ),
            ),
        )
    }

    // The layers of a type: from the exterior of a wall, from the top of a slab or a roof.
    private layerSet(type: ObjectType): Ref {
        const known = this.layerSets.get(type)
        if (known) {
            return known
        }
        // A layer is in one set only, so those of two types that say the same are written apart.
        const layers = type.layers
            .filter((layer) => layer.thickness > 0)
            .map((layer) =>
                this.file.add(
                    'IfcMaterialLayer',
                    ...[this.materialOf(layer), layer.thickness, null, layer.text, null],
                    ...[layerCategories.find(([role]) => role.test(layer.role))?.[1], null],
                ),
            )
        const set = this.file.add('IfcMaterialLayerSet', layers, type.name, type.text || null)
        this.layerSets.set(type, set)
        return set
    }

    // The material a layer names, or the one its words say.
    private materialOf({ material: name, text = '' }: { material?: string; text?: string }): Ref {
        const material = this.project.materials.find((candidate) => candidate.name === name)
        const key = material ? `material ${material.name}` : `layer ${name ?? text}`
        let ref = this.materials.get(key)
        if (!ref) {
            ref = material
                ? this.file.add('IfcMaterial', material.text || material.name, material.name, material.look)
                : this.file.add('IfcMaterial', name ?? text, null, null)
            this.materials.set(key, ref)
        }
        return ref
    }

    // Says that an object is made of the material of a layer.
    private makeOf(layer: { material?: string; text?: string }, object: Ref): void {
        this.make(`material ${layer.material ?? layer.text}`, object, () => this.materialOf(layer))
    }

    // Says what an object is made of; what is written once is shared by all those of the same key.
    private make(key: string, object: Ref, write: () => Ref): void {
        const known = this.made.get(key) ?? { ref: write(), objects: [] }
        known.objects.push(object)
        this.made.set(key, known)
    }

    // The lines that tie the others: what is in what, of which type, made of what.
    private writeLinks(): void {
        const { file, projectGuid } = this
        for (const [ref, { guid, others }] of this.parts) {
            file.add('IfcRelAggregates', this.guidOf(undefined, guid, 'parts'), null, null, null, ref, others)
        }
        for (const [ref, { guid, others }] of this.contents) {
            const relation = this.guidOf(undefined, guid, 'contents')
            file.add('IfcRelContainedInSpatialStructure', relation, null, null, null, others, ref)
        }
        for (const { ref, guid, objects } of this.types.values()) {
            file.add('IfcRelDefinesByType', this.guidOf(undefined, guid, 'objects'), null, null, null, objects, ref)
        }
        for (const [key, { ref, objects }] of this.made) {
            const relation = this.guidOf(undefined, projectGuid, `made of ${key}`)
            file.add('IfcRelAssociatesMaterial', relation, null, null, null, objects, ref)
        }
    }

    // The units: millimetres, square and cubic metres, radians, and watts by square metre and kelvin.
    private units(): Ref {
        const unit = (type: string, name: string, prefix?: string): Ref =>
            this.file.share('IfcSIUnit', derived, word(type), prefix ? word(prefix) : null, word(name))
        const share = (of: Ref, exponent: number): Ref => this.file.add('IfcDerivedUnitElement', of, whole(exponent))
        const transmittance = [
            share(unit('POWERUNIT', 'WATT'), 1),
            share(unit('LENGTHUNIT', 'METRE'), -2),
            share(unit('THERMODYNAMICTEMPERATUREUNIT', 'KELVIN'), -1),
        ]
        return this.file.add('IfcUnitAssignment', [
            unit('LENGTHUNIT', 'METRE', 'MILLI'),
            unit('AREAUNIT', 'SQUARE_METRE'),
            unit('VOLUMEUNIT', 'CUBIC_METRE'),
            unit('PLANEANGLEUNIT', 'RADIAN'),
            unit('THERMODYNAMICTEMPERATUREUNIT', 'KELVIN'),
            unit('PRESSUREUNIT', 'PASCAL'),
            this.file.add('IfcDerivedUnit', transmittance, word('THERMALTRANSMITTANCEUNIT'), null),
        ])
    }

    // The shapes drawn in the view, as they are.
    private meshes(objects: THREE.Object3D[], frame: Frame): Body | undefined {
        const body: Body = { type: 'Tessellation', items: [] }
        for (const object of objects) {
            object.updateMatrixWorld(true)
            object.traverse((part) => {
                if (!(part instanceof THREE.Mesh)) {
                    return
                }
                const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>
                const paint = meshPaint(mesh)
                if (mesh instanceof THREE.InstancedMesh) {
                    // The trees: one model, and where each copy of it is.
                    const still: Frame = { ref: frame.ref, matrix: new THREE.Matrix4() }
                    const items = this.shapes.mesh(part.geometry as THREE.BufferGeometry, new THREE.Matrix4(), still)
                    const copies = Array.from({ length: mesh.count }, (_, index) => {
                        const copy = new THREE.Matrix4()
                        mesh.getMatrixAt(index, copy)
                        return copy.premultiply(mesh.matrixWorld)
                    })
                    body.type = 'MappedRepresentation'
                    body.items.push(...this.shapes.copies(this.shapes.paint(items, paint), copies, frame))
                    return
                }
                const pieces = mesh.userData.pieces as number[] | undefined
                const items = this.shapes.mesh(mesh.geometry, mesh.matrixWorld, frame, pieces)
                body.items.push(...this.shapes.paint(items, paint))
            })
        }
        return body.items.length > 0 ? body : undefined
    }

    // How a layer looks, or an object that has none.
    private paintOf(layer: Layer | undefined, type?: ObjectType, colour?: number): Paint {
        const [look, usual] = finishOf(layer)
        return paintOf(this.palette.get(layer?.material ?? type?.material, look, colour ?? usual))
    }

    // The class a line asks for, or the usual one of its kind.
    private classOf(asked: string | undefined, usual: IfcClass, isOpening = false): IfcClass {
        return asked === undefined || asked === usual.name || !isAskable(asked, isOpening)
            ? usual
            : { name: asked, predefined: isOpening ? undefined : 'NOTDEFINED' }
    }

    // The guid of the text, or one worked out from what the object belongs to and what it is in it.
    private guidOf(guid: string | undefined, parent: string, key: string): string {
        let own = isGuid(guid) && !this.guids.has(guid) ? guid : guidFrom(parent, key)
        for (let copy = 2; this.guids.has(own); copy++) {
            own = guidFrom(parent, `${key} ${copy}`)
        }
        this.guids.add(own)
        return own
    }
}

// The class of a wall: one with studs is made of parts.
function wallClass(type: ObjectType | undefined): IfcClass {
    const isFramed = type?.layers.some((layer) => layer.studs)
    return { name: 'IfcWall', predefined: isFramed ? 'ELEMENTEDWALL' : 'STANDARD' }
}

// What a piece of the framing of a wall is, by its shape and its place.
function memberClass({ along, up }: Panel, { width, isFurring }: Studs, holes: Panel[]): IfcClass {
    if (isFurring) {
        return { name: 'IfcMember', predefined: 'FURRING', isOwn: true }
    }
    if (along[1] - along[0] < width + 0.01) {
        return { name: 'IfcMember', predefined: 'STUD' }
    }
    const isLintel = holes.some(
        (hole) => Math.abs(hole.up[1] - up[0]) < 0.01 && along[0] < hole.along[1] && along[1] > hole.along[0],
    )
    return isLintel ? { name: 'IfcBeam', predefined: 'LINTEL' } : { name: 'IfcMember', predefined: 'PLATE' }
}

// The way up a slope, in the plan.
function wayUp(towards: Side): Point {
    return { north: { x: 0, y: -1 }, south: { x: 0, y: 1 }, east: { x: -1, y: 0 }, west: { x: 1, y: 0 } }[towards]
}

// How a slope lies in its frame: x along its foot, y up the slope.
function lieOf({ descent }: PlacedObject): Lie {
    if (!descent) {
        return flat
    }
    const [up, long] = [wayUp(descent.towards), uprightOf(descent.pitch)]
    return {
        place: ({ x, y }) => ({ x: x * up.y - y * up.x, y: (x * up.x + y * up.y) * long }),
        lean: descent.pitch,
    }
}

// The turn of the frame of a slope, in the view: its z axis, which is y there, is square to the slope.
function tiltOf({ pitch, towards }: NonNullable<PlacedObject['descent']>): THREE.Matrix4 {
    const up = wayUp(towards)
    const across = new THREE.Vector3(up.y, 0, up.x)
    const square = new THREE.Vector3(-up.x * pitch, 1, up.y * pitch).normalize()
    return new THREE.Matrix4().makeBasis(across, square, across.clone().cross(square))
}

// The solids merged in a mesh, apart; each has a number of corners, one after the other.
function solidsOf(geometry: THREE.BufferGeometry, pieces: number[]): THREE.BufferGeometry[] {
    const { array } = geometry.getAttribute('position')
    let start = 0
    return pieces.map((count) => {
        const corners = array.slice(start * 3, (start + count) * 3)
        start += count
        return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(corners, 3))
    })
}

// Adds something to what is tied to a line.
function link(links: Links, ref: Ref, guid: string, other: Ref): void {
    const known = links.get(ref) ?? { guid, others: [] }
    known.others.push(other)
    links.set(ref, known)
}

// Where a point of the plan is in the view, at an elevation.
function at({ x, y }: Point, elevation: Millimetres): THREE.Matrix4 {
    return new THREE.Matrix4().setPosition(toScene(x, y, elevation))
}

// The outline of a piece of a wall in the plan, its ends cut as those of the wall where it reaches them.
function outlineOf(panel: Panel, across: Range, corners: [number, number], face: Panel): Point[] {
    const end = (side: 0 | 1, step: Millimetres): Point => ({
        x: panel.along[side] + (panel.along[side] === face.along[side] ? corners[side] * step : 0),
        y: -step,
    })
    return [end(0, across[1]), end(1, across[1]), end(1, across[0]), end(0, across[0])]
}

// How a door opens, in the words of IFC, seen from the outside; left unsaid for one that swings.
function doorOperation(type: ObjectType): string {
    if (!type.sliding) {
        return 'NOTDEFINED'
    }
    const moving = slidesOf(type.division?.[0] ?? 1).filter((side) => side !== 0)
    return moving.length > 1 ? 'DOUBLE_DOOR_SLIDING' : 'SLIDING_TO_LEFT'
}

// How a mesh looks; one whose colour is given at each corner or each copy takes their average.
function meshPaint(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>): Paint {
    const paint = paintOf(mesh.material)
    const colours =
        mesh instanceof THREE.InstancedMesh
            ? mesh.instanceColor
            : (mesh.geometry.getAttribute('color') as THREE.BufferAttribute | undefined)
    if (!colours) {
        return paint
    }
    const sum = new THREE.Color(0, 0, 0)
    for (let index = 0; index < colours.count; index++) {
        sum.add(new THREE.Color().fromBufferAttribute(colours, index))
    }
    return { ...paint, colour: sum.multiplyScalar(1 / colours.count).getHex() }
}

// An angle on Earth as IFC keeps it: its degrees, minutes, seconds and millionths of a second.
function angleOf(degrees: number | undefined): Value {
    if (degrees === undefined) {
        return null
    }
    const sign = Math.sign(degrees)
    const millionths = Math.round(Math.abs(degrees) * 3600e6)
    const parts = [millionths / 3600e6, (millionths / 60e6) % 60, (millionths / 1e6) % 60, millionths % 1e6]
    return parts.map((part) => whole(sign * Math.floor(part)))
}
