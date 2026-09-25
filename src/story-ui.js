import {STORY,cutsceneLine,inDenis} from '../shared/story.js';

export class StoryUI{
 constructor(sound){
  this.sound=sound;this.lastLine='';this.stage='';
  this.hud=document.createElement('section');this.hud.id='story-hud';this.hud.hidden=true;
  this.hud.innerHTML='<b id="story-objective"></b><p id="story-hint"></p><div id="story-abilities"></div><div id="story-wires"></div>';document.body.append(this.hud);
  this.cinema=document.createElement('section');this.cinema.id='story-cinema';this.cinema.hidden=true;this.cinema.innerHTML='<div class="cinema-top">ХВОЩЕВАЯ / ОБНОВЛЕНИЕ МАТЕМАТИКИ</div><div class="cinema-caption"><b></b><p></p></div>';document.body.append(this.cinema);
  this.dialog=document.createElement('section');this.dialog.id='denis-brief';this.dialog.hidden=true;this.dialog.innerHTML='<b>ДЭНИС / КАМЕРЫ И КОНДИЦИОНЕРЫ</b><p>Актуальная Математика есть, но она на флешке Дона. Я послежу за камерами — у меня есть доступ к кондиционерам.</p><p>V — оглушить противников холодом в радиусе 5 м на 30 секунд. Перезарядка 3 минуты.<br>B — подсветить точку, где Дон находится сейчас. Отметка не движется, перезарядка 2 минуты.<br>Оглушите Дона, подойдите и нажмите E. Принесите флешку мне.</p>';document.body.append(this.dialog);
 }
 speak(){}
 update(s,p){
  const story=s?.story,stage=story?.stage,cin=stage==='cinematic';document.body.classList.toggle('in-cinematic',cin);this.hud.hidden=!p||s.phase!=='playing'||cin;this.cinema.hidden=!cin;this.dialog.hidden=!(stage==='hunt'&&p&&inDenis(p)&&s.phase==='playing');
  if(!p){this.lastLine='';return;}
  if(cin){const line=cutsceneLine(s.time-story.startedAt,s.basement?.ally),key=story.startedAt+':'+line[0];this.cinema.querySelector('b').textContent=line[1];this.cinema.querySelector('p').textContent=line[2];if(this.lastLine!==key){this.lastLine=key;this.speak(line[2]);if(line[0]===36){this.sound.tone(850,.5,.15);this.sound.tone(1100,.5,.13,null,false,{delay:.6});}}}
  if(this.stage!==stage){if(stage==='cinematic'){this.sound.stopBriefing();document.querySelector('#radio').classList.add('hidden');}if(stage==='hunt')this.speak('Дэнис на связи. Актуальная Математика на флешке Дона. Я послежу за камерами. Оглушите Дона кондиционером, стащите флешку и несите ко мне.');if(stage==='complete')this.speak('Актуальная Математика у нас. Продолжение следует.');this.stage=stage;}
  const left=t=>Math.max(0,Math.ceil((t||0)-s.time));
  const objective=stage==='hunt'?(story.flash.status==='carried'?'ФЛЕШКА ДОБЫТА → ДЭНИС':story.flash.status==='dropped'?'ПОДНИМИТЕ ПОТЕРЯННУЮ ФЛЕШКУ':'ОГЛУШИТЕ ДОНА → ЗАБЕРИТЕ ФЛЕШКУ'):stage==='escape'?'ОКНО → ОПТОВОЛОКОННЫЙ АПЛИНК → ДЭНИС':s.count===10?'ПАЯЛЬНАЯ → ПРОВОДКА → КЛЮЧ-КАРТА':'НАЙДИТЕ КОМПОНЕНТЫ ТАЛМУДА';
  document.querySelector('#story-objective').textContent=s.basement?.stage==='fall'&&p.inLift?'АВАРИЯ · ЭТАЖ П':p.f===-1?({search:`ОПТИКА ${s.basement.pieces.filter(q=>q.taken).length}/4 → СВАРКА ${s.basement.spliced}/4`,route:'ПУЛЬТ ДРОНА · МАРШРУТ 1 → 2 → 3',drone:'ДРОН ПРОКЛАДЫВАЕТ ТРОС',ready:'ТРОС ЗАКРЕПЛЁН → ОКНО → ПЕРВЫЙ ЭТАЖ',complete:'ОКНО → ПЕРВЫЙ ЭТАЖ'})[s.basement.stage]:objective;
  const mark=p.cameraMark,markText=mark&&mark.until>s.time?`КАМЕРА: этаж ${mark.f+1}, X ${mark.x.toFixed(1)} / Z ${mark.z.toFixed(1)} · снимок ${Math.floor(s.time-mark.at)} с назад (M — план)` :'';
  document.querySelector('#story-hint').textContent=p.transition?.kind==='rope'?`ПЕРЕХОД ПО АПЛИНКУ · ${Math.ceil(p.transition.duration-p.transition.t)} с`:p.recheckUntil>s.time?'САША: ПЕРЕПРОВЕРИТЬ!':markText|| (stage==='hunt'&&story.flash.carrier?`Носитель: ${s.players[story.flash.carrier]?.name||'коллега'}`:stage==='escape'?'E у окна паяльной. Все подключённые коллеги должны перебраться.':'');
  document.querySelector('#story-abilities').textContent=s.basement?.ally&&stage!=='hunt'&&p.f!==-1?`САША / СОЮЗНИК · ХОЛОД ${left(s.basement.acReadyAt)?left(s.basement.acReadyAt)+' С':'ГОТОВ'} · ${s.basement.canRevive?'ПОДНИМАЕТ УПАВШИХ':'ВОСКРЕШЕНИЕ: ПОБЕДИТЕ ОЛЭГА'}`:(stage==='hunt'||p.f===-1)?`[V] КОНДИЦИОНЕР ${left(p.acReadyAt)?left(p.acReadyAt)+' с':'ГОТОВ'}  ·  ${p.f===-1?'ПРОБЕЛ: ПЕРЕКАТ · E: ПОМОЧЬ / ОПТИКА':'[B] КАМЕРА '+(left(p.cameraReadyAt)?left(p.cameraReadyAt)+' с':'ГОТОВА')}`:'';
  const wiring=['collect','wiring'].includes(stage)&&p.f===3&&Math.hypot(p.x-STORY.panel.x,p.z-STORY.panel.z)<2.5;
  document.querySelector('#story-wires').textContent=wiring?(s.count<10?'Для сборки нужны все 10 компонентов':`ЩИТОК: ${STORY.wires.map((w,i)=>`${story.wires.length>i?'✓':'['+(i+1)+']'} ${w}`).join(' → ')}${story.wires.length===4?' · E: ключ-карта':''}`):'';
 }
}
