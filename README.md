# Rust Sketch Playground

A browser-based Rust editor that compiles Macroquad games to WASM using a patched rustc running in the browser.

## Features

- **In-browser compilation** — rustc compiled to WASM, runs in a Web Worker via WASI
- **Live editing** — edit Rust code and run sketches without leaving the browser  
- **State preservation** — mutable locals automatically serialize/deserialize across reloads
- **Integrated docs** — browse Macroquad API reference with syntax highlighting
- **Custom projects** — create, save, and manage multi-file Rust projects in IndexedDB
- **11 built-in demos** — shapes, cameras, textures, 3D, Asteroids, Arkanoid, and more

## Quick start

```sh
npm run dev
```

Open http://localhost:4173. Select a demo from the picker or create a new project.

Use **Run** (or Ctrl+Enter) to compile; **Live** mode auto-compiles after edits settle.

## Architecture

- `src/compiler-worker.mjs` — rustc.wasm execution in a Web Worker
- `src/compiler-engine.mjs` — WASI filesystem and memory management  
- `src/sketch-runner.mjs` — iframe-based sketch isolation per reload
- `src/state-store.mjs` — selective local restoration across compilation
- `src/transform.mjs` — syntax-tree instrumentation for state preservation

The compiler fork applies patches to rustc 1.98.1 for synchronous WASI code generation and integer lowering fixes. See the [rust-compiler-fork](https://github.com/Schmavery/rust-compiler-fork) repo.

## Community sketches

Ported from Reprocessing community projects:

| Sketch | Controls |
| --- | --- |
| Flow Field | G toggles force grid, C toggles color, R restarts |
| L-system Plant | Space grows generation (up to 6), R resets |
| Game of Life | Space pauses, R randomizes, click/drag paints |
| Pong | Space serves, Left/Right or A/D moves paddle |

Source credits in THIRD_PARTY_NOTICES.md.

## Validation

```sh
npm test
node compiler-support/check.mjs
npm run check:compiler
npm run check:types
```
