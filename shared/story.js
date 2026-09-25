import {beginSiege} from './fire.js';
import {distance,sight,WORLD,id} from './world.js';

export const STORY={
 doorId:id(3,16,3),panel:{x:45.8,z:9.6,f:3},window:{x:57,z:4.8,f:3},
 landing:{x:73,z:4.8,f:3},denis:{x:78,z:6,f:3},
 wires:['PE','N','L','DATA'],colors:[0x93ac4e,0x4686a0,0xbc6a46,0xa783b5],
 acRadius:5,acDuration:30,acCooldown:180,cameraCooldown:120,markDuration:12,ropeDuration:7,
 duration:66
};
export const CUTSCENE=[
 [0,'САША ПАЯЛЬНИК','Коллеги, компоненты на месте. Обновление Математики идёт штатно.'],
 [9,'МОДУЛЬ','Обновление: 90%. Постороннее присутствие за спиной.'],
 [14,'САША ПАЯЛЬНИК','Осторожно, коллеги! Работаю с высоким напряжением!'],
 [20,'ХВОЩЕОНЕ','ОБНОВИТЬ ВРЕМЯ.'],
 [25,'МОДУЛЬ','Время течёт вспять. Математика прерывает обновление.'],
 [30,'САША ПАЯЛЬНИК','Перепроверить. Всё перепроверить. Ещё раз. Ещё раз.'],
 [36,'АНАЛОГОВЫЙ ТЕЛЕФОН','Входящий вызов. Громкая связь.'],
 [40,'ДЭНИС','Ребята, хвощ — полная параша. Не знаю, что Паяльник хотел вам там обновить.'],
 [47,'ДЭНИС','Вы так провозитесь, пока вас не засинфазят и вы не станете бузящими зомбами. Давайте ко мне!'],
 [55,'ДЭНИС','Я включил кондиционер в Хвощевой. Бузомби боятся его больше, чем огня.'],
 [60,'ДЭНИС','Перелезайте через окно. Там плотный оптоволоконный аплинк, который Саша протянул.']
];
export const cutsceneLine=(t,ally=false)=>{const line=CUTSCENE.findLast(line=>t>=line[0])||CUTSCENE[0];return ally&&line[0]===30?[30,'САША ПАЯЛЬНИК','Помехи снова лезут в голову. Но своих я помню. Я с вами.']:line;};
export const inDenis=p=>p.f===3&&p.x>69;
export function initStory(g){g.story={stage:'collect',wires:[],startedAt:0,doorOpen:false,fields:[],flash:{status:'don'},sasha:null};}
export function initAbilities(p){p.acReadyAt=0;p.cameraReadyAt=0;p.cameraMark=null;p.recheckUntil=0;}
export function storyNearby(g,p){
 const s=g.story;if(!s||p.down||p.transition||p.hidden)return null;
 const near=(q,r=2)=>distance(p,q)<r&&((inDenis(p)&&inDenis(q))||sight(p,q,g.open));
 if(['collect','wiring'].includes(s.stage)&&near(STORY.panel))return {type:'wiring',item:STORY.panel,d:0,label:g.count<10?'Щиток паяльной · соберите 10 компонентов':s.wires.length<4?`Проводка ${s.wires.length}/4 · 1 PE → 2 N → 3 L → 4 DATA` :g.key?'E · приложить ключ-карту':'Проводка собрана · нужна ключ-карта'};
 if(s.stage==='escape'&&near(STORY.window))return {type:'rope',item:STORY.window,d:0,label:'E · перелезть по оптоволоконному аплинку к Дэнису'};
 if(s.stage==='hunt'){
  if(near(STORY.window)||near(STORY.landing))return {type:'rope',item:inDenis(p)?STORY.landing:STORY.window,d:0,label:inDenis(p)?'E · вернуться в Хвощевую по аплинку':'E · перелезть к Дэнису'};
  if(near(STORY.denis))return {type:'denis',item:STORY.denis,d:0,label:s.flash.status==='carried'&&s.flash.carrier===p.id?'E · передать флешку Дэнису':'Дэнис: оглушите Дона кондиционером и заберите флешку'};
  if(s.flash.status==='don'&&g.don.stunnedUntil>g.time&&near(g.don,1.9))return {type:'usb',item:g.don,d:0,label:'E · стащить флешку Дона'};
  if(s.flash.status==='dropped'&&near(s.flash,1.9))return {type:'usb',item:s.flash,d:0,label:'E · поднять флешку с актуальной Математикой'};
 }
 return null;
}
export function storyInteract(g,p,a){
 const s=g.story;
 if(a.type==='wiring'){
  if(g.count===10&&s.wires.length===4&&g.key&&!Object.values(g.players).some(q=>q.connected!==false&&(q.f===-1||q.transition?.kind==='basementRope'))&&g.basement.stage!=='fall'){s.doorOpen=true;g.open[STORY.doorId]=true;s.stage='cinematic';s.startedAt=g.time;g.noises=[];let n=0;for(const q of Object.values(g.players)){Object.assign(q,{x:51.8+(n++%2)*1.4,z:7,f:3,down:false,hidden:null,transition:null,yaw:0,pitch:0,moving:false,flash:true});g.inputs[q.id]={};}g.emit('story',p,'Паяльная открыта. Начинается обновление.');}return true;
 }
 if(a.type==='rope'){
  const to=inDenis(p)?STORY.window:STORY.landing;p.transition={kind:'rope',from:3,to:3,fromX:p.x,fromZ:p.z,x:to.x,z:to.z,t:0,duration:STORY.ropeDuration};g.emit('rope',p,'Держитесь за оптоволоконный аплинк.');return true;
 }
 if(a.type==='usb') {s.flash={status:'carried',carrier:p.id};g.emit('usb',p,'Флешка у вас. Верните актуальную Математику Дэнису.');return true;}
 if(a.type==='denis'){if(s.flash.status==='carried'&&s.flash.carrier===p.id){beginSiege(g);}return true;}
 return false;
}
export function storyInput(g,p,i){
 const s=g.story;
 if(g.count===10&&['collect','wiring'].includes(s.stage)&&distance(p,STORY.panel)<2&&sight(p,STORY.panel,g.open)&&!p.down&&!p.hidden&&!p.transition){
  s.stage='wiring';if(Number.isInteger(i.wire)&&i.wire>=0&&i.wire<4&&p.prevWire!==i.wire&&s.wires.length<4){
   if(i.wire===s.wires.length){s.wires.push(STORY.wires[i.wire]);g.emit('wire',p,s.wires.length===4?'Цепь собрана. Приложите ключ-карту.':`Подключено: ${STORY.wires[i.wire]}`);}
   else{s.wires=[];g.noise(p,28,2,'metal');g.emit('story',p,'Неверная последовательность. Защита разомкнула цепь.');}
  }
 }
 p.prevWire=i.wire;
 if((s.stage!=='hunt'&&p.f!==-1)||p.down||p.hidden||p.transition||p.inLift)return;
 if(i.ac&&!p.prevAc&&g.time>=p.acReadyAt){p.acReadyAt=g.time+STORY.acCooldown;s.fields.push({x:p.x,z:p.z,f:p.f,until:g.time+STORY.acDuration,owner:p.id});g.emit('ac',p,'Локальный кондиционер: 30 секунд.');}
 if(s.stage==='hunt'&&i.camera&&!p.prevCamera&&g.time>=p.cameraReadyAt){p.cameraReadyAt=g.time+STORY.cameraCooldown;p.cameraMark={x:g.don.x,z:g.don.z,f:g.don.f,at:g.time,until:g.time+STORY.markDuration};g.emit('camera',p,'ДЭНИС: Отметил Дона. Это снимок, не живое слежение.');}
 p.prevAc=!!i.ac;p.prevCamera=!!i.camera;
}
export function dropFlash(g,p){if(g.story.flash.status==='carried'&&g.story.flash.carrier===p.id)g.story.flash={status:'dropped',x:p.x,z:p.z,f:p.f};}
export function tickStory(g,dt){
 const s=g.story;s.fields=s.fields.filter(q=>q.until>g.time);
 if(s.stage==='cinematic'){
  if(g.time-s.startedAt>=STORY.duration){s.stage='escape';s.fields=[{...STORY.window,x:54,until:g.time+3600,owner:'denis'}];g.emit('phone',STORY.window,'ДЭНИС: В окно! Аплинк выдержит всех.');}return true;
 }
 if(s.stage==='escape'){
  const active=Object.values(g.players).filter(p=>p.connected!==false);
  if(active.length&&active.every(p=>inDenis(p)&&!p.transition)){
   s.stage='hunt';s.fields=[];if(!g.basement.ally)s.sasha={...g.don,x:54,z:7.2,f:3,y:15,state:'PATROL',route:[],target:null,lastKnown:null,transition:null,stair:null,chaseTime:0,patrolGoal:null,attack:0};
   Object.assign(g.don,{x:51,z:16.8,f:3,y:15,route:[],state:'PATROL',target:null,lastKnown:null,patrolGoal:null,transition:null,stair:null,chaseTime:0,attack:0});
   for(const p of Object.values(g.players)){if(!inDenis(p)){Object.assign(p,STORY.landing,{transition:null,down:false});}p.invulnerable=5;}
   g.emit('denis',STORY.denis,'ДЭНИС: Актуальная Математика на флешке Дона. Я смотрю камеры. V — кондиционер на 30 с, раз в 3 мин. B — снимок Дона, раз в 2 мин. Оглушите его и несите флешку сюда.');
  }
 }
 return false;
}
export function cooled(g,actor){return g.story.fields.some(q=>distance(q,actor)<STORY.acRadius&&sight(q,actor,g.open));}
