import {nativeFeed} from '../shared/native-feed.js';
import assert from 'node:assert/strict';
import test from 'node:test';

test('launcher 1.7.2 remains downloadable from the 0.4.9 feed when discovery is unavailable',async t=>{
 const old={KHVOSH_PUBLIC:process.env.KHVOSH_PUBLIC,KHVOSH_VERSION:process.env.KHVOSH_VERSION};
 t.after(()=>{for(const [k,v] of Object.entries(old))if(v===undefined)delete process.env[k];else process.env[k]=v;});
 process.env.KHVOSH_PUBLIC='linux,win64';process.env.KHVOSH_VERSION='0.4.9';
 t.mock.method(globalThis,'fetch',async(url,params)=>{
  if(params.method==='HEAD')return new Response(null,{status:302,headers:{location:url.replace('/latest/download/','/download/v0.4.9/')}});
  throw Error('API unavailable');
 });
 for(const [platform,bytes,name] of [['linux',3979768,'KhvoshLauncher-x86_64.AppImage'],['win64',7653888,'KhvoshLauncher.exe']]){
  let state;
  const online={downloads:new Map([[platform,{launcherVersion:'1.7.2'}]])};
  const res={setHeader(){},end(s){state=JSON.parse(s);}};
  assert(await nativeFeed('/native/'+platform+'/status.json',res,{},online));
  assert.equal(state.available,true);
  assert.equal(state.launcherVersion,'1.7.2');
  assert.equal(state.launcherBytes,bytes);
  assert.equal(state.url,'https://github.com/hollowgxd/khvoshchevaya/releases/download/launcher-v1.7.2/'+name);
 }
});
