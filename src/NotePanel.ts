// NotePanel.ts - the window of the notes: their list, and the one being written
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type * as THREE from 'three'
import { make, makeButton } from './Element'
import { shortName, type NotePins, type ShownNote } from './NotePins'
import { text } from './Text'

/** A place touched, where a new note goes. */
export interface NotePlace {
    place: THREE.Vector3
    /** The guid of the project of the IFC model touched; nothing on the model of the text. */
    ifc?: string
}

/** What the window asks for. */
export interface NoteActions {
    /** Starts or stops waiting for a touch of the model. */
    wait: (isWaiting: boolean) => void
    /** Keeps a new note. */
    add: (at: NotePlace, words: string) => void
    /** Changes what a note says, or takes it away when it says nothing. */
    change: (note: ShownNote, words: string | undefined) => void
    /** Brings the camera to a note. */
    goTo: (note: ShownNote) => void
}

/** The window of the notes. */
export class NotePanel {
    /** The note being read, or the place of the one being written. */
    private current?: ShownNote | NotePlace
    /** Whether the next touch places a note. */
    private isWaiting = false

    /**
     * @param parts - The elements of the window: the list, the button that adds a note, and the form with its field and its buttons.
     * @param pins - The notes in the view.
     * @param actions - What the window asks for.
     */
    constructor(
        private readonly parts: {
            list: HTMLElement
            add: HTMLButtonElement
            form: HTMLFormElement
            field: HTMLTextAreaElement
            remove: HTMLButtonElement
            cancel: HTMLButtonElement
        },
        private readonly pins: NotePins,
        private readonly actions: NoteActions,
    ) {
        const { add, form, field, remove, cancel } = parts
        add.addEventListener('click', () => this.setWaiting(!this.isWaiting))
        cancel.addEventListener('click', () => this.close())
        remove.addEventListener('click', () => {
            const { current } = this
            this.close()
            if (current && 'name' in current) {
                actions.change(current, undefined)
            }
        })
        form.addEventListener('submit', (event) => {
            event.preventDefault()
            const { current } = this
            const words = field.value.trim()
            if (!current || words === '') {
                return
            }
            this.close()
            if ('name' in current) {
                actions.change(current, words)
            } else {
                actions.add(current, words)
            }
        })
        this.renew()
    }

    /** Shows the notes as they now are. */
    renew(): void {
        const { notes } = this.pins
        this.parts.list.replaceChildren(
            ...notes.map((note) => {
                const line = make('li', '')
                const button = makeButton('', () => {
                    this.open(note)
                    this.actions.goTo(note)
                })
                button.append(make('b', shortName(note)), make('span', note.text))
                line.append(button)
                return line
            }),
        )
        if (notes.length === 0) {
            this.parts.list.append(make('li', text.notes.none))
        }
        this.pins.mark(this.current && 'name' in this.current ? this.current : undefined)
    }

    /**
     * Opens a note to read it or change it, or a new one to write it.
     *
     * @param note - The note, or the place of the new one.
     */
    open(note: ShownNote | NotePlace): void {
        this.setWaiting(false)
        this.current = note
        const isNew = !('name' in note)
        const { list, add, form, field, remove } = this.parts
        form.hidden = false
        list.hidden = add.hidden = true
        remove.hidden = isNew
        field.value = isNew ? '' : note.text
        this.pins.mark(isNew ? undefined : note)
        if (isNew) {
            field.focus()
        }
    }

    /** Goes back to the list, without a change, and waits for no touch. */
    close(): void {
        this.setWaiting(false)
        this.current = undefined
        const { list, add, form } = this.parts
        form.hidden = true
        list.hidden = add.hidden = false
        this.pins.mark(undefined)
    }

    // Starts or stops waiting for a touch of the model.
    private setWaiting(isWaiting: boolean): void {
        if (isWaiting !== this.isWaiting) {
            this.isWaiting = isWaiting
            this.parts.add.setAttribute('aria-pressed', String(isWaiting))
            this.actions.wait(isWaiting)
        }
    }
}
