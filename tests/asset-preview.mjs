import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:800,height:700}});
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/public/THIRD_PARTY_NOTICES.txt`);
 for(const name of ['don-body','sasha-body','denis','crt','shelf','switch','modem']){
  const data=await page.evaluate(async name=>{
   const T=await import('/node_modules/three/build/three.module.js');
   const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
   const gltf=await new GLTFLoader().loadAsync(`/models/horror/${name}.glb`),root=gltf.scene;
   const scene=new T.Scene();scene.background=new T.Color(0x293238);scene.add(root);
   const box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());root.position.sub(center);root.scale.setScalar(2.7/size.y);root.position.multiplyScalar(2.7/size.y);
   scene.add(new T.HemisphereLight(0xd1dddd,0x3a3630,2));
   const light=new T.DirectionalLight(0xffddba,3);light.position.set(-3,5,4);scene.add(light);
   const camera=new T.PerspectiveCamera(40,800/700,.1,100);camera.position.set(2,1,6);camera.lookAt(0,0,0);
   window.previewRenderer?.dispose();document.body.innerHTML='';const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(800,700);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;document.body.append(renderer.domElement);window.previewRenderer=renderer;renderer.render(scene,camera);
   const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o.name);});return {size:size.toArray(),animations:gltf.animations.map(a=>({name:a.name,duration:a.duration,tracks:a.tracks.length})),bones};
  },name);
  console.log(name,JSON.stringify(data));await page.screenshot({path:`test-results/source-${name}.png`});
 }
}finally{await browser.close();await server.close();}
