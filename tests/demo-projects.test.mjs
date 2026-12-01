import test from'node:test';
import assert from'node:assert/strict';
import{prepareDemoFiles}from'../src/demo-projects.mjs';
import{game2048AnimFiles,legacy2048Anim}from'../src/game-2048-anim.mjs';
const project=source=>({demoKey:'2048 anim',entry:'src/main.rs',files:{'src/main.rs':source},filesOpen:false});
test('the original 2048 animation demo upgrades to editable Rust modules with its sidebar open',()=>{
 const p=project(legacy2048Anim);
 assert.equal(prepareDemoFiles(p),true);
 assert.deepEqual(p.files,game2048AnimFiles);
 assert.equal(p.filesOpen,true);
 assert.equal(prepareDemoFiles(p),false);
});
test('new animation demos receive module files, while edited or personal copies remain intact',()=>{
 assert.equal(prepareDemoFiles(project(game2048AnimFiles['src/main.rs'])),true);
 const edited=project(legacy2048Anim.replace('0.1_f32','0.2_f32')),before=structuredClone(edited);
 assert.equal(prepareDemoFiles(edited),false);assert.deepEqual(edited,before);
 const personal=project(legacy2048Anim);delete personal.demoKey;
 assert.equal(prepareDemoFiles(personal),false);
});
