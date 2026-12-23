// Compare.ts - what changed between two versions of a project: the elements added, changed and
// removed, by what is built and not by how the text is written, and the 3D model that shows them
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type * as THREE from 'three'
import { build, type Item } from './Language/Geometry'
import {
    pointOf,
    typeKindOf,
    wallHeight,
    wallLength,
    wallTops,
    type Layer,
    type ObjectType,
    type Opening,
    type Place,
    type PlacedObject,
    type Project,
    type Roof,
    type Wall,
} from './Language/Model'
import { itemsOf, kindOf, nameOf, type Appearance } from './Visibility'

/** What became of an element from a version to the next. */
export type Status = 'added' | 'changed' | 'removed'

/** What of an element can change: where it is, its measures, what it is made of, what is said of it. */
export const aspects = ['place', 'size', 'make', 'properties', 'name'] as const

/** A part of an element that can change. */
export type Aspect = (typeof aspects)[number]

/** An element that is not the same in two versions. */
export interface Change {
    status: Status
    /** The element in the older version; none when it was added. */
    before?: Item
    /** The element in the newer version; none when it was removed. */
    after?: Item
    /** What of it changed, when it is in both. */
    aspects: Aspect[]
}

/** One of the two versions compared. */
export type Side = 'before' | 'after'

/** The colours of what changed, and of what did not. */
export const statusColours: Record<Status, number> = { added: 0x2f9e44, changed: 0xf08c00, removed: 0xe03131 }
/** How what did not change is drawn: pale and see-through, for what changed inside to be seen. */
const unchanged: Appearance = { tint: 0xc3c9d2, opacity: 0.3 }

/** What an element is, part by part, each written so that two equal ones are the same text. */
type Portrait = Record<Aspect, string>

/** Something at a place, to be compared: numbers, words, and lists or records of them. */
type Value = string | number | boolean | undefined | Value[] | { [key: string]: Value }

/**
 * Compares two versions of a project. An element is found again by its guid, or else by its kind
 * and its name. Its places are compared once worked out: an element whose grid moved has moved, and
 * one written from another grid at the same place has not.
 *
 * @param before - The older version.
 * @param after - The newer one, in the same language: the words of the layers are compared.
 */
export function compare(before: Project, after: Project): Change[] {
    const [old, next] = [itemsOf(before), itemsOf(after)]
    const found = new Map<Item, Item>()
    const taken = new Set<Item>()
    const byGuid = (item: Item): string | undefined => {
        const { guid } = elementOf(item)
        return guid && `${kindOf(item)} ${guid}`
    }
    for (const keyOf of [byGuid, (item: Item) => `${kindOf(item)} ${nameOf(item)}`]) {
        const known = new Map<string, Item>()
        for (const item of old) {
            const key = keyOf(item)
            if (key !== undefined && !taken.has(item) && !known.has(key)) {
                known.set(key, item)
            }
        }
        for (const item of next) {
            const key = keyOf(item)
            const match = key === undefined ? undefined : known.get(key)
            if (match && !found.has(item) && !taken.has(match)) {
                found.set(item, match)
                taken.add(match)
            }
        }
    }

    const [painterBefore, painterAfter] = [new Painter(before), new Painter(after)]
    const kept = next.flatMap((item): Change[] => {
        const match = found.get(item)
        if (!match) {
            return [{ status: 'added', after: item, aspects: [] }]
        }
        const [one, other] = [painterBefore.portray(match), painterAfter.portray(item)]
        const changed = aspects.filter((aspect) => one[aspect] !== other[aspect])
        return changed.length > 0 ? [{ status: 'changed', before: match, after: item, aspects: changed }] : []
    })
    const removed = old
        .filter((item) => !taken.has(item))
        .map((item): Change => ({ status: 'removed', before: item, aspects: [] }))
    return [...kept, ...removed]
}

/**
 * Finds what taking changes out of a project would do by accident: an element that goes with them, or
 * one that ends up in another wall or on another level, because the line above its own is gone.
 *
 * @param present - The project as it is.
 * @param next - The project without the changes.
 * @param undone - The changes taken out.
 * @returns The elements touched that are not in the changes.
 */
export function straysOf(present: Project, next: Project, undone: Change[]): Item[] {
    const keysOf = (item: Item): string[] => {
        const kind = kindOf(item)
        const { guid } = elementOf(item)
        return [`${kind} ${nameOf(item)}`, ...(guid ? [`${kind} ${guid}`] : [])]
    }
    const meant = new Set(
        undone.flatMap(({ before, after }) => [before, after].flatMap((item) => (item ? keysOf(item) : []))),
    )
    const homeOf = (project: Project, item: Item): string => {
        if (item.kind === 'opening') {
            return item.wall.guid ?? item.wall.name
        }
        const { level } = elementOf(item) as Wall | Roof | PlacedObject
        return project.levels.find(({ name }) => name === level)?.guid ?? level
    }
    return compare(present, next).flatMap(({ before, after }) => {
        const item = (before ?? after)!
        const isMoved = !before || !after || homeOf(present, before) !== homeOf(next, after)
        return isMoved && !keysOf(item).some((key) => meant.has(key)) ? [item] : []
    })
}

/**
 * Builds the model of one of two versions compared. The newer one also has what was removed, at its
 * old place; the older one is as it was.
 *
 * @param before - The older version.
 * @param after - The newer one.
 * @param changes - What changed between them.
 * @param side - The version to build.
 */
export function buildSide(before: Project, after: Project, changes: Change[], side: Side): THREE.Group {
    if (side === 'before') {
        return build(before)
    }
    const model = build(after)
    const removed = new Set(changes.flatMap((change) => (change.status === 'removed' ? elementsOf(change) : [])))
    if (removed.size === 0) {
        return model
    }
    const gone: THREE.Object3D[] = []
    const gather = (object: THREE.Object3D): void => {
        const item = object.userData.item as Item | undefined
        const isGone = item !== undefined && removed.has(elementOf(item))
        if (isGone) {
            gone.push(object)
        }
        // A door goes on its own when its wall stays; one that went to another wall is left out.
        object.children.filter((child) => child.userData.item).forEach(gather)
    }
    build(before).children.forEach(gather)
    // Each is moved out of its wall, which stands at the origin: it stays where it was.
    model.add(...gone)
    gone.forEach((object) => object.remove(...object.children.filter((child) => child.userData.item)))
    return model
}

/**
 * Gives how each element is drawn, by what became of it.
 *
 * @param changes - What changed.
 */
export function appearancesOf(changes: Change[]): (item: Item) => Appearance {
    const statuses = statusesOf(changes)
    return (item) => {
        const change = statuses.get(elementOf(item))
        return change ? { tint: statusColours[change.status] } : unchanged
    }
}

/**
 * Gives the change of each element, in the older version as in the newer.
 *
 * @param changes - What changed.
 */
export function statusesOf(changes: Change[]): Map<object, Change> {
    return new Map(
        changes.flatMap((change) => elementsOf(change).map((element): [object, Change] => [element, change])),
    )
}

/**
 * The element of the text an item stands for: an item is made again each time, its element is not.
 *
 * @param item - The item.
 */
export function elementOf(item: Item): Wall | Opening | Roof | PlacedObject {
    switch (item.kind) {
        case 'wall':
            return item.wall
        case 'opening':
            return item.opening
        case 'roof':
            return item.roof
        case 'object':
            return item.object
    }
}

// The elements of a change, in both versions.
function elementsOf({ before, after }: Change): object[] {
    return [before, after].flatMap((item) => (item ? [elementOf(item)] : []))
}

/** Says what each element of a project is, once its grids, its levels and its types are looked up. */
class Painter {
    /** What each type was found to be, by its kind and its name: many elements share one. */
    private readonly types = new Map<string, Value>()

    /** @param project - The project. */
    constructor(private readonly project: Project) {}

    /**
     * Says what an element is, part by part.
     *
     * @param item - The element.
     */
    portray(item: Item): Portrait {
        const { ifcClass, properties } = { ifcClass: undefined, ...elementOf(item) }
        const parts = this.partsOf(item)
        const type = this.typeOf(item)
        return {
            place: write(parts.place),
            size: write([parts.size, type && sizeOf(type)]),
            make: write([parts.make, this.makeOf(item, type)]),
            properties: write([ifcClass, type?.ifcClass, saidOf(properties), type && saidOf(type.properties)]),
            name: nameOf(item),
        }
    }

    // Where an element is, its measures and what it is made of, but those of its type.
    private partsOf(item: Item): { place: Value; size: Value; make?: Value } {
        switch (item.kind) {
            case 'wall':
                return this.partsOfWall(item.wall)
            case 'opening':
                return this.partsOfOpening(item.wall, item.opening)
            case 'roof':
                return this.partsOfRoof(item.roof)
            case 'object':
                return this.partsOfObject(item.object)
        }
    }

    // The parts of a wall: its height follows its levels and the slopes over it.
    private partsOfWall(wall: Wall): ReturnType<Painter['partsOf']> {
        const { project } = this
        const [start, ...path] = this.path([wall.from, wall.to])
        const tops = wallTops(project, wall).map(({ along, heightAt, footAt }) =>
            along.map((at): Value => [at, heightAt(at, 0), footAt?.(at, 0)]),
        )
        return {
            place: [start, this.elevation(wall.level, wall.base), wall.justify],
            size: [path, wallHeight(project, wall), tops],
        }
    }

    // The parts of a door or a window, placed in the plan and not along its wall.
    private partsOfOpening(wall: Wall, opening: Opening): ReturnType<Painter['partsOf']> {
        const { project } = this
        const [from, to] = [pointOf(project, wall.from), pointOf(project, wall.to)]
        const length = wallLength(project, wall)
        const type = this.typeOf({ kind: 'opening', wall, opening })
        const sill = opening.kind === 'window' ? (opening.sill ?? type?.sill ?? 0) : 0
        // Where its centre is in the plan, and which way its wall runs.
        const way = from && to && length > 0 ? [(to.x - from.x) / length, (to.y - from.y) / length] : undefined
        const centre = from && way ? [from.x + way[0] * opening.at, from.y + way[1] * opening.at] : opening.at
        return {
            place: [centre, way, this.elevation(wall.level, wall.base + sill)],
            size: undefined,
            make: [opening.lintel ?? type?.lintel, opening.doubled ?? type?.doubled],
        }
    }

    // The parts of a roof, whose place is that of the walls it covers.
    private partsOfRoof(roof: Roof): ReturnType<Painter['partsOf']> {
        const { project } = this
        const gridAt = (name: string): Value => {
            const grid = project.grids.find((candidate) => candidate.name === name)
            return grid ? [grid.axis, grid.at] : name
        }
        const walls = roof.walls.map((name): Value => {
            const wall = project.walls.find((candidate) => candidate.name === name)
            return wall ? this.path([wall.from, wall.to]) : name
        })
        const gables = project.types.find(({ kind, name }) => kind === 'wall' && name === roof.gables)
        return {
            place: [walls, gridAt(roof.ridgeFrom), gridAt(roof.ridgeTo), this.elevation(roof.level, 0)],
            size: [roof.pitch, roof.overhang, roof.thickness],
            make: gables && this.madeOf(gables),
        }
    }

    // The parts of any other object: its paths, its heights and its measures.
    private partsOfObject(object: PlacedObject): ReturnType<Painter['partsOf']> {
        const { project } = this
        const { from, to, descent, contours, voids } = object
        const outline = this.path(object.outline ?? [])
        const along = this.path(object.along ?? [])
        const ends = this.path([from, to].filter((place) => place !== undefined))
        const spot = this.path(object.place ? [object.place] : [])
        const lines = contours.map(({ elevation, points }): Value => [elevation, this.path(points)])
        const holes = voids.map((one): Value => this.path(one.outline))
        const top = project.levels.find(({ name }) => name === object.topLevel)?.elevation
        const bottom = project.levels.find(({ name }) => name === object.level)?.elevation
        const joists = object.joists?.map((name): Value => project.grids.find((grid) => grid.name === name)?.at)
        const { height, size, steps, trees, every } = object
        return {
            place: [
                [outline, along, ends, spot].map((path) => path[0]),
                [object.base, object.raised, object.foot].map((up) => this.elevation(object.level, up ?? 0)),
                object.turned,
                object.justify,
                descent?.towards,
            ],
            size: [
                [outline, along, ends].map((path) => path.slice(1)),
                [lines, holes, height, size && [...size], steps, trees, every, descent?.pitch, joists],
                top === undefined || bottom === undefined ? object.topLevel : top - bottom,
            ],
            make: [object.species, object.railings.map(({ kind, side }) => [kind, side])],
        }
    }

    // A path: the point it starts from, then each of the others from that one, for a path that only
    // moved to keep its shape.
    private path(places: Place[]): Value[] {
        const points = places.map((place): number[] | string => {
            const point = pointOf(this.project, place)
            return point ? [point.x, point.y, place.up] : place.text
        })
        const [start] = points
        return points.map((point, index) =>
            index === 0 || typeof point === 'string' || typeof start === 'string'
                ? point
                : point.map((at, axis) => at - start[axis]),
        )
    }

    // The elevation of something over a level, or the name of a level that is not in the project.
    private elevation(name: string, up: number): Value {
        const level = this.project.levels.find((candidate) => candidate.name === name)
        return level ? level.elevation + up : [name, up]
    }

    // The type of an element, when it is of one.
    private typeOf(item: Item): ObjectType | undefined {
        const { type } = elementOf(item)
        const kind = item.kind === 'object' ? typeKindOf(item.object.kind) : kindOf(item)
        return this.project.types.find((candidate) => candidate.kind === kind && candidate.name === type)
    }

    // What an element is made of: its type, or the material of one that has no type.
    private makeOf(item: Item, type: ObjectType | undefined): Value {
        const name = elementOf(item).type
        if (!type) {
            return this.material(name)
        }
        const key = `${type.kind} ${type.name}`
        if (!this.types.has(key)) {
            this.types.set(key, this.madeOf(type))
        }
        return this.types.get(key)
    }

    // What a type is made of. Its name is left out: one that only has a new name builds the same.
    private madeOf(type: ObjectType): Value {
        const { text, layers, material, second, guardMaterial } = type
        const { shape, frame, division, module, lining, sliding, threshold, hanging } = type
        const { stringers, cutStringers, guard, rounding, heel } = type
        return [
            text,
            layers.map((layer) => this.layer(layer)),
            [material, second, guardMaterial].map((name) => this.material(name)),
            [shape, frame, division && [...division], module && [...module], lining, sliding, threshold, hanging],
            [stringers, cutStringers, guard, rounding, heel],
        ]
    }

    // What a layer is made of, with its studs and what is between them.
    private layer({ thickness, role, text, material, studs, between }: Layer): Value {
        return [thickness, role, text, this.material(material), studs && { ...studs }, between && this.layer(between)]
    }

    // How a material looks, or its name when the project does not say.
    private material(name: string | undefined): Value {
        const material = this.project.materials.find((candidate) => candidate.name === name)
        return material
            ? [material.text, material.look, material.colour, JSON.stringify([material.laying, material.finish])]
            : name
    }
}

// The measures a type gives to its elements.
function sizeOf({ width, height, third, round, thickness }: ObjectType): Value {
    return [width, height, third, round, thickness]
}

// The properties, in one order: the one they are written in says nothing.
function saidOf(properties: { name: string; value?: string }[]): Value {
    return properties.map(({ name, value }) => `${name}=${value ?? ''}`).sort()
}

// Writes a value as a text; the lengths to a hundredth of a millimetre, and no -0.
function write(value: Value): string {
    return JSON.stringify(value, (_, part: unknown) =>
        typeof part === 'number' ? Math.round(part * 100) / 100 + 0 : part,
    )
}
