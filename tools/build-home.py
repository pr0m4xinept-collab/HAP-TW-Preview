from homefix import patch,base,json
import sys
from pathlib import Path
d=Path(sys.argv[1])
h=patch((base/'assets/index.html').read_text()).replace('RC13 · Tactical Board · 2026</title>','RC13 FIX2 · Tactical Board · 2026</title>')
t=(base/'backup/Tampermonkey_RC13.txt').read_text()
i=t.index('const HTML=')+len('const HTML=')
_,n=json.JSONDecoder().raw_decode(t[i:])
t=t[:i]+json.dumps(h,ensure_ascii=True)+t[i+n:]
(d/'index.html').write_text(h)
(d/'Tampermonkey.txt').write_text(t.replace('2.0.113.13\n','2.0.113.13.2\n',1))
