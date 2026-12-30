import importlib.util
from pathlib import Path
_spec=importlib.util.spec_from_file_location('hap_backup',Path(__file__).with_name('secure-backup.py'))
_impl=importlib.util.module_from_spec(_spec);_spec.loader.exec_module(_impl)
encrypt,decrypt,MAX=_impl.encrypt,_impl.decrypt,_impl.MAX
