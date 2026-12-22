// Language/Library.ts - the standard materials of Voice Building Modeling, by the names a project calls
// them: every look of Catalogue.ts, and the materials made ready from them, each with its colour, its
// finish and its sizes
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

import {
    catalogue,
    layingOf,
    standardOf,
    type AskedLaying,
    type Finish,
    type Group,
    type Laying,
    type Look,
} from './Catalogue.ts'

/** A material a project may call by its name. */
export interface Standing {
    french: string
    english: string
    group: Group
    look: Look
    colour: number
    laying?: Laying
    finish?: Finish
}

// Makes a material from a look.
function ready(
    group: Group,
    french: string,
    english: string,
    look: Look,
    colour: number,
    { finish, laying = {} }: { finish?: Finish; laying?: AskedLaying } = {},
): Standing {
    return { french, english, group, look, colour, finish, laying: layingOf(standardOf(look).laying, laying) }
}

/** The materials made ready from a look. */
const readyMade: Standing[] = [
    // Paints and papers.
    ready('paint', 'peinture mate', 'matte paint', 'plain', 0xf1eee6, { finish: 'matte' }),
    ready('paint', 'peinture satinée', 'satin paint', 'plain', 0xf1eee6, { finish: 'satin' }),
    ready('paint', 'peinture lustrée', 'gloss paint', 'plain', 0xf4f3ef, { finish: 'glossy' }),
    ready('paint', 'peinture au sol', 'floor paint', 'plain', 0x9ea3a3, { finish: 'satin' }),
    ready('paint', 'peinture intumescente', 'intumescent paint', 'stucco', 0xe8e6e0, { finish: 'matte' }),
    ready('paint', 'papier peint de lin', 'linen wallpaper', 'linen', 0xd8cfbe, { finish: 'matte' }),
    ready('paint', 'tableau noir', 'chalkboard', 'plain', 0x2e3a36, { finish: 'matte' }),
    ready('paint', 'tableau blanc', 'whiteboard', 'plain', 0xfafbfb, { finish: 'lacquered' }),
    ready('paint', 'liège mural', 'pinboard', 'cork', 0xc0935f, { finish: 'matte' }),
    // Bricks and blocks.
    ready('masonry', 'brique rouge', 'red brick', 'brick', 0x9c3f2f),
    ready('masonry', 'brique brune', 'brown brick', 'brick', 0x6b4634),
    ready('masonry', 'brique orangée', 'orange brick', 'brick', 0xb8623c),
    ready('masonry', 'brique chamois', 'buff brick', 'brick', 0xc8a57a),
    ready('masonry', 'brique grise', 'grey brick', 'brick', 0x8d8a84),
    ready('masonry', 'brique charbon', 'charcoal brick', 'brick', 0x45434a),
    ready('masonry', 'brique noire', 'black brick', 'brick', 0x2a2829),
    ready('masonry', 'brique blanche', 'white brick', 'brick', 0xe6e1d7),
    ready('masonry', 'brique peinte', 'painted brick', 'brick', 0xedeae2, {
        finish: 'painted',
        laying: { jointColour: 0xe4e1d9 },
    }),
    ready('masonry', 'brique romaine', 'Roman brick', 'brick', 0x9a6b4f, { laying: { length: 295, height: 51 } }),
    ready('masonry', 'brique norman', 'Norman brick', 'brick', 0x8a5b47, { laying: { length: 295, height: 67 } }),
    ready('masonry', 'brique jumbo', 'jumbo brick', 'brick', 0x95583f, { laying: { length: 295, height: 101 } }),
    ready('masonry', 'brique réfractaire', 'firebrick', 'brick', 0xdcc79c, {
        laying: { length: 229, height: 67, joint: 3 },
    }),
    ready('masonry', 'brique empilée', 'stacked brick', 'brick', 0x8e4a38, { laying: { courses: 'aligned' } }),
    ready('masonry', 'bloc de béton peint', 'painted concrete block', 'concrete block', 0xdad6cb, {
        finish: 'painted',
        laying: { jointColour: 0xcbc7bc },
    }),
    ready('masonry', 'bloc de béton lisse', 'ground-face concrete block', 'concrete block', 0xb7b3aa, {
        finish: 'satin',
    }),
    ready('masonry', 'bloc éclaté', 'split-face block', 'dry stone', 0x9c968b, {
        laying: { length: 400, height: 200, joint: 10, courses: 'half' },
    }),
    ready('masonry', 'bloc de béton cellulaire', 'aerated concrete block', 'concrete block', 0xdedcd5, {
        laying: { length: 600, height: 250, joint: 3 },
    }),
    ready('masonry', 'bloc de terre crue', 'earth block', 'concrete block', 0xa67c52, {
        laying: { length: 295, height: 140 },
    }),
    ready('masonry', 'pisé', 'rammed earth', 'paver', 0xb08258, {
        laying: { length: 6000, height: 120, joint: 0 },
    }),
    // Stones.
    ready('stone', 'marbre de Carrare', 'Carrara marble', 'marble', 0xe8e8e6, { finish: 'polished' }),
    ready('stone', 'marbre Calacatta', 'Calacatta marble', 'marble', 0xf1ece2, {
        finish: 'polished',
        laying: { length: 1200, height: 600 },
    }),
    ready('stone', 'marbre noir', 'black marble', 'marble', 0x2b2b2d, { finish: 'polished' }),
    ready('stone', 'marbre vert', 'green marble', 'marble', 0x3f5a4b, { finish: 'polished' }),
    ready('stone', 'marbre brun', 'brown marble', 'marble', 0x6e5240, { finish: 'polished' }),
    ready('stone', 'marbre rose', 'pink marble', 'marble', 0xd9b3a6, { finish: 'polished' }),
    ready('stone', 'granit gris', 'grey granite', 'granite', 0x8e8e8f),
    ready('stone', 'granit noir', 'black granite', 'granite', 0x2a2b2d, { finish: 'polished' }),
    ready('stone', 'granit rose', 'pink granite', 'granite', 0xb98b80),
    ready('stone', 'granit rouge', 'red granite', 'granite', 0x7c3f38),
    ready('stone', 'granit blanc', 'white granite', 'granite', 0xcfcdc8),
    ready('stone', 'granit flammé', 'flamed granite', 'granite', 0x8a8987, { finish: 'raw' }),
    ready('stone', 'ardoise noire', 'black slate', 'slate', 0x2f3336),
    ready('stone', 'ardoise verte', 'green slate', 'slate', 0x5c6b61),
    ready('stone', 'ardoise pourpre', 'purple slate', 'slate', 0x5e4e5a),
    ready('stone', "plancher d'ardoise", 'slate flooring', 'cut stone', 0x4a5055, {
        finish: 'satin',
        laying: { length: 600, height: 300, joint: 5, courses: 'half' },
    }),
    ready('stone', 'calcaire gris', 'grey limestone', 'limestone', 0xa7a6a0),
    ready('stone', 'calcaire bouchardé', 'bush-hammered limestone', 'bush-hammered concrete', 0xc6bfaf),
    ready('stone', 'quartzite', 'quartzite', 'marble', 0xbfb8ac, { finish: 'satin' }),
    ready('stone', 'basalte', 'basalt', 'granite', 0x414345, { finish: 'matte' }),
    ready('stone', 'grès rouge', 'red sandstone', 'sandstone', 0x9c5b43),
    ready('stone', 'travertin romain', 'Roman travertine', 'travertine', 0xd9cbb2, {
        finish: 'satin',
        laying: { length: 900, height: 450 },
    }),
    ready('stone', 'quartz blanc', 'white quartz', 'quartz', 0xf2f1ed, { finish: 'polished' }),
    ready('stone', 'quartz gris', 'grey quartz', 'quartz', 0x9c9b98, { finish: 'polished' }),
    ready('stone', 'quartz noir', 'black quartz', 'quartz', 0x2c2c2e, { finish: 'polished' }),
    ready('stone', 'pierre reconstituée', 'engineered stone', 'cut stone', 0xb3a998, {
        laying: { length: 500, height: 150 },
    }),
    ready('stone', 'placage de pierre', 'stone veneer', 'dry stone', 0xa0968a, {
        laying: { length: 320, height: 100, joint: 3 },
    }),
    ready('stone', 'pierre des champs', 'fieldstone', 'dry stone', 0x8c857a, {
        laying: { length: 380, height: 230, joint: 14 },
    }),
    // Concretes, plasters and boards.
    ready('concrete', 'béton blanc', 'white concrete', 'concrete', 0xe4e1da),
    ready('concrete', 'béton noir', 'black concrete', 'concrete', 0x3b3b3c),
    ready('concrete', 'béton teint beige', 'beige concrete', 'concrete', 0xcdbb9e, { finish: 'satin' }),
    ready('concrete', 'béton teint ocre', 'ochre concrete', 'concrete', 0xc29a62, { finish: 'satin' }),
    ready('concrete', 'béton projeté', 'shotcrete', 'stucco', 0xa29d94, { finish: 'raw' }),
    ready('concrete', 'béton apparent lisse', 'architectural concrete', 'raw concrete', 0xbdb9b1, { finish: 'satin' }),
    ready('concrete', 'béton poli à granulats', 'polished aggregate concrete', 'terrazzo', 0xa8a49c, {
        finish: 'polished',
    }),
    ready('concrete', 'béton poli noir', 'black polished concrete', 'polished concrete', 0x3e3e40, {
        finish: 'polished',
    }),
    ready('concrete', 'béton scellé', 'sealed concrete', 'trowelled concrete', 0xa19d95, { finish: 'varnished' }),
    ready('concrete', 'béton de comptoir blanc', 'white countertop concrete', 'countertop concrete', 0xe3e0d9),
    ready('concrete', 'béton de comptoir noir', 'black countertop concrete', 'countertop concrete', 0x3d3c3c),
    ready('concrete', 'béton de propreté', 'blinding concrete', 'broom-finished concrete', 0xa9a59c, {
        finish: 'raw',
        laying: { length: 9000, height: 9000, joint: 0 },
    }),
    ready('concrete', 'chape de ciment', 'cement screed', 'trowelled concrete', 0xa7a39b, { finish: 'matte' }),
    ready('concrete', 'chape de gypse', 'gypsum screed', 'plaster', 0xd8d3c6, { finish: 'matte' }),
    ready('concrete', 'coulis de ciment', 'cement grout', 'concrete', 0x8f8c86),
    ready('concrete', 'mortier', 'mortar', 'stucco', 0xb9b4aa),
    ready('concrete', 'crépi acrylique', 'acrylic stucco', 'stucco', 0xe9e4d8),
    ready('concrete', 'crépi gris', 'grey stucco', 'stucco', 0xa7a7a3),
    ready('concrete', 'enduit de terre', 'clay plaster', 'lime plaster', 0xb58e66),
    ready('concrete', 'stuc vénitien', 'Venetian plaster', 'lime plaster', 0xdad0be, { finish: 'polished' }),
    ready('concrete', 'tadelakt', 'tadelakt', 'microcement', 0xc9a78d, { finish: 'polished' }),
    ready('concrete', 'plaque de plâtre', 'gypsum board', 'plain', 0xf1eee6, {
        finish: 'painted',
        laying: { length: 2440, height: 1220, joint: 0 },
    }),
    ready('concrete', 'plaque de plâtre hydrofuge', 'moisture-resistant gypsum board', 'cladding panel', 0xbfd3bc, {
        finish: 'matte',
        laying: { length: 2440, height: 1220, joint: 2 },
    }),
    ready('concrete', 'plaque de plâtre extérieure', 'exterior gypsum board', 'cladding panel', 0xd7b64a, {
        finish: 'matte',
        laying: { length: 2440, height: 1220, joint: 2 },
    }),
    ready('concrete', 'panneau de ciment', 'cement board', 'cladding panel', 0xb4b2ac, {
        finish: 'matte',
        laying: { length: 1524, height: 914, joint: 3 },
    }),
    ready('concrete', 'panneau de magnésie', 'magnesia board', 'cladding panel', 0xdedcd6, {
        finish: 'matte',
        laying: { length: 2440, height: 1220, joint: 2 },
    }),
    // Sidings and panels.
    ready('cladding', 'clin de cèdre', 'cedar siding', 'siding', 0xb47b4c, { finish: 'oiled' }),
    ready('cladding', "clin d'épinette", 'spruce siding', 'siding', 0xd9bb8a, { finish: 'stained' }),
    ready('cladding', 'clin de pin', 'pine siding', 'siding', 0xc99f68, { finish: 'stained' }),
    ready('cladding', 'clin de bois peint', 'painted wood siding', 'siding', 0xe6e4dc, { finish: 'painted' }),
    ready('cladding', 'clin de fibrociment', 'fibre cement siding', 'siding', 0xa9adaf, {
        finish: 'painted',
        laying: { height: 178 },
    }),
    ready('cladding', 'clin de vinyle', 'vinyl siding', 'siding', 0xe3e1d9, {
        finish: 'painted',
        laying: { length: 3660, height: 102 },
    }),
    ready('cladding', "clin d'aluminium", 'aluminium siding', 'siding', 0xc5c8c8, {
        finish: 'painted',
        laying: { height: 200 },
    }),
    ready('cladding', "clin de bois d'ingénierie", 'engineered wood siding', 'siding', 0x6b7a80, {
        finish: 'painted',
        laying: { length: 3660, height: 152 },
    }),
    ready('cladding', 'clin vertical', 'vertical siding', 'tongue and groove', 0xa8744a, {
        finish: 'stained',
        laying: { isVertical: true },
    }),
    ready('cladding', 'bardeau de cèdre', 'cedar shingle', 'shingle', 0xb0835a),
    ready('cladding', 'bardeau de cèdre vieilli', 'weathered cedar shingle', 'shingle', 0x9a978f, {
        finish: 'weathered',
    }),
    ready('cladding', 'bardeau de fibrociment', 'fibre cement shingle', 'shingle', 0x8a9296, {
        finish: 'painted',
        laying: { length: 250, height: 180 },
    }),
    ready('cladding', 'claire-voie de mélèze', 'larch open siding', 'open siding', 0xb9814f),
    ready('cladding', 'claire-voie verticale', 'vertical open siding', 'open siding', 0xa8744a, {
        laying: { isVertical: true },
    }),
    ready('cladding', 'bois torréfié', 'heat-treated wood', 'tongue and groove', 0x6f4a30, { finish: 'oiled' }),
    ready('cladding', 'panneau de fibrociment', 'fibre cement panel', 'cladding panel', 0x8e9395),
    ready('cladding', 'panneau stratifié compact', 'compact laminate panel', 'veneer', 0x9c6a40, {
        finish: 'satin',
        laying: { length: 2400, height: 1200, joint: 8 },
    }),
    ready('cladding', 'panneau de terre cuite', 'terracotta panel', 'cladding panel', 0xb0603f, {
        finish: 'matte',
        laying: { length: 1200, height: 300, joint: 8 },
    }),
    ready('cladding', "panneau composite d'aluminium", 'aluminium composite panel', 'metal panel', 0xc9ccce, {
        finish: 'satin',
        laying: { length: 2400, height: 1200 },
    }),
    ready('cladding', 'panneau de zinc', 'zinc panel', 'metal panel', 0x7d858a, {
        finish: 'matte',
        laying: { length: 1500, height: 450 },
    }),
    ready('cladding', "cassette d'acier", 'steel cassette', 'metal panel', 0x3f464c, {
        finish: 'satin',
        laying: { length: 1200, height: 600 },
    }),
    ready('cladding', 'panneau isolant métallique', 'insulated metal panel', 'profiled metal', 0xdadddd, {
        finish: 'painted',
        laying: { height: 300 },
    }),
    // Roofs.
    ready('roofs', "bardeau d'asphalte noir", 'black asphalt shingle', 'asphalt shingle', 0x303134),
    ready('roofs', "bardeau d'asphalte brun", 'brown asphalt shingle', 'asphalt shingle', 0x5c4a3d),
    ready('roofs', "bardeau d'asphalte gris", 'grey asphalt shingle', 'asphalt shingle', 0x74767a),
    ready('roofs', 'bardeau de métal', 'metal shingle', 'slate', 0x4a4f54, {
        finish: 'satin',
        laying: { length: 400, height: 250 },
    }),
    ready('roofs', 'toit de cèdre', 'cedar roof shake', 'shingle', 0x8e7255, {
        finish: 'weathered',
        laying: { length: 180, height: 250 },
    }),
    ready('roofs', 'tuile de béton', 'concrete roof tile', 'roof tile', 0x6d6a66, {
        laying: { length: 300, height: 350 },
    }),
    ready('roofs', "tuile d'ardoise synthétique", 'synthetic slate tile', 'slate', 0x55595e, { finish: 'satin' }),
    ready('roofs', 'membrane TPO', 'TPO membrane', 'roof membrane', 0xededea),
    ready('roofs', 'membrane EPDM', 'EPDM membrane', 'roof membrane', 0x2c2d2f, {
        laying: { length: 12000, height: 3000 },
    }),
    ready('roofs', 'membrane élastomère', 'modified bitumen membrane', 'asphalt shingle', 0x6e7073, {
        laying: { length: 10000, height: 1000, joint: 4, courses: 'random' },
    }),
    ready('roofs', 'multicouche et gravier', 'built-up roof with gravel', 'gravel', 0xa39d92),
    ready('roofs', 'toit vert', 'green roof', 'grass', 0x7f9a55),
    ready('roofs', 'tôle à baguettes', 'batten seam roof', 'standing seam', 0x6a7176, {
        laying: { height: 500, joint: 40 },
    }),
    ready('roofs', 'toit de cuivre', 'copper roof', 'standing seam', 0xb0683f),
    ready('roofs', 'toit de zinc', 'zinc roof', 'standing seam', 0x8a9297, { finish: 'matte' }),
    ready('roofs', "toit d'acier galvanisé", 'galvanized steel roof', 'corrugated metal', 0xb4babd),
    // Metals.
    ready('metal', 'acier inoxydable brossé', 'brushed stainless steel', 'brushed metal', 0xc4c8cb),
    ready('metal', 'acier inoxydable poli', 'polished stainless steel', 'chrome', 0xcfd3d6),
    ready('metal', 'acier galvanisé', 'galvanized steel', 'patinated copper', 0xb7bcbf, {
        finish: 'satin',
        laying: { length: 9000, height: 9000, joint: 0 },
    }),
    ready('metal', 'acier peint noir', 'black painted steel', 'metal', 0x2b2d30, { finish: 'painted' }),
    ready('metal', 'acier peint blanc', 'white painted steel', 'metal', 0xf0f0ec, { finish: 'painted' }),
    ready('metal', 'acier apprêté', 'primed steel', 'metal', 0x8a3f33, { finish: 'matte' }),
    ready('metal', 'acier noir ciré', 'waxed black steel', 'hot-rolled steel', 0x2f3236, { finish: 'oiled' }),
    ready('metal', "acier d'armature", 'rebar steel', 'weathering steel', 0x6e4a38, {
        laying: { length: 9000, height: 9000, joint: 0 },
    }),
    ready('metal', 'fonte', 'cast iron', 'hammered metal', 0x37393b, { finish: 'matte' }),
    ready('metal', 'fer forgé', 'wrought iron', 'hammered metal', 0x2a2b2d, { finish: 'satin' }),
    ready('metal', 'aluminium brut', 'mill finish aluminium', 'brushed metal', 0xc3c7ca),
    ready('metal', 'aluminium anodisé clair', 'clear anodized aluminium', 'metal', 0xbfc4c7, { finish: 'satin' }),
    ready('metal', 'aluminium anodisé noir', 'black anodized aluminium', 'metal', 0x2d2f31, { finish: 'satin' }),
    ready('metal', 'aluminium anodisé bronze', 'bronze anodized aluminium', 'metal', 0x5e4e3e, { finish: 'satin' }),
    ready('metal', 'aluminium anodisé champagne', 'champagne anodized aluminium', 'metal', 0xc4b294, {
        finish: 'satin',
    }),
    ready('metal', 'zinc', 'zinc', 'metal', 0x8a9297, { finish: 'matte' }),
    ready('metal', 'étain', 'pewter', 'metal', 0x8c8f90, { finish: 'satin' }),
    ready('metal', 'cuivre', 'copper', 'brushed metal', 0xb0683f),
    ready('metal', 'cuivre bruni', 'browned copper', 'hot-rolled steel', 0x6b4230),
    ready('metal', 'laiton brossé', 'brushed brass', 'brushed metal', 0xb9994f),
    ready('metal', 'laiton poli', 'polished brass', 'chrome', 0xd0ae5c),
    ready('metal', 'bronze', 'bronze', 'brushed metal', 0x6e5638),
    ready('metal', 'or', 'gold leaf', 'chrome', 0xd8b45a),
    ready('metal', 'nickel', 'nickel', 'chrome', 0xc7c2b8),
    ready('metal', 'titane', 'titanium', 'brushed metal', 0x8e8b88),
    ready('metal', 'plomb', 'lead', 'metal', 0x6a6e72, { finish: 'matte' }),
    ready('metal', 'tôle perforée noire', 'black perforated metal', 'perforated metal', 0x2f3133),
    ready('metal', "tablier d'acier", 'steel deck', 'profiled metal', 0xa9b0b4, { laying: { height: 152 } }),
    // Woods.
    ready('wood', 'chêne blanc', 'white oak', 'figured wood', 0xc6a06c),
    ready('wood', 'chêne rouge', 'red oak', 'figured wood', 0xc08a5e),
    ready('wood', 'érable', 'maple', 'wood', 0xe2c495),
    ready('wood', 'érable piqué', "bird's-eye maple", 'burl veneer', 0xe0c08e, {
        laying: { length: 1200, height: 600 },
    }),
    ready('wood', 'bouleau jaune', 'yellow birch', 'wood', 0xddb980),
    ready('wood', 'bouleau blanc', 'white birch', 'wood', 0xe6d0a8),
    ready('wood', 'merisier', 'cherry birch', 'wood', 0xc28e5e),
    ready('wood', 'cerisier', 'cherry', 'figured wood', 0x9a5735),
    ready('wood', 'noyer', 'walnut', 'figured wood', 0x5f3f2a),
    ready('wood', 'frêne', 'ash', 'figured wood', 0xd8c09a),
    ready('wood', 'hêtre', 'beech', 'wood', 0xd9b48a),
    ready('wood', 'orme', 'elm', 'figured wood', 0xa67c52),
    ready('wood', 'caryer', 'hickory', 'figured wood', 0xb88a5b),
    ready('wood', 'tilleul', 'basswood', 'wood', 0xe4cfa6),
    ready('wood', 'peuplier', 'poplar', 'wood', 0xcfc39a),
    ready('wood', 'épinette', 'spruce', 'wood', 0xe3c08a),
    ready('wood', 'pin blanc', 'white pine', 'wood', 0xe5c994),
    ready('wood', 'pin rouge', 'red pine', 'knotty wood', 0xd09a5e),
    ready('wood', 'pruche', 'hemlock', 'wood', 0xcda377),
    ready('wood', 'sapin de Douglas', 'Douglas fir', 'figured wood', 0xc98a56),
    ready('wood', 'mélèze', 'larch', 'figured wood', 0xc28e58),
    ready('wood', 'cèdre rouge', 'red cedar', 'wood', 0xa8623f),
    ready('wood', 'cèdre blanc', 'white cedar', 'knotty wood', 0xd3b98c),
    ready('wood', 'séquoia', 'redwood', 'wood', 0x8e4a32),
    ready('wood', 'teck', 'teak', 'wood', 0xa06f3f, { finish: 'oiled' }),
    ready('wood', 'ipé', 'ipe', 'wood', 0x6a4630, { finish: 'oiled' }),
    ready('wood', 'acajou', 'mahogany', 'wood', 0x7a3b26, { finish: 'varnished' }),
    ready('wood', 'wengé', 'wenge', 'wood', 0x3f2f28),
    ready('wood', 'zébrano', 'zebrawood', 'figured wood', 0xb98f58, { finish: 'stained' }),
    ready('wood', 'ébène', 'ebony', 'wood', 0x2a211d, { finish: 'polished' }),
    ready('wood', 'palissandre', 'rosewood', 'figured wood', 0x5a3020, { finish: 'varnished' }),
    ready('wood', 'iroko', 'iroko', 'wood', 0x9a6a3a),
    ready('wood', 'bois traité', 'treated wood', 'wood', 0xa8a070),
    ready('wood', 'bois traité brun', 'brown treated wood', 'wood', 0x8a6a48),
    ready('wood', 'bois peint blanc', 'white painted wood', 'wood', 0xf2f1ec, { finish: 'painted' }),
    ready('wood', 'bois peint noir', 'black painted wood', 'wood', 0x2b2b2c, { finish: 'painted' }),
    ready('wood', 'bois de charpente', 'framing lumber', 'wood', 0xe3c08a),
    ready('wood', 'bois lamellé-croisé', 'cross-laminated timber', 'laminated wood', 0xe0b981, {
        laying: { height: 140 },
    }),
    ready('wood', 'bois lamellé-collé', 'glued laminated timber', 'laminated wood', 0xd6a566),
    ready('wood', 'bois de placage stratifié', 'laminated veneer lumber', 'laminated wood', 0xc99a5b, {
        laying: { height: 12, joint: 0.5 },
    }),
    ready('wood', 'bois de copeaux parallèles', 'parallel strand lumber', 'laminated wood', 0xc4935a, {
        finish: 'stained',
        laying: { height: 16 },
    }),
    ready('wood', 'contreplaqué de bouleau', 'birch plywood', 'plywood', 0xe1c79c, {
        finish: 'varnished',
        laying: { length: 2440, height: 1220 },
    }),
    ready('wood', 'contreplaqué marine', 'marine plywood', 'plywood', 0xa8683f, { finish: 'varnished' }),
    ready('wood', 'panneau de particules', 'particleboard', 'cork', 0xcdb083, {
        finish: 'matte',
        laying: { length: 2440, height: 1220 },
    }),
    ready('wood', 'placage de chêne', 'oak veneer', 'veneer', 0xc6a06c, { finish: 'satin' }),
    ready('wood', 'placage de noyer', 'walnut veneer', 'veneer', 0x66452f, { finish: 'satin' }),
    ready('wood', "placage d'érable", 'maple veneer', 'veneer', 0xe2c495, { finish: 'satin' }),
    ready('wood', 'mélamine blanche', 'white melamine', 'melamine', 0xf6f6f3),
    ready('wood', 'mélamine grise', 'grey melamine', 'melamine', 0x9b9d9e),
    ready('wood', 'stratifié noir', 'black laminate', 'melamine', 0x29292b, { finish: 'matte' }),
    ready('wood', 'lattes de chêne', 'oak slats', 'slats', 0xc6a06c, { finish: 'satin' }),
    ready('wood', 'lattes de noyer', 'walnut slats', 'slats', 0x66452f, { finish: 'satin' }),
    ready('wood', 'comptoir de boucher', 'butcher block', 'strip flooring', 0xc99c66, {
        finish: 'oiled',
        laying: { length: 600, height: 40 },
    }),
    // Floors and ceilings.
    ready('floors', 'parquet de chêne', 'oak strip flooring', 'strip flooring', 0xc79a63, { finish: 'varnished' }),
    ready('floors', "parquet d'érable", 'maple strip flooring', 'strip flooring', 0xe0c08e, { finish: 'varnished' }),
    ready('floors', 'parquet de merisier', 'cherry birch strip flooring', 'strip flooring', 0xb97f50, {
        finish: 'varnished',
    }),
    ready('floors', 'parquet de noyer', 'walnut strip flooring', 'strip flooring', 0x66452f, { finish: 'satin' }),
    ready('floors', 'parquet de chêne teint', 'stained oak strip flooring', 'strip flooring', 0x7a5639, {
        finish: 'stained',
    }),
    ready('floors', 'parquet de chêne blanchi', 'bleached oak flooring', 'plank flooring', 0xdccbb0, {
        finish: 'matte',
    }),
    ready('floors', 'parquet gris', 'grey wood flooring', 'plank flooring', 0x9d9488, { finish: 'matte' }),
    ready('floors', 'bâtons rompus de chêne', 'oak herringbone', 'herringbone', 0xc6a06c, { finish: 'satin' }),
    ready('floors', 'bâtons rompus de noyer', 'walnut herringbone', 'herringbone', 0x66452f, { finish: 'satin' }),
    ready('floors', 'plancher de pin', 'pine flooring', 'knotty wood', 0xd6a867, { finish: 'oiled' }),
    ready('floors', 'plancher de gymnase', 'gymnasium flooring', 'strip flooring', 0xe0bd86, {
        finish: 'varnished',
        laying: { height: 57 },
    }),
    ready('floors', 'plancher flottant', 'laminate flooring', 'vinyl plank', 0xb99468, { finish: 'satin' }),
    ready('floors', 'plancher de liège', 'cork flooring', 'cork', 0xb98a58, { finish: 'satin' }),
    ready('floors', 'plancher de béton ciré', 'waxed concrete floor', 'waxed concrete', 0xa29d94),
    ready('floors', 'vinyle en carreaux', 'vinyl composition tile', 'vinyl', 0xc9c6bc, {
        laying: { length: 305, height: 305, joint: 0.5 },
    }),
    ready('floors', 'vinyle damier', 'chequered vinyl', 'vinyl', 0xf0eee8, {
        finish: 'satin',
        laying: { length: 305, height: 305, joint: 0.5, otherColour: 0x2b2b2d },
    }),
    ready('floors', 'caoutchouc à pastilles', 'studded rubber', 'perforated metal', 0x3b3d40, { finish: 'matte' }),
    ready('floors', 'caoutchouc de gymnase', 'gym rubber', 'rubber', 0x2f3032),
    ready('floors', 'moquette bouclée', 'loop pile carpet', 'bouclé', 0x8e8a82),
    ready('floors', 'moquette à poil long', 'shag carpet', 'fur', 0xc9c0b0),
    ready('floors', 'plancher surélevé', 'raised access floor', 'vinyl', 0xb9bcbd, {
        laying: { length: 600, height: 600, joint: 2 },
    }),
    ready('floors', 'époxy grise', 'grey epoxy', 'epoxy', 0x8f9496),
    ready('floors', 'époxy blanche', 'white epoxy', 'epoxy', 0xecedea),
    ready('floors', 'époxy à flocons', 'flake epoxy', 'terrazzo', 0xa9a9a6, { finish: 'polished' }),
    ready('floors', 'platelage de cèdre', 'cedar decking', 'boards', 0xb47b4c, { finish: 'oiled' }),
    ready('floors', 'platelage traité', 'treated wood decking', 'boards', 0xa89a6e),
    ready('floors', "platelage d'ipé", 'ipe decking', 'boards', 0x6a4630, { finish: 'oiled' }),
    ready('floors', 'platelage gris vieilli', 'weathered decking', 'boards', 0x9b968c, { finish: 'weathered' }),
    ready('floors', 'tuile acoustique perforée', 'perforated acoustic tile', 'perforated metal', 0xf0efea, {
        finish: 'matte',
    }),
    ready('floors', 'panneau de laine de bois', 'wood wool panel', 'strand board', 0xd9cba6, {
        finish: 'matte',
        laying: { length: 1200, height: 600 },
    }),
    // Tiles.
    ready('tiles', 'terrazzo blanc', 'white terrazzo', 'terrazzo', 0xece9e2),
    ready('tiles', 'terrazzo noir', 'black terrazzo', 'terrazzo', 0x3a3a3b),
    ready('tiles', 'terrazzo vert', 'green terrazzo', 'terrazzo', 0x7f9a86),
    ready('tiles', 'céramique métro blanche', 'white subway tile', 'wall tile', 0xf6f5f1, { finish: 'glossy' }),
    ready('tiles', 'céramique métro noire', 'black subway tile', 'wall tile', 0x26272a, { finish: 'glossy' }),
    ready('tiles', 'céramique métro verte', 'green subway tile', 'wall tile', 0x2f5f4d, { finish: 'glossy' }),
    ready('tiles', 'céramique métro biseautée', 'bevelled subway tile', 'glazed brick', 0xf3f2ee, {
        finish: 'glossy',
        laying: { length: 152, height: 76, joint: 2 },
    }),
    ready('tiles', 'céramique blanche mate', 'matte white tile', 'square tile', 0xf0eee9, { finish: 'matte' }),
    ready('tiles', 'céramique noire mate', 'matte black tile', 'square tile', 0x2e2f31, { finish: 'matte' }),
    ready('tiles', 'céramique antidérapante', 'slip-resistant tile', 'square tile', 0x8f8d88, {
        finish: 'raw',
        laying: { length: 200, height: 200 },
    }),
    ready('tiles', 'céramique damier', 'chequered tile', 'square tile', 0xf1efea, {
        finish: 'glossy',
        laying: { otherColour: 0x26272a },
    }),
    ready('tiles', 'céramique grand format grise', 'large grey tile', 'large tile', 0x8e8d8a),
    ready('tiles', 'céramique grand format blanche', 'large white tile', 'large tile', 0xeeece7, {
        finish: 'polished',
    }),
    ready('tiles', 'céramique grès cérame', 'porcelain stoneware', 'concrete-look tile', 0xa39e95, {
        finish: 'matte',
        laying: { length: 600, height: 600 },
    }),
    ready('tiles', 'tomette hexagonale', 'hexagonal terracotta tile', 'terracotta tile', 0xa9553a, {
        laying: { height: 170, joint: 5, courses: 'hexagon' },
    }),
    ready('tiles', 'céramique hexagonale noire', 'black hexagon tile', 'hexagon tile', 0x2c2d30, { finish: 'matte' }),
    ready('tiles', 'petits carreaux verts', 'small green tile', 'small tile', 0x4f7f68, { finish: 'glossy' }),
    ready('tiles', 'petits carreaux bleus', 'small blue tile', 'small tile', 0x3f6f92, { finish: 'glossy' }),
    ready('tiles', 'mosaïque de piscine', 'pool mosaic', 'glass mosaic', 0x3fa3b8),
    ready('tiles', 'mosaïque dorée', 'gold mosaic', 'glass mosaic', 0xc9a24a),
    ready('tiles', 'mosaïque de marbre', 'marble mosaic', 'stone mosaic', 0xe6e3dc, {
        finish: 'polished',
        laying: { length: 25, height: 25, joint: 2, courses: 'aligned' },
    }),
    ready('tiles', 'mosaïque hexagonale noire', 'black hexagon mosaic', 'hexagon mosaic', 0x2a2b2d),
    ready('tiles', 'mosaïque ronde noire', 'black penny mosaic', 'penny mosaic', 0x2a2b2d),
    ready('tiles', 'zellige blanc', 'white zellige', 'handmade tile', 0xefebe1),
    ready('tiles', 'zellige vert', 'green zellige', 'handmade tile', 0x2f6b57),
    ready('tiles', 'zellige bleu', 'blue zellige', 'handmade tile', 0x2f5c86),
    // Glasses.
    ready('glass', 'verre clair', 'clear glass', 'glass', 0xa9cfd6),
    ready('glass', 'verre à faible émissivité', 'low-emissivity glass', 'glass', 0xb4cfc8),
    ready('glass', 'verre teinté gris', 'grey tinted glass', 'tinted glass', 0x3f454a),
    ready('glass', 'verre teinté bronze', 'bronze tinted glass', 'tinted glass', 0x5b4634),
    ready('glass', 'verre teinté vert', 'green tinted glass', 'tinted glass', 0x3f6353),
    ready('glass', 'verre teinté bleu', 'blue tinted glass', 'tinted glass', 0x355a78),
    ready('glass', 'verre teinté noir', 'black tinted glass', 'tinted glass', 0x1d1f22),
    ready('glass', 'verre coloré rouge', 'red coloured glass', 'tinted glass', 0xa32b2b),
    ready('glass', 'verre coloré jaune', 'yellow coloured glass', 'tinted glass', 0xe0b030),
    ready('glass', 'verre réfléchissant bleu', 'blue mirrored glass', 'mirrored glass', 0x6f9cc4),
    ready('glass', 'verre réfléchissant bronze', 'bronze mirrored glass', 'mirrored glass', 0xa8835a),
    ready('glass', 'verre réfléchissant doré', 'gold mirrored glass', 'mirrored glass', 0xd3ae5e),
    ready('glass', 'verre réfléchissant gris', 'grey mirrored glass', 'mirrored glass', 0x7e858b),
    ready('glass', 'miroir fumé', 'smoked mirror', 'mirror', 0x6b645e),
    ready('glass', 'verre tympan noir', 'black spandrel glass', 'lacquered glass', 0x25282b),
    ready('glass', 'verre laqué blanc', 'white lacquered glass', 'lacquered glass', 0xf4f5f3),
    ready('glass', 'verre laqué noir', 'black lacquered glass', 'lacquered glass', 0x1c1d1f),
    ready('glass', 'bloc de verre bleu', 'blue glass block', 'glass block', 0x8fbcd0),
    // Fabrics.
    ready('fabric', 'lin naturel', 'natural linen', 'linen', 0xcbbfa6),
    ready('fabric', 'coton blanc', 'white cotton', 'cotton', 0xf3f1eb),
    ready('fabric', 'velours vert', 'green velvet', 'velvet', 0x2f5d4a),
    ready('fabric', 'velours bleu', 'blue velvet', 'velvet', 0x2e4468),
    ready('fabric', 'velours bordeaux', 'burgundy velvet', 'velvet', 0x6b2430),
    ready('fabric', 'cuir noir', 'black leather', 'leather', 0x262423),
    ready('fabric', 'cuir cognac', 'cognac leather', 'leather', 0x9a5a2e),
    ready('fabric', 'cuir blanc', 'white leather', 'leather', 0xede9e0),
    ready('fabric', 'similicuir', 'faux leather', 'leather', 0x6e5a4a, { finish: 'satin' }),
    ready('fabric', 'feutre acoustique', 'acoustic felt', 'felt', 0x6f7579),
    ready('fabric', 'toile solaire', 'solar shade fabric', 'wire mesh', 0x5a5c5d, { finish: 'matte' }),
    ready('fabric', 'rideau opaque', 'blackout curtain', 'cotton', 0x4a4c52),
    // Insulations and membranes.
    ready('insulation', 'laine de roche', 'stone wool', 'wool', 0xb5a36e),
    ready('insulation', 'laine de verre', 'glass wool', 'wool', 0xe8b4bc),
    ready('insulation', 'cellulose', 'cellulose', 'wool', 0xa9a59b),
    ready('insulation', 'chanvre', 'hemp wool', 'wool', 0xb9a67e),
    ready('insulation', 'fibre de bois', 'wood fibre board', 'fibreboard', 0xa9814f),
    ready('insulation', 'botte de paille', 'straw bale', 'fur', 0xd3b366),
    ready('insulation', 'polystyrène extrudé', 'extruded polystyrene', 'foam', 0x8fb6d9),
    ready('insulation', 'polystyrène expansé', 'expanded polystyrene', 'foam', 0xf2f2ef),
    ready('insulation', 'polyisocyanurate', 'polyisocyanurate', 'foam', 0xe6d69a),
    ready('insulation', 'uréthane giclé', 'spray polyurethane', 'rock', 0xe6d79f),
    ready('insulation', 'liège isolant', 'insulating cork board', 'cork', 0x6b4a30),
    ready('insulation', 'verre cellulaire', 'cellular glass', 'rubber', 0x3b3d3f),
    ready('insulation', 'pare-vapeur', 'vapour barrier', 'acrylic', 0xcfe0e4),
    ready('insulation', 'pare-air', 'air barrier', 'plain', 0xe9ecee, { finish: 'satin' }),
    ready('insulation', 'membrane autocollante', 'self-adhered membrane', 'plain', 0x2f5f8f, { finish: 'satin' }),
    // The site.
    ready('site', 'pavé de granit', 'granite sett', 'paver', 0x8b8a88, {
        laying: { length: 100, height: 100, joint: 8 },
    }),
    ready('site', 'pavé rouge', 'red paver', 'paver', 0x9a5644),
    ready('site', 'pavé charbon', 'charcoal paver', 'paver', 0x4b4b4d),
    ready('site', 'pavé en bâtons rompus', 'herringbone paver', 'paver', 0xa3907c, {
        laying: { length: 200, height: 100, courses: 'herringbone' },
    }),
    ready('site', 'grande dalle de béton', 'large concrete paver', 'paver', 0xb9b5ad, {
        laying: { length: 600, height: 600, joint: 5, courses: 'aligned' },
    }),
    ready('site', 'bordure de béton', 'concrete kerb', 'precast concrete', 0xb3afa7, {
        laying: { length: 1000, height: 300, joint: 5 },
    }),
    ready('site', 'asphalte neuf', 'new asphalt', 'asphalt', 0x2b2c2e),
    ready('site', 'asphalte usé', 'worn asphalt', 'asphalt', 0x77777a),
    ready('site', 'pierre concassée', 'crushed stone', 'gravel', 0x9a958b),
    ready('site', 'gravier de rivière', 'river gravel', 'pebbles', 0xa79f92),
    ready('site', 'poussière de pierre', 'stone dust', 'sand', 0xa9a498),
    ready('site', 'gazon synthétique', 'artificial turf', 'grass', 0x4f8a3c),
    ready('site', 'prairie fleurie', 'wild meadow', 'living wall', 0x8a9650),
    ready('site', 'paillis de cèdre', 'cedar mulch', 'mulch', 0x9a6038),
    ready('site', 'paillis noir', 'black mulch', 'mulch', 0x2e2724),
    ready('site', 'terre végétale', 'topsoil', 'soil', 0x46362a),
    ready('site', 'argile', 'clay soil', 'soil', 0x96704f),
    ready('site', 'revêtement de jeu', 'playground rubber', 'rubber', 0xa5523c),
]

/** Every standard material: the looks, then what is made from them. */
export const library: readonly Standing[] = [
    ...Object.entries(catalogue).map(([english, { french, group, colour }]) =>
        ready(group, french, english, english as Look, colour),
    ),
    ...readyMade,
]

/** The families of the materials, in French then in English, in the order they are shown. */
export const groupNames: Record<Group, [string, string]> = {
    masonry: ['Briques et blocs', 'Bricks and blocks'],
    stone: ['Pierres', 'Stones'],
    concrete: ['Bétons, enduits et panneaux', 'Concretes, plasters and boards'],
    cladding: ['Parements', 'Sidings and panels'],
    roofs: ['Toits', 'Roofs'],
    metal: ['Métaux', 'Metals'],
    wood: ['Bois', 'Woods'],
    floors: ['Planchers et plafonds', 'Floors and ceilings'],
    tiles: ['Céramiques et mosaïques', 'Tiles and mosaics'],
    glass: ['Verres', 'Glasses'],
    fabric: ['Tissus et cuirs', 'Fabrics and leathers'],
    paint: ['Peintures et papiers', 'Paints and papers'],
    insulation: ['Isolants et membranes', 'Insulations and membranes'],
    site: ['Site', 'The site'],
}

const byName = new Map(
    library.flatMap((standing) => [standing.french, standing.english].map((name) => [name.toLowerCase(), standing])),
)

/**
 * The standard material of a name in either language, or undefined when there is none of that name.
 *
 * @param name - The name, with a straight apostrophe.
 */
export function standingOf(name: string): Standing | undefined {
    return byName.get(name.toLowerCase())
}
