import test from'node:test';
import assert from'node:assert/strict';
import{repositoryExamples}from'../src/docs-examples.mjs';
import{readFile}from'node:fs/promises';
const entries=[{name:'load_texture',path:'texture::load_texture'},{name:'Color::new',path:'color::Color::new'}];
test('repository examples use syntax references, ignore prose and merge nearby call sites',()=>{
 const source='// load_texture("ignored")\nfn main() {\n let s = "load_texture";\n load_texture("cat.png");\n load_texture("dog.png");\n Color::new(1., 0., 0., 1.);\n}\n';
 const found=repositoryExamples(entries,{'examples/test.rs':source});
 assert.equal(found.get('texture::load_texture').length,1);
 const sample=found.get('texture::load_texture')[0];assert.equal(sample.line,4);assert.equal(sample.file,'examples/test.rs');
 assert.ok(sample.code.includes('dog.png'));assert.equal(found.get('color::Color::new')[0].line,6);
});
test('the generated font reference includes the pinned repository examples',async()=>{
 const data=JSON.parse(await readFile('public/macroquad-docs.json','utf8'));
 const entry=data.entries.find(e=>e.name==='load_ttf_font');
 assert.ok(entry.examples.some(e=>e.file==='examples/default_font.rs'&&e.line===5&&e.code.includes('load_ttf_font(')));
 assert.ok(entry.examples.some(e=>e.file==='examples/text_measures.rs'&&e.line===80));
});

test('generated module overviews retain the module declaration and inner Rust docs',async()=>{
 const data=JSON.parse(await readFile('public/macroquad-docs.json','utf8'));
 assert.equal(data.modules.time.signature,'pub mod time;');
 assert.match(data.modules.time.docs,/system time access/);
});

test('bundled standard references include primitive types, Option examples and method definitions',async()=>{
 const data=JSON.parse(await readFile('public/stdlib-docs.json','utf8'));
 const usize=data.entries.find(e=>e.name==='usize');assert.equal(usize.kind,'primitive');assert.match(usize.docs,/pointer|memory|size/i);
 const option=data.entries.find(e=>e.name==='Option');assert.equal(option.kind,'enum');assert.match(option.signature,/Some/);assert.match(option.docs,/```rust/);
 assert.ok(data.entries.find(e=>e.name==='Option::unwrap'));
});
