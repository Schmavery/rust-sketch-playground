import test from'node:test';
import assert from'node:assert/strict';
import{indexTypeDefinitions,localTypeDefinition,standardTypeUrl,typeTokens}from'../src/hover-types.mjs';
const files={'src/main.rs':'mod board; use board::{Motion, Phase as Animation}; enum State { Ready } fn main() {}','src/board.rs':'pub struct Motion { pub x: f32 } pub enum Phase { Idle }','src/other.rs':'pub struct Motion { pub y: f32 }'};
const definitions=indexTypeDefinitions(files,'src/main.rs');
const resolve=name=>localTypeDefinition(definitions,name,'src/main.rs',files['src/main.rs'].length-2,files['src/main.rs']);
test('local types resolve declarations, qualified cross-file names and explicit import aliases',()=>{
 assert.equal(resolve('State').file,'src/main.rs');
 assert.equal(resolve('board::Motion').file,'src/board.rs');
 assert.equal(resolve('Motion').file,'src/board.rs');
 assert.equal(resolve('Animation').name,'Phase');
 const motion=resolve('Motion');assert.equal(files[motion.file].slice(motion.from,motion.to),'Motion');
 assert.equal(localTypeDefinition(definitions,'Motion','src/missing.rs',0,''),null);
});
test('nested generic types produce independently linkable standard and user types',()=>{
 assert.deepEqual(typeTokens('Option<board::Motion>').map(t=>t.text),['Option','board::Motion']);
 assert.equal(standardTypeUrl('Option'),'https://doc.rust-lang.org/std/option/enum.Option.html');
 assert.equal(standardTypeUrl('core::option::Option'),'https://doc.rust-lang.org/std/option/enum.Option.html');
 assert.equal(standardTypeUrl('usize'),'https://doc.rust-lang.org/std/primitive.usize.html');
 assert.equal(standardTypeUrl('custom::Option'),null);
 assert.equal(resolve('core::option::Option'),null);
});
test('same-file block types prefer the containing scope and do not jump to a sibling function',()=>{
 const source='fn first() { enum Local { A } let a = Local::A; } fn second() { enum Local { B } let b = Local::B; }';
 const index=indexTypeDefinitions({'src/main.rs':source},'src/main.rs');
 const position=source.indexOf('let b');const found=localTypeDefinition(index,'Local','src/main.rs',position,source);
 assert.equal(found.from,source.lastIndexOf('Local {'));
});

test('project functions resolve in the current file and through cross-file imports',()=>{
 const source='mod drawing; use drawing::draw_tile; fn main() { helper(); draw_tile(); } fn helper() {}';
 const files={'src/main.rs':source,'src/drawing.rs':'pub fn draw_tile() {}'};
 const index=indexTypeDefinitions(files,'src/main.rs');
 const helper=localTypeDefinition(index,'helper','src/main.rs',source.indexOf('helper();'),source);
 assert.equal(helper.kind,'function');assert.equal(source.slice(helper.from,helper.to),'helper');
 assert.equal(localTypeDefinition(index,'draw_tile','src/main.rs',source.indexOf('draw_tile();'),source).file,'src/drawing.rs');
});
test('suffixed integer and float literals have hover types even without compiler spans',async()=>{
 const{literalType}=await import('../src/hover-types.mjs');
 assert.equal(literalType('16_usize','Integer'),'usize');assert.equal(literalType('0xff_u32','Integer'),'u32');
 assert.equal(literalType('1.5_f32','Float'),'f32');assert.equal(literalType('true','Boolean'),'bool');
 assert.equal(literalType('a_usize','Identifier'),null);
});

test('value navigation resolves local declarations and parameters with shadowing',async()=>{
 const{localValueDefinition}=await import('../src/hover-types.mjs');
 const source='fn f(x: f32) { let y = x; { let y = 2.; draw(y); } draw(y); }';
 assert.equal(localValueDefinition(source,'x',source.indexOf('= x')+2).from,source.indexOf('x:'));
 assert.equal(localValueDefinition(source,'y',source.indexOf('draw(y)')+5).from,source.lastIndexOf('let y')+4);
 assert.equal(localValueDefinition(source,'y',source.lastIndexOf('draw(y)')+5).from,source.indexOf('let y')+4);
 assert.equal(localValueDefinition(source,'missing',source.length),null);
});
