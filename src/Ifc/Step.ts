// Ifc/Step.ts - writes a file of STEP (ISO 10303-21), the text an IFC model is kept in: its header,
// its numbered lines and the way each value is written
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** A value as it is written in the file. */
class Written {
    /** @param text - The value, already written. */
    constructor(readonly text: string) {}
}

/** A line of the file, referred to by its number. */
export class Ref extends Written {}

/** What an attribute of a line may hold; a number is a real one. */
export type Value = Written | string | number | boolean | null | undefined | readonly Value[]

/** The value of an attribute that is worked out from the others. */
export const derived: Value = new Written('*')

/**
 * A word of an enumeration.
 *
 * @param word - The word, in capitals.
 */
export function word(word: string): Value {
    return new Written(`.${word}.`)
}

/**
 * A whole number.
 *
 * @param value - The number.
 */
export function whole(value: number): Value {
    return new Written(String(Math.round(value)))
}

/**
 * A value that says its own type, where the attribute takes several.
 *
 * @param type - The type, such as IfcLabel.
 * @param value - The value.
 */
export function typed(type: string, value: Value): Value {
    return new Written(`${type.toUpperCase()}(${write(value)})`)
}

/** A file of STEP being written, line by line. */
export class StepFile {
    private readonly lines: string[] = []
    private readonly shared = new Map<string, Ref>()

    /**
     * Adds a line and gives its reference.
     *
     * @param entity - The class of the line, such as IfcWall.
     * @param attributes - Its attributes, in the order of the schema.
     */
    add(entity: string, ...attributes: Value[]): Ref {
        return this.append(bodyOf(entity, attributes))
    }

    /**
     * Gives the line that says the same thing when there is one, or adds it: for a point, a
     * direction or a profile, which have no identity of their own.
     *
     * @param entity - The class of the line.
     * @param attributes - Its attributes, in the order of the schema.
     */
    share(entity: string, ...attributes: Value[]): Ref {
        const body = bodyOf(entity, attributes)
        let ref = this.shared.get(body)
        if (!ref) {
            ref = this.append(body)
            this.shared.set(body, ref)
        }
        return ref
    }

    /**
     * Gives the whole text of the file.
     *
     * @param schema - The schema its lines follow, such as IFC4.
     * @param view - The model view it is written for.
     * @param name - The name of the file.
     * @param date - When it is written.
     */
    toText(schema: string, view: string, name: string, date: Date): string {
        const time = date.toISOString().slice(0, 19)
        return [
            'ISO-10303-21;',
            'HEADER;',
            `FILE_DESCRIPTION(${write([`ViewDefinition [${view}]`])},'2;1');`,
            `FILE_NAME(${write(name)},'${time}',(''),(''),'Ordito','Ordito','');`,
            `FILE_SCHEMA(('${schema}'));`,
            'ENDSEC;',
            'DATA;',
            ...this.lines,
            'ENDSEC;',
            'END-ISO-10303-21;',
            '',
        ].join('\n')
    }

    // Adds a line, already written, under the next number.
    private append(body: string): Ref {
        const ref = new Ref(`#${this.lines.length + 1}`)
        this.lines.push(`${ref.text}=${body};`)
        return ref
    }
}

// The text of a line after its number.
function bodyOf(entity: string, attributes: Value[]): string {
    return `${entity.toUpperCase()}(${attributes.map(write).join(',')})`
}

// The text of a value.
function write(value: Value): string {
    if (value === null || value === undefined) {
        return '$'
    }
    if (value instanceof Written) {
        return value.text
    }
    if (typeof value === 'string') {
        return `'${encode(value)}'`
    }
    if (typeof value === 'number') {
        return real(value)
    }
    if (typeof value === 'boolean') {
        return value ? '.T.' : '.F.'
    }
    return `(${value.map(write).join(',')})`
}

// A real number, which always has a point, without the zeros that say nothing.
function real(value: number): string {
    const text = value.toFixed(9).replace(/0+$/, '')
    return text === '-0.' ? '0.' : text
}

// A text in the characters a file of STEP takes: the others are written by their number.
function encode(text: string): string {
    return Array.from(text, (character) => {
        const code = character.codePointAt(0) ?? 0
        if (character === "'" || character === '\\') {
            return character + character
        }
        if (code >= 0x20 && code < 0x7f) {
            return character
        }
        const hex = code.toString(16).toUpperCase()
        return code > 0xffff ? `\\X4\\${hex.padStart(8, '0')}\\X0\\` : `\\X2\\${hex.padStart(4, '0')}\\X0\\`
    }).join('')
}
