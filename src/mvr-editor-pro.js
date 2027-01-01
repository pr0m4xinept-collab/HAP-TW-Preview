// Editor-specific UI: compact controls, optional low-resolution composited preview.
const fxControls={rotation:'edFxRotation',mirror:'edFxMirror',zoom:'edFxZoom',brightness:'edFxBrightness',contrast:'edFxContrast',saturation:'edFxSaturation',title:'edFxTitle',titlePosition:'edFxTitlePosition',titleSize:'edFxTitleSize',titleColor:'edFxTitleColor',fadeIn:'edFxFadeIn',fadeOut:'edFxFadeOut'};
let proRaf=0,proLast=-1,proLastPaint=0,globalSeeking=false,globalOffsets=[],globalTotal=0,proSeekAbort=null,draggedClip=null;
const fxCanvas=E('edFxCanvas'),fxCtx=fxCanvas.getContext('2d',{alpha:false});
function proStopPreview(){cancelAnimationFrame(proRaf);proRaf=0;proLast=-1;}
function proPaint(force=false){
 const c=clips[index];if(!dialog.open||working||!E('edFxShow').checked||!c||v.src!==c.asset.url||!fxCtx)return;
 if(!force&&v.currentTime===proLast)return;
 const spec=outputSpec(),factor=Math.min(1,640/Math.max(spec.width,spec.height)),w=Math.max(2,Math.round(spec.width*factor)),h=Math.max(2,Math.round(spec.height*factor));
 if(fxCanvas.width!==w||fxCanvas.height!==h){fxCanvas.width=w;fxCanvas.height=h;}
 try{if(mvrPaint(fxCtx,w,h,v,c,spec)){proLast=v.currentTime;if(!v.paused)v.volume=(c.volume??1)*mvrFade(c,v.currentTime);}}catch(e){E('edFxShow').checked=false;E('edProPreview').hidden=true;proStopPreview();status(e.message);}
}
function proLoop(now){proRaf=0;if(!dialog.open||working||v.paused||!E('edFxShow').checked)return;if(now-proLastPaint>=32){proLastPaint=now;proPaint();}proRaf=requestAnimationFrame(proLoop);}
function proSyncPreview(){const active=!!clips[index]&&E('edFxShow').checked&&!!fxCtx;E('edProPreview').hidden=!active;proStopPreview();if(!active){if(clips[index])v.volume=clips[index].volume??1;return;}proPaint(true);if(!v.paused&&!working)proRaf=requestAnimationFrame(proLoop);}
function proCancelSeek(){if(proSeekAbort){proSeekAbort.abort();proSeekAbort=null;globalSeeking=false;}}
function proSync(){
 const c=clips[index],f=mvrFx(c);for(const [key,id] of Object.entries(fxControls)){const e=E(id);e.disabled=working||!c||(!fxCtx&&key!=='title');if(e.type==='checkbox')e.checked=f[key];else e.value=String(f[key]);const out=E(id+'Value');if(out)out.textContent=String(f[key])+(key==='zoom'?'×':'%');}
 E('edFxReset').disabled=working||!c;E('edFxShow').disabled=working||!c||!fxCtx;
 globalOffsets=[];globalTotal=0;for(const x of clips){globalOffsets.push(globalTotal);globalTotal+=(x.end-x.start)/(x.speed??1);}
 E('edGlobalScrub').max=String(globalTotal);E('edGlobalScrub').disabled=working||!c;
 E('edGlobalScrub').value=String(globalOffsets[index]??0);globalTimeUpdate();
 E('edQualityPreset').disabled=working;proSyncPreset();proEstimate();proSyncPreview();
}
function globalTimeUpdate(){
 const c=clips[index];if(!c||globalSeeking||v.src!==c.asset.url)return;
 const t=(globalOffsets[index]??0)+Math.max(0,Math.min(c.end-c.start,v.currentTime-c.start))/(c.speed??1);
 E('edGlobalScrub').value=String(t);E('edGlobalTime').textContent=timeLabel(t)+' / '+timeLabel(globalTotal);
}
async function globalSeek(time){
 const target=mvrTimelineAt(clips,time);if(working||!target)return;sequenceStop();proCancelSeek();index=target.index;render(false);const controller=new AbortController();proSeekAbort=controller;globalSeeking=true;E('edGlobalScrub').value=String(time);E('edGlobalTime').textContent=timeLabel(time)+' / '+timeLabel(globalTotal);
 try{const c=clips[index];if(v.src!==c.asset.url||v.readyState<1){const p=waitEvent(v,'loadedmetadata',controller.signal);v.src=c.asset.url;await p;}
 if(controller.signal.aborted)return;if(Math.abs(v.currentTime-target.time)>.005){const p=waitEvent(v,'seeked',controller.signal);v.currentTime=target.time;await p;}proPaint(true);}
 catch(e){if(!controller.signal.aborted)status(e.message);}finally{if(proSeekAbort===controller){proSeekAbort=null;globalSeeking=false;globalTimeUpdate();}}
}
E('edGlobalScrub').oninput=()=>{E('edGlobalTime').textContent=timeLabel(Number(E('edGlobalScrub').value))+' / '+timeLabel(globalTotal);};
E('edGlobalScrub').onchange=()=>void globalSeek(Number(E('edGlobalScrub').value));
for(const [key,id] of Object.entries(fxControls)){
 const e=E(id);e.oninput=()=>{const out=E(id+'Value');if(out)out.textContent=e.value+(key==='zoom'?'×':'%');};
 e.onchange=()=>{const c=clips[index];if(!c||working)return;const val=e.type==='checkbox'?e.checked:typeof MVR_FX_DEFAULTS[key]==='number'?Number(e.value):e.value;
 if(!mvrFxValid({...c,[key]:val}))return status('Valor de efeito inválido.');checkpoint();c[key]=val;E('edFxShow').checked=true;render(false);};
}
E('edFxReset').onclick=()=>{if(working||!clips[index])return;checkpoint();Object.assign(clips[index],MVR_FX_DEFAULTS);render(false);};
E('edFxShow').onchange=proSyncPreview;
E('edFxHide').onclick=()=>{E('edFxShow').checked=false;proSyncPreview();E('edFxPanel').querySelector('summary').focus();};
v.addEventListener('play',proSyncPreview);v.addEventListener('pause',()=>{proStopPreview();if(clips[index])v.volume=clips[index].volume??1;proPaint(true);});
for(const event of ['loadeddata','seeked','timeupdate'])v.addEventListener(event,()=>{globalTimeUpdate();if(v.paused)proPaint(true);});
dialog.addEventListener('close',()=>{proStopPreview();proSeekAbort?.abort();globalSeeking=false;});
function proSyncPreset(){
 const matches=['light','balanced','high','max'].find(k=>{const p=mvrQualityPreset(k);return E('edSize').value===p.size&&E('edFPS').value===p.fps&&E('edRate').value===p.rate;});
 E('edQualityPreset').value=matches||'custom';
}
function proEstimate(){
 const spec=outputSpec(),mb=(spec.rate+(E('edMute').checked?0:128000))*duration()/8/1024/1024;
 E('edExportEstimate').textContent=duration()?('≈ '+Math.ceil(mb)+' MiB'+(mb>450?' · '+ 'próximo do limite de 512 MiB':'')):'—';
}
E('edQualityPreset').onchange=()=>{const p=mvrQualityPreset(E('edQualityPreset').value);if(!p||working)return;E('edSize').value=p.size;E('edFPS').value=p.fps;E('edRate').value=p.rate;clearProjectLink();editorEdited();render(false);};
for(const id of ['edSize','edAspect','edFit','edFPS','edRate','edMute'])E(id).addEventListener('change',()=>{proSyncPreset();proEstimate();proSyncPreview();});
const timeline=E('edTimeline');
timeline.addEventListener('dragstart',e=>{const b=e.target.closest('button[data-index]');if(!b||working)return;draggedClip=Number(b.dataset.index);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','MVR-clip');});
timeline.addEventListener('dragover',e=>{if(draggedClip!==null&&e.target.closest('button[data-index]')){e.preventDefault();e.dataTransfer.dropEffect='move';}});
timeline.addEventListener('drop',e=>{const b=e.target.closest('button[data-index]'),from=draggedClip,to=Number(b?.dataset.index);draggedClip=null;if(!b||working||!Number.isInteger(from)||!Number.isInteger(to)||from===to||!clips[from]||!clips[to])return;e.preventDefault();checkpoint();const [c]=clips.splice(from,1);clips.splice(to,0,c);index=to;render();});
timeline.addEventListener('dragend',()=>{draggedClip=null;});
dialog.addEventListener('keydown',e=>{if(working||e.target.matches('input,textarea,select,[contenteditable=true]'))return;const key=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();E(e.shiftKey?'edRedo':'edUndo').click();}else if((e.ctrlKey||e.metaKey)&&key==='y'){e.preventDefault();E('edRedo').click();}else if(!e.ctrlKey&&!e.metaKey&&key==='s'){e.preventDefault();E('edSplit').click();}});
