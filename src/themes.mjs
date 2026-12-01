import{EditorView}from'@codemirror/view';
import{HighlightStyle,syntaxHighlighting}from'@codemirror/language';
import{tags}from'@lezer/highlight';
export const themes={
 midnight:{name:'Midnight',dark:true,keyword:'#cda4f3',string:'#9ad59a',number:'#e7bd85',type:'#7ecbd6',function:'#8abcf0',comment:'#7e8a9c'},
 paper:{name:'Paper',dark:false,keyword:'#9a347a',string:'#1b775b',number:'#9d4b12',type:'#006c8a',function:'#365db8',comment:'#708090'},
 forest:{name:'Forest',dark:true,keyword:'#d8b2f1',string:'#b6d88a',number:'#e8bf82',type:'#8ed4c5',function:'#a4cfee',comment:'#829b8b'},
 "one-dark":{"name": "One Dark", "dark": true, "keyword": "#c678dd", "string": "#98c379", "number": "#d19a66", "type": "#e5c07b", "function": "#61afef", "comment": "#7f848e", "ui": ["#21252b", "#282c34", "#abb2bf", "#7f848e", "#3e4451", "#61afef", "#3e4451"]},
 "dracula":{"name": "Dracula", "dark": true, "keyword": "#ff79c6", "string": "#f1fa8c", "number": "#bd93f9", "type": "#8be9fd", "function": "#50fa7b", "comment": "#6272a4", "ui": ["#21222c", "#282a36", "#f8f8f2", "#a4acc9", "#44475a", "#bd93f9", "#44475a"]},
 "nord":{"name": "Nord", "dark": true, "keyword": "#81a1c1", "string": "#a3be8c", "number": "#b48ead", "type": "#8fbcbb", "function": "#88c0d0", "comment": "#7b88a1", "ui": ["#2e3440", "#3b4252", "#eceff4", "#a6b1c2", "#4c566a", "#88c0d0", "#4c566a"]},
 "solarized-dark":{"name": "Solarized Dark", "dark": true, "keyword": "#859900", "string": "#2aa198", "number": "#d33682", "type": "#b58900", "function": "#268bd2", "comment": "#657b83", "ui": ["#002b36", "#073642", "#93a1a1", "#839496", "#34545b", "#2aa198", "#184b55"]},
 "solarized-light":{"name": "Solarized Light", "dark": false, "keyword": "#859900", "string": "#2aa198", "number": "#d33682", "type": "#b58900", "function": "#268bd2", "comment": "#93a1a1", "ui": ["#eee8d5", "#fdf6e3", "#586e75", "#657b83", "#d7cfb8", "#268bd2", "#b9dce5"]},
 "github-light":{"name": "GitHub Light", "dark": false, "keyword": "#cf222e", "string": "#0a3069", "number": "#0550ae", "type": "#953800", "function": "#8250df", "comment": "#6e7781", "ui": ["#f6f8fa", "#ffffff", "#24292f", "#57606a", "#d0d7de", "#0969da", "#b6d7ff"]},
 "github-dark":{"name": "GitHub Dark", "dark": true, "keyword": "#ff7b72", "string": "#a5d6ff", "number": "#79c0ff", "type": "#ffa657", "function": "#d2a8ff", "comment": "#8b949e", "ui": ["#010409", "#0d1117", "#c9d1d9", "#8b949e", "#30363d", "#58a6ff", "#264f78"]},
};
export function editorTheme(id){const t=themes[id]??themes.midnight;return[EditorView.theme({'&':{color:'var(--text)',backgroundColor:'var(--editor)'},'.cm-content':{caretColor:'var(--accent)'},'.cm-cursor':{borderLeftColor:'var(--accent)'},'&.cm-focused .cm-selectionBackground,.cm-selectionBackground':{backgroundColor:'var(--selection)'}},{dark:t.dark}),syntaxHighlighting(HighlightStyle.define([{tag:tags.keyword,color:t.keyword},{tag:[tags.string,tags.special(tags.string)],color:t.string},{tag:[tags.number,tags.bool],color:t.number},{tag:[tags.typeName,tags.className],color:t.type},{tag:tags.function(tags.variableName),color:t.function},{tag:tags.comment,color:t.comment,fontStyle:'italic'}]))]}
