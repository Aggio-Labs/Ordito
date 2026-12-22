// Navigator.ts - the list of what a project holds, that folds: where it is, its levels from the highest, the kinds
// of elements of each, the elements themselves, then the types; what is chosen shows in the 3D view
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Item } from './Language/Geometry'
import type { Project } from './Language/Model'
import { placeList } from './Place'
import { text } from './Text'
import { kindOf, levelOf, nameOf, typeOf, type ItemKind, type Visibility } from './Visibility'

/** Two touches of a line closer than this, in milliseconds, are a double one. */
const doubleTouch = 400

/** What a line of the list stands for: one element, all those of a type, or a group that folds. */
interface Line {
    /** What the line is found again by when the list is made again. */
    key: string
    label: string
    /** What is said of it after its name, in a paler colour. */
    note?: string
    items: Item[]
}

const words = text.navigator

/** The list of what a project holds. */
export class Navigator {
    /** The groups opened or closed by the user, by their key; the others are as they are made. */
    private readonly opened = new Map<string, boolean>()
    /** The button of each element, by its name. */
    private readonly buttons = new Map<string, { button: HTMLButtonElement; item: Item }>()
    /** The button of what is chosen. */
    private chosen?: HTMLButtonElement
    /** The last touch of a line, to tell a double one. */
    private last = { key: '', time: -Infinity }

    /**
     * @param content - The element that is filled.
     * @param visibility - What is hidden in the view.
     * @param onChoose - Called with the elements of a line touched once.
     * @param onZoom - Called with the elements of a line touched twice, and whether it is a group.
     */
    constructor(
        private readonly content: HTMLElement,
        private readonly visibility: Visibility,
        private readonly onChoose: (items: Item[]) => void,
        private readonly onZoom: (items: Item[], isGroup: boolean) => void,
    ) {}

    /**
     * Fills the list with a project; the groups opened stay so.
     *
     * @param project - The project read from the text.
     */
    fill(project: Project): void {
        const scroll = this.content.scrollTop
        this.buttons.clear()
        this.chosen = undefined
        const items = itemsOf(project)
        const parts: HTMLElement[] = []
        if (items.length === 0) {
            const empty = document.createElement('p')
            empty.textContent = words.empty
            parts.push(empty)
        }

        if (project.location) {
            const { address, text: label } = project.location
            const line = { key: 'place', label: words.place, note: address?.town ?? label, items: [] }
            parts.push(this.group(line, false, [placeList(project.location)]))
        }

        const levels = [...project.levels].sort((a, b) => b.elevation - a.elevation)
        // An element whose level is not in the project is listed too, for it to be found and mended.
        const unknown = new Set(items.map(levelOf).filter((name) => !levels.some((level) => level.name === name)))
        const named = [
            ...levels.map(({ name, text: label }) => ({ name, label: label || name })),
            ...[...unknown].map((name) => ({ name, label: name || '?' })),
        ]
        for (const { name, label } of named) {
            const held = items.filter((item) => levelOf(item) === name)
            if (held.length > 0) {
                const key = `level ${name}`
                parts.push(this.group({ key, label, items: held }, true, this.kindGroups(project, key, held)))
            }
        }

        const types = project.types.flatMap((type) => {
            const used = items.filter((item) => typeOf(item) === type.name && kindOf(item) === type.kind)
            const line = { key: `type ${type.kind} ${type.name}`, label: type.text || type.name, items: used }
            return used.length > 0 ? [this.row({ ...line, note: `${type.name} · ${used.length}` })] : []
        })
        if (types.length > 0) {
            parts.push(this.group({ key: 'types', label: words.types, items: [] }, false, types, types.length))
        }
        this.content.replaceChildren(...parts)
        this.content.scrollTop = scroll
        this.renewHidden()
    }

    /**
     * Lights the line of an element, and opens the groups it is in; or lights none.
     *
     * @param item - The element touched in the view, or nothing.
     */
    follow(item: Item | undefined): void {
        const button = item && this.buttons.get(nameOf(item))?.button
        this.light(button)
        for (let group = button?.closest('details'); group; group = group.parentElement?.closest('details')) {
            group.open = true
        }
        button?.scrollIntoView({ block: 'nearest' })
    }

    /** Pales the elements hidden in the view. */
    renewHidden(): void {
        for (const { button, item } of this.buttons.values()) {
            button.classList.toggle('hidden-item', this.visibility.hides(item))
        }
    }

    // The groups of the elements of a level, one a kind, in the order of the words.
    private kindGroups(project: Project, parent: string, items: Item[]): HTMLElement[] {
        return (Object.keys(words.kinds) as ItemKind[]).flatMap((kind) => {
            const held = items.filter((item) => kindOf(item) === kind)
            const rows = held.map((item) => {
                const name = nameOf(item)
                const row = this.row({
                    key: `element ${name}`,
                    label: name,
                    note: noteOf(project, item),
                    items: [item],
                })
                this.buttons.set(name, { button: row, item })
                return row
            })
            const line = { key: `${parent} ${kind}`, label: words.kinds[kind], items: held }
            return rows.length > 0 ? [this.group(line, false, rows)] : []
        })
    }

    // A group that folds, with how many things it holds; touched twice, all of them are framed.
    private group(line: Line, isOpen: boolean, parts: HTMLElement[], count = line.items.length): HTMLElement {
        const group = document.createElement('details')
        group.open = this.opened.get(line.key) ?? isOpen
        group.addEventListener('toggle', () => this.opened.set(line.key, group.open))
        const title = document.createElement('summary')
        title.append(...labelOf(line.label, line.note ?? String(count)))
        title.addEventListener('click', (event) => {
            if (this.isDouble(line.key, event) && line.items.length > 0) {
                this.light(undefined)
                this.onZoom(line.items, true)
            }
        })
        group.append(title, ...parts)
        return group
    }

    // The line of an element or of a type.
    private row(line: Line): HTMLButtonElement {
        const button = document.createElement('button')
        button.type = 'button'
        button.append(...labelOf(line.label, line.note))
        button.addEventListener('click', (event) => {
            if (this.isDouble(line.key, event)) {
                this.onZoom(line.items, false)
            } else {
                this.onChoose(line.items)
            }
            // Lit after: the view leaves the element chosen before.
            this.light(button)
        })
        return button
    }

    // Whether a touch is the second of a double one. The browsers of tablets do not all tell it.
    private isDouble(key: string, event: MouseEvent): boolean {
        // The time of the touch itself, and not of its answer, which a large model may delay.
        const now = event.timeStamp
        const isDouble = this.last.key === key && now - this.last.time < doubleTouch
        this.last = { key, time: isDouble ? -Infinity : now }
        return isDouble
    }

    // Lights one line, and no other.
    private light(button: HTMLButtonElement | undefined): void {
        this.chosen?.removeAttribute('aria-current')
        this.chosen = button
        button?.setAttribute('aria-current', 'true')
    }
}

// Every element of a project, in the order of the text; those that cannot be drawn too.
function itemsOf(project: Project): Item[] {
    return [
        ...project.walls.flatMap((wall): Item[] => [
            { kind: 'wall', wall },
            ...wall.openings.map((opening): Item => ({ kind: 'opening', wall, opening })),
        ]),
        ...project.roofs.map((roof): Item => ({ kind: 'roof', roof })),
        ...project.objects.map((object): Item => ({ kind: 'object', object })),
    ]
}

// What tells an element from the others of its kind: what its type or its material is, and the wall
// of a door or a window.
function noteOf(project: Project, item: Item): string {
    const name = typeOf(item)
    const known =
        project.types.find((type) => type.name === name && type.kind === kindOf(item)) ??
        project.materials.find((material) => material.name === name)
    const wall = item.kind === 'opening' ? words.inWall(item.wall.name) : ''
    return [known?.text || name, wall].filter(Boolean).join(' · ')
}

// The words of a line: its name, and its note; they come from files, so they are never read as HTML.
function labelOf(label: string, note: string | undefined): HTMLElement[] {
    const name = document.createElement('span')
    name.textContent = label
    const small = document.createElement('small')
    small.textContent = note ?? ''
    return note ? [name, small] : [name]
}
