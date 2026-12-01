import{FrameControl}from'./frame-control.mjs';
import{requiredPlugins}from'./runtime-plugins.mjs';
import{installAssetFiles}from'./asset-files.mjs';
import{fromBase64,toBase64}from'./project-file.mjs';
import{Fd,PreopenDirectory,WASI}from'../public/vendor/browser_wasi_shim/index.js';
import{StateStore}from'./state-store.mjs';
import{hostImports}from'./host-imports.mjs';
let started=false,takeSnapshot=null,control=null,reportStates=null;
window.addEventListener('message',async({source,origin,data})=>{
 if(source!==parent||origin!==location.origin)return;
 if(data.type==='playback'&&control){if(data.paused)control.pause();else control.resume();reportStates?.();return}
 if(data.type==='step'&&control){control.step();return}
 if(data.type==='scrub-pause'&&control){control.pause();parent.postMessage({type:'scrub-snapshot',request:data.request,slots:takeSnapshot()},location.origin);return}
 if(data.type==='scrub-resume'&&control){control.resume();return}
 if(data.type==='snapshot'&&takeSnapshot){parent.postMessage({type:'snapshot',request:data.request,slots:takeSnapshot()},location.origin);return}
 if(data.type!=='start'||started)return;started=true;
 const store=new StateStore(new Map(data.previous.map(s=>[s.name,s]))),dec=new TextDecoder();let instance,last=0,frames=0,presented=false;
 const bytes=(p,n)=>new Uint8Array(instance.exports.memory.buffer,p,n),str=(p,n)=>dec.decode(bytes(p,n));
 takeSnapshot=()=>store.snapshot();
 const report=reportStates=()=>parent.postMessage({type:'states',token:data.token,slots:store.snapshot(),frames},location.origin);
 class Output extends Fd{fd_write(b){const text=dec.decode(b);parent.postMessage({type:'output',token:data.token,text},location.origin);return{ret:0,nwritten:b.length}}}
 const wasi=new WASI(['sketch'],[],[new Output(),new Output(),new Output(),new PreopenDirectory('/sandbox',[])],{debug:false});
 try{
  const module=await WebAssembly.compile(data.bytes),plugins=requiredPlugins(module,window.plugins);
  window.register_plugins(plugins);
  const imports={env:{...window.importObject.env},wasi_snapshot_preview1:wasi.wasiImport};
  control=new FrameControl(imports.env.now,{preview:!!data.scrubPreview,paused:!!data.paused});imports.env.now=()=>control.now();
  const assetBase=data.assetBase??location.href,embedded=new Map((data.assets??[]).map(a=>[a.url,a.bytes]));
  installAssetFiles(imports.env,()=>instance.exports.memory,id=>window.wasm_exports.file_loaded(id),async path=>{
   const url=new URL(path,assetBase).href;let asset;
   if(embedded.has(url))asset=fromBase64(embedded.get(url));else{const response=await fetch(new URL(path,location.href));if(!response.ok)throw Error(`HTTP ${response.status}: ${path}`);asset=new Uint8Array(await response.arrayBuffer())}
   parent.postMessage({type:'asset',token:data.token,url,bytes:toBase64(asset)},location.origin);return asset;
  });
  imports.env.live_frame=()=>{presented=true;control.present()};
  imports.env.live_init=(np,nl,sp,sl,ip,il,op,ol)=>{const slot=store.init(str(np,nl),str(sp,sl),bytes(ip,il));if(!slot.restore)return-1;if(op&&ol>=slot.current.length)bytes(op,slot.current.length).set(slot.current);return slot.current.length};
  imports.env.live_save=(np,nl,bp,bl,vp,vl)=>{if(!control.captureUpdates)return;store.save(str(np,nl),bytes(bp,bl),str(vp,Math.min(vl,2000)));frames++;if(performance.now()-last>200){last=performance.now();report()}};
  instance=await WebAssembly.instantiate(module,hostImports(module,imports.env,imports.wasi_snapshot_preview1));
  window.wasm_exports=instance.exports;window.wasm_memory=instance.exports.memory;
  window.init_plugins(plugins);
  const frame=instance.exports.frame;
  // Rust exports are immutable; miniquad reads the global export object.
  window.wasm_exports={...instance.exports,frame(...args){if(!control.beginFrame())return;try{const value=frame(...args);if(presented)reportReady();if(control.lastFrameStepped)report();return value}catch(e){fail(e)}}};
  let ready=false;function reportReady(){if(!ready){ready=true;parent.postMessage({type:'running',token:data.token},location.origin);report()}}
  function fail(error){parent.postMessage({type:'runtime-error',token:data.token,error:String(error.stack??error)},location.origin)}
  window.addEventListener('error',e=>fail(e.error??e.message));
  wasi.start(instance);

 }catch(error){parent.postMessage({type:'runtime-error',token:data.token,error:String(error.stack??error)},location.origin)}
});
parent.postMessage({type:'frame-ready'},location.origin);
