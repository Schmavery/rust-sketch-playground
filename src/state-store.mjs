export const equalBytes=(a,b)=>a?.length===b?.length&&a.every((v,i)=>v===b[i]);
export class StateStore{
 constructor(previous=new Map()){this.previous=previous;this.slots=new Map();}
 init(name,schema,initial){
  if(this.slots.has(name))return this.slots.get(name);
  const old=this.previous.get(name),transient=schema.startsWith('transient:');
  const compatible=!transient&&old&&old.schema===schema&&equalBytes(old.initial,initial);
  const reason=transient?'transient':compatible?'preserved':!old?'new':old.schema!==schema?'type changed':'initial changed';
  const slot={name,schema,initial:initial.slice(),current:compatible?old.current.slice():initial.slice(),view:compatible?old.view:'',status:reason,restore:!!compatible};this.slots.set(name,slot);return slot;
 }
 save(name,bytes,view){const s=this.slots.get(name);if(s){s.current=bytes.slice();s.view=view}}
 snapshot(){return[...this.slots.values()].map(s=>({...s,initial:Array.from(s.initial),current:Array.from(s.current)}))}
}
