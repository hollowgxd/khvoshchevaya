import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('test-results/don-reference',{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:800,height:900}}),errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test`,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);
 const metrics=await page.evaluate(async()=>{
  const v=window.__kh.view;v.renderer.setPixelRatio(1);window.draw=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;v.update=()=>{};
  const T=await import('/node_modules/three/build/three.module.js'),{animateDon}=await import('/src/don-model.js'),{WORLD}=await import('/shared/world.js');
  const scene=new T.Scene();scene.background=new T.Color(0x111618);const hemi=new T.HemisphereLight(0xaaaec0,0x302622,1.7);scene.add(hemi);const key=new T.DirectionalLight(0xe8d9c6,3.4);key.position.set(-3,5,-4);scene.add(key);const rim=new T.DirectionalLight(0x839aab,2.5);rim.position.set(3,4,3);scene.add(rim);
  const camera=new T.PerspectiveCamera(37,800/900,.03,100);camera.position.set(-.3,1.9,-6.4);camera.lookAt(0,1.6,0);
  const floor=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshStandardMaterial({color:0x242629,roughness:.82}));floor.rotation.x=-Math.PI/2;floor.position.y=-.005;scene.add(floor);
  const don=v.monster;don.removeFromParent();don.position.set(0,0,0);don.rotation.set(0,0,0);don.visible=true;scene.add(don);animateDon(don,{state:'PATROL'},2.3,.01);
  window.preview={scene,camera,don,animateDon,T};document.querySelectorAll('#app > :not(#viewport),body > :not(#app):not(script)').forEach(e=>e.style.display='none');
  const mats=[],names=[],rows=[];let triangles=0;don.traverse(o=>{if(o.isMesh){names.push(o.name);triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;if(o.name.includes('Teeth_row'))rows.push(o.name);mats.push(...(Array.isArray(o.material)?o.material:[o.material]));}});
  if(mats.some(m=>m.map||m.alphaMap))throw Error('Don contains image texture/card');if(rows.length!==3)throw Error('Missing volumetric dental row');
  const bounds=new T.Box3().setFromObject(don,true);let min=Infinity,max=-Infinity;
  for(let i=0;i<96;i++){don.position.z-=.03;animateDon(don,{state:'CHASE',foot:(i/30)%.8},i/30,1/30);const box=new T.Box3().setFromObject(don,true);min=Math.min(min,box.min.y);max=Math.max(max,box.max.y);}
  don.position.set(0,0,0);animateDon(don,{state:'PATROL',...WORLD.doors[0]},0,1);const doorway=new T.Box3().setFromObject(don,true).max.y;animateDon(don,{state:'PATROL'},2.3,1);
  return {triangles,bones:don.art.bones.length,clips:Object.keys(don.art.actions),rows,names,maps:mats.filter(m=>m.map).length,bounds:bounds.getSize(new T.Vector3()).toArray(),minContact:min,maxHeight:max,doorway,drawCalls:names.length};
 });
 assert.ok(metrics.triangles>65000&&metrics.triangles<200000,JSON.stringify(metrics));assert.ok(metrics.minContact>-.025,JSON.stringify(metrics));assert.ok(metrics.maxHeight<3.5);assert.ok(metrics.doorway<2.42,JSON.stringify(metrics));
 console.log('geometry',JSON.stringify(metrics));
 for(const [name,position,target] of [['front',[-.3,1.9,-6.4],[0,1.6,0]],['quarter',[-3.4,2,-4.8],[0,1.6,0]],['back',[2.5,2.1,5.1],[0,1.6,0]],['mouth',[-.36,2.81,-1.25],[-.03,2.80,0]]]){
  await page.evaluate(({position,target})=>{const p=window.preview;p.camera.position.set(...position);p.camera.lookAt(...target);window.draw(p.scene,p.camera);},{position,target});await page.screenshot({path:`test-results/don-reference/${name}.png`,timeout:60000});
 }
 // Inspect actual clip poses rather than claiming animation quality from names.
 for(const [name,time] of [['Walk',.3],['Chase',.62],['Attack',.62]]){
  await page.evaluate(({name,time})=>{const p=window.preview;Object.values(p.don.art.actions).forEach(a=>a.stop());p.don.art.actions[name].reset().play();p.don.art.mixer.update(time);p.don.updateMatrixWorld(true);p.camera.position.set(-2.2,2,-4.9);p.camera.lookAt(0,1.6,0);window.draw(p.scene,p.camera);},{name,time});await page.screenshot({path:`test-results/don-reference/${name}.png`,timeout:60000});
 }
 // Actual WebAudio graph renders near/far/mute offline without a loud test on speakers.
 const audio=await page.evaluate(async()=>{
  const {Sound}=await import('/src/audio.js');
  async function measure(distance,level){
   const s=new Sound(),c=new OfflineAudioContext(2,48000*3,48000);s.ctx=c;s.master=c.createGain();s.master.gain.value=level;
   const limiter=c.createDynamicsCompressor();limiter.threshold.value=-14;limiter.ratio.value=16;s.master.connect(limiter);limiter.connect(c.destination);
   s.noiseBuffer=c.createBuffer(1,48000,48000);let seed=17;const n=s.noiseBuffer.getChannelData(0);for(let i=0;i<n.length;i++){seed=(seed*1664525+1013904223)>>>0;n[i]=seed/2147483648-1;}
   c.listener.positionY.value=2.65;s.donSob({x:distance,z:0,f:0});s.donStep({x:distance,z:0,f:0});
   const buffer=await c.startRendering(),a=buffer.getChannelData(0);let sum=0,peak=0;for(const v of a){sum+=v*v;peak=Math.max(peak,Math.abs(v));}return {rms:Math.sqrt(sum/a.length),peak,stats:s.stats};
  }
  return {near:await measure(2,.3),far:await measure(22,.3),muted:await measure(2,0)};
 });
 assert.ok(audio.near.rms>.001);assert.ok(audio.far.rms<audio.near.rms*.4);assert.equal(audio.muted.peak,0);assert.ok(audio.near.peak<1);metrics.audio=audio;
 // Enter actual play, walk using keyboard, then let the authoritative catch path
 // activate the live 3D scare and a single scream (rather than calling UI directly).
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);
 await page.evaluate(async()=>{const v=window.__kh.view;window.draw=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;});
 await page.click('#solo');await page.waitForFunction(()=>document.pointerLockElement);
 await page.evaluate(()=>{const h=window.__kh;h.sound.stopBriefing();Object.assign(h.game.players.local,{x:30,z:24,f:2,y:10,yaw:0,invulnerable:999});Object.assign(h.game.don,{x:30,z:19,f:2,y:10,yaw:Math.PI,state:'PATROL',pauseUntil:h.game.time+50});});
 await page.keyboard.down('KeyW');await page.waitForFunction(()=>window.__kh.game.players.local.z<23.6);await page.keyboard.up('KeyW');
 await page.evaluate(()=>{const v=window.__kh.view;v.camera.position.set(30,1.7+10,24);v.camera.lookAt(30,2.4+10,19);v.flash.position.copy(v.camera.position);v.flash.target.position.set(30,12,19);v.flash.visible=true;window.draw(v.scene,v.camera);});await page.screenshot({path:'test-results/don-reference/encounter.png',timeout:60000});
 await page.evaluate(()=>{const h=window.__kh,p=h.game.players.local;h.game.catch(p);h.game.tick(.025);});await page.waitForFunction(()=>window.__kh.view.scareTime!==null);
 await page.evaluate(()=>{const v=window.__kh.view;v.donScare.render({render:window.draw,getSize:t=>v.renderer.getSize(t)},.60,.1,true);});
 assert.equal(await page.locator('#scare img').count(),0);await page.screenshot({path:'test-results/don-reference/scare.png',timeout:60000});
 await page.waitForSelector('#ending:not(.hidden)',{timeout:15000});assert.equal(await page.evaluate(()=>window.__kh.sound.stats.screams),1);
 assert.deepEqual(errors,[]);await writeFile('test-results/don-reference/metrics.json',JSON.stringify({...metrics,errors},null,2));console.log('DON_REFERENCE_PASS');
}finally{await browser?.close();await server.close();}
