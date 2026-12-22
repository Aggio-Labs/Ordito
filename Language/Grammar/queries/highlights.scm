; highlights.scm - the categories of words of Voice Building Modeling, which the editor of Ordito
; colours (../README.md, Highlighting): @kind, @name, @reference, @value, @text, @link, @comment
; and @ifc. Where two patterns take the same node, the first one wins.
; Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

; What the IFC export needs, very pale: the guid and a forced IFC class.
(guid) @ifc
(ifc_class) @ifc

(comment) @comment
(text) @text

; The kind of a line: what it is.
(project kind: _ @kind)
(building kind: _ @kind)
(site kind: _ @kind)
(address kind: _ @kind)
(position kind: _ @kind)
(orientation kind: _ @kind)
(climate kind: _ @kind)
(temperatures kind: _ @kind)
(precipitation kind: _ @kind)
(winds kind: _ @kind)
(design kind: _ @kind)
(heating kind: _ @kind)
(cooling kind: _ @kind)
(loads kind: _ @kind)
(grids) @kind
(levels) @kind
(materials) @kind
(made_of kind: _ @kind)
(object kind: _ @kind)
(note kind: _ @kind)
(void kind: _ @kind)
(contour kind: _ @kind)
(type kind: _ @kind)
(layers ["couches" "layers"] @kind)
(between kind: _ @kind)
(geometry kind: _ @kind)
(properties kind: _ @kind)
(placement kind: _ @kind)
(wall kind: _ @kind)
(opening kind: _ @kind)
(roof kind: _ @kind)

; The name of the object a line makes.
(grid name: (identifier) @name)
(level name: (identifier) @name)
(type name: (identifier) @name)
(material name: (identifier) @name)
(object name: (identifier) @name)
(note name: (identifier) @name)
(void name: (identifier) @name)
(wall name: (identifier) @name)
(opening name: (identifier) @name)
(roof name: (identifier) @name)

; A name that points to an object made elsewhere.
(placement level: (identifier) @reference)
(wall type: (identifier) @reference)
(opening type: (identifier) @reference)
(top level: (identifier) @reference)
(top under: (identifier) @reference)
(standing on: (identifier) @reference)
(roof walls: (identifier) @reference)
(roof type: (identifier) @reference)
(roof gables: (identifier) @reference)
(joists from: (identifier) @reference)
(joists to: (identifier) @reference)
(roof from: (identifier) @reference)
(roof to: (identifier) @reference)
(point x: (identifier) @reference)
(point y: (identifier) @reference)
(object type: (identifier) @reference)
(layer material: (identifier) @reference)
(between material: (identifier) @reference)
(made_of material: (identifier) @reference)
(made_of second: (identifier) @reference)
(guard material: (identifier) @reference)

; The values.
(number) @value
(slope) @value
(unit) @value
(role) @value
(flag) @value
(look) @value
(laying) @value
(finish) @value
(direction) @value
(shade) @value
(material colour: (identifier) @value)
(joint colour: (identifier) @value)
(checks colour: (identifier) @value)
(shape_name) @value
(species) @value
(setting) @value
(wind_side) @value
(orientation towards: _ @value)
(offset towards: _ @value)
(descent towards: _ @value)
(railing side: _ @value)

; The rest of each line, in grey, so it reads as a sentence: the linking words.
[
  (project)
  (building)
  (site)
  (address)
  (position)
  (orientation)
  (climate)
  (temperature)
  (temperatures)
  (precipitation)
  (winds)
  (design)
  (heating)
  (cooling)
  (load)
  (loads)
  (grid)
  (level)
  (layers)
  (layer)
  (studs)
  (between)
  (geometry)
  (properties)
  (wall)
  (opening)
  (roof)
  (material)
  (joint)
  (checks)
  (made_of)
  (object)
  (note)
  (void)
  (contour)
] @link
