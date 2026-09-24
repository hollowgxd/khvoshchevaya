import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:640,height:480}});page.setDefaultTimeout(180000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?test');await page.waitForFunction(()=>window.__kh?.view);await page.evaluate(()=>window.__kh.view.setQuality(true));console.log('render ready');
 await page.evaluate(async()=>{const v=window.__kh.view;window.soloRender=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;});
 const capture=async path=>{await page.evaluate(()=>{const v=window.__kh.view;window.soloRender(v.scene,v.camera);});await page.screenshot({path,timeout:90000});};
 await capture('test-results/menu.png');console.log('menu captured');
 await page.setViewportSize({width:640,height:480});await page.click('#solo');await page.waitForFunction(()=>window.__kh.state?.phase==='playing');await page.waitForTimeout(500);
 assert.ok(await page.evaluate(()=>!!document.pointerLockElement),'Pointer lock after user click');
 const before=await page.evaluate(()=>window.__kh.game.players.local.z);await page.keyboard.down('KeyW');try{await page.waitForFunction(z=>window.__kh.game.players.local.z<z-.05,before,{polling:100});}finally{await page.keyboard.up('KeyW');}const after=await page.evaluate(()=>window.__kh.game.players.local.z);assert.ok(after<before,'Keyboard movement');
 await capture('test-results/lobby-floor.png');
 await page.keyboard.press('KeyM');assert.ok(await page.locator('#map').isVisible());await page.keyboard.press('KeyM');
 await page.evaluate(()=>window.__kh.teleport({x:30,z:4.8,f:0}));await page.keyboard.down('Digit2');try{await page.waitForFunction(()=>window.__kh.game.lift.queue.includes(1)||window.__kh.game.lift.to===1||window.__kh.game.players.local.f===1,undefined,{polling:100});}finally{await page.keyboard.up('Digit2');}await page.waitForFunction(()=>window.__kh.game.players.local.f===1,undefined,{timeout:90000,polling:100});
 await capture('test-results/office.png');
 const audio=await page.evaluate(()=>({ready:window.__kh.sound.intro.readyState,time:window.__kh.sound.intro.currentTime,error:window.__kh.sound.intro.error?.message}));assert.ok(audio.ready>=2&&!audio.error,'Attached briefing decodes');
 const metrics=await page.evaluate(()=>({drawCalls:window.__kh.view.renderer.info.render.calls,triangles:window.__kh.view.renderer.info.render.triangles,textures:window.__kh.view.renderer.info.memory.textures}));
 await page.evaluate(()=>{const g=window.__kh.game,p=g.players.local;for(const q of g.fragments){Object.assign(p,{x:q.x,z:q.z,f:q.f});g.interact(p,{});}Object.assign(p,{x:g.keyPos.x,z:g.keyPos.z,f:g.keyPos.f});g.interact(p,{});});
 assert.equal(await page.evaluate(()=>window.__kh.game.count),10);assert.equal(await page.evaluate(()=>window.__kh.game.liftBroken),false);
 await page.evaluate(()=>{window.__kh.teleport({x:45.8,z:9.6,f:3});const g=window.__kh.game;g.story.wires=['PE','N','L','DATA'];g.interact(g.players.local,{});});await page.waitForSelector('#story-cinema:not([hidden])');assert.equal(await page.evaluate(()=>window.__kh.game.story.stage),'cinematic');await capture('test-results/act-two-entry.png');
 // Final release visual checks for the new chapter, separate from the real-input journey.
 await page.evaluate(async()=>{const v=window.__kh.view;await v.assetsReady;window.releaseUpdate=v.update.bind(v);v.update=()=>{};window.__kh.game.tick=()=>{};if(!v.basementView.vending)throw Error('Energy model missing');});
 for(const [name,f,x,z,yaw,pitch,fall]of [['basement-room',-1,30,10,Math.PI,-.12,false],['basement-portal',-1,30,12,0,0,false],['energy-final',2,30,27.9,Math.PI,-.12,false],['fall-shaft',0,30,4.8,Math.PI,-.3,true]]){
  await page.evaluate(({f,x,z,yaw,pitch,fall})=>{const g=window.__kh.game,s=structuredClone(g.snapshot()),p={...s.players.local,f,x,z,y:fall?-2:f*5,yaw,pitch,inLift:fall,flash:true,battery:100,transition:null};s.story.stage='collect';s.basement.stage=fall?'fall':'search';s.liftBroken=!fall;s.lift={...s.lift,y:-2,floor:0,to:-1,moving:fall};window.releaseUpdate(s,p,1,12);},{f,x,z,yaw,pitch,fall});await capture(`test-results/${name}.png`);console.log('release visual',name);
 }
 await page.close();
 const a=await browser.newPage({viewport:{width:640,height:480}}),b=await browser.newPage({viewport:{width:640,height:480}}),c=await browser.newPage({viewport:{width:640,height:480}});for(const p of [a,b,c]){p.setDefaultTimeout(180000);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:4173/?test',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__kh?.view);await p.evaluate(()=>{const v=window.__kh.view;v.setQuality(true);window.coopRender=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};});console.log('co-op scene initialized');}
	 await a.evaluate(()=>window.__kh.sound.start=()=>new Promise(()=>{}));await a.click('#create');await a.waitForSelector('#lobby:not(.hidden)');const code=await a.locator('#room-code').innerText();for(const [peer,name] of [[b,'Коллега'],[c,'Стажёр']]){await peer.fill('#code',code);await peer.fill('#nickname',name);await peer.click('#join');await peer.waitForSelector('#lobby:not(.hidden)');}await Promise.all([a,b,c].map(p=>p.waitForFunction(()=>Object.keys(window.__kh.state?.players||{}).length===3)));for(const peer of [a,b,c]){assert.ok(await peer.evaluate(()=>!document.querySelector('#lobby').classList.contains('hidden')&&!document.querySelector('#ready').disabled));await peer.evaluate(()=>document.querySelector('#ready').click());}await Promise.all([a,b,c].flatMap(p=>[p.waitForFunction(()=>window.__kh.state?.phase==='playing'),p.waitForSelector('#hud:not(.hidden)')]));
 // Only rendering remote shadow maps needs the host tab in front; lobby exit
 // above must work for all three clients without a refresh or foreground frame.
	 await c.close();await a.bringToFront();assert.ok((await a.locator('#team-state').innerText()).includes('Коллега'));await a.evaluate(()=>{const v=window.__kh.view,s=window.__kh.state,p=s.players[window.__kh.playerId],render=v.renderer.render;v.renderer.render=()=>{};try{v.update(s,p,.016,performance.now()/1000,false);}finally{v.renderer.render=render;}});
 await a.waitForFunction(()=>[...window.__kh.view.teammates.values()].some(q=>q.flash.visible&&q.flash.castShadow)&&window.__kh.view.localShadow.visible);
 await a.evaluate(()=>Promise.all([...window.__kh.view.teammates.values()].map(actor=>actor.assetReady)));
 const shadowPass=await a.evaluate(()=>{const v=window.__kh.view;if(![...v.teammates.values()].every(a=>a.art&&a.mesh.userData.asset==='skinned-colleague'))throw Error('Remote colleague skin missing');const caster=v.localShadow.children[0],depth={colorWrite:true,depthWrite:true};caster.onBeforeShadow(null,caster,null,v.flash.shadow.camera,null,depth);const own={color:depth.colorWrite,depth:depth.depthWrite};caster.onAfterShadow(null,caster);const actor=[...v.teammates.values()][0],remote=actor.flash,remotePlayer=Object.values(window.__kh.state.players).find(q=>q.id!==window.__kh.playerId);caster.onBeforeShadow(null,caster,null,remote.shadow.camera,null,depth);const peer={color:depth.colorWrite,depth:depth.depthWrite};caster.onAfterShadow(null,caster);return {casters:v.localShadow.children.every(q=>q.castShadow&&q.material.colorWrite===false),own,peer,nickPanels:actor.namePanels.length,appearance:actor.shirt.color.getHex()===remotePlayer.shirtColor&&actor.name===remotePlayer.name,held:actor.lamp.parent===actor.flashArm&&actor.lampTip.parent===actor.flashArm};});
 assert.deepEqual(shadowPass,{casters:true,own:{color:false,depth:false},peer:{color:true,depth:true},nickPanels:2,appearance:true,held:true});
 // Render one real WebGL frame after the network assertions. Continuous software
 // rendering in three background tabs otherwise starves scene initialization.
 await a.evaluate(()=>{const v=window.__kh.view;window.coopRender(v.scene,v.camera);});
 await a.screenshot({path:'test-results/coop.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,audio,metrics,checks:['render','pointer-lock','movement','map','elevator','audio','10 fragments','collapse','act-two entry','3-browser lobby and shared start without refresh','remote flashlight','shirt colors and nickname panels','local player shadow caster'],errors},null,2));
}finally{await browser.close();}
