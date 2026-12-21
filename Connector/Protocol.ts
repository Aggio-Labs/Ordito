// Protocol.ts - the messages that the page of Ordito and the connector send each other, in JSON,
// over their WebSocket
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** Who wrote a version of the text. */
export type Writer = 'page' | 'claude'

/** What the page sends: its whole text, and the version of the connector it was changed from. */
export interface ChangeMessage {
    type: 'change'
    base: number
    text: string
}

/** What the page sends: a change, or that the project is disconnected and its text to be deleted. */
export type PageMessage = ChangeMessage | { type: 'forget' }

/** What the connector sends to the page. */
export type RoomMessage =
    /** The text as it is now: on opening, and after each change made elsewhere. Version 0 is empty. */
    | { type: 'project'; version: number; text: string; writer: Writer }
    /** The change of the page is kept, under this version. */
    | { type: 'accepted'; version: number }
    /** The change came from an older version, so it is not kept; the text as it is now. */
    | { type: 'refused'; version: number; text: string; writer: Writer }
    /** The text is longer than the connector keeps. */
    | { type: 'tooLong'; limit: number }

/** The code that closes the WebSocket of each page when the project is disconnected. */
export const forgottenCode = 4001

/** The longest text kept, in characters: a value of the storage holds 2 MB. */
export const longestText = 500_000

/** The shape of the key of a project: 32 characters of base 32, which are 160 bits of chance. */
export const keyShape = /^[a-z2-7]{32}$/
