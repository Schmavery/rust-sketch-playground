#!/usr/bin/env node
// Build script for static hosting (GitHub Pages)
import esbuild from 'esbuild';
import {prepareFormatterAsset} from './prepare-formatter.mjs';
import {playerOptions} from './player-build.mjs';
import {mkdir, cp, rm, access} from 'node:fs/promises';
import {constants} from 'node:fs';

const isPages = process.env.GITHUB_PAGES === '1';
// GitHub Pages legacy mode serves from /docs subdirectory
const outdir = isPages ? 'docs' : 'public';

console.log(`Building to ${outdir}/...`);

// Clean dist if building for pages
if (isPages) {
  await rm('dist', {recursive: true, force: true}).catch(() => {});
  await mkdir('dist', {recursive: true});
}

// Prepare formatter asset
await prepareFormatterAsset();

// Build with esbuild - use ESM format to support top-level await
// Include workers as entry points so they get bundled separately
await esbuild.build({
  entryPoints: ['src/app.mjs', 'src/compiler-worker.mjs', 'src/formatter-worker.mjs'],
  bundle: true,
  minify: isPages,
  sourcemap: !isPages,
  target: 'es2022',
  format: 'esm', // Use ESM format to support top-level await
  outdir: outdir,
  outbase: 'src',
  loader: {
    '.png': 'file',
    '.woff2': 'file',
    '.ttf': 'file',
    '.rs': 'text',
  },
});

// Copy static files (skip if building into public/)
if (outdir !== 'public') {
  console.log('Copying static files...');
  await cp('public', outdir, {recursive: true, force: true});
  console.log('Static files copied.');
}

// Build player if it exists
try {
  await access('src/player.mjs', constants.F_OK);
  console.log('Building player...');
  await esbuild.build({
    entryPoints: ['src/player.mjs'],
    bundle: true,
    minify: isPages,
    sourcemap: !isPages,
    target: 'es2022',
    format: 'esm',
    outdir: outdir,
    outbase: 'src',
  });
  console.log('Player built.');
} catch (e) {
  console.log('No player.mjs found, skipping player build.');
}

console.log('Build complete.');
