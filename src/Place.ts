// Place.ts - where a project is and its climate, as lists of labels and values for the navigator
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Location } from './Language/Location'
import { text } from './Text'

/** A label and its value; one without a value is left out. */
type Row = [label: string, value: string | undefined]

const words = text.place

/**
 * Lists where a project is, its climate and what it is worked out for, as far as its text says it.
 *
 * @param location - The site of the project.
 */
export function placeList(location: Location): HTMLElement {
    const { address, latitude, longitude, elevation, trueNorth, climate, design } = location
    const [north, east, south, west] = words.sides
    const position = [angle(latitude, north, south), angle(longitude, east, west)].filter((each) => each !== undefined)
    const postal = [address?.street, address?.town, address?.region, address?.postalCode, address?.country]
    const wind = climate?.wind
    const list = document.createElement('div')
    list.append(
        ...group(location.text, [
            [words.setting, words.settings[location.setting]],
            [words.address, postal.filter(Boolean).join(', ') || undefined],
            [words.position, position.join(', ') || undefined],
            [words.elevation, measure(elevation && Math.round(elevation / 100) / 10, 'm')],
            [words.trueNorth, trueNorth === undefined ? undefined : words.turned(trueNorth)],
        ]),
    )
    if (climate) {
        const yearly = (value: number | undefined, unit: string): string | undefined =>
            value === undefined ? undefined : words.aYear(`${value} ${unit}`)
        list.append(
            ...group(`${words.climate} · ${climate.source}`, [
                [words.mean, measure(climate.mean, '°C')],
                ...climate.months.map(({ month, temperature }): Row => [
                    words.months[month - 1],
                    measure(temperature, '°C'),
                ]),
                [words.precipitation, yearly(climate.precipitation, 'mm')],
                [words.snow, yearly(climate.snow, 'cm')],
                [
                    words.wind,
                    wind && [`${wind.speed} km/h`, wind.from && words.from[wind.from]].filter(Boolean).join(' '),
                ],
            ]),
        )
    }
    if (design) {
        list.append(
            ...group(`${words.design} · ${design.source}`, [
                [words.heating, measure(design.heating, '°C')],
                [words.degreeDays, design.degreeDays?.toString()],
                [words.cooling, measure(design.cooling, '°C')],
                [words.wetBulb, measure(design.wetBulb, '°C')],
                [words.snowLoad, measure(design.snow, 'kPa')],
                [words.rainLoad, measure(design.rain, 'kPa')],
                [words.windLoad, measure(design.wind, 'kPa')],
            ]),
        )
    }
    return list
}

// A title and its rows; the texts come from files, so they are never read as HTML.
function group(title: string, rows: Row[]): HTMLElement[] {
    const heading = document.createElement('h3')
    heading.textContent = title
    const list = document.createElement('dl')
    for (const [label, value] of rows) {
        if (value !== undefined) {
            const [term, said] = [document.createElement('dt'), document.createElement('dd')]
            term.textContent = label
            said.textContent = value
            list.append(term, said)
        }
    }
    return [heading, list]
}

// A number and its unit, or nothing.
function measure(value: number | undefined, unit: string): string | undefined {
    return value === undefined ? undefined : `${value} ${unit}`
}

// An angle on Earth, with the letter of its side.
function angle(degrees: number | undefined, positive: string, negative: string): string | undefined {
    return degrees === undefined ? undefined : `${Math.abs(degrees)}° ${degrees < 0 ? negative : positive}`
}
