import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{transform}from'../src/transform.mjs';import{examples}from'../src/examples.mjs';
const runtime=readFileSync(new URL('../src/state-runtime.rs',import.meta.url),'utf8');
test('tracks pre-loop mutable locals and leaves ordinary Macroquad drawing calls intact',()=>{const r=transform(examples['Bouncing ball'],runtime);assert.deepEqual(r.locals,['position','velocity']);assert.ok(r.source.includes('draw_circle(position.x, position.y, radius, SKYBLUE)'));assert.ok(r.source.includes('high_dpi:true'));assert.equal(r.source.split('\nfn main()')[0].split('\n').length,examples['Bouncing ball'].split('\n').length);});
test('rejects shadowing rather than restoring a different binding',()=>{const s=examples['Bouncing ball'].replace('let radius','let mut position = vec2(0.0, 0.0);\n    let radius');assert.throws(()=>transform(s,runtime),/shadowed binding position/)});
test('generates field-aware serialization for a named struct without requiring a State wrapper',()=>{const r=transform(examples['Custom state'],runtime);assert.deepEqual(r.locals,['player','scratch']);assert.ok(r.source.includes('impl __live::Serial for Player'));assert.ok(r.source.includes('Player{{position:{},clicks:{}}}'));});

test('serializes unit enums by declaration order and leaves payload enums transient',()=>{
 const source='enum Mode { Running = 10, Paused = 20 } enum Payload { Number(i32) }\n#[macroquad::main("Enums")] async fn main(){let mut mode=Mode::Running; loop{next_frame().await;}}';
 const result=transform(source,'');
 assert.match(result.source,/impl __live::Serial for Mode/);
 assert.match(result.source,/enum Mode\{Running,Paused\}/);
 assert.match(result.source,/Self::Running=>0,Self::Paused=>1/);
 assert.doesNotMatch(result.source,/impl __live::Serial for Payload/);
});

test('export compiles the same sketch without per-frame persistence captures',()=>{
 const result=transform(examples['Bouncing ball'],runtime,{preserve:false});assert.deepEqual(result.locals,[]);assert.ok(result.source.includes('draw_circle(position.x, position.y, radius, SKYBLUE)'));assert.ok(!result.source.includes('Capture(&position)'));
});

test('stateless sketches keep frame control without generating an unused capture import',()=>{
 const result=transform(examples['Macroquad · Shapes'],runtime);
 assert.deepEqual(result.locals,[]);
 assert.ok(!result.source.includes('use __live::Slot as _;'));
 assert.ok(result.source.includes('__live::frame_ready();'));
});

test('uninitialized pre-loop locals are not read by persistence captures',()=>{
 const result=transform(examples['Macroquad · Asteroids'],runtime);
 assert.ok(!result.locals.includes('screen_center'));
 assert.ok(result.locals.includes('ship'));
 assert.ok(!result.source.includes('Capture(&screen_center)'));
});
