import * as THREE from 'three';
import {Surfaces} from './surfaces.js';
import {buildDoor} from './doors.js';
import {prepareLightmap,attachLightmap,LIGHTMAP_INTENSITY} from './lightmaps.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {WORLD,CELL,CELL_X,SIZE,FLOOR_HEIGHT,LIFT_HALF_WIDTH,LIFT_HALF_DEPTH,STAIR_HALF_LENGTH,STAIR_HALF_WIDTH,STAIR_LANE_HALF_WIDTH,stairOpening,stairLandingBounds,POSTER_ASSETS,FLOOR_NAMES} from '../shared/world.js';
const palettes=[{wall:0x777a68,floor:0x464c43,accent:0xb2b785},{wall:0x647577,floor:0x303d3f,accent:0x9db7b6},{wall:0x717252,floor:0x3d4230,accent:0xb1b67b},{wall:0x40575b,floor:0x253235,accent:0x87b8ab}];
// Fixed lighting states: identical on every client and in the offline bake.
const ceilingStyles=[
 {color:0xd4d5ac,power:52,off:'4,4',dim:'16,16'},
 {color:0xb8d4d3,power:52,off:'4,16',dim:'4,10'},
 {color:0xc8c790,power:46,off:'16,4',dim:'4,16'},
 {color:0x9dc4d4,power:46,off:'4,16',dim:'16,10'}
];
const smooth=a=>a*a*(3-2*a);
function transitionPose(tr,a){
 a=Math.max(0,Math.min(1,a));if(tr.kind!=='stairs'||!tr.path?.length){const t=smooth(a);return {x:THREE.MathUtils.lerp(tr.fromX,tr.x,t),z:THREE.MathUtils.lerp(tr.fromZ,tr.z,t),y:THREE.MathUtils.lerp(tr.from,tr.to,t)*FLOOR_HEIGHT};}
 const lengths=[],point=(q)=>new THREE.Vector3(q.x,q.h*FLOOR_HEIGHT,q.z);let total=0;for(let i=1;i<tr.path.length;i++){total+=point(tr.path[i-1]).distanceTo(point(tr.path[i]));lengths.push(total);}let target=a*total,index=lengths.findIndex(n=>n>=target);if(index<0)index=lengths.length-1;const before=index?lengths[index-1]:0,span=lengths[index]-before||1,t=(target-before)/span,p=tr.path[index],q=tr.path[index+1];return {x:THREE.MathUtils.lerp(p.x,q.x,t),z:THREE.MathUtils.lerp(p.z,q.z,t),y:THREE.MathUtils.lerp(p.h,q.h,t)*FLOOR_HEIGHT,yaw:Math.atan2(-(q.x-p.x),-(q.z-p.z))};
}
function liftY(lift){if(!lift?.moving)return (lift?.floor||0)*FLOOR_HEIGHT;return THREE.MathUtils.lerp(lift.floor,lift.to,smooth(Math.min(1,lift.t/lift.duration)))*FLOOR_HEIGHT;}
export class View{
 constructor(container){
  this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;container.appendChild(this.renderer.domElement);
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x090e0e);this.scene.fog=new THREE.FogExp2(0x101919,.028);this.camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.06,100);this.camera.rotation.order='YXZ';this.scene.add(new THREE.HemisphereLight(0xa4c4be,0x192224,.24));
  this.flash=new THREE.SpotLight(0xf3e6bf,32,24,.52,.7,1.35);this.flash.position.set(0,0,0);this.scene.add(this.flash,this.flash.target);
  this.flash.castShadow=true;this.flash.shadow.mapSize.set(1024,1024);this.flash.shadow.camera.near=.08;this.flash.shadow.camera.far=24;this.flash.shadow.bias=-.00015;this.flash.shadow.normalBias=.025;
  // A very short fill keeps nearby surfaces readable without lighting the room.
  this.localLight=new THREE.PointLight(0xb1c3b0,.25,2.5,2);this.scene.add(this.localLight);
  this.surfaces=new Surfaces(this.renderer);this.materials=new Map();this.posterTextures=new Map();this.unit=new THREE.BoxGeometry(1,1,1);this.groups=[];this.doors=new Map();this.items=new Map();this.hides=new Map();this.teammates=new Map();this.liftSigns=[];this.liftButtons=[];this.liftDoors=[];this.liftCarDoors=[];this.stairFlights=[];this.currentLiftFloor=0;this.liftMoving=false;this.liftPoseReady=false;this.failureSet=false;this.lowQuality=false;
  this.remoteFlashDirection=new THREE.Vector3();this.remoteFlashEuler=new THREE.Euler(0,0,0,'YXZ');
  this.ceilingLamps=[];this.lightmapLayouts=[];this.bakedMaterials=[];this.staticShadowLights=[];
  this.build();this.monster=this.makeDon();this.localShadow=this.makePlayerShadow();this.scene.add(this.monster,this.localShadow);this.monster.visible=false;this.localShadow.visible=false;this.setupStaticShadowLights();this.ready=this.setupLightmaps().then(()=>this.prewarm()).catch(error=>console.error('Не удалось прогреть сцену',error));
  window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
 }
 mat(color,emissive=false,surface=null){const key=`${color}-${emissive}-${surface}`;if(!this.materials.has(key))this.materials.set(key,surface&&!emissive?this.surfaces.material(color,surface):new THREE.MeshStandardMaterial({color,roughness:.94,metalness:.05,...(emissive?{emissive:color,emissiveIntensity:.8}:{})}));return this.materials.get(key);}
 box(group,x,y,z,w,h,d,color,emissive=false,surface=null){const geometry=surface&&!emissive?this.surfaces.geometry(this.unit,surface,x,y,z,w,h,d):this.unit;const m=new THREE.Mesh(geometry,this.mat(color,emissive,surface));m.userData.box=true;m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=!emissive;m.receiveShadow=true;group.add(m);return m;}
	 slab(group,y,h,color,surface,holes=[]){
	  const zs=[...new Set([-1,49,...holes.flatMap(q=>[q.z-q.d/2,q.z+q.d/2])])].sort((a,b)=>a-b);for(let zi=0;zi<zs.length-1;zi++){
	   const z=(zs[zi]+zs[zi+1])/2,d=zs[zi+1]-zs[zi],cuts=holes.filter(q=>Math.abs(z-q.z)<q.d/2).map(q=>[q.x-q.w/2,q.x+q.w/2]).sort((a,b)=>a[0]-b[0]);let x=-1;
	   for(const [a,b] of [...cuts,[61,61]]){if(a>x+.01)this.box(group,(x+a)/2,y,z,a-x,h,d,color,false,surface);x=Math.max(x,b);}
	  }
	 }
 strip(group,along,fixed,y,h,thickness,color,holes=[]){
  const min=-1,max=along==='x'?61:49,cuts=[];
  for(const hole of holes){const across=along==='x'?hole.z:hole.x,halfAcross=(along==='x'?hole.d:hole.w)/2;if(Math.abs(fixed-across)>halfAcross)continue;cuts.push(along==='x'?[hole.x-hole.w/2,hole.x+hole.w/2]:[hole.z-hole.d/2,hole.z+hole.d/2]);}
  cuts.sort((a,b)=>a[0]-b[0]);let cursor=min;for(const [rawA,rawB] of [...cuts,[max,max]]){const a=Math.max(min,rawA),b=Math.min(max,rawB);if(a>cursor+.01){const length=a-cursor;this.box(group,along==='x'?(cursor+a)/2:fixed,y,along==='x'?fixed:(cursor+a)/2,along==='x'?length:thickness,h,along==='x'?thickness:length,color);}cursor=Math.max(cursor,b);}
 }
 solid(group,solid,pal){
  const shape=new THREE.Shape();solid.polygon.forEach(([x,z],i)=>(i?shape.lineTo(x,-z):shape.moveTo(x,-z)));shape.closePath();const geometry=new THREE.ExtrudeGeometry(shape,{depth:3.6,bevelEnabled:false});geometry.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(geometry,this.mat(pal.wall,false,'wall'));mesh.name='solid-angled-room';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
 }
 // Text faces forward; a solid backing hides the reverse side and gives signs an edge.
 signPanel(texture,w,h){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture,roughness:1}));mesh.receiveShadow=true;
  this.box(mesh,0,0,-.021,w,h,.04,0x34403b);
  return mesh;
 }
 text(text,w=2,h=1.2,bg='#d1cdb6',fg='#252f29'){
  const canvas=document.createElement('canvas'),density=512;canvas.width=Math.max(96,Math.min(2048,Math.round(w*density)));canvas.height=Math.max(72,Math.min(1024,Math.round(h*density)));const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle=fg;const digit=/^[1-4]$/.test(text),lines=text.split('\n'),footer=!digit&&h>=.55,fontSize=digit?canvas.height*.68:Math.min(canvas.height*(lines.length>1?.22:.3),canvas.width/(Math.max(...lines.map(line=>line.length),5)*.63)),lineHeight=fontSize*1.12,center=canvas.height*(footer?.43:.5);c.font=`bold ${Math.max(16,Math.floor(fontSize))}px monospace`;c.textAlign='center';c.textBaseline='middle';for(let i=0;i<lines.length;i++)c.fillText(lines[i],canvas.width/2,center+(i-(lines.length-1)/2)*lineHeight,canvas.width*.9);if(footer){c.font=`${Math.max(10,Math.floor(canvas.height*.045))}px monospace`;c.fillText('ХВОЩЕВАЯ  /  ВНУТРЕННИЙ ДОКУМЕНТ',canvas.width/2,canvas.height*.91,canvas.width*.88);}c.strokeStyle=fg;c.lineWidth=Math.max(2,canvas.height*.009);const inset=Math.max(6,canvas.height*.055);c.strokeRect(inset,inset,canvas.width-inset*2,canvas.height-inset*2);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=this.renderer.capabilities.getMaxAnisotropy();texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;return this.signPanel(texture,w,h);
 }
 poster(asset,w=1.15,h=.8){
  let texture=this.posterTextures.get(asset);if(!texture){texture=new THREE.TextureLoader().load(import.meta.env.BASE_URL+asset);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=this.renderer.capabilities.getMaxAnisotropy();this.posterTextures.set(asset,texture);}
  return this.signPanel(texture,w,h);
 }
	 build(){for(let f=0;f<4;f++){
	  const g=new THREE.Group();g.position.y=f*FLOOR_HEIGHT;this.groups.push(g);this.scene.add(g);const pal=palettes[f];
	  const elevator=WORLD.elevators[f],stairHoles=WORLD.stairs.filter(s=>s.f===f).map(stairOpening),liftHole={x:elevator.x,z:elevator.z,w:LIFT_HALF_WIDTH*2,d:LIFT_HALF_DEPTH*2},floorHoles=[liftHole,...(f>0?stairHoles:[])],ceilingHoles=f<3?[liftHole,...stairHoles]:[];
	  this.slab(g,-.15,.3,pal.floor,'floor',floorHoles);this.slab(g,3.7,.18,0x343e39,'ceiling',ceilingHoles);
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   if(WORLD.floors[f][z][x]==='#'){this.box(g,x*CELL_X,1.8,z*CELL,CELL_X,3.6,CELL,pal.wall,false,'wall');this.box(g,x*CELL_X,.18,z*CELL,CELL_X+.018,.18,CELL+.018,0x323e36);}
  }
  this.architecture(g,f,pal);
  // Expansion joints and ceiling ribs stop at every vertical opening. Long
  // uncut strips used to hang in space while the elevator travelled past them.
  for(let n=0;n<21;n++){this.strip(g,'z',n*CELL_X,.003,.008,.018,0x192623,floorHoles);this.strip(g,'x',n*CELL,.003,.008,.018,0x192623,floorHoles);this.strip(g,'z',n*CELL_X,3.58,.05,.035,0x222d2c,ceilingHoles);}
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
	  for(const stair of WORLD.stairs.filter(p=>p.f===f))if(f<3)this.stairFlight(stair,f,pal);
	  const el=WORLD.elevators[f];
	  for(const side of [-1,1]){const closedX=el.x+side*.96,openX=el.x+side*1.78,panel=this.box(g,closedX,1.5,el.z+LIFT_HALF_DEPTH+.14,1.92,3,.12,0x747d82,false,'metal');panel.name='lift-landing-door';panel.userData.box=false;this.liftDoors.push({mesh:panel,f,side,closedX,openX});}
	  this.box(g,el.x,3.26,el.z+LIFT_HALF_DEPTH+.14,4.72,.68,.28,pal.wall,false,'wall');
	  const liftSign=this.text(`ЛИФТ / ЭТАЖ ${f+1}\nE — ВЫЗОВ`,2.4,.58,'#172023','#e7d7a4');liftSign.position.set(el.x,3.28,el.z+LIFT_HALF_DEPTH+.3);g.add(liftSign);this.liftSigns.push(liftSign);
	  const call=this.text('▲\n▼',.38,.72,'#30383a','#d7b765');call.position.set(el.x+2.22,1.45,el.z+LIFT_HALF_DEPTH+.3);g.add(call);
  const bathroom=this.text('САНУЗЕЛ\nНЕ СМЫВАЙТЕ МАТЕМАТИКУ',2,.65);bathroom.position.set(2*CELL_X,2.7,15*CELL-CELL/2-.025);bathroom.rotation.y=Math.PI;g.add(bathroom);
  // The floor marker is mounted to a real overhead wall panel spanning the route.
  this.box(g,10*CELL_X,2.88,8*CELL-CELL/2+.085,4.5,1.42,.22,pal.wall,false,'wall');
  this.box(g,10*CELL_X,2.14,8*CELL-CELL/2+.085,4.72,.1,.3,0x34443e,false,'metal');
  const floorSign=this.text(`ХВОЩЕВАЯ / ${f+1}\n${FLOOR_NAMES[f].toUpperCase()}`,4,1,'#b4ba9d','#1c3931');floorSign.position.set(10*CELL_X,2.78,8*CELL-CELL/2-.031);floorSign.rotation.y=Math.PI;g.add(floorSign);
  for(let i=0;i<4;i++){const note=this.poster(POSTER_ASSETS[(f*4+i)%POSTER_ASSETS.length]);note.position.set((3+i*4)*CELL_X,1.7,CELL/2+.02);g.add(note);}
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
	 this.buildLiftCar();
 const g=this.groups[3],q=WORLD.final;this.box(g,q.x,1.8,q.z+.8,2.3,3.6,.18,0x233e32,false,'metal');const label=this.text('САША ПАЯЛЬНИК\nМАТЕМАТИКА — ВНУТРЬ\nПОСТОРОННИМ ПО ЗАПИСИ',2.1,1.1,'#d6be7d','#20392b');label.position.set(q.x,1.8,q.z+.69);label.rotation.y=Math.PI;g.add(label);this.box(g,q.x,.8,q.z-.4,1.8,.1,.6,0x556d5a,false,'wood');this.box(g,q.x+.45,1,q.z-.4,.1,.3,.1,0xdca15b,true);
 // A warm task lamp marks Sasha's workbench against the cold server floor.
 this.box(g,q.x,3.04,q.z-1,1.6,.12,.3,0x3e3930);
	 const workLamp=this.box(g,q.x,2.97,q.z-1,1.4,.025,.22,0xffbd70,true);
	 this.ceilingLamps.push({f:3,position:new THREE.Vector3(q.x,3*FLOOR_HEIGHT+2.93,q.z-1),color:0xffbd70,intensity:48,material:workLamp.material});
	 }
	 stairFlight(stair,f,pal){
	  const flight=new THREE.Group();flight.name=`stair-flight-${f}-${stair.up?'left':'right'}`;this.groups[f].add(flight);this.stairFlights.push({mesh:flight,from:f,to:f+1});
	  const n=12,run=Math.abs(stair.outerX-stair.innerX),step=run/n,rise=2.5/n,steel=0x5e6767,concrete=0x858a84,tread=.16,treadDepth=STAIR_LANE_HALF_WIDTH*2+.16;
	  for(let k=0;k<n;k++){
	   const a=(k+.5)/n,x=THREE.MathUtils.lerp(stair.innerX,stair.outerX,a),top=(k+1)*rise;this.box(flight,x,top-tread/2,stair.lowerZ,step+.035,tread,treadDepth,concrete,false,'wall');
	   const edge=THREE.MathUtils.lerp(stair.innerX,stair.outerX,k/n);this.box(flight,edge,top-rise/2,stair.lowerZ,.075,rise+.025,treadDepth,concrete,false,'wall');
	   const x2=THREE.MathUtils.lerp(stair.outerX,stair.innerX,a),top2=2.5+(k+1)*rise;this.box(flight,x2,top2-tread/2,stair.upperZ,step+.035,tread,treadDepth,concrete,false,'wall');
	   const edge2=THREE.MathUtils.lerp(stair.outerX,stair.innerX,k/n);this.box(flight,edge2,top2-rise/2,stair.upperZ,.075,rise+.025,treadDepth,concrete,false,'wall');
	  }
	  const landing=stairLandingBounds(stair),landingX=(landing.min+landing.max)/2,landingWidth=landing.max-landing.min;
	  this.box(flight,landingX,2.4,10*CELL,landingWidth+.12,.2,STAIR_HALF_WIDTH*2+.08,concrete,false,'wall');
	  for(const z of [10*CELL-STAIR_HALF_WIDTH+.06,10*CELL+STAIR_HALF_WIDTH-.06])this.box(flight,landingX,2.28,z,landingWidth+.12,.34,.12,0x69716e,false,'wall');
	  for(const z of [10*CELL-STAIR_HALF_WIDTH,10*CELL+STAIR_HALF_WIDTH])this.box(flight,stair.shaftX,2.5,z,STAIR_HALF_LENGTH*2,.18,.18,pal.wall,false,'wall');
	  this.box(flight,stair.shaftX+stair.side*STAIR_HALF_LENGTH,2.5,10*CELL,.18,5,STAIR_HALF_WIDTH*2,pal.wall,false,'wall');
	  const beam=(x1,y1,x2,y2,z,h=.14,d=.14,color=steel)=>{const dx=x2-x1,dy=y2-y1,bar=this.box(flight,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(dx,dy),h,d,color,false,'metal');bar.rotation.z=Math.atan2(dy,dx);return bar;};
	  for(const z of [stair.lowerZ-STAIR_LANE_HALF_WIDTH+.16,stair.lowerZ+STAIR_LANE_HALF_WIDTH-.16])beam(stair.innerX,.02,stair.outerX,2.32,z,.18,.12,0x4c5654);
	  for(const z of [stair.upperZ-STAIR_LANE_HALF_WIDTH+.16,stair.upperZ+STAIR_LANE_HALF_WIDTH-.16])beam(stair.outerX,2.52,stair.innerX,4.82,z,.18,.12,0x4c5654);
	  const rail=(x1,y1,x2,y2,z)=>beam(x1,y1,x2,y2,z,.065,.065,steel);
	  for(const z of [stair.lowerZ-STAIR_LANE_HALF_WIDTH,stair.lowerZ+STAIR_LANE_HALF_WIDTH])rail(stair.innerX,.92,stair.outerX,3.42,z);for(const z of [stair.upperZ-STAIR_LANE_HALF_WIDTH,stair.upperZ+STAIR_LANE_HALF_WIDTH])rail(stair.outerX,3.42,stair.innerX,5.92,z);
	  for(let k=0;k<=6;k++){const a=k/6;for(const [z,x,y] of [[stair.lowerZ-STAIR_LANE_HALF_WIDTH,THREE.MathUtils.lerp(stair.innerX,stair.outerX,a),.9+a*2.5],[stair.lowerZ+STAIR_LANE_HALF_WIDTH,THREE.MathUtils.lerp(stair.innerX,stair.outerX,a),.9+a*2.5],[stair.upperZ-STAIR_LANE_HALF_WIDTH,THREE.MathUtils.lerp(stair.outerX,stair.innerX,a),3.4+a*2.5],[stair.upperZ+STAIR_LANE_HALF_WIDTH,THREE.MathUtils.lerp(stair.outerX,stair.innerX,a),3.4+a*2.5]])this.box(flight,x,y-.42,z,.05,.84,.05,steel,false,'metal');}
	  const wallX=stair.shaftX+stair.side*(STAIR_HALF_LENGTH-.11),lamp=this.box(flight,wallX-stair.side*.03,3.5,10*CELL,.08,.32,1.35,0xe1d3aa,true);lamp.rotation.y=0;this.ceilingLamps.push({f,position:new THREE.Vector3(wallX-stair.side*.45,f*FLOOR_HEIGHT+3.35,10*CELL),color:0xe1d3aa,intensity:34,shadowIntensity:7,material:lamp.material,glow:.8});
	  this.mergeStatic(flight);
	 }
	 buildLiftCar(){
	  const el=WORLD.elevators[0],car=new THREE.Group();car.name='moving-lift-car';car.position.set(el.x,0,el.z);this.scene.add(car);this.liftCar=car;
	  this.box(car,0,.025,0,4.3,.05,4.3,0x666f72,false,'metal');this.box(car,-2.15,1.58,0,.14,3.15,4.3,0x7c8588,false,'metal');this.box(car,2.15,1.58,0,.14,3.15,4.3,0x7c8588,false,'metal');this.box(car,0,1.58,-2.15,4.3,3.15,.14,0x687174,false,'metal');this.box(car,0,3.16,0,4.3,.12,4.3,0x989e9c,false,'metal');
	  this.box(car,0,3.08,0,2.1,.035,.55,0xe4d7b5,true);const glow=new THREE.PointLight(0xe4d7b5,5.5,5.5,1.7);glow.position.set(0,2.8,0);car.add(glow);
	  for(const side of [-1,1]){const panel=this.box(car,side*.96,1.5,2.16,1.92,3,.1,0x7b8389,false,'metal');panel.userData.box=false;this.liftCarDoors.push({mesh:panel,side,closedX:side*.96,openX:side*1.78});}
	  const sign=this.text('КАБИНА № 04\nГРУЗОПОДЪЁМНОСТЬ: НЕ СПРАШИВАТЬ',2.7,.58,'#202829','#dfd1a6');sign.position.set(-.45,2.52,-2.07);car.add(sign);this.liftSigns.push(sign);
	  for(let n=0;n<4;n++){const button=this.text(String(n+1),.48,.48,'#353b40','#e2ded0');button.position.set(.85+(n%2)*.62,1.62-Math.floor(n/2)*.62,-2.07);car.add(button);this.liftButtons.push({mesh:button,n,active:false});}
	  const service=this.box(car,-1.7,1.5,-2.055,.44,2.45,.035,0x202a29,false,'metal');service.name='moving-cabin-service-panel';for(let y=.45;y<2.65;y+=.28)this.box(car,-1.7,y,-2.075,.34,.025,.02,0x9a8d65);
	 }
	 architecture(group,f,pal){
  // Physical diagonal cuts are shared with the simulation, so their silhouettes
  // and collision stay in agreement.
	  for(const s of WORLD.structures.filter(s=>s.f===f)){
	   const wall=this.box(group,s.x,1.8,s.z,s.w,3.6,s.d,pal.wall,false,'wall');wall.rotation.y=s.rot;
	   const base=this.box(group,s.x,.18,s.z,s.w+.04,.2,s.d+.04,0x2d3c36);base.rotation.y=s.rot;
	   const cap=this.box(group,s.x,3.48,s.z,s.w+.08,.13,s.d+.08,pal.accent);cap.rotation.y=s.rot;
	  }
	  for(const solid of WORLD.solids.filter(s=>s.f===f))this.solid(group,solid,pal);
  // Crooked service bulkheads break the long, flat ceiling line while keeping
  // the full walking volume clear underneath.
  const shifts=[[.16,-.1,.12],[-.12,.14,-.16],[.1,-.15,.12],[-.14,.1,-.12]][f];
  for(let i=0;i<3;i++){
   const x=[10.5,30,49.5][i],z=[24,25.1,23.2][i],beam=this.box(group,x,3.34,z,.38,.5,7.1,0x34453f,false,'metal');beam.rotation.y=shifts[i];
   for(const side of [-1,1]){const brace=this.box(group,x+side*1.05,3.14,z,.12,.62,1.15,pal.accent);brace.rotation.z=side*.42;brace.rotation.y=shifts[i];}
  }
  // Shallow wall ribs make the corridors feel built in layers rather than cut
  // from a single grid of cubes.
  for(const [x,z,rot] of [[7.5,20.52,0],[22.5,27.48,Math.PI],[40.5,20.52,0],[55.5,27.48,Math.PI]]){
   const rib=this.box(group,x,1.7,z,.46,3.4,.18,0x43554d,false,'metal');rib.rotation.y=rot;
   const plate=this.box(group,x,1.45,z+(rot?-.11:.11),.31,.52,.035,pal.accent);plate.rotation.y=rot;
  }
 }
 setupStaticShadowLights(){
  for(let i=0;i<2;i++){const light=new THREE.SpotLight(0xffffff,0,11,1.08,.72,1.7),target=new THREE.Object3D();light.target=target;light.castShadow=true;light.shadow.mapSize.set(256,256);light.shadow.camera.near=.08;light.shadow.camera.far=11;light.shadow.bias=-.0003;light.shadow.normalBias=.04;this.scene.add(light,target);this.staticShadowLights.push({light,target,source:null});}
 }
 updateStaticShadowLights(power,menu){
  const position=this.camera.position,candidates=menu?[]:this.ceilingLamps.filter(source=>Math.abs(source.position.y-position.y)<4.2&&source.position.distanceToSquared(position)<196).sort((a,b)=>a.position.distanceToSquared(position)-b.position.distanceToSquared(position));
  for(let i=0;i<this.staticShadowLights.length;i++){const slot=this.staticShadowLights[i],source=candidates[i];slot.source=source||null;if(!source){slot.light.intensity=0;continue;}slot.light.color.setHex(source.color);slot.light.position.copy(source.position);slot.target.position.copy(source.position).add(new THREE.Vector3(0,-4,0));slot.light.intensity=(source.shadowIntensity??Math.min(8,3+source.intensity*.08))*power;}
 }
 setupLightmaps(){
  const excluded=new Set([...this.doors.values(),...this.liftDoors.map(d=>d.mesh),...this.liftSigns,...this.liftButtons.map(b=>b.mesh)]);
  this.lightmapReady=Promise.all(this.groups.map(async(group,f)=>{
   const layout=prepareLightmap(group,excluded);this.lightmapLayouts.push(layout);
   if(new URLSearchParams(location.search).has('bake')&&['localhost','127.0.0.1'].includes(location.hostname))return;
   const texture=await new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL+`lightmaps/floor-${f}.png`);
   this.bakedMaterials.push(...attachLightmap(layout,texture));this.renderer.initTexture?.(texture);
  }));
  this.lightmapReady=this.lightmapReady.catch(error=>console.error('Не удалось загрузить карты освещения',error));return this.lightmapReady;
 }
 async prewarm(){
  const oldPosition=this.camera.position.clone(),oldRotation=this.camera.rotation.clone(),oldMonster=this.monster.visible,oldShadow=this.localShadow.visible,target=new THREE.WebGLRenderTarget(16,16);
  try{this.monster.visible=true;this.localShadow.visible=true;this.scene.updateMatrixWorld(true);if(this.renderer.compileAsync)await this.renderer.compileAsync(this.scene,this.camera);else this.renderer.compile(this.scene,this.camera);this.renderer.setRenderTarget(target);for(let f=0;f<4;f++){this.camera.position.set(30,f*FLOOR_HEIGHT+1.7,24);this.camera.lookAt(f%2?55:5,f*FLOOR_HEIGHT+2.4,24);this.updateStaticShadowLights(1,false);this.renderer.render(this.scene,this.camera);}for(const stair of WORLD.stairs.filter(q=>q.f<3).slice(0,3)){this.camera.position.set(stair.innerX,stair.f*FLOOR_HEIGHT+2,stair.lowerZ);this.camera.lookAt(stair.outerX,stair.f*FLOOR_HEIGHT+2.5,24);this.updateStaticShadowLights(1,false);this.renderer.render(this.scene,this.camera);}}
  finally{this.renderer.setRenderTarget(null);target.dispose();this.camera.position.copy(oldPosition);this.camera.rotation.copy(oldRotation);this.monster.visible=oldMonster;this.localShadow.visible=oldShadow;for(const slot of this.staticShadowLights)slot.light.intensity=0;}
 }
 mergeStatic(g){const batches=new Map(),remove=[];g.updateMatrixWorld(true);for(const child of g.children){if(child.isMesh&&child.userData.box){const geo=child.geometry.clone();child.updateMatrix();geo.applyMatrix4(child.matrix);const list=batches.get(child.material)||[];list.push(geo);batches.set(child.material,list);remove.push(child);if(child.geometry!==this.unit)child.geometry.dispose();}}for(const child of remove)g.remove(child);for(const [mat,geos] of batches){const geo=mergeGeometries(geos);for(const old of geos)old.dispose();const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=mat.emissive.getHex()===0;mesh.receiveShadow=true;g.add(mesh);}}
 prop(group,p){const {x,z,kind}=p,rot=p.rot||0,c=Math.cos(rot),s=Math.sin(rot),metalKinds=['rack','shelf','cabinet','ups','panel','locker','trolley','console'];const b=(dx,y,dz,w,h,d,color,e=false)=>{const mesh=this.box(group,x+dx*c+dz*s,y,z-dx*s+dz*c,w,h,d,color,e,e?null:color===0x6e7057?'wood':metalKinds.includes(kind)||color===0x344641?'metal':'plastic');mesh.rotation.y=rot;return mesh;};const wood=0x6e7057,steel=0x344641;
  if(['desk','reception','table','tools','workbench'].includes(kind)){
   const w=kind==='reception'?2.2:1.7;b(0,.78,0,w,.13,.85,wood);for(const a of [-.7,.7])b(a,.38,0,.09,.76,.65,steel);
   if(kind!=='table'){b(.3,1.12,.12,.65,.52,.12,0x172823);b(.3,1.12,.049,.55,.40,.025,0x395c4a);b(.3,.86,.12,.12,.22,.12,steel);b(.2,.86,-.25,.55,.035,.19,0x282f2b);b(-.55,.94,0,.13,.22,.13,0x949886);}
   if(kind==='workbench'){for(let i=0;i<4;i++)b(-.55+i*.34,.9,-.22,.18,.13,.16,[0x6f4f36,0x3f5a4d,0x6b6a55,0x826243][i]);b(-.58,1.36,.18,.05,.7,.05,steel);b(-.25,1.66,.18,.7,.05,.05,steel);}
   b(0,.45,-.85,.6,.12,.55,steel);b(0,.79,-1.1,.6,.7,.09,steel);for(const dx of [-.23,.23])for(const dz of [-1.03,-.68])b(dx,.2,dz,.055,.4,.055,steel);
  }else if(['rack','shelf','cabinet','ups','panel'].includes(kind)){
   b(0,1.3,0,1.2,2.6,.9,kind==='shelf'?0x5a6252:0x203532);
   for(let j=0;j<8;j++){b(0,.3+j*.28,-.47,1.08,.18,.035,kind==='shelf'?0x888b6d:0x162521);if(kind!=='shelf')for(let k=0;k<3;k++)b(-.42+k*.16,.3+j*.28,-.497,.045,.025,.015,j%3===0?0xb69b54:0x65a894,true);}
   if(kind==='rack')b(0,2.75,0,.7,.12,.4,0x161e1c);
  }else if(kind==='chair'){b(0,.45,0,.65,.15,.6,0x666954);b(0,.84,.27,.65,.7,.1,0x666954);for(const a of [-.25,.25])b(a,.22,0,.05,.45,.5,steel);}
  else if(kind==='plant'){b(0,.3,0,.5,.6,.5,0x7e7959);b(0,1.1,0,.05,1.6,.05,wood);for(let i=0;i<4;i++)b(Math.sin(i*2)*.3,1.2+i*.2,Math.cos(i*2)*.25,.45,.12,.3,0x365443);}
  else if(kind==='vending'){b(0,1.15,0,1.3,2.3,.8,0x4b5e4d);b(0,1.4,-.42,.95,1.1,.025,0x23342c);for(let i=0;i<3;i++)b(-.25+i*.25,1.3,-.45,.12,.4,.035,0xb7a25e);}
  else if(kind==='sofa'){b(0,.42,0,1.9,.38,.82,0x4d6658);b(0,.86,.31,1.9,.72,.18,0x405548);for(const side of [-1,1])b(side*.88,.63,0,.14,.72,.82,0x394d43);for(const side of [-1,1])b(side*.43,.63,-.08,.78,.08,.58,0x5d7463);for(const dx of [-.72,.72])for(const dz of [-.27,.27])b(dx,.115,dz,.09,.23,.09,steel);}
  else if(kind==='bench'){b(0,.48,0,1.55,.13,.58,wood);b(0,.84,.25,1.55,.6,.09,0x566253);for(const side of [-1,1])b(side*.57,.23,0,.08,.46,.48,steel);}
  else if(kind==='locker'){b(0,1.12,0,1.45,2.24,.58,0x4a5b55);for(let i=-1;i<=1;i++){b(i*.47,1.12,-.302,.44,2.12,.025,0x586a62);b(i*.47,1.72,-.322,.23,.035,.018,0x263832);b(i*.34,1.08,-.325,.035,.16,.025,0xa4a88f);}}
  else if(kind==='trolley'){for(const y of [.28,.82])b(0,y,0,1.1,.08,.65,steel);for(const dx of [-.49,.49])for(const dz of [-.27,.27])b(dx,.48,dz,.045,.85,.045,0x68756b);for(const dx of [-.42,.42])for(const dz of [-.22,.22])b(dx,.08,dz,.14,.14,.08,0x1b2422);b(.58,1.03,.27,.06,.5,.06,steel);b(0,1.27,.27,1.22,.06,.06,steel);}
  else if(kind==='water'){b(0,.64,0,.58,1.28,.58,0x747f75);b(0,1.43,0,.42,.52,.42,0x77958e);b(-.11,.91,-.31,.07,.09,.05,0x7c9a91);b(.11,.91,-.31,.07,.09,.05,0xa4775f);}
  else if(kind==='console'){b(0,.58,0,1.45,1.16,.7,0x2c403b);const face=b(0,1.14,-.16,1.28,.55,.08,0x53665d);face.rotation.x=-.38;b(-.38,1.18,-.235,.28,.18,.025,0x6a967b,true);b(.08,1.18,-.235,.42,.18,.025,0x9b8651,true);}
  else if(kind==='toilet'){b(0,.35,0,.6,.7,.8,0xa0a897);b(0,.8,.28,.65,.8,.2,0xa0a897);}
  else if(kind==='basin'){b(0,.78,0,.8,.16,.6,0x9aa99c);b(0,1,.2,.04,.4,.04,0x677a74);}
  else if(kind==='printer'){b(0,.6,0,.85,1.2,.8,0x899383);b(0,1.3,0,.9,.2,.85,0xa4ad95);b(0,1.41,-.1,.5,.025,.4,0xc6c6a9);}
  else {b(0,.5,0,1,1,1,wood);b(0,.52,-.51,.06,.95,.02,steel);}
 }
 makeDon(){const root=new THREE.Group(),body=new THREE.Group();body.scale.y=.88;root.add(body);root.body=body;root.limbs=[];root.arms=[];root.legs=[];
  const cloth=this.mat(0x202523),clothLight=this.mat(0x303430),skin=this.mat(0x68675e),bone=this.mat(0x918c7d),hairMat=this.mat(0x3c423e);
  const part=(parent,geometry,material,x,y,z)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;};
  const capsule=(parent,x,y,z,r,length,material)=>part(parent,new THREE.CapsuleGeometry(r,length,5,9),material,x,y,z);
  // A pinched, top-heavy silhouette: recognisably human until it starts moving.
  const pelvis=capsule(body,0,1.02,.08,.25,.46,cloth);pelvis.scale.z=.7;
  const chest=capsule(body,-.08,1.72,.08,.37,.78,clothLight);chest.scale.set(1,1,.58);chest.rotation.z=.17;root.chest=chest;
  const skirt=part(body,new THREE.CylinderGeometry(.33,.48,1.08,7,1,true),cloth,-.02,.82,.08);skirt.rotation.z=.04;
  const leftLap=part(body,new THREE.BoxGeometry(.15,.88,.025),cloth,-.2,1.72,-.19);leftLap.rotation.z=-.17;const rightLap=part(body,new THREE.BoxGeometry(.13,.74,.026),cloth,.12,1.75,-.2);rightLap.rotation.z=.21;
  const hump=part(body,new THREE.SphereGeometry(.42,14,10),clothLight,-.17,2.12,.25);hump.scale.set(1.15,.8,.72);
  for(let i=0;i<8;i++){const vertebra=capsule(body,-.21+i*.025,1.35+i*.13,.31,.04,.09,bone);vertebra.rotation.z=.14;}
  const neck=capsule(body,.12,2.46,-.08,.115,.48,skin);neck.rotation.z=-.18;root.neck=neck;
  const head=new THREE.Group();head.position.set(.2,2.82,-.2);head.rotation.z=-.24;body.add(head);root.head=head;
  const skullSkin=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.72,metalness:0});
  // A face-shaped volume with every recognisable feature erased. The front is
  // slightly concave and off-axis, as if something pressed the face inward.
  const skullGeometry=new THREE.SphereGeometry(.5,40,34),skullPos=skullGeometry.attributes.position,skullColors=[],skinBase=new THREE.Color(0x444840);
  for(let i=0;i<skullPos.count;i++){
   let x=skullPos.getX(i)*.76,y=skullPos.getY(i)*1.48,z=skullPos.getZ(i)*.78;const front=z<0;
   if(front){const hollow=Math.exp(-(x*x/.105+(y+.02)**2/.34)),seam=Math.exp(-((x+.025+.025*Math.sin(y*5))**2/.0025+(y+.04)**2/.42));z+=hollow*.072+seam*.027;x+=.018*Math.sin((y+.3)*4.2);if(y<-.12)x*=.72+(y+.74)*.22;}
   const noise=Math.sin(x*53+y*41)+Math.sin(y*79+z*47),grain=.006*noise,radius=Math.hypot(x,y,z)||1,c=skinBase.clone().multiplyScalar(.62+(noise+Math.sin(x*109-z*61))*.035+(front?.04:0));skullPos.setXYZ(i,x+x/radius*grain,y+y/radius*grain,z+z/radius*grain);skullColors.push(c.r,c.g,c.b);
  }
  skullGeometry.setAttribute('color',new THREE.Float32BufferAttribute(skullColors,3));skullGeometry.computeVertexNormals();const skull=part(head,skullGeometry,skullSkin,0,0,0);skull.name='faceless-head';
  // Uneven physical strands keep the hair silhouette alive from side and rear views.
  const strands=[];
  for(let i=0;i<72;i++){const angle=(i/71)*Math.PI,x=Math.cos(angle)*.36,z=Math.sin(angle)*.35,length=.8+(i%11)*.06;
   const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x*.72,.48,z*.7),new THREE.Vector3(x*1.08,.05,z+.09),new THREE.Vector3(x*1.2,-.48,z+.15),new THREE.Vector3(x*1.1+Math.sin(i*2.7)*.07,-length,z+.08)]);
   strands.push(new THREE.TubeGeometry(curve,10,.008+(i%4)*.0025,4,false));}
  const hair=new THREE.Mesh(mergeGeometries(strands),hairMat);hair.name='grey-hair';hair.castShadow=true;head.add(hair);for(const g of strands)g.dispose();
  const faceStrands=[],faceXs=[-.27,-.2,-.115,-.025,.075,.17,.255];for(let i=0;i<faceXs.length;i++){const x=faceXs[i],curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x*.6,.59,-.15),new THREE.Vector3(x+Math.sin(i*2.1)*.065,.24,-.405),new THREE.Vector3(x+Math.sin(i*3.7)*.085,-.24,-.42),new THREE.Vector3(x*.7+Math.cos(i*2.6)*.08,-.73,-.2)]);faceStrands.push(new THREE.TubeGeometry(curve,12,.009+(i%3)*.0025,4,false));}const veilHair=new THREE.Mesh(mergeGeometries(faceStrands),this.mat(0x222824));veilHair.name='face-hair';veilHair.castShadow=true;head.add(veilHair);root.veilHair=veilHair;for(const g of faceStrands)g.dispose();
  for(const side of [-1,1]){
   const arm=new THREE.Group();arm.position.set(side*.4,2.12+(side<0?.09:-.06),.02);arm.rotation.z=side*(side<0?.29:.16);arm.scale.y=side<0?1.12:.94;body.add(arm);capsule(arm,0,-.45,0,.115,.68,clothLight);
   const forearm=new THREE.Group();forearm.position.set(side*.04,-.88,-.025);forearm.rotation.x=-.22;arm.add(forearm);capsule(forearm,0,-.38,-.04,.085,.62,skin);
   const palm=capsule(forearm,0,-.82,-.1,.09,.2,skin);palm.scale.z=.55;
   for(let i=0;i<4;i++){const finger=capsule(forearm,(i-1.5)*.045,-1.08-i*.018,-.14,.018,.34+i*.035,bone);finger.rotation.x=-.08-i*.025;}
   arm.userData.forearm=forearm;root.arms.push(arm);root.limbs.push(arm);
   const leg=new THREE.Group();leg.position.set(side*.19,1.13,.08);body.add(leg);capsule(leg,0,-.34,0,.15,.55,cloth);
   const shin=new THREE.Group();shin.position.set(0,-.72,.08);shin.rotation.x=side===-1?.2:-.08;leg.add(shin);capsule(shin,0,-.3,0,.105,.48,skin);const foot=capsule(shin,0,-.63,-.12,.11,.26,cloth);foot.rotation.x=Math.PI/2;
   leg.userData.shin=shin;root.legs.push(leg);root.limbs.push(leg);
  }
  return root;
 }
 makePlayerShadow(){
  const root=new THREE.Group(),material=new THREE.MeshBasicMaterial({color:0,colorWrite:false,depthWrite:false});
  const part=(geometry,x,y,z,sx=1,sy=1,sz=1)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=false;mesh.onBeforeShadow=(renderer,object,camera,shadowCamera,geo,depthMaterial)=>{object.userData.depthWrite=[depthMaterial,depthMaterial.colorWrite,depthMaterial.depthWrite];if(shadowCamera===this.flash.shadow.camera){depthMaterial.colorWrite=false;depthMaterial.depthWrite=false;}};mesh.onAfterShadow=(renderer,object)=>{const saved=object.userData.depthWrite;if(saved){saved[0].colorWrite=saved[1];saved[0].depthWrite=saved[2];object.userData.depthWrite=null;}};root.add(mesh);};
  part(new THREE.CapsuleGeometry(.23,.62,4,8),0,1.08,0,1,1,.75);part(new THREE.SphereGeometry(.2,12,8),0,1.75,-.01);for(const side of [-1,1]){part(new THREE.CapsuleGeometry(.075,.48,3,7),side*.15,.39,0);part(new THREE.CapsuleGeometry(.07,.52,3,7),side*.32,1.08,0);}
  return root;
 }
 makeShirtLabel(name){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d'),label=String(name||'Стажёр').slice(0,22);
  c.clearRect(0,0,canvas.width,canvas.height);let size=76;c.font=`900 ${size}px Arial, sans-serif`;while(size>34&&c.measureText(label).width>460){size-=4;c.font=`900 ${size}px Arial, sans-serif`;}c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=12;c.strokeStyle='rgba(8,12,10,.75)';c.strokeText(label,256,65,470);c.fillStyle='#f1f0d8';c.fillText(label,256,65,470);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=this.renderer.capabilities.getMaxAnisotropy();const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(.43,.108),material);panel.renderOrder=2;return panel;
 }
 makeTeammate(player){
  const root=new THREE.Group(),rig=new THREE.Group();root.add(rig);const shirtColor=Number.isInteger(player.shirtColor)?player.shirtColor:0x607967,shirt=new THREE.MeshStandardMaterial({color:shirtColor,roughness:.94,metalness:.02}),trousers=this.mat(0x293a35),skin=this.mat(0xa69d80),rubber=this.mat(0x171f1d),metal=this.mat(0x8f9b8d);
  const part=(parent,geometry,material,x,y,z)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;};
  const torso=part(rig,new THREE.CapsuleGeometry(.24,.55,5,10),shirt,0,1.17,0);torso.scale.z=.72;part(rig,new THREE.BoxGeometry(.37,.46,.14),trousers,0,1.17,.2);part(rig,new THREE.SphereGeometry(.2,14,10),skin,0,1.78,-.015);const cap=part(rig,new THREE.SphereGeometry(.205,14,8,0,Math.PI*2,0,Math.PI/2),rubber,0,1.82,-.015);cap.scale.y=.7;part(rig,new THREE.BoxGeometry(.055,.065,.06),skin,0,1.77,-.205);
  const namePanels=[this.makeShirtLabel(player.name),this.makeShirtLabel(player.name)];namePanels[0].position.set(0,1.24,-.177);namePanels[0].rotation.y=Math.PI;namePanels[1].position.set(0,1.24,.177);rig.add(...namePanels);
  const limbs=[];let flashArm,lamp,lampTip;for(const side of [-1,1]){const leg=new THREE.Group();leg.position.set(side*.15,.77,0);rig.add(leg);part(leg,new THREE.CapsuleGeometry(.075,.48,3,8),trousers,0,-.25,0);part(leg,new THREE.BoxGeometry(.17,.12,.3),rubber,0,-.55,-.06);const arm=new THREE.Group();arm.position.set(side*.3,1.43,0);rig.add(arm);part(arm,new THREE.CapsuleGeometry(.065,.45,3,8),shirt,0,-.25,0);part(arm,new THREE.SphereGeometry(.075,8,6),skin,0,-.53,0);if(side===1){flashArm=arm;lamp=part(arm,new THREE.CylinderGeometry(.055,.07,.26,10),metal,0,-.66,0);part(arm,new THREE.CylinderGeometry(.085,.085,.045,12),rubber,0,-.79,0);lampTip=new THREE.Object3D();lampTip.position.set(0,-.83,0);arm.add(lampTip);}limbs.push({leg,arm,side});}
  const flash=new THREE.SpotLight(0xf3e6bf,24,20,.54,.75,1.35),target=new THREE.Object3D();flash.castShadow=true;flash.shadow.mapSize.set(this.lowQuality?256:512,this.lowQuality?256:512);flash.shadow.camera.near=.08;flash.shadow.camera.far=20;flash.shadow.bias=-.00015;flash.shadow.normalBias=.035;flash.target=target;this.scene.add(root,flash,target);return {mesh:root,rig,limbs,flashArm,lamp,lampTip,flash,target,namePanels,shirt,shirtColor,name:player.name};
 }
	 pickLiftFloor(f){if(this.liftMoving||this.currentLiftFloor!==f)return undefined;const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),this.camera);const hit=ray.intersectObjects(this.liftButtons.map(b=>b.mesh))[0];return hit&&hit.distance<4?this.liftButtons.find(b=>b.mesh===hit.object||b.mesh===hit.object.parent).n:undefined;}
 setQuality(low){this.lowQuality=low;this.flash.shadow.mapSize.set(low?512:1024,low?512:1024);this.flash.shadow.map?.dispose();this.flash.shadow.map=null;for(const {flash} of this.teammates.values()){flash.shadow.mapSize.set(low?256:512,low?256:512);flash.shadow.map?.dispose();flash.shadow.map=null;}for(const {light} of this.staticShadowLights){light.shadow.mapSize.set(low?128:256,low?128:256);light.shadow.map?.dispose();light.shadow.map=null;}this.renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);}
	 update(s,p,dt,t,menu=false){
	  const activeFloor=p?.f??0,visibleFloors=new Set([0,1,2,3]);for(const group of this.groups)group.visible=true;for(const flight of this.stairFlights)flight.mesh.visible=true;
	  if(s?.lift){const target=liftY(s.lift);if(!this.liftPoseReady||!s.lift.moving&&Math.abs(target-this.liftCar.position.y)>FLOOR_HEIGHT*1.5)this.liftCar.position.y=target;else this.liftCar.position.y=THREE.MathUtils.lerp(this.liftCar.position.y,target,1-Math.exp(-dt*18));this.liftPoseReady=true;}
  if(menu){this.camera.position.set(5.5*CELL_X,1.7,10.25*CELL);this.camera.rotation.set(-.035,-Math.PI/2+Math.sin(t*.05)*.07,0);}
  else if(p){
	   let x=p.x,z=p.z,y=(p.y??p.f*FLOOR_HEIGHT)+(p.down?.38:p.hidden?.95:p.crawl?.64:1.65);
		   if(p.transition){const pose=transitionPose(p.transition,p.transition.t/p.transition.duration);y=(p.transition.kind==='lift'?this.liftCar.position.y:pose.y)+1.65;x=pose.x;z=pose.z;}
   if(p.moving&&!p.hidden&&!p.crawl&&!p.transition)y+=Math.sin(t*(p.sprinting?16:9))*(p.sprinting?.035:.018);
	   const a=1-Math.exp(-dt*22);this.camera.position.lerp(new THREE.Vector3(x,y,z),this.camera.position.distanceTo(new THREE.Vector3(x,y,z))>8?1:a);
		   this.camera.rotation.set(p.pitch||0,p.yaw||0,0);this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,p.sprinting?82:76,dt*5);this.camera.updateProjectionMatrix();
  }
	  const ceilingPower=s?.liftBroken?.18:1;this.updateStaticShadowLights(ceilingPower,menu);this.flash.position.set(.22,-.12,-.08).applyQuaternion(this.camera.quaternion).add(this.camera.position);const forward=new THREE.Vector3(0,0,-1).applyQuaternion(this.camera.quaternion);this.flash.target.position.copy(this.camera.position).add(forward.multiplyScalar(8));this.flash.visible=menu||!!p?.flash;this.flash.intensity=32*(.7+.3*Math.min(1,(p?.battery??100)/20));this.localLight.position.copy(this.camera.position);this.localLight.intensity=.25;
	  if(s){if(s.liftBroken&&!this.failureSet){this.failureSet=true;for(const sign of this.liftSigns){const old=sign.material;sign.material=this.text('ОБРЫВ КАБЕЛЯ\nТОЛЬКО ЛЕСТНИЦЫ',1.8,.6,'#281d14','#db9d60').material;old.map.dispose();old.dispose();}for(const group of this.groups){this.box(group,23.6,2,25,.035,2,.035,0x101b17);this.box(group,24.5,2.4,25,.035,1.3,.035,0x18221c);}}for(const [id,door] of this.doors){const target=s.open[id]?Math.PI/2:0;door.rotation.y=THREE.MathUtils.lerp(door.rotation.y,target,1-Math.exp(-dt*7));}
		   this.liftMoving=!!s.lift.moving;this.currentLiftFloor=s.lift.moving?null:s.lift.floor;const carOpen=!s.lift.moving;
	   for(const {mesh,f,closedX,openX} of this.liftDoors){const open=carOpen&&s.lift.floor===f;mesh.position.x=THREE.MathUtils.lerp(mesh.position.x,open?openX:closedX,Math.min(1,dt*7));}
	   for(const {mesh,closedX,openX} of this.liftCarDoors)mesh.position.x=THREE.MathUtils.lerp(mesh.position.x,carOpen?openX:closedX,Math.min(1,dt*7));
   for(const button of this.liftButtons){const active=!s.liftBroken&&s.lift.queue.includes(button.n);if(active!==button.active){button.active=active;const old=button.mesh.material;button.mesh.material=this.text(String(button.n+1),.48,.48,active?'#b87722':'#353b40',active?'#ffffff':'#e2ded0').material;old.map.dispose();old.dispose();}}
   const all=[...s.fragments.map(q=>({...q,type:'fragment',visible:!q.taken})),{...s.keyPos,id:'sasha-key',type:'key',visible:!s.key}];
   for(const item of all){let mesh=this.items.get(item.id);if(!mesh){const group=new THREE.Group();group.position.set(item.x,.58,item.z);this.groups[item.f].add(group);if(item.type==='fragment'){const note=this.text('ТАЛМУД\nНОВОЙ МАТЕМАТИКИ\n∑ БУЗА ≠ 0',.58,.4,'#b79ac0','#292134');note.rotation.x=-Math.PI/3;group.add(note);this.box(group,0,-.02,0,.64,.09,.48,0x745579);this.box(group,-.29,.03,0,.035,.015,.45,0xbaa0cc,true);}else{this.box(group,0,0,0,.3,.06,.08,0xe3b968,true);this.box(group,-.14,0,0,.07,.06,.24,0xe3b968,true);this.box(group,.14,0,.05,.07,.06,.14,0xe3b968,true);}
    const glow=new THREE.Mesh(new THREE.RingGeometry(.2,.22,24),new THREE.MeshBasicMaterial({color:item.type==='key'?0xedba67:0xb7cb85,side:THREE.DoubleSide,transparent:true,opacity:.2}));glow.rotation.x=-Math.PI/2;glow.position.y=-.5;group.add(glow);mesh=group;this.items.set(item.id,mesh);}
    mesh.visible=item.visible;mesh.position.y=.6+Math.sin(t*2+item.x)*.025;
   }
		   const d=s.don;this.monster.visible=visibleFloors.has(d.f)||d.stair&&(visibleFloors.has(d.stair.lower)||visibleFloors.has(d.stair.lower+1));let dy=d.y??d.f*FLOOR_HEIGHT,dx=d.x,dz=d.z,donYaw=d.yaw;if(d.transition){const pose=transitionPose(d.transition,d.transition.t/d.transition.duration);dy=pose.y;dx=pose.x;dz=pose.z;}
	   this.monster.position.lerp(new THREE.Vector3(dx,dy,dz),Math.min(1,dt*16));this.monster.rotation.y=donYaw;const hunting=d.state==='CHASE',pace=hunting?10.5:4.2,gait=Math.sin(t*pace);this.monster.body.rotation.z=.12+Math.sin(t*(hunting?4.7:2.3))*(hunting?.11:.045);this.monster.body.rotation.x=.06+Math.abs(gait)*(hunting?.07:.025);this.monster.body.position.y=Math.abs(gait)*(hunting?.075:.035);
   const headSnap=hunting&&Math.sin(t*2.7)>.94?.14:0;this.monster.head.rotation.z=-.28+Math.sin(t*(hunting?13:3.1))*(hunting?.055:.02);this.monster.head.rotation.x=-.1+Math.sin(t*(hunting?8.7:1.7))*(hunting?.065:.025);this.monster.head.rotation.y=Math.sin(t*(hunting?11.3:1.15))*(hunting?.055:.018)+headSnap;this.monster.head.scale.y=1+(hunting?Math.max(0,Math.sin(t*6.7))*.035:0);this.monster.veilHair.rotation.z=Math.sin(t*(hunting?7:2.1))*(hunting?.035:.012);
   this.monster.arms.forEach((arm,i)=>{const side=i?1:-1;arm.rotation.x=-.18-gait*side*(hunting?.62:.22);arm.rotation.z=side*(.2+Math.sin(t*3+i)*.07);arm.userData.forearm.rotation.x=-.22-(hunting?.3:.08)+Math.max(0,gait*side)*.25;});
   this.monster.legs.forEach((leg,i)=>{const side=i?1:-1;leg.rotation.x=gait*side*(hunting?.48:.2);leg.userData.shin.rotation.x=(i?.08:.24)-Math.max(0,-gait*side)*(hunting?.42:.18);});
   for(const q of Object.values(s.players)){if(q.id===p?.id)continue;let actor=this.teammates.get(q.id);if(!actor){actor=this.makeTeammate(q);this.teammates.set(q.id,actor);}const {mesh,rig,limbs,flashArm,lampTip,flash,target}=actor,visible=(q.f===activeFloor||q.transition?.to===activeFloor)&&!q.hidden;let qy=q.f*FLOOR_HEIGHT;if(q.transition){const a=Math.min(1,q.transition.t/q.transition.duration);qy=THREE.MathUtils.lerp(q.transition.from*FLOOR_HEIGHT,q.transition.to*FLOOR_HEIGHT,a*a*(3-2*a));}mesh.visible=visible;mesh.position.set(q.x,qy,q.z);mesh.rotation.set(0,q.yaw||0,q.down?Math.PI/2:0);mesh.scale.y=q.down?.3:q.crawl?.67:1;const gait=q.moving&&!q.down?Math.sin(t*(q.sprinting?12:7))*(q.sprinting?.72:.46):0;for(const limb of limbs){limb.leg.rotation.x=gait*limb.side;limb.arm.rotation.x=limb.arm===flashArm&&q.flash&&!q.down?Math.PI/2+(q.pitch||0):-gait*limb.side;}rig.position.y=q.moving&&!q.down?Math.abs(Math.sin(t*(q.sprinting?12:7)))*.035:0;flash.visible=visible&&!!q.flash&&!q.down&&q.connected!==false;flash.intensity=24*(.7+.3*Math.min(1,(q.battery??100)/20));if(flash.visible){mesh.updateMatrixWorld(true);lampTip.getWorldPosition(flash.position);this.remoteFlashEuler.set(q.pitch||0,q.yaw||0,0);this.remoteFlashDirection.set(0,0,-1).applyEuler(this.remoteFlashEuler);target.position.copy(flash.position).addScaledVector(this.remoteFlashDirection,8);}}
   for(const [id,{mesh,flash}] of this.teammates)if(!s.players[id]){mesh.visible=false;flash.visible=false;}
	   this.localShadow.visible=!menu&&!!p&&!p.hidden&&!p.transition&&!p.down&&([...this.teammates.values()].some(({flash})=>flash.visible)||this.staticShadowLights.some(({light})=>light.intensity>0));if(this.localShadow.visible){this.localShadow.position.set(p.x,p.y??p.f*FLOOR_HEIGHT,p.z);this.localShadow.rotation.y=p.yaw||0;this.localShadow.scale.y=p.crawl?.55:1;}
   if(s.count>=9&&!this.reducedFlash)this.localLight.intensity*=Math.sin(t*21)>.91?.12:1;
  }
  for(const material of this.bakedMaterials)material.lightMapIntensity=LIGHTMAP_INTENSITY*ceilingPower;for(const lamp of this.ceilingLamps)lamp.material.emissiveIntensity=(lamp.glow??.8)*ceilingPower;
  this.renderer.render(this.scene,this.camera);
 }
}
