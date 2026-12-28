import {channel,readMacRelease} from './native-feed.js';
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdtempSync,existsSync,rmSync,readFileSync,writeFileSync,renameSync,accessSync,constants} from 'node:fs';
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

// One private directory per server. Only slots assigned by start() reach here.
export function seatAccess(marker){
 const path=slot=>marker+'.slot'+slot;
 return {
  read(slot){
   try{return readFileSync(path(slot),'utf8');}catch{return null;}
  },
  write(slot,value){
   // Unreal reads the whole token during admission. Never publish a partial one.
   const file=path(slot),tmp=file+'.'+randomBytes(8).toString('hex');
   try{
    writeFileSync(tmp,value,{mode:0o600,flag:'wx'});
    renameSync(tmp,file);
    return true;
   }catch{
    try{rmSync(tmp,{force:true});}catch{}
    // A missing file also denies admission if the volume is full.
    if(value==='closed')try{rmSync(file,{force:true});return true;}catch{}
    return false;
   }
  }
 };
}

export function startServer(bin,port,tickets,onReady,onExit,names=[],hardcore=false){
 const dir=mkdtempSync(join(tmpdir(),'khvosh-'));
 const marker=join(dir,'ready');
 let child;
 try {
  child=spawn(bin,serverArgs(bin,port,dir),{detached:true,stdio:'ignore',
   env:{...process.env,KHVOSH_READY:marker,KHVOSH_TICKETS:tickets.join(','),KHVOSH_NAMES:names.join(','),
        KHVOSH_REJOIN:'1',KHVOSH_HARDCORE:hardcore?'1':'0'}});
 } catch(e){rmSync(dir,{recursive:true,force:true});throw e;}
 let ended=false,kill;
 function signal(sig){if(child.pid&&!ended)try{process.kill(-child.pid,sig);}catch{}}
 function stop(){
  if(ended||kill)return;
  signal('SIGTERM');
  kill=setTimeout(()=>signal('SIGKILL'),5000);
 }
 const timer=setInterval(()=>{
  if(!kill && existsSync(marker)){clearInterval(timer);onReady(seatAccess(marker));}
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
 const heartbeat=45000,returnWindow=180000;
 const key=randomBytes(32);
 const proof=(code,password)=>createHmac('sha256',key).update(code).update(password).digest();
 const rooms=new Map(),busy=new Set();
 if(!Number.isInteger(slots)||slots<1||slots>32||!Number.isInteger(base)||base<1024||base+slots>65536)throw Error('Invalid UDP pool');
 function reset(room){
  for(const p of room.people.values())p.ready=false;
 }
 function close(room){
  if(rooms.get(room.code)!==room)return;
  rooms.delete(room.code);room.stop?.();
 }
 function remove(room,id,p){
  room.people.delete(id);reset(room);
  if(room.seats&&!room.seats.write(p.slot,'closed'))close(room);
 }
 function expired(room,p,now){
  if(!room.seats)return now-p.seen>heartbeat;
  if(now-p.seen>=returnWindow)return true;
  if(!p.returnBy || now<p.returnBy)return false;
  // Admission can happen between the last poll and the deadline.
  if(room.seats.read(p.slot)!=='active')return true;
  delete p.returnBy;
  return false;
 }
 function sweep(){
  const now=clock();
  for(const room of rooms.values()){
   if(now>=room.deadline){close(room);continue;}
   for(const [id,p] of room.people)if(expired(room,p,now))remove(room,id,p);
   if(!room.people.size)close(room);
  }
 }
 function start(room){
  let port=base;
  while(busy.has(port))port++;
  if(port>=base+slots)fail('Все игровые серверы заняты. Попробуйте позже.');
  busy.add(port);room.phase='starting';room.deadline=clock()+180000;
  // Capture the exact order passed to Unreal, including anyone who leaves
  // during startup. The visible roster can shrink, but slot numbers cannot.
  const crew=[...room.people.values()];
  const tickets=crew.map((p,i)=>{p.slot=i+1;p.ticket=secret();return p.ticket;});
  try {
   room.stop=launch(bin,port,tickets,seats=>{
    if(rooms.get(room.code)!==room || room.phase!=='starting')return;
    if(seats && crew.every(p=>seats.read(p.slot)==='waiting')){
     room.seats=seats;
     const present=new Set(room.people.values());
     for(const p of crew)if(!present.has(p)&&!seats.write(p.slot,'closed'))return close(room);
    }
    room.phase='playing';room.port=port;room.deadline=clock()+4*3600000;
   },()=>{
    busy.delete(port);
    if(rooms.get(room.code)===room)rooms.delete(room.code);
   },crew.map(p=>p.name),room.hardcore);
  }catch{busy.delete(port);rooms.delete(room.code);fail('Не удалось запустить игровой сервер.',503);}
 }
 function updateSeat(room,p,resume){
  if(!room.seats){
   if(resume)fail('Возврат в эту смену недоступен.');
   return;
  }
  const state=room.seats.read(p.slot);
  if(state==='active'){
   delete p.returnBy;
   if(resume)fail('Место ещё активно. Повторите после выхода из игры.');
  }else if(state==='away'){
   // Neither a poll nor a retry can extend the return window.
   p.returnBy??=p.seen+returnWindow;
   delete p.ticket;
   if(!resume)return;
   const next=secret();
   if(!room.seats.write(p.slot,next))fail('Не удалось подтвердить возврат в смену.',503);
   p.ticket=next;
  }else if(resume && (!p.ticket || (state!=='waiting' && state!==p.ticket))){
   // Retry only our original pending admission or an unconsumed replacement.
   fail('Не удалось подтвердить состояние места. Повторите позже.',503);
  }
 }
 function handle({action,code,token,name,build,ready,title,password='',hardcore,includeActive}){
  sweep();
  if(build!==version)fail('Версия изменилась. Перезапустите лаунчер.',412);
  if(action==='list'){
   return {rooms:[...rooms.values()].filter(r=>r.title && (includeActive===true || r.phase==='waiting' && r.people.size<capacity))
    .map(r=>({...info,code:r.code,title:r.title,count:r.people.size,locked:!!r.proof,
     ...(includeActive===true?{phase:r.phase,hardcore:r.hardcore}:{})}))};
  }
  let room=rooms.get(code);
  if(action==='create'||action==='join'){
   if(typeof name!=='string'||!/^[-\p{L}\p{N} _]{1,20}$/u.test(name)||!name.trim())fail('Ник: от 1 до 20 букв или цифр.',400);
   name=name.trim();
   if(typeof password!=='string'||password.length>48||(password&&!password.trim()))fail('Пароль: до 48 знаков, не только пробелы.',400);
   if(action==='create'){
    if(rooms.size>=64)fail('Слишком много комнат.');
    do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));
    room={code,people:new Map(),phase:'waiting',deadline:clock()+1800000,hardcore:hardcore===true};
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
  if(action==='poll'||action==='resume')updateSeat(room,me,action==='resume');
  me.seen=clock();
  const host=room.people.keys().next().value===token;
  if(action==='leave'){
   remove(room,token,me);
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
  }else if(!['create','join','poll','resume'].includes(action))fail('Неизвестная команда.',400);
  return {...info,code,token,host,title:room.title,hardcore:room.hardcore,locked:!!room.proof,ready:me.ready,phase:room.phase,
   players:Array.from(room.people.values(),({name,ready})=>({name,ready})),
   ...(room.phase==='playing'?{port:room.port,slot:me.slot,ticket:me.ticket,rejoin:!!room.seats}:{})};
 }
 function match(code,ticket){
  if(typeof code!=='string'||typeof ticket!=='string'||!/^[a-f0-9]{48}$/.test(ticket))return null;
  const r=rooms.get(code);
  const now=clock();
  if(!r||r.phase!=='playing'||r.deadline<=now)return null;
  for(const p of r.people.values())if(p.ticket===ticket && now-p.seen<=heartbeat && !expired(r,p,now))return r.port;
  return null;
 }
 return {handle,sweep,match,size:()=>rooms.size,shutdown(){for(const room of rooms.values())close(room);}};
}

export function configureLobby(env=process.env,macRelease=readMacRelease){
 const bin=env.KHVOSH_SERVER_BIN;
 if(!bin)return null;
 if(!isAbsolute(bin))throw Error('Expected absolute server executable path');
 accessSync(bin,constants.X_OK);
 const platforms=new Map(), downloads=new Map();
 let server,linux;
 for(const platform of ['win64','linux']){
  const {feed}=channel(platform,env);
  if(!feed||!existsSync(join(feed,'current.json')))continue;
  const manifest=readFileSync(join(feed,'current.json'));
  const r=JSON.parse(manifest);
  if(env.KHVOSH_RELEASE_ROOT && (!env.KHVOSH_VERSION||r.Version!==env.KHVOSH_VERSION))continue;
  if(server&&server!==r.Server)throw Error('Different server endpoints');
  if(platform==='linux'&&r.Platform==='linux'&&r.Version===env.KHVOSH_VERSION)linux=r;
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
 // Linux is the deployed server build. A mismatched optional Mac release
 // must never register under the Windows or Linux identity.
 const mac=linux&&macRelease(linux);
 if(mac){
  lobby.macos=mac;
  platforms.set('macos',mac.build);
 }
 lobby.platforms=platforms;
 lobby.downloads=downloads;
 lobby.version=version;
 setInterval(lobby.sweep,5000).unref();
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{
  lobby.shutdown();setTimeout(()=>process.exit(0),5500);
 });
 return lobby;
}

export function lobbyPlatform(pathname){
 return /^\/native\/(win64|linux|macos)\/lobby$/.exec(pathname)?.[1];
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
  if(platform==='macos'&&(!lobby.macos||lobby.platforms?.get(platform)!==lobby.macos.build))
   fail('Для этой версии нет подписанного выпуска Mac.',412);
  if(lobby.platforms){
   if(!lobby.platforms.has(platform)||input.build!==lobby.platforms.get(platform))fail('Обновите игру и перезапустите лаунчер.',412);
   input.build=lobby.version;
  }
  const state=lobby.handle(input);
  res.end(JSON.stringify(state));
 }catch(e){res.statusCode=e.status||400;res.end(JSON.stringify({error:e.status?e.message:'Неверный запрос.'}));}
}
