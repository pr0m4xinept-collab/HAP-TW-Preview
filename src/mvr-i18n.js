/* Only the fixed recorder UI catalogue is translated. Media, filenames, notes, BBCode and values remain untouched. */
(()=>{'use strict';
const cfg=window.MVR_I18N_CONFIG, keys=new Set(cfg.keys), attrs=['title','aria-label','placeholder','alt'];
const norm=s=>s.replace(/\s+/g,' ').trim();
const storageKey='hap.mvr.i18n.v1:'+location.pathname;
const roots=new Map(), rendered=new WeakMap(), attributeState=new WeakMap();
let language='pt-PT', dict=Object.create(null);
const excluded='script,style,svg,canvas,video,audio,textarea,pre,code,[contenteditable=true],#diskPlayerName,#recordNameExample,#fileinfo,#markList,#resultMarkList,#studioHistoryList,#archiveList,#backupList,#largeMarks,#edList,#micDevice,#cameraDevice,#outputName,#directStatus,#largeFileInfo,#edClipList,#bb,[data-mvr-i18n-ignore]';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function lookup(s){const k=norm(s);return language!=='pt-PT'&&keys.has(k)&&own(dict,k)?dict[k]:s;}
function text(n){
 if(!n.parentElement||n.parentElement.closest(excluded))return;
 const prev=rendered.get(n), raw=n.nodeValue===prev?.shown?prev.raw:n.nodeValue;
 const clean=norm(raw); if(!keys.has(clean))return;
 const tr=lookup(clean), shown=tr===clean?raw:raw.replace(raw.trim(),tr);
 rendered.set(n,{raw,shown});if(n.nodeValue!==shown)n.nodeValue=shown;
}
function attributes(el){
 if(el.closest(excluded))return;
 let state=attributeState.get(el);if(!state){state=new Map();attributeState.set(el,state);}
 for(const key of attrs){const current=el.getAttribute(key);if(current===null)continue;const prev=state.get(key),raw=current===prev?.shown?prev.raw:current;
 if(!keys.has(norm(raw)))continue;const shown=lookup(raw);state.set(key,{raw,shown});if(shown!==current)el.setAttribute(key,shown);}
}
function scan(root){
 if(root.nodeType===3){text(root);return;}
 if(root.nodeType!==1&&root.nodeType!==9)return;
 if(root.nodeType===1&&root.closest(excluded))return;
 if(root.nodeType===1)attributes(root);
 const doc=root.ownerDocument||root,w=doc.createTreeWalker(root,5);
 while(w.nextNode()){const n=w.currentNode;if(n.nodeType===3)text(n);else attributes(n);}
}
function read(){
 let p=null;try{p=JSON.parse(localStorage.getItem(storageKey)||'null');}catch{}
 if(!p||!cfg.languages.includes(p.language)||typeof p.dict!=='object'||!p.dict){language='pt-PT';dict=Object.create(null);return;}
 language=p.language;dict=Object.create(null);
 for(const k of keys){const v=own(p.dict,k)?p.dict[k]:null;if(typeof v==='string'&&v.trim()&&v.length<=2000)dict[k]=v;}
}
function apply(){
 read();document.documentElement.lang=language;
 for(const [doc,observer] of roots){observer.disconnect();scan(doc.body);observer.observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});}
}
function attach(doc){
 if(!doc?.body||roots.has(doc))return;
 const ob=new MutationObserver(records=>{
  for(const r of records){if(r.type==='characterData'){text(r.target);}else if(r.type==='attributes'){attributes(r.target);}else for(const n of r.addedNodes)scan(n);}
 });
 roots.set(doc,ob);scan(doc.body);ob.observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
}
read();attach(document);apply();
window.addEventListener('storage',e=>{if(e.key===storageKey||e.key===null)apply();});
window.addEventListener('focus',apply);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)apply();});
// Floating controls are a different document; scan when the PiP window appears.
window.documentPictureInPicture?.addEventListener('enter',e=>{
 const w=e.window;setTimeout(()=>{if(!w.closed){attach(w.document);w.addEventListener('pagehide',()=>{roots.get(w.document)?.disconnect();roots.delete(w.document);},{once:true});}},0);
});
})();
