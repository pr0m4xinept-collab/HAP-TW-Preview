"""Actual browser navigation & UI, no game access or real screen/microphone recording."""
import argparse, shutil
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
def main(executable):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'recorder-preview')))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        context=browser.new_context()
        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        page=context.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(origin+'/index.html',wait_until='domcontentloaded',timeout=60000)
        page.wait_for_selector('#hap95RecLaunch',state='attached',timeout=30000)
        assert page.locator('#hap95RecPanel').count()==0
        assert 'RC14 MVR i18n Candidate' in page.title()
        page.evaluate("localStorage.setItem('hap-mvr-integration-test','preserved')")
        with context.expect_page(timeout=15000) as opened:
            page.locator('#hap95RecLaunch').click()
        rec=opened.value;rec.on('pageerror',lambda e:errors.append(str(e)))
        rec.wait_for_load_state('domcontentloaded')
        assert rec.url==origin+'/recorder.html'
        assert 'V3.35' in rec.title()
        expect(rec.locator('#captureType')).to_be_attached()
        assert rec.locator('#captureType option').evaluate_all('(xs)=>xs.map(x=>x.value)')==['monitor','window','browser']
        assert rec.evaluate('window.opener === null')
        assert rec.locator('#source').count()==1
        assert rec.locator('#gifStudioOpen').count()==1
        rec.locator('#viewComplete').click()
        # Real Suite preference, same recorder tab, no capture or reload.
        assert rec.locator('#choose').inner_text()=='Selecionar fonte'
        page.evaluate("document.getElementById('h35Auto').checked=false;const s=document.getElementById('h27Language');s.value='en';s.dispatchEvent(new Event('change',{bubbles:true}))")
        expect(rec.locator('#choose')).to_have_text('Select source',timeout=15000)
        expect(rec.locator('#captureType option[value=monitor]')).to_have_text('Entire screen · switch between apps')
        assert rec.locator('#captureType').input_value()=='monitor'
        rec.locator('#recordingLabel').fill('Selecionar fonte')
        page.evaluate("const s=document.getElementById('h27Language');s.value='pt-PT';s.dispatchEvent(new Event('change',{bubbles:true}))")
        expect(rec.locator('#choose')).to_have_text('Selecionar fonte',timeout=15000)
        assert rec.locator('#recordingLabel').input_value()=='Selecionar fonte'
        assert rec.locator('#captureType').input_value()=='monitor'
        assert rec.evaluate('document.documentElement.lang')=='pt-PT'
        assert page.evaluate("localStorage.getItem('hap-mvr-integration-test')")=='preserved'
        assert page.url==origin+'/index.html'
        assert not errors,errors
        rec.close();context.close();browser.close()
    server.shutdown()
    print('PASS MVR dedicated tab on Chromium, independent map state and recorder UI (no physical capture)')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--executable',default=shutil.which('chromium') or shutil.which('google-chrome'));main(p.parse_args().executable)
