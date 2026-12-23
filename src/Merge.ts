// Merge.ts - takes changes made in a text out of a later one, line by line, as Git reverts a commit
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** Lines of a text, from one to before another, and what is put in their place. */
interface Hunk {
    from: number
    to: number
    lines: string[]
}

/** Above this number of pairs of lines to look at, two parts are taken as wholly different. */
const mostPairs = 25_000_000

/**
 * Makes in a text the changes that lead from a second one to a third.
 *
 * @param base - The text the two others come from.
 * @param ours - The text to change.
 * @param theirs - The text that has the changes to make.
 * @returns The text changed, or undefined when both changed the same lines.
 */
export function merge(base: string, ours: string, theirs: string): string | undefined {
    const lines = linesOf(base)
    const [own, asked] = [ours, theirs].map((text) => hunksOf(lines, linesOf(text)))
    const isSame = (one: Hunk, other: Hunk): boolean =>
        one.from === other.from && one.to === other.to && one.lines.join('\n') === other.lines.join('\n')
    // A change already made is not made twice.
    const added = asked.filter((hunk) => !own.some((known) => isSame(known, hunk)))
    const clashes = added.some((hunk) =>
        own.some(
            (known) =>
                (hunk.from < known.to && known.from < hunk.to) ||
                // Of two lines put at one place, nothing says which comes first.
                (hunk.from === known.from && hunk.from === hunk.to && known.from === known.to),
        ),
    )
    if (clashes) {
        return undefined
    }
    const merged: string[] = []
    let next = 0
    for (const { from, to, lines: put } of [...own, ...added].sort((a, b) => a.from - b.from || a.to - b.to)) {
        merged.push(...lines.slice(next, from), ...put)
        next = to
    }
    return [...merged, ...lines.slice(next)].join('\n')
}

// The lines of a text, whichever way they end.
function linesOf(text: string): string[] {
    return text.replaceAll('\r\n', '\n').split('\n')
}

// Finds the parts that differ between two texts, by their longest common run of lines.
function hunksOf(before: string[], after: string[]): Hunk[] {
    const shortest = Math.min(before.length, after.length)
    let start = 0
    while (start < shortest && before[start] === after[start]) {
        start++
    }
    let end = 0
    while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) {
        end++
    }
    const old = before.slice(start, before.length - end)
    const next = after.slice(start, after.length - end)
    if (old.length === 0 && next.length === 0) {
        return []
    }
    if (old.length * next.length > mostPairs) {
        return [{ from: start, to: start + old.length, lines: next }]
    }

    // How many lines are common from each pair of lines to the ends.
    const width = next.length + 1
    const common = new Uint32Array((old.length + 1) * width)
    for (let i = old.length - 1; i >= 0; i--) {
        for (let j = next.length - 1; j >= 0; j--) {
            const at = i * width + j
            common[at] = old[i] === next[j] ? common[at + width + 1] + 1 : Math.max(common[at + width], common[at + 1])
        }
    }
    const hunks: Hunk[] = []
    let [i, j] = [0, 0]
    while (i < old.length || j < next.length) {
        const [from, first] = [i, j]
        while ((i < old.length || j < next.length) && !(i < old.length && j < next.length && old[i] === next[j])) {
            if (j === next.length || (i < old.length && common[(i + 1) * width + j] >= common[i * width + j + 1])) {
                i++
            } else {
                j++
            }
        }
        if (i > from || j > first) {
            hunks.push({ from: start + from, to: start + i, lines: next.slice(first, j) })
        }
        while (i < old.length && j < next.length && old[i] === next[j]) {
            i++
            j++
        }
    }
    return hunks
}
