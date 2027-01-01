"""Inject history and responsive map improvements into the immutable mapper source."""
from pathlib import Path
import json,runpy
ROOT=Path(__file__).resolve().parents[1]
def upgrade(out):
    start=out.index('const mapperSource=')+len('const mapperSource=')
    mapper,n=json.JSONDecoder().raw_decode(out[start:])
    anchor='function a52Compare(before,after,center=null,radius=20){'
    assert mapper.count(anchor)==1
    mapper=mapper.replace(anchor,(ROOT/'src/map-affiliation.js').read_text()+'\n'+anchor,1)
    anchor='function a52Render(){'
    assert mapper.count(anchor)==1
    mapper=mapper.replace(anchor,(ROOT/'src/map-affiliation-ui.js').read_text()+'\n'+anchor,1)
    anchor='a52Body.append(a53RankingPanel(a52Previous,current));'
    assert mapper.count(anchor)==1
    mapper=mapper.replace(anchor,anchor+'\n a52Body.append(hapAffiliationPanel(a52Previous,current,center,+a52Radius.value));',1)
    def once(source,old,new):
        assert source.count(old)==1,old
        return source.replace(old,new,1)
    query="(max-width: 700px), (pointer: coarse) and (max-width: 1100px)"
    mapper=once(mapper,"const a86ViewportKey=prefix+':a86-viewport';",
        "const hapMobileSession=(()=>{try{return window.parent.matchMedia("+json.dumps(query)+").matches}catch{return matchMedia("+json.dumps(query)+").matches}})();"
        "const a86ViewportKey=prefix+':a86-viewport'+(hapMobileSession?':mobile':'');")
    mapper=once(mapper,"const a30LayoutKey='hap.mapper.layout.v1:'+worldHost+':'+account;","const a30LayoutKey='hap.mapper.layout.v1:'+worldHost+':'+account+(hapMobileSession?':mobile':'');")
    mapper=once(mapper,"miniSize:156,miniX:1","miniSize:hapMobileSession?108:156,miniX:1")
    mapper=once(mapper,"const a88Key=prefix+':dual-map-v1';","const a88Key=prefix+':dual-map-v1'+(hapMobileSession?':mobile':'');")
    mapper=once(mapper,"let a88Prefs={mode:'split'","let a88Prefs={mode:hapMobileSession?'single':'split'")
    mapper=once(mapper,"a82MiniButton.onclick=()=>a88SetMode(a30Layout.miniMode==='hidden'?'split':'single')","a82MiniButton.onclick=()=>a88SetMode(a30Layout.miniMode==='hidden'?(hapMobileSession?'float':'split'):'single')")
    mapper=once(mapper,"const f=a86Frame||{w:1,h:1},minW","const f=hapMobileSession?{w:1,h:1}:a86Frame||{w:1,h:1},minW")
    mapper=once(mapper,"#body[hidden]{display:none}</style>","#body[hidden]{display:none}@media(max-width:700px),(pointer:coarse) and (max-width:1100px){#bar{box-sizing:border-box;max-width:calc(100vw - 8px);max-height:calc(100dvh - 8px)}#body{max-height:min(45dvh,280px);overflow:auto}}</style>")
    mapper=once(mapper,"const dbMap=db;",(ROOT/'src/map-touch.js').read_text()+"\n"+(ROOT/'src/map-mobile.js').read_text()+"\ncss.textContent += "+json.dumps((ROOT/'src/map-mobile.css').read_text())+";\nconst dbMap=db;")
    # A second contact must not replace or commit another finger's draft.
    mapper=once(mapper,"const point=e=>rc12Unproject([e.clientX,e.clientY],rc12CurrentFrame());svg.addEventListener('pointerdown',e=>{if(!rc12CurrentFrame()","let hapDrawingPointer=null;const point=e=>rc12Unproject([e.clientX,e.clientY],rc12CurrentFrame());svg.addEventListener('pointerdown',e=>{if(hapDrawingPointer!==null||!e.isPrimary||!rc12CurrentFrame()")
    mapper=once(mapper,"g.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.stopPropagation();","g.addEventListener('pointerdown',e=>{if(hapDrawingPointer!==null||!e.isPrimary||e.button!==0)return;e.stopPropagation();")
    mapper=once(mapper,"draft=JSON.parse(JSON.stringify(o));svg.setPointerCapture(e.pointerId);","draft=JSON.parse(JSON.stringify(o));hapDrawingPointer=e.pointerId;svg.setPointerCapture(e.pointerId);")
    mapper=once(mapper,"draft=o;svg.setPointerCapture(e.pointerId);","draft=o;hapDrawingPointer=e.pointerId;svg.setPointerCapture(e.pointerId);")
    mapper=once(mapper,"if(!draft||!rc12CurrentFrame())return;if(moveObject)","if(e.pointerId!==hapDrawingPointer||!draft||!rc12CurrentFrame())return;if(moveObject)")
    mapper=once(mapper,"svg.addEventListener('pointerup',()=>{if(!draft)return;","svg.addEventListener('pointerup',e=>{if(e.pointerId!==hapDrawingPointer)return;hapDrawingPointer=null;if(!draft)return;")
    mapper=once(mapper,"svg.addEventListener('pointercancel',()=>{draft=null;moveObject=null;render();});","for(const ev of ['pointercancel','lostpointercapture'])svg.addEventListener(ev,e=>{if(e.pointerId!==hapDrawingPointer)return;hapDrawingPointer=null;draft=null;moveObject=null;render();});")
    mapper=once(mapper,"draft=null;moveObject=null;mode=m;","hapDrawingPointer=null;draft=null;moveObject=null;mode=m;")
    mapper=runpy.run_path(str(ROOT/'tools/map-intel-upgrade.py'))['upgrade'](mapper)
    mapper=runpy.run_path(str(ROOT/'tools/performance-upgrade.py'))['upgrade'](mapper)
    out=out[:start]+json.dumps(mapper,ensure_ascii=True,separators=(',',':')).replace('</','<\\/')+out[start+n:]
    out=once(out,"function a73Clamp(){","const hapMobileWindow=()=>matchMedia("+json.dumps(query)+").matches;\nfunction a73Clamp(){if(hapMobileWindow())return;")
    out=once(out,"let r=(!a73Min&&(a73Max||a32Expanded))?","let r=(!a73Min&&(a73Max||a32Expanded||hapMobileWindow()))?")
    out=once(out,"function a73Save(){if(a78PopMode)return;","function a73Save(){if(a78PopMode||hapMobileWindow())return;")
    out=once(out,"function a73Bind(el,edge){el.addEventListener('pointerdown',e=>{if(e.button!==0","function a73Bind(el,edge){el.addEventListener('pointerdown',e=>{if(hapMobileWindow()||e.button!==0")
    end=out.rfind('</body>')
    return out[:end]+'<style id="hap-mobile-parent">'+(ROOT/'src/map-mobile-parent.css').read_text()+'</style>'+out[end:]
