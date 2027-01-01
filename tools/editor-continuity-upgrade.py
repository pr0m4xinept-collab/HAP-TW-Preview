"""Address local recording import, sequence preview and export cancellation."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1,a[:150]
        out=out.replace(a,b,1)
    one("async function add(files){",(ROOT/'src/mvr-editor-media.js').read_text()+"\nasync function add(files){")
    one("probe.preload='metadata';const p=waitEvent(probe,'loadedmetadata');probe.src=url;await p;if(!Number.isFinite(probe.duration)||probe.duration<0.05||!probe.videoWidth)throw Error('Vídeo sem duração válida.');const asset={url,name:f.name||'Gravação MVR',duration:probe.duration,file:f};","const d=await editorReadDuration(probe,url);const asset={url,name:f.name||'Gravação MVR',duration:d,file:f};")
    one("const ready=waitEvent(probe,'loadedmetadata');probe.preload='metadata';probe.src=url;await ready;if(!probe.videoWidth||!Number.isFinite(probe.duration)||Math.abs(probe.duration-a.duration)>.05)","const d=await editorReadDuration(probe,url);if(Math.abs(d-a.duration)>.05)")
    one('<button id="edPlay">Pré-visualizar corte</button>','<button id="edPlay">Pré-visualizar corte</button><button id="edPlayAll" type="button">Reproduzir sequência</button><button id="edStopPreview" type="button">Parar pré-visualização</button>')
    one("function render(load=true){index=", "function render(load=true,sequence=false){if(!sequence)sequenceStop();index=")
    one("renderExtras();editorMobileSync();editorSafetySync();}","renderExtras();editorMobileSync();editorSafetySync();sequenceControls();}")
    one("E('edPlay').onclick=async()=>{const c=clips[index];","E('edPlay').onclick=async()=>{sequenceStop();const c=clips[index];")
    one("v.pause();previewEnd=null;v.currentTime=Number(E('edScrub').value);","sequenceStop();v.currentTime=Number(E('edScrub').value);")
    one("dialog.addEventListener('close',()=>v.pause());","dialog.addEventListener('close',()=>sequenceStop());")
    one("E('edExport').onclick=()=>{E('edProgress')",(ROOT/'src/mvr-editor-sequence.js').read_text()+"\nE('edExport').onclick=()=>{E('edProgress')")
    # A browser may return an unknown MIME but still identify the video in the result player.
    one("if(!resultBlob||!resultBlob.type.startsWith('video/'))","if(!resultBlob||E('resultVideo').hidden)")
    one('<p class="hint" id="diskPlayerName"></p>','<p class="hint" id="diskPlayerName"></p><button id="edFromDisk" type="button" class="secondary">Editar vídeo do leitor</button>')
    one("E('edOpen').onclick=open;","E('edOpen').onclick=open;E('edFromDisk').onclick=()=>{if(!diskMediaFile)return alert('Não existe um vídeo disponível no leitor.');if(open())void add([diskMediaFile]);};")
    one("if(document.hidden&&mvrMobileDevice()&&abort)","if(document.hidden&&abort)")
    # Guard the full realtime segment even when animation frames are throttled or decoder stalls.
    one("let last=player.currentTime,changed=performance.now();const cancel=()=>reject(Error('Exportação interrompida.'));signal.addEventListener('abort',cancel,{once:true});const tick=()=>{if(signal.aborted||rec.state==='inactive')return cancel();","let last=player.currentTime,changed=performance.now(),timer;const finish=(error)=>{clearInterval(timer);signal.removeEventListener('abort',cancel);cancelAnimationFrame(raf);error?reject(error):resolve();};const cancel=()=>finish(Error('Exportação interrompida.'));signal.addEventListener('abort',cancel,{once:true});timer=setInterval(()=>{if(signal.aborted||rec.state==='inactive')cancel();else if(performance.now()-changed>10000)finish(Error('Leitura bloqueada.'));},500);const tick=()=>{if(signal.aborted||rec.state==='inactive')return cancel();")
    one("signal.removeEventListener('abort',cancel);return resolve();","return finish();")
    one("return reject(Error('Leitura bloqueada.'));raf=requestAnimationFrame(tick);","return finish(Error('Leitura bloqueada.'));raf=requestAnimationFrame(tick);")
    # Avoid showing an audio-only result as an editable video.
    one("resetQualitySlot('result',blob,mode);showResultMarks","$('edFromResult').hidden=mode!=='video';resetQualitySlot('result',blob,mode);showResultMarks")
    one("diskMediaFile=audio?null:file;el.playbackRate","diskMediaFile=audio?null:file;$('edFromDisk').hidden=audio;el.playbackRate")
    return out
