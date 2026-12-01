import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {instance} = await WebAssembly.instantiate(await readFile('artifacts/integer-regressions.wasm'));
const f = instance.exports;
let checks=0;
function check(name,a,b,expected) {
  const actual = name.endsWith('64') ? f[name](BigInt.asIntN(64,a),BigInt.asIntN(64,b)) : BigInt(f[name](Number(a),Number(b)) >>> 0);
  assert.equal(actual,expected,`${name}(${a}, ${b})`); checks++;
}
for (let n=0;n<256;n++) {
  check('uextend8',BigInt(n),0n,BigInt(n));
  check('sextend8',BigInt(n),0n,BigInt.asUintN(16,BigInt.asIntN(8,BigInt(n))));
}
let seed=0x78dc3911n;
function random(){seed=BigInt.asUintN(64,seed*6364136223846793005n+1442695040888963407n);return seed;}
for(const width of [8,16]) {
  const w=BigInt(width), mask=(1n<<w)-1n;
  const values=width===8?Array.from({length:256},(_,i)=>BigInt(i)):[0n,1n,127n,128n,255n,256n,32767n,32768n,65535n,...Array.from({length:512},()=>random()&mask)];
  for(const a of values) for(let amount=0;amount<=width*2+1;amount++) {
    const b=BigInt(amount), k=b&(w-1n), inv=(w-k)&(w-1n);
    check(`rotl${width}`,a,b,((a<<k)|(a>>inv))&mask);
    check(`rotr${width}`,a,b,((a>>k)|(a<<inv))&mask);
    check(`ishl${width}`,a,b,(a<<k)&mask);
    check(`ushr${width}`,a,b,a>>k);
    check(`sshr${width}`,a,b,BigInt.asUintN(width,BigInt.asIntN(width,a)>>k));
  }
}
for(const width of [8,16,32,64]) {
  const w=BigInt(width), mask=(1n<<w)-1n;
  const edge=[0n,1n,2n,mask,mask-1n,1n<<(w-1n),(1n<<(w-1n))-1n,0xaaaaaaaaffffffffn&mask,0x5555555500000000n&mask];
  const pairs=width===8?Array.from({length:65536},(_,i)=>[BigInt(i&255),BigInt(i>>8)]):[...edge.flatMap(a=>edge.map(b=>[a,b])),...Array.from({length:4096},()=>[random()&mask,random()&mask])];
  for(const [a,b] of pairs) {
    const unsigned=(a*b)>>w;
    const signed=BigInt.asUintN(width,(BigInt.asIntN(width,a)*BigInt.asIntN(width,b))>>w);
    check(`umulhi${width}`,a,b,width===64?BigInt.asIntN(64,unsigned):unsigned);
    check(`smulhi${width}`,a,b,width===64?BigInt.asIntN(64,signed):signed);
  }
}
const report={checks,functions:Object.keys(f).filter(k=>typeof f[k]==='function').length,result:'passed'};
await writeFile('artifacts/integer-regressions.json',JSON.stringify(report,null,2));
console.log(report);
