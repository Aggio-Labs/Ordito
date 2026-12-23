// Text.ts - the words Ordito shows, in French and in English
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Aspect, Side, Status } from './Compare'
import type { WindSide } from './Language/Location'
import type { LinkState } from './Claude'
import type { DisplayMode } from './Display'
import type { GitHubProblem } from './GitHub'
import type { Reference } from './Language/References'
import type { ObjectKind, ProblemCode, Wall } from './Language/Model'
import type { CutKind } from './Sections'
import type { Facet, ItemKind } from './Visibility'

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
    lintel: string
    doubled: string
    sliding: string
    threshold: string
    /** What a threshold is made of, after its height. */
    aluminium: string
    pitch: string
    overhang: string
    ridge: string
    layers: string
    hide: string
    hideElement: string
    show: string
    /** The box that hides a layer in every element of a type. */
    everywhere: (type: string) => string
    appearance: string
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

/** The words of the window that connects the project to Claude. */
interface ClaudeWords {
    hint: string
    title: string
    intro: string
    address: string
    copy: string
    copied: string
    /** What to do in Claude, one step each; the first one links to its page of connectors. */
    steps: string[]
    secret: string
    connect: string
    disconnect: string
    close: string
    /** Where the line is, as shown in the window. */
    states: Record<LinkState, string>
    /** Shown in the status bar when Claude changed the project. */
    changed: string
    /** The same, when changes made here at the same moment were replaced. */
    clash: string
}

/** The words of the home page, and of the projects kept on GitHub. */
interface HomeWords {
    /** The link of the bar that goes to the home page. */
    hint: string
    lead: string
    resume: string
    open: string
    onDevice: string
    notSaved: string
    repositories: string
    loading: string
    /** Shown while nobody is signed in. */
    why: string
    connect: string
    leave: string
    again: string
    /** The button that chooses the repositories Ordito may see. */
    choose: string
    connected: (login: string, count: number) => string
    notInstalled: (login: string) => string
    /** How a sign-in that gave nothing ended. */
    outcomes: Record<'refused' | 'failed', string>
    search: string
    private: string
    reading: string
    noProject: string
    makeHere: string
    newProject: string
    name: string
    nameHint: string
    nameless: string
    where: string
    newRepository: (owner: string) => string
    existing: string
    privateRepository: string
    make: string
    making: string
    openFile: string
    /** The messages of the commits, written in the history of the repository. */
    firstCommit: (name: string) => string
    commit: (file: string) => string
    saveHint: string
    saving: string
    saved: (place: string) => string
    renewed: string
    /** The question asked before a project that is not saved is replaced. */
    replace: { title: string; message: (name: string) => string; save: string; go: string; cancel: string }
    /** The question asked when the file changed on GitHub since it was opened. */
    clash: { title: string; message: string; mine: string; theirs: string; cancel: string }
    problems: Record<Exclude<GitHubProblem, 'other'>, string>
    otherProblem: (reason: string) => string
}

/** The words of the versions of a project, and of what changed between two of them. */
interface VersionWords {
    title: string
    hint: string
    /** Said of a project that is not on GitHub. */
    onDevice: string
    loading: string
    comparing: string
    branch: string
    otherBranches: string
    /** Said when the project is not on the branch chosen. */
    notOnBranch: (branch: string) => string
    before: string
    after: string
    /** The choice of the version shown in the view. */
    sides: string
    compare: string
    history: string
    older: string
    trama: string
    /** The text as it is written now, and as it was last saved. */
    present: string
    saved: string
    unsaved: string
    unsavedHint: string
    /** The version before the one touched. */
    previous: string
    between: (before: string, after: string) => string
    same: string
    counts: Record<Status, (count: number) => string>
    aspects: Record<Aspect, string>
    /** Said of an element touched while two versions are compared. */
    touched: (name: string, status: Status | undefined, aspects: string) => string
    /** Said when a version has lines Ordito cannot read: their elements would seem removed. */
    unread: (count: number) => string
    leave: string
    newBranch: string
    branchName: string
    branchHint: string
    nameless: string
    make: string
    making: string
    cancel: string
    made: (branch: string) => string
    abandon: string
    /** The question asked before a branch is taken away: how many versions only it has. */
    abandoning: {
        title: string
        message: (branch: string, main: string, count: number, isChanged: boolean) => string
        go: string
        cancel: string
    }
    abandoned: (branch: string) => string
    bringBack: string
    broughtBack: (branch: string) => string
    undo: string
    undone: string
    undoneAlready: string
    cannotUndo: string
    /** Puts back the version shown, of the two compared. */
    restore: Record<Side, string>
    restored: string
    /** The question asked before changes that are not saved are replaced. */
    restoring: { title: string; message: string; go: string; cancel: string }
}

/** The words of the window of what is visible. */
interface VisibilityWords {
    title: string
    hint: string
    showAll: string
    showAllHint: string
    all: string
    /** How the models are drawn, and the ways offered. */
    display: string
    modes: Record<DisplayMode, string>
    /** What the text refers to, drawn or not. */
    references: Record<Reference, string>
    /** Shown while the lines of an IFC model are worked out. */
    drawing: string
    appearance: string
    transparency: string
    tint: string
    noTint: string
    otherTint: string
    clearAppearances: string
    clearAppearancesHint: string
    facets: Record<Facet, string>
    kinds: Record<ItemKind, string>
}

/** The words of the cuts one places in the model. */
interface CutWords {
    addPlane: string
    addBox: string
    /** What to do once a button that places a cut is pressed, and once it is placed. */
    touch: Record<CutKind, string>
    placed: Record<CutKind, string>
    planeNumber: (number: number) => string
    box: string
    turn: string
    flip: string
    remove: string
    movePlane: string
    moveFace: string
    moveBox: string
}

/** The words of the measures. */
interface MeasureWords {
    title: string
    hint: string
    /** What the next touch does. */
    first: string
    second: string
    /** A length, in millimetres. */
    length: (millimetres: number) => string
    /** How much of a slanted measure is level, and how much is upright. */
    parts: (level: number, upright: number) => string
    square: string
    moveEnd: string
    remove: string
    clear: string
}

/** The words of the window of the materials. */
interface MaterialPanelWords {
    title: string
    hint: string
    add: string
    none: string
    back: string
    choose: string
    description: string
    look: string
    colour: string
    palette: string
    finish: string
    /** What leaves a choice to the look. */
    usual: string
    usualFinish: string
    noColour: string
    pattern: string
    length: string
    height: string
    joint: string
    jointColour: string
    laying: string
    direction: string
    otherColour: string
    undo: string
    remove: string
    places: string
    /** Said of a material nothing names yet, and of one only objects of the site name. */
    unused: string
    usedBySite: string
    useElsewhere: string
    /** The place of a type made of one material. */
    whole: string
    search: string
    family: string
    allFamilies: (count: number) => string
    notFound: string
    changed: string
    added: string
    removed: string
}

/** The words of the notes. */
interface NoteWords {
    title: string
    hint: string
    add: string
    touch: string
    none: string
    field: string
    save: string
    remove: string
    cancel: string
    show: string
    added: string
    /** Said of a note on an IFC model, which has no text to hold it. */
    addedOnIfc: string
    changed: string
    removed: string
    /** Said when the project has no grids or no level to place a note by. */
    noGrids: string
    notKept: string
}

/** The words of the navigator, the list of what the project holds. */
interface NavigatorWords {
    title: string
    hint: string
    types: string
    /** The group that says where the project is. */
    place: string
    /** Said of a door or a window, after its type. */
    inWall: (wall: string) => string
    empty: string
    /** Shown in the status bar when what is chosen cannot be seen. */
    hidden: string
    notDrawn: string
    /** The kinds of elements, for a group of them. */
    kinds: Record<ItemKind, string>
}

/** The words of where a project is, and of its climate. */
interface PlaceWords {
    setting: string
    /** The settings, by their words in English. */
    settings: Record<string, string>
    address: string
    position: string
    /** The letters of the north, the east, the south and the west. */
    sides: [string, string, string, string]
    elevation: string
    trueNorth: string
    /** How the true north is turned from the north of the plan, clockwise when the angle is positive. */
    turned: (angle: number) => string
    climate: string
    mean: string
    /** The months, from January. */
    months: string[]
    precipitation: string
    snow: string
    wind: string
    /** The sides the wind comes from. */
    from: Record<WindSide, string>
    aYear: (amount: string) => string
    design: string
    heating: string
    degreeDays: string
    cooling: string
    wetBulb: string
    snowLoad: string
    rainLoad: string
    windLoad: string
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
    format: string
    formatHint: string
    formatted: string
    formattedAlready: string
    /** The button that writes the project in a language. */
    translate: Record<'fr' | 'en', string>
    translateHint: string
    translated: Record<'fr' | 'en', string>
    text: string
    textHint: string
    example: string
    exampleHint: string
    /** The names shown of the examples, by the name of their file, in the order of the list. */
    examples: Record<string, string>
    levels: string
    levelsAll: string
    section: string
    sectionNorth: string
    sectionEast: string
    levelsHint: string
    save: string
    saveHint: string
    notProject: string
    export: string
    exportHint: string
    exported: (name: string, count: number, missing: string[]) => string
    exportEmpty: string
    exportFailed: (reason: string) => string
    projectOpen: (name: string) => string
    projectFine: (walls: number, openings: number, objects: number) => string
    projectProblems: (count: number) => string
    grammarFailed: (reason: string) => string
    cut: string
    cutHint: string
    cutRadius: string
    cutStarted: string
    bubble: string
    cutAway: string
    cuts: CutWords
    measures: MeasureWords
    materials: MaterialPanelWords
    notes: NoteWords
    navigator: NavigatorWords
    versions: VersionWords
    place: PlaceWords
    visibility: VisibilityWords
    walk: string
    walkHint: string
    walkPreparing: string
    eyeHeight: string
    ghost: string
    ghostHint: string
    ghostOn: string
    ghostOff: string
    walkStartedTouch: string
    walkStartedNoSticks: string
    sticks: string
    sticksOn: string
    sticksOff: string
    sensitivity: string
    sensitivityMove: string
    sensitivityLook: string
    walkStartedKeys: string
    claude: ClaudeWords
    home: HomeWords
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
    joists: 'le sens de ses solives (solives de, à)',
    every: 'son espacement (aux)',
    descent: 'sa pente (pente 4/12 vers le nord)',
    foot: 'la hauteur de son pied (pied à)',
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
    joists: 'which way its joists run (joists from, to)',
    every: 'its spacing (every)',
    descent: 'its pitch (pitch 4/12 down to the north)',
    foot: 'the height of its foot (foot at)',
}

const french: Words = {
    open: 'Ouvrir',
    openHint: 'Ouvrir un projet .vbm ou un modèle IFC de cet appareil',
    empty: 'Aucun modèle ouvert',
    emptyHint: "Écrivez un projet dans l'onglet Texte, ou ouvrez un fichier .vbm ou IFC.",
    loading: 'Lecture du fichier…',
    converting: (percent) => `Préparation du modèle… ${percent} %`,
    loaded: (name) => `${name} ouvert`,
    notIfc: "Ce fichier n'est pas un IFC.",
    failed: (reason) => `Le modèle n'a pas pu être ouvert : ${reason}`,
    fit: 'Voir tout',
    format: 'Mettre en forme',
    formatHint: 'Aligner les lignes et donner un identifiant IFC à chaque nouvel objet ; Enregistrer le fait aussi',
    formatted: 'Le texte est mis en forme.',
    formattedAlready: 'Le texte est déjà en forme.',
    translate: { fr: 'Traduire en français', en: 'Traduire en anglais' },
    translateHint: 'Traduire les mots du langage ; les textes entre parenthèses et les commentaires restent tels quels',
    translated: {
        fr: 'Le projet est en français. Les textes entre parenthèses et les commentaires restent à traduire.',
        en: 'Le projet est en anglais. Les textes entre parenthèses et les commentaires restent à traduire.',
    },
    text: 'Texte',
    textHint: 'Lire et écrire le texte du projet',
    example: 'Exemples',
    exampleHint: "Remplacer le texte par un projet d'exemple",
    examples: {
        SmallHouse: 'Petite maison',
        Bungalow: 'Maison de plain-pied',
        Triplex: 'Triplex',
        RowHouses: 'Maisons en rangée',
        WoodHouse: 'Maison à ossature de bois',
        Fallingwater: 'Maison sur la cascade',
        School: 'École',
        CondoTower: 'Tour à condos',
        TimberOffice: 'Tour à bureaux en gros bois',
        Factory: 'Bâtiment industriel',
    },
    levels: 'Étages',
    levelsAll: 'Tous les étages',
    section: 'Position',
    sectionNorth: 'Coupe vers le nord',
    sectionEast: "Coupe vers l'est",
    levelsHint: 'Couper la maison à un étage, ou de haut en bas pour voir ses jonctions',
    save: 'Enregistrer',
    saveHint: 'Enregistrer le texte du projet dans un fichier .vbm',
    export: 'Exporter',
    exportHint: 'Exporter le projet dans un fichier IFC, pour un autre logiciel BIM',
    exported: (name, count, missing) =>
        `${name} exporté : ${count} ${count > 1 ? 'objets' : 'objet'}` +
        (missing.length > 0 ? `, sans ${missing.join(', ')}, à corriger dans le texte` : ''),
    exportEmpty: "Il n'y a rien à exporter : le projet n'a pas encore d'objet.",
    exportFailed: (reason) => `Le projet n'a pas pu être exporté : ${reason}`,
    notProject: "Ce fichier n'est ni un projet .vbm ni un IFC.",
    projectOpen: (name) => `${name} ouvert`,
    projectFine: (walls, openings, objects) =>
        `${walls} mur${walls > 1 ? 's' : ''}, ${openings} ouverture${openings > 1 ? 's' : ''}, ` +
        `${objects} autre${objects > 1 ? 's' : ''} objet${objects > 1 ? 's' : ''}, aucun problème`,
    projectProblems: (count) => `${count} problème${count > 1 ? 's' : ''} dans le texte`,
    cut: 'Coupe',
    cutHint: 'Couper le modèle : autour de la caméra, par des plans ou par une boîte',
    cutRadius: 'Portée',
    cutStarted: 'Coupe : approchez la caméra du modèle, ou augmentez la portée.',
    bubble: 'Bulle autour de la caméra',
    cutAway: 'Une coupe cache cet élément : déplacez-la ou retirez-la, sous le bouton Coupe.',
    cuts: {
        addPlane: 'Ajouter un plan',
        addBox: 'Ajouter une boîte',
        touch: {
            plane: 'Plan de coupe : touchez le modèle là où le placer.',
            box: 'Boîte de coupe : touchez le modèle là où la placer.',
        },
        placed: {
            plane: 'Glissez la poignée pour déplacer le plan. Tourner le pose en travers, puis à plat.',
            box: "Glissez la poignée d'une face pour la déplacer, ou celle du milieu pour toute la boîte.",
        },
        planeNumber: (number) => `Plan ${number}`,
        box: 'Boîte',
        turn: 'Tourner',
        flip: 'Inverser',
        remove: 'Retirer cette coupe',
        movePlane: 'Déplacer le plan de coupe',
        moveFace: 'Déplacer cette face de la boîte',
        moveBox: 'Déplacer la boîte',
    },
    measures: {
        title: 'Mesure',
        hint: 'Mesurer une distance dans le modèle',
        first: 'Touchez le modèle à un bout de la mesure.',
        second: "Touchez l'autre bout.",
        length: (millimetres) => `${Math.round(millimetres)} mm`,
        parts: (level, upright) => `${Math.round(level)} à plat, ${Math.round(upright)} en hauteur`,
        square: "d'équerre entre deux faces",
        moveEnd: 'Déplacer ce bout de la mesure',
        remove: 'Retirer cette mesure',
        clear: 'Tout effacer',
    },
    materials: {
        title: 'Matériaux',
        hint: 'Changer les matériaux du projet, ou en ajouter',
        add: 'Ajouter un matériau',
        none: "Le projet n'a pas encore de matériau.",
        back: 'Retour',
        choose: 'Toucher pour en choisir un autre',
        description: 'Description',
        look: 'Aspect',
        colour: 'Couleur',
        palette: 'Choisir une autre couleur',
        finish: 'Fini',
        usual: 'Habituelle',
        usualFinish: 'Habituel',
        noColour: 'Aucune',
        pattern: 'Dimensions et pose',
        length: 'Longueur (mm)',
        height: 'Hauteur (mm)',
        joint: 'Joint (mm)',
        jointColour: 'Couleur du joint',
        laying: 'Pose',
        direction: 'Sens des rangs',
        otherColour: 'Damier, deuxième couleur',
        undo: 'Annuler les changements',
        remove: 'Supprimer',
        places: 'Où il sert',
        unused: "Rien ne l'emploie encore.",
        usedBySite: 'Des objets du projet, placés un à un.',
        useElsewhere: "L'employer ailleurs…",
        whole: "tout l'objet",
        search: 'Chercher : chêne, mosaïque, verre…',
        family: 'Famille',
        allFamilies: (count) => `Toutes les familles (${count})`,
        notFound: 'Aucun matériau de ce nom.',
        changed: 'Le matériau est changé dans le texte du projet.',
        added: 'Le matériau est ajouté au texte du projet.',
        removed: 'Le matériau est supprimé.',
    },
    notes: {
        title: 'Notes',
        hint: 'Lire et laisser des notes sur le modèle',
        add: 'Ajouter une note',
        touch: "Touchez le modèle à l'endroit de la note.",
        none: 'Aucune note.',
        field: 'Texte de la note',
        save: 'Garder',
        remove: 'Supprimer',
        cancel: 'Annuler',
        show: 'Montrer les notes sur le modèle',
        added: 'La note est dans le texte du projet : Enregistrer la garde avec lui.',
        addedOnIfc: 'La note est gardée sur cet appareil, et revient quand ce modèle est ouvert.',
        changed: 'La note est changée.',
        removed: 'La note est supprimée.',
        noGrids: "Le projet n'a pas de grilles ou de niveau pour placer une note.",
        notKept: "La note n'a pas pu être gardée sur cet appareil.",
    },
    place: {
        setting: 'Milieu',
        settings: {
            'in the city': 'En ville',
            'in the suburbs': 'En banlieue',
            'in the country': 'En campagne',
            'in the forest': 'En forêt',
            'in the mountains': 'En montagne',
            'by the water': "Au bord de l'eau",
            'in the desert': 'Dans le désert',
            'in an industrial park': 'Dans un parc industriel',
        },
        address: 'Adresse',
        position: 'Position',
        sides: ['N', 'E', 'S', 'O'],
        elevation: 'Élévation du niveau 0',
        trueNorth: 'Vrai nord',
        turned: (angle) => `${Math.abs(angle)}° vers l'${angle < 0 ? 'ouest' : 'est'} du nord du plan`,
        climate: 'Climat',
        mean: "Moyenne de l'année",
        months: [
            ...['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin'],
            ...['Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
        ],
        precipitation: 'Précipitations',
        snow: 'Neige',
        wind: 'Vents',
        from: {
            north: 'du nord',
            'north-east': 'du nord-est',
            east: "de l'est",
            'south-east': 'du sud-est',
            south: 'du sud',
            'south-west': 'du sud-ouest',
            west: "de l'ouest",
            'north-west': 'du nord-ouest',
        },
        aYear: (amount) => `${amount} par an`,
        design: 'Données de calcul',
        heating: 'Chauffage',
        degreeDays: 'Degrés-jours',
        cooling: 'Climatisation',
        wetBulb: 'Bulbe humide',
        snowLoad: 'Neige au sol',
        rainLoad: 'Pluie dans la neige',
        windLoad: 'Pression du vent',
    },
    navigator: {
        title: 'Navigateur',
        hint: 'Montrer ou cacher ce que contient le projet',
        types: 'Types',
        place: 'Lieu et climat',
        inWall: (wall) => `mur ${wall}`,
        empty: "Rien à montrer : ouvrez un projet ou un exemple, ou écrivez-le dans l'onglet Texte.",
        hidden: 'Cet élément est caché : Visibilité permet de le montrer.',
        notDrawn: "Cet élément n'est pas dessiné : voyez les problèmes du texte.",
        kinds: {
            wall: 'Murs',
            door: 'Portes',
            window: 'Fenêtres',
            roof: 'Toits',
            glazing: 'Vitrages',
            slab: 'Dalles',
            parapet: 'Parapets',
            column: 'Poteaux',
            beam: 'Poutres',
            slope: 'Versants',
            stair: 'Escaliers',
            footing: 'Semelles',
            plate: 'Lisses',
            flashing: 'Solins',
            anchor: 'Ancrages',
            pipe: 'Tuyaux',
            duct: 'Conduits',
            cable: 'Câbles',
            device: 'Appareils',
            curb: 'Bordures',
            marking: 'Marquages',
            furniture: 'Meubles',
            mass: 'Massifs',
            terrain: 'Terrain',
            water: "Plans d'eau",
            waterfall: "Chutes d'eau",
            rock: 'Rochers',
            tree: 'Arbres',
            woods: 'Boisés',
        },
    },
    versions: {
        title: 'Versions',
        hint: "Voir l'historique du projet, changer de branche et comparer deux versions",
        onDevice:
            'Ce projet est seulement sur cet appareil. Gardé dans un dépôt GitHub, chaque enregistrement devient une version à revoir ici.',
        loading: "Lecture de l'historique…",
        comparing: 'Comparaison des versions…',
        branch: 'Branche',
        otherBranches: 'Autres branches',
        notOnBranch: (branch) => `Ce projet n'est pas sur la branche ${branch}.`,
        before: 'Avant',
        after: 'Après',
        sides: 'Version montrée',
        compare: 'Comparer',
        history: "Touchez une version pour voir ce qu'elle a changé",
        older: 'Versions plus anciennes',
        trama: 'Voir le graphe dans Trama',
        present: 'Texte actuel, non enregistré',
        saved: 'Dernier enregistrement',
        unsaved: 'Changements non enregistrés',
        unsavedHint: 'Depuis le dernier enregistrement',
        previous: 'Version précédente',
        between: (before, after) => `De «\u00a0${before}\u00a0» à «\u00a0${after}\u00a0»`,
        same: 'Le bâtiment est le même dans les deux versions.',
        counts: {
            added: (count) => `${count} ajouté${count > 1 ? 's' : ''}`,
            changed: (count) => `${count} modifié${count > 1 ? 's' : ''}`,
            removed: (count) => `${count} retiré${count > 1 ? 's' : ''}`,
        },
        aspects: {
            place: 'position',
            size: 'dimensions',
            make: 'composition',
            properties: 'propriétés',
            name: 'nom',
        },
        touched: (name, status, aspects) =>
            `${name} : ${status ? { added: 'ajouté', changed: `modifié (${aspects})`, removed: 'retiré' }[status] : 'inchangé'}`,
        unread: (count) =>
            `Ordito ne comprend pas ${count} ligne${count > 1 ? 's' : ''} de ces versions : la comparaison peut être incomplète.`,
        leave: 'Terminer',
        newBranch: 'Nouvelle branche',
        branchName: 'Nom',
        branchHint: 'cuisine-agrandie',
        nameless: 'Donnez à la branche un nom avec au moins une lettre ou un chiffre.',
        make: 'Créer',
        making: 'Création de la branche…',
        cancel: 'Annuler',
        made: (branch) =>
            `Vous êtes sur la branche ${branch}. Enregistrer y écrira ; les autres branches ne changent pas.`,
        abandon: 'Abandonner cette branche',
        abandoning: {
            title: 'Abandonner la branche',
            message: (branch, main, count, isChanged) =>
                `La branche ${branch} sera supprimée de GitHub pour tout le dépôt, et le projet reviendra à ${main}. ` +
                (count > 0
                    ? `${count} version${count > 1 ? 's' : ''} de cette branche ${count > 1 ? 'ne sont' : "n'est"} pas dans ${main}. `
                    : `Toutes ses versions sont déjà dans ${main}. `) +
                (isChanged ? 'Vos changements non enregistrés seront perdus.' : ''),
            go: 'Abandonner',
            cancel: 'Garder',
        },
        abandoned: (branch) => `La branche ${branch} est abandonnée.`,
        bringBack: 'La rétablir',
        broughtBack: (branch) => `La branche ${branch} est rétablie.`,
        undo: 'Défaire ces changements',
        undone: 'Changements défaits, à enregistrer pour en faire une nouvelle version',
        undoneAlready: 'Ces changements ne sont déjà plus dans le texte.',
        cannotUndo:
            "Des changements plus récents dépendent de ceux-ci : défaites d'abord les plus récents, ou revenez à la version entière.",
        restore: { before: "Revenir à la version d'avant", after: "Revenir à la version d'après" },
        restored: 'Version reprise, à enregistrer pour en faire une nouvelle version',
        restoring: {
            title: 'Changements non enregistrés',
            message: 'Le projet a des changements qui ne sont pas enregistrés. Cette version les remplacera.',
            go: 'Remplacer',
            cancel: 'Annuler',
        },
    },
    visibility: {
        title: 'Visibilité',
        hint: "Choisir ce qui est visible, et le mode d'affichage",
        showAll: 'Tout montrer',
        showAllHint: 'Montrer de nouveau tout ce qui est caché',
        all: 'Tout',
        display: "Mode d'affichage",
        modes: { materials: 'Matériaux', colours: 'Couleurs', hidden: 'Lignes cachées', wires: 'Filaire' },
        references: { grids: 'Grilles', levels: 'Niveaux' },
        drawing: 'Préparation des lignes…',
        appearance: 'Transparence et teinte',
        transparency: 'Transparence',
        tint: 'Teinte',
        noTint: 'Sans teinte',
        otherTint: 'Autre teinte',
        clearAppearances: "Apparence d'origine",
        clearAppearancesHint: 'Enlever toutes les transparences et toutes les teintes',
        facets: {
            element: 'Éléments réglés un par un',
            layer: 'Couches réglées une par une',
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
            slope: 'Versant',
            stair: 'Escalier',
            furniture: 'Meuble',
            mass: 'Massif',
            terrain: 'Terrain',
            water: "Plan d'eau",
            waterfall: "Chute d'eau",
            rock: 'Rocher',
            tree: 'Arbre',
            woods: 'Boisé',
            footing: 'Semelle',
            plate: 'Lisse',
            flashing: 'Solin',
            anchor: 'Ancrage',
            pipe: 'Tuyau',
            duct: 'Conduit',
            cable: 'Câble',
            device: 'Appareil',
            curb: 'Bordure',
            marking: 'Marquage',
        },
    },
    walk: 'Visite',
    walkHint: 'Visiter le modèle à pied',
    ghost: 'Traverser',
    ghostHint: 'Passer à travers les murs et les objets pendant la visite',
    ghostOn: 'Les murs et les objets ne vous arrêtent plus ; les planchers vous portent toujours.',
    ghostOff: 'Les murs et les objets vous arrêtent de nouveau.',
    walkPreparing: 'Préparation de la visite…',
    eyeHeight: 'Hauteur des yeux',
    walkStartedTouch: 'Visite : glissez un doigt à gauche de la vue pour marcher, à droite pour regarder.',
    walkStartedNoSticks: 'Visite : allumez les manettes, dans les réglages sur la vue, pour marcher avec les doigts.',
    sticks: 'Manettes',
    sticksOn: 'Manettes : glissez un doigt à gauche de la vue pour vous déplacer, à droite pour regarder.',
    sticksOff: "Sans manettes : un doigt tourne la vue, deux doigts la glissent ou l'approchent.",
    sensitivity: 'Régler les manettes et la sensibilité',
    sensitivityMove: 'Déplacement',
    sensitivityLook: 'Vue',
    walkStartedKeys: 'Visite : WASD (ZQSD) ou les flèches pour marcher, Maj pour courir, glisser pour regarder.',
    claude: {
        hint: 'Laisser Claude lire et modifier ce projet en direct',
        title: 'Connecter Claude',
        intro:
            "Claude pourra lire et modifier ce projet, et la vue 3D suivra. Le texte du projet passe par le connecteur d'Ordito, " +
            "qui en garde une copie jusqu'à ce que vous le déconnectiez.",
        address: 'Adresse du connecteur',
        copy: 'Copier',
        copied: 'Copiée',
        steps: [
            'Ouvrir les connecteurs de Claude',
            'Appuyer sur «\u00a0+\u00a0», puis sur «\u00a0Ajouter un connecteur personnalisé\u00a0».',
            'Coller cette adresse, et choisir «\u00a0Sans connexion\u00a0» si Claude demande comment se connecter.',
            'Dans une discussion avec Claude, demander par exemple\u00a0: «\u00a0Lis mon projet Ordito\u00a0».',
        ],
        secret: "Gardez cette adresse pour vous\u00a0: quiconque l'a peut lire et modifier le projet.",
        connect: 'Connecter',
        disconnect: 'Déconnecter',
        close: 'Fermer',
        states: {
            off: 'Non connecté',
            opening: 'Connexion en cours…',
            open: 'Connecté\u00a0: Claude voit ce projet.',
            tooLong: 'Ce projet est trop long pour être envoyé à Claude.',
        },
        changed: 'Claude a modifié le projet',
        clash: 'Claude a modifié le projet en même temps que vous\u00a0; Annuler (Ctrl+Z) redonne votre texte',
    },
    home: {
        hint: "Aller à la page d'accueil",
        lead: 'Dessinez un bâtiment en le décrivant avec des mots.',
        resume: 'Reprendre',
        open: 'Ouvrir',
        onDevice: 'Sur cet appareil',
        notSaved: 'non enregistré',
        repositories: 'Projets sur GitHub',
        loading: 'Recherche de vos dépôts…',
        why: 'Connectez GitHub pour ouvrir vos projets sur tous vos appareils et garder chacune de leurs versions.',
        connect: 'Connecter GitHub',
        leave: 'Se déconnecter',
        again: 'Réessayer',
        choose: 'Choisir les dépôts',
        connected: (login, count) => `${login} · ${count} dépôt${count > 1 ? 's' : ''}`,
        notInstalled: (login) => `${login} est connecté. Choisissez maintenant les dépôts qu'Ordito peut voir.`,
        outcomes: {
            refused: "La connexion a été refusée sur GitHub. Rien n'a été partagé.",
            failed: "La connexion à GitHub n'a pas abouti. Réessayez.",
        },
        search: 'Chercher un dépôt',
        private: 'privé',
        reading: 'Lecture du dépôt…',
        noProject: 'Ce dépôt ne contient aucun projet .vbm.',
        makeHere: 'Créer un projet ici',
        newProject: 'Nouveau projet',
        name: 'Nom',
        nameHint: 'Maison Tremblay',
        nameless: 'Donnez au projet un nom avec au moins une lettre ou un chiffre.',
        where: 'Où le garder',
        newRepository: (owner) => `Nouveau dépôt de ${owner}`,
        existing: 'Dans un dépôt existant',
        privateRepository: 'Dépôt privé',
        make: 'Créer',
        making: 'Création du projet sur GitHub…',
        openFile: 'Ouvrir un fichier .vbm ou IFC',
        firstCommit: (name) => `Créer le projet ${name}`,
        commit: (file) => `Modifier ${file}`,
        saveHint: 'Enregistrer une nouvelle version du projet sur GitHub',
        saving: 'Enregistrement sur GitHub…',
        saved: (place) => `Enregistré sur GitHub, dans ${place}`,
        renewed: 'Le projet a été mis à jour depuis GitHub',
        replace: {
            title: 'Projet non enregistré',
            message: (name) => `${name} a des changements qui ne sont pas enregistrés. Ils seront remplacés.`,
            save: "Enregistrer d'abord",
            go: 'Remplacer',
            cancel: 'Annuler',
        },
        clash: {
            title: 'Le projet a changé sur GitHub',
            message:
                "Le fichier a été modifié ailleurs depuis que vous l'avez ouvert. Si vous gardez votre texte, " +
                "l'autre version reste dans l'historique de GitHub.",
            mine: 'Garder mon texte',
            theirs: 'Prendre celui de GitHub',
            cancel: 'Annuler',
        },
        problems: {
            signedOut:
                "GitHub n'est plus connecté. Reconnectez-le depuis la page d'accueil ; votre texte reste sur cet appareil.",
            notReady: 'La connexion à GitHub arrive bientôt.',
            offline: 'GitHub ne répond pas. Vérifiez le réseau ; votre texte reste sur cet appareil.',
            missing: 'Ce dépôt ou ce fichier est introuvable, ou Ordito ne peut pas le voir.',
            forbidden:
                "GitHub ne permet pas cette action à Ordito. Vérifiez les dépôts choisis et vos droits d'écriture.",
            clash: 'Le projet a changé sur GitHub entre-temps. Réessayez.',
            taken: 'Ce nom est déjà pris. Choisissez-en un autre.',
        },
        otherProblem: (reason) => `GitHub a refusé : ${reason}`,
    },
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
            slope: 'Versant',
            stair: 'Escalier',
            furniture: 'Meuble',
            mass: 'Massif',
            terrain: 'Terrain',
            water: "Plan d'eau",
            waterfall: "Chute d'eau",
            rock: 'Rocher',
            tree: 'Arbre',
            woods: 'Boisé',
            footing: 'Semelle',
            plate: 'Lisse',
            flashing: 'Solin',
            anchor: 'Ancrage',
            pipe: 'Tuyau',
            duct: 'Conduit',
            cable: 'Câble',
            device: 'Appareil',
            curb: 'Bordure',
            marking: 'Marquage',
        },
        type: 'Type',
        level: 'Niveau',
        length: 'Longueur',
        height: 'Hauteur',
        width: 'Largeur',
        thickness: 'Épaisseur',
        path: 'Tracé',
        axis: "Sur l'axe",
        justify: { exterior: 'face extérieure', interior: 'face intérieure', centre: 'centre', structure: 'structure' },
        inWall: 'Dans le mur',
        sill: 'Allège',
        lintel: 'Linteau',
        doubled: 'Montants doublés',
        sliding: 'Coulissante',
        threshold: 'Seuil',
        aluminium: 'aluminium',
        pitch: 'Pente',
        overhang: 'Débord',
        ridge: 'Faîte',
        layers: "Couches, de l'extérieur vers l'intérieur",
        hide: 'Cacher',
        hideElement: 'Cacher cet élément',
        show: 'Montrer',
        everywhere: (type) => `Dans tout ce qui est en ${type}`,
        appearance: 'Transparence et teinte',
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
            unknownSlope: `le versant ${first} n'existe pas`,
            noSlopeAbove: `aucun des versants nommés ne passe au-dessus du mur ${first}`,
            misplaced: `cette ligne n'est pas à sa place ici : « ${first} »`,
            emptyWall: `le mur ${first} a une longueur nulle`,
            openingOutside: `${first} dépasse du mur ${second}`,
            openingTooHigh: `${first} est plus haute que le mur ${second}`,
            lintelTooHigh: `le linteau de ${first} ne tient pas sous la sablière du mur ${second}`,
            noSize: `le type ${first} n'a pas de géométrie`,
            unknownMaterial: `le matériau ${first} n'existe pas`,
            outOfRange: `${first} dépasse la limite de cet angle`,
            unknownColour: `je ne connais pas la couleur ${first}`,
            unknownLook: `je ne connais pas l'aspect ${first}`,
            missingPart: `il manque à ${first} ${partsFrench[second] ?? second}`,
            noContours: `le terrain ${first} n'a aucune courbe de niveau`,
            studsTooClose: `ces pièces se touchent : « ${first} »`,
            unknownClass: `je ne peux pas exporter cet objet dans la classe ${first}`,
        }
        return `Ligne ${line} : ${sentences[code]}`
    },
}

const english: Words = {
    open: 'Open',
    openHint: 'Open a .vbm project or an IFC model of this device',
    empty: 'No model open',
    emptyHint: 'Write a project in the Text tab, or open a .vbm or IFC file.',
    loading: 'Reading the file…',
    converting: (percent) => `Preparing the model… ${percent}%`,
    loaded: (name) => `${name} open`,
    notIfc: 'This file is not an IFC.',
    failed: (reason) => `The model could not be opened: ${reason}`,
    fit: 'Show all',
    format: 'Format',
    formatHint: 'Line the text up and give an IFC identifier to each new object; Save does it too',
    formatted: 'The text is formatted.',
    formattedAlready: 'The text is formatted already.',
    translate: { fr: 'Translate to French', en: 'Translate to English' },
    translateHint:
        'Translate the words of the language; the texts between parentheses and the comments stay as they are',
    translated: {
        fr: 'The project is in French. The texts between parentheses and the comments are left to translate.',
        en: 'The project is in English. The texts between parentheses and the comments are left to translate.',
    },
    text: 'Text',
    textHint: 'Read and write the text of the project',
    example: 'Examples',
    exampleHint: 'Replace the text with an example project',
    examples: {
        SmallHouse: 'Small house',
        Bungalow: 'Bungalow',
        Triplex: 'Triplex',
        RowHouses: 'Row houses',
        WoodHouse: 'Wood-frame house',
        Fallingwater: 'Fallingwater',
        School: 'School',
        CondoTower: 'Condo tower',
        TimberOffice: 'Mass timber office tower',
        Factory: 'Industrial building',
    },
    levels: 'Levels',
    levelsAll: 'All levels',
    section: 'Position',
    sectionNorth: 'Section looking north',
    sectionEast: 'Section looking east',
    levelsHint: 'Cut the house at a level, or from top to bottom to see its joints',
    save: 'Save',
    saveHint: 'Save the text of the project in a .vbm file',
    export: 'Export',
    exportHint: 'Export the project to an IFC file, for another BIM tool',
    exported: (name, count, missing) =>
        `${name} exported: ${count} ${count > 1 ? 'objects' : 'object'}` +
        (missing.length > 0 ? `, without ${missing.join(', ')}, to correct in the text` : ''),
    exportEmpty: 'There is nothing to export: the project has no object yet.',
    exportFailed: (reason) => `The project could not be exported: ${reason}`,
    notProject: 'This file is neither a .vbm project nor an IFC.',
    projectOpen: (name) => `${name} open`,
    projectFine: (walls, openings, objects) =>
        `${walls} wall${walls === 1 ? '' : 's'}, ${openings} opening${openings === 1 ? '' : 's'}, ` +
        `${objects} other object${objects === 1 ? '' : 's'}, no problem`,
    projectProblems: (count) => `${count} problem${count === 1 ? '' : 's'} in the text`,
    cut: 'Cut',
    cutHint: 'Cut the model: around the camera, by planes or by a box',
    cutRadius: 'Range',
    cutStarted: 'Cut: bring the camera close to the model, or raise the range.',
    bubble: 'Bubble around the camera',
    cutAway: 'A cut hides this element: move it or remove it, under the Cut button.',
    cuts: {
        addPlane: 'Add a plane',
        addBox: 'Add a box',
        touch: {
            plane: 'Cutting plane: touch the model where to place it.',
            box: 'Cutting box: touch the model where to place it.',
        },
        placed: {
            plane: 'Drag the handle to move the plane. Turn lays it across, then level.',
            box: 'Drag the handle of a face to move it, or the middle one for the whole box.',
        },
        planeNumber: (number) => `Plane ${number}`,
        box: 'Box',
        turn: 'Turn',
        flip: 'Flip',
        remove: 'Remove this cut',
        movePlane: 'Move the cutting plane',
        moveFace: 'Move this face of the box',
        moveBox: 'Move the box',
    },
    measures: {
        title: 'Measure',
        hint: 'Measure a distance in the model',
        first: 'Touch the model at one end of the measure.',
        second: 'Touch the other end.',
        length: (millimetres) => `${Math.round(millimetres)} mm`,
        parts: (level, upright) => `${Math.round(level)} level, ${Math.round(upright)} upright`,
        square: 'square between two faces',
        moveEnd: 'Move this end of the measure',
        remove: 'Remove this measure',
        clear: 'Clear all',
    },
    materials: {
        title: 'Materials',
        hint: 'Change the materials of the project, or add one',
        add: 'Add a material',
        none: 'The project has no material yet.',
        back: 'Back',
        choose: 'Touch to choose another one',
        description: 'Description',
        look: 'Look',
        colour: 'Colour',
        palette: 'Choose another colour',
        finish: 'Finish',
        usual: 'Usual',
        usualFinish: 'Usual',
        noColour: 'None',
        pattern: 'Sizes and laying',
        length: 'Length (mm)',
        height: 'Height (mm)',
        joint: 'Joint (mm)',
        jointColour: 'Colour of the joint',
        laying: 'Laying',
        direction: 'Way of the courses',
        otherColour: 'Chessboard, second colour',
        undo: 'Undo the changes',
        remove: 'Delete',
        places: 'Where it is used',
        unused: 'Nothing uses it yet.',
        usedBySite: 'Objects of the project, placed one by one.',
        useElsewhere: 'Use it elsewhere…',
        whole: 'the whole object',
        search: 'Search: oak, mosaic, glass…',
        family: 'Family',
        allFamilies: (count) => `Every family (${count})`,
        notFound: 'No material of that name.',
        changed: 'The material is changed in the text of the project.',
        added: 'The material is added to the text of the project.',
        removed: 'The material is deleted.',
    },
    notes: {
        title: 'Notes',
        hint: 'Read and leave notes on the model',
        add: 'Add a note',
        touch: 'Touch the model where the note goes.',
        none: 'No notes.',
        field: 'Text of the note',
        save: 'Keep',
        remove: 'Delete',
        cancel: 'Cancel',
        show: 'Show the notes on the model',
        added: 'The note is in the text of the project: Save keeps it with it.',
        addedOnIfc: 'The note is kept on this device, and comes back when this model is opened.',
        changed: 'The note is changed.',
        removed: 'The note is deleted.',
        noGrids: 'The project has no grids or no level to place a note by.',
        notKept: 'The note could not be kept on this device.',
    },
    place: {
        setting: 'Setting',
        settings: {
            'in the city': 'In the city',
            'in the suburbs': 'In the suburbs',
            'in the country': 'In the country',
            'in the forest': 'In the forest',
            'in the mountains': 'In the mountains',
            'by the water': 'By the water',
            'in the desert': 'In the desert',
            'in an industrial park': 'In an industrial park',
        },
        address: 'Address',
        position: 'Position',
        sides: ['N', 'E', 'S', 'W'],
        elevation: 'Elevation of the level 0',
        trueNorth: 'True north',
        turned: (angle) => `${Math.abs(angle)}° to the ${angle < 0 ? 'west' : 'east'} of the north of the plan`,
        climate: 'Climate',
        mean: 'Mean of the year',
        months: [
            ...['January', 'February', 'March', 'April', 'May', 'June'],
            ...['July', 'August', 'September', 'October', 'November', 'December'],
        ],
        precipitation: 'Precipitation',
        snow: 'Snow',
        wind: 'Winds',
        from: {
            north: 'from the north',
            'north-east': 'from the north-east',
            east: 'from the east',
            'south-east': 'from the south-east',
            south: 'from the south',
            'south-west': 'from the south-west',
            west: 'from the west',
            'north-west': 'from the north-west',
        },
        aYear: (amount) => `${amount} a year`,
        design: 'Design data',
        heating: 'Heating',
        degreeDays: 'Degree-days',
        cooling: 'Cooling',
        wetBulb: 'Wet bulb',
        snowLoad: 'Snow on the ground',
        rainLoad: 'Rain in the snow',
        windLoad: 'Pressure of the wind',
    },
    navigator: {
        title: 'Navigator',
        hint: 'Show or hide what the project holds',
        types: 'Types',
        place: 'Place and climate',
        inWall: (wall) => `wall ${wall}`,
        empty: 'Nothing to show: open a project or an example, or write one in the Text tab.',
        hidden: 'This element is hidden: Visibility can show it.',
        notDrawn: 'This element is not drawn: see the problems of the text.',
        kinds: {
            wall: 'Walls',
            door: 'Doors',
            window: 'Windows',
            roof: 'Roofs',
            glazing: 'Glazings',
            slab: 'Slabs',
            parapet: 'Parapets',
            column: 'Columns',
            beam: 'Beams',
            slope: 'Slopes',
            stair: 'Stairs',
            footing: 'Footings',
            plate: 'Plates',
            flashing: 'Flashings',
            anchor: 'Anchors',
            pipe: 'Pipes',
            duct: 'Ducts',
            cable: 'Cables',
            device: 'Devices',
            curb: 'Curbs',
            marking: 'Markings',
            furniture: 'Furniture',
            mass: 'Masses',
            terrain: 'Terrain',
            water: 'Water',
            waterfall: 'Waterfalls',
            rock: 'Rocks',
            tree: 'Trees',
            woods: 'Woods',
        },
    },
    versions: {
        title: 'Versions',
        hint: 'See the history of the project, change its branch and compare two versions',
        onDevice:
            'This project is only on this device. Kept in a GitHub repository, each save becomes a version to see again here.',
        loading: 'Reading the history…',
        comparing: 'Comparing the versions…',
        branch: 'Branch',
        otherBranches: 'Other branches',
        notOnBranch: (branch) => `This project is not on the branch ${branch}.`,
        before: 'Before',
        after: 'After',
        sides: 'Version shown',
        compare: 'Compare',
        history: 'Touch a version to see what it changed',
        older: 'Older versions',
        trama: 'See the graph in Trama',
        present: 'Present text, not saved',
        saved: 'Last save',
        unsaved: 'Changes not saved',
        unsavedHint: 'Since the last save',
        previous: 'Version before',
        between: (before, after) => `From “${before}” to “${after}”`,
        same: 'The building is the same in both versions.',
        counts: {
            added: (count) => `${count} added`,
            changed: (count) => `${count} changed`,
            removed: (count) => `${count} removed`,
        },
        aspects: {
            place: 'position',
            size: 'dimensions',
            make: 'composition',
            properties: 'properties',
            name: 'name',
        },
        touched: (name, status, aspects) =>
            `${name}: ${status ? { added: 'added', changed: `changed (${aspects})`, removed: 'removed' }[status] : 'unchanged'}`,
        unread: (count) =>
            `Ordito does not understand ${count} line${count > 1 ? 's' : ''} of these versions: the comparison may not be complete.`,
        leave: 'Done',
        newBranch: 'New branch',
        branchName: 'Name',
        branchHint: 'larger-kitchen',
        nameless: 'Give the branch a name with at least one letter or digit.',
        make: 'Create',
        making: 'Making the branch…',
        cancel: 'Cancel',
        made: (branch) => `You are on the branch ${branch}. Save writes there; the other branches do not change.`,
        abandon: 'Abandon this branch',
        abandoning: {
            title: 'Abandon the branch',
            message: (branch, main, count, isChanged) =>
                `The branch ${branch} will be deleted from GitHub for the whole repository, and the project will go back to ${main}. ` +
                (count > 0
                    ? `${count} version${count > 1 ? 's' : ''} of this branch ${count > 1 ? 'are' : 'is'} not in ${main}. `
                    : `All its versions are already in ${main}. `) +
                (isChanged ? 'Your changes that are not saved will be lost.' : ''),
            go: 'Abandon',
            cancel: 'Keep',
        },
        abandoned: (branch) => `The branch ${branch} is abandoned.`,
        bringBack: 'Bring it back',
        broughtBack: (branch) => `The branch ${branch} is back.`,
        undo: 'Undo these changes',
        undone: 'Changes undone, to be saved as a new version',
        undoneAlready: 'These changes are no longer in the text.',
        cannotUndo: 'Later changes depend on these: undo the later ones first, or go back to the whole version.',
        restore: { before: 'Go back to the version before', after: 'Go back to the version after' },
        restored: 'Version taken back, to be saved as a new version',
        restoring: {
            title: 'Changes not saved',
            message: 'The project has changes that are not saved. This version will replace them.',
            go: 'Replace',
            cancel: 'Cancel',
        },
    },
    visibility: {
        title: 'Visibility',
        hint: 'Choose what is visible, and the display mode',
        showAll: 'Show all',
        showAllHint: 'Show again all that is hidden',
        all: 'All',
        display: 'Display mode',
        modes: { materials: 'Materials', colours: 'Colours', hidden: 'Hidden lines', wires: 'Wireframe' },
        references: { grids: 'Grids', levels: 'Levels' },
        drawing: 'Preparing the lines…',
        appearance: 'Transparency and tint',
        transparency: 'Transparency',
        tint: 'Tint',
        noTint: 'No tint',
        otherTint: 'Another tint',
        clearAppearances: 'Original look',
        clearAppearancesHint: 'Remove every transparency and every tint',
        facets: {
            element: 'Elements set one by one',
            layer: 'Layers set one by one',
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
            slope: 'Slope',
            stair: 'Stair',
            furniture: 'Furniture',
            mass: 'Mass',
            terrain: 'Terrain',
            water: 'Water',
            waterfall: 'Waterfall',
            rock: 'Rock',
            tree: 'Tree',
            woods: 'Woods',
            footing: 'Footing',
            plate: 'Plate',
            flashing: 'Flashing',
            anchor: 'Anchor',
            pipe: 'Pipe',
            duct: 'Duct',
            cable: 'Cable',
            device: 'Device',
            curb: 'Curb',
            marking: 'Marking',
        },
    },
    walk: 'Walk',
    walkHint: 'Visit the model on foot',
    ghost: 'Go through',
    ghostHint: 'Go through the walls and the objects during the visit',
    ghostOn: 'The walls and the objects no longer stop you; the floors still carry you.',
    ghostOff: 'The walls and the objects stop you again.',
    walkPreparing: 'Preparing the visit…',
    eyeHeight: 'Eye height',
    walkStartedTouch: 'Walk: slide a finger on the left of the view to move, on the right to look around.',
    walkStartedNoSticks: 'Walk: turn on the sticks, in the settings on the view, to move with the fingers.',
    sticks: 'Sticks',
    sticksOn: 'Sticks: slide a finger on the left of the view to move, on the right to look around.',
    sticksOff: 'No sticks: one finger turns the view, two fingers slide it or bring it closer.',
    sensitivity: 'Set the sticks and the sensitivity',
    sensitivityMove: 'Movement',
    sensitivityLook: 'Look',
    walkStartedKeys: 'Walk: WASD or the arrows to move, Shift to run, drag to look around.',
    claude: {
        hint: 'Let Claude read and change this project live',
        title: 'Connect Claude',
        intro:
            'Claude will be able to read and change this project, and the 3D view will follow. The text of the project goes ' +
            'through the connector of Ordito, which keeps a copy until you disconnect it.',
        address: 'Address of the connector',
        copy: 'Copy',
        copied: 'Copied',
        steps: [
            'Open the connectors of Claude',
            'Press "+ Add", then "Add custom connector".',
            'Paste this address, and choose "No sign-in" if Claude asks how to sign in.',
            'In a chat with Claude, ask for instance: "Read my Ordito project".',
        ],
        secret: 'Keep this address to yourself: whoever has it can read and change the project.',
        connect: 'Connect',
        disconnect: 'Disconnect',
        close: 'Close',
        states: {
            off: 'Not connected',
            opening: 'Connecting…',
            open: 'Connected: Claude sees this project.',
            tooLong: 'This project is too long to be sent to Claude.',
        },
        changed: 'Claude changed the project',
        clash: 'Claude changed the project at the same time as you; Undo (Ctrl+Z) gives your text back',
    },
    home: {
        hint: 'Go to the home page',
        lead: 'Draw a building by describing it in words.',
        resume: 'Resume',
        open: 'Open',
        onDevice: 'On this device',
        notSaved: 'not saved',
        repositories: 'Projects on GitHub',
        loading: 'Looking for your repositories…',
        why: 'Connect GitHub to open your projects on all your devices and keep each of their versions.',
        connect: 'Connect GitHub',
        leave: 'Sign out',
        again: 'Try again',
        choose: 'Choose the repositories',
        connected: (login, count) => `${login} · ${count} ${count === 1 ? 'repository' : 'repositories'}`,
        notInstalled: (login) => `${login} is connected. Now choose the repositories that Ordito may see.`,
        outcomes: {
            refused: 'The connection was refused on GitHub. Nothing was shared.',
            failed: 'The connection to GitHub did not succeed. Try again.',
        },
        search: 'Find a repository',
        private: 'private',
        reading: 'Reading the repository…',
        noProject: 'This repository holds no .vbm project.',
        makeHere: 'Make a project here',
        newProject: 'New project',
        name: 'Name',
        nameHint: 'Tremblay house',
        nameless: 'Give the project a name with at least one letter or digit.',
        where: 'Where to keep it',
        newRepository: (owner) => `New repository of ${owner}`,
        existing: 'In an existing repository',
        privateRepository: 'Private repository',
        make: 'Create',
        making: 'Making the project on GitHub…',
        openFile: 'Open a .vbm or IFC file',
        firstCommit: (name) => `Create the project ${name}`,
        commit: (file) => `Change ${file}`,
        saveHint: 'Save a new version of the project on GitHub',
        saving: 'Saving on GitHub…',
        saved: (place) => `Saved on GitHub, in ${place}`,
        renewed: 'The project was updated from GitHub',
        replace: {
            title: 'Project not saved',
            message: (name) => `${name} has changes that are not saved. They will be replaced.`,
            save: 'Save first',
            go: 'Replace',
            cancel: 'Cancel',
        },
        clash: {
            title: 'The project changed on GitHub',
            message:
                'The file was changed elsewhere since you opened it. If you keep your text, the other version stays in ' +
                'the history of GitHub.',
            mine: 'Keep my text',
            theirs: 'Take the one of GitHub',
            cancel: 'Cancel',
        },
        problems: {
            signedOut:
                'GitHub is no longer connected. Connect it again from the home page; your text stays on this device.',
            notReady: 'The connection to GitHub is coming soon.',
            offline: 'GitHub does not answer. Check the network; your text stays on this device.',
            missing: 'This repository or file cannot be found, or Ordito may not see it.',
            forbidden: 'GitHub does not let Ordito do this. Check the repositories chosen and your right to write.',
            clash: 'The project changed on GitHub in the meantime. Try again.',
            taken: 'This name is already taken. Choose another one.',
        },
        otherProblem: (reason) => `GitHub refused: ${reason}`,
    },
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
            slope: 'Slope',
            stair: 'Stair',
            furniture: 'Furniture',
            mass: 'Mass',
            terrain: 'Terrain',
            water: 'Water',
            waterfall: 'Waterfall',
            rock: 'Rock',
            tree: 'Tree',
            woods: 'Woods',
            footing: 'Footing',
            plate: 'Plate',
            flashing: 'Flashing',
            anchor: 'Anchor',
            pipe: 'Pipe',
            duct: 'Duct',
            cable: 'Cable',
            device: 'Device',
            curb: 'Curb',
            marking: 'Marking',
        },
        type: 'Type',
        level: 'Level',
        length: 'Length',
        height: 'Height',
        width: 'Width',
        thickness: 'Thickness',
        path: 'Path',
        axis: 'On the axis',
        justify: { exterior: 'exterior face', interior: 'interior face', centre: 'centre', structure: 'structure' },
        inWall: 'In the wall',
        sill: 'Sill',
        lintel: 'Lintel',
        doubled: 'Doubled studs',
        sliding: 'Sliding',
        threshold: 'Threshold',
        aluminium: 'aluminium',
        pitch: 'Pitch',
        overhang: 'Overhang',
        ridge: 'Ridge',
        layers: 'Layers, from the outside in',
        hide: 'Hide',
        hideElement: 'Hide this element',
        show: 'Show',
        everywhere: (type) => `In everything of ${type}`,
        appearance: 'Transparency and tint',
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
            unknownSlope: `there is no slope ${first}`,
            noSlopeAbove: `none of the slopes named passes over the wall ${first}`,
            misplaced: `this line is not in its place here: "${first}"`,
            emptyWall: `the wall ${first} has no length`,
            openingOutside: `${first} goes past the wall ${second}`,
            openingTooHigh: `${first} is higher than the wall ${second}`,
            lintelTooHigh: `the lintel of ${first} does not fit under the top plate of the wall ${second}`,
            noSize: `the type ${first} has no geometry`,
            unknownMaterial: `there is no material ${first}`,
            outOfRange: `${first} is over the limit of this angle`,
            unknownColour: `I do not know the colour ${first}`,
            unknownLook: `I do not know the look ${first}`,
            missingPart: `${first} is missing ${partsEnglish[second] ?? second}`,
            noContours: `the terrain ${first} has no contour line`,
            studsTooClose: `these pieces touch each other: "${first}"`,
            unknownClass: `I cannot export this object in the class ${first}`,
        }
        return `Line ${line}: ${sentences[code]}`
    },
}

/** The language of the device: French when it asks for French, English otherwise. */
export const language: 'fr' | 'en' = navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en'

/** The words of the interface in the language of the device. */
export const text: Words = language === 'fr' ? french : english
