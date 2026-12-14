import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {nativeFeed} from './shared/native-feed.js';
import {configureLobby,serveLobby} from './shared/native-lobby.js';

const lobby=configureLobby();
const html=await readFile('public/launcher.html');
const cover=await readFile('public/images/don-face-v2.png');
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 try {
  const {pathname}=new URL(req.url,'http://localhost');
  const route=pathname.match(/^\/native\/(win64|linux)\/lobby$/);
  if(route)return await serveLobby(req,res,lobby,route[1]);
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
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
});
server.listen(Number(process.env.PORT)||4173,process.env.HOST||'127.0.0.1',()=>console.log('Launcher ready'));
