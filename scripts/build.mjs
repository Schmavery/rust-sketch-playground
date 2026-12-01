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

// Copy static files from public/ to dist/
if (isPages) {
  console.log('Copying static files...');
  // Copy everything except toolchain (needs to be added separately)
  await cp('public/demo-assets', 'dist/demo-assets', {recursive: true});
  await cp('public/icons', 'dist/icons', {recursive: true});
  await cp('public/vendor', 'dist/vendor', {recursive: true});
  
  // Copy JSON files
  await cp('public/macroquad-docs.json', 'dist/macroquad-docs.json');
  await cp('public/stdlib-docs.json', 'dist/stdlib-docs.json');
  await cp('public/style.css', 'dist/style.css');
  await cp('public/sketch.html', 'dist/sketch.html');
  
  // Copy and modify index.html to use relative paths
  let html = await import('node:fs/promises').then(m => m.readFile('public/index.html', 'utf-8'));
  // Add base tag for GitHub Pages subpath support
  html = html.replace('<head>', '<head><base href="./">');
  // Replace absolute paths with relative paths
  html = html.replace(/href="\//g, 'href="./');
  html = html.replace(/src="\//g, 'src="./');
  await import('node:fs/promises').then(m => m.writeFile('dist/index.html', html));
  
  console.log('Static files copied.');
}

// Main build
await esbuild.build({
  entryPoints: {
    app: 'src/app.mjs',
    'compiler-worker': 'src/compiler-worker.mjs',
    'sketch-runner': 'src/sketch-runner.mjs',
    'formatter-worker': 'src/formatter-worker.mjs',
  },
  bundle: true,
  outdir,
  format: 'esm',
  loader: {'.rs': 'text'},
  sourcemap: true,
  logLevel: 'info',
  minify: process.env.MINIFY === 'true',
});

// Standalone player
await esbuild.build(playerOptions);
const playerOut = playerOptions.outfile;
if (isPages) {
  // For GitHub Pages, also output player to dist/
  await esbuild.build({
    ...playerOptions,
    outfile: `dist/standalone-player.js`,
  });
}

console.log('Build complete.');
console.log('');
console.log('To deploy to GitHub Pages:');
console.log('1. Add toolchain files to dist/toolchain/ (see README.md)');
console.log('2. Push dist/ to gh-pages branch or use the workflow');