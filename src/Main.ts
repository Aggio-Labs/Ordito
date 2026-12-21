// Main.ts - the entry of Ordito: the page, the buttons, the text of a project shown in 3D as it is
// written, and the opening and saving of files
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import './Style.css'
import exampleEnglish from '../Language/Examples/SmallHouse.en.vbm?raw'
import exampleFrench from '../Language/Examples/SmallHouse.fr.vbm?raw'
import { Editor } from './Editor'
import { build } from './Language/Geometry'
import { read } from './Language/Model'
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
const exampleButton = element<HTMLButtonElement>('example')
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
exampleButton.textContent = text.example
exampleButton.title = text.exampleHint
saveButton.textContent = text.save
saveButton.title = text.saveHint
element('empty-title').textContent = text.empty
element('empty-hint').textContent = text.emptyHint

const viewer = new Viewer(view)

/** The text is kept on the device between two visits, under this key. */
const storageKey = 'ordito.project.vbm'
/** The name the text is saved under, from the last file opened. */
let fileName = language === 'fr' ? 'projet.vbm' : 'project.vbm'
/** Whether the model of the text has been framed once; later changes keep the camera still. */
let framed = false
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
    await viewer.showText(model, !framed && project.walls.length > 0)
    framed ||= project.walls.length > 0
    emptyBox.hidden = source.trim() !== ''
    fitButton.disabled = source.trim() === ''
    const openings = project.walls.reduce((total, wall) => total + wall.openings.length, 0)
    if (messages.length > 0) {
        show(text.projectProblems(messages.length), true)
    } else if (source.trim() !== '') {
        show(text.projectFine(project.walls.length, openings))
    }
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
exampleButton.addEventListener('click', () => {
    fileName = language === 'fr' ? 'SmallHouse.fr.vbm' : 'SmallHouse.en.vbm'
    load(language === 'fr' ? exampleFrench : exampleEnglish)
})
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
load(localStorage.getItem(storageKey) ?? (language === 'fr' ? exampleFrench : exampleEnglish))
