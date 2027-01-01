"""Conservative intelligence display; no storage key or map/marker changes."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def upgrade(mapper):
    def one(a,b):
        nonlocal mapper
        assert mapper.count(a)==1,a[:180]
        mapper=mapper.replace(a,b,1)
    def line(prefix,new):
        old=[x for x in mapper.splitlines() if x.startswith(prefix)]
        assert len(old)==1,prefix
        one(old[0],new)
    # Keep hash paired with retained history (not with a rejected older snapshot).
    one("if(same){rows[k]=old.rows[k];","if(same){sig[k]=old.sig[k];rows[k]=old.rows[k];")
    one("if(old?.times[k]&&at<=old.times[k]){rows[k]=old.rows[k];","if(old?.times[k]&&at<=old.times[k]){sig[k]=old.sig[k];rows[k]=old.rows[k];")
    line('function a24Summary(v){',(ROOT/'src/map-intel.js').read_text()+'\n'+(ROOT/'src/map-intel-ui.js').read_text()+'\nfunction a24Summary(v){return hapIntelRows(v);}')
    line('i23Tooltip=function(v){',"i23Tooltip=function(v){if(!i23Prefs.hover)return '';return '\\n'+hapIntelRows(v,true).map(x=>x.join(': ')).join('\\n')+'\\n'+hapIntelT('Clica para ver detalhes.','Click for details.');};")
    one("['activity','Atividade do jogador']","['activity','Alterações observadas do jogador']")
    line('function a24Activity(v){',"function a24Activity(v){const r=hapIntelHistoryRow('p',v.player);return r?.[6]>0&&r[6]<=Date.now()?Math.max(0,(Date.now()-r[6])/HOUR):null;}")
    # Show recorded data only; preserve manual-entry controls and complete history.
    one("i23Line(body,'Última conquista',i23ConquestText(v));const o=","if(i23Conquest(v))i23Line(body,'Conquista registada',i23ConquestText(v));const o=")
    one("i23Line(body,'Última conquista',i23ConquestText(v));const r=i23Battle(v);i23Line(body,'Último ataque registado manualmente',r?i23FmtDate(r.at)+' · '+r.note:'Sem registo');","if(i23Conquest(v))i23Line(body,'Conquista registada',i23ConquestText(v));const r=i23Battle(v);if(r)i23Line(body,'Ataque registado manualmente',i23FmtDate(r.at)+' · '+r.note);")
    one("i23Line(card,'Último registo',n?i23FmtDate(n.at)+' · '+n.note:'Desconhecida');","if(n)i23Line(card,'Último registo',i23FmtDate(n.at)+' · '+n.note);")
    one("for(const [k,n] of [['oda','Ataque (ODA)'],['odd','Defesa (ODD)'],['ods','Apoio (ODS)']]){const val=militaryPrevious?.metrics[k]?.get(p.id);i23Line(body,n,val===undefined?'Não disponível':fmt(val));const age=observedAge(metricIndexes[k],p.id);if(age!==null)i23Line(body,'Último aumento observado ('+k.toUpperCase()+')',i23H(age)+' à data da recolha');}","for(const [k,val] of hapIntelScores(militaryPrevious,publishedSnapshot?.raw,stamp,p.id))i23Line(body,'Pontuação '+k.toUpperCase()+' (jogador)',fmt(val)+(sourceDates[k]?' · '+hapIntelDate(sourceDates[k]):''));")
    for entity in ('p','t'):
        one(f"i23Line(body,'Classificação',{entity}.rank||'Não disponível');",f"if({entity}.rank>0)i23Line(body,'Classificação',{entity}.rank);")
    one("function i23History(parent,k,id){const r=i23Current(k,id)","function i23History(parent,k,id){const r=hapIntelHistoryRow(k,id)")
    # Detail tab already has village/player/tribe/battle tabs. Avoid repeating entire tooltip.
    one("if(i23Tab==='v'){const card=uiMake('div','','hm-a24summary');for(const [k,val] of a24Summary(v))i23Line(card,k,val);body.prepend(card);}","if(i23Tab==='v')i23Line(body,'Publicação mais antiga',hapIntelAgeText());")
    # Keep ID and evidence/source provenance without repeating player/tribe/conquest rows.
    line('const rc4Detail=selectVillage;',"""const rc4Detail=selectVillage;selectVillage=function(v){rc4Detail(v);const player=data?.pm.get(v.player),d=$('detail');if(v.ally===-2)d.append(make('p',player?'Tribo #'+player.ally+' sem registo no ficheiro de tribos — identidade por confirmar.':'Proprietário #'+v.player+' sem registo no ficheiro de jogadores — identidade por confirmar.','hm-note'));d.append(make('p','ID '+v.id+' · '+v.k+' · '+rc5SourceLabel(rc5Origin),'hm-note'));const dates=[['Aldeia','village'],['Jogador','player'],['Tribo','ally']].filter(([n,k])=>sourceDates[k]).map(([n,k])=>n+': '+hapIntelDate(sourceDates[k]));if(dates.length)d.append(make('p',dates.join(' | '),'hm-note'));};""")
    # Keep the actual distance from the chosen reference in the quick card.
    one("fmt(v.points)+' pontos','hm-note'));for(const [k,val] of a24Summary(v))","fmt(v.points)+' pontos'+(origin?' · '+dist(origin,v).toFixed(2)+' campos da origem':''),'hm-note'));for(const [k,val] of a24Summary(v))")
    # Compact footer: actual source publication age, never fetch age.
    one("const elapsed=Math.max(0,Math.floor((Date.now()-stamp)/60000));parts.push(tr('Dados: há ','Data: ')+elapsed+' min'+tr('',' ago'));","parts.push(tr('Publicação: ','Publication: ')+hapIntelAgeText());")
    one("/^(Dados:|Data:)/.test(x)","/^(Publicação:|Publication:)/.test(x)")
    # Retain saved mark notes in full detail, limit only mouse-over.
    one("m.note.slice(0,200)","m.note.slice(0,80)+(m.note.length>80?'…':'')")
    return mapper
