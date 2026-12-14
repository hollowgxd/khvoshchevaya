import {stat, readFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {join} from 'node:path';

const feed=process.env.KHVOSH_FEED;
const archive='KhvoshLauncher-win64.zip';
const prefix='/native/win64/';

async function available() {
 if (!feed) return false;
 try {
  const zip=await stat(join(feed,archive));
  const manifest=JSON.parse(await readFile(join(feed,'current.json'),'utf8'));
  if (!zip.isFile() || !zip.size || !manifest.Server || !manifest.Files?.some(f=>f.Path==='Khvosh.exe' && f.Size>0)) return false;
  for (const {Hash,Size} of manifest.Files) {
   if (!/^[a-f0-9]{64}$/.test(Hash)) return false;
   const obj=await stat(join(feed,'objects',Hash));
   if (!obj.isFile() || obj.size!==Size) return false;
  }
  return true;
 } catch {return false;}
}
export async function nativeFeed(path,res,req,online){
 if (!path.startsWith(prefix)) return false;
 const name=path.slice(prefix.length);
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if (name==='status.json') {
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify({available:online && await available()}));
  return true;
 }
 const object=/^objects\/[a-f0-9]{64}$/.test(name);
 try {
  if (!online || !feed || (!object && (![archive,'current.json'].includes(name)||!await available()))) throw Error();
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
