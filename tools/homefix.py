from pathlib import Path
import json
base=Path(__file__).resolve().parents[1]
def patch(h):
 i=h.index('const mapperSource=')+len('const mapperSource=')
 m,n=json.JSONDecoder().raw_decode(h[i:])
 def rep(s,a,b):
  assert s.count(a)==1,(a,s.count(a))
  return s.replace(a,b)
 m=rep(m,'myButton.onclick=()=>{const c=',(base/'src/home-fix.js').read_text()+'\nmyButton.onclick=()=>{if(!hapHomeCheck(true))return;const c=')
 m=rep(m,'reference:a69Reference,','homeCheck:hapHomeCheck,reference:a69Reference,')
 m=rep(m,'const a83Home=a83Button(',(base/'src/map-refresh.js').read_text()+"\nconst hapFast=a83Button('Atualizar mapa','Update map',hapRefresh);\nconst a83Home=a83Button(")
 m=rep(m,'a82Bar.replaceChildren(a83Home,','a82Bar.replaceChildren(hapFast,a83Home,')
 m=rep(m,'drawMini(b);}',"""if(hapGoldOn)for(const v of vs)if(isMine(v)&&inside(v))hapGold(ctx,px(v.x),py(v.y),scale);drawMini(b);}""")
 m=rep(m,'}mc.drawImage(miniCache,0,0,180,180);','if(hapGoldOn)for(const v of data.villages)if(isMine(v))hapGold(c,v.x*.18,v.y*.18,1,true);}mc.drawImage(miniCache,0,0,180,180);')
 m=rep(m,"credentials:'omit',cache:'default',redirect:'error',signal","credentials:'omit',cache:'no-store',redirect:'error',signal")
 m=rep(m,'homeCheck:hapHomeCheck,','refreshMap:hapRefresh,homeCheck:hapHomeCheck,')
 h=h[:i]+json.dumps(m,ensure_ascii=True).replace('</','<\\/')+h[i+n:]
 h=rep(h,'origin.value=origin.value||live.coord||\'\';',"origin.value=live.coord||origin.value||'';")
 h=rep(h,'<button id="hapMapNewWorld"',"""<button type="button" id="hapHomeCheck">Reiniciei a aldeia</button><span id="hapHomeNotice" role="status"></span><button id="hapMapNewWorld" """.rstrip())
 h=rep(h,"get('hapMapOpen').onclick=()=>a63Run('cache');","""frame.hapSyncHome=(h,id,c)=>{
 if(h!==validateHost(host.value)||String(Number(player.value)||0)!==id||!/^\\d{1,3}\\|\\d{1,3}$/.test(c)||a63API()==null)return false;
 const record={host:h,player:id==='0'?'':id,origin:c};
 const raw=JSON.stringify(record);
 localStorage.setItem(contextKey(h,id),raw);
 if(!window.HAP_LAUNCH_IDENTITY||window.HAP_LAUNCH_IDENTITY.host!==h)localStorage.setItem(contextKey(h,'0'),raw);
 localStorage.setItem(lastKey,raw);
 origin.value=c;a51Contexts.set(h,record);active=JSON.stringify([h,record.player,c]);return true;
};
get('hapHomeCheck').onclick=()=>{
 if(a63Busy)return;
 const c=prompt('Após o reinício, indica a nova coordenada X|Y do jogo. Deixa vazio para procurar pelo ID nos dados carregados.','');
 if(c===null)return;
 if(!c.trim()){a63Run('home');return;}
 if(!/^\\d{1,3}\\|\\d{1,3}$/.test(c.trim())){msg.textContent='Coordenada inválida. Usa X|Y.';return;}
 origin.value=c.trim();get('hapHomeNotice').textContent='Referência manual. A propriedade depende da próxima publicação do mundo.';a63Run('locate');
};
for(const el of [host,player,origin])el.addEventListener('input',()=>get('hapHomeNotice').textContent='');
get('hapMapOpen').onclick=()=>a63Run('cache');""")
 h=rep(h,"if(action==='update'){msg.textContent=", "if(action==='home'){await api.ready();const ok=api.homeCheck(true);if(ok&&active===key&&origin.value.trim())api.reference(origin.value.trim());}else if(action==='update'){msg.textContent=")
 h=rep(h,"await api.update();}else if(action==='import')","await api.update();if(active===key&&['updated','unchanged'].includes(api.state().lastUpdate))api.homeCheck(false);}else if(action==='import')")
 h=rep(h,"const a73Profile=a73Button(", """a73Button('hapFreshMap','Atualizar mapa','Atualizar mapa e preservar a cópia anterior',async()=>{if(a63Busy)return;try{if(!a63API()&&!open())return;const api=await a63Wait(active);await api.refreshMap();}catch(e){a68Fail(e.message);}});const a73Profile=a73Button(""")
 return h
