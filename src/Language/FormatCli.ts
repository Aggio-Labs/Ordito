// Language/FormatCli.ts - formats .vbm files in place, or writes them in the other language:
//   npm run vbm:format -- <file>...
//   npm run vbm:format -- --to en <file.fr.vbm> <file.en.vbm>
// The grammar must be built first (npm run grammar:wasm).
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { Language, Parser } from 'web-tree-sitter'
import { format } from './Format.ts'

const { values, positionals } = parseArgs({ options: { to: { type: 'string' } }, allowPositionals: true })
const isUsed = values.to === undefined ? positionals.length > 0 : positionals.length === 2
if (!isUsed || (values.to !== undefined && values.to !== 'fr' && values.to !== 'en')) {
    console.error('Usage: npm run vbm:format -- <file>...  or  -- --to fr|en <file read> <file written>')
    process.exit(2)
}
await Parser.init()
const parser = new Parser()
parser.setLanguage(await Language.load(new URL('../../public/tree-sitter-vbm.wasm', import.meta.url).pathname))

for (const file of values.to === undefined ? positionals : positionals.slice(0, 1)) {
    const source = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n')
    const tree = parser.parse(source)
    if (!tree) {
        throw new Error(`Tree-sitter gave no tree for ${file}`)
    }
    if (tree.rootNode.hasError) {
        console.warn(`${file}: some lines cannot be read; their words are kept as they are`)
    }
    const text = format(tree, source, values.to)
    const target = values.to === undefined ? file : positionals[1]
    if (target !== file || text !== source) {
        await writeFile(target, text)
        console.log(`${target}: written`)
    }
}
