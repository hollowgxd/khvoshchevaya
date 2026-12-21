import {makeLobby} from '../shared/native-lobby.js';
import assert from 'node:assert/strict';
import test from 'node:test';

for(const version of ['0.4.7.1','0.4.8','0.4.10','0.5.0','1.0.0']){
 test('eight seats, replacement, readiness and individual tickets: '+version,()=>{
  let server;
  const lobby=makeLobby({base:7777,slots:1,version,launch(_,port,tickets,start,exit,names){
   server={port,tickets,start,names};return exit;
  }});
  const send=(action,u={},data={})=>lobby.handle({action,code:u.code,token:u.token,build:version,...data});
  const owner=send('create',{},{name:'Лена',title:'Проходная',password:'пропуск'});
  const join=i=>send('join',{code:owner.code},{name:'Гость'+i,password:'пропуск'});
  const users=[owner,...Array.from({length:6},(_,i)=>join(i+2))];
  const list=()=>send('list').rooms;
  assert.equal(list()[0].count,7);
  assert.equal(list()[0].capacity,8);
  const old=join(8);
  assert.equal(old.players.length,8);
  assert.deepEqual(list(),[]);
  assert.throws(()=>join(9),/заполнена/);
  send('leave',old);
  assert.throws(()=>send('poll',old),/закрыта/);
  assert.equal(list()[0].count,7);
  users.push(join(8));
  for(const u of users.slice(0,7))send('ready',u,{ready:true});
  assert.throws(()=>send('start',owner),/готовы/);
  send('ready',users[7],{ready:true});
  assert.throws(()=>send('start',users[7]),/хозяину/);
  assert.equal(send('start',owner).phase,'starting');
  assert.equal(send('poll',users[7]).ticket,undefined);
  server.start();
  const states=users.map(u=>send('poll',u));
  assert.deepEqual(server.names,states[0].players.map(p=>p.name));
  assert.equal(new Set(server.tickets).size,8);
  for(const [i,s] of states.entries()){
   assert.equal(s.capacity,8);assert.equal(s.players.length,8);
   assert.equal(s.ticket,server.tickets[i]);assert.equal(lobby.match(s.code,s.ticket),7777);
   assert(!JSON.stringify(s).includes(server.tickets[(i+1)%8]));
  }
  assert.throws(()=>join(9),/начался/);
  lobby.shutdown();
  assert.equal(lobby.match(owner.code,server.tickets[7]),null);
 });
}
for(const version of ['0.4.7','0.3.15','invalid']){
 test('older builds retain their four-player limit: '+version,()=>{
  const lobby=makeLobby({base:7777,slots:1,version});
  const {code}=lobby.handle({build:version,action:'create',name:'А',title:'Смена'});
  const join=name=>lobby.handle({build:version,action:'join',code,name});
  for(const name of ['Б','В','Г'])join(name);
  assert.throws(()=>join('Д'),/заполнена/);
  lobby.shutdown();
 });
}
