import assert from 'node:assert/strict';
const url='http://127.0.0.1:'+process.env.PORT;
async function get(path,status=200){
 const r=await fetch(url+path);
 assert.equal(r.status,status,path);
 return r;
}
assert.equal((await (await get('/health')).json()).mode,'launcher');
for(const path of ['/','/index.html','/launcher.html']){
 const t=await (await get(path)).text();
 assert.match(t,/Скачать лаунчер/);
 for(const platform of ['win64','linux'])assert.ok(t.includes('id="'+platform+'"'),path);
 assert.doesNotMatch(t,/<script\b[^>]*\bsrc\s*=\s*["']\/assets\/index[-.]/i);
}
assert.equal((await get('/images/don-face-v2.png')).headers.get('content-type'),'image/png');
for(const path of ['/socket','/assets/index.js','/audio/test.mp3','/package.json'])await get(path,404);
const macStatus=await (await get('/native/macos/status.json')).json();
assert.equal(typeof macStatus.available,'boolean');
if(macStatus.available){
 assert.match(macStatus.version,/^\d+\.\d+\.\d+$/);
 assert.ok(macStatus.gameBytes>0);
}
for(const platform of ['win64','linux']){
const {available}=await (await get('/native/'+platform+'/status.json')).json();
assert.equal(typeof available,'boolean');
if(!available)await get('/native/'+platform+'/KhvoshLauncher-'+platform+'.zip',process.env.KHVOSH_TLS?403:404);
console.log('Launcher routes OK',platform,'download available',available);
}
