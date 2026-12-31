from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1, a[:120]
        out=out.replace(a,b,1)
    one('<label for="edList">', (ROOT/'src/mvr-editor-extra.html').read_text()+(ROOT/'src/mvr-project.html').read_text()+'<label for="edList">')
    one('<progress id="edProgress"',(ROOT/'src/mvr-editor-output.html').read_text()+'<progress id="edProgress"')
    one('<option value="1080">1080p</option><option value="480">480p</option></select></label><label><input id="edMute"', '<option value="1080">1080p</option><option value="1440">1440p (QHD)</option><option value="2000">2000p</option><option value="480">480p</option></select></label><label><input id="edMute"')
    # Large canvases need a codec configuration that is not limited to AVC level 3.1.
    one("const mime=['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));", "const formats=Number(E('edSize').value)>1080?['video/webm;codecs=vp8,opus','video/webm','video/mp4']:['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/webm;codecs=vp8,opus','video/webm'];const mime=formats.find(x=>MediaRecorder.isTypeSupported(x));")
    one("if(!blob.size)throw Error('Resultado vazio.');if(outURL)", "if(!blob.size)throw Error('Resultado vazio.');if(Number(E('edSize').value)>1080){const probe=document.createElement('video'),url=URL.createObjectURL(blob);try{const ready=waitEvent(probe,'loadedmetadata',signal);probe.preload='metadata';probe.src=url;await ready;if(probe.videoWidth!==canvas.width||probe.videoHeight!==canvas.height)throw Error('O codificador não respeitou a resolução selecionada. Experimenta 1080p ou outro navegador.');}finally{probe.removeAttribute('src');probe.load();URL.revokeObjectURL(url);}}if(outURL)")

    one('O projeto fica em memória até fechares a página.','Sem descarregar o projeto, a sequência fica apenas em memória até fechares a página.')
    # Insert new controls before the original render() can invoke them.
    one("E('edExport').onclick=()=>{E('edProgress')",(ROOT/'src/mvr-editor-extra.js').read_text()+'\n'+(ROOT/'src/mvr-project.js').read_text()+"\nE('edExport').onclick=()=>{E('edProgress')")
    one("E(id).disabled=working;}\nfunction waitEvent", "E(id).disabled=working;renderExtras();}\nfunction waitEvent")
    one("let ac,stream,rec,player,raf,stopPromise,parts=[],bytes=0;try{const canvas=document.createElement('canvas'),h=Number(E('edSize').value);canvas.height=h;canvas.width=Math.round(h*16/9/2)*2;", "let ac,gain,stream,rec,player,raf,stopPromise,parts=[],bytes=0;try{const canvas=document.createElement('canvas'),spec=outputSpec(),h=spec.height;canvas.height=h;canvas.width=spec.width;")
    one('stream=canvas.captureStream(30);if(!E(\'edMute\').checked)',"stream=canvas.captureStream(spec.fps);if(!E('edMute').checked)")
    one('src.connect(dest);stream.addTrack(dest.stream.getAudioTracks()[0]);','gain=ac.createGain();src.connect(gain);gain.connect(dest);stream.addTrack(dest.stream.getAudioTracks()[0]);')
    one('const s=Math.min(canvas.width/player.videoWidth,h/player.videoHeight),w=player.videoWidth*s','const s=(spec.fit===\'cover\'?Math.max:Math.min)(canvas.width/player.videoWidth,h/player.videoHeight),w=player.videoWidth*s')
    one("for(const c of clips){if(signal.aborted)throw Error('Exportação cancelada.');","for(const c of clips){if(signal.aborted)throw Error('Exportação cancelada.');if(gain)gain.gain.value=c.volume??1;")
    one('rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4000000});','rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:spec.rate});')
    one("duration=()=>clips.reduce((n,c)=>n+c.end-c.start,0)","duration=()=>clips.reduce((n,c)=>n+(c.end-c.start)/(c.speed??1),0)")
    one("if(gain)gain.gain.value=c.volume??1;","if(gain)gain.gain.value=c.volume??1;player.defaultPlaybackRate=c.speed??1;player.playbackRate=c.speed??1;")
    one("(done+Math.max(0,player.currentTime-c.start))/duration()","(done+Math.max(0,player.currentTime-c.start)/(c.speed??1))/duration()")
    one("done+=c.end-c.start;","done+=(c.end-c.start)/(c.speed??1);")
    one("const asset={url,name:f.name||'Gravação MVR',duration:probe.duration};","const asset={url,name:f.name||'Gravação MVR',duration:probe.duration,file:f};")
    one("function checkpoint(){undo.push(copy());","function checkpoint(){clearProjectLink();undo.push(copy());")
    one("if(undo.length){redo.push(copy());","if(undo.length){clearProjectLink();redo.push(copy());")
    one("if(redo.length){undo.push(copy());","if(redo.length){clearProjectLink();undo.push(copy());")
    return out
