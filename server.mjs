import {configureLobby,serveLobby} from './shared/native-lobby.js';
const nativeLobby=configureLobby();
import {nativeFeed} from './shared/native-feed.js';
import {vote,cameraControl} from './shared/fire.js';
import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {randomBytes} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {Game} from './shared/sim.js';
const root=resolve('dist'), rooms=new Map();
const RECONNECT_MS=Math.max(1000,Number(process.env.RECONNECT_MS)||120000);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.mp3':'audio/mpeg','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.glb':'model/gltf-binary'};
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://local');if(url.pathname==='/health'){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({ok:true,rooms:rooms.size}));}if(url.pathname==='/native/win64/lobby')return serveLobby(req,res,nativeLobby);
if(await nativeFeed(url.pathname,res,req,!!nativeLobby))return;
const landing=process.env.KHVOSH_HOME==='launcher'?'/launcher.html':'/index.html';
const name=decodeURIComponent(url.pathname==='/'?landing:url.pathname),file=resolve(root,'.'+name);if(!file.startsWith(root+sep)){res.writeHead(403);return res.end();}const info=await stat(file);if(!info.isFile())throw Error();const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':file.includes('/assets/')?'public, max-age=31536000, immutable':'no-cache'});res.end(bytes);}catch{res.writeHead(404);res.end('Not found. Run npm run build first.');}});
const wss=new WebSocketServer({server,path:'/socket',maxPayload:4096});
const send=(ws,o,critical=false)=>{if(ws.readyState===WebSocket.OPEN&&(critical||ws.bufferedAmount<256000))ws.send(JSON.stringify(o));};
// Membership and phase changes are reliable control messages. They must not be
// dropped by the backpressure guard used for disposable 20 Hz snapshots.
function state(room,critical=false){const snapshot=room.game.snapshot();const s={type:'state',room:room.code,state:critical?snapshot:{...snapshot,chatMessages:undefined}};for(const ws of room.clients.values())send(ws,s,critical);}
function startIfReady(room){
 const players=Object.values(room.game.players).filter(p=>p.connected!==false);
 if(room.game.phase==='lobby'&&players.length&&players.every(p=>p.ready))room.game.ready(players[0].id,true);
}
function removeMember(room,pid){
 room.sessions.delete(pid);room.game.removePlayer(pid);
 startIfReady(room);
}
wss.on('connection',(ws,req)=>{
 if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host){ws.close(1008,'Origin mismatch');return;}}catch{ws.close();return;}}
 let pid=randomBytes(8).toString('hex'),room=null,budget=0;ws.alive=true;ws.on('pong',()=>{ws.alive=true;});const budgetTimer=setInterval(()=>budget=0,1000);
 ws.on('message',raw=>{if(room&&room.clients.get(pid)!==ws)return;if(++budget>80){ws.close(1008,'Too many messages');return;}try{const m=JSON.parse(raw);
 if(m.type==='resume'){
  if(room)return;
  const candidate=rooms.get(String(m.code||'').toUpperCase()),session=candidate?.sessions.get(m.id);
  if(!session||typeof m.token!=='string'||session.token!==m.token||(session.expires&&session.expires<=Date.now()))return send(ws,{type:'error',code:'RESUME_EXPIRED',message:'Вернуться в смену не удалось: время ожидания истекло или сервер был перезапущен.'});
  room=candidate;pid=m.id;const previous=room.clients.get(pid);room.clients.set(pid,ws);session.expires=0;room.game.players[pid].connected=true;room.game.input(pid,{});previous?.close(4001,'Session resumed elsewhere');
  send(ws,{type:'joined',id:pid,room:room.code,token:session.token,resumed:true,reconnectMs:RECONNECT_MS},true);state(room,true);
 }else if(m.type==='leave'&&room){
  room.clients.delete(pid);removeMember(room,pid);if(!room.sessions.size)rooms.delete(room.code);else state(room,true);room=null;ws.close(1000,'Left session');
 }else if(m.type==='create'||m.type==='join'){
  if(room)return;
  if(m.type==='create'){if(rooms.size>=32)return send(ws,{type:'error',message:'Все комнаты заняты. Попробуйте позже.'});const code=randomBytes(3).toString('hex').toUpperCase();room={code,game:new Game(),clients:new Map(),sessions:new Map()};rooms.set(code,room);}else room=rooms.get(String(m.code||'').toUpperCase());
  if(!room)return send(ws,{type:'error',message:'Комната не найдена.'});
  if(!room.game.addPlayer(pid,m.name)){room=null;return send(ws,{type:'error',message:'Комната заполнена или игра уже началась.'});}
  const token=randomBytes(32).toString('hex');room.sessions.set(pid,{token,expires:0});room.game.players[pid].connected=true;room.clients.set(pid,ws);send(ws,{type:'joined',id:pid,room:room.code,token,reconnectMs:RECONNECT_MS},true);state(room,true);
 }else if(m.type==='vote'&&room){if(vote(room.game,pid,m.candidate))state(room,true);
 }else if(m.type==='cameraControl'&&room){cameraControl(room.game,pid,m.control||{});
 }else if(m.type==='chat'&&room){const result=room.game.chat(pid,m.text);send(ws,{type:'chatAck',ok:result.ok,message:result.message||''},true);if(result.ok)state(room,true);
 }else if(m.type==='ready'&&room){room.game.ready(pid,!!m.ready);state(room,true);}
 else if(m.type==='input'&&room){const input={};for(const k of ['forward','back','left','right','sprint','crawl','interact','lower','flash','throw','ac','camera','roll'])input[k]=m.input?.[k]===true;for(const k of ['yaw','pitch'])input[k]=Number.isFinite(m.input?.[k])?m.input[k]%(Math.PI*2):0;if(Number.isInteger(m.input?.floor)&&m.input.floor>=0&&m.input.floor<4)input.floor=m.input.floor;if(Number.isInteger(m.input?.wire)&&m.input.wire>=0&&m.input.wire<4)input.wire=m.input.wire;room.game.input(pid,input);}
 }catch{send(ws,{type:'error',message:'Некорректное сообщение.'});}});
 ws.on('close',()=>{clearInterval(budgetTimer);if(room&&room.clients.get(pid)===ws){
 room.clients.delete(pid);const session=room.sessions.get(pid);if(session)session.expires=Date.now()+RECONNECT_MS;
  const p=room.game.players[pid];if(p){p.connected=false;p.moving=false;p.sprinting=false;p.revive=0;if(room.game.phase==='lobby')p.ready=false;}room.game.input(pid,{});startIfReady(room);state(room,true);
 }});
 ws.on('error',()=>{});
});
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue;}ws.alive=false;ws.ping();}},10000);
setInterval(()=>{const now=Date.now();for(const room of rooms.values()){
 for(const [pid,session] of room.sessions)if(session.expires&&session.expires<=now){removeMember(room,pid);}
 if(!room.sessions.size){rooms.delete(room.code);continue;}
 if(room.clients.size&&room.game.phase!=='lobby'){room.game.tick(.05);state(room);}
}},50);
server.listen(Number(process.env.PORT)||4173,process.env.HOST||'127.0.0.1',()=>console.log('Хвощевая: http://127.0.0.1:'+(Number(process.env.PORT)||4173)));
