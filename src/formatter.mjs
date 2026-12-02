let worker=null,serial=0;const requests=new Map();
export function formatRust(source){
 if(!worker){worker=new Worker('./formatter-worker.js',{type:'module'});worker.onmessage=({data})=>{const request=requests.get(data.id);if(!request)return;requests.delete(data.id);if(data.error)request.reject(Error(data.error));else request.resolve(data.formatted)};worker.onerror=()=>{for(const request of requests.values())request.reject(Error('The Rust formatter could not start.'));requests.clear();worker.terminate();worker=null}}
 const id=++serial;return new Promise((resolve,reject)=>{requests.set(id,{resolve,reject});worker.postMessage({id,source})});
}
export function formattingChange(before,after){if(before===after)return null;let from=0,endBefore=before.length,endAfter=after.length;while(from<endBefore&&from<endAfter&&before[from]===after[from])from++;while(endBefore>from&&endAfter>from&&before[endBefore-1]===after[endAfter-1]){endBefore--;endAfter--}return{from,to:endBefore,insert:after.slice(from,endAfter)}}
