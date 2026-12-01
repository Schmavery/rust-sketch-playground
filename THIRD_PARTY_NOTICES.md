# Reprocessing example ports

The Purple Rain, Noise, and Red Square examples are adapted from
https://github.com/Schmavery/reprocessing/tree/master/examples.
The Noise example uses the `noise` crate's seeded Perlin generator, so its field
is not a pixel-for-pixel match to the original. Rain uses Macroquad's PRNG.
`IndexHot.re` launches Purple Rain with hot reload and is not a
separate sketch; this playground's Live mode provides that function.

MIT License

Copyright (c) 2017 schmavery, bsansouci

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Community sketch adaptations

The additional Macroquad examples are independently written adaptations of the
ideas, rules, appearance, and controls in these Reprocessing projects:

- Flow Field: https://github.com/ekosz/reprocessing-example-flow-field
- L-system Plant: https://github.com/Rigellute/L-system-reasonml
- Game of Life: https://github.com/romanschejbal/reasonml-gol
- Pong: https://github.com/illbexyz/repong

These are simplified adaptations, not pixel-identical ports. Flow Field uses
2,000 particles instead of 10,000, a cached force grid, and the `noise` crate's
seeded Perlin generator. Its render texture resets on reload; serialized particle
positions and control values survive. Plant starts at generation five and adds
Space/R controls. Life adds pause and mouse painting, retaining dead boundaries.
Pong uses Macroquad's default font, a deterministic serve, and simplified CPU
movement. No fonts, images, or other assets from those projects are included.

## Flappy Bird

The Flappy Bird sketch adapts the gameplay and physics of
https://github.com/bsansouci/reprocessing-example/tree/livestream-flappybird.
It includes the original `assets/flappy.png` sprite sheet from that
branch as a local project asset and uses Macroquad's default font for its extra prompts. It adds a ready screen, mouse/tap
flapping, an R restart shortcut, and editable colors/physics. The sprite image is bundled with this checkout. Its starting positions and pipe layout differ from the
original Reprocessing version.

## 2048

The 2048 sketch is a compact adaptation of
https://github.com/bsansouci/reprocessing-example/tree/2048.
It retains the 4×4 merging rules and tile palette while using Macroquad's default
font, immediate moves rather than slide/merge animation, a seeded serializable
random generator, keyboard restart, and one-step undo. No bitmap-font assets
from that project are included.


`2048 anim` adds slide and pop animations as a separate sketch and loads
`assets/clear-sans.bold.ttf` from local project assets. The
original project generated bitmap-font descriptors/atlases from this TTF via
its `gen-font` npm script and https://github.com/bsansouci/font-generator.
The TTF is bundled with this checkout and is licensed under Apache-2.0 (Intel Corporation).

## Web asset

The Web asset demo fetches a cat image from https://cataas.com/cat?type=square&format=png at
runtime. No cat image is bundled with the demo. The editor caches the downloaded
image and includes it when exporting HTML.

## Docs icon

The docs.rs link uses Font Awesome Free 6's cubes icon by Fonticons, Inc.
https://fontawesome.com/ — icon licensed under CC BY 4.0:
https://creativecommons.org/licenses/by/4.0/

## Rust standard library documentation

The integrated standard-library reference is extracted from the installed Rust
1.98.1 rustdoc. Rust documentation is available under MIT or Apache-2.0; see
https://www.rust-lang.org/policies/licenses. Canonical source links are retained.

## Rust formatter

Reformat uses @scalar/rust-fmt 0.5.0, an MIT-licensed browser WebAssembly build
of rustfmt: https://github.com/scalar/formatters/tree/main/packages/rust.
The package includes rustfmt's upstream license notices.

The Files and Reformat controls use sidebar and indented-lines SVG icons in the
Lucide style. Lucide icons are ISC licensed: https://lucide.dev/license.

## Official Macroquad demos

The Macroquad-prefixed demos are from the vendored Macroquad 0.4.16 examples
(not-fl3/macroquad, MIT or Apache-2.0), formatted with rustfmt. Asset paths are
adapted to project-local files. The Text demo includes Dancing Script Regular
and its SIL Open Font License in OFL-1.1.txt. The Texture and 3D demos include
the upstream ferris.png and rust.png images.
