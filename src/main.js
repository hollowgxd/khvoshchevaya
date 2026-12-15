import {drawExteriorMap} from './exterior-map.js';
import {FireUI} from './fire-ui.js';
import {FIRE,vote,cameraControl} from '../shared/fire.js';
import {RoomChat} from './chat-ui.js';
import './style.css';
import {StoryUI} from './story-ui.js';
import {STORY} from '../shared/story.js';
import {View} from './scene.js';
import {Sound} from './audio.js';
import {addSnapshot,renderSnapshot} from './interpolation.js';
import {Game,MAX_STAMINA} from '../shared/sim.js';
import {WORLD,FLOOR_NAMES,CELL,CELL_X,SIZE} from '../shared/world.js';
const $=s=>document.querySelector(s);
$('#app').innerHTML=`
<div id="viewport"></div><div class="vignette"></div>
<section id="menu" class="screen">
 <header class="mast"><a class="brand" href="./"><span class="mark">Х</span> ХВОЩЕВАЯ <small>Новая математика</small></a><span class="mast-right"><i></i> Бузильная вечеринка <b>1998 / ∞</b></span></header>
 <main class="landing"><div class="eyebrow"><span>ПОГОНЯ ЗА ТАЛМУДОМ</span><span>1 — 4 СОТРУДНИКА</span></div>
 <h1>ХВОЩЕВАЯ<span>ВАША МАТЕМАТИКА<br>ПАРАША.</span></h1>
 <p class="premise">Дон Хвощеоне ищет вас.<br>Вы ищете <em>Математику</em></p>
 <div class="menu-actions"><button id="solo" class="primary"><span>ВОЙТИ В ОДИНОЧКУ</span><span>↗</span></button><button id="create" class="secondary"><span>СОБРАТЬ ХВОЩЕРОВ</span><small>КООПЕРАТИВ · ДО 4</small></button></div>
 <div class="join-row"><input id="nickname" maxlength="22" placeholder="Ваш позывной" aria-label="Позывной" value="Хвощер"><input id="code" maxlength="6" placeholder="КОД ОТ ХВОЩИЛЬНИ" aria-label="Код комнаты"><button id="join" aria-label="Присоединиться">→</button></div><p id="connection-error" role="alert"></p>
 <a class="native-download" href="https://github.com/hollowgxd/khvoshchevaya/releases/latest/download/KhvoshLauncher-linux.zip">СКАЧАТЬ ЛАУНЧЕР · LINUX x64 ↓</a>
 <p class="fine">4 этажа. 10 фрагментов. Что-то бузит в темноте.<br>Будьте уверены, одной проверкой не обойдетесь.</p>
 </main>
 <aside class="incident"><span class="tiny">СКВОЗНЫЕ ПРОВЕРКИ</span><b>НЕ ВКЛЮЧАТЬ<br>КОНДИЦИОНЕР.</b><div>НЕ ОТКРЫВАТЬ ОКНО.</div><span class="stamp">ОН НАЖМЕТ<br>СИНХОНИЗАЦИЮ ВРЕМЕНИ<br>НЕ ПОЗВОЛЯЙТЕ</span></aside>
 <footer><span>WASD — ДВИЖЕНИЕ &nbsp; / &nbsp; SHIFT — ШУМЕТЬ &nbsp; / &nbsp; CTRL — ЖИТЬ</span><button id="help-open">ИНСТРУКТАЖ & НАСТРОЙКИ ↗</button><span>СБОРКА 0.5 / WEBGL</span></footer>
</section>
<section id="lobby" class="screen modal hidden"><div class="panel lobby-panel"><div class="eyebrow">ПЕРЕД НАЧАЛОМ ПРОВЕРОК</div><h2>ОСТАЛОСЬ НАЧАТЬ.<br>И КОНЧИТЬ.</h2><p>Код комнаты <strong id="room-code"></strong> <button id="copy-room" class="text-button">КОПИРОВАТЬ</button></p><p class="muted">Игра начнётся, когда каждый сотрудник подтвердит готовность.</p><div id="roster"></div><button id="ready" class="primary">Я ГОТОВ К ПРОВЕРКАМ</button><button id="leave-lobby" class="text-button">ПОКИНУТЬ КОМНАТУ</button></div></section>
<section id="hud" class="hidden">
 <div class="hud-top"><div class="floor"><b id="floor-n">01</b><span id="floor-name"></span></div><div class="objective"><span>ТАЛМУД НОВОЙ МАТЕМАТИКИ</span><strong id="count">00 <i>/ 10</i></strong><small id="key-state">КЛЮЧ НЕ НАЙДЕН</small></div></div>
 <div id="toast" role="status"></div><div id="radio" class="hidden"><span class="radio-dot"></span><div><b>САША ПАЯЛЬНИК</b><span>Входящее сообщение · аналоговая связь</span></div><button id="skip-intro">I · ПРОПУСТИТЬ</button></div>
 <div id="crosshair">+</div><div id="interact"></div><div id="revive-bar" class="hidden"><span>ВЕРНУТЬСЯ В ПРОШЛОЕ</span><progress max="5" value="0"></progress></div>
<div class="hud-bottom"><div class="stamina"><div><span id="stance">ТИШЕ — ЗНАЧИТ ДОЛЬШЕ</span><span id="stamina-value">${MAX_STAMINA}</span></div><progress id="stamina" max="${MAX_STAMINA}" value="${MAX_STAMINA}"></progress><div class="battery-label"><span id="battery-state">ФОНАРЬ · РАЗРЯД</span><span id="battery-value">100</span></div><progress id="battery" max="100" value="100"></progress><small>ПРОБЕЛ ПЕРЕКАТ &nbsp; V ХОЛОД &nbsp; SHIFT БЕГ &nbsp; CTRL ПОЛЗТИ &nbsp; F ФОНАРЬ &nbsp; E ДЕЙСТВИЕ &nbsp; G БРОСИТЬ МЕТАЛЛ</small></div><div class="hud-notes"><span id="team-state"></span><small>M ПЛАН ЭТАЖА &nbsp; / &nbsp; ESC МЕНЮ</small></div></div>
 <div id="hidden-mask" class="hidden"></div><div id="downed" class="hidden"><h2>ВЫ ЗАСИНФАЖЕНЫ.</h2><p>Ждите коллегу. Для помощи нужно удерживать E пять секунд.</p></div>
</section>
<section id="pause" class="screen modal hidden"><div class="panel"><div class="eyebrow">ПЕРЕРЫВ В РАБОТЕ</div><h2>ОН —<br>ИЩЕТ.</h2><p id="pause-note"></p><button id="resume" class="primary">ВЕРНУТЬСЯ НА ЭТАЖ ↗</button><button id="pause-settings" class="secondary">НАСТРОЙКИ / УПРАВЛЕНИЕ</button><button id="quit" class="text-button">ЗАКОНЧИТЬ ПРОВЕРКУ</button></div></section>
<section id="settings" class="screen modal hidden"><div class="panel settings-panel"><div class="eyebrow">ОБЯЗАТЕЛЬНЫЙ ИНСТРУКТАЖ</div><h2>НЕ УЧИТЕ ДОНА<br>ВАШИМ ПРИВЫЧКАМ.</h2><div class="controls"><p><b>W A S D</b> Движение · мышь — осмотреться</p><p><b>SHIFT</b> Бег: быстрее Дона, но очень громко</p><p><b>CTRL / C</b> Ползти: без шума, но медленно</p><p><b>E / Q</b> Действие / лестница вниз · 1–4 этаж лифта</p><p><b>V / B</b> После встречи с Дэнисом: кондиционер / снимок камеры</p><p><b>G / F / M</b> Бросить металл / фонарь / план</p><p><b>E · 5 СЕК</b> Удерживать для помощи коллеге</p></div><p class="muted">Найдите 10 листов и ключ. Паяльная Саши — на четвёртом этаже. На 9/10 лифт умрёт. Собрав Талмуд, соедините PE → N → L → DATA клавишами 1–4 у паяльной и приложите ключ-карту (E). Серые двери лестниц на обоих концах коридора: E вверх, Q вниз. Лифт в середине северной стороны: войдите, нажмите 1–4, посадка 3 секунды. Не прячьтесь у Дона на глазах.</p><label>Громкость <input id="volume" type="range" min="0" max="1" step=".01" value=".55"></label><label>Яркость <input id="brightness" type="range" min=".8" max="2.5" step=".05" value="1.15"></label><label><input id="low" type="checkbox"> Экономный рендеринг</label><label><input id="reduced" type="checkbox"> Уменьшить вспышки и тряску</label><p class="muted">Резкий звук и крупный план при поимке. Уровень звука ограничен; отрегулируйте громкость перед перепроверками.</p><button id="settings-close" class="primary">ИНСТРУКТАЖ ПОЛУЧЕН</button></div></section>
<section id="map" class="screen modal hidden"><div class="panel"><div class="eyebrow">ПЛАН ЭВАКУАЦИИ · M ЗАКРЫТЬ</div><h2 id="map-title"></h2><canvas id="map-canvas" width="420" height="420"></canvas><p class="muted">● Вы &nbsp; ↑ Лестница вверх &nbsp; ↓ Вниз &nbsp; □ Лифт<br>Документы на плане не учитываются. Как и сотрудники.</p></div></section>
<section id="ending" class="screen modal hidden"><div class="panel"><div class="eyebrow" id="ending-label"></div><h2 id="ending-title"></h2><p id="ending-copy"></p><div id="ending-stats"></div><button id="again" class="primary">НОВАЯ ПЕРЕПРОВЕРКА ↗</button></div></section>
<div id="scare" class="hidden"><span>ОН ВАС УСЛЫШАЛ.</span></div>
`;
const pagesOnly = import.meta.env.MODE === 'pages';
if (pagesOnly) {
 for (const selector of ['#create','#join','#code']) document.querySelector(selector).style.display='none';
 document.querySelector('.eyebrow span:last-child').textContent='ВЕБ-ВЕРСИЯ · 1 ИГРОК';
 document.querySelector('.menu-actions').style.gridTemplateColumns='1fr';
}
let view;try{view=new View($('#viewport'));}catch(error){$('#connection-error').textContent='WebGL2 недоступен. Включите аппаратное ускорение браузера.';throw error;}
const sound=new Sound(),storyUI=new StoryUI(sound),snapshotHistory=[];let game=null,state=null,playerId=null,socket=null,mode=null,room=null,started=false,phase=null,lastEvent=0,toastTimer,scareUntil=0,ready=false,remoteAccumulator=0,accumulator=0,mapOpen=false,settingsReturn=null;
const chat=new RoomChat({send:text=>{if(game){const result=game.chat(playerId,text);chat.notice(result.message||'');state=game.snapshot();chat.update(state);}else if(socket?.readyState===WebSocket.OPEN&&!reconnecting){socket.send(JSON.stringify({type:'chat',text}));}else chat.notice('Нет связи. Сообщение не отправлено.');},open:()=>{keys.clear();for(const k of Object.keys(actionUntil))delete actionUntil[k];mapOpen=false;show('#map',false);show('#pause',false);document.exitPointerLock();},close:()=>{if(state?.phase==='playing'&&!fireUI.needsCursor(state,state?.players[playerId]))lock();}});
const fireUI=new FireUI({send:(type,data)=>{if(game){if(type==='vote')vote(game,playerId,data.candidate);else cameraControl(game,playerId,data);state=game.snapshot();fireUI.update(state,state.players[playerId]);}else if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(type==='vote'?{type,...data}:{type,control:data}));},unlock:()=>{keys.clear();show('#pause',false);document.exitPointerLock();},resume:()=>{if(!chat.opened)lock();},speak:text=>storyUI.speak(text)});
const keys=new Set();let yaw=0,pitch=0,ignoreMouseUntil=0;const actionUntil={};let pressedFloor;let floorUntil=0;const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function show(id,visible){$(id).classList.toggle('hidden',!visible);}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),6000);}
async function lock(){if(mode==='online'&&(reconnecting||socket?.readyState!==WebSocket.OPEN))return;try{await view.renderer.domElement.requestPointerLock();}catch{toast('Нажмите на экран, чтобы включить управление мышью.');}}
function input(){const active=document.pointerLockElement&&!chat.opened&&!reconnecting&&!mapOpen&&!$('#settings').classList.contains('open');const p=state?.players[playerId],wiring=p&&(p.f===-1&&state.basement?.stage==='route'||p.f===3&&Math.hypot(p.x-STORY.panel.x,p.z-STORY.panel.z)<2&&state.count===10&&['collect','wiring'].includes(state.story?.stage)),digit=[0,1,2,3].find(n=>keys.has('Digit'+(n+1)));return {roll:!!active&&keys.has('Space'),wire:active&&wiring?digit:undefined,ac:!!active&&keys.has('KeyV'),camera:!!active&&keys.has('KeyB'),floor:active&&!wiring?(performance.now()<floorUntil?pressedFloor:[0,1,2,3].find(n=>keys.has('Digit'+(n+1)))):undefined,yaw,pitch,forward:!!active&&keys.has('KeyW'),back:!!active&&keys.has('KeyS'),left:!!active&&keys.has('KeyA'),right:!!active&&keys.has('KeyD'),sprint:!!active&&(keys.has('ShiftLeft')||keys.has('ShiftRight')),crawl:!!active&&(keys.has('ControlLeft')||keys.has('ControlRight')||keys.has('KeyC')),interact:!!active&&(keys.has('KeyE')||performance.now()<(actionUntil.interact||0)),flash:!!active&&(keys.has('KeyF')||performance.now()<(actionUntil.flash||0)),throw:!!active&&(keys.has('KeyG')||performance.now()<(actionUntil.throw||0))};}
async function beginSolo(){stopReconnect();saveSession(null);snapshotHistory.length=0;if(socket){socket.onclose=null;if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'leave'}));socket.close();socket=null;}await sound.start();mode='solo';game=new Game();playerId='local';game.addPlayer(playerId,$('#nickname').value);game.ready(playerId);state=game.snapshot();chat.update(state);show('#menu',false);await lock();}
const resumeKey='kh-session:'+location.pathname;
let resumeSession=null,retryTimer=null,retryDeadline=0,retryAttempt=0,reconnecting=false,restoreInput=false,resumedMatch=false,lastPacket=0;
try{resumeSession=JSON.parse(sessionStorage.getItem(resumeKey));}catch{}
function saveSession(value){resumeSession=value;try{if(value)sessionStorage.setItem(resumeKey,JSON.stringify(value));else sessionStorage.removeItem(resumeKey);}catch{}}
function stopReconnect(){clearTimeout(retryTimer);retryTimer=null;retryDeadline=0;retryAttempt=0;reconnecting=false;}
function connectionFailed(message){
 stopReconnect();saveSession(null);if(socket){socket.onclose=null;socket.close();socket=null;}
 mode=null;state=null;snapshotHistory.length=0;phase=null;started=false;for(const id of ['#pause','#lobby','#hud','#ending'])show(id,false);show('#menu',true);$('#connection-error').textContent=message;
}
function scheduleReconnect(){
 if(mode!=='online'||!resumeSession)return;
 reconnecting=true;keys.clear();document.exitPointerLock();show('#resume',false);$('#ready').disabled=true;
 if(state?.phase==='playing'){show('#pause',true);$('#pause-note').textContent='Связь потеряна. Возвращаемся к вашим проверкам…';}
 else $('#connection-error').textContent='Восстанавливаем соединение с хвощевой…';
 if(!retryDeadline)retryDeadline=Date.now()+(resumeSession.reconnectMs||120000);
 if(Date.now()>retryDeadline)return connectionFailed('Время восстановления истекло. Создайте новую проверку или присоединитесь по коду.');
 clearTimeout(retryTimer);retryTimer=setTimeout(()=>connect('resume'),Math.min(8000,1000*2**retryAttempt++));
}
function connect(type){
 if(pagesOnly)return;
 if(type!=='resume'){sound.start().catch(()=>{});stopReconnect();saveSession(null);}
 if(type==='resume'&&!resumeSession)return;
 $('#connection-error').textContent='';if(socket){socket.onclose=null;socket.close();}mode='online';
 const target=new URL('socket',location.href);target.protocol=location.protocol==='https:'?'wss:':'ws:';
 const ws=new WebSocket(target);socket=ws;
 const timeout=setTimeout(()=>{if(socket===ws&&ws.readyState!==WebSocket.OPEN){ws.onclose=null;ws.close();scheduleReconnect();}},6000);
 ws.onopen=()=>{clearTimeout(timeout);lastPacket=performance.now();ws.send(JSON.stringify(type==='resume'?{type,...resumeSession}:{type,name:$('#nickname').value,code:$('#code').value.trim()}));};
 ws.onmessage=e=>{
  if(socket!==ws)return;lastPacket=performance.now();const m=JSON.parse(e.data);
  if(m.type==='chatAck'){chat.notice(m.message||'');return;}
  if(m.type==='error'){if(type==='resume')connectionFailed(m.message);else{$('#connection-error').textContent=m.message;toast(m.message);}return;}
  if(m.type==='joined'){
   stopReconnect();$('#ready').disabled=false;playerId=m.id;room=m.room;restoreInput=!!m.resumed;resumedMatch=!!m.resumed;
   saveSession({id:m.id,code:m.room,token:m.token,reconnectMs:m.reconnectMs});$('#room-code').textContent=room;show('#menu',false);show('#resume',true);
   if(!m.resumed)show('#lobby',true);
  }
 if(m.type==='state'){
   state={...m.state,chatMessages:m.state.chatMessages??state?.chatMessages??[]};addSnapshot(snapshotHistory,state,performance.now());const p=state.players[playerId];if(!p)return;
   if(restoreInput){resumedMatch=state.phase!=='lobby';yaw=p.yaw;pitch=p.pitch||0;ready=p.ready;lastEvent=state.events.at(-1)?.id||0;sound.seen=lastEvent;restoreInput=false;phase=null;toast('Соединение восстановлено. Вы вернулись в свою проверку.');}
   if(state.phase==='lobby'){
    show('#lobby',true);show('#pause',false);ready=p.ready;$('#ready').disabled=false;$('#ready').textContent=ready?'ГОТОВ. ОТМЕНИТЬ?':'Я ГОТОВ К ПРОВЕРКЕ';
    $('#roster').innerHTML=Object.values(state.players).map((p,i)=>`<div class="roster-row"><span>0${i+1} &nbsp; ${esc(p.name)} ${p.id===playerId?'<small>ВЫ</small>':''}</span><b class="${p.ready?'is-ready':''}">${p.connected===false?'НЕТ СВЯЗИ':p.ready?'ГОТОВ':'ОЖИДАНИЕ'}</b></div>`).join('');
   }
   // A background or heavily loaded tab may not receive an animation frame for
   // seconds. Apply critical lobby/phase UI immediately on the socket task.
   ui(0);chat.update(state);fireUI.update(state,p);
  }
 };
 ws.onerror=()=>{$('#connection-error').textContent='Сетевой сервер недоступен.';};
 ws.onclose=e=>{clearTimeout(timeout);if(socket!==ws)return;if(e.code===4001)return connectionFailed('Эта проверка открыта в другом подключении.');if(resumeSession)scheduleReconnect();else $('#connection-error').textContent='Не удалось подключиться к серверу кооператива.';};
}
setInterval(()=>{if(mode==='online'&&resumeSession&&socket?.readyState===WebSocket.OPEN&&performance.now()-lastPacket>15000){socket.onclose=null;socket.close();scheduleReconnect();}},5000);
$('#solo').onclick=beginSolo;$('#create').onclick=()=>connect('create');$('#join').onclick=()=>connect('join');
$('#ready').onclick=()=>{if(socket?.readyState!==WebSocket.OPEN||state?.phase!=='lobby'||!state.players[playerId])return;ready=!state.players[playerId].ready;$('#ready').disabled=true;$('#ready').textContent=ready?'ГОТОВ. ОТМЕНИТЬ?':'Я ГОТОВ К ПРОВЕРКЕ';socket.send(JSON.stringify({type:'ready',ready}));sound.start().catch(()=>{});};
$('#copy-room').onclick=()=>navigator.clipboard?.writeText(room).then(()=>toast('Код комнаты скопирован.')).catch(()=>toast('Код комнаты: '+room));
for(const id of ['#quit','#leave-lobby','#again'])$(id).onclick=()=>{stopReconnect();saveSession(null);if(socket){socket.onclose=null;if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:'leave'}));socket.close();}location.reload();};
$('#resume').onclick=async()=>{await sound.start();await lock();};
function settings(from){settingsReturn=from;show('#settings',true);show(from,false);$('#settings').classList.add('open');}
$('#help-open').onclick=()=>settings('#menu');$('#pause-settings').onclick=()=>settings('#pause');$('#settings-close').onclick=()=>{show('#settings',false);$('#settings').classList.remove('open');show(settingsReturn||'#menu',true);};
$('#volume').oninput=e=>{sound.setVolume(+e.target.value);localStorage.setItem('kh-volume',e.target.value);};$('#brightness').oninput=e=>view.renderer.toneMappingExposure=+e.target.value;$('#low').onchange=e=>view.setQuality(e.target.checked);$('#reduced').onchange=e=>{view.reducedFlash=e.target.checked;document.body.classList.toggle('reduced',e.target.checked);};
const saved=localStorage.getItem('kh-volume');if(saved!==null){$('#volume').value=saved;sound.setVolume(+saved);}
$('#skip-intro').onclick=()=>{sound.stopBriefing();show('#radio',false);};
document.addEventListener('mousemove',e=>{if(document.pointerLockElement&&performance.now()>ignoreMouseUntil&&Math.abs(e.movementX)<250&&Math.abs(e.movementY)<250){yaw-=e.movementX*.002;pitch=Math.max(-1.35,Math.min(1.35,pitch-e.movementY*.002));}});
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||fireUI.needsCursor(state,state?.players[playerId]))return;if(['KeyW','KeyA','KeyS','KeyD','ControlLeft','Space','Tab'].includes(e.code))e.preventDefault();keys.add(e.code);if(!e.repeat){const action={KeyE:'interact',KeyF:'flash',KeyG:'throw'}[e.code];if(action)actionUntil[action]=performance.now()+250;}if(e.code==='KeyM'&&!e.repeat&&state?.phase==='playing'){mapOpen=!mapOpen;show('#map',mapOpen);drawMap();}if(e.code==='KeyI'&&sound.intro){sound.stopBriefing();show('#radio',false);}});
document.addEventListener('mousedown',e=>{if(e.button===0&&document.pointerLockElement&&state){const n=view.pickLiftFloor(state.players[playerId].f);if(n!==undefined){pressedFloor=n;floorUntil=performance.now()+250;}}});
document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
document.addEventListener('pointerlockchange',()=>{keys.clear();ignoreMouseUntil=performance.now()+180;if(state?.phase==='playing'){const unlocked=!document.pointerLockElement;show('#pause',unlocked&&!chat.opened&&!fireUI.needsCursor(state,state?.players[playerId]));$('#pause-note').textContent=reconnecting?'Связь потеряна. Возвращаемся в вашу проверку…':mode==='solo'?'Одиночная проверка приостановлена.':'В кооперативе Дон продолжает искать. Вернитесь к коллегам.';if(unlocked){mapOpen=false;show('#map',false);}}});
view.renderer.domElement.addEventListener('click',()=>{if(state?.phase==='playing')lock();});
function drawMap(){const p=state?.players[playerId];if(!p)return;if(p.f===-1){$('#map-title').textContent='П / ПАРАШИ';const c=$('#map-canvas').getContext('2d');c.fillStyle='#142720';c.fillRect(0,0,420,420);c.strokeStyle='#9a8970';c.strokeRect(30,30,360,360);c.fillStyle='#e0b477';c.font='14px monospace';for(const [x,z,text]of [[18,14,'ОПТИКА'],[43,14,'ОПТИКА'],[18,32,'ОПТИКА'],[43,32,'ОПТИКА'],[30,28,'СВАРКА'],[42,39,'ДРОН']])c.fillText(text,(x-12)*9+20,(z-6)*9+30);c.fillStyle='#ffffff';c.fillRect((p.x-12)*9+30,(p.z-6)*9+30,5,5);return;}if(p.escaped&&p.f===0){$('#map-title').textContent='СЛУЖЕБНЫЙ ДВОР';drawExteriorMap($('#map-canvas'),p,state.fire);return;}$('#map-title').textContent=`ЭТАЖ 0${p.f+1}`;const c=$('#map-canvas').getContext('2d'),s=20;c.fillStyle='#142720';c.fillRect(0,0,420,420);for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){const tile=WORLD.floors[p.f][z][x];c.fillStyle=tile==='#'?'#647465':tile==='B'?'#3b4f43':tile==='D'?'#b89c5a':'#192f26';c.fillRect(x*s+1,z*s+1,s-2,s-2);}c.strokeStyle='#83927c';c.lineWidth=4;c.lineCap='square';for(const wall of WORLD.structures.filter(w=>w.f===p.f)){const dx=Math.cos(wall.rot)*wall.w/2,dz=-Math.sin(wall.rot)*wall.w/2;c.beginPath();c.moveTo((wall.x-dx)/CELL_X*s+10,(wall.z-dz)/CELL*s+10);c.lineTo((wall.x+dx)/CELL_X*s+10,(wall.z+dz)/CELL*s+10);c.stroke();}c.textAlign='center';c.font='bold 19px monospace';c.fillStyle='#c4c789';c.fillText('↑',2*s+10,10*s+16);c.fillText('↓',18*s+10,10*s+16);c.fillText(state.liftBroken?'×':'□',10*s+10,2*s+16);if(p.f===3)c.fillText('С',18*s+10,3*s+16);c.fillStyle='#edb963';c.beginPath();c.arc(p.x/CELL_X*s+10,p.z/CELL*s+10,5,0,Math.PI*2);c.fill();if(state.story.stage==='fire'){const goal=p.f===2&&state.fire.patch==='connected'?FIRE.patch:p.f===0?FIRE.exit:null;if(goal){c.fillStyle='#edba67';c.font='bold 10px monospace';c.fillText(p.f===2?'GPON':'ВЫХОД',goal.x/CELL_X*s+10,goal.z/CELL*s+4);}}const m=p.cameraMark;if(m&&m.until>state.time&&m.f===p.f){c.strokeStyle='#edb963';c.lineWidth=2;c.beginPath();c.arc(m.x/CELL_X*s+10,m.z/CELL*s+10,9,0,Math.PI*2);c.stroke();c.font='10px monospace';c.fillText('ДОН / СНИМОК',m.x/CELL_X*s+10,m.z/CELL*s-3);} }
function ui(dt){if(!state)return;const p=state.players[playerId];if(!p)return;
 if(phase!==state.phase){phase=state.phase;
  if(phase==='playing'){show('#ending',false);started=true;show('#lobby',false);show('#hud',true);show('#menu',false);if(!resumedMatch){sound.briefing();show('#radio',true);}else show('#radio',false);if(mode==='online'&&!document.pointerLockElement){show('#pause',true);$('#pause-note').textContent=resumedMatch?'Вы снова в перепроверяете. Нажмите «Вернуться на этаж».':'Все хвощеры готовы. Нажмите «Вернуться на этаж», чтобы войти.';}if(!resumedMatch)toast('Найдите десять фрагментов Талмуда и ключ Саши.');resumedMatch=false;}
  if(['won','lost'].includes(phase)){sound.stopBriefing();document.exitPointerLock();show('#hud',false);show('#pause',false);show('#map',false);show('#ending',true);$('#ending-label').textContent=phase==='won'?'ПРОТОКОЛ ЗАВЕРШЁН / ШТАТ СОХРАНЁН':'ПРОТОКОЛ ЗАВЕРШЁН / ШТАТ СПИСАН';$('#ending-title').innerHTML=phase==='won'?'МАТЕМАТИКА<br>СОШЛАСЬ.':'СОВЕЩАНИЕ<br>ОКОНЧЕНО.';$('#ending-copy').textContent=phase==='won'?'Новая Математика сняла помехи с рассудка Саши. Оптика закреплена, трансформатор отключён. Дэнис и команда выбрались из Хвощевой.':'Вы просто хотели найти десять дурацких бумажек. В следующий раз — тише.';$('#ending-stats').textContent=`ТАЛМУД ${state.count}/10 · КЛЮЧ ${state.key?'НАЙДЕН':'НЕ НАЙДЕН'} · ${Math.floor(state.time/60)}:${String(Math.floor(state.time%60)).padStart(2,'0')}`;}
 }
 if(sound.intro?.ended)show('#radio',false);
 $('#floor-n').textContent=p.f===-1||state.basement?.stage==='fall'&&p.inLift?'П':p.escaped&&p.f===0?'УЛ':String(p.f+1).padStart(2,'0');$('#floor-name').textContent=p.f===-1?'ПАРАШИ / ПОДВАЛ':p.escaped&&p.f===0?'СЛУЖЕБНЫЙ ДВОР / ХВОЩЕВАЯ':FLOOR_NAMES[p.f];$('#count').innerHTML=`${String(state.count).padStart(2,'0')} <i>/ 10</i>`;$('#key-state').textContent=state.key?'КЛЮЧ-КАРТА / ПОЛУЧЕНА':'КЛЮЧ-КАРТА НЕ НАЙДЕНА';$('#stamina').value=p.stamina;$('#stamina-value').textContent=Math.ceil(p.stamina);$('#stance').textContent=p.energyUntil>state.time?`ЭНЕРГЕТИК · ${Math.ceil(p.energyUntil-state.time)} С`:p.hidden?'ТИХИЙ РЕЖИМ · НЕ ШЕВЕЛИТЕСЬ':p.exhausted>0?'НУЖНО ОТДЫШАТЬСЯ':p.crawl?'ПОЛЗКОМ · БЕЗ ШУМА':p.sprinting?'ВАС МОЖЕТ БЫТЬ СЛЫШНО':'ТИШЕ — ЗНАЧИТ ДОЛЬШЕ';$('#battery').value=p.battery;$('#battery-value').textContent=Math.ceil(p.battery);$('#battery-state').textContent=!p.battery?'ФОНАРЬ · РАЗРЯЖЕН':p.flash?'ФОНАРЬ · РАЗРЯД':'ФОНАРЬ · ЗАРЯД';
 show('#hidden-mask',!!p.hidden);show('#downed',p.down&&state.phase==='playing');if(p.down&&state.story.stage==='fire')$('#downed p').textContent='Можно ползти: WASD. Коллега поднимет вас, удерживая E пять секунд.';show('#revive-bar',p.revive>0);$('#revive-bar progress').value=p.revive;
 const proxy=Object.assign(Object.create(Game.prototype),state);let action=null;try{action=proxy.nearby(p);}catch{}$('#interact').textContent=action?`[ E ] ${action.label}`:p.inLift?'Лифт движется…':p.transition?(p.transition.kind==='rope'?'По оптоволоконному аплинку…':'Переход…'):'';
 if(action?.type==='lift'&&!state.liftBroken)$('#interact').textContent=`[1–4] Этаж · очередь: ${state.lift.queue.map(f=>f+1).join(' → ')||'—'} · ${state.lift.moving?'В пути':state.lift.floor===p.f?'Посадка '+Math.ceil(state.lift.wait)+' с':'[E] Вызвать'}`;
 $('#team-state').textContent=Object.values(state.players).filter(q=>q.id!==playerId).map(q=>`${q.name}: ${q.connected===false?'НЕТ СВЯЗИ':q.down?'НУЖНА ПОМОЩЬ':(q.f===-1?'П':q.f+1)+' эт.'}`).join(' · ');
 for(const e of state.events){if(e.id<=lastEvent)continue;lastEvent=e.id;if(e.type==='caught'&&e.text===p.id){show('#scare',true);scareUntil=performance.now()+2400;}else if(['outside','anchor'].includes(e.type)&&e.actorId===p.id){const q=state.fire?.anchored?FIRE.block:FIRE.anchor;yaw=Math.atan2(-(q.x-p.x),-(q.z-p.z));pitch=0;}else if(e.type==='denis'&&p.f===3&&p.x>69){yaw=Math.atan2(-(STORY.denis.x-p.x),-(STORY.denis.z-p.z));pitch=0;}else if(e.text&&e.type!=='start'&&e.type!=='caught')toast(e.text);}
 const scaring=performance.now()<scareUntil;view.scareTime=scaring?(2400-scareUntil+performance.now())/1000:null;show('#scare',scaring);if(state.phase==='lost')show('#ending',!scaring);if(mapOpen)drawMap();
}
let last=performance.now();function frame(now){const elapsed=Math.min((now-last)/1000,.5),dt=Math.min(elapsed,.1);last=now;
 if(game){game.input(playerId,input());if(document.pointerLockElement||fireUI.needsCursor(state,state?.players[playerId])){accumulator+=elapsed;while(accumulator>=.025){game.tick(.025);accumulator-=.025;}}state=game.snapshot();}
 else if(socket?.readyState===WebSocket.OPEN&&state?.phase==='playing'){remoteAccumulator+=dt;if(remoteAccumulator>1/30){remoteAccumulator=0;socket.send(JSON.stringify({type:'input',input:input()}));}}
 const p=state?.players[playerId];if(p){sound.update(state,p);ui(dt);}
 storyUI.update(state,p);chat.update(state);fireUI.update(state,p);
 const renderState=mode==='online'?renderSnapshot(snapshotHistory,playerId,now):state;
 const renderP=p?{...p,yaw,pitch}:null;view.update(renderState,fireUI.viewpoint(renderState,renderP),dt,now/1000,!started);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if(!pagesOnly&&resumeSession)connect('resume');
// Explicit test bridge is opt-in and only present in local preview URLs.
if(new URLSearchParams(location.search).has('test')&&['localhost','127.0.0.1'].includes(location.hostname))window.__kh={get game(){return game},get state(){return state},get view(){return view},start:beginSolo,tick:(n)=>{for(let i=0;i<n;i++)game.tick(.025)},teleport:(p)=>Object.assign(game.players[playerId],p),get playerId(){return playerId},get sound(){return sound},get socket(){return socket}};
