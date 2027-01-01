#!/usr/bin/env python3
"""Read-only network, disposable browser context; no game login/actions. Run with an installed Chromium + playwright."""
import argparse, json, os, shutil, tempfile, time
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from urllib.parse import quote
from playwright.sync_api import sync_playwright

def run(path, executable, private=False):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(path.parent)))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'; url=origin+'/'+quote(path.name)
    source=path.read_text(encoding='utf-8')
    errors=[]
    with tempfile.TemporaryDirectory() as td, sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        context=browser.new_context(viewport={'width':1366,'height':900},accept_downloads=True)
        context.route('**/*',lambda r: r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        if private:
            context.add_init_script("window.HAP_RC14_PRIVATE=true")
        private_fixture={'id':'fixture-private','title':'Privado de teste','world':'pt119.tribalwars.com.pt','version':1,'edit':False,'export':False,'objects':[{'type':'note','space':'world','color':'#ffffff','width':4,'points':[[10,20]],'text':'SYNTHETIC PRIVATE','referenceScale':8}],'watermark':'SYNTHETIC TEST USER'}
        received=[]
        if private:
            def route_private(r):
                url=r.request.url
                if '/map-api/plans?' in url: payload=[private_fixture]
                elif r.request.method=='POST':
                    received.append(r.request.post_data_json);private_fixture['version']+=1;private_fixture['objects']=received[-1]['objects'];payload={'ok':True,'version':private_fixture['version']}
                else: payload=private_fixture
                r.fulfill(status=200,content_type='application/json',body=json.dumps(payload))
            context.route(origin+'/map-api/**',route_private)
            context.route(origin+'/session',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps({'canCreate':True})))
        page=context.new_page();page.on('pageerror',lambda err:errors.append(str(err)));page.on('dialog',lambda dialog:dialog.accept('Teste HAP — plano') if dialog.type=='prompt' else dialog.accept())
        try:
            page.goto(url,wait_until='domcontentloaded',timeout=60000)
            page.wait_for_selector('#bcalc',state='attached',timeout=30000)
            assert 'HAP' in page.title() or 'TW' in page.title(), page.title()
            assert page.locator('#speed').count()==1
            print('PASS application loads / calculator controls present')
            if 'function hapReadNumber(' in source:
                # Actual numeric UI and unchanged classic formula on synthetic quantities.
                page.locator('[data-tab="units"]').first.evaluate('(e)=>e.click()')
                result=page.evaluate('''()=>{const el=document.getElementById('uqty-spear');el.value='-5';calcU();const negative=[el.dataset.hapNumberLimited,document.getElementById('uw-spear').textContent,document.getElementById(el.getAttribute('aria-describedby').split(' ').at(-1)).textContent];el.value='2.5';calcU();const fraction=[el.dataset.hapNumberLimited,document.getElementById('uw-spear').textContent];el.value='2';calcU();const valid=[el.dataset.hapNumberLimited??null,document.getElementById('uw-spear').textContent];el.value='0';calcU();return {negative,fraction,valid};}''')
                assert result['negative'][0:2]==['true','0'],result
                assert '0' in result['negative'][2],result
                assert result['fraction']==['true','100'] and result['valid']==[None,'100'],result
                print('PASS calculator reports clamped negative and fractional troop quantities without changing correct totals')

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
            if 'HAP_MAP_APPEARANCE' in source and not private:
                # The own tribe has no drag grip; preselect a second synthetic tribe to exercise it.
                page.evaluate("localStorage.setItem('hap-tribos-mapper-v1:pt119.tribalwars.com.pt:100',JSON.stringify({selected:[10,20]}))")
            page.locator('[data-view="mapper"]').first.click()
            page.locator('#hapMapStart').evaluate('(el)=>el.open=true')
            page.locator('#hapMapHost').fill('pt119.tribalwars.com.pt');page.locator('#hapMapPlayer').fill('100')
            page.locator('#hapMapOrigin').fill('010|020');page.locator('#hapMapOpen').click()
            page.wait_for_function("()=>document.querySelector('#hapMapFrame')?.contentWindow?.HAP_MAP_STARTUP?.state().count === 3",timeout=30000)
            frame=page.frame_locator('#hapMapFrame')
            if 'function hapIntelPublication(' in source:
                frame.locator('[data-id="myhome"]').evaluate('(e)=>e.click()')
                page.wait_for_timeout(500)
                text=frame.locator('.hm-a24summary').first.text_content()
                assert 'TestVillage' in text and '100 pontos' in text,text
                assert 'Desconhecido' not in text and 'Último login' not in text and 'Sem histórico' not in text,text
                summary=page.evaluate("()=>document.querySelector('#hapMapFrame').contentWindow.HAP_MAP_STARTUP.state().summary")
                assert 'Publicação: Não confirmada' in summary or 'Publication: Unconfirmed' in summary,summary
                assert 'Dados: há' not in summary,summary
                print('PASS village evidence card omits unsupported rows and reports unknown publication date separately')
            if not private and page.locator('#hapGlobalTheme').count():
                themes=page.locator('#hapGlobalTheme option').evaluate_all('(xs)=>xs.map(x=>x.value)')
                for theme in themes:
                    page.locator('#hapGlobalTheme').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))}',theme)
                    checks=[(frame,sel,False) for sel in ['.hm-a88mainlabel','.hm-a82nav button','.hm-a88quick button']]
                    if theme!='tw-classic':
                        checks += [(page,sel,True) for sel in ['#hapMapWindowBar #hap73Move','#hapMapWindowBar button']]
                        checks += [(frame,sel,True) for sel in ['.hm-a93group strong','.hm-a88shortcut button','.hm-a88overviewhint','.hm-a93group .hm-a88tribe span','.hm-a93group .hm-hap-draggrip']]
                        # Verify intended surface colors as well as readable foregrounds.
                        for scope,sel in [(page,'#hapMapWindowBar'),(frame,'.hm-a93group'),(frame,'.hm-a88overviewhint')]:
                            elements=scope.locator(sel)
                            assert elements.count()>0,(theme,sel)
                            for el in elements.all():
                                assert el.evaluate('(e)=>getComputedStyle(e).backgroundColor===("rgb("+getComputedStyle(e.ownerDocument.documentElement).getPropertyValue("--hap-panel").trim().slice(1).match(/../g).map(v=>parseInt(v,16)).join(", ")+")")'),(theme,sel)
                    for scope,selector,required in checks:
                        elements=scope.locator(selector)
                        if required: assert elements.count()>0,(theme,selector)
                        for el in elements.all() if required else [elements.first]:
                            if not el.count(): continue
                            ratio=el.evaluate('''(e)=>{const lum=c=>{const a=c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return a[0]*.2126+a[1]*.7152+a[2]*.0722};let n=e,bg;while(n){bg=getComputedStyle(n).backgroundColor;if(bg!=='rgba(0, 0, 0, 0)')break;n=n.parentElement}const a=lum(getComputedStyle(e).color),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}''')
                            assert ratio>=4.5,(theme,selector,el.text_content(),ratio)
                page.locator('#hapGlobalTheme').evaluate('(e)=>{e.value="tw-classic";e.dispatchEvent(new Event("change",{bubbles:true}))}')
                print('PASS 13 theme contrast checks including parent window, relation groups, chips and overview hint; classic restored before drawing tests')
            if 'function hapAffiliationDiff(' in source:
                # The current fixture has player 100 in tribe 10; the older one in tribe 20.
                # No live game data; both snapshots exist only inside this browser context.
                earlier={'format':'hap-map-snapshot-v1','world':'pt119.tribalwars.com.pt','time':int(time.time()*1000)-60000,'meta':{},'raw':{'ally':'10,TestOwn,OWN,1,1,100,100,1\n20,TestOther,OTHER,2,2,300,300,2\n','player':'100,TestPlayer,20,1,100,1\n200,OtherPlayer,20,1,200,2\n','village':'1,TestVillage,10,20,100,100,0\n2,OtherVillage,11,21,200,200,0\n3,Barbarian,12,22,0,50,0\n'}}
                frame.locator('#hapHistoryOpen').evaluate('(e)=>e.click()')
                frame.locator('#hapHistoryDialog input[type=file]').set_input_files({'name':'previous.json','mimeType':'application/json','buffer':json.dumps(earlier).encode()})
                panel=frame.locator('#hapAffiliationHistory')
                panel.wait_for(state='visible')
                assert 'TestPlayer (#100)' in panel.inner_text() and 'OTHER → OWN' in panel.inner_text(),panel.inner_text()
                frame.locator('#hapHistoryDialog').evaluate('e=>e.close()')
                print('PASS actual map history identifies a player changing tribe in synthetic snapshots')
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
                    if 'hapDrawingPointer' in source:
                        # Simulate an additional touch arriving during the primary stroke.
                        # It may neither replace the draft nor commit it on release.
                        frame.locator('#layer').evaluate('''(e)=>{for(const t of ['pointerdown','pointermove','pointerup'])e.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerType:'touch',pointerId:999,isPrimary:false,clientX:5,clientY:5,button:0}));}''')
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
                if private:
                    old_records=records()
                    frame.locator('#hapRC14Private summary').click()
                    frame.locator('#hapRC14RemoteList option').wait_for(state='attached')
                    frame.locator('#hapRC14Open').click()
                    page.wait_for_function("()=>document.querySelector('#hapMapFrame').contentDocument.body.innerText!==null")
                    frame.locator('#hapRC14Back').wait_for(state='visible')
                    # The pending state can remain disabled briefly while the API completes.
                    from playwright.sync_api import expect
                    expect(frame.locator('#hapRC14Back')).to_be_enabled()
                    expect(frame.locator('#tools button[data-mode="pen"]')).to_be_disabled()
                    assert records()==old_records
                    assert 'SYNTHETIC PRIVATE' in frame.locator('#layer').text_content()
                    frame.locator('#hapRC14Back').click()
                    assert records()==old_records
                    private_fixture['edit']=True;private_fixture['export']=True
                    frame.locator('#hapRC14Open').click()
                    expect(frame.locator('#tools button[data-mode="pen"]')).to_be_enabled()
                    stroke('pen',[(x,y),(x+18,y+12),(x+35,y-5)])
                    expect(frame.locator('#hapRC14Commit')).to_be_enabled()
                    assert records()==old_records
                    frame.locator('#hapRC14Commit').click()
                    expect(frame.locator('#hapRC14RemoteStatus')).to_contain_text('Revisão 2 guardada')
                    assert received and received[-1]['version']==1 and len(received[-1]['objects'])==2
                    frame.locator('#hapRC14Back').click()
                    assert records()==old_records
                    print('PASS actual browser private read-only overlay, edit, commit and local plan isolation (synthetic authorized data)')
                frame.locator('#hapRC12Draw').click()
                print('PASS RC13 actual browser canvas drawing, curves, territory, text balloon, zoom, edit, duplicate, undo/redo and stored plan')
            frame.locator('[data-id="top"]').evaluate('(el)=>el.click()')
            page.wait_for_function("()=>document.querySelector('#hapMapFrame').contentDocument.body.innerText.includes('OWN')",timeout=15000)
            print('PASS actual iframe loads 3 synthetic villages from real IndexedDB; Top 10 opens')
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
    p=argparse.ArgumentParser();p.add_argument('html',type=Path);p.add_argument('--private',action='store_true');p.add_argument('--executable',default=os.getenv('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium'));a=p.parse_args()
    run(a.html.resolve(),a.executable,a.private)
