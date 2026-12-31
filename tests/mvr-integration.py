"""Static regression: checksum, source preservation, legacy replacement and script syntax."""
from html.parser import HTMLParser
from pathlib import Path
import hashlib, subprocess, tempfile, runpy
root=Path(__file__).resolve().parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
original=root/'modules/mvr/recorder.html'
assert sha(original)=='c4bf0df0b6fb1986db7dcc462911234152205dcbffe3391e5c16d657e25cbceb'
assert sha(root/'assets/index.html')=='525f50d892b9a770c6f0f0d3701235daa0c41cce6edba540dd309ebf433cc453'
assert sha(root/'backup/Tampermonkey_RC13.txt')=='dffef9373baf411a213a4fff436b6d61a0d81bd28725ccf07cc7d8bbe736059a'
for folder,file in [('deploy-assets','private.html'),('recorder-preview','index.html')]:
    generated=(root/folder/'recorder.html').read_bytes()
    assert generated==runpy.run_path(str(root/'tools/integrate-recorder.py'))['recorder_bytes']()
    assert generated.split(b'<script>\nwindow.MVR_I18N_CONFIG=',1)[0]+b'</body>'+generated.rsplit(b'</body>',1)[1]==runpy.run_path(str(root/'tools/integrate-recorder.py'))['upgraded_recorder']().encode('utf-8')
    s=(root/folder/file).read_text()
    assert "style.id='hap95RecorderStyle'" not in s
    assert "frame.hapOpenRecorder=()=>{window.HAP95Recorder?.open();};" in s
    assert "new URL('recorder.html',location.href)" in s
    assert 'getDisplayMedia' not in s, 'old media capture retained'
class Scripts(HTMLParser):
    def __init__(self):super().__init__();self.s=[];self.active=False
    def handle_starttag(self,t,attrs):
        if t=='script':
            assert not dict(attrs).get('src'), 'Unexpected external script'
            self.active=True;self.s.append('')
    def handle_data(self,d):
        if self.active:self.s[-1]+=d
    def handle_endtag(self,t):
        if t=='script':self.active=False
p=Scripts();p.feed((root/'recorder-preview'/'recorder.html').read_text())
assert len(p.s)>=5 and 'getDisplayMedia' in p.s[0]
with tempfile.TemporaryDirectory() as d:
    for i,src in enumerate(p.s):
        f=Path(d)/f'{i}.js';f.write_text(src);subprocess.run(['node','--check',str(f)],check=True)
print('PASS MVR original source preserved and i18n additive, old recorder replaced in both generated targets, immutable backups and JS syntax')
