// VersionPanel.ts - the window of the versions of a project: its branch, its history on GitHub, the
// two versions to compare, and what changed between them, with its bar over the view
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { ask } from './Ask'
import { elementOf, type Change, type Side, type Status } from './Compare'
import type { Current } from './Current'
import { element, make, makeButton } from './Element'
import { GitHubError, slugOf, type Commit, type GitHub, type Place } from './GitHub'
import { sayProblem } from './Home'
import { language, text } from './Text'
import { kindOf, nameOf } from './Visibility'

/** A version of a project to compare. */
export interface Version {
    /** What it is called, for the person. */
    label: string
    /** Gives its text, empty when the project was not there yet. */
    read: () => Promise<string>
    /** Whether it is on another branch: what it changed was not done here, and is not undone here. */
    isElsewhere?: boolean
}

/** A comparison shown in the view. */
export interface Comparison {
    before: string
    after: string
    changes: Change[]
    side: Side
    /** Whether what changed can be taken out of the text as it is now. */
    canUndo: boolean
    /** Whether the text can go back to the version shown. */
    canRestore: boolean
}

/** What the window asks of the application. */
export interface VersionActions {
    /** Gives what is known of the project open, and whether it has changes that are not saved. */
    current(): { current: Current; isChanged: boolean; text: string }
    /** Compares two versions, and shows the result. */
    compare(before: Version, after: Version): Promise<void>
    /**
     * Opens the project as it was read on another branch; gives false when the person keeps the one
     * open. They are not asked when they already agreed to lose what is not saved.
     */
    open(found: { text: string; place: Place }, isAgreed: boolean): Promise<boolean>
    /** Keeps the text open, to be saved at another place from now on. */
    moveTo(place: Place): void
    /** Takes what changed between the versions compared out of the text. */
    undo(): Promise<void>
    /** Puts the version shown in the place of the text. */
    restore(): Promise<void>
    /** Shows one of the two versions compared. */
    showSide(side: Side): void
    /** Marks an element that changed, and brings the camera to it. */
    goTo(change: Change): void
    /** Goes back to the project as it is written. */
    leave(): void
}

const words = text.versions

/** The order the changes are listed in. */
const statuses: Status[] = ['added', 'changed', 'removed']
/** Above this number of elements, a group of changes is folded at first. */
const manyChanges = 40

/** The window of the versions. */
export class VersionPanel {
    /** The file whose history is shown, as `keyOf` gives it. */
    private shown?: string
    private commits: Commit[] = []
    private branches: string[] = []
    /** The main branch of the repository, once it is known. */
    private main?: string
    /** The branches abandoned: GitHub may still list one for a moment. */
    private readonly gone = new Set<string>()
    /** The reading of the history under way, and the file it is of. */
    private reading?: { key: string | undefined; done: Promise<void> }
    private hasMore = false
    /** How many pages of the history were read. */
    private pages = 0
    /** The versions offered in the two lists, in their order. */
    private offered: Version[] = []
    /** The texts read: a commit never changes. */
    private readonly texts = new Map<string, Promise<string>>()
    /** The line of each element that changed. */
    private readonly rows = new Map<object, HTMLButtonElement>()

    private readonly bar = element('comparison')
    private readonly changesBox = element('version-changes')
    private readonly state = element('version-state')
    private readonly branchLabel = element('version-branch-label')
    private readonly branchButtons = element('branch-buttons')
    private readonly branchForm = element<HTMLFormElement>('branch-form')
    private readonly branchName = element<HTMLInputElement>('branch-name')
    private readonly abandonButton = element<HTMLButtonElement>('branch-abandon')
    private readonly branchSelect = element<HTMLSelectElement>('version-branch')
    private readonly form = element<HTMLFormElement>('version-form')
    private readonly beforeSelect = element<HTMLSelectElement>('version-before')
    private readonly afterSelect = element<HTMLSelectElement>('version-after')
    private readonly list = element('version-list')
    private readonly more = element<HTMLButtonElement>('version-more')
    private readonly trama = element<HTMLAnchorElement>('version-trama')

    /**
     * @param github - GitHub, for the person signed in.
     * @param actions - What the window asks of the application.
     */
    constructor(
        private readonly github: GitHub,
        private readonly actions: VersionActions,
    ) {
        element('version-branch-words').textContent = words.branch
        element('version-before-label').textContent = words.before
        element('version-after-label').textContent = words.after
        element('version-compare').textContent = words.compare
        element('branch-new').textContent = words.newBranch
        this.abandonButton.textContent = words.abandon
        element('branch-name-label').textContent = words.branchName
        this.branchName.placeholder = words.branchHint
        element('branch-make').textContent = words.make
        element('branch-cancel').textContent = words.cancel
        this.more.textContent = words.older
        this.trama.textContent = words.trama
        element('comparison-leave').textContent = words.leave
        element('comparison-sides').ariaLabel = words.sides
        for (const side of ['before', 'after'] as const) {
            element(`side-${side}-label`).textContent = words[side]
            element<HTMLInputElement>(`side-${side}`).addEventListener('change', () => actions.showSide(side))
        }
        element('comparison-leave').addEventListener('click', () => actions.leave())
        this.more.addEventListener('click', () => void this.readMore())
        this.branchSelect.addEventListener('change', () => void this.changeBranch())
        element('branch-new').addEventListener('click', () => this.showBranchForm(true))
        element('branch-cancel').addEventListener('click', () => this.showBranchForm(false))
        this.abandonButton.addEventListener('click', () => void this.abandon())
        this.branchForm.addEventListener('submit', (event) => {
            event.preventDefault()
            void this.makeBranch()
        })
        this.form.addEventListener('submit', (event) => {
            event.preventDefault()
            const [before, after] = [this.beforeSelect, this.afterSelect].map(
                (select) => this.offered[Number(select.value)],
            )
            void this.compare(before, after)
        })
    }

    /** Shows the versions of the project open; those of GitHub are read when they are not known yet. */
    async open(): Promise<void> {
        const { place } = this.actions.current().current
        const key = place && keyOf(place)
        if (key !== this.shown) {
            this.shown = key
            this.commits = []
            this.branches = place ? [place.branch] : []
            this.main = undefined
            this.pages = 0
            this.hasMore = false
            this.showBranchForm(false)
        }
        this.fill()
        if (!place) {
            this.say(words.onDevice)
        } else if (this.pages === 0) {
            await this.readMore()
        }
    }

    /** Follows the text: whether it has changes that are not saved. */
    renew(): void {
        const { place } = this.actions.current().current
        if ((place && keyOf(place)) === this.shown) {
            this.fill()
        }
    }

    /**
     * Shows what changed between two versions, or that nothing is compared any more.
     *
     * @param comparison - The two versions, what changed, and the one in the view.
     */
    show(comparison: Comparison | undefined): void {
        this.bar.hidden = !comparison
        this.changesBox.replaceChildren()
        this.rows.clear()
        if (!comparison) {
            return
        }
        const { before, after, changes, side, canUndo, canRestore } = comparison
        element<HTMLInputElement>(`side-${side}`).checked = true
        element('comparison-counts').replaceChildren(
            ...statuses.map((status) => {
                const count = changes.filter((change) => change.status === status).length
                return make('span', words.counts[status](count), `status-${status}`)
            }),
        )
        this.changesBox.append(make('p', words.between(before, after)))
        const buttons = make('div', '', 'buttons')
        if (canUndo) {
            buttons.append(makeButton(words.undo, () => void this.run(() => this.actions.undo())))
        }
        if (canRestore) {
            buttons.append(makeButton(words.restore[side], () => void this.run(() => this.actions.restore())))
        }
        this.changesBox.append(buttons)
        if (changes.length === 0) {
            this.changesBox.append(make('p', words.same))
        }
        for (const status of statuses) {
            const held = changes.filter((change) => change.status === status)
            if (held.length > 0) {
                const group = document.createElement('details')
                group.open = held.length <= manyChanges
                group.append(
                    make('summary', words.counts[status](held.length), `status-${status}`),
                    ...held.map((change) => this.makeRow(change)),
                )
                this.changesBox.append(group)
            }
        }
    }

    /**
     * Lights the line of an element touched in the view, or none.
     *
     * @param change - What became of it, when it changed.
     */
    follow(change: Change | undefined): void {
        for (const row of this.changesBox.querySelectorAll('[aria-current]')) {
            row.removeAttribute('aria-current')
        }
        const item = change && (change.after ?? change.before)
        const row = item && this.rows.get(elementOf(item))
        if (row) {
            row.closest('details')!.open = true
            row.setAttribute('aria-current', 'true')
            row.scrollIntoView({ block: 'nearest' })
        }
    }

    // Makes the line of an element that changed: its kind, its name, and what of it changed.
    private makeRow(change: Change): HTMLButtonElement {
        const item = (change.after ?? change.before)!
        const row = makeButton('', () => this.actions.goTo(change), 'version')
        row.append(make('strong', `${text.visibility.kinds[kindOf(item)]} ${nameOf(item)}`))
        if (change.status === 'changed') {
            row.append(make('small', sayAspects(change)))
        }
        this.rows.set(elementOf(item), row)
        return row
    }

    // Reads the next page of the history; one asked for twice is read once.
    private async readMore(): Promise<void> {
        if (!this.reading || this.reading.key !== this.shown) {
            const reading = { key: this.shown, done: this.readPage() }
            this.reading = reading
            void reading.done.finally(() => {
                if (this.reading === reading) {
                    this.reading = undefined
                }
            })
        }
        await this.reading.done
    }

    // Reads the next page of the history, and the branches with the first one.
    private async readPage(): Promise<void> {
        const { place } = this.actions.current().current
        if (!place) {
            return
        }
        const key = this.shown
        this.say(words.loading)
        this.more.disabled = true
        try {
            const [{ commits, hasMore }, branches, main] = await Promise.all([
                this.github.history(place, this.pages + 1),
                this.pages === 0 ? this.github.branches(place) : this.branches,
                this.main ?? this.github.mainBranch(place),
            ])
            // Another project may have been opened in the meantime.
            if (key !== this.shown) {
                return
            }
            this.pages++
            this.commits.push(...commits)
            this.hasMore = hasMore
            // GitHub may not list yet a branch just made.
            this.branches = [...new Set([...branches, place.branch])].filter(
                (branch) => branch === place.branch || !this.gone.has(nameIn(place, branch)),
            )
            this.main = main
            this.say('')
            this.fill()
        } catch (error) {
            if (key === this.shown) {
                this.say(sayProblem(error), true)
                this.state.append(
                    ' ',
                    makeButton(text.home.again, () => void this.readMore()),
                )
            }
        } finally {
            this.more.disabled = false
        }
    }

    // Fills the window with what is known of the project.
    private fill(): void {
        const { current, isChanged, text: written } = this.actions.current()
        const { place, saved } = current
        const present: Version = { label: words.present, read: () => Promise.resolve(written) }
        const last: Version = { label: words.saved, read: () => Promise.resolve(saved ?? '') }
        const canCompareSaved = isChanged && saved !== undefined

        this.branchLabel.hidden = !place
        this.branchButtons.hidden = !place || !this.branchForm.hidden
        this.abandonButton.hidden = !place || this.main === undefined || place.branch === this.main
        this.branchSelect.replaceChildren(...this.branches.map((branch) => new Option(branch)))
        this.branchSelect.value = place?.branch ?? ''
        this.trama.hidden = !place
        this.trama.href = place ? `https://aggio-labs.github.io/Trama/#/${place.owner}/${place.repository}` : ''
        this.more.hidden = !this.hasMore

        const versions = place ? this.commits.map((commit) => this.versionOf(place, commit)) : []
        const others = place
            ? this.branches
                  .filter((branch) => branch !== place.branch)
                  .map((branch): Version => ({
                      label: branch,
                      read: () => this.github.readAt(place, branch),
                      isElsewhere: true,
                  }))
            : []
        const own = canCompareSaved ? [present, ...versions] : versions
        this.offered = [...own, ...others]
        for (const [select, chosen] of [
            [this.beforeSelect, 1],
            [this.afterSelect, 0],
        ] as const) {
            const group = document.createElement('optgroup')
            group.label = words.otherBranches
            group.append(...others.map(({ label }, index) => new Option(label, String(own.length + index))))
            select.replaceChildren(
                ...own.map(({ label }, index) => new Option(label, String(index))),
                ...(others.length > 0 ? [group] : []),
            )
            select.selectedIndex = Math.min(chosen, this.offered.length - 1)
        }
        this.form.hidden = this.offered.length < 2

        this.list.replaceChildren(
            ...(canCompareSaved ? [this.makeVersion(words.unsaved, words.unsavedHint, last, present)] : []),
            ...(place
                ? this.commits.map((commit, index) => {
                      const { title, author, date, parent } = commit
                      const older: Version = {
                          label: words.previous,
                          read: () => (parent ? this.readCommit(place, parent) : Promise.resolve('')),
                      }
                      const note = [author, sayDate(date)].filter(Boolean).join(' · ')
                      return this.makeVersion(title, note, older, versions[index])
                  })
                : []),
        )
        element('version-list-title').textContent = this.list.childElementCount > 0 ? words.history : ''
    }

    // Makes the line of a version: a touch shows what it changed.
    private makeVersion(title: string, note: string, before: Version, after: Version): HTMLLIElement {
        const line = document.createElement('li')
        const button = makeButton('', () => void this.compare(before, after), 'version')
        button.append(make('strong', title), make('small', note))
        line.append(button)
        return line
    }

    // Gives the version a commit holds, called by its date and its message.
    private versionOf(place: Place, { sha, title, date }: Commit): Version {
        return { label: `${sayDate(date)} · ${title}`, read: () => this.readCommit(place, sha) }
    }

    // Reads the project in a commit; it is empty where the file was not there yet, or no longer.
    private readCommit(place: Place, sha: string): Promise<string> {
        const key = `${place.owner}/${place.repository}/${place.path} ${sha}`
        let found = this.texts.get(key)
        if (!found) {
            found = this.github.readAt(place, sha).catch((error: unknown) => {
                if (isMissing(error)) {
                    return ''
                }
                this.texts.delete(key)
                throw error
            })
            this.texts.set(key, found)
        }
        return found
    }

    // Compares two versions, and says why when they cannot be read.
    private async compare(before: Version, after: Version): Promise<void> {
        this.say(words.comparing)
        await this.run(async () => {
            await this.actions.compare(before, after)
            this.say('')
            // What changed is listed at the top of the window.
            element('versions').scrollTop = 0
        })
    }

    // Does something, and says why when it cannot be done.
    private async run(action: () => Promise<void>): Promise<void> {
        try {
            await action()
        } catch (error) {
            this.say(sayProblem(error), true)
        }
    }

    // Shows the field that names a new branch, in the place of the buttons, or takes it away.
    private showBranchForm(isShown: boolean): void {
        this.branchForm.hidden = !isShown
        this.branchButtons.hidden = isShown
        if (isShown) {
            this.branchName.value = ''
            this.branchName.focus()
        }
    }

    // Makes a branch from the one open, and goes to it with the text as it is, saved or not.
    private async makeBranch(): Promise<void> {
        const { place } = this.actions.current().current
        const name = this.branchName.value.split('/').map(slugOf).filter(Boolean).join('/')
        if (!place || name === '') {
            this.say(words.nameless, true)
            return
        }
        this.say(words.making)
        await this.run(async () => {
            await this.github.makeBranch(place, name, await this.github.lastCommit(place))
            this.gone.delete(nameIn(place, name))
            this.actions.moveTo({ ...place, branch: name })
            await this.open()
            this.say(words.made(name))
        })
    }

    // Abandons the branch open once the person agrees, and goes back to the main one.
    private async abandon(): Promise<void> {
        const { current, isChanged } = this.actions.current()
        const { place } = current
        const { main } = this
        if (!place || main === undefined || place.branch === main) {
            return
        }
        this.say(words.loading)
        await this.run(async () => {
            // The project must be there to go back to, before anything is taken away.
            const [found, sha, count] = await Promise.all([
                this.github.readAgain({ ...place, branch: main }).catch((error: unknown) => {
                    throw isMissing(error) ? new GitHubError('other', words.notOnBranch(main)) : error
                }),
                this.github.lastCommit(place),
                this.github.ownCommits(place, main),
            ])
            this.say('')
            const { title, message, go, cancel } = words.abandoning
            const answer = await ask(title, message(place.branch, main, count, isChanged), { go }, cancel)
            if (answer === undefined) {
                return
            }
            await this.github.removeBranch(place)
            this.gone.add(nameIn(place, place.branch))
            await this.actions.open(found, true)
            await this.open()
            this.say(words.abandoned(place.branch))
            this.state.append(
                ' ',
                makeButton(words.bringBack, () => void this.bringBack(place, sha)),
            )
        })
    }

    // Makes again a branch just abandoned, at its last commit, and opens it.
    private async bringBack(place: Place, sha: string): Promise<void> {
        this.say(words.making)
        await this.run(async () => {
            await this.github.makeBranch(place, place.branch, sha)
            this.gone.delete(nameIn(place, place.branch))
            if (await this.actions.open(await this.github.readAgain(place), false)) {
                await this.open()
            }
            this.say(words.broughtBack(place.branch))
        })
    }

    // Opens the project on the branch chosen; the list goes back to the present one when it is not there.
    private async changeBranch(): Promise<void> {
        const { place } = this.actions.current().current
        const branch = this.branchSelect.value
        if (!place) {
            return
        }
        this.say(words.loading)
        try {
            const found = await this.github.readAgain({ ...place, branch })
            if (await this.actions.open(found, false)) {
                await this.open()
                return
            }
            this.say('')
        } catch (error) {
            this.say(isMissing(error) ? words.notOnBranch(branch) : sayProblem(error), true)
        }
        this.branchSelect.value = place.branch
    }

    // Says how the reading goes, or what went wrong.
    private say(message: string, isError = false): void {
        this.state.textContent = message
        this.state.classList.toggle('error', isError)
    }
}

/**
 * Says in a few words what of an element changed.
 *
 * @param change - The change.
 */
export function sayAspects({ aspects }: Change): string {
    return aspects.map((aspect) => words.aspects[aspect]).join(', ')
}

// Whether GitHub refused because there is no such file or branch.
function isMissing(error: unknown): boolean {
    return error instanceof GitHubError && error.problem === 'missing'
}

// The name of a branch, told apart from those of the other repositories.
function nameIn({ owner, repository }: Place, branch: string): string {
    return `${owner}/${repository} ${branch}`
}

// What tells a file, and the version of it that is open: a save makes the history longer.
function keyOf({ owner, repository, branch, path, version }: Place): string {
    return [owner, repository, branch, path, version].join('\n')
}

// Writes the date of a commit in the language of the device, to the minute.
function sayDate(date: string): string {
    return date && new Date(date).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })
}
