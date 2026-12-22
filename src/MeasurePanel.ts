// MeasurePanel.ts - the list of the measures taken in the model, with what each one says
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { make, makeButton } from './Element'
import type { Length, Measures } from './Measures'
import { text } from './Text'

/** A part of a length shorter than this is not said, in millimetres. */
const leastPart = 1

/** The list of the measures. */
export class MeasurePanel {
    /**
     * @param list - The element of the list.
     * @param hint - The element that says what the next touch does.
     * @param clear - The button that takes every measure away.
     * @param measures - The measures.
     */
    constructor(
        private readonly list: HTMLElement,
        private readonly hint: HTMLElement,
        private readonly clear: HTMLButtonElement,
        private readonly measures: Measures,
    ) {
        clear.addEventListener('click', () => measures.clear())
        this.renew()
    }

    /** Shows the measures as they now are. */
    renew(): void {
        const taken = this.measures.all.filter(({ length }) => length !== undefined)
        this.hint.textContent = this.measures.isWaiting ? text.measures.second : text.measures.first
        this.clear.hidden = taken.length < 2
        this.list.replaceChildren(
            ...taken.map((measure) => {
                const line = make('li', '')
                const words = make('span', '')
                const { length } = measure
                if (length) {
                    words.append(make('strong', text.measures.length(length.whole)), make('small', partsOf(length)))
                }
                const remove = makeButton('×', () => this.measures.remove(measure), 'button remove')
                remove.title = text.measures.remove
                remove.ariaLabel = text.measures.remove
                line.append(words, remove)
                return line
            }),
        )
    }
}

// Says how a measure was taken, and how much of it is level and upright when it is neither.
function partsOf({ level, upright, isSquare }: Length): string {
    const isSlanted = level >= leastPart && upright >= leastPart
    return [isSquare ? text.measures.square : '', isSlanted ? text.measures.parts(level, upright) : '']
        .filter(Boolean)
        .join(' · ')
}
