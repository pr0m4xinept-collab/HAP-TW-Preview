"""Add optional compositing lanes, project v3 compatibility, and long-recording health."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1,(a[:120],out.count(a))
        out=out.replace(a,b,1)
    one('<button type="button" data-ed-go="edWorkspaceProject">Projeto</button>','<button type="button" data-ed-go="edLayers">Faixas e legendas</button><button type="button" data-ed-go="edWorkspaceProject">Projeto</button>')
    one('<div class="ed-workspace-section" id="edWorkspaceProject">',(ROOT/'src/mvr-multitrack.html').read_text()+'<div class="ed-workspace-section" id="edWorkspaceProject">')
    one('<label>Entrada gradual (s) <select id="edFxFadeIn">','<label>Fonte do título <select id="edTitleFont"><option value="sans">Sem serifa</option><option value="serif">Serifa</option><option value="mono">Monoespaçada</option></select></label><label>Fundo do título <input id="edTitleBg" type="color" value="#000000"></label><label>Opacidade do fundo (%) <input id="edTitleOpacity" type="number" min="0" max="100" step="5" value="76"></label><label>Transição de entrada <select id="edTransition"><option value="cut">Corte direto</option><option value="dip">Entrada de preto</option><option value="dissolve">Dissolver imagem anterior (fixa)</option><option value="wipe">Deslizar imagem anterior (fixa)</option></select></label><label>Duração da transição (s) <select id="edTransitionLength"><option value="0.25">0,25</option><option value="0.5">0,5</option><option value="1">1</option><option value="2">2</option></select></label><label>Entrada gradual (s) <select id="edFxFadeIn">')
    # Model occurs before first render, before the project codec; the editor closures use it lazily.
    one('const MVR_PROJECT_MAGIC=',(ROOT/'src/mvr-multitrack-model.js').read_text()+'\nconst MVR_PROJECT_MAGIC=')
    one('copy=()=>clips.map(c=>({...c})), duration=', 'copy=()=>({clips:clips.map(c=>({...c})),layers:copyLayers()}), duration=')
    one('clips=undo.pop();render()', 'const s=undo.pop();clips=s.clips;layerState=s.layers;render()')
    one('clips=redo.pop();render()', 'const s=redo.pop();clips=s.clips;layerState=s.layers;render()')
    one('if(!sequence){sequenceStop();proCancelSeek();}', 'if(!sequence){sequenceStop();proCancelSeek();layerPreviewStop();}')
    one('proSync();studioSync();}', 'proSync();studioSync();layerSync();}')
    one('Object.assign(clips[index],MVR_FX_DEFAULTS);render(false);','Object.assign(clips[index],MVR_FX_DEFAULTS,EXT_CLIP);render(false);')
    one('Object.assign(c,MVR_FX_DEFAULTS);render(false);','Object.assign(c,MVR_FX_DEFAULTS,EXT_CLIP);render(false);')
    # A split creates a cut at the newly introduced boundary, rather than a duplicate transition.
    one('{...c,end:t},{...c,start:t}',"{...c,end:t},{...c,start:t,transition:'cut'}")
    # Title typography and background customization, cached by style.
    one('f.titleSize,f.titlePosition]),old=', 'f.titleSize,f.titlePosition,extClip(c).titleFont]),old=')
    one('ctx.font=`600 ${font}px system-ui, sans-serif`;','const family={sans:"system-ui, sans-serif",serif:"Georgia, serif",mono:"monospace"}[extClip(c).titleFont];ctx.font=`600 ${font}px ${family}`;')
    one('ctx.font=`600 ${scaled}px system-ui, sans-serif`;','ctx.font=`600 ${scaled}px ${family}`;')
    one("ctx.fillStyle='rgba(0,0,0,.76)';ctx.fillRect((w-boxW)/2,y,boxW,boxH);","ctx.fillStyle=extClip(c).titleBg;ctx.globalAlpha=extClip(c).titleOpacity;ctx.fillRect((w-boxW)/2,y,boxW,boxH);ctx.globalAlpha=1;")
    # Project V3 only when required. Legacy readers refuse V3 rather than dropping new data.
    one("['mvr-project-v1','mvr-project-v2'].includes(m.format)","['mvr-project-v1','mvr-project-v2','mvr-project-v3'].includes(m.format)")
    one("!(/^(video\\/[a-z0-9.+-]+|application\\/octet-stream)$/i.test(a.type))","!(/^(video\\/[a-z0-9.+-]+|application\\/octet-stream)$/i.test(a.type)||(m.format==='mvr-project-v3'&&a.kind==='audio'&&/^audio\\/[a-z0-9.+-]+$/i.test(a.type)))")
    one("m.format==='mvr-project-v2'&&(!mvrFxValid(c)","m.format!=='mvr-project-v1'&&(!mvrFxValid(c)")
    one("const options={edSize:", "if(m.format==='mvr-project-v3'&&(!m.assets.every(a=>['video','audio'].includes(a.kind))||!m.clips.every(c=>m.assets[c.asset].kind==='video'&&extClipValid(c)&&Object.keys(EXT_CLIP).every(k=>Object.hasOwn(c,k)&&c[k]!==null))||!layersValid(m.layers,i=>Number.isInteger(i)?m.assets[i]:null)))bad();\n const options={edSize:")
    one('const used=[...new Set(clips.map(c=>c.asset))];','const extended=isExtended(layerState,clips),used=[...new Set([...clips.map(c=>c.asset),...LAYER_SLOTS.map(k=>layerState.tracks[k]?.asset).filter(Boolean)])];')
    one('return {used,clips:clips.map(c=>({asset:used.indexOf(c.asset),start:c.start,end:c.end,volume:c.volume??1,speed:c.speed??1,...mvrFx(c)})),index,config:', 'const layers=copyLayers();for(const k of LAYER_SLOTS)if(layers.tracks[k])layers.tracks[k].asset=used.indexOf(layers.tracks[k].asset);return {used,extended,layers,clips:clips.map(c=>({asset:used.indexOf(c.asset),start:c.start,end:c.end,volume:c.volume??1,speed:c.speed??1,...mvrFx(c),...(extended?extClip(c):{})})),index,config:')
    one('duration:a.duration,hash});','duration:a.duration,hash,...(snapshot.extended?{kind:a.kind??"video"}:{})});')
    one("const m={format:'mvr-project-v2',assets:records,clips:snapshot.clips,index:snapshot.index,config:snapshot.config,mute:snapshot.mute};","const m={format:snapshot.extended?'mvr-project-v3':'mvr-project-v2',assets:records,clips:snapshot.clips,index:snapshot.index,config:snapshot.config,mute:snapshot.mute,...(snapshot.extended?{layers:snapshot.layers}:{})};")
    one("probe=document.createElement('video');pending.push({url,name:a.name,duration:a.duration,file:blob});","probe=document.createElement(a.kind==='audio'?'audio':'video');pending.push({url,name:a.name,duration:a.duration,file:blob,kind:a.kind??'video'});")
    one('const d=await editorReadDuration(probe,url);if(Math.abs(d-a.duration)>.05)',"const d=await (a.kind==='audio'?layerReadAudio(probe,url):editorReadDuration(probe,url));if(Math.abs(d-a.duration)>.05)")
    one("...(m.format==='mvr-project-v2'?mvrFx(c):MVR_FX_DEFAULTS)}));index=m.index;undo=[];redo=[];","...(m.format==='mvr-project-v1'?MVR_FX_DEFAULTS:mvrFx(c)),...extClip(c)}));layerState=m.format==='mvr-project-v3'?copyLayers(m.layers):newLayers();for(const k of LAYER_SLOTS)if(layerState.tracks[k])layerState.tracks[k].asset=assets[layerState.tracks[k].asset];cueIndex=-1;cueForm(null);index=m.index;undo=[];redo=[];")
    # Keep preview local and sync at source timestamps, preserving original native player.
    one('if(mvrPaint(fxCtx,w,h,v,c,spec)){proLast=v.currentTime;', 'if(mvrPaint(fxCtx,w,h,v,c,spec)){layerPreviewTick();boundaryPaint(fxCtx,w,h,c,v.currentTime,previewBoundaryIndex===index?previewBoundary:null,index);layerPaint(fxCtx,w,h,layerClock(),previewLayerEngine);proLast=v.currentTime;')
    one("if(i>=clips.length){sequenceStop();status('Pré-visualização da sequência concluída.');return;}","if(i>=clips.length){sequenceStop();status('Pré-visualização da sequência concluída.');return;}if(i>0&&E('edFxShow').checked&&['dissolve','wipe'].includes(extClip(clips[i]).transition)){previewBoundary=boundarySnapshot(fxCanvas);previewBoundaryIndex=i;}else{previewBoundary=null;previewBoundaryIndex=-1;}")
    # Render one shared composited canvas in actual export, keeping original path for simple clips.
    one('let ac,gain,stream,rec,player,raf,stopPromise,parts=[],bytes=0;','let ac,gain,stream,rec,player,raf,stopPromise,engine,previousFrame,parts=[],bytes=0;')
    one('gain.connect(dest);stream.addTrack(dest.stream.getAudioTracks()[0]);','const mix=createLayerMix(ac,dest);gain.connect(mix);stream.addTrack(dest.stream.getAudioTracks()[0]);engine=new LayerMedia(ac,mix);')
    one('else player.muted=true;let activeClip=null,activeFx=null,nextPaint=0,lastProgress=0;','else player.muted=true;engine??=new LayerMedia();await engine.prepare(signal);let activeClip=null,activeFx=null,nextPaint=0,lastProgress=0,activeIndex=-1;')
    one('if(!activeClip)return;if(gain)', 'if(!activeClip)return;const timelineTime=done+Math.max(0,Math.min(activeClip.end-activeClip.start,player.currentTime-activeClip.start))/(activeClip.speed??1);engine.sync(timelineTime,!player.paused);if(gain)')
    one('mvrPaint(ctx,canvas.width,h,player,activeClip,spec,activeFx);};let done=0;', 'if(mvrPaint(ctx,canvas.width,h,player,activeClip,spec,activeFx)){boundaryPaint(ctx,canvas.width,h,activeClip,player.currentTime,previousFrame,activeIndex);layerPaint(ctx,canvas.width,h,timelineTime,engine);}};let done=0;')
    one('for(const c of clips){activeClip=c;activeFx=mvrFx(c);','for(const c of clips){activeIndex++;activeClip=c;activeFx=mvrFx(c);')
    one('player.pause();rec.pause();done+=','player.pause();engine.pause();rec.pause();const next=clips[activeIndex+1];previousFrame=next&&["dissolve","wipe"].includes(extClip(next).transition)?boundarySnapshot(canvas):null;done+=')
    one('player?.pause();if(player){player.removeAttribute','engine?.close();player?.pause();if(player){player.removeAttribute')
    # Guard queue pressure and delayed data without claiming loss-free capture.
    one('<p class="hint" id="perfNote">','<div class="row"><span>Estado dos segmentos</span><strong id="longHealth" data-mvr-i18n-ignore>—</strong></div><label class="row"><span>Manter ecrã ativo durante gravações</span><input id="longWakeLock" type="checkbox"></label><small id="longWakeState" data-mvr-i18n-ignore>Inativo</small><p class="hint" id="perfNote">')
    one('function updateMemory(){',(ROOT/'src/mvr-long-recording.js').read_text()+'\nfunction updateMemory(){')
    one('phase=p;const labels=',"phase=p;if(p==='recording'){longLastData=performance.now();void longWakeSync();}else if(p==='paused')void longWakeSync();else if(p==='stopping'||p==='idle')longWakeRelease();const labels=")
    one('rec.start(wantsBackup?backupSeconds(sessionMode===\'video\')*1000:1000);beginStudio','rec.start(wantsBackup?backupSeconds(sessionMode===\'video\')*1000:1000);longBegin();beginStudio')
    one('lastClipMime=e.data.type||lastClipMime;bytes+=e.data.size;','longData();lastClipMime=e.data.type||lastClipMime;bytes+=e.data.size;')
    one("clockTimer=setInterval(()=>{$('timer').textContent=formatTime(elapsed());","clockTimer=setInterval(()=>{longTick();$('timer').textContent=formatTime(elapsed());")
    one('E(\'edExport\').onclick=()=>{E(\'edProgress\')',(ROOT/'src/mvr-multitrack.js').read_text()+"\nE('edExport').onclick=()=>{E('edProgress')")
    return out
