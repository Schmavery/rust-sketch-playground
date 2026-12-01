import test from'node:test';
import assert from'node:assert/strict';
import{uniqueDocs,docGroups,methodsFor,searchDocs}from'../src/docs-model.mjs';
import{codeSegments}from'../src/docs-code.mjs';
const entries=[
 {id:1,name:'Color',path:'color::Color',module:'color',kind:'struct',docs:''},
 {id:2,name:'Color::new',path:'color::Color::new',module:'color',kind:'function',docs:'Create a color'},
 {id:3,name:'draw_circle',path:'shapes::draw_circle',module:'shapes',kind:'function',docs:'Draw a circle'}
];
test('documentation hierarchy keeps associated functions under their owning type',()=>{
 assert.deepEqual(docGroups(entries.filter(e=>e.module==='color')).map(g=>g.name),['Types']);
 assert.deepEqual(methodsFor(entries,entries[0]),[entries[1]]);
 assert.deepEqual(searchDocs(entries,'create color'),[entries[1]]);
 assert.equal(uniqueDocs([...entries,{...entries[0],docs:'Color docs'}]).length,3);
 assert.equal(uniqueDocs([...entries,{...entries[0],docs:'Color docs'}]).find(e=>e.id===1).docs,'Color docs');
});
test('Rust examples highlight tokens and link types, associated functions and free functions',()=>{
 const source='let c = Color::new(1.0, 0.0, 0.0, 1.0); draw_circle(0.0, 0.0, 5.0, c); // Color';
 const segments=codeSegments(source,entries,'shapes');
 assert.equal(segments.map(s=>s.text).join(''),source);
 assert.deepEqual(segments.filter(s=>s.entry).map(s=>s.entry.name),['Color','Color::new','draw_circle']);
 assert.ok(segments.some(s=>s.text==='let'&&s.className.includes('keyword')));
 assert.ok(!segments.find(s=>s.text.includes('// Color'))?.entry);
});

test('editor hover resolves compiler functions and variable types without linking shadowed APIs or comments',async()=>{
 const{resolveHoverDoc}=await import('../src/docs-code.mjs');
 const resolve=(source,word,type)=>{const from=source.indexOf(word);return resolveHoverDoc(entries,source,from,from+word.length,type)};
 assert.equal(resolve('draw_circle(1.0);','draw_circle','fn macroquad::shapes::draw_circle'),entries[2]);
 assert.equal(resolve('draw_circle();','draw_circle','fn sketch::draw_circle'),null);
 assert.equal(resolve('let tint = WHITE;','tint','Color'),entries[0]);
 assert.equal(resolve('let draw_circle = 3;','draw_circle','i32'),null);
 assert.equal(resolve('Color::new(1.0);','Color',null),entries[0]);
 assert.equal(resolve('Color::new(1.0);','new','fn macroquad::color::{impl#0}::new'),entries[1]);
 assert.equal(resolve('// draw_circle','draw_circle',null),null);
 assert.equal(resolve('let s = "Color";','Color',null),null);
});

test('compiler impl paths resolve methods by module without confusing identically named methods',async()=>{
 const{resolveHoverDoc}=await import('../src/docs-code.mjs');
 const font={name:'Font::set_filter',path:'text::Font::set_filter',module:'text',kind:'function'},texture={...font,name:'Texture2D::set_filter',path:'texture::Texture2D::set_filter',module:'texture'};
 const source='font.set_filter(FilterMode::Linear);',from=source.indexOf('set_filter');
 const resolve=list=>resolveHoverDoc(list,source,from,from+10,'fn macroquad::text::{impl#2}::set_filter');
 assert.equal(resolve([font,texture]),font);
 assert.equal(resolve([texture]),null);
 assert.equal(resolve([font,{...font,name:'Other::set_filter',path:'text::Other::set_filter'}]),null);
});

test('numeric impl methods use the inferred receiver for docs and readable hovers',async()=>{
 const{resolveHoverDoc,methodReceiverRange,hoverDisplayType}=await import('../src/docs-code.mjs');
 const unsigned={name:'u32::saturating_sub',path:'std::primitive::u32::saturating_sub',module:'std::primitive',kind:'function',library:'std'},signed={...unsigned,name:'i32::saturating_sub',path:'std::primitive::i32::saturating_sub'};
 const source='fn main(){ game.moves.saturating_sub(1); }',from=source.indexOf('saturating_sub'),type='fn core::num::{impl#8}::saturating_sub';
 const range=methodReceiverRange(source,from);
 assert.equal(source.slice(range.from,range.to),'game.moves');
 assert.equal(resolveHoverDoc([unsigned,signed],source,from,from+14,type,'u32'),unsigned);
 assert.equal(resolveHoverDoc([unsigned,signed],source,from,from+14,type,'&mut i32'),signed);
 assert.equal(resolveHoverDoc([unsigned,signed],source,from,from+14,type),null);
 assert.equal(hoverDisplayType(type,'u32',unsigned),'fn u32::saturating_sub');
 assert.equal(hoverDisplayType(type,null,unsigned),'fn u32::saturating_sub');
 assert.ok(!hoverDisplayType(type,null,null).includes('{impl#'));
 assert.equal(hoverDisplayType('fn sketch::helper',null,null),'fn sketch::helper');
 const associated='u32::saturating_sub(3, 1)';
 assert.equal(resolveHoverDoc([unsigned,signed],associated,5,19,type),unsigned);
 assert.equal(methodReceiverRange(associated,5),null);
});
