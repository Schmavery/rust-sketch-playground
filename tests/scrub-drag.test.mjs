import test from'node:test';
import assert from'node:assert/strict';
import{startScrubDrag}from'../src/scrub-drag.mjs';
const emit=(target,type,props={})=>target.dispatchEvent(Object.assign(new Event(type),props));
function fixture(){const doc=new EventTarget(),handle=new EventTarget();doc.defaultView=new EventTarget();handle.ownerDocument=doc;handle.setPointerCapture=()=>{};handle.releasePointerCapture=()=>{};const values=[];let ended=0;const begin=()=>startScrubDrag(handle,{clientX:100,pointerId:1},{move:n=>values.push(n),finish:()=>ended++});return{doc,handle,values,begin,get ended(){return ended}}}
test('scrubbing uses ordinary pointer capture and never requests pointer lock',()=>{
 const f=fixture();f.handle.requestPointerLock=()=>{throw Error('Must not request pointer lock')};f.begin();
 emit(f.handle,'pointermove',{clientX:120});emit(f.handle,'pointermove',{clientX:141});assert.deepEqual(f.values,[20,41]);
 emit(f.handle,'pointerup');emit(f.doc,'mouseup');assert.equal(f.ended,1);
 emit(f.handle,'pointermove',{clientX:200});assert.deepEqual(f.values,[20,41]);
});
test('capture loss or leaving the window finishes once so scrub playback can resume',()=>{
 for(const type of ['lostpointercapture','pointercancel','blur']){const f=fixture();f.begin();emit(type==='blur'?f.doc.defaultView:f.handle,type);emit(f.doc,'mouseup');assert.equal(f.ended,1)}
});
