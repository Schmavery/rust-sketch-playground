// Split only the known, pinned Macroquad 0.4.16 JS distribution.
export function selectRuntime(bundle,module){
 const names=new Set(WebAssembly.Module.exports(module).map(e=>e.name));
 const audio=bundle.indexOf('(function(){"use strict";const c=window.AudioContext');
 const js=bundle.indexOf(',function(){"use strict";var n,i=null,e={}');
 const net=bundle.indexOf(',function(){function i(){}register_plugin=');
 if(audio<0||js<audio||net<js)throw Error('The Macroquad JS bundle changed; update its export packager.');
 let result=bundle.slice(0,audio)+';\n';
 if(names.has('macroquad_audio_crate_version'))result+=bundle.slice(audio,js)+';\n';
 if(names.has('sapp_jsutils_crate_version'))result+='('+bundle.slice(js+1,net)+');\n';
 if(names.has('quad_net_crate_version'))result+='('+bundle.slice(net+1).trim()+');\n';
 return result;
}
