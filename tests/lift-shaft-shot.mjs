import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
// Shaft polish screenshots. Usage: CHROMIUM_PATH=... node tests/lift-shaft-shot.mjs <before|after>
// Two solo clients:
//  - "hall": stands in the floor-1 lobby by the shaft, calls the lift to floor 3
//    through window.__kh, freezes the sim while the cabin crosses the ceiling
//    opening and captures it; then a door-level still from floor 2.
//  - "rider": boards the cabin on floor 1, rides to floor 3, freezes the sim in
//    the wall-less band between floors and captures the view out of the open
//    cabin side (yaw = PI looks +z, toward the doors being passed).
const tag=process.argv[2]||'before';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
try{
 const newClient=async()=>{
  const page=await browser.newPage({viewport:{width:640,height:480}});
  page.setDefaultTimeout(90000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/?test');
  await page.waitForFunction(()=>window.__kh?.view);
  await page.evaluate(()=>window.__kh.view.setQuality(true));
  await page.click('#solo');
  await page.waitForFunction(()=>window.__kh.state?.phase==='playing');
  await page.waitForTimeout(400);
  return page;
 };
 // Aim the rendered camera from outside the pointer-locked input loop.
 const aim=async(page,yaw,pitch)=>await page.evaluate(([yaw,pitch])=>{
  const v=window.__kh.view,orig=v.update.bind(v);
  v.update=(s,p,dt,t,menu)=>{orig(s,p,dt,t,menu);v.camera.rotation.order='YXZ';v.camera.rotation.set(pitch,yaw,0);};
 },[yaw,pitch]);
 // Freeze the sim the moment the cabin enters the y band so swiftshader frame
 // latency can never miss it; the original tick is kept for the unfreeze.
 const freezeAt=async(page,band)=>{
  await page.waitForFunction(b=>{const y=window.__kh.state.lift.y;return y>b[0]&&y<b[1];},band,{polling:30});
  const y=await page.evaluate(()=>{const g=window.__kh.game;g.__origTick=g.tick;g.tick=()=>{};return window.__kh.state.lift.y;});
  if(y<=band[0]||y>=band[1])throw new Error(`freeze missed band: y=${y}`);
  return y;
 };
 const unfreeze=async(page)=>await page.evaluate(()=>{const g=window.__kh.game;if(g.__origTick){g.tick=g.__origTick;delete g.__origTick;}});

 // Client B: hall viewer at the lift lobby, one floor below the arriving cabin.
 const hall=await newClient();
 await aim(hall,0,.9);
 await hall.evaluate(()=>{
  window.__kh.teleport({x:30,z:8.2,f:1});
  Object.assign(window.__kh.game.players.local,{flash:true});
  window.__kh.game.callLift(2);
 });
 const hallY=await freezeAt(hall,[5.9,6.9]);
 await hall.screenshot({path:`test-results/lift-shaft-${tag}-hall-opening.png`,timeout:20000});
 console.log(`hall-opening captured (frozen lift y=${hallY.toFixed(2)})`);
 // Door-level still: cabin parked at this floor, look straight at the opening.
 await unfreeze(hall);
 await hall.waitForFunction(()=>window.__kh.state.lift.floor===2&&!window.__kh.state.lift.moving,{polling:100});
 await hall.evaluate(()=>window.__kh.teleport({x:30,z:8.2,f:2}));
 await aim(hall,0,.05);
 await hall.waitForTimeout(400);
 await hall.screenshot({path:`test-results/lift-shaft-${tag}-hall-door.png`,timeout:20000});
 console.log('hall-door captured');

 // Client A: rider inside the cabin, mid-trip view out of the open side.
 const rider=await newClient();
 await aim(rider,Math.PI,-.12);
 await rider.evaluate(()=>{
  window.__kh.teleport({x:30,z:4.8,f:0});
  Object.assign(window.__kh.game.players.local,{flash:true});
  window.__kh.game.selectFloor(window.__kh.game.players.local,2);
 });
 const riderY=await freezeAt(rider,[7.15,8.0]);
 await rider.screenshot({path:`test-results/lift-shaft-${tag}-cabin.png`,timeout:20000});
 console.log(`cabin captured (frozen lift y=${riderY.toFixed(2)})`);

 if(errors.length)throw new Error('Page errors:\n'+errors.join('\n'));
 console.log(JSON.stringify({ok:true,tag},null,2));
}finally{await browser.close();}
