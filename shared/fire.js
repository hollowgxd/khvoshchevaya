import {EXTERIOR} from './exterior.js';
import {WORLD,distance,sight} from './world.js';

export const FIRE={briefDuration:52,acCooldown:60,acDuration:10,heatRate:24,coolRate:16,extinguishGoal:10,patch:{f:2,x:56.2,z:16.8},window:{f:2,x:58.1,z:16.8},exit:{f:0,x:54,z:45.6},yard:{f:0,...EXTERIOR.exit},anchor:{f:0,...EXTERIOR.anchor},block:{f:0,...EXTERIOR.block}};
const FIRE_LAYOUT=[
 {flames:[[33,45.6],[24,12],[9,33.6],[12,2.4],[48,16.8]],extinguishers:[[33,43.2],[24,9.6],[9,31.2],[9,2.4],[45,16.8]]},
 {flames:[[33,45.6],[24,12],[9,33.6],[42,19.2],[12,2.4]],extinguishers:[[33,43.2],[24,9.6],[9,31.2],[39,19.2],[12,4.8]]},
 {flames:[[24,12],[27,40.8],[12,2.4],[39,43.2],[3,21.6]],extinguishers:[[24,9.6],[24,40.8],[12,4.8],[39,40.8],[6,21.6]]},
 {flames:[[33,45.6],[9,33.6],[18,7.2],[42,19.2],[51,45.6]],extinguishers:[[33,43.2],[9,31.2],[15,7.2],[39,19.2],[51,43.2]]}
];
export const FIRE_LINES=[
 [0,'ДЭНИС','Все внутрь! Запираю дверь. Обесточиваю замок — снаружи его не открыть.'],
 [6,'ЗА ДВЕРЬЮ','Саша и Дон ломятся в дверь. Засовы держат.'],
 [13,'ДЭНИС','Стихли. Скорее всего, пошли чинить литий-ионные батареи.'],
 [19,'ДЭНИС','Нужно накатить новую Математику. СПО с флешки снимет помехи над рассудком Саши. Хотя бы его ещё можно спасти.'],
 [28,'ДЭНИС','Остальным нужно выбраться и проверить трансформатор. Костюмов на одного меньше, чем нас. Один останется со мной за камерами.'],
 [37,'ДЭНИС','Этажом ниже — прочная оптика ОЛЭГА. Открепите её от GPON у окна, бросьте наружу, потом закрепите с улицы. По ней выберемся и мы.'],
 [46,'ДЭНИС','Смотрящему — старые камеры Саши через Docker-контейнеры. Следите за зарядом и крутите генератор. На улице включите блок трансформатора.']
];
export const FIRE_CAMERAS=WORLD.floors.flatMap((_,f)=>[...WORLD.spawns.filter(p=>p.f===f),...WORLD.stairs.filter(p=>p.f===f),WORLD.elevators[f]].map((p,index)=>{const x=index===7?p.x+4.2:index===8?p.x-4.2:p.x,z=index===9?p.z+3.8:p.z;return {...p,x,z,index,f,yaw:Math.atan2(-(30-x),-(24-z)),pitch:-.22};}));
export const inYard=p=>p.f===0&&p.escaped===true;
export const fireAct=g=>['siege','vote','fire'].includes(g.story?.stage);
export const connected=g=>Object.values(g.players).filter(p=>p.connected!==false);
export function beginSiege(g){
 const ids=connected(g).map(p=>p.id);g.phase='playing';g.story.stage='siege';g.story.flash={status:'delivered'};g.story.fields=[];
 g.fire={startedAt:g.time,participants:ids,votes:{},operator:null,deadline:0,initialSeconds:0,battery:100,cameraFloor:3,cameraIndex:0,cameraActive:true,acReadyAt:0,floorUntil:[0,0,0,0],crankTurns:0,crankProgress:0,upload:0,sashaSaved:false,patch:'connected',anchored:false,extinguished:0,extinguishers:[],flames:[]};
 let i=0;for(const p of Object.values(g.players)){Object.assign(p,{f:3,y:15,x:74+i++*.7,z:6,hidden:null,transition:null,stair:null,down:false,heat:0,moving:false,flash:true,battery:100});g.inputs[p.id]={};}
 g.emit('siege',{f:3,x:70.2,z:4.8},'ДЭНИС: Дверь обесточена. Засовы держат.');
}
function activeVoters(g){return connected(g).filter(p=>g.fire.participants.includes(p.id));}
export function vote(g,id,candidate){
 if(g.story.stage!=='vote')return false;const voters=activeVoters(g);if(!voters.some(p=>p.id===id)||!voters.some(p=>p.id===candidate))return false;
 g.fire.votes[id]=candidate;resolveVote(g);return true;
}
function resolveVote(g){const voters=activeVoters(g);if(!voters.length)return;if(voters.length===1){startFire(g,null);return;}
 if(!voters.every(p=>voters.some(q=>q.id===g.fire.votes[p.id])))return;
 const counts=new Map(voters.map(p=>[p.id,0]));for(const p of voters)counts.set(g.fire.votes[p.id],counts.get(g.fire.votes[p.id])+1);
 const max=Math.max(...counts.values()),leaders=[...counts].filter(([,n])=>n===max).map(([id])=>id);startFire(g,leaders[Math.floor(g.rand()*leaders.length)]);
}
export function allowedFireStair(from,to,up){if(Math.abs(from-to)!==1||to<0||to>3)return false;const higher=Math.max(from,to);return up===(higher%2===1);}
export function startFire(g,operator){
 const s=g.fire,players=connected(g);s.operator=operator;s.initialSeconds=players.length*60;s.deadline=g.time+s.initialSeconds;g.story.stage='fire';g.liftBroken=true;
 // The fibre route is part of the campaign in every mode. In solo Denis handles
 // the camera/upload role, but the player still has to throw and anchor OLEG's
 // patch cord before the transformer can finish the evacuation.
 s.solo=players.length===1;s.patch='connected';s.anchored=false;
 let i=0;for(const p of Object.values(g.players)){p.fireRole=p.id===operator?'operator':'runner';p.suit=p.fireRole==='runner';p.heat=0;p.escaped=false;p.down=false;p.transition=null;p.stair=null;p.hidden=null;p.invulnerable=5;
  if(p.fireRole==='operator')Object.assign(p,{f:3,x:77,z:6});else Object.assign(p,{f:3,x:55.6+(i++%3)*.6,z:6.4});
 }
 for(let f=0;f<4;f++){
  const layout=FIRE_LAYOUT[f];
  layout.extinguishers.forEach(([x,z],j)=>s.extinguishers.push({x,z,f,id:`ext-${f}-${j}`,taken:false}));
  layout.flames.forEach(([x,z],j)=>s.flames.push({x,z,f,id:`fire-${f}-${j}`,radius:1.35,ignitesAt:g.time,outUntil:0,extinguished:false}));
 }
 Object.assign(g.don,{f:2,y:10,x:30,z:24,route:[],transition:null,stair:null,target:null,lastKnown:null,state:'PATROL',attack:0});
 if(!g.story.sasha)g.story.sasha={...g.don};
 if(g.story.sasha)Object.assign(g.story.sasha,{f:1,y:5,x:30,z:24,route:[],transition:null,stair:null,target:null,lastKnown:null,state:'PATROL',attack:0});
 g.emit('fire',g.players[operator]||players[0],operator?`${g.players[operator].name} остаётся за камерами. Остальным — костюмы и выход!`:'ДЭНИС: Тебе один костюм. Беги к выходу, Математику и камеры я возьму на себя.');
}
export function floorCooled(g,f){return g.story.stage==='fire'&&g.fire.floorUntil[f]>g.time;}
export function burning(g,p){return g.story.stage==='fire'&&!floorCooled(g,p.f)&&g.fire.flames.some(q=>q.extinguished!==true&&q.ignitesAt<=g.time&&q.outUntil<=g.time&&distance(p,q)<q.radius&&sight(p,q,g.open));}
export function fireNearby(g,p){
 if(g.story.stage!=='fire'||p.down||p.transition||p.hidden||p.fireRole==='operator')return null;const s=g.fire,near=(q,r=2)=>distance(p,q)<r&&(inYard(p)||sight(p,q,g.open));
 // A teammate always takes priority over supplies and objectives.
 if(Object.values(g.players).some(q=>q.down&&distance(p,q)<2))return null;
 if(!p.escaped){
  // The framed window stops the player at x≈58.2. Keep the objective usable
  // both from the GPON cabinet and while looking directly at the glass.
  if(s.patch==='connected'&&(near(FIRE.patch,2.6)||distance(p,FIRE.window)<1.35))return {type:'patch',item:FIRE.patch,label:'Открепить оптику ОЛЭГА от GPON и сбросить через окно'};
  const ext=s.extinguishers.find(q=>!q.taken&&near(q,1.9));if(ext)return {type:'extinguisher',item:ext,label:'Применить огнетушитель · +20 секунд команде'};
  if(near(FIRE.exit,2.4))return {type:'outside',item:FIRE.exit,label:s.extinguished<FIRE.extinguishGoal?`Потушите ещё ${FIRE.extinguishGoal-s.extinguished} костров`:'Выбраться наружу'};
 }else{
  if(!s.anchored&&near(FIRE.anchor))return {type:'anchor',item:FIRE.anchor,label:s.patch==='dropped'?'Закрепить оптоволоконный линк':'Линк ещё не сброшен из GPON на третьем этаже'};
  if(near(FIRE.block))return {type:'transformer',item:FIRE.block,label:!s.anchored?'Сначала закрепите оптику':!s.sashaSaved?'Дождитесь завершения установки СПО':connected(g).some(q=>!q.escaped||q.transition)?'Дождитесь остальных у выхода':'Включить блок трансформатора · завершить эвакуацию'};
 }
 return null;
}
export function fireInteract(g,p,a){const s=g.fire;if(g.story.stage!=='fire')return false;
 if(a.type==='extinguisher'){if(!a.item.taken){a.item.taken=true;s.deadline+=20;const flame=s.flames.filter(q=>!q.extinguished&&distance(q,p)<6&&sight(p,q,g.open)).sort((a,b)=>distance(a,p)-distance(b,p))[0];if(flame){flame.extinguished=true;s.extinguished=(s.extinguished||0)+1;}p.heat=Math.max(0,p.heat-35);g.emit('extinguisher',p,flame?`Костёр потушен: ${s.extinguished} / ${FIRE.extinguishGoal}. +20 секунд.`:'Огнетушитель: +20 секунд. Рядом не было активного костра.');}return true;}
 if(a.type==='patch'){s.patch='dropped';g.emit('patch',p,'Оптика отсоединена от GPON и сброшена. Закрепите её на улице.');return true;}
 if(a.type==='outside'){if(s.extinguished<FIRE.extinguishGoal){g.emit('blocked',p,`Сначала потушите ещё ${FIRE.extinguishGoal-s.extinguished} костров.`);return true;}p.transition={kind:'exit',from:0,to:0,fromX:p.x,fromZ:p.z,x:FIRE.yard.x,z:FIRE.yard.z,t:0,duration:2};p.escaped=true;p.heat=0;return true;}
 if(a.type==='anchor'){if(s.patch==='dropped'){s.anchored=true;g.emit('anchor',p,'Аплинк закреплён. Дэнис и смотрящий смогут выйти.');}return true;}
 if(a.type==='transformer'){if(s.extinguished>=FIRE.extinguishGoal&&s.anchored&&s.sashaSaved&&connected(g).every(q=>q.escaped&&!q.transition)){g.phase='won';g.story.stage='complete';g.emit('win',p,'Трансформатор отключён. Новая Математика сняла помехи. Саша спасён. Команда снаружи.');}return true;}
 return false;
}
export function cameraControl(g,id,data){
 const p=g.players[id],s=g.fire;if(g.story.stage!=='fire'||id!==s?.operator||p?.connected===false||p?.fireRole!=='operator')return false;
 if(Number.isInteger(data.floor)&&data.floor>=0&&data.floor<4)s.cameraFloor=data.floor;
 if(Number.isInteger(data.camera)&&data.camera>=0&&data.camera<10)s.cameraIndex=data.camera;
 if(typeof data.active==='boolean')s.cameraActive=data.active;
 if(data.cool===true&&s.battery>0&&g.time>=s.acReadyAt){s.acReadyAt=g.time+FIRE.acCooldown;s.floorUntil[s.cameraFloor]=g.time+FIRE.acDuration;for(const a of [g.don,g.story.sasha])if(a?.f===s.cameraFloor){if(a===g.don)g.emit('donStunned',a);a.stunnedUntil=g.time+10;a.state='STUNNED';a.attack=0;}g.emit('floorAC',{f:s.cameraFloor,x:30,z:24},`Кондиционирование этажа ${s.cameraFloor+1}: 10 секунд.`);}
 // Server integrates only angular travel over time, never accepts a charge value.
 if(data.crank===false){s.crankAngle=null;return true;}
 if(data.crank===true&&Number.isFinite(data.angle)){
  const angle=Math.atan2(Math.sin(data.angle),Math.cos(data.angle));
  if(s.crankAngle!==null&&s.crankAngle!==undefined){const elapsed=Math.max(0,g.time-(s.crankAt??g.time));if(elapsed===0)return true;const delta=Math.atan2(Math.sin(angle-s.crankAngle),Math.cos(angle-s.crankAngle)),travel=Math.sign(delta)*Math.min(Math.abs(delta),elapsed*Math.PI*6);s.crankProgress+=travel;const turns=Math.trunc((Math.abs(s.crankProgress)+1e-8)/(Math.PI*2));if(turns){s.crankTurns+=turns;s.battery=Math.min(100,s.battery+turns);s.crankProgress-=Math.sign(s.crankProgress)*turns*Math.PI*2;}}
  s.crankAngle=angle;s.crankAt=g.time;
 }
 return true;
}
export function tickFire(g,dt){
 const s=g.fire;if(!s||!fireAct(g))return false;
 if(g.story.stage==='siege'){const elapsed=g.time-s.startedAt,bang=Math.floor((elapsed-4)/3);if(elapsed>=4&&elapsed<13&&bang!==s.lastBang){s.lastBang=bang;g.emit('siegeBang',{f:3,x:70.2,z:4.8});}if(g.time-s.startedAt>=FIRE.briefDuration){if(connected(g).length<=1)startFire(g,null);else{g.story.stage='vote';g.emit('vote',connected(g)[0],'Выберите того, кто останется с Дэнисом. Голосует каждый.');}}return true;}
 if(g.story.stage==='vote'){resolveVote(g);return true;}
 if(Object.values(g.players).some(p=>p.testMode))s.deadline+=dt;
 const operator=g.players[s.operator],manual=operator&&operator.connected!==false&&operator.fireRole==='operator';
 if(manual&&s.cameraActive)s.battery=Math.max(0,s.battery-dt*100/60);
 if(operator?.testMode)s.battery=100;
 if(!s.sashaSaved&&(s.battery>0||!manual)){s.upload=Math.min(100,s.upload+dt*100/45);if(s.upload===100){s.sashaSaved=true;if(g.story.sasha){g.story.sasha.state='SAVED';g.story.sasha.target=null;g.story.sasha.route=[];}g.emit('saved',{f:3,x:78,z:6},'ДЭНИС: СПО установлено. Помехи сняты — Саша снова с нами!');}}
 if(s.anchored&&s.sashaSaved&&s.rescueAt===undefined){s.rescueAt=g.time;if(operator){operator.fireRole='rescued';operator.escaped=true;operator.transition={kind:'rescueRope',from:3,to:0,fromX:operator.x,fromZ:operator.z,x:FIRE.anchor.x,z:FIRE.anchor.z+1.5,t:0,duration:8};}g.emit('rescue',{f:0,x:FIRE.anchor.x,z:FIRE.anchor.z+1.5},'ДЭНИС: Аплинк держит! Спускаемся к вам.');}
 for(const p of Object.values(g.players)){
  if(p.fireRole!=='runner'||p.escaped||p.transition)continue;
  if(p.testMode){p.heat=0;continue;}
  p.heat=Math.max(0,Math.min(100,(p.heat||0)+dt*(burning(g,p)?FIRE.heatRate:-FIRE.coolRate)));
  if(p.heat>=100&&!p.down&&!p.invulnerable){p.down=true;p.hidden=null;p.flash=false;p.revive=0;g.emit('overheat',p,`${p.name}: костюм перегрелся! Можно ползти. Коллеги — помогите.`);}
 }
 if(g.time>=s.deadline){g.phase='lost';g.emit('lost',{f:0,x:30,z:24},'Время вышло. Пожар отрезал пути эвакуации.');}
 return g.phase!=='playing';
}
export function crawlDown(g,p,i,dt){p.crawl=true;p.moving=false;let x=Number(!!i.right)-Number(!!i.left),z=Number(!!i.back)-Number(!!i.forward),length=Math.hypot(x,z);if(!length)return;x/=length;z/=length;const speed=g.currentSpeed()*.4,dx=(Math.cos(p.yaw)*x+Math.sin(p.yaw)*z)*speed*dt,dz=(-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z)*speed*dt;if(g.canMove(p,{...p,x:p.x+dx}))p.x+=dx;if(g.canMove(p,{...p,z:p.z+dz}))p.z+=dz;p.moving=true;}
