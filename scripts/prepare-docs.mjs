import{repositoryExamples}from'../src/docs-examples.mjs';
import{uniqueDocs}from'../src/docs-model.mjs';
import{readFile,readdir,writeFile}from'node:fs/promises';
import{rustLanguage}from'@codemirror/lang-rust';
const root='toolchain-crates/patcher/target/patch/macroquad-0.4.16/src',modules=['shapes','input','texture','text','camera','color','window','file','audio','models','math','time','conf'];
const entries=[],moduleDocs={};let id=0;
function children(n){const a=[];for(let c=n.firstChild;c;c=c.nextSibling)a.push(c);return a}
function precedingDocs(source,start){const lines=source.slice(0,start).split('\n');if(!lines.at(-1).trim())lines.pop();const docs=[];while(lines.length){const line=lines.pop();if(/^\s*\/\/\//.test(line))docs.unshift(line.replace(/^\s*\/\/\/ ?/,''));else if(!line.trim()&&!docs.length)continue;else break}return docs.join('\n')}
async function scan(path,module){const source=await readFile(path,'utf8');if(path===`${root}/${module}.rs`)moduleDocs[module]={signature:'pub mod '+module+';',docs:source.split('\n').filter(line=>/^\s*\/\/!/.test(line)).map(line=>line.replace(/^\s*\/\/! ?/,'')).join('\n')};rustLanguage.parser.parse(source).iterate({enter(ref){if(!['FunctionItem','StructItem','EnumItem','ConstItem'].includes(ref.name))return;const node=ref.node,cs=children(node),vis=cs.find(c=>c.name==='Vis');if(!vis||source.slice(vis.from,vis.to)!=='pub')return;const nameNode=cs.find(c=>['BoundIdentifier','TypeIdentifier','Identifier'].includes(c.name));if(!nameNode)return;const name=source.slice(nameNode.from,nameNode.to);let target='';for(let p=node.parent;p;p=p.parent)if(p.name==='ImplItem'){const t=children(p).find(c=>c.name==='TypeIdentifier');target=t?source.slice(t.from,t.to):'';break}const start=node.parent?.name==='AttributeItem'?node.parent.from:node.from;const docs=precedingDocs(source,start),block=cs.find(c=>c.name==='Block');const signature=source.slice(node.from,block?.from??node.to).trim();if(ref.name==='FunctionItem'&&!docs&&!['draw','load','is_','get_','set_'].some(s=>name.startsWith(s)))return;entries.push({id:++id,name:target?target+'::'+name:name,module,kind:ref.name.replace('Item','').toLowerCase(),signature:signature.slice(0,12000),docs,path:module+'::'+(target?target+'::':'')+name})}})}
for(const module of modules){try{await scan(`${root}/${module}.rs`,module)}catch(error){if(error.code!=='ENOENT')throw error}}
for(const name of await readdir(root+'/math'))if(name.endsWith('.rs'))await scan(root+'/math/'+name,'math');
// Vec2 is reexported from Glam by Macroquad's prelude.
const registry='/private/tmp/reprocessing-comparison-cargo/registry/src/index.crates.io-1949cf8c6b5b557f';
const glam=(await readdir(registry)).find(n=>n.startsWith('glam-0.27.'));
if(glam){try{await scan(`${registry}/${glam}/src/f32/vec2.rs`,'math')}catch{}}
const exampleFiles={};for(const file of (await readdir('toolchain-crates/patcher/target/patch/macroquad-0.4.16/examples')).filter(f=>f.endsWith('.rs')).sort())exampleFiles['examples/'+file]=await readFile('toolchain-crates/patcher/target/patch/macroquad-0.4.16/examples/'+file,'utf8');
const examples=repositoryExamples(uniqueDocs(entries),exampleFiles);for(const entry of entries)entry.examples=examples.get(entry.path)??[];
await writeFile('public/macroquad-docs.json',JSON.stringify({version:'0.4.16',entries,modules:moduleDocs}));console.log(`Prepared ${entries.length} searchable Macroquad API entries with repository examples.`);
