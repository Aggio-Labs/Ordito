// Main.ts - the entry of Ordito: the page, the buttons and the opening of a file
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import "./Style.css";
import { language, text } from "./Text";
import { Viewer } from "./Viewer";

/** Finds an element of index.html that the application needs. */
function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (!found) {
        throw new Error(`index.html has no element #${id}`);
    }
    return found as T;
}

const view = element<HTMLDivElement>("view");
const fileInput = element<HTMLInputElement>("file");
const openLabel = element<HTMLLabelElement>("open");
const fitButton = element<HTMLButtonElement>("fit");
const emptyBox = element<HTMLDivElement>("empty");
const status = element<HTMLParagraphElement>("status");

document.documentElement.lang = language;
element("open-text").textContent = text.open;
openLabel.title = text.openHint;
fitButton.textContent = text.fit;
element("empty-title").textContent = text.empty;
element("empty-hint").textContent = text.emptyHint;

const viewer = new Viewer(view);

/** Shows a message in the status bar; an error stays until the next one. */
function show(message: string, isError = false): void {
    status.textContent = message;
    status.classList.toggle("error", isError);
}

/** Opens a file chosen or dropped by the user, if it is an IFC. */
async function openFile(file: File): Promise<void> {
    if (!file.name.toLowerCase().endsWith(".ifc")) {
        show(text.notIfc, true);
        return;
    }
    try {
        show(text.loading);
        const bytes = new Uint8Array(await file.arrayBuffer());
        await viewer.open(bytes, file.name, (share) => show(text.converting(Math.round(share * 100))));
        emptyBox.hidden = true;
        fitButton.disabled = false;
        show(text.loaded(file.name));
    } catch (error) {
        show(text.failed(error instanceof Error ? error.message : String(error)), true);
    }
}

fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file) {
        void openFile(file);
    }
    fileInput.value = "";
});

fitButton.addEventListener("click", () => void viewer.fitAll());

// A file dropped anywhere on the page is opened.
document.addEventListener("dragover", (event) => event.preventDefault());
document.addEventListener("drop", (event) => {
    event.preventDefault();
    const file = event.dataTransfer?.files[0];
    if (file) {
        void openFile(file);
    }
});
