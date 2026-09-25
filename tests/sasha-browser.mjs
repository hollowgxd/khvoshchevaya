import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='test-results/sasha';await mkdir(out,{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});
server.middlewares.use('/__sasha_preview',(_q,r)=>{r.setHeader('Content-Type','text/html');r.end('<html><body style="margin:0;background:#111"><canvas id="c"></canvas></body></html>');});
await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:720,height:900}});page.setDefaultTimeout(180000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const base=`http://127.0.0.1:${server.httpServer.address().port}`;await page.route('**/__sasha_preview',route=>route.fulfill({contentType:'text/html',body:'<html><body style="margin:0;background:#111"><canvas id="c"></canvas></body></html>'}));await page.goto(base+'/__sasha_preview');
 const report=await page.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js'),{fittedAsset}=await import('/src/horror-assets.js');
  const asset=await fittedAsset('sasha-rigged',[1.3,2.32,.7],Math.PI,{uniform:true,preserveMaterials:true});
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#c'),antialias:true,preserveDrawingBuffer:true});renderer.setSize(720,900);renderer.setPixelRatio(1);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
  const scene=new T.Scene();scene.background=new T.Color(0x11131a);scene.add(new T.HemisphereLight(0xc5c5e3,0x38302a,2));const key=new T.DirectionalLight(0xe5d5c4,3.3);key.position.set(-3,5,-4);scene.add(key);const rim=new T.DirectionalLight(0x9b94d0,3);rim.position.set(3,3,2);scene.add(rim);
  scene.add(asset.root);const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({color:0x25272b,roughness:.85}));floor.rotation.x=-Math.PI/2;floor.position.y=-.015;scene.add(floor);
  const camera=new T.PerspectiveCamera(34,720/900,.02,100);camera.position.set(0,1.55,-5.4);camera.lookAt(0,1.19,0);
  const mixer=new T.AnimationMixer(asset.model),actions={};for(const clip of asset.clips)actions[clip.name]=mixer.clipAction(clip);actions.Idle.play();mixer.update(0);
  let tris=0;const bones=[],meshes=[];asset.model.traverse(o=>{if(o.isBone)bones.push(o.name);if(o.isMesh){tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;if(!o.isSkinnedMesh)throw Error('Unskinned mesh '+o.name);meshes.push(o.name);}});
  window.preview={T,asset,renderer,scene,camera,mixer,actions};return {triangles:tris,bones,meshes,clips:Object.keys(actions),dimensions:new T.Box3().setFromObject(asset.root,true).getSize(new T.Vector3()).toArray()};
 });
 assert.equal(report.clips.length,9);assert.ok(report.bones.length>=20);assert.ok(report.triangles<120000);assert.ok(report.meshes.some(n=>n.includes('rose')));
 for(const [name,angle,clip,time]of [['front',0,'Idle',0],['side',Math.PI/2,'Idle',0],['back',Math.PI,'Idle',0],['walk',-.35,'Walk',.4],['run',-.35,'Run',.25],['attack',-.35,'Attack',.6],['stunned',-.35,'Stunned',1],['weld',-.35,'Weld',1],['cool',-.35,'Cool',1],['revive',-.35,'Revive',1],['talk',-.35,'Talk',1]]){
  await page.evaluate(({angle,clip,time})=>{const p=window.preview;p.mixer.stopAllAction();p.actions[clip].reset().play();p.mixer.update(time);p.asset.root.rotation.y=angle;p.renderer.render(p.scene,p.camera);},{angle,clip,time});await page.screenshot({path:`${out}/${name}.png`,timeout:90000});console.log('CAPTURE',name);
 }
 // Real view integration: same model and authoritative state selects every role.
 await page.goto(base+'/?test');await page.waitForFunction(()=>window.__kh?.view);
 const integration=await page.evaluate(async()=>{
  const v=window.__kh.view;window.draw=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;
  const {animateStoryAssets}=await import('/src/horror-assets.js');const sv=v.storyView,art=sv.sasha.art;if(sv.sasha.mesh.userData.assetError)throw Error(sv.sasha.mesh.userData.assetError);window.releaseUpdate=v.update.bind(v);v.update=()=>{};
  const cases=[['Talk','cinematic',3,{},{}],['Weld','cinematic',18,{},{}],['Stunned','cinematic',29,{},{}],['Idle','hunt',1,{state:'PATROL'},{}],['Attack','hunt',1,{attack:.3},{}],['Cool','collect',1,{state:'ALLY'},{ally:true,acReadyAt:181,coolingUntil:11}],['Revive','collect',1,{state:'ALLY'},{ally:true,revive:2}],['Walk','collect',1,{state:'ALLY',stair:{to:1}},{ally:true}],['Run','hunt',1,{state:'CHASE',stair:{to:1}},{}]];const results=[];
  let t=0;for(const [expected,stage,time,a,b]of cases){t+=.2;animateStoryAssets(sv,{x:30,z:24,...a},t,false,{time,story:{stage,startedAt:0},basement:b});if(art.current!==expected)throw Error(`${expected}: got ${art.current}`);results.push(art.current);}
  // Compare actual skinned positions across clip phases, not just track names.
  const mesh=art.meshes.find(o=>o.name.includes('canvas')),vector=new (await import('/node_modules/three/build/three.module.js')).Vector3();
  function points(time){art.mixer.stopAllAction();art.actions.Walk.reset().play();art.mixer.update(time);art.shell.updateMatrixWorld(true);mesh.skeleton.update();const pts=[];for(let i=0;i<mesh.geometry.attributes.position.count;i+=41){mesh.getVertexPosition(i,vector);pts.push(vector.clone());}return pts;}
  const first=points(0),second=points(.4),deformation=Math.max(...first.map((p,i)=>p.distanceTo(second[i])));if(deformation<.05)throw Error('Sasha skin does not deform');
  return {asset:sv.sasha.mesh.userData.asset,selected:results,deformation,contactSamples:art.contacts.reduce((n,c)=>n+c.indices.length,0)};
 });
 await page.click('#solo');await page.waitForFunction(()=>window.__kh.game?.phase==='playing');
 await page.evaluate(()=>{const h=window.__kh,v=h.view,s=h.game.snapshot(),p={...s.players.local,x:30,z:25,f:0,y:0,yaw:0,pitch:0,flash:true};s.story.stage='hunt';s.story.sasha={...s.don,x:30,z:21,f:0,y:0,yaw:Math.PI,state:'PATROL',attack:0,stunnedUntil:0,stair:null,transition:null};s.don={...s.don,x:15,z:10};window.releaseUpdate(s,p,.016,2);v.camera.position.set(30,1.6,25);v.camera.lookAt(30,1.25,21);v.flash.position.copy(v.camera.position);v.flash.target.position.set(30,1.25,21);window.draw(v.scene,v.camera);});
 await page.screenshot({path:`${out}/office.png`,timeout:90000});
 assert.deepEqual(errors,[]);await writeFile(`${out}/report.json`,JSON.stringify({...report,integration,errors},null,2));console.log('SASHA_PASS',JSON.stringify(integration));
}finally{await browser?.close();await server.close();}
