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
        assert 'RC14 FIX17 MVR Unified Preview' in page.title()
        expect(page.locator('#hapNav nav')).to_be_visible()
        page.locator('#hapModuleFinder').click()
        expect(page.locator('#hapModuleDialog')).to_be_visible()
        page.locator('#hapModuleSearch').fill('snipe')
        expect(page.locator('#hapModuleResults button')).to_have_count(1)
        page.locator('#hapModuleSearch').press('Enter')
        expect(page.locator('#hapModuleDialog')).to_be_hidden()
        expect(page.locator('#hapNav [data-tab="ops"]')).to_have_attribute('aria-selected','true')
        page.locator('#hapModuleFinder').click();page.keyboard.press('Escape')
        expect(page.locator('#hapModuleDialog')).to_be_hidden()
        page.locator('#hapNav [data-view="home"]').evaluate('(e)=>e.click()')
        page.evaluate("localStorage.setItem('hap-mvr-integration-test','preserved')")
        with context.expect_page(timeout=15000) as opened:
            page.locator('#hap95RecLaunch').click()
        rec=opened.value;rec.on('pageerror',lambda e:errors.append(str(e)))
        rec.wait_for_url(origin+'/recorder.html?v=RC14-Unified-FIX17',wait_until='domcontentloaded',timeout=30000)
        assert rec.url==origin+'/recorder.html?v=RC14-Unified-FIX17'
        assert 'V3.35' in rec.title()
        expect(rec.locator('#captureType')).to_be_attached()
        assert rec.locator('#captureType option').evaluate_all('(xs)=>xs.map(x=>x.value)')==['monitor','window','browser']
        assert rec.evaluate('window.opener !== null && window.opener.location.origin === location.origin')
        assert rec.locator('#source').count()==1
        assert rec.locator('#gifStudioOpen').count()==1
        rec.locator('#viewComplete').click()
        # Shared shell and all 13 theme values; preferences do not change capture options.
        assert page.locator('#hap-suite-shell').count()==1
        assert rec.locator('#hap-suite-shell').count()==1
        expect(page.locator('#hapShellSuite')).to_be_hidden()
        assert rec.locator('#hapShellMvr').count()==0
        assert page.locator('.hap-shell-monogram').evaluate('(e)=>e.complete && e.naturalWidth>0')
        assert rec.locator('.hap-shell-monogram').get_attribute('src')==page.locator('.hap-shell-monogram').get_attribute('src')
        expect(page.locator('#hapFooterCredits')).to_be_visible()
        expect(rec.locator('#hapMvrCredits')).to_be_visible()
        assert rec.locator('#hapMvrCredits').get_attribute('href')==origin+'/?v=RC14-Unified-FIX17#hap-credits'
        # Repeated module navigation must retain both page instances and unsaved editor inputs.
        rec.locator('#recordingLabel').fill('unsaved recorder input')
        page.evaluate("window.__pairTest = 'Suite retained'")
        rec.evaluate("window.__pairTest = 'Recorder retained'")
        for _ in range(10):
            rec.locator('#hapShellSuite').click()
            page.locator('#hap95RecLaunch').click()
            assert len(context.pages)==2
        assert rec.locator('#recordingLabel').input_value()=='unsaved recorder input'
        assert rec.evaluate('window.__pairTest')=='Recorder retained'
        assert page.evaluate('window.__pairTest')=='Suite retained'
        rec.locator('#hapMvrCredits').click()
        expect(page.locator('#hapCredits')).to_be_visible(timeout=20000)
        assert len(context.pages)==2
        rec.locator('#hapShellAppearance').click()
        expect(page.locator('#hapGlobalTheme')).to_be_visible()
        assert len(context.pages)==2
        page.locator('#hapShellSuite').click()
        assert page.locator('#hapGlobalTheme option').count()==13
        assert not rec.locator('#mvrTheme').is_visible()
        assert rec.locator('#hapShellAppearance').get_attribute('target')=='hap-suite:/'
        assert rec.locator('#hapShellSuite').get_attribute('target')=='hap-suite:/'
        assert rec.locator('#hapShellSuite').get_attribute('href')==origin+'/?v=RC14-Unified-FIX17'
        assert rec.locator('#hapShellAppearance').get_attribute('href')==origin+'/?v=RC14-Unified-FIX17#hap-appearance'
        assert page.locator('#hap-suite-shell #hap95RecLaunch').count()==1
        assert rec.url==origin+'/recorder.html?v=RC14-Unified-FIX17'
        page.locator('#hapShellAppearance').click()
        expect(page.locator('#hapGlobalTheme')).to_be_visible()
        expect(page.locator('#hapShellAppearance')).to_be_hidden()
        expect(page.locator('#hapShellSuite')).to_be_visible()
        page.locator('#hapShellSuite').click()
        expect(page.locator('#hapShellSuite')).to_be_hidden()
        expect(page.locator('#hapShellAppearance')).to_be_visible()
        page.locator('#hapShellAppearance').click()
        assert page.evaluate('document.documentElement.dataset.hapTheme')=='tw-classic'
        assert rec.evaluate('document.documentElement.dataset.hapTheme')=='tw-classic'
        for theme in page.locator('#hapGlobalTheme option').evaluate_all('(xs)=>xs.map(x=>x.value)')+['tw-classic']:
            page.locator('#hapGlobalTheme').select_option(theme)
            expect(page.locator('html')).to_have_attribute('data-hap-theme',theme)
            expect(rec.locator('html')).to_have_attribute('data-hap-theme',theme,timeout=10000)
            assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--hap-accent')")==rec.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--hap-accent')")
            assert rec.locator('#captureType').input_value()=='monitor'
            for tab,sel in [(page,'#hapFooterCredits'),(rec,'#hapMvrCredits'),(page,'#hap95RecLaunch'),(rec,'#hapShellSuite')]:
                contrast=tab.locator(sel).evaluate('''(e)=>{const s=getComputedStyle(e),lum=c=>{const a=c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return a[0]*.2126+a[1]*.7152+a[2]*.0722},a=lum(s.color),b=lum(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}''')
                assert contrast>=4.5,(theme,sel,contrast)
        page.locator('#hapGlobalFX').select_option('soft')
        expect(rec.locator('html')).to_have_attribute('data-hap-fx','soft')
        page.locator('#hapGlobalMotion').uncheck()
        expect(rec.locator('html')).to_have_attribute('data-hap-motion','off')
        page.locator('#hapGlobalTheme').select_option('living-carbon')
        expect(rec.locator('html')).to_have_attribute('data-hap-theme','living-carbon')
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('html')).to_have_attribute('data-hap-theme','living-carbon')
        if page.locator('#hapShellAppearance').is_visible(): page.locator('#hapShellAppearance').click()
        page.locator('#hapGlobalTheme').select_option('tw-classic')
        expect(rec.locator('html')).to_have_attribute('data-hap-theme','tw-classic')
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
        for tab in [page,rec]:
            tab.set_viewport_size({'width':390,'height':844})
            shell=tab.locator('#hap-suite-shell')
            expect(shell).to_be_visible()
            assert shell.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2'), 'shared mobile shell overflow'
        assert not errors,errors
        rec.close();context.close();browser.close()
    server.shutdown()
    print('PASS MVR dedicated tab on Chromium, independent map state and recorder UI (no physical capture)')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--executable',default=shutil.which('chromium') or shutil.which('google-chrome'));main(p.parse_args().executable)
