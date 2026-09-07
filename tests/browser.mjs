import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:640,height:480}});page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?test');await page.waitForFunction(()=>window.__kh?.view);await page.evaluate(()=>window.__kh.view.setQuality(true));console.log('render ready');await page.screenshot({path:'test-results/menu.png',timeout:20000});console.log('menu captured');
 await page.setViewportSize({width:640,height:480});await page.click('#solo');await page.waitForFunction(()=>window.__kh.state?.phase==='playing');await page.waitForTimeout(500);
 assert.ok(await page.evaluate(()=>!!document.pointerLockElement),'Pointer lock after user click');
 const before=await page.evaluate(()=>window.__kh.game.players.local.z);await page.keyboard.down('KeyW');await page.waitForTimeout(600);await page.keyboard.up('KeyW');const after=await page.evaluate(()=>window.__kh.game.players.local.z);assert.ok(after<before,'Keyboard movement');
 await page.screenshot({path:'test-results/lobby-floor.png'});
 await page.keyboard.press('KeyM');assert.ok(await page.locator('#map').isVisible());await page.keyboard.press('KeyM');
 await page.evaluate(()=>window.__kh.teleport({x:30,z:4.8,f:0}));await page.keyboard.down('Digit2');await page.waitForTimeout(500);await page.keyboard.up('Digit2');await page.waitForFunction(()=>window.__kh.game.players.local.f===1,{},{timeout:30000});
 await page.screenshot({path:'test-results/office.png'});
 const audio=await page.evaluate(()=>({ready:window.__kh.sound.intro.readyState,time:window.__kh.sound.intro.currentTime,error:window.__kh.sound.intro.error?.message}));assert.ok(audio.ready>=2&&!audio.error,'Attached briefing decodes');
 const metrics=await page.evaluate(()=>({drawCalls:window.__kh.view.renderer.info.render.calls,triangles:window.__kh.view.renderer.info.render.triangles,textures:window.__kh.view.renderer.info.memory.textures}));
 await page.evaluate(()=>{const g=window.__kh.game,p=g.players.local;for(const q of g.fragments){Object.assign(p,{x:q.x,z:q.z,f:q.f});g.interact(p,{});}Object.assign(p,{x:g.keyPos.x,z:g.keyPos.z,f:g.keyPos.f});g.interact(p,{});});
 assert.equal(await page.evaluate(()=>window.__kh.game.count),10);assert.ok(await page.evaluate(()=>window.__kh.game.liftBroken));
 await page.evaluate(()=>{window.__kh.teleport({x:54,z:7.2,f:3});window.__kh.game.interact(window.__kh.game.players.local,{});});await page.waitForSelector('#ending:not(.hidden)');assert.match(await page.locator('#ending-title').innerText(),/МАТЕМАТИКА/);await page.screenshot({path:'test-results/win.png'});
 const a=await browser.newPage({viewport:{width:640,height:480}}),b=await browser.newPage({viewport:{width:640,height:480}});for(const p of [a,b]){p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:4173/');}
 await a.click('#create');await a.waitForSelector('#lobby:not(.hidden)');const code=await a.locator('#room-code').innerText();await b.fill('#code',code);await b.fill('#nickname','Коллега');await b.click('#join');await b.waitForSelector('#lobby:not(.hidden)');await a.click('#ready');assert.ok(await a.locator('#lobby').isVisible());await b.click('#ready');await a.waitForSelector('#hud:not(.hidden)');await b.waitForSelector('#hud:not(.hidden)');assert.ok((await a.locator('#team-state').innerText()).includes('Коллега'));
 await a.screenshot({path:'test-results/coop.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,audio,metrics,checks:['render','pointer-lock','movement','map','elevator','audio','10 fragments','collapse','win','2-browser lobby and shared start'],errors},null,2));
}finally{await browser.close();}
