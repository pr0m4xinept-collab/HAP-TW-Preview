// Explicit, local-only crash recovery. One atomic slot with optimistic concurrency.
const STUDIO_DRAFT_LIMIT=128*1024*1024;
let studioDbPromise=null,studioDraftRevision=null,studioDraftEnabled=false,studioDraftBusy=false,studioDraftTimer=0,studioDraftEdits=0,studioDraftSaved=-1,studioDraftEpoch=0,studioDraftPresent=false;
const studioDraftNote=msg=>{E('edRecoveryStatus').textContent=msg;};
function studioDb(){
 if(studioDbPromise)return studioDbPromise;
 studioDbPromise=new Promise((ok,no)=>{
  if(!window.indexedDB)return no(Error('Armazenamento local indisponível.'));
  const req=indexedDB.open('hap-mvr-recovery-v1:'+location.pathname.replace(/recorder\.html$/,''),1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('drafts'))req.result.createObjectStore('drafts');};
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();studioDbPromise=null;};ok(db);};
  req.onerror=()=>no(req.error||Error('Armazenamento local indisponível.'));
  req.onblocked=()=>no(Error('Fecha os outros separadores do editor.'));
 }).catch(e=>{studioDbPromise=null;throw e;});
 return studioDbPromise;
}
async function studioDraftRead(){
 const db=await studioDb();
 return new Promise((ok,no)=>{const tx=db.transaction('drafts','readonly'),r=tx.objectStore('drafts').get('current');tx.oncomplete=()=>ok(r.result||null);tx.onabort=tx.onerror=()=>no(tx.error||Error('Não foi possível ler o rascunho.'));});
}
async function studioDraftWrite(blob,expected,epoch,remove=false){
 const db=await studioDb();
 return new Promise((ok,no)=>{
  let cause=null,result=null;const tx=db.transaction('drafts','readwrite'),store=tx.objectStore('drafts'),read=store.get('current');
  read.onsuccess=()=>{
   if(studioDraftEpoch!==epoch){cause=Error('Operação cancelada.');tx.abort();return;}
   if((read.result?.revision??null)!==expected){cause=Error('Outro separador alterou o rascunho. Abre-o antes de voltar a guardar.');tx.abort();return;}
   if(remove){store.delete('current');return;}
   result={revision:crypto.randomUUID(),date:Date.now(),blob};store.put(result,'current');
  };
  tx.oncomplete=()=>ok(result);tx.onabort=tx.onerror=()=>no(cause||tx.error||Error('Não foi possível guardar; verifica o armazenamento disponível.'));
 });
}
function studioDraftUI(){
 E('edRecoveryOn').checked=studioDraftEnabled;
 E('edRecoveryOn').disabled=studioDraftBusy||working;
 E('edRecoveryNow').disabled=!studioDraftEnabled||studioDraftBusy||working||!clips.length;
 E('edRecoveryRestore').disabled=!studioDraftPresent||studioDraftBusy||working;
 E('edRecoveryDelete').disabled=!studioDraftPresent||studioDraftBusy||working;
}
const studioDraftTime=ms=>new Date(ms).toLocaleString(document.documentElement.lang||'pt-PT');
async function studioDraftRefresh(){
 try{const item=await studioDraftRead();studioDraftPresent=!!item;
  if(!studioDraftEnabled)studioDraftNote(item?'Rascunho local disponível · '+studioDraftTime(item.date):'Ainda não existe rascunho local.');
 }catch{studioDraftNote('Recuperação local indisponível neste navegador. Usa a cópia de projeto.');}
 studioDraftUI();
}
function studioDraftChanged(){
 studioDraftEdits++;if(!studioDraftEnabled)return;
 clearTimeout(studioDraftTimer);studioDraftTimer=setTimeout(()=>void studioDraftSave(),1800);
}
async function studioDraftSave(){
 clearTimeout(studioDraftTimer);studioDraftTimer=0;
 if(!studioDraftEnabled||studioDraftBusy||studioDraftSaved===studioDraftEdits)return;
 if(working){studioDraftTimer=setTimeout(()=>void studioDraftSave(),1800);return;}
 if(!clips.length){studioDraftNote('Sem segmentos; o rascunho anterior foi conservado.');return;}
 const epoch=studioDraftEpoch,edit=studioDraftEdits;
 studioDraftBusy=true;studioDraftUI();
 try{
  const snapshot=projectSnapshot();
  if(snapshot.used.reduce((n,a)=>n+a.file.size,0)>STUDIO_DRAFT_LIMIT)throw Error('Recuperação local limitada a 128 MB. Guarda o projeto em ficheiro.');
  studioDraftNote('A preparar rascunho local…');
  const blob=await projectPack(snapshot);
  if(!studioDraftEnabled||epoch!==studioDraftEpoch)return;
  const item=await studioDraftWrite(blob,studioDraftRevision,epoch);
  studioDraftRevision=item.revision;studioDraftPresent=true;studioDraftSaved=edit;
  studioDraftNote('Rascunho local guardado · '+studioDraftTime(item.date));
 }catch(e){
  if(epoch===studioDraftEpoch){studioDraftEnabled=false;studioDraftEpoch++;studioDraftNote((e?.message||'Falha ao guardar rascunho.')+' · Cópia anterior conservada.');}
 }finally{
  studioDraftBusy=false;studioDraftUI();
  if(studioDraftEnabled&&studioDraftSaved!==studioDraftEdits){clearTimeout(studioDraftTimer);studioDraftTimer=setTimeout(()=>void studioDraftSave(),1800);}
 }
}
E('edRecoveryOn').onchange=async()=>{
 if(!E('edRecoveryOn').checked){studioDraftEnabled=false;studioDraftEpoch++;clearTimeout(studioDraftTimer);studioDraftNote('Recuperação desativada. O rascunho existente é conservado.');studioDraftUI();return;}
 studioDraftBusy=true;studioDraftUI();
 try{
  const item=await studioDraftRead();studioDraftPresent=!!item;
  if(item&&!confirm('Já existe um rascunho local. Ativar a recuperação automática irá atualizá-lo com este projeto. Continuar?'))return;
  studioDraftRevision=item?.revision??null;studioDraftEnabled=true;studioDraftEpoch++;studioDraftSaved=-1;studioDraftNote('Recuperação local ativa.'); 
 }catch(e){studioDraftNote(e.message||'Recuperação local indisponível.');}
 finally{studioDraftBusy=false;studioDraftUI();if(studioDraftEnabled&&clips.length)void studioDraftSave();}
};
E('edRecoveryNow').onclick=()=>{studioDraftSaved=-1;void studioDraftSave();};
E('edRecoveryRestore').onclick=async()=>{
 if(studioDraftBusy||working)return;studioDraftBusy=true;studioDraftEnabled=false;studioDraftEpoch++;clearTimeout(studioDraftTimer);studioDraftUI();
 try{const item=await studioDraftRead();if(!item){studioDraftPresent=false;return studioDraftNote('O rascunho já não está disponível.');}
  const restored=await restoreProject(item.blob);
  studioDraftNote(restored?'Rascunho recuperado. Ativa novamente a recuperação se desejares continuar a guardá-lo.':'Rascunho não aberto; a sequência atual foi conservada.');
 }catch(e){studioDraftNote(e.message||'Não foi possível recuperar o rascunho.');}
 finally{studioDraftBusy=false;studioDraftUI();}
};
E('edRecoveryDelete').onclick=async()=>{
 if(studioDraftBusy||working||!confirm('Apagar o rascunho deste navegador? Os vídeos originais e os projetos descarregados não serão alterados.'))return;
 studioDraftEnabled=false;studioDraftEpoch++;clearTimeout(studioDraftTimer);studioDraftBusy=true;studioDraftUI();
 try{const item=await studioDraftRead();if(item)await studioDraftWrite(null,item.revision,studioDraftEpoch,true);studioDraftPresent=false;studioDraftRevision=null;studioDraftNote('Rascunho local apagado.');}
 catch(e){studioDraftNote(e.message||'Não foi possível apagar o rascunho.');}
 finally{studioDraftBusy=false;studioDraftUI();}
};
dialog.addEventListener('close',()=>{if(studioDraftEnabled&&!studioDraftBusy)void studioDraftSave();});
