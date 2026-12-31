function hapAffiliationPanel(before,after,center,radius){
 const section=uiMake('details','','hm-a51result');section.id='hapAffiliationHistory';section.open=true;
 section.append(make('summary','Alterações de tribo por jogador'));
 const r=hapAffiliationDiff(before,after,center,radius);
 const quality={published:'Publicações de jogadores em ordem cronológica.',same:'Mesma publicação de jogadores.',conflict:'Datas de jogadores incompatíveis: comparação suspensa.',unverified:'Datas de jogadores não confirmadas: diferenças entre ficheiros, sem hora confirmada.'};
 section.append(uiMake('p',quality[r.chronology],'hm-note'));
 if(r.chronology==='conflict')return section;
 const labels={joined:'Entrou numa tribo',left:'Ficou sem tribo',transfer:'Mudou de tribo',unconfirmed:'Relação por confirmar'};
 const grid=uiMake('div','','hm-a51grid');
 for(const [k,n] of Object.entries(r.counts)){const row=uiMake('div','','hm-a51stat');row.append(make('span',labels[k]),make('strong',fmt(n)));grid.append(row);}
 section.append(grid,uiMake('p','Contagem por ID. A ausência num ficheiro não prova abandono. São diferenças entre publicações, não eventos em tempo real.','hm-note'));
 const tribe=(id,d)=>id===0?'Sem tribo':(d.tm.get(id)?.tag||'#'+id);
 if(!r.rows.length)section.append(make('p','Sem alterações de tribo confirmáveis entre os ficheiros.'));
 else for(const row of r.rows.slice(0,100)){
  const line=uiMake('div','','hm-a51result');
  line.append(make('strong',row.name+' (#'+row.id+')'),make('p',tribe(row.from,before.data)+' → '+tribe(row.to,after.data)+' · '+labels[row.kind]));section.append(line);
 }
 if(r.rows.length>100)section.append(make('p','Primeiros 100 jogadores; total: '+fmt(r.rows.length)));
 return section;
}
