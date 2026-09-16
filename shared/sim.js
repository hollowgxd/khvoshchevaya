import {WORLD,CELL,CELL_X,FLOOR_HEIGHT,DOOR_WIDTH,WALL_THICKNESS,LIFT_HALF_WIDTH,LIFT_HALF_DEPTH,STAIR_HALF_WIDTH,STAIR_LANE_HALF_WIDTH,STAIR_WALL_CLEARANCE,stairLandingBounds,cell,distance,id,fits,path,sight,rng} from './world.js';
export const STATES={PATROL:'ПАТРУЛЬ',SUSPICIOUS:'ПОДОЗРЕНИЕ',INVESTIGATE:'ИССЛЕДУЕТ ШУМ',SEARCH:'ПОИСК',CONFIRM:'ПРИСМАТРИВАЕТСЯ',CHASE:'ПОГОНЯ',LOST:'ПОТЕРЯЛ СЛЕД',HIDE:'ПРОВЕРЯЕТ УКРЫТИЕ'};
export const FLASH_DRAIN=2,FLASH_CHARGE=2,FLASH_RESTART=5;
const clone=o=>({...o});
const insideLift=(p,e)=>p.f===e.f&&Math.abs(p.x-e.x)<LIFT_HALF_WIDTH-.12&&Math.abs(p.z-e.z)<LIFT_HALF_DEPTH-.12;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smoothStep=n=>n*n*(3-2*n);
const corridorSide=(s,x)=>(x-s.innerX)*-s.side>=-.04;
const stairFootprint=(s,x,z)=>{const landing=stairLandingBounds(s,STAIR_WALL_CLEARANCE);return x>=Math.min(landing.min,s.innerX)-.04&&x<=Math.max(landing.max,s.innerX)+.04&&Math.abs(z-10*CELL)<STAIR_HALF_WIDTH;};
function stairSurface(s,lower,x,z){
 if(!stairFootprint(s,x,z))return null;const t=clamp((x-s.innerX)/(s.outerX-s.innerX)),base=lower*FLOOR_HEIGHT,lowerLane=Math.abs(z-s.lowerZ)<=STAIR_LANE_HALF_WIDTH,upperLane=Math.abs(z-s.upperZ)<=STAIR_LANE_HALF_WIDTH,turn=stairLandingBounds(s,STAIR_WALL_CLEARANCE),landing=x>=turn.min&&x<=turn.max;
 if(lowerLane)return base+t*FLOOR_HEIGHT/2;if(upperLane)return base+FLOOR_HEIGHT-t*FLOOR_HEIGHT/2;
 if(landing&&z>=s.lowerZ-STAIR_LANE_HALF_WIDTH&&z<=s.upperZ+STAIR_LANE_HALF_WIDTH)return base+FLOOR_HEIGHT/2;return null;
}
function stairPath(from,to,source,dest,start){
 const lower=Math.min(from,to),canonical=[
  {x:source.x,z:source.lowerZ,h:lower},
  {x:source.innerX,z:source.lowerZ,h:lower},
  {x:source.outerX,z:source.lowerZ,h:lower+.5},
  {x:source.outerX,z:source.upperZ,h:lower+.5},
  {x:source.innerX,z:source.upperZ,h:lower+1},
  {x:dest.x,z:source.upperZ,h:lower+1}
 ];
 const route=to>from?canonical:canonical.reverse();return [{x:start.x,z:start.z,h:from},...route,{x:dest.x,z:dest.z,h:to}];
}
function routeMetrics(route){const lengths=[];let total=0;for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i];total+=Math.hypot(b.x-a.x,b.z-a.z,(b.h-a.h)*FLOOR_HEIGHT);lengths.push(total);}return {lengths,total};}
function routePoint(route,lengths,distance){let i=lengths.findIndex(n=>n>=distance);if(i<0)i=lengths.length-1;const before=i?lengths[i-1]:0,span=lengths[i]-before||1,t=clamp((distance-before)/span),a=route[i],b=route[i+1];return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:(a.h+(b.h-a.h)*t)*FLOOR_HEIGHT,yaw:Math.atan2(-(b.x-a.x),-(b.z-a.z))};}
export class Game{
 constructor(seed=Date.now()){
  this.rand=rng(seed);this.seed=seed;this.time=0;this.phase='lobby';this.players={};this.inputs={};this.open={};this.count=0;this.key=false;this.liftBroken=false;this.lift={floor:0,queue:[],direction:1,wait:3,moving:false,to:null,t:0,duration:0};this.events=[];this.eventId=0;this.noises=[];
  const groups=[0,1,2,3].map(f=>WORLD.spawns.filter(s=>s.f===f).sort(()=>0));
  const chosen=[];for(const group of groups){for(let k=0;k<2;k++)chosen.push(group.splice(Math.floor(this.rand()*group.length),1)[0]);}
  const remaining=groups.flat();while(chosen.length<10)chosen.push(remaining.splice(Math.floor(this.rand()*remaining.length),1)[0]);
  this.fragments=chosen.map(p=>({...p,taken:false}));this.keyPos=clone(remaining[Math.floor(this.rand()*remaining.length)]);
  this.don={...WORLD.spawns[17],y:WORLD.spawns[17].f*FLOOR_HEIGHT,state:'PATROL',yaw:0,speed:2.3,target:null,lastKnown:null,attention:0,chaseTime:0,route:[],repath:0,until:0,attack:0,transition:null,stair:null,seenHide:null};
 }
 addPlayer(playerId,name){if(Object.keys(this.players).length>=4||this.phase!=='lobby')return false;const n=Object.keys(this.players).length;this.players[playerId]={id:playerId,name:String(name||'Стажёр').slice(0,22),...WORLD.start,x:WORLD.start.x+n*.65,y:WORLD.start.f*FLOOR_HEIGHT,yaw:0,pitch:0,stamina:100,exhausted:0,ready:false,down:false,hidden:null,transition:null,stair:null,revive:0,steps:0,invulnerable:0,flash:true,battery:100,moving:false};this.inputs[playerId]={};return true;}
 removePlayer(id){delete this.players[id];delete this.inputs[id];if(this.phase==='playing'&&Object.values(this.players).length&&Object.values(this.players).every(p=>p.down))this.phase='lost';}
 ready(id,value=true){if(this.phase!=='lobby'||!this.players[id])return;this.players[id].ready=value;const p=Object.values(this.players).filter(p=>p.connected!==false);if(p.length&&p.every(p=>p.ready)){this.phase='playing';this.time=0;this.emit('start',WORLD.start,'Саша Паяльник на связи.');}}
 input(id,input){if(this.players[id])this.inputs[id]=input;}
 emit(type,position,text=''){this.events.push({id:++this.eventId,type,actorId:position.id,x:position.x,z:position.z,f:position.f,text,time:this.time});if(this.events.length>32)this.events.shift();}
 noise(p,radius,intensity=1,type='step'){this.noises.push({...p,radius,intensity,expires:this.time+1.5});this.emit(type,p);}
 baseSpeed(){return 2.3*(1+.10*this.count);}
 currentSpeed(){return this.baseSpeed()*(1+Math.min(this.don.chaseTime/20,.40));}
 nearby(p){
  if(p.down||p.transition||p.stair)return null;
  if(p.hidden)return {type:'unhide',label:'Выйти из укрытия'};
  const choices=[];
  const add=(type,a,label,r=2.2)=>{const d=distance(p,a);if(d<r&&(type==='door'||sight(p,a,this.open)))choices.push({type,item:a,label,d});};
  for(const q of Object.values(this.players))if(q.down)add('revive',q,`Помочь: ${q.name} · держать E 5 сек`,2);
  for(const q of this.fragments)if(!q.taken)add('fragment',q,'Забрать фрагмент Талмуда',1.9);
  if(!this.key)add('key',this.keyPos,'Взять ключ Саши',1.9);
  add('final',WORLD.final,this.count<10?'Паяльная · нужен полный Талмуд':!this.key?'Паяльная · нужен ключ':'Открыть паяльную · применить Математику',2.3);
  for(const q of WORLD.doors){
   if(q.f!==p.f)continue;
   const depth=WALL_THICKNESS;
   const lx=q.axis==='x'?p.x-q.x:-(p.z-q.z),lz=q.axis==='x'?p.z-q.z:p.x-q.x;
   const half=DOOR_WIDTH/2-.08,front=-depth/2-.085;
   const closedDistance=Math.hypot(Math.max(0,Math.abs(lx)-half),lz-front);
   const openDistance=Math.hypot(lx+half,Math.max(front-2*half-lz,0,lz-front));
   const portalDistance=Math.hypot(Math.max(0,Math.abs(lx)-half),Math.max(0,Math.abs(lz)-depth/2));
   const d=Math.min(portalDistance,this.open[q.id]?openDistance:closedDistance);
   // Stay aligned with the opening; don't offer doors through the adjoining wall.
   const dx=q.x-p.x,dz=q.z-p.z,range=Math.hypot(dx,dz),facing=range<.15||(-Math.sin(p.yaw||0)*dx-Math.cos(p.yaw||0)*dz)/range>.76;
   if(d<1.75&&facing&&Math.abs(lx)<half+.35)choices.push({type:'door',item:q,label:this.open[q.id]?'Закрыть дверь':'Открыть дверь · Shift: резко',d});
  }
  for(const q of WORLD.hides)add('hide',q,`Спрятаться · ${q.kind}`,1.65);
  for(const q of WORLD.elevators)add('lift',q,this.liftBroken?'Лифт уничтожен. Ищите лестницу.':'Панель лифта · кнопки 1–4 / E вызвать',3);
  choices.sort((a,b)=>(a.type==='revive'?-10:a.d)-(b.type==='revive'?-10:b.d));return choices[0]||null;
 }
 transition(p,to,kind,source){if(to<0||to>3||p.transition||kind!=='lift')return;
  const target=WORLD.elevators[to];p.transition={from:p.f,to,t:0,duration:2.6,kind,fromX:p.x,fromZ:p.z,x:target.x,z:target.z};this.noise(p,18,1,'lift');
 }
 interact(p,input){const a=this.nearby(p);if(!a)return;
  if(a.type==='fragment'){a.item.taken=true;this.count++;this.emit('fragment',a.item,`Талмуд: ${this.count} / 10`);this.noise(p,8);if(this.count===9){this.liftBroken=true;this.emit('collapse',p,'ЛИФТ УНИЧТОЖЕН. Теперь только лестницы.');this.noise(p,60,4,'metal');}if(this.count===10)this.emit('finalReady',p,'Математика найдена. Паяльная — на четвёртом.');}
  if(a.type==='key'){this.key=true;this.emit('key',p,'Ключ Саши найден. Не потеряйте себя.');}
  if(a.type==='hide'){p.hidden=a.item.id;p.x=a.item.x;p.z=a.item.z;const d=this.don;if(d.target===p.id&&d.state==='CHASE'&&sight(d,p,this.open)){d.seenHide={id:p.hidden,pid:p.id,until:this.time+14};d.lastKnown=clone(p);d.state='HIDE';d.until=this.time+3;}}
  if(a.type==='unhide'){p.hidden=null;p.x+=.65;}
  if(a.type==='door'){const occupied=Object.values(this.players).some(q=>distance(q,a.item)<.85)||distance(this.don,a.item)<.85;if(!this.open[a.item.id]||!occupied){this.open[a.item.id]=!this.open[a.item.id];this.noise(p,input.sprint?24:5,input.sprint?2:1,'door');}}
  if(a.type==='lift'&&!this.liftBroken)this.callLift(p.f);
  if(a.type==='final'&&this.count===10&&this.key){this.phase='won';this.emit('win',p,'НОВАЯ МАТЕМАТИКА РАЗВЁРНУТА.');}
 }
 canMove(p,q){if(!fits(q,this.open))return false;const e=WORLD.elevators[p.f],l=this.lift;
  // The shaft has one legal crossing: its front portal, with the shared car at
  // this landing. A broken car may let existing passengers out, but nobody in.
  const wasInside=insideLift(p,e),willBeInside=insideLift(q,e);
  if(wasInside!==willBeInside){const front=Math.max(p.z,q.z)>e.z+LIFT_HALF_DEPTH-.62&&Math.abs((p.x+q.x)/2-e.x)<1.72;if(!front||l.moving||l.floor!==p.f||(this.liftBroken&&!wasInside))return false;}
  return true;
 }
 moveOnStairs(p,q){
  if(p.stair){
   const s=WORLD.stairs.find(s=>s.f===p.stair.lower&&s.up===p.stair.up);if(!s){p.stair=null;return false;}
   const y=stairSurface(s,s.f,q.x,q.z);
   if(y!==null&&Math.abs(y-p.y)<.34){p.x=q.x;p.z=q.z;p.y=y;p.f=Math.max(s.f,Math.min(s.f+1,Math.round(y/FLOOR_HEIGHT)));return true;}
   for(const [floor,z] of [[s.f,s.lowerZ],[s.f+1,s.upperZ]])if(Math.abs(p.y-floor*FLOOR_HEIGHT)<.3&&Math.abs(q.z-z)<STAIR_LANE_HALF_WIDTH+.08&&corridorSide(s,q.x)&&fits({...q,f:floor},this.open)){
    p.x=q.x;p.z=q.z;p.y=floor*FLOOR_HEIGHT;p.f=floor;p.stair=null;return true;
   }
   return false;
  }
  const candidates=WORLD.stairs.filter(s=>(s.f===p.f||s.f+1===p.f)&&stairFootprint(s,q.x,q.z));
  for(const s of candidates){const y=stairSurface(s,s.f,q.x,q.z),entranceZ=p.f===s.f?s.lowerZ:s.upperZ;if(y!==null&&Math.abs(y-p.f*FLOOR_HEIGHT)<.3&&Math.abs(q.z-entranceZ)<STAIR_LANE_HALF_WIDTH+.08){p.x=q.x;p.z=q.z;p.y=y;p.stair={lower:s.f,up:s.up,from:p.f,to:p.f===s.f?s.f+1:s.f};return true;}}
  return candidates.length?false:null;
 }
 movePlayer(p,q){const stair=this.moveOnStairs(p,q);if(stair!==null)return stair;if(!this.canMove(p,q))return false;p.x=q.x;p.z=q.z;p.y=p.f*FLOOR_HEIGHT;return true;}
 callLift(floor){if(this.liftBroken)return;const l=this.lift;if(floor===l.floor&&!l.moving)return;if(!l.queue.includes(floor))l.queue.push(floor);}
 selectFloor(p,floor){if(!Number.isInteger(floor)||floor<0||floor>3||p.down||p.hidden||p.transition||this.liftBroken)return;const l=this.lift,e=WORLD.elevators[p.f];if(l.moving||p.f!==l.floor||!insideLift(p,e))return;this.callLift(floor);}
 updateLift(dt){const l=this.lift;if(this.liftBroken&&!l.moving){l.queue=[];return;}
  if(l.moving){l.t+=dt;if(l.t>=l.duration){l.floor=l.to;l.moving=false;l.to=null;l.wait=3;l.queue=l.queue.filter(f=>f!==l.floor);this.emit('liftArrive',WORLD.elevators[l.floor],`Этаж ${l.floor+1}`);}return;}
  if(!l.queue.length){l.wait=3;return;}l.wait-=dt;if(l.wait>0)return;
  let ahead=l.queue.filter(f=>(f-l.floor)*l.direction>0);if(!ahead.length){l.direction*=-1;ahead=l.queue.filter(f=>(f-l.floor)*l.direction>0);}const to=ahead.sort((a,b)=>Math.abs(a-l.floor)-Math.abs(b-l.floor))[0];if(to===undefined){l.queue=[];return;}
  l.to=to;l.moving=true;l.t=0;l.duration=1.2+Math.abs(to-l.floor)*2;
  for(const p of Object.values(this.players))if(!p.down&&!p.hidden&&!p.transition&&insideLift(p,WORLD.elevators[l.floor])){p.transition={from:p.f,to,t:0,duration:l.duration,kind:'lift',fromX:p.x,fromZ:p.z,x:p.x,z:p.z};}
  this.noise(WORLD.elevators[l.floor],18,1,'lift');
 }
 recoverDon(dt){const d=this.don;if(d.transition||d.stair)return;const moving=['CHASE','INVESTIGATE','LOST','HIDE'].includes(d.state)||d.route.length;
  const old=d.progress; if(!old||old.f!==d.f||Math.hypot(d.x-old.x,d.z-old.z)>.35){d.progress={x:d.x,z:d.z,f:d.f};d.stuck=0;return;}
  d.stuck=moving?(d.stuck||0)+dt:0;if(d.stuck<5&&fits(d,this.open))return;
  const origin=cell(d),candidates=[];for(let r=1;r<=3;r++)for(let z=-r;z<=r;z++)for(let x=-r;x<=r;x++){const q={x:(origin.x+x)*CELL_X,z:(origin.z+z)*CELL,f:d.f};if(distance(d,q)>.5&&fits(q,this.open)&&!Object.values(this.players).some(p=>distance(p,q)<1.8))candidates.push(q);}
  candidates.sort((a,b)=>distance(d,a)-distance(d,b));if(candidates.length){Object.assign(d,candidates[0],{y:candidates[0].f*FLOOR_HEIGHT});d.route=[];d.repath=0;d.progress=null;d.stuck=0;this.emit('donStep',d);}
 }
 beginDonStair(d,to,source){const target=WORLD.stairs.find(s=>s.f===to&&s.up===source.up);if(!target)return false;const route=stairPath(d.f,to,source,target,d),metrics=routeMetrics(route);d.stair={from:d.f,to,lower:Math.min(d.f,to),up:source.up,route,lengths:metrics.lengths,total:metrics.total,distance:0};d.route=[];this.emit('donStairs',source);return true;}
 tick(dt){
  if(this.phase!=='playing')return;dt=Math.min(dt,.1);this.time+=dt;this.noises=this.noises.filter(n=>n.expires>this.time);
  for(const p of Object.values(this.players)){
   const i=this.inputs[p.id]||{};p.invulnerable=Math.max(0,p.invulnerable-dt);p.yaw=Number.isFinite(i.yaw)?i.yaw:p.yaw;p.pitch=Number.isFinite(i.pitch)?Math.max(-1.4,Math.min(1.4,i.pitch)):p.pitch;
   if(i.flash&&!p.prevFlash){if(p.flash)p.flash=false;else if(p.battery>=FLASH_RESTART)p.flash=true;}p.prevFlash=!!i.flash;
   if(p.flash){p.battery=Math.max(0,p.battery-FLASH_DRAIN*dt);if(!p.battery){p.flash=false;this.emit('flashEmpty',p,'ФОНАРЬ РАЗРЯЖЕН. Выключите его и дайте батарее восстановиться.');}}else p.battery=Math.min(100,p.battery+FLASH_CHARGE*dt);
   if(p.transition){const t=p.transition;t.t+=dt;const a=smoothStep(Math.min(1,t.t/t.duration));p.y=(t.from+(t.to-t.from)*a)*FLOOR_HEIGHT;if(t.t>=t.duration){p.f=t.to;p.x=t.x;p.z=t.z;p.y=p.f*FLOOR_HEIGHT;p.transition=null;}continue;}
   if(p.down){p.revive=0;continue;}
   p.crawl=!!i.crawl;p.moving=false;
   if(i.floor!==p.prevFloor)this.selectFloor(p,i.floor);p.prevFloor=i.floor;
   if(i.interact&&!p.prevInteract)this.interact(p,i);p.prevInteract=!!i.interact;
   if(i.throw&&!p.prevThrow&&!p.hidden){const q={f:p.f,x:p.x-Math.sin(p.yaw)*7,z:p.z-Math.cos(p.yaw)*7};if(sight(p,q,this.open))this.noise(q,22,2,'metal');else this.noise(p,18,2,'metal');}p.prevThrow=!!i.throw;
   let sprint=false;
   if(!p.hidden&&!p.transition){let x=Number(i.right||0)-Number(i.left||0),z=Number(i.back||0)-Number(i.forward||0);const l=Math.hypot(x,z);if(l){x/=l;z/=l;p.moving=true;sprint=!!i.sprint&&!i.crawl&&p.stamina>0&&p.exhausted<=0;const speed=this.currentSpeed()*(i.crawl?.4:sprint?1.2:.8),dx=(Math.cos(p.yaw)*x+Math.sin(p.yaw)*z)*speed*dt,dz=(-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z)*speed*dt;
    this.movePlayer(p,{...p,x:p.x+dx});this.movePlayer(p,{...p,z:p.z+dz});
    p.steps+=dt;if(!i.crawl&&p.steps>(sprint?.26:.6)){p.steps=0;this.noise(p,sprint?22:4,sprint?2:1,'step');}
   }}
   p.sprinting=sprint;if(sprint){p.stamina=Math.max(0,p.stamina-19*dt);if(!p.stamina){p.exhausted=3.5;this.noise(p,5,1,'breath');}}else{p.exhausted=Math.max(0,p.exhausted-dt);if(!p.exhausted)p.stamina=Math.min(100,p.stamina+12*dt);}
   const a=this.nearby(p);if(i.interact&&a?.type==='revive'&&!p.moving){p.revive+=dt;if(p.revive>=5){a.item.down=false;a.item.invulnerable=4;a.item.stamina=65;p.revive=0;this.emit('revive',a.item,`${a.item.name} снова в строю.`);this.noise(p,5);}}else p.revive=0;
  }
  this.updateLift(dt);if(this.time>20){this.updateDon(dt);this.recoverDon(dt);}
  const ps=Object.values(this.players);if(ps.length&&ps.every(p=>p.down)){this.phase='lost';this.emit('lost',this.don,'Совещание окончено.');}
 }
 catch(p){p.down=true;p.hidden=null;p.revive=0;p.flash=false;this.don.attack=0;this.don.target=null;this.don.state='SEARCH';this.don.until=this.time+5;this.emit('caught',p,p.id);}
 updateDon(dt){
  const d=this.don;if(d.stair){d.stair.distance=Math.min(d.stair.total,d.stair.distance+this.currentSpeed()*dt);const pose=routePoint(d.stair.route,d.stair.lengths,d.stair.distance);Object.assign(d,pose,{f:Math.max(d.stair.lower,Math.min(d.stair.lower+1,Math.round(pose.y/FLOOR_HEIGHT)))});d.foot=(d.foot||0)+dt;if(d.foot>.55){d.foot=0;this.emit('donStep',d);}if(d.stair.distance>=d.stair.total){const to=d.stair.to,end=d.stair.route.at(-1);Object.assign(d,{x:end.x,z:end.z,y:to*FLOOR_HEIGHT,f:to,stair:null,route:[],repath:0});}return;}
  if(d.transition){d.transition.t+=dt;if(d.transition.t>=d.transition.duration){d.f=d.transition.to;d.x=d.transition.x;d.z=d.transition.z;d.y=d.f*FLOOR_HEIGHT;d.transition=null;d.route=[];}return;}
  // If Don witnesses somebody entering a stairwell, remember the actual upper
  // landing instead of losing the target at the floor boundary.
  const fleeing=Object.values(this.players).find(p=>p.stair?.from===d.f&&d.target===p.id&&distance(d,p)<9&&sight(d,p,this.open));
  if(fleeing){const target=WORLD.stairs.find(s=>s.f===fleeing.stair.to&&s.up===fleeing.stair.up);if(target)d.lastKnown={x:target.x,z:fleeing.stair.to>fleeing.stair.from?target.upperZ:target.lowerZ,f:fleeing.stair.to};d.lastSeen=this.time;d.state='CHASE';}
  let visible=null,best=Infinity;
  for(const p of Object.values(this.players)){if(p.down||p.transition||p.hidden||p.invulnerable)continue;const dist=distance(d,p),angle=Math.atan2(-(p.x-d.x),-(p.z-d.z)),facing=Math.cos(angle-d.yaw)>.10;const range=(p.flash?10:6)*(1+this.count*.025)*(p.moving?1:.65)*(p.crawl?.7:1);if(dist<range&&(facing||dist<2)&&sight(d,p,this.open)&&dist<best){visible=p;best=dist;}}
  if(visible){d.attention+=dt*(visible.sprinting?4:2);if(d.attention>.45||best<2){d.state='CHASE';d.target=visible.id;const exit=visible.stair&&WORLD.stairs.find(s=>s.f===visible.stair.to&&s.up===visible.stair.up);d.lastKnown=exit?{x:exit.x,z:visible.stair.to>visible.stair.from?exit.upperZ:exit.lowerZ,f:visible.stair.to}:clone(visible);d.lastSeen=this.time;d.seenHide=null;d.chaseTime+=dt;}else d.state='CONFIRM';}
  else{d.attention=Math.max(0,d.attention-dt);if(d.state==='CHASE'&&this.time-d.lastSeen>1.1){d.state='LOST';d.until=this.time+3+this.count*.7;}d.chaseTime=Math.max(0,d.chaseTime-dt*.5);}
  if(!['CHASE','HIDE'].includes(d.state)){
   let loud=null,score=0;for(const n of this.noises){const dist=distance(d,n),r=n.radius*(1+this.count*.075);const s=(1-dist/r)*n.intensity;if(dist<r&&s>score){score=s;loud=n;}}
   if(loud){d.state='INVESTIGATE';d.lastKnown=clone(loud);d.until=this.time+4+this.count;this.noises=this.noises.filter(n=>n!==loud);d.route=[];}
  }
  if(d.state==='HIDE'&&d.seenHide){const p=this.players[d.seenHide.pid];if(p?.hidden===d.seenHide.id&&distance(d,p)<2.1&&this.time>d.until){this.catch(p);return;}if(this.time>d.seenHide.until||!p?.hidden){d.state='SEARCH';d.until=this.time+5;d.seenHide=null;}}
  if(d.state==='CHASE'&&visible){if(distance(d,visible)<1.1){d.attack+=dt;if(d.attack>.55&&!visible.hidden&&!visible.invulnerable){this.catch(visible);return;}}else d.attack=0;}else d.attack=0;
  if(['INVESTIGATE','LOST'].includes(d.state)&&d.lastKnown&&distance(d,d.lastKnown)<1){d.state='SEARCH';d.until=this.time+4+this.count*.8;d.route=[];}
  if(d.state==='SEARCH'&&this.time>d.until){d.state='PATROL';d.lastKnown=null;d.target=null;d.route=[];}
  let goal;
  if(['CHASE','HIDE','INVESTIGATE','LOST'].includes(d.state)&&d.lastKnown)goal=d.lastKnown;
  else if(d.state==='SEARCH'){
   if(!d.searchGoal||distance(d,d.searchGoal)<.8){const candidates=WORLD.spawns.filter(p=>p.f===d.f&&distance(d,p)<15);d.searchGoal=clone(candidates[Math.floor(this.rand()*candidates.length)]||WORLD.spawns.find(p=>p.f===d.f));}goal=d.searchGoal;
  }else{
   if(!d.patrolGoal||distance(d,d.patrolGoal)<.8||(this.count<2&&d.patrolGoal.f!==d.f)){const options=WORLD.spawns.filter(p=>this.count>=2||p.f===d.f);d.patrolGoal=clone(options[Math.floor(this.rand()*options.length)]);d.pauseUntil=this.time+1+this.rand()*2;}
   if(this.time<d.pauseUntil)return;goal=d.patrolGoal;
  }
  if(!goal)return;
  if(goal.f!==d.f){
   if(this.count<2){d.patrolGoal=null;d.lastKnown=null;d.route=[];d.state='PATROL';return;}
   const stair=WORLD.stairs.filter(s=>s.f===d.f).map(s=>({s,route:path(d,s,this.open)})).filter(q=>q.route.length||distance(d,q.s)<.7).sort((a,b)=>a.route.length-b.route.length)[0]?.s;
   if(!stair)return;
   if(distance(d,stair)<.7){const to=d.f+(goal.f>d.f?1:-1);this.beginDonStair(d,to,stair);return;}goal=stair;
  }
  d.repath-=dt;if(d.repath<=0||!d.route.length){d.route=path(d,goal,this.open);d.repath=d.state==='CHASE'?.35:1.5;}
  const next=d.route[0];if(!next)return;const c=cell(next),doorId=id(d.f,c.x,c.z);if(WORLD.floors[d.f][c.z][c.x]==='D'&&!this.open[doorId]){this.open[doorId]=true;this.emit('door',next);}
  const dist=distance(d,next);if(dist<.12){d.route.shift();return;}
  d.speed=this.currentSpeed()*(d.state==='PATROL'?.55:d.state==='SEARCH'?.75:1);const step=Math.min(dist,d.speed*dt);d.yaw=Math.atan2(-(next.x-d.x),-(next.z-d.z));const nx=d.x+(next.x-d.x)/dist*step,nz=d.z+(next.z-d.z)/dist*step;if(fits({...d,x:nx,z:nz},this.open)){d.x=nx;d.z=nz;}else{d.route=[];d.repath=0;}
  d.foot=(d.foot||0)+dt;if(d.foot>.8){d.foot=0;this.emit('donStep',d);}
 }
 snapshot(){const {players,phase,fragments,count,key,keyPos,liftBroken,lift,open,don,time,events,seed}=this;return {players,phase,fragments,count,key,keyPos,liftBroken,lift,open,don,time,events,seed};}
}
