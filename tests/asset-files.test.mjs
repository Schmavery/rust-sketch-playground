import test from'node:test';import assert from'node:assert/strict';import{installAssetFiles}from'../src/asset-files.mjs';
test('asset file imports read embedded bytes and notify Rust asynchronously without network access',async()=>{
 const memory=new WebAssembly.Memory({initial:1}),env={};const path=new TextEncoder().encode('assets/bird.png');new Uint8Array(memory.buffer).set(path,10);
 let notify;const loaded=new Promise(resolve=>notify=resolve);let returned=false;
 installAssetFiles(env,()=>memory,id=>{assert.ok(returned);notify(id)},async name=>{assert.equal(name,'assets/bird.png');return new Uint8Array([1,2,255])});
 const id=env.fs_load_file(10,path.length);returned=true;assert.equal(await loaded,id);assert.equal(env.fs_get_buffer_size(id),3);env.fs_take_buffer(id,100,3);assert.deepEqual([...new Uint8Array(memory.buffer,100,3)],[1,2,255]);assert.equal(env.fs_get_buffer_size(id),-1);
});
