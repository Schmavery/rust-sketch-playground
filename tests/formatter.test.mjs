import test from'node:test';
import assert from'node:assert/strict';
import{format}from'@scalar/rust-fmt';
import{EditorState}from'@codemirror/state';
import{history,isolateHistory,undo}from'@codemirror/commands';
import{formattingChange}from'../src/formatter.mjs';
test('real rustfmt formats async Rust and external module declarations without needing other project files',async()=>{
 const source='mod board;\n// keep this comment\nasync fn main(){let x=vec![1,2,3];}\n';
 const formatted=await format(source,{edition:'2021',styleEdition:'2021'});
 assert.match(formatted,/async fn main\(\) \{\n    let x = vec!\[1, 2, 3\];/);
 assert.ok(formatted.includes('// keep this comment'));
 assert.equal(await format(formatted,{edition:'2021',styleEdition:'2021'}),formatted);
});
test('reformat is one undoable edit and leaves an already formatted file unchanged',()=>{
 const before='fn main(){let n=1;}\n',after='fn main() {\n    let n = 1;\n}\n';
 let state=EditorState.create({doc:before,extensions:[history()]});
 state=state.update({changes:formattingChange(before,after),annotations:isolateHistory.of('full'),userEvent:'input.format'}).state;
 assert.equal(state.doc.toString(),after);undo({state,dispatch:transaction=>{state=transaction.state}});assert.equal(state.doc.toString(),before);
 assert.equal(formattingChange(after,after),null);
});
test('rustfmt rejects malformed source instead of returning a destructive rewrite',async()=>{
 await assert.rejects(format('fn main( {',{edition:'2021'}),/unclosed|parse/i);
});
