import{sourceAssetUrls}from'../src/asset-references.mjs';
import test from'node:test';import assert from'node:assert/strict';
import{toBase64,fromBase64,makeProjectHtml,readProjectHtml}from'../src/project-file.mjs';
const project=()=>({format:'sketchbook-game',version:1,name:'A <game>',source:'fn main(){println!("</script><script>bad()</script>");}\n// 🌿',aspect:1.5,baseUrl:'http://localhost:4173/sketch.html',wasm:toBase64(Uint8Array.from([0,97,115,109,1,0,0,0])),assets:[{url:'https://example.com/image.png',bytes:toBase64(Uint8Array.from([0,128,255]))}]});
test('playable HTML round-trips exact source and asset bytes without allowing source to close its data script',()=>{
 const p=project(),html=makeProjectHtml(p,'console.log("mq");','console.log("player");');assert.deepEqual(readProjectHtml(html),p);
 assert.ok(html.includes('<title>A &lt;game&gt;</title>'));assert.ok(!html.includes('<script>bad()'));
 assert.deepEqual([...fromBase64(p.assets[0].bytes)],[0,128,255]);
});
test('rejects foreign HTML, unsupported save versions and malformed Wasm/assets',()=>{
 assert.throws(()=>readProjectHtml('<script>window.alert(1)</script>'));
 for(const change of[{version:2},{wasm:'aGVsbG8='},{assets:[{url:'x',bytes:'!'}]},{aspect:0},{source:null}])assert.throws(()=>makeProjectHtml({...project(),...change},'',''));
});
test('collects async texture, font and sound paths and resolves them against the project base',()=>{
 assert.deepEqual(sourceAssetUrls('let a=load_texture("/assets/a.png").await; let b=load_ttf_font("https://example.com/f.ttf").await; load_sound("b.wav").await;',project().baseUrl),['http://localhost:4173/assets/a.png','https://example.com/f.ttf','http://localhost:4173/b.wav']);
});

test('asset discovery ignores comments and string contents while supporting raw paths',()=>{
 const source='async fn x(){ /* load_texture("bad.png") */ let text="load_texture(\\"also-bad.png\\")"; macroquad::texture::load_texture(r#"assets/a.png"#).await; }';
 assert.deepEqual(sourceAssetUrls(source,project().baseUrl),['http://localhost:4173/assets/a.png']);
});
test('multi-file saves retain each editable file and the entry point',()=>{
 const p=project();p.files={'src/main.rs':p.source,'src/game.rs':'pub fn tick() {}'};p.entry='src/main.rs';assert.deepEqual(readProjectHtml(makeProjectHtml(p,'','')).files,p.files);
 assert.throws(()=>makeProjectHtml({...p,files:{...p.files,'../escape.rs':'bad'}},'',''));
});
