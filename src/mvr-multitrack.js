// Timeline UI and bounded local media playback; originals are never rewritten.
const layerControls={overlay:'edOverlay',audio1:'edAudio1',audio2:'edAudio2'};
let cueIndex=-1,previewLayerEngine=null,previewLayerGeneration=0,previewBoundary=null,previewBoundaryIndex=-1;
function layerClock(c=clips[index],time=v.currentTime,offset=globalOffsets[index]??0){return offset+(c?Math.max(0,Math.min(c.end-c.start,time-c.start))/(c.speed??1):0);}
function layerRenderLanes(){
 const root=E('edLayerTimeline'),total=duration(),signature=JSON.stringify([total,clips.map(c=>[c.asset.name,c.start,c.end,c.speed??1]),LAYER_SLOTS.map(k=>{const t=layerState.tracks[k];return t?[t.asset.name,t.at,t.start,t.end]:null;}),layerState.cues]);
 if(root.dataset.signature===signature)return;root.dataset.signature=signature;root.replaceChildren();
 const lane=(name,kind,pieces)=>{
  const row=document.createElement('div'),label=document.createElement('strong'),bar=document.createElement('div');row.className='ed-lane';row.dataset.kind=kind;label.textContent=name;bar.className='ed-lane-bar';
  for(const p of pieces){const a=Math.max(0,p.at),b=Math.min(total,p.at+p.len);if(!(b>a))continue;const el=document.createElement('span');el.className='ed-lane-piece';el.style.left=100*a/total+'%';el.style.width=100*(b-a)/total+'%';el.textContent=p.name;el.title=p.name+' · '+a.toFixed(2)+'–'+b.toFixed(2)+' s';bar.append(el);}
  row.append(label,bar);root.append(row);
 };
 let off=0;lane('V1','video',clips.map(c=>{const len=(c.end-c.start)/(c.speed??1),p={at:off,len,name:c.asset.name};off+=len;return p;}));
 for(const k of LAYER_SLOTS){const t=layerState.tracks[k];lane(k==='overlay'?'V2 · PiP':k==='audio1'?'A1':'A2',k==='overlay'?'video':'audio',t?[{at:t.at,len:t.end-t.start,name:t.asset.name}]:[]);}
 lane('CC','caption',layerState.cues.map(c=>({at:c.start,len:c.end-c.start,name:c.text})));
}
for(const [i,p] of [1,2].map(n=>[n,'edAudio'+n])){
 const node=document.createElement('div');node.className='ed-layer-tools';node.innerHTML='<h4>Áudio '+i+'</h4><label>Importar áudio <input id="'+p+'File" type="file" accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac,.webm"></label><output id="'+p+'Name" data-mvr-i18n-ignore>—</output><div class="ed-layer-fields"><label>Início na sequência (s)<input id="'+p+'At" type="number" min="0" max="1800" step=".1"></label><label>Entrada na fonte (s)<input id="'+p+'In" type="number" min="0" step=".1"></label><label>Saída da fonte (s)<input id="'+p+'Out" type="number" min="0" step=".1"></label><label>Volume (%)<input id="'+p+'Volume" type="number" min="0" max="100" step="5"></label><label>Entrada/saída gradual (s)<input id="'+p+'Fade" type="number" min="0" max="5" step=".25"></label></div><div class="edrow"><button id="'+p+'Apply" type="button">Aplicar faixa</button><button id="'+p+'Remove" type="button">Remover faixa</button></div>';E('edAudioTracks').append(node);
}
function layerSync(){
 layerRenderLanes();
 const c=clips[index],x=extClip(c);
 for(const [id,value] of Object.entries({edTransition:x.transition,edTransitionLength:x.transitionLength,edTitleBg:x.titleBg,edTitleOpacity:Math.round(x.titleOpacity*100),edTitleFont:x.titleFont})){E(id).value=value;E(id).disabled=working||!c;}
 for(const [k,p] of Object.entries(layerControls)){
  const t=layerState.tracks[k];E(p+'File').disabled=working||!c;E(p+'Name').textContent=t?t.asset.name+' · '+t.asset.duration.toFixed(2)+' s':'—';
  const fields={At:t?.at??0,In:t?.start??0,Out:t?.end??0,...(k==='overlay'?{Pos:t?.position??'tr',Size:100*(t?.size??.3)}:{Volume:100*(t?.volume??.7),Fade:t?.fade??0})};
  for(const [field,val] of Object.entries(fields)){const e=E(p+field);e.value=val;e.disabled=working||!t;}
  E(p+'Apply').disabled=working||!t;E(p+'Remove').disabled=working||!t;
 }
 const m=layerState.mix,style=layerState.caption;E('edMixMaster').value=m.master*100;E('edMixLow').value=m.low;E('edMixHigh').value=m.high;E('edMixCompress').checked=m.compress;
 for(const [id,value] of Object.entries({edCaptionColor:style.color,edCaptionBg:style.background,edCaptionOpacity:style.opacity*100,edCaptionSize:style.size,edCaptionPos:style.position}))E(id).value=value;
 cueIndex=Math.min(cueIndex,layerState.cues.length-1);const list=E('edCueList');list.replaceChildren(...layerState.cues.map((a,i)=>new Option(a.start.toFixed(2)+' – '+a.end.toFixed(2)+' s · '+a.text.slice(0,65),String(i))));list.selectedIndex=cueIndex;
 for(const id of ['edMixMaster','edMixLow','edMixHigh','edMixCompress','edMixApply','edCaptionColor','edCaptionBg','edCaptionOpacity','edCaptionSize','edCaptionPos','edCaptionApply','edCueText','edCueStart','edCueEnd','edCueCursor','edCueAdd','edCueList','edSrtFile','edSrtSave','edCueUpdate','edCueRemove'])E(id).disabled=working||!c||(['edCueUpdate','edCueRemove'].includes(id)&&cueIndex<0)||(id==='edSrtSave'&&!layerState.cues.length);
}
function layerEdited(){E('edFxShow').checked=true;render(false);}
const fieldNum=id=>E(id).value.trim()===''?NaN:Number(E(id).value);
function layerEdit(values){if(working||!clips[index])return;const c=clips[index];if(!extClipValid({...c,...values}))return status('Valor de edição inválido.');checkpoint();Object.assign(c,values);layerEdited();}
for(const [id,key,map] of [['edTransition','transition',x=>x],['edTransitionLength','transitionLength',Number],['edTitleBg','titleBg',x=>x],['edTitleOpacity','titleOpacity',x=>Number(x)/100],['edTitleFont','titleFont',x=>x]])E(id).onchange=()=>layerEdit({[key]:map(E(id).value)});
async function layerReadAudio(probe,url,signal){
 const ready=waitEvent(probe,'loadedmetadata',signal);probe.preload='metadata';probe.src=url;await ready;
 if(!numberIn(probe.duration,.05,MVR_LAYER_LIMIT))throw Error('Áudio sem duração reconhecida ou superior a 30 minutos.');return probe.duration;
}
async function layerImport(k,file){
 if(working||!clips.length||!file)return;
 if(file.size>128*1024*1024||file.size<=0)return status('Limite de 128 MB por ficheiro de faixa adicional.');
 if(assets.length>=50)return status('Limite de 50 ficheiros por projeto; guarda e reabre o projeto para libertar ficheiros não utilizados.');
 const type=k==='overlay'?'video':'audio',url=URL.createObjectURL(file),probe=document.createElement(type);let added=false;
 working=true;render(false);
 try{
  const d=type==='video'?await editorReadDuration(probe,url):await layerReadAudio(probe,url);
  if(!numberIn(d,.05,MVR_LAYER_LIMIT))throw Error('Duração da faixa inválida ou superior a 30 minutos.');
  if(layerState.tracks[k]&&!confirm('Substituir a faixa atual? Podes desfazer esta alteração.'))return;
  const asset={url,name:file.name||'Faixa MVR',duration:d,file,kind:type};
  checkpoint();assets.push(asset);layerState.tracks[k]={asset,at:0,start:0,end:d,volume:type==='video'?0:.7,fade:0,position:'tr',size:.3};added=true;E('edFxShow').checked=true;status('Faixa importada. Ajusta os tempos e aplica.');
 }catch(e){status(e.message||'Não foi possível importar a faixa.');}
 finally{probe.removeAttribute('src');probe.load();if(!added)URL.revokeObjectURL(url);working=false;render(false);}
}
for(const [k,p] of Object.entries(layerControls)){
 E(p+'File').onchange=()=>{const f=E(p+'File').files[0];E(p+'File').value='';void layerImport(k,f);};
 E(p+'Apply').onclick=()=>{const t=layerState.tracks[k];if(working||!t)return;const x={...t,at:fieldNum(p+'At'),start:fieldNum(p+'In'),end:fieldNum(p+'Out'),...(k==='overlay'?{position:E(p+'Pos').value,size:fieldNum(p+'Size')/100}:{volume:fieldNum(p+'Volume')/100,fade:fieldNum(p+'Fade')})};if(!trackValid(x,x.asset.duration,k))return status('Intervalo ou parâmetros da faixa inválidos.');checkpoint();layerState.tracks[k]=x;layerEdited();};
 E(p+'Remove').onclick=()=>{if(working||!layerState.tracks[k])return;checkpoint();layerState.tracks[k]=null;layerEdited();};
}
E('edMixApply').onclick=()=>{if(working||!clips.length)return;const m={master:fieldNum('edMixMaster')/100,low:fieldNum('edMixLow'),high:fieldNum('edMixHigh'),compress:E('edMixCompress').checked};if(!mixValid(m))return status('Mistura inválida.');checkpoint();layerState.mix=m;layerEdited();};
E('edCaptionApply').onclick=()=>{if(working||!clips.length)return;const s={color:E('edCaptionColor').value,background:E('edCaptionBg').value,opacity:fieldNum('edCaptionOpacity')/100,size:fieldNum('edCaptionSize'),position:E('edCaptionPos').value};if(!captionValid(s))return status('Estilo inválido.');checkpoint();layerState.caption=s;layerEdited();};
function cueForm(c){E('edCueText').value=c?.text??'';E('edCueStart').value=c?.start??0;E('edCueEnd').value=c?.end??2;}
function cueInput(){return {text:E('edCueText').value.trim(),start:fieldNum('edCueStart'),end:fieldNum('edCueEnd')};}
E('edCueList').onchange=()=>{cueIndex=E('edCueList').selectedIndex;cueForm(layerState.cues[cueIndex]);E('edCueUpdate').disabled=E('edCueRemove').disabled=cueIndex<0;};
E('edCueCursor').onclick=()=>{const t=Math.min(MVR_LAYER_LIMIT-.05,Math.round(layerClock()*10)/10);E('edCueStart').value=t;E('edCueEnd').value=Math.min(MVR_LAYER_LIMIT,t+2);};
E('edCueAdd').onclick=()=>{const c=cueInput();if(working||!clips.length)return;if(!cueValid(c)||layerState.cues.length>=MVR_CUE_LIMIT)return status('Legenda inválida ou limite de 100 legendas.');checkpoint();layerState.cues.push(c);cueIndex=layerState.cues.length-1;layerEdited();};
E('edCueUpdate').onclick=()=>{const c=cueInput();if(working||cueIndex<0)return;if(!cueValid(c))return status('Legenda inválida.');checkpoint();layerState.cues[cueIndex]=c;layerEdited();};
E('edCueRemove').onclick=()=>{if(working||cueIndex<0)return;checkpoint();layerState.cues.splice(cueIndex,1);cueIndex=-1;cueForm(null);layerEdited();};
E('edSrtFile').onchange=async()=>{const f=E('edSrtFile').files[0];E('edSrtFile').value='';if(!f||working||!clips.length)return;try{if(f.size>100000)throw Error('SRT demasiado grande.');const cs=srtParse(await f.text());if(working||!clips.length)return;if(layerState.cues.length&&!confirm('Substituir as legendas atuais pelo SRT?'))return;checkpoint();layerState.cues=cs;cueIndex=-1;cueForm(null);layerEdited();}catch(e){status(e.message);}};
E('edSrtSave').onclick=()=>{if(working||!layerState.cues.length)return;const url=URL.createObjectURL(new Blob([srtExport(layerState.cues)],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='MVR-legendas.srt';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
function layerCaptionPaint(ctx,w,h,time){
 const text=cueText(layerState.cues,time);if(!text.trim())return;const s=layerState.caption,base=Math.max(10,Math.min(w,h)*s.size/100);ctx.save();ctx.font='600 '+base+'px system-ui,sans-serif';let lines=mvrTitleLines(ctx,text,w*.84);if(!lines.length){ctx.restore();return;}
 const max=Math.max(1,Math.floor(h*.38/(base*1.22))),font=lines.length>max?Math.max(8,base*max/lines.length):base;ctx.font='600 '+font+'px system-ui,sans-serif';if(font!==base)lines=mvrTitleLines(ctx,text,w*.84);
 const lh=font*1.22,pad=font*.35,bh=lh*lines.length+pad*2,bw=Math.min(w*.92,Math.max(...lines.map(x=>ctx.measureText(x).width))+pad*2),y=s.position==='top'?h*.06:Math.max(h*.04,h*.94-bh);
 ctx.globalAlpha=s.opacity;ctx.fillStyle=s.background;ctx.fillRect((w-bw)/2,y,bw,bh);ctx.globalAlpha=1;ctx.font='600 '+font+'px system-ui,sans-serif';ctx.fillStyle=s.color;ctx.textAlign='center';ctx.textBaseline='middle';lines.forEach((line,i)=>ctx.fillText(line,w/2,y+pad+(i+.5)*lh,w*.87));ctx.restore();
}
function layerPaint(ctx,w,h,time,engine){const entry=engine?.entries.overlay,t=layerState.tracks.overlay;
 if(t&&entry&&trackAt(t,time)!==null&&entry.el.readyState>=2&&!entry.el.seeking&&Math.abs(entry.el.currentTime-trackAt(t,time))<.35){
  const el=entry.el;if(el.videoWidth&&el.videoHeight){const ratio=el.videoWidth/el.videoHeight,ww=Math.min(w*t.size,h*.44*ratio),hh=ww/ratio,pad=Math.min(w,h)*.035,x=t.position[1]==='l'?pad:w-pad-ww,y=t.position[0]==='t'?pad:h-pad-hh;ctx.save();ctx.fillStyle='#000';ctx.fillRect(x-2,y-2,ww+4,hh+4);ctx.drawImage(el,x,y,ww,hh);ctx.restore();}
 }
 layerCaptionPaint(ctx,w,h,time);
}
function boundaryPaint(ctx,w,h,c,time,previous,atIndex){
 const p=transitionProgress(c,time,atIndex>0);if(p>=1)return;const kind=extClip(c).transition;ctx.save();
 if(kind==='dip'){ctx.fillStyle='#000';ctx.globalAlpha=1-p;ctx.fillRect(0,0,w,h);}
 else if(previous&&kind==='dissolve'){ctx.globalAlpha=1-p;ctx.drawImage(previous,0,0,w,h);}
 else if(previous&&kind==='wipe'){ctx.beginPath();ctx.rect(w*p,0,w*(1-p),h);ctx.clip();ctx.drawImage(previous,0,0,w,h);}
 ctx.restore();
}
function boundarySnapshot(canvas){const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);return copy;}
class LayerMedia {
 constructor(ac=null,dest=null,preview=false){this.ac=ac;this.dest=dest;this.preview=preview;this.entries={};this.dead=false;this.error=null;this.controller=new AbortController();}
 async prepare(signal){
  signal=signal??this.controller.signal;
  await Promise.all(LAYER_SLOTS.map(async k=>{const t=layerState.tracks[k];if(!t||k!=='overlay'&&!this.preview&&!this.ac)return;
   const el=document.createElement(k==='overlay'?'video':'audio');el.preload='auto';el.playsInline=true;el.muted=k==='overlay';const entry={el,t,active:false,gain:null,playing:false,waitSince:0,ready:false};this.entries[k]=entry;
   try{const ready=waitEvent(el,'loadeddata',signal);el.src=t.asset.url;el.load();await ready;if(this.dead)return;
    if(k!=='overlay'&&this.ac){const node=this.ac.createMediaElementSource(el),gain=this.ac.createGain();gain.gain.value=0;node.connect(gain);gain.connect(this.dest);entry.gain=gain;}
    if(Math.abs(el.currentTime-t.start)>.005){const ready=waitEvent(el,'seeked',signal);el.currentTime=t.start;await ready;}entry.ready=true;if(this.preview&&k==='overlay')el.addEventListener('seeked',()=>{if(!this.dead)proPaint(true);});
   }catch(e){if(!this.dead){this.error=e;throw e;}}
  }));
 }
 sync(time,playing){
  if(this.error&&!this.dead)throw this.error;
  for(const [k,entry] of Object.entries(this.entries)){if(!entry.ready)continue;const {el,t}=entry,pos=trackAt(t,time),active=pos!==null,muted=k!=='overlay'&&E('edMute').checked;
   if(!active||muted){if(!el.paused)el.pause();if(entry.gain)entry.gain.gain.value=0;entry.active=false;entry.waitSince=0;continue;}
   const shouldSeek=(!entry.active||!playing)?Math.abs(el.currentTime-pos)>.035:Math.abs(el.currentTime-pos)>.28;
   if(shouldSeek&&!el.seeking){try{el.currentTime=pos;}catch(e){this.error=e;}}
   if(entry.gain)entry.gain.gain.value=trackGain(t,time);else if(k!=='overlay')el.volume=trackGain(t,time)*layerState.mix.master;
   if(playing&&el.paused&&!entry.playing){entry.playing=true;el.play().catch(e=>{if(!this.dead&&e.name!=='AbortError')this.error=e;}).finally(()=>entry.playing=false);}
   if(!playing&&!el.paused)el.pause();
   if(playing&&(el.seeking||el.readyState<2)){if(!entry.waitSince)entry.waitSince=performance.now();else if(!this.preview&&performance.now()-entry.waitSince>1800)throw Error('Uma faixa adicional ficou bloqueada; projeto conservado.');}else entry.waitSince=0;
   entry.active=true;
  }
 }
 pause(){for(const e of Object.values(this.entries)){e.el.pause();e.active=false;e.waitSince=0;if(e.gain)e.gain.gain.value=0;}}
 close(){this.dead=true;this.controller.abort();this.pause();for(const e of Object.values(this.entries)){e.el.removeAttribute('src');e.el.load();e.gain?.disconnect();}this.entries={};}
}
function layerPreviewStop(){previewLayerGeneration++;previewLayerEngine?.close();previewLayerEngine=null;previewBoundary=null;previewBoundaryIndex=-1;}
async function layerPreviewEnsure(){
 if(!LAYER_SLOTS.some(k=>layerState.tracks[k])||previewLayerEngine||!dialog.open||working)return;
 const generation=previewLayerGeneration,engine=new LayerMedia(null,null,true);previewLayerEngine=engine;
 try{await engine.prepare();if(generation!==previewLayerGeneration||engine.dead)return;engine.sync(layerClock(),!v.paused);proPaint(true);}catch(e){if(generation===previewLayerGeneration){status('Faixa indisponível na pré-visualização: '+e.message);engine.close();previewLayerEngine=null;}}
}
function layerPreviewTick(force=false){if(!dialog.open||working||!clips.length)return;void layerPreviewEnsure();try{previewLayerEngine?.sync(layerClock(),!v.paused);}catch(e){layerPreviewStop();status('Pré-visualização de faixa interrompida: '+e.message);}}
v.addEventListener('play',()=>{void layerPreviewEnsure();layerPreviewTick();});
v.addEventListener('pause',()=>previewLayerEngine?.pause());
for(const ev of ['seeked','timeupdate','loadeddata'])v.addEventListener(ev,()=>layerPreviewTick());
dialog.addEventListener('close',layerPreviewStop);
function createLayerMix(ac,dest){
 const input=ac.createGain(),low=ac.createBiquadFilter(),high=ac.createBiquadFilter(),master=ac.createGain();low.type='lowshelf';low.frequency.value=180;low.gain.value=layerState.mix.low;high.type='highshelf';high.frequency.value=3200;high.gain.value=layerState.mix.high;input.connect(low);low.connect(high);master.gain.value=layerState.mix.master;
 if(layerState.mix.compress){const compressor=ac.createDynamicsCompressor();compressor.threshold.value=-16;compressor.knee.value=18;compressor.ratio.value=4;compressor.attack.value=.005;compressor.release.value=.18;high.connect(compressor);compressor.connect(master);}else high.connect(master);master.connect(dest);return input;
}
