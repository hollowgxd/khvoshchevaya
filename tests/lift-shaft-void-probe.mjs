import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
// Deterministic void probe: magenta background + frozen sim, direct lift state.
// Any magenta inside the shaft sightlines means the cabin rides through void.
// Usage: node tests/lift-shaft-void-probe.mjs <tag>
const tag=process.argv[2]||'verify';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const errors=[];
try{
 const newClient=async()=>{
  const page=await browser.newPage({viewport:{width:640,height:480}});
  page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/?test');
  await page.waitForFunction(()=>window.__kh?.view);
  await page.evaluate(()=>{window.__kh.view.setQuality(true);window.__kh.view.scene.background.setRGB(1,0,1);});
  await page.click('#solo');
  await page.waitForFunction(()=>window.__kh.state?.phase==='playing');
  await page.waitForTimeout(400);
  return page;
 };
 const aim=async(page,yaw,pitch)=>await page.evaluate(([yaw,pitch])=>{
  const v=window.__kh.view,orig=v.update.bind(v);
  v.update=(s,p,dt,t,menu)=>{orig(s,p,dt,t,menu);v.camera.rotation.order='YXZ';v.camera.rotation.set(pitch,yaw,0);};
 },[yaw,pitch]);

 // (a) Lobby floor 0, lift bay, camera up through the ceiling opening; cabin
 // parked at floor 3 (y=15). Freeze sim for a deterministic still.
 const hall=await newClient();
 await aim(hall,0,1.05);
 await hall.evaluate(()=>{
  const g=window.__kh.game;
  g.updateDon=()=>{};
  Object.assign(g.players.local,{x:30,z:8.4,f:0,y:0,inLift:false,flash:true});
  Object.assign(g.lift,{moving:false,floor:3,to:null,y:15,queue:[]});
  g.tick=()=>{};
 });
 await hall.waitForTimeout(700);
 await hall.screenshot({path:`test-results/lift-shaft-void-${tag}-hall.png`,timeout:30000});
 console.log(`void-hall captured (cabin parked at floor 3)`);
 await hall.close();

 // (b) Rider inside the cabin mid-ride (y=7.5, between floors 1 and 2), facing
 // the facade: closed landing doors and rails must fill the view — no magenta.
 const rider=await newClient();
 await aim(rider,Math.PI,-.08);
 await rider.evaluate(()=>{
  const g=window.__kh.game;
  g.updateDon=()=>{};
  Object.assign(g.players.local,{x:30,z:4.6,y:7.5,f:1,inLift:true,flash:true});
  Object.assign(g.lift,{moving:true,floor:3,to:0,y:7.5,queue:[]});
  g.don.f=0;
  g.tick=()=>{};
 });
 await rider.waitForTimeout(700);
 await rider.screenshot({path:`test-results/lift-shaft-void-${tag}-cabin.png`,timeout:30000});
 console.log(`void-cabin captured (frozen lift y=7.5)`);
 await rider.close();

 if(errors.length)throw new Error('Page errors:\n'+errors.join('\n'));
 console.log(JSON.stringify({ok:true,tag},null,2));
}finally{await browser.close();}
