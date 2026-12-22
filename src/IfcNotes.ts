// IfcNotes.ts - the notes left on IFC models, which have no text of a project to hold them: they are
// kept on the device, by the guid of the project of the model, and come back when it is opened again
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { nextName } from './Language/Notes'

/** A note on an IFC model. */
export interface IfcNote {
    name: string
    text: string
    /** Where it is, by the coordinates of the model itself. */
    place: [number, number, number]
}

/** Where they are kept on the device, before the guid of the project. */
const storageKey = 'ordito.notes.'

/**
 * Gives the notes kept for a model.
 *
 * @param project - The guid of its project.
 */
export function notesOf(project: string): IfcNote[] {
    const kept = localStorage.getItem(storageKey + project)
    return kept === null ? [] : (JSON.parse(kept) as IfcNote[])
}

/**
 * Adds a note to a model.
 *
 * @param project - The guid of its project.
 * @param text - What it says.
 * @param place - Where it is, by the coordinates of the model.
 */
export function addIfcNote(project: string, text: string, place: IfcNote['place']): void {
    const notes = notesOf(project)
    keep(project, [...notes, { name: nextName(notes.map((note) => note.name)), text, place }])
    // The browser is asked not to clear them when it wants room.
    void navigator.storage?.persist?.()
}

/**
 * Changes what a note says, or takes it away.
 *
 * @param project - The guid of the project of the model.
 * @param name - The name of the note.
 * @param text - What it says from now on, or nothing to take it away.
 */
export function changeIfcNote(project: string, name: string, text: string | undefined): void {
    const notes = notesOf(project)
    keep(
        project,
        text === undefined
            ? notes.filter((note) => note.name !== name)
            : notes.map((note) => (note.name === name ? { ...note, text } : note)),
    )
}

// Keeps the notes of a model on the device.
function keep(project: string, notes: IfcNote[]): void {
    if (notes.length > 0) {
        localStorage.setItem(storageKey + project, JSON.stringify(notes))
    } else {
        localStorage.removeItem(storageKey + project)
    }
}
