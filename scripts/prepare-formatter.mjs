import{readFile,writeFile,mkdir}from'node:fs/promises';
import{brotliDecompressSync}from'node:zlib';
import{build}from'esbuild';
export async function prepareFormatterAsset(){await mkdir('public/toolchain',{recursive:true});await writeFile('public/toolchain/rustfmt.wasm',brotliDecompressSync(await readFile(new URL('../node_modules/@scalar/rust-fmt/rust_fmt.wasm.br',import.meta.url))))}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){await prepareFormatterAsset();await build({entryPoints:['src/formatter-worker.mjs'],outfile:'public/formatter-worker.js',bundle:true,format:'esm',platform:'browser',logLevel:'warning'});console.log('Prepared browser rustfmt.')}
