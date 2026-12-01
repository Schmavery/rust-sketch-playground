import test from'node:test';import assert from'node:assert/strict';
import{displayNumber,scrubNumber}from'../src/state-numbers.mjs';
test('fractional pointer coordinates always produce whole integer edits within bounds',()=>{
 for(const kind of['i8','u8','i16','u16','i32','u32','isize','usize']){
  for(const pixels of[-100000000000,-2.75,-0.2,0,0.2,1.75,100000000000])assert.ok(Number.isInteger(scrubNumber(kind,5,pixels)));
 }
 assert.equal(scrubNumber('i32',5,1.75),7);assert.equal(scrubNumber('u8',0,-20),0);assert.equal(scrubNumber('i32',2147483640,100),2147483647);assert.equal(scrubNumber('i32',-2147483640,-100),-2147483648);
 assert.equal(scrubNumber('u64','18446744073709551614',5.5),'18446744073709551615');assert.equal(scrubNumber('i64','-9223372036854775807',-5.5),'-9223372036854775808');
});
test('float displays have at most three decimal places without mutating stored values',()=>{
 const stored=1.23456789;assert.equal(displayNumber(stored,'f32'),'1.235');assert.equal(stored,1.23456789);
 assert.equal(displayNumber(120,'f64'),'120');assert.equal(displayNumber(-0.00001,'f32'),'0');assert.equal(displayNumber('9223372036854775807','i64'),'9223372036854775807');
 assert.equal(scrubNumber('f32',1.2345,0.333),1.268);assert.equal(scrubNumber('f64',1,1.5,{altKey:true}),1.002);
});
