/* One presentation preference per Suite directory. No recording/map data moves between tabs. */
(()=>{'use strict';
const palettes=window.HAP_APPEARANCE_PALETTES,root=document.documentElement;
const isMvr=!!document.getElementById('mvrTheme');
const base=new URL('./',location.href),key='hap.appearance.v1:'+base.pathname;
const fx=['off','soft','premium','ultra'], vars=['bg','panel','line','well','text','muted','accent','raised'];
const valid=s=>s&&Object.hasOwn(palettes,s.theme)&&fx.includes(s.fx)&&typeof s.motion==='boolean';
let state={theme:'tw-classic',fx:'premium',motion:true};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function read(){try{const s=JSON.parse(localStorage.getItem(key));if(valid(s))state=s;else{const oldFx=localStorage.getItem('mvr.appearance.fx.v1'),oldMotion=localStorage.getItem('mvr-brand-motion-v1');if(fx.includes(oldFx))state.fx=oldFx;if(oldMotion!==null)state.motion=oldMotion==='1';}}catch{}}
read();
const node=(tag,id,cls,text)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;if(text)e.textContent=text;return e;};
// Two cooperating, same-origin module windows. Never reload an existing recorder.
const names={suite:'hap-suite:'+base.pathname,mvr:'hap-mvr:'+base.pathname};
const selfModule=isMvr?'mvr':'suite', otherModule=isMvr?'suite':'mvr';
if(window===window.top)window.name=names[selfModule];
const peers={};
const modulePath=(u,kind)=>u.origin===base.origin&&(kind==='mvr'?u.pathname===base.pathname+'recorder.html':[base.pathname,base.pathname+'index.html',base.pathname+'private.html'].includes(u.pathname));
function navigateModule(url){
 const u=new URL(url,location.href),kind=modulePath(u,'mvr')?'mvr':'suite';
 if(!modulePath(u,kind)||kind===selfModule)return null;
 let w=peers[kind];
 // The opener is trusted only if it is our exact same-origin companion module.
 if(!w||w.closed){try{if(window.opener&&!window.opener.closed&&modulePath(new URL(window.opener.location.href),kind))w=window.opener;}catch{}}
 if(!w||w.closed)w=window.open('',names[kind]);
 if(!w){alert(root.lang.startsWith('pt')?'Permite a abertura do separador da Suite/MVR no navegador.':'Allow the Suite/MVR tab to open in your browser.');return null;}
 peers[kind]=w;
 try{
  const current=new URL(w.location.href);
  if(current.href==='about:blank'){w.location.replace(u.href);}
  else if(modulePath(current,kind)){
   if(kind==='suite'&&u.hash)w.HAPModuleAction?.(u.hash);
  }else{alert(root.lang.startsWith('pt')?'O separador está noutra página. Fecha-o ou regressa à Suite/MVR.':'The companion tab is on another page. Close it or return to Suite/MVR.');return null;}
  w.focus();return w;
 }catch{alert(root.lang.startsWith('pt')?'O separador da Suite/MVR não está acessível. Verifica-o antes de continuar.':'The Suite/MVR tab is not accessible. Check it before continuing.');return null;}
}
window.HAPNavigateModule=navigateModule;
if(!isMvr)window.HAPModuleAction=hash=>{if(hash==='#hap-appearance')openAppearance();else if(hash==='#hap-credits')document.getElementById('hapFooterCredits')?.click();};
const labelNodes=[];
function translated(e,pt,en=pt){labelNodes.push([e,pt,en]);e.textContent=pt;return e;}
function link(id,pt,en,url,active){const a=translated(node('a',id),pt,en);a.href=url.href;if(active){a.setAttribute('aria-current','page');a.addEventListener('click',e=>e.preventDefault());}else if(isMvr){a.target=names.suite;a.addEventListener('click',e=>{e.preventDefault();navigateModule(a.href);});}return a;}
const shell=node('div','hap-suite-shell','hap-suite-shell');shell.setAttribute('role','banner');shell.setAttribute('data-hap27-ignore','1');
const brand=node('div',null,'hap-shell-brand'),mono=node('img',null,'hap-shell-monogram'),words=node('div');
mono.src=window.HAP_CREDIT_EMBLEM;mono.alt='Hunters Anti Pest';mono.width=76;mono.height=50;words.append(node('h1',null,'hap-shell-name','TW HAP Tactical Suite'),translated(node('p',null,'hap-shell-module'),isMvr?'MVR · Master Vanguard Recorder':'Centro de comando',isMvr?'MVR · Master Vanguard Recorder':'Command center'));
brand.append(mono,words);const nav=node('div',null,'hap-shell-actions');
const suiteUrl=new URL(base);suiteUrl.searchParams.set('v','RC14-Unified-FIX19');
const settings=new URL(suiteUrl);settings.hash='hap-appearance';
const creditsUrl=new URL(suiteUrl);creditsUrl.hash='hap-credits';
const suiteLink=link('hapShellSuite','Tactical Suite','Tactical Suite',suiteUrl,false);
const appearanceLink=link('hapShellAppearance','Aparência','Appearance',settings,false);
const mvrLink=isMvr?null:document.getElementById('hap95RecLaunch');
nav.append(suiteLink);
if(mvrLink){mvrLink.removeAttribute('style');nav.append(mvrLink);}
nav.append(appearanceLink);
if(!isMvr){
 const settingsButton=document.querySelector('#hapNav [data-view="settings"]');
 let lastTab=document.querySelector('#hapNav [data-tab][aria-selected="true"]')?.dataset.tab||'build';
 function syncNavigation(){
  const inSettings=settingsButton.getAttribute('aria-pressed')==='true';
  if(!inSettings){const selected=document.querySelector('#hapNav [data-tab][aria-selected="true"]');if(selected)lastTab=selected.dataset.tab;}
  suiteLink.hidden=!inSettings;appearanceLink.hidden=inSettings;
 }
 suiteLink.target='_self';suiteLink.addEventListener('click',e=>{e.preventDefault();(Array.from(document.querySelectorAll('#hapNav [data-tab]')).find(b=>b.dataset.tab===lastTab)||document.querySelector('#hapNav [data-tab="build"]'))?.click();window.scrollTo(0,0);});
 appearanceLink.target='_self';appearanceLink.addEventListener('click',e=>{e.preventDefault();openAppearance();});
 new MutationObserver(syncNavigation).observe(document.getElementById('hapNav'),{subtree:true,attributes:true,attributeFilter:['aria-pressed','aria-selected']});syncNavigation();
}else{const live=document.getElementById('brandLive');if(live)nav.append(live);}
const credit=node('div',null,'hap-shell-credit');credit.append(node('strong',null,null,'Pr0m4xine'),translated(node('small',null,null),'Design & Desenvolvimento','Design & Development'),node('small',null,null,'A.113 RC14 FIX19 · MVR V3.35'));
shell.append(brand,nav,credit);document.body.prepend(shell);root.classList.add(isMvr?'hap-layout-mvr':'hap-layout-suite');
// Keep the Suite's original credits logic; MVR opens the same credits in an independent tab.
if(isMvr){
 const footer=node('footer',null,'hap-shared-footer');footer.setAttribute('data-hap27-ignore','1');
 const line=node('div',null,'hap-footer-line'),signature=node('div');signature.append(node('strong',null,null,'TW HAP Tactical Suite'),document.createTextNode(' · by Pr0m4xine — 2026'));
 const credits=link('hapMvrCredits','Créditos','Credits',creditsUrl,false);credits.classList.add('hap-footer-credits');
 line.append(signature,credits);footer.append(line,translated(node('p',null,'hap-footer-disclaimer'),'Ferramenta independente. Não aprovada oficialmente pelo Tribal Wars.','Independent tool. Not officially endorsed by Tribal Wars.'));
 document.body.append(footer);
}else{
 const footer=document.querySelector('main > footer');if(footer){
  footer.classList.add('hap-shared-footer');footer.firstElementChild.classList.add('hap-footer-line');
  const credits=document.getElementById('hapFooterCredits');credits.classList.add('hap-footer-credits');
  // Replace only the attribution separator, not the existing button or its handlers.
  for(const n of footer.firstElementChild.childNodes)if(n.nodeType===3&&n.textContent.includes('Pr0m4xine'))n.textContent=' · by Pr0m4xine — 2026 ';
  footer.lastElementChild.classList.add('hap-footer-disclaimer');
 }
 if(location.hash==='#hap-credits')setTimeout(()=>document.getElementById('hapFooterCredits')?.click(),0);
}
let themeSelect,fxSelect,motionCheck,swatches,status;
function openAppearance(){document.querySelector('#hapNav [data-view="settings"]')?.click();document.getElementById('hap-appearance')?.scrollIntoView({block:'start'});}
function updateLabels(){
 const pt=(root.lang||'pt-PT').startsWith('pt');let dict;
 if(isMvr)try{dict=JSON.parse(localStorage.getItem('hap.mvr.i18n.v1:'+location.pathname)||'null')?.dict;}catch{}
 for(const [el,p,e] of labelNodes){const t=isMvr?(dict?.[p]||(pt?p:e)):(window.HAP95Text?.(p,e)||(pt?p:e));if(el.textContent!==t)el.textContent=t;}
}
function setTheme(doc){
 const r=doc.documentElement,p=palettes[state.theme];
 r.dataset.hapTheme=state.theme;
 vars.forEach((v,i)=>r.style.setProperty('--hap-'+v,p[i+1]));
}
const mapStyle=window.HAP_MAP_APPEARANCE;
let mapFrame,reportFrame,mapDoc,mapTheme,reportTheme;
function syncReport(event){const frame=document.getElementById('hapReportFrame');if(!frame)return;
 if(frame!==reportFrame){reportFrame=frame;reportTheme=null;frame.addEventListener('load',syncReport);}
 if(event?.type!=='load'&&reportTheme===state.theme)return;
 frame.contentWindow?.postMessage({type:'hap-ui-appearance',theme:state.theme},'*');reportTheme=state.theme;
}
function syncMap(){const frame=document.getElementById('hapMapFrame');if(!frame)return;
 if(frame!==mapFrame){mapFrame=frame;mapDoc=null;frame.addEventListener('load',syncMap);}
 try{const d=frame.contentDocument;if(!d?.head)return;
 if(d===mapDoc&&mapTheme===state.theme&&d.getElementById('hap-map-theme-layer'))return;
 setTheme(d);if(!d.getElementById('hap-map-theme-layer')){const st=d.createElement('style');st.id='hap-map-theme-layer';st.textContent=mapStyle;d.head.append(st);}
 window.HAPInstallReadability(d);mapDoc=d;mapTheme=state.theme;}catch{}
}
function motionState(){
 root.dataset.hapMotion=state.motion&&!reduced.matches?'on':'off';
 if(!isMvr)root.dataset.mvrWallMotion=state.motion&&!reduced.matches&&!document.hidden?'on':'off';
}
function apply(){
 setTheme(document);root.dataset.hapFx=state.fx;root.dataset.mvrTheme=state.theme;
 if(isMvr){
  const legacyTheme=document.getElementById('mvrTheme');if(!Array.from(legacyTheme.options).some(o=>o.value==='tw-classic')){const o=new Option('Tribal Wars Clássico','tw-classic');legacyTheme.add(o);}legacyTheme.value=state.theme;
  const legacyFx=document.getElementById('mvrFX');if(legacyFx.value!==state.fx){legacyFx.value=state.fx;legacyFx.dispatchEvent(new Event('change'));}
  const motion=document.getElementById('brandMotion');if(!reduced.matches&&motion&&!motion.disabled&&(motion.getAttribute('aria-pressed')==='true')!==state.motion)motion.click();
 }else{
  themeSelect.value=state.theme;fxSelect.value=state.fx;motionCheck.checked=state.motion;
  const p=palettes[state.theme];for(const [i,s] of [...swatches.children].entries())s.style.background=p[[1,2,7][i]];
  syncMap();syncReport();
 }
 motionState();updateLabels();
}
function save(){try{localStorage.setItem(key,JSON.stringify(state));if(status)status.hidden=true;}catch{if(status)status.hidden=false;}apply();}
if(!isMvr){
 const panel=node('div','hap-appearance');panel.setAttribute('data-hap27-ignore','1');
 panel.append(translated(node('h3'),'Aparência','Appearance'));const grid=node('div',null,'hap-appearance-grid');
 const tl=node('label');tl.append(translated(node('span'),'Tema visual','Visual theme'));themeSelect=node('select','hapGlobalTheme');
 for(const [id,p] of Object.entries(palettes)){const opt=new Option(p[0],id);if(id==='tw-classic'||id==='classic')translated(opt,p[0],id==='tw-classic'?'Tribal Wars Classic':'MVR Classic');themeSelect.add(opt);}
 tl.append(themeSelect);const fl=node('label');fl.append(translated(node('span'),'Efeitos','Effects'));fxSelect=node('select','hapGlobalFX');
 for(const [v,p,e] of [['off','Original','Original'],['soft','Suave','Soft'],['premium','Premium','Premium'],['ultra','Ultra','Ultra']])fxSelect.add(translated(new Option(p,v),p,e));
 fl.append(fxSelect);const ml=node('label');motionCheck=node('input','hapGlobalMotion');motionCheck.type='checkbox';ml.append(motionCheck,translated(node('span'),'Animação decorativa','Decorative animation'));
 swatches=node('div',null,'hap-swatches');swatches.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)swatches.append(node('i'));
 grid.append(tl,fl,ml,swatches);panel.append(grid,translated(node('p'),'O mesmo tema aplica-se à Suite e ao MVR.','The same theme applies to the Suite and MVR.'));
 status=translated(node('p'),'Não foi possível guardar a aparência neste navegador.','Appearance could not be saved in this browser.');status.setAttribute('role','status');status.hidden=true;panel.append(status);
 const config=document.getElementById('worldProfiles');config.insertBefore(panel,config.children[1]||null);
 themeSelect.addEventListener('change',()=>{if(Object.hasOwn(palettes,themeSelect.value)){state={...state,theme:themeSelect.value};save();}});
 fxSelect.addEventListener('change',()=>{if(fx.includes(fxSelect.value)){state={...state,fx:fxSelect.value};save();}});
 motionCheck.addEventListener('change',()=>{state={...state,motion:motionCheck.checked};save();});
 if(location.hash==='#hap-appearance')setTimeout(openAppearance,0);
 // Load map chrome on demand; no access to map canvas or records.
 document.addEventListener('click',()=>setTimeout(()=>{syncMap();syncReport();},0));
}
window.addEventListener('storage',e=>{if(e.key===key){read();apply();}else if(isMvr&&e.key==='hap.mvr.i18n.v1:'+location.pathname)updateLabels();});
window.addEventListener('focus',()=>{read();apply();});document.addEventListener('visibilitychange',motionState);reduced.addEventListener?.('change',motionState);
new MutationObserver(updateLabels).observe(root,{attributes:true,attributeFilter:['lang']});apply();window.HAPInstallReadability(document);
})();
