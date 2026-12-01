// Exercise the actual Rust move planner with the browser compiler, without graphics.
import{readFile}from'node:fs/promises';
import{CompilerEngine}from'../src/compiler-engine.mjs';
import{game2048Board}from'../src/game-2048-anim.mjs';
import{Fd,PreopenDirectory,WASI}from'../public/vendor/browser_wasi_shim/index.js';
const helpers=game2048Board.slice(game2048Board.indexOf('fn cell('),game2048Board.indexOf('pub fn spawn_animated('));
const source=`struct Motion { from: usize, to: usize, value: u32 }
${helpers}
fn main() {
 for direction in 0..4 {
  for lane in 0..4 {
   let mut board=[0_u32;16];
   for step in 0..4 {board[cell(direction,lane,step)]=2;}
   let (next,score,plan,merged)=slide(&board,direction);
   assert_eq!(score,8);assert_eq!(plan.len(),4);
   assert_eq!(next[cell(direction,lane,0)],4);assert_eq!(next[cell(direction,lane,1)],4);
   assert_eq!(next.iter().sum::<u32>(),8);
   for (i,motion) in plan.iter().enumerate(){
    assert_eq!(motion.from,cell(direction,lane,i));
    assert_eq!(motion.to,cell(direction,lane,i/2));assert_eq!(motion.value,2);
   }
   assert!(merged[cell(direction,lane,0)]);assert!(merged[cell(direction,lane,1)]);
   board[cell(direction,lane,2)]=4;board[cell(direction,lane,3)]=0;
   let(next,score,_,_)=slide(&board,direction);
   assert_eq!(score,4);assert_eq!(next[cell(direction,lane,0)],4);
   assert_eq!(next[cell(direction,lane,1)],4);
  }
 }
 let empty=[0;16];let(next,score,plan,merged)=slide(&empty,0);
 assert_eq!(next,empty);assert_eq!(score,0);assert!(plan.is_empty());assert!(!merged.iter().any(|&b|b));
}`;
const engine=new CompilerEngine(await WebAssembly.compile(await readFile('public/toolchain/rustc-1.98.1.wasm')),await readFile('public/toolchain/sysroot-1.98.1.bundle'),await readFile('public/toolchain/macroquad.bundle'),JSON.parse(await readFile('public/toolchain/deps.json')));
const result=await engine.compile(source);if(!result.ok)throw Error(result.log);
let output='';class Capture extends Fd{fd_write(bytes){output+=new TextDecoder().decode(bytes);return{ret:0,nwritten:bytes.length}}}
const wasi=new WASI(['animation-check'],[],[new Capture(),new Capture(),new Capture(),new PreopenDirectory('/sandbox',[])]);
const instance=await WebAssembly.instantiate(result.bytes,{wasi_snapshot_preview1:wasi.wasiImport});
const exit=wasi.start(instance.instance);if(exit!==0)throw Error(output||`Rust checks exited ${exit}`);
console.log('Rust animation planner passed: all four directions/lanes, merge-once, score, tile paths, masks, empty board.');
