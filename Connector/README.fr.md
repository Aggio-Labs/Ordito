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

## La connexion à GitHub

Le même serveur connecte la page d'accueil d'Ordito, car GitHub ne donne un
jeton qu'à celui qui a le secret de son application GitHub, et une page ne peut
pas le garder :

| Adresse | Quoi |
| --- | --- |
| `/github/connect` | Envoie la personne à GitHub, qui la ramène à `/github/callback`, puis à la page d'Ordito donnée par `from` |
| `/github/install` | Mène à la page de GitHub où les dépôts se choisissent |
| `/github/token` | Donne le jeton à la page d'Ordito, renouvelé quand il est fini |
| `/github/leave` | Met fin au jeton et l'oublie |

- **Le serveur ne garde rien.** Le jeton est dans des témoins du navigateur
  qu'aucune page ne peut lire ; la page ne l'a que pendant qu'elle est ouverte,
  et parle elle-même à GitHub : aucun projet ne passe par ce serveur.
- **Ordito ne voit que les dépôts choisis**, et ceux qu'il crée. Son application
  GitHub demande *Contents* et *Repository creation*, en lecture et écriture.

L'application GitHub appartient à Aggio Labs. Son adresse de retour est
`https://ordito-claude.aggiolabs.app/github/callback`, et son adresse de
configuration (*setup URL*) est `https://ordito.aggiolabs.app/`, aussi après un
changement des dépôts. Son nom et son *client id* sont `GITHUB_APP` et
`GITHUB_CLIENT_ID` dans `wrangler.jsonc` ; son secret est le secret
`ORDITO_APP_SECRET` du dépôt.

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
