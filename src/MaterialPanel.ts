// MaterialPanel.ts - the window of the materials: those of the project, the one being changed by hand,
// and the standard materials to choose from. What it changes is written in the text of the project
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { make, makeButton } from './Element'
import { finishNames, type Group } from './Language/Catalogue'
import { colourNames } from './Language/Colours'
import { groupNames, library } from './Language/Library'
import type { MaterialPlace, MaterialWords } from './Language/MaterialLines'
import type { Material } from './Language/Model'
import { directionNames, layingNames, type Language } from './Language/Words'
import { drawSwatch, type Sample } from './Swatch'
import { text } from './Text'

/** A material of the project: as it is drawn, and as its line is written. */
export interface ShownMaterial {
    material: Material
    words: MaterialWords
    /** Whether something of the project names it. */
    isUsed: boolean
}

/** What the window asks for. */
export interface MaterialActions {
    /** Writes the line of a material again. */
    change: (name: string, words: MaterialWords) => void
    /** Adds a material, and gives its name. */
    add: (words: MaterialWords) => Promise<string | undefined>
    remove: (name: string) => void
    /** Puts a material at a place of a type. */
    place: (place: MaterialPlace, name: string) => void
}

const words = text.materials

/** The window of the materials. */
export class MaterialPanel {
    private shown: ShownMaterial[] = []
    /** Where a material can go. */
    private places: MaterialPlace[] = []
    /** The language the project is written in: what is chosen is written in it. */
    private language: Language = 'fr'
    /** The name of the material being changed. */
    private current?: string
    /** What its line said when it was opened. */
    private before?: MaterialWords
    /** What its form shows, to fill it again only when something else changed the text. */
    private inForm = ''
    /** Draws the pictures of the standard materials as they come in sight. */
    private watcher?: IntersectionObserver
    /** What was searched last, and the family chosen. */
    private search = ''
    private family: Group | '' = ''

    /**
     * @param content - The part of the window that is filled.
     * @param actions - What the window asks for.
     */
    constructor(
        private readonly content: HTMLElement,
        private readonly actions: MaterialActions,
    ) {}

    /**
     * Shows the materials of the project, as they now are.
     *
     * @param shown - The materials.
     * @param places - Where the types take one.
     * @param language - The language the project is written in.
     */
    fill(shown: ShownMaterial[], places: MaterialPlace[], language: Language): void {
        this.places = places
        this.shown = shown
        this.language = language
        if (this.watcher) {
            // A standard material is being chosen: the list of them does not change.
            return
        }
        const open = this.opened
        if (!open) {
            this.showList()
        } else if (JSON.stringify(open.words) !== this.inForm) {
            this.showForm(open)
        } else {
            this.renewPicture(open)
            this.content.querySelector('.material-places')?.replaceWith(this.placeList(open))
        }
    }

    /** Goes back to the list of the project. */
    showList(): void {
        this.leave()
        this.current = this.before = undefined
        const list = make('ul', '', 'material-list')
        list.append(
            ...this.shown.map((each) => {
                const line = make('li', '')
                const button = makeButton('', () => this.open(each.material.name))
                const said = make('span', each.words.text || each.material.name)
                said.append(make('small', each.words.look))
                button.append(drawSwatch(each.material), said)
                line.append(button)
                return line
            }),
        )
        if (this.shown.length === 0) {
            list.append(make('li', words.none))
        }
        this.content.replaceChildren(
            makeButton(words.add, () => this.showLibrary(undefined), 'button primary'),
            list,
        )
    }

    // The material being changed.
    private get opened(): ShownMaterial | undefined {
        return this.shown.find(({ material }) => material.name === this.current)
    }

    // Opens a material to change it.
    private open(name: string): void {
        this.current = name
        const { opened } = this
        this.before = opened?.words
        if (opened) {
            this.showForm(opened)
        }
    }

    // Stops drawing the pictures of the standard materials.
    private leave(): void {
        this.watcher?.disconnect()
        this.watcher = undefined
        this.content.parentElement?.scrollTo(0, 0)
    }

    // Writes a part of the line again, and leaves the others.
    private revise(change: Partial<MaterialWords>): void {
        const { opened } = this
        if (opened) {
            const next = { ...(JSON.parse(this.inForm) as MaterialWords), ...change }
            this.inForm = JSON.stringify(next)
            this.actions.change(opened.material.name, next)
        }
    }

    // Shows the material again as its colours and its sizes now are, and leaves the fields alone.
    private renewPicture({ material }: ShownMaterial): void {
        this.content.querySelector('.material-look .material-swatch')?.replaceWith(drawSwatch(material))
    }

    // Shows what a material says, each part in a field of its own.
    private showForm({ material, words: said, isUsed }: ShownMaterial): void {
        this.leave()
        this.inForm = JSON.stringify(said)
        const { laying } = material
        const look = makeButton('', () => this.showLibrary(material.name), 'button material-look')
        const name = make('span', said.look)
        name.append(make('small', words.choose))
        look.append(drawSwatch(material), name)

        const description = make('input', '', 'field')
        description.value = said.text
        description.addEventListener('change', () => this.revise({ text: description.value }))

        const form = make('div', '', 'material-form')
        form.append(
            field(words.description, description),
            field(words.look, look),
            field(
                words.colour,
                this.colourField(said.colour, material.colour, words.usual, (colour) => this.revise({ colour })),
            ),
            field(
                words.finish,
                this.choice(finishNames, said.finish, words.usualFinish, (finish) => this.revise({ finish })),
            ),
        )
        const details = make('details', '')
        details.open = [said.height, said.joint, said.laying, said.otherColour, said.direction].some(Boolean)
        details.append(make('summary', words.pattern))
        const length = numberField(said.length, laying?.length, (value) => {
            // One number alone would be the height of a course.
            const height = value === undefined ? undefined : numberIn(high) || Math.round(laying?.height ?? value)
            if (height !== undefined) {
                high.value = String(height)
            }
            this.revise({ length: value, ...(height === undefined ? {} : { height }) })
        })
        const high = numberField(said.height, laying?.height, (value) => {
            if (value === undefined) {
                length.value = ''
            }
            this.revise(value === undefined ? { length: undefined, height: undefined } : { height: value })
        })
        const joint = numberField(said.joint, laying?.joint, (value) => {
            this.revise(value === undefined ? { joint: undefined, jointColour: undefined } : { joint: value })
        })
        const sizes = make('div', '', 'material-sizes')
        sizes.append(field(words.length, length), field(words.height, high), field(words.joint, joint))
        const jointColour = this.colourField(
            said.jointColour,
            laying?.jointColour ?? material.colour,
            words.usual,
            (colour) => {
                // The colour of the joints is written after their width.
                const width = numberIn(joint) ?? Math.round(laying?.joint ?? 3)
                joint.value = String(width)
                this.revise(colour === undefined ? { jointColour: colour } : { jointColour: colour, joint: width })
            },
        )
        details.append(
            sizes,
            field(words.jointColour, jointColour),
            field(
                words.laying,
                this.choice(layingNames, said.laying, words.usual, (each) => this.revise({ laying: each })),
            ),
            field(
                words.direction,
                this.choice(directionNames, said.direction, words.usual, (direction) => this.revise({ direction })),
            ),
            field(
                words.otherColour,
                this.colourField(said.otherColour, laying?.otherColour ?? material.colour, words.noColour, (each) =>
                    this.revise({ otherColour: each }),
                ),
            ),
        )
        form.append(details)

        const buttons = make('div', '', 'note-buttons')
        buttons.append(
            makeButton(words.undo, () => {
                if (this.before) {
                    this.actions.change(material.name, this.before)
                }
            }),
        )
        const remove = makeButton(
            words.remove,
            () => {
                this.actions.remove(material.name)
                this.shown = this.shown.filter((each) => each.material.name !== material.name)
                this.showList()
            },
            'button material-remove',
        )
        buttons.append(remove)
        const heading = make('h3', material.name)
        this.content.replaceChildren(
            makeButton(`‹ ${words.back}`, () => this.showList()),
            heading,
            form,
            this.placeList({ material, words: said, isUsed }),
            buttons,
        )
    }

    // Says where a material is, and offers the other places; one that is nowhere can be deleted.
    private placeList({ material, isUsed }: ShownMaterial): HTMLElement {
        const part = make('div', '', 'material-places')
        const own = this.places.filter((place) => place.material === material.name)
        const list = make('ul', '')
        list.append(...own.map((place) => make('li', placeName(place))))
        const select = make('select', '', 'field')
        select.append(new Option(words.useElsewhere, ''))
        const byType = new Map<string, HTMLOptGroupElement>()
        for (const [index, place] of this.places.entries()) {
            if (place.material === material.name) {
                continue
            }
            const group = byType.get(place.type) ?? make('optgroup', '')
            group.label = place.type
            byType.set(place.type, group)
            const there = this.shown.find((each) => each.material.name === place.material)
            const instead = there?.words.text ?? place.material
            group.append(new Option([place.layer ?? words.whole, instead].filter(Boolean).join(' · '), String(index)))
        }
        select.append(...byType.values())
        select.ariaLabel = words.useElsewhere
        select.addEventListener('change', () => {
            if (select.value !== '') {
                this.actions.place(this.places[Number(select.value)], material.name)
            }
        })
        part.append(make('h3', words.places))
        part.append(own.length > 0 ? list : make('p', isUsed ? words.usedBySite : words.unused))
        if (byType.size > 0) {
            part.append(select)
        }
        // The button that deletes it is there only while nothing names it.
        part.classList.toggle('is-used', isUsed)
        return part
    }

    // Shows the standard materials, to choose the look of a material or to add one.
    private showLibrary(name: string | undefined): void {
        this.leave()
        const at = this.language === 'fr' ? 'french' : 'english'
        const search = make('input', '', 'field')
        search.type = 'search'
        search.placeholder = search.ariaLabel = words.search
        search.value = this.search
        const family = make('select', '', 'field')
        family.ariaLabel = words.family
        family.append(
            new Option(words.allFamilies(library.length), ''),
            ...Object.entries(groupNames).map(([group, names]) => new Option(names[at === 'french' ? 0 : 1], group)),
        )
        family.value = this.family
        const grid = make('div', '', 'material-grid')
        const none = make('p', words.notFound)
        const samples = new Map<Element, Sample>()
        const buttons = library.map((standing) => {
            const button = makeButton('', () => void this.take(name, standing[at], standing))
            button.append(make('i', '', 'material-swatch'), make('span', standing[at]))
            samples.set(button, standing)
            return { button, standing, key: plain(`${standing[at]} ${groupNames[standing.group].join(' ')}`) }
        })
        const waiting = new Set<Element>()
        // One picture at a time, between two frames, for the list to stay smooth under the finger.
        const drawNext = (): void => {
            const [button] = waiting
            const sample = samples.get(button)
            waiting.delete(button)
            if (sample) {
                samples.delete(button)
                button.firstElementChild?.replaceWith(drawSwatch(sample))
            }
            if (waiting.size > 0) {
                requestAnimationFrame(drawNext)
            }
        }
        this.watcher = new IntersectionObserver((entries) => {
            const isIdle = waiting.size === 0
            for (const { target, isIntersecting } of entries) {
                if (isIntersecting && samples.has(target)) {
                    waiting.add(target)
                } else {
                    waiting.delete(target)
                }
            }
            if (isIdle && waiting.size > 0) {
                requestAnimationFrame(drawNext)
            }
        })
        const sift = (): void => {
            this.search = search.value
            this.family = family.value as Group | ''
            const parts = plain(search.value).split(/\s+/).filter(Boolean)
            const found = buttons.filter(
                ({ standing, key }) =>
                    (this.family === '' || standing.group === this.family) && parts.every((part) => key.includes(part)),
            )
            grid.replaceChildren(...found.map(({ button }) => button))
            none.hidden = found.length > 0
        }
        search.addEventListener('input', sift)
        family.addEventListener('change', sift)
        sift()
        this.content.replaceChildren(
            makeButton(`‹ ${words.back}`, () => {
                const { opened } = this
                if (name !== undefined && opened) {
                    this.showForm(opened)
                } else {
                    this.showList()
                }
            }),
            search,
            family,
            none,
            grid,
        )
        for (const { button } of buttons) {
            this.watcher.observe(button)
        }
    }

    // Takes a standard material: for the one being changed, or for a new one.
    private async take(name: string | undefined, look: string, standing: Sample): Promise<void> {
        const { opened } = this
        if (name !== undefined && opened) {
            const { text: said, look: old } = opened.words
            // What was said of the old look, its sizes and its colour, does not suit the new one.
            const next = { text: said === old || said === sentence(old) ? sentence(look) : said, look }
            const { material } = opened
            this.actions.change(name, next)
            this.showForm({ ...opened, words: next, material: { ...material, ...sampleOf(standing) } })
            return
        }
        const added = await this.actions.add({ text: sentence(look), look })
        if (added === undefined) {
            this.showList()
            return
        }
        this.current = added
        this.before = { text: sentence(look), look }
        this.leave()
        // The reading of the text that follows shows it.
        this.inForm = ''
    }

    // A list of words of the language, and the one that leaves the choice to the look.
    private choice(
        pairs: readonly (readonly [string, string])[],
        value: string | undefined,
        usual: string,
        choose: (word: string | undefined) => void,
    ): HTMLSelectElement {
        const select = make('select', '', 'field')
        const names = pairs.map(([french, english]) => (this.language === 'fr' ? french : english))
        if (value !== undefined && !names.includes(value)) {
            names.unshift(value)
        }
        select.append(new Option(usual, ''), ...names.map((name) => new Option(name)))
        select.value = value ?? ''
        select.addEventListener('change', () => choose(select.value || undefined))
        return select
    }

    // The names of the colours, and beside them the palette of the device for any other.
    private colourField(
        value: string | undefined,
        shown: number,
        usual: string,
        choose: (colour: string | undefined) => void,
    ): HTMLElement {
        const names = colourNames.map(([french, english, colour]) => ({
            name: this.language === 'fr' ? french : english,
            colour,
        }))
        const both = make('div', '', 'material-colour')
        const palette = make('input', '')
        palette.type = 'color'
        palette.ariaLabel = words.palette
        palette.title = words.palette
        palette.value = hex(shown)
        const select = this.choice(
            colourNames.map(([french, english]) => [french, english] as const),
            value,
            usual,
            (name) => {
                const known = names.find((each) => each.name === name)
                palette.value = hex(known?.colour ?? shown)
                choose(name)
            },
        )
        palette.addEventListener('change', () => {
            const digits = palette.value.slice(1).toUpperCase()
            select.add(new Option(digits), 1)
            select.value = digits
            choose(digits)
        })
        both.append(select, palette)
        return both
    }
}

// The type of a place, and its layer.
function placeName({ type, layer }: MaterialPlace): string {
    return layer === undefined ? type : `${type} : ${layer}`
}

// The part of a standard material a picture shows.
function sampleOf({ look, colour, laying, finish }: Sample): Sample {
    return { look, colour, laying, finish }
}

// A field under its name.
function field(name: string, input: HTMLElement): HTMLElement {
    const isButton = input instanceof HTMLButtonElement
    const line = make(isButton || input instanceof HTMLDivElement ? 'div' : 'label', '', 'material-field')
    line.append(make('span', name), input)
    if (isButton || input instanceof HTMLDivElement) {
        const first = input.querySelector('select')
        if (first) {
            first.ariaLabel = name
        }
    }
    return line
}

// A length in millimetres; empty, it is the usual one, shown pale.
function numberField(
    value: number | undefined,
    usual: number | undefined,
    choose: (value: number | undefined) => void,
): HTMLInputElement {
    const input = make('input', '', 'field')
    input.type = 'number'
    input.inputMode = 'decimal'
    input.min = '0'
    input.step = 'any'
    input.value = value === undefined ? '' : String(value)
    input.placeholder = usual === undefined ? '' : String(Math.round(usual * 10) / 10)
    input.addEventListener('change', () => choose(numberIn(input)))
    return input
}

// The number of a field, or nothing when it is empty or is not one.
function numberIn(input: HTMLInputElement): number | undefined {
    const value = input.valueAsNumber
    return Number.isFinite(value) && value >= 0 ? value : undefined
}

function hex(colour: number): string {
    return `#${colour.toString(16).padStart(6, '0')}`
}

// With a capital, as a description starts.
function sentence(look: string): string {
    return look.charAt(0).toUpperCase() + look.slice(1)
}

// Without its accents and its capitals, for a search to find it however it is typed.
function plain(words: string): string {
    return words.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}
