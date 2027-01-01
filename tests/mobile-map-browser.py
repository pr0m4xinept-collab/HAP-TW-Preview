#!/usr/bin/env python3
"""Real Chromium mobile emulation; fixture only, no access to live accounts."""
import argparse, json
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--executable',required=True);args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'recorder-preview')))
Thread(target=server.serve_forever,daemon=True).start()
site=f'http://127.0.0.1:{server.server_port}/'
prefix='hap-tribos-mapper-v1:pt119.tribalwars.com.pt:100'
desktop={'hap.mapper.window.v2:pt119.tribalwars.com.pt:100':json.dumps({'x':100,'y':100,'w':580,'h':320}),prefix+':dual-map-v1':json.dumps({'mode':'split','ratio':.43,'span':120}),prefix+':a86-viewport':json.dumps({'w':.4,'h':.4,'reference':'010|020'})}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
    ctx=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith((site,'blob:','data:','about:')) else r.abort())
    page=ctx.new_page()
    page.goto(site,wait_until='domcontentloaded')
    page.evaluate(r"""async seed=>{for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v);
    const host='pt119.tribalwars.com.pt',time=Date.now()-10000,raw={ally:'10,TestOwn,OWN,1,1,100,100,1\n20,TestOther,OTHER,1,1,200,200,2\n',player:'100,TestPlayer,10,1,100,1\n200,OtherPlayer,20,1,200,2\n',village:'1,TestVillage,10,20,100,100,0\n2,OtherVillage,11,21,200,200,0\n3,Barbarian,12,22,0,50,0\n'};
    await new Promise((ok,no)=>{const r=indexedDB.open('hap-tribos-mapper-v1',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('worlds'))r.result.createObjectStore('worlds')};r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction('worlds','readwrite');t.objectStore('worlds').put({raw,time,world:host,source:'manual'},host);t.oncomplete=()=>{d.close();ok(true)};t.onerror=()=>no(t.error)}})}""",desktop)
    page.locator('[data-view="mapper"]').first.evaluate('(e)=>e.click()')
    page.locator('#hapMapStart').evaluate('(e)=>e.open=true')
    page.locator('#hapMapHost').fill('pt119.tribalwars.com.pt');page.locator('#hapMapPlayer').fill('100')
    page.locator('#hapMapOrigin').fill('010|020');page.locator('#hapMapOpen').click()
    page.wait_for_function("()=>document.querySelector('#hapMapFrame')?.contentWindow?.HAP_MAP_STARTUP?.state().count === 3",timeout=30000)
    frame=page.frame_locator('#hapMapFrame')
    canvas=frame.locator('[data-id="canvas"]')
    def check(width,height,min_canvas):
        page.wait_for_timeout(650)
        outer=page.locator('#hapMapper').bounding_box();box=canvas.bounding_box()
        print('mobile rects',width,height,outer,box,page.locator('#hapMapFrame').bounding_box(),frame.locator('#hap-map-panel').bounding_box(),flush=True)
        assert outer and abs(outer['x'])<3 and abs(outer['y'])<3 and abs(outer['width']-width)<3 and abs(outer['height']-height)<3,outer
        assert box and box['width']>=width*.8 and box['height']>=min_canvas,box
        assert box['x']>=-2 and box['y']>=-2 and box['x']+box['width']<=width+2 and box['y']+box['height']<=height+2,box
        assert frame.locator('#hap88Layout').input_value()=='single'
        return box
    box=check(390,844,340)
    assert frame.locator('#hapMobileControls').is_visible()
    frame.locator('#hapMobileControls').tap()
    assert frame.locator('#hap88Quick').is_visible()
    frame.locator('#hapMobileControls').tap()
    assert not frame.locator('#hap88Quick').is_visible()
    frame.locator('#hapMobileControls').tap()
    frame.locator('#hap88Layout').select_option('float');assert frame.locator('#hap88Layout').input_value()=='float'
    frame.locator('#hap88Layout').select_option('single')
    frame.locator('#hapMobileControls').tap()
    box=check(390,844,340)
    def camera():
        return page.evaluate("(k)=>{document.querySelector('#hapMapFrame').contentWindow.HAP_MAP_STARTUP.saveView();return JSON.parse(localStorage.getItem(k))}",prefix+':camera-v1')
    before=camera();assert before
    cdp=ctx.new_cdp_session(page)
    x=box['x']+box['width']/2;y=box['y']+box['height']/2
    def touch(kind,points):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':a,'y':b,'id':i} for i,a,b in points]})
        page.wait_for_timeout(100)
    # A long press at the known reference village opens its contextual menu.
    frame.locator('#hapMobileHome').tap()
    page.wait_for_timeout(350)
    box=canvas.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    touch('touchStart',[(1,x,y)])
    page.wait_for_timeout(650)
    touch('touchEnd',[])
    assert frame.locator('.hm-a31menu').is_visible()
    assert 'TestVillage' in frame.locator('.hm-a31menu').inner_text()
    frame.locator('.hm-a31menu button').first.tap()
    frame.locator('.hm-a31selection button').last.tap()
    box=canvas.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    before=camera()
    touch('touchStart',[(1,x-40,y),(2,x+40,y)])
    touch('touchMove',[(1,x-80,y),(2,x+80,y)])
    touch('touchEnd',[])
    after=camera()
    assert after['span']<before['span']*.8,(before,after)
    touch('touchStart',[(1,x,y)])
    touch('touchMove',[(1,x-45,y-40)])
    touch('touchEnd',[])
    pan=camera()
    assert pan['x']>after['x'] and pan['y']>after['y'],(after,pan)
    assert page.evaluate('(seed)=>Object.entries(seed).every(([k,v])=>localStorage.getItem(k)===v)',desktop),'desktop layout overwritten'
    page.set_viewport_size({'width':360,'height':640});check(360,640,240)
    page.set_viewport_size({'width':844,'height':390});check(844,390,145)
    # Primary actions and drawers are accessible without scrolling the whole page.
    frame.locator('#hapMobileVillages').tap()
    assert frame.locator('.hm-a83pick').is_visible()
    frame.locator('#hapMobileVillages').tap()
    frame.locator('#hapMobileTribes').tap()
    assert frame.locator('.hm-a82left').is_visible()
    frame.locator('.hm-a82left .hm-a82drawerhead button').tap()
    frame.locator('#hapMobileDraw').tap()
    assert frame.locator('#tools').is_visible()
    # Close drawing without mutating saved plans.
    frame.locator('#hapMobileDraw').tap()
    print('PASS mobile map: portrait 390x844 and 360x640, landscape 844x390; touch pinch/pan; minimap selection, compact tools and independent desktop preferences')
    ctx.close();browser.close()
server.shutdown()
