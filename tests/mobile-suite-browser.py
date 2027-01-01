"""Mobile UI traversal and real synthetic MVR editor/voice recordings.
No real screen, game, account or microphone audio is accessed.
"""
import argparse,base64,re
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
# Inspect interactive controls, permitting only intentional local horizontal scrollers.
LAYOUT=r"""()=>{const w=document.documentElement.clientWidth,problems=[];for(const e of document.querySelectorAll('button:not([disabled]), input:not([type=hidden]), select, textarea, a[href], summary')){if(!e.getClientRects().length||getComputedStyle(e).visibility!=='visible'||e.closest('[hidden],.mvr-wallpaper,[aria-hidden=true]'))continue;const r=e.getBoundingClientRect();if(r.width<1||r.height<1)continue;if(r.left>=-2&&r.right<=w+2)continue;let allowed=false;for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p),b=p.getBoundingClientRect();if(['auto','scroll'].includes(s.overflowX)&&b.left>=-2&&b.right<=w+2){allowed=true;break;}}if(!allowed)problems.push({id:e.id,tag:e.tagName,text:e.textContent.trim().slice(0,40),left:Math.round(r.left),right:Math.round(r.right),w});}return {width:w,scroll:document.documentElement.scrollWidth,problems:problems.slice(0,50)};}"""
def main(executable):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'recorder-preview')))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    clip=base64.b64decode(re.search(r"data=base64.b64decode\('([^']+)'\)",(ROOT/'tests/editor-browser.py').read_text()).group(1))
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        ctx=browser.new_context(viewport={'width':393,'height':873},device_scale_factor=3,is_mobile=True,has_touch=True,accept_downloads=True,permissions=['microphone'])
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        ctx.add_init_script("""Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:undefined,configurable:true});Object.defineProperty(window,'showDirectoryPicker',{value:undefined,configurable:true});Object.defineProperty(window,'documentPictureInPicture',{value:undefined,configurable:true});""")
        suite=ctx.new_page();errors=[];suite.on('pageerror',lambda e:errors.append(str(e)))
        suite.goto(origin+'/index.html',wait_until='domcontentloaded')
        suite.wait_for_selector('#hapGlobalTheme',state='attached')
        views=suite.locator('#hapNav button[data-tab],#hapNav button[data-view]').evaluate_all('(xs)=>xs.map(e=>[e.dataset.tab?"data-tab":"data-view",e.dataset.tab||e.dataset.view])')
        assert len(views)>=13,views
        layout_errors=[]
        def check(scope,name):
            data=scope.evaluate(LAYOUT)
            if data['problems'] or data['scroll']>data['width']+3:
                print('MOBILE OVERFLOW',name,data,flush=True)
                layout_errors.append((name,data))
        # Real touch navigation in the compact menu, including search aliases and no result.
        expect(suite.locator('#hapNav nav')).to_be_hidden()
        expect(suite.locator('#hapNav [data-view="mapper"]')).to_be_visible()
        expect(suite.locator('#hapNav [data-view="profile"]')).to_be_visible()
        suite.locator('#hapModuleFinder').tap()
        expect(suite.locator('#hapModuleDialog')).to_be_visible()
        check(suite,'mobile module finder')
        suite.locator('#hapModuleSearch').fill('armazém')
        expect(suite.locator('#hapModuleResults button')).to_have_count(1)
        suite.locator('#hapModuleResults button').tap()
        expect(suite.locator('#hapModuleDialog')).to_be_hidden()
        expect(suite.locator('#hapNav [data-tab="growth"]')).to_have_attribute('aria-selected','true')
        suite.locator('#hapModuleFinder').tap()
        suite.locator('#hapModuleSearch').fill('zzzz1234')
        expect(suite.locator('#hapModuleEmpty')).to_be_visible()
        suite.locator('#hapModuleClose').tap()
        print('PASS compact mobile navigation, search aliases, active route and empty results',flush=True)
        for width,height in [(393,873),(360,640),(844,390)]:
            suite.set_viewport_size({'width':width,'height':height})
            for attr,val in views:
                if val=='mapper':continue
                suite.locator(f'#hapNav button[{attr}="{val}"]').first.evaluate('(e)=>e.click()')
                suite.wait_for_timeout(180)
                check(suite,f'{width}x{height}:{val}')
                if val=='reports':
                    report=suite.locator('#hapReportFrame').element_handle().content_frame()
                    print('REPORT RECT',width,suite.locator('#hapReportFrame').bounding_box(),report.evaluate('()=>[innerWidth,document.documentElement.clientWidth,devicePixelRatio]'),flush=True)
                    check(report,f'{width}x{height}:report')
            print('PASS navigated Suite modules',width,height,flush=True)
        suite.set_viewport_size({'width':393,'height':873})
        suite.locator('#hapFooterCredits').evaluate('(e)=>e.click()');check(suite,'credits')
        rec=ctx.new_page();rec.on('pageerror',lambda e:errors.append(str(e)))
        rec.goto(origin+'/recorder.html',wait_until='domcontentloaded')
        expect(rec.locator('#mvrScreenUnavailable')).to_be_visible()
        expect(rec.locator('#choose')).to_be_disabled()
        expect(rec.locator('#directFolder')).to_be_disabled()
        expect(rec.locator('#floating')).to_be_disabled()
        expect(rec.locator('#mvrMobileImport')).to_be_enabled()
        rec.locator('#viewComplete').tap()
        for width,height in [(393,873),(360,640),(844,390)]:
            rec.set_viewport_size({'width':width,'height':height})
            for tab in rec.locator('.settings-tabs button').all():
                tab.evaluate('(e)=>e.click()')
                check(rec,f'{width}x{height}:MVR:{tab.get_attribute("id")}')
        rec.set_viewport_size({'width':393,'height':873})
        rec.locator('#mvrMobileImport').tap()
        expect(rec.locator('#mvrEditor')).to_be_visible()
        expect(rec.locator('#edMobileTools')).to_be_visible()
        rec.locator('#edFiles').set_input_files({'name':'test.webm','mimeType':'video/webm','buffer':clip})
        expect(rec.locator('#edList option')).to_have_count(1)
        rec.locator('#edFxPanel summary').tap()
        rec.locator('#edFxRotation').select_option('90')
        expect(rec.locator('#edFxCanvas')).to_be_visible()
        check(rec,'MVR mobile effects controls')
        rec.locator('#edFxReset').tap()
        rec.locator('#edFxShow').uncheck()
        rec.locator('#edFxPanel summary').tap()
        rec.locator('#edMobileLight').tap()
        assert rec.locator('#edSize').input_value()=='480'
        assert rec.locator('#edFPS').input_value()=='24'
        rec.locator('#edAspect').select_option('9:16')
        rec.locator('#edMute').check()
        rec.locator('#edIn').fill('0.2');rec.locator('#edOut').fill('1.2');rec.locator('#edTrim').tap()
        rec.locator('#edUndo').tap()
        assert float(rec.locator('#edIn').input_value())==0
        rec.locator('#edExport').tap()
        expect(rec.locator('#edDownload')).to_be_visible(timeout=45000)
        dims=rec.evaluate("""async()=>{const v=document.createElement('video');const p=new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=no});v.src=document.getElementById('edDownload').href;await p;return [v.videoWidth,v.videoHeight]}""")
        assert dims==[480,854],dims
        rec.locator('#edProjectSave').tap()
        expect(rec.locator('#edProjectDownload')).to_be_visible(timeout=20000)
        expect(rec.locator('#edRecoveryOn')).not_to_be_checked()
        assert rec.locator('#edStudioPreviewPane').bounding_box()['y']<rec.locator('#edStudioWorkPane').bounding_box()['y']
        check(rec,'MVR editor result')
        rec.locator('#edClose').tap()
        rec.locator('#mvrMobileAudio').tap()
        assert rec.locator('#mode').input_value()=='audio'
        expect(rec.locator('#choose')).to_be_enabled()
        # Real mocked microphone from Chromium, not the user's microphone.
        rec.locator('#autoBackup').evaluate("e=>{e.checked=false;e.dispatchEvent(new Event('change',{bubbles:true}))}")
        rec.locator('#choose').tap()
        expect(rec.locator('#state')).to_have_attribute('data-state','ready',timeout=30000)
        rec.locator('#start').tap()
        expect(rec.locator('#state')).to_have_attribute('data-state','recording',timeout=30000)
        rec.wait_for_timeout(1200)
        check(rec,'MVR recording controls')
        rec.locator('#stop').tap()
        expect(rec.locator('#state')).to_have_attribute('data-state','idle',timeout=30000)
        expect(rec.locator('#download')).to_be_visible(timeout=30000)
        print('PASS unavailable screen/panel/folder, local import/trim/undo, real portrait export and project backup, synthetic microphone capture',flush=True)
        rec2=ctx.new_page();rec2.on('pageerror',lambda e:errors.append(str(e)))
        rec2.add_init_script("Object.defineProperty(HTMLCanvasElement.prototype,'captureStream',{value:undefined,configurable:true});")
        rec2.goto(origin+'/recorder.html',wait_until='domcontentloaded')
        rec2.locator('#mvrMobileImport').tap()
        expect(rec2.locator('#edNoExport')).to_be_visible()
        rec2.locator('#edFiles').set_input_files({'name':'test.webm','mimeType':'video/webm','buffer':clip})
        expect(rec2.locator('#edList option')).to_have_count(1)
        expect(rec2.locator('#edExport')).to_be_disabled()
        rec2.locator('#edProjectSave').tap();expect(rec2.locator('#edProjectDownload')).to_be_visible(timeout=20000)
        assert not errors,errors
        assert not layout_errors,layout_errors
        print('PASS unavailable video encoder retains editing and portable project',flush=True)
        ctx.close();browser.close()
    server.shutdown()
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--executable',required=True);main(a.parse_args().executable)
