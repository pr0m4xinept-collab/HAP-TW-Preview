/* Contrast fallback for legacy / dynamically generated interface text.
 * Purely visual, no storage/network. No canvas, media, map drawings, or user colour data.
 * Preserve legacy colour hue when possible, and restore only our own inline changes.
 */
window.HAPInstallReadability = function(doc) {
 'use strict';
 if (!doc?.body || doc.documentElement.dataset.hapReadability === 'on') return;
 const win=doc.defaultView, root=doc.documentElement;
 root.dataset.hapReadability='on';
 const ignore='svg,canvas,video,audio,img,picture,.mvr-wallpaper,.preview,.layout-stage,.gif-preview,#layer,[contenteditable=true],[aria-hidden=true]';
 const edits=new Map();
 const rgb=s=>{const m=String(s).match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\s*\)$/);return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null};
 const mix=(a,b,t)=>a.slice(0,3).map((v,i)=>v*(1-t)+b[i]*t);
 const linear=Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
 const channel=v=>Number.isInteger(v)&&v>=0&&v<=255?linear[v]:(v/255<=.04045?v/255/12.92:((v/255+.055)/1.055)**2.4);
 const lum=c=>channel(c[0])*.2126+channel(c[1])*.7152+channel(c[2])*.0722;
 // Reuse background luminance for the many candidate shades tested for each element.
 let luminances=new WeakMap();
 const minimum=(a,bs)=>{const x=lum(a);let ys=luminances.get(bs);if(!ys){ys=bs.map(lum);luminances.set(bs,ys);}let min=Infinity;for(const y of ys)min=Math.min(min,(Math.max(x,y)+.05)/(Math.min(x,y)+.05));return min;};
 let timer=0, last=0;
 function restore(){
  for(const [e,v] of edits) {
   if(e.style.getPropertyValue('color')===v.applied&&e.style.getPropertyPriority('color')==='important'){
    if(v.old)e.style.setProperty('color',v.old,v.priority);else e.style.removeProperty('color');
   }
  }
  edits.clear();
 }
 function scan(){
  timer=0;last=Date.now();
  if(!root.dataset.hapTheme||!doc.body)return;
  restore();
  luminances=new WeakMap();
  const map=new WeakMap();
  const base=rgb(win.getComputedStyle(doc.body).backgroundColor)||[255,255,255,1];
  function backgrounds(e){
   if(!e)return [base.slice(0,3)];
   if(map.has(e))return map.get(e);
   const s=win.getComputedStyle(e),c=rgb(s.backgroundColor);
   let bs=c&&c[3]===1?[c.slice(0,3)]:backgrounds(e.parentElement).map(b=>c?mix(b,c,c[3]):b);
   // Theme and legacy CSS gradients: test the full range of explicit colour stops.
   // Image-backed creative surfaces are excluded rather than guessed.
   if(s.backgroundImage.includes('gradient(')&&!s.backgroundImage.includes('url(')){
    const stops=[...s.backgroundImage.matchAll(/rgba?\([^)]*\)/g)].map(m=>rgb(m[0])).filter(Boolean);
    if(stops.length)bs=stops.flatMap(c=>bs.map(b=>mix(b,c,c[3]))).slice(0,24);
   }
   map.set(e,bs);return bs;
  }
  const elements=doc.body.querySelectorAll('*');
  const palette=win.getComputedStyle(root);
  const themeColor=token=>{const v=palette.getPropertyValue(token).trim();return /^#[0-9a-f]{6}$/i.test(v)?[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)):rgb(v);};
  const text=themeColor('--hap-text'),muted=themeColor('--hap-muted');
  const accent=themeColor('--hap-accent');
  const same=(a,b)=>b&&a.slice(0,3).every((v,i)=>Math.abs(v-b[i])<2);
  const nonClassic=root.dataset.hapTheme!=='tw-classic';
  for(const e of elements){
   if(!e.style||e.matches('script,style,option,button:disabled,input:disabled,textarea:disabled,select:disabled,[type=color],[type=range],[type=checkbox],[type=radio]')||e.closest(ignore))continue;
   if(!e.matches('input,select,textarea')&&![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
   if(!e.getClientRects().length)continue;
   const s=win.getComputedStyle(e);
   if(s.visibility!=='visible'||s.opacity==='0')continue;
   const a=rgb(s.color);if(!a)continue;
   const bs=backgrounds(e);
   // Replace legacy brown neutral text even when the ratio happens to pass.
   // Preserve the actual palette, explicit semantic/status classes and map symbols.
   const warm=a[0]>a[1]+13&&a[1]>a[2]+9&&a[0]-a[2]<150&&a[0]<205;
   const neutral=nonClassic&&warm&&!same(a,text)&&!same(a,muted)&&!same(a,accent)&&!e.closest('.good,.bad,.warning,.warn,.danger,.resource-w,.resource-c,.resource-i,[data-type],[role=status],#hap-map-panel');
   const preferred=neutral?(e.matches('small,.muted,.hint,.help')?muted:text):null;
   const replacement=preferred&&minimum(preferred,bs)>=4.5?preferred:null;
   if(!replacement&&minimum(a,bs)>=4.5)continue;
   // Find the smallest lightening or darkening that attains the AA text ratio.
   let best=replacement, bestT=replacement?0:Infinity;
   for(const target of [[0,0,0],[255,255,255]]){
    for(let i=1;i<=20;i++){const t=i/20, c=mix(a,target,t).map(Math.round);if(minimum(c,bs)>=4.6){if(t<bestT){best=c;bestT=t}break}}
   }
   if(!best)continue; // mixed image/gradient background: never obscure content
   const old=e.style.getPropertyValue('color'),priority=e.style.getPropertyPriority('color');
   e.style.setProperty('color','rgb('+best.join(', ')+')','important');
   edits.set(e,{old,priority,applied:e.style.getPropertyValue('color')});
  }
  root.dataset.hapReadabilityScanned=root.dataset.hapTheme;
 }
 function queue(){if(timer)return;timer=win.setTimeout(scan,Math.max(60,400-(Date.now()-last)))}
 const mo=new win.MutationObserver(ms=>{if(ms.some(m=>{if(m.target.parentElement?.closest(ignore))return false;if(m.type==='characterData'&&m.oldValue?.trim()&&m.target.textContent.trim())return false;if(m.type==='childList'&&m.addedNodes.length===1&&m.removedNodes.length===1&&m.addedNodes[0].nodeType===3&&m.removedNodes[0].nodeType===3&&m.addedNodes[0].textContent.trim()&&m.removedNodes[0].textContent.trim())return false;return true}))queue()});
 mo.observe(doc.body,{subtree:true,childList:true,characterData:true,characterDataOldValue:true,attributes:true,attributeFilter:['class','hidden','open','aria-selected','aria-pressed','data-type','data-state']});
 new win.MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['data-hap-theme']});
 for(const type of ['click','change','toggle','visibilitychange','focusin'])doc.addEventListener(type,queue,true);
 win.addEventListener('resize',queue);win.addEventListener('focus',queue);
 queue();
};
