// Language/Location.ts - where a project is: its setting, its address, its place on Earth, how its
// plan is turned from the true north, and its climate, read from the lines under `site`
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import type { Node } from 'web-tree-sitter'
import { firstLine, lengthOf, textOf, type Millimetres, type ProblemCode, type Project } from './Model'
import { wordIn } from './Words'

/** The address of a project, in the words of its text. */
export interface Address {
    street: string
    town?: string
    region?: string
    postalCode?: string
    country?: string
}

/** The sides the wind comes from, clockwise from the north. */
const windSides = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] as const

/** A side the wind comes from. */
export type WindSide = (typeof windSides)[number]

/** What the weather is over the years; temperatures are in degrees Celsius. */
export interface Climate {
    /** The station and the years it comes from. */
    source: string
    mean?: number
    /** The mean temperature of some months, from 1 for January. */
    months: { month: number; temperature: number }[]
    /** The rain and the melted snow of a year, in millimetres. */
    precipitation?: number
    /** The snow that falls in a year, in centimetres. */
    snow?: number
    /** The mean speed of the wind, in km/h, and where it mostly comes from. */
    wind?: { speed: number; from?: WindSide }
}

/** What a building is worked out for, as a building code gives it. */
export interface DesignData {
    source: string
    /** The outside temperature its heating is chosen for, in degrees Celsius. */
    heating?: number
    degreeDays?: number
    /** The outside temperature its cooling is chosen for, and the one of a wet bulb. */
    cooling?: number
    wetBulb?: number
    /** The loads on the ground or on a wall, in kilopascals; the rain is the one the snow holds. */
    snow?: number
    rain?: number
    wind?: number
}

/** Where a project is. */
export interface Location {
    text: string
    /** Its setting, in English: `in the city`. */
    setting: string
    address?: Address
    /** In degrees, to the north. */
    latitude?: number
    /** In degrees, to the east: it is negative in America. */
    longitude?: number
    /** How high the level 0 of the project is above the sea. */
    elevation?: Millimetres
    /** The angle from the north of the plan to the true north, clockwise, in degrees. */
    trueNorth?: number
    climate?: Climate
    design?: DesignData
    line: number
}

/** The months, by their words in English. */
const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
]

/** The statement each one is written under. */
const owners: Record<string, string> = {
    site: 'project',
    address: 'site',
    position: 'site',
    orientation: 'site',
    climate: 'site',
    design: 'site',
    temperatures: 'climate',
    precipitation: 'climate',
    winds: 'climate',
    heating: 'design',
    cooling: 'design',
    loads: 'design',
}

/**
 * The angle of a side the wind comes from, clockwise from the north, in degrees.
 *
 * @param side - The side.
 */
export function windAngle(side: WindSide): number {
    return windSides.indexOf(side) * 45
}

/**
 * Reads one line of the site into the project.
 *
 * @param node - The statement.
 * @param parentType - The kind of the statement it is indented under.
 * @param project - The project, which the line is added to.
 * @param report - Tells a problem.
 */
export function readLocation(
    node: Node,
    parentType: string | undefined,
    project: Project,
    report: (code: ProblemCode, node: Node, ...words: string[]) => void,
): void {
    const { location } = project
    const isSite = node.type === 'site'
    // A second site, or a line that is not under the one it belongs to.
    if (parentType !== owners[node.type] || isSite === (location !== undefined)) {
        report('misplaced', node, firstLine(node.text))
        return
    }
    const text = (name: string): string | undefined => {
        const found = node.childForFieldName(name)
        return found ? textOf(found) : undefined
    }
    const number = (name: string): number | undefined => {
        const found = node.childForFieldName(name)
        return found ? Number(found.text) : undefined
    }
    // A number that may not be further from 0 than a limit.
    const within = (name: string, limit: number): number | undefined => {
        const value = number(name)
        const found = node.childForFieldName(name)
        if (found && Math.abs(value ?? 0) > limit) {
            report('outOfRange', found, found.text)
            return undefined
        }
        return value
    }
    if (!location) {
        const setting = englishOf(node.childForFieldName('setting'))
        project.location = { text: text('text') ?? '', setting, line: node.startPosition.row }
        return
    }
    const { climate, design } = location
    switch (node.type) {
        case 'address':
            location.address = {
                street: text('street') ?? '',
                town: text('town'),
                region: text('region'),
                postalCode: text('postal_code'),
                country: text('country'),
            }
            break
        case 'position': {
            const elevation = node.childForFieldName('elevation')
            location.latitude = within('latitude', 90)
            location.longitude = within('longitude', 180)
            location.elevation = elevation ? lengthOf(elevation) : undefined
            break
        }
        case 'orientation': {
            const angle = within('angle', 180)
            const isWest = englishOf(node.childForFieldName('towards')) === 'west'
            location.trueNorth = angle !== undefined && isWest ? -angle : angle
            break
        }
        case 'climate':
            location.climate = { source: text('text') ?? '', months: [] }
            break
        case 'design':
            location.design = { source: text('text') ?? '' }
            break
        case 'temperatures':
            for (const each of node.namedChildren.filter(({ type }) => type === 'temperature')) {
                const time = englishOf(each.childForFieldName('time'))
                const temperature = Number(each.childForFieldName('degrees')?.text)
                if (climate && time === 'mean') {
                    climate.mean = temperature
                } else {
                    climate?.months.push({ month: months.indexOf(time) + 1, temperature })
                }
            }
            break
        case 'precipitation':
            Object.assign(climate ?? {}, { precipitation: number('total'), snow: number('snow') })
            break
        case 'winds':
            if (climate) {
                const from = windSides.find((side) => `from the ${side}` === englishOf(node.childForFieldName('from')))
                climate.wind = { speed: number('speed') ?? 0, from }
            }
            break
        case 'heating':
            Object.assign(design ?? {}, { heating: number('degrees'), degreeDays: number('degree_days') })
            break
        case 'cooling': {
            const [cooling, wetBulb] = node.childrenForFieldName('degrees').map((each) => Number(each?.text))
            Object.assign(design ?? {}, { cooling, wetBulb })
            break
        }
        case 'loads':
            for (const load of node.namedChildren.filter(({ type }) => type === 'load')) {
                const name = englishOf(load.childForFieldName('name'))
                Object.assign(design ?? {}, { [name]: Number(load.childForFieldName('pressure')?.text) })
            }
            break
    }
}

// A word of the language, in English, whichever language it is written in.
function englishOf(node: Node | null): string {
    const phrase = node?.text.replaceAll('’', "'").replace(/\s+/g, ' ') ?? ''
    return wordIn(phrase, node?.type ?? '', 'en') ?? phrase
}
