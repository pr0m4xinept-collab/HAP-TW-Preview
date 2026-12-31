// Touch-only camera controller; native mouse, keyboard and strategy overlay remain intact.
{
 const pointers=new Map();let moved=false,blocked=false;
 const point=e=>({x:e.clientX,y:e.clientY});
 const consume=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const touch=e=>e.pointerType==='touch';
 canvas.addEventListener('pointerdown',e=>{
  if(!touch(e)||!transform)return;
  consume(e);
  if(!pointers.size){moved=false;blocked=false;drag=null;closeMarkMenu();a31Close();$('tip').hidden=true;}
  else moved=true;
  pointers.set(e.pointerId,point(e));if(pointers.size>2)blocked=true;
  try{canvas.setPointerCapture(e.pointerId);}catch{}
 },{capture:true,passive:false});
 canvas.addEventListener('pointermove',e=>{
  if(!touch(e)||!pointers.has(e.pointerId))return;consume(e);
  const old=pointers.get(e.pointerId),p=point(e);
  if(!moved&&Math.hypot(p.x-old.x,p.y-old.y)<6)return;
  moved=true;
  const before=[...pointers.values()];pointers.set(e.pointerId,p);
  if(!blocked){view=hapTouchCamera(view,canvas.getBoundingClientRect(),before,[...pointers.values()]);hasMapView=true;requestDraw();}
 },{capture:true,passive:false});
 const finish=(e,cancel)=>{
  if(!touch(e)||!pointers.has(e.pointerId))return;consume(e);
  if(cancel)blocked=true;
  pointers.delete(e.pointerId);
  if(pointers.size)return;
  if(moved)a77SaveView();
  if(!moved&&!blocked){const v=hit(e);if(v){if(a79Picking)a79ToggleVillage(v);else{selectVillage(v);if($('directnav').checked)openGame('map',v);}}}
 };
 canvas.addEventListener('pointerup',e=>finish(e,false),{capture:true,passive:false});
 canvas.addEventListener('pointercancel',e=>finish(e,true),{capture:true,passive:false});
 canvas.addEventListener('lostpointercapture',e=>finish(e,true),{capture:true,passive:false});
 canvas.addEventListener('dblclick',e=>{if(e.sourceCapabilities?.firesTouchEvents)consume(e);},{capture:true,passive:false});
}
// Optional mobile toolbar expansions leave the primary zoom and search readily available.
{
 const b=make('button');b.id='hapMobileControls';b.type='button';b.setAttribute('data-hap27-ignore','1');
 a82Header.prepend(b);
 const sync=()=>{const open=panel.classList.contains('hap-mobile-controls-open');b.textContent=a65T(open?'− Controlos':'+ Controlos',open?'− Controls':'+ Controls');b.setAttribute('aria-expanded',String(open));};
 b.onclick=()=>{panel.classList.toggle('hap-mobile-controls-open');sync();requestDraw();};sync();
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
