# Ordito

**English** | [Français](README.fr.md)

Ordito is a free, open source drawing and BIM application for architects and
builders, by Aggio Labs. It runs in a web browser on any device (computer,
tablet, phone), and later as an app for Mac and Windows. Its native format is
IFC, the open format of BIM, and the versions of a model are kept with Git.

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

Ordito needs [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run dev
```

Then open the address it shows and pick an IFC file. On a tablet or a phone on
the same network, `npm run dev -- --host` gives an address to open there.

&nbsp;

## The Folders

| Folder | What it holds |
| --- | --- |
| `src` | The code of the application, in TypeScript |
| `public` | The files served as they are (the icons) |
| `Conventions` | The rules of this repository |
| `.github` | The workflows and the settings of the linters |

&nbsp;

## Licence

Ordito is free software under the
[GNU General Public License v3](LICENSE). It is built on
[That Open Engine](https://github.com/ThatOpen/engine_components) (MIT),
[web-ifc](https://github.com/ThatOpen/engine_web-ifc) (MPL 2.0) and
[three.js](https://threejs.org) (MIT).
