import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {random,now,digest} from '../src/auth.mjs';
import worker from '../src/worker.mjs';
const db=new DatabaseSync(':memory:');
const migration=name=>db.exec(readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8'));
migration('0001.sql');migration('0002.sql');
const admin='10000000-0000-4000-8000-000000000001',member='10000000-0000-4000-8000-000000000002',portal='https://portal.example.test',app='https://app.example.test';
const time=now(),rawA=random(),rawM=random(),hashA=await digest(rawA),hashM=await digest(rawM),rawPending=random(),hashPending=await digest(rawPending);
db.prepare("INSERT INTO accounts(id,email,nickname,can_create,created) VALUES(?,?,?,?,?)").run(admin,'owner@example.test','Admin',1,time);
db.prepare("INSERT INTO accounts(id,email,nickname,can_create,created) VALUES(?,?,?,?,?)").run(member,'member@example.test','Member',1,time);
db.prepare("INSERT INTO plans(id,owner,title,world,content,updated) VALUES(?,?,?,?,?,?)").run('plan1',member,'Private map','pt119.tribalwars.com.pt','[]',time);
db.prepare("INSERT INTO plan_acl(pid,kind,target,edit,export) VALUES(?,?,?,?,?)").run('plan1','user',admin,0,0);
for(const [h,id] of [[hashA,admin],[hashM,member]])db.prepare("INSERT INTO sessions(hash,uid,scope,expires,created) VALUES(?,?,'portal',?,?)").run(h,id,time+3600,time);
db.prepare("INSERT INTO pending(hash,uid,email,encrypted,expires) VALUES(?,?,?,?,?)").run(hashPending,member,'member@example.test','old-pending',time+60);
const snapshot=()=>JSON.stringify([db.prepare('SELECT id,email,nickname,can_create FROM accounts ORDER BY id').all(),db.prepare('SELECT * FROM sessions ORDER BY uid').all(),db.prepare('SELECT * FROM plans').all(),db.prepare('SELECT * FROM plan_acl').all(),db.prepare('SELECT * FROM plan_revisions').all()]);
const before=snapshot();
migration('0003.sql');
assert.equal(snapshot(),before);
assert.equal(db.prepare('SELECT email_verified FROM pending').get().email_verified,0);
assert.equal(db.prepare('SELECT username FROM accounts WHERE id=?').get(member).username,'hap-'+member.replaceAll('-',''));
assert.throws(()=>db.prepare('UPDATE accounts SET username=? WHERE id=?').run('HAP-'+member.replaceAll('-',''),admin));
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
class D1 {
 prepare(q){return {bind:(...args)=>{const stmt=db.prepare(q);return {first:async()=>stmt.get(...args)||null,all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:{changes:Number(stmt.run(...args).changes)}})};}};}
 withSession(){return this;}
 async batch(items){db.exec('BEGIN');try{const out=[];for(const i of items)out.push(await i.run());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}
}
const env={MODE:'portal',DB:new D1(),PORTAL_ORIGIN:portal,APP_ORIGIN:app,ADMIN_ID:admin,ADMIN_EMAIL:'owner@example.test',ADMIN_USERNAME:'Owner-HAP',SUPABASE_URL:'https://demo.supabase.co',SUPABASE_PUBLIC_KEY:'synthetic-public',SUPABASE_ADMIN_KEY:'synthetic-secret',PENDING_KEY:random()};
const updated=(await import('../src/worker.mjs?candidate=upgrade-test')).default;
const request=async(w,path,raw,method='GET',data)=>{const headers=new Headers();if(raw)headers.set('Cookie','__Host-hap_session='+raw);if(method==='POST'){headers.set('Origin',portal);headers.set('Content-Type','application/json');}return w.fetch(new Request(portal+path,{method,headers,body:data?JSON.stringify(data):undefined}),env);};
assert.equal((await (await request(worker,'/api/me',rawA)).json()).id,admin);
assert.equal((await (await request(updated,'/api/me',rawM)).json()).id,member);
assert.equal((await (await request(updated,'/api/me',null)).json()),null);
assert.equal((await (await request(updated,'/api/plans',rawM)).json())[0].id,'plan1');
assert.equal((await request(updated,'/api/admin/state',rawM)).status,403);
assert.equal((await request(updated,'/api/logout',rawM,'POST',{})).status,200);
assert.equal((await (await request(worker,'/api/me',rawA)).json()).id,admin);
assert.equal((await (await request(updated,'/api/me',rawM)).json()),null);
console.log('PASS additive migration preserves existing account IDs, plans, ACL, revisions and active sessions across worker reload; old pending challenge blocked, distinct devices and logout isolated');
