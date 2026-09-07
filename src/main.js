import './style.css';
import {View} from './scene.js';
import {Sound} from './audio.js';
import {Game} from '../shared/sim.js';
import {WORLD,FLOOR_NAMES,CELL,SIZE} from '../shared/world.js';
const $=s=>document.querySelector(s);
$('#app').innerHTML=`
<div id="viewport"></div><div class="vignette"></div><div class="grain"></div>
<section id="menu" class="screen">
 <header class="mast"><a class="brand" href="./"><span class="mark">Х</span> ХВОЩЕВАЯ <small>ОБЪЕКТ № 12</small></a><span class="mast-right"><i></i> ВНУТРЕННИЙ КОНТУР <b>1998 / ∞</b></span></header>
 <main class="landing"><div class="eyebrow"><span>СЛУЖЕБНОЕ ПРИГЛАШЕНИЕ</span><span>01 — 04 СОТРУДНИКА</span></div>
 <h1>ХВОЩЕВАЯ<span>ПЯТОГО ЭТАЖА<br>НЕ СУЩЕСТВУЕТ.</span></h1>
 <p class="premise">Дон Хвощеоне ищет вас.<br>Вы ищете <em>Математика.</em></p>
 <div class="menu-actions"><button id="solo" class="primary"><span>ВОЙТИ В ОДИНОЧКУ</span><span>↗</span></button><button id="create" class="secondary"><span>СОБРАТЬ СМЕНУ</span><small>КООПЕРАТИВ · ДО 4</small></button></div>
 <div class="join-row"><input id="nickname" maxlength="22" placeholder="Ваш позывной" aria-label="Позывной" value="Стажёр"><input id="code" maxlength="6" placeholder="КОД СМЕНЫ" aria-label="Код комнаты"><button id="join" aria-label="Присоединиться">→</button></div><p id="connection-error" role="alert"></p>
 <p class="fine">4 этажа. 10 фрагментов. Один неучтённый сотрудник.<br>Не бегите, если вас ещё не услышали.</p>
 </main>
 <aside class="incident"><span class="tiny">СЛУЖБА ВНУТРЕННЕГО КОНТРОЛЯ</span><b>НЕ ПРИХОДИТЕ<br>НА СОВЕЩАНИЕ.</b><div>СЕРВЕР 12 УЖЕ ПРИШЁЛ.</div><span class="stamp">ДОПУСК<br>НЕ ОЗНАЧАЕТ<br>БЕЗОПАСНОСТЬ</span></aside>
 <footer><span>WASD — ДВИЖЕНИЕ &nbsp; / &nbsp; SHIFT — ШУМЕТЬ &nbsp; / &nbsp; CTRL — ЖИТЬ</span><button id="help-open">ИНСТРУКТАЖ & НАСТРОЙКИ ↗</button><span>СБОРКА 0.1 / WEBGL</span></footer>
</section>
<section id="lobby" class="screen modal hidden"><div class="panel lobby-panel"><div class="eyebrow">ПЕРЕД НАЧАЛОМ СМЕНЫ</div><h2>СОБРАТЬСЯ.<br>НЕ ПОТЕРЯТЬСЯ.</h2><p>Код комнаты <strong id="room-code"></strong> <button id="copy-room" class="text-button">КОПИРОВАТЬ</button></p><p class="muted">Игра начнётся, когда каждый сотрудник подтвердит готовность.</p><div id="roster"></div><button id="ready" class="primary">Я ГОТОВ К СМЕНЕ</button><button id="leave-lobby" class="text-button">ПОКИНУТЬ КОМНАТУ</button></div></section>
<section id="hud" class="hidden">
 <div class="hud-top"><div class="floor"><b id="floor-n">01</b><span id="floor-name"></span></div><div class="objective"><span>ТАЛМУД НОВОЙ МАТЕМАТИКИ</span><strong id="count">00 <i>/ 10</i></strong><small id="key-state">КЛЮЧ НЕ НАЙДЕН</small></div></div>
 <div id="toast" role="status"></div><div id="radio" class="hidden"><span class="radio-dot"></span><div><b>САША ПАЯЛЬНИК</b><span>Входящее сообщение · внутренняя связь</span></div><button id="skip-intro">I · ПРОПУСТИТЬ</button></div>
 <div id="crosshair">+</div><div id="interact"></div><div id="revive-bar" class="hidden"><span>ВОЗВРАЩЕНИЕ В ШТАТ</span><progress max="5" value="0"></progress></div>
 <div class="hud-bottom"><div class="stamina"><div><span id="stance">ТИШЕ — ЗНАЧИТ ДОЛЬШЕ</span><span id="stamina-value">100</span></div><progress id="stamina" max="100" value="100"></progress><small>SHIFT БЕГ &nbsp; CTRL ПОЛЗТИ &nbsp; F ФОНАРЬ &nbsp; E ДЕЙСТВИЕ &nbsp; G БРОСИТЬ МЕТАЛЛ</small></div><div class="hud-notes"><span id="team-state"></span><small>M ПЛАН ЭТАЖА &nbsp; / &nbsp; ESC МЕНЮ</small></div></div>
 <div id="hidden-mask" class="hidden"></div><div id="downed" class="hidden"><h2>ВЫ ВНЕ ШТАТА.</h2><p>Ждите коллегу. Для помощи нужно удерживать E пять секунд.</p></div>
</section>
<section id="pause" class="screen modal hidden"><div class="panel"><div class="eyebrow">ПЕРЕРЫВ В РАБОТЕ</div><h2>ТИШИНА —<br>ЭТО НЕ ПАУЗА.</h2><p id="pause-note"></p><button id="resume" class="primary">ВЕРНУТЬСЯ НА ЭТАЖ ↗</button><button id="pause-settings" class="secondary">НАСТРОЙКИ / УПРАВЛЕНИЕ</button><button id="quit" class="text-button">ЗАКОНЧИТЬ СМЕНУ</button></div></section>
<section id="settings" class="screen modal hidden"><div class="panel settings-panel"><div class="eyebrow">ОБЯЗАТЕЛЬНЫЙ ИНСТРУКТАЖ</div><h2>НЕ УЧИТЕ ДОНА<br>ВАШИМ ПРИВЫЧКАМ.</h2><div class="controls"><p><b>W A S D</b> Движение · мышь — осмотреться</p><p><b>SHIFT</b> Бег: быстрее Дона, но очень громко</p><p><b>CTRL / C</b> Ползти: без шума, но медленно</p><p><b>E / Q</b> Действие / лифт вниз</p><p><b>G / F / M</b> Бросить металл / фонарь / план</p><p><b>E · 5 СЕК</b> Удерживать для помощи коллеге</p></div><p class="muted">Найдите 10 листов и ключ. Паяльная Саши — на четвёртом этаже. На 9/10 лифт умрёт. Лестница ↑ на западном конце коридора, ↓ на восточном. Не прячьтесь у Дона на глазах.</p><label>Громкость <input id="volume" type="range" min="0" max="1" step=".01" value=".55"></label><label>Яркость <input id="brightness" type="range" min=".8" max="2.5" step=".1" value="1.5"></label><label><input id="low" type="checkbox"> Экономный рендеринг</label><label><input id="reduced" type="checkbox"> Уменьшить вспышки и тряску</label><p class="muted">Резкий звук и крупный план при поимке. Уровень звука ограничен; отрегулируйте громкость перед сменой.</p><button id="settings-close" class="primary">ИНСТРУКТАЖ ПОЛУЧЕН</button></div></section>
<section id="map" class="screen modal hidden"><div class="panel"><div class="eyebrow">ПЛАН ЭВАКУАЦИИ · M ЗАКРЫТЬ</div><h2 id="map-title"></h2><canvas id="map-canvas" width="420" height="420"></canvas><p class="muted">● Вы &nbsp; ↑ Лестница вверх &nbsp; ↓ Вниз &nbsp; □ Лифт<br>Документы на плане не учитываются. Как и сотрудники.</p></div></section>
<section id="ending" class="screen modal hidden"><div class="panel"><div class="eyebrow" id="ending-label"></div><h2 id="ending-title"></h2><p id="ending-copy"></p><div id="ending-stats"></div><button id="again" class="primary">НОВАЯ СМЕНА ↗</button></div></section>
<div id="scare" class="hidden"><div class="scare-face"><div class="hat"></div><div class="eye left"></div><div class="eye right"></div><div class="mouth"></div></div><span>ОН ВАС УСЛЫШАЛ.</span></div>
`;
let view;try{view=new View($('#viewport'));}catch(error){$('#connection-error').textContent='WebGL2 недоступен. Включите аппаратное ускорение браузера.';throw error;}
const sound=new Sound();let game=null,state=null,playerId=null,socket=null,mode=null,room=null,started=false,phase=null,lastEvent=0,toastTimer,scareUntil=0,ready=false,remoteAccumulator=0,accumulator=0,mapOpen=false,settingsReturn=null;
const keys=new Set();let yaw=0,pitch=0,ignoreMouseUntil=0;const actionUntil={};const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function show(id,visible){$(id).classList.toggle('hidden',!visible);}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),6000);}
async function lock(){try{await view.renderer.domElement.requestPointerLock();}catch{toast('Нажмите на экран, чтобы включить управление мышью.');}}
function input(){const active=document.pointerLockElement&&!mapOpen&&!$('#settings').classList.contains('open');return {yaw,pitch,forward:!!active&&keys.has('KeyW'),back:!!active&&keys.has('KeyS'),left:!!active&&keys.has('KeyA'),right:!!active&&keys.has('KeyD'),sprint:!!active&&(keys.has('ShiftLeft')||keys.has('ShiftRight')),crawl:!!active&&(keys.has('ControlLeft')||keys.has('ControlRight')||keys.has('KeyC')),interact:!!active&&(keys.has('KeyE')||keys.has('KeyQ')||performance.now()<(actionUntil.interact||0)),lower:keys.has('KeyQ'),flash:!!active&&(keys.has('KeyF')||performance.now()<(actionUntil.flash||0)),throw:!!active&&(keys.has('KeyG')||performance.now()<(actionUntil.throw||0))};}
async function beginSolo(){await sound.start();mode='solo';game=new Game();playerId='local';game.addPlayer(playerId,$('#nickname').value);game.ready(playerId);state=game.snapshot();show('#menu',false);await lock();}
async function connect(type){await sound.start();$('#connection-error').textContent='';if(socket)socket.close();mode='online';const target=new URL('socket',location.href);target.protocol=location.protocol==='https:'?'wss:':'ws:';socket=new WebSocket(target);
 socket.onopen=()=>socket.send(JSON.stringify({type,name:$('#nickname').value,code:$('#code').value.trim()}));
 socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==='error'){$('#connection-error').textContent=m.message;toast(m.message);return;}if(m.type==='joined'){playerId=m.id;room=m.room;$('#room-code').textContent=room;show('#menu',false);show('#lobby',true);}if(m.type==='state'){state=m.state;if(state.phase==='lobby'){$('#roster').innerHTML=Object.values(state.players).map((p,i)=>`<div class="roster-row"><span>0${i+1} &nbsp; ${esc(p.name)} ${p.id===playerId?'<small>ВЫ</small>':''}</span><b class="${p.ready?'is-ready':''}">${p.ready?'ГОТОВ':'ОЖИДАНИЕ'}</b></div>`).join('');}}};
 socket.onerror=()=>{$('#connection-error').textContent='Сетевой сервер недоступен. Одиночная игра работает без него.';};
 socket.onclose=()=>{if(mode==='online'&&state?.phase==='playing'){show('#pause',true);$('#pause-note').textContent='Соединение потеряно. Эта смена больше не синхронизируется.';show('#resume',false);}else if(!state)$('#connection-error').textContent='Не удалось подключиться к серверу кооператива.';};
}
$('#solo').onclick=beginSolo;$('#create').onclick=()=>connect('create');$('#join').onclick=()=>connect('join');
$('#ready').onclick=async()=>{await sound.start();ready=!ready;socket?.send(JSON.stringify({type:'ready',ready}));$('#ready').textContent=ready?'ГОТОВ. ОТМЕНИТЬ?':'Я ГОТОВ К СМЕНЕ';};
$('#copy-room').onclick=()=>navigator.clipboard?.writeText(room).then(()=>toast('Код комнаты скопирован.')).catch(()=>toast('Код комнаты: '+room));
for(const id of ['#quit','#leave-lobby','#again'])$(id).onclick=()=>location.reload();
$('#resume').onclick=async()=>{await sound.start();await lock();};
function settings(from){settingsReturn=from;show('#settings',true);show(from,false);$('#settings').classList.add('open');}
$('#help-open').onclick=()=>settings('#menu');$('#pause-settings').onclick=()=>settings('#pause');$('#settings-close').onclick=()=>{show('#settings',false);$('#settings').classList.remove('open');show(settingsReturn||'#menu',true);};
$('#volume').oninput=e=>{sound.setVolume(+e.target.value);localStorage.setItem('kh-volume',e.target.value);};$('#brightness').oninput=e=>view.renderer.toneMappingExposure=+e.target.value;$('#low').onchange=e=>view.setQuality(e.target.checked);$('#reduced').onchange=e=>{view.reducedFlash=e.target.checked;document.body.classList.toggle('reduced',e.target.checked);};
const saved=localStorage.getItem('kh-volume');if(saved!==null){$('#volume').value=saved;sound.setVolume(+saved);}
$('#skip-intro').onclick=()=>{sound.stopBriefing();show('#radio',false);};
document.addEventListener('mousemove',e=>{if(document.pointerLockElement&&performance.now()>ignoreMouseUntil&&Math.abs(e.movementX)<250&&Math.abs(e.movementY)<250){yaw-=e.movementX*.002;pitch=Math.max(-1.35,Math.min(1.35,pitch-e.movementY*.002));}});
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(['KeyW','KeyA','KeyS','KeyD','ControlLeft','Space','Tab'].includes(e.code))e.preventDefault();keys.add(e.code);if(!e.repeat){const action={KeyE:'interact',KeyQ:'interact',KeyF:'flash',KeyG:'throw'}[e.code];if(action)actionUntil[action]=performance.now()+250;}if(e.code==='KeyM'&&!e.repeat&&state?.phase==='playing'){mapOpen=!mapOpen;show('#map',mapOpen);drawMap();}if(e.code==='KeyI'&&sound.intro){sound.stopBriefing();show('#radio',false);}});
document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
document.addEventListener('pointerlockchange',()=>{keys.clear();ignoreMouseUntil=performance.now()+180;if(state?.phase==='playing'){const unlocked=!document.pointerLockElement;show('#pause',unlocked);$('#pause-note').textContent=mode==='solo'?'Одиночная смена приостановлена.':'В кооперативе Дон продолжает искать. Вернитесь к коллегам.';if(unlocked){mapOpen=false;show('#map',false);}}});
view.renderer.domElement.addEventListener('click',()=>{if(state?.phase==='playing')lock();});
function drawMap(){const p=state?.players[playerId];if(!p)return;$('#map-title').textContent=`ЭТАЖ 0${p.f+1}`;const c=$('#map-canvas').getContext('2d'),s=20;c.fillStyle='#142720';c.fillRect(0,0,420,420);for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){const tile=WORLD.floors[p.f][z][x];c.fillStyle=tile==='#'?'#647465':tile==='B'?'#3b4f43':tile==='D'?'#b89c5a':'#192f26';c.fillRect(x*s+1,z*s+1,s-2,s-2);}c.textAlign='center';c.font='bold 19px monospace';c.fillStyle='#c4c789';c.fillText('↑',2*s+10,10*s+16);c.fillText('↓',18*s+10,10*s+16);c.fillText(state.liftBroken?'×':'□',10*s+10,10*s+16);if(p.f===3)c.fillText('С',18*s+10,3*s+16);c.fillStyle='#edb963';c.beginPath();c.arc(p.x/CELL*s+10,p.z/CELL*s+10,5,0,Math.PI*2);c.fill();}
function ui(dt){if(!state)return;const p=state.players[playerId];if(!p)return;
 if(phase!==state.phase){phase=state.phase;
  if(phase==='playing'){started=true;show('#lobby',false);show('#hud',true);show('#menu',false);sound.briefing();show('#radio',true);if(mode==='online'&&!document.pointerLockElement){show('#pause',true);$('#pause-note').textContent='Вся смена готова. Нажмите «Вернуться на этаж», чтобы войти.';}toast('Найдите десять фрагментов Талмуда и ключ Саши.');}
  if(['won','lost'].includes(phase)){sound.stopBriefing();document.exitPointerLock();show('#hud',false);show('#pause',false);show('#map',false);show('#ending',true);$('#ending-label').textContent=phase==='won'?'ПРОТОКОЛ ЗАВЕРШЁН / ШТАТ СОХРАНЁН':'ПРОТОКОЛ ЗАВЕРШЁН / ШТАТ СПИСАН';$('#ending-title').innerHTML=phase==='won'?'МАТЕМАТИКА<br>СОШЛАСЬ.':'СОВЕЩАНИЕ<br>ОКОНЧЕНО.';$('#ending-copy').textContent=phase==='won'?'Саша щёлкнул паяльником. Сервер 12 впервые ничего не ответил. Вы вышли из Хвощевой. Почти все ваши тени — тоже.':'Вы просто хотели найти десять дурацких бумажек. В следующий раз — тише.';$('#ending-stats').textContent=`ТАЛМУД ${state.count}/10 · КЛЮЧ ${state.key?'НАЙДЕН':'НЕ НАЙДЕН'} · ${Math.floor(state.time/60)}:${String(Math.floor(state.time%60)).padStart(2,'0')}`;}
 }
 if(sound.intro?.ended)show('#radio',false);
 $('#floor-n').textContent=String(p.f+1).padStart(2,'0');$('#floor-name').textContent=FLOOR_NAMES[p.f];$('#count').innerHTML=`${String(state.count).padStart(2,'0')} <i>/ 10</i>`;$('#key-state').textContent=state.key?'КЛЮЧ САШИ / ПОЛУЧЕН':'КЛЮЧ НЕ НАЙДЕН';$('#stamina').value=p.stamina;$('#stamina-value').textContent=Math.ceil(p.stamina);$('#stance').textContent=p.hidden?'ТИХИЙ РЕЖИМ · НЕ ШЕВЕЛИТЕСЬ':p.exhausted>0?'НУЖНО ОТДЫШАТЬСЯ':p.crawl?'ПОЛЗКОМ · БЕЗ ШУМА':p.sprinting?'ВАС МОЖЕТ БЫТЬ СЛЫШНО':'ТИШЕ — ЗНАЧИТ ДОЛЬШЕ';
 show('#hidden-mask',!!p.hidden);show('#downed',p.down&&state.phase==='playing');show('#revive-bar',p.revive>0);$('#revive-bar progress').value=p.revive;
 const proxy=Object.assign(Object.create(Game.prototype),state);let action=null;try{action=proxy.nearby(p);}catch{}$('#interact').textContent=action?`[ E ] ${action.label}`:p.transition?(p.transition.kind==='lift'?'Лифт движется…':'По аварийной лестнице…'):'';
 $('#team-state').textContent=Object.values(state.players).filter(q=>q.id!==playerId).map(q=>`${q.name}: ${q.down?'НУЖНА ПОМОЩЬ':q.f+1+' эт.'}`).join(' · ');
 for(const e of state.events){if(e.id<=lastEvent)continue;lastEvent=e.id;if(e.type==='caught'&&e.text===p.id){show('#scare',true);scareUntil=performance.now()+850;}else if(e.text&&e.type!=='start'&&e.type!=='caught')toast(e.text);}
 if(performance.now()>scareUntil)show('#scare',false);if(mapOpen)drawMap();
}
let last=performance.now();function frame(now){const elapsed=Math.min((now-last)/1000,.5),dt=Math.min(elapsed,.1);last=now;
 if(game){game.input(playerId,input());if(document.pointerLockElement){accumulator+=elapsed;while(accumulator>=.025){game.tick(.025);accumulator-=.025;}}state=game.snapshot();}
 else if(socket?.readyState===WebSocket.OPEN&&state?.phase==='playing'){remoteAccumulator+=dt;if(remoteAccumulator>1/30){remoteAccumulator=0;socket.send(JSON.stringify({type:'input',input:input()}));}}
 const p=state?.players[playerId];if(p){sound.update(state,p);ui(dt);}
 const renderP=p?{...p,yaw,pitch}:null;view.update(state,renderP,dt,now/1000,!started);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Explicit test bridge is opt-in and only present in local preview URLs.
if(new URLSearchParams(location.search).has('test')&&['localhost','127.0.0.1'].includes(location.hostname))window.__kh={get game(){return game},get state(){return state},get view(){return view},start:beginSolo,tick:(n)=>{for(let i=0;i<n;i++)game.tick(.025)},teleport:(p)=>Object.assign(game.players[playerId],p),get playerId(){return playerId},get sound(){return sound}};
