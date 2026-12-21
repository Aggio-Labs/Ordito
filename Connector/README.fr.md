# Le connecteur de Claude

[English](README.md) | **Français**

Laisse Claude lire et modifier le projet ouvert dans Ordito, depuis sa propre
application, pendant que la vue 3D suit. C'est un serveur distant du
[Model Context Protocol](https://modelcontextprotocol.io) (MCP), sur Cloudflare
Workers, à `ordito-claude.aggiolabs.app`.

Pour connecter un projet, appuyez sur *Claude* dans Ordito, puis sur
*Connecter*, et suivez les étapes affichées : l'adresse s'ajoute une seule fois
aux connecteurs de Claude, et sert sur tous ses appareils.

## Comment ça marche

Chaque projet a une clé, 32 caractères au hasard faits par Ordito, et une pièce
à lui qui garde son texte :

| Adresse | Qui | Quoi |
| --- | --- | --- |
| `/<clé>/live` | Ordito | Un WebSocket : le texte va dans les deux sens quand il change |
| `/<clé>/mcp` | Claude | Les outils ci-dessous |

- **La clé est la seule serrure.** Quiconque a l'adresse d'un projet peut le
  lire et le modifier : elle ne se partage avec personne. *Déconnecter* efface
  le texte du connecteur, et l'adresse ne donne plus rien.
- **Rien n'est écrasé sans être vu.** Chaque changement dit de quelle version il
  part ; s'il part d'une version plus ancienne, il est refusé et reçoit le texte
  tel qu'il est.
- **Claude travaille même quand Ordito est fermé**, comme sur une tablette qui
  montre une application à la fois : la page trouve le changement en se
  rouvrant.
- **Un projet que personne n'a ouvert depuis 90 jours est supprimé** du
  connecteur. Il reste sur l'appareil et dans son fichier `.vbm`.

## Les outils

| Outil | Ce qu'il fait |
| --- | --- |
| `read_project` | Donne le texte, sa version et ses problèmes |
| `edit_project` | Change des parties du texte, toutes ou aucune |
| `replace_project` | Remplace tout le texte |
| `undo_last_change` | Reprend le dernier changement de Claude |
| `read_language_guide` | Donne la description du langage et un exemple |

Après chaque changement, la grammaire et la vérification de l'application
lisent le texte, et Claude reçoit les problèmes trouvés, pour les corriger.

## Le publier

`.github/workflows/connector.yml` le publie à chaque changement de `main`, avec
le secret `CLOUDFLARE_API_TOKEN` : un jeton de Cloudflare fait à partir du
modèle *Edit Cloudflare Workers*, pour le compte et le domaine `aggiolabs.app`.
La variable `CLOUDFLARE_ACCOUNT_ID` contient l'identifiant du compte.

`npm run connector:test` le démarre sur l'ordinateur et l'essaie, comme Ordito
et comme Claude.

Pour l'essayer avec l'application, sur cet ordinateur :

```sh
npx wrangler dev --config Connector/wrangler.jsonc --port 8799 \
    --var ORIGINS:http://localhost:5173
VITE_CONNECTOR=http://localhost:8799 npm run dev
```
