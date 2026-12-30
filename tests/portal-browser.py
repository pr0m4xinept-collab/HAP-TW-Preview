"""Portal UI test with synthetic API responses. No external service or real user."""
import argparse, json, shutil, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
def main(executable):
    raw=subprocess.check_output(['node','--input-type=module','-e',
      "import {portalPage,portalCSS,portalScript} from './src/ui.mjs';console.log(JSON.stringify({portalPage,portalCSS,portalScript}))"],cwd=root)
    bundle=json.loads(raw)
    origin='https://portal.example.test'
    account={'id':'synthetic-user','nickname':'Synthetic Guest','username':'guest','email':'guest@example.test','admin':False,'canCreate':False}
    sessions=[{'id':'synthetic-current','scope':'portal','current':True,'created':1700000000,'expires':1700003600},
              {'id':'synthetic-other','scope':'portal','current':False,'created':1700000000,'expires':1700003600}]
    calls=[]; errors=[]; live={'me':account,'sessions':sessions.copy()}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
        context=browser.new_context()
        page=context.new_page()
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('dialog',lambda dialog:dialog.accept())
        def route(r):
            path=r.request.url.removeprefix(origin)
            method=r.request.method
            if path=='/':return r.fulfill(status=200,content_type='text/html',body=bundle['portalPage'],headers={'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'"})
            if path=='/portal.js':return r.fulfill(content_type='application/javascript',body=bundle['portalScript'])
            if path=='/portal.css':return r.fulfill(content_type='text/css',body=bundle['portalCSS'])
            if not path.startswith('/api/'):return r.abort()
            calls.append((method,path,r.request.post_data_json if method=='POST' else None))
            if path=='/api/me':data=live['me']
            elif path=='/api/account/sessions':data={'sessions':live['sessions']}
            elif path=='/api/plans':data=[]
            elif path=='/api/account/revoke-session':
                live['sessions']=[x for x in live['sessions'] if x['id']!=r.request.post_data_json['id']];data={'ok':True}
            elif path=='/api/account/revoke-other-sessions':
                live['sessions']=[x for x in live['sessions'] if x['current']];data={'ok':True}
            elif path=='/api/logout':live['me']=None;data={'ok':True}
            elif path=='/api/cancel-auth':data={'ok':True}
            elif path=='/api/login':data={'step':'email'}
            else:raise AssertionError(path)
            return r.fulfill(content_type='application/json',body=json.dumps(data))
        page.route('**/*',route)
        page.goto(origin)
        expect(page.locator('#dashboard')).to_be_visible()
        expect(page.locator('#ownSessions')).to_contain_text('Esta sessão')
        expect(page.locator('#ownSessions')).to_contain_text('outro acesso')
        expect(page.locator('#admin')).to_be_hidden()
        page.locator('#ownSessions').get_by_role('button',name='Encerrar').click()
        expect(page.locator('#ownSessions')).not_to_contain_text('outro acesso')
        assert ('POST','/api/account/revoke-session',{'id':'synthetic-other'}) in calls
        live['sessions']=sessions.copy()
        page.locator('#refreshOwnSessions').click()
        expect(page.locator('#ownSessions')).to_contain_text('outro acesso')
        page.locator('#revokeOthers').click()
        expect(page.locator('#ownSessions')).not_to_contain_text('outro acesso')
        expect(page.locator('#ownSessions')).to_contain_text('Esta sessão')
        page.locator('#logout').click()
        expect(page.locator('#login')).to_be_visible()
        expect(page.locator('#dashboard')).to_be_hidden()
        expect(page.locator('#ownSessions')).to_be_empty()
        page.locator('#login input[name=username]').fill('guest')
        page.locator('#login input[name=password]').fill('synthetic-password')
        page.locator('#login button').click()
        expect(page.locator('#loginEmail')).to_be_visible()
        page.locator('#inviteTab').click()
        expect(page.locator('#activate')).to_be_visible()
        assert ('POST','/api/cancel-auth',{}) in calls
        assert 'synthetic-password' not in page.locator('body').inner_text()
        assert not errors,errors
        context.close();browser.close()
    print('PASS Chromium portal UI: guest isolation, self-session revocation, keeping current device, logout and cancel-login flow (synthetic API).')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--executable',default=shutil.which('chromium') or shutil.which('google-chrome'));args=p.parse_args();main(args.executable)
