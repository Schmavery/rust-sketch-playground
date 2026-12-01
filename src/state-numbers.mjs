const integerBits={u8:8,i8:8,u16:16,i16:16,u32:32,i32:32,usize:32,isize:32,u64:64,i64:64};
export function displayNumber(value,kind){
 if(!kind.startsWith('f')||typeof value!=='number'||!Number.isFinite(value))return String(value);
 return String(Number(value.toFixed(3)));
}
export function scrubNumber(kind,start,pixels,{shiftKey=false,altKey=false}={}){
 const bits=integerBits[kind];
 if(bits){const signed=kind.startsWith('i'),delta=Math.round(pixels*(shiftKey?10:1));
  if(bits===64){const base=BigInt(start),min=signed?-(1n<<63n):0n,max=signed?(1n<<63n)-1n:(1n<<64n)-1n;const value=base+BigInt(delta);return(value<min?min:value>max?max:value).toString()}
  const min=signed?-(2**(bits-1)):0,max=signed?2**(bits-1)-1:2**bits-1;
  const base=Number(start);if(!Number.isFinite(base))throw Error('Enter a valid number before scrubbing');
  return Math.max(min,Math.min(max,Math.round(base)+delta));
 }
 const base=Number(start);if(!Number.isFinite(base))throw Error('Enter a valid number before scrubbing');
 const step=shiftKey?10:altKey?0.001:0.1,max=kind==='f32'?3.4028234663852886e38:Number.MAX_VALUE;
 const value=Math.max(-max,Math.min(max,base+pixels*step));return Number(value.toFixed(3));
}
