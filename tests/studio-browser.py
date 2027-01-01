"""Browser tests for professional workspace and real IndexedDB recovery (synthetic clips only)."""
import argparse,base64,re
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
# Inspect the actual stored portable header, not just the UI's status.
READ_DRAFT=r"""async()=>{const req=indexedDB.open('hap-mvr-recovery-v1:/',1);const db=await new Promise((ok,no)=>{req.onsuccess=()=>ok(req.result);req.onerror=no});try{const tx=db.transaction('drafts','readonly'),r=tx.objectStore('drafts').get('current');const item=await new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=no});if(!item)return null;const length=new DataView(await item.blob.slice(6,10).arrayBuffer()).getUint32(0,false);return JSON.parse(await item.blob.slice(42,42+length).text());}finally{db.close();}}"""
def main(executable):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'recorder-preview')))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    data=base64.b64decode(re.search(r"data=base64.b64decode\('([^']+)'\)",(ROOT/'tests/editor-browser.py').read_text()).group(1))
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        context=browser.new_context(viewport={'width':1366,'height':900})
        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        errors=[]
        def open_rec():
            p=context.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(origin+'/recorder.html',wait_until='domcontentloaded');p.locator('#edOpen').evaluate('(e)=>e.click()')
            expect(p.locator('#mvrEditor')).to_be_visible();return p
        p=open_rec()
        assert p.locator('#edStudioPreviewPane').bounding_box()['x']<p.locator('#edStudioWorkPane').bounding_box()['x']
        p.locator('#edFiles').set_input_files({'name':'synthetic-blue.webm','mimeType':'video/webm','buffer':data})
        expect(p.locator('#edList option')).to_have_count(1,timeout=20000)
        expect(p.locator('#edStudioClipName')).to_contain_text('synthetic-blue.webm')
        p.locator('#edDuplicate').click();expect(p.locator('#edTimeline button')).to_have_count(2)
        p.locator('#edTimelineScale').select_option('4');assert p.locator('#edTimeline button').first.bounding_box()['width']>=250
        p.locator('#edTimelineScale').select_option('1')
        p.locator('[data-ed-go=edFxPanel]').click()
        p.locator('#edLook').select_option('mono')
        assert p.locator('#edFxSaturation').input_value()=='0'
        p.locator('#edLookAll').click()
        p.locator('#edTimeline button').first.click();assert p.locator('#edFxSaturation').input_value()=='0'
        p.locator('#edFxRotation').select_option('90');p.locator('#edCopyImage').click()
        p.locator('#edTimeline button').nth(1).click()
        p.locator('#edFxTitle').fill('Protected title');p.locator('#edFxTitle').dispatch_event('change')
        p.locator('#edPasteImage').click()
        assert p.locator('#edFxRotation').input_value()=='90' and p.locator('#edFxTitle').input_value()=='Protected title'
        p.locator('#edUndo').click();assert p.locator('#edFxRotation').input_value()=='0'
        p.locator('#edRedo').click();assert p.locator('#edFxRotation').input_value()=='90'
        p.locator('#edClipVolume').evaluate("(e)=>{e.value=35;e.dispatchEvent(new Event('change',{bubbles:true}))}")
        p.locator('#edVolumeAll').click()
        p.locator('#edTimeline button').first.click();assert p.locator('#edClipVolume').input_value()=='35'
        p.wait_for_function("document.querySelector('#edPreview').readyState>=2")
        p.locator('#edPreview').evaluate('e=>e.currentTime=.5');p.wait_for_function("!document.querySelector('#edPreview').seeking")
        p.locator('#edStepForward').click();p.wait_for_function("document.querySelector('#edPreview').currentTime>.51")
        p.locator('#edStepBack').click();p.wait_for_function("Math.abs(document.querySelector('#edPreview').currentTime-.5)<.02")
        # No local media persisted without explicit opt-in.
        assert p.evaluate(READ_DRAFT) is None
        p.locator('#edRecoveryOn').click();expect(p.locator('#edRecoveryOn')).to_be_checked(timeout=15000)
        expect(p.locator('#edRecoveryStatus')).to_contain_text('Rascunho local guardado',timeout=20000)
        first=p.evaluate(READ_DRAFT);assert first['clips'][1]['title']=='Protected title' and first['clips'][0]['volume']==.35
        # Simulate closing the editor/browser page, keeping the browser's real IndexedDB.
        p.close(run_before_unload=False)
        q=open_rec();expect(q.locator('#edRecoveryRestore')).to_be_enabled(timeout=15000)
        expect(q.locator('#edRecoveryOn')).not_to_be_checked()
        q.locator('#edRecoveryRestore').click();expect(q.locator('#edList option')).to_have_count(2,timeout=20000)
        q.locator('#edTimeline button').nth(1).click();q.locator('[data-ed-go=edFxPanel]').click()
        assert q.locator('#edFxTitle').input_value()=='Protected title' and q.locator('#edFxRotation').input_value()=='90'
        # Real concurrent tab writes can't silently overwrite another tab's newer draft.
        q.once('dialog',lambda d:d.accept());q.locator('#edRecoveryOn').click()
        expect(q.locator('#edRecoveryStatus')).to_contain_text('Rascunho local guardado',timeout=20000)
        r=open_rec();expect(r.locator('#edRecoveryRestore')).to_be_enabled();r.locator('#edRecoveryRestore').click();expect(r.locator('#edList option')).to_have_count(2,timeout=20000)
        r.once('dialog',lambda d:d.accept());r.locator('#edRecoveryOn').click()
        expect(r.locator('#edRecoveryStatus')).to_contain_text('Rascunho local guardado',timeout=20000)
        q.bring_to_front();q.locator('#edRecoveryNow').click()
        expect(q.locator('#edRecoveryStatus')).to_contain_text('Outro separador',timeout=20000)
        expect(q.locator('#edRecoveryOn')).not_to_be_checked()
        assert q.evaluate(READ_DRAFT)['clips'][1]['title']=='Protected title'
        # User-directed deletion, without touching open clips.
        q.once('dialog',lambda d:d.accept());q.locator('#edRecoveryDelete').click()
        expect(q.locator('#edRecoveryStatus')).to_contain_text('Rascunho local apagado',timeout=10000)
        assert q.evaluate(READ_DRAFT) is None
        expect(q.locator('#edList option')).to_have_count(2)
        assert not errors,errors
        print('PASS Studio split workspace, timeline zoom, reversible color/volume batch edits, copy/paste, frame interval stepping, opt-in verified local draft, reload recovery, simultaneous-tab conflict protection and explicit draft deletion',flush=True)
        context.close();browser.close()
    server.shutdown()
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--executable',required=True);main(a.parse_args().executable)
