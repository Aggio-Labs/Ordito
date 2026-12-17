// Text.ts - the words Ordito shows, in French and in English
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** The words of the interface, one entry per thing shown. */
interface Words {
    open: string;
    openHint: string;
    empty: string;
    emptyHint: string;
    loading: string;
    converting: (percent: number) => string;
    loaded: (name: string) => string;
    notIfc: string;
    failed: (reason: string) => string;
    fit: string;
}

const french: Words = {
    open: "Ouvrir un IFC",
    openHint: "Choisir un fichier IFC sur cet appareil",
    empty: "Aucun modèle ouvert",
    emptyHint: "Choisissez un fichier IFC, ou glissez-le ici.",
    loading: "Lecture du fichier…",
    converting: (percent) => `Préparation du modèle… ${percent} %`,
    loaded: (name) => `${name} ouvert`,
    notIfc: "Ce fichier n'est pas un IFC.",
    failed: (reason) => `Le modèle n'a pas pu être ouvert : ${reason}`,
    fit: "Voir tout",
};

const english: Words = {
    open: "Open an IFC",
    openHint: "Choose an IFC file on this device",
    empty: "No model open",
    emptyHint: "Choose an IFC file, or drop it here.",
    loading: "Reading the file…",
    converting: (percent) => `Preparing the model… ${percent}%`,
    loaded: (name) => `${name} open`,
    notIfc: "This file is not an IFC.",
    failed: (reason) => `The model could not be opened: ${reason}`,
    fit: "Show all",
};

/** The language of the device: French when it asks for French, English otherwise. */
export const language: "fr" | "en" = navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";

/** The words of the interface in the language of the device. */
export const text: Words = language === "fr" ? french : english;
