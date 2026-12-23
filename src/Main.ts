// Main.ts - the entry of Ordito: the page, the buttons, the text of a project shown in 3D as it is
// written, and the opening and saving of files
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import './Style.css'
import smallHouseEnglish from '../Language/Examples/SmallHouse.en.vbm?raw'
import smallHouseFrench from '../Language/Examples/SmallHouse.fr.vbm?raw'
import newFrench from '../Language/Examples/New.fr.vbm?raw'
import newEnglish from '../Language/Examples/New.en.vbm?raw'
import { Vector3 } from 'three'
import { ask } from './Ask'
import { ClaudeLink, type LinkState } from './Claude'
import { appearancesOf, buildSide, compare, elementOf, statusesOf, straysOf, type Change, type Side } from './Compare'
import { recall, remember, type Current } from './Current'
import { CutPanel } from './CutPanel'
import { Details } from './Details'
import { displayModes, type DisplayMode } from './Display'
import { Editor } from './Editor'
import { element } from './Element'
import { GitHub, GitHubError, type Place } from './GitHub'
import { Home, sayProblem } from './Home'
import { exportIfc } from './Ifc/Export'
import { addIfcNote, changeIfcNote, notesOf } from './IfcNotes'
import { format, languageOf } from './Language/Format'
import { build, type Item } from './Language/Geometry'
import { pointOf, read, type Level, type Project } from './Language/Model'
import {
    addMaterial,
    changeMaterial,
    isUsed,
    placeMaterial,
    placesOf,
    removeMaterial,
    wordsOfMaterial,
} from './Language/MaterialLines'
import { addNote, changeNote, removeNote } from './Language/Notes'
import { groundOf } from './Language/References'
import { VbmParser } from './Language/Parser'
import { toScene } from './Language/Shapes'
import { MaterialPanel } from './MaterialPanel'
import { merge } from './Merge'
import { MeasurePanel } from './MeasurePanel'
import { Navigator } from './Navigator'
import { NotePanel } from './NotePanel'
import type { ShownNote } from './NotePins'
import { language, text } from './Text'
import { sayAspects, VersionPanel, type Version } from './VersionPanel'
import { Viewer, type Area } from './Viewer'
import { kindOf, nameOf } from './Visibility'
import { VisibilityPanel } from './VisibilityPanel'

const view = element<HTMLDivElement>('view')
const fileInput = element<HTMLInputElement>('file')
const openLabel = element<HTMLLabelElement>('open')
const fitButton = element<HTMLButtonElement>('fit')
const paneButton = element<HTMLButtonElement>('toggle-pane')
const navigatorTab = element<HTMLButtonElement>('navigator-tab')
const textTab = element<HTMLButtonElement>('text-tab')
const exampleSelect = element<HTMLSelectElement>('example')
const levelSelect = element<HTMLSelectElement>('levels')
const saveButton = element<HTMLButtonElement>('save')
const exportButton = element<HTMLButtonElement>('export')
const pane = element<HTMLElement>('pane')
const formatButton = element<HTMLButtonElement>('format')
const translateButton = element<HTMLButtonElement>('translate')
const problemList = element<HTMLUListElement>('problems')
const emptyBox = element<HTMLDivElement>('empty')
const status = element<HTMLParagraphElement>('status')
const cutButton = element<HTMLButtonElement>('cut')
const cutsBox = element<HTMLDivElement>('cuts')
const bubbleInput = element<HTMLInputElement>('has-bubble')
const cutRange = element<HTMLDivElement>('cut-range')
const radiusInput = element<HTMLInputElement>('radius')
const radiusValue = element<HTMLOutputElement>('radius-value')
const sectionRange = element<HTMLDivElement>('section-range')
const sectionInput = element<HTMLInputElement>('section')
const sectionValue = element<HTMLOutputElement>('section-value')
const measureButton = element<HTMLButtonElement>('measure')
const measuresBox = element<HTMLDivElement>('measures')
const notesButton = element<HTMLButtonElement>('notes-button')
const notesBox = element<HTMLDivElement>('notes')
const showNotesInput = element<HTMLInputElement>('show-notes')
const ghostButton = element<HTMLButtonElement>('ghost')
const walkButton = element<HTMLButtonElement>('walk')
const eyeRange = element<HTMLDivElement>('eye-range')
const eyeInput = element<HTMLInputElement>('eye-height')
const eyeValue = element<HTMLOutputElement>('eye-height-value')
const showAllButton = element<HTMLButtonElement>('show-all')
const clearLooksButton = element<HTMLButtonElement>('clear-looks')
const modeGroup = element<HTMLDivElement>('display-modes')
const materialsButton = element<HTMLButtonElement>('materials-button')
const materialsBox = element<HTMLElement>('materials')
const visibilityButton = element<HTMLButtonElement>('visibility-button')
const visibilityBox = element<HTMLElement>('visibility')
const versionsButton = element<HTMLButtonElement>('versions-button')
const versionsBox = element<HTMLElement>('versions')
const sensitivityButton = element<HTMLButtonElement>('sensitivity')
const sticksInput = element<HTMLInputElement>('has-sticks')
const sensitivityRange = element<HTMLDivElement>('sensitivity-range')
const closeButton = element<HTMLButtonElement>('details-close')
const claudeButton = element<HTMLButtonElement>('claude')
const claudeDialog = element<HTMLDialogElement>('claude-dialog')
const claudeAddress = element<HTMLInputElement>('claude-address')
const claudeCopy = element<HTMLButtonElement>('claude-copy')
const claudeSwitch = element<HTMLButtonElement>('claude-switch')
const claudeClose = element<HTMLButtonElement>('claude-close')

const homePage = element<HTMLElement>('home')

document.documentElement.lang = language
element('to-home').title = text.home.hint
element('open-text').textContent = text.open
openLabel.title = text.openHint
fitButton.textContent = text.fit
paneButton.textContent = text.navigator.title
paneButton.title = text.navigator.hint
navigatorTab.textContent = text.navigator.title
textTab.textContent = text.text
textTab.title = text.textHint
formatButton.textContent = text.format
formatButton.title = text.formatHint
translateButton.title = text.translateHint
exampleSelect.title = text.exampleHint
exampleSelect.ariaLabel = text.example
levelSelect.title = text.levelsHint
levelSelect.ariaLabel = text.levels
saveButton.textContent = text.save
exportButton.textContent = text.export
exportButton.title = text.exportHint
cutButton.textContent = text.cut
cutButton.title = text.cutHint
element('has-bubble-label').textContent = text.bubble
element('add-plane').textContent = text.cuts.addPlane
element('add-box').textContent = text.cuts.addBox
element('radius-label').textContent = text.cutRadius
element('section-label').textContent = text.section
measureButton.textContent = text.measures.title
measureButton.title = text.measures.hint
element('measure-clear').textContent = text.measures.clear
notesButton.textContent = text.notes.title
notesButton.title = text.notes.hint
element('show-notes-label').textContent = text.notes.show
element('note-add').textContent = text.notes.add
element('note-text').ariaLabel = text.notes.field
element('note-save').textContent = text.notes.save
element('note-remove').textContent = text.notes.remove
element('note-cancel').textContent = text.notes.cancel
ghostButton.textContent = text.ghost
ghostButton.title = text.ghostHint
walkButton.textContent = text.walk
walkButton.title = text.walkHint
element('eye-height-label').textContent = text.eyeHeight
showAllButton.textContent = text.visibility.showAll
showAllButton.title = text.visibility.showAllHint
clearLooksButton.textContent = text.visibility.clearAppearances
clearLooksButton.title = text.visibility.clearAppearancesHint
modeGroup.ariaLabel = text.visibility.display
materialsButton.textContent = text.materials.title
materialsButton.title = text.materials.hint
element('materials-title').textContent = text.materials.title
element('materials-close').ariaLabel = text.details.close
versionsButton.textContent = text.versions.title
versionsButton.title = text.versions.hint
element('versions-title').textContent = text.versions.title
element('versions-close').ariaLabel = text.details.close
visibilityButton.textContent = text.visibility.title
visibilityButton.title = text.visibility.hint
element('visibility-title').textContent = text.visibility.title
element('visibility-close').ariaLabel = text.details.close
element('details').ariaLabel = text.details.title
sensitivityButton.title = text.sensitivity
sensitivityButton.ariaLabel = text.sensitivity
element('has-sticks-label').textContent = text.sticks
element('move-sensitivity-label').textContent = text.sensitivityMove
element('look-sensitivity-label').textContent = text.sensitivityLook
closeButton.ariaLabel = text.details.close
claudeButton.title = text.claude.hint
element('claude-title').textContent = text.claude.title
element('claude-intro').textContent = text.claude.intro
element('claude-address-label').textContent = text.claude.address
element('claude-secret').textContent = text.claude.secret
claudeCopy.textContent = text.claude.copy
claudeClose.textContent = text.claude.close
element('claude-steps').replaceChildren(
    ...text.claude.steps.map((step, index) => {
        const item = document.createElement('li')
        if (index === 0) {
            const link = document.createElement('a')
            link.href = 'https://claude.ai/customize/connectors'
            link.target = '_blank'
            link.rel = 'noreferrer'
            link.textContent = step
            item.append(link)
        } else {
            item.textContent = step
        }
        return item
    }),
)
element('empty-title').textContent = text.empty
element('empty-hint').textContent = text.emptyHint

/** The project shown the first time, which is there with the page. */
const firstExample = language === 'fr' ? smallHouseFrench : smallHouseEnglish

/** The texts of the other examples, each loaded only when it is opened: they are long. */
const exampleFiles = import.meta.glob<string>(['../Language/Examples/*.vbm', '!**/SmallHouse.*.vbm', '!**/New.*.vbm'], {
    query: '?raw',
    import: 'default',
})

// Opens an example, by the name of its file.
async function openExample(name: string): Promise<void> {
    const file = `${name}.${language}.vbm`
    try {
        const source = name === 'SmallHouse' ? firstExample : await exampleFiles[`../Language/Examples/${file}`]()
        await openProject(source, file)
    } catch (error) {
        show(text.failed(error instanceof Error ? error.message : String(error)), true)
    }
}

// The list says what it is for, then goes back to it once an example is chosen.
exampleSelect.add(new Option(text.example, ''))
for (const [name, label] of Object.entries(text.examples)) {
    exampleSelect.add(new Option(label, name))
}

/** The project last read from the text. */
let project: Project | undefined

const viewer = new Viewer(
    view,
    element('move-stick'),
    element('look-stick'),
    (picked) => {
        const item = picked?.source === 'text' ? picked.item : undefined
        contents.follow(item)
        if (comparison && (item || !picked)) {
            sayTouched(item)
            return
        }
        details.show(picked, project)
        if (picked) {
            letTouchesThrough()
            showPanel(undefined)
        }
    },
    (note) => {
        viewer.unpick()
        showPanel('notes')
        notePanel.open(note)
    },
)
const details = new Details(
    element('details'),
    element('details-content'),
    (line) => {
        showText(line)
    },
    viewer.visibility,
    renewVisibility,
    renewAppearance,
)
const visibilityPanel = new VisibilityPanel(
    element('visibility-content'),
    viewer.visibility,
    renewVisibility,
    renewAppearance,
)
const contents = new Navigator(
    element('navigator'),
    viewer.visibility,
    choose,
    (items, isGroup) => void zoomTo(items, isGroup),
)
const cutPanel = new CutPanel(
    element('cut-list'),
    { plane: element('add-plane'), box: element('add-box') },
    viewer.sections,
    show,
)
viewer.sections.onChange = () => {
    viewer.renewCuts()
    cutPanel.renew()
    showCutState()
}
const measurePanel = new MeasurePanel(
    element('measure-list'),
    element('measure-hint'),
    element('measure-clear'),
    viewer.measures,
)
viewer.measures.onChange = () => {
    measurePanel.renew()
    measureButton.classList.toggle('has-hidden', viewer.measures.all.length > 0)
}
const notePanel = new NotePanel(
    {
        list: element('note-list'),
        add: element('note-add'),
        form: element('note-form'),
        field: element('note-text'),
        remove: element('note-remove'),
        cancel: element('note-cancel'),
    },
    viewer.notes,
    {
        wait: (isWaiting) => {
            show(isWaiting ? text.notes.touch : '')
            viewer.takeTouch = isWaiting
                ? ({ place, model }) => {
                      void ifcProjectOf(model).then((ifc) => notePanel.open({ place, ifc }))
                  }
                : undefined
        },
        add: ({ place, ifc }, words) => void keepNote(place, ifc, words),
        change: (note, words) => void reviseNote(note, words),
        goTo: (note) => void setWalk(false).then(() => viewer.zoomToPlace(note.place, freeArea())),
    },
)
const materialPanel = new MaterialPanel(element('materials-content'), {
    change: (name, said) =>
        void reviseText((tree, source) => changeMaterial(tree, source, name, said), text.materials.changed),
    add: async (said) => {
        let name: string | undefined
        await reviseText((tree, source) => {
            const made = addMaterial(tree, source, said)
            name = made.name
            return made.source
        }, text.materials.added)
        return name
    },
    place: ({ row }, name) =>
        void reviseText((tree, source) => placeMaterial(tree, source, row, name), text.materials.changed),
    remove: (name) => void reviseText((tree, source) => removeMaterial(tree, source, name), text.materials.removed),
})
viewer.sections.onPlace = (kind) => cutPanel.sayPlaced(kind)
viewer.onDoublePick = () => void viewer.zoomTo(undefined, freeArea())

/** How far above a level the project is cut, in millimetres: over the furniture, under the ceiling. */
const cutHeight = 1800

/** The text is kept on the device between two visits, under this key. */
const storageKey = 'ordito.project.vbm'
/** What is hidden in the project open is kept under this one. */
const hiddenKey = 'ordito.project.hidden'
/** What is known of the project open: its name, its place on GitHub, its text as last saved. */
let current: Current = recall() ?? { name: language === 'fr' ? 'projet.vbm' : 'project.vbm' }
/** Whether the model of the text has been framed once; later changes keep the camera still. */
let framed = false
/** The reading waits for a pause in the typing. */
let pending: number | undefined
/** What the next reading says when it finds no problem: that Claude made the change. */
let news: string | undefined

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
    claude.changed()
    showCurrent()
})

/** Two versions of the project compared in the view, in the place of the text as it is written. */
interface Compared {
    before: Project
    after: Project
    names: { before: string; after: string }
    /** The texts of both, as they were read. */
    sources: Record<Side, string>
    /** Whether both are versions of the branch open, whose changes can be undone in its text. */
    isOwn: boolean
    changes: Change[]
    /** What became of each element, in either version. */
    statuses: Map<object, Change>
    side: Side
}

/** The comparison shown, when there is one: the text can still be changed, which ends it. */
let comparison: Compared | undefined

const github = new GitHub()
const home = new Home(
    github,
    {
        resume: () => showEditor(),
        open: openProject,
        openExample,
        startOf: async (name) => {
            const source = (language === 'fr' ? newFrench : newEnglish).replaceAll(
                /\((Nouveau projet|New project)\)/g,
                () => `(${name})`,
            )
            // Each project has guids of its own, from its first version on.
            const tree = (await parser).parse(source)
            const tidied = format(tree, source)
            tree.delete()
            return tidied
        },
    },
    text.examples,
)

const versionPanel = new VersionPanel(github, {
    current: () => ({ current, isChanged: isChanged(), text: editor.text }),
    compare: compareVersions,
    open: (found, isAgreed) => openProject(found.text, current.name, found.place, isAgreed),
    moveTo(place) {
        current = { ...current, place }
        remember(current)
        showCurrent()
    },
    undo: undoChanges,
    restore: restoreSide,
    showSide: (side) => void showSide(side),
    goTo: (change) => void goToChange(change),
    leave: () => void update(editor.text),
})

const claude = new ClaudeLink({
    get text() {
        return editor.text
    },
    receive(source, isClash) {
        editor.revise(source)
        news = isClash ? text.claude.clash : text.claude.changed
    },
    showState: showClaude,
})

// Shows whether the project is connected to Claude, on the button and in its window.
function showClaude(state: LinkState): void {
    claudeButton.setAttribute('aria-pressed', String(state === 'open'))
    element('claude-on').hidden = state === 'off'
    element('claude-state').textContent = text.claude.states[state]
    claudeAddress.value = claude.address
    claudeSwitch.textContent = state === 'off' ? text.claude.connect : text.claude.disconnect
    claudeSwitch.classList.toggle('primary', state === 'off')
}

// Reads the text, colours it, lists its problems, and shows its model in 3D.
async function update(source: string): Promise<void> {
    let vbm: VbmParser
    try {
        vbm = await parser
    } catch (error) {
        show(text.grammarFailed(error instanceof Error ? error.message : String(error)), true)
        return
    }
    endComparison()
    const tree = vbm.parse(source)
    const { project: found, problems } = read(tree)
    project = found
    const messages = problems.map((problem) => ({
        ...problem,
        message: text.problem(problem.code, problem.words, problem.line + 1),
    }))
    editor.show(vbm.runs(tree, source.length), messages)
    offerTranslation(languageOf(tree))
    // Two materials of the same name are a problem of the text: the first one is shown.
    const names = new Map(found.materials.map((material) => [material.name, material]))
    materialPanel.fill(
        [...names.values()].flatMap((material) => {
            const words = wordsOfMaterial(tree, material.name)
            return words ? [{ material, words, isUsed: isUsed(tree, material.name) }] : []
        }),
        placesOf(tree),
        languageOf(tree),
    )
    tree.delete()

    problemList.replaceChildren(
        ...messages.map((problem) => {
            const item = document.createElement('li')
            item.textContent = problem.message
            item.addEventListener('click', () => showText(problem.line))
            return item
        }),
    )

    const drawn = found.walls.length + found.objects.length > 0
    const isFirst = !framed && drawn
    if (isFirst) {
        await setWalk(false)
    }
    offerLevels(found.levels)
    await viewer.showText(
        build(found),
        isFirst,
        found.objects.some((object) => object.kind === 'terrain'),
    )
    framed ||= drawn
    contents.fill(found)
    await showNotes()
    renewVisibility()
    fillVisibility()
    emptyBox.hidden = source.trim() !== ''
    setViewButtons(source.trim() !== '')
    if (!versionsBox.hidden) {
        versionPanel.renew()
    }
    const openings = found.walls.reduce((total, wall) => total + wall.openings.length, 0)
    const said = news
    news = undefined
    if (messages.length > 0) {
        show([said, text.projectProblems(messages.length)].filter(Boolean).join(' : '), true)
    } else if (said) {
        show(said)
    } else if (source.trim() !== '') {
        show(text.projectFine(found.walls.length, openings, found.objects.length + found.roofs.length))
    }
}

// Compares two versions of the project, and shows in the view what changed between them.
async function compareVersions(before: Version, after: Version): Promise<void> {
    const vbm = await parser
    const [old, next] = await Promise.all([before.read(), after.read()])
    const newer = readVersion(vbm, next)
    // The words of a project translated between the two are not a change.
    const older = readVersion(vbm, old, newer.project.language)
    const changes = compare(older.project, newer.project)
    comparison = {
        before: older.project,
        after: newer.project,
        names: { before: before.label, after: after.label },
        sources: { before: old, after: next },
        isOwn: !before.isElsewhere && !after.isElsewhere,
        changes,
        statuses: statusesOf(changes),
        side: 'after',
    }
    await showSide('after')
    const unread = older.problems + newer.problems
    show(unread > 0 ? text.versions.unread(unread) : '', unread > 0)
}

// Takes what changed between the versions compared out of the text as it is now, and keeps what was
// done since. Nothing is saved: the person sees the result first, and the history keeps every version.
async function undoChanges(): Promise<void> {
    if (!comparison) {
        return
    }
    const { sources, changes } = comparison
    const vbm = await parser
    const source = editor.text
    const present = readVersion(vbm, source)
    const [base, target] = [sources.after, sources.before].map((each) =>
        inLanguage(vbm, each, present.project.language),
    )
    const undone = merge(base, source, target)
    if (undone === source) {
        show(text.versions.undoneAlready)
        return
    }
    const next = undone === undefined ? undefined : readVersion(vbm, undone)
    if (
        undone === undefined ||
        !next ||
        next.problems > present.problems ||
        straysOf(present.project, next.project, changes).length > 0
    ) {
        show(text.versions.cannotUndo, true)
        return
    }
    news = text.versions.undone
    editor.revise(undone)
}

// Puts the version shown in the place of the text; it is not saved.
async function restoreSide(): Promise<void> {
    if (!comparison) {
        return
    }
    const source = comparison.sources[comparison.side]
    if (isChanged()) {
        const { title, message, go, cancel } = text.versions.restoring
        if ((await ask(title, message, { go }, cancel)) === undefined) {
            return
        }
    }
    news = text.versions.restored
    editor.revise(source)
}

// Writes a text in a language, or leaves it as it is when it is already in it.
function inLanguage(vbm: VbmParser, source: string, to: 'fr' | 'en'): string {
    const tree = vbm.parse(source)
    const said = source.trim() === '' || languageOf(tree) === to ? source : format(tree, source, to)
    tree.delete()
    return said
}

// Reads the project a version holds, in a language, and counts the problems of its text.
function readVersion(vbm: VbmParser, source: string, to?: 'fr' | 'en'): { project: Project; problems: number } {
    const tree = vbm.parse(to ? inLanguage(vbm, source, to) : source)
    const { project: found, problems } = read(tree)
    tree.delete()
    // An empty text is a project that was not there yet.
    return { project: found, problems: source.trim() === '' ? 0 : problems.length }
}

// Shows one of the two versions compared, with what changed in colour; the camera stays still.
async function showSide(side: Side): Promise<void> {
    if (!comparison) {
        return
    }
    const { before, after, names, changes, sources, isOwn } = comparison
    comparison.side = side
    const shown = side === 'before' ? before : after
    project = shown
    versionPanel.show({
        ...names,
        changes,
        side,
        // The first version has nothing before it to go back to.
        canUndo: isOwn && sources.before.trim() !== '' && sources.before !== sources.after,
        canRestore: sources[side].trim() !== '' && sources[side].replaceAll('\r\n', '\n') !== editor.text,
    })
    versionsButton.classList.add('has-hidden')
    viewer.visibility.comparison = appearancesOf(changes)
    offerLevels(shown.levels)
    contents.fill(shown)
    await viewer.showText(
        buildSide(before, after, changes, side),
        false,
        shown.objects.some((object) => object.kind === 'terrain'),
    )
    await showNotes()
    renewVisibility()
    fillVisibility()
}

// Ends the comparison; the text as it is written is shown by what calls it.
function endComparison(): void {
    if (comparison) {
        comparison = undefined
        viewer.visibility.comparison = undefined
        versionsButton.classList.remove('has-hidden')
        versionPanel.show(undefined)
    }
}

// Says what became of an element touched while two versions are compared.
function sayTouched(item: Item | undefined): void {
    const change = item && comparison?.statuses.get(elementOf(item))
    versionPanel.follow(change)
    const name = item && `${text.visibility.kinds[kindOf(item)]} ${nameOf(item)}`
    show(name ? text.versions.touched(name, change?.status, change ? sayAspects(change) : '') : '')
}

// Marks an element that changed and brings the camera to it, in the version shown if it is there.
async function goToChange(change: Change): Promise<void> {
    if (comparison?.side === 'before' && !change.before) {
        await showSide('after')
    }
    const item = comparison?.side === 'before' ? change.before : (change.after ?? change.before)
    if (!item) {
        return
    }
    if (view.clientWidth < 512) {
        // On a narrow view the window would hide the element.
        showPanel(undefined)
    }
    await zoomTo([item], false)
    if (!viewer.visibility.hides(item)) {
        sayTouched(item)
    }
}

/** The language the button of the translation writes the project in. */
let otherLanguage: 'fr' | 'en' = 'en'

// Offers to write the project in the language it is not in.
function offerTranslation(own: 'fr' | 'en'): void {
    otherLanguage = own === 'fr' ? 'en' : 'fr'
    translateButton.textContent = text.translate[otherLanguage]
}

// Writes the text in its one form, in its language or in another one; gives whether it changed.
async function tidy(to?: 'fr' | 'en'): Promise<boolean> {
    const vbm = await parser
    const source = editor.text
    if (source.trim() === '') {
        return false
    }
    const tree = vbm.parse(source)
    const tidied = format(tree, source, to)
    tree.delete()
    if (tidied === source) {
        return false
    }
    editor.revise(tidied)
    return true
}

// Formats or translates the text for a button, and says what came of it.
async function tidyFor(done: string, unchanged: string, to?: 'fr' | 'en'): Promise<void> {
    try {
        const isTidied = await tidy(to)
        // The reading that follows a change says it, with the problems found if any.
        if (isTidied) {
            news = done
        } else {
            show(unchanged)
        }
    } catch (error) {
        show(text.grammarFailed(error instanceof Error ? error.message : String(error)), true)
    }
}

// Shows the model as what is ticked now says, and the button that shows everything again; what is
// hidden is kept on the device for the next visit.
function renewVisibility(): void {
    localStorage.setItem(hiddenKey, viewer.visibility.kept)
    void viewer.renewVisibility()
    contents.renewHidden()
    showVisibilityState()
    // An element that has just been hidden is no longer the one touched.
    details.closeIfHidden(() => viewer.unpick())
}

// Shows the model as see-through and as tinted as what is set now says.
function renewAppearance(): void {
    viewer.renewAppearance()
    showVisibilityState()
}

// Shows the buttons that undo what is hidden and what is tinted, and the dot that says there is some.
function showVisibilityState(): void {
    const { any, hasAppearances } = viewer.visibility
    showAllButton.hidden = !any
    clearLooksButton.hidden = !hasAppearances
    visibilityButton.classList.toggle('has-hidden', any || hasAppearances)
}

// Fills the window of what is visible, when it is open.
function fillVisibility(): void {
    if (project && viewer.model && !visibilityBox.hidden) {
        visibilityPanel.fill(project, viewer.model)
    }
}

// Opens or closes the window of what is visible.
function showVisibility(isShown: boolean): void {
    visibilityBox.hidden = !isShown
    visibilityButton.setAttribute('aria-pressed', String(isShown))
    fillVisibility()
}

// Opens or closes the cuts; those placed stay when they are closed, without their handles.
function showCuts(isShown: boolean): void {
    cutsBox.hidden = !isShown
    cutButton.setAttribute('aria-pressed', String(isShown))
    if (viewer.sections.placing) {
        viewer.sections.placing = undefined
        cutPanel.renew()
    }
    if (viewer.sections.shown && !isShown) {
        // What was said of the handles goes with them.
        show('')
    }
    viewer.sections.shown = isShown
}

// Shows the dot that says something cuts the model.
function showCutState(): void {
    cutButton.classList.toggle('has-hidden', viewer.bubbleEnabled || viewer.sections.cuts.length > 0)
}

// Opens or closes the measures: while they are open, a touch of the model places an end of one.
function showMeasures(isShown: boolean): void {
    if (isShown === !measuresBox.hidden) {
        return
    }
    measuresBox.hidden = !isShown
    measureButton.setAttribute('aria-pressed', String(isShown))
    viewer.measures.active = isShown
    viewer.takeTouch = isShown ? (touched) => viewer.measures.place(touched) : undefined
}

// Opens or closes the window of the notes.
function showNoteList(isShown: boolean): void {
    if (isShown === !notesBox.hidden) {
        return
    }
    notesBox.hidden = !isShown
    notesButton.setAttribute('aria-pressed', String(isShown))
    notePanel.close()
}

// Opens or closes the window of the materials.
function showMaterials(isShown: boolean): void {
    materialsBox.hidden = !isShown
    materialsButton.setAttribute('aria-pressed', String(isShown))
}

// Opens or closes the window of the versions; the comparison stays when it is closed.
function showVersions(isShown: boolean): void {
    if (isShown === !versionsBox.hidden) {
        return
    }
    versionsBox.hidden = !isShown
    versionsButton.setAttribute('aria-pressed', String(isShown))
    if (isShown) {
        void versionPanel.open()
    }
}

/** The windows of the view, by what each opens or closes; one is open at most. */
const panels = {
    cuts: showCuts,
    materials: showMaterials,
    measures: showMeasures,
    notes: showNoteList,
    sensitivity: showSensitivity,
    versions: showVersions,
    visibility: showVisibility,
}

// Opens a window of the view and closes the others, or closes all of them.
function showPanel(name: keyof typeof panels | undefined): void {
    for (const [each, open] of Object.entries(panels)) {
        if (each !== name) {
            open(false)
        }
    }
    if (name) {
        panels[name](true)
    }
}

// Opens a window for its button, or closes it when it is open; the element touched is left.
function togglePanel(name: keyof typeof panels, box: HTMLElement): void {
    viewer.unpick()
    showPanel(box.hidden ? name : undefined)
}

// The guid of the project of an IFC model, by which its notes are kept, or else the name of its file.
async function ifcProjectOf(model: Viewer['ifcModels'][number] | undefined): Promise<string | undefined> {
    if (!model) {
        return undefined
    }
    const [id] = Object.values(await model.getItemsOfCategories([/^IFCPROJECT$/])).flat()
    const [guid] = id === undefined ? [] : await model.getGuidsByLocalIds([id])
    return guid ?? model.modelId
}

// Shows the notes of the text and those of the IFC models open.
async function showNotes(): Promise<void> {
    const notes: ShownNote[] = (project?.notes ?? []).flatMap(({ name, text: words, level, place }) => {
        const point = project && pointOf(project, place)
        const floor = project?.levels.find((each) => each.name === level)?.elevation
        return point && floor !== undefined
            ? [{ name, text: words, place: toScene(point.x, point.y, floor + place.up) }]
            : []
    })
    for (const model of viewer.ifcModels) {
        const ifc = await ifcProjectOf(model)
        if (ifc === undefined) {
            continue
        }
        const own = (await model.getCoordinationMatrix()).clone().invert().premultiply(model.object.matrixWorld)
        notes.push(
            ...notesOf(ifc).map(({ name, text: words, place }) => ({
                name,
                text: words,
                place: new Vector3(...place).applyMatrix4(own),
                ifc,
            })),
        )
    }
    viewer.notes.show(notes)
    notePanel.renew()
}

// Keeps a new note: in the text of the project, or on the device for an IFC model.
async function keepNote(place: Vector3, ifc: string | undefined, words: string): Promise<void> {
    if (ifc === undefined) {
        const spot = { x: place.x * 1000, y: -place.z * 1000, z: place.y * 1000 }
        await reviseText((tree, source, found) => addNote(tree, source, found, words, spot)?.source, text.notes.added)
        return
    }
    for (const model of viewer.ifcModels) {
        if ((await ifcProjectOf(model)) === ifc) {
            const own = (await model.getCoordinationMatrix())
                .clone()
                .multiply(model.object.matrixWorld.clone().invert())
            await keepOnDevice(
                () => addIfcNote(ifc, words, place.clone().applyMatrix4(own).toArray()),
                text.notes.addedOnIfc,
            )
            return
        }
    }
}

// Changes what a note says, or takes it away when it says nothing.
async function reviseNote(note: ShownNote, words: string | undefined): Promise<void> {
    const { name, ifc } = note
    const done = words === undefined ? text.notes.removed : text.notes.changed
    if (ifc !== undefined) {
        await keepOnDevice(() => changeIfcNote(ifc, name, words), done)
        return
    }
    await reviseText(
        (tree, source) =>
            words === undefined ? removeNote(tree, source, name) : changeNote(tree, source, name, words),
        done,
    )
}

// Changes the notes kept on the device, and shows them; the browser may have no room left.
async function keepOnDevice(change: () => void, done: string): Promise<void> {
    try {
        change()
        show(done)
    } catch (error) {
        if (!(error instanceof DOMException)) {
            throw error
        }
        show(text.notes.notKept, true)
    }
    await showNotes()
}

// Changes the text by its tree and its project as it is now, and says so once it is read again.
async function reviseText(
    change: (tree: ReturnType<VbmParser['parse']>, source: string, project: Project) => string | undefined,
    done: string,
): Promise<void> {
    const source = editor.text
    const tree = (await parser).parse(source)
    const revised = change(tree, source, read(tree).project)
    tree.delete()
    if (revised === undefined) {
        show(text.notes.noGrids, true)
    } else if (revised !== source) {
        editor.revise(revised)
        news = done
    }
}

/** The two sections of the list of levels, by a value no level can have. */
const sections = { '>north': 'north', '>east': 'east' } as const

// Offers a cut at each level of the project and two sections, and keeps the one chosen while it exists.
function offerLevels(levels: Level[]): void {
    const chosen = levelSelect.value
    const sorted = [...levels].sort((a, b) => b.elevation - a.elevation)
    levelSelect.replaceChildren(
        new Option(text.levelsAll, ''),
        ...sorted.map((level) => new Option(level.text, level.name)),
        new Option(text.sectionNorth, '>north'),
        new Option(text.sectionEast, '>east'),
    )
    levelSelect.value = chosen in sections || sorted.some((level) => level.name === chosen) ? chosen : ''
    sectionRange.hidden = !(levelSelect.value in sections)
    if (!sectionRange.hidden) {
        cutSection()
        return
    }
    const level = levels.find((candidate) => candidate.name === levelSelect.value)
    viewer.cutAt(level && level.elevation + cutHeight, level?.elevation ?? groundOf(levels))
}

// The middle of the grids along an axis, and how far they go, a little past the walls.
function reachOf(axis: 'x' | 'y'): { from: number; to: number } {
    const all = (project?.grids ?? []).filter((grid) => grid.axis === axis).map((grid) => grid.at)
    return all.length > 0 ? { from: Math.min(...all) - 1000, to: Math.max(...all) + 1000 } : { from: 0, to: 1 }
}

// Cuts the model at the section chosen, where its slider is.
function cutSection(): void {
    const towards = sections[levelSelect.value as keyof typeof sections]
    const { from, to } = reachOf(towards === 'north' ? 'y' : 'x')
    const at = from + ((to - from) * sectionInput.valueAsNumber) / 100
    sectionValue.textContent = `${(at / 1000).toFixed(2)} m`
    viewer.cutAcross(towards, at, groundOf(project?.levels ?? []))
}

// Brings the camera before the section chosen.
function faceSection(): void {
    const [x, y] = [reachOf('x'), reachOf('y')]
    const heights = (project?.levels ?? []).map((level) => level.elevation)
    const middle = (Math.min(...heights) + Math.max(...heights)) / 2
    const towards = sections[levelSelect.value as keyof typeof sections]
    const across = towards === 'north' ? x : y
    void viewer.faceCut(towards, [(x.from + x.to) / 2, (y.from + y.to) / 2, middle], (across.to - across.from) * 1.4)
}

// Puts a new text in the editor, as when a file or the example is opened, and frames it.
function load(source: string): void {
    framed = false
    editor.text = source
}

// Whether the project open has changes that were not saved.
function isChanged(): boolean {
    return editor.text !== current.saved
}

// Shows the name of the project open and whether it is saved, in the bar and on the home page.
function showCurrent(): void {
    element('project-name').textContent = isChanged() ? `${current.name} ●` : current.name
    element('project-name').title = isChanged() ? text.home.notSaved : ''
    saveButton.title = current.place ? text.home.saveHint : text.saveHint
    home.showCurrent(current, isChanged())
}

// Keeps what is known of the project once its text is the one saved.
function setSaved(saved: string, name: string, place?: Place): void {
    current = { name, saved, place }
    remember(current)
    showCurrent()
    if (!versionsBox.hidden) {
        void versionPanel.open()
    }
}

// Opens a project in the place of the one open; gives false when the person keeps the one open.
async function openProject(source: string, name: string, place?: Place, isAgreed = false): Promise<boolean> {
    if (!isAgreed && isChanged() && editor.text.trim() !== '') {
        const { title, message, save: first, go, cancel } = text.home.replace
        const answer = await ask(title, message(current.name), { save: first, go }, cancel)
        if (answer === undefined || (answer === 'save' && !(await save()))) {
            return false
        }
    }
    load(source)
    // What was hidden in the last project says nothing of this one.
    viewer.visibility.clear()
    renewVisibility()
    // The editor writes the ends of lines its own way: its text is the one compared.
    setSaved(editor.text, name, place)
    showEditor()
    show(text.projectOpen(name))
    return true
}

/** The end of the address of the page while the project is shown; without it, the home page is. */
const editorHash = '#project'

// Goes from the home page to the project; the button that goes back returns to the home page.
function showEditor(): void {
    window.location.hash = editorHash
    showPage()
}

// Shows the home page or the project, as the address of the page says. The project stays under the
// home page, at its size, so that its view is ready.
function showPage(): void {
    const isHome = window.location.hash !== editorHash
    if (isHome && homePage.hidden) {
        void setWalk(false)
    }
    homePage.hidden = !isHome
    for (const part of document.querySelectorAll<HTMLElement>('.bar, .workspace, .status-bar')) {
        part.inert = isHome
    }
}

// Brings the project open to its version on GitHub, when it changed there and not here.
async function renew(): Promise<void> {
    const { place, name } = current
    if (!place || isChanged()) {
        return
    }
    try {
        const found = await github.readAgain(place)
        // The person may have written or opened something else in the meantime.
        if (found.place.version !== place.version && current.place === place && !isChanged()) {
            editor.revise(found.text)
            setSaved(editor.text, name, found.place)
            news = text.home.renewed
        }
    } catch (error) {
        // The project on the device is as good while GitHub cannot be reached; saving will say why.
        if (!(error instanceof GitHubError)) {
            throw error
        }
    }
}

// Opens a file chosen or dropped by the user: a project goes to the editor, an IFC to the view.
async function openFile(file: File): Promise<void> {
    const name = file.name.toLowerCase()
    if (name.endsWith('.vbm')) {
        await openProject(await file.text(), file.name)
        return
    }
    showEditor()
    if (!name.endsWith('.ifc')) {
        show(text.notProject, true)
        return
    }
    try {
        await setWalk(false)
        show(text.loading)
        const bytes = new Uint8Array(await file.arrayBuffer())
        await viewer.open(bytes, file.name, (share) => show(text.converting(Math.round(share * 100))))
        await showNotes()
        emptyBox.hidden = true
        setViewButtons(true)
        show(text.loaded(file.name))
    } catch (error) {
        show(text.failed(error instanceof Error ? error.message : String(error)), true)
    }
}

// Lets the buttons of the view be used when there is something to see.
function setViewButtons(isShown: boolean): void {
    for (const button of [
        fitButton,
        cutButton,
        measureButton,
        notesButton,
        walkButton,
        materialsButton,
        visibilityButton,
    ]) {
        button.disabled = !isShown
    }
}

// Marks elements chosen in the navigator, and shows the data of one alone.
function choose(items: Item[]): void {
    const isDrawn = viewer.select(items)
    const [item] = items
    if (viewer.isCutAway(items)) {
        // Above the level the project is cut at, there would be nothing to see.
        levelSelect.value = ''
        offerLevels(project?.levels ?? [])
    }
    // On a narrow view the data would hide the element: a touch of it in the view shows them.
    if (items.length === 1 && view.clientWidth >= 512 && !comparison) {
        showPanel(undefined)
        details.show({ source: 'text', item }, project)
    }
    if (!isDrawn) {
        show(text.navigator.notDrawn, true)
    } else if (items.every((each) => viewer.visibility.hides(each))) {
        show(text.navigator.hidden)
    } else if (viewer.isCutAway(items)) {
        show(text.cutAway)
    } else {
        show('')
    }
}

// Marks what is touched twice in the navigator, and brings the camera to it; a group is not marked.
async function zoomTo(items: Item[], isGroup: boolean): Promise<void> {
    if (isGroup) {
        viewer.unpick()
        show('')
    } else {
        choose(items)
    }
    await setWalk(false)
    await viewer.zoomTo(items, freeArea())
}

// The largest part of the view that its buttons and the data leave free.
function freeArea(): Area {
    const whole = view.getBoundingClientRect()
    const top = element('ghost').parentElement!.getBoundingClientRect().bottom - whole.top
    const free: Area = { x: 0, y: top, width: whole.width, height: whole.height - top }
    const panel = [element('details'), versionsBox].find((each) => !each.hidden)
    if (!panel) {
        return free
    }
    const box = panel.getBoundingClientRect()
    const below = box.bottom - whole.top
    const beside: Area = { ...free, width: box.left - whole.left }
    const under: Area = { ...free, y: below, height: whole.height - below }
    const above: Area = { ...free, height: box.top - whole.top - top }
    const room = ({ width, height }: Area): number => Math.min(width, height)
    return [beside, under, above].reduce((best, area) => (room(area) > room(best) ? area : best))
}

// Lets the second touch of a double one reach the view, when the data come under the finger.
function letTouchesThrough(): void {
    const panel = element('details')
    panel.classList.add('is-new')
    window.setTimeout(() => panel.classList.remove('is-new'), 400)
}

// Shows the text of the project at a line (from 0), in the pane.
function showText(line: number): void {
    showPane(true)
    showTab('text')
    editor.goToLine(line)
}

// Shows the navigator or the text in the pane.
function showTab(tab: 'navigator' | 'text'): void {
    element('navigator').hidden = tab !== 'navigator'
    element('editor').hidden = tab !== 'text'
    element('text-tools').hidden = tab !== 'text'
    navigatorTab.setAttribute('aria-pressed', String(tab === 'navigator'))
    textTab.setAttribute('aria-pressed', String(tab === 'text'))
    window.dispatchEvent(new Event('resize'))
}

// Shows or hides the pane; the view takes the room left.
function showPane(isShown: boolean): void {
    pane.hidden = !isShown
    paneButton.setAttribute('aria-pressed', String(isShown))
    // The renderer follows the size of its element.
    window.dispatchEvent(new Event('resize'))
}

// Shows or hides the settings of the sticks: their switch and the sliders of the sensitivity.
function showSensitivity(isShown: boolean): void {
    sensitivityRange.hidden = !isShown
    sensitivityButton.setAttribute('aria-pressed', String(isShown))
}

// Draws the models in another mode, and says so while the lines of a large one are worked out.
async function setDisplayMode(mode: DisplayMode): Promise<void> {
    const wait = window.setTimeout(() => show(text.visibility.drawing), 300)
    try {
        await viewer.setDisplayMode(mode)
    } catch (error) {
        show(text.failed(error instanceof Error ? error.message : String(error)), true)
    } finally {
        window.clearTimeout(wait)
    }
    if (status.textContent === text.visibility.drawing) {
        show('')
    }
}

/** The shortest and the longest range of the cut, in metres. */
const cutRadii = { shortest: 0.3, longest: 30 }

// Follows the slider of the range: each step is a share longer than the last, so that a short
// range is set as finely as a long one.
function updateRadius(): void {
    const { shortest, longest } = cutRadii
    viewer.bubbleRadius = shortest * (longest / shortest) ** (radiusInput.valueAsNumber / 100)
    radiusValue.textContent = `${viewer.bubbleRadius.toFixed(viewer.bubbleRadius < 10 ? 1 : 0)} m`
}

// Follows the slider of the height of the eyes.
function updateEyeHeight(): void {
    viewer.eyeHeight = eyeInput.valueAsNumber
    eyeValue.textContent = `${viewer.eyeHeight.toFixed(2)} m`
}

// Starts or ends the visit on foot.
async function setWalk(isWalking: boolean): Promise<void> {
    if (isWalking === viewer.walking) {
        return
    }
    if (isWalking) {
        show(text.walkPreparing)
        await viewer.startWalk()
        const hasFingers = window.matchMedia('(any-pointer: coarse)').matches
        const touchHint = viewer.hasSticks ? text.walkStartedTouch : text.walkStartedNoSticks
        show(hasFingers ? touchHint : text.walkStartedKeys)
        // The keys move the visitor, no longer the cursor of the text.
        ;(document.activeElement as HTMLElement | null)?.blur()
    } else {
        await viewer.stopWalk()
        show('')
    }
    walkButton.setAttribute('aria-pressed', String(viewer.walking))
    // Each visit starts with walls that stop.
    ghostButton.hidden = !viewer.walking
    eyeRange.hidden = !viewer.walking
    ghostButton.setAttribute('aria-pressed', String(viewer.ghost))
}

// Saves the project where it comes from: on GitHub, or in a file. Gives whether it is saved.
async function save(): Promise<boolean> {
    if (!current.place || isChanged()) {
        // Without the grammar, the text is saved as it is.
        await tidy().catch(() => false)
    }
    if (!current.place) {
        download(editor.text, current.name, 'text/plain;charset=utf-8')
        setSaved(editor.text, current.name)
        return true
    }
    saveButton.disabled = true
    show(text.home.saving)
    try {
        return await saveOnGitHub(current.place)
    } catch (error) {
        show(sayProblem(error), true)
        return false
    } finally {
        saveButton.disabled = false
    }
}

// Saves the project in a new commit. When the file changed on GitHub since, the person chooses
// which text stays.
async function saveOnGitHub(place: Place): Promise<boolean> {
    const { name } = current
    const source = editor.text
    if (!isChanged()) {
        show(text.home.saved(`${place.owner}/${place.repository}`))
        return true
    }
    let written: Place
    try {
        written = await github.write(place, source, text.home.commit(name))
    } catch (error) {
        if (!(error instanceof GitHubError) || error.problem !== 'clash') {
            throw error
        }
        const { title, message, mine, theirs, cancel } = text.home.clash
        const answer = await ask(title, message, { mine, theirs }, cancel)
        if (answer === undefined) {
            show(text.home.problems.clash, true)
            return false
        }
        const found = await github.readAgain(place)
        if (answer === 'theirs') {
            editor.revise(found.text)
            setSaved(editor.text, name, found.place)
            show(text.home.renewed)
            return true
        }
        written = await github.write(found.place, source, text.home.commit(name))
    }
    setSaved(source, name, written)
    show(text.home.saved(`${place.owner}/${place.repository}`))
    return true
}

// Exports the project as it is written now to an IFC file, downloaded by the browser.
async function exportProject(): Promise<void> {
    try {
        // The guids given to the new objects stay in the text, so the next export has the same.
        await tidy()
        const tree = (await parser).parse(editor.text)
        const { project: found } = read(tree)
        tree.delete()
        const name = `${current.name.replace(/\.vbm$/i, '')}.ifc`
        const model = exportIfc(found, name)
        if (model.count === 0) {
            show(text.exportEmpty, true)
            return
        }
        download(model.text, name, 'application/x-step')
        show(text.exported(name, model.count, model.missing), model.missing.length > 0)
    } catch (error) {
        show(text.exportFailed(error instanceof Error ? error.message : String(error)), true)
    }
}

// Gives a text in a file, downloaded by the browser.
function download(content: string, name: string, type: string): void {
    const blob = new Blob([content], { type })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name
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

fitButton.addEventListener('click', () => void setWalk(false).then(() => viewer.fitAll()))
cutButton.addEventListener('click', () => togglePanel('cuts', cutsBox))
measureButton.addEventListener('click', () => togglePanel('measures', measuresBox))
notesButton.addEventListener('click', () => togglePanel('notes', notesBox))
bubbleInput.addEventListener('change', () => {
    viewer.bubbleEnabled = bubbleInput.checked
    cutRange.hidden = !viewer.bubbleEnabled
    showCutState()
    if (viewer.bubbleEnabled && !viewer.walking) {
        show(text.cutStarted)
    }
})
radiusInput.addEventListener('input', updateRadius)
ghostButton.addEventListener('click', () => {
    viewer.ghost = !viewer.ghost
    ghostButton.setAttribute('aria-pressed', String(viewer.ghost))
    show(viewer.ghost ? text.ghostOn : text.ghostOff)
})
// The height of the eyes is kept on the device.
const eyeKey = 'ordito.eye-height'
eyeInput.value = localStorage.getItem(eyeKey) ?? eyeInput.value
updateEyeHeight()
eyeInput.addEventListener('input', () => {
    updateEyeHeight()
    localStorage.setItem(eyeKey, eyeInput.value)
})
walkButton.addEventListener('click', () => {
    setWalk(!viewer.walking).catch((error: unknown) => {
        show(text.failed(error instanceof Error ? error.message : String(error)), true)
    })
})
showAllButton.addEventListener('click', () => {
    viewer.visibility.clear()
    renewVisibility()
    fillVisibility()
})
clearLooksButton.addEventListener('click', () => {
    viewer.visibility.clearAppearances()
    renewAppearance()
    fillVisibility()
})
// The notes are shown until the person unticks them; the choice is kept on the device.
const showNotesKey = 'ordito.show.notes'
showNotesInput.checked = localStorage.getItem(showNotesKey) !== 'false'
viewer.notes.isShown = showNotesInput.checked
showNotesInput.addEventListener('change', () => {
    viewer.notes.isShown = showNotesInput.checked
    localStorage.setItem(showNotesKey, String(showNotesInput.checked))
})
// The mode is kept on the device.
const modeKey = 'ordito.display'
for (const mode of displayModes) {
    const choice = document.createElement('input')
    choice.type = 'radio'
    choice.name = 'display-mode'
    choice.checked = mode === (localStorage.getItem(modeKey) ?? 'materials')
    choice.addEventListener('change', () => {
        localStorage.setItem(modeKey, mode)
        void setDisplayMode(mode)
    })
    const label = document.createElement('label')
    label.append(choice, text.visibility.modes[mode])
    modeGroup.append(label)
    if (choice.checked) {
        void setDisplayMode(mode)
    }
}
// The grid lines and the levels are drawn until the person unticks them; the choice is kept too.
for (const reference of ['grids', 'levels'] as const) {
    const input = element<HTMLInputElement>(`show-${reference}`)
    const key = `ordito.show.${reference}`
    element(`show-${reference}-label`).textContent = text.visibility.references[reference]
    input.checked = localStorage.getItem(key) !== 'false'
    viewer.references[reference] = input.checked
    input.addEventListener('change', () => {
        viewer.references[reference] = input.checked
        localStorage.setItem(key, String(input.checked))
        renewAppearance()
    })
}
materialsButton.addEventListener('click', () => togglePanel('materials', materialsBox))
element('materials-close').addEventListener('click', () => showMaterials(false))
visibilityButton.addEventListener('click', () => togglePanel('visibility', visibilityBox))
element('visibility-close').addEventListener('click', () => showVisibility(false))

versionsButton.addEventListener('click', () => togglePanel('versions', versionsBox))
element('versions-close').addEventListener('click', () => showVersions(false))

sensitivityButton.addEventListener('click', () => togglePanel('sensitivity', sensitivityRange))
// The sticks are off until the person turns them on; the choice is kept on the device.
const sticksKey = 'ordito.sticks.on'
sticksInput.checked = localStorage.getItem(sticksKey) === 'true'
viewer.hasSticks = sticksInput.checked
sticksInput.addEventListener('change', () => {
    viewer.hasSticks = sticksInput.checked
    localStorage.setItem(sticksKey, String(sticksInput.checked))
    show(sticksInput.checked ? text.sticksOn : text.sticksOff)
})
// Each sensitivity is kept on the device. A slider goes from a quarter of the speed to four times,
// its middle being the speed as it is made.
for (const kind of ['move', 'look'] as const) {
    const input = element<HTMLInputElement>(`${kind}-sensitivity`)
    const output = element<HTMLOutputElement>(`${kind}-sensitivity-value`)
    const key = `ordito.sensitivity.${kind}`
    const update = (): void => {
        viewer.sensitivity[kind] = 4 ** (input.valueAsNumber / 20)
        output.textContent = `${Math.round(viewer.sensitivity[kind] * 100)} %`
    }
    input.value = localStorage.getItem(key) ?? '0'
    update()
    input.addEventListener('input', () => {
        update()
        localStorage.setItem(key, input.value)
    })
}
closeButton.addEventListener('click', () => viewer.unpick())
claudeButton.addEventListener('click', () => {
    claudeCopy.textContent = text.claude.copy
    claudeDialog.showModal()
})
claudeClose.addEventListener('click', () => claudeDialog.close())
claudeSwitch.addEventListener('click', () => {
    if (claude.isOn) {
        claude.turnOff()
    } else {
        claude.turnOn()
    }
})
claudeCopy.addEventListener('click', () => {
    // The address is selected too, to be copied by hand where the browser refuses.
    claudeAddress.select()
    navigator.clipboard.writeText(claudeAddress.value).then(
        () => (claudeCopy.textContent = text.claude.copied),
        () => undefined,
    )
})
formatButton.addEventListener('click', () => void tidyFor(text.formatted, text.formattedAlready))
translateButton.addEventListener(
    'click',
    () => void tidyFor(text.translated[otherLanguage], text.formattedAlready, otherLanguage),
)
exportButton.addEventListener('click', () => void exportProject())
saveButton.addEventListener('click', () => void save())
exampleSelect.addEventListener('change', () => {
    void openExample(exampleSelect.value)
    exampleSelect.value = ''
})
levelSelect.addEventListener('change', () => {
    offerLevels(project?.levels ?? [])
    if (levelSelect.value in sections && !viewer.walking) {
        faceSection()
    }
})
sectionInput.addEventListener('input', cutSection)
element('home-open').addEventListener('click', () => fileInput.click())
window.addEventListener('hashchange', showPage)
paneButton.addEventListener('click', () => showPane(pane.hidden !== false))
navigatorTab.addEventListener('click', () => showTab('navigator'))
textTab.addEventListener('click', () => showTab('text'))

// A file dropped anywhere on the page is opened.
document.addEventListener('dragover', (event) => event.preventDefault())
document.addEventListener('drop', (event) => {
    event.preventDefault()
    const file = event.dataTransfer?.files[0]
    if (file) {
        void openFile(file)
    }
})

// The range starts at two metres: an arm's length into what one stands before.
radiusInput.value = String(
    Math.round((100 * Math.log(2 / cutRadii.shortest)) / Math.log(cutRadii.longest / cutRadii.shortest)),
)
updateRadius()

// The text of the last visit, or the example the first time.
const lastText = localStorage.getItem(storageKey)
viewer.visibility.restore(localStorage.getItem(hiddenKey) ?? '{}')
load(lastText ?? firstExample)
if (lastText === null) {
    setSaved(editor.text, `SmallHouse.${language}.vbm`)
}
showCurrent()

// The connector starts from the text shown, or gives what Claude changed since the last visit.
showClaude('off')
claude.resume()

// GitHub comes back to the page with how it ended in the address, which is then cleaned.
const outcome = new URLSearchParams(window.location.search).get('github')
if (window.location.search !== '') {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
}
showPage()
void home.load(outcome)
void renew()
