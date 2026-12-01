import{readFile,writeFile}from'node:fs/promises';import{CompilerEngine}from'../src/compiler-engine.mjs';import{transform,typeSerializers}from'../src/transform.mjs';import{examples,exampleFiles}from'../src/examples.mjs';
const module=await WebAssembly.compile(await readFile('public/toolchain/rustc-1.98.1.wasm'));
console.log('Compiler module loaded');
const engine=new CompilerEngine(module,await readFile('public/toolchain/sysroot-1.98.1.bundle'),await readFile('public/toolchain/macroquad.bundle'),JSON.parse(await readFile('public/toolchain/deps.json')));
const runtime=await readFile('src/state-runtime.rs','utf8');
for(const name of process.argv.slice(2).length?process.argv.slice(2):Object.keys(examples)){
 const entry='src/main.rs',files={...exampleFiles[name]??{[entry]:examples[name]}};for(const[path,source]of Object.entries(files))files[path]=path===entry?transform(source,runtime).source:source+'\n'+typeSerializers(source).replaceAll('__live::','crate::__live::');const result=await engine.compile(files[entry],{files,entry});await writeFile('artifacts/browser-compile.log',result.log);console.log(name,{ok:result.ok,ms:result.ms,diagnostics:result.diagnostics});if(result.bytes)await writeFile('artifacts/browser-sketch.wasm',result.bytes);if(!result.ok){console.log(result.log.slice(-9000));process.exitCode=1;break}
}
