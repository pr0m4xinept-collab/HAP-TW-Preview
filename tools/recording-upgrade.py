"""Small, additive upgrades over the immutable MVR source."""
def upgrade(out):
    def one(a,b):
        nonlocal out
        assert out.count(a)==1,a[:120]
        out=out.replace(a,b,1)
    one('<option value="economy">Económico', '<option value="stability">Estabilidade · 720p/30 · direto, sem máscara</option><option value="economy">Económico')
    one('const PRESETS=Object.freeze({economy:',"const PRESETS=Object.freeze({stability:{quality:'720',pipeline:'direct',backup:'10',camFps:'15',hide:true},economy:")
    one('<p class="hint" id="perfNote">','<div class="row"><span>Interrupções da fonte</span><strong id="perfInterruptions" data-mvr-i18n-ignore>—</strong></div><p class="hint" id="perfNote">')
    one('let cameraInputFrame=null,','let captureManualTrack=null,sourceInterruptions=0;\nlet cameraInputFrame=null,')
    one("display=selectedDisplay;\n  const track=display.getVideoTracks()[0];","""display=selectedDisplay;
  const track=display.getVideoTracks()[0];
  sourceInterruptions=0;
  track.addEventListener('mute',()=>{if(token===runId){sourceInterruptions++;if(phase==='recording')$('perfInterruptions').textContent=String(sourceInterruptions);}});
  track.addEventListener('unmute',()=>{if(token===runId)requestComposition();});
  // Screen content hint is advisory; the browser may ignore it.
  if($('preset').value==='stability')try{track.contentHint='detail';}catch{}""")
    one("const cfg=screen.getSettings(),q=qualitySpec(),v=stream?", "$('perfInterruptions').textContent=String(sourceInterruptions)+(screen.muted?' · '+(document.documentElement.lang.startsWith('pt')?'fonte suspensa':'source muted'):'');\n const cfg=screen.getSettings(),q=qualitySpec(),v=stream?")
    # The canvas is sampled only after a completed render when manual frame requests are supported.
    one("function draw(){if(!display||!dynamic()||!source.videoWidth||!source.videoHeight||frameEngine==='frames')return;renderFrame(source,source.videoWidth,source.videoHeight)}",
        """function draw(){
 if(!display||!dynamic()||frameEngine==='frames')return false;
 if(source.readyState<2||!source.videoWidth||!source.videoHeight||display.getVideoTracks()[0]?.muted)return false;
 try{renderFrame(source,source.videoWidth,source.videoHeight);captureManualTrack?.requestFrame();return true;}
 catch(e){console.warn('Falha ao compor fotograma.',e);if(rec&&rec.state!=='inactive')finish('Gravação terminada por falha na composição. Guarda o que foi gravado.',STOP_REASON.COMPOSITION);return false;}
}""")
    # Explicit privacy changes must fail closed even if the source is temporarily unavailable.
    one("if(display){source.hidden=false;canvas.hidden=!enabled;if(frameEngine!=='frames')draw();else requestComposition();}syncFloating();",
        """if(display){source.hidden=false;canvas.hidden=!enabled;if(frameEngine!=='frames'){if(!draw()&&enabled&&active){ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);captureManualTrack?.requestFrame();}}else requestComposition();}syncFloating();""")
    one("function stopFrameEngine(){\n stopCameraFallback();","function stopFrameEngine(){\n captureManualTrack=null;stopCameraFallback();")
    one("return canvas.captureStream(qualitySpec().fps).getVideoTracks()[0];",
        """let fallback=canvas.captureStream(0).getVideoTracks()[0];
 if(typeof fallback.requestFrame==='function'){captureManualTrack=fallback;draw();return fallback;}
 fallback.stop();return canvas.captureStream(qualitySpec().fps).getVideoTracks()[0];""")
    # Don't clear output when a decoder has no frame ready.
    one("const paint=()=>{ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,h);if(player.readyState>=2){",
        "const paint=()=>{if(player.readyState>=2&&!player.seeking&&player.videoWidth&&player.videoHeight){ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,h);")
    return out
