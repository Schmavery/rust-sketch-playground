// Post-build optimization for toolchain WASM files
// Run after building and bundling the toolchain

import { execSync } from 'child_process';
import { existsSync, statSync, renameSync } from 'fs';
import { readFile, writeFile } from 'fs/promises';

const TOOLCHAIN_DIR = './public/toolchain';

async function optimizeWasm(file) {
    const path = `${TOOLCHAIN_DIR}/${file}`;
    if (!existsSync(path)) return;

    console.log(`Optimizing ${file}...`);
    
    try {
        execSync(`wasm-opt -Oz "${path}" -o "${path}.optimized"`, { stdio: 'inherit' });
        
        const origSize = statSync(path).size;
        const optSize = statSync(`${path}.optimized`).size;
        const reduction = ((100 * (origSize - optSize)) / origSize).toFixed(1);
        
        console.log(`  Original: ${(origSize/1024/1024).toFixed(1)}MB`);
        console.log(`  Optimized: ${(optSize/1024/1024).toFixed(1)}MB`);
        console.log(`  Reduction: ${reduction}%`);
        
        // Replace original with optimized version
        renameSync(`${path}.optimized`, path);
    } catch (err) {
        console.error(`Failed to optimize ${file}: ${err.message}`);
    }
}

async function main() {
    console.log('Optimizing toolchain WASM files...');
    
    // Check if wasm-opt is available
    try {
        execSync('which wasm-opt', { stdio: 'inherit' });
    } catch {
        console.log('wasm-opt not found. Install with: cargo install wasm-opt');
        process.exit(1);
    }
    
    await optimizeWasm('rustc-1.98.1.wasm');
    await optimizeWasm('rustfmt.wasm');
    
    console.log('\nDone! Toolchain optimized.');
}

main().catch(console.error);
