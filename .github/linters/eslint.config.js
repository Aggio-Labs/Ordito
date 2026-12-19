// eslint.config.js: the rules of ESLint (https://eslint.org) every TypeScript file and every
// Svelte component of Aggio Labs follows: the recommended rules of ESLint, of typescript-eslint
// (with the types of the code) and of eslint-plugin-svelte, and these few more. The rule is
// conventions/TypeScript.md and conventions/Svelte.md of Aggio-Labs/.github, and this file lives
// there: each repository keeps an exact copy in .github/linters, checked by the shared workflow,
// never edited apart.

import js from '@eslint/js'
import svelte from 'eslint-plugin-svelte'
import globals from 'globals'
import ts from 'typescript-eslint'

export default ts.config(
    // What a tool makes is never checked.
    { ignores: ['**/dist/', '**/build/', '**/.svelte-kit/', '**/.wrangler/', '**/node_modules/'] },
    js.configs.recommended,
    ts.configs.recommendedTypeChecked,
    svelte.configs.recommended,
    {
        languageOptions: {
            globals: { ...globals.browser, ...globals.node },
            parserOptions: {
                // The types of each file, from the nearest tsconfig.json.
                projectService: true,
                extraFileExtensions: ['.svelte'],
            },
        },
    },
    {
        // The script of a component is TypeScript, read by the parser of typescript-eslint.
        files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
        languageOptions: { parserOptions: { parser: ts.parser } },
    },
    {
        // A settings file in JavaScript (svelte.config.js, this one) is in no tsconfig.json.
        files: ['**/*.js', '**/*.cjs', '**/*.mjs'],
        ...ts.configs.disableTypeChecked,
    },
    {
        rules: {
            // === and !==, but for == null, which tests null and undefined at once.
            eqeqeq: ['error', 'always', { null: 'ignore' }],
            // A type imported only as a type says so (import type), so the build drops it.
            '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
            // A parameter or a variable left unused on purpose starts with _.
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
            ],
        },
    },
)
