import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
// Visual smoke for the enclosed lift shaft. Usage: node tests/lift-shaft-shot.mjs [before|after]
const label=process.argv[2]||'before';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
try{
 const page=await browser.newPage({viewport:{width:800,height:600}});page.setDefaultTimeout(90000);
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/WebGL|GL_|shader|texture|three/i.test(m.text()))errors.push(m.text());});
 await page.goto('http://127.0.0.1:4173/?test');await page.waitForFunction(()=>window.__kh?.view);
 await page.evaluate(()=>window.__kh.view.setQuality(true));
 await page.click('#solo');await page.waitForFunction(()=>window.__kh.state?.phase==='playing');await page.waitForTimeout(400);
 // Keep the Don out of frame and the flashlight off for deterministic shots.
 await page.evaluate(()=>{const g=window.__kh.game;g.updateDon=()=>{};g.don.f=3;g.players.local.flash=false;});
 // (a) Lobby floor 0, standing in the lift bay, camera pitched up through the
 // ceiling opening while the cabin is parked at floor 3.
 await page.evaluate(()=>{const g=window.__kh.game;Object.assign(g.players.local,{x:30,z:6.5,f:0,yaw:0,pitch:1.15,y:0,inLift:false});g.lift.moving=false;g.lift.floor=3;g.lift.to=null;g.lift.y=15;g.lift.queue=[];});
 await page.waitForTimeout(600);
 await page.screenshot({path:`test-results/lift-shaft-${label}-hall-up.png`,timeout:30000});
 console.log(`captured lift-shaft-${label}-hall-up.png`);
 // (b) Inside the cabin mid-ride between floors 2 and 3 (departure 3, target 0),
 // looking at the landing doors passing by. Intermediate floor groups are
 // hidden during the ride: the shaft must stay visually closed anyway.
 await page.evaluate(()=>{const g=window.__kh.game,s=g.snapshot();Object.assign(g.players.local,{x:30,z:4.2,f:3,yaw:Math.PI,pitch:.15,y:7.5,inLift:true});g.lift.moving=true;g.lift.floor=3;g.lift.to=0;g.lift.y=7.5;g.lift.queue=[];g.don.f=0;});
 await page.waitForTimeout(600);
 await page.screenshot({path:`test-results/lift-shaft-${label}-ride-doors.png`,timeout:30000});
 console.log(`captured lift-shaft-${label}-ride-doors.png`);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({ok:true,label,errors}));
}finally{await browser.close();}
