// Creates a toolchain bundle for GitHub releases
// Usage: node scripts/create-release.mjs

import { execSync } from 'child_process';
import { existsSync, statSync } from 'fs';
import { readFile, writeFile } from 'fs/promises';

const TOOLCHAIN_DIR = './public/toolchain';
const RELEASE_DIR = './release';

async function main() {
    console.log('Creating toolchain release bundle...');
    
    // Check if toolchain files exist
    const required = [
        'rustc-1.98.1.wasm',
        'sysroot-1.98.1.bundle',
        'macroquad.bundle',
        'deps.json'
    ];
    
    for (const file of required) {
        if (!existsSync(`${TOOLCHAIN_DIR}/${file}`)) {
            console.error(`Missing: ${file}`);
            process.exit(1);
        }
    }
    
    // Create release directory
    execSync('mkdir -p ' + RELEASE_DIR, { stdio: 'inherit' });
    
    // Copy files to release directory
    for (const file of required) {
        console.log(`Adding ${file}...`);
        execSync(`cp "${TOOLCHAIN_DIR}/${file}" "${RELEASE_DIR}/"`, { stdio: 'inherit' });
    }
    
    // Create manifest
    const manifest = {
        version: '1.98.1',
        files: required,
        created: new Date().toISOString(),
        sizes: {}
    };
    
    for (const file of required) {
        manifest.sizes[file] = statSync(`${TOOLCHAIN_DIR}/${file}`).size;
    }
    
    await writeFile(`${RELEASE_DIR}/manifest.json`, JSON.stringify(manifest, null, 2));
    
    console.log('\nRelease bundle created in release/');
    console.log('Ready for GitHub releases.');
}

main().catch(console.error);
