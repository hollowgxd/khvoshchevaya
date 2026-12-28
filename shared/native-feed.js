import {stat, readFile} from 'node:fs/promises';
import {createReadStream,readFileSync} from 'node:fs';
import {createHash,verify} from 'node:crypto';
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
const desktopFiles={linux:'KhvoshLauncher-x86_64.AppImage',win64:'KhvoshLauncher.exe'};
const stable=/^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
function compare(a,b){
 const x=a.split('.').map(Number),y=b.split('.').map(Number);
 return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];
}
// Never use releases/latest: that tag belongs to the game, not the bootstrap.
export function selectDesktop(rows,previous){
 let best=previous;
 for(const row of rows){
  if(row.draft!==false||row.prerelease!==false||!row.tag_name?.startsWith('launcher-v')||!Array.isArray(row.assets))continue;
  const version=row.tag_name.slice(10);
  if(!stable.test(version)||compare(version,best.version)<=0)continue;
  const sizes={};
  for(const [id,file] of Object.entries(desktopFiles)){
   const a=row.assets.find(x=>x.name===file);
   if(a?.state==='uploaded'&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=100*1024*1024&&
      /^sha256:[a-f0-9]{64}$/.test(a.digest)&&a.browser_download_url===releases+'/download/launcher-v'+version+'/'+file)sizes[id]=a.size;
  }
  if(sizes.win64&&sizes.linux)best={version,sizes};
 }
 return best;
}
// A cold cache on a server with the eight-seat launcher must never point
// to the legacy six-row UI when the releases API is unavailable.
const shippedDesktop=new Map([
 ['1.7.1',{version:'1.7.1',sizes:{linux:3975672,win64:7648256}}],
 ['1.7.2',{version:'1.7.2',sizes:{linux:3979768,win64:7653888}}]
]);
// Read the signed channel once at container startup, without a network dependency.
// It can supply file sizes but never a host or an executable path.
export const desktopKey='-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAn6uy3eZY9SUVcL2NiEWDxim7jy+HFcGSDfX8FmK7vzw=\n-----END PUBLIC KEY-----';
// Mac ships inside the launcher. Only the signed file inventory goes into
// the server image. Never derive a server, path or executable from this file.
export function verifyMacRelease(envelope,reference,key=desktopKey){
 try{
  const {Payload,Signature}=envelope;
  if(typeof Payload!=='string'||Payload.length>11184812||typeof Signature!=='string'||Signature.length!==88)return null;
  const manifest=Buffer.from(Payload,'base64'),signature=Buffer.from(Signature,'base64');
  if(manifest.length>8*1024*1024||signature.length!==64||manifest.toString('base64')!==Payload||
     signature.toString('base64')!==Signature||!verify(null,manifest,key,signature))return null;
  const m=JSON.parse(manifest.toString('utf8'));
  if(m.Platform!=='macos'||!stable.test(m.Version)||!/^[a-f0-9]{40}$/.test(m.Commit)||
     !m.Server||!m.Engine||!Array.isArray(m.Files)||
     ['Commit','Version','Engine','Server'].some(k=>typeof m[k]!=='string'||m[k]!==reference[k]))return null;
  const seen=new Set(),required=new Set(['Info.plist','MacOS/Khvosh','_CodeSignature/CodeResources']);
  let gameBytes=0,cooked=false;
  const prefix='Khvosh.app/Contents/';
  for(const {Path,Hash,Size} of m.Files){
   if(typeof Path!=='string'||!Path.startsWith(prefix)||/[\\:\x00]/.test(Path)||
      Path.split('/').some(s=>!s||s==='.'||s==='..')||seen.has(Path.toLowerCase())||
      typeof Hash!=='string'||!/^[a-f0-9]{64}$/.test(Hash)||!Number.isSafeInteger(Size)||Size<0)return null;
   seen.add(Path.toLowerCase());
   if(Size>0){
    required.delete(Path.slice(prefix.length));
    if(Path.endsWith('.ucas'))cooked=true;
   }
   gameBytes+=Size;
  }
  if(required.size||!cooked||!Number.isSafeInteger(gameBytes))return null;
  return {manifest,signature,gameBytes,build:createHash('sha256').update(manifest).digest('hex')};
 }catch{return null;}
}

export function readMacRelease(reference){
 try{
  const envelope=JSON.parse(readFileSync(new URL('../macos-release.json',import.meta.url),'utf8'));
  if(Object.keys(envelope).length===0)return null;
  const mac=verifyMacRelease(envelope,reference);
  if(mac)return mac;
 }catch{}
 console.warn('Mac lobby unavailable: incompatible or unsigned macos-release.json');
 return null;
}

export function signedDesktop(channel){
 try{
  const sizes={};let version;
  if(Object.keys(channel).length!==2)return null;
  for(const id of ['linux','win64']){
   const {Payload,Signature}=channel[id];
   const raw=Buffer.from(Payload,'base64');
   if(raw.length>16384||!verify(null,raw,desktopKey,Buffer.from(Signature,'base64')))return null;
   const data=JSON.parse(raw.toString('utf8')),a=data.Launcher;
   if(data.Kind!=='khvosh-desktop-v1'||data.Platform!==id||!stable.test(data.Version)||
      data.Version!==a.Version||version&&version!==a.Version||!/^[a-f0-9]{64}$/.test(a.SHA256)||
      !Number.isSafeInteger(a.Size)||a.Size<1||a.Size>100*1024*1024)return null;
   version=a.Version;sizes[id]=a.Size;
  }
  return {version,sizes};
 }catch{return null;}
}
try{
 const channel=signedDesktop(JSON.parse(readFileSync(new URL('../launcher-update.json',import.meta.url),'utf8')));
 if(channel)shippedDesktop.set(channel.version,channel);
}catch{/* Older images can still use the known pairs and release discovery. */}
// Known good cold-start pair. Share one refresh across both platforms and all tabs.
let desktop={version:'1.7.0',sizes:{linux:3975672,win64:7646208}},nextCheck=0,pending;
async function desktopRelease(){
 if(pending)return pending;
 if(Date.now()<nextCheck)return desktop;
 nextCheck=Date.now()+180000;
 pending=(async()=>{
  try{
   const r=await fetch('https://api.github.com/repos/hollowgxd/khvoshchevaya/releases?per_page=30',{
    redirect:'error',headers:{'User-Agent':'khvosh-site'},signal:AbortSignal.timeout(3000)});
   if(!r.ok)throw Error('HTTP '+r.status);
   desktop=selectDesktop(await r.json(),desktop);
  }catch(e){console.warn('Launcher discovery: keeping',desktop.version,e.message)}
  return desktop;
 })();
 try{return await pending}finally{pending=null}
}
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
 if(path.startsWith('/native/macos/')){
  const mac=online?.macos;
  const available=!!mac&&online.platforms.get('macos')===mac.build;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(path==='/native/macos/status.json'){
   res.setHeader('Content-Type','application/json; charset=utf-8');
   res.end(JSON.stringify(available?{available,version:online.version,gameBytes:mac.gameBytes}:{available}));
   return true;
  }
  if(!available)return false;
  const sig=path==='/native/macos/current.sig';
  if(!sig&&path!=='/native/macos/current.json')return false;
  const data=sig?mac.signature:mac.manifest;
  res.setHeader('Content-Type',sig?'application/octet-stream':'application/json');
  res.setHeader('Content-Length',data.length);
  res.end(req.method==='HEAD'?undefined:data);
  return true;
 }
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
   const discovered=await desktopRelease();
   const bundled=shippedDesktop.get(details?.launcherVersion);
   const {version:launcherVersion,sizes}=bundled&&compare(discovered.version,bundled.version)<0?bundled:discovered;
   const url=releases+'/download/launcher-v'+launcherVersion+'/'+desktopFiles[m[1]];
   res.end(JSON.stringify({available:true,...details,version,url,launcherVersion,launcherBytes:sizes[m[1]]}));return true;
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
