// Password and TOTP are handled by the managed Supabase Auth service, never by HAP.
export const encoder=new TextEncoder();
export const decoder=new TextDecoder();
export const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
export const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
export const digest=async s=>b64(await crypto.subtle.digest('SHA-256',encoder.encode(s)));
export const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export const email=s=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s.trim().toLowerCase():null;
export const username=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_.-]{2,63}$/i.test(s.trim())?s.trim().toLowerCase():null;
export const now=()=>Math.floor(Date.now()/1000);
export class Fault extends Error{constructor(status,message){super(message);this.status=status;}}
export function requireThat(ok,status=400,message='Pedido inválido.'){if(!ok)throw new Fault(status,message);}
export function settings(e){
  const validOrigin=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!s.includes('REPLACE')}catch{return false}};
  requireThat(e.DB&&uuid(e.ADMIN_ID)&&email(e.ADMIN_EMAIL)&&validOrigin(e.PORTAL_ORIGIN)&&validOrigin(e.APP_ORIGIN)&&e.PORTAL_ORIGIN!==e.APP_ORIGIN,503,'Serviço por configurar.');
  requireThat(['portal','app'].includes(e.MODE),503,'Serviço por configurar.');
  if(e.MODE==='portal'){requireThat(username(e.ADMIN_USERNAME)&&!e.ADMIN_USERNAME.includes('REPLACE')&&!e.ADMIN_USERNAME.toLowerCase().startsWith('hap-')&&validOrigin(e.SUPABASE_URL)&&e.SUPABASE_URL.endsWith('.supabase.co')&&e.SUPABASE_PUBLIC_KEY&&!e.SUPABASE_PUBLIC_KEY.includes('REPLACE')&&e.SUPABASE_ADMIN_KEY&&!e.SUPABASE_ADMIN_KEY.includes('REPLACE')&&typeof e.PENDING_KEY==='string'&&/^[\w-]{43}$/.test(e.PENDING_KEY)&&unb64(e.PENDING_KEY).length===32,503,'Autenticação por configurar.');}
}
export async function seal(value,key,context){
  const k=await crypto.subtle.importKey('raw',unb64(key),'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12)); 
  return b64(iv)+'.'+b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(context)},k,encoder.encode(value)));
}
export async function openSeal(value,key,context){
  const [iv,ct]=value.split('.');const k=await crypto.subtle.importKey('raw',unb64(key),'AES-GCM',false,['decrypt']);
  return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv),additionalData:encoder.encode(context)},k,unb64(ct)));
}
export function claims(token){
  try{return JSON.parse(decoder.decode(unb64(token.split('.')[1])))}catch{throw new Fault(401,'Sessão inválida.')}
}
export class Auth{
  constructor(env){this.e=env;}
  async call(path,{body,token,admin=false,method=body?'POST':'GET'}={}){
    const k=admin?this.e.SUPABASE_ADMIN_KEY:this.e.SUPABASE_PUBLIC_KEY,headers={apikey:k,'Content-Type':'application/json'};
    if(token)headers.Authorization='Bearer '+token; else if(k.startsWith('eyJ'))headers.Authorization='Bearer '+k;
    const r=await fetch(this.e.SUPABASE_URL+'/auth/v1'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error'});
    let x;try{x=await r.json()}catch{x={};}
    if(!r.ok)throw new Fault(r.status===429?429:r.status>=500?503:401,r.status===429?'Demasiadas tentativas. Tenta mais tarde.':r.status>=500?'Autenticação indisponível.':'Não foi possível autenticar ou confirmar. Verifica os dados.');
    return x;
  }
  async identity(token,aal2=false){
    // Claims are used ONLY after the provider has authenticated the exact JWT.
    const u=await this.call('/user',{token});const c=claims(token);
    requireThat(uuid(u.id)&&u.id===c.sub&&c.iss===this.e.SUPABASE_URL+'/auth/v1'&&c.aud==='authenticated'&&c.role==='authenticated'&&Number.isFinite(c.exp)&&c.exp>now()&&u.email_confirmed_at&&email(u.email),401,'Identidade não confirmada.');
    requireThat(!aal2||c.aal==='aal2',403,'Autenticação de dois fatores necessária.');
    return {id:u.id,email:email(u.email),aal:c.aal,factors:Array.isArray(u.factors)?u.factors:[]};
  }
  async login(mail,password){return this.call('/token?grant_type=password',{body:{email:mail,password}});}
  async adminUser(id){const v=await this.call('/admin/users/'+id,{admin:true});return v.user||v;}
  async sendInvite(mail){return this.call('/invite',{admin:true,body:{email:mail}});}
  async verifyInvite(mail,code){return this.call('/verify',{body:{email:mail,token:code,type:'invite'}});}
  async sendLoginCode(mail){return this.call('/otp',{body:{email:mail,create_user:false}});}
  async verifyLoginCode(mail,code){return this.call('/verify',{body:{email:mail,token:code,type:'email'}});}
  async sendRecovery(mail){return this.call('/recover',{body:{email:mail}});}
  async verifyRecovery(mail,code){return this.call('/verify',{body:{email:mail,token:code,type:'recovery'}});}
  async setPassword(token,password){return this.call('/user',{method:'PUT',token,body:{password}});}
  async enroll(token){return this.call('/factors',{token,body:{factor_type:'totp',friendly_name:'HAP '+Date.now(),issuer:'HAP Tactical Suite'}});}
  async challenge(token,factor){return this.call('/factors/'+factor+'/challenge',{token,body:{}});}
  async verify(token,factor,challenge,code){return this.call('/factors/'+factor+'/verify',{token,body:{challenge_id:challenge,code}});}
  async logout(token){try{await this.call('/logout?scope=local',{token,body:{}})}catch{/* HAP opaque session still revoked independently. */}}
}
