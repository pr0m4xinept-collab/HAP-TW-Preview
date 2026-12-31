"""Browser contrast gate. Synthetic, isolated UI only; no external game/media access.
Checks readable actual text over solid surfaces in all navigation views and 13 themes.
Gradients/images/media and disabled controls are excluded from this numeric gate.
"""
import argparse,json
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
# This calculation is independent of the runtime fallback.
AUDIT=r"""()=>{const read=s=>{const m=s.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\s*\)$/);return m?[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]]:null};const lum=a=>a.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const mix=(a,b)=>a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3]));let rows=[],count=0;
for(const e of document.querySelectorAll('body *')){if(!e.getClientRects().length||e.closest('svg,canvas,video,audio,img,picture,.mvr-wallpaper,.preview,.layout-stage,.gif-preview,#layer,[contenteditable=true],[aria-hidden=true],[disabled]')||e.matches('script,style,option,[type=color],[type=range],[type=checkbox],[type=radio]'))continue;
const s=getComputedStyle(e);if(s.visibility!=='visible')continue;
let t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').trim();if(e.matches('input,select,textarea'))t=e.value||e.placeholder||'control';if(!t)continue;
let colors=[],invalid=false;
for(let n=e;n;n=n.parentElement){let s=getComputedStyle(n),a=read(s.backgroundColor);if(s.backgroundImage!=='none'||Number(s.opacity)<1||!a){invalid=true;break;}if(a[3]>0)colors.push(a);if(a[3]===1)break;}
const a=read(s.color);if(invalid||!colors.length||!a||a[3]!==1||colors.at(-1)[3]!==1)continue;
let bg=[255,255,255];for(const color of colors.reverse())bg=mix(color,bg);const x=lum(a),y=lum(bg),r=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);count++;if(r<4.5)rows.push({tag:e.tagName,id:e.id,cls:String(e.className),text:t.slice(0,80),ratio:+r.toFixed(2),fg:s.color,bg:bg.map(Math.round)});
}
return {count,rows};}"""
def audit(executable):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT/'recorder-preview')))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    errors=[]; total=0; failures=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        context=browser.new_context(viewport={'width':1366,'height':900})
        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') or r.request.url.startswith(('blob:','data:','about:')) else r.abort())
        suite=context.new_page();suite.on('pageerror',lambda e:errors.append(str(e)))
        suite.goto(origin+'/index.html',wait_until='domcontentloaded')
        suite.wait_for_selector('#hapGlobalTheme',state='attached')
        rec=context.new_page();rec.on('pageerror',lambda e:errors.append(str(e)))
        rec.goto(origin+'/recorder.html',wait_until='domcontentloaded');rec.locator('#viewComplete').click()
        themes=suite.locator('#hapGlobalTheme option').evaluate_all('(xs)=>xs.map(x=>x.value)')
        assert len(themes)==13
        views=suite.locator('#hapNav button[data-tab],#hapNav button[data-view]').evaluate_all('(xs)=>xs.map(e=>[e.dataset.tab?"data-tab":"data-view",e.dataset.tab||e.dataset.view])')
        assert ['data-view','home'] in views and ['data-view','forumvoice'] in views,views
        def check(scope,theme,name):
            nonlocal total
            result=scope.evaluate(AUDIT)
            assert result['count']>5,(theme,name,result)
            total+=result['count']
            if result['rows']:
                print('LOW CONTRAST',theme,name,json.dumps(result['rows'][:12],ensure_ascii=False),flush=True)
                failures.append((theme,name,len(result['rows'])))
        for theme in themes:
            suite.locator('#hapGlobalTheme').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}))}',theme)
            expect(suite.locator('html')).to_have_attribute('data-hap-readability-scanned',theme,timeout=10000)
            expect(rec.locator('html')).to_have_attribute('data-hap-readability-scanned',theme,timeout=10000)
            for attr,val in views:
                if val in ('mapper','report'):continue
                suite.locator(f'#hapNav button[{attr}="{val}"]').first.evaluate('(e)=>e.click()')
                suite.evaluate("()=>document.querySelectorAll('details').forEach(e=>{if(e.getClientRects().length)e.open=true})")
                suite.wait_for_timeout(480)
                check(suite,theme,val)
                if theme!='tw-classic':
                    assert suite.locator('#hap54ContextHelp').evaluate('''e=>{const s=getComputedStyle(e),p=getComputedStyle(document.documentElement).getPropertyValue('--hap-panel').trim(),c=document.createElement('span');c.style.color=p;document.body.append(c);const expected=getComputedStyle(c).color;c.remove();return s.backgroundColor===expected}'''),(theme,val,'quick guide background')
                if theme!='tw-classic' and val in ('home','forumvoice'):
                    selectors=['#hap49Strategy .s49-metrics>.s49-metric','#hap49Strategy .s49-action'] if val=='home' else ['#hapForumVoice details']
                    for selector in selectors:
                        cards=suite.locator(selector)
                        assert cards.count()>0,(theme,val,selector)
                        for card in cards.all():
                            actual,expected=card.evaluate("""e=>{const p=getComputedStyle(document.documentElement).getPropertyValue('--hap-raised').trim();return [getComputedStyle(e).backgroundColor,'rgb('+p.slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ')+')']}""")
                            assert actual==expected,(theme,selector,actual,expected)
                if val=='reports':
                    report=suite.locator('#hapReportFrame').element_handle().content_frame()
                    expect(report.locator('html')).to_have_attribute('data-hap-readability-scanned',theme,timeout=10000)
                    check(report,theme,'report frame')
                    if theme!='tw-classic':
                        for selector,token in [('.flow-fold','--hap-panel'),('.flow-steps span[aria-current=step]','--hap-accent'),('.flow-steps span:not([aria-current])','--hap-raised')]:
                            actual,expected=report.locator(selector).first.evaluate('''(e,t)=>{const p=getComputedStyle(document.documentElement).getPropertyValue(t).trim();return [getComputedStyle(e).backgroundColor,'rgb('+p.slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ')+')']}''',token)
                            assert actual==expected,(theme,selector,actual,expected)

            suite.locator('#hapFooterCredits').evaluate('(e)=>e.click()')
            suite.wait_for_timeout(480);check(suite,theme,'credits')
            for tab in rec.locator('.settings-tabs button').all():
                tab.evaluate('(e)=>e.click()');rec.wait_for_timeout(480);check(rec,theme,tab.get_attribute('id'))
            print('PASS theme traversal',theme,flush=True)
        # Regression for a dynamically created low-contrast legacy element, and theme change.
        suite.evaluate("""()=>{const e=document.createElement('span');e.id='contrast-fixture';e.style.cssText='display:block;color:#222;background:#202021';e.textContent='Synthetic contrast fixture';document.body.append(e)}""")
        suite.wait_for_timeout(650)
        assert not suite.locator('#contrast-fixture').evaluate("(e)=>getComputedStyle(e).color==='rgb(34, 34, 34)'")
        assert suite.locator('#contrast-fixture').evaluate("(e)=>getComputedStyle(e).backgroundColor==='rgb(32, 32, 33)'")
        print('AUDIT',total,'solid-surface text samples across',len(themes),'themes, failures:',failures,flush=True)
        assert not errors,errors
        assert not failures,failures
        browser.close()
    server.shutdown()
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--executable',required=True);audit(a.parse_args().executable)
