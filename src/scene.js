import * as THREE from 'three';
import {Surfaces} from './surfaces.js';
import {buildDoor} from './doors.js';
import {prepareLightmap,attachLightmap,LIGHTMAP_INTENSITY} from './lightmaps.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {WORLD,CELL,CELL_X,SIZE,FLOOR_HEIGHT,POSTER_ASSETS,FLOOR_NAMES} from '../shared/world.js';
const palettes=[{wall:0x777a68,floor:0x464c43,accent:0xb2b785},{wall:0x647577,floor:0x303d3f,accent:0x9db7b6},{wall:0x717252,floor:0x3d4230,accent:0xb1b67b},{wall:0x40575b,floor:0x253235,accent:0x87b8ab}];
// Fixed lighting states: identical on every client and in the offline bake.
const ceilingStyles=[
 {color:0xd4d5ac,power:52,off:'4,4',dim:'16,16'},
 {color:0xb8d4d3,power:52,off:'4,16',dim:'4,10'},
 {color:0xc8c790,power:46,off:'16,4',dim:'4,16'},
 {color:0x9dc4d4,power:46,off:'4,16',dim:'16,10'}
];
export class View{
 constructor(container){
  this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;container.appendChild(this.renderer.domElement);
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x090e0e);this.scene.fog=new THREE.FogExp2(0x101919,.028);this.camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.06,100);this.camera.rotation.order='YXZ';this.scene.add(new THREE.HemisphereLight(0xa4c4be,0x192224,.24));
  this.flash=new THREE.SpotLight(0xf3e6bf,32,24,.52,.7,1.35);this.flash.position.set(0,0,0);this.scene.add(this.flash,this.flash.target);
  this.flash.castShadow=true;this.flash.shadow.mapSize.set(1024,1024);this.flash.shadow.camera.near=.08;this.flash.shadow.camera.far=24;this.flash.shadow.bias=-.00015;this.flash.shadow.normalBias=.025;
  // A very short fill keeps nearby surfaces readable without lighting the room.
  this.localLight=new THREE.PointLight(0xb1c3b0,.25,2.5,2);this.scene.add(this.localLight);
  this.surfaces=new Surfaces(this.renderer);this.materials=new Map();this.posterTextures=new Map();this.unit=new THREE.BoxGeometry(1,1,1);this.groups=[];this.doors=new Map();this.items=new Map();this.hides=new Map();this.teammates=new Map();this.liftSigns=[];this.liftButtons=[];this.liftDoors=[];this.failureSet=false;
  this.ceilingLamps=[];this.lightmapLayouts=[];this.bakedMaterials=[];
  this.build();this.setupLightmaps();this.monster=this.makeDon();this.scene.add(this.monster);this.monster.visible=false;
  window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
 }
 mat(color,emissive=false,surface=null){const key=`${color}-${emissive}-${surface}`;if(!this.materials.has(key))this.materials.set(key,surface&&!emissive?this.surfaces.material(color,surface):new THREE.MeshStandardMaterial({color,roughness:.94,metalness:.05,...(emissive?{emissive:color,emissiveIntensity:.8}:{})}));return this.materials.get(key);}
 box(group,x,y,z,w,h,d,color,emissive=false,surface=null){const geometry=surface&&!emissive?this.surfaces.geometry(this.unit,surface,x,y,z,w,h,d):this.unit;const m=new THREE.Mesh(geometry,this.mat(color,emissive,surface));m.userData.box=true;m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=!emissive;m.receiveShadow=true;group.add(m);return m;}
 // Text faces forward; a solid backing hides the reverse side and gives signs an edge.
 signPanel(texture,w,h){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture,roughness:1}));mesh.receiveShadow=true;
  this.box(mesh,0,0,-.021,w,h,.04,0x34403b);
  return mesh;
 }
 text(text,w=2,h=1.2,bg='#d1cdb6',fg='#252f29'){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384;const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,768,384);c.fillStyle=fg;const digit=/^[1-4]$/.test(text);c.font=digit?'bold 260px monospace':'bold 32px monospace';c.textAlign='center';const lines=text.split('\n');for(let i=0;i<lines.length;i++)c.fillText(lines[i],384,(digit?285:160)+(i-(lines.length-1)/2)*43);c.font='13px monospace';if(!digit)c.fillText('ХВОЩЕВАЯ  /  ВНУТРЕННИЙ ДОКУМЕНТ',384,350);c.strokeStyle=fg;c.strokeRect(22,22,724,340);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return this.signPanel(texture,w,h);
 }
 poster(asset,w=1.15,h=.8){
  let texture=this.posterTextures.get(asset);if(!texture){texture=new THREE.TextureLoader().load(import.meta.env.BASE_URL+asset);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=this.renderer.capabilities.getMaxAnisotropy();this.posterTextures.set(asset,texture);}
  return this.signPanel(texture,w,h);
 }
 build(){for(let f=0;f<4;f++){
  const g=new THREE.Group();g.position.y=f*FLOOR_HEIGHT;this.groups.push(g);this.scene.add(g);const pal=palettes[f];
  this.box(g,30,-.15,24,62,.3,50,pal.floor,false,'floor');this.box(g,30,3.7,24,62,.18,50,0x343e39,false,'ceiling');
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   if(WORLD.floors[f][z][x]==='#'){this.box(g,x*CELL_X,1.8,z*CELL,CELL_X,3.6,CELL,pal.wall,false,'wall');this.box(g,x*CELL_X,.18,z*CELL,CELL_X+.018,.18,CELL+.018,0x323e36);}
  }
  // Ceiling grid and floor expansion joints use long shared geometry.
  for(let n=0;n<21;n++){this.box(g,n*CELL_X,.003,24,.018,.008,48,0x192623);this.box(g,30,.003,n*CELL,60,.008,.018,0x192623);this.box(g,n*CELL_X,3.58,24,.035,.05,48,0x222d2c);}
  for(const [x,z] of [[4,10],[10,10],[16,10],[4,4],[10,4],[16,4],[4,16],[10,16],[16,16]]){
   const style=ceilingStyles[f],key=`${x},${z}`,strength=key===style.off?0:key===style.dim?.35:1;
   const panel=this.box(g,x*CELL_X,3.5,z*CELL,1.7,.08,.35,strength?style.color:0x62695f,!!strength);
   this.box(g,x*CELL_X,3.56,z*CELL,1.9,.08,.5,0x263530);
   if(strength){panel.material=panel.material.clone();panel.material.emissiveIntensity=.8*strength;this.ceilingLamps.push({f,position:new THREE.Vector3(x*CELL_X,f*FLOOR_HEIGHT+3.43,z*CELL),color:style.color,intensity:style.power*strength,material:panel.material,glow:.8*strength});}
  }
  for(const p of WORLD.props.filter(p=>p.f===f))this.prop(g,p);
  for(const d of WORLD.doors.filter(p=>p.f===f)){
   this.doors.set(d.id,buildDoor(this,g,d,pal.wall));
  }
  for(const h of WORLD.hides.filter(p=>p.f===f)){
   const box=new THREE.Group();box.position.set(h.x,0,h.z);g.add(box);this.box(box,0,1.25,.6,1.55,2.5,.08,0x33423c);this.box(box,-.75,1.25,0,.1,2.5,1.2,0x3c5148);this.box(box,.75,1.25,0,.1,2.5,1.2,0x3c5148);this.box(box,0,2.5,0,1.6,.1,1.2,0x3c5148);this.box(box,-.52,1.25,-.55,.4,2.5,.08,0x4b6558);
   const label=this.text(h.kind==='кабинка'?'WC':'ТИХИЙ РЕЖИМ',1,.32,'#59745d','#c2d0b7');label.position.set(0,2.25,-.62);label.rotation.y=Math.PI;box.add(label);this.hides.set(h.id,box);
  }
  for(const stair of WORLD.stairs.filter(p=>p.f===f)){
   const sg=new THREE.Group();sg.position.set(stair.x,0,stair.z);sg.rotation.y=stair.up?-Math.PI/2:Math.PI/2;g.add(sg);
   this.box(sg,-1.05,1.8,0,.18,3.6,2.5,0x555a60);this.box(sg,1.05,1.8,0,.18,3.6,2.5,0x555a60);this.box(sg,0,3.5,0,2.28,.2,2.5,0x555a60);
   for(let k=0;k<8;k++)this.box(sg,0,.09+k*.12,.1+k*.23,1.9,.18+k*.24,.23,0x83868a);
   const door=new THREE.Group();door.position.set(-1,0,-1.35);door.rotation.y=1.15;sg.add(door);this.box(door,1,1.72,0,2,3.4,.14,0x969b9f,false,'metal');this.box(door,1.7,1.25,-.12,.12,.08,.22,0xd9dce0);
   const label=this.text('ЛЕСТНИЦА\n↑ E     Q ↓',1.8,.24,'#555b62','#f0ebe0');label.position.set(0,3.47,-1.28);label.rotation.y=Math.PI;sg.add(label);
   this.box(sg,0,.02,-1.2,2,.025,.18,0xd2bd76);
  }
  const el=WORLD.elevators[f];const cabin=new THREE.Group();cabin.position.set(el.x,0,el.z);g.add(cabin);
  this.box(cabin,0,.03,0,4.6,.06,4.6,0x686e73,false,'metal');this.box(cabin,-2.3,1.5,0,.14,3,4.6,0x81868b,false,'metal');this.box(cabin,2.3,1.5,0,.14,3,4.6,0x81868b,false,'metal');this.box(cabin,0,1.5,-2.3,4.6,3,.14,0x6d747a,false,'metal');this.box(cabin,0,3,0,4.6,.1,4.6,0xa4a8a5);
  this.box(cabin,0,2.92,0,2,.03,.5,0xded2b3,true);this.ceilingLamps.push({f,position:new THREE.Vector3(el.x,f*FLOOR_HEIGHT+2.88,el.z),color:0xded2b3,intensity:24,material:this.mat(0xded2b3,true)});
  for(const side of [-1,1]){const panel=this.box(cabin,side*1.12,1.5,2.3,2.2,3,.12,0x7b8389,false,'metal');this.liftDoors.push({mesh:panel,f,side});}
  const liftSign=this.text(`ЛИФТ ${f+1}\nПАНЕЛЬ 1 — 4`,1.9,.55,'#172023','#e7d7a4');liftSign.position.set(0,2.6,-2.2);cabin.add(liftSign);this.liftSigns.push(liftSign);
  for(let n=0;n<4;n++){const button=this.text(String(n+1),.48,.48,'#353b40','#e2ded0');button.position.set(.85+(n%2)*.62,1.7-Math.floor(n/2)*.62,-2.2);cabin.add(button);this.liftButtons.push({mesh:button,f,n,active:false});}
  const bathroom=this.text('САНУЗЕЛ\nНЕ СМЫВАЙТЕ МАТЕМАТИКУ',2,.65);bathroom.position.set(2*CELL_X,2.7,15*CELL-.15);bathroom.rotation.y=Math.PI;g.add(bathroom);
  const floorSign=this.text(`ХВОЩЕВАЯ / ${f+1}\n${FLOOR_NAMES[f].toUpperCase()}`,4,1,'#b4ba9d','#1c3931');floorSign.position.set(10*CELL_X,2.4,8*CELL-1.22);g.add(floorSign);
  for(let i=0;i<4;i++){const note=this.poster(POSTER_ASSETS[(f*4+i)%POSTER_ASSETS.length]);note.position.set((3+i*4)*CELL_X,1.7,.02+CELL);g.add(note);}
  if(f===0){
   const glass=new THREE.Mesh(new THREE.BoxGeometry(.045,2.8,3.6),new THREE.MeshStandardMaterial({color:0x86a49a,transparent:true,opacity:.18,roughness:.2,depthWrite:false}));glass.position.set(12*CELL_X,1.4,3*CELL);g.add(glass);this.box(g,12*CELL_X,2.85,3*CELL,.07,.07,3.7,0x304d40);
   for(let n=0;n<3;n++)this.box(g,(5+n*.7)*CELL_X,1.3,2*CELL,.27,1.1,.12,[0x544f38,0x3e4f3f,0x596058][n]);
  }
  if(f>=2){
   for(const x of [7,13]){this.box(g,x*CELL_X,3.15,24,.65,.5,43,0x3c5049);for(let k=0;k<10;k++)this.box(g,x*CELL_X,2.89,3+k*4,.7,.04,.07,0x728070);}
   const panel=this.text(f===2?'СДЕРЖИВАНИЕ: НЕ СНИМАТЬ ПИТАНИЕ':'СЕРВЕР 12: НЕ ОТВЕЧАЙТЕ',2.2,.65,'#bbb077','#39372a');panel.position.set(16*CELL_X,2.3,12*CELL-CELL/2-.03);panel.rotation.y=Math.PI;g.add(panel);
  }
  // Hand-placed loose paper, cables and forgotten mugs. Clutter differs by floor.
  for(let i=0;i<20;i++){const x=2+(i*7+f*3)%17,z=2+(i*11+f)%17;if(WORLD.floors[f][z][x]==='.'){
   const paper=this.box(g,x*CELL_X+.3,.018,z*CELL-.3,.3,.01,.42,0xaab39a);paper.rotation.y=i*1.7;
   if(f>1)this.box(g,x*CELL_X,.04,z*CELL,1.6,.045,.055,0x151e1c);
  }}
  this.mergeStatic(g);
 }
 const g=this.groups[3],q=WORLD.final;this.box(g,q.x,1.8,q.z+.8,2.3,3.6,.18,0x233e32,false,'metal');const label=this.text('САША ПАЯЛЬНИК\nМАТЕМАТИКА — ВНУТРЬ\nПОСТОРОННИМ ПО ЗАПИСИ',2.1,1.1,'#d6be7d','#20392b');label.position.set(q.x,1.8,q.z+.69);label.rotation.y=Math.PI;g.add(label);this.box(g,q.x,.8,q.z-.4,1.8,.1,.6,0x556d5a,false,'wood');this.box(g,q.x+.45,1,q.z-.4,.1,.3,.1,0xdca15b,true);
 // A warm task lamp marks Sasha's workbench against the cold server floor.
 this.box(g,q.x,3.04,q.z-1,1.6,.12,.3,0x3e3930);
 const workLamp=this.box(g,q.x,2.97,q.z-1,1.4,.025,.22,0xffbd70,true);
 this.ceilingLamps.push({f:3,position:new THREE.Vector3(q.x,3*FLOOR_HEIGHT+2.93,q.z-1),color:0xffbd70,intensity:48,material:workLamp.material});
 }
 setupLightmaps(){
  const excluded=new Set([...this.doors.values(),...this.liftDoors.map(d=>d.mesh),...this.liftSigns,...this.liftButtons.map(b=>b.mesh)]);
  this.lightmapReady=Promise.all(this.groups.map(async(group,f)=>{
   const layout=prepareLightmap(group,excluded);this.lightmapLayouts.push(layout);
   if(new URLSearchParams(location.search).has('bake')&&['localhost','127.0.0.1'].includes(location.hostname))return;
   const texture=await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL+`lightmaps/floor-${f}.png`);
   this.bakedMaterials.push(...attachLightmap(layout,texture));
  }));
  this.lightmapReady.catch(error=>console.error('Не удалось загрузить карты освещения',error));
 }
 mergeStatic(g){const batches=new Map(),remove=[];g.updateMatrixWorld(true);for(const child of g.children){if(child.isMesh&&child.userData.box){const geo=child.geometry.clone();child.updateMatrix();geo.applyMatrix4(child.matrix);const list=batches.get(child.material)||[];list.push(geo);batches.set(child.material,list);remove.push(child);if(child.geometry!==this.unit)child.geometry.dispose();}}for(const child of remove)g.remove(child);for(const [mat,geos] of batches){const geo=mergeGeometries(geos);for(const old of geos)old.dispose();const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=mat.emissive.getHex()===0;mesh.receiveShadow=true;g.add(mesh);}}
 prop(group,p){const {x,z,kind}=p;const b=(dx,y,dz,w,h,d,c,e=false)=>this.box(group,x+dx,y,z+dz,w,h,d,c,e,e?null:c===0x6e7057?'wood':['rack','shelf','cabinet','ups','panel'].includes(kind)||c===0x344641?'metal':'plastic');const wood=0x6e7057,steel=0x344641;
  if(['desk','reception','table','tools'].includes(kind)){
   const w=kind==='reception'?2.2:1.7;b(0,.78,0,w,.13,.85,wood);for(const a of [-.7,.7])b(a,.38,0,.09,.76,.65,steel);
   if(kind!=='table'){b(.3,1.12,.12,.65,.52,.12,0x172823);b(.3,1.12,.049,.55,.40,.025,0x395c4a);b(.3,.86,.12,.12,.22,.12,steel);b(.2,.86,-.25,.55,.035,.19,0x282f2b);b(-.55,.94,0,.13,.22,.13,0x949886);}
   b(0,.45,-.85,.6,.12,.55,steel);b(0,.79,-1.1,.6,.7,.09,steel);
  }else if(['rack','shelf','cabinet','ups','panel'].includes(kind)){
   b(0,1.3,0,1.2,2.6,.9,kind==='shelf'?0x5a6252:0x203532);
   for(let j=0;j<8;j++){b(0,.3+j*.28,-.47,1.08,.18,.035,kind==='shelf'?0x888b6d:0x162521);if(kind!=='shelf')for(let k=0;k<3;k++)b(-.42+k*.16,.3+j*.28,-.497,.045,.025,.015,j%3===0?0xb69b54:0x65a894,true);}
   if(kind==='rack')b(0,2.75,0,.7,.12,.4,0x161e1c);
  }else if(kind==='chair'){b(0,.45,0,.65,.15,.6,0x666954);b(0,.84,.27,.65,.7,.1,0x666954);for(const a of [-.25,.25])b(a,.22,0,.05,.45,.5,steel);}
  else if(kind==='plant'){b(0,.3,0,.5,.6,.5,0x7e7959);b(0,1.1,0,.05,1.6,.05,wood);for(let i=0;i<4;i++)b(Math.sin(i*2)*.3,1.2+i*.2,Math.cos(i*2)*.25,.45,.12,.3,0x365443);}
  else if(kind==='vending'){b(0,1.15,0,1.3,2.3,.8,0x4b5e4d);b(0,1.4,-.42,.95,1.1,.025,0x23342c);for(let i=0;i<3;i++)b(-.25+i*.25,1.3,-.45,.12,.4,.035,0xb7a25e);}
  else if(kind==='toilet'){b(0,.35,0,.6,.7,.8,0xa0a897);b(0,.8,.28,.65,.8,.2,0xa0a897);}
  else if(kind==='basin'){b(0,.78,0,.8,.16,.6,0x9aa99c);b(0,1,.2,.04,.4,.04,0x677a74);}
  else if(kind==='printer'){b(0,.6,0,.85,1.2,.8,0x899383);b(0,1.3,0,.9,.2,.85,0xa4ad95);b(0,1.41,-.1,.5,.025,.4,0xc6c6a9);}
  else {b(0,.5,0,1,1,1,wood);b(0,.52,-.51,.06,.95,.02,steel);}
 }
 makeDon(){const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.body=body;root.limbs=[];
  const bone=(parent,x,y,z,w,h,d,c)=>this.box(parent,x,y,z,w,h,d,c);
  bone(body,0,1.65,0,.58,1.4,.4,0x343436).rotation.z=.24;
  bone(body,-.12,2.22,.15,.85,.65,.65,0x42413d); // crooked raised spine
  for(let i=0;i<6;i++)bone(body,.02,1.3+i*.16,-.26,.62-i*.045,.045,.08,0x747268);
  const head=new THREE.Group();head.position.set(.18,2.65,-.38);head.rotation.z=-.3;body.add(head);
  const skull=new THREE.Mesh(new THREE.SphereGeometry(.48,18,14),this.mat(0x9d9c8e));skull.scale.set(.8,1.22,.8);head.add(skull);
  const tex=new THREE.TextureLoader().load(import.meta.env.BASE_URL+'images/don-face.png');tex.colorSpace=THREE.SRGBColorSpace;
  // Portrait projected over the curved FRONT half of an oval skull, never a billboard.
  const faceGeometry=new THREE.SphereGeometry(.485,36,28,Math.PI,Math.PI),vertices=faceGeometry.attributes.position,uv=faceGeometry.attributes.uv;
  for(let i=0;i<vertices.count;i++)uv.setXY(i,.5-vertices.getX(i)/.97*.8,.5+vertices.getY(i)/.97*.8);
  const face=new THREE.Mesh(faceGeometry,new THREE.MeshStandardMaterial({map:tex,roughness:1}));face.scale.copy(skull.scale);face.name='curved-face';head.add(face);
  // Long grey strands on rear and temples. Curves are real geometry with depth.
  const strands=[];
  for(let i=0;i<56;i++){const angle=(i/55)*Math.PI,x=Math.cos(angle)*.34,z=Math.sin(angle)*.34;
   const length=.95+(i%9)*.065;const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x*.7,.47,z*.7),new THREE.Vector3(x*1.12,.12,z+.08),new THREE.Vector3(x*1.25,-.4,z+.13),new THREE.Vector3(x*1.17+Math.sin(i)*.045,-length,z+.04)]);
   strands.push(new THREE.TubeGeometry(curve,12,.009+(i%3)*.003,4,false));}
  const hair=new THREE.Mesh(mergeGeometries(strands),this.mat(0x92928d));hair.name='grey-hair';head.add(hair);for(const g of strands)g.dispose();
  for(const side of [-1,1]){const arm=new THREE.Group();arm.position.set(side*.43,2.14,0);body.add(arm);bone(arm,side*.13,-.5,-.1,.15,1.1,.17,0x77776c).rotation.z=side*.3;bone(arm,side*.3,-1.24,-.28,.12,.75,.14,0x99988a).rotation.x=-.4;for(let i=0;i<4;i++)bone(arm,side*.3+(i-1.5)*.065,-1.8,-.4,.035,.5+i*.04,.035,0xaaa695);root.limbs.push(arm);
   const leg=new THREE.Group();leg.position.set(side*.19,1.2,0);body.add(leg);bone(leg,side*.13,-.35,.16,.18,.85,.23,0x4d4e47).rotation.x=-.55;bone(leg,side*.17,-.88,.28,.12,.65,.18,0x818073).rotation.x=.5;root.limbs.push(leg);}
  root.traverse(mesh=>{if(mesh.isMesh){mesh.castShadow=true;mesh.receiveShadow=true;}});
  return root;
 }
 pickLiftFloor(f){const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),this.camera);const buttons=this.liftButtons.filter(b=>b.f===f);const hit=ray.intersectObjects(buttons.map(b=>b.mesh))[0];return hit&&hit.distance<4?buttons.find(b=>b.mesh===hit.object).n:undefined;}
 setQuality(low){this.flash.shadow.mapSize.set(low?512:1024,low?512:1024);this.flash.shadow.map?.dispose();this.flash.shadow.map=null;this.renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);}
 update(s,p,dt,t,menu=false){
  const activeFloor=p?.f??0;for(let f=0;f<4;f++)this.groups[f].visible=f===activeFloor||p?.transition?.to===f;
  if(menu){this.camera.position.set(5.5*CELL_X,1.7,10.25*CELL);this.camera.rotation.set(-.035,-Math.PI/2+Math.sin(t*.05)*.07,0);}
  else if(p){
   let x=p.x,z=p.z,y=p.f*5+(p.down?.38:p.hidden?.95:p.crawl?.64:1.65);
   if(p.transition){const tr=p.transition,a=Math.min(tr.t/tr.duration,1),ease=a*a*(3-2*a);y=THREE.MathUtils.lerp(tr.from*5,tr.to*5,ease)+1.65;x=THREE.MathUtils.lerp(tr.fromX,tr.x,ease);z=THREE.MathUtils.lerp(tr.fromZ,tr.z,ease);}
   if(p.moving&&!p.hidden&&!p.crawl&&!p.transition)y+=Math.sin(t*(p.sprinting?16:9))*(p.sprinting?.035:.018);
   const a=1-Math.exp(-dt*22);this.camera.position.lerp(new THREE.Vector3(x,y,z),this.camera.position.distanceTo(new THREE.Vector3(x,y,z))>8?1:a);
   this.camera.rotation.set(p.pitch||0,p.yaw||0,0);this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,p.sprinting?82:76,dt*5);this.camera.updateProjectionMatrix();
  }
  this.flash.position.set(.22,-.12,-.08).applyQuaternion(this.camera.quaternion).add(this.camera.position);const forward=new THREE.Vector3(0,0,-1).applyQuaternion(this.camera.quaternion);this.flash.target.position.copy(this.camera.position).add(forward.multiplyScalar(8));this.flash.visible=menu||!!p?.flash;this.localLight.position.copy(this.camera.position);this.localLight.intensity=.25;
  if(s){if(s.liftBroken&&!this.failureSet){this.failureSet=true;for(const sign of this.liftSigns){const old=sign.material;sign.material=this.text('ОБРЫВ КАБЕЛЯ\nТОЛЬКО ЛЕСТНИЦЫ',1.8,.6,'#281d14','#db9d60').material;old.map.dispose();old.dispose();}for(const group of this.groups){this.box(group,23.6,2,25,.035,2,.035,0x101b17);this.box(group,24.5,2.4,25,.035,1.3,.035,0x18221c);}}for(const [id,door] of this.doors){const target=s.open[id]?Math.PI/2:0;door.rotation.y=THREE.MathUtils.lerp(door.rotation.y,target,1-Math.exp(-dt*7));}
   for(const {mesh,f,side} of this.liftDoors){const closed=s.liftBroken||s.lift.moving||s.lift.floor!==f;mesh.position.x=THREE.MathUtils.lerp(mesh.position.x,side*(closed?1.12:2.22),Math.min(1,dt*5));mesh.scale.x=closed?2.2:.08;}
   for(const button of this.liftButtons){const active=!s.liftBroken&&s.lift.queue.includes(button.n);if(active!==button.active){button.active=active;const old=button.mesh.material;button.mesh.material=this.text(String(button.n+1),.48,.48,active?'#b87722':'#353b40',active?'#ffffff':'#e2ded0').material;old.map.dispose();old.dispose();}}
   const all=[...s.fragments.map(q=>({...q,type:'fragment',visible:!q.taken})),{...s.keyPos,id:'sasha-key',type:'key',visible:!s.key}];
   for(const item of all){let mesh=this.items.get(item.id);if(!mesh){const group=new THREE.Group();group.position.set(item.x,.58,item.z);this.groups[item.f].add(group);if(item.type==='fragment'){const note=this.text('ТАЛМУД\nНОВОЙ МАТЕМАТИКИ\n∑ БУЗА ≠ 0',.58,.4,'#b79ac0','#292134');note.rotation.x=-Math.PI/3;group.add(note);this.box(group,0,-.02,0,.64,.09,.48,0x745579);this.box(group,-.29,.03,0,.035,.015,.45,0xbaa0cc,true);}else{this.box(group,0,0,0,.3,.06,.08,0xe3b968,true);this.box(group,-.14,0,0,.07,.06,.24,0xe3b968,true);this.box(group,.14,0,.05,.07,.06,.14,0xe3b968,true);}
    const glow=new THREE.Mesh(new THREE.RingGeometry(.2,.22,24),new THREE.MeshBasicMaterial({color:item.type==='key'?0xedba67:0xb7cb85,side:THREE.DoubleSide,transparent:true,opacity:.2}));glow.rotation.x=-Math.PI/2;glow.position.y=-.5;group.add(glow);mesh=group;this.items.set(item.id,mesh);}
    mesh.visible=item.visible;mesh.position.y=.6+Math.sin(t*2+item.x)*.025;
   }
   const d=s.don;this.monster.visible=d.f===activeFloor||d.transition?.to===activeFloor;let dy=d.f*5,dx=d.x,dz=d.z;if(d.transition){const tr=d.transition,a=tr.t/tr.duration;dy=THREE.MathUtils.lerp(tr.from*5,tr.to*5,a);dx=THREE.MathUtils.lerp(tr.fromX,tr.x,a);dz=THREE.MathUtils.lerp(tr.fromZ,tr.z,a);}
   this.monster.position.lerp(new THREE.Vector3(dx,dy,dz),Math.min(1,dt*16));this.monster.rotation.y=d.yaw;this.monster.body.rotation.z=.18+Math.sin(t*3)*.075;this.monster.body.position.y=Math.sin(t*5)*.045;
   this.monster.limbs.forEach((l,i)=>{l.rotation.x=Math.sin(t*(d.state==='CHASE'?9:4)+i*2.3)*(i%2?.5:.16);l.rotation.z=Math.sin(t*3+i)*.1;});
   for(const q of Object.values(s.players)){if(q.id===p?.id)continue;let mesh=this.teammates.get(q.id);if(!mesh){mesh=new THREE.Group();this.box(mesh,0,.9,0,.45,1.2,.3,0x728b77);this.box(mesh,0,1.65,0,.28,.3,.28,0xb1af88);this.box(mesh,0,1.1,-.18,.17,.3,.04,0xbc8f52);const name=this.text(q.name,.9,.24,'#20362d','#c1caa2');name.position.y=2.1;mesh.add(name);this.scene.add(mesh);this.teammates.set(q.id,mesh);}mesh.visible=(q.f===activeFloor||q.transition?.to===activeFloor)&&!q.hidden;let qy=q.f*5;if(q.transition){const a=Math.min(1,q.transition.t/q.transition.duration);qy=THREE.MathUtils.lerp(q.transition.from*5,q.transition.to*5,a*a*(3-2*a));}mesh.position.set(q.x,qy,q.z);mesh.rotation.y=q.yaw;mesh.scale.y=q.down?.25:q.crawl?.5:1;}
   for(const [id,mesh] of this.teammates)if(!s.players[id])mesh.visible=false;
   if(s.count>=9&&!this.reducedFlash)this.localLight.intensity*=Math.sin(t*21)>.91?.12:1;
  }
  const ceilingPower=s?.liftBroken?.18:1;for(const material of this.bakedMaterials)material.lightMapIntensity=LIGHTMAP_INTENSITY*ceilingPower;for(const lamp of this.ceilingLamps)lamp.material.emissiveIntensity=(lamp.glow??.8)*ceilingPower;
  this.renderer.render(this.scene,this.camera);
 }
}
