"""Real local video pipeline in Chromium with a synthetic silent colour clip."""
import argparse,base64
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
        context=browser.new_context(accept_downloads=True)
        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(origin+'/recorder.html',wait_until='domcontentloaded')
        page.locator('#edOpen').evaluate('(e)=>e.click()')
        expect(page.locator('#mvrEditor')).to_be_visible()
        # Locally generated, silent 2-second VP8 colour test clip. No external dependencies.
        data=base64.b64decode('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAcfEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEkTbuMU6uEHFO7a1OsggcJ7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAn0AAAAAAABZUrmvJrgEAAAAAAABA14EBc8WIK9Ke9X8Wo3ucgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QC+vCA4JGwggFAuoG0moECVbCEVbmBARJUw2f7c3OfY8CAZ8iZRaOHRU5DT0RFUkSHjExhdmY2MS43LjEwM3Nz1mPAi2PFiCvSnvV/FqN7Z8ihRaOHRU5DT0RFUkSHlExhdmM2MS4xOS4xMDEgbGlidnB4Z8ihRaOIRFVSQVRJT05Eh5MwMDowMDowMi4wMDAwMDAwMDAAH0O2dUVf54EAo0CjgQAAgJAPAJ0BKkABtAAARwiFhYiFhIgCAgJ1qgP4AgaGhPcGgWSfa9ubJzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jzh7Jy4A/v9NEv/8WFfxYV/FhX/xYV/8/M7txfzmAKOdgQAyALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEAZACxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BAJYAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQDIALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEA+gCxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BASwAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOcgQFeAJECAAUQEBRgAGFgv9AAIgAQzX61yT5WAKOdgQGQALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEBwgCxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BAfQAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQImALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYECWACxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BAooAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQK8ALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEC7gCxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BAyAAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQNSALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnIEDhACRAgAFEBAUYABhYL/QACIAEM1+tck+VgCjnYEDtgCxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BA+gAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQQaALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEETACxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BBH4AsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQSwALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEE4gCxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BBRQAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQVGALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEFeACxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo5yBBaoAkQIABRAQFGAAYWC/0AAiABDNfrXJPlYAo52BBdwAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQYOALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEGQACxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BBnIAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQakALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEG1gCxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BBwgAsQIABRCsABgAGFgv9AAIgAQzX61yT5WAAKOdgQc6ALECAAUQrAAYABhYL/QACIAEM1+tck+VgACjnYEHbACxAgAFEKwAGAAYWC/0AAiABDNfrXJPlYAAo52BB54AsQIABRCsABgAGFgv9AAIgAQzX61yT5WAABxTu2uRu4+zgQC3iveBAfGCAaTwgQM=')
        page.locator('#edFiles').set_input_files({'name':'test.webm','mimeType':'video/webm','buffer':bytes(data)})
        expect(page.locator('#edList option')).to_have_count(1,timeout=20000)
        expect(page.locator('#edTimeline button')).to_have_count(1)
        dirty="()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented}"
        assert page.evaluate(dirty),'unsaved editor must block accidental unload'
        expect(page.locator('#edProjectState')).to_contain_text('não guardadas')
        # Partial import must expose rejected media rather than silently report success.
        page.locator('#edFiles').set_input_files({'name':'bad.webm','mimeType':'video/webm','buffer':b'not a video'})
        expect(page.locator('#edStatus')).to_contain_text('Nenhum vídeo importado')
        expect(page.locator('#edList option')).to_have_count(1)

        page.locator('#edIn').fill('0.2');page.locator('#edOut').fill('1.1');page.locator('#edTrim').click()
        page.locator('#edDuplicate').click();expect(page.locator('#edList option')).to_have_count(2)
        page.locator('#edUndo').click();expect(page.locator('#edList option')).to_have_count(1)
        page.locator('#edRedo').click();expect(page.locator('#edList option')).to_have_count(2)
        page.locator('#edPlayAll').click()
        expect(page.locator('#edStopPreview')).to_be_enabled()
        page.wait_for_function("document.querySelector('#edList').selectedIndex===1",timeout=12000)
        expect(page.locator('#edStatus')).to_contain_text('sequência concluída',timeout=12000)
        page.locator('#edTimeline button').first.click()
        page.locator('#edClipVolume').evaluate("(e)=>{e.value=35;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        assert page.locator('#edPreview').evaluate('e=>e.volume')==.35
        page.locator('#edUndo').click();assert page.locator('#edClipVolume').input_value()=='100'
        page.locator('#edRedo').click();assert page.locator('#edClipVolume').input_value()=='35'
        page.wait_for_function("document.getElementById('edPreview').readyState>=2")
        page.locator('#edPreview').evaluate("e=>e.currentTime=.4")
        page.wait_for_function("!document.getElementById('edPreview').seeking")
        page.locator('#edMarkIn').click();assert abs(float(page.locator('#edIn').input_value())-.4)<.02
        page.locator('#edClipSpeed').select_option('0.5')
        assert page.locator('#edPreview').evaluate('e=>e.playbackRate')==0.5
        page.locator('#edClipSpeed').select_option('2')
        assert page.locator('#edPreview').evaluate('e=>e.playbackRate')==2
        page.locator('#edUndo').click()
        assert page.locator('#edClipSpeed').input_value()=='0.5'
        page.locator('#edRedo').click()
        assert page.locator('#edClipSpeed').input_value()=='2'
        page.locator('#edScrub').evaluate("(e)=>{e.value=.65;e.dispatchEvent(new Event('input',{bubbles:true}))}")
        page.wait_for_function("!document.getElementById('edPreview').seeking")
        assert abs(page.locator('#edPreview').evaluate('e=>e.currentTime')-.65)<.04
        page.locator('#edResetClip').click()
        assert page.locator('#edClipSpeed').input_value()=='1'
        assert float(page.locator('#edIn').input_value())==0
        page.locator('#edUndo').click()
        assert page.locator('#edClipSpeed').input_value()=='2'
        page.locator('#edSize').select_option('480')
        page.locator('#edAspect').select_option('9:16')
        page.locator('#edFit').select_option('cover')
        page.locator('#edFPS').select_option('24')
        page.locator('#edRate').select_option('2000000')
        expect(page.locator('#edOutputInfo')).to_contain_text('480 × 854')
        page.locator('#edMute').check()
        # Self-contained project: preserve actual original bytes, timeline and export settings.
        page.locator('#edProjectSave').click()
        expect(page.locator('#edProjectDownload')).to_be_visible(timeout=20000)
        project=bytes(page.locator('#edProjectDownload').evaluate("async e=>[...new Uint8Array(await (await fetch(e.href)).arrayBuffer())]"))
        assert project.startswith(b'MVRP1\n')
        assert page.evaluate(dirty),'preparing a download is not confirmation'
        with page.expect_download():page.locator('#edProjectDownload').click()
        expect(page.locator('#edProjectConfirm')).to_be_visible()
        page.locator('#edProjectConfirm').click()
        assert not page.evaluate(dirty)
        expect(page.locator('#edProjectState')).to_contain_text('Projeto guardado')
        page.reload(wait_until='domcontentloaded')
        page.locator('#edOpen').evaluate('(e)=>e.click()')
        expect(page.locator('#edList option')).to_have_count(0)
        page.locator('#edProjectFile').set_input_files({'name':'test.mvrproject','mimeType':'application/octet-stream','buffer':project})
        expect(page.locator('#edList option')).to_have_count(2,timeout=20000)
        assert page.locator('#edClipSpeed').input_value()=='2'
        assert page.locator('#edClipVolume').input_value()=='35'
        assert abs(float(page.locator('#edIn').input_value())-.4)<.02
        assert page.locator('#edAspect').input_value()=='9:16'
        assert page.locator('#edMute').is_checked()
        # A corrupt original must NOT replace the loaded project.
        damaged=bytearray(project);damaged[-1]^=1
        page.locator('#edProjectFile').set_input_files({'name':'corrupt.mvrproject','mimeType':'application/octet-stream','buffer':bytes(damaged)})
        expect(page.locator('#edStatus')).to_contain_text('Integridade',timeout=20000)
        expect(page.locator('#edList option')).to_have_count(2)
        assert page.locator('#edClipSpeed').input_value()=='2'
        # Header corruption is rejected independently.
        damaged=bytearray(project);damaged[42]^=1
        page.locator('#edProjectFile').set_input_files({'name':'corrupt-header.mvrproject','mimeType':'application/octet-stream','buffer':bytes(damaged)})
        expect(page.locator('#edStatus')).to_contain_text('cabeçalho',timeout=20000)
        expect(page.locator('#edList option')).to_have_count(2)
        page.locator('#edExport').click()
        expect(page.locator('#edDownload')).to_be_visible(timeout=45000)
        assert page.locator('#edDownload').get_attribute('href').startswith('blob:')
        dims=page.evaluate("""async()=>{const v=document.createElement('video');const p=new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=no});v.src=document.getElementById('edDownload').href;await p;return [v.videoWidth,v.videoHeight]}""")
        assert dims==[480,854],dims
        # Test actual high-resolution output, all three formats and project persistence.
        for resolution,square,wide in [('1440',1440,2560),('2000',2000,3556)]:
            page.locator('#edSize').select_option(resolution)
            for aspect,expected in [('1:1',(square,square)),('9:16',(square,wide)),('16:9',(wide,square))]:
                page.locator('#edAspect').select_option(aspect)
                expect(page.locator('#edOutputInfo')).to_contain_text(f'{expected[0]} × {expected[1]}')
            page.locator('#edRate').select_option('8000000')
            before=page.locator('#edDownload').get_attribute('href')
            page.locator('#edExport').click()
            page.wait_for_function("(old)=>document.getElementById('edDownload').href!==old",arg=before,timeout=60000)
            dims=page.evaluate("""async()=>{const v=document.createElement('video');const p=new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=no});v.src=document.getElementById('edDownload').href;await p;return [v.videoWidth,v.videoHeight]}""")
            assert dims==[wide,square],dims
        page.locator('#edProjectSave').click()
        expect(page.locator('#edProjectDownload')).to_be_visible(timeout=20000)
        high=bytes(page.locator('#edProjectDownload').evaluate("async e=>[...new Uint8Array(await (await fetch(e.href)).arrayBuffer())]"))
        assert page.evaluate(dirty),'preparing a download is not confirmation'
        with page.expect_download():page.locator('#edProjectDownload').click()
        expect(page.locator('#edProjectConfirm')).to_be_visible()
        page.locator('#edProjectConfirm').click()
        assert not page.evaluate(dirty)
        expect(page.locator('#edProjectState')).to_contain_text('Projeto guardado')
        page.reload(wait_until='domcontentloaded')
        page.locator('#edOpen').evaluate('(e)=>e.click()')
        page.locator('#edProjectFile').set_input_files({'name':'high-resolution.mvrproject','mimeType':'application/octet-stream','buffer':high})
        expect(page.locator('#edList option')).to_have_count(2,timeout=20000)
        assert page.locator('#edSize').input_value()=='2000'
        expect(page.locator('#edOutputInfo')).to_contain_text('3556 × 2000')

        assert not errors,errors
        browser.close()
    server.shutdown()
    print('PASS editor timeline, duplicate, undo/redo, cursor trim, clip gain, portable project recovery, corrupt file rejection, portrait crop, actual exports at 480p/1440p/2000p, high-resolution project persistence')
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--executable',required=True);main(a.parse_args().executable)
