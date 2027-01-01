"""Exercise the actual composited preview and decode the exported result."""
import argparse,base64,re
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
    data=base64.b64decode(re.search(r"data=base64.b64decode\('([^']+)'\)",(ROOT/'tests/editor-browser.py').read_text()).group(1))
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        context=browser.new_context(accept_downloads=True)
        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(origin+'/recorder.html',wait_until='domcontentloaded')
        page.locator('#edOpen').evaluate('(e)=>e.click()')
        page.locator('#edFiles').set_input_files({'name':'test.webm','mimeType':'video/webm','buffer':data})
        expect(page.locator('#edList option')).to_have_count(1,timeout=20000)
        page.locator('#edQualityPreset').select_option('max');assert page.locator('#edSize').input_value()=='2000';assert page.locator('#edRate').input_value()=='20000000'
        page.locator('#edQualityPreset').select_option('light');assert page.locator('#edSize').input_value()=='480'
        page.locator('#edMute').check()
        page.locator('[data-ed-go=edFxPanel]').click()
        expect(page.locator('#edFxPanel')).to_have_attribute('open','')
        page.locator('#edFxRotation').select_option('90')
        page.locator('#edFxSaturation').evaluate("(e)=>{e.value=0;e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.locator('#edFxTitle').fill('HAP TEST');page.locator('#edFxTitle').dispatch_event('change')
        page.locator('#edFxTitlePosition').select_option('center')
        page.locator('#edFxTitleColor').evaluate("(e)=>{e.value='#ffff00';e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.locator('#edFxFadeIn').select_option('0.25');page.locator('#edFxFadeOut').select_option('0.25')
        page.wait_for_function("document.querySelector('#edPreview').readyState>=2")
        page.locator('#edPreview').evaluate('e=>e.currentTime=1')
        page.wait_for_function("!document.querySelector('#edPreview').seeking")
        expect(page.locator('#edFxCanvas')).to_be_visible()
        # A visible title and a grayscale pixel on the formerly blue source.
        inspect="""c=>{const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let yellow=0,gray=0;for(let i=0;i<d.length;i+=4){if(d[i]>165&&d[i+1]>165&&d[i+2]<100)yellow++;if(d[i]>12&&Math.abs(d[i]-d[i+1])<10&&Math.abs(d[i]-d[i+2])<10)gray++;}return {yellow,gray}}"""
        preview=page.locator('#edFxCanvas').evaluate(inspect);assert preview['yellow']>15 and preview['gray']>100,preview
        page.locator('#edFxHide').click();expect(page.locator('#edFxCanvas')).to_be_hidden()
        page.locator('#edExport').click();expect(page.locator('#edDownload')).to_be_visible(timeout=45000)
        exported=page.evaluate("""async inspect=>{const v=document.createElement('video');v.muted=true;v.src=document.querySelector('#edDownload').href;await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('decode timeout')),12000);v.onloadeddata=()=>{clearTimeout(t);ok()};v.onerror=()=>{clearTimeout(t);no(Error('decode failed'))}});await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('seek timeout')),12000);v.onseeked=()=>{clearTimeout(t);ok()};v.onerror=()=>{clearTimeout(t);no(Error('seek failed'))};v.currentTime=1});const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return {size:[c.width,c.height],...eval(inspect)(c)}}""",inspect)
        assert exported['size']==[854,480] and exported['yellow']>15 and exported['gray']>100,exported
        page.locator('#edQualityPreset').select_option('balanced');expect(page.locator('#edPreviousExport')).to_be_visible();expect(page.locator('#edDownload')).to_be_visible()
        page.locator('#edQualityPreset').select_option('light');assert page.locator('#edQualityPreset').input_value()=='light'
        page.locator('#edProjectSave').click();expect(page.locator('#edProjectDownload')).to_be_visible(timeout=20000)
        project=bytes(page.locator('#edProjectDownload').evaluate("async e=>[...new Uint8Array(await (await fetch(e.href)).arrayBuffer())]"))
        with page.expect_download():page.locator('#edProjectDownload').click()
        page.locator('#edProjectConfirm').click()
        page.reload(wait_until='domcontentloaded');page.locator('#edOpen').evaluate('(e)=>e.click()')
        page.locator('#edProjectFile').set_input_files({'name':'effects.mvrproject','mimeType':'application/octet-stream','buffer':project})
        expect(page.locator('#edList option')).to_have_count(1,timeout=20000)
        page.locator('#edFxPanel summary').click()
        assert page.locator('#edFxTitle').input_value()=='HAP TEST';assert page.locator('#edFxRotation').input_value()=='90';assert page.locator('#edFxSaturation').input_value()=='0';assert page.locator('#edFxFadeIn').input_value()=='0.25'
        page.locator('#edFxReset').click();assert page.locator('#edFxTitle').input_value()=='';page.locator('#edUndo').click();assert page.locator('#edFxTitle').input_value()=='HAP TEST'
        page.locator('#edDuplicate').click();expect(page.locator('#edTimeline button')).to_have_count(2)
        page.locator('#edClipSpeed').select_option('2')
        page.locator('#edGlobalScrub').evaluate("(e)=>{e.value=2.5;e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.wait_for_function("document.querySelector('#edList').selectedIndex===1&&!document.querySelector('#edPreview').seeking&&Math.abs(document.querySelector('#edPreview').currentTime-1)<.05")
        page.locator('#edFPS').select_option('30');assert page.locator('#edQualityPreset').input_value()=='custom'
        assert page.locator('#edTimeline button').nth(1).evaluate('e=>e.draggable')
        page.locator('#edFPS').select_option('24');assert page.locator('#edQualityPreset').input_value()=='light'
        page.locator('#edTimeline button').nth(1).drag_to(page.locator('#edTimeline button').nth(0))
        assert page.locator('#edList').evaluate('e=>e.selectedIndex')==0
        assert page.locator('#edClipSpeed').input_value()=='2'
        page.locator('#edUndo').click();page.locator('#edTimeline button').first.click();assert page.locator('#edClipSpeed').input_value()=='1'
        assert not errors,errors
        print('PASS composited preview and actual encoded title and grayscale pixels, portable effects, reset and undo, global seek, native drag reorder',preview,exported,flush=True)
        browser.close()
    server.shutdown()
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--executable',required=True);main(a.parse_args().executable)
