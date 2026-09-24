import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='test-results/functional-office';await mkdir(out,{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false}});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:960,height:640}});page.setDefaultTimeout(180000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__kh?.view);await page.evaluate(async()=>{const v=window.__kh.view;window.draw=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;});
 await page.click('#solo');await page.waitForFunction(()=>window.__kh.game?.phase==='playing');
 const summary=await page.evaluate(async()=>{
  const v=window.__kh.view,g=window.__kh.game;window.tickOriginal=g.tick.bind(g);g.tick=()=>{};window.update=v.update.bind(v);v.update=()=>{};
  window.T=await import('/node_modules/three/build/three.module.js');window.world=(await import('/shared/world.js')).WORLD;
  g.open=Object.fromEntries(world.doors.map(d=>[d.id,true]));g.fragments=[];g.key=true;
  const models=[],props=[],fallback=[];v.scene.traverse(o=>{if(o.userData.assetError)throw Error(o.userData.assetError);if(o.userData.licensedAsset)models.push(o.userData.licensedAsset);if((o.name.startsWith('equipment-')||o.name.startsWith('office-'))&&!function basement(a){return a&&(a.name==='basement-p'||basement(a.parent));}(o))props.push(o.name);if(o.name.startsWith('fallback-')&&o.visible)fallback.push(o.name);});
  document.querySelector('#hud').style.display='none';
  return {props:props.length,expected:world.props.length,models:[...new Set(models)],fallback,rooms:world.rooms};
 });assert.equal(summary.props,summary.expected);assert.deepEqual(summary.fallback,[]);
 for(const name of ['industrial_microscope','drill_press_01','Camera_01','cardboard_box_01'])assert.ok(summary.models.includes('ph-'+name));
 const views=[
 ['warehouse',0,19,16.5,9,6],['production',0,54,15,43,7],
 ['accounting',1,20,16,10,7],['meeting',1,42,16,49,8],
 ['development',2,20,16,10,8],['servers',2,56,15,45,7],
 ['studio',3,20,16,8,7],['attic',3,54,44,45,34]
 ];
 for(const [name,f,x,z,tx,tz] of views){
  await page.evaluate(({f,x,z,tx,tz})=>{const v=window.__kh.view,g=window.__kh.game,p=g.players.local;Object.assign(p,{f,y:f*5,x,z,hidden:null,yaw:Math.atan2(x-tx,z-tz),pitch:-.15,flash:true});window.update(g.snapshot(),p,1,0);window.draw(v.scene,v.camera);},{f,x,z,tx,tz});
  await page.screenshot({path:`${out}/${name}.png`,timeout:60000});console.log('CAPTURED',name);
 }
 // Actual E interactions from an approachable closet; inspect physical visibility.
 await page.evaluate(()=>{const g=window.__kh.game,h=world.hides[0];Object.assign(g.players.local,{f:h.f,y:0,x:h.x,z:h.z-1.25,yaw:0,pitch:0,hidden:null});g.tick=window.tickOriginal||(()=>{});});
 // E is delivered through the live input loop and authoritative simulation.
 await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.__kh.game.inputs.local?.interact===true);
 await page.waitForFunction(()=>!!window.__kh.game.players.local.hidden);await page.keyboard.up('KeyE');
 const grille=await page.evaluate(()=>{
  const v=window.__kh.view,g=window.__kh.game,p=g.players.local;if(!p.hidden)throw Error('Hide input failed');window.update(g.snapshot(),p,1,0);
  const root=v.hides.get(p.hidden);v.scene.updateMatrixWorld(true);
  const origin=v.camera.position.clone(),ray=new T.Raycaster(),hit=(x,y,z)=>{ray.set(origin,new T.Vector3(x,y,z).normalize());return ray.intersectObject(root,true)[0]?.distance??100;};
  const result={hidden:p.hidden,closed:root.userData.door.rotation.y,slit:hit(.08,-.002,-1),above:hit(0,.7,-1),side:hit(1,0,0),below:hit(0,-.6,-1)};
  window.draw(v.scene,v.camera);return result;
 });assert.equal(grille.closed,0);assert.ok(grille.slit>1,JSON.stringify(grille));assert.ok(grille.above<1&&grille.side<1&&grille.below<1,JSON.stringify(grille));
 await page.screenshot({path:`${out}/inside-locker.png`});
 await page.keyboard.down('KeyE');await page.waitForFunction(()=>window.__kh.game.inputs.local?.interact===true);await page.waitForFunction(()=>window.__kh.game.players.local.hidden===null);await page.keyboard.up('KeyE');assert.equal(await page.evaluate(()=>window.__kh.game.players.local.hidden),null);
 assert.deepEqual(errors,[]);await writeFile(`${out}/report.json`,JSON.stringify({...summary,grille,errors},null,2));console.log('FUNCTIONAL_OFFICE_PASS',JSON.stringify(grille));
}finally{await browser?.close();await server.close();}
