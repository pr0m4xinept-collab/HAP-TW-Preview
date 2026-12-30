function hapGold(c,x,y,scale,mini=false){
 const r=mini?2.45:Math.max(5,Math.min(24,scale*.46));
 c.save();c.globalAlpha=1;c.translate(x,y);c.lineJoin='round';
 c.beginPath();c.moveTo(0,-r);c.lineTo(r,0);c.lineTo(0,r);c.lineTo(-r,0);c.closePath();
 c.strokeStyle='#151b25';c.lineWidth=mini?2.5:5;c.stroke();
 c.strokeStyle='#ffda47';c.lineWidth=mini?1.25:2.4;c.stroke();
 if(mini||r<7){c.fillStyle='#ffda47';c.fillRect(-1,-1,2,2);}
 else{c.clip();c.beginPath();for(let i=-2*r;i<=2*r;i+=5){c.moveTo(i-r,r);c.lineTo(i+r,-r);}
 c.strokeStyle='#151b2599';c.lineWidth=2.6;c.stroke();c.strokeStyle='#ffdf64';c.lineWidth=1;c.stroke();}
 c.restore();
}
async function hapRefreshCore(env){
 if(env.busy())return 'busy';
 if(!env.online())return 'offline';
 if(env.current())await env.backup();
 if(env.busy())return 'busy';
 const result=await env.mirror();
 if(['updated','busy','offline'].includes(result))return result;
 if(!env.online())return 'offline';
 const direct=await env.direct();
 return result==='unchanged'&&['limited','failed'].includes(direct)?'same-'+direct:direct;
}
let hapGoldOn=true,hapRunning=false,hapPrior=null;
try{hapGoldOn=localStorage.getItem(prefix+':gold')!=='0';}catch{}
const hapRefreshDialog=make('dialog'),hapResult=make('p'),hapClose=make('button','Fechar'),hapDownload=make('button','Descarregar mapa anterior'),hapLocate=make('button','Corrigir posição'),hapPattern=make('input'),hapLabel=make('label');
hapRefreshDialog.className='hm-v107dialog hm-a37dialog';hapRefreshDialog.setAttribute('data-hap27-ignore','1');
panel.append(hapRefreshDialog);hapPattern.type='checkbox';hapPattern.checked=hapGoldOn;
hapLabel.append(hapPattern,document.createTextNode(' Destacar as minhas aldeias mesmo com filtros'));
hapPattern.onchange=()=>{hapGoldOn=hapPattern.checked;try{localStorage.setItem(prefix+':gold',hapGoldOn?'1':'0');}catch{}miniSignature='';requestDraw();};
hapClose.onclick=()=>hapRefreshDialog.close();
hapResult.setAttribute('role','status');
hapRefreshDialog.append(make('h3','Atualizar mapa'),hapResult,hapLabel,make('p','Losango dourado · aldeia do ID indicado nos dados carregados. Círculo branco · referência. O mapa anterior inclui os dados públicos. Usa Backup integral para guardar também as tuas configurações.'),hapLocate,hapDownload,hapClose);
hapLocate.onclick=()=>{hapRefreshDialog.close();parent.document.getElementById('hapHomeCheck')?.click();};
hapDownload.onclick=()=>{if(!hapPrior)return;try{a52ValidateSnapshot(hapPrior,worldHost);downloadFile('HAP-anterior-'+worldHost+'-'+hapPrior.time+'.json',JSON.stringify(hapPrior),'application/json');}catch(e){hapResult.textContent=e.message;}};
async function hapRefresh(){
 if(!hapRefreshDialog.open)hapRefreshDialog.showModal();
 if(hapRunning)return;
 hapRunning=true;hapDownload.disabled=true;hapLocate.disabled=true;hapResult.textContent='A verificar a cópia anterior e as fontes de '+worldHost+'…';
 try{
 await a63InitialLoad;
 const result=await hapRefreshCore({
 busy:()=>loading||a75Busy,online:()=>navigator.onLine!==false,current:()=>!!publishedSnapshot,
 backup:async()=>{
 const p=publishedSnapshot;
 const d=await db();
 await new Promise((ok,no)=>{const t=d.transaction('worlds','readwrite');t.oncomplete=ok;t.onabort=t.onerror=()=>no(Error('backup'));t.objectStore('worlds').put(p,worldHost+':pre-refresh');});
 if(p!==publishedSnapshot)throw Error('changed');
 hapPrior=a52Current().snapshot;
 },
 mirror:()=>a75Poll('manual'),direct:async()=>{await a75LoadCore(true);return a68LastUpdate;}
 });
 const messages={busy:'Já há uma consulta em curso.',offline:'Sem internet. Mantive o mapa.',updated:'Mapa atualizado.',unchanged:'A fonte devolveu os mesmos dados.',limited:'Consulta direta limitada a uma por hora. Mantive o mapa.',failed:'Não foi possível confirmar dados novos. Mantive o mapa.','same-limited':'Espelho sem alterações. A consulta direta tem um intervalo de uma hora.','same-failed':'Espelho sem alterações. A consulta direta falhou.'};
 const owned=data&&Number(account)>0?data.villages.filter(isMine):[];
 const own=Number(account)>0?'ID '+account+' · '+owned.length+' aldeias nos dados carregados. '+owned.slice(0,4).map(coordsText).join(', '):'Indica o ID público em Perfil para identificar as tuas aldeias.';
 hapResult.textContent=[messages[result]||'Atualização por confirmar.',result==='updated'?a37Cache:'',sourceDates?.village?'Publicação de aldeias · '+new Date(sourceDates.village).toLocaleString('pt-PT'):'Data de publicação desconhecida.',own,'Se reiniciaste e a posição continua antiga, usa Corrigir posição.'].join(' ');
 if(['updated','unchanged','same-limited','same-failed'].includes(result)&&hapRefreshDialog.open&&owned.length===1&&(!origin||origin.x!==owned[0].x||origin.y!==owned[0].y))hapHomeCheck(false);
 requestDraw();
 }catch(e){hapResult.textContent='Atualização interrompida. Verifica o espaço para a cópia local e o estado das fontes. '+String(e.message||'').slice(0,110);}
 finally{hapRunning=false;hapDownload.disabled=!hapPrior;hapLocate.disabled=false;}
}
