# Ordito

[English](README.md) | **Français**

Ordito est une application de dessin et de BIM gratuite et open source pour
les architectes et les constructeurs, d'Aggio Labs. Elle fonctionne dans un
navigateur web sur n'importe quel appareil (ordinateur, tablette, téléphone),
et plus tard comme application pour Mac et Windows. Son format natif est l'IFC,
le format ouvert du BIM, et les versions d'un modèle sont gardées avec Git.

*Ordito* est le mot italien pour la chaîne d'un tissu : les fils tendus en
premier, qui portent tout le reste. [Trama](https://github.com/Aggio-Labs/Trama),
sa trame, montre l'historique d'un projet.

> [!WARNING]
> **Ordito ne fait que commencer.** La première étape est une visionneuse de
> chantier : ouvrir un modèle IFC sur n'importe quel appareil, en faire le tour,
> le couper, le mesurer et l'annoter. Le dessin en 2D et en 3D, avec l'IA, vient
> ensuite.

&nbsp;

## Le cheminement

1. **Visionneuse de chantier** : ouvrir un modèle IFC, orbiter, couper,
   mesurer, annoter.
2. **Versions avec Git** : historique, branches, et différence entre deux
   versions montrée sur le modèle.
3. **Édition 2D avec l'IA** : murs, ouvertures et cotes, demandés en mots
   simples et traduits en changements du modèle.
4. **3D paramétrique**, avec des plans et des coupes tirés du modèle.
5. **Import DXF et DWG**.

&nbsp;

## L'essayer

Ordito demande [Node.js](https://nodejs.org) 22 ou plus récent.

```sh
npm install
npm run dev
```

Ouvrez ensuite l'adresse affichée et choisissez un fichier IFC. Pour une
tablette ou un téléphone sur le même réseau, `npm run dev -- --host` donne une
adresse à ouvrir sur l'appareil.

&nbsp;

## Les dossiers

| Dossier | Ce qu'il contient |
| --- | --- |
| `src` | Le code de l'application, en TypeScript |
| `public` | Les fichiers servis tels quels (les icônes) |
| `Conventions` | Les règles de ce dépôt |
| `.github` | Les workflows et les réglages des linters |

&nbsp;

## Licence

Ordito est un logiciel libre sous la
[GNU General Public License v3](LICENSE). Il est construit sur
[That Open Engine](https://github.com/ThatOpen/engine_components) (MIT),
[web-ifc](https://github.com/ThatOpen/engine_web-ifc) (MPL 2.0) et
[three.js](https://threejs.org) (MIT).
