import test from'node:test';
import assert from'node:assert/strict';
import{FrameControl}from'../src/frame-control.mjs';
import{StateStore}from'../src/state-store.mjs';
test('pausing stops frames and freezes the game clock without a time jump on resume',()=>{
 let time=10;const clock=new FrameControl(()=>time);clock.present();clock.pause();time=30;
 assert.equal(clock.canFrame,false);assert.equal(clock.now(),10);
 clock.resume();assert.equal(clock.canFrame,true);assert.equal(clock.now(),10);
 time=31;assert.equal(clock.now(),11);
});
test('a scrub preview can reach its first drawn frame but cannot advance or write updates into state',()=>{
 let time=10;const clock=new FrameControl(()=>time,{preview:true}),store=new StateStore();
 store.init('counter','u8',new Uint8Array([3]));
 assert.equal(clock.canFrame,true);time=20;assert.equal(clock.now(),10);
 // The runner guards its per-frame live_save callback with this flag.
 if(clock.captureUpdates)store.save('counter',new Uint8Array([4]),'4');
 clock.present();assert.equal(clock.canFrame,false);assert.deepEqual(store.snapshot()[0].current,[3]);
 const playback=new FrameControl(()=>time);assert.equal(playback.captureUpdates,true);
});

test('single-frame steps advance a paused clock by 1/60 second and stop after each frame',()=>{
 let time=10;const clock=new FrameControl(()=>time);clock.present();clock.pause();time=100;
 clock.step();assert.equal(clock.beginFrame(),true);assert.equal(clock.lastFrameStepped,true);
 assert.ok(Math.abs(clock.now()-(10+1/60))<1e-9);assert.equal(clock.captureUpdates,true);
 assert.equal(clock.beginFrame(),false);
 clock.step();clock.step();assert.equal(clock.beginFrame(),true);assert.equal(clock.beginFrame(),true);assert.equal(clock.beginFrame(),false);
 const pausedTime=clock.now();clock.resume();assert.ok(Math.abs(clock.now()-pausedTime)<1e-9);
});
test('a newly loaded paused sketch can initialize and present once before waiting',()=>{
 const clock=new FrameControl(()=>10,{paused:true});assert.equal(clock.beginFrame(),true);
 clock.present();assert.equal(clock.beginFrame(),false);assert.equal(clock.captureUpdates,true);
});
