// GitHub.ts - the projects kept on GitHub: who is signed in, the repositories Ordito may see, and the
// reading, the saving and the making of a project; the sign-in itself is in Connector/GitHub.ts
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** Why GitHub did not do what was asked. */
export type GitHubProblem =
    /** Nobody is signed in, or no longer. */
    | 'signedOut'
    /** Ordito has no GitHub App yet. */
    | 'notReady'
    /** No answer: there is no network. */
    | 'offline'
    /** There is no such repository or file, or Ordito may not see it. */
    | 'missing'
    /** The person or Ordito may not do this. */
    | 'forbidden'
    /** The file changed on GitHub since it was read. */
    | 'clash'
    /** The name is already taken. */
    | 'taken'
    /** Anything else. */
    | 'other'

/** What GitHub refused, and why. */
export class GitHubError extends Error {
    /** Why it was refused. */
    readonly problem: GitHubProblem

    /**
     * @param problem - Why it was refused.
     * @param detail - What GitHub said.
     */
    constructor(problem: GitHubProblem, detail: string = problem) {
        super(detail)
        this.name = 'GitHubError'
        this.problem = problem
    }
}

/** An account that repositories can be made in. */
export interface Owner {
    login: string
    isOrganization: boolean
}

/** A repository that Ordito may see. */
export interface Repository {
    owner: string
    name: string
    branch: string
    isPrivate: boolean
    /** When something was last pushed to it. */
    changed: string
}

/** A file of GitHub, and the version of it that was read (its sha). */
export interface Place {
    owner: string
    repository: string
    branch: string
    path: string
    version: string
}

/** A version of a project: a commit that changed its file. */
export interface Commit {
    /** What names the commit. */
    sha: string
    /** The commit before it, on its branch; none for the first of the repository. */
    parent?: string
    /** The first line of its message. */
    title: string
    author: string
    /** When it was made. */
    date: string
}

/** What Ordito may see of GitHub. */
export interface Reach {
    /** The accounts where Ordito is installed and may make a repository. */
    owners: Owner[]
    repositories: Repository[]
    /** Whether Ordito is installed on an account at all. */
    isInstalled: boolean
}

/** The parts used of an installation of the GitHub App, as GitHub gives it. */
interface InstallationAnswer {
    id: number
    account: { login: string; type: string }
    permissions: Record<string, string | undefined>
}

/** The parts used of a repository, as GitHub gives it. */
interface RepositoryAnswer {
    name: string
    owner: { login: string }
    default_branch: string
    private: boolean
    archived: boolean
    pushed_at: string | null
}

/** The parts used of a commit, as GitHub gives it. */
interface CommitAnswer {
    sha: string
    parents: { sha: string }[]
    commit: { message: string; author: { name: string; date: string } | null }
}

/** The connector, which holds the sign-in; VITE_CONNECTOR gives the one run on this computer. */
const connector = (import.meta.env.VITE_CONNECTOR as string | undefined) ?? 'https://ordito-claude.aggiolabs.app'

const api = 'https://api.github.com'
const pageSize = 100
/** How many versions of a project are asked at a time. */
const historySize = 30

/** The end of the name of a project. */
const extension = '.vbm'

/** How long to wait before asking again a repository just made, in milliseconds. */
const newRepositoryWaits = [500, 1500, 3000]

/** The address that signs in, then comes back to Ordito. */
export const connectAddress = `${connector}/github/connect?from=${encodeURIComponent(new URL(import.meta.env.BASE_URL, window.location.href).href)}`

/** The address where the person chooses the repositories that Ordito may see. */
export const installAddress = `${connector}/github/install`

/** GitHub, for the person signed in. */
export class GitHub {
    /** The token, kept by this page only while it is open. */
    private token: string | undefined

    /** Gives the name of the person signed in. */
    async login(): Promise<string> {
        const user = await this.ask<{ login: string }>('/user')
        return user.login
    }

    /** Signs out, and ends the token. */
    async leave(): Promise<void> {
        this.token = undefined
        await callConnector('leave')
    }

    /** Finds the accounts and the repositories that Ordito may see, the last changed first. */
    async reach(): Promise<Reach> {
        const installations = await this.askAll<InstallationAnswer>('/user/installations', 'installations')
        const found = await Promise.all(
            installations.map(({ id }) =>
                this.askAll<RepositoryAnswer>(`/user/installations/${id}/repositories`, 'repositories'),
            ),
        )
        return {
            isInstalled: installations.length > 0,
            owners: installations
                .filter(({ permissions }) =>
                    [permissions.repository_creation, permissions.administration].includes('write'),
                )
                .map(({ account }) => ({ login: account.login, isOrganization: account.type === 'Organization' })),
            repositories: found
                .flat()
                .filter((repository) => !repository.archived)
                .map(repositoryOf)
                .sort((a, b) => b.changed.localeCompare(a.changed)),
        }
    }

    /** Lists the projects of a repository: the paths of its .vbm files. */
    async projects({ owner, name, branch }: Repository): Promise<string[]> {
        try {
            const { tree } = await this.ask<{ tree: { path: string; type: string }[] }>(
                `/repos/${owner}/${name}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
            )
            return tree
                .filter(({ path, type }) => type === 'blob' && path.toLowerCase().endsWith(extension))
                .map(({ path }) => path)
        } catch (error) {
            // A repository with nothing in it has no tree: GitHub answers with a conflict.
            if (error instanceof GitHubError && error.problem === 'clash') {
                return []
            }
            throw error
        }
    }

    /** Reads a project as it is now, and gives its text and its place. */
    async read({ owner, name, branch }: Repository, path: string): Promise<{ text: string; place: Place }> {
        const file = await this.ask<{ content: string; encoding: string; sha: string }>(
            `${addressOf(owner, name, path)}?ref=${encodeURIComponent(branch)}`,
        )
        if (file.encoding !== 'base64') {
            throw new GitHubError('other', `${path} is too long`)
        }
        return { text: decode(file.content), place: { owner, repository: name, branch, path, version: file.sha } }
    }

    /** Reads again the project of a place. */
    async readAgain({ owner, repository, branch, path }: Place): Promise<{ text: string; place: Place }> {
        return this.read({ owner, name: repository, branch, isPrivate: false, changed: '' }, path)
    }

    /**
     * Reads the text of a project as it was in a version, or as it is on another branch.
     *
     * @param place - The file.
     * @param version - The commit, or the branch.
     */
    async readAt({ owner, repository, path }: Place, version: string): Promise<string> {
        const { text } = await this.read(
            { owner, name: repository, branch: version, isPrivate: false, changed: '' },
            path,
        )
        return text
    }

    /**
     * Lists the versions of a project on its branch, the last one first, a page at a time.
     *
     * @param place - The file.
     * @param page - The page, from 1.
     * @returns The versions, and whether there may be older ones.
     */
    async history(place: Place, page: number): Promise<{ commits: Commit[]; hasMore: boolean }> {
        const { owner, repository, branch, path } = place
        const asked = new URLSearchParams({ sha: branch, path, per_page: String(historySize), page: String(page) })
        const answers = await this.ask<CommitAnswer[]>(`/repos/${owner}/${repository}/commits?${asked}`)
        return {
            commits: answers.map(({ sha, parents, commit }) => ({
                sha,
                parent: parents.at(0)?.sha,
                title: commit.message.split('\n')[0],
                author: commit.author?.name ?? '',
                date: commit.author?.date ?? '',
            })),
            hasMore: answers.length === historySize,
        }
    }

    /** Lists the branches of the repository of a project. */
    async branches({ owner, repository }: Place): Promise<string[]> {
        const all: string[] = []
        for (let page = 1; ; page++) {
            const asked = `per_page=${pageSize}&page=${page}`
            const answer = await this.ask<{ name: string }[]>(`/repos/${owner}/${repository}/branches?${asked}`)
            all.push(...answer.map(({ name }) => name))
            if (answer.length < pageSize) {
                return all
            }
        }
    }

    /** Gives the main branch of the repository of a project. */
    async mainBranch({ owner, repository }: Place): Promise<string> {
        const { default_branch: main } = await this.ask<RepositoryAnswer>(`/repos/${owner}/${repository}`)
        return main
    }

    /** Gives the last commit of the branch of a project. */
    async lastCommit({ owner, repository, branch }: Place): Promise<string> {
        const { object } = await this.ask<{ object: { sha: string } }>(
            `/repos/${owner}/${repository}/git/ref/heads/${pathOf(branch)}`,
        )
        return object.sha
    }

    /**
     * Counts the commits of the branch of a project that another branch does not have.
     *
     * @param place - The project, on its branch.
     * @param main - The other branch.
     */
    async ownCommits({ owner, repository, branch }: Place, main: string): Promise<number> {
        const between = `${encodeURIComponent(main)}...${encodeURIComponent(branch)}`
        const answer = await this.ask<{ ahead_by: number }>(
            `/repos/${owner}/${repository}/compare/${between}?per_page=1`,
        )
        return answer.ahead_by
    }

    /**
     * Makes a branch in the repository of a project.
     *
     * @param place - The project.
     * @param name - The name of the branch.
     * @param sha - The commit it starts from.
     */
    async makeBranch({ owner, repository }: Place, name: string, sha: string): Promise<void> {
        await this.ask(`/repos/${owner}/${repository}/git/refs`, 'POST', { ref: `refs/heads/${name}`, sha })
    }

    /** Takes away the branch of a project from its repository. */
    async removeBranch({ owner, repository, branch }: Place): Promise<void> {
        await this.ask(`/repos/${owner}/${repository}/git/refs/heads/${pathOf(branch)}`, 'DELETE')
    }

    /**
     * Saves a project in a new commit, and gives its place with its new version. It is refused as a
     * clash when the file changed on GitHub since the version of the place.
     *
     * @param place - The file, with an empty version when it is new, and an empty branch for the main one.
     * @param text - The whole text.
     * @param message - The message of the commit.
     */
    async write(place: Place, text: string, message: string): Promise<Place> {
        const answer = await this.ask<{ content: { sha: string } }>(
            addressOf(place.owner, place.repository, place.path),
            'PUT',
            {
                message,
                content: encode(text),
                ...(place.branch && { branch: place.branch }),
                ...(place.version && { sha: place.version }),
            },
        )
        return { ...place, version: answer.content.sha }
    }

    /** Makes an empty repository. */
    async makeRepository(owner: Owner, name: string, description: string, isPrivate: boolean): Promise<Repository> {
        const path = owner.isOrganization ? `/orgs/${owner.login}/repos` : '/user/repos'
        return repositoryOf(await this.ask<RepositoryAnswer>(path, 'POST', { name, description, private: isPrivate }))
    }

    /**
     * Writes a new project in a repository, on its main branch, and gives its place.
     *
     * @param isJustMade - Whether the repository was just made: GitHub may take a moment to open it.
     */
    async writeNew(
        repository: Repository,
        path: string,
        text: string,
        message: string,
        isJustMade: boolean,
    ): Promise<Place> {
        // Without the name of a branch, the first commit of an empty repository makes it.
        const place = { owner: repository.owner, repository: repository.name, branch: '', path, version: '' }
        const waits = isJustMade ? [...newRepositoryWaits] : []
        for (;;) {
            try {
                return { ...(await this.write(place, text, message)), branch: repository.branch }
            } catch (error) {
                const isEarly =
                    error instanceof GitHubError && ['missing', 'forbidden', 'clash'].includes(error.problem)
                const wait = waits.shift()
                if (!isEarly || wait === undefined) {
                    throw error
                }
                await new Promise((resolve) => window.setTimeout(resolve, wait))
            }
        }
    }

    // Asks for every page of a list.
    private async askAll<T>(path: string, name: string): Promise<T[]> {
        const all: T[] = []
        for (let page = 1; ; page++) {
            const answer = await this.ask<Record<string, T[]>>(`${path}?per_page=${pageSize}&page=${page}`)
            all.push(...answer[name])
            if (answer[name].length < pageSize) {
                return all
            }
        }
    }

    // Asks the API of GitHub; a token it refuses is renewed once.
    private async ask<T>(path: string, method = 'GET', body?: object): Promise<T> {
        this.token ??= await askToken(false)
        let response = await this.send(path, method, body)
        if (response.status === 401) {
            this.token = undefined
            this.token = await askToken(true)
            response = await this.send(path, method, body)
        }
        if (!response.ok) {
            throw await problemOf(response, method)
        }
        // What is taken away is answered with nothing.
        return (response.status === 204 ? undefined : await response.json()) as T
    }

    // Sends one request to the API of GitHub.
    private send(path: string, method: string, body?: object): Promise<Response> {
        return reach(`${api}${path}`, {
            method,
            // GitHub lets a browser keep an answer a minute: a version just saved would be missed.
            cache: 'no-store',
            headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${this.token}`,
                'X-GitHub-Api-Version': '2022-11-28',
            },
            body: body && JSON.stringify(body),
        })
    }
}

/** Makes the name of a repository or of a file from the name of a project: "Été 2" gives "ete-2". */
export function slugOf(name: string): string {
    return name
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 80)
        .replace(/^-|-$/g, '')
}

// Asks the connector for the token of the person signed in. One page asks at a time, since a token
// is renewed only once.
async function askToken(isRefused: boolean): Promise<string> {
    const response = await navigator.locks.request('ordito.github.token', () =>
        callConnector(isRefused ? 'token?renew' : 'token'),
    )
    if (response.ok) {
        return ((await response.json()) as { token: string }).token
    }
    const problems: Record<number, GitHubProblem> = { 401: 'signedOut', 502: 'offline', 503: 'notReady' }
    throw new GitHubError(problems[response.status] ?? 'other', `HTTP ${response.status}`)
}

// Sends a request to the sign-in of the connector, with its cookies.
function callConnector(door: string): Promise<Response> {
    return reach(`${connector}/github/${door}`, { method: 'POST', credentials: 'include' })
}

// Sends a request, and says that there is no network when nothing answers.
async function reach(address: string, options: RequestInit): Promise<Response> {
    try {
        return await fetch(address, options)
    } catch (error) {
        if (error instanceof TypeError) {
            throw new GitHubError('offline', error.message)
        }
        throw error
    }
}

// Reads why GitHub refused.
async function problemOf(response: Response, method: string): Promise<GitHubError> {
    const answer = (await response.json().catch(() => ({}))) as { message?: string }
    const problems: Record<number, GitHubProblem> = {
        401: 'signedOut',
        403: 'forbidden',
        404: 'missing',
        409: 'clash',
        // Sent for a name already taken, by a repository or by a file.
        422: method === 'GET' ? 'other' : 'taken',
    }
    return new GitHubError(problems[response.status] ?? 'other', answer.message ?? `HTTP ${response.status}`)
}

// Keeps the parts used of a repository.
function repositoryOf(answer: RepositoryAnswer): Repository {
    return {
        owner: answer.owner.login,
        name: answer.name,
        branch: answer.default_branch,
        isPrivate: answer.private,
        changed: answer.pushed_at ?? '',
    }
}

// The address of a file in the API.
function addressOf(owner: string, repository: string, path: string): string {
    return `/repos/${owner}/${repository}/contents/${pathOf(path)}`
}

// Writes a path, or the name of a branch, in an address.
function pathOf(path: string): string {
    return path.split('/').map(encodeURIComponent).join('/')
}

// Writes a text in base 64, as GitHub takes a file.
function encode(text: string): string {
    return btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''))
}

// Reads a text from base 64, cut in lines by GitHub.
function decode(content: string): string {
    const bytes = Uint8Array.from(atob(content.replaceAll('\n', '')), (letter) => letter.charCodeAt(0))
    return new TextDecoder().decode(bytes)
}
