<h1 align="center"><picture>
<source media="(prefers-color-scheme: dark)"
    srcset="https://github.com/Aggio-Labs/.github/raw/main/assets/brand/bannieres/complet/transparent/svg/aggio-labs_banniere-open-source_fr_blanc.svg">
<img src="https://github.com/Aggio-Labs/.github/raw/main/assets/brand/bannieres/complet/transparent/svg/aggio-labs_banniere-open-source_fr_bleu.svg"
    alt="Aggio Labs : Des outils pour un monde en mouvement. Open source :
    ensemble, on repousse les frontières." width="100%">
</picture>
Ordito</h1>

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

## Les dossiers

| Dossier | Ce qu'il contient |
| --- | --- |
| `Conventions` | Les règles de ce dépôt |
| `.github` | Les workflows et les réglages des linters |

&nbsp;

## Licence

Ordito est un logiciel libre sous la
[GNU General Public License v3](LICENSE). Il est construit sur
[That Open Engine](https://github.com/ThatOpen/engine_components) (MIT),
[web-ifc](https://github.com/ThatOpen/engine_web-ifc) (MPL 2.0) et
[three.js](https://threejs.org) (MIT).
