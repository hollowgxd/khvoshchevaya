import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:900,height:700}}),errors=[];page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test`,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);
 const metrics=await page.evaluate(async()=>{
  const v=window.__kh.view;window.renderFrame=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;
  const sv=v.storyView;if(!v.monster.art||!sv.sasha.art||!sv.denis.art)throw Error('Character fallback still active: '+JSON.stringify([v.monster.userData,sv.sasha.mesh.userData,sv.denis.mesh.userData]));if(sv.sasha.art.bones.length<4)throw Error('Sasha skeleton missing');
  let props=0;v.scene.traverse(o=>{if(o.userData.assetError)throw Error(o.userData.assetError);if(o.userData.ready)props++;});if(props<8)throw Error('Office replacements missing');
  const T=await import('/node_modules/three/build/three.module.js');
  const scene=new T.Scene();scene.background=new T.Color(0x101917);scene.add(new T.HemisphereLight(0xb6cdc5,0x26231d,1.4));const key=new T.DirectionalLight(0xe7ddc4,3);key.position.set(-3,5,-4);scene.add(key);const rim=new T.DirectionalLight(0x4b8079,2);rim.position.set(3,3,3);scene.add(rim);
  const floor=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshStandardMaterial({color:0x26322f,roughness:1}));floor.rotation.x=-Math.PI/2;scene.add(floor);
  const camera=new T.PerspectiveCamera(43,900/700,.1,60);camera.position.set(0,2.1,-6.8);camera.lookAt(0,1.6,0);
  const actors=[v.monster,sv.sasha.mesh,sv.denis.mesh];v.update=()=>{};actors.forEach(o=>{o.removeFromParent();o.position.set(0,0,0);o.rotation.set(0,0,0);o.visible=false;scene.add(o);});
  document.querySelectorAll('#app > :not(#viewport),body > :not(#app):not(script)').forEach(e=>e.style.display='none');window.artPreview={scene,camera,actors};
  return {props,sashaBones:sv.sasha.art.bones.map(b=>b.bone.name),donAsset:v.monster.userData.asset};
 });
 for(const [i,name]of ['don','sasha','denis'].entries()){
  await page.evaluate(i=>{const p=window.artPreview;p.actors.forEach((o,n)=>o.visible=n===i);window.renderFrame(p.scene,p.camera);},i);await page.screenshot({path:`test-results/adapted-${name}.png`,timeout:60000});
 }
 // Exercise actual audio graphs offline, including limiter and disconnect paths.
 const audio=await page.evaluate(async()=>{
  const {Sound}=await import('/src/audio.js'),sound=new Sound();await sound.start();sound.setVolume(.2);sound.sashaStep({x:1,z:1,f:0});sound.donStep({x:2,z:0,f:0});sound.howl({x:0,z:0,f:0},0);sound.scream();
  const analyser=sound.ctx.createAnalyser();sound.master.connect(analyser);await new Promise(r=>setTimeout(r,250));const data=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(data);const peak=Math.max(...data.map(Math.abs));sound.setVolume(0);await new Promise(r=>setTimeout(r,700));analyser.getFloatTimeDomainData(data);const mutedPeak=Math.max(...data.map(Math.abs));await sound.ctx.close();return {peak,mutedPeak,stats:sound.stats};
 });assert.ok(audio.peak>0&&Number.isFinite(audio.peak));assert.ok(audio.mutedPeak<audio.peak*.1);assert.equal(audio.stats.sashaSteps,1);assert.equal(audio.stats.screams,1);assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,metrics,audio,errors}));
}finally{await browser?.close();await server.close();}
