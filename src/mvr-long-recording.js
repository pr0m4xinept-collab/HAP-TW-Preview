// MediaRecorder timeslice is advisory. Ask for a checkpoint only after a sustained delay,
// never loop on an unresponsive encoder, and keep the existing storage backpressure gates.
let longLastData=0,longLastRequest=0,longDelayRequests=0,longWake=null,longWakePending=false,longWakeGeneration=0;
function longCheckpointDue(now,last,requested,interval){return now-last>Math.max(15000,interval*2.5)&&now-requested>Math.max(15000,interval*2.5);}
function longBegin(){longLastData=longLastRequest=performance.now();longDelayRequests=0;$('longHealth').textContent='A aguardar primeiro segmento';void longWakeSync();}
function longData(){longLastData=performance.now();}
function longTick(){
 if(phase!=='recording'||rec?.state!=='recording')return;
 const now=performance.now(),interval=archiveSession?backupSeconds(sessionMode==='video')*1000:1000,age=Math.max(0,now-longLastData),due=longCheckpointDue(now,longLastData,longLastRequest,interval);
 const label=(age>=Math.max(15000,interval*2.5)?'Segmento atrasado · ':'Último segmento há ')+Math.floor(age/1000)+' s · '+longDelayRequests+' pedidos adicionais';
 if($('longHealth').textContent!==label)$('longHealth').textContent=label;
 if(due&&(!archiveSession||!archiveSession.failed&&archiveSession.pendingBytes<MAX_PENDING/2)&&(!directJob||!directJob.error&&directJob.pending<64*1024**2)){
  longLastRequest=now;try{rec.requestData();longDelayRequests++;}catch(e){$('longHealth').textContent='Pedido de segmento não disponível; verifica a gravação.';}
 }
}
function longWakeRelease(){longWakeGeneration++;const lock=longWake;longWake=null;if(lock)void lock.release().catch(()=>{});}
async function longWakeSync(){
 if(!$('longWakeLock').checked||!['recording','paused'].includes(phase)||document.hidden){longWakeRelease();$('longWakeState').textContent='Inativo';return;}
 if(!navigator.wakeLock?.request){$('longWakeState').textContent='Não suportado neste navegador';return;}
 if(longWake&&!longWake.released||longWakePending)return;
 const generation=longWakeGeneration;longWakePending=true;
 try{const lock=await navigator.wakeLock.request('screen');if(generation!==longWakeGeneration||!['recording','paused'].includes(phase)||document.hidden||!$('longWakeLock').checked){await lock.release();return;}longWake=lock;$('longWakeState').textContent='Ecrã mantido ativo';lock.addEventListener('release',()=>{if(longWake===lock){longWake=null;$('longWakeState').textContent='Proteção suspensa pelo navegador';}});}
 catch{$('longWakeState').textContent='O navegador não autorizou manter o ecrã ativo';}
 finally{longWakePending=false;}
}
$('longWakeLock').onchange=()=>void longWakeSync();
document.addEventListener('visibilitychange',()=>void longWakeSync());
