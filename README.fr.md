<h1 align="center"><picture>
<source media="(prefers-color-scheme: dark)"
    srcset="https://github.com/Aggio-Labs/.github/raw/main/assets/brand/produits/ordito/svg/ordito_banniere_fr_sombre.svg">
<img src="https://github.com/Aggio-Labs/.github/raw/main/assets/brand/produits/ordito/svg/ordito_banniere_fr_clair.svg"
    alt="Ordito : dessin et BIM, avec Git et IA, par Aggio Labs" width="100%">
</picture></h1>

[English](README.md) | **Français**

Ordito est une application de dessin et de BIM gratuite et open source pour
les architectes et les constructeurs, d'Aggio Labs. Elle fonctionne dans un
navigateur web sur n'importe quel appareil (ordinateur, tablette, téléphone),
et plus tard comme application pour Mac et Windows. Un projet est gardé en
[texte simple](Language/README.fr.md), qu'une personne peut lire et modifier de
vive voix, ses versions gardées avec Git ; l'IFC, le format ouvert du BIM, est
lu et écrit pour le partager.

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

Ordito est publié à <https://ordito.aggiolabs.app> à chaque
changement de `main` : ouvrez-le sur n'importe quel appareil, et ajoutez-le à
l'écran d'accueil d'une tablette ou d'un téléphone pour l'utiliser comme une
application.

Chaque *pull request* ouverte s'essaie avant sa fusion à
<https://ordito-dev.aggiolabs.app>, qui en donne la liste ; un menu
dans le coin de chacune mène aux autres. Le site est publié de
nouveau quelques minutes après chaque changement ; les projets qui y sont
gardés sur l'appareil sont séparés de ceux du site principal. Le connecteur de
Claude n'a pas de version d'essai : les deux sites utilisent celui de `main`.

Pour le lancer sur un ordinateur, Ordito demande
[Node.js](https://nodejs.org) 22 ou plus récent.

```sh
npm install
npm run dev
```

Ouvrez ensuite l'adresse affichée. La page d'accueil reprend le dernier projet,
en crée un nouveau, ou en ouvre un gardé sur GitHub : *Connecter GitHub* ouvre
la session, et la personne y choisit les dépôts qu'Ordito peut voir. Un nouveau
projet reçoit son propre dépôt, va dans un dépôt existant, ou reste sur
l'appareil. *Enregistrer* écrit alors une version (un commit) dans le dépôt,
jamais par-dessus un changement fait ailleurs sans le demander.

*Versions* lit cet historique : il ouvre le projet sur une autre branche, et
toucher une version montre en couleur, sur le modèle, ce qu'elle a ajouté,
modifié et retiré, le reste demeurant pâle. Deux versions quelconques, deux
branches, ou le texte pas encore enregistré se comparent de la même façon ;
*Avant* et *Après* passent de l'une à l'autre, et la liste amène la caméra à
chaque changement. Les éléments sont comparés par ce qui est construit, et non
par la façon dont le texte est écrit. *Défaire ces changements* retire du texte
actuel ce qu'une version a fait et garde ce qui a été fait depuis, ou refuse
quand des changements plus récents en dépendent ; on peut aussi revenir à une
version entière. Les deux s'enregistrent comme une nouvelle version :
l'historique ne perd rien. *Nouvelle branche* en commence une à partir du projet
ouvert, pour essayer une idée ; *Abandonner cette branche* la supprime de
GitHub, une fois confirmé, et revient à la branche principale. Un lien ouvre le
graphe du dépôt dans [Trama](https://github.com/Aggio-Labs/Trama).

Dans un projet, la gauche contient son navigateur : ses étages, les genres
d'éléments de chacun, les éléments et les types. Un clic sur l'un d'eux le
marque dans la vue 3D, même derrière un mur, et montre ses données ; un double
clic, là ou dans la vue, en approche la caméra. L'onglet *Texte*, à côté,
contient le texte du projet en [Voice Building Modeling](Language/README.fr.md)
: chaque changement s'affiche en 3D, et les problèmes trouvés sont listés
dessous. *Mettre en forme*, que *Enregistrer* fait aussi, écrit chaque ligne
d'une seule façon et donne un guid IFC à chaque nouvel objet, et *Traduire*
écrit le projet dans l'autre langue. *Exemples* contient aussi une maison à
ossature de bois, détaillée de ses semelles à ses circuits électriques, la
Maison sur la cascade de Frank Lloyd Wright, avec son site, son mobilier, sa
structure de béton, ses tuyaux et ses câbles, en partie supposés, puis sept
bâtiments inventés : une maison de plain-pied, un triplex, des maisons en
rangée, une école, une tour à condos, une tour à bureaux en gros bois et un
bâtiment industriel ; la liste à côté coupe la maison à un étage, ou de haut en
bas pour montrer ses jonctions. *Ouvrir* prend un projet `.vbm` ou un modèle
IFC, *Enregistrer* télécharge le texte de celui gardé sur l'appareil, *Exporter*
donne le projet en modèle IFC pour un autre logiciel BIM, et *Claude* laisse
[Claude modifier le projet](Connector/README.fr.md) pendant que la vue 3D suit.
Sur la vue 3D, un doigt ou la souris tourne la caméra sur elle-même, deux doigts
ou le bouton droit la font glisser, un pincement ou la molette l'approche, et le
clavier la fait voler à travers tout. Les réglages sur la vue allument deux
manettes : un doigt sur la moitié gauche déplace alors la caméra et un doigt sur
la moitié droite la tourne, chacun à partir de l'endroit touché, de la
sensibilité voulue, et le pincement est coupé. *Coupe* ouvre autour de la caméra
une bulle, de la portée voulue, qui montre l'intérieur des murs qu'elle
traverse, couche par couche. Elle place aussi des plans de coupe et une boîte là
où l'on touche le modèle, déplacés par les poignées posées sur la vue : un plan
suit d'abord la surface touchée, puis se tourne en travers ou à plat. *Mesure*
donne la distance entre deux endroits touchés : un bout se pose sur le coin ou
l'arête à côté du doigt, se glisse pour être corrigé, et deux faces parallèles
se mesurent d'équerre. *Notes* laisse une remarque sur le modèle, une épingle à
l'endroit touché : c'est une ligne du texte du projet, gardée avec lui, ou elle
reste sur l'appareil pour un modèle IFC. *Visite* parcourt le modèle à pied, à
la hauteur des yeux voulue, avec les manettes ou avec le clavier et la souris,
et *Traverser* laisse passer à travers les murs là où il n'y a pas de porte ;
toucher un élément montre ses données et ses couches, que l'on peut cacher une à
une. *Matériaux* change l'aspect, la couleur, le fini et la pose d'un matériau,
ou en ajoute un parmi près de 500, sans écrire une ligne. *Visibilité* coche ce
qui est montré, par genre, étage, couche ou type, et le bouton rond de chaque
ligne la rend transparente ou la teinte. Elle montre aussi les grilles et les
niveaux, avec les noms que le texte leur donne, et choisit comment les modèles
sont dessinés : avec leurs matériaux, en simples couleurs, en lignes cachées, ou
en filaire, à travers les surfaces. Pour une tablette ou un téléphone sur le
même réseau, `npm run dev -- --host` donne une adresse à ouvrir sur l'appareil.

Le premier démarrage télécharge les outils qui construisent la grammaire en
WebAssembly (environ 110 Mo, une seule fois).

&nbsp;

## Les dossiers

| Dossier | Ce qu'il contient |
| --- | --- |
| `src` | Le code de l'application, en TypeScript |
| `public` | Les fichiers servis tels quels (les icônes) |
| `Language` | Voice Building Modeling : sa description, sa grammaire et ses exemples |
| `Connector` | Le connecteur qui laisse Claude modifier un projet ouvert dans Ordito, et la connexion à GitHub |
| `Conventions` | Les règles de ce dépôt |
| `.github` | Les workflows et les réglages des linters |

&nbsp;

## Crédits

| Quoi | Par | À quoi ça sert |
| --- | --- | --- |
| [That Open Engine](https://github.com/ThatOpen/engine_components) | That Open Company, MIT | La vue 3D et la conversion des modèles IFC en fragments |
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc) | That Open Company, MPL 2.0 | Lit les fichiers IFC, en WebAssembly |
| [three.js](https://threejs.org) | Les auteurs de three.js, MIT | Dessine la vue 3D dans le navigateur (WebGL) |
| [camera-controls](https://github.com/yomotsu/camera-controls) | Yomotsu, MIT | Amène la caméra à une vue, comme celle qui montre tout |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | Garrett Johnson, MIT | Trouve les murs et les planchers qui arrêtent et portent le visiteur |
| [Workbox](https://developer.chrome.com/docs/workbox), par [vite-plugin-pwa](https://vite-pwa-org.netlify.app) | Google, MIT; Anthony Fu et l'équipe Vite PWA, MIT | Garde l'application sur l'appareil, pour l'ouvrir sans réseau |
| [Vite](https://vite.dev) | Evan You et l'équipe de Vite, MIT | Construit l'application |
| [CodeMirror](https://codemirror.net) | Marijn Haverbeke et les auteurs de CodeMirror, MIT | L'éditeur du texte d'un projet |
| [Tree-sitter](https://tree-sitter.github.io) | Max Brunsfeld et les auteurs de Tree-sitter, MIT | Fait l'analyseur de Voice Building Modeling à partir de sa grammaire, l'essaie, et lit le texte dans le navigateur (web-tree-sitter) |
| [Model Context Protocol](https://modelcontextprotocol.io) et [Zod](https://zod.dev) | Anthropic et les contributeurs de MCP, MIT; Colin McDonnell, MIT | Donnent à Claude les outils du connecteur, et vérifient ce qu'il envoie |
| [Cloudflare Workers](https://workers.cloudflare.com), avec Wrangler | Cloudflare, MIT ou Apache 2.0 pour Wrangler | Fait tourner le connecteur et le site d'essai ; Wrangler le publie et l'essaie |
| [GitHub](https://docs.github.com/fr/rest) | GitHub | Connecte la personne, et garde les projets et leurs versions dans les dépôts choisis |
| [undici](https://undici.nodejs.org) | L'équipe de Node.js, MIT | Ouvre le projet comme une page, dans les essais du connecteur |
| [TypeScript](https://www.typescriptlang.org) | Microsoft, Apache 2.0 | Le langage de l'application |
| [WebGL](https://developer.mozilla.org/docs/Web/API/WebGL_API) et [WebAssembly](https://webassembly.org) | Le navigateur | Dessinent la vue 3D et font tourner web-ifc |

Ordito n'est affilié à aucune de ces entreprises ni à aucun de ces projets ;
leurs noms et leurs marques appartiennent à leurs propriétaires.

&nbsp;

## Licence

Ordito est un logiciel libre sous la
[GNU General Public License v3](LICENSE).
