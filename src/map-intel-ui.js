const hapIntelT=(pt,en)=>document.documentElement.lang.startsWith('pt')?pt:en;
const hapIntelDate=t=>new Date(t).toLocaleString(hapIntelT('pt-PT','en-GB'),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
let hapIntelHashSnapshot=null,hapIntelHashes={};
function hapIntelHistoryRow(k,id){
 const file={v:'village',p:'player',t:'ally'}[k], s=publishedSnapshot,r=i23Current(k,id);
 if(!r||!s||s.world!==worldHost||s.time!==stamp||typeof s.raw?.[file]!=='string')return null;
 if(hapIntelHashSnapshot!==s){hapIntelHashSnapshot=s;hapIntelHashes={};}
 const hash=hapIntelHashes[file]??(hapIntelHashes[file]=i23Hash(s.raw[file]));
 if(i23State.sig?.[k]!==hash)return null;
 if(sourceDates[file]&&i23State.times[k]!==sourceDates[file])return null;
 return r;
}
function hapIntelAgeText(){
 const pub=hapIntelPublication(sourceDates,stamp,Date.now());
 if(!pub)return hapIntelT('Não confirmada','Unconfirmed');
 const m=pub.minutes;
 return hapIntelT('há ','')+(m<60?m+' min':m<1440?Math.floor(m/60)+' h '+m%60+' min':Math.floor(m/1440)+' d '+Math.floor(m%1440/60)+' h')+hapIntelT('',' ago');
}
function hapIntelDuration(ms){
 const minutes=Math.max(0,Math.floor(ms/60000));
 return minutes<60?minutes+' min':minutes<1440?Math.floor(minutes/60)+' h '+minutes%60+' min':Math.floor(minutes/1440)+' d '+Math.floor(minutes%1440/60)+' h';
}
function hapIntelGrowthText(row,k){
 const g=hapIntelGrowth(row,i23State?.times?.[k]);
 if(!g)return null;
 if(g.kind==='change'){
  const rate=Number.isFinite(g.perDay)?g.perDay.toFixed(1):'0.0';
  return (g.delta>0?'+':'')+fmt(g.delta)+' '+hapIntelT('pontos','points')+' · '+rate+' '+hapIntelT('pontos/dia','points/day')+' · '+hapIntelDate(g.from)+' → '+hapIntelDate(g.to);
 }
 return hapIntelT('Sem crescimento observado durante ','No growth observed for ')+hapIntelDuration(g.span)+' · '+g.readings+' '+hapIntelT('leituras','readings');
}
function hapIntelRows(v,compact=false){
 const tr=hapIntelT, rows=[],p=data?.pm.get(v.player),t=data?.tm.get(v.ally);
 const villageGrowth=hapIntelGrowthText(hapIntelHistoryRow('v',v.id),'v');
 if(villageGrowth)rows.push([tr('Crescimento da aldeia','Village growth'),villageGrowth]);
 if(p){
  rows.push([tr('Jogador','Player'),[p.rank>0?'#'+fmt(p.rank):null,fmt(p.points)+tr(' pts',' pts'),fmt(p.villages)+tr(' aldeia(s)',' village(s)')].filter(Boolean).join(' · ')]);
  const playerGrowth=hapIntelGrowthText(hapIntelHistoryRow('p',v.player),'p');
  if(playerGrowth)rows.push([tr('Crescimento do jogador','Player growth'),playerGrowth]);
  if(t){
   rows.push([tr('Tribo','Tribe'),[t.rank>0?'#'+fmt(t.rank):null,fmt(t.members)+tr(' membros',' members'),fmt(t.reportedVillages)+tr(' aldeias',' villages')].filter(Boolean).join(' · ')]);
   const tribeGrowth=hapIntelGrowthText(hapIntelHistoryRow('t',v.ally),'t');
   if(tribeGrowth)rows.push([tr('Crescimento da tribo','Tribe growth'),tribeGrowth]);
  }
  const scores=hapIntelScores(militaryPrevious,publishedSnapshot?.raw,stamp,p.id);
  if(scores.length)rows.push([tr('Pontuação militar do jogador','Player military score'),scores.map(([k,n])=>k.toUpperCase()+' '+fmt(n)).join(' · ')]);
 }
 const c=i23Conquest(v);
 if(c)rows.push([tr('Conquista registada','Recorded conquest'),(c.kind==='barbarian'?tr('Passagem a bárbara (causa não indicada)','Became barbarian (cause unspecified)'):c.kind==='from-barbarian'?tr('Ocupação de bárbara','Barbarian captured'):tr('Mudança de proprietário','Owner change'))+' · '+hapIntelDate(c.event.time)]);
 const b=i23Battle(v),n=a24Noble(v);
 if(b&&Number.isSafeInteger(b.at)&&b.at>0)rows.push([tr('Ataque (registo manual)','Attack (manual record)'),hapIntelDate(b.at)]);
 if(n&&Number.isSafeInteger(n.at)&&n.at>0&&n.at<=Date.now())rows.push([tr('Nobre (registo manual)','Noble (manual record)'),hapIntelDate(n.at)]);
 rows.push([tr('Publicação mais antiga','Oldest publication'),hapIntelAgeText()]);
 if(!compact)rows.push([tr('Recolha local','Local collection'),hapIntelDate(stamp)]);
 return rows;
}
