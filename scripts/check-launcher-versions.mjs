import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=await mkdtemp(join(tmpdir(),'khv-versions-'));
const port=process.env.TEST_PORT||'28746';
const browser=await chromium.launch();
try {
 for(const [version,platforms] of [['0.3.1',['linux']],['0.3.2',['linux','win64']],['0.3.3',['linux']]]){
  for(const p of platforms){
   await mkdir(join(root,p),{recursive:true});
   const data={Server:'127.0.0.1:7777',Version:version,Files:[{Size:630000000}]};
   if(version!=='0.3.1')Object.assign(data,{Platform:p,Launcher:{Version:'1.1.0'}});
   await writeFile(join(root,p,'current.json'),JSON.stringify(data));
  }
  const proc=spawn(process.execPath,['launcher-server.mjs'],{env:{...process.env,PORT:port,HOST:'127.0.0.1',KHVOSH_TLS:'',KHVOSH_PUBLIC:'linux,win64',KHVOSH_SERVER_BIN:process.execPath,KHVOSH_RELEASE_ROOT:root,KHVOSH_VERSION:version}});
  try {
   await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('server startup')})]);
   for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:840}});
    await page.goto('http://127.0.0.1:'+port,{waitUntil:'networkidle'});
    for(const id of ['linux','win64']){
     const link=page.locator('#'+id);
     const url=await link.getAttribute('href');
     if(!platforms.includes(id)){assert.equal(url,null);continue}
     assert.equal(url,'https://github.com/hollowgxd/khvoshchevaya/releases/download/v'+version+'/KhvoshLauncher-'+id+'.zip');
     const label=await link.innerText();
     assert(label.includes(version)&&!label.includes('3,2'));
     assert.equal(label.includes('1.1.0'),version!=='0.3.1');
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.SHOT && version==='0.3.2')await page.screenshot({path:join(process.env.SHOT,'site-'+width+'.png')});
    await page.close();
   }
   console.log('PASS',version,platforms);
  } finally {if(proc.exitCode===null){proc.kill('SIGKILL');await once(proc,'exit')}}
 }
}finally{await browser.close();await rm(root,{recursive:true,force:true})}
