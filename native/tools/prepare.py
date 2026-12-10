"""Prepare native import tasks. DON_SOURCE points to the original Meshy folder."""
import hashlib, json, os, re, subprocess
from pathlib import Path
native = Path(__file__).resolve().parents[1]
stage = native/'Staged'
stage.mkdir(exist_ok=True)
tasks = []
def add(path, group, rel):
    name = re.sub(r'[^A-Za-z0-9_]', '_', rel.stem)
    dest = '/Game/Imported/'+group+'/'+('/'.join(rel.parent.parts)+'/' if rel.parent.parts else '')+name
    dest = re.sub(r'[^A-Za-z0-9_/]', '_', dest)
    tasks.append(dict(source=str(path), destination=dest, sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
public = native.parent/'public'
for path in sorted(public.rglob('*')):
    if path.suffix.lower() not in {'.mp3','.glb','.jpg','.png'}: continue
    rel = path.relative_to(public)
    if path.suffix=='.mp3':
        out = stage/rel.with_suffix('.wav')
        out.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(path),'-c:a','pcm_s16le',str(out)],check=True)
        path=out
    add(path,'GameAssets',rel)
don=Path(os.environ['DON_SOURCE']).resolve()
for name in ['rigged_character','idle','walking_with_skin','running_with_skin','combat_animations']:
    p=don/(name+'.glb')
    add(p,'MeshyDon',Path(p.name))
(stage/'imports.json').write_text(json.dumps(tasks,indent=2))
print(f'{len(tasks)} source files prepared')
