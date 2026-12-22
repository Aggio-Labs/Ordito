// Language/Catalogue.ts - the standard looks of Voice Building Modeling: what each one is made of,
// how it is laid, with its real sizes, and its usual colour. Materials.ts draws them, and Library.ts
// makes the materials a project calls from them (then: npm run materials:list)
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
    | 'raw'
    | 'hammered'
    | 'pebbles'
    | 'broomed'
    | 'pitted'
    | 'cathedral'
    | 'knots'
    | 'burl'
    | 'cork'
    | 'bamboo'
    | 'charred'
    | 'rings'
    | 'linen'
    | 'twill'
    | 'tweed'
    | 'knit'
    | 'loops'
    | 'velvet'
    | 'leather'
    | 'stripes'
    | 'plaid'
    | 'zigzag'
    | 'fur'
    | 'rust'
    | 'patina'
    | 'mesh'
    | 'flutes'
    | 'ripples'
    | 'wires'
    | 'dots'
    | 'cells'
    | 'leaves'

/** Where the ends of the pieces of a course fall, from one course to the next. */
export type Courses =
    | 'aligned'
    | 'half'
    | 'third'
    | 'random'
    | 'herringbone'
    /** Slanted pieces that meet in points. */
    | 'chevron'
    /** Squares of pieces, turned one way then the other. */
    | 'basket'
    | 'hexagon'
    | 'round'
    /** Rounded pieces, as the scales of a fish. */
    | 'scale'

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
    /** The colour of every other piece, as on a chessboard. */
    otherColour?: number
}

/** The families the materials are sorted in. */
export type Group =
    | 'paint'
    | 'masonry'
    | 'stone'
    | 'concrete'
    | 'cladding'
    | 'roofs'
    | 'metal'
    | 'wood'
    | 'floors'
    | 'tiles'
    | 'glass'
    | 'fabric'
    | 'insulation'
    | 'site'

/** A standard look. */
interface Standard {
    group: Group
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
    /** How much it hides of what is behind it; without it, all. */
    opacity?: number
    /** Whether it gives back the sky, as a mirror does. */
    isMirror?: boolean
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
    plain: { group: 'paint', french: 'uni', grain: 'plain', colour: 0xe7e2da, roughness: 0.85 },

    // Masonry and stone.
    brick: {
        group: 'masonry',
        french: 'brique',
        grain: 'mineral',
        colour: 0x9c4f3a,
        roughness: 0.92,
        relief: 3,
        laying: laid(203.2, 203.2 / 3, 9.5, 'half', mortar),
        tones: [0.66, 1.08],
    },
    'long brick': {
        group: 'masonry',
        french: 'brique longue',
        grain: 'mineral',
        colour: 0x5e5751,
        roughness: 0.92,
        relief: 3,
        laying: laid(400, 67, 9.5, 'third', mortar),
        tones: [0.72, 1.08],
    },
    'concrete block': {
        group: 'masonry',
        french: 'bloc de béton',
        grain: 'mineral',
        colour: 0xa7a39a,
        roughness: 0.95,
        relief: 2,
        laying: laid(400, 200, 10, 'half', 0x97938b),
        tones: [0.9, 1.03],
    },
    'glass block': {
        group: 'masonry',
        french: 'bloc de verre',
        opacity: 0.75,
        grain: 'slab',
        colour: 0xc2dbdc,
        roughness: 0.12,
        relief: 3,
        laying: laid(200, 200, 10, 'aligned', 0xe6e6e2),
        tones: [0.92, 1],
    },
    stone: { group: 'stone', french: 'pierre', grain: 'stone', colour: 0x9a9184, roughness: 0.95, relief: 6 },
    'cut stone': {
        group: 'stone',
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
        group: 'stone',
        french: 'marbre',
        grain: 'veined',
        colour: 0xe9e6e0,
        roughness: 0.2,
        laying: laid(600, 600, 2, 'aligned'),
    },
    granite: {
        group: 'stone',
        french: 'granit',
        grain: 'chips',
        colour: 0x77777a,
        roughness: 0.3,
        laying: laid(600, 600, 2, 'aligned'),
    },
    slate: {
        group: 'stone',
        french: 'ardoise',
        grain: 'slab',
        colour: 0x4d5359,
        roughness: 0.8,
        relief: 3,
        laying: laid(300, 200, 3, 'half'),
        edge: 'lap',
        tones: [0.78, 1.08],
    },
    rock: { group: 'stone', french: 'roche', grain: 'rock', colour: 0x8a8276, roughness: 1, relief: 8 },
    'reclaimed brick': {
        group: 'masonry',
        french: 'brique récupérée',
        grain: 'rust',
        colour: 0xa5644c,
        roughness: 0.95,
        relief: 4,
        laying: laid(203.2, 203.2 / 3, 11, 'half', mortar),
        tones: [0.5, 1.25],
    },
    'glazed brick': {
        group: 'masonry',
        french: 'brique émaillée',
        grain: 'plain',
        colour: 0x3f6f6a,
        roughness: 0.12,
        relief: 3,
        laying: laid(203.2, 203.2 / 3, 9.5, 'half', mortar),
        tones: [0.8, 1.08],
    },
    'dry stone': {
        group: 'stone',
        french: 'pierre sèche',
        grain: 'slab',
        colour: 0x8f887c,
        roughness: 0.95,
        relief: 7,
        laying: laid(260, 70, 8, 'random'),
        edge: 'gap',
        tones: [0.6, 1.1],
        isUneven: true,
    },
    limestone: {
        group: 'stone',
        french: 'calcaire',
        grain: 'mineral',
        colour: 0xcfc7b5,
        roughness: 0.8,
        relief: 1.5,
        laying: laid(600, 300, 4, 'half'),
        tones: [0.93, 1.03],
    },
    sandstone: {
        group: 'stone',
        french: 'grès',
        grain: 'sand',
        colour: 0xb79b74,
        roughness: 0.9,
        relief: 1.5,
        laying: laid(600, 300, 5, 'half'),
        tones: [0.86, 1.05],
    },
    travertine: {
        group: 'stone',
        french: 'travertin',
        grain: 'pitted',
        colour: 0xd8c8ab,
        roughness: 0.5,
        relief: 1.5,
        laying: laid(600, 300, 2, 'half'),
        tones: [0.92, 1.03],
    },
    onyx: {
        group: 'stone',
        french: 'onyx',
        grain: 'veined',
        colour: 0xc9b88f,
        roughness: 0.12,
        laying: laid(1200, 1200, 1, 'aligned'),
        tones: [0.95, 1.03],
    },
    soapstone: { group: 'stone', french: 'stéatite', grain: 'veined', colour: 0x55605d, roughness: 0.45 },
    quartz: { group: 'stone', french: 'quartz', grain: 'sand', colour: 0xe8e6e0, roughness: 0.22 },

    // Concrete and plaster.
    concrete: { group: 'concrete', french: 'béton', grain: 'concrete', colour: 0xb4b0a8, roughness: 0.9, relief: 0.4 },
    'polished concrete': { group: 'concrete', french: 'béton poli', grain: 'slab', colour: 0xb1ada5, roughness: 0.28 },
    'board-formed concrete': {
        group: 'concrete',
        french: 'béton à planches',
        grain: 'formed',
        colour: 0xaaa69e,
        roughness: 0.92,
        relief: 1.5,
        laying: laid(2400, 140, 2, 'random'),
        tones: [0.88, 1.03],
    },
    'precast concrete': {
        group: 'concrete',
        french: 'béton préfabriqué',
        grain: 'concrete',
        colour: 0xc9c5bc,
        roughness: 0.88,
        relief: 1,
        laying: laid(3000, 1500, 15, 'aligned'),
        edge: 'gap',
        tones: [0.95, 1.01],
    },
    stucco: { group: 'concrete', french: 'crépi', grain: 'sand', colour: 0xe3dccd, roughness: 1, relief: 1.2 },
    'raw concrete': {
        group: 'concrete',
        french: 'béton brut',
        grain: 'raw',
        colour: 0xa8a49b,
        roughness: 0.95,
        relief: 1.5,
        laying: laid(2440, 1220, 4, 'aligned'),
        tones: [0.93, 1.03],
    },
    'trowelled concrete': {
        group: 'concrete',
        french: 'béton lissé',
        grain: 'velvet',
        colour: 0xb0aca4,
        roughness: 0.6,
        relief: 0.3,
    },
    'waxed concrete': {
        group: 'concrete',
        french: 'béton ciré',
        grain: 'velvet',
        colour: 0x9b968d,
        roughness: 0.3,
        relief: 0.2,
    },
    'countertop concrete': {
        group: 'concrete',
        french: 'béton de comptoir',
        grain: 'sand',
        colour: 0xa5a29b,
        roughness: 0.35,
        relief: 0.2,
    },
    microcement: {
        group: 'concrete',
        french: 'microciment',
        grain: 'velvet',
        colour: 0xc4beb2,
        roughness: 0.55,
        relief: 0.2,
    },
    'exposed aggregate': {
        group: 'concrete',
        french: 'béton lavé',
        grain: 'pebbles',
        colour: 0xb0a595,
        roughness: 0.95,
        relief: 4,
    },
    'bush-hammered concrete': {
        group: 'concrete',
        french: 'béton bouchardé',
        grain: 'hammered',
        colour: 0xa9a59c,
        roughness: 1,
        relief: 4,
    },
    'broom-finished concrete': {
        group: 'concrete',
        french: 'béton balayé',
        grain: 'broomed',
        colour: 0xb5b1a9,
        roughness: 0.95,
        relief: 2,
        laying: laid(1500, 1500, 8, 'aligned'),
        tones: [0.97, 1.01],
    },
    'fibre concrete': {
        group: 'concrete',
        french: 'béton fibré',
        grain: 'mineral',
        colour: 0xcdc9c0,
        roughness: 0.8,
        relief: 1.5,
        laying: laid(3000, 1200, 10, 'aligned'),
        edge: 'gap',
        tones: [0.95, 1.02],
    },
    'ribbed concrete': {
        group: 'concrete',
        french: 'béton cannelé',
        grain: 'concrete',
        colour: 0xb1ada4,
        roughness: 0.92,
        relief: 5,
        laying: upright(3000, 60, 0),
        edge: 'wave',
    },
    plaster: { group: 'concrete', french: 'plâtre', grain: 'velvet', colour: 0xeeeae0, roughness: 0.9, relief: 0.3 },
    'lime plaster': {
        group: 'concrete',
        french: 'enduit à la chaux',
        grain: 'patina',
        colour: 0xddd2bd,
        roughness: 0.95,
        relief: 0.5,
    },

    // Siding and cladding.
    siding: {
        group: 'cladding',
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
        group: 'cladding',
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
        group: 'cladding',
        french: 'planche embouvetée',
        grain: 'wood',
        colour: 0xb47b4c,
        roughness: 0.65,
        relief: 2,
        laying: laid(3600, 130, 4, 'random'),
        tones: [0.84, 1.05],
    },
    'open siding': {
        group: 'cladding',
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
        group: 'cladding',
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
        group: 'cladding',
        french: 'panneau de façade',
        grain: 'mineral',
        colour: 0x565b60,
        roughness: 0.75,
        relief: 2,
        laying: laid(2400, 1200, 10, 'aligned'),
        edge: 'gap',
        tones: [0.97, 1.02],
    },
    'charred wood': {
        group: 'cladding',
        french: 'bois brûlé',
        grain: 'charred',
        colour: 0x2b2826,
        roughness: 0.7,
        relief: 5,
        laying: laid(3600, 140, 5, 'random'),
        edge: 'gap',
        tones: [0.75, 1.15],
    },
    'barn wood': {
        group: 'cladding',
        french: 'bois de grange',
        grain: 'knots',
        colour: 0x8d8377,
        roughness: 0.95,
        relief: 3,
        laying: laid(2400, 180, 5, 'random'),
        edge: 'gap',
        tones: [0.7, 1.12],
        isUneven: true,
    },
    log: {
        group: 'cladding',
        french: 'rondins',
        grain: 'wood',
        colour: 0xb07a48,
        roughness: 0.7,
        relief: 8,
        laying: laid(6000, 220, 0, 'random'),
        edge: 'wave',
    },
    wallpaper: { group: 'paint', french: 'papier peint', grain: 'stripes', colour: 0xd9d3c4, roughness: 0.9 },

    // Roofs.
    'asphalt shingle': {
        group: 'roofs',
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
        group: 'roofs',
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
        group: 'roofs',
        french: 'membrane de toit',
        grain: 'mineral',
        colour: 0xe4e4e0,
        roughness: 0.95,
        relief: 0.6,
        laying: laid(8000, 1000, 5, 'random'),
        tones: [0.97, 1],
    },

    // Metal.
    metal: { group: 'metal', french: 'métal', grain: 'plain', colour: 0x7c8388, roughness: 0.45, metalness: 0.35 },
    'brushed metal': {
        group: 'metal',
        french: 'métal brossé',
        grain: 'brushed',
        colour: 0xc4c8cb,
        roughness: 0.35,
        metalness: 0.45,
        relief: 0.3,
    },
    'metal panel': {
        group: 'metal',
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
        group: 'metal',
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
        group: 'metal',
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
        group: 'metal',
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
        group: 'metal',
        french: 'tôle perforée',
        grain: 'holes',
        colour: 0x9ba1a5,
        roughness: 0.45,
        metalness: 0.35,
        relief: 2,
    },
    'checker plate': {
        group: 'metal',
        french: 'tôle larmée',
        grain: 'studs',
        colour: 0x9ba1a5,
        roughness: 0.4,
        metalness: 0.4,
        relief: 3,
    },
    grating: {
        group: 'metal',
        french: 'caillebotis',
        grain: 'bars',
        colour: 0x8f9599,
        roughness: 0.5,
        metalness: 0.35,
        relief: 5,
    },
    chrome: {
        group: 'metal',
        french: 'chrome',
        grain: 'plain',
        colour: 0xdfe3e6,
        roughness: 0.06,
        metalness: 1,
        isMirror: true,
    },
    'hammered metal': {
        group: 'metal',
        french: 'métal martelé',
        grain: 'hammered',
        colour: 0x8b7f70,
        roughness: 0.35,
        metalness: 0.6,
        relief: 3,
    },
    'weathering steel': {
        group: 'metal',
        french: 'acier corten',
        grain: 'rust',
        colour: 0x8a4a2b,
        roughness: 0.95,
        relief: 1.5,
        laying: laid(2400, 1200, 6, 'aligned'),
        tones: [0.92, 1.05],
    },
    'hot-rolled steel': {
        group: 'metal',
        french: 'acier laminé à chaud',
        grain: 'patina',
        colour: 0x3c4046,
        roughness: 0.5,
        metalness: 0.4,
        relief: 0.4,
    },
    'patinated copper': {
        group: 'metal',
        french: 'cuivre patiné',
        grain: 'patina',
        colour: 0x6fa08e,
        roughness: 0.8,
        metalness: 0.1,
        relief: 1,
        laying: laid(1200, 500, 8, 'half'),
        edge: 'seam',
        tones: [0.9, 1.05],
    },
    'wire mesh': {
        group: 'metal',
        french: 'maille métallique',
        grain: 'mesh',
        colour: 0x9ba1a5,
        roughness: 0.45,
        metalness: 0.4,
        relief: 4,
    },

    // Wood.
    wood: { group: 'wood', french: 'bois', grain: 'wood', colour: 0xb98a5a, roughness: 0.55, relief: 0.4 },
    'laminated wood': {
        group: 'wood',
        french: 'bois lamellé',
        grain: 'wood',
        colour: 0xdcb37a,
        roughness: 0.6,
        relief: 0.6,
        laying: laid(2400, 38, 1, 'random'),
        tones: [0.92, 1.03],
    },
    plywood: {
        group: 'wood',
        french: 'contreplaqué',
        grain: 'wood',
        colour: 0xd2ab6c,
        roughness: 0.7,
        relief: 0.6,
        laying: laid(2440, 1220, 3, 'half'),
        tones: [0.93, 1.03],
    },
    'strand board': {
        group: 'wood',
        french: 'panneau de copeaux',
        grain: 'flakes',
        colour: 0xc99f63,
        roughness: 0.8,
        relief: 0.8,
        laying: laid(2440, 1220, 3, 'half'),
        tones: [0.96, 1.02],
    },
    slats: {
        group: 'wood',
        french: 'lattes',
        grain: 'wood',
        colour: 0xb98a5a,
        roughness: 0.6,
        relief: 6,
        laying: upright(2400, 50, 15),
        edge: 'gap',
        tones: [0.9, 1.04],
    },
    'figured wood': {
        group: 'wood',
        french: 'bois veiné',
        grain: 'cathedral',
        colour: 0xb98a5a,
        roughness: 0.5,
        relief: 0.4,
    },
    'knotty wood': {
        group: 'wood',
        french: 'bois noueux',
        grain: 'knots',
        colour: 0xd2a96e,
        roughness: 0.6,
        relief: 0.6,
        laying: laid(2400, 140, 2, 'random'),
        tones: [0.9, 1.05],
    },
    veneer: {
        group: 'wood',
        french: 'placage',
        grain: 'cathedral',
        colour: 0xa87647,
        roughness: 0.35,
        laying: laid(2400, 450, 0.5, 'aligned'),
        tones: [0.94, 1.04],
    },
    'burl veneer': {
        group: 'wood',
        french: 'placage de loupe',
        grain: 'burl',
        colour: 0x8f5d36,
        roughness: 0.25,
        laying: laid(1200, 450, 0.5, 'aligned'),
        tones: [0.94, 1.04],
    },
    'end-grain wood': {
        group: 'wood',
        french: 'bois de bout',
        grain: 'rings',
        colour: 0xc08e57,
        roughness: 0.5,
        relief: 0.6,
        laying: laid(100, 60, 1, 'half'),
        tones: [0.78, 1.06],
    },
    bamboo: {
        group: 'wood',
        french: 'bambou',
        grain: 'bamboo',
        colour: 0xd3b06e,
        roughness: 0.4,
        relief: 0.6,
        laying: laid(1800, 96, 1, 'random'),
        tones: [0.92, 1.04],
    },
    cork: {
        group: 'wood',
        french: 'liège',
        grain: 'cork',
        colour: 0xb98a58,
        roughness: 0.85,
        relief: 1,
        laying: laid(300, 300, 1, 'aligned'),
        tones: [0.92, 1.04],
    },
    fibreboard: { group: 'wood', french: 'panneau de fibres', grain: 'mineral', colour: 0xb59468, roughness: 0.85 },
    melamine: { group: 'wood', french: 'mélamine', grain: 'plain', colour: 0xefede8, roughness: 0.4 },
    laminate: { group: 'wood', french: 'stratifié', grain: 'wood', colour: 0xb98a5a, roughness: 0.35 },

    // Floors and tiles.
    'strip flooring': {
        group: 'floors',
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
        group: 'floors',
        french: 'bâtons rompus',
        grain: 'wood',
        colour: 0xc79a63,
        roughness: 0.4,
        relief: 0.6,
        laying: laid(420, 70, 1, 'herringbone'),
        tones: [0.82, 1.05],
    },
    tile: {
        group: 'tiles',
        french: 'céramique',
        grain: 'slab',
        colour: 0xcfccc5,
        roughness: 0.3,
        relief: 1.5,
        laying: laid(600, 300, 3, 'half', grout),
        tones: [0.95, 1.02],
    },
    'wall tile': {
        group: 'tiles',
        french: 'faïence',
        grain: 'plain',
        colour: 0xf4f3ef,
        roughness: 0.15,
        relief: 2,
        laying: laid(152, 76, 2, 'half', grout),
        tones: [0.96, 1.01],
    },
    mosaic: {
        group: 'tiles',
        french: 'mosaïque',
        grain: 'plain',
        colour: 0xdfe3e3,
        roughness: 0.25,
        relief: 1.5,
        laying: laid(25, 25, 2, 'aligned', grout),
        tones: [0.82, 1.03],
    },
    terrazzo: { group: 'tiles', french: 'terrazzo', grain: 'chips', colour: 0xd6d1c6, roughness: 0.25 },
    linoleum: { group: 'floors', french: 'linoléum', grain: 'mineral', colour: 0x9aa79f, roughness: 0.6 },
    rubber: { group: 'floors', french: 'caoutchouc', grain: 'chips', colour: 0x45474a, roughness: 0.95 },
    carpet: { group: 'floors', french: 'moquette', grain: 'pile', colour: 0x8c8f94, roughness: 1, relief: 1 },
    'carpet tile': {
        group: 'floors',
        french: 'moquette en carreaux',
        grain: 'pile',
        colour: 0x6f7a80,
        roughness: 1,
        relief: 1,
        laying: laid(500, 500, 1, 'aligned'),
        tones: [0.9, 1.04],
    },
    'acoustic tile': {
        group: 'floors',
        french: 'tuile acoustique',
        grain: 'mineral',
        colour: 0xf0efea,
        roughness: 0.95,
        relief: 1,
        laying: laid(1220, 610, 15, 'aligned', 0xdfdfdb),
        tones: [0.98, 1],
    },
    'plank flooring': {
        group: 'floors',
        french: 'parquet large',
        grain: 'cathedral',
        colour: 0xb98d5b,
        roughness: 0.4,
        relief: 0.8,
        laying: laid(2100, 190, 1.5, 'random'),
        tones: [0.84, 1.06],
        isUneven: true,
    },
    'chevron flooring': {
        group: 'floors',
        french: 'parquet en chevrons',
        grain: 'wood',
        colour: 0xc79a63,
        roughness: 0.4,
        relief: 0.6,
        laying: laid(600, 90, 1, 'chevron'),
        tones: [0.82, 1.05],
    },
    'mosaic parquet': {
        group: 'floors',
        french: 'parquet mosaïque',
        grain: 'wood',
        colour: 0xc79a63,
        roughness: 0.4,
        relief: 0.6,
        laying: laid(120, 24, 0.6, 'basket'),
        tones: [0.8, 1.06],
    },
    'vinyl plank': {
        group: 'floors',
        french: 'lames de vinyle',
        grain: 'cathedral',
        colour: 0xa98c6b,
        roughness: 0.5,
        relief: 0.4,
        laying: laid(1220, 180, 0.8, 'random'),
        tones: [0.88, 1.04],
    },
    vinyl: { group: 'floors', french: 'vinyle', grain: 'sand', colour: 0xbdb8ad, roughness: 0.45 },
    epoxy: { group: 'floors', french: 'époxy', grain: 'plain', colour: 0xa5aaac, roughness: 0.12 },
    'small tile': {
        group: 'tiles',
        french: 'petite céramique',
        grain: 'plain',
        colour: 0xeceae4,
        roughness: 0.25,
        relief: 1.5,
        laying: laid(100, 100, 2, 'aligned', grout),
        tones: [0.96, 1.01],
    },
    'square tile': {
        group: 'tiles',
        french: 'céramique carrée',
        grain: 'slab',
        colour: 0xd5d1c8,
        roughness: 0.35,
        relief: 1.5,
        laying: laid(300, 300, 3, 'aligned', grout),
        tones: [0.95, 1.02],
    },
    'large tile': {
        group: 'tiles',
        french: 'grande céramique',
        grain: 'slab',
        colour: 0xc5c1b8,
        roughness: 0.35,
        relief: 1,
        laying: laid(1200, 600, 3, 'aligned', grout),
        tones: [0.97, 1.01],
    },
    'porcelain slab': {
        group: 'tiles',
        french: 'dalle de porcelaine',
        grain: 'veined',
        colour: 0xebe8e2,
        roughness: 0.15,
        laying: laid(3000, 1500, 2, 'aligned'),
    },
    'long tile': {
        group: 'tiles',
        french: 'céramique allongée',
        grain: 'plain',
        colour: 0xe4e0d6,
        roughness: 0.18,
        relief: 2,
        laying: laid(300, 60, 2, 'half', grout),
        tones: [0.9, 1.03],
    },
    'wood-look tile': {
        group: 'tiles',
        french: 'céramique imitation bois',
        grain: 'cathedral',
        colour: 0xa98a68,
        roughness: 0.5,
        relief: 1,
        laying: laid(1200, 200, 2, 'third', 0x8d7f70),
        tones: [0.86, 1.05],
    },
    'marble-look tile': {
        group: 'tiles',
        french: 'céramique imitation marbre',
        grain: 'veined',
        colour: 0xebe8e3,
        roughness: 0.15,
        relief: 1,
        laying: laid(600, 600, 2, 'aligned', grout),
    },
    'concrete-look tile': {
        group: 'tiles',
        french: 'céramique imitation béton',
        grain: 'velvet',
        colour: 0xa9a6a0,
        roughness: 0.55,
        relief: 1,
        laying: laid(800, 800, 3, 'aligned', 0x8f8c86),
        tones: [0.95, 1.03],
    },
    'terracotta tile': {
        group: 'tiles',
        french: 'terre cuite',
        grain: 'mineral',
        colour: 0xb5633f,
        roughness: 0.8,
        relief: 2,
        laying: laid(300, 300, 8, 'aligned', 0xb7a48e),
        tones: [0.8, 1.1],
    },
    'cement tile': {
        group: 'tiles',
        french: 'carreau de ciment',
        grain: 'mineral',
        colour: 0xe6e1d6,
        roughness: 0.7,
        relief: 1,
        laying: { ...laid(200, 200, 1.5, 'aligned', grout), otherColour: 0x4d5a63 },
        tones: [0.96, 1.02],
    },
    'handmade tile': {
        group: 'tiles',
        french: 'zellige',
        grain: 'ripples',
        colour: 0x6f9a94,
        roughness: 0.1,
        relief: 2.5,
        laying: laid(100, 100, 1.5, 'aligned', grout),
        tones: [0.7, 1.15],
    },
    'hexagon tile': {
        group: 'tiles',
        french: 'céramique hexagonale',
        grain: 'slab',
        colour: 0xd9d5cc,
        roughness: 0.35,
        relief: 1.5,
        laying: laid(200, 200, 3, 'hexagon', grout),
        tones: [0.9, 1.03],
    },
    'fish scale tile': {
        group: 'tiles',
        french: 'céramique en écailles',
        grain: 'plain',
        colour: 0x4f8f94,
        roughness: 0.12,
        relief: 2.5,
        laying: laid(130, 130, 3, 'scale', grout),
        tones: [0.76, 1.1],
    },
    'fine mosaic': {
        group: 'tiles',
        french: 'mosaïque fine',
        grain: 'plain',
        colour: 0xcfd8d8,
        roughness: 0.2,
        relief: 1.5,
        laying: laid(12, 12, 1.2, 'aligned', grout),
        tones: [0.72, 1.06],
    },
    'hexagon mosaic': {
        group: 'tiles',
        french: 'mosaïque hexagonale',
        grain: 'plain',
        colour: 0xeeece6,
        roughness: 0.25,
        relief: 1.5,
        laying: laid(25, 25, 2, 'hexagon', grout),
        tones: [0.93, 1.02],
    },
    'penny mosaic': {
        group: 'tiles',
        french: 'mosaïque ronde',
        grain: 'plain',
        colour: 0xeeece6,
        roughness: 0.2,
        relief: 1.5,
        laying: laid(20, 20, 2, 'round', grout),
        tones: [0.9, 1.02],
    },
    'glass mosaic': {
        group: 'tiles',
        french: 'mosaïque de verre',
        grain: 'plain',
        colour: 0x4f9fb0,
        roughness: 0.06,
        relief: 1.5,
        laying: laid(20, 20, 1.5, 'aligned', 0xdfe3e1),
        tones: [0.55, 1.3],
    },
    'stone mosaic': {
        group: 'tiles',
        french: 'mosaïque de pierre',
        grain: 'slab',
        colour: 0xbfb19a,
        roughness: 0.85,
        relief: 2,
        laying: laid(50, 50, 4, 'half', 0xa3998a),
        tones: [0.7, 1.12],
    },
    'basket weave mosaic': {
        group: 'tiles',
        french: 'mosaïque en panier',
        grain: 'slab',
        colour: 0xe6e2da,
        roughness: 0.35,
        relief: 1.5,
        laying: laid(50, 25, 2, 'basket', grout),
        tones: [0.86, 1.03],
    },
    'herringbone mosaic': {
        group: 'tiles',
        french: 'mosaïque en bâtons rompus',
        grain: 'slab',
        colour: 0xdcd8cf,
        roughness: 0.35,
        relief: 1.5,
        laying: laid(75, 25, 2, 'herringbone', grout),
        tones: [0.86, 1.03],
    },

    // Decks.
    boards: {
        group: 'floors',
        french: 'planches',
        grain: 'wood',
        colour: 0xb08457,
        roughness: 0.7,
        relief: 2,
        laying: laid(4800, 119, 5, 'random'),
        edge: 'gap',
        tones: [0.86, 1.05],
    },
    fibreglass: {
        group: 'floors',
        french: 'fibre de verre',
        grain: 'fibre',
        colour: 0xa9adac,
        roughness: 0.55,
        relief: 0.8,
    },
    ribbed: {
        group: 'floors',
        french: 'strié',
        grain: 'plain',
        colour: 0xb4b9bc,
        roughness: 0.4,
        metalness: 0.35,
        relief: 2,
        laying: laid(4800, 19, 3, 'aligned'),
    },

    // Glass, fabric and insulation.
    glass: { group: 'glass', french: 'verre', grain: 'plain', colour: 0xa9cfd6, roughness: 0.05, opacity: 0.2 },
    'frosted glass': {
        group: 'glass',
        french: 'verre dépoli',
        grain: 'plain',
        colour: 0xdbe7e8,
        roughness: 0.6,
        opacity: 0.75,
    },
    fabric: { group: 'fabric', french: 'tissu', grain: 'fabric', colour: 0x8c8f94, roughness: 1, relief: 1 },
    wool: { group: 'insulation', french: 'laine', grain: 'pile', colour: 0xeaa9b4, roughness: 1, relief: 3 },
    foam: { group: 'insulation', french: 'mousse', grain: 'mineral', colour: 0x8fb6d9, roughness: 0.9, relief: 0.4 },
    'extra-clear glass': {
        group: 'glass',
        french: 'verre extra-clair',
        grain: 'plain',
        colour: 0xe8f3f4,
        roughness: 0.03,
        opacity: 0.1,
    },
    'tinted glass': {
        group: 'glass',
        french: 'verre teinté',
        grain: 'plain',
        colour: 0x5b4a3c,
        roughness: 0.05,
        opacity: 0.6,
    },
    'half-mirrored glass': {
        group: 'glass',
        french: 'verre semi-réfléchissant',
        grain: 'plain',
        colour: 0x9fb4bf,
        roughness: 0.05,
        metalness: 0.9,
        opacity: 0.7,
        isMirror: true,
    },
    'mirrored glass': {
        group: 'glass',
        french: 'verre réfléchissant',
        grain: 'plain',
        colour: 0xa9bfca,
        roughness: 0.03,
        metalness: 1,
        isMirror: true,
    },
    mirror: {
        group: 'glass',
        french: 'miroir',
        grain: 'plain',
        colour: 0xf2f5f6,
        roughness: 0.02,
        metalness: 1,
        isMirror: true,
    },
    'fluted glass': {
        group: 'glass',
        french: 'verre cannelé',
        grain: 'flutes',
        colour: 0xcfe0e2,
        roughness: 0.15,
        relief: 5,
        opacity: 0.65,
    },
    'textured glass': {
        group: 'glass',
        french: 'verre texturé',
        grain: 'ripples',
        colour: 0xcfe0e2,
        roughness: 0.15,
        relief: 5,
        opacity: 0.6,
    },
    'wired glass': {
        group: 'glass',
        french: 'verre armé',
        grain: 'wires',
        colour: 0xbcd3d6,
        roughness: 0.1,
        opacity: 0.4,
    },
    'fritted glass': {
        group: 'glass',
        french: 'verre sérigraphié',
        grain: 'dots',
        colour: 0xe6eeee,
        roughness: 0.2,
        opacity: 0.6,
    },
    'opal glass': {
        group: 'glass',
        french: 'verre opalin',
        grain: 'plain',
        colour: 0xf3f4f1,
        roughness: 0.15,
        opacity: 0.93,
    },
    'lacquered glass': { group: 'glass', french: 'verre laqué', grain: 'plain', colour: 0xe9ecec, roughness: 0.04 },
    'solar glass': {
        group: 'glass',
        french: 'verre photovoltaïque',
        grain: 'cells',
        colour: 0x2b3f66,
        roughness: 0.08,
        metalness: 0.3,
    },
    acrylic: { group: 'glass', french: 'acrylique', grain: 'plain', colour: 0xeef3f4, roughness: 0.12, opacity: 0.3 },
    polycarbonate: {
        group: 'glass',
        french: 'polycarbonate',
        grain: 'flutes',
        colour: 0xdfe8e8,
        roughness: 0.35,
        relief: 2,
        opacity: 0.7,
    },
    cotton: { group: 'fabric', french: 'coton', grain: 'fabric', colour: 0xe2ddd0, roughness: 1, relief: 0.6 },
    linen: { group: 'fabric', french: 'lin', grain: 'linen', colour: 0xcbbfa6, roughness: 1, relief: 1 },
    canvas: { group: 'fabric', french: 'toile', grain: 'linen', colour: 0xb7ab93, roughness: 1, relief: 2 },
    denim: { group: 'fabric', french: 'denim', grain: 'twill', colour: 0x3f5673, roughness: 1, relief: 1 },
    tweed: { group: 'fabric', french: 'tweed', grain: 'tweed', colour: 0x7d7568, roughness: 1, relief: 1.5 },
    'herringbone wool': {
        group: 'fabric',
        french: 'laine à chevrons',
        grain: 'zigzag',
        colour: 0x77746f,
        roughness: 1,
        relief: 1,
    },
    'boiled wool': {
        group: 'fabric',
        french: 'laine bouillie',
        grain: 'pile',
        colour: 0x8b8279,
        roughness: 1,
        relief: 0.8,
    },
    felt: { group: 'fabric', french: 'feutre', grain: 'velvet', colour: 0x7f8580, roughness: 1, relief: 0.4 },
    velvet: { group: 'fabric', french: 'velours', grain: 'velvet', colour: 0x2f5d57, roughness: 0.55, relief: 0.3 },
    silk: { group: 'fabric', french: 'soie', grain: 'brushed', colour: 0xc9a9a0, roughness: 0.25 },
    bouclé: { group: 'fabric', french: 'bouclette', grain: 'loops', colour: 0xece6da, roughness: 1, relief: 4 },
    knit: { group: 'fabric', french: 'tricot', grain: 'knit', colour: 0xc9b9a3, roughness: 1, relief: 3 },
    leather: { group: 'fabric', french: 'cuir', grain: 'leather', colour: 0x8a5a3b, roughness: 0.45, relief: 1.2 },
    suede: { group: 'fabric', french: 'suède', grain: 'velvet', colour: 0x9b7a5c, roughness: 1, relief: 0.5 },
    'striped fabric': {
        group: 'fabric',
        french: 'tissu rayé',
        grain: 'stripes',
        colour: 0x6f8291,
        roughness: 1,
        relief: 0.5,
    },
    'plaid fabric': {
        group: 'fabric',
        french: 'tissu écossais',
        grain: 'plaid',
        colour: 0x8f4a43,
        roughness: 1,
        relief: 0.5,
    },
    'sheer fabric': {
        group: 'fabric',
        french: 'voilage',
        grain: 'fabric',
        colour: 0xf4f2ec,
        roughness: 1,
        opacity: 0.45,
    },
    fur: { group: 'fabric', french: 'fourrure', grain: 'fur', colour: 0xded5c6, roughness: 1, relief: 4 },
    sisal: { group: 'fabric', french: 'sisal', grain: 'linen', colour: 0xbfa77c, roughness: 1, relief: 4 },

    // The site.
    paving: { group: 'site', french: 'dallage', grain: 'paving', colour: 0xb7b2a8, roughness: 0.75, relief: 2 },
    paver: {
        group: 'site',
        french: 'pavé',
        grain: 'mineral',
        colour: 0xa39c92,
        roughness: 0.92,
        relief: 3,
        laying: laid(200, 100, 4, 'half'),
        tones: [0.78, 1.05],
    },
    asphalt: { group: 'site', french: 'asphalte', grain: 'sand', colour: 0x45474a, roughness: 1, relief: 1.5 },
    gravel: { group: 'site', french: 'gravier', grain: 'gravel', colour: 0x8d8a84, roughness: 1, relief: 4 },
    sand: { group: 'site', french: 'sable', grain: 'sand', colour: 0xd9c79c, roughness: 1, relief: 1 },
    soil: { group: 'site', french: 'terre', grain: 'rock', colour: 0x5d4736, roughness: 1, relief: 3 },
    mulch: { group: 'site', french: 'paillis', grain: 'flakes', colour: 0x6b4630, roughness: 1, relief: 4 },
    grass: { group: 'site', french: 'herbe', grain: 'grass', colour: 0x5f7f3f, roughness: 1, relief: 3 },
    water: {
        group: 'site',
        french: 'eau',
        grain: 'water',
        colour: 0x4f7f8c,
        roughness: 0.12,
        opacity: 0.86,
        relief: 3,
    },
    'stamped concrete': {
        group: 'site',
        french: 'béton estampé',
        grain: 'slab',
        colour: 0xa08f7d,
        roughness: 0.85,
        relief: 4,
        laying: laid(500, 300, 12, 'random'),
        tones: [0.78, 1.08],
        isUneven: true,
    },
    pebbles: { group: 'site', french: 'galets', grain: 'pebbles', colour: 0x9a958b, roughness: 0.8, relief: 7 },
    'grass paver': {
        group: 'site',
        french: 'pavé gazonné',
        grain: 'leaves',
        colour: 0x6f8a4c,
        roughness: 1,
        relief: 4,
        laying: laid(100, 100, 30, 'aligned', 0xaaa59b),
    },
    'composite boards': {
        group: 'site',
        french: 'planche composite',
        grain: 'brushed',
        colour: 0x7c6a5a,
        roughness: 0.8,
        relief: 2,
        laying: laid(4800, 145, 5, 'random'),
        edge: 'gap',
        tones: [0.94, 1.03],
    },
    'living wall': { group: 'site', french: 'mur végétal', grain: 'leaves', colour: 0x4f7a3a, roughness: 1, relief: 8 },
    snow: { group: 'site', french: 'neige', grain: 'velvet', colour: 0xf7f9fb, roughness: 0.9, relief: 1 },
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

/** What a material says of the way it is laid; the rest is that of its look. */
export interface AskedLaying extends Partial<Omit<Laying, 'length'>> {
    length?: number
}

/**
 * How a material is laid: the usual way, but for what the project says.
 *
 * @param usual - The usual way of the material, when it has pieces.
 * @param asked - What the project says.
 */
export function layingOf(usual: Laying | undefined, asked: AskedLaying): Laying | undefined {
    if (Object.values(asked).every((value) => value === undefined)) {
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
        otherColour: asked.otherColour ?? base.otherColour,
    }
}

/** What is done to a surface once it is made. */
interface Finishing {
    /** Its name in French. */
    french: string
    roughness: number
    /** How much of the grain still shows, where 1 is all of it. */
    grain?: number
    /** How much of the relief is left. */
    relief?: number
    /** How dark it makes the colour, where 1 changes nothing. */
    tone?: number
}

/** The finishes, by their names in English. */
export const finishes = {
    raw: { french: 'brut', roughness: 1, grain: 1.2, relief: 1.4 },
    matte: { french: 'mat', roughness: 0.92 },
    satin: { french: 'satiné', roughness: 0.42 },
    glossy: { french: 'lustré', roughness: 0.1, relief: 0.7 },
    polished: { french: 'poli', roughness: 0.14, relief: 0.4 },
    oiled: { french: 'huilé', roughness: 0.5, grain: 1.3, tone: 0.9 },
    stained: { french: 'teint', roughness: 0.65, grain: 1.7, tone: 0.86 },
    varnished: { french: 'verni', roughness: 0.18, grain: 1.2, tone: 0.95, relief: 0.6 },
    painted: { french: 'peint', roughness: 0.5, grain: 0.18, relief: 0.8 },
    lacquered: { french: 'laqué', roughness: 0.06, grain: 0, relief: 0.4 },
    weathered: { french: 'vieilli', roughness: 1, grain: 1.8, relief: 1.6, tone: 0.95 },
} satisfies Record<string, Finishing>

/** The name of a finish, in English. */
export type Finish = keyof typeof finishes

/** The finishes, in French then in English. */
export const finishNames = Object.entries(finishes).map(([english, { french }]) => [french, english] as const)

/**
 * What a finish is.
 *
 * @param finish - Its name in English.
 */
export function finishingOf(finish: Finish): Finishing {
    return finishes[finish]
}

/**
 * The finish of a name in either language, or undefined when the language has none of that name.
 *
 * @param name - The name.
 */
export function finishNamed(name: string): Finish | undefined {
    return finishNames.find((names) => names.includes(name))?.[1] as Finish | undefined
}
