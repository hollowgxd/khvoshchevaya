import {stat, readFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {join} from 'node:path';

export function channel(platform,env=process.env){
 const feed=env.KHVOSH_RELEASE_ROOT?join(env.KHVOSH_RELEASE_ROOT,platform):platform==='win64'?env.KHVOSH_FEED:null;
 return {feed,archive:'KhvoshLauncher-'+platform+'.zip',entry:platform==='linux'?'Khvosh.sh':'Khvosh.exe'};
}

async function available({feed,archive,entry},version) {
 if (!feed) return false;
 try {
  const zip=await stat(join(feed,archive));
  const manifest=JSON.parse(await readFile(join(feed,'current.json'),'utf8'));
  if (!zip.isFile() || !zip.size || !manifest.Server || !manifest.Files?.some(f=>f.Path===entry && f.Size>0)) return false;
  if(version && version!==manifest.Version)return false;
  if(entry==='Khvosh.sh'&&!manifest.Files.some(f=>f.Path==='Khvosh/Binaries/Linux/Khvosh-Linux-Shipping'&&f.Size>0))return false;
  for (const {Hash,Size} of manifest.Files) {
   if (!/^[a-f0-9]{64}$/.test(Hash)) return false;
   const obj=await stat(join(feed,'objects',Hash));
   if (!obj.isFile() || obj.size!==Size) return false;
  }
  return true;
 } catch {return false;}
}
const releases='https://github.com/hollowgxd/khvoshchevaya/releases';
const checks=new Map();
// The signed bootstrap resolves its manifest via Latest, not via the VPS tag.
// Keep its button closed between server deployment and release promotion.
async function promoted(platform,version){
 const cached=checks.get(platform);
 if(cached?.version===version && cached.until>Date.now())return cached.result;
 const result=fetch(releases+'/latest/download/'+platform+'.json',{
  method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(4500)
 }).then(r=>{
  if(![301,302,307,308].includes(r.status))return 'unreachable';
  return r.headers.get('location')===releases+'/download/v'+version+'/'+platform+'.json'?'ready':'publishing';
 }).catch(()=>'unreachable');
 checks.set(platform,{version,result,until:Date.now()+15000});
 return result;
}

export async function nativeFeed(path,res,req,online){
 const m=path.match(/^\/native\/(linux|win64)\//);
 if(!m)return false;
 const prefix=m[0],ch=channel(m[1]),{feed,archive}=ch;
 const version=process.env.KHVOSH_VERSION;
 if(online?.platforms&&!online.platforms.has(m[1]))online=false;
 const details=online?.downloads?.get(m[1]);
 online=!!online;
 const name=path.slice(prefix.length);
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if (name==='status.json') {
  res.setHeader('Content-Type','application/json');
  if(online && process.env.KHVOSH_PUBLIC?.split(',').includes(m[1]) && /^[0-9]+[.][0-9]+[.][0-9]+$/.test(version)){
   if(details?.launcherVersion){
    const state=await promoted(m[1],version);
    if(state!=='ready'){res.end(JSON.stringify({available:false,state}));return true}
   }
   const file=m[1]==='win64'?'KhvoshLauncher.exe':'KhvoshLauncher-x86_64.AppImage';
   const url=releases+'/download/launcher-v1.3.0/'+file;
   res.end(JSON.stringify({available:true,version,url,...details,launcherVersion:'1.3.0'}));return true;
  }
  const ready=online && await available(ch,version);
  res.end(JSON.stringify({available:ready,...(ready&&version?{version}:{})}));
  return true;
 }
 const object=/^objects\/[a-f0-9]{64}$/.test(name);
 try {
  if (!online || !feed || (!object && (![archive,'current.json'].includes(name)||!await available(ch,version)))) throw Error();
  const file=join(feed,name);
  const info=await stat(file);
  if (!info.isFile()) throw Error();
  if (name===archive) res.setHeader('Content-Disposition','attachment; filename="'+archive+'"');
  if (object) res.setHeader('Cache-Control','public, max-age=31536000, immutable');
  let start=0,end=info.size-1,status=200;
  if(object)res.setHeader('Accept-Ranges','bytes');
  if(object && req.headers.range){
   const m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
   start=Number(m?.[1]);
   if(m?.[2])end=Math.min(end,Number(m[2]));
   if(!m||!Number.isSafeInteger(start)||start>end){
    res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return true;
   }
   status=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+info.size);
  }
  res.writeHead(status,{'Content-Length':end-start+1,'Content-Type':name==='current.json'?'application/json':object?'application/octet-stream':'application/zip'});
  if(req.method==='HEAD'||!info.size)res.end();else await pipeline(createReadStream(file,{start,end}),res);
 } catch {
  if (!res.headersSent) {res.writeHead(404);res.end();}
  else res.destroy();
 }
 return true;
}
