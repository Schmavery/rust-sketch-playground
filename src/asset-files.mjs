// Serve Macroquad's usual file imports from bytes, with no HTTP needed in exports.
export function installAssetFiles(env,getMemory,onLoaded,resolve){
 let nextId=1;const files=new Map(),decoder=new TextDecoder();
 env.fs_load_file=(pointer,length)=>{const path=decoder.decode(new Uint8Array(getMemory().buffer,pointer,length)),id=nextId++;
  Promise.resolve().then(()=>resolve(path)).then(bytes=>{files.set(id,bytes);onLoaded(id)},error=>{files.set(id,null);console.error(`Asset ${path}:`,error);onLoaded(id)});return id;
 };
 env.fs_get_buffer_size=id=>files.get(id)?.length??-1;
 env.fs_take_buffer=(id,pointer,length)=>{const bytes=files.get(id);if(!bytes||bytes.length>length)throw Error('Invalid asset buffer');new Uint8Array(getMemory().buffer,pointer,bytes.length).set(bytes);files.delete(id)};
}
