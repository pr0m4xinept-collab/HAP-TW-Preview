function hapHomeDecision(id,ref,live,rows){
 const norm=s=>{const m=/^(\d{1,3})\|(\d{1,3})$/.exec(String(s));return m?(+m[1])+'|'+(+m[2]):''};
 const old=norm(ref),current=norm(live);
 if(current&&+id>0)return {target:current,kind:'live'};
 if(!(+id>0))return {kind:'missing'};
 const own=rows.filter(v=>v.player===+id).map(v=>norm(v.x+'|'+v.y)).filter(Boolean);
 if(old&&own.includes(old))return {target:old,kind:'same'};
 if(own.length===1)return {kind:'candidate',target:own[0]};
 return {kind:own.length?'multiple':'none'};
}
function hapHomeCheck(explicit){
 const ctx=window.HAP_MAP_CONTEXT;
 let live='';
 try{const a=parent.HAP_LAUNCH_IDENTITY;if(a?.host===worldHost&&String(a.id)===account&&ctx.identity)live=a.coord;}catch{}
 const ref=origin?origin.x+'|'+origin.y:'';
 const result=hapHomeDecision(account,ref,live,data?.villages||[]);
 const notes={missing:'Indica o ID público do jogador ou introduz a nova coordenada.',none:'Sem aldeia confirmada para este ID. Verifica o mundo e atualiza os dados.',multiple:'Há várias aldeias. Escolhe a nova referência em Minhas aldeias ou indica X|Y.'};
 const note=notes[result.kind];
 const tell=t=>{status(t);try{const box=parent.document.getElementById('hapHomeNotice');if(box)box.textContent=t;}catch{}};
 if(note){if(explicit||Number(account)>0)tell(note);return !Number(account)&&!!ref;}
 const c=result.target;
 if(!explicit&&c===ref){tell('Referência '+c+' · '+(live?'posição do jogo':'coincide com os dados carregados. Se reiniciaste, confirma a nova posição.'));return true;}
 if(c!==ref){
 const label=result.kind==='live'?'Aldeia ativa no jogo':'Única aldeia deste jogador nos dados carregados ('+new Date(stamp).toLocaleString('pt-PT')+'). A publicação pode estar atrasada';
 const change=label+' · '+c+'. Substituir a referência '+(ref||'vazia')+'?';
 if(!confirm(change)){tell('Referência mantida. Se reiniciaste, indica a nova coordenada em Guardar e localizar.');return false;}
 try{if(!window.frameElement.hapSyncHome(worldHost,account,c))throw Error();}catch{tell('Não foi possível sincronizar o perfil. Usa Guardar e localizar.');return false;}
 a69Reference(c);
 }
 const v=data?.positions.get(c.replace('|',','));
 tell('Referência '+c+(v&&v.player===+account?' · confirmada nos dados carregados.':' · o mapa público ainda não confirma a propriedade.'));return true;
}
