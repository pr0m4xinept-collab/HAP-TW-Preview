// Some MediaRecorder WebM files omit duration from their initial metadata.
// Seek the local, immutable original to EOF and only accept browser-confirmed duration.
async function editorReadDuration(probe,url,signal){
 probe.preload='metadata';probe.muted=true;probe.playsInline=true;
 const ready=waitEvent(probe,'loadedmetadata',signal);probe.src=url;await ready;
 if(!probe.videoWidth)throw Error('O ficheiro não contém vídeo reconhecido.');
 const valid=()=>Number.isFinite(probe.duration)&&probe.duration>=.05;
 if(valid())return probe.duration;
 status('A determinar a duração real da gravação…');
 return new Promise((resolve,reject)=>{
  let timer=0,finished=false;
  const clean=()=>{clearTimeout(timer);for(const ev of ['durationchange','seeked','timeupdate','loadeddata'])probe.removeEventListener(ev,check);probe.removeEventListener('error',fail);signal?.removeEventListener('abort',cancel);};
  const end=(error)=>{if(finished)return;finished=true;clean();error?reject(error):resolve(probe.duration);};
  const check=()=>{if(valid())end();};
  const fail=()=>end(Error('Não foi possível determinar a duração do vídeo.'));
  const cancel=()=>end(Error('Operação cancelada.'));
  if(signal?.aborted)return cancel();
  for(const ev of ['durationchange','seeked','timeupdate','loadeddata'])probe.addEventListener(ev,check);
  probe.addEventListener('error',fail,{once:true});signal?.addEventListener('abort',cancel,{once:true});
  timer=setTimeout(fail,15000);
  try{probe.currentTime=1e10;check();}catch(e){fail();}
 });
}
