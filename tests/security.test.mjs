import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {random,now,b64,encoder,digest,seal,openSeal} from '../src/auth.mjs';
import worker,{validatePlan} from '../src/worker.mjs';
const sql=new DatabaseSync(':memory:');for(const file of ['0001.sql','0002.sql','0003.sql'])sql.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
class D1 {
  prepare(q){return {bind:(...args)=>{const stmt=sql.prepare(q);return {first:async()=>stmt.get(...args)||null,all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:{changes:Number(stmt.run(...args).changes)}})};}};}
  async batch(items){sql.exec('BEGIN');try{const out=[];for(const item of items)out.push(await item.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}
  withSession(mode){assert.equal(mode,'first-primary');return this;}
}
const admin='10000000-0000-4000-8000-000000000001',guest='10000000-0000-4000-8000-000000000002',other='10000000-0000-4000-8000-000000000003',factor='10000000-0000-4000-8000-000000000004',challenge='10000000-0000-4000-8000-000000000005';
const portal='https://portal.example.test',app='https://app.example.test',sup='https://demo.supabase.co';
const env={MODE:'portal',DB:new D1(),PORTAL_ORIGIN:portal,APP_ORIGIN:app,ADMIN_ID:admin,ADMIN_USERNAME:'Owner-HAP',ADMIN_EMAIL:'owner@example.test',SUPABASE_URL:sup,SUPABASE_PUBLIC_KEY:'synthetic-public',SUPABASE_ADMIN_KEY:'synthetic-secret',PENDING_KEY:random()};
const ae={...env,MODE:'app',ASSETS:{fetch:async r=>{const path=new URL(r.url).pathname;assert.ok(['/private.html','/recorder.html'].includes(path));return new Response('<html><head></head><body>'+(path==='/recorder.html'?'PRIVATE_MVR':'PRIVATE_SUITE')+'</body></html>');}}};
globalThis.HTMLRewriter=class{on(_,obj){this.obj=obj;return this;}transform(r){let injection='';this.obj.element({prepend(s){injection=s;}});return new Response(r.body.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream({transform(s,c){c.enqueue(s.replace('<head>','<head>'+injection));}})).pipeThrough(new TextEncoderStream()),{headers:r.headers});}};
const users=new Map([['owner@example.test',{id:admin,email:'owner@example.test',confirmed:true,password:'test-password-owner',factor:true}],['other@example.test',{id:other,email:'other@example.test',confirmed:true,password:'test-password-other',factor:true}]]);
const tokens=new Map(),loginCodes=new Map();let sends=0,otpSends=0,failOtp=false;
function token(u,aal='aal1'){const t='mock.'+b64(encoder.encode(JSON.stringify({sub:u.id,iss:sup+'/auth/v1',aud:'authenticated',role:'authenticated',exp:now()+3600,aal})))+'.'+random();tokens.set(t,u);return {access_token:t};}
const upstream=(o,status=200)=>Response.json(o,{status});
globalThis.fetch=async (url,options)=>{
  const u=new URL(url);assert.equal(u.origin,sup);const p=u.pathname.replace('/auth/v1','');const h=new Headers(options.headers),b=options.body?JSON.parse(options.body):{};
  const usr=tokens.get((h.get('Authorization')||'').replace('Bearer ',''));
  if(p==='/invite'){assert.equal(h.get('apikey'),env.SUPABASE_ADMIN_KEY);sends++;if(!users.has(b.email))users.set(b.email,{id:guest,email:b.email,confirmed:false,factor:false});return upstream({id:guest});}
  if(p==='/recover')return upstream({});
  if(p==='/otp'){assert.equal(b.create_user,false);otpSends++;if(failOtp)return upstream({},503);const a=users.get(b.email);if(!a?.confirmed)return upstream({},401);loginCodes.set(b.email,b.email==='owner@example.test'?'333333':'444444');return upstream({});}
  if(p==='/verify'){const a=users.get(b.email);if(b.type==='email'){if(!a?.confirmed||loginCodes.get(b.email)!==b.token)return upstream({},401);loginCodes.delete(b.email);return upstream(token(a));}if(b.type==='recovery')return a&&a.confirmed&&b.token==='222222'?upstream(token(a)):upstream({},401);if(!a||b.token!=='123456'||a.confirmed)return upstream({},401);a.confirmed=true;return upstream(token(a));}
  if(p==='/token'){const a=users.get(b.email);return a&&a.confirmed&&a.password===b.password?upstream(token(a)):upstream({},401);}
  if(!usr)return upstream({},401);
  if(p==='/user'&&options.method==='PUT'){usr.password=b.password;return upstream({id:usr.id});}
  if(p==='/user')return upstream({id:usr.id,email:usr.email,email_confirmed_at:usr.confirmed?'2026-12-30':null,factors:usr.factor?[{id:factor,status:'verified',factor_type:'totp'}]:[]});
  if(p==='/factors'){return upstream({id:factor,totp:{secret:'SYNTHETIC_TOTP_TEST_SECRET'}});}
  if(p.endsWith('/challenge'))return upstream({id:challenge});
  if(p.endsWith('/verify')){if(b.code!=='654321')return upstream({},401);usr.factor=true;return upstream(token(usr,'aal2'));}
  if(p==='/logout')return upstream({});
  throw Error('unexpected upstream '+p);
};
class Client{
  constructor(e=env){this.e=e;this.cookies=new Map();}
  async req(path,data,opts={}){
    const origin=this.e.MODE==='portal'?portal:app;const h=new Headers(opts.headers||{});
    if(this.cookies.size)h.set('Cookie',[...this.cookies].map(([k,v])=>k+'='+v).join('; '));
    if(data!==undefined){h.set('Origin',opts.origin||origin);h.set('Content-Type',opts.form?'application/x-www-form-urlencoded':'application/json');}
    const r=await worker.fetch(new Request(origin+path,{method:data===undefined?'GET':'POST',headers:h,body:data===undefined?undefined:opts.form?new URLSearchParams(data).toString():JSON.stringify(data)}),this.e);
    for(const c of r.headers.getSetCookie()){const [k,v]=c.split(';')[0].split('=');assert.match(c,/Secure; HttpOnly; SameSite=Strict/);if(v)this.cookies.set(k,v);else this.cookies.delete(k);}
    const text=await r.text();let j;try{j=JSON.parse(text)}catch{j=text;}
    return {status:r.status,j,headers:r.headers};
  }
}
let count=0;async function expect(c,path,data,status,opts){const r=await c.req(path,data,opts);assert.equal(r.status,status,path+' '+JSON.stringify(r.j));count++;return r.j;}
const anon=new Client(),own=new Client(),g=new Client(),a=new Client(ae);
assert.equal((await expect(anon,'/api/me',undefined,200)),null);
await expect(anon,'/api/plans',undefined,401);
await expect(a,'/index.html',undefined,303);
await expect(a,'/shield.js',undefined,401);
await expect(anon,'/api/login',{email:'owner@example.test',password:'wrong'},401);
assert.equal(otpSends,0); // wrong password did not send mail
await expect(anon,'/api/login-email',{code:'333333'},401);
assert.equal((await expect(own,'/api/login',{username:'OWNER-HAP',password:'test-password-owner'},200)).step,'email');
await expect(own,'/api/mfa',{factor,code:'654321'},403);
await expect(own,'/api/admin/state',undefined,401);
await expect(own,'/api/login-email',{code:'444444'},401); // not another user's code
await expect(own,'/api/login-email',{code:'333333'},200);
await expect(own,'/api/login-email',{code:'333333'},403); // same pending cannot consume twice

await expect(own,'/api/admin/state',undefined,401); // password alone never authenticates
await expect(own,'/api/mfa',{factor,code:'000000'},401);
await expect(own,'/api/mfa',{factor,code:'654321'},200);
assert.equal((await expect(own,'/api/me',undefined,200)).admin,true);
await expect(own,'/api/admin/invite',{email:'owner@example.test',nickname:'x',ttl:900},400);
await expect(own,'/api/admin/invite',{email:'guest@example.test',nickname:'Guest',ttl:900},403,{origin:'https://evil.test'});
const inv=await expect(own,'/api/admin/invite',{email:'guest@example.test',nickname:'Guest',ttl:900,canCreate:false},200);
assert.equal(sends,1);assert.equal(sql.prepare('SELECT hash FROM invites').get().hash,await digest(inv.code));
assert.notEqual(sql.prepare('SELECT hash FROM invites').get().hash,inv.code);
await expect(g,'/api/activate',{email:'guest@example.test',invite:random(),emailCode:'123456'},403);
await expect(g,'/api/activate',{email:'other@example.test',invite:inv.code,emailCode:'123456'},403);
await expect(g,'/api/activate',{email:'guest@example.test',invite:inv.code,emailCode:'123456'},200);
await expect(g,'/api/enroll',{},403); // password must be set first
await expect(g,'/api/password',{password:'tiny'},400);
await expect(g,'/api/password',{password:'guest-long-password'},200);
const en=await expect(g,'/api/enroll',{},200);assert.equal(en.id,factor);
await expect(g,'/api/mfa',{factor,code:'654321'},200);
const j=await expect(g,'/api/me',undefined,200);assert.equal(j.id,guest);assert.equal(j.admin,false);assert.equal(j.username,'guest');
assert.equal((await expect(own,'/api/me',undefined,200)).id,admin);
assert.equal((await expect(new Client(),'/api/me',undefined,200)),null);
const reloadClient=new Client({...env});reloadClient.cookies=new Map(own.cookies);
assert.equal((await expect(reloadClient,'/api/me',undefined,200)).id,admin);
await expect(g,'/api/login',{username:'owner-hap',password:'test-password-owner'},409);
assert.equal((await expect(g,'/api/me',undefined,200)).id,guest);
assert.equal((await expect(own,'/api/me',undefined,200)).id,admin);
await expect(new Client(),'/api/activate',{email:'guest@example.test',invite:inv.code,emailCode:'123456'},403);
await expect(g,'/api/admin/state',undefined,403);
await expect(g,'/api/admin/emergency',{paused:true},403);
const obj={type:'pen',space:'world',color:'#ff0000',width:4,points:[[580,441],[581,442]],style:'territory',fillOpacity:.4,referenceScale:8,smoothing:60};
const pl={title:'Estratégia A',world:'pt119.tribalwars.com.pt',objects:[obj]};
await expect(g,'/api/plans',pl,403);
const p=await expect(own,'/api/plans',pl,201);
assert.equal((await expect(g,'/api/plans',undefined,200)).length,0);
await expect(g,'/api/plans/'+p.id,undefined,404);
await expect(g,'/api/plans/'+p.id+'/export',undefined,404);
const grp=await expect(own,'/api/admin/group',{name:'K45'},200);
await expect(own,'/api/admin/member',{group:grp.id,uid:guest,add:true},200);
await expect(own,'/api/admin/share',{plan:p.id,kind:'group',target:grp.id,allow:true,edit:false,export:false},200);
assert.equal((await expect(g,'/api/plans',undefined,200)).length,1);
const auditCount=()=>sql.prepare('SELECT count(*) n FROM audit').get().n;
const beforePoll=auditCount();
const meta=await expect(g,'/api/plans/'+p.id+'?check=1',undefined,200);
assert.equal(meta.version,1);assert.ok(!('objects' in meta || 'content' in meta));assert.equal(auditCount(),beforePoll);
const view=await expect(g,'/api/plans/'+p.id,undefined,200);assert.deepEqual(view.objects,[obj]);assert.match(view.watermark,/Guest/);
await expect(g,'/api/plans/'+p.id,{...pl,version:1},403);
await expect(g,'/api/plans/'+p.id+'/export',undefined,403);
await expect(own,'/api/admin/share',{plan:p.id,kind:'group',target:grp.id,allow:true,edit:true,export:true},200);
await expect(g,'/api/plans/'+p.id,{...pl,version:1},200);
await expect(g,'/api/plans/'+p.id,{...pl,version:1},409);
const exported=await expect(g,'/api/plans/'+p.id+'/export',undefined,200);assert.equal(exported.world,pl.world);
await expect(own,'/api/admin/member',{group:grp.id,uid:guest,add:false},200);
await expect(g,'/api/plans/'+p.id,undefined,404);
const grant=await expect(g,'/api/launch',{},200);
await expect(a,'/enter',{grant:grant.grant},403,{form:true,origin:'https://evil.test'});
await expect(a,'/enter',{grant:grant.grant},200,{form:true,origin:portal});
await expect(new Client(ae),'/enter',{grant:grant.grant},403,{form:true,origin:portal});
assert.equal((await expect(a,'/session',undefined,200)).id,guest);
assert.match(await expect(a,'/index.html',undefined,200),/shield.js.*PRIVATE_SUITE/);
await expect(a,'/api/admin/state',undefined,404);
await expect(a,'/Tampermonkey.txt',undefined,404);
await expect(own,'/api/admin/account',{id:admin,active:false,canCreate:false},400);
await expect(own,'/api/admin/account',{id:guest,active:false,canCreate:false},200);
await expect(g,'/api/plans',undefined,401);
await expect(a,'/index.html',undefined,303);
await expect(a,'/session',undefined,401);
await expect(g,'/api/login',{email:'guest@example.test',password:'guest-long-password'},401);
await expect(own,'/api/admin/account',{id:guest,active:true,canCreate:true},200);
await expect(g,'/api/login',{username:'GUEST',password:'guest-long-password'},200);
await expect(g,'/api/login-email',{code:'444444'},200);
await expect(g,'/api/mfa',{factor,code:'654321'},200);
await expect(own,'/api/admin/emergency',{paused:true},200);
await expect(g,'/api/plans',undefined,401);
await expect(own,'/api/admin/state',undefined,200);
await expect(own,'/api/admin/emergency',{paused:false},200);
await expect(g,'/api/plans',undefined,401); // old sessions do not resurrect
await expect(g,'/api/login',{email:'guest@example.test',password:'guest-long-password'},200);
await expect(g,'/api/login-email',{code:'444444'},200);
await expect(g,'/api/mfa',{factor,code:'654321'},200);
await expect(g,'/api/plans',pl,201);
await expect(g,'/api/logout',{},200);
await expect(g,'/api/me',undefined,200);
assert.equal((await g.req('/api/me')).j,null);
const misconfigured=new Client({...env,PENDING_KEY:''});
await expect(misconfigured,'/',undefined,503);
const fake=new Client();fake.cookies.set('__Host-hap_session',random());await expect(fake,'/api/plans',undefined,401);
assert.throws(()=>validatePlan({...pl,objects:[{...obj,color:'<script>'}]}));
assert.throws(()=>validatePlan({...pl,world:'evil.example.test'}));
const secret=random(),val=await seal('sensitive',secret,'binding');assert.equal(await openSeal(val,secret,'binding'),'sensitive');await assert.rejects(openSeal(val,secret,'different'));
// Expiry, wrong host, no public registration, and individual session kill.
await expect(anon,'/api/signup',{email:'uninvited@example.test'},401);
await expect(anon,'/api/login',{email:'other@example.test',password:'test-password-other'},401);
await expect(g,'/api/login',{email:'guest@example.test',password:'guest-long-password'},200);
await expect(g,'/api/login-email',{code:'444444'},200);
await expect(g,'/api/mfa',{factor,code:'654321'},200);
const expiredGrant=await expect(g,'/api/launch',{},200);
sql.prepare('UPDATE launches SET expires=? WHERE hash=?').run(now()-1,await digest(expiredGrant.grant));
await expect(new Client(ae),'/enter',{grant:expiredGrant.grant},403,{form:true,origin:portal});
const ss=(await expect(own,'/api/admin/state',undefined,200)).sessions.find(q=>q.uid===guest&&q.scope==='portal');
await expect(own,'/api/admin/revoke-session',{id:ss.id},200);
await expect(g,'/api/plans',undefined,401);
const cancelled=await expect(own,'/api/admin/invite',{email:'unused@example.test',nickname:'Unused',ttl:900},200);
await expect(own,'/api/admin/cancel-invite',{id:await digest(cancelled.code)},200);
await expect(new Client(),'/api/activate',{email:'unused@example.test',invite:cancelled.code,emailCode:'123456'},403);
const exp=await expect(own,'/api/admin/invite',{email:'expired@example.test',nickname:'Expired',ttl:900},200);
sql.prepare('UPDATE invites SET expires=? WHERE hash=?').run(now()-1,await digest(exp.code));
await expect(new Client(),'/api/activate',{email:'expired@example.test',invite:exp.code,emailCode:'123456'},403);
const wrong=await worker.fetch(new Request('https://alternate.example.test/index.html'),ae);assert.equal(wrong.status,404);count++;
const cors=await worker.fetch(new Request(portal+'/api/admin/state',{method:'OPTIONS',headers:{Origin:app}}),env);assert.equal(cors.status,405);assert.equal(cors.headers.get('Access-Control-Allow-Origin'),null);count++;
await worker.scheduled({},env);assert.equal(sql.prepare('SELECT count(*) n FROM launches WHERE expires<?').get(now()).n,0);
// Native map API has the same ACL, but no portal/admin settings.
sql.exec('DELETE FROM limits');
await expect(g,'/api/login',{email:'guest@example.test',password:'guest-long-password'},200);
await expect(g,'/api/login-email',{code:'444444'},200);
await expect(g,'/api/mfa',{factor,code:'654321'},200);
await expect(own,'/api/admin/share',{plan:p.id,kind:'user',target:guest,allow:true,edit:false,export:false},200);
const aa=new Client(ae),gg=await expect(g,'/api/launch',{},200);
await expect(aa,'/enter',{grant:gg.grant},200,{form:true,origin:portal});
const lp=await expect(aa,'/map-api/plans?world=pt119.tribalwars.com.pt',undefined,200);
assert(lp.some(x=>x.id===p.id));
assert.deepEqual(await expect(aa,'/map-api/plans?world=ptc1.tribalwars.com.pt',undefined,200),[]);
assert.equal((await expect(aa,'/map-api/plans/'+p.id,undefined,200)).edit,false);
await expect(aa,'/map-api/plans/'+p.id,{...pl,version:2},403);
await expect(aa,'/map-api/plans/'+p.id+'/export',undefined,403);
await expect(aa,'/map-api/plans/'+p.id+'/history',undefined,404);
await expect(aa,'/map-api/admin/state',undefined,404);
await expect(aa,'/map-api/plans',pl,403,{origin:portal});
await expect(own,'/api/admin/share',{plan:p.id,kind:'user',target:guest,allow:true,edit:true,export:true},200);
const patched={...pl,title:'Revisão do mapa',version:2};
assert.equal((await expect(aa,'/map-api/plans/'+p.id,patched,200)).version,3);
await expect(aa,'/map-api/plans/'+p.id,patched,409);
await expect(aa,'/map-api/plans/'+p.id+'/export',undefined,200);
await expect(g,'/api/plans/'+p.id+'/history',undefined,404);
const history=await expect(own,'/api/plans/'+p.id+'/history',undefined,200);assert.deepEqual(history.map(v=>v.version),[3,2,1]);
await expect(own,'/api/plans/'+p.id+'/restore',{version:2,restoreVersion:1},409);
assert.equal((await expect(own,'/api/plans/'+p.id+'/restore',{version:3,restoreVersion:1},200)).version,4);
assert.equal((await expect(own,'/api/plans/'+p.id,undefined,200)).title,pl.title);
assert.deepEqual((await expect(own,'/api/plans/'+p.id+'/history',undefined,200)).map(v=>v.version),[4,3,2,1]);
await expect(own,'/api/admin/share',{plan:p.id,kind:'user',target:guest,allow:false},200);
await expect(aa,'/map-api/plans/'+p.id,undefined,404);
await expect(aa,'/private.html',undefined,404); // asset binding cannot be accessed as a route
// Recovery: OTP only is insufficient, previous TOTP required, old sessions revoked.
sql.exec('DELETE FROM limits');
const rec=new Client(),newPassword='guest-new-long-password';
await expect(rec,'/api/recover-request',{email:'nobody@example.test'},200);
await expect(rec,'/api/recover-request',{email:'guest@example.test'},200);
await expect(rec,'/api/recover-verify',{email:'guest@example.test',emailCode:'000000'},401);
assert.equal((await expect(rec,'/api/recover-verify',{email:'guest@example.test',emailCode:'222222'},200)).recovery,true);
await expect(rec,'/api/password',{password:newPassword},403);
await expect(rec,'/api/enroll',{},403);
await expect(rec,'/api/mfa',{factor,code:'000000'},401);
assert.equal((await expect(rec,'/api/mfa',{factor,code:'654321'},200)).step,'password');
await expect(rec,'/api/plans',undefined,401);
assert.equal((await expect(rec,'/api/password',{password:newPassword},200)).step,'login');
await expect(g,'/api/plans',undefined,401);
await expect(aa,'/map-api/plans',undefined,401);
await expect(rec,'/api/login',{email:'guest@example.test',password:'guest-long-password'},401);
await expect(rec,'/api/login',{email:'guest@example.test',password:newPassword},200);
await expect(rec,'/api/login-email',{code:'444444'},200);
await expect(rec,'/api/mfa',{factor,code:'654321'},200);
await expect(rec,'/api/plans',undefined,200);
await expect(rec,'/api/plans/'+p.id+'?check=1',undefined,404);
await expect(aa,'/map-api/plans/'+p.id+'?check=1',undefined,401);
const failClient=new Client();failOtp=true;
await expect(failClient,'/api/login',{username:'guest',password:newPassword},503);
await expect(failClient,'/api/me',undefined,200);assert.equal((await failClient.req('/api/me')).j,null);
failOtp=false;
await expect(rec,'/api/logout',{},200);
assert.equal((await expect(rec,'/api/me',undefined,200)),null);
assert.equal((await expect(own,'/api/me',undefined,200)).id,admin);
// Two simultaneous clients cannot borrow each other's code or cookie.
sql.exec('DELETE FROM limits');
const owner2=new Client(),guest2=new Client();
await expect(owner2,'/api/login',{username:'owner-hap',password:'test-password-owner'},200);
await expect(guest2,'/api/login',{username:'guest',password:newPassword},200);
await expect(guest2,'/api/login-email',{code:'333333'},401);
await expect(owner2,'/api/login-email',{code:'333333'},200);
await expect(guest2,'/api/login-email',{code:'444444'},200);
await expect(owner2,'/api/mfa',{factor,code:'654321'},200);
await expect(guest2,'/api/mfa',{factor,code:'654321'},200);
assert.equal((await expect(owner2,'/api/me',undefined,200)).id,admin);
assert.equal((await expect(guest2,'/api/me',undefined,200)).id,guest);
await expect(guest2,'/api/logout',{},200);
assert.equal((await expect(owner2,'/api/me',undefined,200)).id,admin);
assert.equal((await expect(own,'/api/me',undefined,200)).id,admin);
const expiredEmail=new Client();
await expect(expiredEmail,'/api/login',{username:'guest',password:newPassword},200);
sql.prepare('UPDATE pending SET expires=? WHERE hash=?').run(now()-1,await digest(expiredEmail.cookies.get('__Host-hap_pending')));
await expect(expiredEmail,'/api/login-email',{code:'444444'},401);
await expect(expiredEmail,'/api/mfa',{factor,code:'654321'},401);
const attempts=new Client();
await expect(attempts,'/api/login',{username:'guest',password:newPassword},200);
for(let i=0;i<5;i++)await expect(attempts,'/api/login-email',{code:'000000'},401);
await expect(attempts,'/api/login-email',{code:'444444'},429);
assert.equal((await expect(attempts,'/api/me',undefined,200)),null);
// Self-service session management: owner-only, current device stays active, no map loss.
sql.exec('DELETE FROM limits');
await expect(anon,'/api/account/sessions',undefined,401);
const ownList=await expect(own,'/api/account/sessions',undefined,200);
assert.ok(ownList.sessions.length>=2);
const current=ownList.sessions.find(x=>x.current),otherOwner=ownList.sessions.find(x=>!x.current&&x.scope==='portal');
assert.ok(current&&otherOwner);
assert.ok(ownList.sessions.every(x=>!('uid' in x)&&!('email' in x)&&!('parent' in x)));
await expect(own,'/api/account/revoke-session',{id:current.id},400);
await expect(own,'/api/account/revoke-session',{id:otherOwner.id},403,{origin:'https://evil.test'});
const g3=new Client();
await expect(g3,'/api/login',{username:'guest',password:newPassword},200);
await expect(g3,'/api/login-email',{code:'444444'},200);
await expect(g3,'/api/mfa',{factor,code:'654321'},200);
const g3current=(await expect(g3,'/api/account/sessions',undefined,200)).sessions.find(x=>x.current);
await expect(g3,'/api/account/revoke-session',{id:current.id},404);
await expect(own,'/api/account/revoke-session',{id:g3current.id},404);
await expect(g3,'/api/account/revoke-session',{id:g3current.id},400);
const ownerOtherApp=new Client(ae);
const otherGrant=await expect(owner2,'/api/launch',{},200);
await expect(ownerOtherApp,'/enter',{grant:otherGrant.grant},200,{form:true,origin:portal});
const ownApp=new Client(ae),ownGrant=await expect(own,'/api/launch',{},200);
await expect(ownApp,'/enter',{grant:ownGrant.grant},200,{form:true,origin:portal});
await expect(own,'/api/account/revoke-session',{id:otherOwner.id},200);
assert.equal((await expect(owner2,'/api/me',undefined,200)),null);
await expect(ownerOtherApp,'/session',undefined,401);
await expect(ownApp,'/session',undefined,200);
const another=new Client();
await expect(another,'/api/login',{username:'owner-hap',password:'test-password-owner'},200);
const oldPending=new Map(another.cookies);
const snapshotPlans=JSON.stringify(sql.prepare('SELECT * FROM plans ORDER BY id').all());
const snapshotAcl=JSON.stringify(sql.prepare('SELECT * FROM plan_acl ORDER BY pid,kind,target').all());
await expect(own,'/api/account/revoke-other-sessions',{},200);
another.cookies=oldPending;
await expect(another,'/api/login-email',{code:'333333'},401);
assert.equal((await expect(own,'/api/me',undefined,200)).id,admin);
assert.equal((await expect(g3,'/api/me',undefined,200)).id,guest);
await expect(ownApp,'/session',undefined,200);
assert.equal(JSON.stringify(sql.prepare('SELECT * FROM plans ORDER BY id').all()),snapshotPlans);
assert.equal(JSON.stringify(sql.prepare('SELECT * FROM plan_acl ORDER BY pid,kind,target').all()),snapshotAcl);
// Switching/cancelling authentication invalidates the previous pending server challenge only.
sql.exec('DELETE FROM limits');
const cancelClient=new Client();
await expect(cancelClient,'/api/login',{username:'guest',password:newPassword},200);
const cancelledCookie=new Map(cancelClient.cookies);
await expect(cancelClient,'/api/cancel-auth',{},403,{origin:'https://evil.test'});
await expect(cancelClient,'/api/cancel-auth',{},200);
cancelClient.cookies=cancelledCookie;
await expect(cancelClient,'/api/login-email',{code:'444444'},401);
assert.equal((await expect(g3,'/api/me',undefined,200)).id,guest);
// Cancelled invitation no longer allows a password reset or factor enrolment while pending.
const revokedInvite=await expect(own,'/api/admin/invite',{email:'revoked-pending@example.test',nickname:'Revoked',ttl:900},200);
const revokedClient=new Client();
await expect(revokedClient,'/api/activate',{email:'revoked-pending@example.test',invite:revokedInvite.code,emailCode:'123456'},200);
await expect(own,'/api/admin/cancel-invite',{id:await digest(revokedInvite.code)},200);
await expect(revokedClient,'/api/password',{password:'never-set-password'},403);
await expect(revokedClient,'/api/enroll',{},403);
assert.equal(users.get('revoked-pending@example.test').password,undefined);
// Protected MVR is available only through the authenticated app origin, with capture permission
// isolated from the map/portal and network connections disabled in the standalone recorder.
const unauthMvr=new Client(ae);
await expect(unauthMvr,'/recorder.html',undefined,303);
const mvrGrant=await expect(own,'/api/launch',{},200);
await expect(unauthMvr,'/enter',{grant:mvrGrant.grant,destination:'https://evil.test'},403,{form:true,origin:portal});
assert.match(await expect(unauthMvr,'/enter',{grant:mvrGrant.grant,destination:'mvr'},200,{form:true,origin:portal}),/href="\/recorder.html"/);
const mvr=await unauthMvr.req('/recorder.html');assert.equal(mvr.status,200);count++;
assert.match(mvr.j,/PRIVATE_MVR/);assert.match(mvr.j,/hap_rc14_account/);assert.match(mvr.headers.get('Permissions-Policy'),/display-capture=\(self\)/);assert.match(mvr.headers.get('Content-Security-Policy'),/connect-src 'none'/);
const mapHeaders=(await unauthMvr.req('/')).headers;assert.match(mapHeaders.get('Permissions-Policy'),/display-capture=\(\)/);
await expect(own,'/recorder.html',undefined,404);
await expect(own,'/api/logout',{},200);
await expect(unauthMvr,'/recorder.html',undefined,303);
console.log('PASS',count,'HTTP assertions + shape validation, encrypted pending token and invite hashing; real SQLite, mocked Supabase and asset binding.');
