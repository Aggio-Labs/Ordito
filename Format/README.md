# The Text Format of Ordito

**English** | [Français](README.fr.md)

The native format of Ordito: a drawing written as plain text, one file per
element, so that a person can read it without opening the drawing, ask by voice
for a change, and understand in Git what each change did.

> [!NOTE]
> **Version 0.1, a draft.** It holds grids, levels, wall types, door and window
> types, walls with their openings, and dimensions. What comes next is listed at
> the end.

&nbsp;

## The Principles

- **The intent, not the geometry.** A wall is "a wall of type M1 from A/1 to
  D/1, its left face on the grid", not the coordinates of its lines.
  Ordito works the geometry out; it is never written in the files.
- **References, not coordinates.** An element hangs on grid lines, levels,
  types and other elements. Moving grid line B moves every wall drawn on it.
  Coordinates stay possible, for what has no grid.
- **One file per element**, named after it, in a folder that says what it is
  and on which level. Two people change two walls without a conflict, and
  moving a wall to another level is a file moved.
- **One way to write each thing.** The keys come in a fixed order, a length
  keeps the unit it was written with, and the strict YAML of the format has no
  anchors, aliases or tags. The same change always gives the same lines.
- **Checked before each commit.** `npm run check:format` checks each file
  against its schema and the project as a whole: names, types, levels, grid
  lines, and openings that fit their wall.

*Why: a drawing written this way can be read, changed and reviewed by a person
or an AI without AutoCAD or Ordito, and its history in Git reads like the
log of a project.*

&nbsp;

## A Project

```text
project.yaml              the project: its name, its units, its IFC schema
grids.yaml                the grid lines
levels.yaml               the levels and their elevations
types/
    walls/M1.yaml         a wall type: its layers
    doors/P3.yaml         a door type: its size
    windows/F2.yaml       a window type: its size and its sill
levels/
    rdc/                  a level, named as in levels.yaml
        walls/ext-south.yaml
        dimensions/overall-south.yaml
```

The whole of a small house is in
[Examples/SmallHouse](Examples/SmallHouse), and every key in
[Schema](Schema). The keys and the folders are in English, like IFC and the
code; the names, the materials and the ids are free.

&nbsp;

## Lengths and Points

- **A length** carries its unit and is kept as written: `1200mm`, `3.2m`,
  `120cm`, `3'-6"`, `36"`, `4 1/2"`. A project may mix them; `units` in
  `project.yaml` says only how Ordito shows them.
- **A point** is a grid crossing (`A/1`), a grid crossing moved
  (`{ at: A/1, dx: 300mm, dy: -150mm }`), or coordinates
  (`[1200mm, 3400mm]`). A grid line with `x` runs north-south, one with `y`
  runs east-west.
- **Left and right** are seen from the start of a wall looking to its end. A
  building drawn clockwise has its exterior on the left of every wall.

&nbsp;

## The Files

### Grids and Levels

```yaml
# grids.yaml
grids:
  - { id: A, x: 0mm }
  - { id: B, x: 3000mm }
  - { id: 1, y: 0mm }
```

```yaml
# levels.yaml
levels:
  - { id: rdc, name: Rez-de-chaussée, elevation: 0mm }
  - { id: etage, name: Étage, elevation: 2900mm }
```

### Types

A wall type lists its layers from the left face to the right face of the wall.

```yaml
# types/walls/M2.yaml
id: M2
class: wall-type
name: Cloison, montants 2x4
layers:
  - { material: Gypse, thickness: 13mm, function: finish }
  - { material: Montants 2x4, thickness: 89mm, function: structure }
  - { material: Gypse, thickness: 13mm, function: finish }
```

A door type gives `width` and `height`; a window type also its usual `sill`.

### Walls and Openings

```yaml
# levels/rdc/walls/ext-south.yaml
id: ext-south
class: wall
type: M1
axis: { from: D/1, to: A/1 }
justify: left
top: etage
openings:
  - { id: P-101, type: P4, offset: 6000mm }
  - { id: F-104, type: F2, from: C/1, offset: 0mm }
```

- `justify`: the face on the axis, `left`, `center` or `right`.
- `top`: the level the wall goes up to, or `height` instead.
- An opening sits at `offset` along the axis, measured from `from` (the start
  of the wall when left out) to its centre; a negative offset goes back
  towards the start. A window may have its own `sill`, a door `flip: true`.
- An opening is written on one line, so adding, moving or removing it changes
  one line.

### Dimensions

```yaml
# levels/rdc/dimensions/openings-south.yaml
id: openings-south
class: dimension
between: [ext-west.left, P-101, F-104, ext-east.left]
line: { at: A/1, dy: -900mm }
```

`between` names what is measured, in order: a chain when there are more than
two. A wall gives its face (`.left`, `.right`, `.axis`) or its ends (`.start`,
`.end`), an opening its centre or its edges (`.start`, `.end`), a grid line
`grid:A`. `line` is a point the dimension line passes through.

&nbsp;

## A Change, From the Voice to Git

Asked "move the window F-104 of the south wall 300 mm east", the AI finds
`levels/rdc/walls/ext-south.yaml`, changes one line, runs the check, and
commits:

```diff
   - { id: P-101, type: P4, offset: 6000mm }
-  - { id: F-104, type: F2, from: C/1, offset: 0mm }
+  - { id: F-104, type: F2, from: C/1, offset: -300mm }
```

The rules for whoever changes a project, a person or an AI:

- **One request, one commit**, its message saying what changed in the words of
  the drawing: "South wall: window F-104 moved 300 mm east".
- **Only what was asked.** A change never rewrites the lines around it.
- **The check passes** before the commit; when it cannot, the change is not
  made and the reason is said.

&nbsp;

## To IFC

| Format | IFC |
| --- | --- |
| `project.yaml` | `IfcProject`, `IfcSite`, `IfcBuilding` |
| `grids.yaml` | `IfcGrid`, `IfcGridAxis` |
| a level | `IfcBuildingStorey` |
| a wall type | `IfcWallType`, `IfcMaterialLayerSet` |
| a wall | `IfcWall`, `IfcMaterialLayerSetUsage` |
| an opening | `IfcOpeningElement` filled by `IfcDoor` or `IfcWindow` |
| a dimension | `IfcAnnotation` |

The `id` of each element gives its `Name`; its `GlobalId` is worked out from
the project and the `id`, so it stays the same from one export to the next
(renaming an element gives it a new one).

&nbsp;

## What Comes Next

- Slabs, roofs, rooms, stairs, columns and beams.
- Walls joined at their ends, and walls hung on the face of another.
- Text, tags and free 2D drawing (lines, arcs, hatches) for the details.
- Views and sheets.
- A formatter that writes each file in its one way, so no one has to.
