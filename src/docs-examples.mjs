import{rustLanguage}from'@codemirror/lang-rust';
import{resolveDocIdentifier}from'./docs-code.mjs';

// Index actual API references, excluding comments, strings and declarations.
export function repositoryExamples(entries,files){
 const found=new Map();
 for(const[file,source]of Object.entries(files)){
  const starts=[0];for(let i=0;i<source.length;i++)if(source[i]==='\n')starts.push(i+1);
  const lines=source.split('\n');
  rustLanguage.parser.parse(source).iterate({enter(node){
   if(!['Identifier','TypeIdentifier','ScopeIdentifier'].includes(node.name))return;
   if(node.node.parent?.name==='FieldExpression')return; // Receiver types need compiler analysis.
   const entry=resolveDocIdentifier(entries,source,node.from,node.to);if(!entry)return;
   const line=starts.findLastIndex(start=>start<=node.from)+1;
   const key=entry.path,items=found.get(key)??[];found.set(key,items);
   if(items.some(item=>item.file===file&&item.line===line))return;
   const from=Math.max(1,line-4),to=Math.min(lines.length,line+9),previous=items.at(-1);
   if(previous?.file===file&&from<=previous.to){previous.to=Math.max(previous.to,to);previous.code=lines.slice(previous.from-1,previous.to).join('\n');return}
   items.push({file,line,from,to,code:lines.slice(from-1,to).join('\n')});
  }});
 }
 return found;
}
