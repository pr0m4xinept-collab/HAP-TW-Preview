import {Auth,Fault,requireThat as need,settings,random,digest,now,uuid,email,username,seal,openSeal} from './auth.mjs';
import {portalPage,portalScript,portalCSS,appShield} from './ui.mjs';

const COOKIE='__Host-hap_session',PENDING='__Host-hap_pending', MAX=8*3600, PENDING_TTL=600;
const query=(db,sql,...args)=>db.prepare(sql).bind(...args);
const one=(db,sql,...args)=>query(db,sql,...args).first();
const all=async(db,sql,...args)=>(await query(db,sql,...args).all()).results;
const run=(db,sql,...args)=>query(db,sql,...args).run();
const changed=r=>r.meta.changes>0;
const isAdmin=(env,s)=>s.id===env.ADMIN_ID&&s.email===email(env.ADMIN_EMAIL);
const safeId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s);
const str=(s,max=100)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const flag=x=>x===true?1:0;
const opaqueCookie=(r,name)=>{const a=(r.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));return a.length===1&&safeId(a[0].slice(name.length+1))?a[0].slice(name.length+1):null;};
const cookie=(name,v,age)=>name+'='+v+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict';
function headers(type='application/json; charset=utf-8'){
  return new Headers({'Content-Type':type,'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=(), display-capture=()','Strict-Transport-Security':'max-age=31536000','Cross-Origin-Resource-Policy':'same-origin'});
}
const PORTAL_CSP="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
function response(body,status=200,type='application/json; charset=utf-8',cookies=[],extra={}){
  const h=headers(type);for(const [k,v] of Object.entries(extra))h.set(k,v);
  for(const c of cookies)h.append('Set-Cookie',c);
  if(type.startsWith('application/json'))body=JSON.stringify(body);
  return new Response(body,{status,headers:h});
}
const json=(body,status=200,cookies=[])=>response(body,status,'application/json; charset=utf-8',cookies);
const html=(body,csp=PORTAL_CSP)=>response(body,200,'text/html; charset=utf-8',[],{'Content-Security-Policy':csp});
const redirect=(url,cookies=[])=>response(null,303,'text/plain',cookies,{Location:url});
async function body(r,max=280000){
  need(r.headers.get('Content-Type')?.split(';')[0]==='application/json',415,'Formato inválido.');
  const l=r.headers.get('Content-Length');need(!l||Number(l)<=max,413,'Pedido demasiado grande.');
  const reader=r.body?.getReader();need(reader,400);let size=0;const chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();throw new Fault(413,'Pedido demasiado grande.');}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
  let x;try{x=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new Fault(400,'JSON inválido.');}
  need(x&&typeof x==='object'&&!Array.isArray(x),400);return x;
}
const audit=(db,who,event,subject=null)=>run(db,'INSERT INTO audit(ts,actor,event,subject) VALUES(?,?,?,?)',now(),who,event,subject);
async function limit(db,key,max,seconds){
  const t=now(),id=await digest(key);
  const x=await one(db,'INSERT INTO limits(id,n,until) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=CASE WHEN until<=? THEN 1 ELSE n+1 END, until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING n',id,t+seconds,t,t);
  need(x&&x.n<=max,429,'Demasiadas tentativas. Tenta mais tarde.');
}
async function authLimit(db,r,key,mail=''){
  // CF-Connecting-IP is supplied by the edge. Never trust arbitrary X-Forwarded-For.
  await limit(db,key+':ip:'+(r.headers.get('CF-Connecting-IP')||'unknown'),30,600);
  if(mail)await limit(db,key+':mail:'+mail,12,600);
}
async function member(db,env,id,mail){
  const a=await one(db,'SELECT * FROM accounts WHERE id=? AND email=? AND active=1',id,mail);
  const p=await one(db,'SELECT paused FROM settings WHERE id=1');
  return a&&(isAdmin(env,a)||p?.paused===0)?a:null;
}
async function session(db,env,r,scope){
  const raw=opaqueCookie(r,COOKIE);if(!raw)return null;const h=await digest(raw),t=now();
  const s=await one(db,`SELECT a.*,s.hash,s.expires,s.scope,s.parent FROM sessions s JOIN accounts a ON a.id=s.uid
    LEFT JOIN sessions p ON p.hash=s.parent WHERE s.hash=? AND s.scope=? AND s.revoked=0 AND s.expires>? AND a.active=1
    AND (s.scope='portal' OR (p.scope='portal' AND p.uid=s.uid AND p.revoked=0 AND p.expires>?))`,h,scope,t,t);
  return s&&await member(db,env,s.id,s.email)?{...s,admin:isAdmin(env,s)}:null;
}
async function mustSession(db,e,r,scope='portal'){const s=await session(db,e,r,scope);need(s,401,'Inicia sessão.');return s;}
function admin(s){need(s.admin,403,'Apenas o administrador.');}
async function getInvitation(db,code,mail){if(!safeId(code))return null;return one(db,"SELECT * FROM invites WHERE hash=? AND email=? AND status='ready' AND expires>?",await digest(code),mail,now());}
async function pending(db,e,r){
  const p=opaqueCookie(r,PENDING);need(p,401,'Reinicia a autenticação.');const h=await digest(p);
  const x=await one(db,'SELECT * FROM pending WHERE hash=? AND expires>?',h,now());need(x,401,'Autenticação expirada.');
  return {...x,token:await openSeal(x.encrypted,e.PENDING_KEY,h)};
}
async function beginPending(db,e,r,a,token,identity,invite=null,passwordSet=true,purpose=invite?'invite':'login',mailVerified=false){
  const m=await member(db,e,identity.id,identity.email);
  const allowedAdmin=isAdmin(e,identity);
  need(m||allowedAdmin||invite,403,'Acesso não autorizado.');
  const raw=random(),h=await digest(raw),old=opaqueCookie(r,PENDING),ttl=mailVerified?PENDING_TTL:300;
  if(old)await run(db,'DELETE FROM pending WHERE hash=?',await digest(old));
  await run(db,'INSERT INTO pending(hash,uid,email,encrypted,invite_hash,expires,password_set,purpose,email_verified) VALUES(?,?,?,?,?,?,?,?,?)',h,identity.id,identity.email,await seal(token,e.PENDING_KEY,h),invite?.hash||null,now()+ttl,passwordSet?1:0,purpose,mailVerified?1:0);
  return json({step:!mailVerified?'email':purpose==='recover'||passwordSet?'mfa':'password',recovery:purpose==='recover',factors:identity.factors.filter(f=>f.status==='verified'&&f.factor_type==='totp').map(f=>({id:f.id,name:f.friendly_name||'Autenticador'}))},200,[cookie(PENDING,raw,ttl)]);
}
async function complete(db,e,r,p,a,token){
  const user=await a.identity(token,true);need(user.id===p.uid&&user.email===p.email&&p.password_set===1&&p.email_verified===1,403,'Identidade inválida.');
  const raw=random(),h=await digest(raw),t=now();
  // One pending authentication may issue only one portal session. All membership checks
  // are repeated inside the same primary database transaction as session creation.
  const statements=[];
  if(isAdmin(e,user)){
    statements.push(query(db,"INSERT OR IGNORE INTO accounts(id,email,nickname,active,can_create,created,username) VALUES(?,?,'Administrador',1,1,?,?)",user.id,user.email,t,username(e.ADMIN_USERNAME)));
  }else if(p.invite_hash){
    statements.push(query(db,"UPDATE invites SET status='claimed',claim=?,claimed_by=? WHERE hash=? AND email=? AND status='ready' AND expires>? AND EXISTS(SELECT 1 FROM pending WHERE hash=? AND expires>?) AND (SELECT paused FROM settings WHERE id=1)=0 AND NOT EXISTS(SELECT 1 FROM accounts WHERE id=? OR email=?)",h,user.id,p.invite_hash,user.email,t,p.hash,t,user.id,user.email));
    statements.push(query(db,"INSERT INTO accounts(id,email,nickname,can_create,created,username) SELECT ?,email,nickname,can_create,?,CASE WHEN length(trim(nickname)) BETWEEN 3 AND 64 AND lower(trim(nickname)) NOT GLOB '*[^a-z0-9_.-]*' AND substr(lower(trim(nickname)),1,1) GLOB '[a-z0-9]' AND lower(trim(nickname)) NOT LIKE 'hap-%' AND lower(trim(nickname))<>? AND NOT EXISTS(SELECT 1 FROM accounts WHERE username=lower(trim(invites.nickname))) THEN lower(trim(nickname)) ELSE ? END FROM invites WHERE hash=? AND claim=? AND claimed_by=?",user.id,t,username(e.ADMIN_USERNAME),'hap-'+user.id.replace(/-/g,''),p.invite_hash,h,user.id));
  }
  statements.push(query(db,`INSERT INTO sessions(hash,uid,scope,expires,created)
    SELECT ?,a.id,'portal',?,? FROM accounts a WHERE a.id=? AND a.email=? AND a.active=1
    AND (a.id=? OR (SELECT paused FROM settings WHERE id=1)=0)
    AND EXISTS(SELECT 1 FROM pending WHERE hash=? AND expires>?)`,h,t+MAX,t,user.id,user.email,e.ADMIN_ID,p.hash,t));
  statements.push(query(db,'DELETE FROM pending WHERE hash=?',p.hash));
  await db.batch(statements);
  const made=await one(db,'SELECT hash FROM sessions WHERE hash=?',h);need(made,403,'Convite expirado, utilizado ou acesso revogado.');
  await run(db,'UPDATE accounts SET last_login=? WHERE id=?',t,user.id);
  await audit(db,user.id,'login');
  await a.logout(token); // session authorization is now entirely HAP's revocable opaque cookie.
  return json({ok:true},200,[cookie(COOKIE,raw,MAX),cookie(PENDING,'',0)]);
}
function validatePlan(x){
  need(x&&str(x.title,100)&&!['__proto__','constructor','prototype'].includes(x.title.trim())&&typeof x.world==='string'&&/^[a-z0-9-]+\.(?:tribalwars\.[a-z.]+|tribalwars2\.[a-z.]+|tribalwars\.com\.pt|tribalwars\.com\.br|die-staemme\.de|guerretribale\.fr|guerra-tribal\.es|plemiona\.pl|klanhaboru\.hu|tribalwars\.net|triburile\.ro|tribalwars\.nl|tribalwars\.se|tribalwars\.dk|tribalwars\.no|tribalwars\.fi|tribalwars\.ch|tribalwars\.gr)$/i.test(x.world)&&x.world.length<100,400,'Indica título e mundo válido.');
  need(Array.isArray(x.objects)&&x.objects.length<=500,400,'Até 500 marcações por plano.');
  const out=[];
  for(const o of x.objects){
    need(o&&['pen','arrow','rect','circle','note','mark'].includes(o.type)&&['world','screen'].includes(o.space)&&/^#[0-9a-f]{6}$/i.test(o.color)&&Array.isArray(o.points)&&o.points.length>0&&o.points.length<=20000&&o.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&(o.space==='world'?v>=-1000&&v<=2000:v>=0&&v<=1))),400,'Marcações inválidas.');
    need([2,4,8].includes(o.width),400);
    const known=new Set(['type','space','color','width','points','id','text','style','operation','responsible','owner','category','priority','deadline','created','referenceScale','opacity','fontScale','smoothing','sizeScale','fillOpacity']);need(Object.keys(o).every(k=>known.has(k)),400,'Este plano contém propriedades de uma versão não suportada. O original foi preservado.');const v={type:o.type,space:o.space,color:o.color,width:o.width,points:o.points};
    for(const k of ['id','text','style','operation','responsible','owner','category','priority','deadline','created'])if(o[k]!==undefined){need(typeof o[k]==='string'&&o[k].length<=500,400);v[k]=o[k];}
    for(const k of ['referenceScale','opacity','fontScale','smoothing','sizeScale','fillOpacity'])if(o[k]!==undefined){need(typeof o[k]==='number'&&Number.isFinite(o[k])&&Math.abs(o[k])<=100000,400);v[k]=o[k];}
    need(v.style===undefined||({pen:['smooth','territory','curve'],note:['balloon']}[v.type]||[]).includes(v.style),400,'Estilo inválido.');need(v.smoothing===undefined||v.smoothing>=0&&v.smoothing<=100,400);need(v.fontScale===undefined||v.fontScale>=.5&&v.fontScale<=3,400);need(v.fillOpacity===undefined||v.fillOpacity>=0&&v.fillOpacity<=.8,400);need(v.referenceScale===undefined||v.referenceScale>0,400);out.push(v);
  }
  const content=JSON.stringify(out);need(new TextEncoder().encode(content).length<=240000,413,'Plano excede 240 KB; divide-o em planos menores.');
  return {title:x.title.trim(),world:x.world.toLowerCase(),content};
}
async function permissions(db,s,id){
  const p=await one(db,'SELECT id,owner,title,world,version,updated FROM plans WHERE id=?',id);
  if(!p)return null;
  if(s.admin||p.owner===s.id)return {...p,edit:true,export:true};
  const acl=await one(db,`SELECT count(*) n,max(edit) edit,max(export) export FROM plan_acl WHERE pid=? AND ((kind='user' AND target=?) OR (kind='group' AND target IN(SELECT gid FROM group_members WHERE uid=?)))`,id,s.id,s.id);
  return acl.n?{...p,edit:!!acl.edit,export:!!acl.export}:null;
}
async function launch(db,e,s){
  const grant=random();
  await run(db,'INSERT INTO launches(hash,parent,expires) VALUES(?,?,?)',await digest(grant),s.hash,now()+60);
  return {grant,origin:e.APP_ORIGIN};
}
const planFence=`EXISTS(SELECT 1 FROM sessions ss JOIN accounts aa ON aa.id=ss.uid LEFT JOIN sessions pp ON pp.hash=ss.parent
 WHERE ss.hash=? AND ss.uid=? AND ss.scope=? AND ss.revoked=0 AND ss.expires>? AND aa.active=1
 AND (aa.id=? OR (SELECT paused FROM settings WHERE id=1)=0)
 AND (ss.scope='portal' OR (pp.scope='portal' AND pp.uid=ss.uid AND pp.revoked=0 AND pp.expires>?)))`;
const fenceArgs=(e,s,t)=>[s.hash,s.id,s.scope,t,e.ADMIN_ID,t];
const editFence=`(?=1 OR owner=? OR EXISTS(SELECT 1 FROM plan_acl a WHERE a.pid=plans.id AND a.edit=1 AND ((a.kind='user' AND a.target=?) OR (a.kind='group' AND a.target IN(SELECT gid FROM group_members WHERE uid=?)))))`;
async function plansApi(req,e,db,path,s,x){
  const t=now();
  if(req.method==='GET'&&path==='/api/plans'){
    const world=new URL(req.url).searchParams.get('world');const rows=await all(db,`SELECT p.id,p.owner,p.title,p.world,p.version,p.updated, CASE WHEN ?=1 OR p.owner=? THEN 1 ELSE MAX(COALESCE(a.edit,0)) END AS edit, CASE WHEN ?=1 OR p.owner=? THEN 1 ELSE MAX(COALESCE(a.export,0)) END AS export FROM plans p LEFT JOIN plan_acl a ON a.pid=p.id AND ((a.kind='user' AND a.target=?) OR (a.kind='group' AND a.target IN (SELECT gid FROM group_members WHERE uid=?))) WHERE (?=1 OR p.owner=? OR a.pid IS NOT NULL) AND (? IS NULL OR p.world=?) GROUP BY p.id ORDER BY p.updated DESC LIMIT 500`,flag(s.admin),s.id,flag(s.admin),s.id,s.id,s.id,flag(s.admin),s.id,world,world);return json(rows);
  }
  if(req.method==='POST'&&path==='/api/plans'){
    need(s.admin||s.can_create,403,'Sem permissão para criar planos.');const p=validatePlan(x),id=crypto.randomUUID();
    const created=await run(db,`INSERT INTO plans(id,owner,title,world,content,updated) SELECT ?,?,?,?,?,? WHERE ${planFence} AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND (can_create=1 OR ?=1))`,id,s.id,p.title,p.world,p.content,t,...fenceArgs(e,s,t),s.id,flag(s.admin));need(changed(created),403,'Acesso revogado ou sem permissão.');await audit(db,s.id,'plan_created',id);return json({id},201);
  }
  const revision=path.match(/^\/api\/plans\/([0-9a-f-]{36})\/(history|restore)$/);
  if(revision){
    need(e.MODE==='portal',404,'Não encontrado.');
    const id=revision[1],p=await permissions(db,s,id);need(p&&(s.admin||p.owner===s.id),404,'Histórico indisponível.');
    if(revision[2]==='history'&&req.method==='GET'){
      return json(await all(db,'SELECT version,title,updated FROM plan_revisions WHERE pid=? ORDER BY version DESC LIMIT 100',id));
    }
    need(revision[2]==='restore'&&req.method==='POST',405);
    need(Number.isInteger(x.version)&&Number.isInteger(x.restoreVersion)&&x.restoreVersion>0&&x.restoreVersion<x.version,400,'Revisão inválida.');
    const prev=await one(db,'SELECT title,content FROM plan_revisions WHERE pid=? AND version=?',id,x.restoreVersion);
    need(prev,404,'Revisão indisponível.');
    const ok=await run(db,`UPDATE plans SET title=?,content=?,version=version+1,updated=? WHERE id=? AND version=? AND ${planFence} AND (?=1 OR owner=?)`,prev.title,prev.content,t,id,x.version,...fenceArgs(e,s,t),flag(s.admin),s.id);
    need(changed(ok),409,'O plano foi alterado; atualiza antes de restaurar.');await audit(db,s.id,'plan_restored',id);return json({ok:true,version:x.version+1});
  }
  const match=path.match(/^\/api\/plans\/([0-9a-f-]{36})(?:\/(export))?$/);
  if(match){
    const id=match[1],p=await permissions(db,s,id);need(p,404,'Plano indisponível.');
    if(req.method==='GET'){
      need(!match[2]||p.export,403,'Exportação não autorizada.');
      if(!match[2]&&new URL(req.url).searchParams.get('check')==='1')return json({...p,history:s.admin||p.owner===s.id,watermark:s.nickname+' · '+s.id.slice(0,8)+' · '+new Date().toISOString()});
      const q=await one(db,'SELECT content FROM plans WHERE id=?',id);need(q,404);
      await audit(db,s.id,match[2]?'plan_exported':'plan_viewed',id);
      if(match[2])return response({format:'HAP-strategy-1',world:p.world,active:p.title,plans:{[p.title]:JSON.parse(q.content)}},200,'application/json; charset=utf-8',[],{'Content-Disposition':'attachment; filename="HAP-strategy.json"'});
      return json({...p,history:s.admin||p.owner===s.id,objects:JSON.parse(q.content),watermark:s.nickname+' · '+s.id.slice(0,8)+' · '+new Date().toISOString()});
    }
    need(!match[2]&&p.edit,403,'Sem permissão para editar.');const v=validatePlan(x);
    need(Number.isInteger(x.version)&&x.version>0&&v.world===p.world,400,'Mundo/versão inválidos.');
    const result=await run(db,`UPDATE plans SET title=?,content=?,version=version+1,updated=? WHERE id=? AND version=? AND ${planFence} AND ${editFence}`,v.title,v.content,t,id,x.version,...fenceArgs(e,s,t),flag(s.admin),s.id,s.id,s.id);
    need(changed(result),409,'Plano alterado por outro utilizador. Atualiza antes de editar.');await audit(db,s.id,'plan_updated',id);return json({ok:true,version:p.version+1});
  }
  throw new Fault(404,'Não encontrado.');
}
async function app(req,e,db,path){
  if(path==='/enter'&&req.method==='POST'){
    need(e.ASSETS,503,'Aplicação por configurar.');
    need(req.headers.get('Origin')===e.PORTAL_ORIGIN,403,'Origem inválida.');
    need(req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'),415);
    // Limit cross-origin form body before parsing.
    const l=req.headers.get('Content-Length');need(!l||Number(l)<=256,413);
    const reader=req.body.getReader();let raw='',size=0;for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>256){await reader.cancel();throw new Fault(413,'Pedido demasiado grande.');}raw+=new TextDecoder().decode(x.value);}
    const fields=new URLSearchParams(raw),grant=fields.get('grant'),destination=fields.get('destination')||'suite';need(safeId(grant)&&['suite','mvr'].includes(destination),403);
    const g=await digest(grant),token=random(),h=await digest(token),t=now();
    await db.batch([
      query(db,`UPDATE launches SET consumed=? WHERE hash=? AND consumed IS NULL AND expires>? AND EXISTS(SELECT 1 FROM sessions s JOIN accounts a ON a.id=s.uid WHERE s.hash=launches.parent AND s.scope='portal' AND s.revoked=0 AND s.expires>? AND a.active=1 AND (a.id=? OR (SELECT paused FROM settings WHERE id=1)=0))`,h,g,t,t,e.ADMIN_ID),
      query(db,`INSERT INTO sessions(hash,uid,scope,parent,expires,created) SELECT ?,s.uid,'app',s.hash,s.expires,? FROM launches l JOIN sessions s ON l.parent=s.hash WHERE l.hash=? AND l.consumed=?`,h,t,g,h)
    ]);
    const result=await one(db,'SELECT expires FROM sessions WHERE hash=?',h);need(result,403,'Convite de abertura inválido ou expirado.');
    return response('<!doctype html><meta charset=utf-8><title>Acesso autorizado</title><p>Acesso confirmado.</p>'+ (destination==='mvr'?'<a href="/recorder.html">Abrir Gravador MVR</a>':'<a href="/">Abrir Tactical Suite</a>'),200,'text/html; charset=utf-8',[cookie(COOKIE,token,Math.max(1,result.expires-t))],{'Content-Security-Policy':PORTAL_CSP});
  }
  if(path==='/session'&&req.method==='GET'){
    const s=await mustSession(db,e,req,'app');return json({ok:true,id:s.id,nickname:s.nickname,portal:e.PORTAL_ORIGIN,canCreate:!!s.can_create||s.admin});
  }
  if(path==='/map-api/plans'||path.startsWith('/map-api/plans/')){
    need(req.method==='GET'||req.method==='POST',405);
    if(req.method==='POST')need(req.headers.get('Origin')===e.APP_ORIGIN,403,'Origem inválida.');
    const s=await mustSession(db,e,req,'app'),x=req.method==='POST'?await body(req):{};
    return plansApi(req,e,db,path.replace('/map-api/','/api/'),s,x);
  }
  if(path==='/shield.js'&&req.method==='GET'){
    await mustSession(db,e,req,'app');return response(appShield,200,'text/javascript; charset=utf-8');
  }
  need(req.method==='GET'||req.method==='HEAD',405);
  const s=await session(db,e,req,'app');
  if(!s)return redirect(e.PORTAL_ORIGIN+'/');
  if(path==='/recorder.html'){
    need(e.ASSETS,503,'Gravador por configurar.');
    const r=await e.ASSETS.fetch(new Request(e.APP_ORIGIN+'/recorder.html',{method:'GET',redirect:'manual'}));
    need(r.ok,503,'Gravador indisponível.');
    const h=headers('text/html; charset=utf-8');
    // Capture is allowed only on this explicit top-level module, never on the map or portal.
    h.set('Permissions-Policy','camera=(self), microphone=(self), display-capture=(self), geolocation=()');
    h.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline' blob: data:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; worker-src blob:; frame-src blob: data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    // Local recordings are not server data. Do not lock the recorder mid-capture on session
    // expiration: it must remain possible to stop and save. A new navigation requires login.
    // The local profile guard matches the map's protection against accidental account switching.
    const identity=JSON.stringify(s.id);
    const guard='<script>(()=>{try{const id='+identity+',key="hap_rc14_account",old=localStorage.getItem(key);if(!old||old===id){localStorage.setItem(key,id);return;}}catch{}document.documentElement.style.visibility="hidden";window.stop();location.replace("/");})();</script>';
    const page=new HTMLRewriter().on('head',{element(el){el.prepend(guard,{html:true});}}).transform(new Response(r.body,{headers:h}));
    return req.method==='HEAD'?new Response(null,{status:200,headers:h}):page;
  }
  need(path==='/'||path==='/index.html',404,'Não encontrado.');
  const r=await e.ASSETS.fetch(new Request(e.APP_ORIGIN+'/private.html',{method:'GET',redirect:'manual'}));
  need(r.ok,503,'Aplicação indisponível.');
  const h=headers('text/html; charset=utf-8');
  // The trusted legacy app contains inline code/data and needs its own iframe and external world fetches.
  // Never grant it access to the administrator API; portal is on a different origin.
  h.set('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:; connect-src 'self' https:; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https:; frame-src 'self' blob: data: https:; default-src 'self'");
  const guarded=new HTMLRewriter().on('head',{element(el){el.prepend('<script src="/shield.js"></script>',{html:true});}}).transform(new Response(r.body,{headers:h}));
  return req.method==='HEAD'?new Response(null,{status:200,headers:h}):guarded;
}
async function portal(req,e,db,path){
  if(req.method==='GET'){
    if(path==='/')return html(portalPage,PORTAL_CSP.replace("form-action 'self'","form-action 'self' "+e.APP_ORIGIN));
    if(path==='/portal.js')return response(portalScript,200,'text/javascript; charset=utf-8');
    if(path==='/portal.css')return response(portalCSS,200,'text/css; charset=utf-8');
    if(path==='/api/me'){const s=await session(db,e,req,'portal');return json(s?{id:s.id,nickname:s.nickname,username:s.admin?username(e.ADMIN_USERNAME):s.username,email:s.email,admin:s.admin,canCreate:!!s.can_create||s.admin}:null);}
  }
  need(req.method==='POST'||req.method==='GET',405);
  need(path.startsWith('/api/'),404,'Não encontrado.');
  if(req.method==='POST')need(req.headers.get('Origin')===e.PORTAL_ORIGIN,403,'Origem inválida.');
  const a=new Auth(e);
  if(req.method==='POST'&&path==='/api/cancel-auth'){
    await body(req,4000);
    const raw=opaqueCookie(req,PENDING);
    if(raw)await run(db,'DELETE FROM pending WHERE hash=?',await digest(raw));
    return json({ok:true},200,[cookie(PENDING,'',0)]);
  }
  if(req.method==='POST'&&path==='/api/login'){
    const x=await body(req,4000),identifier=x.username??x.email;need(str(identifier,254)&&str(x.password,128),400);
    const alias=username(identifier),mail=email(identifier);need(alias||mail,401,'Não foi possível autenticar.');
    await authLimit(db,req,'login-identifier',(alias||mail));
    const aliasAccount=!mail&&alias!==username(e.ADMIN_USERNAME)?await one(db,'SELECT email FROM accounts WHERE username=? COLLATE NOCASE AND active=1',alias):null;
    const m=mail||(alias===username(e.ADMIN_USERNAME)?email(e.ADMIN_EMAIL):aliasAccount?.email);
    need(m,401,'Não foi possível autenticar.');await authLimit(db,req,'login',m);
    // Browser switch must explicitly terminate its prior session, never inherit an account.
    need(!await session(db,e,req,'portal'),409,'Termina a sessão atual antes de entrar com outra conta.');
    try{
      const inv=x.invite?await getInvitation(db,x.invite,m):null;
      const pre=await one(db,'SELECT id,active FROM accounts WHERE email=?',m);
      need((m===email(e.ADMIN_EMAIL))||(pre?.active===1)||inv,401,'Não foi possível autenticar.');
      const v=await a.login(m,x.password),u=await a.identity(v.access_token);need(u.email===m&&(!inv||!inv.provider_uid||inv.provider_uid===u.id),403);
      await limit(db,'login-mail-hour:'+m,8,3600);
      // A failure to send the code never grants a session.
      await a.sendLoginCode(m);
      return await beginPending(db,e,req,a,v.access_token,u,inv,true,inv?'invite':'login',false);
    }catch(err){await audit(db,null,'login_failed',null);throw err;}
  }
  if(req.method==='POST'&&path==='/api/login-email'){
    const x=await body(req,4000),p=await pending(db,e,req);need(/^\d{6}$/.test(x.code)&&p.email_verified===0&&p.password_set===1&&['login','invite'].includes(p.purpose),403,'Confirma o login primeiro.');
    await authLimit(db,req,'login-email',p.email);await limit(db,'login-email-pending:'+p.hash,5,600);
    const original=await a.identity(p.token);need(original.id===p.uid&&original.email===p.email,403);
    const inv=p.invite_hash?await one(db,"SELECT * FROM invites WHERE hash=? AND email=? AND status='ready' AND expires>?",p.invite_hash,p.email,now()):null;
    need(await member(db,e,p.uid,p.email)||isAdmin(e,original)||inv,403,'Acesso revogado.');
    const v=await a.verifyLoginCode(p.email,x.code),verified=await a.identity(v.access_token);
    need(verified.id===p.uid&&verified.email===p.email,403,'Identidade inválida.');
    need(changed(await run(db,'UPDATE pending SET email_verified=1,expires=? WHERE hash=? AND email_verified=0 AND expires>?',now()+PENDING_TTL,p.hash,now())),403,'Código expirado ou utilizado.');
    await a.logout(v.access_token);
    return json({step:'mfa',factors:original.factors.filter(f=>f.status==='verified'&&f.factor_type==='totp').map(f=>({id:f.id,name:f.friendly_name||'Autenticador'}))},200,[cookie(PENDING,opaqueCookie(req,PENDING),PENDING_TTL)]);
  }
  if(req.method==='POST'&&path==='/api/activate'){
    const x=await body(req,4000),m=email(x.email);need(m&&/^\d{6}$/.test(x.emailCode)&&safeId(x.invite),400);await authLimit(db,req,'activate',m);
    need(!await session(db,e,req,'portal'),409,'Termina a sessão atual antes de ativar um convite.');const inv=await getInvitation(db,x.invite,m);need(inv,403,'Convite inválido ou expirado.');
    const v=await a.verifyInvite(m,x.emailCode),u=await a.identity(v.access_token);need(u.email===m&&!isAdmin(e,u)&&(!inv.provider_uid||inv.provider_uid===u.id),403);
    return beginPending(db,e,req,a,v.access_token,u,inv,false,'invite',true);
  }
  if(req.method==='POST'&&path==='/api/recover-request'){
    const x=await body(req,4000),m=email(x.email);need(m,400,'E-mail inválido.');await authLimit(db,req,'recover-request',m);await limit(db,'recover-mail-hour:'+m,3,3600);
    const pre=await one(db,'SELECT * FROM accounts WHERE email=? AND active=1',m);
    const paused=await one(db,'SELECT paused FROM settings WHERE id=1');
    if(pre&&(isAdmin(e,pre)||paused?.paused===0)){
      try{await a.sendRecovery(m);await audit(db,pre.id,'recovery_requested');}catch{await audit(db,pre.id,'recovery_delivery_failed');}
    }
    return json({ok:true});
  }
  if(req.method==='POST'&&path==='/api/recover-verify'){
    const x=await body(req,4000),m=email(x.email);need(m&&/^\d{6}$/.test(x.emailCode),400);await authLimit(db,req,'recover-verify',m);
    const pre=await one(db,'SELECT * FROM accounts WHERE email=? AND active=1',m);
    need(pre&&await member(db,e,pre.id,m),401,'Não foi possível confirmar a recuperação.');
    const v=await a.verifyRecovery(m,x.emailCode),u=await a.identity(v.access_token);
    need(u.id===pre.id&&u.email===m&&u.factors.some(f=>f.status==='verified'&&f.factor_type==='totp'),403,'Necessitas do autenticador já associado à conta.');
    return beginPending(db,e,req,a,v.access_token,u,null,false,'recover',true);
  }
  if(req.method==='POST'&&['/api/password','/api/enroll','/api/mfa'].includes(path)){
    const x=await body(req,4000),p=await pending(db,e,req);await authLimit(db,req,'mfa',p.email);
    need(p.email_verified===1,403,'Confirma primeiro o código por e-mail.');const u=await a.identity(p.token);need(u.id===p.uid&&u.email===p.email,403);const state=await one(db,'SELECT paused FROM settings WHERE id=1');need(isAdmin(e,u)||state?.paused===0,403,'Acesso temporariamente suspenso.');
    // Re-check the authorization before any upstream password or factor mutation.
    // A cancelled or expired invitation must never continue an incomplete enrolment.
    const liveInvite=p.invite_hash?await one(db,"SELECT hash FROM invites WHERE hash=? AND email=? AND status='ready' AND expires>? AND (provider_uid IS NULL OR provider_uid=?)",p.invite_hash,p.email,now(),p.uid):null;
    need(await member(db,e,u.id,u.email)||isAdmin(e,u)||liveInvite,403,'Acesso ou convite revogado.');
    if(p.purpose==='invite')need(liveInvite,403,'Convite expirado ou revogado.');
    if(path==='/api/password'){
      if(p.purpose==='recover_verified'){
        need(p.password_set===0&&str(x.password,128)&&x.password.length>=14,400,'Usa uma palavra-passe de pelo menos 14 caracteres.');
        await a.identity(p.token,true);need(await member(db,e,u.id,u.email),403,'Acesso revogado.');
        // Deny old HAP sessions before changing password, including all app children.
        const consumed=await run(db,"DELETE FROM pending WHERE hash=? AND purpose='recover_verified' AND expires>?",p.hash,now());need(changed(consumed),403,'Recuperação expirada ou já usada.');
        await db.batch([query(db,'UPDATE sessions SET revoked=1 WHERE uid=?',u.id),query(db,'DELETE FROM pending WHERE uid=?',u.id)]);
        await a.setPassword(p.token,x.password);await audit(db,u.id,'password_recovered');await a.logout(p.token);
        return json({step:'login'},200,[cookie(PENDING,'',0),cookie(COOKIE,'',0)]);
      }
      need(p.purpose==='invite'&&p.invite_hash&&p.password_set===0,403,'Confirma primeiro a identidade e o autenticador.');need(str(x.password,128)&&x.password.length>=14,400,'Usa uma palavra-passe de pelo menos 14 caracteres.');
      await a.setPassword(p.token,x.password);await run(db,'UPDATE pending SET password_set=1 WHERE hash=?',p.hash);return json({step:'mfa',factors:[]});
    }
    need((p.password_set===1&&['login','invite'].includes(p.purpose))||p.purpose==='recover',403,'Define a palavra-passe primeiro.');
    if(path==='/api/enroll'){
      need(p.purpose!=='recover',403,'A recuperação exige o autenticador anterior.');need(!isAdmin(e,u),403,'O administrador deve configurar o autenticador no aprovisionamento privado.');need(!u.factors.some(f=>f.status==='verified')&&!p.factor,409,'Já existe um autenticador. Reinicia a sessão se necessário.');
      const v=await a.enroll(p.token);need(uuid(v.id)&&str(v.totp?.secret,200),503,'Não foi possível criar o autenticador.');
      await run(db,'UPDATE pending SET factor=? WHERE hash=? AND factor IS NULL',v.id,p.hash);
      return json({id:v.id,secret:v.totp.secret});
    }
    need(uuid(x.factor)&&/^\d{6}$/.test(x.code)&&(x.factor===p.factor||u.factors.some(f=>f.id===x.factor&&f.status==='verified'&&f.factor_type==='totp')),400,'Autenticador inválido.');
    const ch=await a.challenge(p.token,x.factor);need(uuid(ch.id),503);
    const v=await a.verify(p.token,x.factor,ch.id,x.code);
    if(p.purpose==='recover'){
      const verified=await a.identity(v.access_token,true);need(verified.id===p.uid&&verified.email===p.email,403);
      need(changed(await run(db,"UPDATE pending SET encrypted=?,purpose='recover_verified' WHERE hash=? AND purpose='recover' AND expires>?",await seal(v.access_token,e.PENDING_KEY,p.hash),p.hash,now())),403,'Recuperação expirada.');
      return json({step:'password',recovery:true});
    }
    return complete(db,e,req,p,a,v.access_token);
  }
  const s=await mustSession(db,e,req),x=req.method==='POST'?await body(req):{};
  const t=now();
  if(req.method==='POST'&&path==='/api/logout'){
    const raw=opaqueCookie(req,PENDING);
    const statements=[query(db,'UPDATE sessions SET revoked=1 WHERE hash=? OR parent=?',s.hash,s.hash)];
    if(raw)statements.push(query(db,'DELETE FROM pending WHERE hash=?',await digest(raw)));
    await db.batch(statements);await audit(db,s.id,'logout');return json({ok:true},200,[cookie(COOKIE,'',0),cookie(PENDING,'',0)]);
  }
  if(req.method==='GET'&&path==='/api/account/sessions'){
    const rows=await all(db,`SELECT ss.hash AS id,ss.scope,ss.created,ss.expires FROM sessions ss
      LEFT JOIN sessions parent ON parent.hash=ss.parent
      WHERE ss.uid=? AND ss.revoked=0 AND ss.expires>?
      AND (ss.scope='portal' OR (parent.uid=ss.uid AND parent.revoked=0 AND parent.expires>?))
      ORDER BY ss.created DESC,ss.hash LIMIT 100`,s.id,t,t);
    return json({sessions:rows.map(row=>({...row,current:row.id===s.hash}))});
  }
  if(req.method==='POST'&&path==='/api/account/revoke-session'){
    need(safeId(x.id)&&x.id!==s.hash,400,'Para terminar a sessão atual usa Terminar sessão.');
    const result=await run(db,'UPDATE sessions SET revoked=1 WHERE uid=? AND (hash=? OR parent=?) AND revoked=0',s.id,x.id,x.id);
    need(changed(result),404,'Sessão não encontrada.');
    await audit(db,s.id,'own_session_revoked',x.id.slice(0,8));return json({ok:true});
  }
  if(req.method==='POST'&&path==='/api/account/revoke-other-sessions'){
    // Keep only this portal and its own app children; revoke other devices and in-flight logins.
    await db.batch([query(db,`UPDATE sessions SET revoked=1 WHERE uid=? AND hash<>? AND (parent IS NULL OR parent<>?)`,s.id,s.hash,s.hash),query(db,'DELETE FROM pending WHERE uid=?',s.id)]);
    await audit(db,s.id,'own_other_sessions_revoked');return json({ok:true},200,[cookie(PENDING,'',0)]);
  }
  if(req.method==='POST'&&path==='/api/launch')return json(await launch(db,e,s));
  if(path==='/api/plans'||path.startsWith('/api/plans/'))return plansApi(req,e,db,path,s,x);
  if(!path.startsWith('/api/admin/'))throw new Fault(404,'Não encontrado.');admin(s);
  if(req.method==='GET'&&path==='/api/admin/state'){
    const [accounts,invites,groups,members,acl,sessions,audits,state]=await Promise.all([
      all(db,'SELECT id,email,nickname,active,can_create,created,last_login FROM accounts ORDER BY nickname'),
      all(db,'SELECT hash AS id,email,nickname,status,expires FROM invites ORDER BY expires DESC LIMIT 100'),
      all(db,'SELECT * FROM groups ORDER BY name'),all(db,'SELECT * FROM group_members'),all(db,'SELECT * FROM plan_acl'),
      all(db,"SELECT uid,scope,created,expires,hash AS id FROM sessions WHERE revoked=0 AND expires>? ORDER BY created DESC",t),
      all(db,'SELECT ts,actor,event,subject FROM audit ORDER BY id DESC LIMIT 100'),one(db,'SELECT paused FROM settings WHERE id=1')
    ]);
    return json({accounts,invites,groups,members,acl,sessions,audits,paused:!!state.paused,currentSession:s.hash});
  }
  need(req.method==='POST',405);
  if(path==='/api/admin/invite'){
    const m=email(x.email);need(m&&m!==email(e.ADMIN_EMAIL)&&str(x.nickname,80)&&[900,3600,86400].includes(x.ttl),400);
    need(!await one(db,'SELECT 1 FROM accounts WHERE email=?',m),409,'Conta já existente; gere o acesso no painel.');
    await limit(db,'invite:'+s.id,20,3600);
    const previous=await one(db,'SELECT provider_uid FROM invites WHERE email=? AND provider_uid IS NOT NULL ORDER BY expires DESC LIMIT 1',m);const c=random(),h=await digest(c);await db.batch([query(db,"UPDATE invites SET status='cancelled' WHERE email=? AND status IN ('pending','ready')",m),query(db,"INSERT INTO invites(hash,email,nickname,can_create,expires,status) VALUES(?,?,?,?,?,'pending')",h,m,x.nickname.trim(),flag(x.canCreate),t+x.ttl)]);
    let provider,continuation=false;
    try{
      if(previous?.provider_uid){const u=await a.adminUser(previous.provider_uid);need(email(u.email)===m,403,'Identidade do convite alterada.');if(u.email_confirmed_at){provider=u;continuation=true;}}
      if(!provider){const v=await a.sendInvite(m);provider=v.user||v;}
      need(uuid(provider.id),503,'Fornecedor não devolveu a identidade do convite.');
    }catch(err){await run(db,"UPDATE invites SET status='cancelled' WHERE hash=?",h);throw err;}
    need(changed(await run(db,"UPDATE invites SET status='ready',provider_uid=? WHERE hash=? AND status='pending'",provider.id,h)),409,'O convite foi substituído; gera outro.');
    await audit(db,s.id,'invite_created',m);return json({code:c,expires:t+x.ttl,continuation});
  }
  if(path==='/api/admin/cancel-invite'){need(safeId(x.id),400);await run(db,"UPDATE invites SET status='cancelled' WHERE hash=? AND status IN ('pending','ready')",x.id);await audit(db,s.id,'invite_cancelled',x.id.slice(0,8));return json({ok:true});}
  if(path==='/api/admin/account'){
    need(uuid(x.id)&&x.id!==e.ADMIN_ID&&typeof x.active==='boolean'&&typeof x.canCreate==='boolean',400,'A conta do administrador não pode ser alterada.');
    await db.batch([query(db,'UPDATE accounts SET active=?,can_create=? WHERE id=?',flag(x.active),flag(x.canCreate),x.id),query(db,'UPDATE sessions SET revoked=1 WHERE uid=?',x.id),query(db,'DELETE FROM pending WHERE uid=?',x.id)]);
    await audit(db,s.id,x.active?'account_permissions_changed':'account_revoked',x.id);return json({ok:true});
  }
  if(path==='/api/admin/revoke-session'){
    need(safeId(x.id)&&x.id!==s.hash,400,'Não podes revogar a sessão administrativa atual.');
    await run(db,'UPDATE sessions SET revoked=1 WHERE hash=? OR parent=?',x.id,x.id);
    await audit(db,s.id,'session_revoked',x.id.slice(0,8));return json({ok:true});
  }
  if(path==='/api/admin/emergency'){
    need(typeof x.paused==='boolean',400);await db.batch([query(db,'UPDATE settings SET paused=? WHERE id=1',flag(x.paused)),query(db,'UPDATE sessions SET revoked=1 WHERE uid<>?',e.ADMIN_ID),query(db,'DELETE FROM pending WHERE uid<>?',e.ADMIN_ID)]);
    await audit(db,s.id,x.paused?'emergency_lock':'emergency_unlock');return json({ok:true});
  }
  if(path==='/api/admin/group'){
    need(str(x.name,80),400);const id=crypto.randomUUID();await run(db,'INSERT INTO groups(id,name) VALUES(?,?)',id,x.name.trim());await audit(db,s.id,'group_created',id);return json({id});
  }
  if(path==='/api/admin/member'){
    need(uuid(x.group)&&uuid(x.uid)&&typeof x.add==='boolean',400);
    if(x.add)await run(db,'INSERT OR IGNORE INTO group_members(gid,uid) VALUES(?,?)',x.group,x.uid);else await run(db,'DELETE FROM group_members WHERE gid=? AND uid=?',x.group,x.uid);
    await audit(db,s.id,'group_membership',x.group);return json({ok:true});
  }
  if(path==='/api/admin/share'){
    need(uuid(x.plan)&&uuid(x.target)&&['user','group'].includes(x.kind)&&typeof x.allow==='boolean',400);
    if(x.allow){
      need(await one(db,'SELECT id FROM '+(x.kind==='user'?'accounts':'groups')+' WHERE id=?',x.target),400);
      await run(db,'INSERT INTO plan_acl(pid,kind,target,edit,export) VALUES(?,?,?,?,?) ON CONFLICT(pid,kind,target) DO UPDATE SET edit=excluded.edit,export=excluded.export',x.plan,x.kind,x.target,flag(x.edit),flag(x.export));
    }else await run(db,'DELETE FROM plan_acl WHERE pid=? AND kind=? AND target=?',x.plan,x.kind,x.target);
    await audit(db,s.id,'plan_permissions_changed',x.plan);return json({ok:true});
  }
  throw new Fault(404,'Não encontrado.');
}
export default {
  async scheduled(_event,e){
    settings(e);if(e.MODE!=='portal')return;const db=e.DB.withSession?e.DB.withSession('first-primary'):e.DB,t=now();
    await db.batch([query(db,'DELETE FROM pending WHERE expires<?',t),query(db,'DELETE FROM launches WHERE expires<?',t),query(db,'DELETE FROM sessions WHERE expires<?',t),query(db,'DELETE FROM limits WHERE until<?',t),query(db,'DELETE FROM audit WHERE ts<?',t-90*86400)]);
  },
  async fetch(req,e){
    try{
      settings(e);const u=new URL(req.url);need(u.origin===(e.MODE==='portal'?e.PORTAL_ORIGIN:e.APP_ORIGIN),404,'Endereço não autorizado.');
      // Every request queries primary, avoiding stale authorization after revocation.
      const db=e.DB.withSession?e.DB.withSession('first-primary'):e.DB;
      return e.MODE==='app'?await app(req,e,db,u.pathname):await portal(req,e,db,u.pathname);
    }catch(err){
      if(err instanceof Fault)return json({error:err.message},err.status);
      // Do not log request content, tokens, e-mails, or upstream error bodies.
      console.error('HAP request failed',err?.name||'Error');return json({error:'Serviço temporariamente indisponível.'},503);
    }
  }
};
export {validatePlan};
