import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const url=process.argv[2]||'http://127.0.0.1:14173/khvoshchevaya/';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try {
 const p=await browser.newPage({viewport:{width:1024,height:720}});
 const issues=[];
 p.on('pageerror',e=>issues.push(e.message));
 p.on('websocket',()=>issues.push('Unexpected WebSocket'));
 p.on('response',r=>{if(r.status()>=400)issues.push([r.status(),r.url()])});
 p.setDefaultTimeout(90000);
 await p.goto(url+'?test');
 await p.waitForFunction(()=>window.__kh?.view);
 assert.ok(await p.locator('#create').isHidden()&&await p.locator('#join').isHidden());
 assert.match(await p.locator('.native-download').getAttribute('href'),/releases\/latest\/download\/KhvoshLauncher-linux.zip$/);
 await p.evaluate(async()=>{await window.__kh.view.assetsReady;await window.__kh.view.lightmapReady});
 await p.click('#solo');
 await p.waitForFunction(()=>window.__kh.state?.phase==='playing');
 assert.deepEqual(issues,[]);
 console.log('PASS: web assets, solo, launcher, no socket');
}finally{await browser.close()}
