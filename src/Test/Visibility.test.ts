// Visibility.test.ts - tries that what is hidden is kept from one visit to the next
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Visibility } from '../Visibility.ts'

void test('what is hidden is hidden again from the text kept', () => {
    const before = new Visibility()
    before.set('kind', 'wall', true)
    before.set('layer', 'M1 2', true)

    const after = new Visibility()
    after.set('level', 'Étage', true)
    after.restore(before.kept)

    assert.deepEqual(after.hiddenBy('kind'), ['wall'])
    assert.deepEqual(after.hiddenBy('layer'), ['M1 2'])
    assert.deepEqual(after.hiddenBy('level'), [])
})

void test('a text kept that cannot be read hides nothing', () => {
    for (const kept of ['', 'null', '[]', '{"kind": 3, "level": [4]}', '{"kind"']) {
        const visibility = new Visibility()
        visibility.restore(kept)
        assert.equal(visibility.any, false, kept)
    }
})
