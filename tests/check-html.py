from pathlib import Path
from html.parser import HTMLParser
import re,json,subprocess,tempfile
h=Path('index.html').read_text();t=Path('Tampermonkey.txt').read_text()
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
x=P();x.feed(h);mp=json.JSONDecoder().raw_decode(h.split('const mapperSource=',1)[1])[0];assert json.JSONDecoder().raw_decode(t.split('const HTML=',1)[1])[0]==h
with tempfile.TemporaryDirectory() as d:
 for k,s in enumerate(x.s+[mp,t]):
  f=Path(d)/f'{k}.js';f.write_text(s);subprocess.run(['node','--check',str(f)],check=True)
print('SYNTAX',len(x.s)+2,'PASS; HTML identical inside wrapper')
