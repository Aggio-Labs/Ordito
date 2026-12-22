// grammar.js - the grammar of Voice Building Modeling, the language of Ordito, for Tree-sitter
// (https://tree-sitter.github.io), in French and in English: npm run grammar:generate makes the
// parser from it, npm run grammar:test tries it. The language is described in ../README.md.
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/// <reference types="tree-sitter-cli/dsl" />
/* global grammar, seq, choice, optional, repeat, field, token, prec, alias, repeat1 */

/**
 * A word of the language, in French then in English. A French word written with an apostrophe
 * takes the straight one and the typographic one, which a phone puts when one dictates.
 * @param {string} fr the French word
 * @param {string} en the English word
 * @returns {RuleOrLiteral} either word
 */
const word = (fr, en) => choice(apostrophes(fr), en)

/**
 * A literal that takes both apostrophes, ' and ’, where it has one.
 * @param {string} text the literal, written with '
 * @returns {RuleOrLiteral} the literal, or a token that takes both apostrophes
 */
const apostrophes = (text) =>
    text.includes("'") ? token(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]"))) : text

/**
 * Words of the language, each in French then in English.
 * @param {...string[]} pairs the pairs [French, English]
 * @returns {RuleOrLiteral} any of the words
 */
const words = (...pairs) => choice(...pairs.flatMap(([fr, en]) => [apostrophes(fr), en]))

/**
 * A list parted by commas, its last item after `et` or `and`: `sud, est, nord et ouest`.
 * @param {RuleOrLiteral} item the rule of an item
 * @returns {RuleOrLiteral} the list
 */
const list = (item) => seq(item, repeat(seq(',', item)), optional(seq(word('et', 'and'), item)))

/**
 * Two points or more, the last one after `et` or `and`; a long list goes on over the next lines
 * after a comma.
 * @param {GrammarSymbols<string>} $ the rules of the grammar
 * @returns {RuleOrLiteral} the list of points
 */
const points = ($) =>
    seq($.point, repeat(seq(',', optional($._line_end), $.point)), word('et', 'and'), optional($._line_end), $.point)

export default grammar({
    name: 'vbm',

    // After `sous V-1`, a comma goes on with the list of the slopes or with the rest of the line.
    conflicts: ($) => [[$.top], [$.standing]],

    // Spaces part the words; the line ends are part of the grammar. A comment runs from # to the
    // end of its line.
    extras: ($) => [/[ \t]+/, $.comment],

    word: ($) => $.identifier,

    rules: {
        // A file is a list of lines; the indentation, which says what belongs to what, is read by
        // the check from the column of each line, not by the parser.
        source_file: ($) => repeat(choice($._line_end, seq($._statement, $._line_end))),

        _statement: ($) =>
            choice(
                $.project,
                $.building,
                $.site,
                $.address,
                $.position,
                $.orientation,
                $.climate,
                $.temperatures,
                $.precipitation,
                $.winds,
                $.design,
                $.heating,
                $.cooling,
                $.loads,
                $.grids,
                $.grid,
                $.levels,
                $.level,
                $.materials,
                $.material,
                $.type,
                $.layers,
                $.layer,
                $.between,
                $.geometry,
                $.made_of,
                $.properties,
                $.placement,
                $.wall,
                $.opening,
                $.roof,
                $.object,
                $.note,
                $.void,
                $.contour,
            ),

        // The project and its building.

        project: ($) =>
            seq(
                field('kind', word('projet', 'project')),
                field('text', $.text),
                ',',
                field('language', $.language),
                optional($.guid),
            ),

        language: (_) => choice('en français', 'in English'),

        building: ($) => seq(field('kind', word('bâtiment', 'building')), field('text', $.text), optional($.guid)),

        // Where the project is: its setting, its address, its place on Earth, its north and its climate.

        site: ($) => seq(field('kind', 'site'), field('text', $.text), ',', field('setting', $.setting)),

        setting: (_) =>
            words(
                ['en ville', 'in the city'],
                ['en banlieue', 'in the suburbs'],
                ['en campagne', 'in the country'],
                ['en forêt', 'in the forest'],
                ['en montagne', 'in the mountains'],
                ["au bord de l'eau", 'by the water'],
                ['dans le désert', 'in the desert'],
                ['dans un parc industriel', 'in an industrial park'],
            ),

        address: ($) =>
            seq(
                field('kind', word('adresse', 'address')),
                field('street', $.text),
                optional(seq(',', optional($._line_end), word('ville', 'town'), field('town', $.text))),
                optional(seq(',', optional($._line_end), word('région', 'region'), field('region', $.text))),
                optional(
                    seq(',', optional($._line_end), word('code postal', 'postal code'), field('postal_code', $.text)),
                ),
                optional(seq(',', optional($._line_end), word('pays', 'country'), field('country', $.text))),
            ),

        // In degrees, to the north and to the east; the elevation of the level 0 above the sea.
        position: ($) =>
            seq(
                field('kind', 'position:'),
                'latitude',
                field('latitude', $.number),
                ',',
                'longitude',
                field('longitude', $.number),
                optional(seq(',', word('élévation', 'elevation'), field('elevation', $.length))),
            ),

        // How far the true north is from the north of the plan.
        orientation: ($) =>
            seq(
                field('kind', 'orientation:'),
                word('vrai nord à', 'true north at'),
                field('angle', $.number),
                word("degrés vers l'", 'degrees to the'),
                field('towards', words(['est', 'east'], ['ouest', 'west'])),
            ),

        // What the weather is, and where that comes from.
        climate: ($) => seq(field('kind', word('climat', 'climate')), field('text', $.text)),

        temperatures: ($) =>
            seq(
                field('kind', word('températures:', 'temperatures:')),
                $.temperature,
                repeat(seq(',', optional($._line_end), $.temperature)),
            ),

        temperature: ($) => seq(field('time', $.time), $._degrees),

        time: (_) =>
            words(
                ['moyenne', 'mean'],
                ['janvier', 'January'],
                ['février', 'February'],
                ['mars', 'March'],
                ['avril', 'April'],
                ['mai', 'May'],
                ['juin', 'June'],
                ['juillet', 'July'],
                ['août', 'August'],
                ['septembre', 'September'],
                ['octobre', 'October'],
                ['novembre', 'November'],
                ['décembre', 'December'],
            ),

        precipitation: ($) =>
            seq(
                field('kind', word('précipitations:', 'precipitation:')),
                field('total', $.number),
                word('mm par an', 'mm a year'),
                optional(seq(',', word('neige', 'snow'), field('snow', $.number), word('cm par an', 'cm a year'))),
            ),

        winds: ($) =>
            seq(
                field('kind', word('vents:', 'winds:')),
                field('speed', $.number),
                alias('km/h', $.unit),
                optional(seq(',', word('surtout', 'mostly'), field('from', $.wind_side))),
            ),

        wind_side: (_) =>
            words(
                ['du nord', 'from the north'],
                ['du nord-est', 'from the north-east'],
                ["de l'est", 'from the east'],
                ['du sud-est', 'from the south-east'],
                ['du sud', 'from the south'],
                ['du sud-ouest', 'from the south-west'],
                ["de l'ouest", 'from the west'],
                ['du nord-ouest', 'from the north-west'],
            ),

        // What the building is worked out for, and the code that says it.
        design: ($) => seq(field('kind', word('données de calcul', 'design data')), field('text', $.text)),

        heating: ($) =>
            seq(
                field('kind', word('chauffage:', 'heating:')),
                $._degrees,
                optional(seq(',', field('degree_days', $.number), word('degrés-jours', 'degree-days'))),
            ),

        cooling: ($) =>
            seq(
                field('kind', word('climatisation:', 'cooling:')),
                $._degrees,
                optional(seq(',', word('bulbe humide', 'wet bulb'), $._degrees)),
            ),

        loads: ($) => seq(field('kind', word('charges:', 'loads:')), $.load, repeat(seq(',', $.load))),

        load: ($) =>
            seq(
                field('name', words(['neige', 'snow'], ['pluie', 'rain'], ['vent', 'wind'])),
                field('pressure', $.number),
                alias('kPa', $.unit),
            ),

        _degrees: ($) => seq(field('degrees', $.number), alias('°C', $.unit)),

        // Grids and levels.

        grids: (_) => word('grilles', 'grids'),

        grid: ($) =>
            seq(
                field('name', choice($.identifier, alias($.number, $.identifier))),
                word('à', 'at'),
                field('axis', choice('x', 'y')),
                field('at', $.length),
            ),

        levels: (_) => word('niveaux', 'levels'),

        // A level may be named like a kind of object: the level `toit` holds the roof.
        level: ($) =>
            seq(
                field('name', choice($.identifier, alias(word('toit', 'roof'), $.identifier))),
                field('text', $.text),
                word('à', 'at'),
                field('elevation', $.length),
                optional($.guid),
            ),

        // Materials: what a surface looks like, named once and used everywhere.

        materials: (_) => word('matériaux', 'materials'),

        material: ($) =>
            seq(
                field('name', $.identifier),
                field('text', $.text),
                word('aspect', 'look'),
                field('look', $.look),
                optional($.piece),
                repeat(seq(',', choice($.finish, $.joint, $.laying, $.checks, $.direction))),
                optional(seq(',', word('couleur', 'colour'), $._colour)),
            ),

        // A colour by its name, light or dark, or by its six digits.
        _colour: ($) =>
            choice(
                seq(field('colour', $.identifier), optional(field('shade', alias(choice('clair', 'foncé'), $.shade)))),
                seq(field('shade', alias(choice('light', 'dark'), $.shade)), field('colour', $.identifier)),
            ),

        // How its pieces are laid: `600 x 300, joint 3 gris, joints décalés`. One number is the height
        // of a course.
        piece: ($) => seq(field('size', $.length), optional(seq('x', field('height', $.length)))),

        joint: ($) => seq('joint', field('width', $.length), optional($._colour)),

        laying: (_) =>
            words(
                ['joints alignés', 'aligned joints'],
                ['joints décalés', 'staggered joints'],
                ['joints au tiers', 'joints at a third'],
                ['joints au hasard', 'random joints'],
                ['en bâtons rompus', 'in herringbone'],
                ['en chevrons', 'in chevrons'],
                ['en panier', 'in basket weave'],
                ['en hexagones', 'in hexagons'],
                ['en pastilles', 'in rounds'],
                ['en écailles', 'in scales'],
            ),

        direction: (_) => choice('vertical', 'horizontal'),

        // Every other piece takes a second colour.
        checks: ($) => seq(word('damier', 'chequered'), $._colour),

        // What is done to the surface, as in src/Language/Catalogue.ts.
        finish: (_) =>
            words(
                ['brut', 'raw'],
                ['mat', 'matte'],
                ['satiné', 'satin'],
                ['lustré', 'glossy'],
                ['poli', 'polished'],
                ['huilé', 'oiled'],
                ['teint', 'stained'],
                ['verni', 'varnished'],
                ['peint', 'painted'],
                ['laqué', 'lacquered'],
                ['vieilli', 'weathered'],
            ),

        // A standard material, by one word or more: src/Language/Library.ts has their names, and the
        // check says when there is none of that name.
        look: (_) => /[\p{L}][\p{L}'’-]*( +[\p{L}][\p{L}'’-]*)*/u,

        // Types.

        type: ($) =>
            seq(
                field(
                    'kind',
                    seq(
                        'type',
                        words(
                            ['mur', 'wall'],
                            ['porte', 'door'],
                            ['fenêtre', 'window'],
                            ['vitrage', 'glazing'],
                            ['dalle', 'slab'],
                            ['parapet', 'parapet'],
                            ['poteau', 'column'],
                            ['poutre', 'beam'],
                            ['escalier', 'stair'],
                            ['meuble', 'furniture'],
                            ['toit', 'roof'],
                            ['semelle', 'footing'],
                            ['lisse', 'plate'],
                            ['solin', 'flashing'],
                            ['ancrage', 'anchor'],
                            ['tuyau', 'pipe'],
                            ['conduit', 'duct'],
                            ['câble', 'cable'],
                            ['appareil', 'device'],
                            ['bordure', 'curb'],
                            ['marquage', 'marking'],
                        ),
                    ),
                ),
                field('name', $.identifier),
                field('text', $.text),
                optional($.ifc_class),
            ),

        layers: (_) =>
            choice(
                seq(apostrophes('couches'), ',', apostrophes("de l'extérieur vers l'intérieur")),
                seq('layers', ',', 'from the outside in'),
                seq(apostrophes('couches'), ',', 'de haut en bas'),
                seq('layers', ',', 'from the top down'),
            ),

        layer: ($) =>
            seq(
                field('thickness', $.length),
                field('role', $.role),
                field('text', $.text),
                optional(seq(word('en', 'of'), field('material', $.identifier))),
                optional(seq(',', $.studs)),
            ),

        // A framed layer: the thickness of the studs of a wall, the joists of a slab, the trusses or
        // the rafters of a roof, or the furring of a wall or a slab, and the step between them.
        studs: ($) =>
            seq(
                words(
                    ['montants', 'studs'],
                    ['solives', 'joists'],
                    ['fermes', 'trusses'],
                    ['chevrons', 'rafters'],
                    ['fourrures', 'furring'],
                ),
                field('width', $.length),
                word('aux', 'every'),
                field('spacing', $.length),
                optional(seq(',', $.rim)),
            ),

        // The joist that closes a slab, across the ends of its joists.
        rim: ($) => seq(word('solive de rive', 'rim joist'), $.length),

        // What fills the room between the studs, the joists or the rafters of the layer above it.
        between: ($) =>
            seq(
                field(
                    'kind',
                    words(
                        ['entre les montants', 'between the studs'],
                        ['entre les solives', 'between the joists'],
                        ['entre les chevrons', 'between the rafters'],
                    ),
                ),
                ',',
                field('role', $.role),
                field('text', $.text),
                optional(seq(word('en', 'of'), field('material', $.identifier))),
            ),

        role: (_) =>
            words(
                ['revêtement', 'cladding'],
                ['support', 'sheathing'],
                ['structure', 'structure'],
                ['isolation', 'insulation'],
                ['membrane', 'membrane'],
                ['finition', 'finish'],
            ),

        // The shape and the information of an object.

        geometry: ($) => seq(field('kind', word('géométrie:', 'geometry:')), list($._geometry_item)),

        _geometry_item: ($) =>
            choice(
                $.size,
                $.round,
                $.sill,
                $.lintel,
                $.doubled,
                $.pitch,
                $.overhang,
                $.thickness,
                $.width,
                $.rounding,
                $.division,
                $.module,
                $.frame,
                $.shape,
                $.hanging,
                $.lining,
                $.sliding,
                $.threshold,
                $.stringers,
                $.cut_stringers,
                $.guard,
                $.heel,
            ),

        size: ($) =>
            seq(field('width', $.length), 'x', field('height', $.length), optional(seq('x', field('third', $.length)))),

        round: ($) => seq(word('rond', 'round'), $.length),

        width: ($) => seq(word('largeur', 'width'), $.length),

        rounding: ($) => seq(word('bord arrondi', 'rounded edge'), $.length),

        division: ($) => seq(word('divisée en', 'divided in'), field('across', $.number), 'x', field('up', $.number)),

        module: ($) => seq('module', field('width', $.length), 'x', field('height', $.length)),

        frame: ($) => seq(word('cadre', 'frame'), $.length),

        // How high the trusses of a roof are at the face of the walls.
        heel: ($) => seq(word('talon', 'heel'), $.length),

        // A stair held by a board on each side, open under it.
        stringers: ($) => seq(word('limons', 'stringers'), $.length),

        // Boards cut in steps, under the treads.
        cut_stringers: ($) => seq(word('limons crantés', 'cut stringers'), $.length),

        // How high the guards of a stair are above the noses of its steps, and what they are made of.
        guard: ($) =>
            seq(
                word('garde-corps', 'guard'),
                $.length,
                optional(seq(word('en', 'of'), field('material', $.identifier))),
            ),

        // The boards that line the hole of an opening, through the whole wall.
        lining: ($) => seq(word('embrasure', 'lining'), $.length),

        // The panels of a door slide one before the other, in place of turning on hinges.
        sliding: (_) => word('coulissante', 'sliding'),

        // The aluminium threshold of a door, across the whole wall, and its height.
        threshold: ($) => seq(word('seuil', 'threshold'), $.length),

        hanging: (_) => word('suspendu', 'hanging'),

        // The shape of a piece of furniture, which Ordito draws at the size given.
        shape: ($) => seq(word('forme', 'shape'), field('shape', $.shape_name)),

        shape_name: (_) =>
            words(
                ['table', 'table'],
                ['bureau', 'desk'],
                ['chaise', 'chair'],
                ['tabouret', 'stool'],
                ['fauteuil', 'armchair'],
                ['banquette', 'bench'],
                ['lit', 'bed'],
                ['étagère', 'shelf'],
                ['armoire', 'cabinet'],
                ['comptoir', 'counter'],
                ['lampe', 'lamp'],
                ['tapis', 'rug'],
                ['sphère', 'sphere'],
                ['boîte', 'box'],
                ['cylindre', 'cylinder'],
                ['baignoire', 'bathtub'],
                ['toilette', 'toilet'],
                ['lavabo', 'sink'],
                ['lampadaire', 'street light'],
                ["borne d'incendie", 'fire hydrant'],
                ['regard', 'manhole'],
                ['puisard', 'catch basin'],
                ['poteau électrique', 'utility pole'],
                ['panneau', 'sign'],
                ["panneau d'arrêt", 'stop sign'],
                ['panneau réservé', 'reserved parking sign'],
                ["panneau d'interdiction", 'no parking sign'],
                ["grille d'arbre", 'tree grate'],
                ['banc', 'park bench'],
                ['support à vélos', 'bike rack'],
            ),

        // What an object without layers is made of; the second material is the one of its cushions,
        // its shade, its glass.
        made_of: ($) =>
            seq(
                field('kind', word('matériau:', 'material:')),
                field('material', $.identifier),
                optional(seq(word('et', 'and'), field('second', $.identifier))),
            ),

        sill: ($) => seq(word('allège', 'sill'), $.length),

        // The height of the lintel over a door or a window.
        lintel: ($) => seq(word('linteau', 'lintel'), $.length),

        // Two studs on each side of a door or a window, in place of one.
        doubled: (_) => word('montants doublés', 'doubled studs'),

        pitch: ($) => seq(word('pente', 'pitch'), choice($.slope, $.length)),

        overhang: ($) => seq(word('débord', 'overhang'), $.length),

        thickness: ($) => seq(word('épaisseur', 'thickness'), $.length),

        // A list of properties may go on over the next lines after a comma.
        properties: ($) =>
            seq(
                field('kind', word('propriétés:', 'properties:')),
                $.property,
                repeat(seq(',', optional($._line_end), $.property)),
            ),

        property: ($) =>
            choice(
                field('flag', $.flag),
                seq(field('name', words(['résistance au feu', 'fire rating'])), field('value', $.value)),
                seq(field('name', words(['transmission thermique', 'thermal transmittance'])), field('value', $.value)),
            ),

        flag: (_) =>
            choice(
                'extérieur',
                'extérieure',
                'exterior',
                'intérieur',
                'intérieure',
                'interior',
                'porteur',
                'porteuse',
                'load-bearing',
            ),

        // What is placed on a level.

        placement: ($) => seq(field('kind', choice('au', 'à', 'on')), field('level', $.identifier)),

        wall: ($) =>
            seq(
                field('kind', word('mur', 'wall')),
                field('name', $.identifier),
                word('en', 'of'),
                field('type', $.identifier),
                ',',
                $.path,
                ',',
                optional(seq(field('justify', $.justify), ',')),
                field('top', $.top),
                optional(seq(',', choice($.base, $.standing))),
                optional(seq(',', $.ifc_class)),
                optional($.guid),
            ),

        path: ($) =>
            choice(
                seq('de', field('from', $.point), 'à', field('to', $.point)),
                seq('from', field('from', $.point), 'to', field('to', $.point)),
            ),

        justify: (_) =>
            choice(
                seq('face', choice('extérieure', 'intérieure'), 'sur', apostrophes("l'axe")),
                seq(choice('centré', 'centrée'), 'sur', apostrophes("l'axe")),
                seq('structure', 'sur', apostrophes("l'axe")),
                seq('structure', 'on', 'the', 'axis'),
                seq(choice('exterior', 'interior'), 'face', 'on', 'the', 'axis'),
                seq(choice('centred', 'centered'), 'on', 'the', 'axis'),
            ),

        top: ($) =>
            choice(
                seq(
                    choice(apostrophes("jusqu'au"), apostrophes("jusqu'à"), seq('up', 'to')),
                    field('level', $.identifier),
                ),
                seq(word('hauteur', 'height'), field('height', $.length)),
                // Up to the underside of the slopes of the roof it goes under.
                seq(word('sous', 'under'), field('under', list($.identifier))),
            ),

        opening: ($) =>
            seq(
                field('kind', words(['porte', 'door'], ['fenêtre', 'window'])),
                field('name', $.identifier),
                word('en', 'of'),
                field('type', $.identifier),
                ',',
                choice(seq(choice('centrée', 'centré'), 'à'), seq(choice('centred', 'centered'), 'at')),
                field('at', $.length),
                optional(seq(',', $.sill)),
                optional(seq(',', $.lintel)),
                optional(seq(',', $.doubled)),
                optional(seq(',', $.ifc_class)),
                optional($.guid),
            ),

        roof: ($) =>
            seq(
                field('kind', word('toit', 'roof')),
                field('name', $.identifier),
                optional(seq(word('en', 'of'), field('type', $.identifier))),
                choice(seq('à', 'deux', 'versants'), seq('with', 'two', 'slopes')),
                word('sur', 'over'),
                field('walls', list($.identifier)),
                ',',
                choice('faîte', 'ridge'),
                choice('de', 'from'),
                field('from', $.identifier),
                choice('à', 'to'),
                field('to', $.identifier),
                optional(seq(',', word('pignons en', 'gables of'), field('gables', $.identifier))),
                optional($.guid),
            ),

        // Every other object is a kind, a name, what it is made of (a type or a material), then its
        // parts; the check says which parts each kind needs.

        object: ($) =>
            seq(
                field('kind', $.object_kind),
                field('name', $.identifier),
                optional(seq(word('en', 'of'), field('type', $.identifier))),
                repeat1(seq(',', optional($._line_end), $._part)),
                optional($.guid),
            ),

        object_kind: (_) =>
            words(
                ['vitrage', 'glazing'],
                ['dalle', 'slab'],
                ['versant', 'slope'],
                ['parapet', 'parapet'],
                ['poteau', 'column'],
                ['poutre', 'beam'],
                ['escalier', 'stair'],
                ['meuble', 'furniture'],
                ['massif', 'mass'],
                ['terrain', 'terrain'],
                ["plan d'eau", 'water'],
                ["chute d'eau", 'waterfall'],
                ['rocher', 'rock'],
                ['arbre', 'tree'],
                ['boisé', 'woods'],
                ['semelle', 'footing'],
                ['lisse', 'plate'],
                ['solin', 'flashing'],
                ['ancrage', 'anchor'],
                ['tuyau', 'pipe'],
                ['conduit', 'duct'],
                ['câble', 'cable'],
                ['appareil', 'device'],
                ['bordure', 'curb'],
                ['marquage', 'marking'],
            ),

        _part: ($) =>
            choice(
                $.outline,
                $.along,
                $.path,
                $.place,
                $.justify,
                $.top,
                $.base,
                $.raised,
                $.turned,
                $.steps,
                $.railing,
                $.trees,
                $.species,
                $.size,
                $.joists,
                $.descent,
                $.foot,
                $.every,
                $.ifc_class,
            ),

        // Which way the joists or the furring of a slab run, from one grid towards another.
        joists: ($) =>
            seq(
                words(['solives de', 'joists from'], ['fourrures de', 'furring from']),
                field('from', $._grid_name),
                word('à', 'to'),
                field('to', $._grid_name),
            ),

        _grid_name: ($) => choice($.identifier, alias($.number, $.identifier)),

        // How steep a slope of a roof is, and towards which side it goes down.
        descent: ($) =>
            seq(
                word('pente', 'pitch'),
                field('pitch', $.slope),
                // `vers le nord`, but `vers l'est`.
                choice(word('vers le', 'down to the'), "vers l'"),
                field('towards', words(['nord', 'north'], ['sud', 'south'], ['est', 'east'], ['ouest', 'west'])),
            ),

        // The elevation of the underside of a slope at its lowest edge.
        foot: ($) => seq(word('pied à', 'foot at'), $.length),

        // The step between the pieces laid along a path.
        every: ($) => seq(word('aux', 'every'), $.length),

        outline: ($) => seq(word('contour', 'outline'), points($)),

        along: ($) => seq(word('le long de', 'along'), points($)),

        place: ($) => seq(word('à', 'at'), $.point),

        base: ($) => seq('base', $.length),

        // The slopes of a roof a wall stands on.
        standing: ($) => seq(word('base sur', 'base on'), field('on', list($.identifier))),

        raised: ($) => seq(word('dessus à', 'top at'), $.length),

        turned: ($) => seq(word('tourné', 'turned'), $.number),

        steps: ($) => seq($.number, word('marches', 'steps')),

        // A guard on an open side of a stair, or a handrail along a wall; the sides are those of a
        // person going up.
        railing: (_) =>
            seq(
                field('kind', words(['garde-corps', 'guard'], ['main courante', 'handrail'])),
                field(
                    'side',
                    words(
                        ['des deux côtés', 'on both sides'],
                        ['à gauche', 'on the left'],
                        ['à droite', 'on the right'],
                    ),
                ),
            ),

        trees: ($) => seq($.number, word('arbres', 'trees')),

        species: (_) => words(['feuillu', 'broadleaf'], ['conifère', 'conifer'], ['arbuste', 'shrub']),

        // A remark left at a place of the building, to be read by the others; it is not built.
        note: ($) =>
            seq(
                field('kind', 'note'),
                field('name', $.identifier),
                field('text', $.text),
                ',',
                $.place,
                optional($.guid),
            ),

        // A hole through a slab, under it.
        void: ($) =>
            seq(field('kind', word('trémie', 'void')), field('name', $.identifier), ',', $.outline, optional($.guid)),

        // A line of equal height of a terrain, under it.
        contour: ($) =>
            seq(
                field('kind', word('courbe', 'contour')),
                word('à', 'at'),
                field('elevation', $.length),
                ',',
                word('par', 'through'),
                points($),
            ),

        // What the IFC export needs.

        ifc_class: ($) => seq(choice('classe IFC', 'IFC class'), field('class', $.identifier)),

        guid: ($) => seq(';', field('value', $.guid_value)),

        guid_value: (_) => token(prec(1, /[0-9A-Za-z_$]{22}/)),

        // Words and values.

        // A crossing of two grids, and how far from it: `A/1 décalé 1200 est 600 nord`.
        point: ($) =>
            seq(
                field('x', $.identifier),
                token.immediate('/'),
                field('y', $.identifier),
                optional(seq(word('décalé', 'offset'), $.offset, optional($.offset), optional($.offset))),
            ),

        offset: ($) =>
            seq(
                field('distance', $.length),
                field(
                    'towards',
                    words(['est', 'east'], ['ouest', 'west'], ['nord', 'north'], ['sud', 'south'], ['haut', 'up']),
                ),
            ),

        length: ($) => seq($.number, optional(alias(choice('mm', 'cm', 'm'), $.unit))),

        value: ($) => seq($.number, optional(alias(choice('min', 'W/m²K', 'mm', 'cm', 'm'), $.unit))),

        slope: (_) => /\d+(\.\d+)?\/\d+(\.\d+)?/,

        number: (_) => /-?\d+(\.\d+)?/,

        identifier: (_) => /[\p{L}\p{N}_][\p{L}\p{N}_-]*/u,

        // A free text, between parentheses: inside, the commas, colons, semicolons and # are text.
        // A parenthesis opened in it is closed, down to two levels.
        text: (_) =>
            token(seq('(', repeat(choice(/[^()\n]/, seq('(', repeat(choice(/[^()\n]/, /\([^()\n]*\)/)), ')'))), ')')),

        comment: (_) => token(seq('#', /[^\n]*/)),

        _line_end: (_) => /\r?\n/,
    },
})
