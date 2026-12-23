// Visibility.ts - what is hidden, see-through or tinted in the 3D view of a project: by the kind of the
// elements, their level, their type, the role of their layers, or one by one
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type * as THREE from 'three'
import type { Item } from './Language/Geometry'
import type { Layer, ObjectKind, Project } from './Language/Model'

/** The kind of an element, as it is shown to the user. */
export type ItemKind = 'wall' | 'door' | 'window' | 'roof' | ObjectKind

/** What the elements are told apart by: a value of each that is unticked is hidden. */
export type Facet = 'kind' | 'level' | 'role' | 'type' | 'element' | 'layer'

/** How something appears; what is left out stays as the project says. */
export interface Appearance {
    /** How solid it is, from 0 to 1. */
    opacity?: number
    /** The colour of its surfaces. */
    tint?: number
}

/** The facets that say how an element appears, the most precise first: it has the last word. */
const byPrecision: Facet[] = ['layer', 'element', 'role', 'type', 'level', 'kind']

/**
 * What is hidden, and how what is shown appears. It is kept by names, and not by the 3D objects, which are made again at each
 * change of the text.
 */
export class Visibility {
    private readonly hidden: Record<Facet, Set<string>> = {
        kind: new Set(),
        level: new Set(),
        role: new Set(),
        type: new Set(),
        element: new Set(),
        layer: new Set(),
    }
    private readonly appearances: Record<Facet, Map<string, Appearance>> = {
        kind: new Map(),
        level: new Map(),
        role: new Map(),
        type: new Map(),
        element: new Map(),
        layer: new Map(),
    }

    /**
     * How each element appears while two versions are compared, in the place of what was chosen for
     * it, which comes back after.
     */
    comparison?: (item: Item) => Appearance

    /** Whether anything is see-through or tinted. */
    get hasAppearances(): boolean {
        return Object.values(this.appearances).some((values) => values.size > 0)
    }

    /** Gives everything its own look again; `apply` then shows it in the model. */
    clearAppearances(): void {
        Object.values(this.appearances).forEach((values) => values.clear())
    }

    /**
     * How a value was made to appear; empty when it was not.
     *
     * @param facet - What the elements are told apart by.
     * @param value - The value: a kind, the name of a level...
     */
    appearance(facet: Facet, value: string): Appearance {
        return this.appearances[facet].get(value) ?? {}
    }

    /**
     * Makes a value see-through or tinted.
     *
     * @param facet - What the elements are told apart by.
     * @param value - The value: a kind, the name of a level...
     * @param appearance - How it appears from now on; empty for its own look.
     */
    setAppearance(facet: Facet, value: string, appearance: Appearance): void {
        if (appearance.opacity === undefined && appearance.tint === undefined) {
            this.appearances[facet].delete(value)
        } else {
            this.appearances[facet].set(value, appearance)
        }
    }

    /**
     * How an element, or one of its layers, appears: its opacity and its tint each come from the
     * most precise facet that gives one.
     *
     * @param item - The element.
     * @param layer - Its layer, or undefined for a part that has none.
     */
    appearanceOf(item: Item, layer: Layer | undefined): Appearance {
        if (this.comparison) {
            return this.comparison(item)
        }
        const values: Record<Facet, string | undefined> = {
            kind: kindOf(item),
            level: levelOf(item),
            type: typeOf(item),
            element: nameOf(item),
            role: layer?.role,
            layer: layer && layerKey(item, layer),
        }
        const found: Appearance = {}
        for (const facet of byPrecision) {
            const value = values[facet]
            const { opacity, tint } = value === undefined ? {} : this.appearance(facet, value)
            found.opacity ??= opacity
            found.tint ??= tint
        }
        return found
    }

    /** Whether anything is hidden. */
    get any(): boolean {
        return Object.values(this.hidden).some((values) => values.size > 0)
    }

    /** The values hidden by a facet. */
    hiddenBy(facet: Facet): string[] {
        return [...this.hidden[facet]]
    }

    /** What is hidden, as a text to keep on the device. */
    get kept(): string {
        return JSON.stringify(
            Object.fromEntries(Object.entries(this.hidden).map(([facet, names]) => [facet, [...names]])),
        )
    }

    /**
     * Hides again what was kept; a text that cannot be read hides nothing.
     *
     * @param kept - The text `kept` gave at the last visit.
     */
    restore(kept: string): void {
        this.clear()
        let read: unknown
        try {
            read = JSON.parse(kept)
        } catch {
            return
        }
        for (const [facet, names] of Object.entries(this.hidden)) {
            const values = (read as Record<string, unknown> | null)?.[facet]
            for (const value of Array.isArray(values) ? values : []) {
                if (typeof value === 'string') {
                    names.add(value)
                }
            }
        }
    }

    /** Shows everything again; `apply` then shows it in the model. */
    clear(): void {
        Object.values(this.hidden).forEach((values) => values.clear())
    }

    /**
     * Whether a value is hidden.
     *
     * @param facet - What the elements are told apart by.
     * @param value - The value: a kind, the name of a level...
     */
    has(facet: Facet, value: string): boolean {
        return this.hidden[facet].has(value)
    }

    /**
     * Whether an element is hidden, by itself or with those of its kind, its level or its type.
     *
     * @param item - The element.
     */
    hides(item: Item): boolean {
        return (
            this.has('kind', kindOf(item)) ||
            this.has('level', levelOf(item)) ||
            this.has('type', typeOf(item) ?? '') ||
            this.has('element', nameOf(item))
        )
    }

    /**
     * Hides a value, or shows it again.
     *
     * @param facet - What the elements are told apart by.
     * @param value - The value: a kind, the name of a level...
     * @param isHidden - Whether to hide it.
     */
    set(facet: Facet, value: string, isHidden: boolean): void {
        if (isHidden) {
            this.hidden[facet].add(value)
        } else {
            this.hidden[facet].delete(value)
        }
    }

    /**
     * Shows a model without what is hidden.
     *
     * What the layers of a wall enclose is drawn only when one of them is hidden or see-through, or
     * when the whole model is open: its edges would show through the thin layers from afar, and it would be drawn for nothing.
     *
     * @param model - The model of a text.
     * @param isAllOpen - Whether one sees into every wall: something cuts them, or only lines are drawn.
     */
    apply(model: THREE.Object3D, isAllOpen: boolean): void {
        model.traverse((object) => {
            const item = object.userData.item as Item | undefined
            if (!item) {
                return
            }
            object.visible = !this.hides(item)
            const isShown = (layer: Layer): boolean =>
                !this.has('role', layer.role) && !this.has('layer', layerKey(item, layer))
            const parts = object.children.filter((part) => part.userData.layer)
            // What did not change is see-through as a whole: its inside is not what is looked for.
            const isSolid = (layer: Layer): boolean =>
                this.comparison !== undefined || (this.appearanceOf(item, layer).opacity ?? 1) === 1
            const isOpen =
                isAllOpen ||
                parts.some(({ userData }) => !isShown(userData.layer as Layer) || !isSolid(userData.layer as Layer))
            for (const part of parts) {
                part.visible = isShown(part.userData.layer as Layer) && (isOpen || !part.userData.isEnclosed)
            }
        })
    }
}

/**
 * Every element of a project, in the order of the text; those that cannot be drawn too.
 *
 * @param project - The project.
 */
export function itemsOf(project: Project): Item[] {
    return [
        ...project.walls.flatMap((wall): Item[] => [
            { kind: 'wall', wall },
            ...wall.openings.map((opening): Item => ({ kind: 'opening', wall, opening })),
        ]),
        ...project.roofs.map((roof): Item => ({ kind: 'roof', roof })),
        ...project.objects.map((object): Item => ({ kind: 'object', object })),
    ]
}

/**
 * The kind of an element.
 *
 * @param item - The element.
 */
export function kindOf(item: Item): ItemKind {
    return item.kind === 'object' ? item.object.kind : item.kind === 'opening' ? item.opening.kind : item.kind
}

/**
 * The name of an element, used once in a project.
 *
 * @param item - The element.
 */
export function nameOf(item: Item): string {
    switch (item.kind) {
        case 'wall':
            return item.wall.name
        case 'opening':
            return item.opening.name
        case 'roof':
            return item.roof.name
        case 'object':
            return item.object.name
    }
}

/**
 * The name of the level of an element; for a door or a window, the one it opens on.
 *
 * @param item - The element.
 */
export function levelOf(item: Item): string {
    switch (item.kind) {
        case 'wall':
            return item.wall.level
        case 'opening':
            return item.opening.level
        case 'roof':
            return item.roof.level
        case 'object':
            return item.object.level
    }
}

/**
 * The name of the type of an element, or that of its material for those of a site.
 *
 * @param item - The element.
 */
export function typeOf(item: Item): string | undefined {
    switch (item.kind) {
        case 'wall':
            return item.wall.type
        case 'opening':
            return item.opening.type
        case 'roof':
            return item.roof.type
        case 'object':
            return item.object.type
    }
}

/**
 * The key of one layer of one element.
 *
 * @param item - The element.
 * @param layer - Its layer.
 */
export function layerKey(item: Item, layer: Layer): string {
    return `${nameOf(item)} ${layer.place}`
}
