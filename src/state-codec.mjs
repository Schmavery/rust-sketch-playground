// The schema is emitted by state-runtime.rs and the generated struct serializers.
// 64-bit integers use decimal strings in JSON so edits never lose precision.
export function parseSchema(schema){
 let i=0;const ws=()=>{while(/\s/.test(schema[i]??'')&&i<schema.length)i++};
 const eat=c=>{ws();if(schema[i]!==c)throw Error(`Expected ${c} in state schema`);i++};
 function type(){ws();if(schema.slice(i).startsWith('enum ')){i+=5;const m=/^[A-Za-z_]\w*/.exec(schema.slice(i));if(!m)throw Error('Invalid enum');i+=m[0].length;eat('{');const variants=[];while(schema[i]!=='}'){if(variants.length)eat(',');ws();const v=/^[A-Za-z_]\w*/.exec(schema.slice(i));if(!v)throw Error('Invalid enum variant');variants.push(v[0]);i+=v[0].length;ws()}i++;return{kind:'enum',variants}}if(schema[i]==='['){i++;const item=type();eat(';');const m=/^\d+/.exec(schema.slice(i));if(!m)throw Error('Invalid array length');i+=m[0].length;eat(']');return{kind:'array',item,length:Number(m[0])}}
 if(schema[i]==='('){i++;const items=[type()];eat(',');items.push(type());eat(')');return{kind:'tuple',items}}
 const m=/^[A-Za-z_][\w:]*/.exec(schema.slice(i));if(!m)throw Error('Unsupported state schema');const name=m[0];i+=name.length;ws();
 if(name==='Vec'||name==='Option'){eat('<');const item=type();eat('>');return{kind:name,item}}
 if(name==='Vec2'||name==='Color'){eat('(');const fields=(name==='Vec2'?['x','y']:['r','g','b','a']).map((name,index)=>{if(index)eat(',');return{name,type:type()}});eat(')');return{kind:'struct',name,fields}}
 if(schema[i]==='{'){i++;const fields=[];ws();while(schema[i]!=='}'){if(fields.length)eat(',');ws();const field=/^[A-Za-z_]\w*/.exec(schema.slice(i));if(!field)throw Error('Invalid struct field');i+=field[0].length;eat(':');fields.push({name:field[0],type:type()});ws()}i++;return{kind:'struct',fields}}
 if(!/^(f32|f64|[iu](8|16|32|64)|usize|isize|bool|String)$/.test(name))throw Error('This value cannot be edited');return{kind:name};
 }
 const result=type();ws();if(i!==schema.length)throw Error('Unsupported state schema');return result;
}
const numberInfo={f32:['Float32',4],f64:['Float64',8],u8:['Uint8',1],u16:['Uint16',2],u32:['Uint32',4],u64:['BigUint64',8],i8:['Int8',1],i16:['Int16',2],i32:['Int32',4],i64:['BigInt64',8],usize:['Uint32',4],isize:['Int32',4]};
const decoder=new TextDecoder('utf-8',{fatal:true}),encoder=new TextEncoder();
export function decodeState(schema,bytes){
 const data=Uint8Array.from(bytes),view=new DataView(data.buffer);let offset=0;
 function take(n){if(!Number.isSafeInteger(n)||n<0||offset+n>data.length)throw Error('Invalid serialized state');const start=offset;offset+=n;return start}
 const count=()=>view.getUint32(take(4),true);
 function read(t){const n=numberInfo[t.kind];if(n){const v=view['get'+n[0]](take(n[1]),true);return typeof v==='bigint'?v.toString():Number.isFinite(v)?v:String(v)}
 switch(t.kind){
 case'enum':{const tag=count();if(tag>=t.variants.length)throw Error('Invalid enum tag');return t.variants[tag]}
 case'bool':{const b=view.getUint8(take(1));if(b>1)throw Error('Invalid boolean');return!!b}
 case'String':{const size=count(),start=take(size);return decoder.decode(data.subarray(start,start+size))}
 case'Vec':case'array':{const size=t.kind==='Vec'?count():t.length;if(size>100000)throw Error('Collection is too large to edit');return Array.from({length:size},()=>read(t.item))}
 case'Option':return read({kind:'bool'})?{Some:read(t.item)}:null;
 case'tuple':return t.items.map(read);
 case'struct':return Object.fromEntries(t.fields.map(f=>[f.name,read(f.type)]));
 }}
 const value=read(parseSchema(schema));if(offset!==data.length)throw Error('Trailing state bytes');return value;
}
export function encodeState(schema,value){
 const data=new Uint8Array(4000000),view=new DataView(data.buffer);let offset=0;
 function reserve(n){if(offset+n>data.length)throw Error('State exceeds 4 MB');const start=offset;offset+=n;return start}
 const count=n=>view.setUint32(reserve(4),n,true);
 function write(t,v,path){const bad=message=>{throw Error(`${path}: ${message}`)};const n=numberInfo[t.kind];if(n){let number=v;if(t.kind==='u64'||t.kind==='i64'){
 if(typeof v!=='string'||! /^-?\d+$/.test(v))bad('use a decimal string for a 64-bit integer');number=BigInt(v);const signed=t.kind==='i64',min=signed?-(1n<<63n):0n,max=signed?(1n<<63n)-1n:(1n<<64n)-1n;if(number<min||number>max)bad(`outside ${t.kind} range`);
 }else if(t.kind[0]==='f'){
 if(typeof v==='string'&&['NaN','Infinity','-Infinity'].includes(v))number=Number(v);else if(typeof v!=='number'||!Number.isFinite(v))bad('expected a finite number');
 if(t.kind==='f32'&&Number.isFinite(number)&&!Number.isFinite(Math.fround(number)))bad('outside f32 range');
 }else{const signed=t.kind[0]==='i',bits=n[1]*8,min=signed?-(2**(bits-1)):0,max=signed?2**(bits-1)-1:2**bits-1;if(!Number.isInteger(v)||v<min||v>max)bad(`expected an integer in ${t.kind} range`)}
 view['set'+n[0]](reserve(n[1]),number,true);return}
 switch(t.kind){
 case'enum':{const index=t.variants.indexOf(v);if(index<0)bad('unknown enum variant');count(index);return}
 case'bool':if(typeof v!=='boolean')bad('expected true or false');view.setUint8(reserve(1),v?1:0);return;
 case'String':{if(typeof v!=='string')bad('expected a string');const bytes=encoder.encode(v);count(bytes.length);data.set(bytes,reserve(bytes.length));return}
 case'Vec':case'array':case'tuple':{if(!Array.isArray(v))bad('expected an array');if(v.length>100000)bad('maximum 100,000 elements');if(t.kind==='array'&&v.length!==t.length)bad(`expected ${t.length} elements`);if(t.kind==='tuple'&&v.length!==t.items.length)bad(`expected ${t.items.length} elements`);if(t.kind==='Vec')count(v.length);v.forEach((item,i)=>write(t.kind==='tuple'?t.items[i]:t.item,item,`${path}[${i}]`));return}
 case'Option':if(v===null){write({kind:'bool'},false,path);return}if(typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==1||!Object.hasOwn(v,'Some'))bad('expected null or {"Some": value}');write({kind:'bool'},true,path);write(t.item,v.Some,path+'.Some');return;
 case'struct':if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==t.fields.length||t.fields.some(f=>!Object.hasOwn(v,f.name)))bad(`expected fields: ${t.fields.map(f=>f.name).join(', ')}`);for(const field of t.fields)write(field.type,v[field.name],path+'.'+field.name);return;
 }}
 write(parseSchema(schema),value,'value');return Array.from(data.subarray(0,offset));
}
export function patchStateValue(value,path,replacement){
 if(!path.length)return replacement;
 let target=value;for(const key of path.slice(0,-1)){if(target===null||typeof target!=='object'||!Object.hasOwn(target,key))throw Error('This field changed. Try editing it again.');target=target[key]}
 const key=path.at(-1);if(target===null||typeof target!=='object'||!Object.hasOwn(target,key))throw Error('This field changed. Try editing it again.');target[key]=replacement;return value;
}
export function applyStateEdit(snapshot,edit){
 const slot=snapshot.find(s=>s.name===edit.name);
 if(!slot||slot.schema!==edit.schema||slot.initial.length!==edit.initial.length||!slot.initial.every((b,i)=>b===edit.initial[i]))throw Error('This state changed type or initializer. Reopen it to edit.');
 const current=edit.patch?encodeState(slot.schema,patchStateValue(decodeState(slot.schema,slot.current),edit.patch.path,edit.patch.value)):edit.current.slice();
 return snapshot.map(s=>s===slot?{...s,current,view:''}:s);
}
