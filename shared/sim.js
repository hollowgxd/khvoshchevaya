import {rollInput,tickOleg} from './oleg.js';
import {canSashaRescue,initBasement,startBasement,basementNearby,basementInteract,basementInput,tickBasement} from './basement.js';
import {tickFire,fireNearby,fireInteract,floorCooled,allowedFireStair,crawlDown,inYard} from './fire.js';
import {initChat,roomChat} from './chat.js';
import {WORLD,CELL,CELL_X,FLOOR_HEIGHT,DOOR_WIDTH,WALL_THICKNESS,LIFT_HALF_SIZE,STAIR_HALF_WIDTH,cell,distance,id,fits,path,sight,rng,stairBounds,stairShaftAt,stairEndpoints,stairRoute,stairProgress} from './world.js';
import {STORY,initStory,initAbilities,storyNearby,storyInteract,storyInput,tickStory,cooled,dropFlash,inDenis} from './story.js';
export const STATES={PATROL:'ПАТРУЛЬ',SUSPICIOUS:'ПОДОЗРЕНИЕ',INVESTIGATE:'ИССЛЕДУЕТ ШУМ',SEARCH:'ПОИСК',CONFIRM:'ПРИСМАТРИВАЕТСЯ',CHASE:'ПОГОНЯ',LOST:'ПОТЕРЯЛ СЛЕД',HIDE:'ПРОВЕРЯЕТ УКРЫТИЕ'};
export const FLASH_DRAIN=2/1.4,FLASH_CHARGE=2,FLASH_RESTART=5,MAX_STAMINA=100;
export const SHIRT_COLORS=[0xc85b4b,0x3f79b8,0x4f9a67,0xd09a3e,0x8a63b8,0x36a0a0,0xc66c9b,0x9a7848];
const clone=o=>({...o});
const hash=value=>{let result=2166136261;for(const char of String(value)){result^=char.codePointAt(0);result=Math.imul(result,16777619);}return result>>>0;};
export class Game{
 constructor(seed=Date.now()){
  initBasement(this);this.fire=null;initChat(this);initStory(this);this.rand=rng(seed);this.seed=seed;this.time=0;this.phase='lobby';this.players={};this.inputs={};this.open={};this.count=0;this.key=false;this.liftBroken=false;this.lift={floor:0,y:0,queue:[],direction:1,wait:3,moving:false,to:null,t:0,duration:0,passengers:[]};this.events=[];this.eventId=0;this.noises=[];
  const groups=[0,1,2,3].map(f=>WORLD.spawns.filter(s=>s.f===f).sort(()=>0));
  const chosen=[];for(const group of groups){for(let k=0;k<2;k++)chosen.push(group.splice(Math.floor(this.rand()*group.length),1)[0]);}
  const remaining=groups.flat();while(chosen.length<10)chosen.push(remaining.splice(Math.floor(this.rand()*remaining.length),1)[0]);
  this.fragments=chosen.map(p=>({...p,taken:false}));this.keyPos=clone(remaining[Math.floor(this.rand()*remaining.length)]);
  this.don={...WORLD.spawns[17],state:'PATROL',yaw:0,speed:2.3,target:null,lastKnown:null,attention:0,chaseTime:0,route:[],repath:0,until:0,attack:0,transition:null,seenHide:null};
 }
 addPlayer(playerId,name){if(Object.keys(this.players).length>=4||this.phase!=='lobby')return false;const n=Object.keys(this.players).length,used=new Set(Object.values(this.players).map(p=>p.shirtColor)),start=hash(playerId)%SHIRT_COLORS.length;let shirtColor=SHIRT_COLORS[start];for(let i=0;i<SHIRT_COLORS.length;i++){const candidate=SHIRT_COLORS[(start+i)%SHIRT_COLORS.length];if(!used.has(candidate)){shirtColor=candidate;break;}}this.players[playerId]={id:playerId,name:String(name||'Стажёр').slice(0,22),shirtColor,...WORLD.start,x:WORLD.start.x+n*.65,y:WORLD.start.f*FLOOR_HEIGHT,yaw:0,pitch:0,stamina:MAX_STAMINA,exhausted:0,ready:false,down:false,hidden:null,transition:null,revive:0,steps:0,invulnerable:0,flash:true,battery:100,moving:false};initAbilities(this.players[playerId]);this.inputs[playerId]={};return true;}
 chat(id,text,now){return roomChat(this,id,text,now);}
 removePlayer(id){this.chatBudgets.delete(id);if(this.players[id])dropFlash(this,this.players[id]);delete this.players[id];delete this.inputs[id];if(!canSashaRescue(this)&&this.story.stage!=='fire'&&this.phase==='playing'&&Object.values(this.players).length&&Object.values(this.players).every(p=>p.down))this.phase='lost';}
 ready(id,value=true){if(this.phase!=='lobby'||!this.players[id])return;this.players[id].ready=value;const p=Object.values(this.players).filter(p=>p.connected!==false);if(p.length&&p.every(p=>p.ready)){this.phase='playing';this.time=0;this.emit('start',WORLD.start,'Саша Паяльник на связи.');}}
 input(id,input){if(this.players[id])this.inputs[id]=input;}
 emit(type,position,text=''){this.events.push({id:++this.eventId,type,actorId:position.id,x:position.x,z:position.z,f:position.f,text,time:this.time});if(this.events.length>32)this.events.shift();}
 noise(p,radius,intensity=1,type='step'){this.noises.push({...p,radius,intensity,expires:this.time+1.5});this.emit(type,p);}
 baseSpeed(){return 2.3*(1+.10*this.count);}
 currentSpeed(){return this.baseSpeed()*(1+Math.min(this.don.chaseTime/20,.40));}
 nearby(p){
  if(p.down||p.transition||p.stair||['cinematic','siege','vote'].includes(this.story?.stage))return null;
  const basementAction=basementNearby(this,p);if(basementAction)return basementAction;if(p.f===-1||p.inLift)return null;const fireAction=fireNearby(this,p);if(fireAction)return fireAction;if(this.story.stage==='fire'&&p.fireRole==='operator')return null;const action=storyNearby(this,p);if(action)return action;
  if(p.hidden)return {type:'unhide',label:'Выйти из укрытия'};
  const choices=[];
  const add=(type,a,label,r=2.2)=>{const d=distance(p,a);if(d<r&&(type==='door'||sight(p,a,this.open)))choices.push({type,item:a,label,d});};
  for(const q of Object.values(this.players))if(q.down)add('revive',q,`Помочь: ${q.name} · держать E 5 сек`,2);
  for(const q of this.fragments)if(!q.taken)add('fragment',q,'Забрать фрагмент Талмуда',1.9);
  if(!this.key)add('key',this.keyPos,'Взять ключ-карту Саши',1.9);

  for(const q of WORLD.doors){
   if(q.f!==p.f||q.id===STORY.doorId)continue;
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
 transition(p,to,kind){if(this.story.stage==='fire'&&kind==='stairs'&&!allowedFireStair(p.f,to,p.x<30)){this.emit('blocked',p,'Пролёт завален. Пройдите через крыло к противоположной лестнице.');return;}if(to<0||to>3||p.transition)return;const target=kind==='lift'?WORLD.elevators[to]:WORLD.stairs.filter(s=>s.f===to).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];p.transition={from:p.f,to,t:0,duration:kind==='lift'?2.6:3,kind,fromX:p.x,fromZ:p.z,x:target.x+(kind==='lift'?0:(target.up?2.4:-2.4)),z:target.z};this.noise(p,kind==='lift'?18:5,1,kind==='lift'?'lift':'step');}
 interact(p,input){const a=this.nearby(p);if(!a)return;if(basementInteract(this,p,a)||fireInteract(this,p,a)||storyInteract(this,p,a))return;
  if(a.type==='fragment'){a.item.taken=true;this.count++;this.emit('fragment',a.item,`Талмуд: ${this.count} / 10`);this.noise(p,8);if(this.count===10)this.emit('finalReady',p,'Математика найдена. Паяльная — на четвёртом.');}
  if(a.type==='key'){this.key=true;this.emit('key',p,'Ключ-карта Саши найдена. Доступ: паяльная.');}
  if(a.type==='hide'){
   p.hidden=a.item.id;p.x=a.item.x;p.z=a.item.z;p.yaw=0;p.pitch=0;
   for(const d of [this.don,this.story.sasha]){if(!d||d.target!==p.id||d.state!=='CHASE')continue;if(a.item.kind==='кабинка'){d.target=null;d.lastKnown=clone(a.item);d.state='SEARCH';d.until=this.time+4;d.route=[];d.seenHide=null;d.attack=0;}else if(sight(d,p,this.open)){d.seenHide={id:p.hidden,pid:p.id,until:this.time+14};d.lastKnown=clone(p);d.state='HIDE';d.until=this.time+3;}}
  }
  if(a.type==='unhide'){const h=WORLD.hides.find(q=>q.id===p.hidden);p.hidden=null;if(h){p.x=h.x;p.z=h.z-.9;}else p.x+=.65;}
  if(a.type==='door'){const occupied=Object.values(this.players).some(q=>distance(q,a.item)<.85)||distance(this.don,a.item)<.85;if(!this.open[a.item.id]||!occupied){this.open[a.item.id]=!this.open[a.item.id];this.noise(p,input.sprint?24:5,input.sprint?2:1,'door');}}
  if(a.type==='lift'&&!this.liftBroken)this.callLift(p.f);

 }
 canMove(p,q){if(p.inLift)return false;if(!fits(q,this.open))return false;if(p.f===-1)return true;const e=WORLD.elevators[p.f],l=this.lift;
  const inside=v=>Math.abs(v.x-e.x)<LIFT_HALF_SIZE-.1&&Math.abs(v.z-e.z)<LIFT_HALF_SIZE-.1;
  // Solid cabin sides/back; front opens only when the shared car is here.
  if(inside(p)!==inside(q)){if(l.moving||l.floor!==p.f||this.liftBroken)return false;if(Math.min(p.z,q.z)<e.z+2.05)return false;}
  const oldS=stairShaftAt(p),newS=stairShaftAt(q);
  if(!p.stair&&!oldS&&newS){const ends=stairEndpoints(newS),enteredLower=Math.hypot(q.x-ends.innerX,q.z-ends.lowerZ)<.8,enteredUpper=Math.hypot(q.x-ends.innerX,q.z-ends.upperZ)<.8;let to=enteredLower?p.f+1:enteredUpper?p.f-1:null;if(to===null)return false;if(to<0||to>3)return true;if(this.story.stage==='fire'&&!allowedFireStair(p.f,to,newS.up)){this.emit('blocked',p,'Пролёт завален. Пройдите через крыло к противоположной лестнице.');return false;}p.stair={from:p.f,to,shaftX:newS.x,shaftUp:newS.up,ascending:to>p.f};this.noise(p,5,1,'step');}
  if(newS){const {landingX,outerEdgeX}=stairEndpoints(newS),onLanding=q.x>Math.min(landingX,outerEdgeX)-.15&&q.x<Math.max(landingX,outerEdgeX)+.15;if(!onLanding&&Math.abs(q.z-newS.z)<.2)return false;}
  if(p.stair&&!newS){const stair=WORLD.stairs.find(s=>s.f===p.stair.from&&s.x===p.stair.shaftX),route=stairRoute(stair,p.stair.ascending),nearEnd=route.some((point,index)=>[0,route.length-1].includes(index)&&Math.hypot(q.x-point.x,q.z-point.z)<.9);if(!nearEnd)return false;}
  return true;
 }
 updatePlayerStair(p){const s=p.stair;if(!s)return;const shaft=WORLD.stairs.find(q=>q.f===s.from&&q.x===s.shaftX),bounds=shaft?stairBounds(shaft):null,inside=bounds&&p.x>bounds.x0&&p.x<bounds.x1&&p.z>bounds.z0&&p.z<bounds.z1,route=shaft?stairRoute(shaft,s.ascending):[],end=route.at(-1);if(!inside){const reached=end&&Math.hypot(p.x-end.x,p.z-end.z)<.9;if(reached){p.f=s.to;p.y=s.to*FLOOR_HEIGHT;}else p.y=s.from*FLOOR_HEIGHT;p.stair=null;return;}const progress=stairProgress(shaft,s.ascending,p);p.y=(s.from+(s.to-s.from)*progress)*FLOOR_HEIGHT;}
 callLift(floor){if(this.liftBroken)return;const l=this.lift;if(floor===l.floor&&!l.moving)return;if(!l.queue.includes(floor))l.queue.push(floor);}
 selectFloor(p,floor){if(!Number.isInteger(floor)||floor<0||floor>3||p.down||p.hidden||p.transition||p.stair||this.liftBroken)return;const l=this.lift;if(l.moving||p.f!==l.floor||distance(p,WORLD.elevators[p.f])>2.6)return;this.callLift(floor);}
 updateLift(dt){if(this.basement.stage==='fall')return;const l=this.lift;if(this.liftBroken&&!l.moving){l.queue=[];return;}
  if(l.moving){l.t=Math.min(l.duration,l.t+dt);const a=l.t/l.duration,ease=a*a*(3-2*a);l.y=(l.floor+(l.to-l.floor)*ease)*FLOOR_HEIGHT;for(const id of l.passengers){const p=this.players[id];if(p){p.y=l.y;p.inLift=true;}}if(l.t>=l.duration){l.floor=l.to;l.y=l.floor*FLOOR_HEIGHT;l.moving=false;l.to=null;l.wait=3;l.queue=l.queue.filter(f=>f!==l.floor);for(const id of l.passengers){const p=this.players[id];if(p){p.f=l.floor;p.y=l.y;p.inLift=false;}}l.passengers=[];this.emit('liftArrive',WORLD.elevators[l.floor],`Этаж ${l.floor+1}`);}return;}
  if(!l.queue.length){l.wait=3;return;}l.wait-=dt;if(l.wait>0)return;
  let ahead=l.queue.filter(f=>(f-l.floor)*l.direction>0);if(!ahead.length){l.direction*=-1;ahead=l.queue.filter(f=>(f-l.floor)*l.direction>0);}const to=ahead.sort((a,b)=>Math.abs(a-l.floor)-Math.abs(b-l.floor))[0];if(to===undefined){l.queue=[];return;}
  l.to=to;l.moving=true;l.t=0;l.duration=1.2+Math.abs(to-l.floor)*2;
  l.passengers=Object.entries(this.players).filter(([,p])=>!p.down&&!p.hidden&&!p.transition&&!p.stair&&p.f===l.floor&&Math.abs(p.x-WORLD.elevators[l.floor].x)<LIFT_HALF_SIZE-.1&&Math.abs(p.z-WORLD.elevators[l.floor].z)<LIFT_HALF_SIZE-.1).map(([id])=>id);for(const id of l.passengers)this.players[id].inLift=true;
  startBasement(this);this.noise(WORLD.elevators[l.floor],18,1,'lift');
 }
 recoverDon(dt){const d=this.don;if(d.transition||d.stair)return;const moving=['CHASE','INVESTIGATE','LOST','HIDE'].includes(d.state)||d.route.length;
  const old=d.progress; if(!old||old.f!==d.f||Math.hypot(d.x-old.x,d.z-old.z)>.35){d.progress={x:d.x,z:d.z,f:d.f};d.stuck=0;return;}
  d.stuck=moving?(d.stuck||0)+dt:0;if(d.stuck<5&&fits(d,this.open))return;
  const origin=cell(d),candidates=[];for(let r=1;r<=3;r++)for(let z=-r;z<=r;z++)for(let x=-r;x<=r;x++){const q={x:(origin.x+x)*CELL_X,z:(origin.z+z)*CELL,f:d.f};if(distance(d,q)>.5&&fits(q,this.open)&&!Object.values(this.players).some(p=>distance(p,q)<1.8))candidates.push(q);}
  candidates.sort((a,b)=>distance(d,a)-distance(d,b));if(candidates.length){Object.assign(d,candidates[0]);d.route=[];d.repath=0;d.progress=null;d.stuck=0;if(d!==this.story.sasha)this.emit('donStep',d);}
 }
 tick(dt){
  if(this.phase!=='playing')return;dt=Math.min(dt,.1);this.time+=dt;this.noises=this.noises.filter(n=>n.expires>this.time);tickBasement(this,dt);if(tickFire(this,dt)||tickStory(this,dt))return;
  for(const p of Object.values(this.players)){
   const i=this.inputs[p.id]||{};if(!p.stair&&!p.inLift&&!p.transition)p.y=p.f*FLOOR_HEIGHT;else if(p.y===undefined)p.y=p.f*FLOOR_HEIGHT;if(p.testMode){p.stamina=MAX_STAMINA;p.battery=100;p.exhausted=0;p.recheckUntil=0;p.acReadyAt=0;p.cameraReadyAt=0;}basementInput(this,p,i);storyInput(this,p,i);p.invulnerable=Math.max(0,p.invulnerable-dt);p.yaw=Number.isFinite(i.yaw)?i.yaw:p.yaw;p.pitch=Number.isFinite(i.pitch)?Math.max(-1.4,Math.min(1.4,i.pitch)):p.pitch;
   if(i.flash&&!p.prevFlash){if(p.flash)p.flash=false;else if(p.battery>=FLASH_RESTART)p.flash=true;}p.prevFlash=!!i.flash;
   if(p.flash){p.battery=Math.max(0,p.battery-FLASH_DRAIN*dt);if(!p.battery){p.flash=false;this.emit('flashEmpty',p,'ФОНАРЬ РАЗРЯЖЕН. Выключите его и дайте батарее восстановиться.');}}else p.battery=Math.min(100,p.battery+FLASH_CHARGE*dt);
   if(p.transition){const t=p.transition;t.t+=dt;if(t.t>=t.duration){p.f=t.to;p.y=t.to*FLOOR_HEIGHT;p.x=t.x;p.z=t.z;p.transition=null;if(['exit','rescueRope'].includes(t.kind))this.emit('outside',p,'Вы снаружи. Оптика и блок трансформатора — впереди.');}continue;}
   if(p.down){p.revive=0;if(this.story.stage==='fire'&&p.fireRole==='runner')crawlDown(this,p,i,dt);continue;}if(this.story.stage==='fire'&&p.fireRole==='operator'){p.moving=false;continue;}
   p.crawl=!!i.crawl;p.moving=false;
   if(i.floor!==p.prevFloor&&i.wire===undefined)this.selectFloor(p,i.floor);p.prevFloor=i.floor;
   if(i.interact&&!p.prevInteract)this.interact(p,i);p.prevInteract=!!i.interact;if(['cinematic','siege','vote'].includes(this.story.stage))return;
   if(i.throw&&!p.prevThrow&&!p.hidden){const q={f:p.f,x:p.x-Math.sin(p.yaw)*7,z:p.z-Math.cos(p.yaw)*7};if(sight(p,q,this.open))this.noise(q,22,2,'metal');else this.noise(p,18,2,'metal');}p.prevThrow=!!i.throw;
   const rolling=rollInput(this,p,i,dt);let sprint=false;
   if(!rolling&&!p.hidden&&!p.transition&&this.time>=p.recheckUntil){let x=Number(i.right||0)-Number(i.left||0),z=Number(i.back||0)-Number(i.forward||0);const l=Math.hypot(x,z);if(l){x/=l;z/=l;p.moving=true;sprint=!!i.sprint&&!i.crawl&&p.stamina>0&&p.exhausted<=0;const speed=this.currentSpeed()*(i.crawl?.4:sprint?1.2:.8),dx=(Math.cos(p.yaw)*x+Math.sin(p.yaw)*z)*speed*dt,dz=(-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z)*speed*dt;
    if(this.canMove(p,{...p,x:p.x+dx}))p.x+=dx;if(this.canMove(p,{...p,z:p.z+dz}))p.z+=dz;this.updatePlayerStair(p);
    p.steps+=dt;if(!i.crawl&&p.steps>(sprint?.26:.6)){p.steps=0;this.noise(p,sprint?22:4,sprint?2:1,'step');}
   }}
   p.sprinting=sprint;if(p.energyUntil>this.time){p.stamina=MAX_STAMINA;p.exhausted=0;}else if(sprint){p.stamina=Math.max(0,p.stamina-(19/1.8)*dt);if(!p.stamina){p.exhausted=3.5;this.noise(p,5,1,'breath');}}else{p.exhausted=Math.max(0,p.exhausted-dt);if(!p.exhausted)p.stamina=Math.min(MAX_STAMINA,p.stamina+(12/1.8)*dt);}
   const a=this.nearby(p);if(i.interact&&a?.type==='revive'&&!p.moving){p.revive+=dt;if(p.revive>=5){a.item.down=false;a.item.invulnerable=4;a.item.stamina=65/1.8;p.revive=0;this.emit('revive',a.item,`${a.item.name} снова в строю.`);this.noise(p,5);}}else p.revive=0;
  }
  tickOleg(this,dt);this.updateLift(dt);if(this.time>20&&this.story.stage!=='escape'){
   this.updateDon(dt);if(!(this.don.stunnedUntil>this.time))this.recoverDon(dt);
   if(!this.basement.ally&&['hunt','fire'].includes(this.story.stage)&&this.story.sasha&&!this.fire?.sashaSaved){const don=this.don;try{this.don=this.story.sasha;this.updateDon(dt);if(!(this.don.stunnedUntil>this.time))this.recoverDon(dt);for(const p of Object.values(this.players))if(!p.testMode&&!p.down&&!p.hidden&&!p.transition&&!inDenis(p)&&distance(p,this.don)<4&&sight(p,this.don,this.open)&&!(this.don.stunnedUntil>this.time)&&this.time>=(this.don.recheckAt||0)){p.recheckUntil=this.time+1.5;this.don.recheckAt=this.time+8;this.emit('recheck',this.don,'САША: Всё перепроверить! Ещё раз!');break;}}finally{this.don=don;}}
  }
  const ps=Object.values(this.players);if(this.story.stage!=='fire'&&ps.length&&ps.every(p=>p.down)&&!canSashaRescue(this)){this.phase='lost';this.emit('lost',this.don,'Совещание окончено.');}
 }
 catch(p){if(p.testMode)return;dropFlash(this,p);p.down=true;p.hidden=null;p.revive=0;p.flash=false;this.don.attack=0;this.don.target=null;this.don.state='SEARCH';this.don.until=this.time+5;this.emit('caught',p,p.id);}
 updateDon(dt){
  const d=this.don;if(d===this.story.sasha&&this.basement.ally){d.seenHide=null;d.target=null;d.attack=0;}if(!(d===this.story.sasha&&this.basement.ally)&&(cooled(this,d)||floorCooled(this,d.f))){if(d!==this.story.sasha&&d.state!=='STUNNED'&&!(d.stunnedUntil>this.time))this.emit('donStunned',d);d.stunnedUntil=Math.max(d.stunnedUntil||0,floorCooled(this,d.f)?this.fire.floorUntil[d.f]:this.time+.5);d.attack=0;d.state='STUNNED';return;}if(d.stunnedUntil>this.time)return;if(d.state==='STUNNED'){d.state='PATROL';d.route=[];d.target=null;d.lastKnown=null;}if(d.stair){const s=d.stair,next=s.points[s.index],dist=Math.hypot(next.x-d.x,next.z-d.z);if(dist<.08){d.x=next.x;d.z=next.z;d.y=next.y;s.index++;if(s.index>=s.points.length){d.f=s.to;d.y=s.to*FLOOR_HEIGHT;d.stair=null;d.route=[];}return;}const step=Math.min(dist,this.currentSpeed()*dt),ratio=step/dist;d.y+=(next.y-d.y)*ratio;d.yaw=Math.atan2(-(next.x-d.x),-(next.z-d.z));d.x+=(next.x-d.x)*ratio;d.z+=(next.z-d.z)*ratio;d.foot=(d.foot||0)+dt;if(d.foot>(d!==this.story.sasha&&d.state==='CHASE'?.4:.8)){d.foot=0;if(d!==this.story.sasha)this.emit('donStep',d);}return;}if(d.transition){d.transition.t+=dt;if(d.transition.t>=d.transition.duration){d.f=d.transition.to;d.y=d.transition.to*FLOOR_HEIGHT;d.x=d.transition.x;d.z=d.transition.z;d.transition=null;d.route=[];}return;}
  let visible=null,best=Infinity;
  for(const p of Object.values(this.players)){if(d===this.story.sasha&&this.basement.ally||p.inLift||p.f===-1||p.down||p.transition||p.hidden||p.invulnerable||inDenis(p)||inYard(p))continue;const dist=distance(d,p),angle=Math.atan2(-(p.x-d.x),-(p.z-d.z)),facing=Math.cos(angle-d.yaw)>.10;const range=(p.flash?10:6)*(1+this.count*.025)*(p.moving?1:.65)*(p.crawl?.7:1);if(dist<range&&(facing||dist<2)&&sight(d,p,this.open)&&dist<best){visible=p;best=dist;}}
  if(visible){d.attention+=dt*(visible.sprinting?4:2);if(d.attention>.45||best<2){d.state='CHASE';d.target=visible.id;const shaft=visible.stair?WORLD.stairs.find(s=>s.f===visible.stair.from&&s.x===visible.stair.shaftX):null,stairExit=shaft?stairRoute(shaft,visible.stair.ascending).at(-1):null;d.lastKnown=stairExit?{...stairExit,f:visible.stair.to}:clone(visible);d.lastSeen=this.time;d.seenHide=null;d.chaseTime+=dt;}else d.state='CONFIRM';}
  else{d.attention=Math.max(0,d.attention-dt);if(d.state==='CHASE'&&this.time-d.lastSeen>1.1){d.state='LOST';d.until=this.time+3+this.count*.7;}d.chaseTime=Math.max(0,d.chaseTime-dt*.5);}
  if(!(d===this.story.sasha&&this.basement.ally)&&!['CHASE','HIDE'].includes(d.state)){
   let loud=null,score=0;for(const n of this.noises){const dist=distance(d,n),r=n.radius*(1+this.count*.075);const s=(1-dist/r)*n.intensity;if(dist<r&&s>score){score=s;loud=n;}}
   if(loud){d.state='INVESTIGATE';d.lastKnown=clone(loud);d.until=this.time+4+this.count;this.noises=this.noises.filter(n=>n!==loud);d.route=[];}
  }
  if(d.state==='HIDE'&&d.seenHide){const p=this.players[d.seenHide.pid];if(p?.hidden===d.seenHide.id&&distance(d,p)<2.1&&this.time>d.until){this.catch(p);return;}if(this.time>d.seenHide.until||!p?.hidden){d.state='SEARCH';d.until=this.time+5;d.seenHide=null;}}
  if(d.state==='CHASE'&&visible){if(distance(d,visible)<.95){d.attack+=dt;if(d.attack>.85&&!visible.hidden&&!visible.invulnerable){this.catch(visible);return;}}else d.attack=0;}else d.attack=0;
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
   const ascending=goal.f>d.f,to=d.f+(ascending?1:-1),allowed=WORLD.stairs.filter(s=>s.f===d.f&&(this.story.stage!=='fire'||allowedFireStair(d.f,to,s.up)));
   let stair=d.stairPlan?.from===d.f&&d.stairPlan.to===to?allowed.find(s=>s.id===d.stairPlan.id):null;
   if(!stair){const choices=allowed.map(stair=>{const entry={...stairRoute(stair,ascending)[0],f:d.f},route=path(d,entry,this.open);return {stair,entry,route};}).filter(q=>q.route.length||distance(d,q.entry)<.7).sort((a,b)=>(a.stair.id===d.blockedStairId)-(b.stair.id===d.blockedStairId)||a.route.length-b.route.length);const choice=choices[0];if(!choice)return;stair=choice.stair;d.stairPlan={from:d.f,to,id:stair.id};d.route=choice.route;d.repath=1.5;}
   const entry={...stairRoute(stair,ascending)[0],f:d.f};
   if(distance(d,entry)<.7){const route=stairRoute(stair,ascending),levels=[0,.5,.5,.5,.5,1],fromY=d.f*FLOOR_HEIGHT,toY=to*FLOOR_HEIGHT;if(d!==this.story.sasha)this.emit('donStairs',stair);d.y=fromY;d.stairPlan=null;d.blockedStairId=null;d.stair={from:d.f,to,index:1,points:route.map((point,i)=>({...point,y:fromY+(toY-fromY)*levels[i]})),shaftX:stair.x};d.x=route[0].x;d.z=route[0].z;return;}goal=entry;
  }
  d.repath=(d.repath??0)-dt;const dynamicGoal=d.state==='CHASE';if(d.repath<=0&&(dynamicGoal||!d.route.length)){d.route=path(d,goal,this.open);d.repath=dynamicGoal?.35:1.5;}
  const next=d.route[0];if(!next)return;const c=cell(next),doorId=id(d.f,c.x,c.z);if(doorId===STORY.doorId&&!this.story.doorOpen){d.route=[];d.patrolGoal=null;return;}if(WORLD.floors[d.f][c.z][c.x]==='D'&&!this.open[doorId]){this.open[doorId]=true;this.emit('door',next);}
  const dist=distance(d,next);if(dist<.12){d.route.shift();return;}
  d.speed=this.currentSpeed()*(d.state==='PATROL'?.55:d.state==='SEARCH'?.75:1)*(this.story.stage==='hunt'?.82:1);const step=Math.min(dist,d.speed*dt);d.yaw=Math.atan2(-(next.x-d.x),-(next.z-d.z));const nx=d.x+(next.x-d.x)/dist*step,nz=d.z+(next.z-d.z)/dist*step;if(fits({...d,x:nx,z:nz},this.open)){d.x=nx;d.z=nz;}else{d.route=[];d.repath=.5;d.blockedStairId=d.stairPlan?.id;d.stairPlan=null;}
  d.foot=(d.foot||0)+dt;if(d.foot>(d!==this.story.sasha&&d.state==='CHASE'?.4:.8)){d.foot=0;if(d!==this.story.sasha)this.emit('donStep',d);}
 }
 snapshot(){const {players,phase,fragments,count,key,keyPos,liftBroken,lift,open,don,time,events,seed,story,chatMessages,fire,basement}=this;return {players,phase,fragments,count,key,keyPos,liftBroken,lift,open,don,time,events,seed,story,chatMessages,fire,basement};}
}
