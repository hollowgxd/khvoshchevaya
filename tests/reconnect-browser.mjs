import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const errors=[],page=await browser.newPage({viewport:{width:640,height:480}});page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?test');await page.click('#create');await page.waitForSelector('#lobby:not(.hidden)');await page.click('#ready');await page.waitForFunction(()=>window.__kh.state?.phase==='playing');
 const before=await page.evaluate(()=>({id:window.__kh.playerId,seed:window.__kh.state.seed,x:window.__kh.state.players[window.__kh.playerId].x}));
 await page.evaluate(()=>{window.oldSocket=window.__kh.socket;window.oldSocket.close();});
 await page.waitForFunction(()=>window.__kh.socket!==window.oldSocket&&document.querySelector('#pause-note').textContent.includes('снова'),null,{timeout:30000});
 assert.equal(await page.evaluate(()=>window.__kh.playerId),before.id);
 await page.reload();await page.waitForFunction(()=>window.__kh?.state?.phase==='playing',null,{timeout:60000});
 const after=await page.evaluate(()=>({id:window.__kh.playerId,seed:window.__kh.state.seed,x:window.__kh.state.players[window.__kh.playerId].x,intro:!!window.__kh.sound.intro}));
 assert.equal(after.id,before.id);assert.equal(after.seed,before.seed);assert.equal(after.x,before.x);assert.equal(after.intro,false);
 await page.click('#resume');assert.ok(await page.evaluate(()=>!!document.pointerLockElement));await page.evaluate(()=>document.exitPointerLock());await page.waitForSelector('#pause:not(.hidden)');await page.click('#quit');await page.waitForSelector('#menu:not(.hidden)');
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('kh-session:'+location.pathname)),null);assert.deepEqual(errors,[]);
 console.log('Automatic reconnect, page reload, pointer lock and explicit leave passed.');
}finally{await browser.close();}
