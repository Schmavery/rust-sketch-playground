# Deployment Guide

## Quick Start

```sh
npm install
npm run build:pages
```

The `dist/` directory contains the static files ready for GitHub Pages.

## Toolchain Files (Required)

The app needs Rust compiler WebAssembly bundles in `dist/toolchain/`:

- `rustc-1.98.1.wasm` - Browser compiler (~50MB)
- `sysroot-1.98.1.bundle` - Rust standard library (~20MB)
- `macroquad.bundle` - Precompiled Macroquad (~30MB)
- `deps.json` - Dependencies manifest (small)

### Getting the files

**Option 1: From working checkout**
If you have a prepared working directory, copy from `public/toolchain/`.

**Option 2: Rebuild**
See CONTEXT.md for full build instructions. Requires Rust 1.98.1 toolchain.

**Option 3: Pre-built**
Check if release assets are available from the project maintainer.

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

## Local Testing

```sh
# Development server (with live reload)
npm run dev

# Open http://localhost:4173
```

Note: The dev server serves from `public/` and requires toolchain files in `public/toolchain/`.

## Alternative Hosting

This project can be hosted on any static web server:

- **Netlify**: Drag and drop `dist/` or connect GitHub repo
- **Vercel**: Connect GitHub repo, set build command to `npm run build:pages`
- **Cloudflare Pages**: Similar setup
- **Any CDN**: Upload `dist/` contents

## Build Scripts

- `npm run dev` - Development server with live reload
- `npm run build` - Build to `public/` (for local testing)
- `npm run build:pages` - Build to `dist/` (for GitHub Pages)