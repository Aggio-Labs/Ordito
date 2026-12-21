# Voice Building Modeling

**English** | [Français](README.fr.md)

The language of Ordito: a building written in plain sentences, in English or in
French, that can be read aloud, dictated, and followed line by line in Git. Its
files take the extension `.vbm`.

```text
type window F1 (Living room window)
    geometry: 1500 x 1200, sill 900
    properties: exterior, thermal transmittance 1.22 W/m²K

on rdc
    wall sud of M1, from A/1 to B/1, exterior face on the axis, up to toit
        window F-101 of F1, centred at 5750
```

> [!NOTE]
> **Version 0.1, a draft.** It describes the project, the grids, the levels,
> wall, door and window types, walls with their openings, and roofs with two
> slopes. It will take the place of the YAML format described in
> [Format](../Format/README.md). The grammar is in [Grammar](Grammar), and a
> whole house, in both languages, in [Examples](Examples). Ordito reads the
> text, checks it and shows it in 3D as it is written (`src/Language`); the
> properties, the export to IFC and the formatter come next.

&nbsp;

## The Principles

- **Reading first.** A line reads as a sentence: "wall sud of M1, from A/1 to
  B/1". When a choice makes the text easier to read or to dictate, it comes
  before what would be easier to program.
- **The intent, not the geometry.** One writes that a wall runs from A/1 to
  B/1; Ordito works its geometry out, which is never written.
- **References, not coordinates.** An object hangs on grids, levels, types and
  other objects. Moving grid B moves every wall drawn on it.
- **Two languages, one project.** The words of the language exist in English
  and in French; the ids, the numbers and the guids are the same in both. A
  project is translated line for line.
- **No typography of one language.** No quotation marks, no space before a
  colon, no thousands separator: the same file is written the same way on an
  English or a French keyboard.
- **One way to write each thing.** The formatter puts each line back in its
  form, so the same change always gives the same diff.
- **All that IFC needs, without cluttering the reading.** The guids sit at the
  end of the lines, pale, and the IFC class is worked out from the kind of the
  object.

*Why: a project must be read, dictated and changed by a person or an AI without
opening any software, and its history in Git must read like the log of the
site.*

&nbsp;

## A File

A project holds in one `.vbm` file, written in UTF-8. Its parts always come in
this order:

1. the project and its building;
2. the grids;
3. the levels;
4. the types: walls, doors, windows;
5. one block per level, with what is placed on it.

The first line gives the language of the file: `in English` or `en français`.
All the words of the language in a file are in that language.

&nbsp;

## The Writing

### Lines and Indentation

- **One line, one thing.** An object, a layer or a list of properties.
- **The indentation says what belongs to what**: 4 spaces a level, never a
  tab. A door indented under a wall is in that wall.
- **A line too long goes on** over the next one, indented by 4 more spaces.
  Only the `properties:` lines need it for now.
- **A comma parts the pieces of a line.** In a list, the last item comes after
  `and` (`et`): `sud, est, nord and ouest`.

### Free Text

Any text written by a person goes **between parentheses**: a name, a
description, a material.

```text
19 cladding (Wood siding, stained, laid horizontally)
```

Inside, the commas, colons, semicolons and `#` are text, and Ordito ignores
them. A parenthesis opened in the text must be closed:
`(Window (street side))`.

*Why: descriptions often hold commas; they must never mix with those of the
language.*

### Numbers

- No thousands separator, a decimal point: `10000`, `0.28`.
- **Lengths are in millimetres**, unless a unit is written after the number:
  `3.2 m`, `120 cm`.
- A pitch is written as rise over run: `6/12`.
- Properties keep their usual unit: `45 min`, `0.28 W/m²K`. `W/m²K` is written
  without parentheses, so as not to mistake them for a text.

### Ids

An id names a thing so that it can be referred to: `M1`, `P-101`, `sud`, `rdc`,
`A`. It is made of letters, digits, `-` and `_`, and **is not translated**: the
wall `sud` is called `sud` in English too.

- A crossing of grids is written `A/1`.
- Each id is unique in its kind: there is only one type `M1`, one level `rdc`,
  one object `P-101`.

### The Guid

The guid is the IFC identifier of an object: 22 characters, kept from one
export to the next. It follows a **semicolon** at the end of the line of the
object:

```text
        door P-101 of P1, centred at 1957; 1AyKucnkDErx6mjPMX20Gi
```

- **It is written** on what is pointed at and followed in time: the project,
  the building, the levels, the walls, the doors, the windows and the roofs.
- **It is worked out** for the rest: a type from the guid of the project and
  its id, a slope of a roof from the guid of the roof. It stays the same as
  long as the type is not renamed.
- **An object without a guid gets one** from the formatter, when it is first
  written. No one has to type or dictate it.
- The editor shows it pale, like a comment.

### Comments

All that follows `#`, outside parentheses, is a comment to the end of the
line. Ordito ignores it and keeps it in its place.

```text
    # Back door to confirm with the client.
```

&nbsp;

## The Project

```text
project (Small house), in English; 3r13O7VsPB2wPI1xLFT5qY
    building (House); 2SkQU6Ii9BLBxOjmyMgmDz
```

The `project` line gives the name of the project and the language of the file.
The building is indented under it.

## The Grids

```text
grids
    A at x 0
    B at x 10000
    1 at y 0
    2 at y 8000
```

A grid at `x` runs south to north; a grid at `y` runs west to east.

## The Levels

```text
levels
    rdc (Ground floor) at 0; 3VZv2EmjnEF8lkX3QKXKNG
    toit (Roof) at 2700; 1Ine0fA2r7qBZZxXK1zA4u
```

Each level has an id, a name between parentheses and an elevation.

&nbsp;

## The Types

A type always starts with `type`, then the kind of the object, its id and its
name. Its lines come in this order: the shape (`layers` or `geometry:`), then
`properties:`.

### A Wall Type

```text
type wall M1 (Exterior wall 2x6)
    layers, from the outside in
        19 cladding (Wood siding, stained, laid horizontally)
        11 sheathing (OSB sheathing)
        140 structure (2x6 studs and mineral wool)
        13 finish (Gypsum board)
    properties: exterior, load-bearing, fire rating 45 min,
        thermal transmittance 0.28 W/m²K
```

A layer reads "19 mm of cladding", followed by its description: the thickness,
the role, then the material between parentheses. The roles are `cladding`,
`sheathing`, `structure`, `insulation`, `membrane` and `finish`. The thickness
of the wall is the sum of its layers.

### A Door or Window Type

```text
type window F1 (Living room window)
    geometry: 1500 x 1200, sill 900
    properties: exterior, thermal transmittance 1.22 W/m²K
```

- `geometry:` gives the width then the height, and for a window its sill, the
  height of its bottom above the level.
- A door is written the same way, without a sill.

### Geometry and Properties

The two lines stay apart because they do not play the same part:

- **`geometry:` gives the shape.** Changing it moves or redraws the object. On
  export, it becomes the attributes of the IFC object (`OverallWidth`,
  `OverallHeight`).
- **`properties:` informs without moving anything.** On export, it goes into
  the standard property sets (`Pset_WallCommon`, `Pset_DoorCommon`,
  `Pset_WindowCommon`).

A diff shows at a glance whether a change touches the drawing or only the
information.

Properties are written in everyday words, parted by commas. A property true or
false is written by its name alone; one with a value gives it after its name.

| Property | IFC |
| --- | --- |
| `exterior` | `IsExternal` true |
| `interior` | `IsExternal` false |
| `load-bearing` | `LoadBearing` true |
| `fire rating 45 min` | `FireRating` |
| `thermal transmittance 0.28 W/m²K` | `ThermalTransmittance` |

In French, the masculine and the feminine are both taken (`extérieur`,
`extérieure`), so one says "fenêtre extérieure" and "mur extérieur" as one
speaks.

&nbsp;

## What Is Placed

An `on` block gathers what is placed on a level.

```text
on rdc
    wall sud of M1, from A/1 to B/1, exterior face on the axis, up to toit
        door P-101 of P1, centred at 1957
        window F-101 of F1, centred at 5750
```

### A Wall

`wall`, its id, `of` and its type, then:

- **its path**: `from A/1 to B/1`, from one point to another;
- **its place on the path**: `exterior face on the axis`,
  `interior face on the axis` or `centred on the axis`;
- **its top**: `up to toit`, the level where it stops, or a height,
  `height 2400`.

The exterior side of a wall is on its right, looking from its start to its
end. A house drawn counterclockwise, like the example (sud, est, nord, ouest),
so has its exterior outside.

### A Door or a Window

It is indented under its wall: `door` or `window`, its id, `of` and its type,
then `centred at` and the distance from the start of the wall to its centre,
along the path. A window may give its own sill (`sill 1000`) when it differs
from the one of its type.

### A Roof

```text
on toit
    roof T1 with two slopes over sud, est, nord and ouest, ridge from A to B
        geometry: pitch 6/12, overhang 450, thickness 200
        properties: exterior, thermal transmittance 0.16 W/m²K
```

- `with two slopes` gives its shape; `over` names the walls that carry it;
  `ridge from A to B` gives the direction of the ridge, halfway between the
  walls.
- `geometry:` gives the pitch, the overhang (measured level from the exterior
  face of the walls) and the thickness.
- A roof has no type for now: its geometry and its properties are written on
  it.

&nbsp;

## The IFC Class

It is worked out from the kind of the object and is not written. To force
another, it is added at the end of the line, before the guid:

```text
    wall shop of M3, from A/1 to B/1, up to toit, IFC class IfcCurtainWall
```

| Kind | IFC object | IFC type |
| --- | --- | --- |
| `project` | `IfcProject`, `IfcSite` | |
| `building` | `IfcBuilding` | |
| `grids` | `IfcGrid`, `IfcGridAxis` | |
| a level | `IfcBuildingStorey` | |
| `wall` | `IfcWall`, `IfcMaterialLayerSetUsage` | `IfcWallType`, `IfcMaterialLayerSet` |
| `door` | `IfcDoor` in an `IfcOpeningElement` | `IfcDoorType` |
| `window` | `IfcWindow` in an `IfcOpeningElement` | `IfcWindowType` |
| `roof` | `IfcRoof`, one `IfcSlab` a slope | |

&nbsp;

## The Two Languages

Each word of the language has its twin. What is not a word of the language
does not change: the ids, the numbers, the units and the guids.

| English | Français |
| --- | --- |
| `project`, `in English` | `projet`, `en français` |
| `building` | `bâtiment` |
| `grids`, `A at x 0` | `grilles`, `A à x 0` |
| `levels`, `rdc (...) at 0` | `niveaux`, `rdc (...) à 0` |
| `type wall`, `type door`, `type window` | `type mur`, `type porte`, `type fenêtre` |
| `layers, from the outside in` | `couches, de l'extérieur vers l'intérieur` |
| `cladding`, `sheathing`, `structure` | `revêtement`, `support`, `structure` |
| `insulation`, `membrane`, `finish` | `isolation`, `membrane`, `finition` |
| `geometry:`, `sill` | `géométrie:`, `allège` |
| `properties:` | `propriétés:` |
| `exterior`, `interior`, `load-bearing` | `extérieur`, `intérieur`, `porteur` |
| `fire rating` | `résistance au feu` |
| `thermal transmittance` | `transmission thermique` |
| `on rdc` | `au rdc` |
| `wall sud of M1` | `mur sud en M1` |
| `from A/1 to B/1` | `de A/1 à B/1` |
| `exterior face on the axis` | `face extérieure sur l'axe` |
| `interior face on the axis` | `face intérieure sur l'axe` |
| `centred on the axis` | `centré sur l'axe` |
| `up to toit`, `height` | `jusqu'au toit`, `hauteur` |
| `door`, `window`, `centred at` | `porte`, `fenêtre`, `centrée à` |
| `roof T1 with two slopes over` | `toit T1 à deux versants sur` |
| `ridge from A to B` | `faîte de A à B` |
| `pitch`, `overhang`, `thickness` | `pente`, `débord`, `épaisseur` |
| `and` | `et` |
| `IFC class` | `classe IFC` |

Ordito translates the words of the language by itself. The texts between
parentheses are translated by hand or by the AI; the two files of
[Examples](Examples) are the same project, line for line.

&nbsp;

## Highlighting

The editor colours each category of words, so a line reads as a sentence and
what matters stands out.

| Category | Examples | Shown |
| --- | --- | --- |
| Kind | `wall`, `door`, `type`, `on` | black, bold |
| Name of an object | `sud`, `P-101`, `M1` in `type wall M1` | blue |
| Reference | `M1`, `A/1`, `toit` in a wall line | teal |
| Value | `1957`, `6/12`, `0.28 W/m²K` | green |
| Free text | `(Front door)` | brown |
| Linking word | `of`, `from`, `to`, `centred at`, `on the axis` | grey |
| Comment | `# Back door to confirm` | grey, italic |
| Guid, IFC class | `; 1AyKucnkDErx6mjPMX20Gi` | very pale, italic |

The grammar gives these categories to the editor under the names `@kind`,
`@name`, `@reference`, `@value`, `@text`, `@link`, `@comment` and `@ifc`, in
[highlights.scm](Grammar/queries/highlights.scm).

&nbsp;

## Open Questions

These points will be settled with the grammar, before version 1:

- **The version of the language** in the first line of the project, so that
  each change of the language has its migration script.
- **Imperial units** (`3'-6"`, `36"`), which the YAML format takes.
- **A project in several files**, one a level for instance, when it grows
  long.
- **Points moved** from a crossing of grids, and coordinates without a grid.
- The objects to come: slabs, rooms, stairs, columns and beams, walls joined
  together, dimensions, and the 2D details.
