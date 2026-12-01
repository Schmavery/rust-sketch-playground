import test from'node:test';import assert from'node:assert/strict';import{StateStore}from'../src/state-store.mjs';
test('preserves only locals whose type and recomputed initial value match',()=>{
 const old=new StateStore();old.init('x','f32',new Uint8Array([1,2]));old.save('x',new Uint8Array([7,8]),'moved');old.init('score','u32',new Uint8Array([0]));old.save('score',new Uint8Array([4]),'4');
 const next=new StateStore(new Map(old.snapshot().map(s=>[s.name,s])));
 assert.equal(next.init('x','f32',new Uint8Array([1,2])).status,'preserved');assert.deepEqual(Array.from(next.slots.get('x').current),[7,8]);
 assert.equal(next.init('score','u64',new Uint8Array([0])).status,'type changed');
 assert.equal(next.init('new','u32',new Uint8Array([0])).status,'new');
 const changed=new StateStore(new Map(old.snapshot().map(s=>[s.name,s])));assert.equal(changed.init('x','f32',new Uint8Array([9,2])).status,'initial changed');
});
test('transient locals reset and snapshots do not alias live Wasm memory',()=>{
 const memory=new Uint8Array([1]);const old=new StateStore();old.init('a','u8',memory);old.save('a',memory,'1');memory[0]=9;assert.deepEqual(old.snapshot()[0].current,[1]);
 const cell=old.init('cell','transient:Cell<u32>',new Uint8Array());assert.equal(cell.restore,false);
 const next=new StateStore(new Map(old.snapshot().map(s=>[s.name,s])));assert.equal(next.init('cell',cell.schema,new Uint8Array()).status,'transient');
});
