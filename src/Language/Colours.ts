// Language/Colours.ts - the colours a material may take in Voice Building Modeling, by their names
// in French and in English, or by the six digits of a colour of the web
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** How a colour is changed: towards white, or towards black. */
export type Shade = 'light' | 'dark'

/** The colours of the language, by their names in French and in English: plain colours, woods, stones and metals. */
export const colourNames: readonly (readonly [french: string, english: string, colour: number])[] = [
    ['blanc', 'white', 0xf4f2ec],
    ['ivoire', 'ivory', 0xefe9da],
    ['crème', 'cream', 0xeee2c4],
    ['beige', 'beige', 0xd3c3a3],
    ['sable', 'sand', 0xd9c79c],
    ['taupe', 'taupe', 0x8b7d6f],
    ['gris', 'grey', 0x8d8a84],
    ['charbon', 'charcoal', 0x45474a],
    ['anthracite', 'anthracite', 0x3a3f44],
    ['noir', 'black', 0x23211f],
    ['brun', 'brown', 0x7a5236],
    ['ocre', 'ochre', 0xd9ae72],
    ['rouge', 'red', 0xa8332a],
    ['bourgogne', 'burgundy', 0x6b2430],
    ['cherokee', 'cherokee', 0x7f2a1f],
    ['terracotta', 'terracotta', 0xb5633f],
    ['orange', 'orange', 0xd0702c],
    ['jaune', 'yellow', 0xe0b23c],
    ['or', 'gold', 0xc9a24a],
    ['olive', 'olive', 0x77753f],
    ['vert', 'green', 0x5f7f3f],
    ['sauge', 'sage', 0x9aa78c],
    ['turquoise', 'turquoise', 0x4f9e9b],
    ['bleu', 'blue', 0x4f86a8],
    ['marine', 'navy', 0x2b3f5c],
    ['violet', 'purple', 0x6f557f],
    ['rose', 'pink', 0xd7a3a5],
    ['cèdre', 'cedar', 0xb47b4c],
    ['épinette', 'spruce', 0xe3c08a],
    ['pin', 'pine', 0xddb67c],
    ['pruche', 'hemlock', 0xcda377],
    ['chêne', 'oak', 0xc79a63],
    ['érable', 'maple', 0xe2c495],
    ['bouleau', 'birch', 0xdfc79f],
    ['frêne', 'ash', 0xd8c09a],
    ['cerisier', 'cherry', 0x9a5735],
    ['noyer', 'walnut', 0x5f3f2a],
    ['teck', 'teak', 0xa06f3f],
    ['ipé', 'ipe', 0x6a4630],
    ['argile', 'clay', 0x9c4f3a],
    ['calcaire', 'limestone', 0xcfc7b5],
    ['grès', 'sandstone', 0xb79b74],
    ['ardoise', 'slate', 0x4d5359],
    ['acier', 'steel', 0x7c8388],
    ['galvanisé', 'galvanized', 0xb4babd],
    ['aluminium', 'aluminium', 0xc3c7ca],
    ['cuivre', 'copper', 0xb0683f],
    ['laiton', 'brass', 0xb9994f],
    ['bronze', 'bronze', 0x6e5638],
    ['perle', 'pearl', 0xe3e0d8],
    ['écru', 'ecru', 0xdcd2ba],
    ['graphite', 'graphite', 0x4a4c4f],
    ['argent', 'silver', 0xbfc3c6],
    ['ciel', 'sky', 0xa9c9dc],
    ['cobalt', 'cobalt', 0x27509b],
    ['pétrole', 'petrol', 0x1f5561],
    ['émeraude', 'emerald', 0x1f7a5a],
    ['menthe', 'mint', 0xb5d6c2],
    ['kaki', 'khaki', 0x8e8560],
    ['moutarde', 'mustard', 0xc2922f],
    ['corail', 'coral', 0xde7a62],
    ['saumon', 'salmon', 0xe3a48e],
    ['pêche', 'peach', 0xefc9a9],
    ['lavande', 'lavender', 0xa79fc4],
    ['prune', 'plum', 0x5b3048],
    ['rouille', 'rust', 0x9a4a26],
    ['chocolat', 'chocolate', 0x4b3226],
    ['hêtre', 'beech', 0xd9b48a],
    ['mélèze', 'larch', 0xc28e58],
    ['acajou', 'mahogany', 0x7a3b26],
    ['wengé', 'wenge', 0x3f2f28],
]

const colours = new Map(
    colourNames.flatMap(([french, english, colour]) => [french, english].map((name) => [name, colour])),
)
colours.set('gray', 0x8d8a84).set('aluminum', 0xc3c7ca)

/**
 * The colour of a name, or undefined when the language has none of that name.
 *
 * @param name - A name of the language (`ocre`), or six digits (`D9AE72`).
 * @param shade - `clair` or `foncé`, when written.
 */
export function colourOf(name: string, shade?: Shade): number | undefined {
    const base = colours.get(name.toLowerCase()) ?? (/^[0-9a-f]{6}$/i.test(name) ? parseInt(name, 16) : undefined)
    if (base === undefined || !shade) {
        return base
    }
    const target = shade === 'light' ? 255 : 0
    const mix = (channel: number): number => Math.round(channel + (target - channel) * 0.35)
    return (mix((base >> 16) & 255) << 16) | (mix((base >> 8) & 255) << 8) | mix(base & 255)
}
