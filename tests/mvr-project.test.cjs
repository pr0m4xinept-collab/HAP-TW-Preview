const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {webcrypto}=require('node:crypto');
const controls=new Map(), E=id=>{
 if(!controls.has(id))controls.set(id,{value:'',checked:false,hidden:true,addEventListener(){},removeAttribute(k){delete this[k]},click(){}});
 return controls.get(id);
};
for(const [id,value] of Object.entries({edSize:'480',edAspect:'9:16',edFit:'cover',edFPS:'24',edRate:'2000000'}))E(id).value=value;
E('edMute').checked=true;
let original={name:'example.webm',file:new Blob([new Uint8Array([0,1,2,3])],{type:'video/webm'}),duration:2,url:'blob:original'};
const urls=new Map();let seq=0,revoked=[];
const ctx={Blob,TextDecoder,TextEncoder,Uint8Array,DataView,crypto:webcrypto,E,assets:[original],clips:[{asset:original,start:.25,end:1.75,volume:.35,speed:2,title:'HAP Test',rotation:90,fadeIn:.25}],index:0,undo:[1],redo:[],working:false,outURL:null,status:s=>ctx.message=s,render(){},v:{pause(){},removeAttribute(){},load(){}},URL:{createObjectURL(blob){const url='blob:'+(++seq);urls.set(url,blob);return url},revokeObjectURL(url){revoked.push(url);urls.delete(url)}},document:{createElement(){return {videoWidth:320,duration:2,removeAttribute(){},load(){}}}},waitEvent:async()=>{},confirm:()=>ctx.accept!==false,validRange:(a,b,d)=>Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b<=d&&b-a>=.05};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname+'/../src/mvr-editor-effects.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(__dirname+'/../src/mvr-project.js','utf8'),ctx);
(async()=>{
 await ctx.saveProject();
 assert.match(ctx.message,/Projeto preparado/);
 const saved=urls.get(E('edProjectDownload').href);
 assert(saved instanceof Blob);
 const bytes=new Uint8Array(await saved.arrayBuffer());
 assert.equal(new TextDecoder().decode(bytes.slice(0,6)),'MVRP1\n');
 assert.equal(new TextDecoder().decode(bytes.slice(42,43)),'{');
 let bad=bytes.slice();bad[bad.length-1]^=1;
 await ctx.restoreProject(new Blob([bad]));assert.match(ctx.message,/Integridade do vídeo/);assert.equal(ctx.assets[0],original);assert.equal(ctx.clips[0].speed,2);
 bad=bytes.slice();bad[42]^=1;
 await ctx.restoreProject(new Blob([bad]));assert.match(ctx.message,/cabeçalho/);assert.equal(ctx.assets[0],original);
 ctx.accept=false;await ctx.restoreProject(saved);assert.equal(ctx.assets[0],original);assert.match(ctx.message,/cancelada/);
 ctx.accept=true;await ctx.restoreProject(saved);assert.match(ctx.message,/recuperado/);assert.notEqual(ctx.assets[0],original);assert.deepEqual([...new Uint8Array(await ctx.assets[0].file.arrayBuffer())],[0,1,2,3]);assert.equal(ctx.clips[0].start,.25);assert.equal(ctx.clips[0].speed,2);assert.equal(ctx.clips[0].volume,.35);assert.equal(ctx.clips[0].title,'HAP Test');assert.equal(ctx.clips[0].rotation,90);assert.equal(ctx.clips[0].fadeIn,.25);assert.equal(E('edAspect').value,'9:16');assert.equal(ctx.undo.length,0);assert(revoked.includes('blob:original'));
 const len=new DataView(bytes.buffer).getUint32(6,false), old=JSON.parse(new TextDecoder().decode(bytes.slice(42,42+len)));old.format='mvr-project-v1';old.clips=old.clips.map(({asset,start,end,volume,speed})=>({asset,start,end,volume,speed}));const hdr=new TextEncoder().encode(JSON.stringify(old)), sz=new Uint8Array(4);new DataView(sz.buffer).setUint32(0,hdr.length,false);const legacy=new Blob(['MVRP1\n',sz,await webcrypto.subtle.digest('SHA-256',hdr),hdr,bytes.slice(42+len)]);await ctx.restoreProject(legacy);assert.match(ctx.message,/recuperado/);assert.equal(ctx.clips[0].title,'');assert.equal(ctx.clips[0].rotation,0);
 for(const resolution of ['480','720','1080','1440','2000']){
  E('edSize').value=resolution;await ctx.saveProject();const archive=urls.get(E('edProjectDownload').href);assert(archive instanceof Blob);
  E('edSize').value='720';await ctx.restoreProject(archive);assert.match(ctx.message,/recuperado/);assert.equal(E('edSize').value,resolution);
 }
 E('edSize').value='4000';await ctx.saveProject();assert.match(ctx.message,/inválido/);
 console.log('PASS portable project container, original media bytes, settings, checksums, cancellation, safe recovery (mock metadata, real SHA-256)');
})().catch(e=>{console.error(e);process.exitCode=1;});
