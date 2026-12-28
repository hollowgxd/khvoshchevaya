import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=await mkdtemp(join(tmpdir(),'khv-versions-'));
const port=process.env.TEST_PORT||'28746';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--mute-audio']});
try {
 for(const [version,platforms,latest=version] of [['0.3.1',['linux']],['0.3.2',['linux','win64'],'0.3.1'],['0.3.2',['linux','win64']],['0.3.3',['linux']]]){
  for(const p of platforms){
   await mkdir(join(root,p),{recursive:true});
   const data={Server:'127.0.0.1:7777',Version:version,Files:[{Size:630000000}]};
   if(version!=='0.3.1')Object.assign(data,{Platform:p,Launcher:{Version:'1.1.0'}});
   await writeFile(join(root,p,'current.json'),JSON.stringify(data));
  }
  const mock=join(root,'mock.mjs');
  await writeFile(mock,`globalThis.fetch=async (url,options)=>{
   if(url.startsWith('https://api.github.com/'))return Response.json([{tag_name:'launcher-v1.10.0',draft:false,prerelease:false,assets:['KhvoshLauncher.exe','KhvoshLauncher-x86_64.AppImage'].map(name=>({name,size:4210000,state:'uploaded',digest:'sha256:'+'a'.repeat(64),browser_download_url:'https://github.com/hollowgxd/khvoshchevaya/releases/download/launcher-v1.10.0/'+name}))}]);
   if(options.method!=='HEAD'||options.redirect!=='manual'||!url.includes('/latest/download/'))throw Error('wrong release check');
   return new Response(null,{status:302,headers:{location:url.replace('/latest/download/','/download/v${latest}/')}});
  }`);
  const proc=spawn(process.execPath,['--import',pathToFileURL(mock).href,'launcher-server.mjs'],{env:{...process.env,PORT:port,HOST:'127.0.0.1',KHVOSH_TLS:'',KHVOSH_PUBLIC:'linux,win64',KHVOSH_SERVER_BIN:process.execPath,KHVOSH_RELEASE_ROOT:root,KHVOSH_VERSION:version}});
  try {
   await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('server startup')})]);
   for(const width of [360,390,800,1280]){
    const page=await browser.newPage({viewport:{width,height:840}});
    await page.addInitScript(os=>Object.defineProperty(navigator,'platform',{value:os}),width===1280?'Win32':'Linux x86_64');
    await page.goto('http://127.0.0.1:'+port,{waitUntil:'networkidle'});
    assert.equal(await page.locator('.platform a').first().getAttribute('id'),width===1280?'win64':'linux');
    assert.match(await page.locator('#help').innerText(),/KhvoshLauncher\.exe/);
    for(const id of ['linux','win64']){
     const link=page.locator('#'+id);
     const url=await link.getAttribute('href');
     if(!platforms.includes(id)||latest!==version){
      assert.equal(url,null);assert.equal(await link.getAttribute('aria-disabled'),'true');
      if(latest!==version)assert.match(await link.textContent(),/автоматически/);
      continue;
     }
     assert.equal(url,'https://github.com/hollowgxd/khvoshchevaya/releases/download/launcher-v1.10.0/'+(id==='linux'?'KhvoshLauncher-x86_64.AppImage':'KhvoshLauncher.exe'));
     const label=await link.innerText();
     assert(label.includes(version)&&!label.includes('3,2'));
     assert(label.includes('1.10.0'));
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.SHOT && version==='0.3.2' && latest===version)await page.locator('#download').screenshot({path:join(process.env.SHOT,'site-'+width+'.png')});
    if(width===1280 && version==='0.3.1'){
     let next='0.3.2';
     await page.route('**/native/*/status.json',route=>{
      const id=route.request().url().split('/').at(-2);
      const v=id==='win64'?next:'0.3.2';
      return route.fulfill({json:{available:true,version:v,launcherVersion:'1.10.0',url:'https://github.com/hollowgxd/khvoshchevaya/releases/download/launcher-v1.10.0/'+(id==='linux'?'KhvoshLauncher-x86_64.AppImage':'KhvoshLauncher.exe')}});
     });
     await page.locator('#refresh').click();
     await page.waitForSelector('#win64[href]');
     next='0.3.1';
     await page.locator('#refresh').click();
     await page.waitForSelector('#win64[href]',{state:'detached'});
     assert.equal(await page.locator('#linux').getAttribute('href'),null);
    }
    await page.close();
   }
   console.log('PASS',version,platforms,'Latest',latest);
  } finally {if(proc.exitCode===null){proc.kill('SIGKILL');await once(proc,'exit')}}
 }
}finally{await browser.close();await rm(root,{recursive:true,force:true})}
