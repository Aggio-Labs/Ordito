// Visibility.ts - what is hidden in the 3D view of a project: by the kind of the elements, their
// level, their type, the role of their layers, or one by one
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type * as THREE from 'three'
import type { Item } from './Language/Geometry'
import type { Layer, ObjectKind } from './Language/Model'

/** The kind of an element, as it is shown to the user. */
export type ItemKind = 'wall' | 'door' | 'window' | 'roof' | ObjectKind

/** What the elements are told apart by: a value of each that is unticked is hidden. */
export type Facet = 'kind' | 'level' | 'role' | 'type' | 'element' | 'layer'

/**
 * What is hidden. It is kept by names, and not by the 3D objects, which are made again at each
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
     * What the layers of a wall enclose is drawn only when one of them is hidden or the model is
     * cut: its edges would show through the thin layers from afar, and it would be drawn for nothing.
     *
     * @param model - The model of a text.
     * @param isCut - Whether anything cuts it.
     */
    apply(model: THREE.Object3D, isCut: boolean): void {
        model.traverse((object) => {
            const item = object.userData.item as Item | undefined
            if (!item) {
                return
            }
            object.visible = !this.hides(item)
            const isShown = (layer: Layer): boolean =>
                !this.has('role', layer.role) && !this.has('layer', layerKey(item, layer))
            const parts = object.children.filter((part) => part.userData.layer)
            const isOpen = isCut || parts.some((part) => !isShown(part.userData.layer as Layer))
            for (const part of parts) {
                part.visible = isShown(part.userData.layer as Layer) && (isOpen || !part.userData.isEnclosed)
            }
        })
    }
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
 * The name of the level of an element; that of its wall for a door or a window.
 *
 * @param item - The element.
 */
export function levelOf(item: Item): string {
    return item.kind === 'roof' ? item.roof.level : item.kind === 'object' ? item.object.level : item.wall.level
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
        case 'object':
            return item.object.type
        default:
            return undefined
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
