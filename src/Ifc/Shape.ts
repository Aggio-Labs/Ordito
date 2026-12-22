// Ifc/Shape.ts - writes places and shapes in an IFC model: placements one in another, extruded
// solids, the meshes of the 3D view, and their colours
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import * as THREE from 'three'
import { colourOf } from '../Language/Materials'
import type { Millimetres, Point } from '../Language/Model'
import type { Range } from '../Language/Shapes'
import { derived, type Ref, type StepFile, whole, word } from './Step'

/** Where something is: its placement in the file, and the same in the space of the view, in metres. */
export interface Frame {
    ref: Ref
    matrix: THREE.Matrix4
}

/** The shape of an object, and how it is described. */
export interface Body {
    type: 'SweptSolid' | 'Tessellation' | 'MappedRepresentation'
    items: Ref[]
}

/** How a surface looks. */
export interface Paint {
    colour: number
    /** How much light goes through, from 0 to 1. */
    transparency: number
}

/** A box in a frame, in millimetres: along it, to its left and up. */
export interface Box {
    x: Range
    y: Range
    z: Range
}

/** From the view (y up, in metres) to IFC (z up, in millimetres). */
const toIfc = new THREE.Matrix4().set(1000, 0, 0, 0, 0, 0, -1000, 0, 0, 1000, 0, 0, 0, 0, 0, 1)
const fromIfc = toIfc.clone().invert()

/** Writes the places and the shapes of a model. */
export class ShapeWriter {
    private readonly origin: Ref
    private readonly body: Ref
    private readonly axis: Ref
    private readonly plan: Ref
    /** The context of the model, named by the project. */
    readonly context: Ref

    /**
     * @param file - The file to write to.
     * @param trueNorth - The angle of the true north from the y axis of the plan, clockwise, in degrees.
     */
    constructor(
        private readonly file: StepFile,
        trueNorth?: number,
    ) {
        this.origin = file.share('IfcAxis2Placement3D', this.point(0, 0, 0), null, null)
        const angle = ((trueNorth ?? 0) * Math.PI) / 180
        const north = trueNorth === undefined ? null : file.share('IfcDirection', [Math.sin(angle), Math.cos(angle)])
        this.context = file.add('IfcGeometricRepresentationContext', null, 'Model', whole(3), 0.01, this.origin, north)
        const view = (name: string, target: string): Ref =>
            file.add(
                'IfcGeometricRepresentationSubContext',
                name,
                'Model',
                ...[derived, derived, derived, derived],
                this.context,
                null,
                word(target),
                null,
            )
        this.body = view('Body', 'MODEL_VIEW')
        this.axis = view('Axis', 'GRAPH_VIEW')
        this.plan = view('FootPrint', 'PLAN_VIEW')
    }

    /**
     * Places something in another.
     *
     * @param matrix - Where it is in the space of the view; it may be turned, not stretched.
     * @param parent - What it is placed in, or nothing for the site.
     */
    place(matrix: THREE.Matrix4, parent?: Frame): Frame {
        const inside = inverseOf(parent?.matrix ?? new THREE.Matrix4())
            .multiply(matrix)
            .multiply(fromIfc)
        const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
        inside.extractBasis(x, y, z)
        const at = new THREE.Vector3().setFromMatrixPosition(inside)
        const isTurned = x.x < 0.999999999 || z.z < 0.999999999
        const placement = this.file.share(
            'IfcAxis2Placement3D',
            this.point(at.x, at.y, at.z),
            isTurned ? this.direction(z.x, z.y, z.z) : null,
            isTurned ? this.direction(x.x, x.y, x.z) : null,
        )
        return { ref: this.file.add('IfcLocalPlacement', parent?.ref, placement), matrix }
    }

    /**
     * A box, pushed along the way it is the longest: that of a stud, of a joist.
     *
     * @param box - The box.
     */
    box({ x, y, z }: Box): Ref {
        const [length, width, height] = [x, y, z].map(([start, end]) => end - start)
        const middle = ([start, end]: Range): number => (start + end) / 2
        if (length > height && length >= width) {
            const position = this.file.share(
                'IfcAxis2Placement3D',
                this.point(x[0], middle(y), middle(z)),
                this.direction(1, 0, 0),
                this.direction(0, 1, 0),
            )
            return this.extrude(this.rectangle(width, height), position, length)
        }
        if (width > height) {
            const position = this.file.share(
                'IfcAxis2Placement3D',
                this.point(middle(x), y[0], middle(z)),
                this.direction(0, 1, 0),
                this.direction(1, 0, 0),
            )
            return this.extrude(this.rectangle(length, height), position, width)
        }
        const position = this.file.share('IfcAxis2Placement3D', this.point(middle(x), middle(y), z[0]), null, null)
        return this.extrude(this.rectangle(length, width), position, height)
    }

    /**
     * A round shaft that stands on the origin of its frame.
     *
     * @param diameter - Its diameter.
     * @param height - Its height.
     */
    shaft(diameter: Millimetres, height: Millimetres): Ref {
        const profile = this.file.share('IfcCircleProfileDef', word('AREA'), null, this.flatOrigin(), diameter / 2)
        return this.extrude(profile, this.origin, height)
    }

    /**
     * An outline of the plan raised between two heights.
     *
     * @param outline - The points around it.
     * @param holes - The outlines of its holes.
     * @param up - Its bottom and its top.
     * @param lean - How far it goes along the y axis for a step up: a slope of a roof is raised
     * upright, not square to itself.
     */
    raise(outline: Point[], holes: Point[][], up: Range, lean = 0): Ref {
        const profile =
            holes.length === 0
                ? this.file.share('IfcArbitraryClosedProfileDef', word('AREA'), null, this.closed(outline))
                : this.file.share(
                      'IfcArbitraryProfileDefWithVoids',
                      word('AREA'),
                      null,
                      this.closed(outline),
                      holes.map((hole) => this.closed(hole)),
                  )
        const position =
            up[0] === 0
                ? this.origin
                : this.file.share('IfcAxis2Placement3D', this.point(0, up[0] * lean, up[0]), null, null)
        const long = Math.hypot(1, lean)
        const way = lean === 0 ? undefined : this.direction(0, lean / long, 1 / long)
        return this.extrude(profile, position, (up[1] - up[0]) * long, way)
    }

    /**
     * The hole of an opening, pushed through a wall from its exterior face, from the corner of the
     * hole.
     *
     * @param width - Its width.
     * @param height - Its height.
     * @param depth - The thickness of the wall.
     */
    hole(width: Millimetres, height: Millimetres, depth: Millimetres): Ref {
        const position = this.file.share(
            'IfcAxis2Placement3D',
            this.point(width / 2, 0, height / 2),
            this.direction(0, 1, 0),
            this.direction(1, 0, 0),
        )
        return this.extrude(this.rectangle(width, height), position, depth)
    }

    /**
     * The triangles of a shape of the view, apart for each solid it is made of.
     *
     * @param geometry - The shape.
     * @param matrix - Where it is in the view.
     * @param frame - The frame it is written in.
     * @param pieces - The number of corners of each solid, one after the other.
     */
    mesh(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, frame: Frame, pieces?: number[]): Ref[] {
        const local = inverseOf(frame.matrix).multiply(matrix)
        const position = geometry.getAttribute('position')
        const count = geometry.index?.count ?? position.count
        const corner = new THREE.Vector3()
        let start = 0
        return (pieces ?? [count]).flatMap((length) => {
            const points: number[][] = []
            const known = new Map<string, number>()
            const triangles: number[][] = []
            for (let index = start; index < start + length; index += 3) {
                const triangle = [0, 1, 2].map((side) => {
                    corner.fromBufferAttribute(position, geometry.index?.getX(index + side) ?? index + side)
                    // A hundredth of a millimetre: finer is only the rounding of the graphics card.
                    const place = corner
                        .applyMatrix4(local)
                        .toArray()
                        .map((value) => Math.round(value * 100) / 100)
                    const key = place.join(' ')
                    const found = known.get(key) ?? points.push(place)
                    known.set(key, found)
                    return found
                })
                if (new Set(triangle).size === 3) {
                    triangles.push(triangle)
                }
            }
            start += length
            if (triangles.length === 0) {
                return []
            }
            const list = this.file.add('IfcCartesianPointList3D', points)
            const faces = triangles.map((triangle) => triangle.map(whole))
            return [this.file.add('IfcTriangulatedFaceSet', list, null, isClosed(triangles), faces, null)]
        })
    }

    /**
     * Copies of a shape, each at its place and its size: the trees of a wood.
     *
     * @param items - The shape, written around the origin of the view.
     * @param copies - Where each copy is in the view.
     * @param frame - The frame they are written in.
     */
    copies(items: Ref[], copies: THREE.Matrix4[], frame: Frame): Ref[] {
        const shape = this.file.add('IfcShapeRepresentation', this.body, 'Body', 'Tessellation', items)
        const map = this.file.add('IfcRepresentationMap', this.origin, shape)
        return copies.map((copy) => {
            const local = inverseOf(frame.matrix).multiply(copy).multiply(fromIfc)
            const axes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
            local.extractBasis(axes[0], axes[1], axes[2])
            const at = new THREE.Vector3().setFromMatrixPosition(local)
            const sizes = axes.map((axis) => axis.length())
            const [x, y, z] = axes.map((axis) => axis.normalize()).map((axis) => this.direction(axis.x, axis.y, axis.z))
            const target = this.file.add(
                'IfcCartesianTransformationOperator3DnonUniform',
                x,
                y,
                this.point(at.x, at.y, at.z),
                sizes[0],
                z,
                sizes[1],
                sizes[2],
            )
            return this.file.add('IfcMappedItem', map, target)
        })
    }

    /**
     * Colours shapes.
     *
     * @param items - The shapes.
     * @param paint - How they look.
     */
    paint(items: Ref[], { colour, transparency }: Paint): Ref[] {
        const { r, g, b } = new THREE.Color(colour).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)
        const [red, green, blue] = [r, g, b].map((value) => Math.round(value * 1000) / 1000)
        const rendering = this.file.share(
            'IfcSurfaceStyleRendering',
            this.file.share('IfcColourRgb', null, red, green, blue),
            Math.round(transparency * 1000) / 1000,
            ...[null, null, null, null, null, null],
            word('NOTDEFINED'),
        )
        const style = this.file.share('IfcSurfaceStyle', null, word('BOTH'), [rendering])
        for (const item of items) {
            this.file.add('IfcStyledItem', item, [style], null)
        }
        return items
    }

    /**
     * The shape of an object, with the line it follows when it has one.
     *
     * @param body - Its solid, or nothing when its parts have it.
     * @param axis - The two ends of its line, in its frame.
     */
    shape(body: Body | undefined, axis?: [Point, Point]): Ref | null {
        const shapes = [
            ...(axis ? [this.file.add('IfcShapeRepresentation', this.axis, 'Axis', 'Curve2D', [this.line(axis)])] : []),
            ...(body && body.items.length > 0
                ? [this.file.add('IfcShapeRepresentation', this.body, 'Body', body.type, body.items)]
                : []),
        ]
        return shapes.length > 0 ? this.file.add('IfcProductDefinitionShape', null, null, shapes) : null
    }

    /**
     * The shape of the grid lines, for a plan.
     *
     * @param lines - The lines.
     */
    planShape(lines: Ref[]): Ref {
        const set = this.file.add('IfcGeometricCurveSet', lines)
        const shape = this.file.add('IfcShapeRepresentation', this.plan, 'FootPrint', 'GeometricCurveSet', [set])
        return this.file.add('IfcProductDefinitionShape', null, null, [shape])
    }

    /**
     * A line of the plan through some points.
     *
     * @param points - The points.
     */
    line(points: Point[]): Ref {
        return this.file.add(
            'IfcPolyline',
            points.map(({ x, y }) => this.point(x, y)),
        )
    }

    // A line around an outline, which comes back to its first point.
    private closed(outline: Point[]): Ref {
        return this.line([...outline, outline[0]])
    }

    private rectangle(width: Millimetres, height: Millimetres): Ref {
        return this.file.share('IfcRectangleProfileDef', word('AREA'), null, this.flatOrigin(), width, height)
    }

    private extrude(profile: Ref, position: Ref, depth: Millimetres, way = this.direction(0, 0, 1)): Ref {
        return this.file.add('IfcExtrudedAreaSolid', profile, position, way, depth)
    }

    private flatOrigin(): Ref {
        return this.file.share('IfcAxis2Placement2D', this.point(0, 0), null)
    }

    private point(...at: number[]): Ref {
        return this.file.share(
            'IfcCartesianPoint',
            at.map((value) => Math.round(value * 1000) / 1000),
        )
    }

    private direction(...way: number[]): Ref {
        return this.file.share('IfcDirection', way)
    }
}

/**
 * How a material of the view looks.
 *
 * @param material - The material.
 */
export function paintOf(material: THREE.Material): Paint {
    const colour = colourOf(material as THREE.MeshStandardMaterial).getHex()
    return { colour, transparency: material.transparent ? 1 - material.opacity : 0 }
}

// What brings a point of the view into a frame of IFC.
function inverseOf(matrix: THREE.Matrix4): THREE.Matrix4 {
    return toIfc.clone().multiply(matrix.clone().invert())
}

// Whether triangles close a solid: each of their sides is that of one other, run the other way.
function isClosed(triangles: number[][]): boolean {
    const sides = new Set<string>()
    for (const [a, b, c] of triangles) {
        for (const side of [`${a} ${b}`, `${b} ${c}`, `${c} ${a}`]) {
            if (sides.has(side)) {
                return false
            }
            sides.add(side)
        }
    }
    return [...sides].every((side) => sides.has(side.split(' ').reverse().join(' ')))
}
