// Text.ts - the words Ordito shows, in French and in English
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { ProblemCode } from './Language/Model'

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
    save: string
    saveHint: string
    notProject: string
    projectOpen: (name: string) => string
    projectFine: (walls: number, openings: number) => string
    projectProblems: (count: number) => string
    grammarFailed: (reason: string) => string
    /** The sentence of a problem found by the check, with the line it is on (from 1). */
    problem: (code: ProblemCode, words: string[], line: number) => string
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
    example: 'Exemple',
    exampleHint: "Remplacer le texte par la petite maison d'exemple",
    save: 'Enregistrer',
    saveHint: 'Enregistrer le texte du projet dans un fichier .vbm',
    notProject: "Ce fichier n'est ni un projet .vbm ni un IFC.",
    projectOpen: (name) => `${name} ouvert`,
    projectFine: (walls, openings) =>
        `${walls} mur${walls > 1 ? 's' : ''}, ${openings} ouverture${openings > 1 ? 's' : ''}, aucun problème`,
    projectProblems: (count) => `${count} problème${count > 1 ? 's' : ''} dans le texte`,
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
    example: 'Example',
    exampleHint: 'Replace the text with the small example house',
    save: 'Save',
    saveHint: 'Save the text of the project in a .vbm file',
    notProject: 'This file is neither a .vbm project nor an IFC.',
    projectOpen: (name) => `${name} open`,
    projectFine: (walls, openings) =>
        `${walls} wall${walls === 1 ? '' : 's'}, ${openings} opening${openings === 1 ? '' : 's'}, no problem`,
    projectProblems: (count) => `${count} problem${count === 1 ? '' : 's'} in the text`,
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
        }
        return `Line ${line}: ${sentences[code]}`
    },
}

/** The language of the device: French when it asks for French, English otherwise. */
export const language: 'fr' | 'en' = navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en'

/** The words of the interface in the language of the device. */
export const text: Words = language === 'fr' ? french : english
