from pathlib import Path
from html.parser import HTMLParser
import json,subprocess,tempfile,hashlib
base=Path(__file__).resolve().parents[1]
h=(base/'assets'/'private.html').read_text()
orig=(base/'assets'/'index.html').read_bytes()
assert hashlib.sha256(orig).hexdigest()=='525f50d892b9a770c6f0f0d3701235daa0c41cce6edba540dd309ebf433cc453'
class P(HTMLParser):
 def __init__(self):super().__init__();self.a=False;self.s=[]
 def handle_starttag(self,k,a):
  if k=='script':
   a=dict(a);self.a=not a.get('src') and a.get('type','') in ('','text/javascript','application/javascript','module')
   if self.a:self.s.append('')
 def handle_data(self,d):
  if self.a:self.s[-1]+=d
 def handle_endtag(self,k):
  if k=='script':self.a=False
x=P();x.feed(h);mp=json.JSONDecoder().raw_decode(h.split('const mapperSource=',1)[1])[0]
assert 'function save(){if(rc14Remote){rc14OnChange();return;}' in mp
assert 'function rc14PrivateBoard()' in mp and 'Privado · ' in mp
with tempfile.TemporaryDirectory() as d:
 for k,s in enumerate(x.s+[mp]):
  f=Path(d)/f'{k}.js';f.write_text(s);subprocess.run(['node','--check',str(f)],check=True)
print('SYNTAX',len(x.s)+1,'PASS protected map, RC13 hash unchanged, private save bypasses localStorage')
