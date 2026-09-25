import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {WebSocket} from 'ws';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('four browser-compatible clients share lobby, inputs, match state and disconnection',async()=>{
 const port=43000+Math.floor(Math.random()*1500),child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});const clients=[];
 try{
  await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',code=>reject(Error('Server exit '+code)));});
  const connect=async()=>{const ws=new WebSocket(`ws://127.0.0.1:${port}/socket`);ws.messages=[];ws.on('message',b=>ws.messages.push(JSON.parse(b)));await new Promise((r,j)=>{ws.once('open',r);ws.once('error',j)});clients.push(ws);return ws;};
  const wait=async(ws,fn)=>{for(let i=0;i<100;i++){const m=ws.messages.find(fn);if(m)return m;await delay(30);}throw Error('Timed out waiting for server event');};
  const a=await connect();a.send(JSON.stringify({type:'create',name:'One'}));const join=await wait(a,m=>m.type==='joined');
  for(let i=1;i<4;i++){const ws=await connect();ws.send(JSON.stringify({type:'join',name:'Peer'+i,code:join.room}));await wait(ws,m=>m.type==='joined');}
  for(let i=0;i<3;i++)clients[i].send(JSON.stringify({type:'ready',ready:true}));await delay(100);assert.ok(!a.messages.some(m=>m.type==='state'&&m.state.phase==='playing'));
  clients[3].send(JSON.stringify({type:'ready',ready:true}));for(const c of clients){const s=await wait(c,m=>m.type==='state'&&m.state.phase==='playing');assert.equal(Object.keys(s.state.players).length,4);assert.equal(s.state.fragments.length,10);}
  assert.equal(a.messages.filter(m=>m.type==='state').at(-1).state.basement.boss.hp,1000);
  a.send(JSON.stringify({type:'input',input:{roll:true,yaw:0}}));
  for(const c of clients)await wait(c,m=>m.type==='state'&&m.state.players[join.id]?.roll?.until>m.state.time);
  a.send(JSON.stringify({type:'input',input:{forward:true,yaw:0,pitch:0}}));await delay(2200);const latest=a.messages.filter(m=>m.type==='state').at(-1);assert.ok(latest.state.players[join.id].z<7.1);a.send(JSON.stringify({type:'input',input:{floor:2}}));await wait(a,m=>m.type==='state'&&m.state.lift.queue.includes(2));
  const late=await connect();late.send(JSON.stringify({type:'join',name:'Fifth',code:join.room}));assert.equal((await wait(late,m=>m.type==='error')).type,'error');
  clients[3].close();await wait(a,m=>m.type==='state'&&m.state.phase==='playing'&&Object.keys(m.state.players).length===4&&Object.values(m.state.players).some(p=>p.connected===false));
 }finally{for(const ws of clients)ws.close();child.kill();}
},{timeout:15000});
