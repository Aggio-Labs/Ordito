// Text.ts - the words Ordito shows, in French and in English
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { ObjectKind, ProblemCode, Wall } from './Language/Model'
import type { Facet, ItemKind } from './Visibility'

/** How the sticks are laid out: both, or only the one that moves, on a side. */
export type StickMethod = 'both' | 'left' | 'right'

/** The words of the panel that shows the data of an element. */
interface DetailWords {
    title: string
    close: string
    wall: string
    door: string
    window: string
    roof: string
    /** The kinds of the other objects. */
    kinds: Record<ObjectKind, string>
    type: string
    level: string
    length: string
    height: string
    width: string
    thickness: string
    path: string
    axis: string
    justify: Record<Wall['justify'], string>
    inWall: string
    sill: string
    pitch: string
    overhang: string
    ridge: string
    layers: string
    hide: string
    hideElement: string
    show: string
    /** The box that hides a layer in every element of a type. */
    everywhere: (type: string) => string
    properties: string
    material: string
    description: string
    mark: string
    place: string
    size: string
    top: string
    steps: string
    trees: string
    identifier: string
    showInText: string
    yes: string
    no: string
    /** The classes of IFC a model holds most, by their name; another one is shown by its name. */
    classes: Record<string, string>
}

/** The words of the window of what is visible. */
interface VisibilityWords {
    title: string
    hint: string
    showAll: string
    showAllHint: string
    all: string
    facets: Record<Facet, string>
    kinds: Record<ItemKind, string>
}

/** The words of the interface, one entry per thing shown. */
interface Words {
    open: string
    openHint: string
    empty: string
    emptyHint: string
    loading: string
    converting: (percent: number) => string
    loaded: (name: string) => string
    notIfc: string
    failed: (reason: string) => string
    fit: string
    text: string
    textHint: string
    example: string
    exampleHint: string
    smallHouse: string
    fallingwater: string
    levels: string
    levelsAll: string
    levelsHint: string
    save: string
    saveHint: string
    notProject: string
    projectOpen: (name: string) => string
    projectFine: (walls: number, openings: number, objects: number) => string
    projectProblems: (count: number) => string
    grammarFailed: (reason: string) => string
    cut: string
    cutHint: string
    cutRadius: string
    cutStarted: string
    visibility: VisibilityWords
    walk: string
    walkHint: string
    walkPreparing: string
    ghost: string
    ghostHint: string
    ghostOn: string
    ghostOff: string
    walkStartedTouch: (method: string) => string
    stickMethod: string
    stickMethods: Record<StickMethod, string>
    walkStartedKeys: string
    details: DetailWords
    /** The sentence of a problem found by the check, with the line it is on (from 1). */
    problem: (code: ProblemCode, words: string[], line: number) => string
}

/** The parts an object may miss, in French. */
const partsFrench: Record<string, string> = {
    outline: 'son contour',
    along: 'son tracé (le long de)',
    path: 'son départ et son arrivée (de, à)',
    place: 'sa place (à)',
    top: "sa hauteur, ou jusqu'où il monte",
    steps: 'son nombre de marches',
    size: 'ses dimensions',
    type: 'son type ou son matériau (en)',
}

/** The parts an object may miss, in English. */
const partsEnglish: Record<string, string> = {
    outline: 'its outline',
    along: 'its path (along)',
    path: 'its start and end (from, to)',
    place: 'its place (at)',
    top: 'its height, or how far up it goes',
    steps: 'its number of steps',
    size: 'its size',
    type: 'its type or material (of)',
}

const french: Words = {
    open: 'Ouvrir',
    openHint: 'Ouvrir un projet .vbm ou un modèle IFC de cet appareil',
    empty: 'Aucun modèle ouvert',
    emptyHint: 'Écrivez un projet à gauche, ou ouvrez un fichier .vbm ou IFC.',
    loading: 'Lecture du fichier…',
    converting: (percent) => `Préparation du modèle… ${percent} %`,
    loaded: (name) => `${name} ouvert`,
    notIfc: "Ce fichier n'est pas un IFC.",
    failed: (reason) => `Le modèle n'a pas pu être ouvert : ${reason}`,
    fit: 'Voir tout',
    text: 'Texte',
    textHint: 'Montrer ou cacher le texte du projet',
    example: 'Exemples',
    exampleHint: "Remplacer le texte par un projet d'exemple",
    smallHouse: 'Petite maison',
    fallingwater: 'Maison sur la cascade',
    levels: 'Étages',
    levelsAll: 'Tous les étages',
    levelsHint: "Couper la maison à un étage, pour voir les pièces d'en haut",
    save: 'Enregistrer',
    saveHint: 'Enregistrer le texte du projet dans un fichier .vbm',
    notProject: "Ce fichier n'est ni un projet .vbm ni un IFC.",
    projectOpen: (name) => `${name} ouvert`,
    projectFine: (walls, openings, objects) =>
        `${walls} mur${walls > 1 ? 's' : ''}, ${openings} ouverture${openings > 1 ? 's' : ''}, ` +
        `${objects} autre${objects > 1 ? 's' : ''} objet${objects > 1 ? 's' : ''}, aucun problème`,
    projectProblems: (count) => `${count} problème${count > 1 ? 's' : ''} dans le texte`,
    cut: 'Coupe',
    cutHint: 'Couper le modèle autour de la caméra, pour voir dans les murs',
    cutRadius: 'Portée',
    cutStarted: 'Coupe : approchez la caméra du modèle, ou augmentez la portée.',
    visibility: {
        title: 'Visibilité',
        hint: 'Choisir ce qui est visible',
        showAll: 'Tout montrer',
        showAllHint: 'Montrer de nouveau tout ce qui est caché',
        all: 'Tout',
        facets: {
            element: 'Éléments cachés un par un',
            layer: 'Couches cachées une par une',
            kind: 'Genres',
            level: 'Étages',
            role: 'Couches',
            type: 'Types et matériaux',
        },
        kinds: {
            wall: 'Mur',
            door: 'Porte',
            window: 'Fenêtre',
            roof: 'Toit',
            glazing: 'Vitrage',
            slab: 'Dalle',
            parapet: 'Parapet',
            column: 'Poteau',
            beam: 'Poutre',
            stair: 'Escalier',
            furniture: 'Meuble',
            mass: 'Massif',
            terrain: 'Terrain',
            water: "Plan d'eau",
            waterfall: "Chute d'eau",
            rock: 'Rocher',
            tree: 'Arbre',
            woods: 'Boisé',
        },
    },
    walk: 'Visite',
    walkHint: 'Visiter le modèle à pied',
    ghost: 'Traverser',
    ghostHint: 'Passer à travers les murs et les objets pendant la visite',
    ghostOn: 'Les murs et les objets ne vous arrêtent plus ; les planchers vous portent toujours.',
    ghostOff: 'Les murs et les objets vous arrêtent de nouveau.',
    walkPreparing: 'Préparation de la visite…',
    walkStartedTouch: (method) => `Visite. ${method}`,
    stickMethod: 'Essayer une autre disposition des manettes',
    stickMethods: {
        both: 'Deux manettes : la gauche déplace, la droite tourne la vue.',
        left: 'Une manette à gauche pour se déplacer, un doigt sur la vue pour regarder.',
        right: 'Une manette à droite pour se déplacer, un doigt sur la vue pour regarder.',
    },
    walkStartedKeys: 'Visite : WASD (ZQSD) ou les flèches pour marcher, Maj pour courir, glisser pour regarder.',
    details: {
        title: 'Données',
        close: 'Fermer',
        wall: 'Mur',
        door: 'Porte',
        window: 'Fenêtre',
        roof: 'Toit',
        kinds: {
            glazing: 'Vitrage',
            slab: 'Dalle',
            parapet: 'Parapet',
            column: 'Poteau',
            beam: 'Poutre',
            stair: 'Escalier',
            furniture: 'Meuble',
            mass: 'Massif',
            terrain: 'Terrain',
            water: "Plan d'eau",
            waterfall: "Chute d'eau",
            rock: 'Rocher',
            tree: 'Arbre',
            woods: 'Boisé',
        },
        type: 'Type',
        level: 'Niveau',
        length: 'Longueur',
        height: 'Hauteur',
        width: 'Largeur',
        thickness: 'Épaisseur',
        path: 'Tracé',
        axis: "Sur l'axe",
        justify: { exterior: 'face extérieure', interior: 'face intérieure', centre: 'centre' },
        inWall: 'Dans le mur',
        sill: 'Allège',
        pitch: 'Pente',
        overhang: 'Débord',
        ridge: 'Faîte',
        layers: "Couches, de l'extérieur vers l'intérieur",
        hide: 'Cacher',
        hideElement: 'Cacher cet élément',
        show: 'Montrer',
        everywhere: (type) => `Dans tout ce qui est en ${type}`,
        properties: 'Propriétés',
        material: 'Matériau',
        description: 'Description',
        mark: 'Repère',
        place: 'Place',
        size: 'Dimensions',
        top: "Jusqu'à",
        steps: 'Marches',
        trees: 'Arbres',
        identifier: 'Identifiant IFC',
        showInText: 'Voir dans le texte',
        yes: 'oui',
        no: 'non',
        classes: {
            IFCWALL: 'Mur',
            IFCWALLSTANDARDCASE: 'Mur',
            IFCDOOR: 'Porte',
            IFCWINDOW: 'Fenêtre',
            IFCSLAB: 'Dalle',
            IFCROOF: 'Toit',
            IFCSTAIR: 'Escalier',
            IFCSTAIRFLIGHT: "Volée d'escalier",
            IFCRAILING: 'Garde-corps',
            IFCCOLUMN: 'Poteau',
            IFCBEAM: 'Poutre',
            IFCMEMBER: 'Élément de structure',
            IFCPLATE: 'Plaque',
            IFCCURTAINWALL: 'Mur-rideau',
            IFCCOVERING: 'Revêtement',
            IFCFOOTING: 'Semelle',
            IFCFURNISHINGELEMENT: 'Meuble',
            IFCFURNITURE: 'Meuble',
            IFCSPACE: 'Pièce',
            IFCSITE: 'Terrain',
        },
    },
    grammarFailed: (reason) => `La grammaire n'a pas pu être chargée : ${reason}`,
    problem: (code, words, line) => {
        const [first = '', second = ''] = words
        const sentences: Record<ProblemCode, string> = {
            syntax: `je ne comprends pas « ${first} »`,
            missing: `il manque ${first === 'text' ? 'un texte entre parenthèses' : `« ${first} »`}`,
            duplicate: `le nom ${first} est déjà pris`,
            unknownGrid: `la grille ${first} n'existe pas`,
            unknownLevel: `le niveau ${first} n'existe pas`,
            unknownType: `le type ${first} n'existe pas`,
            wrongType: `le type ${first} n'est pas du bon genre`,
            unknownWall: `le mur ${first} n'existe pas`,
            misplaced: `cette ligne n'est pas à sa place ici : « ${first} »`,
            emptyWall: `le mur ${first} a une longueur nulle`,
            openingOutside: `${first} dépasse du mur ${second}`,
            openingTooHigh: `${first} est plus haute que le mur ${second}`,
            noSize: `le type ${first} n'a pas de géométrie`,
            unknownMaterial: `le matériau ${first} n'existe pas`,
            unknownColour: `je ne connais pas la couleur ${first}`,
            missingPart: `il manque à ${first} ${partsFrench[second] ?? second}`,
            noContours: `le terrain ${first} n'a aucune courbe de niveau`,
            studsTooClose: `ces montants se touchent : « ${first} »`,
        }
        return `Ligne ${line} : ${sentences[code]}`
    },
}

const english: Words = {
    open: 'Open',
    openHint: 'Open a .vbm project or an IFC model of this device',
    empty: 'No model open',
    emptyHint: 'Write a project on the left, or open a .vbm or IFC file.',
    loading: 'Reading the file…',
    converting: (percent) => `Preparing the model… ${percent}%`,
    loaded: (name) => `${name} open`,
    notIfc: 'This file is not an IFC.',
    failed: (reason) => `The model could not be opened: ${reason}`,
    fit: 'Show all',
    text: 'Text',
    textHint: 'Show or hide the text of the project',
    example: 'Examples',
    exampleHint: 'Replace the text with an example project',
    smallHouse: 'Small house',
    fallingwater: 'Fallingwater',
    levels: 'Levels',
    levelsAll: 'All levels',
    levelsHint: 'Cut the house at a level, to see its rooms from above',
    save: 'Save',
    saveHint: 'Save the text of the project in a .vbm file',
    notProject: 'This file is neither a .vbm project nor an IFC.',
    projectOpen: (name) => `${name} open`,
    projectFine: (walls, openings, objects) =>
        `${walls} wall${walls === 1 ? '' : 's'}, ${openings} opening${openings === 1 ? '' : 's'}, ` +
        `${objects} other object${objects === 1 ? '' : 's'}, no problem`,
    projectProblems: (count) => `${count} problem${count === 1 ? '' : 's'} in the text`,
    cut: 'Cut',
    cutHint: 'Cut the model around the camera, to see into the walls',
    cutRadius: 'Range',
    cutStarted: 'Cut: bring the camera close to the model, or raise the range.',
    visibility: {
        title: 'Visibility',
        hint: 'Choose what is visible',
        showAll: 'Show all',
        showAllHint: 'Show again all that is hidden',
        all: 'All',
        facets: {
            element: 'Elements hidden one by one',
            layer: 'Layers hidden one by one',
            kind: 'Kinds',
            level: 'Levels',
            role: 'Layers',
            type: 'Types and materials',
        },
        kinds: {
            wall: 'Wall',
            door: 'Door',
            window: 'Window',
            roof: 'Roof',
            glazing: 'Glazing',
            slab: 'Slab',
            parapet: 'Parapet',
            column: 'Column',
            beam: 'Beam',
            stair: 'Stair',
            furniture: 'Furniture',
            mass: 'Mass',
            terrain: 'Terrain',
            water: 'Water',
            waterfall: 'Waterfall',
            rock: 'Rock',
            tree: 'Tree',
            woods: 'Woods',
        },
    },
    walk: 'Walk',
    walkHint: 'Visit the model on foot',
    ghost: 'Go through',
    ghostHint: 'Go through the walls and the objects during the visit',
    ghostOn: 'The walls and the objects no longer stop you; the floors still carry you.',
    ghostOff: 'The walls and the objects stop you again.',
    walkPreparing: 'Preparing the visit…',
    walkStartedTouch: (method) => `Walk. ${method}`,
    stickMethod: 'Try another layout of the sticks',
    stickMethods: {
        both: 'Two sticks: the left one moves, the right one turns the view.',
        left: 'One stick on the left to move, a finger on the view to look around.',
        right: 'One stick on the right to move, a finger on the view to look around.',
    },
    walkStartedKeys: 'Walk: WASD or the arrows to move, Shift to run, drag to look around.',
    details: {
        title: 'Data',
        close: 'Close',
        wall: 'Wall',
        door: 'Door',
        window: 'Window',
        roof: 'Roof',
        kinds: {
            glazing: 'Glazing',
            slab: 'Slab',
            parapet: 'Parapet',
            column: 'Column',
            beam: 'Beam',
            stair: 'Stair',
            furniture: 'Furniture',
            mass: 'Mass',
            terrain: 'Terrain',
            water: 'Water',
            waterfall: 'Waterfall',
            rock: 'Rock',
            tree: 'Tree',
            woods: 'Woods',
        },
        type: 'Type',
        level: 'Level',
        length: 'Length',
        height: 'Height',
        width: 'Width',
        thickness: 'Thickness',
        path: 'Path',
        axis: 'On the axis',
        justify: { exterior: 'exterior face', interior: 'interior face', centre: 'centre' },
        inWall: 'In the wall',
        sill: 'Sill',
        pitch: 'Pitch',
        overhang: 'Overhang',
        ridge: 'Ridge',
        layers: 'Layers, from the outside in',
        hide: 'Hide',
        hideElement: 'Hide this element',
        show: 'Show',
        everywhere: (type) => `In everything of ${type}`,
        properties: 'Properties',
        material: 'Material',
        description: 'Description',
        mark: 'Mark',
        place: 'Place',
        size: 'Size',
        top: 'Up to',
        steps: 'Steps',
        trees: 'Trees',
        identifier: 'IFC identifier',
        showInText: 'Show in the text',
        yes: 'yes',
        no: 'no',
        classes: {
            IFCWALL: 'Wall',
            IFCWALLSTANDARDCASE: 'Wall',
            IFCDOOR: 'Door',
            IFCWINDOW: 'Window',
            IFCSLAB: 'Slab',
            IFCROOF: 'Roof',
            IFCSTAIR: 'Stair',
            IFCSTAIRFLIGHT: 'Stair flight',
            IFCRAILING: 'Railing',
            IFCCOLUMN: 'Column',
            IFCBEAM: 'Beam',
            IFCMEMBER: 'Member',
            IFCPLATE: 'Plate',
            IFCCURTAINWALL: 'Curtain wall',
            IFCCOVERING: 'Covering',
            IFCFOOTING: 'Footing',
            IFCFURNISHINGELEMENT: 'Furniture',
            IFCFURNITURE: 'Furniture',
            IFCSPACE: 'Room',
            IFCSITE: 'Site',
        },
    },
    grammarFailed: (reason) => `The grammar could not be loaded: ${reason}`,
    problem: (code, words, line) => {
        const [first = '', second = ''] = words
        const sentences: Record<ProblemCode, string> = {
            syntax: `I do not understand "${first}"`,
            missing: `${first === 'text' ? 'a text between parentheses' : `"${first}"`} is missing`,
            duplicate: `the name ${first} is already taken`,
            unknownGrid: `there is no grid ${first}`,
            unknownLevel: `there is no level ${first}`,
            unknownType: `there is no type ${first}`,
            wrongType: `the type ${first} is not of the right kind`,
            unknownWall: `there is no wall ${first}`,
            misplaced: `this line is not in its place here: "${first}"`,
            emptyWall: `the wall ${first} has no length`,
            openingOutside: `${first} goes past the wall ${second}`,
            openingTooHigh: `${first} is higher than the wall ${second}`,
            noSize: `the type ${first} has no geometry`,
            unknownMaterial: `there is no material ${first}`,
            unknownColour: `I do not know the colour ${first}`,
            missingPart: `${first} is missing ${partsEnglish[second] ?? second}`,
            noContours: `the terrain ${first} has no contour line`,
            studsTooClose: `these studs touch each other: "${first}"`,
        }
        return `Line ${line}: ${sentences[code]}`
    },
}

/** The language of the device: French when it asks for French, English otherwise. */
export const language: 'fr' | 'en' = navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en'

/** The words of the interface in the language of the device. */
export const text: Words = language === 'fr' ? french : english
