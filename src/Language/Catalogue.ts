// Language/Catalogue.ts - the standard looks of Voice Building Modeling: what each one is made of,
// how it is laid, with its real sizes, and its usual colour. Materials.ts draws them; the grammar
// (../../Language/Grammar/grammar.js) and the READMEs list the same names
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** What the surface itself looks like, before it is laid in pieces. */
export type Grain =
    | 'plain'
    | 'concrete'
    | 'formed'
    | 'stone'
    | 'paving'
    | 'slab'
    | 'veined'
    | 'chips'
    | 'rock'
    | 'wood'
    | 'flakes'
    | 'mineral'
    | 'fibre'
    | 'brushed'
    | 'holes'
    | 'bars'
    | 'studs'
    | 'fabric'
    | 'pile'
    | 'gravel'
    | 'sand'
    | 'grass'
    | 'water'

/** Where the ends of the pieces of a course fall, from one course to the next. */
export type Courses = 'aligned' | 'half' | 'third' | 'random' | 'herringbone'

/** What parts a course from the next. */
export type Edge =
    /** A joint, level or a little hollow. */
    | 'joint'
    /** An open gap, dark. */
    | 'gap'
    /** Each course laps over the one under it. */
    | 'lap'
    /** A batten covers the joint. */
    | 'batten'
    /** The edges are folded upright, one over the other. */
    | 'seam'
    /** A raised rib. */
    | 'rib'
    /** A round wave. */
    | 'wave'

/** How pieces are laid over a surface, in millimetres. */
export interface Laying {
    /** The length of a piece, along its course. */
    length: number
    /** The height of a course. */
    height: number
    joint: number
    courses: Courses
    /** Whether the courses run up, or north-south on a floor. */
    isVertical?: boolean
    /** The colour of the joints; without it they are a shade of the material. */
    jointColour?: number
}

/** A standard look. */
interface Standard {
    /** Its name in French. */
    french: string
    grain: Grain
    /** Its usual colour, for a material that says none. */
    colour: number
    roughness: number
    metalness?: number
    /** How deep the relief is. */
    relief?: number
    laying?: Laying
    edge?: Edge
    /** The darkest and the lightest of the pieces, where 1 is the colour of the material. */
    tones?: [number, number]
    /** Whether the pieces of a course are of uneven lengths. */
    isUneven?: boolean
}

const mortar = 0xb9b4aa
const grout = 0xa9a69f

// Writes a laying: a length by a height, a joint, and the way the ends fall.
function laid(length: number, height: number, joint: number, courses: Courses, jointColour?: number): Laying {
    return { length, height, joint, courses, jointColour }
}

// The same, with the courses that run up.
function upright(length: number, height: number, joint: number, courses: Courses = 'aligned'): Laying {
    return { length, height, joint, courses, isVertical: true }
}

/** The standard looks, by their names in English. */
export const catalogue = {
    // Without a texture.
    plain: { french: 'uni', grain: 'plain', colour: 0xe7e2da, roughness: 0.85 },

    // Masonry and stone.
    brick: {
        french: 'brique',
        grain: 'mineral',
        colour: 0x9c4f3a,
        roughness: 0.92,
        relief: 3,
        laying: laid(203.2, 203.2 / 3, 9.5, 'half', mortar),
        tones: [0.66, 1.08],
    },
    'long brick': {
        french: 'brique longue',
        grain: 'mineral',
        colour: 0x5e5751,
        roughness: 0.92,
        relief: 3,
        laying: laid(400, 67, 9.5, 'third', mortar),
        tones: [0.72, 1.08],
    },
    'concrete block': {
        french: 'bloc de béton',
        grain: 'mineral',
        colour: 0xa7a39a,
        roughness: 0.95,
        relief: 2,
        laying: laid(400, 200, 10, 'half', 0x97938b),
        tones: [0.9, 1.03],
    },
    'glass block': {
        french: 'bloc de verre',
        grain: 'slab',
        colour: 0xc2dbdc,
        roughness: 0.12,
        relief: 3,
        laying: laid(200, 200, 10, 'aligned', 0xe6e6e2),
        tones: [0.92, 1],
    },
    stone: { french: 'pierre', grain: 'stone', colour: 0x9a9184, roughness: 0.95, relief: 6 },
    'cut stone': {
        french: 'pierre de taille',
        grain: 'slab',
        colour: 0xb5ada0,
        roughness: 0.9,
        relief: 3,
        laying: laid(600, 200, 6, 'random', 0xa39d92),
        tones: [0.84, 1.03],
        isUneven: true,
    },
    marble: {
        french: 'marbre',
        grain: 'veined',
        colour: 0xe9e6e0,
        roughness: 0.2,
        laying: laid(600, 600, 2, 'aligned'),
    },
    granite: {
        french: 'granit',
        grain: 'chips',
        colour: 0x77777a,
        roughness: 0.3,
        laying: laid(600, 600, 2, 'aligned'),
    },
    slate: {
        french: 'ardoise',
        grain: 'slab',
        colour: 0x4d5359,
        roughness: 0.8,
        relief: 3,
        laying: laid(300, 200, 3, 'half'),
        edge: 'lap',
        tones: [0.78, 1.08],
    },
    rock: { french: 'roche', grain: 'rock', colour: 0x8a8276, roughness: 1, relief: 8 },

    // Concrete and plaster.
    concrete: { french: 'béton', grain: 'concrete', colour: 0xb4b0a8, roughness: 0.9, relief: 0.4 },
    'polished concrete': { french: 'béton poli', grain: 'slab', colour: 0xb1ada5, roughness: 0.28 },
    'board-formed concrete': {
        french: 'béton à planches',
        grain: 'formed',
        colour: 0xaaa69e,
        roughness: 0.92,
        relief: 1.5,
        laying: laid(2400, 140, 2, 'random'),
        tones: [0.88, 1.03],
    },
    'precast concrete': {
        french: 'béton préfabriqué',
        grain: 'concrete',
        colour: 0xc9c5bc,
        roughness: 0.88,
        relief: 1,
        laying: laid(3000, 1500, 15, 'aligned'),
        edge: 'gap',
        tones: [0.95, 1.01],
    },
    stucco: { french: 'crépi', grain: 'sand', colour: 0xe3dccd, roughness: 1, relief: 1.2 },

    // Siding and cladding.
    siding: {
        french: 'clin',
        grain: 'wood',
        colour: 0xd8d5cc,
        roughness: 0.75,
        relief: 4,
        laying: laid(4800, 125, 2, 'random'),
        edge: 'lap',
        tones: [0.9, 1.03],
    },
    'board and batten': {
        french: 'planche et couvre-joint',
        grain: 'wood',
        colour: 0x8a5a3b,
        roughness: 0.75,
        relief: 4,
        laying: upright(4800, 250, 38),
        edge: 'batten',
        tones: [0.9, 1.03],
    },
    'tongue and groove': {
        french: 'planche embouvetée',
        grain: 'wood',
        colour: 0xb47b4c,
        roughness: 0.65,
        relief: 2,
        laying: laid(3600, 130, 4, 'random'),
        tones: [0.84, 1.05],
    },
    'open siding': {
        french: 'claire-voie',
        grain: 'wood',
        colour: 0xa8744a,
        roughness: 0.7,
        relief: 6,
        laying: laid(3600, 80, 18, 'random'),
        edge: 'gap',
        tones: [0.84, 1.05],
    },
    shingle: {
        french: 'bardeau',
        grain: 'wood',
        colour: 0xa07a55,
        roughness: 0.85,
        relief: 4,
        laying: laid(130, 125, 4, 'random'),
        edge: 'lap',
        tones: [0.74, 1.06],
        isUneven: true,
    },
    'cladding panel': {
        french: 'panneau de façade',
        grain: 'mineral',
        colour: 0x565b60,
        roughness: 0.75,
        relief: 2,
        laying: laid(2400, 1200, 10, 'aligned'),
        edge: 'gap',
        tones: [0.97, 1.02],
    },

    // Roofs.
    'asphalt shingle': {
        french: "bardeau d'asphalte",
        grain: 'sand',
        colour: 0x4b4c50,
        roughness: 1,
        relief: 2,
        laying: laid(333, 143, 6, 'half'),
        edge: 'lap',
        tones: [0.8, 1.1],
    },
    'roof tile': {
        french: 'tuile de toit',
        grain: 'mineral',
        colour: 0xa9583c,
        roughness: 0.85,
        relief: 5,
        laying: laid(240, 330, 5, 'aligned'),
        edge: 'lap',
        tones: [0.8, 1.05],
    },
    'roof membrane': {
        french: 'membrane de toit',
        grain: 'mineral',
        colour: 0xe4e4e0,
        roughness: 0.95,
        relief: 0.6,
        laying: laid(8000, 1000, 5, 'random'),
        tones: [0.97, 1],
    },

    // Metal.
    metal: { french: 'métal', grain: 'plain', colour: 0x7c8388, roughness: 0.45, metalness: 0.35 },
    'brushed metal': {
        french: 'métal brossé',
        grain: 'brushed',
        colour: 0xc4c8cb,
        roughness: 0.35,
        metalness: 0.45,
        relief: 0.3,
    },
    'metal panel': {
        french: 'panneau métallique',
        grain: 'plain',
        colour: 0x5a6167,
        roughness: 0.45,
        metalness: 0.35,
        relief: 2,
        laying: laid(2400, 900, 12, 'aligned'),
        edge: 'gap',
        tones: [0.97, 1.02],
    },
    'profiled metal': {
        french: 'tôle nervurée',
        grain: 'plain',
        colour: 0xb4babd,
        roughness: 0.45,
        metalness: 0.35,
        relief: 5,
        laying: upright(6000, 200, 0),
        edge: 'rib',
    },
    'corrugated metal': {
        french: 'tôle ondulée',
        grain: 'plain',
        colour: 0xb4babd,
        roughness: 0.4,
        metalness: 0.4,
        relief: 5,
        laying: upright(6000, 76, 0),
        edge: 'wave',
    },
    'standing seam': {
        french: 'joint debout',
        grain: 'plain',
        colour: 0x53585e,
        roughness: 0.45,
        metalness: 0.35,
        relief: 5,
        laying: upright(6000, 400, 25),
        edge: 'seam',
        tones: [0.98, 1.01],
    },
    'perforated metal': {
        french: 'tôle perforée',
        grain: 'holes',
        colour: 0x9ba1a5,
        roughness: 0.45,
        metalness: 0.35,
        relief: 2,
    },
    'checker plate': {
        french: 'tôle larmée',
        grain: 'studs',
        colour: 0x9ba1a5,
        roughness: 0.4,
        metalness: 0.4,
        relief: 3,
    },
    grating: { french: 'caillebotis', grain: 'bars', colour: 0x8f9599, roughness: 0.5, metalness: 0.35, relief: 5 },

    // Wood.
    wood: { french: 'bois', grain: 'wood', colour: 0xb98a5a, roughness: 0.55, relief: 0.4 },
    'laminated wood': {
        french: 'bois lamellé',
        grain: 'wood',
        colour: 0xdcb37a,
        roughness: 0.6,
        relief: 0.6,
        laying: laid(2400, 38, 1, 'random'),
        tones: [0.92, 1.03],
    },
    plywood: {
        french: 'contreplaqué',
        grain: 'wood',
        colour: 0xd2ab6c,
        roughness: 0.7,
        relief: 0.6,
        laying: laid(2440, 1220, 3, 'half'),
        tones: [0.93, 1.03],
    },
    'strand board': {
        french: 'panneau de copeaux',
        grain: 'flakes',
        colour: 0xc99f63,
        roughness: 0.8,
        relief: 0.8,
        laying: laid(2440, 1220, 3, 'half'),
        tones: [0.96, 1.02],
    },
    slats: {
        french: 'lattes',
        grain: 'wood',
        colour: 0xb98a5a,
        roughness: 0.6,
        relief: 6,
        laying: upright(2400, 50, 15),
        edge: 'gap',
        tones: [0.9, 1.04],
    },

    // Floors and tiles.
    'strip flooring': {
        french: 'parquet',
        grain: 'wood',
        colour: 0xc79a63,
        roughness: 0.4,
        relief: 0.6,
        laying: laid(1200, 83, 1, 'random'),
        tones: [0.82, 1.05],
        isUneven: true,
    },
    herringbone: {
        french: 'bâtons rompus',
        grain: 'wood',
        colour: 0xc79a63,
        roughness: 0.4,
        relief: 0.6,
        laying: laid(420, 70, 1, 'herringbone'),
        tones: [0.82, 1.05],
    },
    tile: {
        french: 'céramique',
        grain: 'slab',
        colour: 0xcfccc5,
        roughness: 0.3,
        relief: 1.5,
        laying: laid(600, 300, 3, 'half', grout),
        tones: [0.95, 1.02],
    },
    'wall tile': {
        french: 'faïence',
        grain: 'plain',
        colour: 0xf4f3ef,
        roughness: 0.15,
        relief: 2,
        laying: laid(152, 76, 2, 'half', grout),
        tones: [0.96, 1.01],
    },
    mosaic: {
        french: 'mosaïque',
        grain: 'plain',
        colour: 0xdfe3e3,
        roughness: 0.25,
        relief: 1.5,
        laying: laid(25, 25, 2, 'aligned', grout),
        tones: [0.82, 1.03],
    },
    terrazzo: { french: 'terrazzo', grain: 'chips', colour: 0xd6d1c6, roughness: 0.25 },
    linoleum: { french: 'linoléum', grain: 'mineral', colour: 0x9aa79f, roughness: 0.6 },
    rubber: { french: 'caoutchouc', grain: 'chips', colour: 0x45474a, roughness: 0.95 },
    carpet: { french: 'moquette', grain: 'pile', colour: 0x8c8f94, roughness: 1, relief: 1 },
    'carpet tile': {
        french: 'moquette en carreaux',
        grain: 'pile',
        colour: 0x6f7a80,
        roughness: 1,
        relief: 1,
        laying: laid(500, 500, 1, 'aligned'),
        tones: [0.9, 1.04],
    },
    'acoustic tile': {
        french: 'tuile acoustique',
        grain: 'mineral',
        colour: 0xf0efea,
        roughness: 0.95,
        relief: 1,
        laying: laid(1220, 610, 15, 'aligned', 0xdfdfdb),
        tones: [0.98, 1],
    },

    // Decks.
    boards: {
        french: 'planches',
        grain: 'wood',
        colour: 0xb08457,
        roughness: 0.7,
        relief: 2,
        laying: laid(4800, 119, 5, 'random'),
        edge: 'gap',
        tones: [0.86, 1.05],
    },
    fibreglass: { french: 'fibre de verre', grain: 'fibre', colour: 0xa9adac, roughness: 0.55, relief: 0.8 },
    ribbed: {
        french: 'strié',
        grain: 'plain',
        colour: 0xb4b9bc,
        roughness: 0.4,
        metalness: 0.35,
        relief: 2,
        laying: laid(4800, 19, 3, 'aligned'),
    },

    // Glass, fabric and insulation.
    glass: { french: 'verre', grain: 'plain', colour: 0xa9cfd6, roughness: 0.05 },
    'frosted glass': { french: 'verre dépoli', grain: 'plain', colour: 0xdbe7e8, roughness: 0.6 },
    fabric: { french: 'tissu', grain: 'fabric', colour: 0x8c8f94, roughness: 1, relief: 1 },
    wool: { french: 'laine', grain: 'pile', colour: 0xeaa9b4, roughness: 1, relief: 3 },
    foam: { french: 'mousse', grain: 'mineral', colour: 0x8fb6d9, roughness: 0.9, relief: 0.4 },

    // The site.
    paving: { french: 'dallage', grain: 'paving', colour: 0xb7b2a8, roughness: 0.75, relief: 2 },
    paver: {
        french: 'pavé',
        grain: 'mineral',
        colour: 0xa39c92,
        roughness: 0.92,
        relief: 3,
        laying: laid(200, 100, 4, 'half'),
        tones: [0.78, 1.05],
    },
    asphalt: { french: 'asphalte', grain: 'sand', colour: 0x45474a, roughness: 1, relief: 1.5 },
    gravel: { french: 'gravier', grain: 'gravel', colour: 0x8d8a84, roughness: 1, relief: 4 },
    sand: { french: 'sable', grain: 'sand', colour: 0xd9c79c, roughness: 1, relief: 1 },
    soil: { french: 'terre', grain: 'rock', colour: 0x5d4736, roughness: 1, relief: 3 },
    mulch: { french: 'paillis', grain: 'flakes', colour: 0x6b4630, roughness: 1, relief: 4 },
    grass: { french: 'herbe', grain: 'grass', colour: 0x5f7f3f, roughness: 1, relief: 3 },
    water: { french: 'eau', grain: 'water', colour: 0x4f7f8c, roughness: 0.12, relief: 3 },
} satisfies Record<string, Standard>

/** The name of a standard look, in English. */
export type Look = keyof typeof catalogue

/**
 * What a standard look is.
 *
 * @param look - Its name in English.
 */
export function standardOf(look: Look): Standard {
    return catalogue[look]
}

/** The standard looks, in French then in English. */
export const lookNames = Object.entries(catalogue).map(([english, { french }]) => [french, english] as const)

const looks = new Map<string, Look>(
    lookNames.flatMap(([french, english]) => [french, english].map((name) => [name, english as Look])),
)

/**
 * The look of a name in either language, or undefined when the language has none of that name.
 *
 * @param name - The name, with a straight apostrophe.
 */
export function lookOf(name: string): Look | undefined {
    return looks.get(name)
}

/** What a material says of the way it is laid; the rest is that of its look. */
export interface AskedLaying extends Partial<Omit<Laying, 'length'>> {
    length?: number
}

/**
 * How a material is laid: as its look usually is, but for what the project says.
 *
 * @param look - Its look.
 * @param asked - What the project says.
 */
export function layingOf(look: Look, asked: AskedLaying): Laying | undefined {
    const usual = standardOf(look).laying
    const isAsked = Object.values(asked).some((value) => value !== undefined)
    if (!isAsked) {
        return usual
    }
    // A look without pieces takes the size as it is; one number is the height of the course.
    const base = usual ?? { length: asked.height ?? 1200, height: 600, joint: 3, courses: 'aligned' }
    const height = asked.height ?? base.height
    return {
        // A square tile stays square.
        length: asked.length ?? (base.length === base.height ? height : base.length),
        height,
        joint: asked.joint ?? base.joint,
        courses: asked.courses ?? base.courses,
        isVertical: asked.isVertical ?? base.isVertical,
        jointColour: asked.jointColour ?? base.jointColour,
    }
}
