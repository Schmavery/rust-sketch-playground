import{normalizeFiles,checkAssetBudget}from'./projects.mjs';
export const PROJECT_FORMAT='sketchbook-game';
export const PROJECT_VERSION=1;
export const PROJECT_ELEMENT='sketchbook-project';
export function toBase64(bytes){let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(text)}
export function fromBase64(value){if(typeof value!=='string'||value.length>90000000||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw Error('Invalid embedded file');return Uint8Array.from(atob(value),c=>c.charCodeAt(0))}
export function validateProject(project){
 if(project?.format!==PROJECT_FORMAT||project.version!==PROJECT_VERSION)throw Error('This HTML is not a supported Sketchbook save.');
 if(typeof project.source!=='string'||project.source.length>4000000)throw Error('Invalid Rust source in save.');
 if(project.files){normalizeFiles(project.files);if(project.entry!=='src/main.rs'||!Object.hasOwn(project.files,project.entry)||project.files[project.entry]!==project.source)throw Error('Invalid project entry point.');}
 if(typeof project.name!=='string'||project.name.length>200)throw Error('Invalid project name.');
 if(!Number.isFinite(project.aspect)||project.aspect<=0||project.aspect>10)throw Error('Invalid preview dimensions.');
 if(typeof project.baseUrl!=='string'||!/^https?:\/\//.test(project.baseUrl))throw Error('Invalid project asset base.');
 const wasm=fromBase64(project.wasm);if(wasm.length<8||wasm[0]!==0||wasm[1]!==97||wasm[2]!==115||wasm[3]!==109)throw Error('Invalid compiled game.');
 if(!Array.isArray(project.assets)||project.assets.length>1000)throw Error('Invalid embedded assets.');
 let total=wasm.length;const names=new Set();for(const asset of project.assets){if(typeof asset.url!=='string'||asset.url.length>8192||names.has(asset.url))throw Error('Invalid asset name.');names.add(asset.url);total+=fromBase64(asset.bytes).length;if(total>64000000)throw Error('This save exceeds the 64 MB prototype limit.');}
 checkAssetBudget(project.assets);
 return project;
}
export function readProjectHtml(html){
 if(html.length>95000000)throw Error('This save is too large.');
 // Extract only inert JSON. Imported scripts and markup are never inserted into the editor.
 const marker=new RegExp(`<script\\b[^>]*\\bid=["']${PROJECT_ELEMENT}["'][^>]*>([\\s\\S]*?)<\\/script\\s*>`,'i');
 const match=html.match(marker);if(!match)throw Error('No Sketchbook project was found in this HTML.');
 return validateProject(JSON.parse(match[1]));
}
const htmlText=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function makeProjectHtml(project,mqRuntime,playerRuntime){
 validateProject(project);
 const json=JSON.stringify(project).replace(/</g,'\\u003c');
 const script=s=>s.replace(/<\/script/gi,'<\\/script');
 return`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${htmlText(project.name)}</title><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#10161f;color:#e3eaf2;font-family:system-ui}body{display:grid;place-items:center}canvas{display:block;outline:0;width:min(100vw,calc(100vh * ${project.aspect}));height:min(100vh,calc(100vw / ${project.aspect}))}#game-status{position:fixed;top:12px;left:12px;right:12px;text-align:center;pointer-events:none}#game-status:empty{display:none}</style></head><body><canvas id="glcanvas" tabindex="0" aria-label="${htmlText(project.name)}"></canvas><div id="game-status" role="status">Starting…</div><script id="${PROJECT_ELEMENT}" type="application/json">${json}</script><script>window.register_plugin=plugin=>window.miniquad_add_plugin(plugin);</script><script>${script(mqRuntime)}</script><script type="module">${script(playerRuntime)}</script></body></html>`;
}
