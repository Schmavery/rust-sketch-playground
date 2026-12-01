# Playground handoff

Source snapshot: 2026-12-01. This ZIP contains the playground code, lockfiles,
demo assets, generated reference JSON and the patches needed for its upstream
code. It excludes dependency caches, compiler checkouts, build outputs and Wasm
binaries. Fetch upstream sources/packages online as needed.

## What this is

A CodeMirror 6 editor running a real Macroquad canvas, with Rust compilation
inside a browser Worker using a locally patched Weblings-derived compiler.
The HTTP server serves files; it does not compile user sketches. The project
still uses a provisional “Projects” title.

Maintain two codebases: this playground and its compiler fork. Macroquad is the
published crate plus a small diff, not a separately maintained Git fork.

## Pins

- Native Rust/compiler base: **1.98.1**, commit
  `48a229ceaefd4985c50990b14116b6d856af0985` in
  https://github.com/rust-lang/rust.
- Original Weblings compiler fork: https://github.com/AngelOnFira/rust,
  `riw-wasm20`, commit `cc6954e02cb99b83a66805a51717c6920915113a`.
- Weblings project reference: https://github.com/AngelOnFira/weblings,
  commit `d0cd7a9f3af7d8249b3948ac0e19d2afc0d01633`.
- Macroquad **0.4.16**, noise **0.9.0**, Cranelift **0.132.0**.
- Tested development tools: Node **22.23.4**, npm **11.18.0**.
- npm dependencies and cargo-patch helper dependencies have committed lockfiles.

## Running

```sh
npm ci
npm run dev
```

Open http://localhost:4173. Use `PORT=4187 npm run dev` if needed.

**The matching prepared compiler bundles are not included in this source ZIP
and have not been published as release assets yet.** Before running, copy these
from the working checkout's `public/toolchain/`, or rebuild them:

```
rustc-1.98.1.wasm
sysroot-1.98.1.bundle
macroquad.bundle
deps.json
```

The working checkout at capture was
`/Users/amorin/projects/rust-sketch-prototype`. Keep these binaries together:
Rust metadata versions must match. `npm run dev` prepares rustfmt from its pinned
npm package and builds the JavaScript; it does not rebuild Rust.

## Upstream preparation

```sh
npm run prepare:macroquad
```

This uses upstream cargo-patch 0.3.2 with a compatible lockfile, downloads
Macroquad 0.4.16, and applies `patches/macroquad-browser.patch`. The generated
copy is `toolchain-crates/patcher/target/patch/macroquad-0.4.16`; the consumer
Cargo manifest points there. The separate producer manifest is intentional:
cargo-patch clears its output before resolving the registry source. Network
access is required. The patch removes three proc-macro reexports because the
editor expands the main attribute before compiling.

To recreate the compiler source:

```sh
git clone https://github.com/rust-lang/rust.git vendor/rust-backend-1.98.1
git -C vendor/rust-backend-1.98.1 checkout 48a229ceaefd4985c50990b14116b6d856af0985
git -C vendor/rust-backend-1.98.1 apply ../../patches/compiler-rust-1.98.1-current.patch
git -C vendor/rust-backend-1.98.1 submodule update --init library/backtrace
```

The included compiler patch was freshly captured against that Rust base and
contains the actual current tracked-file changes. Do not stack historical
Weblings patches on top. The original checkout had an unfinished merge index;
this archive preserves its working code as a normal diff instead of carrying
that Git state.

See `compiler-support/README.md` and
`compiler-support/bootstrap-1.98.1-macos.toml` for the successful Apple Silicon
build configuration. **Adjust its absolute paths before building.** It uses the
installed Rust 1.98.1 toolchain, the Cranelift backend, and installed rust-lld.
The linker wrapper adds psm 0.1.26's distributed `src/arch/wasm32.o` directly to
rustc-main's link. WASI headers/libraries came from WASI SDK 32.0. Do not invoke
the disabled wasi-clang wrappers, blocked clang-22, sudo, or security overrides.
A cold compiler rebuild on another machine has not been validated here.

The captured browser compiler was produced by Rust bootstrap's stage-1 build
of `compiler/rustc` for host/target `wasm32-wasip1`. Its output was
`build-1.98.1/aarch64-apple-darwin/stage1-rustc/wasm32-wasip1/release/rustc-main.wasm`.

With native Rust 1.98.1 and its wasm32-wasip1 target installed, dependencies use:

```sh
cargo build --locked --release --target wasm32-wasip1 \
  --manifest-path toolchain-crates/Cargo.toml --target-dir artifacts/precompiled
npm run prepare:assets
```

`prepare-assets.mjs` currently has a Mac-specific Rust sysroot path; change it to
the selected `rustc --print sysroot`. The Macroquad docs generator also has a
Mac cache path for Glam 0.27; the std docs generator has a Rust documentation
path. Generated docs are included, so neither docs generator is needed to run.
The README contains the additional preparation commands and validation commands.

## Important implementation context

- `transform.mjs` expands main and instruments serializable pre-loop mutable
  locals. Preservation checks name, schema and recomputed initializer bytes.
  Transient values reset; payload enums are not supported.
- `compiler-worker.mjs` and `compiler-engine.mjs` mount all project source files
  in a memory-backed WASI filesystem and run the compiler.
- `sketch-runner.mjs` runs a fresh iframe after successful compilation. Code
  errors keep the last good canvas. State edits restart compiled Wasm without
  recompiling the sketch.
- Scrubbing freezes a snapshot, draws one preview frame for each edited value,
  and discards that frame's state writes. Release starts playback from the
  frozen snapshot plus final edits. Pause/step controls use a host frame gate.
- Projects/assets are browser-local. HTML export embeds playable Wasm, source
  files and assets. Browser storage and personal projects are not in this ZIP.
- Asset limits: 8 MiB each / 16 MiB total. Asset replacement restarts the runner
  and preserves compatible state; it does not patch GPU handles in place.
- Hovers combine compiler THIR types with a syntax index. Navigation is not a
  full Rust language server. Standard docs cover common types/primitives and
  inherent methods; references/examples are local generated data.

## Checks

```sh
npm test
node scripts/check-browser-compiler.mjs "Bouncing ball" "2048 anim" "Web asset"
node scripts/check-type-info.mjs
node scripts/check-2048-animation.mjs
```

The compiler checks require the prepared bundles listed above. Compiler integer
regression generation is in `compiler-support/`; its Cargo harness requires the
patched compiler source checkout.

During the initial packaging, an isolated copy passed 67 tests, compiled the three listed
sketches with the browser compiler, and passed type-info, animation-planner and
268,256 emitted-Wasm integer checks. This does not claim a cold compiler rebuild.
Third-party attribution is in THIRD_PARTY_NOTICES.md and upstream licenses.

This archive was refreshed on 2026-12-01 with the latest local playground source.
The complete active compiler diff still covers 47 files and matches the local
working tree; there were no untracked compiler files at capture.
The current playground passed all 70 unit tests when this refresh was made.
