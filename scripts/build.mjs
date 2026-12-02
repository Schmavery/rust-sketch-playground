#!/usr/bin/env node
// Build script for static hosting (GitHub Pages)
import esbuild from 'esbuild';
import {prepareFormatterAsset} from './prepare-formatter.mjs';
import {playerOptions} from './player-build.mjs';
import {mkdir, cp, rm} from 'node:fs/promises';

const isPages = process.env.GITHUB_PAGES === '1';
const outdir = isPages ? 'dist' : 'public';

console.log(`Building to ${outdir}/...`);

// Clean dist if building for pages
if (isPages) {
  await rm('dist', {recursive: true, force: true}).catch(() => {});
  await mkdir('dist', {recursive: true});
}

// Prepare formatter asset
await prepareFormatterAsset();

// Build with esbuild - use bundling to handle top-level await
await esbuild.build({
  entryPoints: ['src/app.mjs'],
  bundle: true,
  minify: isPages,
  sourcemap: !isPages,
  target: 'es2022', // Support top-level await
  outdir: outdir,
  outbase: 'src',
  loader: {
    '.png': 'file',
    '.woff2': 'file',
    '.ttf': 'file',
    '.rs': 'text', // Load .rs files as text
  },
  external: [], // Bundle everything
});

// Copy static files
console.log('Copying static files...');
await cp('public', outdir, {recursive: true, force: true});
console.log('Static files copied.');

// Build player if needed
if (playerOptions) {
  console.log('Building player...');
  await esbuild.build({
    entryPoints: ['src/player.mjs'],
    bundle: true,
    minify: isPages,
    sourcemap: !isPages,
    target: 'es2022',
    outdir: outdir,
    outbase: 'src',
  });
  console.log('Player built.');
}

console.log('Build complete.');
