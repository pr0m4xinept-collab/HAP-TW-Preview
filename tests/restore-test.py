"""Actual SQLite migration, encrypted export, restore to a separate database, safe revocation."""
import sqlite3, pathlib, tempfile, sys
base=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base/'tools'))
from secure_backup_import import decrypt
from importlib.util import spec_from_file_location,module_from_spec
spec=spec_from_file_location('backup_d1',base/'tools'/'backup-d1.py');mod=module_from_spec(spec);spec.loader.exec_module(mod)
db=sqlite3.connect(':memory:');db.execute('PRAGMA foreign_keys=ON')
for file in sorted((base/'migrations').glob('*.sql')):db.executescript(file.read_text())
db.execute("INSERT INTO accounts(id,email,nickname,active,can_create,created) VALUES('u1','fixture1@example.test','Test owner',1,1,1),('u2','fixture2@example.test','Revoked',0,0,1)")
db.execute("INSERT INTO plans(id,owner,title,world,content,updated) VALUES('p1','u1','Fixture only','pt119.tribalwars.com.pt','[]',1)")
db.execute("UPDATE plans SET title='New revision',version=2,updated=2 WHERE id='p1'")
db.execute("INSERT INTO sessions(hash,uid,scope,expires,created) VALUES('session1','u1','portal',9999999999,1)")
db.execute("INSERT INTO launches(hash,parent,expires) VALUES('launch1','session1',9999999999)")
db.execute("INSERT INTO invites(hash,email,nickname,can_create,expires,status) VALUES('invite1','fixture3@example.test','Test',0,9999999999,'ready')")
db.commit()
raw='\n'.join(db.iterdump()).encode()
with tempfile.TemporaryDirectory() as d:
    path=mod.save_verified(raw,'synthetic long backup phrase',pathlib.Path(d))
    assert raw not in path.read_bytes()
    restored=sqlite3.connect(':memory:');restored.executescript(decrypt(path.read_bytes(),'synthetic long backup phrase').decode())
    restored.execute('PRAGMA foreign_keys=ON');restored.executescript((base/'tools'/'restore-safety.sql').read_text())
    assert restored.execute('PRAGMA integrity_check').fetchone()==('ok',)
    assert restored.execute('PRAGMA foreign_key_check').fetchall()==[]
    assert restored.execute('SELECT paused FROM settings').fetchone()==(1,)
    assert restored.execute('SELECT active FROM accounts WHERE id="u2"').fetchone()==(0,)
    for table in ('sessions','launches','invites','pending','limits'):assert restored.execute('SELECT count(*) FROM '+table).fetchone()==(0,)
    assert restored.execute('SELECT title,version FROM plans').fetchone()==('New revision',2)
    assert restored.execute('SELECT version FROM plan_revisions ORDER BY version').fetchall()==[(1,),(2,)]
    assert db.execute('SELECT count(*) FROM sessions').fetchone()==(1,)
print('PASS encrypted SQLite backup/restoration in isolated database; revisions preserved and old sessions invalidated')
