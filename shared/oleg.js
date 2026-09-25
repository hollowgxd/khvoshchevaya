// Authoritative basement encounter. No client-supplied damage or spawn positions.
import {basementFits} from './basement-layout.js';
import {sight} from './world.js';
import {STORY} from './story.js';
export const OLEG={hp:1000,damagePerSecond:35,rollCost:20,rollMinimum:5,rollDuration:.55,rollCooldown:.85,rollSpeed:9,warning:3,radius:STORY.acRadius};
export function initOleg(b){b.boss={state:'dormant',hp:OLEG.hp,maxHp:OLEG.hp,f:-1,x:30,z:21,yaw:0,nextAt:0,cycle:0,serial:0,projectiles:[],minions:[],zones:[]};b.canRevive=false;}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function rollInput(g,p,i,dt){
 const press=!!i.roll&&!p.prevRoll;p.prevRoll=!!i.roll;
 if(press&&!p.down&&!p.hidden&&!p.transition&&!p.inLift&&!p.stair&&p.stamina>=OLEG.rollMinimum&&g.time>=(p.rollReadyAt||0)&&g.time>=p.recheckUntil){
  let x=Number(!!i.right)-Number(!!i.left),z=Number(!!i.back)-Number(!!i.forward),l=Math.hypot(x,z);if(!l){z=-1;l=1;}x/=l;z/=l;
  const yaw=Number.isFinite(i.yaw)?i.yaw:p.yaw;p.roll={x:Math.cos(yaw)*x+Math.sin(yaw)*z,z:-Math.sin(yaw)*x+Math.cos(yaw)*z,startedAt:g.time,until:g.time+OLEG.rollDuration};p.rollReadyAt=g.time+OLEG.rollCooldown;p.stamina=Math.max(0,p.stamina-OLEG.rollCost);p.exhausted=Math.max(p.exhausted,.7);g.emit('roll',p);
 }
 if(!p.roll||p.roll.until<=g.time||p.down||p.transition||p.hidden||p.inLift){p.roll=null;return false;}
 // Substeps prohibit tunnelling through thin obstacles, even at max tick duration.
 const steps=Math.ceil(OLEG.rollSpeed*dt/.12);for(let n=0;n<steps;n++){const dx=p.roll.x*OLEG.rollSpeed*dt/steps,dz=p.roll.z*OLEG.rollSpeed*dt/steps;if(g.canMove(p,{...p,x:p.x+dx}))p.x+=dx;if(g.canMove(p,{...p,z:p.z+dz}))p.z+=dz;g.updatePlayerStair(p);}
 p.invulnerable=Math.max(p.invulnerable,.12);p.moving=true;return true;
}
function hit(g,p){if(!p.down&&!p.invulnerable&&!(p.roll?.until>g.time))g.catch(p);}
function move(m,target,speed,dt){const d=distance(m,target);if(d<.01)return;const k=Math.min(1,speed*dt/d),dx=(target.x-m.x)*k,dz=(target.z-m.z)*k;m.yaw=Math.atan2(-dx,-dz);if(basementFits({...m,x:m.x+dx},.3))m.x+=dx;if(basementFits({...m,z:m.z+dz},.3))m.z+=dz;}
export function tickOleg(g,dt){
 const b=g.basement,o=b.boss;if(!o||o.state==='defeated'||b.stage==='locked'||b.stage==='fall')return;
 const players=Object.values(g.players).filter(p=>p.connected!==false&&p.f===-1&&!p.down&&!p.transition&&!p.inLift);
 if(!players.length){o.projectiles=[];o.zones=[];return;}
 if(o.state==='dormant'){o.state='recover';o.nextAt=g.time+4;g.emit('boss',o,'ОЛЭГ · КОМПИЛЯТОР БЕЗДНЫ · V: холод, ПРОБЕЛ: перекат. Можно уйти через дрон.');}
 const fields=g.story.fields.filter(f=>f.f===-1&&f.until>g.time),cold=q=>fields.some(f=>distance(f,q)<STORY.acRadius&&sight(f,{...q,f:-1},g.open));
 if(cold(o))o.hp=Math.max(0,o.hp-OLEG.damagePerSecond*dt);
 if(!o.hp){o.state='defeated';o.projectiles=[];o.minions=[];o.zones=[];b.canRevive=true;g.emit('bossDefeated',o,'ОЛЭГ ПОВЕРЖЕН · Саша теперь может поднимать упавших товарищей.');return;}
 const target=players.reduce((a,p)=>distance(o,p)<distance(o,a)?p:a,players[0]);
 if(o.state==='recover'){move(o,target,1.45,dt);if(distance(o,target)<1.3)hit(g,target);}
 if(g.time>=o.nextAt){
  if(o.state==='compile'){
   for(let ring=0;ring<3;ring++)for(let n=0;n<24;n++){const a=n*Math.PI*2/24+ring*.13+o.cycle*.31;o.projectiles.push({id:++o.serial,x:o.x,z:o.z,dx:Math.sin(a),dz:Math.cos(a),speed:4+ring*.6,until:g.time+7,launchAt:g.time+ring*.38,bit:n%2});}o.state='recover';o.nextAt=g.time+6;
  }else if(o.state==='summon'){
   for(let n=0;n<8;n++){const a=n*Math.PI/4,q={id:++o.serial,f:-1,x:o.x+Math.sin(a)*3,z:o.z+Math.cos(a)*3,yaw:a};if(basementFits(q,.3))o.minions.push(q);}o.minions=o.minions.slice(-16);o.state='recover';o.nextAt=g.time+7;
  }else if(o.state==='heads'){o.state='recover';o.nextAt=g.time+6;}
  else{const attack=o.cycle++%3;o.state=['compile','summon','heads'][attack];o.nextAt=g.time+(attack===2?4.5:2);if(attack===2){const centers=players.map(p=>({x:p.x,z:p.z}));while(centers.length<4){const q={x:15+g.rand()*30,z:10+g.rand()*30};if(basementFits(q))centers.push(q);}o.zones=centers.map(q=>({...q,id:++o.serial,at:g.time+OLEG.warning,until:g.time+4.5}));}g.emit('bossAttack',o,['ОЛЭГ: gcc nightmare.c — компиляция…','ОЛЭГ: Бригада, подъём!','НЕЧТО · покиньте круги за 3 секунды!'][attack]);}
 }
 o.projectiles=o.projectiles.filter(q=>q.until>g.time&&basementFits(q));
 for(const q of o.projectiles){if(g.time<q.launchAt)continue;const x=q.x,z=q.z;q.x+=q.dx*q.speed*dt;q.z+=q.dz*q.speed*dt;for(const p of players){const dx=q.x-x,dz=q.z-z,k=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(p.x-x-k*dx,p.z-z-k*dz)<.45){hit(g,p);q.until=0;break;}}}
 o.minions=o.minions.filter(m=>!cold(m));for(const m of o.minions){const p=players.reduce((a,p)=>distance(m,p)<distance(m,a)?p:a,players[0]);move(m,p,2.5,dt);if(distance(m,p)<.8)hit(g,p);}
 o.zones=o.zones.filter(q=>q.until>g.time);for(const q of o.zones)if(g.time>=q.at)for(const p of players)if(distance(q,p)<OLEG.radius)hit(g,p);
}
