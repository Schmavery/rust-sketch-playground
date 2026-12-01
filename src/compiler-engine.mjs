import{Fd,File,Directory,PreopenDirectory,WASI}from'../public/vendor/browser_wasi_shim/index.js';
const enc=new TextEncoder(),dec=new TextDecoder();
export function unpack(data){const bytes=new Uint8Array(data);if(dec.decode(bytes.subarray(0,6))!=='RIWB1\n')throw Error('Invalid toolchain bundle');const n=new DataView(bytes.buffer,bytes.byteOffset+6,4).getUint32(0,true),index=JSON.parse(dec.decode(bytes.subarray(10,10+n))),base=10+n;return new Map(index.files.map(f=>[f.p,new File(bytes.subarray(base+f.o,base+f.o+f.l))]));}
function mount(name,files){const root=new Map();for(const[path,file]of files){let m=root;const parts=path.split('/'),last=parts.pop();for(const p of parts){if(!m.has(p))m.set(p,new Map());m=m.get(p)}m.set(last,file)}const dir=m=>[...m].map(([n,v])=>[n,v instanceof Map?new Directory(dir(v)):v]);return new PreopenDirectory(name,dir(root));}
export class CompilerEngine{
 constructor(module,sysroot,deps,manifest){this.module=module;this.sysroot=unpack(sysroot);this.deps=unpack(deps);this.manifest=manifest;}
 async compile(source,{analyze=false,files={},entry="sketch.rs"}={}){
  let log='',stdout='';class Stdout extends Fd{fd_write(bytes){stdout+=dec.decode(bytes);return{ret:0,nwritten:bytes.length}}}
  class Capture extends Fd{fd_write(bytes){log+=dec.decode(bytes);return{ret:0,nwritten:bytes.length}}}
  const projectFiles=new Map(Object.entries({...files,[entry]:source}).map(([path,text])=>[path,new File(enc.encode(text))]));
  const work=mount('/work',projectFiles);
  const args=['rustc','/work/'+entry,'--sysroot','/sysroot','--target','wasm32-wasip1','--edition','2021','-Cpanic=abort','-Copt-level=0','--extern',`macroquad=/deps/${this.manifest.macroquad}`,...(this.manifest.noise?['--extern',`noise=/deps/${this.manifest.noise}`]:[]),'-Ldependency=/deps','-Clink-arg=--allow-undefined','--error-format=json','--json=diagnostic-rendered-ansi',...(analyze?['-Zunpretty=thir-flat']:['-o','/work/sketch.wasm'])];
  const w=new WASI(args,['CLIF2WASM_OBJECT=1','CLIF2WASM_IMPORTS=live_init,live_save,live_frame','RUSTC_BOOTSTRAP=1'],[new Capture(),new Stdout(),new Capture(),new PreopenDirectory('/tmp',[]),mount('/sysroot',this.sysroot),mount('/deps',this.deps),work],{debug:false});
  let exit=1;const start=performance.now();try{const instance=await WebAssembly.instantiate(this.module,{wasi_snapshot_preview1:w.wasiImport});exit=w.start(instance)}catch(e){if(!log.trim())log=String(e)}
  const diagnostics=[];for(const l of log.split('\n')){try{const d=JSON.parse(l);if(d.$message_type==='diagnostic'&&['error','warning'].includes(d.level)){const span=d.spans?.find(s=>s.is_primary);diagnostics.push({level:d.level,message:d.message,line:span?.line_start,col:span?.column_start,rendered:(d.rendered??d.message).replace(/\x1b\[[0-9;]*m/g,'')})}}catch{}}
  const bytes=work.dir.contents.get('sketch.wasm')?.data;
  return{ok:exit===0&&(analyze||!!bytes),stdout,bytes:bytes?.slice(),diagnostics,log,ms:performance.now()-start};
 }
}
