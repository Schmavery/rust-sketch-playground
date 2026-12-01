// The CLIF backend currently preserves some Rust v0 symbol names for foreign
// functions. Bind only an exact, length-prefixed final identifier to an existing
// host function. This does not stub missing imports or implement any graphics.
export function hostImports(module,env,wasi){
 const resolved={...env};
 for(const item of WebAssembly.Module.imports(module)){
  if(item.module!=='env'||typeof resolved[item.name]==='function')continue;
  const candidates=Object.keys(env).filter(name=>typeof env[name]==='function'&&item.name.startsWith('_R')&&item.name.endsWith(String(name.length)+name));
  if(candidates.length!==1)throw Error(`Missing host import: ${item.module}.${item.name}`);
  resolved[item.name]=env[candidates[0]];
 }
 return{env:resolved,wasi_snapshot_preview1:wasi};
}
