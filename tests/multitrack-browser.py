"""Real Chromium editing/export with original synthetic media only; test v3 recovery."""
import argparse,base64,re,io,wave,math,struct,json
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
def tone():
    b=io.BytesIO()
    with wave.open(b,'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000)
        w.writeframes(b''.join(struct.pack('<h',int(8000*math.sin(2*math.pi*400*i/16000))) for i in range(32000)))
    return b.getvalue()
def main(executable):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'recorder-preview')))
    Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
    data=base64.b64decode(re.search(r"data=base64.b64decode\('([^']+)'\)",(ROOT/'tests/editor-browser.py').read_text()).group(1))
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox','--autoplay-policy=no-user-gesture-required'])
        ctx=browser.new_context(viewport={'width':1366,'height':900})
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        errors=[];p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(origin+'/recorder.html',wait_until='domcontentloaded');p.locator('#edOpen').evaluate('(e)=>e.click()')
        p.locator('#edFiles').set_input_files({'name':'main.webm','mimeType':'video/webm','buffer':data})
        expect(p.locator('#edList option')).to_have_count(1,timeout=20000)
        expect(p.locator('#edLayerTimeline .ed-lane')).to_have_count(5)
        p.locator('#edQualityPreset').select_option('light')
        p.locator('[data-ed-go=edFxPanel]').click()
        p.locator('#edFxSaturation').evaluate("(e)=>{e.value=0;e.dispatchEvent(new Event('change',{bubbles:true}))}")
        p.locator('#edTitleFont').select_option('serif')
        p.locator('#edDuplicate').click();expect(p.locator('#edList option')).to_have_count(2)
        p.locator('#edFxSaturation').evaluate("(e)=>{e.value=100;e.dispatchEvent(new Event('change',{bubbles:true}))}")
        p.locator('#edTransition').select_option('dissolve');p.locator('#edTransitionLength').select_option('0.5')
        p.locator('[data-ed-go=edLayers]').click()
        p.locator('#edOverlayPanel summary').click()
        p.locator('#edOverlayFile').set_input_files({'name':'overlay.webm','mimeType':'video/webm','buffer':data})
        expect(p.locator('#edOverlayName')).to_contain_text('overlay.webm',timeout=20000)
        p.locator('#edOverlaySize').fill('40');p.locator('#edOverlayApply').click()
        p.locator('#edAudioPanel summary').click()
        wav=tone()
        for i in [1,2]:
            p.locator(f'#edAudio{i}File').set_input_files({'name':f'tone{i}.wav','mimeType':'audio/wav','buffer':wav})
            expect(p.locator(f'#edAudio{i}Name')).to_contain_text(f'tone{i}.wav',timeout=20000)
        p.locator('#edAudio1Volume').fill('50');p.locator('#edAudio1Fade').fill('0.25');p.locator('#edAudio1Apply').click()
        p.locator('#edAudio2At').fill('0.5');p.locator('#edAudio2Volume').fill('30');p.locator('#edAudio2Apply').click()
        p.locator('#edMixLow').fill('3');p.locator('#edMixCompress').check();p.locator('#edMixApply').click()
        p.locator('#edCaptionPanel summary').click()
        p.locator('#edCueText').fill('Legenda de teste');p.locator('#edCueStart').fill('0.25');p.locator('#edCueEnd').fill('1.75');p.locator('#edCueAdd').click()
        expect(p.locator('#edCueList option')).to_have_count(1)
        p.locator('#edCaptionColor').evaluate("(e)=>{e.value='#ffff00';e.dispatchEvent(new Event('change',{bubbles:true}))}")
        p.locator('#edCaptionApply').click()
        # A destructive-looking removal is reversible; media and timed data retained.
        p.locator('#edAudio2Remove').click();expect(p.locator('#edAudio2Name')).to_have_text('—')
        p.locator('#edUndo').click();expect(p.locator('#edAudio2Name')).to_contain_text('tone2.wav')
        p.locator('#edTimeline button').first.click();p.wait_for_function("document.querySelector('#edPreview').readyState>=2")
        p.locator('#edPreview').evaluate('e=>e.currentTime=.8')
        p.wait_for_function("!document.querySelector('#edPreview').seeking")
        expect(p.locator('#edFxCanvas')).to_be_visible()
        p.locator('#edProjectSave').click();expect(p.locator('#edProjectDownload')).to_be_visible(timeout=20000)
        project=bytes(p.locator('#edProjectDownload').evaluate("async e=>[...new Uint8Array(await (await fetch(e.href)).arrayBuffer())]"))
        length=int.from_bytes(project[6:10],'big');m=json.loads(project[42:42+length])
        assert m['format']=='mvr-project-v3' and len(m['assets'])==4 and m['layers']['tracks']['audio2']['at']==.5 and m['layers']['cues'][0]['text']=='Legenda de teste',m
        # The real encoded output contains colored overlay and yellow caption on grayscale main video.
        p.locator('#edMute').uncheck();p.locator('#edExport').click();expect(p.locator('#edDownload')).to_be_visible(timeout=60000)
        check=p.evaluate("""async()=>{const v=document.createElement('video');v.playsInline=true;const ready=new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('decode failed'));setTimeout(()=>no(Error('decode timeout')),12000)});v.src=document.querySelector('#edDownload').href;await ready;await new Promise((ok,no)=>{v.onseeked=ok;v.currentTime=.8;setTimeout(()=>no(Error('seek timeout')),12000)});const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const g=c.getContext('2d');g.drawImage(v,0,0);const a=g.getImageData(0,0,c.width,c.height).data;let blue=0,yellow=0,gray=0;for(let i=0;i<a.length;i+=4){if(a[i+2]>a[i]+45&&a[i+2]>a[i+1]+45)blue++;if(a[i]>160&&a[i+1]>160&&a[i+2]<110)yellow++;if(a[i]>12&&Math.abs(a[i]-a[i+1])<10&&Math.abs(a[i]-a[i+2])<10)gray++;}const ac=new AudioContext(),src=ac.createMediaElementSource(v),an=ac.createAnalyser(),silence=ac.createGain();silence.gain.value=0;src.connect(an);an.connect(silence);silence.connect(ac.destination);await ac.resume();await v.play();await new Promise(ok=>setTimeout(ok,350));const x=new Float32Array(an.fftSize);an.getFloatTimeDomainData(x);const rms=Math.sqrt(x.reduce((n,a)=>n+a*a,0)/x.length);v.pause();await ac.close();return {size:[c.width,c.height],blue,yellow,gray,rms}}""")
        assert check['size']==[854,480] and check['blue']>500 and check['yellow']>15 and check['gray']>500 and check['rms']>.005,check
        p.reload(wait_until='domcontentloaded');p.locator('#edOpen').evaluate('(e)=>e.click()')
        p.locator('#edProjectFile').set_input_files({'name':'multi.mvrproject','mimeType':'application/octet-stream','buffer':project})
        expect(p.locator('#edList option')).to_have_count(2,timeout=20000)
        assert p.locator('#edAudio1Volume').input_value()=='50' and p.locator('#edAudio2At').input_value()=='0.5'
        assert p.locator('#edMixLow').input_value()=='3' and p.locator('#edMixCompress').is_checked()
        p.locator('#edTimeline button').nth(1).click();assert p.locator('#edTransition').input_value()=='dissolve'
        expect(p.locator('#edCueList option')).to_contain_text('Legenda de teste')
        assert not errors,errors
        print('PASS five timeline lanes, independent local media, reversible track removal, v3 portable recovery, actual encoded overlay/caption pixels and audible mixed audio',check,flush=True)
        ctx.close();browser.close()
    server.shutdown()
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--executable',required=True);main(a.parse_args().executable)
