import test from'node:test';
import assert from'node:assert/strict';
import{EditorState,EditorSelection}from'@codemirror/state';
import{nextOccurrenceSelection}from'../src/editor-selection.mjs';
const create=(doc,selection)=>EditorState.create({doc,selection,extensions:[EditorState.allowMultipleSelections.of(true)]});
const next=state=>state.update({selection:nextOccurrenceSelection(state)}).state;
test('Cmd+D first selects the word, then adds occurrences and wraps without duplicating selections',()=>{
 let state=create('cat dog cat cat',EditorSelection.cursor(9));
 state=next(state);assert.deepEqual(state.selection.ranges.map(r=>[r.from,r.to]),[[8,11]]);
 state=next(state);assert.equal(state.selection.main.from,12);
 state=next(state);assert.equal(state.selection.main.from,0);
 assert.equal(state.selection.ranges.length,3);
 const all=state.selection;assert.equal(nextOccurrenceSelection(state),all);
});
test('explicit selections match literal text, preserve other selections and skip overlapping occurrences',()=>{
 let state=create('aaaa aaaa',EditorSelection.range(0,3));state=next(state);
 assert.deepEqual(state.selection.ranges.map(r=>[r.from,r.to]),[[0,3],[5,8]]);
 state=create('a.b a.b axb',EditorSelection.range(0,3));state=next(state);
 assert.equal(state.selection.main.from,4);
 assert.equal(nextOccurrenceSelection(state),state.selection);
});
test('Cmd+D on whitespace leaves the selection unchanged',()=>{
 const state=create('   ',EditorSelection.cursor(1));assert.equal(nextOccurrenceSelection(state),state.selection);
});

test('selecting the word at the main cursor retains other cursors',()=>{
 const state=create('cat dog',EditorSelection.create([EditorSelection.cursor(1),EditorSelection.cursor(5)],1));
 const selection=nextOccurrenceSelection(state);
 assert.deepEqual(selection.ranges.map(r=>[r.from,r.to]),[[1,1],[4,7]]);
});
