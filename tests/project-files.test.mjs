import test from'node:test';
import assert from'node:assert/strict';
import{projectItems,readProjectImports,normalizeNewPath}from'../src/project-files.mjs';
import{storedLibrary}from'../src/project-storage.mjs';
import{resetDemoProject}from'../src/demo-projects.mjs';
import{examples,exampleFiles}from'../src/examples.mjs';
const project=()=>({id:'custom',entry:'src/main.rs',baseUrl:'https://test/projects/1/',files:{'src/z.rs':'','src/main.rs':'main','src/a.rs':''},assets:[{path:'assets/z.png',url:'https://test/z',bytes:'AQID'},{path:'assets/a.txt',url:'https://test/a',bytes:''}]});
const file=(name,text)=>({name,size:text.length,type:name.endsWith('.png')?'image/png':'text/plain',text:async()=>text,arrayBuffer:async()=>new TextEncoder().encode(text).buffer});
test('unified files put the entry first, sorted Rust sources next and sorted assets last',()=>{
 assert.deepEqual(projectItems(project()).map(i=>i.path),['src/main.rs','src/a.rs','src/z.rs','assets/a.txt','assets/z.png']);
 assert.equal(normalizeNewPath('game.rs'),'src/game.rs');assert.equal(normalizeNewPath('cat.png'),'cat.png');
 assert.throws(()=>normalizeNewPath('../escape.rs'));
});
test('mixed imports read Rust into source and other files into local project assets atomically',async()=>{
 const p=project(),before=structuredClone(p);const next=await readProjectImports(p,[file('game.rs','pub fn f() {}'),file('cat.png','PNG')]);
 assert.equal(next.files['src/game.rs'],'pub fn f() {}');assert.equal(next.assets.at(-1).path,'cat.png');assert.equal(next.assets.at(-1).bytes,'UE5H');assert.deepEqual(p,before);
 await assert.rejects(readProjectImports(p,[file('new.rs',''),file('main.rs','overwrite')]),/already exists/);assert.deepEqual(p,before);
});
test('stored libraries retain custom edits but exclude edited demo records',()=>{
 const custom=project(),demo={...project(),id:'demo',demoKey:'2048 anim'};demo.files={'src/main.rs':'edited demo'};
 const stored=storedLibrary({currentId:'demo',projects:[custom,demo],trash:[]});assert.equal(stored.currentDemo,'2048 anim');assert.deepEqual(stored.projects,[custom]);
 assert.equal(storedLibrary({currentId:'custom',projects:[custom,demo]}).currentDemo,null);
});
test('entering a demo rebuilds original source and assets while custom projects remain unchanged',()=>{
 const edited={...project(),demoKey:'2048 anim',name:'renamed',files:{'src/main.rs':'modified'}};
 const fresh=resetDemoProject(edited,examples,exampleFiles);assert.deepEqual(fresh.files,exampleFiles['2048 anim']);assert.deepEqual(fresh.assets,[]);assert.equal(fresh.name,'2048 anim');
 const custom=project();assert.equal(resetDemoProject(custom,examples,exampleFiles),custom);
});

test('project size includes UTF-8 source bytes as well as embedded file bytes',async()=>{
 const{projectByteSize}=await import('../src/project-files.mjs');
 assert.equal(projectByteSize({files:{'src/main.rs':'é'},assets:[{bytes:'AQID'}]}),5);
});
