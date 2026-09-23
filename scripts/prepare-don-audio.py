"""Adapt the four operator-provided WAVs; usage: python scripts/prepare-don-audio.py INPUT_DIRECTORY"""
import subprocess,glob,json,hashlib,array,math,sys
from pathlib import Path
source=Path(sys.argv[1]);out=Path('public/audio/don');out.mkdir(parents=True,exist_ok=True);manifest={}
for name,pattern,level,channels in [('steps','footsteps---*',-18,1),('scare','jumpscare---*',-11,2),('breath','breathing---*',-22,1),('stun','stunned_autotune_screech_x2_loud---*',-14,2)]:
 p=glob.glob(str(source/pattern))[0]
 subprocess.run(['ffmpeg','-v','error','-y','-i',p,'-af',f'loudnorm=I={level}:TP=-1:LRA=9','-ar','48000','-ac',str(channels),'-c:a','libmp3lame','-b:a','160k',str(out/(name+'.mp3'))],check=True)
 manifest[name]={'source':Path(p).name,'sourceSHA256':hashlib.sha256(Path(p).read_bytes()).hexdigest(),'targetLUFS':level,'file':name+'.mp3'}
# Detect distinct impact attacks in the footstep recording, not repeated 14s layers.
p=out/'steps.mp3';raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-f','f32le','-ac','1','-ar','48000','-']);a=array.array('f',raw);block=480
rms=[math.sqrt(sum(v*v for v in a[i:i+block])/len(a[i:i+block])) for i in range(0,len(a),block)]
candidates=sorted(range(2,len(rms)-2),key=lambda i:rms[i],reverse=True);peaks=[]
for i in candidates:
 if rms[i]<max(rms)*.3:break
 if all(abs(i-j)>65 for j in peaks):peaks.append(i)
peaks.sort();offsets=[round(max(0,i*.01-.07),3) for i in peaks if i*.01+.6<len(a)/48000]
manifest['steps']['offsets']=offsets
(out/'recordings.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps(manifest,indent=2))
