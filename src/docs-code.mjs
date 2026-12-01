import{rustLanguage}from'@codemirror/lang-rust';
import{highlightTree,classHighlighter}from'@lezer/highlight';

export function resolveDocIdentifier(entries,source,from,to,module){
 const name=source.slice(from,to),prefix=source.slice(0,from).match(/([A-Za-z_][A-Za-z_0-9]*)\s*::\s*$/)?.[1];
 const target=prefix?prefix+'::'+name:name;
 const matches=entries.filter(e=>e.name===target);
 return matches.find(e=>e.module===module)??(matches.length===1?matches[0]:null);
}
export function codeSegments(source,entries,module){
 const tree=rustLanguage.parser.parse(source),styles=[],links=[];
 highlightTree(tree,classHighlighter,(from,to,className)=>styles.push({from,to,className}));
 tree.iterate({enter(node){if(!['Identifier','TypeIdentifier','FieldIdentifier','BoundIdentifier','ScopeIdentifier'].includes(node.name))return;const entry=resolveDocIdentifier(entries,source,node.from,node.to,module);if(entry)links.push({from:node.from,to:node.to,entry})}});
 const points=[...new Set([0,source.length,...styles.flatMap(s=>[s.from,s.to]),...links.flatMap(s=>[s.from,s.to])])].sort((a,b)=>a-b);
 return points.slice(0,-1).map((from,i)=>{const to=points[i+1];return{text:source.slice(from,to),className:styles.find(s=>s.from<=from&&s.to>=to)?.className??'',entry:links.find(s=>s.from<=from&&s.to>=to)?.entry}});
}

// The compiler's anonymous impl number is not a stable type identity.
export function methodReceiverRange(source,from){
 const token=rustLanguage.parser.parse(source).resolveInner(from,1),field=token.parent;
 if(token.name!=='FieldIdentifier'||field?.name!=='FieldExpression')return null;
 const receiver=field.firstChild;return{from:receiver.from,to:receiver.to};
}
function receiverName(type){return type?.replace(/^(?:&(?:'\w+\s+)?\s*(?:mut\s+)?)+/,'').match(/^([\w:]+)/)?.[1]?.split('::').at(-1)}
export function hoverDisplayType(type,receiverType,entry){
 if(!type?.includes('::{impl#'))return type;
 const owner=receiverName(receiverType),method=type.split('::').at(-1);
 if(owner)return`fn ${owner}::${method}`;
 if(entry)return`fn ${entry.name}`;
 // Hide internal compiler IDs even when the owner cannot be resolved.
 return type.replace(/::\{impl#\d+\}/g,'');
}

// Prefer compiler identity for functions, so user functions with API names do
// not accidentally link to Macroquad. Variables can link to their known type.
export function resolveHoverDoc(entries,source,from,to,type,receiverType=null){
 const token=rustLanguage.parser.parse(source).resolveInner(from,1);
 if(!['Identifier','TypeIdentifier','ScopeIdentifier','FieldIdentifier','BoundIdentifier'].includes(token.name))return null;
 const functionPath=type?.match(/^fn (.+)$/)?.[1];
 if(functionPath){
  if(/^(macroquad|glam|std|core|alloc)::/.test(functionPath)){
   const standard=/^(std|core|alloc)::/.test(functionPath),owner=receiverName(receiverType),method=functionPath.split('::').at(-1);
   const candidates=entries.filter(e=>(e.library==='std')===standard);
   if(owner){const matches=candidates.filter(e=>e.name===owner+'::'+method);if(matches.length===1)return matches[0]}
   if(standard){const named=resolveDocIdentifier(candidates,source,from,to);if(named)return named}
  }
  if(/^(std|core|alloc)::/.test(functionPath)){const normalized=functionPath.replace(/^(core|alloc)::/,'std::'),exact=entries.find(e=>e.library==='std'&&e.path===normalized);if(exact)return exact;const parts=normalized.split('::'),matches=entries.filter(e=>e.library==='std'&&e.module==='std::'+parts[1]&&e.name.endsWith('::'+parts.at(-1)));return matches.length===1?matches[0]:null}
  if(!/^(macroquad|glam)::/.test(functionPath))return null;
  const exact=entries.find(e=>functionPath==='macroquad::'+e.path);
  if(exact)return exact;
  const module=functionPath.match(/^macroquad::([^:]+)/)?.[1]??'math';
  const named=resolveDocIdentifier(entries,source,from,to,module);if(named)return named;
  if(/::\{impl#\d+\}::/.test(functionPath)){const method=functionPath.split('::').at(-1),matches=entries.filter(e=>e.module===module&&e.kind==='function'&&e.name.endsWith('::'+method));if(matches.length===1)return matches[0]}
  return null;
 }
 const direct=resolveDocIdentifier(entries,source,from,to);
 if(direct&&(!type||['TypeIdentifier','ScopeIdentifier'].includes(token.name)))return direct;
 const typeName=type?.replace(/^&(?:mut )?/,'').match(/^([\w:]+)/)?.[1]?.split('::').at(-1);
 const types=entries.filter(e=>['struct','enum'].includes(e.kind)&&e.name===typeName);
 return types.length===1?types[0]:null;
}
