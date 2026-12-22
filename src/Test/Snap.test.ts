// Snap.test.ts - tries how a touch is brought to the corners and the edges of a solid, and the edges of
// the cut face of one (npm run view:test)
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { sectionOf, snap, type Edge } from '../Snap.ts'

const everywhere = (): boolean => true
const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
const edge: Edge = [at(0, 0, 0), at(4, 0, 0)]

void test('a corner is felt before the edge, and nothing is felt from too far', () => {
    assert.deepEqual(snap(at(0.08, 0.02, 0), [edge], 0.1, everywhere), { place: at(0, 0, 0), to: 'corner' })
    assert.deepEqual(snap(at(2, 0.04, 0), [edge], 0.1, everywhere), { place: at(2, 0, 0), to: 'edge' })
    assert.equal(snap(at(2, 0.08, 0), [edge], 0.1, everywhere), undefined)
})

void test('a corner that a cut hides is not felt', () => {
    const found = snap(at(0.03, 0, 0), [edge], 0.1, (place) => place.x > 0.01)
    assert.deepEqual(found, { place: at(0.03, 0, 0), to: 'edge' })
})

void test('the cut face of a wall has four edges, as long as the wall is thick and high', () => {
    // Many triangles on each side: their joints are not corners of the cut face.
    const wall = new THREE.BoxGeometry(5, 2.7, 0.14, 7, 6, 5)
    const place = new THREE.Matrix4().makeRotationY(0.4).setPosition(3, 1.35, -2)
    const way = at(1, 0, 0).transformDirection(place)
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(way, at(0.313, 0, 0).applyMatrix4(place))
    const lengths = sectionOf(wall, place, plane)
        .map(([from, to]) => Math.round(from.distanceTo(to) * 1000))
        .sort((a, b) => a - b)
    assert.deepEqual(lengths, [140, 140, 2700, 2700])
})

void test('a plane beside a solid cuts nothing of it', () => {
    const plane = new THREE.Plane(at(0, 1, 0), -9)
    assert.deepEqual(sectionOf(new THREE.BoxGeometry(1, 1, 1), new THREE.Matrix4(), plane), [])
})
