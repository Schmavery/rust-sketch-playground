import {rustLanguage} from '@codemirror/lang-rust';
const children=n=>{const a=[];for(let c=n.firstChild;c;c=c.nextSibling)a.push(c);return a};
const descendants=(n,name)=>{const a=[];const walk=n=>{if(n.name===name)a.push(n);for(const c of children(n))walk(c)};walk(n);return a};
export function transform(source,runtime,{preserve=true}={}){
 const tree=rustLanguage.parser.parse(source),root=tree.topNode;
 const text=n=>source.slice(n.from,n.to);
 const main=descendants(root,'FunctionItem').find(n=>children(n).some(c=>c.name==='BoundIdentifier'&&text(c)==='main'));
 if(!main)throw Error('Add an async fn main() with #[macroquad::main("Sketch")].');
 const name=children(main).find(c=>c.name==='BoundIdentifier'),body=children(main).find(c=>c.name==='Block');
 if(!children(main).some(c=>text(c)==='async'))throw Error('The Macroquad main function must be async.');
 const attribute=descendants(root,'Attribute').find(n=>/^#\[\s*macroquad\s*::\s*main\b/.test(text(n)));
 if(!attribute)throw Error('Add #[macroquad::main("Sketch")] above main.');
 const attrText=text(attribute),arg=attrText.slice(attrText.indexOf('(')+1,attrText.lastIndexOf(')')).trim();
 const attributeItem=attribute.parent;
 // AttributeItem may also contain the function: only replace the #[...] prefix.
 const prefix=source.slice(attributeItem.from,main.from);const close=prefix.lastIndexOf(']');
 const edits=[{from:attributeItem.from,to:attributeItem.from+close+1,value:prefix.slice(0,close+1).replace(/[^\n]/g,' ')},{from:name.from,to:name.to,value:'__sketch_main'}];
 const direct=children(body),loop=direct.find(n=>n.name==='ExpressionStatement'&&children(n).some(c=>c.name==='LoopExpression'))??direct.find(n=>n.name==='LoopExpression');
 if(!loop)throw Error('This prototype expects a top-level loop { … next_frame().await; } in main.');
 const before=direct.filter(n=>n.name==='LetDeclaration'&&n.to<=loop.from);
 const locals=[],seen=new Set(),warnings=[];
 const allNames=before.flatMap(n=>descendants(n,'BoundIdentifier').map(text));
 for(const node of before){if(!preserve)continue;const cs=children(node),id=cs.find(c=>c.name==='BoundIdentifier');if(!cs.some(c=>text(c)==='mut')||!cs.some(c=>text(c)==='='))continue;
  if(!id){warnings.push('Destructured bindings reset on reload.');continue}const key=text(id);if(seen.has(key)||allNames.filter(n=>n===key).length>1)throw Error(`Rename the shadowed binding ${key} so its reload identity is unambiguous.`);seen.add(key);if(descendants(loop,'LetDeclaration').some(n=>descendants(n,'BoundIdentifier').some(id=>text(id)===key))){warnings.push(`${key} is shadowed inside the loop and resets on reload.`);continue}locals.push(key);
 }
 const restore=locals.map(n=>`if let Some(__restored)=(&&__live::Capture(&${n})).restore(${JSON.stringify(n)}){${n}=__restored;}`).join('');
 if(locals.length)edits.push({from:loop.from,to:loop.from,value:`use __live::Slot as _;${restore}`});
 const saves=locals.map(n=>`(&&__live::Capture(&${n})).save(${JSON.stringify(n)});`).join('');
 for(const awaitNode of descendants(loop,'AwaitExpression')){
  if(/^next_frame\s*\(\s*\)\s*\.\s*await$/.test(text(awaitNode)))edits.push({from:awaitNode.from,to:awaitNode.to,value:`{${saves}${preserve?'__live::frame_ready();':''}next_frame().await}`});
 }
 let generated='',cursor=0;const mapping=[];
 function appendOriginal(from,to){if(to<=from)return;mapping.push({from:generated.length,to:generated.length+to-from,sourceFrom:from});generated+=source.slice(from,to)}
 for(const edit of edits.sort((a,b)=>a.from-b.from)){
  appendOriginal(cursor,edit.from);
  const original=source.slice(edit.from,edit.to),inside=original?edit.value.indexOf(original):-1;
  if(inside>=0&&inside===edit.value.lastIndexOf(original))mapping.push({from:generated.length+inside,to:generated.length+inside+original.length,sourceFrom:edit.from});
  generated+=edit.value;cursor=edit.to;
 }
 appendOriginal(cursor,source.length);
 const structs=typeSerializers(source);
 const config=/^"/.test(arg)?`from_config(macroquad::miniquad::conf::Conf{window_title:(${arg}).into(),high_dpi:true,..Default::default()},__sketch_main())`:`from_config(${arg}(),__sketch_main())`;
 generated+=`\nfn main(){macroquad::Window::${config};}\n${runtime}\n${structs}`;
 return{source:generated,mapping,locals,warnings,userLines:source.split('\n').length};
}

export function typeSerializers(source){
 const root=rustLanguage.parser.parse(source).topNode,text=n=>source.slice(n.from,n.to);
 let structs='';
 for(const node of descendants(root,'StructItem')){
  const cs=children(node),id=cs.find(c=>c.name==='TypeIdentifier'),fields=cs.find(c=>c.name==='FieldDeclarationList');
  if(!id||!fields||cs.some(c=>c.name==='TypeParamList'))continue;
  const fs=children(fields).filter(c=>c.name==='FieldDeclaration').map(f=>{const c=children(f),colon=c.findIndex(x=>text(x)===':');return{name:text(c[colon-1]),type:source.slice(c[colon+1].from,f.to).replace(/,$/,'').trim()}});
  const structName=text(id),codec=f=>`(&&__live::Codec::<${f.type}>(std::marker::PhantomData))`;
  structs+=`\nimpl __live::Serial for ${structName}{
   fn schema()->Option<String>{use __live::Lookup as _;Some(format!(${JSON.stringify(structName+'{{'+fs.map(f=>f.name+':{}').join(',')+'}}')}${fs.map(f=>','+codec(f)+'.schema()?').join('')}))}
   fn put(&self,o:&mut Vec<u8>)->Option<()>{use __live::Lookup as _;${fs.map(f=>codec(f)+`.put(&self.${f.name},o)?;`).join('')}Some(())}
   fn get(r:&mut __live::Reader)->Option<Self>{use __live::Lookup as _;Some(Self{${fs.map(f=>f.name+':'+codec(f)+'.get(r)?').join(',')}})}
   fn view(&self)->Option<String>{use __live::Lookup as _;Some(format!(${JSON.stringify(structName+' {{ '+fs.map(f=>f.name+': {}').join(', ')+' }}')}${fs.map(f=>','+codec(f)+`.view(&self.${f.name})?`).join('')}))}
  }`;
 }
 for(const node of descendants(root,'EnumItem')){
  const cs=children(node),id=cs.find(c=>c.name==='TypeIdentifier'),list=cs.find(c=>c.name==='EnumVariantList');
  if(!id||!list||cs.some(c=>c.name==='TypeParamList'))continue;
  const variants=children(list).filter(c=>c.name==='EnumVariant');
  if(!variants.length||variants.some(v=>children(v).some(c=>c.name==='OrderedFieldDeclarationList'||c.name==='FieldDeclarationList')))continue;
  const names=variants.map(v=>text(children(v).find(c=>c.name==='Identifier'))),enumName=text(id);
  structs+=`\nimpl __live::Serial for ${enumName}{
   fn schema()->Option<String>{Some(${JSON.stringify('enum '+enumName+'{'+names.join(',')+'}')}.into())}
   fn put(&self,o:&mut Vec<u8>)->Option<()>{let tag:u32=match self{${names.map((n,i)=>`Self::${n}=>${i}`).join(',')}};__live::Serial::put(&tag,o)}
   fn get(r:&mut __live::Reader)->Option<Self>{match <u32 as __live::Serial>::get(r)?{${names.map((n,i)=>`${i}=>Some(Self::${n})`).join(',')},_=>None}}
   fn view(&self)->Option<String>{Some(match self{${names.map(n=>`Self::${n}=>${JSON.stringify(n)}.into()`).join(',')}})}
  }`;
 }
 return structs;
}
