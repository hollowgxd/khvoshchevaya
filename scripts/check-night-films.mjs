import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {stat} from 'node:fs/promises';
const port=process.env.TEST_PORT||'28749',host='http://127.0.0.1:'+port;
const proc=spawn(process.execPath,['launcher-server.mjs'],{env:{...process.env,PORT:port,HOST:'127.0.0.1',KHVOSH_TLS:'',KHVOSH_SERVER_BIN:''}});
let browser;
try{
 await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('server startup')})]);
 const clips=[['intro',24],['gameplay',30]];
 for(const [id] of clips){
  const u='/night/'+id+'.mp4';
  const size=(await stat('public'+u)).size;
  for(const [range,status,len] of [['bytes=0-63',206,64],['bytes=-80',206,80],['bytes=100-',206,size-100],['bytes='+size+'-',416],['bytes=20-10',416],['bytes=0-2,4-8',416]]){
   const r=await fetch(host+u,{headers:{range}});
   assert.equal(r.status,status);
   if(len)assert.equal(Number(r.headers.get('content-length')),len);
   if(len===64)assert(Buffer.from(await r.arrayBuffer()).includes('ftyp'));
   else await r.body.cancel();
  }
  const h=await fetch(host+u,{method:'HEAD'});
  assert.equal(h.headers.get('content-type'),'video/mp4');
  assert.equal(+h.headers.get('content-length'),size);
 }
 assert.equal((await fetch(host+'/night/private.mp4')).status,404);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--mute-audio']});
 for(const width of [390,1366]){
  const page=await browser.newPage({viewport:{width,height:820}});
  const media=[];const errors=[];
  page.on('request',req=>{if(req.url().endsWith('.mp4'))media.push(req.url())});
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(process.env.FILM_PREVIEW||host,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{for(const im of document.images){im.loading='eager';await im.decode()}});
  assert.equal(media.length,0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+'/landing-'+width+'.jpg',quality:92,fullPage:true});
  for(const [id,duration] of clips){
   await page.click('[data-film="'+id+'"]');
   await page.waitForFunction(id=>document.querySelector('#'+id+' video').currentTime>.08,id,{timeout:9000});
   const v=page.locator('#'+id+' video');
   assert(Math.abs(duration-await v.evaluate(x=>x.duration))<.2);
   await v.evaluate(x=>x.currentTime=x.duration-2);
   await page.waitForFunction(id=>{const v=document.querySelector('#'+id+' video');return !v.seeking&&v.readyState>=2},id,{timeout:9000});
  }
  assert(await page.locator('#intro video').evaluate(x=>x.paused));
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'on-demand, playback, seek, pause, layout');
  await page.close();
 }
}finally{await browser?.close();proc.kill('SIGTERM')}
