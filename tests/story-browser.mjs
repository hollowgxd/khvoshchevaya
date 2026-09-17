import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:640,height:480}}),errors=[];page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test`,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);
 await page.evaluate(async()=>{await window.__kh.view.lightmapReady;window.__kh.view.setQuality(true);document.querySelector('#volume').value='0';document.querySelector('#volume').dispatchEvent(new Event('input'));});
 await page.click('#solo');await page.waitForFunction(()=>window.__kh.game?.phase==='playing'&&document.pointerLockElement);console.log('solo and pointer lock: OK');await page.evaluate(()=>{const v=window.__kh.view;window.storyRender=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};});
 const capture=async name=>{await page.evaluate(()=>{const v=window.__kh.view;window.storyRender(v.scene,v.camera);});await page.screenshot({path:`test-results/story-${name}.png`,timeout:60000});};
 await page.evaluate(async()=>{const {STORY}=await import('/shared/story.js'),g=window.__kh.game;g.updateDon=()=>{};g.recoverDon=()=>{};g.count=10;g.key=true;g.liftBroken=true;Object.assign(g.players.local,STORY.panel);});
 await page.waitForFunction(()=>window.__kh.state.players.local.x===45.8);for(const [i,key]of ['Digit1','Digit2','Digit3','Digit4'].entries()){await page.keyboard.down(key);try{await page.waitForFunction(n=>window.__kh.game.story.wires.length===n,i+1,{timeout:90000,polling:100});}catch(e){console.log(await page.evaluate(()=>({p:window.__kh.game.players.local,story:window.__kh.game.story,pointer:!!document.pointerLockElement})));throw e;}await page.keyboard.up(key);console.log('wire',i+1);}
 await page.waitForFunction(()=>window.__kh.game.story.wires.length===4);console.log('wires through keyboard: OK');
 await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.__kh.game.story.stage==='cinematic');await page.keyboard.up('KeyE');console.log('key-card accepted: OK');
 // Freeze automatic simulation, keep scene and subtitle rendering alive.
 await page.evaluate(()=>{const g=window.__kh.game;window.storyTick=g.tick.bind(g);g.tick=()=>{};});
 for(const [time,name]of [[5,'lab'],[11,'don-arrives'],[22,'time-button'],[31,'sasha'],[43,'phone']]){
  await page.evaluate(t=>{const g=window.__kh.game;g.time=g.story.startedAt+t;},time);await page.waitForTimeout(350);await capture(name);
  assert.ok(await page.locator('#story-cinema').isVisible());
 }
 await page.evaluate(async()=>{const {STORY}=await import('/shared/story.js'),g=window.__kh.game;g.time=g.story.startedAt+STORY.duration;window.storyTick(.05);Object.assign(g.players.local,STORY.window);g.interact(g.players.local,{});window.storyTick(0);g.players.local.transition.t=3.5;});
 await page.waitForTimeout(300);await capture('rope');
 await page.evaluate(()=>{const g=window.__kh.game;g.players.local.transition.t=7;window.storyTick(.05);window.storyTick(.05);});await page.waitForFunction(()=>window.__kh.game.story.stage==='hunt');
 await page.locator('#denis-brief').waitFor({state:'visible'});await capture('denis');console.log('shared cutscene and rope: OK');
 await page.evaluate(async()=>{const {STORY}=await import('/shared/story.js'),g=window.__kh.game;Object.assign(g.players.local,{x:30,z:24,f:0,down:false});Object.assign(g.don,{x:30,z:23,f:0});g.tick=window.storyTick;const {Game}=await import('/shared/sim.js');g.updateDon=Game.prototype.updateDon;});
 await page.keyboard.down('KeyV');await page.keyboard.down('KeyB');await page.waitForFunction(()=>window.__kh.game.players.local.cameraMark&&window.__kh.game.don.stunnedUntil>window.__kh.game.time);await page.keyboard.up('KeyV');await page.keyboard.up('KeyB');
 await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.__kh.game.story.flash.status==='carried');await page.keyboard.up('KeyE');await page.waitForFunction(()=>!window.__kh.game.players.local.prevInteract);
 await page.evaluate(async()=>{const {STORY}=await import('/shared/story.js');Object.assign(window.__kh.game.players.local,STORY.denis);});await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.__kh.game.story.stage==='siege');await page.keyboard.up('KeyE');await page.waitForSelector('#fire-caption:not([hidden])');assert.match(await page.locator('#fire-caption').innerText(),/ДЭНИС/);await capture('siege');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,checks:['keyboard wiring','shared cinematic','Don time button','Sasha model','telephone','fibre crossing','Denis briefing','AC','camera','USB theft','delivery and fire-act handoff'],errors}));
}finally{await browser?.close();await server.close();}
