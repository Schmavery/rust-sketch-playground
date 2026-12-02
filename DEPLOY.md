# Deployment Guide

## Quick Start

```sh
npm install
npm run build:pages
```

The `dist/` directory contains the static files ready for GitHub Pages.

## Toolchain Files (Required)

The app needs Rust compiler WebAssembly bundles in `dist/toolchain/`:

- `rustc-1.98.1.wasm` - Browser compiler (~58MB optimized)
- `sysroot-1.98.1.bundle` - Rust standard library (~84MB)
- `macroquad.bundle` - Precompiled Macroquad (~30MB)
- `deps.json` - Dependencies manifest (small)

### Creating a Release

```sh
# 1. Build toolchain locally
npm run prepare:assets
npm run optimize  # Reduces rustc.wasm by ~50%

# 2. Create release bundle
node scripts/create-release.mjs

# 3. Push tag to trigger release workflow
git tag toolchain-1.98.1
git push origin toolchain-1.98.1
```

### Getting the files

**Option 1: From release (recommended)**
```sh
gh release download toolchain-latest --dir public/toolchain/
```

**Option 2: Manual copy**
Copy from `release/` directory after building locally.

**Option 3: Rebuild**
See CONTEXT.md for full build instructions. Requires Rust 1.98.1 toolchain.

## GitHub Pages Setup

### Using the workflow (recommended)

1. Push to a repository
2. Enable GitHub Pages in repository settings
3. The `.github/workflows/pages.yml` workflow will build and deploy on push to `main`

### Manual deployment

```sh
# Build
npm run build:pages

# Add toolchain files
cp path/to/toolchain/* dist/toolchain/

# Deploy dist/ to gh-pages branch or GitHub Pages
```

## File Sizes (Optimized)

| File | Size | Notes |
|------|------|-------|
| rustc-1.98.1.wasm | 58MB | After wasm-opt -Oz |
| sysroot-1.98.1.bundle | 84MB | Stripped unnecessary crates |
| macroquad.bundle | 30MB | Only .rlib files |
| deps.json | 1KB | Manifest |

Total: ~173MB (reduced from ~290MB)
