"""Actual local MediaRecorder capture from a synthetic canvas; no OS screen access."""
import argparse
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
def main(executable):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'recorder-preview')))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        for mode in ('direct','dynamic'):
            ctx=browser.new_context()
            ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
            page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            # Generate changing solid colour and moving bar; force canvas fallback for the composition test.
            page.add_init_script("""Object.defineProperty(window,'MediaStreamTrackProcessor',{value:undefined,configurable:true});
            navigator.mediaDevices.getDisplayMedia=async()=>{const c=document.createElement('canvas');c.width=320;c.height=180;c.style.cssText='position:fixed;left:0;top:0;width:160px;height:90px;z-index:9999';document.body.append(c);const x=c.getContext('2d');let n=0;const paint=()=>{x.fillStyle='#28da65';x.fillRect(0,0,320,180);x.fillStyle='#287ceb';x.fillRect(n++%250,0,12,30)};paint();const stream=c.captureStream(30);window.__captureTrack=stream.getVideoTracks()[0];setInterval(paint,34);return stream};""")
            page.goto(origin+'/recorder.html',wait_until='domcontentloaded')
            page.locator('#viewComplete').evaluate('(e)=>e.click()')
            page.locator('#preset').evaluate("(e)=>{e.value='stability';e.dispatchEvent(new Event('change',{bubbles:true}))}")
            assert page.locator('#quality').input_value()=='720'
            assert page.locator('#pipeline').input_value()=='direct'
            assert page.locator('#hidePreview').is_checked()
            page.evaluate("""mode=>{for(const id of ['mic','sys','cameraEnabled','autoBackup','mask']){const el=document.getElementById(id);el.checked=false;el.dispatchEvent(new Event('change',{bubbles:true}));}const el=document.getElementById('pipeline');el.value=mode;el.dispatchEvent(new Event('change',{bubbles:true}));const format=document.getElementById('format');format.value='webm-protected';format.dispatchEvent(new Event('change',{bubbles:true}));}""",mode)
            page.locator('#choose').click()
            expect(page.locator('#state')).to_have_attribute('data-state','ready',timeout=30000)
            page.locator('#start').click()
            expect(page.locator('#state')).to_have_attribute('data-state','recording',timeout=30000)
            page.evaluate("window.__captureTrack.dispatchEvent(new Event('mute'))")
            expect(page.locator('#perfInterruptions')).to_contain_text('1')
            page.evaluate("window.__captureTrack.dispatchEvent(new Event('unmute'))")
            if mode=='dynamic': expect(page.locator('#engine')).to_contain_text('canvas')
            page.wait_for_timeout(1800)
            expect(page.locator('#longHealth')).to_contain_text('pedidos adicionais')
            page.locator('#stop').click()
            expect(page.locator('#state')).to_have_attribute('data-state','idle',timeout=30000)
            expect(page.locator('#resultVideo')).to_be_visible(timeout=30000)
            # Decode the captured file and inspect a real image, not merely a Blob size.
            data=page.locator('#resultVideo').evaluate("""async original=>{
                const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=original.currentSrc||original.src;
                v.style.cssText='position:fixed;left:2px;top:2px;width:160px;height:90px;z-index:9999';document.body.append(v);
                try{await v.play();const pixels=[];const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const x=c.getContext('2d');
                for(let i=0;i<5;i++){await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('video frame timeout')),8000);if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(()=>{clearTimeout(t);ok()});else setTimeout(()=>{clearTimeout(t);ok()},100)});x.drawImage(v,0,0);pixels.push([...x.getImageData(c.width/2,c.height/2,1,1).data]);}
                return {size:[v.videoWidth,v.videoHeight],pixels};}finally{v.pause();v.remove();}}""")
            assert data['size']==[320,180],(mode,data)
            assert all(p[1]>130 and p[1]>p[0]+50 and p[3]>=250 for p in data['pixels']),(mode,data)
            page.locator('#edFromResult').click()
            expect(page.locator('#edList option')).to_have_count(1,timeout=30000)
            raw_duration=float(page.locator('#edOut').input_value())
            assert .5<raw_duration<15,(mode,raw_duration)
            page.locator('#edProjectSave').click()
            expect(page.locator('#edProjectDownload')).to_be_visible(timeout=20000)
            print('PASS recorded WebM imports into editor with browser-confirmed duration',mode,raw_duration,flush=True)
            assert not errors,errors
            print('PASS synthetic real recording + frame decoding:',mode,data,flush=True)
            ctx.close()
        browser.close()
    server.shutdown()
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--executable',required=True);main(a.parse_args().executable)
