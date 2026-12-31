"""Exact, additive optimisations against the immutable RC13 mapper source."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(mapper):
    def one(a,b):
        nonlocal mapper
        assert mapper.count(a)==1,a[:180]
        mapper=mapper.replace(a,b,1)
    one("const $=id=>panel.querySelector('[data-id=\"'+id+'\"]'), canvas=", (ROOT/'src/map-performance.js').read_text()+"\nconst $=hapMapControlLookup(panel), canvas=")
    # Use the actual maximum possible configured symbol radius (92px * .55 = 50.6px).
    # At ordinary zoom it is much smaller than the previous fixed 48px search radius.
    start=mapper.index('function hit(e){prepareFilter();')
    end=mapper.index('function zoom(',start)
    before=mapper[start:end]
    assert 'Math.max(7,48,.48*scale)' in before
    mapper=mapper[:start]+"""function hit(e){prepareFilter();const a=worldAt(e);if(!a||!data||!transform||a.x<-.5||a.x>999.5||a.y<-.5||a.y>999.5)return null;
 const sx=transform.sx,sy=transform.sy,scale=Math.min(sx,sy),base=Math.max(7,.48*scale),pad=Math.max(base,a91ComputeSize(scale,a91Sizes.global,200)*.55),bounds={left:a.x-pad/sx,right:a.x+pad/sx,top:a.y-pad/sy,bottom:a.y+pad/sy};
 return hapFindNearest(inView(data,bounds,0),a,sx,sy,base,pad,visible,v=>a90VillageStyle(v)?a91IconSize(v,scale)*.55:0);
}
"""+mapper[end:]
    # Avoid repeated DOM writes and translator/contrast observer work per draw.
    one("$('scaleinfo').textContent=continent(", "const scaleInfo=continent(")
    one("if(!data){a60MapNotice('empty');", "if(!data){if($('scaleinfo').textContent!==scaleInfo)$('scaleinfo').textContent=scaleInfo;a60MapNotice('empty');")
    one("$('scaleinfo').textContent+=' · '+shown", "const fullScaleInfo=scaleInfo+' · '+shown")
    one("a60MapNotice(shown?'ready':vs.some(inside)?'filtered':'area');", "if($('scaleinfo').textContent!==fullScaleInfo)$('scaleinfo').textContent=fullScaleInfo;a60MapNotice(shown?'ready':vs.some(inside)?'filtered':'area');")
    # Eliminate unconditional geometry reads and style writes every 150ms while
    # annotations are disabled, the panel hidden, or the document backgrounded.
    one("function sync(){const r=canvas.getBoundingClientRect(),w=viewport().innerWidth,h=viewport().innerHeight;const active=enabled&&!panel.hidden&&!dashboardOpen&&!strategyOpen&&!travelOpen&&!activityOpen&&canvas.getClientRects().length&&r.width>0&&r.height>0;host.style.display=active?'block':'none';if(!active){last='';return;}",
        "function sync(){if(!enabled||panel.hidden||dashboardOpen||strategyOpen||travelOpen||activityOpen||document.hidden){if(host.style.display!=='none')host.style.display='none';last='';return;}const r=canvas.getBoundingClientRect(),w=viewport().innerWidth,h=viewport().innerHeight;const active=r.width>0&&r.height>0,display=active?'block':'none';if(host.style.display!==display)host.style.display=display;if(!active){last='';return;}")
    one("svg.style.clipPath=`inset(${Math.max(0,r.top)}px ${Math.max(0,w-r.right)}px ${Math.max(0,h-r.bottom)}px ${Math.max(0,r.left)}px)`;const sig=", "const clipPath=`inset(${Math.max(0,r.top)}px ${Math.max(0,w-r.right)}px ${Math.max(0,h-r.bottom)}px ${Math.max(0,r.left)}px)`;if(svg.style.clipPath!==clipPath)svg.style.clipPath=clipPath;const sig=")
    return mapper
