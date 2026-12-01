function lineOffsets(source){const lines=source.split('\n'),starts=[];let offset=0;for(const line of lines){starts.push(offset);offset+=line.length+1}return(line,column)=>{const value=lines[line-1];if(value===undefined)return null;const prefix=Array.from(value).slice(0,column-1).join('');return starts[line-1]+prefix.length}}
export function displayType(raw){
 let type=raw.trim().replace(/,$/,'').replace(/\s+/g,' ');
 if(type.startsWith('FnDef(')){const path=type.match(/DefId\(\d+:\d+ ~ ([^)]+)\)/)?.[1];return path?'fn '+path.replace(/\[[a-z0-9]+\]/g,'').replace('__sketch_main','main'):'function item'}
 if(type.startsWith('Coroutine('))return'async future';
 if(type.startsWith('Closure('))return'closure';
 if(type.startsWith('Alias('))return null;
 return type.replace(/'\{erased\}\s*/g,'').replace(/macroquad::math::/g,'').replace(/macroquad::color::/g,'').replace(/(?:std|alloc)::(?:vec|option|string)::/g,'').replace(/core::option::/g,'');
}
// THIR is emitted by the pinned Rust compiler after type checking. Its records
// carry source spans, including patterns, parameters, expressions and fields.
export function parseTypeInfo(dump,generated,mapping,file=null){
 const offset=lineOffsets(generated),records=[],stack=[];
 for(const line of dump.split('\n')){
  const start=line.match(/^(\s*)(?:\w+: )?(Expr|Pat) \{$/);
  if(start){stack.push({indent:start[1].length,kind:start[2],type:[],collecting:false,priority:4});continue}
  const frame=stack.at(-1);if(!frame)continue;
  const indent=line.length-line.trimStart().length,trimmed=line.trim();
  if(indent===frame.indent&&trimmed==='},'){
   stack.pop();if(!frame.span||!frame.type.length)continue;
   const [sl,sc,el,ec]=frame.span,from=offset(sl,sc),to=offset(el,ec);if(from===null||to===null||from>=to)continue;
   const segment=mapping.find(m=>m.from<=from&&m.to>=to);if(!segment)continue;
   const type=displayType(frame.type.join('\n'));if(!type)continue;
   records.push({from:segment.sourceFrom+from-segment.from,to:segment.sourceFrom+to-segment.from,type,priority:frame.priority});continue;
  }
  if(indent===frame.indent+4){
   if(trimmed.startsWith('ty: ')){frame.collecting=true;frame.type=[trimmed.slice(4)];continue}
   frame.collecting=false;
   if(trimmed.startsWith('kind: ')){const kind=trimmed.slice(6);frame.priority=/^(VarRef|Field|Binding|Literal|ZstLiteral|Call)/.test(kind)?0:4}
   const span=trimmed.match(/^span: (.*\.rs):(\d+):(\d+): (\d+):(\d+) \(#0\),$/);
   if(span&&(!file||span[1].endsWith('/'+file)))frame.span=span.slice(2).map(Number);
  }else if(frame.collecting&&indent>frame.indent+4){frame.type.push(trimmed)}
 }
 // Prefer unadjusted expression types over the compiler's implicit borrows.
 const unique=new Map();for(const r of records){const key=r.from+':'+r.to,old=unique.get(key);if(!old||r.priority<old.priority)unique.set(key,r)}
 return[...unique.values()].sort((a,b)=>(a.to-a.from)-(b.to-b.from)||a.priority-b.priority);
}
export function typeAt(records,from,to){return records.find(r=>r.from<=from&&r.to>=to)?.type??null}
