// Editor.ts - the text editor of a .vbm project: CodeMirror, coloured by the grammar of Voice
// Building Modeling, with the problems of the check underlined
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { defaultKeymap, history, historyKeymap, indentLess, indentMore, isolateHistory } from '@codemirror/commands'
import { EditorState, StateEffect, StateField, type Range } from '@codemirror/state'
import { Decoration, EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import type { Run } from './Language/Parser'

/** Sets the colours and underlines shown, worked out from the last reading of the text. */
const setMarks = StateEffect.define<Range<Decoration>[]>()

/** The colours and underlines shown, moved along with the text until the next reading. */
const marks = StateField.define({
    create: () => Decoration.none,
    update(value, transaction) {
        let next = value.map(transaction.changes)
        for (const effect of transaction.effects) {
            if (effect.is(setMarks)) {
                next = Decoration.set(effect.value, true)
            }
        }
        return next
    },
    provide: (field) => EditorView.decorations.from(field),
})

/** A problem to underline, between two offsets of the text. */
export interface Underline {
    from: number
    to: number
    message: string
}

/** The editor of the text of a project. */
export class Editor {
    private readonly view: EditorView

    /**
     * @param container - The element the editor fills.
     * @param onChange - Called with the whole text after each change.
     */
    constructor(container: HTMLElement, onChange: (text: string) => void) {
        this.view = new EditorView({
            parent: container,
            state: EditorState.create({
                doc: '',
                extensions: [
                    lineNumbers(),
                    history(),
                    drawSelection(),
                    highlightActiveLine(),
                    // Tab indents by 4 spaces, as the language asks; Shift+Tab takes them back.
                    EditorState.tabSize.of(4),
                    keymap.of([{ key: 'Tab', run: indentMore, shift: indentLess }, ...defaultKeymap, ...historyKeymap]),
                    EditorView.lineWrapping,
                    marks,
                    EditorView.updateListener.of((update) => {
                        if (update.docChanged) {
                            onChange(update.state.doc.toString())
                        }
                    }),
                ],
            }),
        })
    }

    /** The whole text. */
    get text(): string {
        return this.view.state.doc.toString()
    }

    /** Replaces the whole text, as when a file is opened. */
    set text(value: string) {
        this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: value } })
    }

    /**
     * Turns the text into another by the parts that differ only, so that the cursor and the lines
     * shown stay where they are; it is undone in one step.
     *
     * @param value - The whole new text.
     */
    revise(value: string): void {
        const before = this.text
        const after = value.replaceAll('\r\n', '\n')
        const whole = differenceOf(before, after, 0)
        if (!whole) {
            return
        }
        // Where as many lines are left, as when the text is formatted, each one is changed apart.
        const from = before.lastIndexOf('\n', whole.from - 1) + 1
        const [old, next] = [before.slice(from).split('\n'), after.slice(from).split('\n')]
        const changes: Change[] = []
        if (old.length === next.length) {
            let start = from
            for (const [index, line] of old.entries()) {
                const change = differenceOf(line, next[index], start)
                if (change) {
                    changes.push(change)
                }
                start += line.length + 1
            }
        } else {
            changes.push(whole)
        }
        this.view.dispatch({ changes, annotations: isolateHistory.of('full') })
    }

    /**
     * Shows the colours of the words and underlines the problems.
     *
     * @param runs - The categories of the words, from VbmParser.runs.
     * @param underlines - The parts of the text the check found wrong.
     */
    show(runs: Run[], underlines: Underline[]): void {
        const length = this.view.state.doc.length
        const ranges: Range<Decoration>[] = runs
            .filter((run) => run.to <= length)
            .map((run) => Decoration.mark({ class: `vbm-${run.category}` }).range(run.from, run.to))
        for (const underline of underlines) {
            const from = Math.min(underline.from, length)
            const to = Math.min(Math.max(underline.to, from + 1), length)
            if (to > from) {
                ranges.push(
                    Decoration.mark({ class: 'vbm-problem', attributes: { title: underline.message } }).range(from, to),
                )
            }
        }
        this.view.dispatch({ effects: setMarks.of(ranges) })
    }

    /** Puts the cursor at the start of a line (from 0) and shows it. */
    goToLine(line: number): void {
        const target = this.view.state.doc.line(Math.min(line + 1, this.view.state.doc.lines))
        this.view.dispatch({ selection: { anchor: target.from }, scrollIntoView: true })
        this.view.focus()
    }
}

/** A part of the text put in the place of another. */
interface Change {
    from: number
    to: number
    insert: string
}

// The part that differs between two texts, the first one starting at an offset; undefined when they
// are the same.
function differenceOf(before: string, after: string, offset: number): Change | undefined {
    if (before === after) {
        return undefined
    }
    const shortest = Math.min(before.length, after.length)
    let start = 0
    while (start < shortest && before[start] === after[start]) {
        start++
    }
    let end = 0
    while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) {
        end++
    }
    return { from: offset + start, to: offset + before.length - end, insert: after.slice(start, after.length - end) }
}
