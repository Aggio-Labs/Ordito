// CheckCli.ts - checks the projects in the text format of Ordito from the command line
// Run with: npm run check:format -- [project folder...] (the examples of Format/Examples when none is given)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { checkProject, type ProjectFile } from './Check.ts'

const root = join(import.meta.dirname, '..', '..')
const schemaFolder = join(root, 'Format', 'Schema')
const schemas = readdirSync(schemaFolder)
    .filter((name) => name.endsWith('.schema.json'))
    .map((name) => JSON.parse(readFileSync(join(schemaFolder, name), 'utf8')) as object)

// Every file under a folder, its path from that folder with / between folders.
function filesUnder(folder: string): ProjectFile[] {
    return readdirSync(folder, { recursive: true, encoding: 'utf8' })
        .map((name) => join(folder, name))
        .filter((path) => statSync(path).isFile())
        .map((path) => ({ path: relative(folder, path).split(sep).join('/'), text: readFileSync(path, 'utf8') }))
}

const examples = join(root, 'Format', 'Examples')
const projects =
    process.argv.length > 2 ? process.argv.slice(2) : readdirSync(examples).map((name) => join(examples, name))

let failed = false
for (const project of projects) {
    const problems = checkProject(filesUnder(project), schemas)
    const name = project.startsWith(root) ? relative(root, project) : project
    if (problems.length === 0) {
        console.log(`${name}: OK`)
        continue
    }
    failed = true
    for (const problem of problems) {
        console.log(`${name}/${problem.path}: ${problem.message}`)
    }
}
process.exitCode = failed ? 1 : 0
