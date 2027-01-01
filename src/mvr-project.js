// Portable project container: fixed magic + bounded manifest + original media blobs.
// Local-only; SHA-256 per 4 MiB block and a digest over the ordered block list.
const MVR_PROJECT_MAGIC='MVRP1\n',MVR_PROJECT_LIMIT=512*1024*1024,MVR_PROJECT_HEADER=256*1024,MVR_PROJECT_OFFSET=42,MVR_PROJECT_BLOCK=4*1024*1024;
const projectConfigIds=['edSize','edAspect','edFit','edFPS','edRate'];
let projectURL=null;
const projectHex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function projectDigest(blob){
 const parts=[];
 for(let i=0;i<blob.size;i+=MVR_PROJECT_BLOCK){
  parts.push(projectHex(await crypto.subtle.digest('SHA-256',await blob.slice(i,i+MVR_PROJECT_BLOCK).arrayBuffer())));
 }
 return projectHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(parts.join(''))));
}
function projectManifest(m){
 const bad=()=>{throw Error('Projeto inválido ou incompatível.');};
 if(!m||!['mvr-project-v1','mvr-project-v2'].includes(m.format)||!Array.isArray(m.assets)||!m.assets.length||m.assets.length>50||!Array.isArray(m.clips)||!m.clips.length||m.clips.length>500||!m.config||typeof m.config!=='object'||!Number.isInteger(m.index)||m.index<0||m.index>=m.clips.length)bad();
 let total=0;
 for(const a of m.assets){
  if(!a||typeof a.name!=='string'||!a.name.length||a.name.length>200||typeof a.type!=='string'||!(/^(video\/[a-z0-9.+-]+|application\/octet-stream)$/i.test(a.type))||!Number.isSafeInteger(a.bytes)||a.bytes<=0||!Number.isFinite(a.duration)||a.duration<.05||!(/^[a-f0-9]{64}$/.test(a.hash)))bad();
  total+=a.bytes;if(total>MVR_PROJECT_LIMIT)bad();
 }
 for(const c of m.clips)if(!c||!Number.isInteger(c.asset)||!m.assets[c.asset]||!validRange(c.start,c.end,m.assets[c.asset].duration)||!Number.isFinite(c.volume)||c.volume<0||c.volume>1||![.5,.75,1,1.25,1.5,2].includes(c.speed)||(m.format==='mvr-project-v2'&&(!mvrFxValid(c)||Object.keys(MVR_FX_DEFAULTS).some(k=>!Object.hasOwn(c,k)||c[k]===null))))bad();
 const options={edSize:['480','720','1080','1440','2000'],edAspect:['16:9','9:16','1:1'],edFit:['contain','cover'],edFPS:['24','30','60'],edRate:['2000000','4000000','8000000','12000000','20000000','32000000']};
 for(const [id,values] of Object.entries(options))if(!values.includes(m.config[id]))bad();
 if(typeof m.mute!=='boolean')bad();
 return total;
}
function clearProjectLink(){
 if(projectURL)URL.revokeObjectURL(projectURL);projectURL=null;const a=E('edProjectDownload');a.hidden=true;a.removeAttribute('href');
}
// A stable snapshot of primitives and immutable Blob references; safe to pack while editing.
function projectSnapshot(){
 const used=[...new Set(clips.map(c=>c.asset))];
 if(!used.length||used.some(a=>!(a.file instanceof Blob)))throw Error('Um vídeo original não está disponível. Importa-o novamente.');
 if(used.reduce((n,a)=>n+a.file.size,0)>MVR_PROJECT_LIMIT)throw Error('Projeto acima do limite de 512 MB. Divide-o em partes.');
 return {used,clips:clips.map(c=>({asset:used.indexOf(c.asset),start:c.start,end:c.end,volume:c.volume??1,speed:c.speed??1,...mvrFx(c)})),index,config:Object.fromEntries(projectConfigIds.map(id=>[id,E(id).value])),mute:E('edMute').checked};
}
const projectDigestCache=new WeakMap();
async function projectPack(snapshot,feedback=()=>{}){
 const {used}=snapshot,records=[];
 for(const a of used){
  feedback('A verificar os vídeos originais…');
  let hash=projectDigestCache.get(a.file);
  if(!hash){hash=await projectDigest(a.file);projectDigestCache.set(a.file,hash);}
  records.push({name:a.name.slice(0,200),type:a.file.type.split(';')[0]||'application/octet-stream',bytes:a.file.size,duration:a.duration,hash});
 }
 const m={format:'mvr-project-v2',assets:records,clips:snapshot.clips,index:snapshot.index,config:snapshot.config,mute:snapshot.mute};
 projectManifest(m);
 const bytes=new TextEncoder().encode(JSON.stringify(m));if(bytes.length>MVR_PROJECT_HEADER)throw Error('Projeto demasiado complexo.');
 const size=new Uint8Array(4);new DataView(size.buffer).setUint32(0,bytes.length,false);
 const headerHash=await crypto.subtle.digest('SHA-256',bytes);
 return new Blob([MVR_PROJECT_MAGIC,size,headerHash,bytes,...used.map(a=>a.file)],{type:'application/octet-stream'});
}
async function saveProject(){
 if(working||!clips.length)return;
 let snapshot;try{snapshot=projectSnapshot();}catch(e){return status(e.message);}
 working=true;render(false);
 try{
  const blob=await projectPack(snapshot,status);
  clearProjectLink();projectURL=URL.createObjectURL(blob);const a=E('edProjectDownload');a.href=projectURL;a.download='MVR-Projeto-'+Date.now()+'.mvrproject';a.hidden=false;
  status('Projeto preparado. Descarrega a cópia e conserva-a em privado.');
 }catch(e){status(e.message||'Não foi possível preparar o projeto.');}
 finally{working=false;render(false);}
}
async function restoreProject(file){
 if(working||!file)return;
 if(file.size>MVR_PROJECT_LIMIT+MVR_PROJECT_HEADER+MVR_PROJECT_OFFSET||file.size<=MVR_PROJECT_OFFSET)return status('Tamanho de projeto inválido.');
 working=true;render(false);const pending=[];
 try{
  const pre=new Uint8Array(await file.slice(0,10).arrayBuffer());
  if(new TextDecoder().decode(pre.slice(0,6))!==MVR_PROJECT_MAGIC)throw Error('Formato de projeto inválido.');
  const length=new DataView(pre.buffer).getUint32(6,false);if(!length||length>MVR_PROJECT_HEADER||MVR_PROJECT_OFFSET+length>file.size)throw Error('Cabeçalho de projeto inválido.');
  const header=await file.slice(MVR_PROJECT_OFFSET,MVR_PROJECT_OFFSET+length).arrayBuffer();
  if(projectHex(await crypto.subtle.digest('SHA-256',header))!==projectHex(await file.slice(10,MVR_PROJECT_OFFSET).arrayBuffer()))throw Error('Integridade do cabeçalho inválida.');
  const m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(header));
  if(MVR_PROJECT_OFFSET+length+projectManifest(m)!==file.size)throw Error('Projeto incompleto ou com dados adicionais.');
  let at=MVR_PROJECT_OFFSET+length;
  for(const a of m.assets){
   const blob=file.slice(at,at+a.bytes,a.type);at+=a.bytes;
   status('A verificar a integridade dos vídeos…');if(await projectDigest(blob)!==a.hash)throw Error('Integridade do vídeo inválida.');
   const url=URL.createObjectURL(blob),probe=document.createElement('video');pending.push({url,name:a.name,duration:a.duration,file:blob});
   try{const ready=waitEvent(probe,'loadedmetadata');probe.preload='metadata';probe.src=url;await ready;if(!probe.videoWidth||!Number.isFinite(probe.duration)||Math.abs(probe.duration-a.duration)>.05)throw Error('Duração do vídeo incompatível.');}
   finally{probe.removeAttribute('src');probe.load();}
  }
  if(clips.length&&!confirm('Substituir a sequência atual pelo projeto verificado? Guarda primeiro o projeto atual.'))return status('Abertura cancelada. Projeto atual preservado.');
  v.pause();v.removeAttribute('src');v.load();
  for(const a of assets)URL.revokeObjectURL(a.url);
  assets=pending.splice(0);clips=m.clips.map(c=>({asset:assets[c.asset],start:c.start,end:c.end,volume:c.volume,speed:c.speed,...(m.format==='mvr-project-v2'?mvrFx(c):MVR_FX_DEFAULTS)}));index=m.index;undo=[];redo=[];
  for(const id of projectConfigIds)E(id).value=m.config[id];E('edMute').checked=m.mute;
  if(outURL)URL.revokeObjectURL(outURL);outURL=null;E('edDownload').hidden=true;E('edDownload').removeAttribute('href');
  clearProjectLink();status('Projeto verificado e recuperado.');
  render();return true;
 }catch(e){status('Não foi possível abrir o projeto: '+(e.message||'erro de leitura')+' · sequência atual preservada.');}
 finally{for(const a of pending)URL.revokeObjectURL(a.url);working=false;E('edProjectFile').value='';render(false);}
}
E('edProjectSave').onclick=()=>void saveProject();
E('edProjectOpen').onclick=()=>E('edProjectFile').click();
E('edProjectFile').onchange=()=>void restoreProject(E('edProjectFile').files[0]);

for(const id of [...projectConfigIds,'edMute'])E(id).addEventListener('change',clearProjectLink);
