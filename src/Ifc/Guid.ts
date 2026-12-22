// Ifc/Guid.ts - works out the guid of what has none written in the text, always the same from one
// export to the next: a UUID of version 5 (RFC 9562), from the guid of what it belongs to and a
// name, written in the 22 characters of IFC
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/** The 64 digits of a guid of IFC. */
const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'

/** What the guid of a project that has none is worked out from. */
export const orditoGuid = '1vB4C_QFr5ZuHgkDqQ_VJf'

/**
 * Whether a guid can be one of IFC: 22 of its digits, which hold 128 bits.
 *
 * @param guid - The guid as it is written.
 */
export function isGuid(guid: string | undefined): guid is string {
    return guid !== undefined && /^[0-3][0-9A-Za-z_$]{21}$/.test(guid)
}

/**
 * Works out a guid from another one and a name.
 *
 * @param parent - The guid of what it belongs to.
 * @param name - What it is in it, such as `type wall M1`.
 */
export function guidFrom(parent: string, name: string): string {
    const hash = sha1([...bytesOf(parent), ...new TextEncoder().encode(name)]).slice(0, 16)
    hash[6] = (hash[6] & 0x0f) | 0x50
    hash[8] = (hash[8] & 0x3f) | 0x80
    let value = hash.reduce((total, byte) => (total << 8n) | BigInt(byte), 0n)
    let guid = ''
    for (let index = 0; index < 22; index++) {
        guid = digits[Number(value & 63n)] + guid
        value >>= 6n
    }
    return guid
}

// The 16 bytes of a guid.
function bytesOf(guid: string): number[] {
    const value = Array.from(guid).reduce((total, digit) => (total << 6n) | BigInt(digits.indexOf(digit)), 0n)
    return Array.from({ length: 16 }, (_, index) => Number((value >> BigInt(8 * (15 - index))) & 255n))
}

// The SHA-1 of some bytes. The one of the browser answers later, which every line of an export would
// have to wait for; this one tells names apart, it protects nothing.
function sha1(message: number[]): number[] {
    const length = Math.ceil((message.length + 9) / 64) * 64
    const data = new DataView(new ArrayBuffer(length))
    message.forEach((byte, index) => data.setUint8(index, byte))
    data.setUint8(message.length, 0x80)
    data.setUint32(length - 4, message.length * 8)
    const turn = (value: number, by: number): number => (value << by) | (value >>> (32 - by))
    const state = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]
    const words = new Int32Array(80)
    for (let block = 0; block < length; block += 64) {
        for (let index = 0; index < 80; index++) {
            words[index] =
                index < 16
                    ? data.getInt32(block + index * 4)
                    : turn(words[index - 3] ^ words[index - 8] ^ words[index - 14] ^ words[index - 16], 1)
        }
        let [a, b, c, d, e] = state
        for (let index = 0; index < 80; index++) {
            const [mix, constant] =
                index < 20
                    ? [(b & c) | (~b & d), 0x5a827999]
                    : index < 40
                      ? [b ^ c ^ d, 0x6ed9eba1]
                      : index < 60
                        ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc]
                        : [b ^ c ^ d, 0xca62c1d6]
            const next = (turn(a, 5) + mix + e + constant + words[index]) | 0
            ;[a, b, c, d, e] = [next, a, turn(b, 30), c, d]
        }
        ;[a, b, c, d, e].forEach((value, index) => (state[index] = (state[index] + value) | 0))
    }
    return state.flatMap((value) => [24, 16, 8, 0].map((shift) => (value >>> shift) & 255))
}
