#!/usr/bin/env python3
"""Offline AES-256-GCM + scrypt, fail closed. No passphrase in arguments or logs.
Encrypt exported D1 SQL or local RC13 backups; decrypt only into a NEW file."""
import argparse, getpass, os, pathlib, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.scrypt import Scrypt
MAGIC=b'HAPRC14BK1'
MAX=256*1024*1024
def derive(password,salt):return Scrypt(salt=salt,length=32,n=2**17,r=8,p=1).derive(password.encode())
def encrypt(data,password):
    salt=os.urandom(16);nonce=os.urandom(12);header=MAGIC+salt+nonce
    return header+AESGCM(derive(password,salt)).encrypt(nonce,data,header)
def decrypt(data,password):
    if not data.startswith(MAGIC) or len(data)<len(MAGIC)+44:raise ValueError('Formato inválido')
    i=len(MAGIC);salt=data[i:i+16];nonce=data[i+16:i+28];header=data[:i+28]
    return AESGCM(derive(password,salt)).decrypt(nonce,data[i+28:],header)
def main():
    p=argparse.ArgumentParser();p.add_argument('mode',choices=['encrypt','decrypt']);p.add_argument('source');p.add_argument('output');a=p.parse_args()
    src=pathlib.Path(a.source);dst=pathlib.Path(a.output)
    if src.stat().st_size>MAX or dst.exists():sys.exit('Ficheiro demasiado grande ou destino existente.')
    pw=getpass.getpass('Frase-passe do backup: ')
    if a.mode=='encrypt':
        if len(pw)<16 or pw!=getpass.getpass('Repete a frase-passe: '):sys.exit('Frase-passe insuficiente ou diferente.')
    try:out=(encrypt if a.mode=='encrypt' else decrypt)(src.read_bytes(),pw)
    except Exception:sys.exit('Falha de autenticação ou formato; nada foi gravado.')
    with os.fdopen(os.open(dst,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'wb') as f:f.write(out)
    print('Ficheiro criado; o original permanece intacto.')
if __name__=='__main__':main()
