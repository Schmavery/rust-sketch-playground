import{methodReceiverRange,hoverDisplayType}from'./docs-code.mjs';
import{formatRust,formattingChange}from'./formatter.mjs';
import{createFilesPanel}from'./files-panel.mjs';
import{selectNextOccurrence}from'./editor-selection.mjs';
import{syntaxTree}from'@codemirror/language';
import{indexTypeDefinitions,localTypeDefinition,standardTypeUrl,typeTokens,literalType,localValueDefinition}from'./hover-types.mjs';
import{prepareDemoFiles,resetDemoProject}from'./demo-projects.mjs';
import{prepareDemoAssets}from'./demo-assets.mjs';
import{createDocsPanel}from'./docs-panel.mjs';
import{setupPanels}from'./panel-layout.mjs';
import{sourceAssetUrls}from'./asset-references.mjs';
import{selectRuntime}from'./runtime-package.mjs';
import{makeProjectHtml,readProjectHtml,toBase64,PROJECT_FORMAT,PROJECT_VERSION}from'./project-file.mjs';
import{loadProjectContext,loadLibrary,saveLibrary}from'./project-storage.mjs';
import{newProject,normalizeFiles,validPath,checkAssetBudget,assetSize,ASSET_LIMIT,FILE_LIMIT}from'./projects.mjs';
import{applyStateEdit}from'./state-codec.mjs';import{createStateEditor}from'./state-editor.mjs';
import{EditorState,Compartment}from'@codemirror/state';import{EditorView,drawSelection,lineNumbers,highlightActiveLine,highlightActiveLineGutter,keymap,hoverTooltip,activateHover}from'@codemirror/view';import{defaultKeymap,history,historyKeymap,indentWithTab,isolateHistory}from'@codemirror/commands';import{rust}from'@codemirror/lang-rust';
import{themes,editorTheme}from'./themes.mjs';import{typeAt}from'./type-info.mjs';
import{examples,exampleMeta,exampleFiles}from'./examples.mjs';import{transform,typeSerializers}from'./transform.mjs';import runtime from'./state-runtime.rs';
const $=s=>document.querySelector(s),status=$('#compiler-status'),runButton=$('#run'),resetButton=$('#reset'),stage=$('#stage');
let saving=false,saveRequest=null,projectTimer,switchingFile=false;
let library=await loadLibrary();
if(!library?.projects?.length&&!Object.hasOwn(examples,library?.currentDemo??'')){const old=await loadProjectContext(),name=old?.name??localStorage.getItem('rust-sketch-example')??'Bouncing ball',source=localStorage.getItem('rust-sketch-source')??examples['Bouncing ball'];const first=newProject(name,source,old?.aspect??exampleMeta[name]?.aspect??16/9);if(old?.assets){first.assets=old.assets;first.baseUrl=old.baseUrl}library={currentId:first.id,projects:[first],trash:[]};}
library.trash??=[];
if(library.currentDemo&&Object.hasOwn(examples,library.currentDemo)){const existing=library.projects.find(p=>p.demoKey===library.currentDemo);if(existing)library.currentId=existing.id;else{const demo=newProject(library.currentDemo,examples[library.currentDemo],exampleMeta[library.currentDemo]?.aspect??16/9);demo.demoKey=library.currentDemo;library.projects.push(demo);library.currentId=demo.id}}
let projectContext=library.projects.find(p=>p.id===library.currentId)??library.projects[0];
if(projectContext.demoKey){projectContext=resetDemoProject(projectContext,examples,exampleFiles);library.projects=library.projects.map(p=>p.id===projectContext.id?projectContext:p)}
prepareDemoFiles(projectContext);
await prepareDemoAssets(projectContext);
projectContext.openFile=Object.hasOwn(projectContext.files,projectContext.openFile)?projectContext.openFile:projectContext.entry;
const projectAssets=new Map(projectContext.assets.map(asset=>[asset.url,asset.bytes]));
function persistProject(){const metadata=new Map(projectContext.assets.map(a=>[a.url,a]));projectContext.assets=[...projectAssets].map(([url,bytes])=>({...metadata.get(url),url,bytes}));projectContext.updated=Date.now();projectContext.revision=(projectContext.revision??0)+1;library.currentId=projectContext.id;clearTimeout(projectTimer);projectTimer=setTimeout(()=>saveLibrary(library).catch(error=>output('Could not save projects locally: '+error.message,true)),300)}
let playbackPaused=false;
let ready=false,busy=false,queued=null,jobId=0,newest=0,pending=null,active=null,slots=[],lastGood=null,timer,revision=0;
function previewLoading(loading){$('#canvas-placeholder').style.display=loading?'flex':'none';stage.setAttribute('aria-busy',String(loading));if(loading)$('#canvas-placeholder h3').textContent='Loading sketch…'}
function setStatus(text,kind=''){status.textContent=text;status.className=kind;status.parentElement.hidden=!text;if(kind==='error'&&!active)previewLoading(false)}
function updateRunButton(){runButton.hidden=$('#live').checked;runButton.disabled=!ready||busy||$('#live').checked}
let inferredTypes=[],requestedRevision=-1;const themeConfig=new Compartment();
const savedTheme=localStorage.getItem('rust-sketch-theme'),themeId=themes[savedTheme]?savedTheme:'midnight';
function applyTheme(id){const root=document.documentElement,t=themes[id];root.dataset.theme=id;root.style.cssText='';if(t.ui){const [bg,panel,text,muted,border,accent,selection]=t.ui;const vars={bg,panel,editor:panel,text,muted,border,accent,'accent-text':t.dark?bg:'#ffffff',button:bg,'button-hover':selection,selection,active:`color-mix(in srgb, ${panel} 93%, ${accent})`,gutter:muted,state:bg,'badge-bg':selection,'badge-text':text,'good-bg':selection,'good-text':accent,'transient-bg':selection,'transient-text':muted,error:t.dark?'#f48771':'#b42318'};for(const[key,value]of Object.entries(vars))root.style.setProperty('--'+key,value);root.style.colorScheme=t.dark?'dark':'light'}}
applyTheme(themeId);
for(const[id,theme]of Object.entries(themes)){const option=document.createElement('option');option.value=id;option.textContent=theme.name;$('#theme').append(option)}
$('#theme').value=themeId;$('#theme').onchange=()=>{const id=$('#theme').value;applyTheme(id);localStorage.setItem('rust-sketch-theme',id);view.dispatch({effects:themeConfig.reconfigure(editorTheme(id))})};
function jumpToType(target){if(projectContext.openFile!==target.file)showFile(target.file);view.dispatch({selection:{anchor:target.from,head:target.to},effects:EditorView.scrollIntoView(target.from,{y:'center'})});view.focus()}
function hoverLink(text,target,action){const link=document.createElement('a');link.className='type-hover-docs';link.textContent=text;link.href=target;link.onmousedown=event=>event.preventDefault();if(action)link.onclick=event=>{event.preventDefault();action()};else{link.target='_blank';link.rel='noopener';link.title='Open '+text+' in Rust documentation'}return link}
function receiverTypeAt(source,from){const range=methodReceiverRange(source,from);return range?typeAt(inferredTypes,range.from,range.to):null}
const typeHover=hoverTooltip(async(editor,pos,side)=>{
 const syntax=syntaxTree(editor.state).resolveInner(pos,side),word=['Integer','Float'].includes(syntax.name)?{from:syntax.from,to:syntax.to}:editor.state.wordAt(pos);if(!word||(pos===word.from&&side<0)||(pos===word.to&&side>0))return null;
 if(!['Identifier','TypeIdentifier','ScopeIdentifier','FieldIdentifier','BoundIdentifier','Integer','Float','Boolean'].includes(syntaxTree(editor.state).resolveInner(word.from,1).name))return null;
 const state=editor.state,source=state.doc.toString(),name=state.sliceDoc(word.from,word.to),type=literalType(name,syntaxTree(state).resolveInner(word.from,1).name)??typeAt(inferredTypes,word.from,word.to),file=projectContext.openFile,projectId=projectContext.id;
 const definitions=indexTypeDefinitions(projectContext.files,projectContext.entry),local=localTypeDefinition(definitions,name,file,word.from,source),standard=standardTypeUrl(name);
 const receiverType=receiverTypeAt(source,word.from),entry=await docsPanel.findForHover(source,word.from,word.to,type,receiverType),displayType=hoverDisplayType(type,receiverType,entry);
 if(editor.state.doc!==state.doc||projectContext.id!==projectId||projectContext.openFile!==file||(!type&&!entry&&!local&&!standard))return null;
 return{pos:word.from,end:word.to,above:true,create(){
  const dom=document.createElement('div');dom.className='type-hover';dom.setAttribute('role','tooltip');const code=document.createElement('code');
  if(type){
   if(local?.kind==='function'&&type.startsWith('fn '))code.append(hoverLink(name,'#'+local.file+':'+local.from,()=>jumpToType(local)));else if(entry?.kind==='function')code.append(hoverLink(name,'#'+entry.path,()=>docsPanel.openEntry(entry)));else if(literalType(name,syntaxTree(state).resolveInner(word.from,1).name)){const literal=document.createElement('span');literal.className='tok-number';literal.textContent=name;code.append(literal)}else code.append(document.createTextNode(name));
   code.append(document.createTextNode(': '));let last=0;
   for(const token of typeTokens(displayType)){code.append(document.createTextNode(displayType.slice(last,token.from)));const target=localTypeDefinition(definitions,token.text,file,word.from,source),api=docsPanel.findType(token.text),url=standardTypeUrl(token.text);
    if(target){const link=hoverLink(token.text,'#'+target.file+':'+target.from,()=>jumpToType(target));link.title='Go to '+target.file;code.append(link)}else if(api)code.append(hoverLink(token.text,'#'+api.path,()=>docsPanel.openEntry(api)));else if(url)code.append(hoverLink(token.text,url,()=>{const std=docsPanel.findType(token.text);if(std)docsPanel.openEntry(std)}));else code.append(document.createTextNode(token.text));last=token.to;
   }code.append(document.createTextNode(displayType.slice(last)));
  }else if(local){const link=hoverLink(name,'#'+local.file+':'+local.from,()=>jumpToType(local));link.title='Go to '+local.file;code.append(link)}else if(standard){const api=docsPanel.findType(name);code.append(hoverLink(name,standard,()=>{if(api)docsPanel.openEntry(api)}))}else{const label=entry.signature,index=label.search(new RegExp('\\b'+name+'\\b')),link=hoverLink(name,'#'+entry.path,()=>docsPanel.openEntry(entry));if(index>=0)code.append(document.createTextNode(label.slice(0,index)),link,document.createTextNode(label.slice(index+name.length)));else code.append(link,document.createTextNode(': '+label))}
  dom.append(code);return{dom};
 }};
},{hoverTime:250,hideOnChange:true});
async function navigateSymbol(editor,pos){const syntax=syntaxTree(editor.state).resolveInner(pos,1),word=['Integer','Float'].includes(syntax.name)?{from:syntax.from,to:syntax.to}:editor.state.wordAt(pos);if(!word)return;const source=editor.state.doc.toString(),name=source.slice(word.from,word.to),node=syntaxTree(editor.state).resolveInner(word.from,1);if(!['Identifier','TypeIdentifier','ScopeIdentifier','FieldIdentifier','BoundIdentifier','Integer','Float','Boolean'].includes(node.name))return;
 const project=projectContext.id,file=projectContext.openFile,state=editor.state,type=literalType(name,node.name)??typeAt(inferredTypes,word.from,word.to),definitions=indexTypeDefinitions(projectContext.files,projectContext.entry);
 const binding=localValueDefinition(source,name,word.from);if(binding){jumpToType({...binding,file});return}const local=localTypeDefinition(definitions,name,file,word.from,source);if(local){jumpToType(local);return}
 const api=await docsPanel.findForHover(source,word.from,word.to,type,receiverTypeAt(source,word.from));if(projectContext.id!==project||projectContext.openFile!==file||editor.state.doc!==state.doc)return;
 if(api){docsPanel.openEntry(api);return}const direct=docsPanel.findType(name);if(direct){docsPanel.openEntry(direct);return}
 for(const token of typeTokens(type??'')){const target=localTypeDefinition(definitions,token.text,file,word.from,source);if(target){jumpToType(target);return}const doc=docsPanel.findType(token.text);if(doc){docsPanel.openEntry(doc);return}}
}
function output(text,open=false){$('#diagnostics').textContent=text;$('#diagnostics-panel').hidden=!text.trim();$('#diagnostics-summary').textContent=open?'Compiler needs your attention':'Compiler output';$('#diagnostics-panel').open=open}
const view=new EditorView({parent:$('#editor'),state:EditorState.create({doc:projectContext.files[projectContext.openFile],extensions:[EditorState.allowMultipleSelections.of(true),drawSelection(),EditorView.domEventHandlers({mousedown(event,editor){if(event.button!==0||!(event.metaKey||event.ctrlKey)||event.altKey)return false;const pos=editor.posAtCoords({x:event.clientX,y:event.clientY});if(pos===null)return false;event.preventDefault();navigateSymbol(editor,pos);return true}}),EditorView.clickAddsSelectionRange.of(event=>event.altKey),lineNumbers(),highlightActiveLine(),highlightActiveLineGutter(),history(),rust(),themeConfig.of(editorTheme(themeId)),typeHover,EditorView.lineWrapping,keymap.of([{key:'Mod-s',run:()=>{$('#reformat').click();return true},preventDefault:true},{key:'Mod-d',run:selectNextOccurrence,preventDefault:true},{key:'Mod-i',run:editor=>{const pos=editor.state.selection.main.head;const word=editor.state.wordAt(pos);activateHover(editor,pos,word&&pos===word.to?-1:1,{tooltip:typeHover});return true}},{key:'Mod-Enter',run:()=>{if(!runButton.disabled)run();return true}},indentWithTab,...defaultKeymap,...historyKeymap]),EditorView.contentAttributes.of({'aria-label':'Rust source',role:'textbox','aria-multiline':'true'}),EditorView.updateListener.of(update=>{if(update.docChanged){inferredTypes=[];if(switchingFile)return;revision++;projectContext.files[projectContext.openFile]=view.state.doc.toString();persistProject();clearTimeout(timer);if($('#live').checked)timer=setTimeout(()=>run(),1200)}})]})});
$('#reformat').onclick=async()=>{const button=$('#reformat'),project=projectContext.id,file=projectContext.openFile,source=view.state.doc.toString();button.disabled=true;button.setAttribute('aria-busy','true');button.title='Formatting…';try{const formatted=await formatRust(source);if(projectContext.id!==project||projectContext.openFile!==file||view.state.doc.toString()!==source||$('#editor').hidden)return;const changes=formattingChange(source,formatted);if(changes){view.dispatch({changes,annotations:isolateHistory.of('full'),userEvent:'input.format'});view.focus()}}catch(error){if(projectContext.id===project&&projectContext.openFile===file)output('Could not reformat this file:\n'+error.message,true)}finally{button.disabled=false;button.removeAttribute('aria-busy');button.title='Reformat'}};
function setPreviewShape(){stage.style.aspectRatio=String(projectContext.aspect);$('.preview-canvas').style.setProperty('--preview-aspect',String(projectContext.aspect))}
setPreviewShape();
function openDemo(name){let project=library.projects.find(p=>p.demoKey===name);if(!project){project=newProject(name,examples[name],exampleMeta[name]?.aspect??16/9);project.demoKey=name;library.projects.push(project)}openProject(project.id)}
function updatePlaybackControls(){const unavailable=!active||!!pending||!!scrubSession,button=$('#playback');button.disabled=unavailable;button.textContent=playbackPaused?'▶':'Ⅱ';button.title=playbackPaused?'Play':'Pause';button.setAttribute('aria-label',playbackPaused?'Play preview':'Pause preview');$('#step-frame').disabled=unavailable}
function setPlayback(paused){playbackPaused=paused;updatePlaybackControls();if(active?.previewOnly){launch(active.bytes,false);return}active?.frame.contentWindow.postMessage({type:'playback',paused},location.origin)}
$('#playback').onclick=()=>setPlayback(!playbackPaused);
$('#step-frame').onclick=()=>{playbackPaused=true;updatePlaybackControls();if(active?.previewOnly)launch(active.bytes,false);else active?.frame.contentWindow.postMessage({type:'step'},location.origin)};
runButton.onclick=()=>run();resetButton.onclick=()=>{if(lastGood)launch(lastGood.bytes,true)};
$('#live').onchange=()=>{updateRunButton();if($('#live').checked)run();else clearTimeout(timer)};
function clearPreview(){scrubSession=null;newest=++jobId;queued=null;if(pending){clearTimeout(pending.timeout);pending.frame.remove();pending=null}active?.frame.remove();active=null;lastGood=null;slots=[];latestStateEdits.clear();drawStates();resetButton.disabled=true;previewLoading(true);output('');setStatus('');updatePlaybackControls()}
const stateRows=new Map(),latestStateEdits=new Map();let scrubSession=null;
const editKey=edit=>JSON.stringify([edit.name,edit.patch?.path??[]]);
function beginScrub(){
 if(busy||!active||pending||scrubSession)throw Error('Wait for the sketch to finish starting.');
 scrubSession={id:crypto.randomUUID(),token:active.token,bytes:active.bytes,baseline:null,edits:new Map(),version:0,released:false};
 updatePlaybackControls();active.frame.contentWindow.postMessage({type:'scrub-pause',request:scrubSession.id},location.origin);
}
function scrubValues(session){let values=session.baseline;for(const edit of session.edits.values())values=applyStateEdit(values,edit);return values}
function drawScrub(){if(!scrubSession?.baseline)return;slots=scrubValues(scrubSession);drawStates()}
function launchScrub(){const session=scrubSession;if(!session?.baseline)return;
 if(!session.edits.size){if(session.released){active?.frame.contentWindow.postMessage({type:'playback',paused:playbackPaused},location.origin);scrubSession=null;updatePlaybackControls()}return}
 drawScrub();launch(session.bytes,false,[...session.edits.values()],{id:session.id,version:session.version,baseline:session.baseline,preview:!session.released});
}
function endScrub(){if(!scrubSession)return;scrubSession.released=true;launchScrub()}
function cancelScrub(){scrubSession=null;active?.frame.contentWindow.postMessage({type:'playback',paused:playbackPaused},location.origin);updatePlaybackControls()}
function editState(edit){
 if(scrubSession){const session=scrubSession;session.edits.set(editKey(edit),edit);session.version++;if(!session.baseline)return;drawScrub();if(!pending)launchScrub();return}
 if(busy||!active||(pending&&!pending.edit))throw Error('Wait for the sketch to finish starting.');
 applyStateEdit(slots,edit);
 if(pending){if(!pending.started){const edits=Array.isArray(pending.edit)?pending.edit:[pending.edit];pending.edit=[...edits.filter(old=>editKey(old)!==editKey(edit)),edit]}else latestStateEdits.set(editKey(edit),edit)}
 else launch(active.bytes,false,[edit]);
}

function drawStates(){
 const container=$('#states'),visible=slots.filter(slot=>!slot.schema.startsWith('transient:')),present=new Set(visible.map(s=>s.name));
 for(const[name,entry]of stateRows)if(!present.has(name)){entry.row.remove();stateRows.delete(name)}
 container.querySelector('.empty')?.remove();
 if(!visible.length){const p=document.createElement('p');p.className='empty';p.textContent='No persisted state.';container.append(p)}
 for(const slot of visible){
  let entry=stateRows.get(slot.name);const identity=slot.schema+JSON.stringify(slot.initial);
  if(entry?.identity!==identity){entry?.row.remove();const row=document.createElement('div'),name=document.createElement('span'),body=document.createElement('div');row.className='state-row';name.className='state-name';name.textContent=slot.name;name.title=slot.name;body.className='state-control';let editor=null;
   try{editor=createStateEditor(slot,editState,{start:beginScrub,end:endScrub,label:name});body.append(editor.node)}catch{const value=document.createElement('span');value.className='state-value';body.append(value)}
   row.append(name,body);container.append(row);entry={row,body,editor,identity};stateRows.set(slot.name,entry);
  }
  if(entry.editor)entry.editor.update(slot,busy||!!(pending&&!pending.edit));else{entry.body.firstChild.textContent=slot.view||slot.schema.replace('transient:','');entry.body.firstChild.title=slot.view||slot.schema}
 }
}

const worker=new Worker('./compiler-worker.js',{type:'module'});worker.postMessage({type:'init'});
worker.onmessage=({data})=>{
 if(data.type==='export-result'){finishSave(data.result);return}
 if(data.type==='types'){if(data.id===newest&&requestedRevision===revision)inferredTypes=data.types;return}
 if(data.type==='status'){if(!ready)setStatus(data.text)}
 if(data.type==='ready'){ready=true;$('#save-project').disabled=false;updateRunButton();run();return}
 if(data.type==='error'){if(saveRequest&&data.id===saveRequest.id){finishSave({ok:false,log:data.error,diagnostics:[]});return}busy=false;setStatus('Compiler error','error');output(data.error,true);updateRunButton();return}
 if(data.type!=='result')return;
 busy=false;updateRunButton();
 const {result}=data;if(data.id!==newest){if(queued){const q=queued;queued=null;send(q)}return}
 if(result.ok){lastGood={bytes:result.bytes,projectId:projectContext.id};output(result.diagnostics.map(d=>d.rendered).join('\n'));setStatus(`Compiled in ${(result.ms/1000).toFixed(2)}s · starting sketch`);launch(result.bytes,data.id===resetJob)}
 else{setStatus('Compile error','error');output(result.diagnostics.length?result.diagnostics.map(d=>d.rendered).join('\n'):result.log,true)}
 if(queued){const q=queued;queued=null;send(q)}
};
worker.onerror=e=>{setStatus('Compiler worker failed','error');output(e.message,true);busy=false;updateRunButton()};
let resetJob=-1;
function send(job){busy=true;updateRunButton();setStatus('Compiling…');worker.postMessage({type:'compile',...job})}
function prepareProject(preserve=true){
 normalizeFiles(projectContext.files);const entry=projectContext.entry,main=transform(projectContext.files[entry],runtime,{preserve});
 const files={...projectContext.files};for(const[path,source]of Object.entries(files))if(path!==entry&&preserve)files[path]=source+'\n'+typeSerializers(source).replaceAll('__live::','crate::__live::');
 files[entry]=main.source;const path=projectContext.openFile;
 return{source:main.source,files,entry,mapping:path===entry?main.mapping:[{from:0,to:projectContext.files[path].length,sourceFrom:0}],analysisSource:files[path],analysisFile:path};
}
function run(reset=false){clearTimeout(timer);if(!ready)return;let generated;try{generated=prepareProject()}catch(error){newest=++jobId;queued=null;setStatus('Source needs attention','error');output(error.message,true);return}requestedRevision=revision;const job={id:++jobId,...generated};newest=job.id;if(reset)resetJob=job.id;if(busy){queued=job;setStatus('Queued…')}else send(job)}

function startPending(previous){if(!pending||pending.started)return;if(pending.scrub)previous=pending.scrub.baseline;try{if(pending.edit)for(const edit of Array.isArray(pending.edit)?pending.edit:[pending.edit])previous=applyStateEdit(previous,edit)}catch(error){clearTimeout(pending.timeout);pending.frame.remove();pending=null;cancelScrub();setStatus('State edit failed','error');output(error.message,true);return}pending.started=true;pending.previewOnly=!!pending.scrub&&(pending.scrub.preview||playbackPaused);pending.frame.contentWindow.postMessage({type:'start',token:pending.token,bytes:pending.bytes,previous,assets:[...projectAssets].map(([url,bytes])=>({url,bytes})),assetBase:projectContext.baseUrl,scrubPreview:pending.previewOnly,paused:playbackPaused},location.origin)}
function launch(bytes,reset,edit=null,scrub=null){
 if(!edit)latestStateEdits.clear();
 if(!active)previewLoading(true);
 if(pending){pending.frame.remove();clearTimeout(pending.timeout)}
 const frame=document.createElement('iframe'),token=crypto.randomUUID();frame.title='Live Macroquad canvas';frame.src='./sketch.html';frame.style.opacity='0';frame.style.pointerEvents='none';
 pending={frame,token,bytes,reset,edit,scrub,focusEditor:view.hasFocus,timeout:setTimeout(()=>{if(pending?.token===token){pending.frame.remove();pending=null;cancelScrub();setStatus('Sketch did not start','error');output('The new sketch did not reach its first frame. Check for an infinite loop before next_frame().await.',true)}},15000)};stage.append(frame);updatePlaybackControls();
}
window.addEventListener('message',({source,origin,data})=>{
 if(origin!==location.origin)return;
 if(data.type==='asset'&&((pending?.token===data.token&&source===pending.frame.contentWindow)||(active?.token===data.token&&source===active.frame.contentWindow))){const candidate=[...projectAssets].filter(([url])=>url!==data.url).map(([url,bytes])=>({url,bytes}));candidate.push({url:data.url,bytes:data.bytes});try{checkAssetBudget(candidate);projectAssets.set(data.url,data.bytes);persistProject();renderAssets()}catch(error){output(error.message,true)}return}
 if(data.type==='scrub-snapshot'&&scrubSession?.id===data.request&&source===active?.frame.contentWindow){scrubSession.baseline=data.slots;launchScrub();return}
 if(data.type==='frame-ready'&&pending&&source===pending.frame.contentWindow){
  if(pending.scrub)startPending(pending.scrub.baseline);else if(active&&!pending.reset){active.frame.contentWindow.postMessage({type:'snapshot',request:pending.token},location.origin)}else startPending([]);return
 }
 if(data.type==='snapshot'&&pending?.token===data.request&&source===active?.frame.contentWindow){startPending(data.slots);return}
 if(data.type==='running'&&pending?.token===data.token&&source===pending.frame.contentWindow){clearTimeout(pending.timeout);active?.frame.remove();active=pending;pending=null;active.frame.style.opacity='1';active.frame.style.pointerEvents='auto';previewLoading(false);resetButton.disabled=false;updatePlaybackControls();if(active.focusEditor)view.focus();setStatus('');if(scrubSession&&active.scrub?.id===scrubSession.id){if(scrubSession.released&&!active.scrub.preview){scrubSession=null;updatePlaybackControls()}else if(active.scrub.version!==scrubSession.version||scrubSession.released)launchScrub();return}if(latestStateEdits.size){const edits=[...latestStateEdits.values()];latestStateEdits.clear();launch(active.bytes,false,edits)}return}
 if(data.type==='states'&&active?.token===data.token&&source===active.frame.contentWindow){if(!scrubSession){slots=data.slots;drawStates()}return}
 if(data.type==='runtime-error'&&((pending?.token===data.token&&source===pending.frame.contentWindow)||(active?.token===data.token&&source===active.frame.contentWindow))){cancelScrub();setStatus('Runtime error','error');output(data.error,true);if(pending?.token===data.token){clearTimeout(pending.timeout);pending.frame.remove();pending=null}return}
 if(data.type==='output'&&data.token===active?.token){$('#diagnostics').textContent+=data.text}
});
window.sketchLab={getSnapshot:()=>({ready,busy,slots,revision,running:!!active,pending:!!pending}),run:()=>run(),setSource:source=>view.dispatch({changes:{from:0,to:view.state.doc.length,insert:source}})};

$('#save-project').onclick=()=>{
 if(saving||!ready)return;
 commitProjectName();
 try{
  const source=projectContext.files[projectContext.entry],generated=prepareProject(false);
  const name=projectContext.name;
  saveRequest={id:++jobId,name,source,files:{...projectContext.files},entry:projectContext.entry,aspect:projectContext.aspect,baseUrl:projectContext.baseUrl,assets:new Map(projectAssets),assetMeta:projectContext.assets};
  saving=true;$('#save-project').disabled=true;$('#save-project').textContent='Compiling save…';
  worker.postMessage({type:'export',id:saveRequest.id,...generated,mapping:null});
 }catch(error){output(error.message,true)}
};
async function finishSave(result){
 const request=saveRequest;if(!request)return;
 try{
  if(!result.ok)throw Error(result.diagnostics?.map(d=>d.rendered).join('\n')||result.log||'The current source did not compile.');
  $('#save-project').textContent='Embedding assets…';
  await Promise.all(sourceAssetUrls(Object.values(request.files).join('\n'),request.baseUrl).map(async url=>{if(request.assets.has(url))return;const response=await fetch(url);if(!response.ok)throw Error(`Cannot embed ${url}: HTTP ${response.status}`);request.assets.set(url,toBase64(new Uint8Array(await response.arrayBuffer())))}));
  const responses=await Promise.all([fetch('./vendor/mq_js_bundle.js'),fetch('./standalone-player.js')]);for(const r of responses)if(!r.ok)throw Error('The standalone player could not be loaded.');
  const[mq,player]=await Promise.all(responses.map(r=>r.text()));
  const project={format:PROJECT_FORMAT,version:PROJECT_VERSION,name:request.name,source:request.source,files:request.files,entry:request.entry,aspect:request.aspect,baseUrl:request.baseUrl,wasm:toBase64(result.bytes),assets:[...request.assets].map(([url,bytes])=>({...request.assetMeta.find(a=>a.url===url),url,bytes}))};
  const html=makeProjectHtml(project,selectRuntime(mq,await WebAssembly.compile(result.bytes)),player),url=URL.createObjectURL(new Blob([html],{type:'text/html'})),link=document.createElement('a');link.href=url;link.download=(request.name.replace(/[^a-z0-9_-]+/gi,'-')||'game')+'.html';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }catch(error){output(error.message,true)}finally{saving=false;saveRequest=null;$('#save-project').disabled=!ready;$('#save-project').textContent='Save HTML'}
}
$('#import-project').onclick=()=>$('#project-file').click();
$('#project-file').onchange=async event=>{
 const file=event.target.files[0];if(!file)return;
 try{
  if(file.size>95000000)throw Error('This save is too large.');
  const saved=readProjectHtml(await file.text()),project=newProject(uniqueName(saved.name),saved.source,saved.aspect);
  project.files=saved.files??{'src/main.rs':saved.source};project.entry=saved.entry??'src/main.rs';project.openFile=project.entry;project.baseUrl=saved.baseUrl;project.assets=saved.assets;
  library.projects.push(project);openProject(project.id);

 }catch(error){output(error.message,true)}finally{event.target.value=''}
};

function uniqueName(name){let candidate=name,n=2;while(library.projects.some(p=>p.name===candidate))candidate=name+' '+n++;return candidate}
function renderProjects(){const select=$('#projects');select.replaceChildren();const personal=library.projects.filter(p=>!p.demoKey);if(personal.length){const group=document.createElement('optgroup');group.label='My projects';for(const project of personal){const option=document.createElement('option');option.value=project.id;option.textContent=project.name;group.append(option)}select.append(group)}const groups=new Map();for(const name of Object.keys(examples)){const meta=exampleMeta[name]??{},label=meta.group??'Demos';if(!groups.has(label)){const group=document.createElement('optgroup');group.label=label;groups.set(label,group)}const option=document.createElement('option');option.value='demo:'+name;option.textContent=meta.label??name;groups.get(label).append(option)}for(const label of ['Demos',...groups.keys()].filter((label,index,labels)=>labels.indexOf(label)===index)){const group=groups.get(label);if(group)select.append(group)}select.value=projectContext.demoKey?'demo:'+projectContext.demoKey:projectContext.id;$('#project-name').value=projectContext.name;$('#restore-project').hidden=!library.trash.length;$('#delete-project').hidden=Boolean(projectContext.demoKey)}

function showFile(path){if(!Object.hasOwn(projectContext.files,path))return;filesPanel.showSource();projectContext.openFile=path;switchingFile=true;view.dispatch({changes:{from:0,to:view.state.doc.length,insert:projectContext.files[path]}});switchingFile=false;inferredTypes=[];revision++;renderFiles();persistProject()}
async function openProject(id){$('.project-menu').open=false;persistProject();clearPreview();projectContext=library.projects.find(p=>p.id===id);if(projectContext.demoKey){projectContext=resetDemoProject(projectContext,examples,exampleFiles);library.projects=library.projects.map(p=>p.id===id?projectContext:p)}const target=projectContext;projectAssets.clear();for(const asset of target.assets)projectAssets.set(asset.url,asset.bytes);try{prepareDemoFiles(target);await prepareDemoAssets(target)}catch(error){output(error.message,true);return}if(projectContext!==target)return;projectAssets.clear();for(const asset of projectContext.assets)projectAssets.set(asset.url,asset.bytes);setPreviewShape();renderProjects();showFile(Object.hasOwn(projectContext.files,projectContext.openFile)?projectContext.openFile:projectContext.entry);filesPanel.reset();run(true)}
function createProject(name,source=examples['Bouncing ball'],aspect=16/9){const project=newProject(uniqueName(name),source,aspect);library.projects.push(project);openProject(project.id)}
$('#projects').onchange=()=>{const value=$('#projects').value;if(value.startsWith('demo:'))openDemo(value.slice(5));else openProject(value)};
function commitProjectName(){const name=$('#project-name').value.trim();if(name&&name!==projectContext.name){projectContext.name=name.slice(0,200);persistProject();const option=$('#projects').selectedOptions[0];if(option)option.textContent=projectContext.name}}
$('#project-name').oninput=commitProjectName;$('#project-name').onblur=commitProjectName;
$('#project-name').onkeydown=e=>{if(e.key==='Enter'){commitProjectName();$('#project-name').blur()}};
$('#new-project').onclick=()=>createProject('Untitled game');
$('#duplicate-project').onclick=()=>{const copy=structuredClone(projectContext);delete copy.demoKey;copy.id=crypto.randomUUID();copy.name=uniqueName(copy.name+' copy');copy.updated=Date.now();library.projects.push(copy);openProject(copy.id)};
$('#delete-project').onclick=()=>{const old=projectContext;persistProject();library.projects=library.projects.filter(p=>p.id!==old.id);library.trash.push(old);if(!library.projects.length)library.projects.push(newProject('Untitled game',examples['Bouncing ball']));openProject(library.projects[0].id)};
$('#restore-project').onclick=()=>{const restored=library.trash.pop();if(!restored)return;restored.name=uniqueName(restored.name);if(restored.demoKey&&library.projects.some(p=>p.demoKey===restored.demoKey))delete restored.demoKey;library.projects.push(restored);openProject(restored.id)};
function updateFilesVisibility(){const open=projectContext.filesOpen??Object.keys(projectContext.files).length>1;$('.editor-workspace').classList.toggle('files-collapsed',!open);$('#toggle-files').setAttribute('aria-expanded',String(open));$('#toggle-files').title=open?'Hide files and assets':'Show files and assets'}
$('#toggle-files').onclick=()=>{projectContext.filesOpen=!($('#toggle-files').getAttribute('aria-expanded')==='true');updateFilesVisibility();persistProject()};
function filesChanged(kind){persistProject();renderFiles();if(kind==='assets'&&lastGood?.projectId===projectContext.id&&!busy)launch(lastGood.bytes,false);else run()}
const filesPanel=createFilesPanel({project:()=>projectContext,assets:()=>projectAssets,openSource:showFile,changed:filesChanged,onError:message=>output(message,true)});
function renderFiles(){filesPanel.render();updateFilesVisibility()}
function renderAssets(){renderFiles()}
renderProjects();renderFiles();renderAssets();persistProject();

const panels=setupPanels(),docsPanel=createDocsPanel(()=>panels.clamp());
