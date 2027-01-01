/* A compact, searchable front door to the existing routes. No data or route logic replaced. */
(()=>{
 'use strict';
 const nav=document.getElementById('hapNav'),util=nav?.querySelector('.hap-util');
 if(!nav||!util||document.getElementById('hapModuleFinder'))return;
 const root=document.documentElement;
 const tr=(pt,en)=>window.HAP95Text?.(pt,en)||((root.lang||'pt').startsWith('pt')?pt:en);
 const node=(tag,id)=>{const el=document.createElement(tag);if(id)el.id=id;return el;};
 const routes=()=>Array.from(nav.querySelectorAll('button[data-tab],button[data-view]')).filter(e=>!e.disabled&&!e.hidden);
 const key=e=>e.dataset.tab||e.dataset.view;
 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const primary=new Set(['home','mapper','profile']);
 const aliases={home:'inicio diagnostico dashboard home',mapper:'mapa aldeias tribos map villages tribes',profile:'aldeia perfil village profile',build:'edificios construcao buildings build',growth:'economia recursos armazem economy resources warehouse',models:'modelos estrategia planejamento models planning',recruit:'recrutamento tropas troops recruitment',units:'unidades tropas units troops',travel:'viagem distancia travel distance',ops:'sniper backtime snipe nobres fakes ataques attack',reports:'relatorio batalha report battle',settings:'configuracao preferencias aparencia settings preferences appearance',help:'ajuda help',forumvoice:'voz forum leitura voice reader'};
 const find=node('button','hapModuleFinder');find.type='button';find.setAttribute('data-hap27-ignore','1');find.setAttribute('aria-haspopup','dialog');find.setAttribute('aria-controls','hapModuleDialog');util.append(find);
 const dialog=node('dialog','hapModuleDialog');
 // Keep this separate from the existing route buttons and translation observer.
 dialog.setAttribute('data-hap27-ignore','1');dialog.setAttribute('aria-labelledby','hapModuleTitle');
 const head=node('div');head.className='hap-module-head';const title=node('h2','hapModuleTitle'),close=node('button','hapModuleClose');close.type='button';head.append(title,close);
 const label=node('label','hapModuleSearchLabel');label.htmlFor='hapModuleSearch';const input=node('input','hapModuleSearch');input.type='search';input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-labelledby',label.id);
 const list=node('div','hapModuleResults');const empty=node('p','hapModuleEmpty');empty.setAttribute('role','status');empty.hidden=true;
 dialog.append(head,label,input,list,empty);document.body.append(dialog);
 function labels(){find.textContent=tr('Todos os módulos','All modules');title.textContent=tr('Abrir módulo','Open module');close.textContent=tr('Fechar','Close');label.textContent=tr('Procurar ferramenta','Find a tool');input.placeholder=tr('Mapa, construção, snipe…','Map, buildings, snipe…');empty.textContent=tr('Nenhum módulo encontrado.','No matching module.');}
 const current=e=>e.getAttribute('aria-current')==='page'||e.getAttribute('aria-pressed')==='true'||e.getAttribute('aria-selected')==='true';
 function showResults(){
   const q=norm(input.value),groups=[['home','profile','mapper'],['build','growth','models','recruit','units'],['travel','ops','reports'],['settings','help','forumvoice']];
   const names=[['Visão geral','Overview'],['Desenvolvimento','Development'],['Operações','Operations'],['Ferramentas e ajustes','Tools and settings']];
   let all=routes(),used=new Set(),count=0;list.replaceChildren();
   const add=(members,name)=>{const matches=members.filter(e=>!used.has(e)&&(!q||norm(e.textContent+' '+(aliases[key(e)]||'')).includes(q)));if(!matches.length)return;
     const group=node('section');const heading=node('h3');heading.textContent=name;group.append(heading);for(const original of matches){used.add(original);count++;const b=node('button');b.type='button';b.className='hap-module-choice';b.textContent=original.textContent.trim();
       if(current(original))b.setAttribute('aria-current','page');b.addEventListener('click',()=>{dialog.close();original.click();if(key(original)!=='mapper')window.scrollTo(0,0);});group.append(b);}
     list.append(group);
   };
   groups.forEach((g,i)=>add(g.flatMap(k=>all.filter(e=>key(e)===k)),tr(...names[i])));add(all,tr('Outros módulos','Other modules'));empty.hidden=!!count;
 }
 find.addEventListener('click',()=>{if(dialog.open)return;input.value='';labels();showResults();dialog.showModal();input.focus();});
 close.addEventListener('click',()=>dialog.close());
 input.addEventListener('input',showResults);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){const items=list.querySelectorAll('button');if(items.length===1){e.preventDefault();items[0].click();}}});
 // Close is handled by native dialog (Escape, focus restoration). No global keyboard interception.
 new MutationObserver(()=>{labels();if(dialog.open)showResults();}).observe(root,{attributes:true,attributeFilter:['lang']});
 labels();nav.classList.add('hap-compact-ready');
})();
