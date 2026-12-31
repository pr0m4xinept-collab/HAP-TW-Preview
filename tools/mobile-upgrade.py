"""Add device capabilities and mobile editor safeguards on top of the original engine."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1,a[:120]
        out=out.replace(a,b,1)
    one('<div class="page-head"><div><h1>Estúdio de gravação</h1>',(ROOT/'src/mvr-mobile.html').read_text()+'<div class="page-head"><div><h1>Estúdio de gravação</h1>')
    one("function supported(type){return !!window.MediaRecorder&&MediaRecorder.isTypeSupported(type)}",
        (ROOT/'src/mvr-mobile.js').read_text()+"\nfunction supported(type){return typeof window.MediaRecorder==='function'&&typeof MediaRecorder.isTypeSupported==='function'&&MediaRecorder.isTypeSupported(type)}")
    one("privacyUI();syncFloating();syncGifControls();\n}","privacyUI();syncFloating();syncGifControls();mvrMobileRefresh();\n}")
    one("renderStudioHistory();\nupdateNameExample();", "renderStudioHistory();\nmvrMobileBind();updateNameExample();")
    one("if(phase!=='idle'||busy||saveDiskBusy||assemblyPending||directPickerBusy||gifBusy)return;if(!window.isSecureContext", "if(phase!=='idle'||busy||saveDiskBusy||assemblyPending||directPickerBusy||gifBusy)return;const caps=mvrCaptureCaps();if($('mode').value==='video'?!caps.screen:!caps.audio){mvrMobileRefresh();msg('A fonte selecionada não é suportada neste navegador.','warn');return;}if(!window.isSecureContext")
    one("if(!compose&&h.cores!==null&&h.cores>=8", "if(mvrMobileDevice())return '720';\n if(!compose&&h.cores!==null&&h.cores>=8")
    one("if(h.cores===null)return '1080';", "if(mvrMobileDevice())return '720';\n if(h.cores===null)return '1080';")
    # Keep 1440p/2000p as explicit choices. Portable projects keep their stored settings.
    one('<label for="edList">', (ROOT/'src/mvr-editor-mobile.html').read_text()+'<label for="edList">')
    one("function renderExtras(){", "function renderExtras(){")
    one("renderExtras();}\nfunction waitEvent", "renderExtras();editorMobileSync();}\nfunction waitEvent")
    one("E('edExport').onclick=()=>{E('edProgress')",(ROOT/'src/mvr-editor-mobile.js').read_text()+"\nE('edExport').onclick=()=>{E('edProgress')")
    one("if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return status('Exportação não suportada neste navegador.');","const caps=editorCaps();if(!caps.video||(!caps.audio&&!E('edMute').checked))return status('Exportação não suportada neste navegador.');editorHiddenCancel=false;")
    one("['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'];const mime=formats.find", "['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm','video/mp4'];const mime=formats.find")
    one("ac=new AudioContext();await ac.resume();const src=ac.createMediaElementSource(player)", "ac=new (window.AudioContext||window.webkitAudioContext)();await ac.resume();const src=ac.createMediaElementSource(player)")
    one("if(Number(E('edSize').value)>1080){const probe=document.createElement('video')", "{const probe=document.createElement('video')")
    one("status(e.message||'Falha na exportação.');}finally{cancelAnimationFrame", "status(editorHiddenCancel?'Exportação interrompida porque o navegador ficou em segundo plano. O projeto foi mantido.':e.message||'Falha na exportação.');}finally{cancelAnimationFrame")
    # Abort must not rely solely on requestAnimationFrame while a mobile tab is hidden.
    one("const tick=()=>{if(signal.aborted||rec.state==='inactive')return reject(Error('Exportação interrompida.'));", "const cancel=()=>reject(Error('Exportação interrompida.'));signal.addEventListener('abort',cancel,{once:true});const tick=()=>{if(signal.aborted||rec.state==='inactive')return cancel();")
    one("if(player.currentTime>=c.end||player.ended)return resolve();", "if(player.currentTime>=c.end||player.ended){signal.removeEventListener('abort',cancel);return resolve();}")
    return out
