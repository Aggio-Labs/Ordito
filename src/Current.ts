// Current.ts - what is known of the project open, kept on the device: its name, its place on GitHub,
// and its text as it was last saved
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Place } from './GitHub'

/** What is known of the project open. */
export interface Current {
    /** Its name: the one of its file. */
    name: string
    /** Its text as it was opened or last saved; undefined when it is not known. */
    saved?: string
    /** Its file on GitHub, when it comes from there. */
    place?: Place
}

/** Where it is kept on the device. */
const storageKey = 'ordito.project.current'

/** Gives what was known of the project at the last visit. */
export function recall(): Current | undefined {
    const kept = localStorage.getItem(storageKey)
    return kept === null ? undefined : (JSON.parse(kept) as Current)
}

/** Keeps what is known of the project for the next visit. */
export function remember(current: Current): void {
    localStorage.setItem(storageKey, JSON.stringify(current))
}
