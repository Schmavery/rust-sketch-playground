import{readFile,writeFile,copyFile}from'node:fs/promises';
import{format}from'@scalar/rust-fmt';
const choices=[['Shapes','basic_shapes.rs'],['Keyboard input','input_keys.rs'],['Camera','camera.rs'],['Camera transformations','camera_transformations.rs'],['Text','text.rs'],['Textures','texture.rs'],['3D','3d.rs'],['Post-processing','post_processing.rs'],['Asteroids','asteroids.rs'],['Arkanoid','arkanoid.rs'],['UI','ui.rs']];
const entries=[];
for(const[label,file]of choices){let source=await readFile('vendor/macroquad/examples/'+file,'utf8');source=source.replaceAll('./examples/','').replaceAll('examples/','');source='// Official Macroquad example: '+file+' (MIT / Apache-2.0).\n'+source;source=await format(source,{edition:'2021',styleEdition:'2021'});entries.push([`Macroquad · ${label}`,source])}
const template=source=>'`'+source.replaceAll('\\','\\\\').replaceAll('`','\\`').replaceAll('${','\\${')+'`';
await writeFile('src/macroquad-examples.mjs','// Generated from the pinned Macroquad 0.4.16 examples by prepare-demo-examples.mjs.\nexport const macroquadExamples={\n'+entries.map(([name,source])=>JSON.stringify(name)+':'+template(source)).join(',\n')+'\n};\nexport const macroquadMeta=Object.fromEntries(Object.keys(macroquadExamples).map(name=>[name,{aspect:4/3,group:"Macroquad",label:name.replace(/^Macroquad · /,"")}]));\n');
for(const name of ['ferris.png','rust.png','DancingScriptRegular.ttf','OFL-1.1.txt'])await copyFile('vendor/macroquad/examples/'+name,'public/demo-assets/'+name);
console.log('Prepared',entries.length,'official Macroquad demo projects and their local assets.');
