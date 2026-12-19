import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeFeed,selectDesktop} from '../shared/native-feed.js';
const old={version:'1.5.0'};
const row=tag_name=>({tag_name,draft:false,prerelease:false,assets:['KhvoshLauncher.exe','KhvoshLauncher-x86_64.AppImage'].map(name=>({name,size:5000,state:'uploaded',digest:'sha256:'+'b'.repeat(64),browser_download_url:'https://github.com/hollowgxd/khvoshchevaya/releases/download/'+tag_name+'/'+name}))});
test('desktop channel is stable, complete and ordered numerically',()=>{
 const next=row('launcher-v1.10.0');
 assert.equal(selectDesktop([row('v5.1.1'),next,row('launcher-v1.9.9')],old).version,'1.10.0');
 for(const bad of [{draft:true},{prerelease:true},{assets:next.assets.slice(1)}, {assets:[next.assets[0],{...next.assets[1],browser_download_url:'https://example.org'}]}]){
  assert.equal(selectDesktop([{...next,...bad},row('launcher-v1.2.0')],old),old);
 }
});

test('cold start keeps both desktop downloads current when discovery fails',async t=>{
 const before={KHVOSH_PUBLIC:process.env.KHVOSH_PUBLIC,KHVOSH_VERSION:process.env.KHVOSH_VERSION};
 t.after(()=>{for(const [key,value] of Object.entries(before)){
  if(value===undefined)delete process.env[key];else process.env[key]=value;
 }});
 process.env.KHVOSH_PUBLIC='win64,linux';
 process.env.KHVOSH_VERSION='0.4.4';
 const request=t.mock.method(globalThis,'fetch',async()=>({ok:false,status:503}));
 for(const [id,file,bytes] of [['win64','KhvoshLauncher.exe',7646208],['linux','KhvoshLauncher-x86_64.AppImage',3975672]]){
  let data;
  const response={setHeader(){},end(text){data=JSON.parse(text)}};
  assert.equal(await nativeFeed('/native/'+id+'/status.json',response,{},true),true);
  assert.equal(data.available,true);
  assert.equal(data.version,'0.4.4');
  assert.equal(data.launcherVersion,'1.7.0');
  assert.equal(data.launcherBytes,bytes);
  assert.equal(data.url,'https://github.com/hollowgxd/khvoshchevaya/releases/download/launcher-v1.7.0/'+file);
 }
 assert.equal(request.mock.callCount(),1);
});
