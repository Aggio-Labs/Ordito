# Voice Building Modeling

[English](README.md) | **Français**

Le langage d'Ordito : un bâtiment écrit en phrases simples, en français ou en
anglais, qu'on peut lire à voix haute, dicter, et suivre ligne par ligne dans
Git. Ses fichiers portent l'extension `.vbm`.

```text
type fenêtre F1 (Fenêtre du salon)
    géométrie: 1500 x 1200, allège 900
    propriétés: extérieure, transmission thermique 1.22 W/m²K

au rdc
    mur sud en M1, de A/1 à B/1, face extérieure sur l'axe, jusqu'au toit
        fenêtre F-101 en F1, centrée à 5750
```

> [!NOTE]
> **Version 0.1, une ébauche.** Elle décrit le projet, les grilles, les niveaux,
> les matériaux, les types, les murs avec leurs ouvertures, les toits à deux
> versants, les dalles, les vitrages, les escaliers, le mobilier, le site, les
> jonctions, et les tuyaux, conduits et câbles. La grammaire est dans
> [Grammar](Grammar), et dix projets, dans les deux langues, dans
> [Examples](Examples) : une petite maison, une maison à ossature de bois
> détaillée de ses semelles à ses circuits électriques, la Maison sur la
> cascade de Frank Lloyd Wright, et sept bâtiments inventés, de la maison de
> plain-pied à l'usine. Ordito lit le texte, le vérifie, l'affiche en
> 3D à mesure qu'il est écrit, le met en forme et le traduit (`src/Language`),
> et l'exporte en IFC (`src/Ifc`).

&nbsp;

## Les principes

- **La lecture d'abord.** Une ligne se lit comme une phrase : « mur sud en M1,
  de A/1 à B/1 ». Quand un choix rend le texte plus simple à lire ou à dicter,
  il passe avant ce qui serait plus simple à programmer.
- **L'intention, pas la géométrie.** On écrit qu'un mur va de A/1 à B/1 ;
  Ordito en calcule la géométrie, qui n'est jamais écrite.
- **Des références, pas des coordonnées.** Un objet s'accroche aux grilles,
  aux niveaux, aux types et aux autres objets. Déplacer la grille B déplace
  tous les murs tracés dessus.
- **Deux langues, un seul projet.** Les mots du langage existent en français
  et en anglais ; les identifiants, les nombres et les guid sont les mêmes dans
  les deux. Un projet se traduit ligne pour ligne.
- **Aucune typographie propre à une langue.** Ni guillemets, ni espace avant
  les deux-points, ni séparateur de milliers : le même fichier s'écrit pareil
  sur un clavier français ou anglais.
- **Une seule façon d'écrire chaque chose.** Le formateur remet chaque ligne
  dans sa forme, pour qu'un même changement donne toujours le même diff.
- **Tout ce que l'IFC demande, sans encombrer la lecture.** Les guid sont en
  bout de ligne, en pâle, et la classe IFC se déduit du genre de l'objet.

*Pourquoi : un projet doit pouvoir être relu, dicté et modifié par une personne
ou par une IA sans ouvrir de logiciel, et son historique dans Git doit se lire
comme le journal du chantier.*

&nbsp;

## Un fichier

Un projet tient dans un fichier `.vbm`, écrit en UTF-8. Ses parties viennent
toujours dans cet ordre :

1. le projet, son bâtiment et son site ;
2. les grilles ;
3. les niveaux ;
4. les matériaux ;
5. les types ;
6. un bloc par niveau, avec ce qui y est posé.

La première ligne dit la langue du fichier : `en français` ou `in English`.
Tous les mots du langage d'un fichier sont dans cette langue.

&nbsp;

## L'écriture

### Les lignes et l'indentation

- **Une ligne, une chose.** Un objet, une couche ou une liste de propriétés.
- **L'indentation dit ce qui appartient à quoi** : 4 espaces par niveau,
  jamais de tabulation. Une porte indentée sous un mur est dans ce mur.
- **Une ligne trop longue continue** sur la suivante, indentée de 8 espaces
  de plus : avec 4, elle aurait l'air d'une ligne qui lui appartient. On la coupe
  après une virgule ou après `et`, là où on le veut.
- **Une virgule sépare les parties d'une ligne.** Dans une liste, le dernier
  élément vient après `et` (`and`) : `sud, est, nord et ouest`.

### Les textes libres

Tout texte écrit par une personne va **entre parenthèses** : un nom, une
description, un matériau.

```text
19 revêtement (Clin de bois, fini teint, posé à l'horizontale)
```

À l'intérieur, les virgules, les deux-points, les points-virgules et les `#`
sont du texte, et Ordito les ignore. Une parenthèse ouverte dans le texte doit
être fermée : `(Fenêtre (côté rue))`.

*Pourquoi : on décrit souvent avec des virgules ; elles ne doivent jamais se
mélanger avec celles du langage.*

### Les nombres

- Sans séparateur de milliers, avec un point décimal : `10000`, `0.28`.
- **Les longueurs sont en millimètres**, sauf si une unité est écrite après le
  nombre : `3.2 m`, `120 cm`.
- Un nombre peut être négatif : `-2920`, sous le niveau 0.
- Une pente s'écrit en hauteur sur longueur : `6/12`.
- Les propriétés gardent leur unité habituelle : `45 min`, `0.28 W/m²K`.
  `W/m²K` s'écrit sans parenthèses, pour ne pas les confondre avec un texte.

### Les identifiants

Un identifiant nomme une chose pour qu'on y fasse référence : `M1`, `P-101`,
`sud`, `rdc`, `A`. Il est fait de lettres, de chiffres, de `-` et de `_`, et
**ne se traduit pas** : le mur `sud` s'appelle `sud` aussi en anglais.

- Une intersection de grilles s'écrit `A/1`.
- Chaque identifiant est unique dans son genre : il n'y a qu'un type `M1`,
  qu'un niveau `rdc`, qu'un objet `P-101`.

### Le guid

Le guid est l'identifiant IFC d'un objet : 22 caractères, gardés d'un export à
l'autre. Il suit un **point-virgule** à la fin de la ligne de l'objet :

```text
        porte P-101 en P1, centrée à 1957; 1AyKucnkDErx6mjPMX20Gi
```

- **Il est écrit** sur ce qu'on désigne et suit dans le temps : le projet, le
  bâtiment, les niveaux, et tout ce qui y est posé, avec les ouvertures et les
  trémies.
- **Il est calculé** pour le reste : un type à partir du guid du projet et de
  son identifiant, un versant de toit à partir du guid du toit, un montant
  à partir du guid du mur et de sa place dans ce mur. Il reste le même tant qu'on
  ne renomme pas le type ou qu'on ne déplace pas le montant. C'est un UUID de
  version 5, dont l'espace de noms est le guid de ce à quoi la chose appartient.
- **Un objet sans guid en reçoit un** du formateur, tiré au hasard, quand le
  projet est enregistré ou exporté pour la première fois. Personne n'a à le
  taper ni à le dicter. Une ligne copiée avec son guid en reçoit un autre : la
  première des deux le garde.
- L'éditeur l'affiche en pâle, comme un commentaire.

### Les commentaires

Tout ce qui suit `#`, hors des parenthèses, est un commentaire jusqu'à la fin
de la ligne. Ordito l'ignore et le garde à sa place.

```text
    # Porte arrière à confirmer avec le client.
```

### Le formateur

*Mettre en forme*, au-dessus du texte, écrit chaque ligne d'une seule façon ;
*Enregistrer* et *Exporter* le font aussi, pour qu'un changement ne montre dans
Git que les lignes qu'il touche. Il règle :

- l'indentation, les espaces, et une ligne vide avant chaque partie du projet ;
- les longueurs : `0900`, `900.0` et `900 mm` deviennent `900` ;
- les mots : une apostrophe typographique devient droite, et un mot s'accorde
  avec ce dont il parle (`porte …, centrée à`, `mur extérieur`, `à etage`) ;
  en anglais, `centered` devient `centred` ;
- les guid qui manquent.

Il garde les commentaires, les textes entre parenthèses, l'ordre des lignes et
les endroits où une longue ligne est coupée. Une ligne qu'Ordito ne peut pas
lire garde ses mots jusqu'à ce qu'on la corrige.

`npm run vbm:format -- <fichiers>` fait la même chose sur un ordinateur, et
`npm run language:test` l'essaie sur les exemples.

&nbsp;

## Le projet

```text
projet (Petite maison), en français; 3r13O7VsPB2wPI1xLFT5qY
    bâtiment (Maison); 2SkQU6Ii9BLBxOjmyMgmDz
```

La ligne `projet` donne le nom du projet et la langue du fichier. Le bâtiment
est indenté dessous.

## Le site

Le site dit où est le projet, et le climat qu'il y fait. Il vient sous le projet,
après le bâtiment ; rien n'y est obligatoire, sauf son milieu.

```text
projet (Triplex montréalais), en français; 2PM5FXyiRjrIUaselvJ$5I
    bâtiment (Triplex); 2JT95VNLd7mEg7_H6qK0BZ
    site (Rue de triplex, ruelle à l'arrière), en ville
        adresse (4827, rue de l'Ourdissoir),
                ville (Montréal), région (Québec), pays (Canada)
        position: latitude 45.525, longitude -73.58, élévation 48 m
        orientation: vrai nord à 57 degrés vers l'est
        climat (Montréal-Trudeau, 1991 à 2020)
            températures: moyenne 7.1 °C, janvier -9.2 °C, juillet 21.6 °C
            précipitations: 1052 mm par an, neige 214 cm par an
            vents: 15 km/h, surtout du sud-ouest
        données de calcul (Code national du bâtiment 2020, tableau C-2, Montréal)
            chauffage: -23 °C, 4200 degrés-jours
            climatisation: 30 °C, bulbe humide 23 °C
            charges: neige 2.6 kPa, pluie 0.4 kPa, vent 0.44 kPa
```

- **Le milieu** est `en ville`, `en banlieue`, `en campagne`, `en forêt`,
  `en montagne`, `au bord de l'eau`, `dans le désert` ou
  `dans un parc industriel`.
- **`adresse`** peut être suivie de `ville`, `région`, `code postal` et `pays`,
  dans cet ordre.
- **`position:`** donne la latitude et la longitude en degrés, négatives au sud
  et à l'ouest, puis l'élévation du niveau 0 au-dessus de la mer.
- **`orientation:`** dit de combien de degrés le vrai nord s'écarte du nord du plan,
  celui des grilles : `vers l'est` est dans le sens des aiguilles d'une montre.
- **`climat`** nomme entre parenthèses la station et les années des moyennes.
  `températures:` prend `moyenne` et n'importe quels mois ; `vents:` donne leur
  vitesse moyenne et le côté d'où ils viennent le plus souvent.
- **`données de calcul`** nomme le code du bâtiment d'où elles viennent.
  `chauffage:` et `climatisation:` donnent les températures extérieures de
  calcul ; `charges:`, la neige au sol, la pluie qu'elle retient et la pression
  du vent.

*Pourquoi : un même mur ne convient pas à Québec et au désert. Écrits dans le
projet, le lieu et le climat servent à la personne comme à l'IA qui le dessine.*

## Les grilles

```text
grilles
    A à x 0
    B à x 10000
    1 à y 0
    2 à y 8000
```

Une grille à `x` va du sud au nord ; une grille à `y` va d'ouest en est.

## Les niveaux

```text
niveaux
    rdc (Rez-de-chaussée) à 0; 3VZv2EmjnEF8lkX3QKXKNG
    toit (Toit) à 2700; 1Ine0fA2r7qBZZxXK1zA4u
```

Chaque niveau a un identifiant, un nom entre parenthèses et une élévation.

&nbsp;

## Les matériaux

```text
matériaux
    gres (Grès de Pottsville, posé en lits inégaux) aspect pierre, couleur beige
    clin (Clin de cèdre) aspect clin, couleur cèdre
    brique (Brique d'argile) aspect brique
    carreau (Carreaux) aspect céramique 600 x 600, joint 3 gris, couleur ivoire
```

Un matériau a un nom, une description, un aspect et une couleur. Il est écrit
une fois, puis nommé partout : dans une couche (`en gres`, à la fin de la
ligne), sur la ligne `matériau:` d'un type, ou directement sur un objet du site.

L'aspect nomme un des [matériaux de base](Materials.fr.md), près de 500 : il
donne la texture, le relief et les vraies dimensions des morceaux. `brique` est
la brique modulaire, 194 x 57 mm à joints de 9.5 mm, posée en panneresse. Sans
couleur, un matériau prend celle, habituelle, de son aspect.

| Famille | Par exemple |
| --- | --- |
| Briques et blocs | `brique`, `brique charbon`, `brique romaine`, `bloc de béton` |
| Pierres | `pierre`, `granit gris`, `marbre de Carrare`, `quartz blanc`, `ardoise` |
| Bétons et enduits | `béton`, `béton brut`, `béton poli`, `béton de comptoir`, `crépi` |
| Parements | `clin`, `clin de cèdre`, `claire-voie`, `bardeau`, `panneau de façade` |
| Toits | `bardeau d'asphalte`, `joint debout`, `membrane de toit` |
| Métaux | `métal`, `acier inoxydable brossé`, `laiton poli`, `acier corten` |
| Bois | `bois`, `chêne blanc`, `noyer`, `contreplaqué`, `bois lamellé` |
| Planchers | `parquet`, `bâtons rompus`, `linoléum`, `moquette`, `planches` |
| Céramiques | `céramique`, `faïence`, `petite céramique`, `mosaïque ronde`, `zellige` |
| Verres | `verre`, `verre extra-clair`, `verre teinté`, `verre réfléchissant` |
| Tissus | `tissu`, `lin`, `velours`, `tissu écossais`, `cuir` |
| Isolants | `laine`, `mousse`, `cellulose`, `polyisocyanurate` |
| Site | `pavé`, `asphalte`, `gravier`, `herbe`, `eau` |

### Le fini

Un fini peut suivre l'aspect, après une virgule. Il change le lustre, la force
du grain et le relief, pas la couleur nommée.

```text
matériaux
    porte (Porte de chêne) aspect chêne blanc, verni
    armoire (Armoires) aspect érable, peint, couleur sauge
    comptoir (Comptoir) aspect béton de comptoir, poli
```

`brut`, `mat`, `satiné`, `lustré`, `poli`, `huilé`, `teint`, `verni`, `peint`,
`laqué`, `vieilli`.

### Un motif propre au projet

Après l'aspect, un matériau peut dire comment il est posé. Ce qu'il ne dit pas
reste comme son aspect le veut d'habitude.

```text
matériaux
    clin-large (Clin large, debout) aspect clin 200, vertical, couleur marine
    longue (Brique) aspect brique 295 x 57, joint 10 gris foncé, joints au tiers
    plancher (Noyer) aspect bois 900 x 150, en bâtons rompus, couleur noyer
    dalles (Panneaux de béton) aspect béton 1500 x 1500, joint 12, joints alignés
```

| Écrit | Ce que ça dit |
| --- | --- |
| `600 x 300` | la longueur d'un morceau par la hauteur d'un rang |
| `200` | la hauteur d'un rang seule ; un morceau carré reste carré |
| `joint 3` | la largeur des joints ; une couleur peut suivre |
| `joints alignés` | les joints sont l'un au-dessus de l'autre |
| `joints décalés` | chaque rang avance d'un demi-morceau sur celui du dessous |
| `joints au tiers` | chaque rang avance d'un tiers de morceau |
| `joints au hasard` | les joints tombent n'importe où |
| `en bâtons rompus` | les morceaux sont d'équerre l'un avec l'autre |
| `en chevrons` | les morceaux, coupés à 45°, se rejoignent en pointe |
| `en panier` | des carrés de morceaux, en travers l'un de l'autre |
| `en hexagones` | des morceaux à six côtés, de la largeur du rang |
| `en pastilles` | des morceaux ronds |
| `en écailles` | des morceaux arrondis qui se couvrent |
| `damier noir` | un morceau sur deux prend cette couleur |
| `vertical`, `horizontal` | le sens des rangs ; nord-sud ou est-ouest au sol |

Tout aspect se pose ainsi, même celui qui n'a pas de morceaux, comme `béton` ou
`bois`. Sur une terrasse ou un plancher à solives, les morceaux vont en travers
des solives ; sur un toit, les rangs sont de niveau et les joints debout
descendent la pente.

### Les couleurs

Une couleur se dit par son nom, suivi de `clair` ou de `foncé` au besoin ; six
chiffres et lettres, `A9CFD6`, donnent une teinte exacte.

`blanc`, `ivoire`, `crème`, `beige`, `sable`, `taupe`, `gris`, `charbon`,
`anthracite`, `noir`, `brun`, `ocre`, `rouge`, `bourgogne`, `cherokee`,
`terracotta`, `orange`, `jaune`, `or`, `olive`, `vert`, `sauge`, `turquoise`,
`bleu`, `marine`, `violet`, `rose`, `cèdre`, `épinette`, `pin`, `pruche`,
`chêne`, `érable`, `bouleau`, `frêne`, `cerisier`, `noyer`, `teck`, `ipé`,
`argile`, `calcaire`, `grès`, `ardoise`, `acier`, `galvanisé`, `aluminium`,
`cuivre`, `laiton`, `bronze`, `perle`, `écru`, `graphite`, `argent`, `ciel`,
`cobalt`, `pétrole`, `émeraude`, `menthe`, `kaki`, `moutarde`, `corail`,
`saumon`, `pêche`, `lavande`, `prune`, `rouille`, `chocolat`, `hêtre`, `mélèze`,
`acajou`, `wengé`.

&nbsp;

## Les types

Une définition de type commence toujours par `type`, puis le genre de l'objet,
son identifiant et son nom. Ses lignes viennent dans cet ordre : la forme
(`couches` ou `géométrie:`), puis `propriétés:`.

### Un type de mur

```text
type mur M1 (Mur extérieur 2x6)
    couches, de l'extérieur vers l'intérieur
        19 revêtement (Clin de bois, fini teint, posé à l'horizontale)
        11 support (Panneau OSB)
        140 structure (Montants 2x6), montants 38 aux 400
            entre les montants, isolation (Laine minérale)
        13 finition (Gypse)
    propriétés: extérieur, porteur, résistance au feu 45 min,
            transmission thermique 0.28 W/m²K
```

Une couche se lit « 19 mm de revêtement », suivie de sa description :
l'épaisseur, le rôle, puis le matériau entre parenthèses. Les rôles sont
`revêtement`, `support`, `structure`, `isolation`, `membrane` et `finition`.
L'épaisseur du mur est la somme de ses couches.

Une couche peut avoir des montants : `montants 38 aux 400` donne leur
épaisseur et leur espacement, d'axe en axe. La ligne indentée dessous,
`entre les montants`, dit ce qui remplit l'espace entre eux ; elle n'ajoute rien
à l'épaisseur du mur. Ordito dessine les montants, les lisses, la sablière
double, et les pièces autour des ouvertures.

`fourrures 64 aux 400` pose plutôt des lattes côte à côte, sans lisse ni linteau.
L'air entre elles reste vide.

### Un type de porte ou de fenêtre

```text
type fenêtre F1 (Fenêtre du salon)
    géométrie: 1500 x 1200, allège 900
    propriétés: extérieure, transmission thermique 1.22 W/m²K
```

- `géométrie:` donne la largeur puis la hauteur, et pour une fenêtre son
  allège, la hauteur de son appui au-dessus du niveau.
- Une porte s'écrit de la même façon, sans allège.
- `embrasure 19` ferme les bords du trou avec des planches de 19 mm, sur toute
  l'épaisseur du mur.
- `linteau 235` donne la hauteur du linteau au-dessus de l'ouverture, dans un
  mur à montants. Sans lui, le linteau est dessiné de l'épaisseur d'un montant.
- `montants doublés` met deux montants de chaque côté de l'ouverture : celui qui
  la touche porte le linteau, l'autre monte jusqu'à la sablière.
- `coulissante` fait glisser les panneaux d'une porte au lieu de les faire
  tourner. `divisée en 2 x 1` en donne le nombre : de deux, le second glisse
  devant le premier ; de trois, celui du milieu ; de quatre, les deux du milieu
  s'écartent. Un panneau seul, comme la porte d'un ascenseur, entre dans le mur,
  vers son début.
- `seuil 30` pose sous une porte un seuil d'aluminium de 30 mm de haut, sur toute
  l'épaisseur du mur.

### Un type de toit et un type de dalle

Leurs couches se lisent `de haut en bas`. La structure d'un toit peut être faite
de fermes ou de chevrons, et celle d'une dalle de solives, avec ce qui remplit
l'espace entre eux :

```text
type toit TR (Toit sur fermes)
    couches, de haut en bas
        11 support (Panneau OSB)
        300 structure (Fermes), fermes 38 aux 600
    géométrie: talon 350

type dalle PB (Plancher sur solives)
    couches, de haut en bas
        16 support (Contreplaqué)
        235 structure (Solives 2x10), solives 38 aux 400
            entre les solives, isolation (Laine minérale)
        19 structure (Fourrures 1x3), fourrures 64 aux 600

type dalle TE (Terrasse de cèdre)
    couches, de haut en bas
        32 revêtement (Planches de cèdre)
        184 structure (Solives 2x8), solives 38 aux 400, solive de rive 76

type toit TC (Versant à chevrons)
    couches, de haut en bas
        6 revêtement (Bardeaux d'asphalte)
        16 support (Contreplaqué)
        286 structure (Chevrons 2x12), chevrons 38 aux 600
            entre les chevrons, isolation (Cellulose soufflée)
```

`talon` est la hauteur des fermes à la face des murs : il laisse la place de
l'isolant au-dessus d'eux. Les fermes portent un toit à deux versants ; les
chevrons, un versant.

`solive de rive 76` ferme une dalle au bout de ses solives, par une pièce de
76 mm (deux de 38 mm) ; une solive longe aussi chacun de ses autres côtés. Elle
va dans une terrasse ou un balcon ; dans un plancher, une `lisse` le long des
murs en tient lieu.

### Les autres types

Une dalle, un vitrage, un parapet, un poteau, une poutre, un escalier et un
meuble ont aussi un type, écrit de la même façon. Une dalle a des couches, lues
`de haut en bas` ; les autres ont une ligne `géométrie:` et une ligne
`matériau:`, qui nomme un ou deux matériaux du projet.

```text
type vitrage VS (Vitrage à bandes horizontales)
    géométrie: module 1300 x 480, cadre 45
    matériau: acier et vitre

type meuble TC (Tabouret à trois pieds)
    géométrie: forme tabouret, 420 x 420 x 440
    matériau: noyer et laine-rouge
```

| Type | Ce que dit `géométrie:` | `matériau:` |
| --- | --- | --- |
| `porte`, `fenêtre` | largeur x hauteur, `allège`, `linteau`, `montants doublés`, `embrasure`, `divisée en 2 x 4`, `cadre`, et pour une porte `coulissante`, `seuil` | le cadre, puis le verre |
| `vitrage` | `module` : le plus grand carreau, `cadre` | le cadre, puis le verre |
| `dalle` | `épaisseur` s'il n'y a pas de couches, `bord arrondi` | la dalle |
| `parapet` | épaisseur x hauteur, `bord arrondi` | le parapet |
| `poteau` | largeur x profondeur, ou `rond` et son diamètre | le poteau |
| `poutre` | largeur x hauteur | la poutre |
| `escalier` | `largeur` et `épaisseur` des marches, `suspendu`, `limons` ou `limons crantés`, `garde-corps 920` | les marches, puis les limons ou les tiges |
| `semelle`, `lisse` | largeur x hauteur | la pièce |
| `solin` | sa saillie x hauteur, `épaisseur` | la tôle |
| `ancrage` | diamètre x longueur | le boulon |
| `tuyau`, `câble` | `rond` et son diamètre | le tuyau, le câble |
| `conduit` | `rond` et son diamètre, ou largeur x hauteur | le conduit |
| `appareil` | `forme`, puis largeur x profondeur x hauteur | l'appareil, puis sa seconde partie |
| `bordure` | largeur x hauteur | la bordure |
| `marquage` | `largeur` pour une ligne ; longueur x largeur pour des traits | la peinture |
| `meuble` | `forme`, puis largeur x profondeur x hauteur | le meuble, puis ses coussins, son dessus ou son abat-jour |

On dit la forme d'un meuble, et Ordito en dessine les pièces : `table`,
`bureau`, `chaise`, `tabouret`, `fauteuil`, `banquette`, `lit`, `étagère`,
`armoire`, `comptoir`, `lampe`, `tapis`, `baignoire`, `toilette`, `lavabo`, ou
simplement `boîte`, `cylindre` et `sphère`.

La rue a ses formes aussi, pour un appareil ou un meuble : `lampadaire`,
`borne d'incendie`, `regard`, `puisard`, `poteau électrique`, `panneau`,
`panneau d'arrêt`, `panneau réservé`, `panneau d'interdiction`,
`grille d'arbre`, `banc` et `support à vélos`. La hauteur d'un regard ou d'un
puisard est sa profondeur : son `base` est son fond.

### La géométrie et les propriétés

Les deux lignes restent séparées parce qu'elles ne jouent pas le même rôle :

- **`géométrie:` donne la forme.** La changer déplace ou redessine l'objet.
  À l'export, elle devient les attributs de l'objet IFC (`OverallWidth`,
  `OverallHeight`).
- **`propriétés:` renseigne sans rien déplacer.** À l'export, elle va dans
  les jeux de propriétés normalisés (`Pset_WallCommon`, `Pset_DoorCommon`,
  `Pset_WindowCommon`).

Un diff montre ainsi d'un coup d'œil si un changement touche le dessin ou
seulement l'information.

Les propriétés s'écrivent en mots de tous les jours, séparées par des virgules.
Une propriété vraie ou fausse s'écrit par son seul nom ; celle qui a une valeur
la donne après son nom.

| Propriété | IFC |
| --- | --- |
| `extérieur`, `extérieure` | `IsExternal` vrai |
| `intérieur`, `intérieure` | `IsExternal` faux |
| `porteur`, `porteuse` | `LoadBearing` vrai |
| `résistance au feu 45 min` | `FireRating` |
| `transmission thermique 0.28 W/m²K` | `ThermalTransmittance` |

Le masculin et le féminin sont acceptés tous les deux, pour qu'on dise
« fenêtre extérieure » et « mur extérieur » comme on parle.

&nbsp;

## Ce qui est posé

Un bloc `au` réunit ce qui est posé sur un niveau.

```text
au rdc
    mur sud en M1, de A/1 à B/1, face extérieure sur l'axe, jusqu'au toit
        porte P-101 en P1, centrée à 1957
        fenêtre F-101 en F1, centrée à 5750
```

### Un mur

`mur`, son identifiant, `en` et son type, puis :

- **son tracé** : `de A/1 à B/1`, d'un point à un autre ;
- **sa position sur le tracé** : `face extérieure sur l'axe`,
  `face intérieure sur l'axe`, `centré sur l'axe`, ou `structure sur l'axe` quand
  la face extérieure de sa structure suit le tracé ;
- **son haut** : `jusqu'au toit`, le niveau où il s'arrête, ou une hauteur,
  `hauteur 2400`, ou `sous V-1 et V-2`, les versants jusqu'auxquels il monte.

Le côté extérieur d'un mur est à sa droite, en regardant de son début vers sa
fin. Une maison tracée dans le sens inverse des aiguilles d'une montre, comme
l'exemple (sud, est, nord, ouest), a donc son extérieur dehors.

### Une porte ou une fenêtre

Elle est indentée sous son mur : `porte` ou `fenêtre`, son identifiant, `en`
et son type, puis `centrée à` et la distance du début du mur jusqu'à son
centre, le long du tracé. Une fenêtre peut donner sa propre allège
(`allège 1000`), et une porte ou une fenêtre son propre linteau
(`linteau 286`), quand ils diffèrent de ceux de son type ; l'allège vient en
premier. `montants doublés`, à la suite, double les montants de cette ouverture
seulement.

### Un toit

```text
au toit
    toit T1 à deux versants sur sud, est, nord et ouest, faîte de A à B
        géométrie: pente 6/12, débord 450, épaisseur 200
        propriétés: extérieur, transmission thermique 0.16 W/m²K
```

- `à deux versants` donne sa forme ; `sur` nomme les murs qui le portent ;
  `faîte de A à B` donne la direction du faîte, au milieu des murs.
- `géométrie:` donne la pente, le débord (mesuré à l'horizontale depuis la
  face extérieure des murs) et l'épaisseur.
- `toit T1 en TR à deux versants…` lui donne un type, dont les couches et les
  fermes sont alors dessinées ; sans type, c'est un plein de son épaisseur.
- `, pignons en MR` à la fin de la ligne ferme ses deux bouts avec des murs d'un
  type.

### Un versant

Un toit qui n'a pas deux versants pareils s'écrit versant par versant : un
appentis, un toit asymétrique, une noue.

```text
au rdc
    versant V-1 en TC, contour A/1, C/1, C/2 et A/2,
            pente 4/12 vers le sud, pied à 2600
    versant V-2 en TC, contour A/2, C/2, C/3 et A/3,
            pente 9/12 vers le nord, pied à 2017
        trémie T-1, contour B/3 décalé 2000 sud, B/3 décalé 1000 est 2000 sud,
                B/3 décalé 1000 est 1000 sud et B/3 décalé 1000 sud
    mur est en M1, de C/1 à C/3, structure sur l'axe, sous V-1 et V-2
```

- `contour` donne ses points vus en plan ; une `trémie` indentée dessous le perce.
- `pente 4/12 vers le sud` donne sa pente et le côté vers lequel l'eau descend :
  `vers le nord`, `vers le sud`, `vers l'est` ou `vers l'ouest`. Les chevrons
  descendent du même côté.
- `pied à 2600` est la hauteur de son dessous au point le plus bas de son
  contour, mesurée depuis son niveau.
- Son type est un type de toit, à chevrons ou plein. Ses épaisseurs se mesurent
  d'équerre avec la pente.

Un mur `sous` des versants est coupé en biais sous eux, et change de pente là où
ils se rencontrent. Sa structure s'arrête sous les chevrons, avec deux sablières
qui suivent la pente ; ce qui la couvre dehors monte jusqu'au support du toit,
pour que l'isolant du mur rejoigne celui du toit. Si le versant dépasse le mur,
tout s'arrête dessous.

Un mur peut aussi se poser sur des versants : `base sur V-3 et V-4`, après son
haut. Son bas suit alors le dessus de leur couverture, comme le pignon d'un étage
au-dessus d'un toit bas : `mur P-1 en MC, de A/3 à A/1, sous V-1, base sur V-3`.

### Un point décalé

Un point est une intersection de grilles, et au besoin la distance qui l'en
sépare : `A/1 décalé 1200 est 600 nord`. Ce qui monte, un tuyau, un conduit ou
un câble, ajoute une hauteur au-dessus du niveau :
`A/1 décalé 1200 est 2400 haut`. Une liste de points, comme un contour,
finit par `et`, et peut continuer sur la ligne suivante après une virgule.

### Les autres objets

Tous s'écrivent de la même façon : le genre, l'identifiant, `en` et le type (ou
le matériau), puis leurs parties, séparées par des virgules.

```text
au premier
    dalle D-1 en DE, contour A/1, B/1, B/2 et A/2
        trémie T-1, contour A/1 décalé 900 est 900 nord,
                A/1 décalé 1900 est 900 nord et A/1 décalé 1900 est 3900 nord
    vitrage V-1 en VS, le long de A/1, B/1 et B/2, jusqu'au toit, base 900
    escalier E-1 en ES, de A/1 à A/2, jusqu'au toit, 15 marches, garde-corps à gauche
    meuble T-1 en TC, à A/1 décalé 1200 est 600 nord, tourné 90
```

| Genre | `en` | Ses parties |
| --- | --- | --- |
| `dalle` | type | `contour`, `dessus à` ; une `trémie` indentée dessous la perce |
| `vitrage` | type | `le long de`, position sur le tracé, haut, `base` |
| `parapet` | type | `le long de`, position sur le tracé, `base` |
| `poteau` | type | `à`, haut, `base`, `tourné` |
| `poutre` | type | `de … à …`, `dessus à` |
| `escalier` | type | `de … à …` en montant, haut, `15 marches`, `base`, `garde-corps`, `main courante` |
| `meuble` | type | `à`, `tourné`, `base` |
| `massif` | matériau | `contour`, haut, `base` : une cheminée, une pile, un muret |

- `haut` s'écrit comme pour un mur : `jusqu'au toit` ou `hauteur 2400`.
- `base` est la hauteur du bas de l'objet au-dessus de son niveau, 0 quand elle
  n'est pas écrite ; un mur l'accepte aussi, après son haut.
- `dessus à` est la hauteur du dessus de l'objet, mesurée depuis son niveau.
- `tourné` est un angle en degrés, dans le sens inverse des aiguilles d'une
  montre. Un meuble qui n'est pas tourné regarde le sud.
- Une dalle à solives ou à fourrures dit leur sens, d'une grille vers une
  autre : `solives de 1 à 3`, `fourrures de A à E`.
- Un escalier va de son pied au bord du plancher où il arrive. Ses marches
  comptent toutes les hauteurs : sur `limons`, la dernière est ce plancher.
  `largeur` est la largeur libre des marches ; les `limons` sont de chaque côté,
  les `limons crantés` en dessous, et leur nombre est l'épaisseur de la planche.
- `garde-corps à gauche`, `à droite` ou `des deux côtés` ferme les côtés ouverts
  d'un escalier, vus en montant ; `main courante` ne pose qu'une lisse, le long
  d'un mur. Le type en donne la hauteur au-dessus du nez des marches, et le
  matériau si ce n'est pas le second : `garde-corps 920 en acier`.

### Les jonctions et les réseaux

Ce qui joint deux parties d'un bâtiment, et ce qui amène l'eau, l'air et le
courant, se pose le long d'un tracé :

```text
au rdc
    semelle SE-1 en SE, le long de A/1, E/1 et E/3, centrée sur l'axe, base -2840
    lisse LA-1 en LA, le long de A/1 et E/1, face extérieure sur l'axe, base -290
    ancrage BA-1 en BA, le long de A/1 et E/1, base -500, aux 1700
    solin SO-1 en SL, le long de A/1 et E/1, base 2100
    tuyau EF-1 en EF, le long de A/1 décalé 300 est,
            A/1 décalé 300 est 2400 haut et B/1 décalé 2400 haut
    appareil PR-1 en PD, à A/1 décalé 600 est, base 300
```

| Genre | Ses parties | Ce que c'est |
| --- | --- | --- |
| `semelle` | `le long de`, position sur le tracé, `base` | sous un mur de fondation |
| `lisse` | `le long de`, position sur le tracé, `base` | une lisse d'assise, une solive de rive, une bordure de toit, une poutre composée |
| `solin` | `le long de`, `base` | une tôle en L : une aile monte sur le tracé, l'autre sort à sa droite |
| `ancrage` | `le long de`, `aux`, `base` | des boulons debout sur le tracé, d'un bout à l'autre |
| `tuyau`, `conduit`, `câble` | `le long de`, `base` | une pièce droite d'un point au suivant |
| `appareil` | `à`, `tourné`, `base` | une prise, un interrupteur, un luminaire, un panneau, un chauffe-eau, une borne d'incendie |
| `bordure` | `le long de`, position sur le tracé, `dessus à` ou `base` | une bordure de béton entre un trottoir et une chaussée |
| `marquage` | `le long de`, `aux`, `base` | de la peinture au sol : une ligne, ou des traits à un pas donné |

### Le site

```text
au rdc
    terrain T1 en sol, contour A/1, D/1, D/5 et A/5
        courbe à -3000, par A/2, B/2 et D/3
        courbe à 0, par A/4 et D/4
    plan d'eau E1 en eau, contour A/1, D/1, D/3 et A/3, dessus à -2900
    chute d'eau CH1 en eau, le long de B/3, B/2 et B/1, hauteur 6 m, dessus à -2900
    rocher R1 en roc, à C/2, 2500 x 1800 x 1200, tourné 20
    arbre A1, conifère, à C/4, hauteur 18 m
    boisé B1, feuillu, contour A/4, D/4, D/5 et A/5, hauteur 15 m, 40 arbres
```

- **Un terrain** se décrit par ses courbes de niveau, comme sur un plan de
  site ; Ordito calcule la surface entre elles. Deux courbes proches font une
  falaise.
- **Un plan d'eau** est une surface à niveau : le terrain qui la dépasse en
  dessine les rives.
- **Le sol est creusé** sous les dalles, les versants et les bordures posés
  dessus : le gazon s'arrête net au bord d'un trottoir. Son dessin descend
  jusque sous le regard le plus profond.
- **Une chute d'eau** tombe à droite de son tracé.
- **Un rocher, un arbre et un boisé** se posent d'eux-mêmes sur le terrain. Un
  boisé plante ses arbres au hasard dans son contour, toujours aux mêmes
  places, loin des dalles, des massifs et de l'eau. Un arbre est `feuillu`,
  `conifère` ou `arbuste` ; `en` et un matériau donnent la couleur des feuilles.

Une rue se décrit avec les mêmes mots. Un `marquage` sans `aux` est une ligne le
long du tracé ; avec `aux`, c'est un trait à chaque pas, dont le type donne la
longueur le long du tracé, puis la largeur en travers :

```text
type bordure BO (Bordure de béton)
    géométrie: 150 x 450
    matériau: beton

type marquage CA (Lignes des cases de stationnement)
    géométrie: 100 x 5500
    matériau: peinture

type appareil BI (Borne d'incendie)
    géométrie: forme borne d'incendie, 400 x 400 x 900
    matériau: rouge et blanc

au rdc
    bordure BO-1 en BO, le long de A/1 et D/1, centrée sur l'axe, dessus à -20
    marquage CA-1 en CA, le long de A/2 et D/2, base -170, aux 2600
    appareil BI-1 en BI, à B/1 décalé 900 nord, base -20
```

Un arbre ne pousse pas dans un pavage : une `trémie` ouvre la dalle, une autre
dalle de terre remplit la fosse, et une `grille d'arbre` la couvre.

### Les notes

```text
au rdc
    note N-1 (Allège à confirmer), à A/1 décalé 5750 est 900 haut
```

Une note est une remarque laissée à un endroit du bâtiment : son identifiant, son
texte entre parenthèses, puis `à` et un point, avec sa hauteur au-dessus du niveau
au besoin. Elle n'est pas construite, et n'est pas exportée en IFC. *Notes*,
au-dessus de la vue 3D, écrit la ligne de l'endroit touché.

*Pourquoi : un commentaire après `#` parle d'une ligne du texte ; une note parle
d'un endroit du bâtiment, donc elle s'y montre et suit les grilles.*

&nbsp;

## Un changement, de la voix à Git

À la demande « déplace la fenêtre F-101 de 300 mm vers l'est », une personne ou
une IA change une ligne :

```diff
-        fenêtre F-101 en F1, centrée à 5750; 28xOADLVnBTv0As74UPxbm
+        fenêtre F-101 en F1, centrée à 6050; 28xOADLVnBTv0As74UPxbm
```

- **Une demande, un commit**, dont le message dit ce qui a changé dans les mots
  du dessin : « Mur sud : fenêtre F-101 déplacée de 300 mm vers l'est ».
- **Seulement ce qui est demandé** : les lignes autour restent telles quelles.
- **Ordito ne trouve aucun problème** dans le texte avant le commit ; sinon, le
  changement n'est pas fait et la raison est donnée.

&nbsp;

## La classe IFC

Elle se déduit du genre de l'objet et n'est pas écrite. Pour en imposer une
autre, on l'ajoute à la fin de la ligne, avant le guid :

```text
    mur vitrine en M3, de A/1 à B/1, jusqu'au toit, classe IFC IfcCurtainWall
```

| Genre | Objet IFC | Type IFC |
| --- | --- | --- |
| `projet` | `IfcProject` | |
| `site` | `IfcSite`, `IfcPostalAddress` | |
| `bâtiment` | `IfcBuilding` | |
| `grilles` | `IfcGrid`, `IfcGridAxis` | |
| un niveau | `IfcBuildingStorey` | |
| `mur` | `IfcWall`, `IfcMaterialLayerSetUsage` | `IfcWallType`, `IfcMaterialLayerSet` |
| `porte` | `IfcDoor` dans un `IfcOpeningElement` | `IfcDoorType` |
| `fenêtre` | `IfcWindow` dans un `IfcOpeningElement` | `IfcWindowType` |
| `toit` | `IfcRoof`, une `IfcSlab` par versant | `IfcRoofType` |
| `versant` | `IfcSlab`, type prédéfini `ROOF` | `IfcSlabType` |
| `dalle` | `IfcSlab` | `IfcSlabType` |
| `vitrage` | `IfcCurtainWall` | `IfcCurtainWallType` |
| `parapet` | `IfcRailing` | `IfcRailingType` |
| `poteau` | `IfcColumn` | `IfcColumnType` |
| `poutre` | `IfcBeam` | `IfcBeamType` |
| `escalier` | `IfcStair` | `IfcStairType` |
| `meuble` | `IfcFurniture` | `IfcFurnitureType` |
| `massif` | `IfcBuildingElementProxy` | |
| `semelle` | `IfcFooting` | `IfcFootingType` |
| `lisse` | `IfcMember` | `IfcMemberType` |
| `solin` | `IfcCovering` | `IfcCoveringType` |
| `ancrage` | `IfcMechanicalFastener` | `IfcMechanicalFastenerType` |
| `tuyau` | `IfcPipeSegment` | `IfcPipeSegmentType` |
| `conduit` | `IfcDuctSegment` | `IfcDuctSegmentType` |
| `câble` | `IfcCableSegment` | `IfcCableSegmentType` |
| `appareil` | `IfcDistributionElement` | `IfcDistributionElementType` |
| `lampadaire` | `IfcLightFixture` | `IfcLightFixtureType` |
| `borne d'incendie` | `IfcFireSuppressionTerminal`, `FIREHYDRANT` | `IfcFireSuppressionTerminalType` |
| `regard`, `puisard` | `IfcDistributionChamberElement`, `MANHOLE` ou `SUMP` | `IfcDistributionChamberElementType` |
| `panneau`, `poteau électrique`, `grille d'arbre` | `IfcBuildingElementProxy` | `IfcBuildingElementProxyType` |
| `bordure`, `marquage` | `IfcBuildingElementProxy` | `IfcBuildingElementProxyType` |
| `terrain` | `IfcGeographicElement` | |
| `plan d'eau`, `chute d'eau` | `IfcGeographicElement` | |
| `rocher`, `arbre`, `boisé` | `IfcGeographicElement` | |

Une classe qu'Ordito ne sait pas écrire est signalée avec les problèmes du
texte ; une porte et une fenêtre ne peuvent que s'échanger la leur.

### L'export

*Exporter* écrit le projet en IFC4, en millimètres, avec ses couleurs.

- **Un mur ou une dalle sans montants** est un seul solide, ses couches à côté
  (`IfcMaterialLayerSetUsage`), avec ses ouvertures : le mur qu'un autre logiciel
  lit comme le sien.
- **Un mur ou une dalle avec des montants, des solives ou des fourrures** est fait
  de ses pièces (`IfcRelAggregates`) : chaque couche est une
  `IfcBuildingElementPart`, chaque montant, lisse et fourrure un `IfcMember`,
  chaque linteau et solive une `IfcBeam`. Un versant s'écrit comme une dalle, avec
  ses chevrons en `IfcMember`. Les fermes d'un toit sont des
  `IfcElementAssembly`, faites de leurs membrures.
- **Le reste** a la forme dessinée dans la vue, et un poteau ou une poutre son
  solide.
- **Le site** (terrain, eau, rochers, arbres) est dans l'`IfcSite`, pas dans un
  niveau.
- **Le lieu** donne la latitude, la longitude, l'élévation et l'adresse de
  l'`IfcSite`, et le vrai nord du modèle (`TrueNorth`). Les températures de
  calcul et les vents vont dans `Pset_OutsideDesignCriteria`, sur le bâtiment ;
  le reste du climat, dans l'ensemble `Ordito` du site.
- **Les propriétés** vont dans l'ensemble standard de la classe
  (`Pset_WallCommon`) ; celle que cet ensemble n'a pas va dans un ensemble nommé
  `Ordito`.

&nbsp;

## Les deux langues

Chaque mot du langage a son jumeau. Ce qui n'est pas un mot du langage ne
change pas : les identifiants, les nombres, les unités et les guid.

| Français | English |
| --- | --- |
| `projet`, `en français` | `project`, `in English` |
| `bâtiment` | `building` |
| `site (...), en ville`, `adresse` | `site (...), in the city`, `address` |
| `vrai nord à 57 degrés vers l'est` | `true north at 57 degrees to the east` |
| `climat`, `températures:`, `précipitations:`, `vents:` | `climate`, `temperatures:`, `precipitation:`, `winds:` |
| `données de calcul`, `chauffage:`, `climatisation:`, `charges:` | `design data`, `heating:`, `cooling:`, `loads:` |
| `grilles`, `A à x 0` | `grids`, `A at x 0` |
| `niveaux`, `rdc (...) à 0` | `levels`, `rdc (...) at 0` |
| `type mur`, `type porte`, `type fenêtre` | `type wall`, `type door`, `type window` |
| `couches, de l'extérieur vers l'intérieur` | `layers, from the outside in` |
| `revêtement`, `support`, `structure` | `cladding`, `sheathing`, `structure` |
| `isolation`, `membrane`, `finition` | `insulation`, `membrane`, `finish` |
| `montants 38 aux 400` | `studs 38 every 400` |
| `entre les montants` | `between the studs` |
| `solives`, `entre les solives` | `joists`, `between the joists` |
| `solive de rive` | `rim joist` |
| `fermes`, `fourrures` | `trusses`, `furring` |
| `chevrons`, `entre les chevrons` | `rafters`, `between the rafters` |
| `talon`, `embrasure`, `limons` | `heel`, `lining`, `stringers` |
| `limons crantés`, `garde-corps`, `main courante` | `cut stringers`, `guard`, `handrail` |
| `à gauche`, `à droite`, `des deux côtés` | `on the left`, `on the right`, `on both sides` |
| `solives de 1 à 3` | `joists from 1 to 3` |
| `structure sur l'axe` | `structure on the axis` |
| `pignons en` | `gables of` |
| `semelle`, `lisse`, `solin` | `footing`, `plate`, `flashing` |
| `ancrage`, `aux` | `anchor`, `every` |
| `tuyau`, `conduit`, `câble`, `appareil` | `pipe`, `duct`, `cable`, `device` |
| `bordure`, `marquage` | `curb`, `marking` |
| `lampadaire`, `borne d'incendie` | `street light`, `fire hydrant` |
| `regard`, `puisard`, `poteau électrique` | `manhole`, `catch basin`, `utility pole` |
| `panneau`, `panneau d'arrêt` | `sign`, `stop sign` |
| `panneau réservé`, `panneau d'interdiction` | `reserved parking sign`, `no parking sign` |
| `grille d'arbre`, `banc`, `support à vélos` | `tree grate`, `park bench`, `bike rack` |
| `géométrie:`, `allège`, `linteau` | `geometry:`, `sill`, `lintel` |
| `montants doublés` | `doubled studs` |
| `coulissante`, `seuil` | `sliding`, `threshold` |
| `propriétés:` | `properties:` |
| `extérieur`, `intérieur`, `porteur` | `exterior`, `interior`, `load-bearing` |
| `résistance au feu` | `fire rating` |
| `transmission thermique` | `thermal transmittance` |
| `au rdc` | `on rdc` |
| `mur sud en M1` | `wall sud of M1` |
| `de A/1 à B/1` | `from A/1 to B/1` |
| `face extérieure sur l'axe` | `exterior face on the axis` |
| `face intérieure sur l'axe` | `interior face on the axis` |
| `centré sur l'axe` | `centred on the axis` |
| `jusqu'au toit`, `hauteur` | `up to toit`, `height` |
| `porte`, `fenêtre`, `centrée à` | `door`, `window`, `centred at` |
| `toit T1 à deux versants sur` | `roof T1 with two slopes over` |
| `versant`, `pied à` | `slope`, `foot at` |
| `pente 4/12 vers le nord` | `pitch 4/12 down to the north` |
| `sous V-1 et V-2` | `under V-1 and V-2` |
| `base sur V-3` | `base on V-3` |
| `faîte de A à B` | `ridge from A to B` |
| `pente`, `débord`, `épaisseur` | `pitch`, `overhang`, `thickness` |
| `et` | `and` |
| `matériaux`, `aspect`, `couleur` | `materials`, `look`, `colour` |
| `matériau:`, `clair`, `foncé` | `material:`, `light`, `dark` |
| `couches, de haut en bas` | `layers, from the top down` |
| `décalé 1200 est 600 nord` | `offset 1200 east 600 north` |
| `ouest`, `sud`, `haut` | `west`, `south`, `up` |
| `dalle`, `trémie`, `vitrage` | `slab`, `void`, `glazing` |
| `parapet`, `poteau`, `poutre` | `parapet`, `column`, `beam` |
| `escalier`, `meuble`, `massif` | `stair`, `furniture`, `mass` |
| `terrain`, `courbe à`, `par` | `terrain`, `contour at`, `through` |
| `plan d'eau`, `chute d'eau`, `rocher` | `water`, `waterfall`, `rock` |
| `arbre`, `boisé`, `arbres` | `tree`, `woods`, `trees` |
| `feuillu`, `conifère`, `arbuste` | `broadleaf`, `conifer`, `shrub` |
| `contour`, `le long de`, `à` | `outline`, `along`, `at` |
| `base`, `dessus à`, `tourné`, `marches` | `base`, `top at`, `turned`, `steps` |
| `bord arrondi`, `rond`, `largeur` | `rounded edge`, `round`, `width` |
| `divisée en`, `module`, `cadre` | `divided in`, `module`, `frame` |
| `suspendu`, `forme` | `hanging`, `shape` |
| `note` | `note` |
| `classe IFC` | `IFC class` |

*Traduire*, au-dessus du texte, écrit le projet dans l'autre langue : Ordito
connaît le jumeau de chaque mot (`src/Language/Words.ts`), et les guid restent,
donc c'est toujours le même projet. Les commentaires et les textes entre
parenthèses se traduisent à la main ou par l'IA ; les deux fichiers de
[Examples](Examples) sont le même projet, ligne pour ligne.

&nbsp;

## La coloration

L'éditeur colore chaque catégorie de mots, pour qu'une ligne se lise comme une
phrase et que ce qui compte ressorte.

| Catégorie | Exemples | Rendu |
| --- | --- | --- |
| Genre | `mur`, `porte`, `type`, `au` | noir, gras |
| Nom d'un objet | `sud`, `P-101`, `M1` dans `type mur M1` | bleu |
| Référence | `M1`, `A/1`, `toit` dans une ligne de mur | sarcelle |
| Valeur | `1957`, `6/12`, `0.28 W/m²K` | vert |
| Texte libre | `(Porte d'entrée)` | brun |
| Mot de liaison | `en`, `de`, `à`, `centrée à`, `sur l'axe` | gris |
| Commentaire | `# Porte arrière à confirmer` | gris, italique |
| Guid, classe IFC | `; 1AyKucnkDErx6mjPMX20Gi` | très pâle, italique |

La grammaire donne ces catégories à l'éditeur sous les noms `@kind`, `@name`,
`@reference`, `@value`, `@text`, `@link`, `@comment` et `@ifc`, dans
[highlights.scm](Grammar/queries/highlights.scm).

&nbsp;

## Questions ouvertes

Ces points seront fixés avec la grammaire, avant la version 1 :

- **La version du langage** dans la première ligne du projet, pour que chaque
  changement du langage ait son script de migration.
- **Les unités impériales** (`3'-6"`, `36"`).
- **Un projet en plusieurs fichiers**, un par niveau par exemple, quand il
  devient long.
- **Les courbes** : un mur, un parapet ou un vitrage arrondi, un escalier
  tournant.
- **La forme des objets faits sur mesure** : un meuble, un rocher ou un plafond
  à gradins que les formes du langage ne rendent pas.
- **Les autres pièces d'une charpente** : étriers, entremises, croix de
  Saint-André, gouttières.
- **Les circuits** : quel disjoncteur alimente quel appareil, et quel appareil
  sanitaire un tuyau dessert.
- **La répétition** : huit poutres au même écart, écrites en une ligne.
- La suite des objets : pièces, plafonds, murs joints entre eux, et les détails
  2D.
- **Les cotes**, qui nomment ce qu'elles mesurent (la face d'un mur, le centre
  d'une porte, une grille) et bougent avec.
