// Notes.test.ts - tries the notes written in the text of a project from a place of the 3D view: where
// their line goes, what it says, and that the rest of the text stays as it is (npm run language:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { Language, Parser } from 'web-tree-sitter'
import type { pointOf, read } from '../Model'
import { format } from '../Format.ts'
import { addNote, changeNote, removeNote } from '../Notes.ts'

const root = new URL('../../../', import.meta.url)
// Vite reads the code of the application as the page does.
const server = await createServer({
    root: root.pathname,
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    logLevel: 'error',
})
after(() => server.close())
const model = (await server.ssrLoadModule('/src/Language/Model.ts')) as { read: typeof read; pointOf: typeof pointOf }

await Parser.init()
const parser = new Parser()
parser.setLanguage(await Language.load(new URL('public/tree-sitter-vbm.wasm', root).pathname))

const example = (language: string): Promise<string> =>
    readFile(new URL(`Language/Examples/SmallHouse.${language}.vbm`, root), 'utf8')

// Reads a text: its tree, and its project when it has no problem.
function readText(source: string): {
    tree: NonNullable<ReturnType<Parser['parse']>>
    project: ReturnType<typeof read>['project']
} {
    const tree = parser.parse(source)
    assert.ok(tree)
    const { project, problems } = model.read(tree)
    assert.deepEqual(problems, [])
    return { tree, project }
}

// Adds a note, and reads it back.
function added(source: string, words: string, spot: { x: number; y: number; z: number }) {
    const { tree, project } = readText(source)
    const made = addNote(tree, source, project, words, spot)
    assert.ok(made)
    const again = readText(made.source)
    const note = again.project.notes.find(({ name }) => name === made.name)
    assert.ok(note)
    return { ...made, tree: again.tree, project: again.project, note }
}

void test('a note is written on the level under it, and read back at its place', async () => {
    for (const language of ['fr', 'en']) {
        const source = await example(language)
        for (const spot of [
            { x: 5751, y: -3, z: 900 },
            { x: 9000, y: 8200, z: 2700 },
            { x: 0, y: 8000, z: 4000 },
            { x: 120, y: 40, z: -350 },
        ]) {
            const { source: written, note, project, tree } = added(source, 'À voir', spot)
            const level = project.levels.find(({ name }) => name === note.level)
            assert.ok(level)
            assert.equal(level.name, spot.z >= 2700 ? 'toit' : 'rdc')
            const point = model.pointOf(project, note.place)
            assert.deepEqual({ ...point, z: level.elevation + note.place.up }, spot)
            assert.equal(written.split('\n').length, source.split('\n').length + 1)
            assert.equal(format(tree, written), written, 'it is written as the formatter writes it')
        }
    }
})

void test('a note added then removed leaves the text as it was', async () => {
    const source = await example('fr')
    const { source: written, name, tree } = added(source, 'Fissure', { x: 1, y: 2, z: 3 })
    assert.equal(name, 'N-2')
    assert.equal(removeNote(tree, written, name), source)
})

void test('what a person writes stays one text, whatever its parentheses and its lines', async () => {
    const source = await example('en')
    for (const [words, text] of [
        ['Crack; see (photo 3), #2', 'Crack; see (photo 3), #2'],
        ['Too low :)\nask  again', 'Too low :] ask again'],
        ['a (b (c (d)))', 'a [b [c [d]]]'],
        ['', ''],
    ]) {
        const { source: written, note, name, tree } = added(source, words, { x: 0, y: 0, z: 0 })
        assert.equal(note.text, text)
        const changed = readText(changeNote(tree, written, name, `${words} !`))
        assert.equal(changed.project.notes.find((each) => each.name === name)?.text, `${text} !`.trim())
    }
})

void test('a level with nothing on it gets its block, and a project without grids gets no note', () => {
    const start = ['projet (Essai), en français', 'niveaux', '    etage (Étage) à 3000']
    const grids = ['grilles', '    A à x 0', '    1 à y 0']
    const { source } = added([start[0], ...grids, ...start.slice(1), ''].join('\n'), 'Ici', { x: 0, y: 0, z: 3000 })
    assert.match(source, /3000\n\nà etage\n {4}note N-1 \(Ici\), à A\/1; [\w$]{22}\n$/)
    const bare = start.join('\n')
    const { tree, project } = readText(bare)
    assert.equal(addNote(tree, bare, project, 'Ici', { x: 0, y: 0, z: 0 }), undefined)
})
