// Split a RIWB1 bundle into individual crate files
// Usage: node scripts/split-bundle.mjs <bundle-file> <output-dir>

import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, basename } from 'path';

const [bundlePath, outputDir] = process.argv.slice(2);

if (!bundlePath || !outputDir) {
    console.error('Usage: node scripts/split-bundle.mjs <bundle-file> <output-dir>');
    process.exit(1);
}

const data = readFileSync(bundlePath);
const bytes = new Uint8Array(data);

// Parse RIWB1 format
const header = new TextDecoder().decode(bytes.subarray(0, 6));
if (header !== 'RIWB1\n') throw Error('Invalid toolchain bundle');

const n = new DataView(bytes.buffer, bytes.byteOffset + 6, 4).getUint32(0, true);
const index = JSON.parse(new TextDecoder().decode(bytes.subarray(10, 10 + n)));
const base = 10 + n;

// Write each file to output directory
mkdirSync(outputDir, { recursive: true });

for (const f of index.files) {
    const content = bytes.subarray(base + f.o, base + f.o + f.l);
    writeFileSync(`${outputDir}/${f.p}`, Buffer.from(content));
}

console.log(`Split ${index.files.length} files into ${outputDir}`);
