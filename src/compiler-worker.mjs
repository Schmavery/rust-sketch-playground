import{CompilerEngine}from'./compiler-engine.mjs';
import{parseTypeInfo}from'./type-info.mjs';
let engine;
let tasks=Promise.resolve();self.onmessage=event=>{tasks=tasks.then(()=>handle(event))};
async function handle({data}){try{
 if(data.type==='init'){
  const get=async(url,label)=>{self.postMessage({type:'status',text:`Loading ${label}…`});const r=await fetch(url,{cache:"no-cache"});if(!r.ok)throw Error(`${label}: HTTP ${r.status}`);return r.arrayBuffer()};
  const[module,sysroot,deps,manifest]=await Promise.all([get('./toolchain/rustc-1.98.1.wasm','browser compiler').then(b=>WebAssembly.compile(b)),get('./toolchain/sysroot-1.98.1.bundle','Rust standard library'),get('./toolchain/macroquad.bundle','precompiled Macroquad'),fetch('./toolchain/deps.json',{cache:'no-cache'}).then(r=>r.json())]);
  engine=new CompilerEngine(module,sysroot,deps,manifest);self.postMessage({type:'ready'});
 }else if(data.type==='compile'||data.type==='export'){
  const result=await engine.compile(data.source,{files:data.files,entry:data.entry});self.postMessage({type:data.type==='export'?'export-result':'result',id:data.id,result},result.bytes?[result.bytes.buffer]:[]);
  if(result.ok&&data.mapping){let types=[];try{const analysis=await engine.compile(data.source,{analyze:true,files:data.files,entry:data.entry});if(analysis.ok)types=parseTypeInfo(analysis.stdout,data.analysisSource??data.source,data.mapping,data.analysisFile??data.entry)}catch{}self.postMessage({type:'types',id:data.id,types})}
 }
 }catch(error){self.postMessage({type:'error',id:data.id,error:String(error.stack??error)})}};
