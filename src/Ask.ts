// Ask.ts - the window that asks the person to choose before something is replaced
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { element, makeButton } from './Element'

/**
 * Asks a question, and gives the answer chosen; undefined when the window is closed without one.
 *
 * @param title - What the question is about.
 * @param message - The question.
 * @param answers - The words of each answer, by what it gives; the first one is the main one.
 * @param cancel - The words of the button that closes the window.
 */
export function ask<T extends string>(
    title: string,
    message: string,
    answers: Record<T, string>,
    cancel: string,
): Promise<T | undefined> {
    const dialog = element<HTMLDialogElement>('ask-dialog')
    element('ask-title').textContent = title
    element('ask-message').textContent = message
    const { promise, resolve } = Promise.withResolvers<T | undefined>()
    const buttons = (Object.keys(answers) as T[]).map((name, index) =>
        makeButton(
            answers[name],
            () => {
                resolve(name)
                dialog.close()
            },
            index === 0 ? 'button primary' : 'button',
        ),
    )
    element('ask-buttons').replaceChildren(
        ...buttons,
        makeButton(cancel, () => dialog.close()),
    )
    // Closed by the key Escape too; an answer already given stands.
    dialog.addEventListener('close', () => resolve(undefined), { once: true })
    dialog.showModal()
    return promise
}
