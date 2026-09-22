import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0,strictPort:false}});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:1000,height:760}}),errors=[];page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test`,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);
 await page.evaluate(async()=>{const v=window.__kh.view;window.render=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;window.__kh.sound.start=async()=>{};});
 await page.click('#solo');await page.waitForFunction(()=>!!document.pointerLockElement);
 const metrics=await page.evaluate(async()=>{
  const v=window.__kh.view,T=await import('/node_modules/three/build/three.module.js'),{animateDon}=await import('/src/don-model.js');
  const denis=v.storyView.denis.art;if(!denis)throw Error(JSON.stringify(v.storyView.denis.mesh.userData));
  document.querySelectorAll('#app > :not(#viewport),body > :not(#app):not(script)').forEach(e=>e.style.display='none');
  v.update=()=>{};window.__kh.game.tick=()=>{};window.animateDon=animateDon;
  denis.shell.updateWorldMatrix(true,true);let maxError=0,movement=0;const snapshots=denis.attachments.map(a=>({a,relative:new T.Matrix4().copy(a.bone.matrixWorld).invert().multiply(a.object.matrixWorld),last:a.object.getWorldPosition(new T.Vector3())}));
  for(let i=0;i<120;i++){
   denis.mixer.update(1/30);denis.shell.updateMatrixWorld(true);
   for(const q of snapshots){const current=new T.Matrix4().copy(q.a.bone.matrixWorld).invert().multiply(q.a.object.matrixWorld);maxError=Math.max(maxError,...current.elements.map((x,k)=>Math.abs(x-q.relative.elements[k])));movement=Math.max(movement,q.a.object.getWorldPosition(new T.Vector3()).distanceTo(q.last));}
  }
  if(maxError>1e-5||movement<.001)throw Error(`attachment drift=${maxError}, movement=${movement}`);
  const scene=new T.Scene();scene.background=new T.Color(0x182320);scene.add(new T.HemisphereLight(0xb9c8b9,0x30342d,1.3));const key=new T.DirectionalLight(0xffd7b0,3);key.position.set(-3,4,-4);scene.add(key);const rim=new T.DirectionalLight(0x709e9b,2);rim.position.set(3,3,4);scene.add(rim);const camera=new T.PerspectiveCamera(42,1000/760,.1,100);camera.position.set(-3,2.2,-5);camera.lookAt(0,1.5,0);
  const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({color:0x364039}));floor.rotation.x=-Math.PI/2;scene.add(floor);
  window.preview={scene,camera,T};
  const don=v.monster;don.removeFromParent();don.position.set(0,0,0);don.rotation.set(0,0,0);don.visible=true;scene.add(don);for(let i=0;i<30;i++)animateDon(don,{state:'PATROL'},i/30,1/30);
  const body=don.art.meshes.find(m=>m.geometry.attributes.position.count>1000),vertex=new T.Vector3();body.skeleton.update();const rest=[];for(let i=0;i<body.geometry.attributes.position.count;i+=10){body.getVertexPosition(i,vertex);rest.push(vertex.clone());}
  don.art.actions.Idle.stop();don.art.actions.Walk.play();don.art.mixer.update(.4);don.updateMatrixWorld(true);body.skeleton.update();let deformation=0;for(let i=0,k=0;i<body.geometry.attributes.position.count;i+=10,k++){body.getVertexPosition(i,vertex);deformation=Math.max(deformation,vertex.distanceTo(rest[k]));}if(deformation<.015)throw Error('Don clips do not deform mesh');don.art.actions.Walk.stop();don.art.actions.Idle.play();don.art.mixer.update(0);
  const {installColleague,animateColleague}=await import('/src/horror-assets.js');
  const colleague=v.makeTeammate({id:'art-peer',name:'КОЛЛЕГА',shirtColor:0x537875});await installColleague(colleague);if(!colleague.art)throw Error('Colleague skin failed');
  colleague.mesh.removeFromParent();colleague.mesh.visible=false;scene.add(colleague.mesh);window.preview.colleague=colleague;window.preview.animateColleague=animateColleague;
  animateColleague(colleague,{moving:true,sprinting:true},.1);
  if(colleague.art.current!=='Run'||colleague.lamp.parent!==colleague.flashArm||colleague.art.sockets.length!==3)throw Error('Colleague animation/socket mismatch');
  const weights=don.art.meshes.every(m=>m.geometry.attributes.skinWeight.count===m.geometry.attributes.position.count);
  return {colleagueClips:Object.keys(colleague.art.actions),maxAttachmentError:maxError,animatedMovement:movement,attachments:denis.attachments.map(a=>[a.object.name,a.bone.name]),donBones:don.art.bones.length,donClips:Object.keys(don.art.actions),deformation,weights};
 });
 assert.equal(metrics.weights,true);
 const shot=async name=>{await page.evaluate(()=>{const p=window.preview;window.render(p.scene,p.camera);});await page.screenshot({path:`test-results/upgrade-${name}.png`,timeout:60000});};
 await shot('don-idle');
 await page.evaluate(()=>{const v=window.__kh.view;for(let i=0;i<40;i++){v.monster.position.z-=.035;window.animateDon(v.monster,{state:'CHASE'},i/30,1/30);}v.monster.position.z=0;});await shot('don-chase');
 await page.evaluate(()=>{const v=window.__kh.view;for(let i=0;i<17;i++)window.animateDon(v.monster,{state:'CHASE',attack:.5},i/30,1/30);});await shot('don-attack');
 await page.evaluate(()=>{const v=window.__kh.view;v.monster.visible=false;const d=v.storyView.denis.mesh;d.removeFromParent();d.position.set(0,0,0);d.rotation.set(0,0,0);d.visible=true;window.preview.scene.add(d);window.preview.camera.position.set(-1.7,1.5,-3);window.preview.camera.lookAt(0,1.1,0);});
 await shot('denis-idle-a');await page.evaluate(()=>window.__kh.view.storyView.denis.art.mixer.update(.7));await shot('denis-idle-b');
 await page.evaluate(()=>{const p=window.preview;window.__kh.view.storyView.denis.mesh.visible=false;p.colleague.mesh.visible=true;for(let i=0;i<12;i++)p.animateColleague(p.colleague,{moving:true},1/30);});await shot('colleague-walk');await page.evaluate(()=>window.preview.colleague.mesh.visible=false);
 for(const kind of ['rack','desk']){
  await page.evaluate(async kind=>{const v=window.__kh.view,p=window.preview;v.storyView.denis.mesh.visible=false;if(p.prop)p.prop.visible=false;const g=new p.T.Group();p.scene.add(g);v.prop(g,{x:0,z:0,f:3,kind,rot:0});await Promise.all(v.assetTasks);p.prop=g;p.camera.position.set(-2.4,1.7,-3.4);p.camera.lookAt(0,kind==='rack'?1.3:.75,0);},kind);await shot(`furniture-${kind}`);
 }
 // A fresh page retains the complete level. Setup only at the service exit;
 // the exit, walk and anchor below use real keys and authoritative simulation.
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);await page.evaluate(async()=>{const v=window.__kh.view;window.render=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;window.__kh.sound.start=async()=>{};});await page.click('#solo');
 await page.evaluate(async()=>{const g=window.__kh.game,{beginSiege,startFire,FIRE}=await import('/shared/fire.js');beginSiege(g);startFire(g,null);g.fire.patch='dropped';g.fire.extinguished=10;g.fire.deadline=g.time+10000;g.updateDon=()=>{};g.recoverDon=()=>{};Object.assign(g.players.local,FIRE.exit,{testMode:true});});
 await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('наружу'));await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.__kh.game.players.local.escaped);await page.keyboard.up('KeyE');await page.waitForFunction(()=>!window.__kh.game.players.local.transition);
 await page.keyboard.press('KeyM');await page.waitForFunction(()=>document.querySelector('#map-title').textContent==='СЛУЖЕБНЫЙ ДВОР');await page.screenshot({path:'test-results/upgrade-yard-map.png'});await page.keyboard.press('KeyM');
 const outside=await page.evaluate(()=>({x:window.__kh.game.players.local.x,z:window.__kh.game.players.local.z}));assert.ok(Math.abs(outside.x-54)<.1&&outside.z>50);
 const sceneShot=async(name,position,target)=>{await page.evaluate(({position,target})=>{const v=window.__kh.view;v.camera.position.set(...position);v.camera.lookAt(...target);window.render(v.scene,v.camera);}, {position,target});await page.screenshot({path:`test-results/upgrade-${name}.png`,timeout:60000});};
 await sceneShot('south-exit',[57,2.2,54],[54,1.7,48]);
 // Main's camera yaw after exit points to anchor. Derive actual screen-relative
 // movement keys from that yaw rather than teleporting the player.
 const walk=async(x,z)=>{
  for(let n=0;n<240;n++){
   const p=await page.evaluate(()=>{const p=window.__kh.game.players.local;return {x:p.x,z:p.z,yaw:p.yaw};});const dx=x-p.x,dz=z-p.z;if(Math.hypot(dx,dz)<.4)return;
   const side=Math.cos(p.yaw)*dx-Math.sin(p.yaw)*dz,back=Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz;const key=Math.abs(side)>Math.abs(back)?(side>0?'KeyD':'KeyA'):(back>0?'KeyS':'KeyW');await page.keyboard.down(key);
   await page.waitForFunction(({x,z})=>Math.hypot(window.__kh.game.players.local.x-x,window.__kh.game.players.local.z-z)>.24,{x:p.x,z:p.z},{timeout:7000});await page.keyboard.up(key);
  }throw Error('Walk failed to reach '+x+','+z);
 };
 await walk(64,51);await sceneShot('street-corner',[65,2.4,53],[62,4,38]);await walk(64,17.8);
 await page.waitForFunction(()=>document.querySelector('#interact').textContent.includes('Закрепить'));await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.__kh.game.fire.anchored);await page.keyboard.up('KeyE');await sceneShot('east-window',[68,3.3,21],[60,10.8,16.8]);
 await page.evaluate(()=>{const v=window.__kh.view;v.update=()=>{};v.fireView.yard.visible=false;v.groups.forEach((g,i)=>g.visible=i===3);v.localLight.intensity=12;v.localLight.distance=12;v.localLight.position.set(9,17,7);v.flash.visible=false;});await sceneShot('server-racks',[10.8,16.65,7],[9,16.5,4.8]);
 assert.deepEqual(errors,[]);await writeFile('test-results/upgrade-metrics.json',JSON.stringify({...metrics,outside,route:'real E exit -> real WASD southeast corner -> real WASD east window -> real E anchor',errors},null,2));console.log(JSON.stringify({ok:true,...metrics,errors}));
}finally{await browser?.close();await server.close();}
