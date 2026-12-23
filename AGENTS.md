# Ordito

Instructions for any AI model or coding agent working in this repository (Claude
Code, Codex, Cursor, Copilot, Gemini...).

Ordito is a drawing and BIM application of Aggio Labs that runs in a web
browser on any device. A project is a text in its language, Voice Building
Modeling (see [Language/README.md](Language/README.md)), whose versions are kept
with Git; IFC is the format of exchange. Its first step is a site viewer of IFC
models.

## Read the conventions first

- [Conventions/README.md](Conventions/README.md): the rules of this repository,
  then the file of each topic it lists before changing what it covers.
- The conventions of Aggio Labs, in
  <https://github.com/Aggio-Labs/.github/tree/main/conventions>: Git, Files,
  Markdown, Credits, GitHub Actions, and those of the languages used here
  (TypeScript, HTML, CSS), and Web Design for how the application looks.

## Checks to run

```sh
npm run check
npm run lint
npm run build
npm run language:test
npm run view:test
npm run ifc:test
npm run connector:test
npx markdownlint-cli2@latest "**/*.md" "#node_modules"
npx html-validate@latest -c .github/linters/.htmlvalidate.json index.html
npx -p stylelint@latest -p stylelint-config-standard@latest stylelint \
    --config .github/linters/.stylelintrc.json "src/**/*.css"
```

## The conventions of this repository

@Conventions/README.md
