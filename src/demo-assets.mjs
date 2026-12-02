import{toBase64}from'./project-file.mjs';
import{checkAssetBudget}from'./projects.mjs';
const assets=[
 {path:'ferris.png',mime:'image/png',source:'examples/ferris.png'},
 {path:'rust.png',mime:'image/png',source:'examples/rust.png'},
 {path:'DancingScriptRegular.ttf',mime:'font/ttf',source:'./examples/DancingScriptRegular.ttf'},
 {path:'OFL-1.1.txt',mime:'text/plain',source:'examples/OFL-1.1.txt',when:'DancingScriptRegular.ttf'},
 {path:'clear-sans.bold.ttf',mime:'font/ttf',source:'https://raw.githubusercontent.com/bsansouci/reprocessing-example/2048/assets/clear-sans.bold.ttf'},
 {path:'flappy.png',mime:'image/png',source:'https://raw.githubusercontent.com/bsansouci/reprocessing-example/livestream-flappybird/assets/flappy.png'}
];
// Seed real project-owned assets, including older copies that used raw URLs.
export async function prepareDemoAssets(project,read=async path=>{const r=await fetch(path);if(!r.ok)throw Error('Could not load bundled demo asset: '+path);return new Uint8Array(await r.arrayBuffer())}){
 const files={...project.files},installed=new Map(project.assets.map(a=>[a.url,a]));let changed=false;
 for(const asset of assets){
  if(!Object.values(files).some(s=>s.includes('"'+(asset.when??asset.path)+'"')||s.includes('"'+asset.source+'"')||s.includes('"assets/'+asset.path+'"')))continue;
  const url=new URL(asset.path,project.baseUrl).href,legacyUrl=new URL('assets/'+asset.path,project.baseUrl).href;
  if(!installed.has(url)){const bytes=installed.get(legacyUrl)?.bytes??installed.get(asset.source)?.bytes??toBase64(await read('./demo-assets/'+asset.path.split('/').at(-1)));installed.set(url,{path:asset.path,url,mime:asset.mime,bytes});changed=true}
  for(const path of Object.keys(files)){const updated=files[path].replaceAll('"'+asset.source+'"','"'+asset.path+'"').replaceAll('"assets/'+asset.path+'"','"'+asset.path+'"');if(updated!==files[path]){files[path]=updated;changed=true}}
  if(installed.delete(asset.source))changed=true;if(installed.delete(legacyUrl))changed=true;
 }
 const values=[...installed.values()];checkAssetBudget(values);
 if(changed){project.files=files;project.assets=values;project.updated=Date.now();project.revision=(project.revision??0)+1}
 return changed;
}
