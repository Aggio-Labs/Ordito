// Element.ts - finds the elements of index.html, and makes new ones
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** Finds an element of index.html that the application needs. */
export function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id)
    if (!found) {
        throw new Error(`index.html has no element #${id}`)
    }
    return found as T
}

/** Makes an element that shows a text, of a class when one is given. */
export function make<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    words: string,
    className = '',
): HTMLElementTagNameMap[K] {
    const made = document.createElement(tag)
    made.textContent = words
    made.className = className
    return made
}

/** Makes a button that shows a text and does something when it is pressed. */
export function makeButton(words: string, press: () => void, className = 'button'): HTMLButtonElement {
    const button = make('button', words, className)
    button.type = 'button'
    button.addEventListener('click', press)
    return button
}
