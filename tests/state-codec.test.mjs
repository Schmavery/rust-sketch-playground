import test from'node:test';import assert from'node:assert/strict';
import{encodeState,decodeState,applyStateEdit}from'../src/state-codec.mjs';
import{StateStore}from'../src/state-store.mjs';
test('edits use the existing Rust binary layout, including nested fields and exact wide integers',()=>{
 const schema='Player{position:Vec2(f32,f32),color:Color(f32,f32,f32,f32),score:(u32, i64),name:String,flags:Vec<bool>,extra:Option<[u16;2]>,mode:enum Mode{Running,Paused}}';
 const value={position:{x:1.5,y:-2},color:{r:1,g:0,b:0.5,a:1},score:[42,'9223372036854775807'],name:'café 🌿',flags:[true,false],extra:{Some:[1,65535]},mode:'Paused'};
 assert.deepEqual(decodeState(schema,encodeState(schema,value)),value);
 assert.deepEqual(encodeState('Vec2(f32,f32)',{x:1,y:2}),[0,0,128,63,0,0,0,64]);
 assert.deepEqual(encodeState('enum Mode{Running,Paused}','Paused'),[1,0,0,0]);
 assert.equal(decodeState('Option<f32>',[0]),null);
});
test('rejects invalid edits instead of truncating integers, overflowing, or dropping fields',()=>{
 for(const[schema,value]of[['u8',256],['u32',-1],['i32',1.5],['f32',1e100],['bool',1],['String',42],['[u8;2]',[1]],['(u8, u8)',[1,2,3]],['u64',9007199254740992],['u64','18446744073709551616'],['enum Mode{A,B}','C'],['Vec2(f32,f32)',{x:1,y:2,z:3}]])assert.throws(()=>encodeState(schema,value));
 assert.throws(()=>decodeState('u32',[0]));assert.throws(()=>decodeState('bool',[2]));assert.throws(()=>decodeState('bool',[0,1]));
});
test('applies edited bytes after a fresh snapshot, keeps initial bytes and other latest locals',()=>{
 const initial=encodeState('u32',0),current=encodeState('u32',10);
 const old={name:'count',schema:'u32',initial,current,view:'10'};
 const latest=[{...old,current:encodeState('u32',20)},{name:'other',schema:'u32',initial,current:encodeState('u32',99)}];
 const edited=applyStateEdit(latest,{...old,current:encodeState('u32',50)});
 const store=new StateStore(new Map(edited.map(s=>[s.name,s])));
 assert.equal(decodeState('u32',store.init('count','u32',initial).current),50);
 assert.equal(decodeState('u32',store.init('other','u32',initial).current),99);
 assert.deepEqual(edited[0].initial,initial);assert.equal(decodeState('u32',latest[0].current),20);
 assert.throws(()=>applyStateEdit(latest,{...old,schema:'i32'}));assert.throws(()=>applyStateEdit(latest,{...old,initial:[1,0,0,0]}));
});

test('editing one array element keeps siblings from the freshest running snapshot',()=>{
 const schema='[u32;3]',initial=encodeState(schema,[0,0,0]);
 const snapshot=[{name:'values',schema,initial,current:encodeState(schema,[10,200,300])}];
 const edited=applyStateEdit(snapshot,{name:'values',schema,initial,patch:{path:[0],value:77}});
 assert.deepEqual(decodeState(schema,edited[0].current),[77,200,300]);
 assert.throws(()=>applyStateEdit(snapshot,{name:'values',schema,initial,patch:{path:[3],value:77}}));
});

test('color channel edits preserve the freshest opacity and unrelated struct fields',()=>{
 const schema='Sprite{tint:Color(f32,f32,f32,f32),score:u32}',value={tint:{r:1,g:0,b:0,a:0.5},score:42};
 const initial=encodeState(schema,value),snapshot=[{name:'sprite',schema,initial,current:initial}];
 const edited=applyStateEdit(snapshot,{name:'sprite',schema,initial,patch:{path:['tint','g'],value:1}});
 assert.deepEqual(decodeState(schema,edited[0].current),{tint:{r:1,g:1,b:0,a:0.5},score:42});
});
