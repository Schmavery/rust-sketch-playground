import{spawn}from'node:child_process';
import{rename,rm}from'node:fs/promises';
import{resolve}from'node:path';
import{fileURLToPath}from'node:url';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const cwd=resolve(root,'toolchain-crates/patcher');
const output=resolve(cwd,'target/patch'),backup=output+'.previous-'+process.pid;
const cargo=process.env.CARGO??'cargo';
let saved=false;
try{
 // Upstream clears target/patch before resolving dependencies. Preserve the last
 // good result if downloading, resolving or applying the diff fails.
 try{await rename(output,backup);saved=true}catch(error){if(error.code!=='ENOENT')throw error}
 await new Promise((resolvePromise,reject)=>{
  const child=spawn(cargo,['run','--release','--locked','--manifest-path',resolve(root,'toolchain-tools/cargo-patch/Cargo.toml'),'--target-dir',resolve(root,'target/cargo-patch-build')],{cwd,stdio:'inherit',env:process.env});
  child.on('error',reject);child.on('exit',code=>code===0?resolvePromise():reject(Error(`cargo-patch exited with code ${code}`)));
 });
 if(saved)await rm(backup,{recursive:true,force:true});
}catch(error){
 await rm(output,{recursive:true,force:true});if(saved)await rename(backup,output);
 console.error(error.message);process.exitCode=1;
}
