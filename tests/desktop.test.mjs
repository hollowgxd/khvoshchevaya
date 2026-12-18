import test from 'node:test';
import assert from 'node:assert/strict';
import {selectDesktop} from '../shared/native-feed.js';
const old={version:'1.5.0'};
const row=tag_name=>({tag_name,draft:false,prerelease:false,assets:['KhvoshLauncher.exe','KhvoshLauncher-x86_64.AppImage'].map(name=>({name,size:5000,state:'uploaded',digest:'sha256:'+'b'.repeat(64),browser_download_url:'https://github.com/hollowgxd/khvoshchevaya/releases/download/'+tag_name+'/'+name}))});
test('desktop channel is stable, complete and ordered numerically',()=>{
 const next=row('launcher-v1.10.0');
 assert.equal(selectDesktop([row('v5.1.1'),next,row('launcher-v1.9.9')],old).version,'1.10.0');
 for(const bad of [{draft:true},{prerelease:true},{assets:next.assets.slice(1)}, {assets:[next.assets[0],{...next.assets[1],browser_download_url:'https://example.org'}]}]){
  assert.equal(selectDesktop([{...next,...bad},row('launcher-v1.2.0')],old),old);
 }
});
