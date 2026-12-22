// NotePins.ts - the notes shown over the 3D view, a pin at the place of each one
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type * as THREE from 'three'
import { makeButton } from './Element'
import { Overlay } from './Overlay'

/** A note shown in the view: one of the text, or one of an IFC model. */
export interface ShownNote {
    name: string
    text: string
    place: THREE.Vector3
    /** The guid of the project of the IFC model it is on; nothing for a note of the text. */
    ifc?: string
}

/** The pins of the notes. */
export class NotePins {
    /** Whether the pins are shown. */
    isShown = true
    /** The notes, each with its pin. */
    private pins: { note: ShownNote; pin: HTMLButtonElement }[] = []
    /** Where the places of the model are seen. */
    private readonly overlay: Overlay

    /**
     * @param view - The element of the view, which the pins are laid over.
     * @param isCutAway - Whether a cut hides a place: its note is then not shown either.
     * @param onOpen - Called with the note whose pin is touched.
     */
    constructor(
        private readonly view: HTMLElement,
        private readonly isCutAway: (place: THREE.Vector3) => boolean,
        private readonly onOpen: (note: ShownNote) => void,
    ) {
        this.overlay = new Overlay(view)
    }

    /** The notes shown. */
    get notes(): ShownNote[] {
        return this.pins.map(({ note }) => note)
    }

    /**
     * Shows notes in the place of those shown.
     *
     * @param notes - The notes.
     */
    show(notes: ShownNote[]): void {
        this.pins.forEach(({ pin }) => pin.remove())
        this.pins = notes.map((note) => {
            const pin = makeButton('', () => this.onOpen(note), 'note-pin')
            pin.append(shortName(note))
            pin.title = note.text
            pin.ariaLabel = note.text || note.name
            pin.hidden = true
            return { note, pin }
        })
        this.view.append(...this.pins.map(({ pin }) => pin))
    }

    /**
     * Marks the pin of the note being read.
     *
     * @param note - The note, or nothing.
     */
    mark(note: ShownNote | undefined): void {
        for (const { note: each, pin } of this.pins) {
            pin.classList.toggle('chosen', each.name === note?.name && each.ifc === note.ifc)
        }
    }

    /** Lays the pins over their places in the model, after each frame. */
    lay(camera: THREE.PerspectiveCamera): void {
        this.overlay.camera = camera
        for (const { note, pin } of this.pins) {
            this.overlay.lay(pin, this.isShown && !this.isCutAway(note.place) ? note.place : undefined)
        }
    }
}

/**
 * The name of a note as its pin shows it: the number of those Ordito names.
 *
 * @param note - The note.
 */
export function shortName({ name }: ShownNote): string {
    return name.replace(/^N-/, '')
}
