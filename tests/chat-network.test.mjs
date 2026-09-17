import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {WebSocket} from 'ws';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('WebSocket chat is room-scoped, server-authored and restored on resume; command is private',async()=>{
 const port=45000+Math.floor(Math.random()*1000),server=spawn(process.execPath,['server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:String(port)},stdio:['ignore','pipe','pipe']}),clients=[];
 try{
  await new Promise((r,j)=>{server.stdout.once('data',r);server.once('error',j);server.once('exit',()=>j(Error('server exited')));});
  const connect=async()=>{const ws=new WebSocket(`ws://127.0.0.1:${port}/socket`);ws.messages=[];ws.on('message',b=>ws.messages.push(JSON.parse(b)));clients.push(ws);await new Promise((r,j)=>{ws.once('open',r);ws.once('error',j)});return ws;};
  const send=(w,data)=>w.send(JSON.stringify(data));const wait=async(w,fn)=>{for(let i=0;i<100;i++){const m=w.messages.find(fn);if(m)return m;await delay(20);}throw Error('message timeout');};
  const a=await connect();send(a,{type:'create',name:'Хозяин'});const joined=await wait(a,m=>m.type==='joined');const b=await connect();send(b,{type:'join',code:joined.room,name:'Коллега'});await wait(b,m=>m.type==='joined');const outsider=await connect();send(outsider,{type:'create',name:'Другой'});await wait(outsider,m=>m.type==='joined');
  send(a,{type:'chat',text:'Тест связи',name:'Подмена'});const shared=await wait(b,m=>m.state?.chatMessages?.length);assert.equal(shared.state.chatMessages[0].name,'Хозяин');await delay(80);assert.ok(!outsider.messages.some(m=>m.state?.chatMessages?.length));
  send(a,{type:'chat',text:'/whosurdaddy'});await wait(a,m=>m.type==='chatAck'&&m.message.includes('включён'));const protectedState=await wait(b,m=>m.state?.players[joined.id]?.testMode);assert.equal(protectedState.state.chatMessages.length,1);assert.ok(!b.messages.some(m=>m.type==='chatAck'));
  a.close();const resumed=await connect();send(resumed,{type:'resume',code:joined.room,id:joined.id,token:joined.token});const s=await wait(resumed,m=>m.state?.chatMessages?.length);assert.equal(s.state.chatMessages[0].text,'Тест связи');assert.equal(s.state.players[joined.id].testMode,true);
 }finally{for(const c of clients)c.close();server.kill();}
},{timeout:10000});
