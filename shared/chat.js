const LIMIT=50;
export function initChat(g){g.chatMessages=[];g.chatSequence=0;g.chatBudgets=new Map();}
export function roomChat(g,id,value,now=Date.now()){
 const p=g.players[id];if(!p||typeof value!=='string')return {ok:false,message:'Сообщение не отправлено.'};
 const text=value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,240);
 if(!text)return {ok:false,message:'Пустое сообщение.'};
 const budget=(g.chatBudgets.get(id)||[]).filter(t=>now-t<10000);
 if(budget.length>=6)return {ok:false,message:'Слишком часто. Подождите несколько секунд.'};
 budget.push(now);g.chatBudgets.set(id,budget);
 if(text.toLowerCase()==='/whosurdaddy'){
  p.testMode=!p.testMode;
  if(p.testMode){p.down=false;p.stamina=100;p.battery=100;p.exhausted=0;p.recheckUntil=0;p.flash=true;p.acReadyAt=0;p.cameraReadyAt=0;p.heat=0;if(g.fire&&g.story.stage==='fire')g.fire.deadline=Math.max(g.fire.deadline,g.time+60);
   if(g.phase==='lost')g.phase='playing';
   if(['collect','wiring'].includes(g.story.stage)){g.fragments.forEach(q=>q.taken=true);g.count=10;g.key=true;g.liftBroken=true;}
  }
  return {ok:true,private:true,message:p.testMode?'Тестовый режим включён: неуязвимость, полный Талмуд и ключ-карта, бесконечная выносливость и заряд. Повтор команды выключает защиту.':'Тестовый режим выключен. Собранные компоненты остаются.'};
 }
 if(text.startsWith('/'))return {ok:false,message:'Неизвестная команда.'};
 const entry={id:++g.chatSequence,playerId:id,name:p.name,text,at:now};g.chatMessages.push(entry);if(g.chatMessages.length>LIMIT)g.chatMessages.shift();return {ok:true,entry};
}
