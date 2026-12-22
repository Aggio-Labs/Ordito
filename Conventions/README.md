# The Conventions of Ordito

The rules of this repository only, each with its reason. The rules every
repository of Aggio Labs follows (Git, Files, Markdown, HTML, CSS) are in
<https://github.com/Aggio-Labs/.github/tree/main/conventions>, and are not
repeated here.

## One Code for Every Device

- The application is one web application, in TypeScript, built by Vite. It
  runs in a browser, is installed on a tablet or a phone as a web app (PWA), and
  will be wrapped for Mac and Windows with Tauri. No part of it is written twice
  for two systems.

*Why: the libraries of BIM and 3D on the web (That Open Engine, web-ifc,
three.js) are the most complete open source ones, and one code tried in one
place costs a person working alone far less than three apps.*

## The Text Format Is the Model

- A project is kept in the text format of Ordito (see
  [Format/README.md](../Format/README.md)): one YAML file per element, which
  says what the drawing means, never the geometry worked out from it. A change
  of the format changes its README, its schemas, its example and its check
  together, and `npm run check:format` passes on the examples.
- Its successor, the language Voice Building Modeling (files `.vbm`), is
  described in [Language/README.md](../Language/README.md), with its grammar
  for Tree-sitter in `Language/Grammar`, read and checked by `src/Language`;
  the YAML format and its check stay until the language takes its place
  everywhere. A change of the language changes its README in both languages, its
  grammar, its words (`src/Language/Words.ts`), its tests and its examples
  together, and `npm run grammar:test` and `npm run language:test` pass;
  `npm run vbm:format -- <files>` formats the examples.
- IFC is the format of exchange: read to show a model on a site, written to
  give a model to another tool. Its vocabulary (the classes, the `GlobalId`) is
  the one of the format, so the export loses as little as it can. It is
  written by `src/Ifc`, and `npm run ifc:test` passes.

*Why: IFC was made to share a model between tools, not to draw in: a file of
STEP renumbers its lines at each change and keeps the result rather than the
intent. A text that says the intent can be read, asked for by voice and
reviewed in Git.*

## TypeScript

- The code follows the convention of TypeScript of Aggio Labs (strict types,
  ESLint, Prettier, comments): `npm run check` and `npm run lint` pass before
  each commit that changes it. This repository adds only:
- One file a part of the application, named after it in PascalCase
  (`Viewer.ts`, `Format/Check.ts`).
- The words shown to the user are in French and in English, never written in
  the code itself: they come from `src/Text.ts`.

*Why: one person reads every project of Aggio Labs alike; the application
speaks the language of the device, and a word changed in one place changes
everywhere.*

## Dependencies

- A library is added only when it is open source with a licence that the GNU
  GPL v3 accepts (MIT, BSD, Apache 2.0, MPL 2.0, LGPL), named in the README with
  its licence.
- The versions of npm are kept by `package-lock.json`, which is committed.

*Why: Ordito is free software, and stays free with every library it takes in;
the lock file makes every computer build the same thing.*
