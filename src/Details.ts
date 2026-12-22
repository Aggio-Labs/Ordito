// Details.ts - the panel over the 3D view that shows the data of the element touched: what the text
// says of it, or the attributes and the property sets of an IFC model
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { ItemAttribute, ItemData } from '@thatopen/fragments'
import { appearanceControl } from './AppearanceControl'
import type { Item } from './Language/Geometry'
import { cutColourOf } from './Language/Materials'
import {
    thicknessOf,
    typeKindOf,
    wallHeight,
    wallLength,
    type Layer,
    type ObjectType,
    type PlacedObject,
    type Project,
    type Property,
} from './Language/Model'
import { text } from './Text'
import type { Picked } from './Viewer'
import { layerKey, nameOf, typeOf, type Visibility } from './Visibility'

/** A line of the panel: a label, its value, and whether it is the part touched. */
interface Row {
    label: string
    value: string
    isTouched?: boolean
}

/** What the panel shows of an element. */
interface Sheet {
    title: string
    subtitle?: string
    /** The groups of rows, each under its title but the first. */
    groups: { title?: string; rows: Row[] }[]
    /** The layers of an element of the text, each with what hides it. */
    layers?: { type: ObjectType; touched?: Layer }
    /** The element of the text, which can be hidden. */
    item?: Item
    /** The elements of the same type, itself included. */
    others?: Item[]
    guid?: string
    /** The line of the text the element is written on, from 0. */
    line?: number
}

const words = text.details

/** The panel of the data of an element. */
export class Details {
    /** The element of the text shown. */
    private item?: Item

    /**
     * @param panel - The element of the panel, hidden while nothing is touched.
     * @param content - The part of the panel that is filled.
     * @param goToLine - Shows a line of the text, from 0.
     * @param visibility - What is hidden in the view.
     * @param onHide - Called when the panel hides something, or shows it again.
     * @param onAppearance - Called when the panel makes something see-through or tinted.
     */
    constructor(
        private readonly panel: HTMLElement,
        private readonly content: HTMLElement,
        private readonly goToLine: (line: number) => void,
        private readonly visibility: Visibility,
        private readonly onHide: () => void,
        private readonly onAppearance: () => void,
    ) {}

    /**
     * Shows an element, or hides the panel when there is none.
     *
     * @param picked - The element touched.
     * @param project - The project of the text, for what its elements refer to.
     */
    show(picked: Picked | undefined, project: Project | undefined): void {
        let sheet: Sheet | undefined
        if (picked?.source === 'ifc') {
            sheet = ifcSheet(picked.data, picked.typeSets)
        } else if (picked && project) {
            sheet = {
                ...textSheet(picked.item, picked.layer, project),
                item: picked.item,
                others: othersOf(picked.item, project),
            }
        }
        this.item = sheet?.item
        this.panel.hidden = !sheet
        if (sheet) {
            this.fill(sheet)
            this.panel.scrollTop = 0
        }
    }

    /**
     * Leaves the element shown when it has been hidden.
     *
     * @param leave - Leaves the element touched in the view, which hides the panel.
     */
    closeIfHidden(leave: () => void): void {
        if (this.item && this.visibility.has('element', nameOf(this.item))) {
            leave()
        }
    }

    /** Writes a sheet in the panel; its texts come from files, so they are never read as HTML. */
    private fill(sheet: Sheet): void {
        const parts: HTMLElement[] = [make('h2', sheet.title)]
        if (sheet.subtitle) {
            parts.push(make('p', sheet.subtitle))
        }
        for (const group of sheet.groups.filter(({ rows }) => rows.length > 0)) {
            if (group.title) {
                parts.push(make('h3', group.title))
            }
            const list = document.createElement('dl')
            for (const row of group.rows) {
                const cells = [make('dt', row.label), make('dd', row.value)]
                cells.forEach((cell) => cell.classList.toggle('touched', row.isTouched ?? false))
                list.append(...cells)
            }
            parts.push(list)
            // The layers come after what the element is, before its properties.
            if (group === sheet.groups[0] && sheet.layers && sheet.item) {
                parts.push(...this.layerList(sheet.item, sheet.others ?? [], sheet.layers.type, sheet.layers.touched))
            }
        }
        if (sheet.guid) {
            const guid = make('p', `${words.identifier} : ${sheet.guid}`)
            guid.classList.add('identifier')
            parts.push(guid)
        }
        const { line } = sheet
        if (line !== undefined) {
            const button = make('button', words.showInText)
            button.type = 'button'
            button.classList.add('button')
            button.addEventListener('click', () => this.goToLine(line))
            parts.push(button)
        }
        const { item } = sheet
        if (item) {
            const control = appearanceControl(
                'touched element',
                sheet.title,
                this.visibility.appearance('element', nameOf(item)),
                (appearance) => {
                    this.visibility.setAppearance('element', nameOf(item), appearance)
                    this.onAppearance()
                },
            )
            const row = document.createElement('div')
            row.classList.add('choice', 'whole')
            row.append(make('span', words.appearance), control.button, control.settings)
            parts.push(row)
            const button = make('button', words.hideElement)
            button.type = 'button'
            button.classList.add('button')
            button.addEventListener('click', () => {
                this.visibility.set('element', nameOf(item), true)
                this.onHide()
            })
            parts.push(button)
        }
        this.content.replaceChildren(...parts)
    }

    /** The layers of an element, each with the colour it is cut in and a button that hides it. */
    private layerList(item: Item, others: Item[], type: ObjectType, touched: Layer | undefined): HTMLElement[] {
        const box = document.createElement('input')
        box.type = 'checkbox'
        const everywhere = make('label', words.everywhere(type.name))
        everywhere.classList.add('everywhere')
        everywhere.prepend(box)

        const list = document.createElement('ul')
        list.classList.add('layers')
        for (const layer of type.layers.flatMap((each) => (each.between ? [each, each.between] : [each]))) {
            const swatch = document.createElement('span')
            swatch.classList.add('swatch')
            swatch.style.background = `#${cutColourOf(layer).toString(16).padStart(6, '0')}`
            const name = make('strong', `${layer.thickness} ${layer.role}`)
            const label = document.createElement('span')
            label.classList.add('layer-text')
            label.append(name, make('span', layer.text))
            const button = document.createElement('button')
            button.type = 'button'
            button.classList.add('button')
            const row = document.createElement('li')
            row.classList.toggle('touched', layer === touched)
            const look = appearanceControl(
                `touched layer ${layer.place}`,
                `${layer.thickness} ${layer.role}`,
                this.visibility.appearance('layer', layerKey(item, layer)),
                (appearance) => {
                    for (const each of box.checked ? others : [item]) {
                        this.visibility.setAppearance('layer', layerKey(each, layer), appearance)
                    }
                    this.onAppearance()
                },
            )
            row.append(swatch, label, look.button, button, look.settings)
            const isHidden = (): boolean => this.visibility.has('layer', layerKey(item, layer))
            const follow = (): void => {
                button.textContent = isHidden() ? words.show : words.hide
                button.ariaLabel = `${button.textContent} ${layer.role}`
                row.classList.toggle('hidden-layer', isHidden())
            }
            button.addEventListener('click', () => {
                const willHide = !isHidden()
                for (const each of box.checked ? others : [item]) {
                    this.visibility.set('layer', layerKey(each, layer), willHide)
                }
                follow()
                this.onHide()
            })
            follow()
            list.append(row)
        }
        return [make('h3', words.layers), list, everywhere]
    }
}

// Makes an element that holds a text.
function make<K extends keyof HTMLElementTagNameMap>(tag: K, content: string): HTMLElementTagNameMap[K] {
    const made = document.createElement(tag)
    made.textContent = content
    return made
}

// The walls or the objects of the same type as an element, itself included.
function othersOf(item: Item, project: Project): Item[] {
    const all: Item[] = [
        ...project.walls.map((wall): Item => ({ kind: 'wall', wall })),
        ...project.roofs.map((roof): Item => ({ kind: 'roof', roof })),
        ...project.objects.map((object): Item => ({ kind: 'object', object })),
    ]
    return all.filter((other) => other.kind === item.kind && typeOf(other) === typeOf(item))
}

// The sheet of an element of the text.
function textSheet(item: Item, touched: Layer | undefined, project: Project): Sheet {
    const typeOf = (name: string): ObjectType | undefined => project.types.find((type) => type.name === name)
    const levelOf = (name: string): string => {
        const level = project.levels.find((candidate) => candidate.name === name)
        return level?.text ? `${level.text} (${name})` : name
    }

    if (item.kind === 'roof') {
        const { roof } = item
        const type = roof.type === undefined ? undefined : typeOf(roof.type)
        return {
            title: `${words.roof} ${roof.name}`,
            subtitle: type?.text,
            groups: [
                {
                    rows: [
                        ...(roof.type === undefined ? [] : [{ label: words.type, value: roof.type }]),
                        { label: words.level, value: levelOf(roof.level) },
                        // A pitch is said over twelve, as builders do.
                        { label: words.pitch, value: `${round(roof.pitch * 12)}/12` },
                        { label: words.overhang, value: millimetres(roof.overhang) },
                        { label: words.thickness, value: millimetres(type ? slopeThickness(type) : roof.thickness) },
                        { label: words.ridge, value: `${roof.ridgeFrom} → ${roof.ridgeTo}` },
                    ],
                },
                { title: words.properties, rows: propertyRows([...(type?.properties ?? []), ...roof.properties]) },
            ],
            layers: type?.layers.length ? { type, touched } : undefined,
            guid: roof.guid,
            line: roof.line,
        }
    }

    if (item.kind === 'opening') {
        const { opening, wall } = item
        const type = typeOf(opening.type)
        const rows: Row[] = [
            { label: words.type, value: opening.type },
            { label: words.inWall, value: wall.name },
            { label: words.level, value: levelOf(opening.level) },
            { label: words.width, value: millimetres(type?.width) },
            { label: words.height, value: millimetres(type?.height) },
        ]
        if (opening.kind === 'window') {
            rows.push({ label: words.sill, value: millimetres(opening.sill ?? type?.sill ?? 0) })
        }
        const lintel = opening.lintel ?? type?.lintel
        if (lintel !== undefined) {
            rows.push({ label: words.lintel, value: millimetres(lintel) })
        }
        if (opening.doubled ?? type?.doubled) {
            rows.push({ label: words.doubled, value: words.yes })
        }
        if (opening.kind === 'door' && type?.sliding) {
            rows.push({ label: words.sliding, value: words.yes })
        }
        if (opening.kind === 'door' && type?.threshold) {
            rows.push({ label: words.threshold, value: `${millimetres(type.threshold)}, ${words.aluminium}` })
        }
        return {
            title: `${opening.kind === 'door' ? words.door : words.window} ${opening.name}`,
            subtitle: type?.text,
            groups: [
                { rows },
                {
                    title: words.properties,
                    rows: propertyRows([...(type?.properties ?? []), ...opening.properties]),
                },
            ],
            guid: opening.guid,
            line: opening.line,
        }
    }

    if (item.kind === 'object') {
        return objectSheet(item.object, touched, project, levelOf)
    }

    const { wall } = item
    const type = typeOf(wall.type)
    return {
        title: `${words.wall} ${wall.name}`,
        subtitle: type?.text,
        groups: [
            {
                rows: [
                    { label: words.type, value: wall.type },
                    { label: words.level, value: levelOf(wall.level) },
                    { label: words.length, value: millimetres(wallLength(project, wall)) },
                    { label: words.height, value: millimetres(wallHeight(project, wall)) },
                    { label: words.thickness, value: millimetres(thicknessOf(type)) },
                    { label: words.path, value: `${wall.from.text} → ${wall.to.text}` },
                    { label: words.axis, value: words.justify[wall.justify] },
                ],
            },
            { title: words.properties, rows: propertyRows([...(type?.properties ?? []), ...wall.properties]) },
        ],
        layers: type?.layers.length ? { type, touched } : undefined,
        guid: wall.guid,
        line: wall.line,
    }
}

// The sheet of a slab, a piece of furniture, a tree or another object of the text.
function objectSheet(
    object: PlacedObject,
    touched: Layer | undefined,
    project: Project,
    levelOf: (name: string) => string,
): Sheet {
    const type = project.types.find(({ kind, name }) => kind === typeKindOf(object.kind) && name === object.type)
    const material = project.materials.find(({ name }) => name === (type ? type.material : object.type))
    const size = object.size ?? [type?.width, type?.height, type?.third].filter((length) => length !== undefined)
    const path = object.from && object.to ? `${object.from.text} → ${object.to.text}` : ''
    const rows: Row[] = [
        { label: words.type, value: type?.name ?? '' },
        { label: words.material, value: material ? material.text || material.name : '' },
        { label: words.level, value: levelOf(object.level) },
        { label: words.place, value: object.place?.text ?? '' },
        { label: words.path, value: path },
        { label: words.size, value: size.length > 0 ? `${size.map(round).join(' × ')} mm` : '' },
        { label: words.thickness, value: type?.layers.length ? millimetres(thicknessOf(type)) : '' },
        { label: words.height, value: object.height === undefined ? '' : millimetres(object.height) },
        { label: words.top, value: object.topLevel === undefined ? '' : levelOf(object.topLevel) },
        { label: words.pitch, value: object.descent ? `${round(object.descent.pitch * 12)}/12` : '' },
        { label: words.steps, value: String(object.steps ?? '') },
        { label: words.trees, value: String(object.trees ?? '') },
    ]
    return {
        title: `${words.kinds[object.kind]} ${object.name}`,
        subtitle: type?.text,
        groups: [
            { rows: rows.filter(({ value }) => value !== '') },
            { title: words.properties, rows: propertyRows([...(type?.properties ?? []), ...object.properties]) },
        ],
        layers: type?.layers.length ? { type, touched } : undefined,
        guid: object.guid,
        line: object.line,
    }
}

// The thickness of the layers laid on the trusses of a roof.
function slopeThickness(type: ObjectType): number {
    return type.layers.reduce((sum, layer) => sum + (layer.studs ? 0 : layer.thickness), 0)
}

// The rows of the properties of the text; a plain word (*porteur*) is true.
function propertyRows(properties: Property[]): Row[] {
    return properties.map(({ name, value }) => ({ label: name, value: value ?? words.yes }))
}

// A length of the text, or a dash when it is not known.
function millimetres(length: number | undefined): string {
    return length === undefined ? '–' : `${round(length)} mm`
}

// A number with three decimals at most.
function round(value: number): number {
    return Math.round(value * 1000) / 1000
}

// The sheet of an element of an IFC model, with the property sets of its type after its own.
function ifcSheet(data: ItemData, typeSets: ItemData[]): Sheet {
    const category = valueOf(data, '_category') ?? ''
    const kind = words.classes[category.toUpperCase()] ?? category
    const name = valueOf(data, 'Name')
    const names = (relation: string): string =>
        related(data, relation)
            .map((item) => valueOf(item, 'Name'))
            .filter((found) => found)
            .join(', ')

    const rows = [
        { label: words.type, value: valueOf(typeOfIfc(data) ?? {}, 'Name') ?? valueOf(data, 'ObjectType') ?? '' },
        { label: words.level, value: names('ContainedInStructure') },
        { label: words.material, value: names('HasAssociations') },
        { label: words.mark, value: valueOf(data, 'Tag') ?? '' },
        { label: words.description, value: valueOf(data, 'Description') ?? '' },
    ]
    const sets = [...related(data, 'IsDefinedBy'), ...typeSets].map((set) => ({
        title: valueOf(set, 'Name') ?? words.properties,
        rows: [...related(set, 'HasProperties'), ...related(set, 'Quantities')].map((property) => ({
            label: valueOf(property, 'Name') ?? '',
            value: propertyValue(property),
        })),
    }))
    return {
        // Many models name a wall *Wall 12* already.
        title: name?.toLowerCase().startsWith(kind.toLowerCase()) ? name : `${kind} ${name ?? ''}`.trim(),
        groups: [{ rows: rows.filter(({ value }) => value !== '') }, ...sets],
        guid: valueOf(data, '_guid'),
    }
}

/**
 * The type of an IFC element, which the fragments keep with its property sets.
 *
 * @param data - The data of the element.
 */
export function typeOfIfc(data: ItemData): ItemData | undefined {
    return related(data, 'IsDefinedBy').find((item) => /(TYPE|STYLE)$/.test(valueOf(item, '_category') ?? ''))
}

/**
 * The items a relation of an IFC element leads to.
 *
 * @param data - The data of the element.
 * @param relation - The name of the relation.
 */
export function related(data: ItemData, relation: string): ItemData[] {
    const items = data[relation]
    return Array.isArray(items) ? items : []
}

// An attribute of an IFC element, written for a person; undefined when it has none.
function valueOf(data: ItemData, attribute: string): string | undefined {
    const found = data[attribute]
    if (!found || Array.isArray(found)) {
        return undefined
    }
    return written((found as { value: unknown }).value)
}

// The value of a property (NominalValue) or of a quantity (LengthValue, AreaValue...).
function propertyValue(property: ItemData): string {
    const key = Object.keys(property).find((name) => name.endsWith('Value') || name.endsWith('Values'))
    return key ? (valueOf(property, key) ?? '') : ''
}

// A value of IFC as a text: its numbers rounded, its truths in words.
function written(value: ItemAttribute['value']): string | undefined {
    const known = value as unknown
    switch (typeof known) {
        case 'boolean':
            return known ? words.yes : words.no
        case 'number':
            return String(round(known))
        case 'string':
            return known === '' ? undefined : known
        default:
            return Array.isArray(known) ? known.map((item) => written(item) ?? '').join(', ') : undefined
    }
}
