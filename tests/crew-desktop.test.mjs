import {nativeFeed} from '../shared/native-feed.js';
import assert from 'node:assert/strict';
import test from 'node:test';

test('launch both eight-seat installers from a promoted feed with a cold or throttled API',async t=>{
 const old={KHVOSH_PUBLIC:process.env.KHVOSH_PUBLIC,KHVOSH_VERSION:process.env.KHVOSH_VERSION};
 t.after(()=>{for(const [k,v] of Object.entries(old))if(v===undefined)delete process.env[k];else process.env[k]=v;});
 process.env.KHVOSH_PUBLIC='linux,win64';process.env.KHVOSH_VERSION='0.4.8';
 t.mock.method(globalThis,'fetch',async(url,params)=>{
  if(params.method==='HEAD')return new Response(null,{status:302,headers:{location:url.replace('/latest/download/','/download/v0.4.8/')}});
  return new Response(null,{status:503});
 });
 for(const [platform,bytes] of [['linux',3975672],['win64',7648256]]){
  let state;
  const online={downloads:new Map([[platform,{launcherVersion:'1.7.1'}]])};
  const res={setHeader(){},end(s){state=JSON.parse(s);}};
  assert(await nativeFeed('/native/'+platform+'/status.json',res,{},online));
  assert.equal(state.available,true);
  assert.equal(state.launcherVersion,'1.7.1');
  assert.equal(state.launcherBytes,bytes);
  assert(state.url.includes('/download/launcher-v1.7.1/'));
 }
});
