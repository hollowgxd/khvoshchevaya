import {channel} from './native-feed.js';
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdtempSync,existsSync,rmSync,readFileSync,accessSync,constants} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {tmpdir} from 'node:os';

const secret=()=>randomBytes(24).toString('hex');
function fail(message,status=409){throw Object.assign(new Error(message),{status});}

// Let Unreal use the ServerDefaultMap cooked into each slot. Older games
// start on Office, while 0.4.4 ships Office_Edit and no Office package.
export function serverArgs(bin,port,dir){
 return [...(bin.endsWith('-Linux-Shipping')?['Khvosh']:[]),'-port='+port,'-unattended','-NoSound','-NoSteam','-NoP4',
  '-NoPortFallback','-UserDir='+dir];
}

export function startServer(bin,port,tickets,onReady,onExit,names=[]){
 const dir=mkdtempSync(join(tmpdir(),'khvosh-'));
 const marker=join(dir,'ready');
 let child;
 try {
  child=spawn(bin,serverArgs(bin,port,dir),{detached:true,stdio:'ignore',
   env:{...process.env,KHVOSH_READY:marker,KHVOSH_TICKETS:tickets.join(','),KHVOSH_NAMES:names.join(',')}});
 } catch(e){rmSync(dir,{recursive:true,force:true});throw e;}
 let ended=false,kill;
 function signal(sig){if(child.pid&&!ended)try{process.kill(-child.pid,sig);}catch{}}
 function stop(){
  if(ended||kill)return;
  signal('SIGTERM');
  kill=setTimeout(()=>signal('SIGKILL'),5000);
 }
 const timer=setInterval(()=>{
  if(!kill && existsSync(marker)){clearInterval(timer);onReady();}
 },500);
 function done(){
  if(ended)return;
  ended=true;clearInterval(timer);clearTimeout(kill);
  rmSync(dir,{recursive:true,force:true});onExit();
 }
 child.once('error',done);child.once('exit',done);
 return stop;
}

// Rollback can serve an older dedicated server with this same lobby.
function crewCapacity(version){
 const fields=/^(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?$/.exec(version);
 if(!fields)return 4;
 const [,major,minor,patch,hotfix=0]=fields.map(Number);
 return major>0||minor>4||minor===4&&(patch>=8||patch===7&&hotfix>=1)?8:4;
}

export function makeLobby({bin,base,slots,version,launch=startServer,clock=Date.now}){
 const capacity=crewCapacity(version);
 const info=capacity===8?{capacity}:{};
 const key=randomBytes(32);
 const proof=(code,password)=>createHmac('sha256',key).update(code).update(password).digest();
 const rooms=new Map(),busy=new Set();
 if(!Number.isInteger(slots)||slots<1||slots>32||!Number.isInteger(base)||base<1024||base+slots>65536)throw Error('Invalid UDP pool');
 function reset(room){
  for(const p of room.people.values())p.ready=false;
 }
 function close(room){
  rooms.delete(room.code);room.stop?.();
 }
 function sweep(){
  const now=clock();
  for(const room of rooms.values()){
   if(now>=room.deadline){close(room);continue;}
   for(const [id,p] of room.people)if(now-p.seen>45000){
    room.people.delete(id);reset(room);
   }
   if(!room.people.size)close(room);
  }
 }
 function start(room){
  let port=base;
  while(busy.has(port))port++;
  if(port>=base+slots)fail('Все игровые серверы заняты. Попробуйте позже.');
  busy.add(port);room.phase='starting';room.deadline=clock()+180000;
  const tickets=Array.from(room.people.values(),p=>p.ticket=secret());
  try {
   room.stop=launch(bin,port,tickets,()=>{
    if(rooms.get(room.code)!==room)return;
    room.phase='playing';room.port=port;room.deadline=clock()+4*3600000;
   },()=>{
    busy.delete(port);
    if(rooms.get(room.code)===room)rooms.delete(room.code);
   },Array.from(room.people.values(),p=>p.name));
  }catch{busy.delete(port);rooms.delete(room.code);fail('Не удалось запустить игровой сервер.',503);}
 }
 function handle({action,code,token,name,build,ready,title,password=''}){
  sweep();
  if(build!==version)fail('Версия изменилась. Перезапустите лаунчер.',412);
  if(action==='list'){
   return {rooms:[...rooms.values()].filter(r=>r.title && r.phase==='waiting' && r.people.size<capacity)
    .map(r=>({...info,code:r.code,title:r.title,count:r.people.size,locked:!!r.proof}))};
  }
  let room=rooms.get(code);
  if(action==='create'||action==='join'){
   if(typeof name!=='string'||!/^[-\p{L}\p{N} _]{1,20}$/u.test(name)||!name.trim())fail('Ник: от 1 до 20 букв или цифр.',400);
   name=name.trim();
   if(typeof password!=='string'||password.length>48||(password&&!password.trim()))fail('Пароль: до 48 знаков, не только пробелы.',400);
   if(action==='create'){
    if(rooms.size>=64)fail('Слишком много комнат.');
    do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));
    room={code,people:new Map(),phase:'waiting',deadline:clock()+1800000};
    // Older launchers do not send a title: preserve invite-only visibility.
    if(title!==undefined){
     if(typeof title!=='string'||!/^[-\p{L}\p{N} _.,!№]{0,32}$/u.test(title))fail('Название: до 32 букв, цифр или знаков . , ! № _ -',400);
     room.title=title.trim()||'Смена · '+name;
     if([...rooms.values()].some(r=>r.title?.toLowerCase()===room.title.toLowerCase()))fail('Название комнаты занято.');
    }
    if(password)room.proof=proof(code,password);
    rooms.set(code,room);
   }
   if(!room)fail('Комната не найдена.',404);
   if(room.phase!=='waiting'||room.people.size>=capacity)fail('Комната заполнена или матч уже начался.');
   if(action==='join'&&room.proof){
    const now=clock();
    if(!room.limit||room.limit.until<=now)room.limit={until:now+15000,left:10};
    if(room.limit.left<=0)fail('Слишком много попыток. Подождите 15 секунд.',429);
    if(!timingSafeEqual(room.proof,proof(code,password))){room.limit.left--;fail('Неверный пароль.',403);}
   }
   for(const p of room.people.values())if(p.name.toLowerCase()===name.toLowerCase())fail('Ник занят.');
   token=secret();room.people.set(token,{name,seen:clock()});reset(room);
  }
  const me=room?.people.get(token);
  if(!me)fail('Сессия закрыта или истекла.',410);
  me.seen=clock();
  const host=room.people.keys().next().value===token;
  if(action==='leave'){
   room.people.delete(token);reset(room);
   if(!room.people.size)close(room);
   return {};
  }
  if(action==='ready'||action==='start'){
   if(room.phase!=='waiting')fail('Матч уже запускается.');
   if(action==='ready')me.ready=ready===true;
   else{
    if(!host||![...room.people.values()].every(p=>p.ready))fail('Старт доступен хозяину, когда все готовы.');
    start(room);
   }
  }else if(!['create','join','poll'].includes(action))fail('Неизвестная команда.',400);
  return {...info,code,token,host,title:room.title,locked:!!room.proof,ready:me.ready,phase:room.phase,
   players:Array.from(room.people.values(),({name,ready})=>({name,ready})),
   ...(room.phase==='playing'?{port:room.port,ticket:me.ticket}:{})};
 }
 function match(code,ticket){
  if(typeof code!=='string'||typeof ticket!=='string'||!/^[a-f0-9]{48}$/.test(ticket))return null;
  const r=rooms.get(code);
  if(!r||r.phase!=='playing'||r.deadline<=clock())return null;
  for(const p of r.people.values())if(p.ticket===ticket && clock()-p.seen<=45000)return r.port;
  return null;
 }
 return {handle,sweep,match,size:()=>rooms.size,shutdown(){for(const room of rooms.values())close(room);}};
}

export function configureLobby(env=process.env){
 const bin=env.KHVOSH_SERVER_BIN;
 if(!bin)return null;
 if(!isAbsolute(bin))throw Error('Expected absolute server executable path');
 accessSync(bin,constants.X_OK);
 const platforms=new Map(), downloads=new Map();
 let server;
 for(const platform of ['win64','linux']){
  const {feed}=channel(platform,env);
  if(!feed||!existsSync(join(feed,'current.json')))continue;
  const manifest=readFileSync(join(feed,'current.json'));
  const r=JSON.parse(manifest);
  if(env.KHVOSH_RELEASE_ROOT && (!env.KHVOSH_VERSION||r.Version!==env.KHVOSH_VERSION))continue;
  if(server&&server!==r.Server)throw Error('Different server endpoints');
  server=r.Server;
  const info={};
  if(r.Platform===platform && typeof r.Launcher?.Version==='string' && /^\d+\.\d+\.\d+$/.test(r.Launcher.Version))
   info.launcherVersion=r.Launcher.Version;
  if(Array.isArray(r.Files) && r.Files.length && r.Files.every(f=>Number.isSafeInteger(f?.Size)&&f.Size>=0))
   info.gameBytes=r.Files.reduce((n,f)=>n+f.Size,0);
  downloads.set(platform,info);
  platforms.set(platform,createHash('sha256').update(manifest).digest('hex'));
 }
 if(!server)throw Error('No matching release for server');
 const base=Number(server.split(':').at(-1));
 const version=env.KHVOSH_VERSION||platforms.get('win64');
 const lobby=makeLobby({bin,base,slots:Number(env.KHVOSH_SLOTS||1),version});
 lobby.platforms=platforms;
 lobby.downloads=downloads;
 lobby.version=version;
 setInterval(lobby.sweep,5000).unref();
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{
  lobby.shutdown();setTimeout(()=>process.exit(0),5500);
 });
 return lobby;
}

let budget=400;
setInterval(()=>budget=400,1000).unref();
export async function serveLobby(req,res,lobby,platform='win64'){
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('Cache-Control','no-store');
 try{
  if(!lobby)fail('Игровой сервер пока недоступен.',503);
  if(--budget<0)fail('Повторите позже.',429);
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')fail('Нужен POST JSON.',400);
  let data='';
  req.setEncoding('utf8');
  for await(const part of req){data+=part;if(data.length>2048)fail('Запрос слишком длинный.',413);}
  const input=JSON.parse(data);
  if(lobby.platforms){
   if(!lobby.platforms.has(platform)||input.build!==lobby.platforms.get(platform))fail('Обновите игру и перезапустите лаунчер.',412);
   input.build=lobby.version;
  }
  const state=lobby.handle(input);
  res.end(JSON.stringify(state));
 }catch(e){res.statusCode=e.status||400;res.end(JSON.stringify({error:e.status?e.message:'Неверный запрос.'}));}
}
