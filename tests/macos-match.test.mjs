import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {makeLobby,seatAccess} from '../shared/native-lobby.js';

// Use the real .slotN exchange from the game, without opening any sockets.
function fixture(t,hardcore=false){
 const dir=mkdtempSync(join(tmpdir(),'khvosh-match-'));
 const marker=join(dir,'ready');
 const set=(n,value)=>writeFileSync(marker+'.slot'+n,value);
 const read=n=>readFileSync(marker+'.slot'+n,'utf8');
 let now=0;
 const server={};
 const version='0.4.19';
 const lobby=makeLobby({base:7777,slots:1,version,clock:()=>now,
  launch(_,port,tickets,ready,exit,names,mode){
   Object.assign(server,{port,tickets,ready,names,mode});
   return exit;
  }});
 t.after(()=>{lobby.shutdown();rmSync(dir,{recursive:true,force:true});});
 const send=(action,u={},data={})=>lobby.handle({action,code:u.code,token:u.token,build:version,...data});
 const host=send('create',{},{name:'Ведущий',title:'Ночь',hardcore});
 const guest=send('join',host,{name:'Коллега',hardcore:!hardcore});
 const start=(...others)=>{
  for(const p of [host,guest,...others])send('ready',p,{ready:true});
  const pending=send('start',host,{hardcore:!hardcore});
  assert.equal(pending.phase,'starting');
  assert.equal(pending.ticket,undefined);
  assert.equal(server.mode,hardcore);
 };
 const ready=(count=server.tickets.length)=>{
  for(let n=1;n<=count;n++)set(n,'waiting');
  server.ready(seatAccess(marker));
 };
 return {lobby,host,guest,send,server,start,ready,set,read,advance:ms=>{now+=ms;}};
}

for(const role of ['host','guest']){
 test(role+' can reclaim only their own slot after the dedicated server releases it',t=>{
  const f=fixture(t,role==='host');
  const {host,guest,send,read,set,server,lobby}=f;
  const member=f[role],slot=role==='host'?1:2;
  const peer=role==='host'?guest:host;
  assert.throws(()=>send('resume',member),{status:409});
  f.start();f.ready();
  const first=send('poll',member);
  assert.equal(first.rejoin,true);
  assert.equal(first.slot,slot);
  assert.equal(first.ticket,server.tickets[slot-1]);
  assert.equal(first.hardcore,role==='host');
  assert.equal(send('resume',member).ticket,first.ticket);
  assert.equal(lobby.match(host.code,first.ticket),server.port);
  set(slot,'active');set(3-slot,'active');
  assert.throws(()=>send('resume',member),/активно/);
  set(slot,'away');
  assert.throws(()=>send('resume',member,{token:first.ticket}),{status:410});
  assert.throws(()=>send('resume',peer,{slot}),/активно/);
  assert.equal(read(slot),'away');
  const again=send('resume',member,{slot:3-slot});
  assert.equal(again.slot,slot);
  assert.match(again.ticket,/^[a-f0-9]{48}$/);
  assert.notEqual(again.ticket,first.ticket);
  assert.equal(read(slot),again.ticket);
  assert.equal(read(3-slot),'active');
  assert.equal(send('resume',member).ticket,again.ticket);
  assert.equal(lobby.match(host.code,first.ticket),null);
  assert.equal(lobby.match(host.code,again.ticket),server.port);
  assert(!JSON.stringify(send('poll',peer)).includes(again.ticket));
  set(slot,'active');
  assert.throws(()=>send('resume',member),/активно/);
  set(slot,'away');
  const last=send('resume',member);
  assert.notEqual(last.ticket,again.ticket);
  send('leave',member);
  assert.equal(read(slot),'closed');
  assert.equal(lobby.match(host.code,last.ticket),null);
  assert.throws(()=>send('resume',member),{status:410});
  assert.equal(send('poll',peer).slot,3-slot);
 });
}

test('slots stay in launch order when a player leaves during startup',t=>{
 const {host,guest,send,read,server,start,ready}=fixture(t,true);
 const third=send('join',host,{name:'Третий'});
 start(third);
 assert.deepEqual(server.names,['Ведущий','Коллега','Третий']);
 send('leave',guest);
 ready();
 assert.equal(read(2),'closed');
 assert.equal(send('poll',third).slot,3);
 assert.equal(send('poll',third).ticket,server.tickets[2]);
 const entry=send('list',{},{includeActive:true}).rooms[0];
 assert.deepEqual(entry,{title:'Ночь',code:host.code,capacity:8,count:2,locked:false,phase:'playing',hardcore:true});
 assert.deepEqual(send('list').rooms,[]);
 assert.throws(()=>send('join',host,{name:'Другой'}),{status:409});
});

test('polls and duplicate resumes do not extend the three-minute return window',t=>{
 const {guest,host,start,ready,send,set,read,advance,lobby}=fixture(t);
 start();ready();
 set(1,'active');set(2,'away');
 const held=send('resume',guest);
 advance(179999);
 send('poll',host);
 assert.equal(send('resume',guest).ticket,held.ticket);
 advance(1);
 assert.throws(()=>send('resume',guest),{status:410});
 assert.equal(read(2),'closed');
 assert.equal(lobby.match(host.code,held.ticket),null);
 assert.equal(send('poll',host).players.length,1);
});

for(const active of [false,true]){
 test('TLS relay at the return deadline '+(active?'keeps an admitted player':'rejects an unused ticket'),t=>{
  const {host,guest,start,ready,set,send,advance,lobby,server}=fixture(t);
  start();ready();
  set(1,'active');set(2,'away');
  advance(179000);
  const {ticket}=send('resume',guest);
  assert.equal(lobby.match(host.code,ticket),server.port);
  if(active)set(2,'active');
  // The relay can run before the next launcher poll or lobby sweep.
  advance(1000);
  assert.equal(lobby.match(host.code,ticket),active?server.port:null);
  lobby.sweep();
  assert.equal(lobby.match(host.code,ticket),active?server.port:null);
 });
}

test('poll revokes an away ticket without admitting anyone or trusting an unknown marker',t=>{
 const {host,guest,start,ready,set,read,send,lobby}=fixture(t);
 start();ready();
 const first=send('poll',guest);
 set(2,'away');
 assert.equal(send('poll',guest).ticket,undefined);
 assert.equal(lobby.match(host.code,first.ticket),null);
 assert.equal(read(2),'away');
 assert.throws(()=>send('resume',guest,{build:'old'}),{status:412});
 assert.equal(read(2),'away');
 set(2,'unrecognized');
 assert.throws(()=>send('resume',guest),{status:503});
 assert.equal(read(2),'unrecognized');
});

test('a successful return clears the old deadline and a lost launcher can reopen',t=>{
 const {guest,start,ready,set,send,advance}=fixture(t);
 start();ready();
 set(2,'away');
 advance(60000);
 const again=send('resume',guest);
 set(2,'active');
 // First heartbeat after admission arrives just after the previous deadline.
 advance(121000);
 assert.equal(send('poll',guest).slot,2);
 set(2,'away');
 assert.notEqual(send('resume',guest).ticket,again.ticket);
});

test('old and incomplete servers still give out slots without promising rejoin',t=>{
 for(const count of [undefined,0,1]){
  const {host,guest,send,start,ready,server,advance}=fixture(t);
  start();
  if(count===undefined)server.ready();else ready(count);
  const state=send('poll',guest);
  assert.equal(state.slot,2);
  assert.equal(state.ticket,server.tickets[1]);
  assert.equal(state.rejoin,false);
  assert.throws(()=>send('resume',guest),{status:409});
  advance(45001);
  assert.throws(()=>send('poll',host),{status:410});
 }
});
