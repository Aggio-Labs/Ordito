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

## IFC Is the Model

- The model is IFC, read and written by web-ifc through That Open Engine. The
  application keeps no format of its own for what IFC can say; what IFC cannot
  say (an annotation, a view) is kept beside the model, in its own file, with a
  link to the IFC element it is about (its `GlobalId`).

*Why: an open format can be read by every BIM tool, today and later, and Git can
keep its versions; a format of our own would lock the work of its users in.*

## TypeScript

- Strict TypeScript (`strict` in `tsconfig.json`), as ES modules, checked by
  `tsc` in `npm run build`: a build that fails is never committed.
- Written like the other code of Aggio Labs: 4 spaces, 120 characters a line,
  double quotes, a semicolon at the end of each statement; types and classes in
  PascalCase, functions and variables in camelCase; one file a part of the
  application, named after it in PascalCase (`Viewer.ts`).
- Every file of code starts with its header comment (see Files):

  ```ts
  // Viewer.ts - the 3D view of Ordito and the IFC models it shows
  // Copyright (C) 2026  Samuel Martineau, GNU General Public License v3
  ```

- The words shown to the user are in French and in English, never written in
  the code itself: they come from `src/Text.ts`.

*Why: the same look as the rest of Aggio Labs, so one person reads every
project alike; strict types catch at build time what a site would find on a
phone.*

## Dependencies

- A library is added only when it is open source with a licence that the GNU
  GPL v3 accepts (MIT, BSD, Apache 2.0, MPL 2.0, LGPL), named in the README with
  its licence.
- The versions of npm are kept by `package-lock.json`, which is committed.

*Why: Ordito is free software, and stays free with every library it takes in;
the lock file makes every computer build the same thing.*
