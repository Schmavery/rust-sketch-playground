# Local Weblings compiler port

The runnable playground uses a Weblings-derived rustc.wasm, ported from the
Rust 1.96 fork onto Rust 1.98.1 (`48a229ceaefd4985c50990b14116b6d856af0985`),
matching the installed approved compiler.

The original fork is `AngelOnFira/rust`, branch `riw-wasm20`, commit
`cc6954e02cb99b83a66805a51717c6920915113a`. An upstream report of the integer
widening gap is https://github.com/AngelOnFira/weblings/issues/4.

Changes used by this prototype:

- Port compiler integration onto Rust 1.98.1 and Cranelift 0.132.
- Lower 8/16-bit rotates and shifts with operand-width masking.
- Widen 8-bit values to 16 bits, preserving canonical representation.
- Lower signed/unsigned high-half multiplication for 8, 16, 32 and 64 bits.
- Drive WASI code generation synchronously: the browser worker has no OS threads.
- Export Wasm data addresses as immutable globals, as wasm-ld does.

The regression harness runs emitted Wasm and compares with BigInt references:
268,256 checks across 20 functions, including all 8-bit multiplication pairs.

```sh
cargo +1.98.1 run --manifest-path compiler-support/Cargo.toml
node compiler-support/check.mjs
```

The complete browser compiler built successfully. It compiled all three Macroquad
examples inside its WASI host, and the playground was verified in a browser.

## Approved local build path

`bootstrap-1.98.1-macos.toml` uses the installed Rust 1.98.1 Cargo, rustc, rustdoc,
and rustfmt. C compiler-builtins and profiling support are disabled. Final Wasm
linking uses the installed Rust toolchain's rust-lld through `bin/wasm-ld`, with
its existing dylib search path. The linker receives psm's distributed Wasm object
directly when linking rustc-main, avoiding an incompatible system archive index.

The `wasi-clang` and `wasi-clang++` wrappers remain disabled. Do not invoke the
blocked cached clang-22 or download a replacement executable. Do not use sudo.
The server (`npm run dev`) does not rebuild Rust or invoke Clang.

The old `bootstrap-macos.toml` is historical and should not be used. Build paths
are local to this Mac. The checked-in patch artifacts preserve the compiler
changes independently of the ignored vendor worktrees.
