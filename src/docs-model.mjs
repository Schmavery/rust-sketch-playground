// One entry per API: platform-specific definitions can repeat in the sources.
export function uniqueDocs(entries){
 const map=new Map();
 for(const entry of entries){const key=entry.path+'|'+entry.kind,old=map.get(key);if(!old||entry.docs.length>old.docs.length)map.set(key,entry)}
 return [...map.values()].sort((a,b)=>a.path.localeCompare(b.path));
}
export function docGroups(entries){
 const types=entries.filter(e=>['struct','enum','primitive'].includes(e.kind));
 const owners=new Set(types.map(e=>e.name));
 return [
  {name:'Types',entries:types},
  {name:'Functions',entries:entries.filter(e=>e.kind==='function'&&!e.name.includes('::'))},
  {name:'Constants',entries:entries.filter(e=>e.kind==='const'&&!e.name.includes('::'))},
  {name:'Other methods',entries:entries.filter(e=>e.name.includes('::')&&!owners.has(e.name.split('::')[0]))}
 ].filter(group=>group.entries.length);
}
export function methodsFor(entries,type){return entries.filter(e=>e.module===type.module&&e.name.startsWith(type.name+'::'))}
export function searchDocs(entries,query,module=''){
 const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean),exact=words.join(' ');
 return entries.filter(e=>(!module||e.module===module)&&words.every(w=>(e.path+' '+e.docs).toLowerCase().includes(w))).sort((a,b)=>Number(b.name.toLowerCase()===exact)-Number(a.name.toLowerCase()===exact)||Number(b.name.toLowerCase().startsWith(exact))-Number(a.name.toLowerCase().startsWith(exact))||a.path.localeCompare(b.path));
}
