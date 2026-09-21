import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
// Decisive shaft-enclosure probe: turn the scene background magenta and measure
// how much background (void) is visible in the shaft sightlines. Any magenta in
// the discriminative band means the cabin is riding through empty space.
// Usage: CHROMIUM_PATH=... node tests/lift-shaft-magenta.mjs <before|after>
await mkdir('test-results',{recursive:true});
const tag=process.argv[2]||'after';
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
  await page.evaluate(()=>{window.__kh.view.scene.background.setRGB(1,0,1);});
  await page.click('#solo');
  await page.waitForFunction(()=>window.__kh.state?.phase==='playing');
  await page.waitForTimeout(400);
  return page;
 };
 const aim=async(page,yaw,pitch)=>await page.evaluate(([yaw,pitch])=>{
  const v=window.__kh.view,orig=v.update.bind(v);
  v.update=(s,p,dt,t,menu)=>{orig(s,p,dt,t,menu);v.camera.rotation.order='YXZ';v.camera.rotation.set(pitch,yaw,0);};
 },[yaw,pitch]);
 const freezeAt=async(page,band)=>{
  await page.waitForFunction(b=>{const y=window.__kh.state.lift.y;return y>b[0]&&y<b[1];},band,{polling:30});
  const y=await page.evaluate(()=>{const g=window.__kh.game;g.__origTick=g.tick;g.tick=()=>{};return window.__kh.state.lift.y;});
  if(y<=band[0]||y>=band[1])throw new Error(`freeze missed band: y=${y}`);
  return y;
 };

 const hall=await newClient();
 await aim(hall,0,.9);
 await hall.evaluate(()=>{
  window.__kh.teleport({x:30,z:8.2,f:1});
  Object.assign(window.__kh.game.players.local,{flash:true});
  window.__kh.game.callLift(2);
 });
 const hallY=await freezeAt(hall,[5.9,6.9]);
 await hall.screenshot({path:`test-results/lift-shaft-stat-${tag}-hall.png`,timeout:20000});
 console.log(`stat-hall captured (frozen lift y=${hallY.toFixed(2)})`);

 const rider=await newClient();
 await aim(rider,Math.PI,-.12);
 await rider.evaluate(()=>{
  window.__kh.teleport({x:30,z:4.8,f:0});
  Object.assign(window.__kh.game.players.local,{flash:true});
  window.__kh.game.selectFloor(window.__kh.game.players.local,2);
 });
 const riderY=await freezeAt(rider,[7.15,8.0]);
 await rider.screenshot({path:`test-results/lift-shaft-stat-${tag}-cabin.png`,timeout:20000});
 console.log(`stat-cabin captured (frozen lift y=${riderY.toFixed(2)})`);

 if(errors.length)throw new Error('Page errors:\n'+errors.join('\n'));
 console.log(JSON.stringify({ok:true},null,2));
}finally{await browser.close();}
