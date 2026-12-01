import{validPath,normalizeFiles,checkAssetBudget,assetSize,FILE_LIMIT}from'./projects.mjs';
import{toBase64}from'./project-file.mjs';
export function assetPath(asset,project){if(asset.path)return asset.path;const url=new URL(asset.url);return url.href.startsWith(project.baseUrl)?url.href.slice(project.baseUrl.length):'external/'+(url.pathname.split('/').pop()||url.hostname)}
export function projectItems(project){return[...Object.keys(project.files).map(path=>({path,kind:'source'})),...project.assets.map(asset=>({path:assetPath(asset,project),kind:'asset',asset}))].sort((a,b)=>Number(b.path===project.entry)-Number(a.path===project.entry)||Number(b.kind==='source')-Number(a.kind==='source')||a.path.localeCompare(b.path))}
export function normalizeNewPath(name){const path=name.trim();if(!validPath(path))throw Error('Use a relative filename.');return path.includes('/')||!path.endsWith('.rs')?path:'src/'+path}
export async function readProjectImports(project,files){
 const sources={...project.files},assets=[...project.assets];
 for(const file of files){const path=normalizeNewPath(file.webkitRelativePath||file.name);if(Object.hasOwn(sources,path)||assets.some(a=>assetPath(a,project)===path))throw Error('A file named '+path+' already exists.');
  if(path.endsWith('.rs')){if(file.size>4000000)throw Error('Source files exceed 4 MB.');sources[path]=await file.text()}
  else{if(file.size>FILE_LIMIT)throw Error('Each asset must be 8 MiB or smaller.');assets.push({path,url:new URL(path,project.baseUrl).href,mime:file.type,bytes:toBase64(new Uint8Array(await file.arrayBuffer()))})}
 }
 normalizeFiles(sources);checkAssetBudget(assets);return{files:sources,assets};
}

export function projectByteSize(project){return assetSize(project.assets)+Object.values(project.files).reduce((total,source)=>total+new TextEncoder().encode(source).length,0)}
