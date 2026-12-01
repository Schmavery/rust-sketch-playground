import{game2048AnimFiles,legacy2048Anim}from'./game-2048-anim.mjs';
const oldFont='https://raw.githubusercontent.com/bsansouci/reprocessing-example/2048/assets/clear-sans.bold.ttf';
export function prepareDemoFiles(project){
 if(project.demoKey!=='2048 anim'||Object.keys(project.files).length!==1)return false;
 const source=project.files[project.entry]?.replaceAll(oldFont,'assets/clear-sans.bold.ttf');
 if(source!==legacy2048Anim&&source!==game2048AnimFiles['src/main.rs'])return false;
 project.files={...game2048AnimFiles};project.openFile=project.entry;project.filesOpen=true;
 project.updated=Date.now();project.revision=(project.revision??0)+1;return true;
}

export function resetDemoProject(project,examples,exampleFiles){
 const name=project.demoKey;if(!name||!Object.hasOwn(examples,name))return project;
 const files={...(exampleFiles[name]??{'src/main.rs':examples[name]})};
 return{...project,name,entry:'src/main.rs',files,openFile:'src/main.rs',filesOpen:Object.keys(files).length>1,assets:[],deletedFiles:[],updated:Date.now(),revision:(project.revision??0)+1};
}
