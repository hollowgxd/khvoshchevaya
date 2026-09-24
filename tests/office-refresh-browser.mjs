import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('test-results/office-refresh',{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:800,height:700}}),errors=[];
 page.setDefaultTimeout(180000);page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?test`,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__kh?.view);
 const result=await page.evaluate(async()=>{
  const v=window.__kh.view;window.draw=v.renderer.render.bind(v.renderer);v.renderer.render=()=>{};await v.assetsReady;await v.lightmapReady;v.update=()=>{};
  const T=await import('/node_modules/three/build/three.module.js'),{WORLD}=await import('/shared/world.js');
  const props=[];v.scene.traverse(o=>{if(o.userData.assetError)throw Error(o.userData.assetError);if(o.name.startsWith('office-')||o.name.startsWith('equipment-'))props.push(o);});
  if(props.length!==WORLD.props.length)throw Error(`Not all furniture replaced: ${props.length}/${WORLD.props.length}`);
  const fallbacks=[];v.scene.traverse(o=>{if(o.name.startsWith('fallback-')&&o.visible)fallbacks.push(o.name);});
  if(fallbacks.length)throw Error('Fallback still visible '+fallbacks.join(','));
  if(v.surfaces.get('floor').pbrSource)throw Error('Floor still uses patterned scan');
  const scene=new T.Scene();scene.background=new T.Color(0x172020);scene.add(new T.HemisphereLight(0xd4e0ed,0x504432,2));const light=new T.DirectionalLight(0xffe8cf,3);light.position.set(-3,5,-4);scene.add(light);
  const ground=new T.Mesh(new T.PlaneGeometry(15,15),new T.MeshStandardMaterial({color:0x60665e,roughness:.9}));ground.rotation.x=-Math.PI/2;scene.add(ground);
  const camera=new T.PerspectiveCamera(44,800/700,.03,100);camera.position.set(-2,2.1,-3.5);camera.lookAt(0,1,0);
  document.querySelectorAll('#app > :not(#viewport),body > :not(#app):not(script)').forEach(e=>e.style.display='none');
  window.showroom={scene,camera,props,T,current:null};
  return {props:props.length,kinds:[...new Set(WORLD.props.map(p=>p.kind))],floorPattern:v.surfaces.get('floor').pbrSource??'worn-concrete',errors:[]};
 });
 for(const name of ['equipment-accountdesk','equipment-rack','office-locker','equipment-printer','equipment-basin','office-sofa']){
  await page.evaluate(name=>{const s=window.showroom;if(s.current)s.scene.remove(s.current);const prop=s.props.find(o=>o.name===name).clone(true);prop.position.set(0,0,0);prop.rotation.set(0,0,0);s.scene.add(prop);s.current=prop;window.draw(s.scene,s.camera);},name);
  await page.screenshot({path:`test-results/office-refresh/${name}.png`,timeout:60000});
 }
 await page.evaluate(async()=>{
  const s=window.showroom,v=window.__kh.view; s.scene.remove(s.current);const d=v.monster;d.removeFromParent();d.position.set(0,0,0);d.rotation.set(0,0,0);d.visible=true;s.scene.add(d);s.current=d;s.camera.position.set(-3,2.3,-4.5);s.camera.lookAt(0,1.15,0);
  const {animateDon}=await import('/src/don-model.js');s.animateDon=animateDon;
 });
 for(let frame=0;frame<8;frame++){
  const m=await page.evaluate(frame=>{
   const s=window.showroom,d=s.current;
   for(let i=0;i<3;i++){const t=(frame*3+i)/30;d.position.z-=.03;s.animateDon(d,{state:'CHASE',foot:t%.4},t,1/30);} if(frame===0) for(let i=0;i<12;i++){d.position.z-=.03;s.animateDon(d,{state:'CHASE'},i/30,1/30);}
   d.position.z=0;const box=new s.T.Box3().setFromObject(d,true);window.draw(s.scene,s.camera);
   const tongue=d.art.bones.find(b=>/Tongue.*base/i.test(b.name));return {height:box.max.y,min:box.min.y,clip:d.art.current,tongue:!!tongue};
  },frame);assert.equal(m.clip,'Chase');assert.ok(m.tongue);assert.ok(m.min>-.05);assert.ok(m.height<2.5);result['crawl'+frame]=m;
  await page.screenshot({path:`test-results/office-refresh/crawl-${frame}.png`,timeout:60000});
 }
 assert.deepEqual(errors,[]);await writeFile('test-results/office-refresh/metrics.json',JSON.stringify(result,null,2));console.log('OFFICE_REFRESH_PASS',JSON.stringify(result));
}finally{await browser?.close();await server.close();}
