import {attachMatch} from "./shared/native-match.js";
import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import https from 'node:https';
import {readFile} from 'node:fs/promises';
import {nativeFeed} from './shared/native-feed.js';
import {configureLobby,serveLobby} from './shared/native-lobby.js';

const lobby=configureLobby();
const html=await readFile('public/launcher.html');
const cover=await readFile('public/images/don-face-v2.png');
async function film(path,req,res){
 const size=(await stat(path)).size;
 let start=0,end=size-1;
 const range=req.headers.range;
 res.setHeader('Accept-Ranges','bytes');
 if(range!==undefined){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);
  if(m?.[1]){
   start=Number(m[1]);
   if(m[2])end=Math.min(end,Number(m[2]));
  }else if(m?.[2])start=Math.max(0,size-Number(m[2]));
  else start=size;
  if(start>=size||start>end){
   res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();
  }
  res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
 }
 res.writeHead(range?206:200,{'Content-Type':'video/mp4','Content-Length':end-start+1,'Cache-Control':'public, max-age=3600'});
 if(req.method==='HEAD')return res.end();
 await pipeline(createReadStream(path,{start,end}),res);
}
const handle=async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 try {
  const {pathname}=new URL(req.url,'http://localhost');
  if(/^\/night\/[a-zA-Z0-9_-]+\.webp$/.test(pathname)){
   const image=await readFile('public'+pathname).catch(()=>null);
   if(!image){res.writeHead(404);return res.end();}
   res.setHeader('Content-Type','image/webp');res.setHeader('Cache-Control','public, max-age=3600');return res.end(image);
  }
  if(process.env.KHVOSH_TLS && !req.socket.encrypted && pathname.startsWith('/native/')&&!pathname.endsWith('/status.json')){
   res.writeHead(403);return res.end();
  }
  if(pathname==='/night/host.pem' && process.env.KHVOSH_TLS){
   res.setHeader('Content-Type','application/x-pem-file');return res.end(await readFile(process.env.KHVOSH_TLS+'/cert.pem'));
  }
  const route=pathname.match(/^\/native\/(win64|linux)\/lobby$/);
  if(route)return await serveLobby(req,res,lobby,route[1]);
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
  if(pathname==='/night/intro.mp4'||pathname==='/night/gameplay.mp4')
   return await film('public'+pathname,req,res);
  if(pathname==='/health'){
   res.setHeader('Content-Type','application/json');
   return res.end(JSON.stringify({ok:true,mode:'launcher',rooms:lobby?.size()??0}));
  }
  if(await nativeFeed(pathname,res,req,lobby))return;
  if(['/','/launcher.html','/index.html'].includes(pathname)){
   res.setHeader('Content-Type','text/html; charset=utf-8');
   return res.end(html);
  }
  if(pathname==='/images/don-face-v2.png'){
   res.setHeader('Content-Type','image/png');
   res.setHeader('Cache-Control','public, max-age=86400');
   return res.end(cover);
  }
  res.writeHead(404);res.end();
 }catch{
  if(res.headersSent)return res.destroy();
  res.writeHead(400);res.end();
 }
};
if(process.env.KHVOSH_TLS){
 const root=process.env.KHVOSH_TLS;
 const secure=https.createServer({key:await readFile(root+'/key.pem'),cert:await readFile(root+'/cert.pem'),minVersion:'TLSv1.2'},handle).listen(18443,'0.0.0.0');
 attachMatch(secure,lobby);
}
http.createServer(handle).listen(Number(process.env.PORT)||4173,process.env.HOST||'127.0.0.1',()=>console.log('Launcher ready'));
