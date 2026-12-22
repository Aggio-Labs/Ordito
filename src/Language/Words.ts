// Language/Words.ts - the words of Voice Building Modeling, each in French with its twin in English,
// from which a text is written again in one language or the other
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { finishNames } from './Catalogue.ts'
import { colourNames } from './Colours.ts'
import { library } from './Library.ts'

/** A language a project is written in. */
export type Language = 'fr' | 'en'

/** A word or a phrase of the language, in French then in English. */
type Pair = readonly [french: string, english: string]

/** How the joints of a material fall. */
export const layingNames: Pair[] = [
    ['joints alignés', 'aligned joints'],
    ['joints décalés', 'staggered joints'],
    ['joints au tiers', 'joints at a third'],
    ['joints au hasard', 'random joints'],
    ['en bâtons rompus', 'in herringbone'],
    ['en chevrons', 'in chevrons'],
    ['en panier', 'in basket weave'],
    ['en hexagones', 'in hexagons'],
    ['en pastilles', 'in rounds'],
    ['en écailles', 'in scales'],
]

/** The way the courses of a material run. */
export const directionNames: Pair[] = [
    ['vertical', 'vertical'],
    ['horizontal', 'horizontal'],
]

/**
 * The words that mean one thing wherever they are. Of the masculine and the feminine, the masculine
 * is here; Format.ts makes it agree.
 */
const everywhere: Pair[] = [
    // The project, the grids, the levels and the materials.
    ['projet', 'project'],
    ['en français', 'in English'],
    ['bâtiment', 'building'],
    // The site: where the project is, and its climate.
    ['site', 'site'],
    ['en ville', 'in the city'],
    ['en banlieue', 'in the suburbs'],
    ['en campagne', 'in the country'],
    ['en forêt', 'in the forest'],
    ['en montagne', 'in the mountains'],
    ["au bord de l'eau", 'by the water'],
    ['dans le désert', 'in the desert'],
    ['dans un parc industriel', 'in an industrial park'],
    ['adresse', 'address'],
    ['ville', 'town'],
    ['région', 'region'],
    ['code postal', 'postal code'],
    ['pays', 'country'],
    ['position:', 'position:'],
    ['latitude', 'latitude'],
    ['longitude', 'longitude'],
    ['élévation', 'elevation'],
    ['orientation:', 'orientation:'],
    ['vrai nord à', 'true north at'],
    ["degrés vers l'", 'degrees to the'],
    ['climat', 'climate'],
    ['températures:', 'temperatures:'],
    ['moyenne', 'mean'],
    ['janvier', 'January'],
    ['février', 'February'],
    ['mars', 'March'],
    ['avril', 'April'],
    ['mai', 'May'],
    ['juin', 'June'],
    ['juillet', 'July'],
    ['août', 'August'],
    ['septembre', 'September'],
    ['octobre', 'October'],
    ['novembre', 'November'],
    ['décembre', 'December'],
    ['précipitations:', 'precipitation:'],
    ['mm par an', 'mm a year'],
    ['neige', 'snow'],
    ['cm par an', 'cm a year'],
    ['vents:', 'winds:'],
    ['surtout', 'mostly'],
    ['du nord', 'from the north'],
    ['du nord-est', 'from the north-east'],
    ["de l'est", 'from the east'],
    ['du sud-est', 'from the south-east'],
    ['du sud', 'from the south'],
    ['du sud-ouest', 'from the south-west'],
    ["de l'ouest", 'from the west'],
    ['du nord-ouest', 'from the north-west'],
    ['données de calcul', 'design data'],
    ['chauffage:', 'heating:'],
    ['degrés-jours', 'degree-days'],
    ['climatisation:', 'cooling:'],
    ['bulbe humide', 'wet bulb'],
    ['charges:', 'loads:'],
    ['pluie', 'rain'],
    ['vent', 'wind'],
    ['grilles', 'grids'],
    ['niveaux', 'levels'],
    ['matériaux', 'materials'],
    ['aspect', 'look'],
    ['couleur', 'colour'],
    ['clair', 'light'],
    ['foncé', 'dark'],
    // How a material is laid.
    ['joint', 'joint'],
    ...layingNames,
    ['damier', 'chequered'],
    ...directionNames,
    // The kinds.
    ['type', 'type'],
    ['mur', 'wall'],
    ['porte', 'door'],
    ['fenêtre', 'window'],
    ['toit', 'roof'],
    ['vitrage', 'glazing'],
    ['dalle', 'slab'],
    ['trémie', 'void'],
    ['versant', 'slope'],
    ['parapet', 'parapet'],
    ['poteau', 'column'],
    ['poutre', 'beam'],
    ['escalier', 'stair'],
    ['meuble', 'furniture'],
    ['massif', 'mass'],
    ['terrain', 'terrain'],
    ["chute d'eau", 'waterfall'],
    ['arbre', 'tree'],
    ['boisé', 'woods'],
    ['semelle', 'footing'],
    ['lisse', 'plate'],
    ['solin', 'flashing'],
    ['ancrage', 'anchor'],
    ['tuyau', 'pipe'],
    ['conduit', 'duct'],
    ['câble', 'cable'],
    ['appareil', 'device'],
    ['bordure', 'curb'],
    ['marquage', 'marking'],
    ['note', 'note'],
    // The layers.
    ['couches', 'layers'],
    ["de l'extérieur vers l'intérieur", 'from the outside in'],
    ['de haut en bas', 'from the top down'],
    ['revêtement', 'cladding'],
    ['support', 'sheathing'],
    ['structure', 'structure'],
    ['isolation', 'insulation'],
    ['membrane', 'membrane'],
    ['finition', 'finish'],
    ['montants', 'studs'],
    ['solives', 'joists'],
    ['solive de rive', 'rim joist'],
    ['fermes', 'trusses'],
    ['chevrons', 'rafters'],
    ['fourrures', 'furring'],
    ['entre les montants', 'between the studs'],
    ['entre les solives', 'between the joists'],
    ['entre les chevrons', 'between the rafters'],
    // The shape.
    ['géométrie:', 'geometry:'],
    ['matériau:', 'material:'],
    ['rond', 'round'],
    ['largeur', 'width'],
    ['bord arrondi', 'rounded edge'],
    ['divisée en', 'divided in'],
    ['module', 'module'],
    ['cadre', 'frame'],
    ['talon', 'heel'],
    ['limons', 'stringers'],
    ['limons crantés', 'cut stringers'],
    ['garde-corps', 'guard'],
    ['embrasure', 'lining'],
    ['coulissante', 'sliding'],
    ['seuil', 'threshold'],
    ['suspendu', 'hanging'],
    ['allège', 'sill'],
    ['linteau', 'lintel'],
    ['montants doublés', 'doubled studs'],
    ['pente', 'pitch'],
    ['débord', 'overhang'],
    ['épaisseur', 'thickness'],
    ['forme', 'shape'],
    ['table', 'table'],
    ['bureau', 'desk'],
    ['chaise', 'chair'],
    ['tabouret', 'stool'],
    ['fauteuil', 'armchair'],
    ['banquette', 'bench'],
    ['lit', 'bed'],
    ['étagère', 'shelf'],
    ['armoire', 'cabinet'],
    ['comptoir', 'counter'],
    ['lampe', 'lamp'],
    ['tapis', 'rug'],
    ['sphère', 'sphere'],
    ['boîte', 'box'],
    ['cylindre', 'cylinder'],
    ['baignoire', 'bathtub'],
    ['toilette', 'toilet'],
    ['lavabo', 'sink'],
    ['lampadaire', 'street light'],
    ["borne d'incendie", 'fire hydrant'],
    ['regard', 'manhole'],
    ['puisard', 'catch basin'],
    ['poteau électrique', 'utility pole'],
    ['panneau', 'sign'],
    ["panneau d'arrêt", 'stop sign'],
    ['panneau réservé', 'reserved parking sign'],
    ["panneau d'interdiction", 'no parking sign'],
    ["grille d'arbre", 'tree grate'],
    ['banc', 'park bench'],
    ['support à vélos', 'bike rack'],
    // The properties.
    ['propriétés:', 'properties:'],
    ['résistance au feu', 'fire rating'],
    ['transmission thermique', 'thermal transmittance'],
    ['extérieur', 'exterior'],
    ['intérieur', 'interior'],
    ['porteur', 'load-bearing'],
    // What is placed.
    ['en', 'of'],
    ['et', 'and'],
    ['de', 'from'],
    ['aux', 'every'],
    ["face extérieure sur l'axe", 'exterior face on the axis'],
    ["face intérieure sur l'axe", 'interior face on the axis'],
    ["centré sur l'axe", 'centred on the axis'],
    ["structure sur l'axe", 'structure on the axis'],
    ["jusqu'au", 'up to'],
    ['hauteur', 'height'],
    ['sous', 'under'],
    ['centrée à', 'centred at'],
    ['à deux versants', 'with two slopes'],
    ['faîte', 'ridge'],
    ['pignons en', 'gables of'],
    ['solives de', 'joists from'],
    ['fourrures de', 'furring from'],
    ['vers le', 'down to the'],
    ['pied à', 'foot at'],
    ['le long de', 'along'],
    ['base', 'base'],
    ['base sur', 'base on'],
    ['dessus à', 'top at'],
    ['tourné', 'turned'],
    ['marches', 'steps'],
    ['main courante', 'handrail'],
    ['des deux côtés', 'on both sides'],
    ['à gauche', 'on the left'],
    ['à droite', 'on the right'],
    ['arbres', 'trees'],
    ['feuillu', 'broadleaf'],
    ['conifère', 'conifer'],
    ['arbuste', 'shrub'],
    ['par', 'through'],
    ['décalé', 'offset'],
    ['est', 'east'],
    ['ouest', 'west'],
    ['nord', 'north'],
    ['sud', 'south'],
    ['haut', 'up'],
    ['classe IFC', 'IFC class'],
]

/** The words that mean one thing or another by the rule of the grammar they are in. */
const byRule: Record<string, Pair[]> = {
    look: library.map(({ french, english }) => [french, english]),
    finish: [...finishNames],
    object_kind: [
        ['rocher', 'rock'],
        ["plan d'eau", 'water'],
    ],
    grid: [['à', 'at']],
    level: [['à', 'at']],
    place: [['à', 'at']],
    path: [['à', 'to']],
    joists: [['à', 'to']],
    roof: [
        ['à', 'to'],
        ['sur', 'over'],
    ],
    outline: [['contour', 'outline']],
    contour: [
        ['courbe', 'contour'],
        ['à', 'at'],
    ],
    placement: [['au', 'on']],
    colour: colourNames.map(([french, english]) => [french, english]),
}

/** The other ways the grammar takes to write some words, and the one of the lists above. */
const variants: Record<string, string> = {
    'centered on the axis': 'centred on the axis',
    'centered at': 'centred at',
    'centré à': 'centrée à',
    "centrée sur l'axe": "centré sur l'axe",
    "jusqu'à": "jusqu'au",
    "vers l'": 'vers le',
    extérieure: 'extérieur',
    intérieure: 'intérieur',
    porteuse: 'porteur',
    gray: 'grey',
    aluminum: 'aluminium',
}

/** The kinds that are feminine in French. */
const feminine = new Set([
    'porte',
    'fenêtre',
    'dalle',
    'poutre',
    'semelle',
    'lisse',
    'bordure',
    'trémie',
    "chute d'eau",
])

/** The number of words of the longest phrase. */
export const longestPhrase = 5

/**
 * Gives a word or a phrase in a language, whichever of the two it is written in; undefined when the
 * language does not have it.
 *
 * @param phrase - The words as they are written, parted by one space, with straight apostrophes.
 * @param rule - The rule of the grammar they are in.
 * @param language - The language to give them in.
 */
export function wordIn(phrase: string, rule: string, language: Language): string | undefined {
    const known = rule === 'placement' && phrase === 'à' ? 'au' : (variants[phrase] ?? phrase)
    const isKnown = (pair: Pair): boolean => pair.includes(known)
    const pair = byRule[rule]?.find(isKnown) ?? everywhere.find(isKnown)
    return pair?.[language === 'fr' ? 0 : 1]
}

/**
 * Whether a kind of object is feminine in French, so that what is said of it agrees.
 *
 * @param kind - The kind, in either language.
 */
export function isFeminine(kind: string): boolean {
    return feminine.has(wordIn(kind, 'object_kind', 'fr') ?? kind)
}
