import{EditorSelection}from'@codemirror/state';

export function nextOccurrenceSelection(state){
 const{main,ranges}=state.selection;
 if(main.empty){const word=state.wordAt(main.head);return word?state.selection.replaceRange(EditorSelection.range(word.from,word.to)):state.selection}
 const text=state.doc.toString(),needle=text.slice(main.from,main.to);
 const available=from=>!ranges.some(range=>from<range.to&&from+needle.length>range.from);
 for(const[start,end]of[[main.to,text.length],[0,main.from]]){
  for(let from=text.indexOf(needle,start);from>=0&&from+needle.length<=end;from=text.indexOf(needle,from+1)){
   if(available(from))return state.selection.addRange(EditorSelection.range(from,from+needle.length));
  }
 }
 return state.selection;
}
export function selectNextOccurrence(view){const selection=nextOccurrenceSelection(view.state);if(selection!==view.state.selection)view.dispatch({selection,scrollIntoView:true,userEvent:'select.search'});return true}
