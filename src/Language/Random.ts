// Language/Random.ts - numbers that look drawn by chance yet are the same at each reading of a
// text, so a rock or a wood keeps its shape while the project is written
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/**
 * Makes a series of numbers from 0 to 1, always the same for the same seed.
 *
 * @param seed - The text the series starts from, such as the name of an object.
 */
export function randomFrom(seed: string): () => number {
    let state = 2166136261
    for (const character of seed) {
        state = Math.imul(state ^ (character.codePointAt(0) ?? 0), 16777619)
    }
    return () => {
        state = (state + 0x6d2b79f5) | 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
    }
}
