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
> the materials, the types, walls with their openings, roofs with two slopes,
> slabs, glazings, stairs, furniture, the site, the joints, and the pipes, ducts
> and cables. The grammar is in
> [Grammar](Grammar), and ten projects, in both languages, in
> [Examples](Examples): a small house, a wood-frame house detailed from its
> footings to its electrical circuits, Fallingwater by Frank Lloyd Wright, and
> seven made-up buildings, from a bungalow to a factory.
> Ordito reads the text, checks it, shows it in 3D as it is written, formats it
> and translates it (`src/Language`), and exports it to IFC (`src/Ifc`).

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

1. the project, its building and its site;
2. the grids;
3. the levels;
4. the materials;
5. the types;
6. one block per level, with what is placed on it.

The first line gives the language of the file: `in English` or `en français`.
All the words of the language in a file are in that language.

&nbsp;

## The Writing

### Lines and Indentation

- **One line, one thing.** An object, a layer or a list of properties.
- **The indentation says what belongs to what**: 4 spaces a level, never a
  tab. A door indented under a wall is in that wall.
- **A line too long goes on** over the next one, indented by 8 more
  spaces: 4 more would make it look like a line that belongs to it. It is cut
  after a comma or after `and`, where the one who writes chooses.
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
- A number may be negative: `-2920`, below level 0.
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
  the building, the levels, and all that is placed on them, with the openings and
  the voids.
- **It is worked out** for the rest: a type from the guid of the project and
  its id, a slope of a roof from the guid of the roof, a stud from the guid of
  the wall and its place in it. It stays the same as long as the type is not
  renamed or the stud moved. It is a UUID of version 5, whose namespace is the
  guid of what the thing belongs to.
- **An object without a guid gets one** from the formatter, drawn by chance, when
  the project is first saved or exported. No one has to type or dictate it. A
  line copied with its guid gets another one: the first of the two keeps it.
- The editor shows it pale, like a comment.

### Comments

All that follows `#`, outside parentheses, is a comment to the end of the
line. Ordito ignores it and keeps it in its place.

```text
    # Back door to confirm with the client.
```

### The Formatter

*Format*, above the text, writes each line in its one form; *Save* and
*Export* do it too, so a change shows in Git as the lines it touches. It sets:

- the indentation, the spaces, and one empty line before each part of the
  project;
- the lengths: `0900`, `900.0` and `900 mm` become `900`;
- the words: `centered` becomes `centred`, a typographic apostrophe becomes a
  straight one, and a French word agrees with what it is said of (`porte …,
  centrée à`, `mur extérieur`, `à etage`);
- the guids that are missing.

It keeps the comments, the texts between parentheses, the order of the lines and
the places where a long line is cut. A line that Ordito cannot read keeps its
words until it is corrected.

`npm run vbm:format -- <files>` does the same on a computer, and
`npm run language:test` tries it on the examples.

&nbsp;

## The Project

```text
project (Small house), in English; 3r13O7VsPB2wPI1xLFT5qY
    building (House); 2SkQU6Ii9BLBxOjmyMgmDz
```

The `project` line gives the name of the project and the language of the file.
The building is indented under it.

## The Site

The site says where the project is, and what its climate is. It comes under the
project, after the building; nothing in it is needed but its setting.

```text
project (Montreal triplex), in English; 2PM5FXyiRjrIUaselvJ$5I
    building (Triplex); 2JT95VNLd7mEg7_H6qK0BZ
    site (Street of triplexes, alley at the back), in the city
        address (4827 rue de l'Ourdissoir),
                town (Montréal), region (Quebec), country (Canada)
        position: latitude 45.525, longitude -73.58, elevation 48 m
        orientation: true north at 57 degrees to the east
        climate (Montréal-Trudeau, 1991 to 2020)
            temperatures: mean 7.1 °C, January -9.2 °C, July 21.6 °C
            precipitation: 1052 mm a year, snow 214 cm a year
            winds: 15 km/h, mostly from the south-west
        design data (National Building Code 2020, table C-2, Montréal)
            heating: -23 °C, 4200 degree-days
            cooling: 30 °C, wet bulb 23 °C
            loads: snow 2.6 kPa, rain 0.4 kPa, wind 0.44 kPa
```

- **The setting** is `in the city`, `in the suburbs`, `in the country`,
  `in the forest`, `in the mountains`, `by the water`, `in the desert` or
  `in an industrial park`.
- **`address`** may be followed by `town`, `region`, `postal code` and `country`,
  in this order.
- **`position:`** gives the latitude and the longitude in degrees, negative to the
  south and to the west, then the elevation of the level 0 above the sea.
- **`orientation:`** says how many degrees the true north is from the north of the
  plan, the one of the grids: `to the east` is clockwise.
- **`climate`** names between parentheses the station and the years of the means.
  `temperatures:` takes `mean` and any of the months; `winds:` gives their mean
  speed and the side they come from most often.
- **`design data`** names the building code it comes from. `heating:` and
  `cooling:` give the outside temperatures to design for; `loads:`, the snow on
  the ground, the rain it holds and the pressure of the wind.

*Why: one wall does not suit both Québec and the desert. Written in the project,
the place and the climate serve the person and the AI that draw it.*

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

## The Materials

```text
materials
    gres (Pottsville sandstone, laid in uneven courses) look stone, colour beige
    clin (Cedar siding) look siding, colour cedar
    brique (Clay brick) look brick
    carreau (Large tiles) look tile 600 x 600, joint 3 dark grey, colour ivory
```

A material has a name, a description, a look and a colour. It is written once,
then named everywhere: in a layer (`of gres`, at the end of the line), on the
`material:` line of a type, or right on an object of the site.

The look names one of the [standard materials](Materials.md), close to 500: it
gives the texture, the relief and the real sizes of the pieces. `brick` is the
modular brick, 194 x 57 mm with joints of 9.5 mm, in running bond. Without a
colour, a material takes the usual one of its look.

| Family | For example |
| --- | --- |
| Bricks and blocks | `brick`, `charcoal brick`, `Roman brick`, `concrete block` |
| Stones | `stone`, `grey granite`, `Carrara marble`, `white quartz`, `slate` |
| Concretes and plasters | `concrete`, `raw concrete`, `polished concrete`, `countertop concrete`, `stucco` |
| Sidings | `siding`, `cedar siding`, `open siding`, `shingle`, `cladding panel` |
| Roofs | `asphalt shingle`, `standing seam`, `roof membrane` |
| Metals | `metal`, `brushed stainless steel`, `polished brass`, `weathering steel` |
| Woods | `wood`, `white oak`, `walnut`, `plywood`, `laminated wood` |
| Floors | `strip flooring`, `herringbone`, `linoleum`, `carpet`, `boards` |
| Tiles | `tile`, `wall tile`, `small tile`, `penny mosaic`, `handmade tile` |
| Glasses | `glass`, `extra-clear glass`, `tinted glass`, `mirrored glass` |
| Fabrics | `fabric`, `linen`, `velvet`, `plaid fabric`, `leather` |
| Insulations | `wool`, `foam`, `cellulose`, `polyisocyanurate` |
| The site | `paver`, `asphalt`, `gravel`, `grass`, `water` |

### The Finish

A finish may follow the look, after a comma. It changes the shine, the strength
of the grain and the relief, not the colour named.

```text
materials
    porte (Oak door) look white oak, varnished
    armoire (Cabinets) look maple, painted, colour sage
    comptoir (Countertop) look countertop concrete, polished
```

`raw`, `matte`, `satin`, `glossy`, `polished`, `oiled`, `stained`, `varnished`,
`painted`, `lacquered`, `weathered`.

### A Pattern of the Project's Own

After the look, a material may say how it is laid. What it does not say stays as
its look usually is.

```text
materials
    clin-large (Wide siding, upright) look siding 200, vertical, colour navy
    longue (Brick) look brick 295 x 57, joint 10 dark grey, joints at a third
    plancher (Walnut) look wood 900 x 150, in herringbone, colour walnut
    dalles (Concrete panels) look concrete 1500 x 1500, joint 12, aligned joints
```

| Written | What it says |
| --- | --- |
| `600 x 300` | the length of a piece by the height of a course |
| `200` | the height of a course alone; a square piece stays square |
| `joint 3` | the width of the joints; a colour may follow |
| `aligned joints` | the joints are one over the other |
| `staggered joints` | each course is half a piece past the one under it |
| `joints at a third` | each course is a third of a piece past it |
| `random joints` | the joints fall anywhere |
| `in herringbone` | the pieces are square to each other |
| `in chevrons` | the pieces, cut at 45°, meet in points |
| `in basket weave` | squares of pieces, across one another |
| `in hexagons` | pieces with six sides, as wide as the course is high |
| `in rounds` | round pieces |
| `in scales` | rounded pieces that cover each other |
| `chequered black` | every other piece takes this colour |
| `vertical`, `horizontal` | the way the courses run; north-south or east-west on a floor |

Any look can be laid this way, even one that has no pieces of its own, like
`concrete` or `wood`. On a deck or a floor on joists, the pieces run across the
joists; on a roof, the courses are level and the seams run down the slope.

### The Colours

A colour is said by its name, after `light` or `dark` when needed; six digits
and letters, `A9CFD6`, give an exact shade.

`white`, `ivory`, `cream`, `beige`, `sand`, `taupe`, `grey`, `charcoal`,
`anthracite`, `black`, `brown`, `ochre`, `red`, `burgundy`, `cherokee`,
`terracotta`, `orange`, `yellow`, `gold`, `olive`, `green`, `sage`, `turquoise`,
`blue`, `navy`, `purple`, `pink`, `cedar`, `spruce`, `pine`, `hemlock`, `oak`,
`maple`, `birch`, `ash`, `cherry`, `walnut`, `teak`, `ipe`, `clay`, `limestone`,
`sandstone`, `slate`, `steel`, `galvanized`, `aluminium`, `copper`, `brass`,
`bronze`, `pearl`, `ecru`, `graphite`, `silver`, `sky`, `cobalt`, `petrol`,
`emerald`, `mint`, `khaki`, `mustard`, `coral`, `salmon`, `peach`, `lavender`,
`plum`, `rust`, `chocolate`, `beech`, `larch`, `mahogany`, `wenge`.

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
        140 structure (2x6 studs), studs 38 every 400
            between the studs, insulation (Mineral wool)
        13 finish (Gypsum board)
    properties: exterior, load-bearing, fire rating 45 min,
            thermal transmittance 0.28 W/m²K
```

A layer reads "19 mm of cladding", followed by its description: the thickness,
the role, then the material between parentheses. The roles are `cladding`,
`sheathing`, `structure`, `insulation`, `membrane` and `finish`. The thickness
of the wall is the sum of its layers.

A layer may have studs: `studs 38 every 400` gives their thickness and their
spacing, from centre to centre. The line indented under it, `between the studs`,
says what fills the room between them; it adds nothing to the thickness of the
wall. Ordito draws the studs, the bottom plate, the double top plate, and the
pieces around the openings.

`furring 64 every 400` lays strips side by side instead, with no plate and no
lintel. The air between them stays empty.

### A Door or Window Type

```text
type window F1 (Living room window)
    geometry: 1500 x 1200, sill 900
    properties: exterior, thermal transmittance 1.22 W/m²K
```

- `geometry:` gives the width then the height, and for a window its sill, the
  height of its bottom above the level.
- A door is written the same way, without a sill.
- `lining 19` closes the edges of the hole with boards 19 mm thick, through the
  whole wall.
- `lintel 235` gives the height of the lintel over the opening, in a framed
  wall. Without it, the lintel is drawn as high as a stud is thick.
- `doubled studs` puts two studs on each side of the opening: the one against it
  carries the lintel, the other goes up to the top plate.
- `sliding` makes the panels of a door slide in place of turning. `divided in
  2 x 1` gives their number: of two, the second slides before the first; of
  three, the one in the middle; of four, the two in the middle part. A single
  panel, as the door of an elevator, goes into the wall, towards its start.
- `threshold 30` lays an aluminium threshold 30 mm high under a door, across the
  whole wall.

### A Roof Type and a Slab Type

Their layers are read `from the top down`. The structure of a roof may be
trusses or rafters, and that of a slab joists, with what fills the room between
them:

```text
type roof TR (Trussed roof)
    layers, from the top down
        11 sheathing (OSB sheathing)
        300 structure (Trusses), trusses 38 every 600
    geometry: heel 350

type slab PB (Floor on joists)
    layers, from the top down
        16 sheathing (Plywood)
        235 structure (2x10 joists), joists 38 every 400
            between the joists, insulation (Mineral wool)
        19 structure (1x3 furring), furring 64 every 600

type slab TE (Cedar deck)
    layers, from the top down
        32 cladding (Cedar boards)
        184 structure (2x8 joists), joists 38 every 400, rim joist 76

type roof TC (Slope on rafters)
    layers, from the top down
        6 cladding (Asphalt shingles)
        16 sheathing (Plywood)
        286 structure (2x12 rafters), rafters 38 every 600
            between the rafters, insulation (Blown cellulose)
```

`heel` is the height of the trusses at the face of the walls: it leaves room for
the insulation above them. Trusses carry a roof with two slopes; rafters, a
single slope.

`rim joist 76` closes a slab at the ends of its joists, with a piece of 76 mm
(two of 38 mm); one more joist lies along each of its other sides. It goes in a
deck or a balcony; in a floor, a `plate` along the walls takes its place.

### The Other Types

A slab, a glazing, a parapet, a column, a beam, a stair and a piece of furniture
have a type too, written the same way. A slab has layers, read `from the top
down`; the others have a `geometry:` line and a `material:` line, which names
one or two materials of the project.

```text
type glazing VS (Glazing in horizontal bands)
    geometry: module 1300 x 480, frame 45
    material: acier and vitre

type furniture TC (Three-legged stool)
    geometry: shape stool, 420 x 420 x 440
    material: noyer and laine-rouge
```

| Type | What `geometry:` says | `material:` |
| --- | --- | --- |
| `door`, `window` | width x height, `sill`, `lintel`, `doubled studs`, `lining`, `divided in 2 x 4`, `frame`, and for a door `sliding`, `threshold` | the frame, then the glass |
| `glazing` | `module`: the largest pane, `frame` | the frame, then the glass |
| `slab` | `thickness` when it has no layers, `rounded edge` | the slab |
| `parapet` | thickness x height, `rounded edge` | the parapet |
| `column` | width x depth, or `round` and its diameter | the column |
| `beam` | width x height | the beam |
| `stair` | `width` and `thickness` of the steps, `hanging`, `stringers` or `cut stringers`, `guard 920` | the steps, then the boards or the rods |
| `footing`, `plate` | width x height | the piece |
| `flashing` | how far it goes out x height, `thickness` | the sheet |
| `anchor` | diameter x length | the bolt |
| `pipe`, `cable` | `round` and its diameter | the pipe, the cable |
| `duct` | `round` and its diameter, or width x height | the duct |
| `device` | `shape`, then width x depth x height | the device, then its second part |
| `curb` | width x height | the curb |
| `marking` | `width` for a line; length x width for strokes | the paint |
| `furniture` | `shape`, then width x depth x height | the piece, then its cushions, its top or its shade |

One says the shape of a piece of furniture, and Ordito draws its pieces:
`table`, `desk`, `chair`, `stool`, `armchair`, `bench`, `bed`, `shelf`,
`cabinet`, `counter`, `lamp`, `rug`, `bathtub`, `toilet`, `sink`, or simply
`box`, `cylinder` and `sphere`.

The street has its shapes too, for a device or a piece of furniture:
`street light`, `fire hydrant`, `manhole`, `catch basin`, `utility pole`,
`sign`, `stop sign`, `reserved parking sign`, `no parking sign`, `tree grate`,
`park bench` and `bike rack`. The height of a manhole or of a catch basin is its
depth: its `base` is its bottom.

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
  `interior face on the axis`, `centred on the axis`, or `structure on the axis`
  when the exterior face of its structure follows the path;
- **its top**: `up to toit`, the level where it stops, or a height,
  `height 2400`, or `under V-1 and V-2`, the slopes it goes up to.

The exterior side of a wall is on its right, looking from its start to its
end. A house drawn counterclockwise, like the example (sud, est, nord, ouest),
so has its exterior outside.

### A Door or a Window

It is indented under its wall: `door` or `window`, its id, `of` and its type,
then `centred at` and the distance from the start of the wall to its centre,
along the path. A window may give its own sill (`sill 1000`), and a door or a
window its own lintel (`lintel 286`), when it differs from the one of its type;
the sill comes first. `doubled studs`, after them, doubles the studs of this
opening only.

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
- `roof T1 of TR with two slopes…` gives it a type, whose layers and trusses are
  then drawn; without one, it is a solid of its thickness.
- `, gables of MR` at the end of the line closes its two ends with walls of a
  type.

### A Slope

A roof whose two slopes are not alike is written slope by slope: a lean-to, an
asymmetric roof, a valley.

```text
on rdc
    slope V-1 of TC, outline A/1, C/1, C/2 and A/2,
            pitch 4/12 down to the south, foot at 2600
    slope V-2 of TC, outline A/2, C/2, C/3 and A/3,
            pitch 9/12 down to the north, foot at 2017
        void T-1, outline B/3 offset 2000 south, B/3 offset 1000 east 2000 south,
                B/3 offset 1000 east 1000 south and B/3 offset 1000 south
    wall est of M1, from C/1 to C/3, structure on the axis, under V-1 and V-2
```

- `outline` gives its points as seen in plan; a `void` indented under it cuts a
  hole.
- `pitch 4/12 down to the south` gives its pitch and the side the water runs
  down to: `north`, `south`, `east` or `west`. The rafters run the same way.
- `foot at 2600` is the height of its underside at the lowest point of its
  outline, measured from its level.
- Its type is a roof type, with rafters or solid. Its thicknesses are measured
  square to the pitch.

A wall `under` slopes is cut on the rake below them, and changes pitch where
they meet. Its structure stops under the rafters, with two top plates that follow
the pitch; what covers it outside goes up to the sheathing of the roof, so that
the insulation of the wall meets that of the roof. When the slope goes on past
the wall, all of it stops below.

A wall may also stand on slopes: `base on V-3 and V-4`, after its top. Its foot
then follows the top of their roofing, as the gable of an upper floor over a
lower roof: `wall P-1 of MC, from A/3 to A/1, under V-1, base on V-3`.

### A Point off the Grids

A point is a crossing of grids and, when needed, how far from it:
`A/1 offset 1200 east 600 north`. What rises, a pipe, a duct or a cable, adds a
height above the level: `A/1 offset 1200 east 2400 up`. A list of points, such as
an outline, ends with `and`, and may go on over the next line after a comma.

### The Other Objects

All are written the same way: the kind, the identifier, `of` and the type (or
the material), then their parts, parted by commas.

```text
on premier
    slab D-1 of DE, outline A/1, B/1, B/2 and A/2
        void T-1, outline A/1 offset 900 east 900 north,
                A/1 offset 1900 east 900 north and A/1 offset 1900 east 3900 north
    glazing V-1 of VS, along A/1, B/1 and B/2, up to toit, base 900
    stair E-1 of ES, from A/1 to A/2, up to toit, 15 steps, guard on the left
    furniture T-1 of TC, at A/1 offset 1200 east 600 north, turned 90
```

| Kind | `of` | Its parts |
| --- | --- | --- |
| `slab` | type | `outline`, `top at`; a `void` indented under it cuts a hole |
| `glazing` | type | `along`, position on the path, top, `base` |
| `parapet` | type | `along`, position on the path, `base` |
| `column` | type | `at`, top, `base`, `turned` |
| `beam` | type | `from … to …`, `top at` |
| `stair` | type | `from … to …` going up, top, `15 steps`, `base`, `guard`, `handrail` |
| `furniture` | type | `at`, `turned`, `base` |
| `mass` | material | `outline`, top, `base`: a chimney, a pier, a low wall |

- The top is written as for a wall: `up to toit` or `height 2400`.
- `base` is the height of the bottom of the object above its level, 0 when it is
  not written; a wall takes it too, after its top.
- `top at` is the height of the top of the object, measured from its level.
- `turned` is an angle in degrees, counterclockwise. A piece of furniture that is
  not turned faces the south.
- A slab with joists or furring says which way they run, from one grid towards
  another: `joists from 1 to 3`, `furring from A to E`.
- A stair goes from its foot to the edge of the floor it reaches. Its steps count
  every rise: on `stringers`, the last one is that floor. `width` is the clear
  width of the steps; `stringers` stand on each side of them, `cut stringers`
  under them; their number is the thickness of the board.
- `guard on the left`, `on the right` or `on both sides` closes the open sides of
  a stair, as one goes up; `handrail` puts only a rail, along a wall. The type
  gives the height above the noses of the steps, and the material if it is not
  the second one: `guard 920 of steel`.

### The Joints and the Networks

What joins two parts of a building, and what brings water, air and power, is laid
along a path:

```text
on rdc
    footing SE-1 of SE, along A/1, E/1 and E/3, centred on the axis, base -2840
    plate LA-1 of LA, along A/1 and E/1, exterior face on the axis, base -290
    anchor BA-1 of BA, along A/1 and E/1, base -500, every 1700
    flashing SO-1 of SL, along A/1 and E/1, base 2100
    pipe EF-1 of EF, along A/1 offset 300 east,
            A/1 offset 300 east 2400 up and B/1 offset 2400 up
    device PR-1 of PD, at A/1 offset 600 east, base 300
```

| Kind | Its parts | What it is |
| --- | --- | --- |
| `footing` | `along`, position on the path, `base` | under a foundation wall |
| `plate` | `along`, position on the path, `base` | a sill plate, a rim joist, a fascia, a built-up beam |
| `flashing` | `along`, `base` | an L of sheet metal: one leg up the path, the other out on its right |
| `anchor` | `along`, `every`, `base` | bolts that stand on the path, from one end to the other |
| `pipe`, `duct`, `cable` | `along`, `base` | a straight piece from each point to the next |
| `device` | `at`, `turned`, `base` | an outlet, a switch, a light, a panel, a water heater, a fire hydrant |
| `curb` | `along`, position on the path, `top at` or `base` | a concrete curb between a sidewalk and a roadway |
| `marking` | `along`, `every`, `base` | paint on the ground: a line, or strokes at a given step |

### The Site

```text
on rdc
    terrain T1 of sol, outline A/1, D/1, D/5 and A/5
        contour at -3000, through A/2, B/2 and D/3
        contour at 0, through A/4 and D/4
    water E1 of eau, outline A/1, D/1, D/3 and A/3, top at -2900
    waterfall CH1 of eau, along B/3, B/2 and B/1, height 6 m, top at -2900
    rock R1 of roc, at C/2, 2500 x 1800 x 1200, turned 20
    tree A1, conifer, at C/4, height 18 m
    woods B1, broadleaf, outline A/4, D/4, D/5 and A/5, height 15 m, 40 trees
```

- **A terrain** is described by its contour lines, as on a site plan; Ordito
  works out the surface between them. Two lines close together make a cliff.
- **A water** is a level surface: the terrain that rises above it draws its
  banks.
- **The ground is dug** under the slabs, the slopes and the curbs laid on it: a
  lawn stops at the very edge of a sidewalk. It is drawn down to under the
  deepest manhole.
- **A waterfall** falls on the right of its path.
- **A rock, a tree and a wood** stand on the terrain by themselves. A wood plants
  its trees by chance in its outline, always at the same places, away from the
  slabs, the masses and the water. A tree is `broadleaf`, `conifer` or `shrub`;
  `of` and a material give the colour of the leaves.

A street is described with the same words. A `marking` without `every` is a line
along the path; with `every`, it is a stroke at each step, whose type gives its
length along the path, then its width across it:

```text
type curb BO (Concrete curb)
    geometry: 150 x 450
    material: beton

type marking CA (Lines of the parking stalls)
    geometry: 100 x 5500
    material: peinture

type device BI (Fire hydrant)
    geometry: shape fire hydrant, 400 x 400 x 900
    material: rouge and blanc

on rdc
    curb BO-1 of BO, along A/1 and D/1, centred on the axis, top at -20
    marking CA-1 of CA, along A/2 and D/2, base -170, every 2600
    device BI-1 of BI, at B/1 offset 900 north, base -20
```

A tree does not grow in a paving: a `void` opens the slab, another slab of soil
fills the pit, and a `tree grate` covers it.

### The Notes

```text
on rdc
    note N-1 (Sill to confirm), at A/1 offset 5750 east 900 up
```

A note is a remark left at a place of the building: its id, its text between
parentheses, then `at` and a point, with its height above the level when needed.
It is not built, and is not exported to IFC. *Notes*, over the 3D view, writes
the line of the place touched.

*Why: a comment after `#` speaks of a line of the text; a note speaks of a place
of the building, so it shows there and moves with the grids.*

&nbsp;

## A Change, From the Voice to Git

Asked to move the window F-101 300 mm east, a person or an AI changes one line:

```diff
-        window F-101 of F1, centred at 5750; 28xOADLVnBTv0As74UPxbm
+        window F-101 of F1, centred at 6050; 28xOADLVnBTv0As74UPxbm
```

- **One request, one commit**, its message saying what changed in the words of
  the drawing: "South wall: window F-101 moved 300 mm east".
- **Only what was asked**: the lines around it stay as they are.
- **Ordito finds no problem** in the text before the commit; when it does, the
  change is not made and the reason is said.

&nbsp;

## The IFC Class

It is worked out from the kind of the object and is not written. To force
another, it is added at the end of the line, before the guid:

```text
    wall shop of M3, from A/1 to B/1, up to toit, IFC class IfcCurtainWall
```

| Kind | IFC object | IFC type |
| --- | --- | --- |
| `project` | `IfcProject` | |
| `site` | `IfcSite`, `IfcPostalAddress` | |
| `building` | `IfcBuilding` | |
| `grids` | `IfcGrid`, `IfcGridAxis` | |
| a level | `IfcBuildingStorey` | |
| `wall` | `IfcWall`, `IfcMaterialLayerSetUsage` | `IfcWallType`, `IfcMaterialLayerSet` |
| `door` | `IfcDoor` in an `IfcOpeningElement` | `IfcDoorType` |
| `window` | `IfcWindow` in an `IfcOpeningElement` | `IfcWindowType` |
| `roof` | `IfcRoof`, one `IfcSlab` a slope | `IfcRoofType` |
| `slope` | `IfcSlab`, predefined type `ROOF` | `IfcSlabType` |
| `slab` | `IfcSlab` | `IfcSlabType` |
| `glazing` | `IfcCurtainWall` | `IfcCurtainWallType` |
| `parapet` | `IfcRailing` | `IfcRailingType` |
| `column` | `IfcColumn` | `IfcColumnType` |
| `beam` | `IfcBeam` | `IfcBeamType` |
| `stair` | `IfcStair` | `IfcStairType` |
| `furniture` | `IfcFurniture` | `IfcFurnitureType` |
| `mass` | `IfcBuildingElementProxy` | |
| `footing` | `IfcFooting` | `IfcFootingType` |
| `plate` | `IfcMember` | `IfcMemberType` |
| `flashing` | `IfcCovering` | `IfcCoveringType` |
| `anchor` | `IfcMechanicalFastener` | `IfcMechanicalFastenerType` |
| `pipe` | `IfcPipeSegment` | `IfcPipeSegmentType` |
| `duct` | `IfcDuctSegment` | `IfcDuctSegmentType` |
| `cable` | `IfcCableSegment` | `IfcCableSegmentType` |
| `device` | `IfcDistributionElement` | `IfcDistributionElementType` |
| `street light` | `IfcLightFixture` | `IfcLightFixtureType` |
| `fire hydrant` | `IfcFireSuppressionTerminal`, `FIREHYDRANT` | `IfcFireSuppressionTerminalType` |
| `manhole`, `catch basin` | `IfcDistributionChamberElement`, `MANHOLE` or `SUMP` | `IfcDistributionChamberElementType` |
| `sign`, `utility pole`, `tree grate` | `IfcBuildingElementProxy` | `IfcBuildingElementProxyType` |
| `curb`, `marking` | `IfcBuildingElementProxy` | `IfcBuildingElementProxyType` |
| `terrain` | `IfcGeographicElement` | |
| `water`, `waterfall` | `IfcGeographicElement` | |
| `rock`, `tree`, `woods` | `IfcGeographicElement` | |

A class that Ordito cannot write is reported with the problems of the text; a
door and a window may only change for one another.

### The Export

*Export* writes the project in IFC4, in millimetres, with its colours.

- **A wall or a slab without studs** is one solid with its layers beside it
  (`IfcMaterialLayerSetUsage`) and its openings: the wall another tool reads as
  its own.
- **A wall or a slab with studs, joists or furring** is made of its parts
  (`IfcRelAggregates`): each layer is an `IfcBuildingElementPart`, each stud, plate
  and strip of furring an `IfcMember`, each lintel and joist an `IfcBeam`. A slope
  is written as a slab, with its rafters as `IfcMember`. The trusses of a roof are
  `IfcElementAssembly`, made of their members.
- **The rest** has the shape drawn in the view, and a post or a beam its solid.
- **The site** (terrain, water, rocks, trees) is in the `IfcSite`, not in a level.
- **The place** gives the latitude, the longitude, the elevation and the address
  of the `IfcSite`, and the true north of the model (`TrueNorth`). The design
  temperatures and the winds go in `Pset_OutsideDesignCriteria`, on the building;
  the rest of the climate, in the set `Ordito` of the site.
- **The properties** go in the standard set of the class (`Pset_WallCommon`); one
  that this set does not have goes in a set named `Ordito`.

&nbsp;

## The Two Languages

Each word of the language has its twin. What is not a word of the language
does not change: the ids, the numbers, the units and the guids.

| English | Français |
| --- | --- |
| `project`, `in English` | `projet`, `en français` |
| `building` | `bâtiment` |
| `site (...), in the city`, `address` | `site (...), en ville`, `adresse` |
| `true north at 57 degrees to the east` | `vrai nord à 57 degrés vers l'est` |
| `climate`, `temperatures:`, `precipitation:`, `winds:` | `climat`, `températures:`, `précipitations:`, `vents:` |
| `design data`, `heating:`, `cooling:`, `loads:` | `données de calcul`, `chauffage:`, `climatisation:`, `charges:` |
| `grids`, `A at x 0` | `grilles`, `A à x 0` |
| `levels`, `rdc (...) at 0` | `niveaux`, `rdc (...) à 0` |
| `type wall`, `type door`, `type window` | `type mur`, `type porte`, `type fenêtre` |
| `layers, from the outside in` | `couches, de l'extérieur vers l'intérieur` |
| `cladding`, `sheathing`, `structure` | `revêtement`, `support`, `structure` |
| `insulation`, `membrane`, `finish` | `isolation`, `membrane`, `finition` |
| `studs 38 every 400` | `montants 38 aux 400` |
| `between the studs` | `entre les montants` |
| `joists`, `between the joists` | `solives`, `entre les solives` |
| `rim joist` | `solive de rive` |
| `trusses`, `furring` | `fermes`, `fourrures` |
| `rafters`, `between the rafters` | `chevrons`, `entre les chevrons` |
| `heel`, `lining`, `stringers` | `talon`, `embrasure`, `limons` |
| `cut stringers`, `guard`, `handrail` | `limons crantés`, `garde-corps`, `main courante` |
| `on the left`, `on the right`, `on both sides` | `à gauche`, `à droite`, `des deux côtés` |
| `joists from 1 to 3` | `solives de 1 à 3` |
| `structure on the axis` | `structure sur l'axe` |
| `gables of` | `pignons en` |
| `footing`, `plate`, `flashing` | `semelle`, `lisse`, `solin` |
| `anchor`, `every` | `ancrage`, `aux` |
| `pipe`, `duct`, `cable`, `device` | `tuyau`, `conduit`, `câble`, `appareil` |
| `curb`, `marking` | `bordure`, `marquage` |
| `street light`, `fire hydrant` | `lampadaire`, `borne d'incendie` |
| `manhole`, `catch basin`, `utility pole` | `regard`, `puisard`, `poteau électrique` |
| `sign`, `stop sign` | `panneau`, `panneau d'arrêt` |
| `reserved parking sign`, `no parking sign` | `panneau réservé`, `panneau d'interdiction` |
| `tree grate`, `park bench`, `bike rack` | `grille d'arbre`, `banc`, `support à vélos` |
| `geometry:`, `sill`, `lintel` | `géométrie:`, `allège`, `linteau` |
| `doubled studs` | `montants doublés` |
| `sliding`, `threshold` | `coulissante`, `seuil` |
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
| `slope`, `foot at` | `versant`, `pied à` |
| `pitch 4/12 down to the north` | `pente 4/12 vers le nord` |
| `under V-1 and V-2` | `sous V-1 et V-2` |
| `base on V-3` | `base sur V-3` |
| `ridge from A to B` | `faîte de A à B` |
| `pitch`, `overhang`, `thickness` | `pente`, `débord`, `épaisseur` |
| `and` | `et` |
| `materials`, `look`, `colour` | `matériaux`, `aspect`, `couleur` |
| `material:`, `light`, `dark` | `matériau:`, `clair`, `foncé` |
| `layers, from the top down` | `couches, de haut en bas` |
| `offset 1200 east 600 north` | `décalé 1200 est 600 nord` |
| `west`, `south`, `up` | `ouest`, `sud`, `haut` |
| `slab`, `void`, `glazing` | `dalle`, `trémie`, `vitrage` |
| `parapet`, `column`, `beam` | `parapet`, `poteau`, `poutre` |
| `stair`, `furniture`, `mass` | `escalier`, `meuble`, `massif` |
| `terrain`, `contour at`, `through` | `terrain`, `courbe à`, `par` |
| `water`, `waterfall`, `rock` | `plan d'eau`, `chute d'eau`, `rocher` |
| `tree`, `woods`, `trees` | `arbre`, `boisé`, `arbres` |
| `broadleaf`, `conifer`, `shrub` | `feuillu`, `conifère`, `arbuste` |
| `outline`, `along`, `at` | `contour`, `le long de`, `à` |
| `base`, `top at`, `turned`, `steps` | `base`, `dessus à`, `tourné`, `marches` |
| `rounded edge`, `round`, `width` | `bord arrondi`, `rond`, `largeur` |
| `divided in`, `module`, `frame` | `divisée en`, `module`, `cadre` |
| `hanging`, `shape` | `suspendu`, `forme` |
| `note` | `note` |
| `IFC class` | `classe IFC` |

*Translate*, above the text, writes the project in the other language: Ordito
knows the twin of each word (`src/Language/Words.ts`), and the guids stay, so it
is still the same project. The comments and the texts between parentheses are
translated by hand or by the AI; the two files of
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
- **Imperial units** (`3'-6"`, `36"`).
- **A project in several files**, one a level for instance, when it grows
  long.
- **Curves**: a rounded wall, parapet or glazing, a winding stair.
- **The shape of made to measure objects**: a piece of furniture, a rock or a
  stepped ceiling that the shapes of the language cannot give.
- **The other pieces of a frame**: joist hangers, blocking, bridging,
  gutters.
- **Circuits**: which breaker feeds which device, and which fixture a pipe serves.
- **Repetition**: eight beams at the same spacing, written in one line.
- The objects to come: rooms, ceilings, walls joined together, and the 2D
  details.
- **Dimensions**, which name what they measure (the face of a wall, the centre of
  a door, a grid) and move with it.
