"""Inject only a separately tested history panel into the immutable mapper source."""
from pathlib import Path
import json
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
    return out[:start]+json.dumps(mapper,ensure_ascii=True,separators=(',',':')).replace('</','<\\/')+out[start+n:]
