import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:800,height:650}}),errors=[];page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test`,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);await page.evaluate(()=>{const v=window.__kh.view;window.realRender=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};window.__kh.sound.start=async()=>{};});
 await page.click('#solo');await page.waitForFunction(()=>!!document.pointerLockElement);
 await page.locator('.chat-toggle').waitFor({state:'visible'});await page.keyboard.press('Enter');await page.locator('#room-chat input').waitFor({state:'visible'});assert.equal(await page.locator('#pause').isVisible(),false);
 const before=await page.evaluate(()=>({...window.__kh.game.players.local}));await page.locator('#room-chat input').pressSequentially('wasd');await page.keyboard.press('Enter');await page.waitForFunction(()=>window.__kh.state.chatMessages.length===1);
 assert.equal(await page.locator('.chat-messages').innerText(),'Хвощер: wasd');const after=await page.evaluate(()=>window.__kh.game.players.local);assert.equal(before.x,after.x);assert.equal(before.z,after.z);
 await page.locator('#room-chat input').fill('<img src=x onerror=alert(1)>');await page.keyboard.press('Enter');assert.equal(await page.locator('.chat-messages img').count(),0);
 await page.locator('#room-chat input').fill('/whosurdaddy');await page.keyboard.press('Enter');await page.waitForFunction(()=>window.__kh.game.players.local.testMode);assert.equal(await page.locator('.chat-messages').innerText().then(t=>t.includes('/whosurdaddy')),false);
 await page.screenshot({path:'test-results/chat-test-mode.png'});await page.locator('.chat-close').click();await page.waitForFunction(()=>!!document.pointerLockElement);console.log('chat keyboard, escaping, private command and control restore: OK');
 const metrics=await page.evaluate(async()=>{
  const THREE=await import('/node_modules/three/build/three.module.js'),{createDon,animateDon}=await import('/src/don-model.js');
  window.__kh.game.tick=()=>{};const view=window.__kh.view;view.update=()=>{};document.querySelectorAll('#app > :not(#viewport),body > :not(#app):not(script)').forEach(e=>e.style.display='none');
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x101a17);scene.add(new THREE.HemisphereLight(0xccdfcf,0x17231b,2));const key=new THREE.DirectionalLight(0xe3d7b5,3);key.position.set(-3,5,-4);scene.add(key);const rim=new THREE.DirectionalLight(0x83b3a8,2);rim.position.set(3,3,2);scene.add(rim);
  const don=createDon();await don.assetReady;assertAsset(don);function assertAsset(don){if(!don.cavity||don.userData.assetError)throw Error('Don imported cavity failed to load');}scene.add(don);const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshStandardMaterial({color:0x25342d,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.02;scene.add(floor);
  const camera=new THREE.PerspectiveCamera(43,800/650,.1,100);window.donPreview={scene,don,camera,animateDon};
  await new Promise((resolve,reject)=>{let tries=0;const check=()=>{let loaded=false;don.traverse(o=>{if(o.isMesh&&o.material.map?.image?.naturalWidth>500)loaded=true;});if(loaded)resolve();else if(++tries>200)reject(Error('face texture not loaded'));else setTimeout(check,25);};check();});
  let triangles=0,meshes=0;don.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;meshes++;}});
  let min=Infinity,max=-Infinity;for(let i=0;i<90;i++){don.position.z=-i*.035;animateDon(don,{state:'CHASE'},i/30,1/30);don.updateMatrixWorld(true);for(const a of [...don.arms.map(a=>a.hand),...don.legs.map(a=>a.foot)]){const box=new THREE.Box3().setFromObject(a);min=Math.min(min,box.min.y);}max=Math.max(max,new THREE.Box3().setFromObject(don).max.y);}don.position.set(0,0,0);animateDon(don,{state:'PATROL'},0,1);
  const {WORLD}=await import('/shared/world.js');animateDon(don,{state:'PATROL',...WORLD.doors[0]},0,1);don.updateMatrixWorld(true);const doorwayHeight=new THREE.Box3().setFromObject(don).max.y;animateDon(don,{state:'PATROL'},0,1);return {triangles,meshes,minContact:min,maxHeight:max,doorwayHeight};
 });assert.ok(metrics.minContact>=-.015,JSON.stringify(metrics));assert.ok(metrics.maxHeight<3.6);assert.ok(metrics.doorwayHeight<2.42,JSON.stringify(metrics));assert.ok(metrics.triangles<65000);
 for(const [name,position]of [['front',[0,2.1,-6]],['three-quarter',[-4,2.3,-5]],['back',[3,2.2,5]]]){await page.evaluate(pos=>{const p=window.donPreview;p.camera.position.set(...pos);p.camera.lookAt(0,1.65,0);window.realRender(p.scene,p.camera);},position);await page.screenshot({path:`test-results/don-${name}.png`});}
 assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,metrics,errors}));
}finally{await browser?.close();await server.close();}
