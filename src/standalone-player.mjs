import{requiredPlugins}from'./runtime-plugins.mjs';
import{Fd,PreopenDirectory,WASI}from'../public/vendor/browser_wasi_shim/index.js';
import{hostImports}from'./host-imports.mjs';
import{installAssetFiles}from'./asset-files.mjs';
import{fromBase64,validateProject,PROJECT_ELEMENT}from'./project-file.mjs';
const status=document.querySelector('#game-status');
function fail(error){status.textContent=String(error.message??error);console.error(error)}
try{
 const project=validateProject(JSON.parse(document.getElementById(PROJECT_ELEMENT).textContent));
 document.title=project.name;
 const assets=new Map(project.assets.map(a=>[a.url,fromBase64(a.bytes)]));
 class Output extends Fd{fd_write(bytes){console.log(new TextDecoder().decode(bytes));return{ret:0,nwritten:bytes.length}}}
 const wasi=new WASI(['game'],[],[new Output(),new Output(),new Output(),new PreopenDirectory('/sandbox',[])]);
 const module=await WebAssembly.compile(fromBase64(project.wasm));
 const plugins=requiredPlugins(module,window.plugins);window.register_plugins(plugins);
 const env={...window.importObject.env};let instance;
 env.live_init=()=>-1;env.live_save=()=>{};env.live_frame=()=>{status.textContent=''};
 installAssetFiles(env,()=>instance.exports.memory,id=>window.wasm_exports.file_loaded(id),async path=>{const url=new URL(path,project.baseUrl).href;const bytes=assets.get(url);if(!bytes)throw Error(`Asset was not embedded: ${path}`);return bytes});
 instance=await WebAssembly.instantiate(module,hostImports(module,env,wasi.wasiImport));
 window.wasm_exports=instance.exports;window.wasm_memory=instance.exports.memory;
 window.init_plugins(plugins);
 window.addEventListener('error',e=>fail(e.error??e.message));
 const frame=instance.exports.frame;window.wasm_exports={...instance.exports,frame(...args){try{return frame(...args)}catch(error){fail(error)}}};
 wasi.start(instance);status.textContent='';document.getElementById('glcanvas').focus();
}catch(error){fail(error)}
