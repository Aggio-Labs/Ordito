// Language/Colours.ts - the colours a material may take in Voice Building Modeling, by their names
// in French and in English, or by the six digits of a colour of the web
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** How a colour is changed: towards white, or towards black. */
export type Shade = 'light' | 'dark'

/** The colours of the language, by their names in either language. */
const colours: Record<string, number> = {
    blanc: 0xf4f2ec,
    white: 0xf4f2ec,
    noir: 0x23211f,
    black: 0x23211f,
    gris: 0x8d8a84,
    grey: 0x8d8a84,
    gray: 0x8d8a84,
    beige: 0xd3c3a3,
    ocre: 0xd9ae72,
    ochre: 0xd9ae72,
    crème: 0xeee2c4,
    cream: 0xeee2c4,
    brun: 0x7a5236,
    brown: 0x7a5236,
    noyer: 0x5f3f2a,
    walnut: 0x5f3f2a,
    rouge: 0xa8332a,
    red: 0xa8332a,
    cherokee: 0x7f2a1f,
    orange: 0xd0702c,
    jaune: 0xe0b23c,
    yellow: 0xe0b23c,
    vert: 0x5f7f3f,
    green: 0x5f7f3f,
    bleu: 0x4f86a8,
    blue: 0x4f86a8,
}

/**
 * The colour of a name, or undefined when the language has none of that name.
 *
 * @param name - A name of the language (`ocre`), or six digits (`D9AE72`).
 * @param shade - `clair` or `foncé`, when written.
 */
export function colourOf(name: string, shade?: Shade): number | undefined {
    const base = colours[name.toLowerCase()] ?? (/^[0-9a-f]{6}$/i.test(name) ? parseInt(name, 16) : undefined)
    if (base === undefined || !shade) {
        return base
    }
    const target = shade === 'light' ? 255 : 0
    const mix = (channel: number): number => Math.round(channel + (target - channel) * 0.35)
    return (mix((base >> 16) & 255) << 16) | (mix((base >> 8) & 255) << 8) | mix(base & 255)
}
