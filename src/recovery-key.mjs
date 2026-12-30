// RC14 development primitive, NOT a login endpoint. No secrets are sent to the server.
// A server must register the public key after fresh owner authentication, and atomically
// consume each challenge while revoking previous sessions/credentials during recovery.
const te=new TextEncoder(),td=new TextDecoder();
const ITER=600000, FORMAT='hap-recovery-v1', SUITE='ECDSA-P256/AES-256-GCM/PBKDF2-SHA256';
const fail=()=>{throw new Error('Ficheiro ou contrassenha inválidos.');};
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
function unb64(s,n){if(typeof s!=='string'||s.length>4096||!/^[A-Za-z0-9_-]+$/.test(s))fail();let bytes;try{bytes=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));}catch{fail();}if((n!==undefined&&bytes.length!==n)||b64(bytes)!==s)fail();return bytes;}
const nonce=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
function validOrigin(s){try{let u=new URL(s);return u.protocol==='https:'&&u.origin===s&&s.length<=254;}catch{return false;}}
function validUID(s){return typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);}
function validPassword(s){return typeof s==='string'&&s.length>=20&&s.length<=512;}
async function derive(pw,salt){if(!validPassword(pw))fail();const material=await crypto.subtle.importKey('raw',te.encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
function metadata(r){if(r?.format!==FORMAT||r.suite!==SUITE||r.iterations!==ITER||!validOrigin(r.origin)||!validUID(r.uid))fail();unb64(r.id,32);unb64(r.salt,32);unb64(r.iv,12);return te.encode(JSON.stringify([FORMAT,SUITE,ITER,r.origin,r.uid,r.id,r.salt,r.iv]));}
function challengeBytes(ch,identity,now=Date.now()){if(ch?.purpose!=='hap-admin-recovery'||ch.origin!==identity.origin||ch.uid!==identity.uid||ch.id!==identity.id||!validOrigin(ch.origin)||!validUID(ch.uid)||!Number.isSafeInteger(ch.expires)||ch.expires<=now||ch.expires>now+5*60*1000)fail();unb64(ch.nonce,32);return te.encode(JSON.stringify([FORMAT,ch.purpose,ch.origin,ch.uid,ch.id,ch.nonce,ch.expires]));}
export async function createRecoveryKey({origin,uid,passphrase}){
 if(!validOrigin(origin)||!validUID(uid)||!validPassword(passphrase))fail();
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const salt=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
 const r={format:FORMAT,suite:SUITE,iterations:ITER,origin,uid,id:nonce(),salt:b64(salt),iv:b64(iv)};
 const key=await derive(passphrase,salt),pkcs8=new Uint8Array(await crypto.subtle.exportKey('pkcs8',pair.privateKey));
 try{r.ciphertext=b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:metadata(r)},key,pkcs8));}finally{pkcs8.fill(0);}
 return {file:JSON.stringify(r),registration:{origin,uid,id:r.id,publicKey:b64(await crypto.subtle.exportKey('spki',pair.publicKey))}};
}
export function readRecoveryKey(file){if(typeof file!=='string'||file.length>8192)fail();let r;try{r=JSON.parse(file);}catch{fail();}if(!r||Object.keys(r).sort().join(',')!=='ciphertext,format,id,iterations,iv,origin,salt,suite,uid')fail();metadata(r);const ct=unb64(r.ciphertext);if(ct.length<32||ct.length>512)fail();return r;}
export async function signRecoveryChallenge(file,passphrase,challenge,expectedOrigin){
 const r=readRecoveryKey(file);if(r.origin!==expectedOrigin)fail();const data=challengeBytes(challenge,r);
 let raw;
 try{const aes=await derive(passphrase,unb64(r.salt,32));raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(r.iv,12),additionalData:metadata(r)},aes,unb64(r.ciphertext)));const key=await crypto.subtle.importKey('pkcs8',raw,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);return b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,data));}
 catch{fail();}finally{raw?.fill(0);}
}
// Call only with public registration fetched from trusted server storage, never request JSON.
// Signature verification DOES NOT consume a nonce. The API must handle that atomically.
export async function verifyRecoverySignature(registration,challenge,signature,now=Date.now()){
 try{const data=challengeBytes(challenge,registration,now),pub=await crypto.subtle.importKey('spki',unb64(registration.publicKey),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,unb64(signature,64),data);}catch{return false;}
}
export function newRecoveryChallenge(registration,now=Date.now()){const ch={purpose:'hap-admin-recovery',origin:registration.origin,uid:registration.uid,id:registration.id,nonce:nonce(),expires:now+5*60*1000};challengeBytes(ch,registration,now);return ch;}
