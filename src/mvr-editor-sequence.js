// Sequence preview uses the existing media element; no source is modified.
let sequenceToken=0,sequencePlaying=false,sequenceAdvancing=false,sequenceAbort=null;
function sequenceStop(pause=true){
 sequenceToken++;sequenceAbort?.abort();sequenceAbort=null;sequencePlaying=false;sequenceAdvancing=false;previewEnd=null;
 if(pause)v.pause();sequenceControls();
}
function sequenceControls(){
 E('edPlayAll').disabled=working||!clips.length||sequencePlaying;
 E('edStopPreview').disabled=working||(!sequencePlaying&&v.paused);
}
async function sequenceClip(i,token){
 if(!sequencePlaying||token!==sequenceToken)return;
 if(i>=clips.length){sequenceStop();status('Pré-visualização da sequência concluída.');return;}
 sequenceAdvancing=true;index=i;const c=clips[i];v.pause();render(false,true);
 try{
  const signal=sequenceAbort.signal;
  if(v.src!==c.asset.url||v.readyState<1){const ready=waitEvent(v,'loadedmetadata',signal);v.src=c.asset.url;await ready;}
  if(token!==sequenceToken)return;
  v.playbackRate=c.speed??1;v.volume=c.volume??1;
  if(Math.abs(v.currentTime-c.start)>.005){const ready=waitEvent(v,'seeked',signal);v.currentTime=c.start;await ready;}
  if(token!==sequenceToken)return;
  await v.play();if(token!==sequenceToken)return;
  sequenceAdvancing=false;sequenceControls();
 }catch(e){if(token===sequenceToken){sequenceStop();status('Pré-visualização interrompida: '+e.message);}}
}
E('edPlayAll').onclick=()=>{if(working||!clips.length)return;sequenceStop();sequencePlaying=true;sequenceAbort=new AbortController();sequenceControls();void sequenceClip(0,sequenceToken);};
E('edStopPreview').onclick=()=>sequenceStop();
const sequenceStep=()=>{if(sequencePlaying&&!sequenceAdvancing&&(v.ended||v.currentTime>=clips[index].end)){sequenceAdvancing=true;void sequenceClip(index+1,sequenceToken);}};
v.addEventListener('timeupdate',sequenceStep);v.addEventListener('ended',sequenceStep);
v.addEventListener('play',sequenceControls);v.addEventListener('pause',sequenceControls);
