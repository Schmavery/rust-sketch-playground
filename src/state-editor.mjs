import{startScrubDrag}from'./scrub-drag.mjs';
import{displayNumber,scrubNumber}from'./state-numbers.mjs';
import{parseSchema,decodeState,encodeState,patchStateValue}from'./state-codec.mjs';
const el=(tag,className='')=>Object.assign(document.createElement(tag),{className});
export function createStateEditor(initial,onApply,onScrub={}){
 let slot=initial,value=decodeState(slot.schema,slot.current),locked=false;
 const root=el('div','inline-state-editor'),error=el('p','state-edit-error');error.setAttribute('role','alert');
 const controls=[];
 function commit(path,next,force=false){try{
  const patched=patchStateValue(decodeState(slot.schema,slot.current),path,next);
  const current=encodeState(slot.schema,patched);
  if(!force&&current.length===slot.current.length&&current.every((b,i)=>b===slot.current[i]))return;
  onApply({...slot,current,patch:{path,value:next}});value=patched;tree.refresh();error.textContent='';
 }catch(e){error.textContent=e.message}}
 function build(t,get,label,path,top=false){
  const row=el('div',top?'inline-root':'edit-field');let caption;
  if(!top){caption=el('label','edit-label');caption.textContent=label;row.append(caption)}
  const aria=slot.name+path.map(k=>typeof k==='number'?`[${k}]`:'.'+k).join('');
  if(t.name==='Color'){
   const group=el('div','edit-color'),picker=el('input','state-color-picker'),hex=el('span','color-hex');picker.type='color';picker.setAttribute('aria-label',aria+' color');controls.push(picker);
   const toHex=color=>'#'+['r','g','b'].map(key=>Math.round(Math.max(0,Math.min(1,Number(color[key])||0))*255).toString(16).padStart(2,'0')).join('');
   const updateColor=()=>{const color=picker.value;for(const[key,index]of[['r',1],['g',3],['b',5]])commit([...path,key],parseInt(color.slice(index,index+2),16)/255,true);hex.textContent=color};
   picker.oninput=updateColor;picker.onchange=updateColor;
   const swatch=el('div','color-swatch');swatch.append(picker,hex);group.append(swatch);
   const alpha=build({kind:'f32'},()=>get().a,'alpha',[...path,'a']);group.append(alpha.node);row.append(group);
   const refresh=()=>{const color=toHex(get());if(document.activeElement!==picker)picker.value=color;hex.textContent=picker.value;alpha.refresh()};refresh();return{node:row,refresh};
  }
  if(['struct','tuple','Vec','array'].includes(t.kind)){
   const group=el(top&&t.kind!=='Vec'&&t.kind!=='array'?'div':'details','edit-group');
   const summary=el('summary');if(group.tagName==='DETAILS'){group.open=t.kind==='tuple';group.append(summary)}
   const body=el('div','edit-children');group.append(body);row.append(group);
   let page=0,shape='',children=[];
   function draw(){body.replaceChildren();children=[];const v=get();
    if(t.kind==='struct')for(const f of t.fields){const child=build(f.type,()=>get()[f.name],f.name,[...path,f.name]);children.push(child);body.append(child.node)}
    else{for(let i=page*20;i<Math.min(v.length,(page+1)*20);i++){const child=build(t.kind==='tuple'?t.items[i]:t.item,()=>get()[i],String(i),[...path,i]);children.push(child);body.append(child.node)}
     if(v.length>20){const nav=el('div','edit-pagination');for(const[title,delta]of[['Previous',-1],['Next',1]]){const b=el('button');b.type='button';b.textContent=title;b.disabled=page+delta<0||(page+delta)*20>=v.length;b.onclick=()=>{page+=delta;draw()};nav.append(b)}body.append(nav)}
    }
   }
   const refresh=()=>{const v=get(),nextShape=t.kind==='struct'?'fields':String(v.length);summary.textContent=t.kind==='struct'?'Fields':`${v.length} elements`;if(shape!==nextShape){if(group.contains(document.activeElement))return;shape=nextShape;page=Math.min(page,Math.max(0,Math.ceil((v.length??0)/20)-1));draw()}for(const c of children)c.refresh()};refresh();return{node:row,refresh};
  }
  if(t.kind==='Option'){
   const group=el('div','edit-option'),select=el('select'),nested=el('div','edit-children');select.setAttribute('aria-label',aria+' variant');
   for(const name of['None','Some']){const o=el('option');o.textContent=name;select.append(o)}controls.push(select);
   let child=null,wasSome=null;
   select.onchange=()=>commit(path,select.value==='None'?null:{Some:defaultValue(t.item)});
   const refresh=()=>{const some=get()!==null;select.value=some?'Some':'None';if(some!==wasSome){if(nested.contains(document.activeElement))return;wasSome=some;nested.replaceChildren();child=some?build(t.item,()=>get().Some,'Some',[...path,'Some']):null;if(child)nested.append(child.node)}child?.refresh()};
   group.append(select,nested);row.append(group);refresh();return{node:row,refresh};
  }
  if(t.kind==='enum'){
   const select=el('select');select.setAttribute('aria-label',aria);for(const variant of t.variants){const o=el('option');o.textContent=variant;select.append(o)}controls.push(select);select.onchange=()=>commit(path,select.value);row.append(select);const refresh=()=>{if(document.activeElement!==select)select.value=get()};refresh();return{node:row,refresh};
  }
  const input=el('input','state-input');input.setAttribute('aria-label',aria);input.id=crypto.randomUUID();if(caption)caption.htmlFor=input.id;controls.push(input);
  const refresh=()=>{if(document.activeElement===input||dragging)return;if(t.kind==='bool')input.checked=get();else input.value=t.kind==='String'?get():displayNumber(get(),t.kind)};let dragging=false;
  if(t.kind==='bool'){input.type='checkbox';input.onchange=()=>commit(path,input.checked);row.append(input);refresh();return{node:row,refresh}}
  if(t.kind==='String'){input.type='text';input.onchange=()=>commit(path,input.value);row.append(input)}
  else{
   const big=t.kind==='i64'||t.kind==='u64',integer=!t.kind.startsWith('f');input.type=big?'text':'number';input.inputMode=integer?'numeric':'decimal';input.step=integer?'1':'any';
   const read=()=>big?input.value:input.value.trim()===''?NaN:Number(input.value);input.onchange=()=>commit(path,read());
   const number=el('div','edit-number'),fieldLabel=top?onScrub.label:caption,usingLabel=!!fieldLabel,scrub=usingLabel?fieldLabel:el('button','scrub-number');if(usingLabel){scrub.classList.add('scrub-number','state-scrub-label');scrub.setAttribute('role','button');scrub.tabIndex=0;scrub.onclick=event=>event.preventDefault();scrub.onkeydown=event=>{if((event.key==='Enter'||event.key===' ')&&!locked){event.preventDefault();input.focus()}}}else{scrub.type='button';scrub.textContent='↔'}scrub.setAttribute('aria-label',`Drag to adjust ${aria}`);scrub.title='Drag to adjust. Shift: faster. Alt: finer.';controls.push(scrub);
   scrub.onpointerdown=e=>{if(e.button!==0||locked)return;e.preventDefault();const x=e.clientX;let base;try{base=big?BigInt(input.value):Number(input.value);if(!big&&!Number.isFinite(base))return}catch{return}try{onScrub.start?.()}catch(e){error.textContent=e.message;return}dragging=true;
    startScrubDrag(scrub,e,{move(pixels,event){try{input.value=String(scrubNumber(t.kind,base,pixels,event));commit(path,read(),true)}catch(e){error.textContent=e.message}},finish(){if(!dragging)return;dragging=false;commit(path,read(),true);onScrub.end?.()}});
   };if(!usingLabel)number.append(scrub);number.append(input);row.append(number);
  }
  const applyInput=input.onchange;let dirty=false;input.oninput=()=>{dirty=true};input.onchange=()=>{if(dirty){dirty=false;applyInput()}};input.onblur=input.onchange;
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();dirty=false;applyInput();input.blur()}else if(e.key==='Escape'){dirty=false;input.value=t.kind==='String'?get():displayNumber(get(),t.kind);error.textContent='';input.blur()}};refresh();return{node:row,refresh};
 }
 const tree=build(parseSchema(slot.schema),()=>value,slot.name,[],true);root.append(tree.node,error);
 return{node:root,update(next,disabled=false){slot=next;locked=disabled;
  // Individual focused inputs retain their draft; siblings still follow live state.
  try{value=decodeState(slot.schema,slot.current);tree.refresh()}catch(e){error.textContent=e.message}
  for(const control of controls)if(control.isConnected){control.disabled=disabled;if(control.classList.contains('state-scrub-label')){control.setAttribute('aria-disabled',String(disabled));control.tabIndex=disabled?-1:0}}
 }};
}
function defaultValue(t){switch(t.kind){case'bool':return false;case'String':return'';case'enum':return t.variants[0];case'Option':return null;case'Vec':return[];case'array':return Array.from({length:t.length},()=>defaultValue(t.item));case'tuple':return t.items.map(defaultValue);case'struct':return Object.fromEntries(t.fields.map(f=>[f.name,defaultValue(f.type)]));case'u64':case'i64':return'0';default:return 0}}
