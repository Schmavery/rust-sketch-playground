# Rust Sketch Playground

An AI-slopped Rust-based reimagining of the philosophy of https://github.com/Schmavery/reprocessing for a post-ReasonML world..

[Try it here](https://schmavery.github.io/rust-sketch-playground/)

## Features

- **In-browser compilation** — edit and build rust in the browser
- **Live reloading** — automatically preserve mutable state across live reloads
- **State manipulation** — Directly edit live application state
- **Integrated docs** — browse Macroquad API reference
- **Custom projects** — create, save, and manage multi-file Rust projects in IndexedDB
- **Easy sharing** — export as a standalone HTML file to share and distribute
- **Built-in demos** — shapes, cameras, textures, 3D, Asteroids, Arkanoid, etc

## Quick start (local)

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

## Validation

```sh
npm test
node compiler-support/check.mjs
npm run check:compiler
npm run check:types
```
