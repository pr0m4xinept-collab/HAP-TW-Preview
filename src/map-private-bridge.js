// RC14: scope-restricted server connection for the native Tactical Board.
// This runs inside the existing mapper closure. Shared plans live only in memory.
function rc14PrivateBoard(){
  let allowed=false;try{allowed=window.parent.HAP_RC14_PRIVATE===true&&window.parent!==window;}catch{}
  if(!allowed)return;
  const remoteBox=document.createElement('details');remoteBox.id='hapRC14Private';remoteBox.style.cssText='border:1px solid #718096;border-radius:6px;padding:6px;margin:6px 0';
  const summary=document.createElement('summary');summary.textContent='Planos privados · RC14';remoteBox.append(summary);
  const remoteList=document.createElement('select');remoteList.id='hapRC14RemoteList';remoteList.style.cssText='width:95%;max-width:95%';remoteBox.append(remoteList);
  const status=document.createElement('div');status.id='hapRC14RemoteStatus';status.setAttribute('role','status');status.style.cssText='font-size:12px;overflow-wrap:anywhere;margin:5px';
  const mk=(id,label,fn)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.onclick=()=>task(fn);remoteBox.append(b);return b;};
  const refresh=mk('hapRC14Refresh','Atualizar lista',list);
  const open=mk('hapRC14Open','Abrir no mapa',async()=>{if(!remoteList.value)throw Error('Seleciona um plano.');await openRemote(remoteList.value);});
  const create=mk('hapRC14Create','Guardar plano local no servidor',async()=>{
    if(rc14Remote)throw Error('Volta ao plano local antes de criar.');
    const data=JSON.parse(JSON.stringify(arr()));const title=db.active;
    if(!confirm('Guardar apenas o plano "'+title+'" no servidor privado? O original local não será alterado.'))return;
    const r=await api('plans',{title,world:worldHost,objects:data});await list();remoteList.value=r.id;status.textContent='Plano criado; permanece privado até ser partilhado pelo administrador.';
  });
  const commit=mk('hapRC14Commit','Guardar revisão',async()=>{
    if(!rc14Remote||!rc14Remote.edit||rc14Remote.conflict)throw Error('Revisão sem permissão ou desatualizada.');
    if(!rc14Remote.dirty){status.textContent='Sem alterações por guardar.';return;}
    const r=rc14Remote;const v=await api('plans/'+r.id,{title:r.title,world:worldHost,objects:JSON.parse(JSON.stringify(arr())),version:r.version});
    if(rc14Remote!==r)return;r.version=v.version;r.dirty=false;status.textContent='Revisão '+r.version+' guardada no servidor.';render();
  });
  const back=mk('hapRC14Back','Voltar ao plano local',async()=>{if(rc14Remote?.dirty&&!confirm('Descartar alterações privadas ainda não guardadas?'))return;leave('Plano local restaurado.');});
  remoteBox.append(status);$('status').before(remoteBox);
  let busy=false,permitCreate=false,local=null,checked=0;
  async function api(path,data){
    const opts={cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000)};
    if(data!==undefined)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const r=await fetch('/map-api/'+path,opts);let value;try{value=await r.json();}catch{value={};}
    if(!r.ok){const e=new Error(value.error||'Serviço privado indisponível.');e.status=r.status;throw e;}return value;
  }
  async function task(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){if(rc14Remote&&[401,403,404].includes(e.status))leave('Acesso privado revogado. Voltei ao plano local.');else if(rc14Remote&&e.status===409){rc14Remote.conflict=true;status.textContent='Conflito de revisão. Não houve substituição; reabre o plano para obter a versão atual.';}else status.textContent=e.message;}finally{busy=false;controls();}}
  function controls(){
    const r=rc14Remote;remoteList.disabled=busy;refresh.disabled=busy;open.disabled=busy||!remoteList.value;create.disabled=busy||!!r||!permitCreate;commit.disabled=busy||!r||!r.edit||!r.dirty||!!r.conflict;back.disabled=busy||!r;
    for(const id of ['plan','new','import','file','backupmap'])$(id).disabled=!!r;
    restoreButton.disabled=!!r;
    const locked=!!r&&(!r.edit||r.conflict||busy);
    for(const id of ['undo','redo','clear','legacyScale'])$(id).disabled=locked;
    for(const b of $('tools').children)b.disabled=locked&&b.dataset.mode!=='nav';
    $('export').disabled=!!r&&(!r.export||busy);
    $('report').disabled=!!r; // full report stays local-only; remote export is audited.
    if(locked&&mode!=='nav'){closeEdit();setMode('nav');}
  }
  function markDirty(){if(rc14Remote){rc14Remote.dirty=true;status.textContent='Alterações privadas em memória — clica em Guardar revisão.';controls();}}
  // Only the private database swap is visible to the native renderer; save() never persists it.
  rc14OnChange=markDirty;rc14CanEdit=()=>!rc14Remote||(!busy&&rc14Remote.edit&&!rc14Remote.conflict);
  async function list(){
    const me=await fetch('/session',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(10000)});
    if(!me.ok)throw Object.assign(Error('Sessão encerrada.'),{status:me.status});
    permitCreate=!!(await me.json()).canCreate;
    const items=await api('plans?world='+encodeURIComponent(worldHost));const selected=remoteList.value;
    remoteList.replaceChildren();
    for(const p of items){const o=document.createElement('option');o.value=p.id;o.textContent=p.title+' · r'+p.version+(p.edit?' · edição':' · consulta');remoteList.append(o);}
    if(items.some(p=>p.id===selected))remoteList.value=selected;
    status.textContent=items.length+' planos autorizados para '+worldHost+'.';controls();
  }
  remoteBox.addEventListener('toggle',()=>{if(remoteBox.open)task(list);});
  remoteList.onchange=controls;
  function show(p){
    if(p.world!==worldHost||!Array.isArray(p.objects))throw Error('O plano pertence a outro mundo.');
    if(!local)local={db,undo,redo};
    closeEdit();rc14Remote={id:p.id,title:p.title,version:p.version,edit:!!p.edit,export:!!p.export,watermark:p.watermark,dirty:false,conflict:false};
    db={active:p.title,plans:Object.assign(Object.create(null),{[p.title]:p.objects})};undo=[];redo=[];
    $('filter').value='Todas';$('search').value='';setMode('nav');plans(false);checked=Date.now();
    status.textContent='Privado · '+p.title+' · '+(p.edit?'podes editar':'só consulta')+' · r'+p.version;controls();
  }
  async function openRemote(id){
    if(rc14Remote?.dirty&&!confirm('Descartar alterações privadas ainda não guardadas e abrir outro plano?'))return;
    const p=await api('plans/'+id);show(p);
  }
  function leave(message){
    if(!local)return;closeEdit();rc14Remote=null;db=local.db;undo=local.undo;redo=local.redo;local=null;setMode('nav');plans(false);svg.style.visibility='';status.textContent=message;controls();
  }
  const originalExport=$('export').onclick;
  $('export').onclick=()=>{if(!rc14Remote)return originalExport();if(!rc14Remote.export)return;task(async()=>{
    // Only the committed version is downloadable; no silent persistence of private objects.
    const r=rc14Remote;
    if(r.dirty)throw Error('Guarda a revisão antes de exportar.');
    const value=await api('plans/'+r.id+'/export');download('HAP-estrategia-privada.json',value);status.textContent='Exportação autorizada e registada.';
  });};
  async function revalidate(force=false){
    if(!rc14Remote||busy||(!force&&Date.now()-checked<30000))return;
    const r=rc14Remote;busy=true;controls();
    try{
      const p=await api('plans/'+r.id+'?check=1');
      if(rc14Remote!==r)return;
      if(p.world!==worldHost)throw Error('Mundo alterado.');
      if(r.dirty&&!p.edit){show(await api('plans/'+r.id));status.textContent='Permissão de edição retirada; alterações privadas não guardadas foram descartadas.';}
      else if(r.dirty&&p.version!==r.version){r.conflict=true;r.edit=!!p.edit;r.export=!!p.export;r.watermark=p.watermark;status.textContent='Revisão alterada por outro utilizador. Não será sobrescrita; reabre o plano.';}
      else if(!r.dirty&&p.version!==r.version)show(await api('plans/'+r.id));
      else{r.edit=!!p.edit;r.export=!!p.export;r.watermark=p.watermark;render();}
      checked=Date.now();svg.style.visibility='';
    }catch{leave('Acesso privado indisponível ou revogado. Plano local restaurado.');}
    finally{busy=false;controls();}
  }
  window.addEventListener('blur',()=>{if(rc14Remote)svg.style.visibility='hidden';});
  window.addEventListener('focus',()=>{if(rc14Remote)revalidate(true);});
  document.addEventListener('visibilitychange',()=>{if(rc14Remote){if(document.hidden)svg.style.visibility='hidden';else revalidate(true);}});
  setInterval(()=>{if(rc14Remote)revalidate();},5000);
  controls();
}
