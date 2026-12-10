"""Generate a static HTTPS patch feed from a packaged Windows client. current.json is replaced last."""
import argparse, hashlib, json, os, shutil, tempfile
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('client',type=Path);p.add_argument('output',type=Path);p.add_argument('server')
a=p.parse_args()
if not (a.client/'Khvosh.exe').is_file(): p.error('not a packaged Windows client')
src=a.client.resolve(); dst=a.output.resolve()
if dst==src or src in dst.parents: p.error('output must be outside client')
objects=dst/'objects';objects.mkdir(parents=True,exist_ok=True)
files=[]
for path in sorted(src.rglob('*')):
    if path.is_symlink(): raise ValueError(f'not a packaged file: {path}')
    if not path.is_file(): continue
    with path.open('rb') as f: h=hashlib.file_digest(f,'sha256').hexdigest()
    if not (objects/h).exists():
        with tempfile.NamedTemporaryFile(dir=objects,delete=False) as t, path.open('rb') as f: shutil.copyfileobj(f,t)
        os.replace(t.name,objects/h)
    files.append(dict(Path=path.relative_to(src).as_posix(),Hash=h,Size=path.stat().st_size))
with tempfile.NamedTemporaryFile(dir=dst,mode='w',delete=False) as t: json.dump(dict(Server=a.server,Files=files),t,sort_keys=True)
os.replace(t.name,dst/'current.json')
