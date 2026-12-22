// AppearanceControl.ts - the button that opens the settings of how something appears in the 3D view:
// how see-through it is, and the tint of its surfaces
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import { text } from './Text'
import type { Appearance } from './Visibility'

const words = text.visibility

/** The tints offered at a touch; any other is chosen in the list of colours of the device. */
const tints = [0xd64541, 0xe8862e, 0xe5bd2f, 0x4c9f50, 0x2f9c9c, 0x3b6fd4, 0x8d5bc4]

/** The settings opened, by the name each was given, kept open when a window is filled again. */
const opened = new Set<string>()

/**
 * Makes the button and the settings of how something appears.
 *
 * @param key - The name of what they set, used once in the page.
 * @param label - The same, for the user.
 * @param current - How it appears now.
 * @param onChange - Called with how it appears from now on.
 */
export function appearanceControl(
    key: string,
    label: string,
    current: Appearance,
    onChange: (appearance: Appearance) => void,
): { button: HTMLButtonElement; settings: HTMLElement } {
    let appearance = current
    const button = document.createElement('button')
    button.type = 'button'
    button.classList.add('look')
    button.title = words.appearance
    button.ariaLabel = `${words.appearance} : ${label}`
    const sample = document.createElement('span')
    button.append(sample)

    const settings = document.createElement('div')
    settings.classList.add('look-settings')
    settings.hidden = !opened.has(key)
    button.addEventListener('click', () => {
        settings.hidden = !settings.hidden
        if (settings.hidden) {
            opened.delete(key)
        } else {
            opened.add(key)
        }
        follow()
    })

    const slider = document.createElement('input')
    slider.type = 'range'
    slider.min = '0'
    slider.max = '95'
    slider.step = '5'
    const share = document.createElement('output')
    const transparency = document.createElement('label')
    transparency.classList.add('transparency')
    const name = document.createElement('span')
    name.textContent = words.transparency
    transparency.append(name, slider, share)
    slider.addEventListener('input', () => {
        const opacity = slider.valueAsNumber === 0 ? undefined : 1 - slider.valueAsNumber / 100
        change({ ...appearance, opacity })
    })

    const chips = document.createElement('div')
    chips.classList.add('tints')
    chips.role = 'group'
    chips.ariaLabel = words.tint
    const swatches = [undefined, ...tints].map((tint, index) => {
        const chip = document.createElement('button')
        chip.type = 'button'
        chip.classList.add('tint')
        chip.ariaLabel = tint === undefined ? words.noTint : `${words.tint} ${index}`
        chip.title = tint === undefined ? words.noTint : ''
        chip.style.background = tint === undefined ? '' : cssOf(tint)
        chip.classList.toggle('none', tint === undefined)
        chip.addEventListener('click', () => change({ ...appearance, tint }))
        return { chip, tint }
    })
    const other = document.createElement('input')
    other.type = 'color'
    other.classList.add('tint')
    other.title = other.ariaLabel = words.otherTint
    other.addEventListener('input', () => change({ ...appearance, tint: parseInt(other.value.slice(1), 16) }))
    chips.append(...swatches.map(({ chip }) => chip), other)
    settings.append(transparency, chips)

    // Shows the settings as they now are.
    function follow(): void {
        const { opacity = 1, tint } = appearance
        const percent = Math.round((1 - opacity) * 100)
        slider.value = String(percent)
        share.textContent = `${percent} %`
        button.setAttribute('aria-expanded', String(!settings.hidden))
        button.classList.toggle('changed', percent > 0 || tint !== undefined)
        sample.style.background = tint === undefined ? '' : cssOf(tint)
        sample.style.opacity = String(Math.max(0.25, opacity))
        for (const swatch of swatches) {
            swatch.chip.setAttribute('aria-pressed', String(swatch.tint === tint))
        }
        const isOther = tint !== undefined && !tints.includes(tint)
        other.classList.toggle('chosen', isOther)
        if (isOther) {
            other.value = cssOf(tint)
        }
    }

    // Takes a change made by the user.
    function change(next: Appearance): void {
        appearance = next
        follow()
        onChange(next)
    }

    follow()
    return { button, settings }
}

// A colour as CSS writes it.
function cssOf(colour: number): string {
    return `#${colour.toString(16).padStart(6, '0')}`
}
