// Reader.ts - reads a text of Voice Building Modeling in the Worker, with the grammar and the
// check of the application, and lists its problems for Claude
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { Language, Parser } from 'web-tree-sitter'
import runtime from 'web-tree-sitter/web-tree-sitter.wasm'
import grammar from '../public/tree-sitter-vbm.wasm'
import { read } from '../src/Language/Model'

/** The parser, loaded at the first reading and kept while the Worker lives. */
let loading: Promise<Parser> | undefined

/**
 * Lists the problems of a text, one line each: the line, the code of the problem, the words at
 * fault, then the line as it is written.
 *
 * @param source - The text of a .vbm file.
 */
export async function problemsOf(source: string): Promise<string[]> {
    loading ??= load()
    const parser = await loading
    const tree = parser.parse(source)
    if (!tree) {
        throw new Error('Tree-sitter gave no tree')
    }
    try {
        const lines = source.split('\n')
        return read(tree).problems.map(
            (problem) =>
                `line ${problem.line + 1}: ${problem.code} (${problem.words.join(', ')}): ${lines[problem.line]?.trim() ?? ''}`,
        )
    } finally {
        tree.delete()
    }
}

// Loads the runtime of Tree-sitter and the grammar. A Worker may not compile WebAssembly while it
// runs, so both are modules compiled when it is published.
async function load(): Promise<Parser> {
    await Parser.init({
        instantiateWasm(
            imports: WebAssembly.Imports,
            receive: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void,
        ) {
            receive(new WebAssembly.Instance(runtime, imports), runtime)
        },
    })
    const parser = new Parser()
    parser.setLanguage(Language.loadSync(grammar))
    return parser
}
