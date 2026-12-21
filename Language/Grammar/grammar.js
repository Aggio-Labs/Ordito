// grammar.js - the grammar of Voice Building Modeling, the language of Ordito, for Tree-sitter
// (https://tree-sitter.github.io), in French and in English: npm run grammar:generate makes the
// parser from it, npm run grammar:test tries it. The language is described in ../README.md.
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

/// <reference types="tree-sitter-cli/dsl" />
/* global grammar, seq, choice, optional, repeat, field, token, prec, alias */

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

export default grammar({
    name: 'vbm',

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
                $.grids,
                $.grid,
                $.levels,
                $.level,
                $.type,
                $.layers,
                $.layer,
                $.geometry,
                $.properties,
                $.placement,
                $.wall,
                $.opening,
                $.roof,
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

        // Types.

        type: ($) =>
            seq(
                field('kind', seq('type', words(['mur', 'wall'], ['porte', 'door'], ['fenêtre', 'window']))),
                field('name', $.identifier),
                field('text', $.text),
                optional($.ifc_class),
            ),

        layers: (_) =>
            choice(
                seq(apostrophes('couches'), ',', apostrophes("de l'extérieur vers l'intérieur")),
                seq('layers', ',', 'from the outside in'),
            ),

        layer: ($) => seq(field('thickness', $.length), field('role', $.role), field('text', $.text)),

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

        _geometry_item: ($) => choice($.size, $.sill, $.pitch, $.overhang, $.thickness),

        size: ($) => seq(field('width', $.length), 'x', field('height', $.length)),

        sill: ($) => seq(word('allège', 'sill'), $.length),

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
                field('justify', $.justify),
                ',',
                field('top', $.top),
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
                optional(seq(',', $.ifc_class)),
                optional($.guid),
            ),

        roof: ($) =>
            seq(
                field('kind', word('toit', 'roof')),
                field('name', $.identifier),
                choice(seq('à', 'deux', 'versants'), seq('with', 'two', 'slopes')),
                word('sur', 'over'),
                field('walls', list($.identifier)),
                ',',
                choice('faîte', 'ridge'),
                choice('de', 'from'),
                field('from', $.identifier),
                choice('à', 'to'),
                field('to', $.identifier),
                optional($.guid),
            ),

        // What the IFC export needs.

        ifc_class: ($) => seq(choice('classe IFC', 'IFC class'), field('class', $.identifier)),

        guid: ($) => seq(';', field('value', $.guid_value)),

        guid_value: (_) => token(prec(1, /[0-9A-Za-z_$]{22}/)),

        // Words and values.

        point: ($) => seq(field('x', $.identifier), token.immediate('/'), field('y', $.identifier)),

        length: ($) => seq($.number, optional(alias(choice('mm', 'cm', 'm'), $.unit))),

        value: ($) => seq($.number, optional(alias(choice('min', 'W/m²K', 'mm', 'cm', 'm'), $.unit))),

        slope: (_) => /\d+(\.\d+)?\/\d+(\.\d+)?/,

        number: (_) => /\d+(\.\d+)?/,

        identifier: (_) => /[\p{L}\p{N}_][\p{L}\p{N}_-]*/u,

        // A free text, between parentheses: inside, the commas, colons, semicolons and # are text.
        // A parenthesis opened in it is closed, down to two levels.
        text: (_) =>
            token(seq('(', repeat(choice(/[^()\n]/, seq('(', repeat(choice(/[^()\n]/, /\([^()\n]*\)/)), ')'))), ')')),

        comment: (_) => token(seq('#', /[^\n]*/)),

        _line_end: (_) => /\r?\n/,
    },
})
