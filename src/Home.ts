// Home.ts - the home page of Ordito: the project to resume, the repositories of GitHub, a new
// project, the examples
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Current } from './Current'
import { element, make, makeButton } from './Element'
import {
    connectAddress,
    installAddress,
    slugOf,
    GitHubError,
    type GitHub,
    type Owner,
    type Place,
    type Reach,
    type Repository,
} from './GitHub'
import { language, text } from './Text'

/** What the home page asks of the application. */
export interface HomeActions {
    /** Goes back to the project open. */
    resume(): void
    /** Opens a project in the place of the one open; false when the person keeps the one open. */
    open(source: string, name: string, place?: Place): Promise<boolean>
    /** Opens an example. */
    openExample(name: string): Promise<void>
    /** Gives the text a new project starts from, with guids of its own. */
    startOf(name: string): Promise<string>
}

/** Above this number of repositories, a field finds one by its name. */
const manyRepositories = 6

/** The home page. */
export class Home {
    private readonly github: GitHub
    private readonly actions: HomeActions
    private reach: Reach = { owners: [], repositories: [], isInstalled: false }

    private readonly state = element('github-state')
    private readonly buttons = element('github-buttons')
    private readonly search = element<HTMLInputElement>('repository-search')
    private readonly list = element<HTMLUListElement>('repositories')
    private readonly form = element<HTMLFormElement>('new-project')
    private readonly nameInput = element<HTMLInputElement>('new-name')
    private readonly placeSelect = element<HTMLSelectElement>('new-place')
    private readonly privateInput = element<HTMLInputElement>('new-private')
    private readonly makeButton = element<HTMLButtonElement>('new-make')
    private readonly newState = element('new-state')
    private readonly newDialog = element<HTMLDialogElement>('new-dialog')
    private readonly examplesDialog = element<HTMLDialogElement>('examples-dialog')

    /**
     * @param github - GitHub, for the person signed in.
     * @param actions - What the home page asks of the application.
     * @param examples - The names shown of the examples, by the name that opens them.
     */
    constructor(github: GitHub, actions: HomeActions, examples: Record<string, string>) {
        this.github = github
        this.actions = actions
        this.writeWords()
        element('home-examples').replaceChildren(
            ...Object.entries(examples).map(([name, label]) =>
                makeButton(label, () => {
                    this.examplesDialog.close()
                    void actions.openExample(name)
                }),
            ),
        )
        element('home-new').addEventListener('click', () => this.showNew())
        element('new-close').addEventListener('click', () => this.newDialog.close())
        element('home-show-examples').addEventListener('click', () => this.examplesDialog.showModal())
        element('examples-close').addEventListener('click', () => this.examplesDialog.close())
        element('resume').addEventListener('click', () => actions.resume())
        this.search.addEventListener('input', () => this.showRepositories())
        this.placeSelect.addEventListener('change', () => this.followPlace())
        this.form.addEventListener('submit', (event) => {
            event.preventDefault()
            void this.makeProject()
        })
        this.offerPlaces()
    }

    /** Shows the project open, to go back to it. */
    showCurrent({ name, place }: Current, isChanged: boolean): void {
        const where = place && `${place.owner}/${place.repository}`
        element('resume-words').textContent = text.home.last(name, where, !isChanged)
    }

    /**
     * Finds who is signed in and the repositories Ordito may see.
     *
     * @param outcome - How a sign-in that has just come back ended, from the address of the page.
     */
    async load(outcome?: string | null): Promise<void> {
        this.show(text.home.loading)
        this.reach = { owners: [], repositories: [], isInstalled: false }
        try {
            const login = await this.github.login()
            this.reach = await this.github.reach()
            const { isInstalled, repositories } = this.reach
            this.show(
                isInstalled ? text.home.connected(login, repositories.length) : text.home.notInstalled(login),
                makeLink(text.home.choose, installAddress),
                makeButton(text.home.leave, () => void this.leave()),
            )
        } catch (error) {
            this.showProblem(error, outcome)
        }
        this.showRepositories()
        this.offerPlaces()
    }

    // Says why the repositories are not shown, and what to do.
    private showProblem(error: unknown, outcome?: string | null): void {
        const problem = error instanceof GitHubError ? error.problem : 'other'
        if (problem === 'signedOut') {
            const said = outcome === 'refused' || outcome === 'failed' ? text.home.outcomes[outcome] : text.home.why
            this.show(said, makeLink(text.home.connect, connectAddress))
        } else if (problem === 'notReady') {
            this.show(text.home.problems.notReady)
        } else {
            this.show(
                sayProblem(error),
                makeButton(text.home.again, () => void this.load()),
            )
        }
    }

    // Shows a sentence and its buttons over the list of the repositories.
    private show(words: string, ...buttons: HTMLElement[]): void {
        this.state.textContent = words
        this.buttons.replaceChildren(...buttons)
    }

    // Signs out.
    private async leave(): Promise<void> {
        try {
            await this.github.leave()
        } catch (error) {
            this.show(
                sayProblem(error),
                makeButton(text.home.again, () => void this.load()),
            )
            return
        }
        await this.load()
    }

    // Lists the repositories whose name holds what is searched.
    private showRepositories(): void {
        const { repositories } = this.reach
        this.search.hidden = repositories.length <= manyRepositories
        const searched = this.search.hidden ? '' : this.search.value.trim().toLowerCase()
        this.list.replaceChildren(
            ...repositories
                .filter((repository) => nameOf(repository).toLowerCase().includes(searched))
                .map((repository) => this.makeRow(repository)),
        )
    }

    // Makes the row of a repository: a touch opens its project, or lists those it has.
    private makeRow(repository: Repository): HTMLLIElement {
        const row = document.createElement('li')
        const button = makeButton('', () => void this.openRepository(repository, button, inside), 'repository')
        const date = repository.changed && new Date(repository.changed).toLocaleDateString(language)
        button.append(
            make('strong', repository.name),
            make(
                'small',
                [repository.owner, repository.isPrivate && text.home.private, date].filter(Boolean).join(' · '),
            ),
        )
        const inside = make('div', '', 'inside')
        inside.role = 'status'
        row.append(button, inside)
        return row
    }

    // Opens the only project of a repository, or lists its projects under its row.
    private async openRepository(
        repository: Repository,
        button: HTMLButtonElement,
        inside: HTMLElement,
    ): Promise<void> {
        if (inside.childElementCount > 0) {
            inside.replaceChildren()
            return
        }
        button.disabled = true
        inside.replaceChildren(make('p', text.home.reading))
        try {
            const paths = await this.github.projects(repository)
            if (paths.length === 1) {
                await this.openProject(repository, paths[0])
                inside.replaceChildren()
            } else if (paths.length === 0) {
                inside.replaceChildren(
                    make('p', text.home.noProject),
                    makeButton(text.home.makeHere, () => this.startIn(repository)),
                )
            } else {
                inside.replaceChildren(
                    ...paths.map((path) =>
                        makeButton(path, () => {
                            this.openProject(repository, path).catch((error: unknown) => {
                                inside.replaceChildren(make('p', sayProblem(error), 'error'))
                            })
                        }),
                    ),
                )
            }
        } catch (error) {
            inside.replaceChildren(make('p', sayProblem(error), 'error'))
        } finally {
            button.disabled = false
        }
    }

    // Reads a project and opens it.
    private async openProject(repository: Repository, path: string): Promise<void> {
        const { text: source, place } = await this.github.read(repository, path)
        await this.actions.open(source, fileOf(path), place)
    }

    // Opens the window that makes a project.
    private showNew(): void {
        this.sayNew('')
        this.newDialog.showModal()
        this.nameInput.focus()
    }

    // Opens that window to make a project in a repository that has none.
    private startIn(repository: Repository): void {
        this.placeSelect.value = nameOf(repository)
        this.followPlace()
        this.showNew()
    }

    // Offers where a new project can be kept: a new repository, one that exists, or the device.
    private offerPlaces(): void {
        const { owners, repositories } = this.reach
        const existing = document.createElement('optgroup')
        existing.label = text.home.existing
        existing.append(...repositories.map((repository) => new Option(nameOf(repository))))
        this.placeSelect.replaceChildren(
            ...owners.map(({ login }) => new Option(text.home.newRepository(login))),
            ...(repositories.length > 0 ? [existing] : []),
            new Option(text.home.onDevice),
        )
        this.placeSelect.selectedIndex = 0
        this.followPlace()
    }

    // Asks whether the repository is private only when one is made.
    private followPlace(): void {
        element('new-private-label').hidden = this.chosenOwner() === undefined
    }

    // The account chosen for a new repository, the first ones of the list; undefined for another choice.
    private chosenOwner(): Owner | undefined {
        return this.reach.owners[this.placeSelect.selectedIndex]
    }

    // Makes the project the form asks for, and opens it.
    private async makeProject(): Promise<void> {
        // The language writes a name between parentheses.
        const name = this.nameInput.value.replace(/[()]/g, '').trim()
        const slug = slugOf(name)
        if (slug === '') {
            this.sayNew(text.home.nameless, true)
            return
        }
        const path = `${slug}.vbm`
        const message = text.home.firstCommit(name)
        const owner = this.chosenOwner()
        const repository = this.reach.repositories.find((one) => nameOf(one) === this.placeSelect.value)
        this.makeButton.disabled = true
        this.sayNew(owner || repository ? text.home.making : '')
        try {
            const source = await this.actions.startOf(name)
            let place: Place | undefined
            if (owner) {
                const made = await this.github.makeRepository(owner, slug, name, this.privateInput.checked)
                // The repository stands from here on: it is listed even if its first file is refused.
                this.reach.repositories.unshift(made)
                place = await this.github.writeNew(made, path, source, message, true)
            } else if (repository) {
                place = await this.github.writeNew(repository, path, source, message, false)
            }
            this.sayNew('')
            if (await this.actions.open(source, path, place)) {
                this.nameInput.value = ''
                this.newDialog.close()
            }
        } catch (error) {
            this.sayNew(sayProblem(error), true)
        } finally {
            this.makeButton.disabled = false
            if (owner) {
                this.showRepositories()
                this.offerPlaces()
            }
        }
    }

    // Shows how the making of a project goes, under its form.
    private sayNew(words: string, isError = false): void {
        this.newState.textContent = words
        this.newState.classList.toggle('error', isError)
    }

    // Writes the words of the page in the language of the device.
    private writeWords(): void {
        const words = {
            'home-lead': text.home.lead,
            'home-new': text.home.newProject,
            resume: text.home.resume,
            'home-show-examples': text.example,
            'home-end': text.home.end,
            'repositories-title': text.home.repositories,
            'new-title': text.home.newProject,
            'new-name-label': text.home.name,
            'new-place-label': text.home.where,
            'new-private-words': text.home.privateRepository,
            'new-make': text.home.make,
            'new-close': text.home.replace.cancel,
            'examples-title': text.example,
            'examples-close': text.details.close,
            'home-open': text.home.openFile,
        }
        for (const [id, said] of Object.entries(words)) {
            element(id).textContent = said
        }
        element('home-points').replaceChildren(
            ...text.home.points.map(([word, rest]) => {
                const point = make('li', '')
                point.append(make('strong', word), rest)
                return point
            }),
        )
        this.search.placeholder = text.home.search
        this.search.ariaLabel = text.home.search
        this.nameInput.placeholder = text.home.nameHint
    }
}

/** Says a problem of GitHub in the language of the device. */
export function sayProblem(error: unknown): string {
    if (error instanceof GitHubError && error.problem !== 'other') {
        return text.home.problems[error.problem]
    }
    return text.home.otherProblem(error instanceof Error ? error.message : String(error))
}

// The name of a repository with its owner, as GitHub writes it.
function nameOf(repository: Repository): string {
    return `${repository.owner}/${repository.name}`
}

// The name of the file of a path.
function fileOf(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1)
}

// Makes a link that looks like a button.
function makeLink(words: string, address: string): HTMLAnchorElement {
    const link = make('a', words, 'button')
    link.href = address
    return link
}
