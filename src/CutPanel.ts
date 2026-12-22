// CutPanel.ts - the list of the cuts placed in the model, with what turns, flips and removes each one
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { make, makeButton } from './Element'
import type { Cut, CutKind, Sections } from './Sections'
import { text } from './Text'

/** The list of the cuts, and the buttons that place a new one. */
export class CutPanel {
    /**
     * @param list - The element of the list.
     * @param buttons - The button that places each kind of cut.
     * @param sections - The cuts.
     * @param say - Shows a message to the person.
     */
    constructor(
        private readonly list: HTMLElement,
        private readonly buttons: Record<CutKind, HTMLButtonElement>,
        private readonly sections: Sections,
        private readonly say: (message: string) => void,
    ) {
        for (const kind of ['plane', 'box'] as const) {
            buttons[kind].addEventListener('click', () => {
                sections.placing = sections.placing === kind ? undefined : kind
                say(sections.placing ? text.cuts.touch[kind] : '')
                this.renew()
            })
        }
        this.renew()
    }

    /** Shows the cuts as they now are. */
    renew(): void {
        const { cuts, placing, hasBox } = this.sections
        for (const kind of ['plane', 'box'] as const) {
            this.buttons[kind].setAttribute('aria-pressed', String(placing === kind))
        }
        this.buttons.box.disabled = hasBox
        const planes = cuts.filter((cut) => cut.kind === 'plane')
        this.list.replaceChildren(...cuts.map((cut) => this.line(cut, planes.indexOf(cut) + 1)))
        // The number of a plane is on its handle too, to tell which is which.
        planes.forEach((cut, index) => (cut.handles[0].button.dataset.number = String(index + 1)))
    }

    /** Says what the handles do, once a cut is placed. */
    sayPlaced(kind: CutKind): void {
        this.say(text.cuts.placed[kind])
    }

    // Makes the line of a cut.
    private line(cut: Cut, number: number): HTMLElement {
        const line = make('li', '')
        const { turn, flip } = cut
        line.append(make('span', cut.kind === 'plane' ? text.cuts.planeNumber(number) : text.cuts.box))
        if (turn && flip) {
            line.append(makeButton(text.cuts.turn, turn), makeButton(text.cuts.flip, flip))
        }
        const remove = makeButton('×', () => this.sections.remove(cut), 'button remove')
        remove.title = text.cuts.remove
        remove.ariaLabel = text.cuts.remove
        line.append(remove)
        return line
    }
}
