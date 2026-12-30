"""Static preflight; never deploys, reads no credentials and prints no config values."""
import argparse, json, re, runpy
from pathlib import Path
from urllib.parse import urlparse
root=Path(__file__).resolve().parents[1]
class PreflightError(ValueError): pass
def need(ok,name):
    if not ok: raise PreflightError(name)
def check(p,a,example=False):
    for c,mode in ((p,'portal'),(a,'app')):
        need(c['main']=='src/worker.mjs' and c['vars']['MODE']==mode,'Worker entry or mode invalid')
        need(c.get('workers_dev') is True and c.get('preview_urls') is False,'Unexpected public/preview URL configuration')
        need(not any(k in c for k in ('route','routes','env','site','pages_build_output_dir')),'Unexpected alternate entry or environment')
        need(not any(k in c['vars'] for k in ('SUPABASE_PUBLIC_KEY','SUPABASE_ADMIN_KEY','PENDING_KEY')),'Use Worker secrets, not plaintext vars')
        need(len(c['d1_databases'])==1 and c['d1_databases'][0]['binding']=='DB' and c['d1_databases'][0]['migrations_dir']=='migrations','Invalid DB binding')
    need(p['name']!=a['name'],'Separate Worker names required')
    need('assets' not in p,'Portal must not expose assets')
    need(a['assets']=={'directory':'./deploy-assets','binding':'ASSETS','run_worker_first':True,'html_handling':'none','not_found_handling':'none'},'Protected assets must use Worker-first and isolated output')
    need(p['d1_databases']==a['d1_databases'],'Workers need the same D1 binding')
    for key in ('PORTAL_ORIGIN','APP_ORIGIN','ADMIN_ID','ADMIN_EMAIL'):
        need(p['vars'][key]==a['vars'][key],'Identity or origin settings diverge')
    origins=[p['vars'][k] for k in ('PORTAL_ORIGIN','APP_ORIGIN')]
    need(origins[0]!=origins[1],'Portal must be on a separate origin')
    for origin in origins:
        url=urlparse(origin)
        need(url.scheme=='https' and url.netloc and not url.path and not url.query and not url.fragment and not url.username and not url.password and not url.port,'Invalid HTTPS origin')
    if not example:
        need('REPLACE' not in json.dumps([p,a]),'Configuration still contains placeholders')
        need(all(urlparse(origin).hostname.startswith(c['name']+'.') and urlparse(origin).hostname.endswith('.workers.dev') for origin,c in zip(origins,(p,a))),'Worker name and HTTPS origin must match')
        need(bool(re.fullmatch(r'[0-9a-fA-F-]{36}',p['vars']['ADMIN_ID'])),'Invalid administrator UUID')
        need(bool(re.fullmatch(r'[0-9a-fA-F-]{36}',p['d1_databases'][0]['database_id'])),'Invalid database UUID')
    folder=root/'deploy-assets'
    need(folder.is_dir() and not folder.is_symlink() and {x.name for x in folder.iterdir()}=={'private.html','recorder.html'},'Deployment directory must contain only generated private.html and recorder.html')
    artifact=folder/'private.html'
    need(artifact.is_file() and not artifact.is_symlink() and artifact.read_bytes()==(root/'assets/private.html').read_bytes(),'Generated protected artifact mismatch')
    rec=folder/'recorder.html'
    need(rec.is_file() and not rec.is_symlink() and rec.read_bytes()==runpy.run_path(str(root/'tools/integrate-recorder.py'))['recorder_bytes'](),'MVR artifact mismatch')
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--example',action='store_true',help='validate the safe template, not deploy readiness')
    args=parser.parse_args()
    suffix='.example.jsonc' if args.example else '.jsonc'
    try:
        p,a=(json.loads((root/(n+suffix)).read_text()) for n in ('portal','app'))
        check(p,a,args.example)
        print('PASS protected config and deploy artifact ('+('templates only; real secrets not verified' if args.example else 'static only; remote validation still required')+')')
    except (ValueError,KeyError,TypeError,OSError) as exc:
        # Never print config values or parser details.
        print('FAIL deployment preflight:',str(exc) if isinstance(exc,PreflightError) else 'invalid or missing configuration')
        raise SystemExit(1)
if __name__=='__main__':main()
