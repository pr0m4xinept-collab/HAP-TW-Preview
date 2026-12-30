#!/usr/bin/env python3
"""Opt-in local automated backup; never puts a plaintext SQL export into git.
Remote export only when --remote is given explicitly. No secrets written to logs.
The key file is optional, for a scheduled run on the OWNER'S machine.
"""
import argparse, datetime, getpass, os, pathlib, stat, subprocess, tempfile
from secure_backup_import import encrypt, decrypt, MAX

def passphrase(key_file):
    if key_file:
        path=pathlib.Path(key_file).expanduser()
        if path.is_symlink() or not path.is_file():raise SystemExit('Ficheiro de chave inválido.')
        if os.name!='nt' and stat.S_IMODE(path.stat().st_mode)&0o077:raise SystemExit('A chave deve ter permissões 0600.')
        pw=path.read_text().rstrip('\r\n')
    else:
        pw=getpass.getpass('Frase-passe do backup: ')
        if pw!=getpass.getpass('Repete a frase-passe: '):raise SystemExit('Frase-passe diferente.')
    if len(pw)<16:raise SystemExit('Frase-passe de pelo menos 16 caracteres.')
    return pw

def save_verified(data,password,folder):
    if len(data)>MAX:raise ValueError('Backup excede limite local.')
    folder.mkdir(parents=True,exist_ok=True)
    name='HAP-RC14-D1-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')+'.sql.enc'
    target=folder/name;enc=encrypt(data,password)
    if decrypt(enc,password)!=data:raise ValueError('Falha de verificação do backup.')
    with os.fdopen(os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'wb') as f:f.write(enc);f.flush();os.fsync(f.fileno())
    # Verify the exact bytes persisted on disk before claiming success.
    if decrypt(target.read_bytes(),password)!=data:raise ValueError('Falha de integridade em disco.')
    return target

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    source=parser.add_mutually_exclusive_group(required=True);source.add_argument('--remote',action='store_true');source.add_argument('--from-sql',type=pathlib.Path)
    parser.add_argument('--config',type=pathlib.Path,default=pathlib.Path('portal.jsonc'))
    parser.add_argument('--database',default='hap-rc14')
    parser.add_argument('--output-dir',type=pathlib.Path,required=True)
    parser.add_argument('--key-file',help='Optional local private file (0600 on POSIX); never commit to Git.')
    args=parser.parse_args(); pw=passphrase(args.key_file)
    if args.remote:
        if not args.config.is_file():raise SystemExit('Configuração de alojamento não encontrada.')
        with tempfile.TemporaryDirectory(prefix='hap-rc14-export-') as td:
            out=pathlib.Path(td)/'snapshot.sql'
            subprocess.run(['npx','--no-install','wrangler','d1','export',args.database,'--remote','--config',str(args.config.resolve()),'--output',str(out)],check=True)
            if not out.is_file() or out.stat().st_size>MAX:raise SystemExit('Exportação ausente ou demasiado grande.')
            data=out.read_bytes()
            p=save_verified(data,pw,args.output_dir)
    else:
        if args.from_sql.stat().st_size>MAX:raise SystemExit('Backup demasiado grande.')
        p=save_verified(args.from_sql.read_bytes(),pw,args.output_dir)
    print('Backup cifrado e verificado:',p.name)
if __name__=='__main__':main()
