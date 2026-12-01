# Sketchbook (local prototype)

A browser editor and real Macroquad WebGL canvas, with Rust compilation inside a
Web Worker through a locally patched Weblings compiler. The HTTP server serves
static files. It never compiles sketch source. Editing does not send source to a
remote service.

Run the prepared local checkout:

```sh
npm run dev
```

Open http://localhost:4173. The first load fetches the browser compiler and fixed
Rust/Macroquad libraries from the local server. Compiler and Rust dependencies are served locally. Flappy Bird and 2048 anim include local project assets. The Web asset demo loads a cat image from Cataas.
Use **Run** or Command/Ctrl+Enter in manual mode; **Live** compiles after edits settle
and disables manual Run. Switching sketches clears the previous preview immediately.
The last successful sketch continues while compilation runs or reports an error.

Hover a Rust identifier to see its compiler-inferred type, or use Command/Ctrl+I
at the cursor. Types arrive after successful compilation and clear when editing;
this is type inspection rather than a full Rust language server.

The **Theme** picker offers Midnight, Paper, Forest, One Dark, Dracula, Nord,
Solarized Light/Dark, and GitHub Light/Dark, remembers your choice,
and updates without restarting the sketch. Literal-title Macroquad mains enable
high-DPI rendering automatically; custom window configurations retain their settings.

The project picker includes personal projects and a Demos group. Single-file
projects open directly in the editor with the files sidebar collapsed; projects
with multiple Rust files show the sidebar by default. Use **Files** to toggle it.
The adjacent **⋯** menu provides naming, creation, duplication, deletion and recovery.
Custom projects autosave locally in IndexedDB. Demo projects reset to their bundled source and files whenever opened; duplicate a demo to keep changes. Files can use ordinary Rust modules.

The eleven demos in the **Macroquad** group cover shapes, keyboard input, cameras, camera
transformations, text, textures, 3D, post-processing, Asteroids, Arkanoid, and UI. They use the pinned
Macroquad 0.4.16 examples with project-local images and fonts. Regenerate their
formatted source and bundled assets with `npm run prepare:demos`.

Drop Rust files and assets into the unified Files sidebar, or use its import control. New assets live at the project root, for example `load_texture("player.png").await`. Use **+** for a blank inline filename and double-click a filename to rename it. Selecting an asset opens its preview in the editor area, including its Replace action. Replacing an asset refreshes
the running sketch while retaining compatible state. The limits are 8 MiB per
asset and 16 MiB per project. **Save HTML** packages source, compiled game and
assets into one playable file; **Import HTML** restores its editable project.

The **?** panel browses Macroquad modules, types and associated functions, or
searches all API entries as a flat list. Signatures and examples have Rust syntax
highlighting; recognized API identifiers link to their local reference pages.
Documentation is generated from the pinned source with `npm run prepare:docs`.

## Preserved locals

Write plain Macroquad:

```rust
use macroquad::prelude::*;

#[macroquad::main("Ball")]
async fn main() {
    let mut position = vec2(100.0, 100.0);
    loop {
        position.x += get_frame_time() * 30.0;
        clear_background(BLACK);
        draw_circle(position.x, position.y, 20.0, SKYBLUE);
        next_frame().await;
    }
}
```

Named mutable locals before the main loop are instrumented automatically. Their
initializers run normally in the replacement module, before any restoration.
A local keeps its latest frame value only when its name, serialization schema,
and recomputed initial bytes match. Changing an initial value or type resets
that local. Rename/add/remove bindings independently. **Reset state** restarts
the last successfully compiled sketch with fresh locals.

Supported serialization: numeric primitives, bool, String, Vec2, Color, arrays,
Vec, Option, pairs, and non-generic named structs composed of supported fields.
Simple struct serializers are generated from the Rust syntax tree. Unsupported
values (including Cell, closures, GPU handles, and unsupported enums) remain
ordinary Rust values and reset. No Rust pointers or object layouts cross reloads.
Snapshots are limited to 4 MB per local, and decoded vectors to 100,000 elements.
Dynamic/random initial values can intentionally cause resets when recomputed.

The prototype expects an async Macroquad main, a top-level animation loop, and
`next_frame().await`. Destructuring and inner-loop locals are not preserved.
Shadowed persistent names require renaming. The editor expands Macroquad's main
attribute to its ordinary Window startup call. Arbitrary procedural macros are
not supported by the browser host; Macroquad's procedural macro reexports are
removed from the precompiled crate. Its drawing/input/window APIs are the real
Macroquad crate, with no graphics facade.

## Implementation

- `src/transform.mjs`: syntax-tree instrumentation and main attribute expansion.
- `src/state-runtime.rs`: safe per-type encoding and autoref fallback for transient types.
- `src/compiler-engine.mjs`: rustc.wasm + memory-backed WASI filesystem.
- `src/compiler-worker.mjs`: client-side compilation worker.
- `src/sketch-runner.mjs`: fresh Macroquad iframe per successful reload.
- `src/state-store.mjs`: compare initial state and selectively restore locals.
- `scripts/serve.mjs`: static local HTTP server and JS bundler.

The compiler fork is locally ported to Rust 1.98.1. Changes include integer
lowering fixes, a synchronous WASI code-generation path, and exported data
symbols in the Wasm linker. Integer regression checks execute emitted Wasm and
compare with BigInt references. The local compiler build uses the installed Rust
compiler and its bundled rust-lld. The blocked Clang wrappers remain disabled;
no sudo or Santa policy changes are part of the runnable prototype.

## Macroquad source patch

Macroquad stays pinned to the published `0.4.16` crate. Prepare its browser
variant with:

```sh
npm run prepare:macroquad
```

This runs upstream `cargo-patch` 0.3.2 through a small local helper with a
committed dependency lockfile compatible with the installed Rust toolchain.
It downloads the registry source and applies `patches/macroquad-browser.patch`
to remove the three procedural-macro reexports expanded outside the browser
compiler. The generated copy is
`toolchain-crates/patcher/target/patch/macroquad-0.4.16`; no Macroquad Git fork
or checkout is needed. The dependency-builder manifest uses that path through
`[patch.crates-io]`. Run preparation before rebuilding dependencies or generating
Macroquad docs. Existing prepared browser bundles do not need to change.

The producer manifest in `toolchain-crates/patcher` intentionally has no path
override. `cargo-patch` clears its output before resolving the original crate;
putting the output override in that same manifest would prevent a clean run.

## Validation

```sh
npm test
node compiler-support/check.mjs
npm run check:compiler
npm run check:types
```

Prepared compiler artifacts and vendored dependencies are local ignored files.
This checkout is prepared for this Mac; the compiler build configuration contains
absolute toolchain paths. `npm run dev` does not need to rebuild Rust or invoke
Clang. Source and build-portability packaging are separate from this prototype.

## Community sketches

The flat sketch picker also contains these Reprocessing community adaptations.
Click the preview to focus it before using keyboard controls.

| Sketch | Controls |
| --- | --- |
| Flow Field | G toggles the force grid; C toggles color; R restarts particles. |
| L-system Plant | Space grows a generation, up to six; R returns to the seed. |
| Game of Life | Space pauses; R randomizes; click/drag paints living cells. |
| Pong | Space serves; Left/Right or A/D moves the bottom paddle against the CPU. |

Their serializable mutable locals preserve automatically across reloads. Flow
Field's GPU trail texture starts fresh after reload; particle positions survive.
Source projects and adaptation differences are credited in THIRD_PARTY_NOTICES.md.

## Editing running state

Edit values directly in the State panel. Booleans use checkboxes, strings use
text fields, and numbers use numeric inputs with a horizontal drag handle
(Shift for larger steps, Alt for finer float steps). Unit enums use dropdowns.
Tuples, structs, Vec2, Color, arrays, and vectors expose nested individual fields;
large collections are paginated. Options offer None/Some and a nested editor.
64-bit integers retain exact precision as decimal strings internally.

Typing commits on Enter or blur; toggles and dropdowns apply immediately.
Scrubbing applies continuously, with the drag handle to the left of the number.
Integer scrubs round to whole steps and clamp to the Rust type range. Float
displays use at most three decimal places without rounding the stored state.

Edits reuse the compiled Wasm, take a fresh snapshot, and replace only the edited
field before restoration. Other fields in that local keep their latest values. Other compatible
locals retain their latest values. No compilation is needed. The original
initializer bytes stay unchanged. Transient resources reset, including Flow
Field's trail texture. Invalid input leaves the running sketch unchanged.

Simple enums whose variants carry no payload now preserve automatically, including
inside supported structs. Enums with data-carrying variants remain transient.

Flappy Bird is also in the picker: Space or click flaps, starts, or plays again;
R restarts to the ready screen. It loads the original Reprocessing sprite sheet from raw GitHub and draws its
bird animation, pipes, scrolling background/ground, and game-over graphic. Bird/pipe colors and physics are mutable locals, so
they can be edited in State and preserved across reloads. `Color` values use an
inline color picker with a separate alpha control, including nested colors.

2048 is in the picker too: arrows/WASD move, U undoes the last move, and R starts
a new game. Board, score, undo state, and random seed preserve across reloads.
It is a compact adaptation of the Reprocessing 2048 branch; moves resolve
immediately rather than playing the original slide/merge animations.

## Images and text

Macroquad's normal image-loading API works in this browser host, including PNG
decoding and drawing a GPU texture. Place files under `public/assets` and load
from a sketch with `load_texture("/assets/sprite.png").await`. Use `draw_texture`
or `draw_texture_ex`; the latter supports source rectangles for sprite sheets,
scaling, rotation, and flipping. Keep texture handles immutable before the loop;
they are recreated when the sketch restarts. Remote assets require the remote
server to permit browser requests through CORS.

Text is drawn every frame with `draw_text` or `draw_text_ex`, and `measure_text`
provides layout dimensions. The bundled ProggyClean default font has a pixel
look. Load a TrueType font using `load_ttf_font("/assets/font.ttf").await` and
call `set_default_font(font)` to change all ordinary `draw_text` calls. Fonts
cache rasterized glyphs in GPU atlases; they do not require bitmap-font files.


`2048 anim` is a separate companion sketch with eased tile slides, merge bumps,
and new-tile pop-ins. Both phases default to 0.1 seconds; their duration locals
can be changed in State. New directional input finishes the current move before
starting the next, and undo/restart cancel active animation. Animation state is
serializable too. The sketch loads Clear Sans Bold directly from the original
2048 branch's raw GitHub TTF, with linear filtering.

Run `node scripts/check-2048-animation.mjs` to compile and execute the actual Rust
animation planner in Wasm. It checks all directions/lanes, merge-once behavior,
scoring, each tile's source/destination, merge masks, and an empty board.

Dragging a numeric scrub control pauses the game. Each live preview restores the
drag-start snapshot plus the latest edit, renders once with a frozen clock, and
discards that frame's state updates. Releasing the control starts normal playback
from the original snapshot plus the final edits. Preview frames are never used
as the next scrub snapshot. A frame still executes the sketch's combined update
and drawing code; transient values are recreated as with other state edits.

Command-click (Ctrl-click off macOS) on a known project type or function jumps to
its definition; API symbols open the integrated reference. Hover links support
local definitions, Macroquad APIs, standard types and suffixed number literals.
The standard reference is extracted from installed Rust 1.98.1 rustdoc with
`npm run prepare:std-docs`, and contains common types, primitives, examples and
inherent methods. This is a syntax/compiler-assisted index, not rust-analyzer.

The explorer lists the game entry point first, then other Rust files, then
assets, alphabetically within each group. The bottom size indicator includes
UTF-8 source and asset bytes.

Future demo candidate: Macroquad Platformer, once additional crates (`macroquad_tiled` and `macroquad_platformer`) are supported.
