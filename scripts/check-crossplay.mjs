import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const root=await mkdtemp(join(tmpdir(),'coop-'));
const sha=x=>createHash('sha256').update(x).digest('hex');
const build={},bin=join(root,'fake.sh'),port=process.env.TEST_PORT||'28743';
let child;
try{
 await writeFile(bin,'#!/bin/sh\ntest "$KHVOSH_NAMES" = "Дежурный Костик,Windows" || exit 1\ntouch "$KHVOSH_READY"\nexec sleep 15\n',{mode:0o700});
 for(const platform of ['linux','win64']){
  const dir=join(root,platform);
  await mkdir(join(dir,'objects'),{recursive:true});
  await writeFile(join(dir,'KhvoshLauncher-'+platform+'.zip'),platform);
  await writeFile(join(dir,'objects',sha(platform)),platform);
  const files=platform==='linux'?['Khvosh.sh','Khvosh/Binaries/Linux/Khvosh-Linux-Shipping']:['Khvosh.exe'];
  const manifest=JSON.stringify({Server:'game.example.org:7777',Version:'0.3.0',Files:files.map(Path=>({Path,Size:platform.length,Hash:sha(platform)}))});
  await writeFile(join(dir,'current.json'),manifest);
  build[platform]=sha(manifest);
 }
 child=spawn(process.execPath,['launcher-server.mjs'],{env:{...process.env,PORT:port,HOST:'127.0.0.1',KHVOSH_RELEASE_ROOT:root,KHVOSH_VERSION:'0.3.0',KHVOSH_SERVER_BIN:bin},stdio:['ignore','pipe','inherit']});
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('startup failed')})]);
 const url='http://127.0.0.1:'+port+'/native/';
 for(const p of ['linux','win64']){
  const get=(path,headers={})=>fetch(url+p+'/'+path,{headers});
  assert.deepEqual(await(await get('status.json')).json(),{available:true,version:'0.3.0'});
  assert.equal(await(await get('KhvoshLauncher-'+p+'.zip')).text(),p);
  assert.equal(sha(await(await get('current.json')).text()),build[p]);
  const chunk=await get('objects/'+sha(p),{Range:'bytes=2-'});
  assert.equal(chunk.status,206);assert.equal(await chunk.text(),p.slice(2));
 }
 async function send(p,action,params={},status=200){
  const res=await fetch(url+p+'/lobby',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,build:build[p],...params})});
  assert.equal(res.status,status);return res.json();
 }
 await send('linux','create',{name:'old',build:'stale'},412);
 await send('linux','create',{name:'mixed',build:build.win64},412);
 const a=await send('linux','create',{name:'Дежурный Костик'});
 const b=await send('win64','join',{name:'Windows',code:a.code});
 const who=u=>({code:a.code,token:u.token});
 await send('linux','ready',{...who(a),ready:true});
 await send('win64','ready',{...who(b),ready:true});
 await send('linux','start',who(a));
 for(let i=0;i<30;i++){await delay(100);if((await send('linux','poll',who(a))).phase==='playing')break}
 const x=await send('linux','poll',who(a)),y=await send('win64','poll',who(b));
 assert.equal(x.port,7777);assert.equal(x.port,y.port);assert.notEqual(x.ticket,y.ticket);
 await send('linux','leave',who(a));await send('win64','leave',who(b));
 console.log('PASS crossplay feed, ranges, stale and wrong platform, shared room, distinct tickets');
}finally{child?.kill();await rm(root,{recursive:true,force:true})}
