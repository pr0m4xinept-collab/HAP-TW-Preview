#!/usr/bin/env python3
"""Run by the owner on a trusted local machine, before exposing the portal.
No passwords, PINs, MFA secrets or tokens are written to files."""
import getpass,json,urllib.request,urllib.error,re,sys

def ask(prompt): return input(prompt).strip()
base=ask('URL do projeto Supabase (https://...supabase.co): ').rstrip('/')
if not re.fullmatch(r'https://[a-z0-9-]+\.supabase\.co',base): sys.exit('URL inválido.')
key=getpass.getpass('Chave publishable/anon: ')
mail=ask('E-mail do administrador (já confirmado no Supabase): ')
expected=ask('UUID do administrador, copiado do painel Auth: ')
password=getpass.getpass('Palavra-passe própria do administrador: ')
def api(path,body=None,token=None):
    h={'apikey':key,'Content-Type':'application/json'}
    if token: h['Authorization']='Bearer '+token
    elif key.startswith('eyJ'):h['Authorization']='Bearer '+key
    req=urllib.request.Request(base+'/auth/v1'+path,headers=h,data=None if body is None else json.dumps(body).encode())
    try:
        with urllib.request.urlopen(req,timeout=20) as r:return json.load(r)
    except urllib.error.HTTPError as e:sys.exit(f'Pedido recusado ({e.code}). Verifica o painel do fornecedor. Não foi guardada nenhuma credencial.')
token=api('/token?grant_type=password',{'email':mail,'password':password})['access_token'];del password
u=api('/user',token=token)
if u.get('id')!=expected or u.get('email','').lower()!=mail.lower() or not u.get('email_confirmed_at'):sys.exit('Identidade diferente da conta administrativa confirmada.')
factors=[f for f in u.get('factors',[]) if f.get('factor_type')=='totp' and f.get('status')=='verified']
if factors:
    factor=factors[0]['id'];print('Autenticador já configurado. Confirma o PIN atual.')
else:
    f=api('/factors',{'factor_type':'totp','friendly_name':'HAP Admin','issuer':'HAP Tactical Suite'},token)
    factor=f['id'];print('Introduz a chave no autenticador (TOTP 6 dígitos, 30 segundos):\n'+f['totp']['secret'])
challenge=api('/factors/'+factor+'/challenge',{},token)['id']
code=getpass.getpass('PIN TOTP: ')
api('/factors/'+factor+'/verify',{'challenge_id':challenge,'code':code},token)
print('Autenticador confirmado pelo fornecedor. Fecha este terminal e não partilhes a chave.')
