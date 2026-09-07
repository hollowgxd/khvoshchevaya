import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:640,height:480}});page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4173/?test');await page.click('#solo');await page.waitForFunction(()=>window.__kh.game?.phase==='playing');
 const shape=await page.evaluate(()=>{const h=window.__kh;h.sound.stopBriefing();h.view.setQuality(true);const face=h.view.monster.getObjectByName('curved-face'),hair=h.view.monster.getObjectByName('grey-hair');const pos=face.geometry.attributes.position;return {curved:face.geometry.type,depth:Math.max(...Array.from({length:pos.count},(_,i)=>pos.getZ(i)))-Math.min(...Array.from({length:pos.count},(_,i)=>pos.getZ(i))),hair:hair.geometry.attributes.position.count};});
 assert.equal(shape.curved,'SphereGeometry');assert.ok(shape.depth>.4);assert.ok(shape.hair>100);
 await page.evaluate(()=>{const h=window.__kh;window.screamCalls=0;const old=h.sound.scream.bind(h.sound);h.sound.scream=()=>{window.screamCalls++;old();};window.meter=h.sound.ctx.createAnalyser();h.sound.master.connect(window.meter);});
 await page.waitForTimeout(300);const energy=await page.evaluate(()=>{const a=new Float32Array(window.meter.fftSize);window.meter.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs));});assert.ok(energy>.0001,'ambient creates a real audio signal');
 await page.evaluate(()=>{const h=window.__kh,p=h.game.players.local;h.game.noise(p,5,1,'step');h.game.emit('donStep',{x:p.x+2,z:p.z,f:p.f});h.game.catch(p);h.game.tick(.025);});
 await page.waitForFunction(()=>window.screamCalls===1);assert.ok(await page.locator('#scare').isVisible());assert.ok(!await page.locator('#ending').isVisible(),'ending waits for scare');
 const stats=await page.evaluate(()=>window.__kh.sound.stats);assert.ok(stats.steps>=1);assert.ok(stats.donSteps>=1);assert.equal(stats.screams,1);
 const cover=await page.locator('.don-jumpscare').boundingBox();assert.ok(cover.width>=640&&cover.height>=480,'face covers viewport');
 await page.waitForSelector('#ending:not(.hidden)',{timeout:10000});assert.equal(await page.evaluate(()=>window.screamCalls),1);assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,shape,ambientPeak:energy,deathScreamCalls:1,fullscreen:true,errors}));
}finally{await browser.close();}
