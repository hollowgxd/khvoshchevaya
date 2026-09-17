export class RoomChat {
 constructor({send,open,close}){
  this.onSend=send;this.onOpen=open;this.onClose=close;this.opened=false;this.last='';
  this.root=document.createElement('section');this.root.id='room-chat';this.root.hidden=true;
  this.root.innerHTML='<button class="chat-toggle" type="button">ЧАТ · ENTER</button><div class="chat-panel" hidden><header>КАНАЛ СМЕНЫ <button type="button" class="chat-close" aria-label="Закрыть чат">×</button></header><ol class="chat-messages" role="log" aria-live="polite" aria-label="Сообщения комнаты"></ol><p class="chat-notice" role="status"></p><form><input aria-label="Сообщение" placeholder="Сообщение коллегам…" maxlength="240" autocomplete="off"><button type="submit">ОТПРАВИТЬ</button></form><small>Enter — отправить · Esc — закрыть</small></div>';
  document.body.append(this.root);this.panel=this.root.querySelector('.chat-panel');this.list=this.root.querySelector('ol');this.field=this.root.querySelector('input');
  this.root.querySelector('.chat-toggle').onclick=()=>this.open();this.root.querySelector('.chat-close').onclick=()=>this.close();
  this.root.querySelector('form').onsubmit=e=>{e.preventDefault();const text=this.field.value.trim();if(text){this.onSend(text);this.field.value='';}this.field.focus();};
  document.addEventListener('keydown',e=>{if(this.root.hidden)return;if(this.opened){if(e.code==='Escape'){e.preventDefault();this.close();}e.stopImmediatePropagation();return;}if(e.code==='Enter'&&!e.repeat&&!/INPUT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();e.stopImmediatePropagation();this.open();}},true);
 }
 open(){this.opened=true;this.panel.hidden=false;this.root.classList.add('expanded');this.onOpen();this.field.focus();}
 close(resume=true){this.opened=false;this.panel.hidden=true;this.root.classList.remove('expanded');this.field.blur();if(resume)this.onClose();}
 notice(text){this.root.querySelector('.chat-notice').textContent=text;}
 update(state){this.root.hidden=!state;if(!state){this.close(false);this.last='';this.list.replaceChildren();this.notice('');return;}
  const messages=state.chatMessages||[],key=messages.map(m=>m.id+':'+m.at).join('|');if(key===this.last)return;this.last=key;const nearBottom=this.list.scrollHeight-this.list.scrollTop-this.list.clientHeight<50;
  this.list.replaceChildren(...messages.map(m=>{const li=document.createElement('li'),name=document.createElement('b'),text=document.createElement('span');name.textContent=m.name+': ';text.textContent=m.text;li.append(name,text);return li;}));
  if(nearBottom)this.list.scrollTop=this.list.scrollHeight;
  if(!this.opened&&messages.length)this.root.querySelector('.chat-toggle').textContent=`ЧАТ · ${messages.at(-1).name}: ${messages.at(-1).text.slice(0,45)}`;
 }
}
