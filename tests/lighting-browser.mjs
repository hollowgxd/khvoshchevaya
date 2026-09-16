import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const errors=[],page=await browser.newPage({viewport:{width:640,height:480}});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto('http://127.0.0.1:4173/?test');await page.waitForFunction(()=>window.__kh?.view);await page.evaluate(()=>window.__kh.view.ready);
 await page.click('#solo');await page.waitForFunction(()=>window.__kh.game?.phase==='playing');await page.evaluate(()=>{const v=window.__kh.view;window.drawBaked=v.update.bind(v);v.update=()=>{};window.__kh.game.tick=()=>{};});
 const metrics=[];
 for(let f=0;f<4;f++){
  const result=await page.evaluate(f=>{
   const v=window.__kh.view,s=window.__kh.game.snapshot(),p={...s.players.local,f,y:f*5,x:24,z:27,yaw:-Math.PI/2,pitch:-.25,flash:false};
   window.drawBaked(s,p,1,0);
   const energy=()=>{const gl=v.renderer.getContext(),pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let sum=0;for(let i=0;i<pixels.length;i+=4)sum+=pixels[i]+pixels[i+1]+pixels[i+2];return sum;};
   const lit=energy();for(const m of v.bakedMaterials)m.lightMapIntensity=0;v.renderer.render(v.scene,v.camera);const dark=energy();window.drawBaked(s,p,1,0);
   return {f,lit,dark,flash:v.flash.visible,materials:v.lightmapLayouts[f].meshes.length};
  },f);
  assert.equal(result.flash,false);assert.ok(result.lit>result.dark*1.15,`Floor ${f+1}: baked light must visibly illuminate the scene without the flashlight`);metrics.push(result);
  await page.screenshot({path:`test-results/baked-floor-${f+1}.png`});
 }
 await page.evaluate(()=>{const s=window.__kh.game.snapshot();window.drawBaked(s,{...s.players.local,x:30,z:24,f:0,yaw:0,pitch:1.1,flash:true},1,0);});
 await page.screenshot({path:'test-results/ceiling-variation.png'});
 const emergency=await page.evaluate(()=>{const v=window.__kh.view,s=window.__kh.game.snapshot();s.liftBroken=true;window.drawBaked(s,{...s.players.local,x:30,z:24,f:0,flash:false},1,0);return {power:v.bakedMaterials[0].lightMapIntensity,doorBaked:[...v.doors.values()].some(g=>g.children.some(m=>m.material?.lightMap)),lights:v.scene.children.filter(o=>o.isLight).length,shadowLights:v.staticShadowLights.filter(({light})=>light.castShadow&&light.intensity>0).length,localShadow:v.localShadow.visible};});
 assert.ok(Math.abs(emergency.power-.72)<.001);assert.equal(emergency.doorBaked,false);assert.equal(emergency.lights,5,'Only two reusable runtime shadow proxies are added');assert.ok(emergency.shadowLights>0);assert.equal(emergency.localShadow,true);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({metrics,emergency,errors},null,2));
}finally{await browser.close();}
