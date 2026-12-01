import test from'node:test';
import assert from'node:assert/strict';
import{prepareDemoAssets}from'../src/demo-assets.mjs';
import{examples}from'../src/examples.mjs';
const old='https://raw.githubusercontent.com/bsansouci/reprocessing-example/livestream-flappybird/assets/flappy.png';
const project=source=>({baseUrl:'https://editor.test/projects/1/',files:{'src/main.rs':source},assets:[]});
test('game demo dependencies become embedded local assets and existing cached bytes migrate without fetching',async()=>{
 const p=project(`load_texture("${old}")`);p.assets=[{url:old,bytes:'AQID'}];
 await prepareDemoAssets(p,()=>{throw Error('Must use cached bytes')});
 assert.equal(p.files['src/main.rs'],'load_texture("flappy.png")');
 assert.deepEqual(p.assets,[{path:'flappy.png',url:p.baseUrl+'flappy.png',mime:'image/png',bytes:'AQID'}]);
});
test('new demos seed bundled files once and preserve user replacements',async()=>{
 const p=project(examples['2048 anim']);let reads=0;
 const read=async path=>{assert.equal(path,'/demo-assets/clear-sans.bold.ttf');reads++;return new Uint8Array([1,2,3])};
 await prepareDemoAssets(p,read);p.assets[0].bytes='BAUG';
 assert.equal(await prepareDemoAssets(p,read),false);
 assert.equal(reads,1);assert.equal(p.assets[0].bytes,'BAUG');
 assert.ok(!examples['2048 anim'].includes('raw.githubusercontent.com'));
 assert.ok(!examples['Flappy Bird'].includes('raw.githubusercontent.com'));
});
test('web asset demo remains remote and is not seeded with a bundled image',async()=>{
 const p=project(examples['Web asset']);
 assert.ok(examples['Web asset'].includes('format=png'));
 assert.equal(await prepareDemoAssets(p,()=>{throw Error('No bundled dependency expected')}),false);
 assert.deepEqual(p.assets,[]);
});
