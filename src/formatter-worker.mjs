import{init,format}from'@scalar/rust-fmt';
let boot=null,tasks=Promise.resolve();
self.onmessage=({data})=>{tasks=tasks.then(async()=>{try{
 boot??=init({url:'./toolchain/rustfmt.wasm',encoding:'none'}).catch(error=>{boot=null;throw error});
 await boot;const formatted=await format(data.source,{edition:'2021',styleEdition:'2021'});
 self.postMessage({id:data.id,formatted});
 }catch(error){self.postMessage({id:data.id,error:error.message??String(error)})}})};
