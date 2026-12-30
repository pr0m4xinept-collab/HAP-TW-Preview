from copy import deepcopy
import importlib.util,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('preflight',root/'tools/check-deploy-config.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
p,a=(json.loads((root/(n+'.example.jsonc')).read_text()) for n in ('portal','app'))
m.check(p,a,True)
def rejects(change,example=True):
    pp,aa=deepcopy(p),deepcopy(a)
    change(pp,aa)
    try:m.check(pp,aa,example)
    except m.PreflightError:return
    raise AssertionError('unsafe configuration passed')
rejects(lambda p,a:a['assets'].update(run_worker_first=False))
rejects(lambda p,a:a['assets'].update(directory='./assets'))
rejects(lambda p,a:a.update(preview_urls=True))
rejects(lambda p,a:a.update(routes=['somewhere.example']))
rejects(lambda p,a:p['vars'].update(PENDING_KEY='synthetic-key'))
rejects(lambda p,a:a['d1_databases'][0].update(database_id='different'))
rejects(lambda p,a:a['vars'].update(ADMIN_ID='someone-else'))
rejects(lambda p,a:None,False)
print('PASS preflight: eight unsafe/unfinished deployment configurations rejected')
