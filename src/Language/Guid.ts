// Language/Guid.ts - the guids of IFC written in the text: 128 bits in 22 characters
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** The 64 digits of a guid of IFC. */
export const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'

/**
 * Whether a text is a guid IFC can hold: its first character only has room for two bits.
 *
 * @param text - The guid as it is written.
 */
export function isGuid(text: string | undefined): text is string {
    return text !== undefined && /^[0-3][0-9A-Za-z_$]{21}$/.test(text)
}

/** Makes a new guid, like no other: a UUID of version 4, drawn by chance. */
export function newGuid(): string {
    let value = BigInt(`0x${uuid()}`)
    let guid = ''
    for (let index = 0; index < 22; index++) {
        guid = digits[Number(value & 63n)] + guid
        value >>= 6n
    }
    return guid
}

// The 32 digits of a UUID of version 4 (RFC 9562). crypto.randomUUID is not offered by a page
// opened without HTTPS, as when it is tried on a tablet of the same network.
function uuid(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
