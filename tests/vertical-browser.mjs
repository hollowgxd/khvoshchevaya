import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:960,height:640}});page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?test');await page.waitForFunction(()=>window.__kh?.view);await page.click('#solo');await page.waitForFunction(()=>window.__kh.game?.phase==='playing');
 await page.evaluate(()=>{window.__kh.sound.stopBriefing();window.__kh.view.setQuality(true);window.__kh.game.updateDon=()=>{};const p=window.__kh.game.players.local,s=window.__kh.game.constructor===Object?null:window.__kh;Object.assign(p,{x:11.2,z:24,f:0,pitch:0});});
 for(let i=0;i<4;i++)await page.mouse.move(300+i*2,300,{steps:1});
 await page.evaluate(()=>{for(let i=0;i<4;i++){const e=new MouseEvent('mousemove');Object.defineProperty(e,'movementX',{value:-196});document.dispatchEvent(e);}});await page.waitForTimeout(300);
	 await page.screenshot({path:'test-results/stairs-wide.png'});
	 await page.evaluate(()=>{const h=window.__kh,p=h.game.players.local;Object.assign(p,{x:11.4,z:25.18,f:1,y:5,yaw:Math.PI/2,pitch:-.12,stair:null});h.view.update(h.game.snapshot(),p,.2,performance.now()/1000,false);});await page.waitForTimeout(150);await page.screenshot({path:'test-results/stairs-floor2.png'});
	 const stair=await page.evaluate(()=>{const h=window.__kh,p=h.game.players.local;Object.assign(p,{x:9.67,z:22.82,f:0,y:0,stair:null});for(let i=0;i<90;i++)h.game.movePlayer(p,{...p,x:p.x-.05});h.view.update(h.game.snapshot(),p,.1,performance.now()/1000,false);return {height:p.y,onStair:p.stair?.lower,length:h.view.stairFlights.length,children:h.view.stairFlights.map(q=>q.mesh.children.length),floors:h.view.groups.map(q=>q.visible),flights:h.view.stairFlights.map(q=>q.mesh.visible)};});
	 assert.equal(stair.onStair,0);assert.ok(stair.height>1&&stair.height<2.5);assert.equal(stair.length,6);assert.ok(stair.children.every(n=>n<=8));assert.ok(stair.floors.every(Boolean));assert.ok(stair.flights.every(Boolean));await page.waitForTimeout(150);await page.screenshot({path:'test-results/stairs-transition.png'});
	 const lift=await page.evaluate(()=>{const h=window.__kh,p=h.game.players.local;p.transition=null;p.stair=null;Object.assign(p,{x:30,z:4.8,f:0,y:0});h.game.lift={floor:0,queue:[1],direction:1,wait:0,moving:false,to:null,t:0,duration:0};h.game.tick(.025);for(let i=0;i<62;i++)h.game.tick(.025);h.view.update(h.game.snapshot(),p,1,performance.now()/1000,false);return {carY:h.view.liftCar.position.y,cameraBase:h.view.camera.position.y-1.65,moving:h.game.lift.moving,passenger:p.transition?.kind,doors:h.view.liftDoors.length,carDoors:h.view.liftCarDoors.length,solids:h.view.scene.getObjectsByProperty('name','solid-angled-room').length,serviceParent:h.view.scene.getObjectByName('moving-cabin-service-panel')?.parent?.name};});
	 assert.equal(lift.moving,true);assert.equal(lift.passenger,'lift');assert.ok(Math.abs(lift.carY-lift.cameraBase)<.08);assert.equal(lift.doors,8);assert.equal(lift.carDoors,2);assert.equal(lift.solids,16);assert.equal(lift.serviceParent,'moving-lift-car');await page.screenshot({path:'test-results/lift-moving.png'});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,stair,lift,errors},null,2));
}finally{await browser.close();}
