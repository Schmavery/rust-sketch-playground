import{readFile,readdir,writeFile,mkdir,copyFile}from'node:fs/promises';
const rust='/home/minis/.rustup/toolchains/1.98.1-x86_64-unknown-linux-gnu';
async function bundle(base,files,output){const parts=[],index=[];let offset=0;for(const path of files){const data=await readFile(base+'/'+path);index.push({p:path,o:offset,l:data.length});parts.push(data);offset+=data.length}const json=Buffer.from(JSON.stringify({files:index,total:offset})),header=Buffer.alloc(10);header.write('RIWB1\n');header.writeUInt32LE(json.length,6);await writeFile(output,Buffer.concat([header,json,...parts]));console.log(output,offset)}
await mkdir('public/toolchain',{recursive:true});
const libs=rust+'/lib/rustlib/wasm32-wasip1/lib';
let files=(await readdir(libs)).filter(n=>(n.endsWith('.rlib')||n.endsWith('.rmeta')));
for(const n of await readdir(libs+'/self-contained'))files.push('self-contained/'+n);
// Bundle paths follow the sysroot layout while source files live under the target lib.
const base=rust,paths=files.map(n=>'lib/rustlib/wasm32-wasip1/lib/'+n);
await bundle(base,paths,'public/toolchain/sysroot-1.98.1.bundle');
const deps='artifacts/precompiled/wasm32-wasip1/release/deps';
files=(await readdir(deps)).filter(n=>(n.endsWith('.rlib')||n.endsWith('.rmeta'))&&!n.includes('sketch_dependency_manifest'));
await bundle(deps,files,'public/toolchain/macroquad.bundle');
await writeFile('public/toolchain/deps.json',JSON.stringify({macroquad:files.find(n=>n.startsWith('libmacroquad-')),noise:files.find(n=>n.startsWith('libnoise-')&&n.endsWith('.rlib')),files}));
