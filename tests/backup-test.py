import importlib.util
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'tools'/'secure-backup.py'
s=importlib.util.spec_from_file_location('backup',p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
original=b'private synthetic plan and data'; pw='a synthetic password for testing'
data=m.encrypt(original,pw);assert original not in data and m.decrypt(data,pw)==original
for b,k in [(data,'wrong password'),(data[:-1]+bytes([data[-1]^1]),pw),(b'bad',pw)]:
    try:m.decrypt(b,k)
    except Exception:pass
    else:raise AssertionError('accepted invalid backup')
print('PASS backup AES-GCM round-trip, wrong password, corruption and format rejection')
