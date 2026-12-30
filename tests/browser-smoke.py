#!/usr/bin/env python3
"""Read-only network, disposable browser context; no game login/actions. Run with an installed Chromium + playwright."""
import argparse, json, os, shutil, tempfile, time
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from urllib.parse import quote
from playwright.sync_api import sync_playwright

def run(path, executable):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(path.parent)))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'; url=origin+'/'+quote(path.name)
    source=path.read_text(encoding='utf-8')
    errors=[]
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        context=browser.new_context(viewport={'width':1366,'height':900},accept_downloads=True)
        context.route('**/*',lambda r: r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        page=context.new_page();page.on('pageerror',lambda err:errors.append(str(err)));page.on('dialog',lambda dialog:dialog.accept('Teste HAP — plano') if dialog.type=='prompt' else dialog.accept())
        try:
            page.goto(url,wait_until='domcontentloaded',timeout=60000)
            page.wait_for_selector('#bcalc',state='attached',timeout=30000)
            assert 'HAP' in page.title() or 'TW' in page.title(), page.title()
            assert page.locator('#speed').count()==1
            print('PASS application loads / calculator controls present')
            # Full browser check applies when the new candidate is actually in index.html.
            if 'function rc8NearestIndex(' not in source:
                print('LEGACY: RC8 map and backup smoke checks not applicable to this published application')
                assert not errors,errors
                return
            if 'function rc9Precision(' in source:
                assert page.locator('#hapRC9Clock').count()==1
                assert page.locator('#hapRC9Official').count()==1
                # Fake XML only in this isolated test, never in the app's normal data pipeline.
                result=page.evaluate("""()=>{const x=rc9OfficialTable('units','<config><spear><speed>18.000</speed><attack>10</attack></spear></config>');let bad=0;for(const xml of ['<foo/>','<!DOCTYPE x><config/>','<config><spear><speed>abc</speed></spear></config>','<config><spear><speed>1</speed><speed>2</speed></spear></config>']){try{rc9OfficialTable('units',xml)}catch(e){bad++}}return [x.rows[0].data.speed,x.rows[0].data.carry??null,bad]}""")
                assert result==['18.000',None,4],result
                page.locator('#rc9ManualClock').evaluate("(el)=>{el.value='2030-01-02 12:00:00';el.dispatchEvent(new Event('input',{bubbles:true}))}")
                page.locator('#rc9ManualSample').evaluate('(el)=>el.click()')
                assert not page.locator('#rc9ApplyClock').is_disabled()
                page.locator('#rc9ApplyClock').evaluate('(el)=>el.click()')
                assert page.locator('#opNow').input_value().startswith('02/01/2030 12:00:0')
                page.locator('#rc9ClearClock').evaluate('(el)=>el.click()')
                assert page.locator('#opNow').input_value()==''
                print('PASS RC9 actual browser DOM, manual game-clock calibration and raw official XML parser')
            if 'function rc10BuildModel(' in source:
                # These are deliberately synthetic, isolated network fixtures, NOT live server claims.
                host="ptc1.tribalwars.com.pt"
                units='<config>'+''.join(f'<{k}><speed>{v}</speed></{k}>' for k,v in {'spear':'7.2','sword':'8.8','spy':'3.6','light':'4','ram':'12','snob':'14'}.items())+'</config>'
                buildings='<config>'+''.join(f'<{k}><max_level>{v}</max_level></{k}>' for k,v in {'main':30,'farm':30,'storage':30,'wood':30,'stone':30,'iron':30,'snob':3}.items())+'</config>'
                def response(xml):
                    return lambda route: route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/xml'},body=xml)
                page.route('https://'+host+'/interface.php?func=get_unit_info',response(units))
                page.route('https://'+host+'/interface.php?func=get_building_info',response(buildings))
                result=page.evaluate("""async()=>{const p=wpParse('<config><speed>5</speed><unit_speed>0.5</unit_speed><game><archer>0</archer><knight>0</knight></game><snob><gold>0</gold></snob></config>','ptc1.tribalwars.com.pt','synthetic browser fixture');wpApply(p,false,wpDefaults(p));const ok=await rc10SyncWorld();$('b-snob').value='2';const snapshot=[ok,rc10Limit('snob'),rc10Rate('spear').source,rc10TravelSeconds([0,0],[3,4],'spear',5,.5),$('b-snob').value];wpApply(null,false,wpDefaults(null));snapshot.push(rc10Limit('snob'),$('b-snob').value);$('b-snob').value='0';all();return snapshot}""")
                assert result==[True,3,'official',2160,'2',1,'2'],result
                print('PASS RC10 browser synchronization with synthetic XML, official-speed interpretation, and no truncation on world change')
            seed=page.evaluate("""async()=>{const host='pt119.tribalwars.com.pt',time=Date.now()-10000,raw={ally:'10,TestOwn,OWN,1,1,100,100,1\\n20,TestOther,OTHER,1,1,200,200,2\\n',player:'100,TestPlayer,10,1,100,1\\n200,OtherPlayer,20,1,200,2\\n',village:'1,TestVillage,10,20,100,100,0\\n2,OtherVillage,11,21,200,200,0\\n3,Barbarian,12,22,0,50,0\\n'};localStorage.setItem('hap-ci-check','original');return await new Promise((ok,no)=>{const r=indexedDB.open('hap-tribos-mapper-v1',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('worlds'))r.result.createObjectStore('worlds')};r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction('worlds','readwrite');t.objectStore('worlds').put({raw,time,world:host,source:'manual'},host);t.oncomplete=()=>{d.close();ok(true)};t.onerror=()=>no(t.error)}})}""")
            assert seed
            if 'function hapDropRelation(' in source:
                page.evaluate("""()=>localStorage.setItem('hap-tribos-mapper-v1:pt119.tribalwars.com.pt:100:watch',JSON.stringify({version:1,tribes:{20:{tag:'OTHER',relation:'watch',note:'Keep note',samples:[]}}}))""")
            page.locator('[data-view="mapper"]').first.click()
            page.locator('#hapMapStart').evaluate('(el)=>el.open=true')
            page.locator('#hapMapHost').fill('pt119.tribalwars.com.pt');page.locator('#hapMapPlayer').fill('100')
            page.locator('#hapMapOrigin').fill('010|020');page.locator('#hapMapOpen').click()
            page.wait_for_function("()=>document.querySelector('#hapMapFrame')?.contentWindow?.HAP_MAP_STARTUP?.state().count === 3",timeout=30000)
            frame=page.frame_locator('#hapMapFrame')
            if 'hapProfilesRead' in source:
                page.evaluate("""()=>localStorage.setItem('hap-tribos-mapper-v1:pt119.tribalwars.com.pt:0',JSON.stringify({selected:[10,20],colors:{10:'#ffaa00'}}))""")
                page.locator('#hapProfiles').evaluate('(button)=>button.click()')
                box=page.locator('dialog[open]').filter(has_text='Perfis guardados')
                assert 'Perfil sem ID (0)' in box.inner_text()
                assert '2 tribos' in box.inner_text()
                box.get_by_text('Fechar',exact=True).click()
                assert page.evaluate("JSON.parse(localStorage.getItem('hap-tribos-mapper-v1:pt119.tribalwars.com.pt:0')).selected.length===2")
                print('PASS saved profile discovery is read-only')
            if 'hapFreshMap' in source:
                assert page.locator('#hapFreshMap').count()==1
                context.set_offline(True)
                try:
                    page.locator('#hapFreshMap').evaluate('(button)=>button.click()')
                    box=frame.locator('dialog[open]').filter(has_text='Atualizar mapa')
                    box.get_by_text('Sem internet.',exact=False).first.wait_for(timeout=10000)
                    assert page.evaluate("document.querySelector('#hapMapFrame').contentWindow.HAP_MAP_STARTUP.state().count")==3
                    box.get_by_text('Fechar',exact=True).click()
                finally:
                    context.set_offline(False)
                print('PASS FIX2 offline refresh preserves villages')
            if 'function rc13Path(' in source:
                frame.locator('#hapRC12Draw').click()
                frame.locator('#tools').wait_for(state='visible')
                can=frame.locator('[data-id="canvas"]').bounding_box()
                assert can and can['width']>180 and can['height']>120,can
                x=can['x']+can['width']*.32;y=can['y']+can['height']*.43
                def tool(name): frame.locator('#tools button[data-mode="'+name+'"]').click()
                def stroke(name, points):
                    tool(name)
                    page.mouse.move(*points[0]);page.mouse.down()
                    for point in points[1:]:page.mouse.move(*point,steps=6)
                    page.mouse.up()
                def records():
                    return page.evaluate("""()=>{const k=Object.keys(localStorage).find(x=>x.endsWith(':strategic-command-v202'));if(!k)return [];const v=JSON.parse(localStorage[k]);return v.plans[v.active]}""")
                stroke('smooth',[(x,y),(x+18,y+12),(x+35,y-5),(x+55,y+12)])
                stroke('territory',[(x,y+40),(x+45,y+45),(x+50,y+75),(x+2,y+78),(x,y+40)])
                stroke('curve',[(x-25,y-22),(x,y-32),(x+25,y-20),(x+58,y-25)])
                tool('balloon');page.mouse.click(x+8,y+18)
                assert [o.get('style') for o in records()]==['smooth','territory','curve','balloon'],records()
                assert frame.locator('#layer > g').count()==4
                assert frame.locator('#layer path').count()>=3
                assert frame.locator('#layer tspan').first.text_content()=='Teste HAP — plano'
                first=frame.locator('#layer > g').first.locator('path')
                old=float(first.get_attribute('stroke-width'))
                tool('nav');page.mouse.move(x,y);page.mouse.wheel(0,-250)
                page.wait_for_timeout(500)
                new=float(first.get_attribute('stroke-width'));assert new>old,(old,new)
                assert len(records())==4
                frame.locator('#objects button').last.evaluate('(el)=>el.click()')
                frame.locator('#editText').fill('Plano editado')
                frame.locator('#applyEdit').click()
                assert records()[-1]['text']=='Plano editado'
                frame.locator('#duplicate').click();assert len(records())==5
                frame.locator('#undo').click();assert len(records())==4
                frame.locator('#redo').click();assert len(records())==5
                frame.locator('#undo').click();assert len(records())==4
                frame.locator('#hapRC12Draw').click()
                print('PASS RC13 actual browser canvas drawing, curves, territory, text balloon, zoom, edit, duplicate, undo/redo and stored plan')
            frame.locator('[data-id="top"]').evaluate('(el)=>el.click()')
            page.wait_for_function("()=>document.querySelector('#hapMapFrame').contentDocument.body.innerText.includes('OWN')",timeout=15000)
            print('PASS actual iframe loads 3 synthetic villages from real IndexedDB; Top 10 opens')
            if 'function hapDropRelation(' in source:
                group=lambda name:frame.locator('.hm-a93group[data-group="'+name+'"]')
                chip=lambda name:group(name).locator('[data-tribe-id="20"]')
                checkbox=frame.locator('input[aria-label="Mostrar OTHER"]')
                checkbox.wait_for(state='attached',timeout=15000)
                if not checkbox.is_checked(): checkbox.evaluate('(el)=>el.click()')
                print('FIX5 groups:',frame.locator('.hm-a93group').all_text_contents(),flush=True)
                chip('other').wait_for(state='visible',timeout=15000)
                group('other').scroll_into_view_if_needed()
                def persisted():
                    return page.evaluate("""()=>{const p='hap-tribos-mapper-v1:pt119.tribalwars.com.pt:100';return {watch:JSON.parse(localStorage.getItem(p+':watch')).tribes['20'],profile:localStorage.getItem(p),plans:Object.entries(localStorage).filter(([k])=>k.endsWith(':strategic-command-v202'))}}""")
                baseline=persisted()
                def move(src,dst,right=True):
                    source=chip(src) if right else chip(src).locator('.hm-hap-draggrip')
                    source.scroll_into_view_if_needed()
                    a=source.bounding_box();b=group(dst).bounding_box()
                    assert a and b,(a,b)
                    button='right' if right else 'left'
                    page.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2)
                    page.mouse.down(button=button)
                    page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2,steps=12)
                    page.mouse.up(button=button)
                    chip(dst).wait_for(state='visible',timeout=5000)
                    page.wait_for_timeout(500)
                move('other','ally')
                assert persisted()['watch']['relation']=='ally'
                if 'function hapAllyHalo(' in source:
                    def halo_pixels():
                        return page.evaluate("""()=>{const c=document.querySelector('#hapMapFrame').contentDocument.querySelector('[data-id="canvas"]'),p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<p.length;i+=4)if(p[i]>=128&&p[i]<=165&&p[i+1]>=245&&p[i+2]>=220)n++;return n}""")
                    page.wait_for_timeout(300)
                    count_on=halo_pixels()
                    chip('ally').click(button='right')
                    modal=frame.locator('#hap79AllianceDialog')
                    mode=modal.locator('#hapAllyHaloMode')
                    mode.wait_for(state='visible')
                    assert mode.input_value()=='halo'
                    mode.select_option('off')
                    page.wait_for_timeout(300)
                    count_off=halo_pixels()
                    print('FIX6 real canvas halo pixels:',count_on,count_off,flush=True)
                    assert count_on>count_off,(count_on,count_off)
                    mode.select_option('presence')
                    assert page.evaluate("""()=>JSON.parse(localStorage.getItem('hap-tribos-mapper-v1:pt119.tribalwars.com.pt:100:diplomacy-a79')).haloMode==='presence'""")
                    mode.select_option('halo')
                    modal.get_by_text('Fechar',exact=True).click()
                    assert persisted()['watch']['relation']=='ally'
                    print('PASS FIX6 real canvas halo toggles independently and diplomacy display mode persists')
                move('ally','enemy',False)
                assert persisted()['watch']['relation']=='enemy'
                move('enemy','other')
                assert persisted()['watch']['relation']=='watch'
                after=persisted()
                assert after['watch']==baseline['watch'],(baseline,after)
                assert after['plans']==baseline['plans']
                assert after['profile']==baseline['profile']
                assert group('ally').locator('[data-tribe-id="10"]').count()==1
                assert not group('ally').locator('[data-tribe-id="10"] .hm-hap-draggrip').count()
                a=chip('other').bounding_box()
                page.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2)
                page.mouse.down(button='right')
                page.mouse.move(5,5,steps=12)
                page.mouse.up(button='right')
                assert persisted()==after
                print('PASS FIX5 actual right-button and grip drag, all groups, empty destination, cancel outside, same notes/history/preferences/plans, own tribe protected')
            # Trigger the existing backup export using the actual UI; check downloaded JSON.
            details=page.locator('details').filter(has=page.locator('[data-a="save"]')).last
            details.locator('summary').first.evaluate('(el)=>{if(!el.parentElement.open)el.click()}')
            with page.expect_download(timeout=30000) as dl:
                details.locator('[data-a="save"]').evaluate('(el)=>el.click()')
            download=dl.value; target=Path(td)/'backup.json';download.save_as(str(target)); backup=json.loads(target.read_text())
            assert backup['data']['records']['hap-ci-check']=='original'
            assert any(row[0]=='pt119.tribalwars.com.pt' and row[1]['raw']['village'].startswith('1,TestVillage') for row in backup['data']['cache'])
            assert backup['integrity']['algorithm']=='SHA-256'
            print('PASS actual integral export contains localStorage + IndexedDB fixture and SHA-256')
            page.evaluate("localStorage.setItem('hap-ci-check','modified')")
            with page.expect_navigation(wait_until='domcontentloaded',timeout=30000):
                details.locator('input[type=file]').set_input_files(str(target))
            page.wait_for_function("localStorage.getItem('hap-ci-check')==='original'",timeout=15000)
            print('PASS actual restoration with reload preserves original localStorage fixture')
            assert not errors,errors
        finally:
            context.close();browser.close();server.shutdown()

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('html',type=Path);p.add_argument('--executable',default=os.getenv('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium'));a=p.parse_args()
    run(a.html.resolve(),a.executable)
