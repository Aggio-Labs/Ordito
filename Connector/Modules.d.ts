// Modules.d.ts - the files that wrangler puts in the Worker beside the code: a module of
// WebAssembly, or a text given as it is
// Copyright (C) 2026  Samuel Martineau, GNU General Public License v3

declare module '*.wasm' {
    const module: WebAssembly.Module
    export default module
}

declare module '*.md' {
    const text: string
    export default text
}

declare module '*.vbm' {
    const text: string
    export default text
}
