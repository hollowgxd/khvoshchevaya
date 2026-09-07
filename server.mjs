import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {randomBytes} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {Game} from './shared/sim.js';
const root=resolve('dist'), rooms=new Map();
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.mp3':'audio/mpeg','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://local');if(url.pathname==='/health'){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({ok:true,rooms:rooms.size}));}const name=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname),file=resolve(root,'.'+name);if(!file.startsWith(root+sep)){res.writeHead(403);return res.end();}const info=await stat(file);if(!info.isFile())throw Error();const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':file.includes('/assets/')?'public, max-age=31536000, immutable':'no-cache'});res.end(bytes);}catch{res.writeHead(404);res.end('Not found. Run npm run build first.');}});
const wss=new WebSocketServer({server,path:'/socket',maxPayload:4096});
const send=(ws,o)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<256000)ws.send(JSON.stringify(o));};
function state(room){const s={type:'state',room:room.code,state:room.game.snapshot()};for(const ws of room.clients.values())send(ws,s);}
wss.on('connection',(ws,req)=>{
 if(req.headers.origin){try{if(new URL(req.headers.origin).host!==req.headers.host){ws.close(1008,'Origin mismatch');return;}}catch{ws.close();return;}}
 const pid=randomBytes(8).toString('hex');let room=null,budget=0;const budgetTimer=setInterval(()=>budget=0,1000);
 ws.on('message',raw=>{if(++budget>80){ws.close(1008,'Too many messages');return;}try{const m=JSON.parse(raw);if(m.type==='create'||m.type==='join'){
  if(room)return;
  if(m.type==='create'){if(rooms.size>=32)return send(ws,{type:'error',message:'Все комнаты заняты. Попробуйте позже.'});const code=randomBytes(3).toString('hex').toUpperCase();room={code,game:new Game(),clients:new Map()};rooms.set(code,room);}else room=rooms.get(String(m.code||'').toUpperCase());
  if(!room)return send(ws,{type:'error',message:'Комната не найдена.'});
  if(!room.game.addPlayer(pid,m.name)){room=null;return send(ws,{type:'error',message:'Комната заполнена или игра уже началась.'});}
  room.clients.set(pid,ws);send(ws,{type:'joined',id:pid,room:room.code});state(room);
 }else if(m.type==='ready'&&room){room.game.ready(pid,!!m.ready);state(room);}
 else if(m.type==='input'&&room){const input={};for(const k of ['forward','back','left','right','sprint','crawl','interact','lower','flash','throw'])input[k]=m.input?.[k]===true;for(const k of ['yaw','pitch'])input[k]=Number.isFinite(m.input?.[k])?m.input[k]%(Math.PI*2):0;if(Number.isInteger(m.input?.floor)&&m.input.floor>=0&&m.input.floor<4)input.floor=m.input.floor;room.game.input(pid,input);}
 }catch{send(ws,{type:'error',message:'Некорректное сообщение.'});}});
 ws.on('close',()=>{clearInterval(budgetTimer);if(room){room.clients.delete(pid);room.game.removePlayer(pid);if(!room.clients.size)rooms.delete(room.code);else{if(room.game.phase==='lobby'&&Object.values(room.game.players).every(p=>p.ready))room.game.ready(Object.keys(room.game.players)[0],true);state(room);}}});
 ws.on('error',()=>{});
});
let step=0;setInterval(()=>{step++;for(const room of rooms.values()){room.game.tick(.05);if(step%2===0)state(room);}},50);
server.listen(Number(process.env.PORT)||4173,process.env.HOST||'127.0.0.1',()=>console.log('Хвощевая: http://127.0.0.1:'+(Number(process.env.PORT)||4173)));
