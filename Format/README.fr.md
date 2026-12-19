# Le format texte d'Ordito

[English](README.md) | **Français**

Le format natif d'Ordito : un dessin écrit en texte simple, un fichier par
élément, pour qu'une personne puisse le lire sans ouvrir le dessin, demander un
changement de vive voix, et comprendre dans Git ce que chaque changement a fait.

> [!NOTE]
> **Version 0.1, une ébauche.** Elle contient les grilles, les niveaux, les
> types de murs, de portes et de fenêtres, les murs avec leurs ouvertures, et
> les cotes. La suite est listée à la fin.

&nbsp;

## Les principes

- **L'intention, pas la géométrie.** Un mur, c'est « un mur de type M1 de A/1
  à D/1, sa face gauche sur la grille », pas les coordonnées de ses lignes.
  Ordito calcule la géométrie ; elle n'est jamais écrite dans les fichiers.
- **Des références, pas des coordonnées.** Un élément s'accroche aux lignes de
  grille, aux niveaux, aux types et aux autres éléments. Déplacer la grille B
  déplace tous les murs tracés dessus. Les coordonnées restent possibles, pour
  ce qui n'a pas de grille.
- **Un fichier par élément**, nommé d'après lui, dans un dossier qui dit ce
  qu'il est et à quel niveau. Deux personnes modifient deux murs sans conflit,
  et déplacer un mur à un autre niveau, c'est déplacer un fichier.
- **Une seule façon d'écrire chaque chose.** Les clés viennent dans un ordre
  fixe, une longueur garde l'unité avec laquelle elle a été écrite, et le YAML
  strict du format n'a ni ancres, ni alias, ni étiquettes. Un même changement
  donne toujours les mêmes lignes.
- **Vérifié avant chaque commit.** `npm run check:format` vérifie chaque
  fichier selon son schéma, et le projet dans son ensemble : noms, types,
  niveaux, lignes de grille, et ouvertures qui tiennent dans leur mur.

*Pourquoi : un dessin écrit ainsi peut être lu, modifié et révisé par une
personne ou une IA sans AutoCAD ni Ordito, et son historique dans Git se lit
comme le journal d'un projet.*

&nbsp;

## Un projet

```text
project.yaml              le projet : son nom, ses unités, son schéma IFC
grids.yaml                les lignes de grille
levels.yaml               les niveaux et leurs élévations
types/
    walls/M1.yaml         un type de mur : ses couches
    doors/P3.yaml         un type de porte : sa taille
    windows/F2.yaml       un type de fenêtre : sa taille et son allège
levels/
    rdc/                  un niveau, nommé comme dans levels.yaml
        walls/ext-south.yaml
        dimensions/overall-south.yaml
```

Une petite maison au complet se trouve dans
[Examples/SmallHouse](Examples/SmallHouse), et chaque clé dans
[Schema](Schema). Les clés et les noms de dossiers sont en anglais, comme
l'IFC et le code ; les noms, les matériaux et les identifiants sont libres.

&nbsp;

## Longueurs et points

- **Une longueur** porte son unité et reste telle qu'écrite : `1200mm`, `3.2m`,
  `120cm`, `3'-6"`, `36"`, `4 1/2"`. Un projet peut les mélanger ; `units`
  dans `project.yaml` dit seulement comment Ordito les affiche.
- **Un point** est une intersection de grille (`A/1`), une intersection
  décalée (`{ at: A/1, dx: 300mm, dy: -150mm }`), ou des coordonnées
  (`[1200mm, 3400mm]`). Une ligne de grille avec `x` va du nord au sud, une
  avec `y` d'est en ouest.
- **La gauche et la droite** se lisent depuis le début d'un mur, en regardant
  vers sa fin. Un bâtiment tracé dans le sens horaire a son extérieur à gauche
  de chaque mur.

&nbsp;

## Les fichiers

### Grilles et niveaux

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

Un type de mur liste ses couches de la face gauche à la face droite du mur.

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

Un type de porte donne `width` et `height` ; un type de fenêtre aussi son
allège habituelle, `sill`.

### Murs et ouvertures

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

- `justify` : la face posée sur l'axe, `left`, `center` ou `right`.
- `top` : le niveau jusqu'auquel le mur monte, ou `height` à la place.
- Une ouverture se place à `offset` le long de l'axe, mesuré depuis `from` (le
  début du mur s'il est omis) jusqu'à son centre ; un décalage négatif revient
  vers le début. Une fenêtre peut avoir sa propre allège, `sill`, une porte
  `flip: true`.
- Une ouverture s'écrit sur une ligne : l'ajouter, la déplacer ou l'enlever
  change une ligne.

### Cotes

```yaml
# levels/rdc/dimensions/openings-south.yaml
id: openings-south
class: dimension
between: [ext-west.left, P-101, F-104, ext-east.left]
line: { at: A/1, dy: -900mm }
```

`between` nomme ce qui est mesuré, dans l'ordre : une cote en chaîne s'il y en
a plus de deux. Un mur donne sa face (`.left`, `.right`, `.axis`) ou ses
extrémités (`.start`, `.end`), une ouverture son centre ou ses bords (`.start`,
`.end`), une ligne de grille `grid:A`. `line` est un point par lequel passe la
ligne de cote.

&nbsp;

## Un changement, de la voix à Git

À la demande « déplace la fenêtre F-104 du mur sud de 300 mm vers l'est », l'IA
trouve `levels/rdc/walls/ext-south.yaml`, change une ligne, lance la
vérification, et fait le commit :

```diff
   - { id: P-101, type: P4, offset: 6000mm }
-  - { id: F-104, type: F2, from: C/1, offset: 0mm }
+  - { id: F-104, type: F2, from: C/1, offset: -300mm }
```

Les règles pour quiconque modifie un projet, une personne ou une IA :

- **Une demande, un commit**, dont le message dit ce qui a changé dans les mots
  du dessin : « Mur sud : fenêtre F-104 déplacée de 300 mm vers l'est ».
- **Seulement ce qui est demandé.** Un changement ne réécrit jamais les lignes
  autour.
- **La vérification passe** avant le commit ; sinon, le changement n'est pas
  fait et la raison est donnée.

&nbsp;

## Vers l'IFC

| Format | IFC |
| --- | --- |
| `project.yaml` | `IfcProject`, `IfcSite`, `IfcBuilding` |
| `grids.yaml` | `IfcGrid`, `IfcGridAxis` |
| un niveau | `IfcBuildingStorey` |
| un type de mur | `IfcWallType`, `IfcMaterialLayerSet` |
| un mur | `IfcWall`, `IfcMaterialLayerSetUsage` |
| une ouverture | `IfcOpeningElement` remplie par `IfcDoor` ou `IfcWindow` |
| une cote | `IfcAnnotation` |

L'`id` de chaque élément donne son `Name` ; son `GlobalId` est calculé à partir
du projet et de l'`id`, pour rester le même d'un export à l'autre (renommer un
élément lui en donne un nouveau).

&nbsp;

## La suite

- Dalles, toits, pièces, escaliers, colonnes et poutres.
- Murs joints à leurs extrémités, et murs accrochés à la face d'un autre.
- Textes, étiquettes et dessin 2D libre (lignes, arcs, hachures) pour les
  détails.
- Vues et feuilles.
- Un formateur qui écrit chaque fichier de sa seule façon, pour que personne
  n'ait à le faire.
