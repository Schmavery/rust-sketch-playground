import test from'node:test';
import assert from'node:assert/strict';
import{macroquadExamples}from'../src/macroquad-examples.mjs';
import{examples,exampleMeta}from'../src/examples.mjs';
import{prepareDemoAssets}from'../src/demo-assets.mjs';
import{readFile}from'node:fs/promises';
test('official examples are available as eleven plain Macroquad sketches',()=>{
 assert.equal(Object.keys(macroquadExamples).length,11);
 for(const[name,source]of Object.entries(macroquadExamples)){assert.equal(examples[name],source);assert.equal(exampleMeta[name].aspect,4/3);assert.match(source,/#\[macroquad::main/);assert.ok(!source.includes('"examples/'));assert.ok(!source.includes('"./examples/'))}
});
test('official textured and text demos include their local dependencies and font license',async()=>{
 const dependencies={'Macroquad · UI':['ferris.png'],'Macroquad · Text':['DancingScriptRegular.ttf','OFL-1.1.txt'],'Macroquad · Textures':['ferris.png'],'Macroquad · 3D':['ferris.png','rust.png']};
 for(const name of Object.keys(macroquadExamples)){
  const project={files:{'src/main.rs':macroquadExamples[name]},assets:[],baseUrl:'https://editor.test/projects/1/'};
  await prepareDemoAssets(project,path=>readFile('public'+path));
  assert.deepEqual(project.assets.map(a=>a.path).sort(),(dependencies[name]??[]).sort(),name);
 }
});
