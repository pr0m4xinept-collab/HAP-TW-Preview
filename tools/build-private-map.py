#!/usr/bin/env python3
"""Build a protected-only RC14 map from the exact immutable RC13 FIX6 base."""
from pathlib import Path
import json, hashlib, subprocess, tempfile, runpy
base=Path(__file__).resolve().parents[1]
src=base/'assets'/'index.html'; h=src.read_bytes().decode('utf-8')
assert hashlib.sha256(h.encode()).hexdigest()=='525f50d892b9a770c6f0f0d3701235daa0c41cce6edba540dd309ebf433cc453'
i=h.index('const mapperSource=')+len('const mapperSource='); mp,n=json.JSONDecoder().raw_decode(h[i:])
head,sep,tail=mp.partition('// RC12: proportional map annotations.');assert sep
s,sep2,after=tail.partition('\n})();\n\n})();\nfunction hap27Agent');assert sep2
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:100],s.count(a));s=s.replace(a,b)
rep('let calibration=true, calibrating=[], moveObject=null,edited=null;','let rc14Remote=null,rc14OnChange=()=>{},rc14CanEdit=()=>true;\nlet calibration=true, calibrating=[], moveObject=null,edited=null;')
rep('function save(){try{localStorage.setItem(key,JSON.stringify(db));','function save(){if(rc14Remote){rc14OnChange();return;}try{localStorage.setItem(key,JSON.stringify(db));')
rep('function change(fn){snapshot();fn();save();render();}','function change(fn){if(!rc14CanEdit())return;snapshot();fn();save();render();}')
rep('function editObject(o){if(!arr().includes(o))return;','function editObject(o){if(!rc14CanEdit()||!arr().includes(o))return;')
rep('function setMode(m){draft=null;','function setMode(m){if(!rc14CanEdit())m="nav";draft=null;')
rep("if(!undo.length)return;closeEdit();","if(!rc14CanEdit()||!undo.length)return;closeEdit();")
rep("if(!redo.length)return;closeEdit();","if(!rc14CanEdit()||!redo.length)return;closeEdit();")
rep("svg.append(g);}}","svg.append(g);}if(rc14Remote){for(const yy of ['18%','50%','82%']){const mark=el('text',{x:'50%',y:yy,'text-anchor':'middle',fill:'#ffffff','fill-opacity':.25,stroke:'#111','stroke-opacity':.25,'font-size':16,'font-family':'system-ui','pointer-events':'none'});mark.textContent=rc14Remote.watermark||'Plano privado';svg.append(mark);}}}")
rep("plans(false);setMode('nav');sync();setInterval(sync,150);","plans(false);setMode('nav');sync();setInterval(sync,150);\n"+(base/'src'/'map-private-bridge.js').read_text()+"\nrc14PrivateBoard();")
mapper=head+sep+s+sep2+after
# JSON embedded in script: escape literal HTML closing sequences.
encoded=json.dumps(mapper,ensure_ascii=True,separators=(',',':')).replace('</','<\\/')
out=h[:i]+encoded+h[i+n:]
out=out.replace('V2.00-A.113 RC13 FIX6 · Tactical Board · 2026</title>','V2.00-A.113 RC14 · Private Tactical Board · 2026</title>',1)

# FIX6 already includes the map refresh, home and diplomatic overlay fixes; do not inject them twice.
mvr=runpy.run_path(str(base/'tools/integrate-recorder.py'))
out=mvr['integrate'](out)
dst=base/'assets'/'private.html';dst.write_text(out,encoding='utf-8')
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/'mapper.js';p.write_text(mapper);subprocess.run(['node','--check',str(p)],check=True)
# The deploy directory contains only the generated protected artifact, never the public base.
deploy=base/'deploy-assets'
deploy.mkdir(exist_ok=True)
assert not deploy.is_symlink() and all(x.name in {'private.html','recorder.html'} and x.is_file() and not x.is_symlink() for x in deploy.iterdir()), 'Unexpected file in deploy-assets; inspect without deleting.'
(deploy/'private.html').write_bytes(dst.read_bytes())
(deploy/'recorder.html').write_bytes(mvr['recorder_bytes']())
print('RC14 private map',len(out.encode()),hashlib.sha256(out.encode()).hexdigest())
