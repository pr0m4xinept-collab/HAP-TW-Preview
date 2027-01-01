// Touch-only camera controller; native mouse, keyboard and strategy overlay remain intact.
{
 const pointers=new Map();let moved=false,blocked=false,held=false,longTimer=0,contextUntil=0;
 const point=e=>({x:e.clientX,y:e.clientY});
 const consume=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const touch=e=>e.pointerType==='touch';
 const clearHold=()=>{clearTimeout(longTimer);longTimer=0;};
 canvas.addEventListener('pointerdown',e=>{
  if(!touch(e)||!transform)return;
  consume(e);
  if(!pointers.size){
   moved=false;blocked=false;held=false;drag=null;closeMarkMenu();a31Close();$('tip').hidden=true;
   // Long press exposes exactly the same village actions as desktop right-click.
   const coords={clientX:e.clientX,clientY:e.clientY};
   longTimer=setTimeout(()=>{if(pointers.size!==1||moved||blocked||a79Picking)return;const v=hit(coords);if(v){held=true;contextUntil=performance.now()+1200;a31Open(v,coords);}},550);
  }else{moved=true;clearHold();}
  pointers.set(e.pointerId,point(e));if(pointers.size>2)blocked=true;
  try{canvas.setPointerCapture(e.pointerId);}catch{}
 },{capture:true,passive:false});
 canvas.addEventListener('pointermove',e=>{
  if(!touch(e)||!pointers.has(e.pointerId))return;consume(e);
  if(held)return;
  const old=pointers.get(e.pointerId),p=point(e);
  if(!moved&&Math.hypot(p.x-old.x,p.y-old.y)<6)return;
  moved=true;clearHold();
  const before=[...pointers.values()];pointers.set(e.pointerId,p);
  if(!blocked){view=hapTouchCamera(view,canvas.getBoundingClientRect(),before,[...pointers.values()]);hasMapView=true;requestDraw();}
 },{capture:true,passive:false});
 const finish=(e,cancel)=>{
  if(!touch(e)||!pointers.has(e.pointerId))return;consume(e);clearHold();
  if(cancel)blocked=true;
  pointers.delete(e.pointerId);
  if(pointers.size)return;
  if(moved)a77SaveView();
  if(!held&&!moved&&!blocked){const v=hit(e);if(v){if(a79Picking)a79ToggleVillage(v);else{selectVillage(v);if($('directnav').checked)openGame('map',v);}}}
 };
 canvas.addEventListener('pointerup',e=>finish(e,false),{capture:true,passive:false});
 canvas.addEventListener('pointercancel',e=>finish(e,true),{capture:true,passive:false});
 canvas.addEventListener('lostpointercapture',e=>finish(e,true),{capture:true,passive:false});
 canvas.addEventListener('contextmenu',e=>{if(pointers.size||performance.now()<contextUntil||e.sourceCapabilities?.firesTouchEvents)consume(e);},{capture:true,passive:false});
 canvas.addEventListener('dblclick',e=>{if(e.sourceCapabilities?.firesTouchEvents)consume(e);},{capture:true,passive:false});
}
// Actual controls remain available; mobile shortcuts call existing actions, not duplicate state.
{
 const bar=make('nav');bar.id='hapMobilePrimary';bar.setAttribute('aria-label','Navegação do mapa');
 const b=make('button');b.id='hapMobileControls';b.type='button';b.setAttribute('data-hap27-ignore','1');
 const shortcut=(id,pt,en,fn)=>{const a=make('button');a.id=id;a.type='button';a.setAttribute('data-hap27-ignore','1');a.onclick=fn;a.dataset.mobilePt=pt;a.dataset.mobileEn=en;bar.append(a);return a;};
 bar.append(b);shortcut('hapMobileHome','Minha aldeia','My village',()=>a83Home.click());
 shortcut('hapMobileTribes','Tribos','Tribes',()=>a82LeftButton.click());
 shortcut('hapMobileVillages','Aldeias','Villages',()=>a82PickButton.click());
 const drawButton=shortcut('hapMobileDraw','Desenhar','Draw',()=>document.getElementById('hapRC12Draw')?.click());
 const relation=make('button');relation.id='hapMobileRelations';relation.type='button';relation.onclick=()=>a79AllianceDialog();a82Header.append(relation);
 a82Header.prepend(bar);
 const sync=()=>{const open=panel.classList.contains('hap-mobile-controls-open');b.textContent=a65T(open?'− Opções':'+ Opções',open?'− Options':'+ Options');b.setAttribute('aria-expanded',String(open));relation.textContent=a65T('Relações','Relations');for(const a of bar.querySelectorAll('[data-mobile-pt]'))a.textContent=a65T(a.dataset.mobilePt,a.dataset.mobileEn);drawButton.setAttribute('aria-pressed',document.getElementById('hapRC12Draw')?.getAttribute('aria-pressed')||'false');};
 b.onclick=()=>{panel.classList.toggle('hap-mobile-controls-open');sync();requestDraw();};sync();
 drawButton.addEventListener('click',sync);
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
