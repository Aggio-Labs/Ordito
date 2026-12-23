<h1 align="center"><picture>
<source media="(prefers-color-scheme: dark)"
    srcset="https://github.com/Aggio-Labs/.github/raw/main/assets/brand/produits/ordito/svg/ordito_banniere_en_sombre.svg">
<img src="https://github.com/Aggio-Labs/.github/raw/main/assets/brand/produits/ordito/svg/ordito_banniere_en_clair.svg"
    alt="Ordito: drawing and BIM, with Git and AI, by Aggio Labs" width="100%">
</picture></h1>

**English** | [Français](README.fr.md)

Ordito is a free, open source drawing and BIM application for architects and
builders, by Aggio Labs. It runs in a web browser on any device (computer,
tablet, phone), and later as an app for Mac and Windows. A project is kept as
[plain text](Language/README.md) that a person can read and ask changes of by
voice, its versions kept with Git; IFC, the open format of BIM, is read and
written to share it.

*Ordito* is the Italian for the warp of a fabric: the threads set first,
which hold all the rest. [Trama](https://github.com/Aggio-Labs/Trama), its
weft, shows the history of a project.

> [!WARNING]
> **Ordito is only starting.** The first step is a site viewer: open an IFC
> model on any device, look around it, cut it, measure it and annotate it.
> Drawing in 2D and 3D, with AI, comes after.

&nbsp;

## The Path

1. **Site viewer**: open an IFC model, orbit, section, measure, annotate.
2. **Versions with Git**: history, branches, and the difference between two
   versions shown on the model.
3. **2D editing with AI**: walls, openings and dimensions, asked for in plain
   words and turned into changes of the model.
4. **Parametric 3D**, with plans and sections drawn from the model.
5. **DXF and DWG import**.

&nbsp;

## Try It

Ordito is published at <https://ordito.aggiolabs.app> at each change
of `main`: open it on any device, and add it to the home screen of a tablet or
a phone to use it as an app.

Each open pull request can be tried before it is merged, at
<https://ordito-dev.aggiolabs.app>, which lists them; a menu
in the corner of each leads to the others. It is published again a
few minutes after each change; the projects kept there on the device are apart
from those of the main site. The connector of Claude has no preview: both sites
use the one of `main`.

To run it on a computer, Ordito needs [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run dev
```

Then open the address it shows. The home page resumes the last project, makes a
new one, or opens one kept on GitHub: *Connect GitHub* signs in, and the person
chooses there the repositories that Ordito may see. A new project gets a
repository of its own, one that exists, or stays on the device. *Save* then
writes a version (a commit) in the repository, never over a change made
elsewhere without asking.

*Versions* reads that history: it opens the project on another branch, and a
touch on a version shows in colour, on the model, what it added, changed and
removed, the rest left pale. Any two versions, two branches, or the text not yet
saved are compared the same way; *Before* and *After* go from one to the other,
and the list brings the camera to each change. The elements are compared by what
is built, not by how the text is written. *Undo these changes* takes what a
version did out of the present text and keeps what was done since, or refuses
when later changes depend on it; a whole version can be taken back too. Both are
saved as a new version: the history loses nothing. *New branch* starts one from
the project open, to try an idea; *Abandon this branch* deletes it from GitHub,
once confirmed, and goes back to the main one. A link opens the graph of the
repository in [Trama](https://github.com/Aggio-Labs/Trama).

In a project, the left side holds its navigator: its levels, the kinds of
elements of each, the elements and the types. A click on one marks it in the 3D
view, even behind a wall, and shows its data; a double click, there or in the
view, brings the camera to it. The *Text* tab beside it holds the text of the
project in [Voice Building Modeling](Language/README.md): each change shows in
3D, and the problems found are listed under it. *Format*, which *Save* does too,
writes each line in its one form and gives an IFC guid to each new object, and
*Translate* writes the project in the other language. *Examples* also holds a
wood-frame house, detailed from its footings to its electrical circuits, and
Fallingwater by Frank Lloyd Wright, with its site, its furniture, its concrete
structure and its pipes and wiring, partly assumed, then seven made-up
buildings: a bungalow, a triplex, row houses, a school, a condo tower, a mass
timber office tower and an industrial building; the list beside it cuts the
house at a level, or from top to bottom to show its joints. *Open* takes a
`.vbm` project or an IFC model, *Save* downloads the text of one kept on the
device, *Export* gives the project as an IFC model for another BIM tool, and
*Claude* lets [Claude change the project](Connector/README.md) while the 3D view
follows. Over the 3D view, one finger or the mouse turns the camera on itself,
two fingers or the right button slide it, a pinch or the wheel brings it closer,
and the keyboard flies it through everything. The settings on the view turn on
two sticks: a finger on the left half then moves the camera and one on the right
half turns it, each from where it lands, of the sensitivity you set, and the
pinch is off. *Cut* opens a bubble around the camera, of the range you set, that
shows the inside of the walls it goes through, layer by layer. It also places
cutting planes and a box where you touch the model, moved by the handles over
the view: a plane is first laid along the surface touched, then across it or
level. *Measure* gives the distance between two places touched: an end goes to
the corner or the edge beside the finger, is dragged to be put right, and two
parallel faces are measured square. *Notes* leaves a remark on the model, a pin
at the place touched: it is a line of the text of the project, kept with it, or
stays on the device for an IFC model. *Walk* visits the model on foot, at the
eye height you set, with the sticks or with the keyboard and the mouse, and *Go
through* lets one pass the walls where there is no door; a touch on an element
shows its data and its layers, each of which can be hidden. *Materials* changes
the look, the colour, the finish and the laying of a material, or adds one of
nearly 500, without writing a line. *Visibility* ticks what is shown, by kind,
level, layer or type, and the round button of each line makes it see-through or
tints it. It also draws the grid lines and the levels with the names the text
gives them, and chooses how the models are drawn: with their materials, in plain
colours, with hidden lines, or as wires one sees through. On a tablet or a phone
on the same network, `npm run dev -- --host` gives an address to open there.

The first start downloads the tools that build the grammar in WebAssembly
(about 110 MB, once).

&nbsp;

## The Folders

| Folder | What it holds |
| --- | --- |
| `src` | The code of the application, in TypeScript |
| `public` | The files served as they are (the icons) |
| `Language` | Voice Building Modeling: its description, grammar and examples |
| `Connector` | The connector that lets Claude change a project open in Ordito, and the sign-in with GitHub |
| `Conventions` | The rules of this repository |
| `.github` | The workflows and the settings of the linters |

&nbsp;

## Credits

| What | By | What it is used for |
| --- | --- | --- |
| [That Open Engine](https://github.com/ThatOpen/engine_components) | That Open Company, MIT | The 3D view and the turning of IFC models into fragments |
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc) | That Open Company, MPL 2.0 | Reads the IFC files, in WebAssembly |
| [three.js](https://threejs.org) | The three.js authors, MIT | Draws the 3D view in the browser (WebGL) |
| [camera-controls](https://github.com/yomotsu/camera-controls) | Yomotsu, MIT | Takes the camera to a view, as the one that shows everything |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | Garrett Johnson, MIT | Finds the walls and the floors that stop and carry the visitor |
| [Workbox](https://developer.chrome.com/docs/workbox), by [vite-plugin-pwa](https://vite-pwa-org.netlify.app) | Google, MIT; Anthony Fu and the Vite PWA team, MIT | Keeps the application on the device, to open it without network |
| [Vite](https://vite.dev) | Evan You and the Vite team, MIT | Builds the application |
| [CodeMirror](https://codemirror.net) | Marijn Haverbeke and the CodeMirror authors, MIT | The editor of the text of a project |
| [Tree-sitter](https://tree-sitter.github.io) | Max Brunsfeld and the Tree-sitter authors, MIT | Makes the parser of Voice Building Modeling from its grammar, tries it, and reads the text in the browser (web-tree-sitter) |
| [Model Context Protocol](https://modelcontextprotocol.io) and [Zod](https://zod.dev) | Anthropic and the MCP contributors, MIT; Colin McDonnell, MIT | Give Claude the tools of the connector, and check what it sends |
| [Cloudflare Workers](https://workers.cloudflare.com), with Wrangler | Cloudflare, MIT or Apache 2.0 for Wrangler | Runs the connector and the preview site; Wrangler publishes and tries it |
| [GitHub](https://docs.github.com/rest) | GitHub | Signs in the person, and keeps the projects and their versions in the repositories chosen |
| [undici](https://undici.nodejs.org) | The Node.js team, MIT | Opens the project as a page does, in the tests of the connector |
| [TypeScript](https://www.typescriptlang.org) | Microsoft, Apache 2.0 | The language of the application |
| [WebGL](https://developer.mozilla.org/docs/Web/API/WebGL_API) and [WebAssembly](https://webassembly.org) | The browser | Draw the 3D view and run web-ifc |

Ordito is not affiliated with these companies or projects; their names and
marks belong to their owners.

&nbsp;

## Licence

Ordito is free software under the
[GNU General Public License v3](LICENSE).
