// VersionPanel.ts - the window of the versions of a project: its branch, its history on GitHub, the
// two versions to compare, and what changed between them, with its bar over the view
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { elementOf, type Change, type Side, type Status } from './Compare'
import type { Current } from './Current'
import { element, make, makeButton } from './Element'
import { GitHubError, type Commit, type GitHub, type Place } from './GitHub'
import { sayProblem } from './Home'
import { language, text } from './Text'
import { kindOf, nameOf } from './Visibility'

/** A version of a project to compare. */
export interface Version {
    /** What it is called, for the person. */
    label: string
    /** Gives its text, empty when the project was not there yet. */
    read: () => Promise<string>
}

/** A comparison shown in the view. */
export interface Comparison {
    before: string
    after: string
    changes: Change[]
    side: Side
}

/** What the window asks of the application. */
export interface VersionActions {
    /** Gives what is known of the project open, and whether it has changes that are not saved. */
    current(): { current: Current; isChanged: boolean; text: string }
    /** Compares two versions, and shows the result. */
    compare(before: Version, after: Version): Promise<void>
    /** Opens the project as it is on another branch; gives false when the person keeps the one open. */
    openBranch(place: Place, branch: string): Promise<boolean>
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
            this.pages = 0
            this.hasMore = false
        }
        this.fill()
        if (!place) {
            this.say(words.onDevice)
        } else if (this.pages === 0) {
            await this.readMore()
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
        const { before, after, changes, side } = comparison
        element<HTMLInputElement>(`side-${side}`).checked = true
        element('comparison-counts').replaceChildren(
            ...statuses.map((status) => {
                const count = changes.filter((change) => change.status === status).length
                return make('span', words.counts[status](count), `status-${status}`)
            }),
        )
        this.changesBox.append(make('p', words.between(before, after)))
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

    // Reads the next page of the history, and the branches with the first one.
    private async readMore(): Promise<void> {
        const { place } = this.actions.current().current
        if (!place) {
            return
        }
        const key = this.shown
        this.say(words.loading)
        this.more.disabled = true
        try {
            const [{ commits, hasMore }, branches] = await Promise.all([
                this.github.history(place, this.pages + 1),
                this.pages === 0 ? this.github.branches(place) : this.branches,
            ])
            // Another project may have been opened in the meantime.
            if (key !== this.shown) {
                return
            }
            this.pages++
            this.commits.push(...commits)
            this.hasMore = hasMore
            this.branches = branches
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
        this.branchSelect.replaceChildren(...this.branches.map((branch) => new Option(branch)))
        this.branchSelect.value = place?.branch ?? ''
        this.trama.hidden = !place
        this.trama.href = place ? `https://aggio-labs.github.io/Trama/#/${place.owner}/${place.repository}` : ''
        this.more.hidden = !this.hasMore

        const versions = place ? this.commits.map((commit) => this.versionOf(place, commit)) : []
        const others = place
            ? this.branches
                  .filter((branch) => branch !== place.branch)
                  .map((branch): Version => ({ label: branch, read: () => this.github.readAt(place, branch) }))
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
                if (error instanceof GitHubError && error.problem === 'missing') {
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
        try {
            await this.actions.compare(before, after)
            this.say('')
            // What changed is listed at the top of the window.
            element('versions').scrollTop = 0
        } catch (error) {
            this.say(sayProblem(error), true)
        }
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
            if (await this.actions.openBranch(place, branch)) {
                await this.open()
                return
            }
            this.say('')
        } catch (error) {
            const isMissing = error instanceof GitHubError && error.problem === 'missing'
            this.say(isMissing ? words.notOnBranch(branch) : sayProblem(error), true)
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

// What tells a file, and the version of it that is open: a save makes the history longer.
function keyOf({ owner, repository, branch, path, version }: Place): string {
    return [owner, repository, branch, path, version].join('\n')
}

// Writes the date of a commit in the language of the device, to the minute.
function sayDate(date: string): string {
    return date && new Date(date).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })
}
