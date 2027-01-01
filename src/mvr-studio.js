// Studio tools: all destructive-looking operations edit clip metadata only.
const studioColors={original:{brightness:100,contrast:100,saturation:100},vivid:{brightness:105,contrast:110,saturation:135},mono:{brightness:100,contrast:115,saturation:0},soft:{brightness:105,contrast:90,saturation:85},dramatic:{brightness:95,contrast:130,saturation:85}};
const studioImageKeys=['rotation','mirror','zoom','brightness','contrast','saturation'];
let studioCopied=null;
function studioSync(){
 const c=clips[index], ready=!!c&&!working;
 for(const id of ['edLook','edLookAll','edCopyImage','edStepBack','edStepForward','edVolumeAll'])E(id).disabled=!ready;
 E('edLookAll').disabled=!ready||clips.length<2;E('edVolumeAll').disabled=!ready||clips.length<2;
 E('edPasteImage').disabled=!ready||!studioCopied;
 const current=c?mvrFx(c):MVR_FX_DEFAULTS,look=Object.keys(studioColors).find(k=>Object.entries(studioColors[k]).every(([p,val])=>current[p]===val));
 E('edLook').value=look||'custom';
 const name=c?c.asset.name:'—',note=c?String(index+1)+' / '+clips.length+' · '+timeLabel((c.end-c.start)/(c.speed??1))+' · '+(c.speed??1)+'×':'—';
 if(E('edStudioClipName').textContent!==name)E('edStudioClipName').textContent=name;
 if(E('edStudioClipMeta').textContent!==note)E('edStudioClipMeta').textContent=note;
 E('edStudioPreviewPane').dataset.hasClip=c?'yes':'no';
 studioDraftUI();
}
function studioApply(targets,values){
 if(working||!targets.length)return;
 if(!targets.every(c=>mvrFxValid({...c,...values})))return;
 if(!targets.some(c=>Object.keys(values).some(k=>(c[k]??MVR_FX_DEFAULTS[k])!==values[k])))return;
 checkpoint();for(const c of targets)Object.assign(c,values);
 E('edFxShow').checked=true;render(false);
}
E('edLook').onchange=()=>{const look=studioColors[E('edLook').value];if(look&&clips[index])studioApply([clips[index]],look);};
E('edLookAll').onclick=()=>{const c=clips[index];if(c){const f=mvrFx(c);studioApply(clips,{brightness:f.brightness,contrast:f.contrast,saturation:f.saturation});}};
E('edCopyImage').onclick=()=>{if(!clips[index]||working)return;const f=mvrFx(clips[index]);studioCopied=Object.fromEntries(studioImageKeys.map(k=>[k,f[k]]));studioSync();status('Ajustes de imagem copiados.');};
E('edPasteImage').onclick=()=>{if(clips[index]&&studioCopied)studioApply([clips[index]],studioCopied);};
E('edVolumeAll').onclick=()=>{const c=clips[index];if(!c||working||!clips.some(x=>(x.volume??1)!==(c.volume??1)))return;checkpoint();for(const x of clips)x.volume=c.volume??1;render(false);};
function studioStep(direction){
 const c=clips[index];if(!c||working||v.src!==c.asset.url||v.readyState<1)return;
 sequenceStop();proCancelSeek();
 const step=(c.speed??1)/Number(E('edFPS').value);
 const at=Math.max(c.start,Math.min(c.end,v.currentTime));v.currentTime=Math.max(c.start,Math.min(c.end,at+direction*step));
}
E('edStepBack').onclick=()=>studioStep(-1);E('edStepForward').onclick=()=>studioStep(1);
E('edTimelineScale').onchange=()=>{E('edTimeline').dataset.scale=E('edTimelineScale').value;};
