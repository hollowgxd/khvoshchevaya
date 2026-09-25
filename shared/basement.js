import {initOleg} from './oleg.js';
import {STORY} from './story.js';
// Server-authoritative optional basement chapter. Geometry lives in basement-layout.
import {BASEMENT,basementFits} from './basement-layout.js';
import {distance,sight,path,WORLD} from './world.js';
export {BASEMENT};
export const ENERGY={f:2,x:30,z:30,duration:60};
export function canSashaRescue(g){return g.basement.ally&&g.basement.canRevive&&Object.values(g.players).some(p=>p.connected!==false&&p.down&&p.f>=0&&!p.transition);}
export function initBasement(g){g.basement={stage:'locked',pieces:BASEMENT.pieces.map((q,i)=>({...q,id:`fiber-${i}`,taken:false})),spliced:0,route:[],participants:[],ally:false,acReadyAt:0,revive:0};initOleg(g.basement);}
export function startBasement(g){const b=g.basement,l=g.lift;if(b.stage!=='locked'||g.count<6||!l.passengers.some(id=>g.players[id]?.connected!==false))return false;b.stage='fall';b.startedAt=g.time;b.fromY=l.y;b.participants=[...l.passengers];l.queue=[];l.to=-1;l.duration=14;l.t=0;g.emit('collapse',WORLD.elevators[l.floor],'АВАРИЯ · ТОРМОЗ НЕ ОТВЕЧАЕТ · ЭТАЖ П');return true;}
export function basementNearby(g,p){const b=g.basement;if(p.down||p.hidden||p.transition||p.inLift)return null;
 if(distance(p,ENERGY)<1.9&&sight(p,{...ENERGY,z:ENERGY.z-.55},g.open))return {type:'energy',item:ENERGY,label:'E · энергетик · полная выносливость без расхода 60 секунд'};
 if(p.f!==-1)return null;
 const near=q=>distance(p,q)<1.9;
 for(const q of Object.values(g.players))if(q.down&&near(q))return {type:'revive',item:q,label:`Помочь: ${q.name} · держать E 5 сек`};
 const q=b.pieces.find(q=>!q.taken&&near(q));if(q)return {type:'fiber',item:q,label:'E · подобрать обрывок бронированной оптики'};
 if(near(BASEMENT.splicer))return {type:'splice',item:BASEMENT.splicer,label:b.pieces.some(q=>!q.taken)?`Найдите обрывки оптики: ${b.pieces.filter(q=>q.taken).length}/4`:b.spliced<4?`E · зачистить и сварить волокно ${b.spliced+1}/4`:'Трос спаян · подключите его к дрону'};
 if(near(BASEMENT.drone))return {type:'droneAttach',item:BASEMENT.drone,label:b.spliced<4?'Дрон · сначала спаяйте трос':b.stage==='search'?'E · закрепить трос на дроне':b.stage==='route'?`ПУЛЬТ · [1] окно подвала → [2] световой колодец → [3] окно первого этажа (${b.route.length}/3)`:'Дрон прокладывает трос'};
 if(near(BASEMENT.window)&&['ready','complete'].includes(b.stage))return {type:'basementExit',item:BASEMENT.window,label:'E · подняться по тросу на первый этаж'};
 return null;
}
export function basementInteract(g,p,a){const b=g.basement;
 if(a.type==='energy'){p.stamina=100;p.exhausted=0;p.energyUntil=g.time+ENERGY.duration;g.emit('energy',p,'ЭНЕРГЕТИК · 60 секунд без расхода выносливости');return true;}
 if(a.type==='fiber'){a.item.taken=true;g.emit('fiber',p,`Оптика: ${b.pieces.filter(q=>q.taken).length}/4`);return true;}
 if(a.type==='splice'){if(b.pieces.every(q=>q.taken)&&b.spliced<4){b.spliced++;g.emit('splice',BASEMENT.splicer,b.spliced===4?'Сварка завершена. Закрепите трос на дроне.':`Дуга погасла · соединение ${b.spliced}/4 проверено`);}return true;}
 if(a.type==='droneAttach'){if(b.spliced===4&&b.stage==='search'){b.stage='route';g.emit('drone',p,'Выберите маршрут на пульте: 1 → 2 → 3.');}return true;}
 if(a.type==='basementExit'){p.transition={kind:'basementRope',from:-1,to:0,fromX:p.x,fromZ:p.z,x:BASEMENT.return.x,z:BASEMENT.return.z,t:0,duration:8};p.invulnerable=12;return true;}return false;
}
export function basementInput(g,p,i){const b=g.basement;if(b.stage==='route'&&p.f===-1&&!p.down&&!p.transition&&distance(p,BASEMENT.drone)<1.9&&Number.isInteger(i.wire)&&i.wire!==p.basementWire){if(i.wire===b.route.length){b.route.push(i.wire);if(b.route.length===3){b.stage='drone';b.droneAt=g.time;g.emit('drone',p,'Дрон пошёл через колодец. Подождите закрепления троса.');}}else{b.route=[];g.emit('blocked',p,'Маршрут пересекает трубы. Начните с окна подвала: 1 → 2 → 3.');}}p.basementWire=i.wire;}
export function tickBasement(g,dt){const b=g.basement;
 if(b.stage==='fall'){const l=g.lift;l.t=Math.min(l.duration,l.t+dt);const k=l.t/l.duration;l.y=b.fromY+(-5-b.fromY)*k;for(const id of b.participants){const p=g.players[id];if(p){p.y=l.y;p.inLift=true;p.moving=false;}}
  if(k>=1){b.stage='search';l.moving=false;l.floor=-1;l.y=-5;l.to=null;l.passengers=[];g.liftBroken=true;for(const id of b.participants){const p=g.players[id];if(p)Object.assign(p,{f:-1,y:-5,x:30,z:8,inLift:false,invulnerable:5});}g.emit('basement',BASEMENT.drone,'П · ПАРАШИ. Найдите четыре обрывка оптики и главный сварочный аппарат.');}return;
 }
 if(b.stage==='drone'&&g.time-b.droneAt>=12){b.stage='ready';g.emit('drone',BASEMENT.window,'Трос закреплён на первом этаже. E у окна — подняться.');}
 if(b.stage==='ready'&&b.participants.some(id=>g.players[id]?.f===0&&!g.players[id]?.transition)){b.stage='complete';b.ally=true;b.acReadyAt=g.time;g.story.sasha={...g.don,f:0,y:0,x:BASEMENT.return.x+1,z:BASEMENT.return.z,state:'ALLY',route:[],transition:null,stair:null,target:null,attack:0};g.emit('ally',g.story.sasha,'САША: Свои! Прикрою холодом. Победите Олэга — смогу поднимать упавших.');}
 if(!b.ally)return;
 if(['cinematic','siege','vote'].includes(g.story.stage))return;const a=g.story.sasha,players=Object.values(g.players).filter(p=>p.connected!==false&&!p.transition&&p.f>=0&&!p.escaped);if(!a||!players.length)return;
 const goal=(b.canRevive&&players.find(p=>p.down&&p.f===a.f))||(b.canRevive&&players.find(p=>p.down))||players.find(p=>p.f===a.f)||players[0];
 // Follow via existing authored navigation; change floor only through stair traversal.
 if(a.stair||a.f!==goal.f){const original=g.don;try{g.don=a;a.state='INVESTIGATE';a.lastKnown={...goal};a.until=g.time+2;g.updateDon(dt);}finally{g.don=original;}return;}
 a.state='ALLY';a.y=a.f*5;if(a.stunnedUntil>g.time)return;
 if(distance(a,goal)>1.4){if(!a.route?.length)a.route=path(a,goal,g.open);const q=a.route?.[0];if(q){const d=Math.hypot(q.x-a.x,q.z-a.z),step=Math.min(d,3.2*dt);a.yaw=Math.atan2(-(q.x-a.x),-(q.z-a.z));const door=WORLD.doors.find(o=>o.f===a.f&&distance(o,q)<.1);if(door)g.open[door.id]=true;if(d<.12)a.route.shift();else{a.x+=(q.x-a.x)/d*step;a.z+=(q.z-a.z)/d*step;}}}else a.route=[];
 if(b.canRevive&&goal.down&&distance(a,goal)<2&&sight(a,goal,g.open)){b.revive+=dt;if(b.revive>=5){goal.down=false;goal.stamina=100;goal.invulnerable=8;b.revive=0;g.emit('revive',goal,'САША: Поднимайся, коллега. Я прикрою.');}}else b.revive=0;
 if(g.time>=b.acReadyAt&&distance(a,g.don)<12&&sight(a,g.don,g.open)){b.acReadyAt=g.time+STORY.acCooldown;b.coolingUntil=g.time+10;g.don.stunnedUntil=g.time+10;g.don.state='STUNNED';g.don.attack=0;g.emit('donStunned',g.don,'САША: Кондиционирование!');}
}
