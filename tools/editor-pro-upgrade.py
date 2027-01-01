"""Add optional compositing and timeline tooling to the verified FIX13 build."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1,(a[:150],out.count(a))
        out=out.replace(a,b,1)
    one('MVR Video Studio · Edição rápida','MVR Video Studio · Editor avançado')
    one('<video id="edPreview" controls playsinline preload="metadata"></video>','<video id="edPreview" controls playsinline preload="metadata"></video>'+ (ROOT/'src/mvr-editor-pro.html').read_text())
    one('<div id="edTimeline" role="group" aria-label="Linha temporal" data-mvr-i18n-ignore></div>','<div id="edTimeline" role="group" aria-label="Linha temporal" data-mvr-i18n-ignore></div><label class="ed-global-seek">Posição na sequência <input id="edGlobalScrub" type="range" min="0" max="0" step="0.01"><output id="edGlobalTime">00:00 / 00:00</output></label>')
    one('<div class="edrow ed-output-extra">','<div class="edrow ed-output-extra"><label>Perfil de exportação <select id="edQualityPreset"><option value="custom">Personalizado</option><option value="light">Leve · 480p</option><option value="balanced">Equilibrado · 1080p</option><option value="high">Alta qualidade · 1440p</option><option value="max">Máxima resolução · 2000p</option></select></label><label>Tamanho estimado <output id="edExportEstimate">—</output></label>')
    one("function render(load=true,sequence=false){if(!sequence)sequenceStop();","function render(load=true,sequence=false){if(!sequence){sequenceStop();proCancelSeek();}")
    one("renderExtras();editorMobileSync();editorSafetySync();sequenceControls();}","renderExtras();editorMobileSync();editorSafetySync();sequenceControls();proSync();}")
    one("c.volume=1;c.speed=1;render(false);","c.volume=1;c.speed=1;Object.assign(c,MVR_FX_DEFAULTS);render(false);")
    one("const MVR_PROJECT_MAGIC=",(ROOT/'src/mvr-editor-effects.js').read_text()+"\nconst MVR_PROJECT_MAGIC=")
    one("E('edExport').onclick=()=>{E('edProgress')",(ROOT/'src/mvr-editor-pro.js').read_text()+"\nE('edExport').onclick=()=>{E('edProgress')")
    # Draw once per requested output interval (not 60 times a second for 24 fps).
    # All effects are composed locally in the same painter as the preview.
    start=out.index("const paint=()=>{if(player.readyState>=2")
    end=out.index("let done=0;for(const c of clips)",start)
    out=out[:start]+"""let activeClip=null,activeFx=null,nextPaint=0,lastProgress=0;
const paint=(now=performance.now(),force=false)=>{if(!activeClip)return;if(gain)gain.gain.value=(activeClip.volume??1)*mvrFade(activeClip,player.currentTime);if(!force&&now<nextPaint)return;const period=1000/spec.fps;nextPaint=force||nextPaint<now-period?now+period:nextPaint+period;mvrPaint(ctx,canvas.width,h,player,activeClip,spec,activeFx);};"""+out[end:]
    one("for(const c of clips){if(signal.aborted)throw Error('Exportação cancelada.');","for(const c of clips){activeClip=c;activeFx=mvrFx(c);nextPaint=0;if(signal.aborted)throw Error('Exportação cancelada.');")
    one("await seek;}paint();if(!rec)","await seek;}paint(performance.now(),true);if(!rec)")
    one("else rec.resume();await player.play();","else rec.resume();nextPaint=0;await player.play();")
    one("paint();E('edProgress').value=Math.min(1,(done+Math.max(0,player.currentTime-c.start)/(c.speed??1))/totalDuration);","const now=performance.now();try{paint(now);}catch(e){return finish(e);}if(now-lastProgress>=100){lastProgress=now;E('edProgress').value=Math.min(1,(done+Math.max(0,player.currentTime-c.start)/(c.speed??1))/totalDuration);}")
    # Prevent a media context from receiving an unsupported filter silently.
    one("const ctx=canvas.getContext('2d');player=document.createElement('video');","const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Não foi possível preparar a imagem.');if(clips.some(c=>mvrFilter(mvrFx(c))!=='none')&&!('filter' in ctx))throw Error('Os ajustes de cor não estão disponíveis neste navegador.');ctx.imageSmoothingQuality='high';player=document.createElement('video');")
    # Keep presets and export settings distinct; no silent stale download after quality changes.
    return out
