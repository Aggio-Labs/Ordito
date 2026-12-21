// Language/Parser.ts - reads the text of Voice Building Modeling with its grammar for Tree-sitter,
// built in WebAssembly (npm run grammar:wasm), and finds the category of each word to colour
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { Language, Parser, Query, type Tree } from 'web-tree-sitter'
import runtimeUrl from 'web-tree-sitter/web-tree-sitter.wasm?url'
import highlights from '../../Language/Grammar/queries/highlights.scm?raw'

/** A category of words of the language, as Language/README.md names them. */
export type Category = 'kind' | 'name' | 'reference' | 'value' | 'text' | 'link' | 'comment' | 'ifc'

/** A run of text of one category, between two offsets of the text (in UTF-16 code units). */
export interface Run {
    from: number
    to: number
    category: Category
}

/** The parser of the language and its query of highlights, once loaded. */
export class VbmParser {
    private constructor(
        private readonly parser: Parser,
        private readonly query: Query,
    ) {}

    /** Loads the runtime of Tree-sitter and the grammar, served with the application. */
    static async load(): Promise<VbmParser> {
        await Parser.init({ locateFile: () => runtimeUrl })
        const grammarUrl = new URL(`${import.meta.env.BASE_URL}tree-sitter-vbm.wasm`, window.location.href)
        const language = await Language.load(grammarUrl.href)
        const parser = new Parser()
        parser.setLanguage(language)
        return new VbmParser(parser, new Query(language, highlights))
    }

    /**
     * Reads a text into its syntax tree.
     *
     * @param source - The text of a .vbm file.
     */
    parse(source: string): Tree {
        const tree = this.parser.parse(source)
        if (!tree) {
            throw new Error('Tree-sitter gave no tree')
        }
        return tree
    }

    /**
     * Gives each word of a text its category, as runs that do not overlap: where two captures
     * cover the same text, the narrower one wins, and for the same node the first pattern.
     *
     * @param tree - The syntax tree of the text.
     * @param length - The length of the text.
     */
    runs(tree: Tree, length: number): Run[] {
        const captures = this.query
            .captures(tree.rootNode)
            .map((capture) => ({
                from: capture.node.startIndex,
                to: capture.node.endIndex,
                category: capture.name as Category,
                pattern: capture.patternIndex,
            }))
            .sort((a, b) => b.to - b.from - (a.to - a.from) || b.pattern - a.pattern)
        const painted = new Array<Category | undefined>(length)
        for (const capture of captures) {
            painted.fill(capture.category, capture.from, Math.min(capture.to, length))
        }
        const runs: Run[] = []
        let start = 0
        for (let index = 1; index <= length; index++) {
            if (index === length || painted[index] !== painted[start]) {
                const category = painted[start]
                if (category) {
                    runs.push({ from: start, to: index, category })
                }
                start = index
            }
        }
        return runs
    }
}
