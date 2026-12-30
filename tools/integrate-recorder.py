"""Replace only the legacy screen-recorder script in a generated suite; preserve source."""
from pathlib import Path
import hashlib
root=Path(__file__).resolve().parents[1]
MVR_HASH='c4bf0df0b6fb1986db7dcc462911234152205dcbffe3391e5c16d657e25cbceb'
BASE_HASH='525f50d892b9a770c6f0f0d3701235daa0c41cce6edba540dd309ebf433cc453'
def recorder_bytes():
    raw=(root/'modules/mvr/recorder.html').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==MVR_HASH,'MVR source changed; review and update checksum explicitly.'
    return raw
def integrate(out):
    marker="style.id='hap95RecorderStyle'"
    assert out.count(marker)==1
    i=out.index(marker);a=out.rfind('<script>',0,i);b=out.index('</script>',i)+len('</script>')
    assert a>=0 and 'native local screen and microphone recording' in out[a:b] and 'getDisplayMedia' in out[a:b]
    out=out[:a]+'<script>\n'+(root/'src/mvr-launcher.js').read_text()+'\n</script>'+out[b:]
    old='frame.hapOpenRecorder=async()=>{if(a32Active())await a32Toggle();window.HAP95Recorder?.open();};'
    new='frame.hapOpenRecorder=()=>{window.HAP95Recorder?.open();};'
    assert out.count(old)==1
    return out.replace(old,new,1)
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
    html=html.replace(old,'V2.00-A.113 RC14 MVR Preview · Tactical Board · 2026</title>',1)
    old='V2.00-A.113 · 2026</small>'
    assert html.count(old)==1
    html=html.replace(old,'V2.00-A.113 RC14 MVR Preview · 2026</small>',1)
    html=html.replace('Backup integral · A.113 RC13</summary>','Backup integral · A.113 RC14 MVR</summary>',1)
    (out/'index.html').write_text(html,encoding='utf-8')
    (out/'recorder.html').write_bytes(recorder_bytes())
    print('PASS generated isolated GitHub Pages candidate; no deployment')
