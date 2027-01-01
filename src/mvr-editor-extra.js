// Additive controls. All edits use the original in-memory history and never mutate assets.
const newControls=['edMarkIn','edMarkOut','edDuplicate','edClipVolume','edAspect','edFit','edFPS','edRate','edClipSpeed','edResetClip','edScrub','edProjectSave','edProjectOpen','edProjectFile'];
function outputSpec(){
 const h=Number(E('edSize').value), [a,b]=E('edAspect').value.split(':').map(Number);
 // In portrait, resolution means short side; landscape uses height as before.
 const height=Math.round((a<b?h*b/a:h)/2)*2,width=Math.round((a<b?h:h*a/b)/2)*2;
 return {width,height,fps:Number(E('edFPS').value),rate:Number(E('edRate').value),fit:E('edFit').value};
}
function timeLabel(s){return [Math.floor(s/60), (s%60).toFixed(2).padStart(5,'0')].join(':')}
function renderExtras(){
 const c=clips[index],total=duration(),timeline=E('edTimeline');
 E('edTimelineInfo').textContent=clips.length+' · '+timeLabel(total);
 const signature=JSON.stringify(clips.map(x=>[x.asset.name,x.start,x.end,x.speed??1]));
 if(timeline.dataset.signature!==signature){timeline.dataset.signature=signature;timeline.replaceChildren(...clips.map((x,i)=>{
  const b=document.createElement('button');b.type='button';b.disabled=working;b.draggable=!working;b.dataset.index=i;b.setAttribute('aria-pressed',String(i===index));
  const heading=document.createElement('span'),name=document.createElement('span');heading.textContent=(i+1)+' · '+timeLabel((x.end-x.start)/(x.speed??1));name.className='ed-clip-name';name.textContent=x.asset.name;b.append(heading,name);b.setAttribute('aria-label',heading.textContent+' · '+x.asset.name);b.title=x.asset.name+' · '+x.start.toFixed(2)+'–'+x.end.toFixed(2)+' s · Arrastar para reordenar';
  b.style.flexGrow=String(Math.max(.05,(x.end-x.start)/(x.speed??1)));b.onclick=()=>{index=i;render();};return b;
 }));}
 for(const [i,b] of Array.from(timeline.children).entries()){b.disabled=working;b.draggable=!working;b.setAttribute('aria-pressed',String(i===index));}
 E('edClipVolume').value=Math.round((c?.volume??1)*100);E('edVolumeValue').textContent=E('edClipVolume').value+'%';
 v.volume=c?.volume??1;v.defaultPlaybackRate=c?.speed??1;v.playbackRate=c?.speed??1;E('edClipSpeed').value=String(c?.speed??1);
 E('edScrub').min=c?.start??0;E('edScrub').max=c?.end??1;updateScrub();
 for(const id of newControls)E(id).disabled=working||(!c&&['edMarkIn','edMarkOut','edDuplicate','edClipVolume','edClipSpeed','edResetClip','edScrub','edProjectSave'].includes(id));
 const spec=outputSpec();E('edOutputInfo').textContent=spec.width+' × '+spec.height+' · '+spec.fps+' fps · '+(spec.rate/1e6)+' Mbps';
 E('edOutputInfo').title=Number(E('edSize').value)>1080?'Resoluções superiores a 1080p exigem mais recursos e não recuperam detalhe ausente no original. Usa 24 ou 30 fps se o computador tiver dificuldades.':'';
}
function markCursor(which){
 const c=clips[index];if(working||!c||v.src!==c.asset.url)return;
 const t=Math.round(v.currentTime*100)/100,a=which==='in'?t:c.start,b=which==='out'?t:c.end;
 if(!validRange(a,b,c.asset.duration))return status('Intervalo inválido: verifica início e fim.');
 checkpoint();c.start=a;c.end=b;render(false);status('Corte aplicado.');
}
E('edMarkIn').onclick=()=>markCursor('in');E('edMarkOut').onclick=()=>markCursor('out');
E('edDuplicate').onclick=()=>{if(working||!clips[index])return;checkpoint();clips.splice(index+1,0,{...clips[index]});index++;render();};
E('edClipVolume').oninput=()=>{E('edVolumeValue').textContent=E('edClipVolume').value+'%';v.volume=Number(E('edClipVolume').value)/100;};
E('edClipVolume').onchange=()=>{if(!clips[index]||working)return;checkpoint();clips[index].volume=Number(E('edClipVolume').value)/100;render(false);};
for(const id of ['edSize','edAspect','edFit','edFPS','edRate'])E(id).addEventListener('change',renderExtras);

function updateScrub(){const c=clips[index];if(!c)return;const t=Math.min(c.end,Math.max(c.start,v.currentTime));E('edScrub').value=String(t);E('edScrubTime').textContent=timeLabel((t-c.start)/(c.speed??1));}
v.addEventListener('timeupdate',updateScrub);v.addEventListener('loadedmetadata',updateScrub);
E('edScrub').oninput=()=>{const c=clips[index];if(working||!c||v.src!==c.asset.url||v.readyState<1)return;v.pause();previewEnd=null;v.currentTime=Number(E('edScrub').value);updateScrub();};
E('edClipSpeed').onchange=()=>{const c=clips[index];if(working||!c)return;checkpoint();c.speed=Number(E('edClipSpeed').value);render(false);};
E('edResetClip').onclick=()=>{const c=clips[index];if(working||!c)return;checkpoint();c.start=0;c.end=c.asset.duration;c.volume=1;c.speed=1;render(false);};
