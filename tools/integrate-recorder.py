"""Replace only the legacy screen-recorder script in a generated suite; preserve source."""
from pathlib import Path
import hashlib, json, re, runpy
from html.parser import HTMLParser
root=Path(__file__).resolve().parents[1]
MVR_HASH='c4bf0df0b6fb1986db7dcc462911234152205dcbffe3391e5c16d657e25cbceb'
BASE_HASH='525f50d892b9a770c6f0f0d3701235daa0c41cce6edba540dd309ebf433cc453'
def original_recorder_bytes():
    raw=(root/'modules/mvr/recorder.html').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==MVR_HASH,'MVR source changed; review and update checksum explicitly.'
    return raw
class RecorderCatalog(HTMLParser):
    def __init__(self):
        super().__init__();self.skip=0;self.keys=set()
    def add(self,value):
        value=re.sub(r'\s+',' ',value).strip()
        if 1<len(value)<=2000 and re.search(r'[A-Za-zÀ-ÿ]',value):self.keys.add(value)
    def handle_starttag(self,tag,attrs):
        if tag in ('script','style','svg'):self.skip+=1
        if not self.skip:
            for k,v in attrs:
                if k in ('title','aria-label','placeholder','alt') and v:self.add(v)
    def handle_endtag(self,tag):
        if tag in ('script','style','svg'):self.skip-=1
    def handle_data(self,data):
        if not self.skip:self.add(data)
def upgraded_recorder():
    raw=runpy.run_path(str(root/'tools/editor-upgrade.py'))['upgrade'](original_recorder_bytes().decode('utf-8'))
    raw=runpy.run_path(str(root/'tools/recording-upgrade.py'))['upgrade'](raw)
    raw=runpy.run_path(str(root/'tools/mobile-upgrade.py'))['upgrade'](raw)
    raw=runpy.run_path(str(root/'tools/editor-safety-upgrade.py'))['upgrade'](raw)
    raw=runpy.run_path(str(root/'tools/editor-continuity-upgrade.py'))['upgrade'](raw)
    raw=runpy.run_path(str(root/'tools/editor-pro-upgrade.py'))['upgrade'](raw)
    raw=runpy.run_path(str(root/'tools/workspace-upgrade.py'))['recorder'](raw)
    raw=runpy.run_path(str(root/'tools/studio-upgrade.py'))['upgrade'](raw)
    return runpy.run_path(str(root/'tools/multitrack-upgrade.py'))['upgrade'](raw)
def config():
    parser=RecorderCatalog();parser.feed(upgraded_recorder())
    en=json.loads((root/'modules/mvr/i18n-en.json').read_text())
    parser.keys.update(en)
    parser.keys.add('Abrir gravador e editor num separador independente')
    return {'keys':sorted(parser.keys),'en':en,'languages':['pt-PT','pt-BR','en','de','es','fr','it','nl','pl','cs','sk','ro','hu','da','sv','nb','fi','el','tr','ru','uk','hr','sl','ar','th']}
def js(obj):
    return json.dumps(obj,ensure_ascii=True,separators=(',',':')).replace('</','<\\/')
def appearance_assets():
    raw=original_recorder_bytes().decode('utf-8')
    css=(root/'src/shared-appearance.css').read_text()+'\n'+(root/'src/mobile-layout.css').read_text()+'\n'+(root/'src/mvr-editor-pro.css').read_text()+'\n'+(root/'src/workspace-polish.css').read_text()+'\n'+(root/'src/mvr-studio.css').read_text()+'\n'+(root/'src/mvr-multitrack.css').read_text()
    palettes=json.loads((root/'modules/mvr/appearance.json').read_text())
    # Reuse the original MVR wallpaper art and styles, not a second approximation.
    start=raw.index('/* MVR original procedural wallpaper collection;')
    end=raw.index('</style>',start)
    chromatic=raw.index('<style id="mvrChromaticObelisk">')+len('<style id="mvrChromaticObelisk">')
    wallpaper_css=raw[start:end]+raw[chromatic:raw.index('</style>',chromatic)]
    wallpaper=raw[raw.index('<body>')+len('<body>'):raw.index('<header class="mvr-header">')]
    suite=(root/'assets/index.html').read_text()
    marker='assets={"hap":'
    assert suite.count(marker)==1
    credit_assets,_=json.JSONDecoder().raw_decode(suite[suite.index(marker)+len('assets='):])
    emblem=credit_assets['hap']['still']
    assert emblem.startswith('data:image/webp;base64,')
    map_css=(root/'src/map-appearance.css').read_text()
    code=(root/'src/readability.js').read_text()+'\n'+'window.HAP_APPEARANCE_PALETTES='+js(palettes)+';\nwindow.HAP_CREDIT_EMBLEM='+js(emblem)+';\nwindow.HAP_MAP_APPEARANCE='+js(map_css)+';\n'+(root/'src/shared-appearance.js').read_text()
    return css,wallpaper_css,wallpaper,code
def integrate_appearance(out,recorder=False):
    css,wallpaper_css,wallpaper,code=appearance_assets()
    if not recorder:
        out=out.replace('<body>','<body>'+wallpaper,1)
        css=wallpaper_css+'\n'+css
        # Report is sandboxed with an opaque origin: theme ID only, never weaken sandbox.
        marker='iframe.srcdoc='
        pos=out.index(marker)+len(marker)
        report,n=json.JSONDecoder().raw_decode(out[pos:])
        report_css=(root/'src/report-appearance.css').read_text()
        palette=json.loads((root/'modules/mvr/appearance.json').read_text())
        report_js=(root/'src/readability.js').read_text()+'\nwindow.HAPInstallReadability(document);\n'+"""(()=>{const palettes=PALETTES,keys=['bg','panel','line','well','text','muted','accent','raised'];window.addEventListener('message',e=>{if(e.source!==window.parent||e.data?.type!=='hap-ui-appearance'||!Object.hasOwn(palettes,e.data.theme))return;const r=document.documentElement,p=palettes[e.data.theme];r.dataset.hapTheme=e.data.theme;keys.forEach((v,i)=>r.style.setProperty('--hap-'+v,p[i+1]));});})();""".replace('PALETTES',js(palette))
        end=report.rfind('</body>')
        assert end>=0 and report[end:].startswith('</body></html>')
        report=report[:end]+'<style>'+report_css+'</style><script>'+report_js+'</script>'+report[end:]
        out=out[:pos]+js(report)+out[pos+n:]
    if not recorder:
        code+='\n'+(root/'src/suite-navigation.js').read_text()
    # Suite embeds HTML in strings. Append only at the actual terminal body.
    a=out.rfind('</body>')
    assert a>=0 and out[a:].startswith('</body></html>')
    return out[:a]+'<style id="hap-shared-appearance">'+css+'</style><script>'+code+'</script>'+out[a:]
def recorder_bytes():
    raw=upgraded_recorder()
    marker='</body>'
    assert raw.count(marker)==1
    c=config();payload={'keys':c['keys'],'languages':c['languages']}
    code='window.MVR_I18N_CONFIG='+js(payload)+';\n'+(root/'src/mvr-i18n.js').read_text()
    return integrate_appearance(raw.replace(marker,'<script>\n'+code+'\n</script>'+marker),True).encode('utf-8')
def integrate_i18n(out):
    c=config()
    # Augment the existing fixed catalogue before the initial language application and pack import.
    marker="function apply(note=''){let newKeys=false;"
    assert out.count(marker)==1
    bridge="""
const mvrCatalog=CATALOG,mvrEnglish=ENGLISH;
for(const k of mvrCatalog){if(!STATIC.includes(k))STATIC.push(k);if(mvrEnglish[k]&&!CORE.en[k])CORE.en[k]=mvrEnglish[k];}
function publishMvrLanguage(l){
  const native=nativeTable(l), fallback=CORE.en||{}, dict=Object.create(null);
  for(const k of mvrCatalog){const value=l==='pt-PT'?null:(native[k]||(l==='pt-BR'?null:fallback[k]));if(typeof value==='string'&&value.trim())dict[k]=value;}
  try{const key='hap.mvr.i18n.v1:'+new URL('recorder.html',location.href).pathname;const packet=JSON.stringify({language:l,dict});if(localStorage.getItem(key)!==packet)localStorage.setItem(key,packet);}catch{}
}
""".replace('CATALOG',js(c['keys'])).replace('ENGLISH',js(c['en']))
    out=out.replace(marker,bridge+marker,1)
    marker='a95CurrentTable=t;agent.apply(effective,t);'
    assert out.count(marker)==1
    return out.replace(marker,'a95CurrentTable=t;publishMvrLanguage(effective);agent.apply(effective,t);',1)
def integrate(out):
    out=runpy.run_path(str(root/'tools/map-upgrade.py'))['upgrade'](out)
    out=runpy.run_path(str(root/'tools/suite-quality-upgrade.py'))['upgrade'](out)
    marker="style.id='hap95RecorderStyle'"
    assert out.count(marker)==1
    i=out.index(marker);a=out.rfind('<script>',0,i);b=out.index('</script>',i)+len('</script>')
    assert a>=0 and 'native local screen and microphone recording' in out[a:b] and 'getDisplayMedia' in out[a:b]
    out=out[:a]+'<script>\n'+(root/'src/mvr-launcher.js').read_text()+'\n</script>'+out[b:]
    old='frame.hapOpenRecorder=async()=>{if(a32Active())await a32Toggle();window.HAP95Recorder?.open();};'
    new='frame.hapOpenRecorder=()=>{window.HAP95Recorder?.open();};'
    assert out.count(old)==1
    return integrate_appearance(integrate_i18n(out.replace(old,new,1)))
if __name__=='__main__':
    data=(root/'assets/index.html').read_bytes()
    assert hashlib.sha256(data).hexdigest()==BASE_HASH
    out=root/'recorder-preview'
    out.mkdir(exist_ok=True)
    assert not out.is_symlink() and all(x.name in {'index.html','recorder.html'} and x.is_file() and not x.is_symlink() for x in out.iterdir())
    html=integrate(data.decode('utf-8'))
    # Release badge is presentation only; storage keys and settings are unchanged.
    old='V2.00-A.113 RC13 FIX6 · Tactical Board · 2026</title>'
    assert html.count(old)==1
    html=html.replace(old,'V2.00-A.113 RC14 FIX17 MVR Unified Preview · Tactical Board · 2026</title>',1)
    old='V2.00-A.113 · 2026</small>'
    assert html.count(old)==1
    html=html.replace(old,'V2.00-A.113 RC14 FIX17 MVR Unified Preview · 2026</small>',1)
    html=html.replace('Backup integral · A.113 RC13</summary>','Backup integral · A.113 RC14 FIX17 MVR</summary>',1)
    (out/'index.html').write_text(html,encoding='utf-8')
    (out/'recorder.html').write_bytes(recorder_bytes())
    print('PASS generated isolated GitHub Pages candidate; no deployment')
