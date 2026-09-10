import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {WebSocket} from 'ws';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('resume keeps identity, clears held input, rejects wrong tokens and expires abandoned rooms',async()=>{
 const port=45000+Math.floor(Math.random()*1000),server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port),RECONNECT_MS:'1500'},stdio:['ignore','pipe','pipe']}),clients=[];
 try{
  await new Promise((r,j)=>{server.stdout.once('data',r);server.once('error',j);server.once('exit',c=>j(Error(`server exited ${c}`)));});
  const connect=async()=>{const ws=new WebSocket(`ws://127.0.0.1:${port}/socket`);ws.messages=[];ws.on('message',d=>ws.messages.push(JSON.parse(d)));await new Promise((r,j)=>{ws.once('open',r);ws.once('error',j)});clients.push(ws);return ws;};
  const send=(ws,m)=>ws.send(JSON.stringify(m));
  const wait=async(ws,predicate)=>{for(let i=0;i<100;i++){const m=ws.messages.find(predicate);if(m)return m;await delay(20);}throw Error('message timeout');};
  const a=await connect();send(a,{type:'create',name:'Returning'});const joined=await wait(a,m=>m.type==='joined');assert.equal(joined.token.length,64);
  const b=await connect();send(b,{type:'join',code:joined.room,name:'Colleague'});await wait(b,m=>m.type==='joined');send(a,{type:'ready',ready:true});send(b,{type:'ready',ready:true});await wait(a,m=>m.type==='state'&&m.state.phase==='playing');
  const auth={type:'resume',code:joined.room,id:joined.id,token:joined.token};
  const wrong=await connect();send(wrong,{...auth,token:'wrong'});assert.equal((await wait(wrong,m=>m.type==='error')).code,'RESUME_EXPIRED');
  send(a,{type:'input',input:{forward:true,yaw:0}});await delay(200);a.close();
  const disconnected=await wait(b,m=>m.type==='state'&&m.state.players[joined.id]?.connected===false);const p=disconnected.state.players[joined.id];
  assert.equal('token' in p,false);assert.equal(Object.keys(disconnected.state.players).length,2);await delay(150);
  const resumed=await connect();send(resumed,auth);const ack=await wait(resumed,m=>m.type==='joined');assert.equal(ack.id,joined.id);assert.equal(ack.resumed,true);
  const snapshot=(await wait(resumed,m=>m.type==='state')).state;assert.equal(snapshot.seed,disconnected.state.seed);assert.equal(snapshot.players[joined.id].z,p.z);assert.equal(snapshot.players[joined.id].connected,true);
  const replacement=await connect();send(replacement,auth);await wait(replacement,m=>m.type==='joined');await delay(80);assert.equal(resumed.readyState,WebSocket.CLOSED);
  send(b,{type:'leave'});await wait(replacement,m=>m.type==='state'&&Object.keys(m.state.players).length===1);
  const before=replacement.messages.filter(m=>m.type==='state').at(-1).state;replacement.close();await delay(300);
  const back=await connect();send(back,auth);const after=(await wait(back,m=>m.type==='state')).state;assert.ok(after.time-before.time<.16,'Empty room pauses during grace period');
  back.close();await delay(1700);const expired=await connect();send(expired,auth);assert.equal((await wait(expired,m=>m.type==='error')).code,'RESUME_EXPIRED');
  assert.equal((await (await fetch(`http://127.0.0.1:${port}/health`)).json()).rooms,0);
  const host=await connect();send(host,{type:'create'});const lobby=await wait(host,m=>m.type==='joined');
  const guest=await connect();send(guest,{type:'join',code:lobby.room});await wait(guest,m=>m.type==='joined');send(host,{type:'ready',ready:true});send(guest,{type:'leave'});
  await wait(host,m=>m.type==='state'&&m.state.phase==='playing');

 }finally{for(const ws of clients)ws.terminate();server.kill();}
},{timeout:15000});
