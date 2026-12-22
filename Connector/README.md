# The Connector of Claude

**English** | [Français](README.fr.md)

Lets Claude read and change the project open in Ordito, from its own
application, while the 3D view follows. It is a remote server of the
[Model Context Protocol](https://modelcontextprotocol.io) (MCP), on Cloudflare
Workers, at `ordito-claude.aggiolabs.app`.

To connect a project, press *Claude* in Ordito, then *Connect*, and follow the
steps shown: the address is added once to the connectors of Claude, and serves
on all its devices.

## How It Works

Each project has a key, 32 characters of chance made by Ordito, and a room of
its own that keeps its text:

| Address | Who | What |
| --- | --- | --- |
| `/<key>/live` | Ordito | A WebSocket: the text goes both ways as it changes |
| `/<key>/mcp` | Claude | The tools below |

- **The key is the only lock.** Whoever has the address of a project can read
  and change it: it is shared with nobody. *Disconnect* deletes the text from
  the connector, and the address no longer gives anything.
- **Nothing is written over unseen.** Each change says the version it was made
  from; one made from an older version is refused and gets the text as it is.
- **Claude works while Ordito is closed**, as on a tablet that shows one
  application at a time: the page finds the change on opening again.
- **A project nobody opened for 90 days is deleted** from the connector. It
  stays on the device and in its `.vbm` file.

## The Tools

| Tool | What it does |
| --- | --- |
| `read_project` | Gives the text, its version and its problems |
| `edit_project` | Changes parts of the text, all of them or none |
| `replace_project` | Replaces the whole text |
| `undo_last_change` | Takes back the last change of Claude |
| `read_language_guide` | Gives the description of the language and an example |

After each change, the grammar and the check of the application read the text,
and Claude gets the problems found, to correct them.

## The Sign-In with GitHub

The same server signs in the home page of Ordito, since GitHub gives a token
only to who holds the secret of its GitHub App, which a page cannot keep:

| Address | What |
| --- | --- |
| `/github/connect` | Sends the person to GitHub, which brings them back to `/github/callback`, then to the page of Ordito given by `from` |
| `/github/install` | Leads to the page of GitHub where the repositories are chosen |
| `/github/token` | Gives the token to the page of Ordito, renewed when it is over |
| `/github/leave` | Ends the token and forgets it |

- **The server keeps nothing.** The token is in cookies of the browser that no
  page can read; the page holds it only while it is open, and speaks to GitHub
  itself: no project goes through this server.
- **Ordito sees only the repositories chosen**, and those it makes. Its GitHub
  App asks for *Contents* and *Repository creation*, to read and write.

The GitHub App belongs to Aggio Labs. Its address of return is
`https://ordito-claude.aggiolabs.app/github/callback`, and its setup URL is
`https://ordito.aggiolabs.app/`, also after a change of the repositories. Its
name and its client id are `GITHUB_APP` and `GITHUB_CLIENT_ID` in
`wrangler.jsonc`; its secret is the secret `ORDITO_APP_SECRET` of the
repository.

## Publish It

`.github/workflows/connector.yml` publishes it at each change of `main`, with
the secret `CLOUDFLARE_API_TOKEN`: a token of Cloudflare made from the template
*Edit Cloudflare Workers*, for the account and the domain `aggiolabs.app`. The
variable `CLOUDFLARE_ACCOUNT_ID` holds the id of the account.

`npm run connector:test` starts it on the computer and tries it, as Ordito and
as Claude.

To try it with the application, on this computer:

```sh
npx wrangler dev --config Connector/wrangler.jsonc --port 8799 \
    --var ORIGINS:http://localhost:5173
VITE_CONNECTOR=http://localhost:8799 npm run dev
```
