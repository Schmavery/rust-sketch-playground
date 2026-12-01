import{rustLanguage}from'@codemirror/lang-rust';
const declarationKinds=new Set(['StructItem','EnumItem','TypeItem','TraitItem','UnionItem','FunctionItem']);
const children=node=>{const result=[];for(let child=node.firstChild;child;child=child.nextSibling)result.push(child);return result};
function fileModule(file,entry){if(file===entry)return'';return file.replace(/^(src\/)?/,'').replace(/\.rs$/,'').replace(/(?:^|\/)mod$/,'').split('/').filter(Boolean).join('::')}
export function indexTypeDefinitions(files,entry){
 const definitions=[];
 for(const[file,source]of Object.entries(files))rustLanguage.parser.parse(source).iterate({enter(ref){
  if(!declarationKinds.has(ref.name))return;
  const node=ref.node,nameNode=children(node).find(child=>['TypeIdentifier','BoundIdentifier'].includes(child.name));if(!nameNode)return;
  const modules=[];let scope=node.parent;for(let parent=node.parent;parent;parent=parent.parent)if(parent.name==='ModItem'){const name=children(parent).find(child=>child.name==='BoundIdentifier');if(name)modules.unshift(source.slice(name.from,name.to))}
  const name=source.slice(nameNode.from,nameNode.to),module=[fileModule(file,entry),...modules].filter(Boolean).join('::');
  definitions.push({name,kind:ref.name==='FunctionItem'?'function':'type',path:[module,name].filter(Boolean).join('::'),file,from:nameNode.from,to:nameNode.to,scopeFrom:scope?.from??0,scopeTo:scope?.to??source.length});
 }});
 return definitions;
}
export function localTypeDefinition(definitions,token,file,position,source=''){
 if(/^(std|core|alloc|macroquad|glam)::/.test(token))return null;
 const path=token.replace(/^(crate|sketch|main)::/,''),name=path.split('::').at(-1);
 if(path.includes('::')){
  const exact=definitions.filter(d=>d.path===path);
  if(exact.length===1)return exact[0];
  const here=definitions.filter(d=>d.file===file&&d.scopeFrom<=position&&position<=d.scopeTo);
  for(const owner of here){const prefix=owner.path.split('::').slice(0,-1).join('::'),matches=definitions.filter(d=>d.path===[prefix,path].filter(Boolean).join('::'));if(matches.length===1)return matches[0]}
  return null;
 }
 const scoped=definitions.filter(d=>d.name===name&&d.file===file&&d.scopeFrom<=position&&position<=d.scopeTo).sort((a,b)=>(a.scopeTo-a.scopeFrom)-(b.scopeTo-b.scopeFrom));
 if(scoped.length)return scoped[0];
 // Resolve explicit module imports, including grouped imports and aliases.
 for(const match of source.matchAll(/\buse\s+([\w:]+)(?:\{([^}]+)\}|(?:\s+as\s+(\w+))?)\s*;/g)){
  const imports=match[2]?match[2].split(',').map(part=>match[1]+part.trim()):[match[1]+(match[3]?' as '+match[3]:'')];
  for(const item of imports){const[original,alias]=item.split(/\s+as\s+/),imported=alias??original.split('::').at(-1);if(imported!==name)continue;const matches=definitions.filter(d=>d.path===original.replace(/^crate::/,''));if(matches.length===1)return matches[0]}
 }
 return null;
}
const standard={Option:'option/enum.Option',Result:'result/enum.Result',Vec:'vec/struct.Vec',String:'string/struct.String',Box:'boxed/struct.Box',Rc:'rc/struct.Rc',Arc:'sync/struct.Arc',HashMap:'collections/struct.HashMap',HashSet:'collections/struct.HashSet',BTreeMap:'collections/struct.BTreeMap',BTreeSet:'collections/struct.BTreeSet',Cell:'cell/struct.Cell',RefCell:'cell/struct.RefCell',Path:'path/struct.Path',PathBuf:'path/struct.PathBuf',Duration:'time/struct.Duration'};
export function standardTypeUrl(token){
 if(token.includes('::')&&!/^(std|core|alloc)::/.test(token))return null;
 const name=token.split('::').at(-1),page=standard[name]??(/^(?:[iu](?:8|16|32|64|128|size)|f(?:32|64)|bool|char|str)$/.test(name)?'primitive.'+name:null);
 return page?'https://doc.rust-lang.org/std/'+page+'.html':null;
}
export function typeTokens(type){return[...type.matchAll(/[A-Za-z_][A-Za-z_0-9]*(?:::[A-Za-z_][A-Za-z_0-9]*)*/g)].map(match=>({text:match[0],from:match.index,to:match.index+match[0].length}))}

export function literalType(text,nodeName){
 if(!['Integer','Float','Boolean'].includes(nodeName))return null;
 if(text==='true'||text==='false')return'bool';
 return text.match(/_?([iu](?:8|16|32|64|128|size)|f(?:32|64))$/)?.[1]??(nodeName==='Float'?'f64':null);
}

// Lexical value bindings are kept separate from type/function references.
export function localValueDefinition(source,name,position){
 const matches=[];
 rustLanguage.parser.parse(source).iterate({enter(ref){
  if(ref.name!=='BoundIdentifier'||source.slice(ref.from,ref.to)!==name||ref.from>position)return;
  let binder=null,scope=null;
  for(let parent=ref.node.parent;parent;parent=parent.parent){
   if(!binder&&['LetDeclaration','Parameter','ClosureParam','ForExpression','MatchArm'].includes(parent.name))binder=parent;
   if(binder&&((binder.name==='Parameter'&&parent.name==='FunctionItem')||(binder.name!=='Parameter'&&parent.name==='Block'))){scope=parent;break}
   if(!binder&&['FunctionItem','StructItem','EnumItem','ModItem'].includes(parent.name))return;
  }
  if(binder&&scope&&scope.from<=position&&position<=scope.to)matches.push({from:ref.from,to:ref.to,scopeFrom:scope.from,scopeTo:scope.to});
 }});
 return matches.sort((a,b)=>(a.scopeTo-a.scopeFrom)-(b.scopeTo-b.scopeFrom)||b.from-a.from)[0]??null;
}
