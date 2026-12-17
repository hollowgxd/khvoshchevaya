import test from 'node:test';
import assert from 'node:assert/strict';
import {makeLobby} from '../shared/native-lobby.js';
test('match address requires a current ticket from this playing room',()=>{
 let ready,now=1;
 const l=makeLobby({base:7777,slots:1,version:'v',clock:()=>now,launch:(_b,_p,_t,go)=>{ready=go;return ()=>{}}});
 const h=(action,u={})=>l.handle({...u,action,build:'v'});
 const room=h('create',{name:'Дон'});
 assert.equal(l.match(room.code,undefined),null);
 h('ready',{...room,ready:true});h('start',room);ready();
 const {code,ticket}=h('poll',room);
 assert.equal(l.match(code,room.token),null);
 assert.equal(l.match('000000000',ticket),null);
 assert.equal(l.match(code,ticket),7777);
 h('leave',room);assert.equal(l.match(code,ticket),null);
});
