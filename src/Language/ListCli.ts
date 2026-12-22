// Language/ListCli.ts - writes the lists of the standard materials, Language/Materials.md and
// Materials.fr.md, from Library.ts: npm run materials:list, after a change to it
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { writeFile } from 'node:fs/promises'
import { materialList } from './List.ts'

for (const [language, name] of [
    ['fr', 'Materials.fr.md'],
    ['en', 'Materials.md'],
] as const) {
    await writeFile(new URL(`../../Language/${name}`, import.meta.url), materialList(language))
}
