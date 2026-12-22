// VisibilityPanel.ts - the window where one ticks what the 3D view shows, and sets how it appears: the
// kinds of elements, the levels, the layers, the types, and what was set one by one
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type * as THREE from 'three'
import { appearanceControl } from './AppearanceControl'
import type { Item } from './Language/Geometry'
import type { Layer, Project } from './Language/Model'
import { text } from './Text'
import { kindOf, layerKey, levelOf, nameOf, typeOf, type Facet, type Visibility } from './Visibility'

/** A value one can tick: its name in the text, what is shown for it, and how many elements have it. */
interface Choice {
    value: string
    label: string
    count: number
}

const words = text.visibility

/** The window of what is visible. */
export class VisibilityPanel {
    /** The groups the user has opened or closed, kept when the window is filled again. */
    private readonly opened = new Map<Facet, boolean>([
        ['kind', true],
        ['level', true],
        ['role', true],
        ['element', true],
        ['layer', true],
    ])

    /**
     * @param content - The part of the window that is filled.
     * @param visibility - What is hidden.
     * @param onChange - Called when something is ticked or unticked.
     * @param onAppearance - Called when something is made see-through or tinted.
     */
    constructor(
        private readonly content: HTMLElement,
        private readonly visibility: Visibility,
        private readonly onChange: () => void,
        private readonly onAppearance: () => void,
    ) {}

    /**
     * Fills the window with what a project has.
     *
     * @param project - The project, for the names of its levels and its types.
     * @param model - Its model.
     */
    fill(project: Project, model: THREE.Object3D): void {
        const choices: Record<Facet, Map<string, Choice>> = {
            kind: new Map(),
            level: new Map(),
            role: new Map(),
            type: new Map(),
            element: new Map(),
            layer: new Map(),
        }
        const count = (facet: Facet, value: string, label: string): void => {
            const known = choices[facet].get(value) ?? { value, label, count: 0 }
            known.count++
            choices[facet].set(value, known)
        }
        // In the order of the text, the levels from the highest.
        for (const level of [...project.levels].sort((a, b) => b.elevation - a.elevation)) {
            choices.level.set(level.name, { value: level.name, label: level.text || level.name, count: 0 })
        }
        model.traverse((object) => {
            const item = object.userData.item as Item | undefined
            if (!item) {
                return
            }
            const kind = kindOf(item)
            const title = `${words.kinds[kind]} ${nameOf(item)}`
            count('kind', kind, words.kinds[kind])
            count('level', levelOf(item), levelOf(item))
            const type = typeOf(item)
            const known =
                project.types.find(({ name }) => name === type) ?? project.materials.find(({ name }) => name === type)
            if (type !== undefined) {
                count('type', type, known?.text ? `${known.text} (${type})` : type)
            }
            if (this.isSet('element', nameOf(item))) {
                count('element', nameOf(item), title)
            }
            const layers = new Set(object.children.map((part) => part.userData.layer as Layer | undefined))
            for (const layer of layers) {
                if (layer) {
                    count('role', layer.role, layer.role.charAt(0).toUpperCase() + layer.role.slice(1))
                    if (this.isSet('layer', layerKey(item, layer))) {
                        count('layer', layerKey(item, layer), `${title} : ${layer.thickness} ${layer.role}`)
                    }
                }
            }
        })

        const order: Facet[] = ['element', 'layer', 'kind', 'level', 'role', 'type']
        this.content.replaceChildren(
            ...order.flatMap((facet) => {
                const values = [...choices[facet].values()].filter((choice) => choice.count > 0)
                return values.length > 0 ? [this.group(facet, values)] : []
            }),
        )
    }

    // Whether a value is hidden, or appears otherwise than the project says.
    private isSet(facet: Facet, value: string): boolean {
        return this.visibility.has(facet, value) || Object.keys(this.visibility.appearance(facet, value)).length > 0
    }

    // A group of values to tick, that folds.
    private group(facet: Facet, choices: Choice[]): HTMLElement {
        const group = document.createElement('details')
        group.classList.add('facet')
        group.open = this.opened.get(facet) ?? false
        group.addEventListener('toggle', () => this.opened.set(facet, group.open))
        const title = document.createElement('summary')
        title.textContent = words.facets[facet]

        const boxes: HTMLInputElement[] = []
        const all = this.choice(words.all, undefined, (isShown) => {
            choices.forEach(({ value }) => this.visibility.set(facet, value, !isShown))
            follow()
            this.onChange()
        })
        const rows = choices.map(({ value, label, count }) => {
            const row = this.choice(label, count, (isShown) => {
                this.visibility.set(facet, value, !isShown)
                follow()
                this.onChange()
            })
            boxes.push(row.box)
            const { button, settings } = appearanceControl(
                `${facet} ${value}`,
                label,
                this.visibility.appearance(facet, value),
                (appearance) => {
                    this.visibility.setAppearance(facet, value, appearance)
                    this.onAppearance()
                },
            )
            const line = document.createElement('div')
            line.classList.add('choice')
            line.append(row.label, button, settings)
            return line
        })
        // The box of the whole group says whether all, none or some of its values are shown.
        const follow = (): void => {
            choices.forEach(({ value }, index) => (boxes[index].checked = !this.visibility.has(facet, value)))
            const shown = boxes.filter((box) => box.checked).length
            all.box.checked = shown === boxes.length
            all.box.indeterminate = shown > 0 && shown < boxes.length
        }
        follow()
        group.append(title, ...(choices.length > 1 ? [all.label] : []), ...rows)
        return group
    }

    // A box to tick, its label, and how many elements it is for.
    private choice(
        name: string,
        count: number | undefined,
        onTick: (isShown: boolean) => void,
    ): { label: HTMLLabelElement; box: HTMLInputElement } {
        const box = document.createElement('input')
        box.type = 'checkbox'
        box.addEventListener('change', () => onTick(box.checked))
        const label = document.createElement('label')
        label.classList.add('tick')
        const words = document.createElement('span')
        words.textContent = name
        label.append(box, words)
        if (count !== undefined) {
            const number = document.createElement('small')
            number.textContent = String(count)
            label.append(number)
        }
        return { label, box }
    }
}
