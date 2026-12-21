// Main.ts - the entry of Ordito: the page, the buttons, the text of a project shown in 3D as it is
// written, and the opening and saving of files
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import './Style.css'
import fallingwaterEnglish from '../Language/Examples/Fallingwater.en.vbm?raw'
import fallingwaterFrench from '../Language/Examples/Fallingwater.fr.vbm?raw'
import smallHouseEnglish from '../Language/Examples/SmallHouse.en.vbm?raw'
import smallHouseFrench from '../Language/Examples/SmallHouse.fr.vbm?raw'
import { Editor } from './Editor'
import { build } from './Language/Geometry'
import { read, type Level } from './Language/Model'
import { VbmParser } from './Language/Parser'
import { language, text } from './Text'
import { Viewer } from './Viewer'

// Finds an element of index.html that the application needs.
function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id)
    if (!found) {
        throw new Error(`index.html has no element #${id}`)
    }
    return found as T
}

const view = element<HTMLDivElement>('view')
const fileInput = element<HTMLInputElement>('file')
const openLabel = element<HTMLLabelElement>('open')
const fitButton = element<HTMLButtonElement>('fit')
const textButton = element<HTMLButtonElement>('toggle-text')
const exampleSelect = element<HTMLSelectElement>('example')
const cutSelect = element<HTMLSelectElement>('cut')
const saveButton = element<HTMLButtonElement>('save')
const textPane = element<HTMLElement>('text-pane')
const problemList = element<HTMLUListElement>('problems')
const emptyBox = element<HTMLDivElement>('empty')
const status = element<HTMLParagraphElement>('status')

document.documentElement.lang = language
element('open-text').textContent = text.open
openLabel.title = text.openHint
fitButton.textContent = text.fit
textButton.textContent = text.text
textButton.title = text.textHint
exampleSelect.title = text.exampleHint
exampleSelect.ariaLabel = text.example
cutSelect.title = text.cutHint
cutSelect.ariaLabel = text.cut
saveButton.textContent = text.save
saveButton.title = text.saveHint
element('empty-title').textContent = text.empty
element('empty-hint').textContent = text.emptyHint

/** The projects given as examples: the name of their file, and their text. */
const examples = {
    SmallHouse: { label: text.smallHouse, source: language === 'fr' ? smallHouseFrench : smallHouseEnglish },
    Fallingwater: { label: text.fallingwater, source: language === 'fr' ? fallingwaterFrench : fallingwaterEnglish },
}

// The list says what it is for, then goes back to it once an example is chosen.
exampleSelect.add(new Option(text.example, ''))
for (const [name, example] of Object.entries(examples)) {
    exampleSelect.add(new Option(example.label, name))
}

const viewer = new Viewer(view)

/** How far above a level the project is cut, in millimetres: over the furniture, under the ceiling. */
const cutHeight = 1800

/** The text is kept on the device between two visits, under this key. */
const storageKey = 'ordito.project.vbm'
/** The name the text is saved under, from the last file opened. */
let fileName = language === 'fr' ? 'projet.vbm' : 'project.vbm'
/** Whether the model of the text has been framed once; later changes keep the camera still. */
let framed = false
/** The levels of the last reading, which the project can be cut at. */
let lastLevels: Level[] = []
/** The reading waits for a pause in the typing. */
let pending: number | undefined

// Shows a message in the status bar; an error stays until the next one.
function show(message: string, isError = false): void {
    status.textContent = message
    status.classList.toggle('error', isError)
}

const parser = VbmParser.load()
const editor = new Editor(element('editor'), (source) => {
    localStorage.setItem(storageKey, source)
    window.clearTimeout(pending)
    pending = window.setTimeout(() => void update(source), 250)
})

// Reads the text, colours it, lists its problems, and shows its model in 3D.
async function update(source: string): Promise<void> {
    let vbm: VbmParser
    try {
        vbm = await parser
    } catch (error) {
        show(text.grammarFailed(error instanceof Error ? error.message : String(error)), true)
        return
    }
    const tree = vbm.parse(source)
    const { project, problems } = read(tree)
    const messages = problems.map((problem) => ({
        ...problem,
        message: text.problem(problem.code, problem.words, problem.line + 1),
    }))
    editor.show(vbm.runs(tree, source.length), messages)
    tree.delete()

    problemList.replaceChildren(
        ...messages.map((problem) => {
            const item = document.createElement('li')
            item.textContent = problem.message
            item.addEventListener('click', () => editor.goToLine(problem.line))
            return item
        }),
    )

    const model = build(project)
    const drawn = project.walls.length + project.objects.length > 0
    lastLevels = project.levels
    offerCuts(project.levels)
    await viewer.showText(
        model,
        !framed && drawn,
        project.objects.some((object) => object.kind === 'terrain'),
    )
    framed ||= drawn
    emptyBox.hidden = source.trim() !== ''
    fitButton.disabled = source.trim() === ''
    const openings = project.walls.reduce((total, wall) => total + wall.openings.length, 0)
    if (messages.length > 0) {
        show(text.projectProblems(messages.length), true)
    } else if (source.trim() !== '') {
        show(text.projectFine(project.walls.length, openings, project.objects.length + project.roofs.length))
    }
}

// Offers a cut at each level of the project, and keeps the one chosen while its level exists.
function offerCuts(levels: Level[]): void {
    const chosen = cutSelect.value
    const sorted = [...levels].sort((a, b) => b.elevation - a.elevation)
    cutSelect.replaceChildren(
        new Option(text.cutNone, ''),
        ...sorted.map((level) => new Option(level.text, level.name)),
    )
    cutSelect.value = sorted.some((level) => level.name === chosen) ? chosen : ''
    const level = levels.find((candidate) => candidate.name === cutSelect.value)
    viewer.cutAt(level ? level.elevation + cutHeight : undefined)
}

// Puts a new text in the editor, as when a file or the example is opened, and frames it.
function load(source: string): void {
    framed = false
    editor.text = source
}

// Opens a file chosen or dropped by the user: a project goes to the editor, an IFC to the view.
async function openFile(file: File): Promise<void> {
    const name = file.name.toLowerCase()
    if (name.endsWith('.vbm')) {
        fileName = file.name
        load(await file.text())
        show(text.projectOpen(file.name))
        return
    }
    if (!name.endsWith('.ifc')) {
        show(text.notProject, true)
        return
    }
    try {
        show(text.loading)
        const bytes = new Uint8Array(await file.arrayBuffer())
        await viewer.open(bytes, file.name, (share) => show(text.converting(Math.round(share * 100))))
        emptyBox.hidden = true
        fitButton.disabled = false
        show(text.loaded(file.name))
    } catch (error) {
        show(text.failed(error instanceof Error ? error.message : String(error)), true)
    }
}

// Saves the text in a .vbm file, downloaded by the browser.
function save(): void {
    const blob = new Blob([editor.text], { type: 'text/plain;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = fileName
    link.click()
    URL.revokeObjectURL(link.href)
}

fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0]
    if (file) {
        void openFile(file)
    }
    fileInput.value = ''
})

fitButton.addEventListener('click', () => void viewer.fitAll())
saveButton.addEventListener('click', save)
exampleSelect.addEventListener('change', () => {
    const name = exampleSelect.value as keyof typeof examples
    fileName = `${name}.${language}.vbm`
    load(examples[name].source)
    exampleSelect.value = ''
})
cutSelect.addEventListener('change', () => offerCuts(lastLevels))
textButton.addEventListener('click', () => {
    textPane.hidden = !textPane.hidden
    textButton.setAttribute('aria-pressed', String(!textPane.hidden))
    // The view takes the room left; its renderer follows the size of its element.
    window.dispatchEvent(new Event('resize'))
})

// A file dropped anywhere on the page is opened.
document.addEventListener('dragover', (event) => event.preventDefault())
document.addEventListener('drop', (event) => {
    event.preventDefault()
    const file = event.dataTransfer?.files[0]
    if (file) {
        void openFile(file)
    }
})

// The text of the last visit, or the example the first time.
load(localStorage.getItem(storageKey) ?? examples.SmallHouse.source)
