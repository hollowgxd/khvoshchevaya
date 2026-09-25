import {BasementView} from './basement-view.js';
import {buildHideLocker} from './hide-locker.js';
import {functionalProp} from './functional-props.js';
import {installColleague,animateColleague} from './horror-assets.js';
import {rescuePosition} from '../shared/exterior.js';
import {furnishingDetails} from './furnishing-details.js';
import {FireView} from './fire-view.js';
import {createDon,animateDon} from './don-model.js';
import {DonScare} from './don-scare.js';
import * as THREE from 'three';
import {StoryView} from './story-view.js';
import {Surfaces} from './surfaces.js';
import {buildDoor} from './doors.js';
import {prepareLightmap,attachLightmap,LIGHTMAP_INTENSITY} from './lightmaps.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {equipmentProp} from './equipment-props.js';
import {officeSpecs,installOfficeProp} from './office-assets.js';
import {replaceProp} from './horror-assets.js';
import {WORLD,CELL,CELL_X,SIZE,FLOOR_HEIGHT,POSTER_ASSETS,FLOOR_NAMES,STAIR_HALF_WIDTH,STAIR_LANE_OFFSET,STAIR_LANDING_DEPTH,LIFT_HALF_SIZE,stairBounds,stairEndpoints} from '../shared/world.js';
const palettes=[{wall:0x777a68,floor:0x88877e,accent:0xb2b785},{wall:0x647577,floor:0x908e86,accent:0x9db7b6},{wall:0x717252,floor:0x838783,accent:0xb1b67b},{wall:0x40575b,floor:0x88847d,accent:0x87b8ab}];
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
  this.flash=new THREE.SpotLight(0xf3e6bf,44.8,34,.52,.7,1.35);this.flash.position.set(0,0,0);this.scene.add(this.flash,this.flash.target);
  this.flash.castShadow=true;this.flash.shadow.mapSize.set(1024,1024);this.flash.shadow.camera.near=.08;this.flash.shadow.camera.far=34;this.flash.shadow.bias=-.00015;this.flash.shadow.normalBias=.025;
  // A very short fill keeps nearby surfaces readable without lighting the room.
  this.localLight=new THREE.PointLight(0xb1c3b0,.25,2.5,2);this.scene.add(this.localLight);
  this.surfaces=new Surfaces(this.renderer);this.materials=new Map();this.posterTextures=new Map();this.unit=new THREE.BoxGeometry(1,1,1);this.groups=[];this.doors=new Map();this.items=new Map();this.hides=new Map();this.teammates=new Map();this.liftSigns=[];this.liftButtons=[];this.liftDoors=[];this.stairFlights=[];this.liftCabin=null;this.failureSet=false;this.lowQuality=false;
  this.remoteFlashDirection=new THREE.Vector3();this.remoteFlashEuler=new THREE.Euler(0,0,0,'YXZ');
  this.ceilingLamps=[];this.lightmapLayouts=[];this.bakedMaterials=[];this.assetTasks=[];this.detailCounts=new Map();
  this.storyView=new StoryView(this);this.build();this.setupLightmaps();this.storyView.init();this.monster=this.makeDon();this.localShadow=this.makePlayerShadow();this.scene.add(this.monster,this.localShadow);this.monster.visible=false;this.localShadow.visible=false;this.fireView=new FireView(this);
  this.basementView=new BasementView(this);this.donScare=new DonScare();this.scareTime=null;
  this.assetsReady=Promise.all([this.donScare.assetReady,...this.surfaces.tasks,...this.assetTasks,this.storyView.assetsReady,this.monster.assetReady,this.storyView.cineDon.assetReady]);
  window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
 }
 mat(color,emissive=false,surface=null){const key=`${color}-${emissive}-${surface}`;if(!this.materials.has(key))this.materials.set(key,surface&&!emissive?this.surfaces.material(color,surface):new THREE.MeshStandardMaterial({color,roughness:.94,metalness:.05,...(emissive?{emissive:color,emissiveIntensity:.8}:{})}));return this.materials.get(key);}
 box(group,x,y,z,w,h,d,color,emissive=false,surface=null){const geometry=surface&&!emissive?this.surfaces.geometry(this.unit,surface,x,y,z,w,h,d):this.unit;const m=new THREE.Mesh(geometry,this.mat(color,emissive,surface));m.userData.box=true;m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=!emissive;m.receiveShadow=true;group.add(m);return m;}
 slab(group,y,h,color,surface,holes){const zs=[-1,49,...holes.flatMap(q=>[q.z0,q.z1])].sort((a,b)=>a-b);for(let zi=0;zi<zs.length-1;zi++){const z0=zs[zi],z1=zs[zi+1],z=(z0+z1)/2,active=holes.filter(q=>z>q.z0&&z<q.z1).sort((a,b)=>a.x0-b.x0);let x0=-1;for(const q of active){if(q.x0>x0)this.box(group,(x0+q.x0)/2,y,z,q.x0-x0,h,z1-z0,color,false,surface);x0=Math.max(x0,q.x1);}if(x0<61)this.box(group,(x0+61)/2,y,z,61-x0,h,z1-z0,color,false,surface);}}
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
  const g=new THREE.Group();g.position.y=f*FLOOR_HEIGHT;this.groups.push(g);this.scene.add(g);const pal=palettes[f],stairsHere=WORLD.stairs.filter(s=>s.f===f),ceilingShaftHoles=stairsHere.map(s=>stairBounds(s,-.04)),floorShaftHoles=stairsHere.map(s=>{const {innerX,landingX,upperZ}=stairEndpoints(s);return {x0:Math.min(innerX,landingX)-.04,x1:Math.max(innerX,landingX)+.04,z0:upperZ-STAIR_LANE_OFFSET-.04,z1:upperZ+STAIR_LANE_OFFSET+.04};}),el=WORLD.elevators[f],liftHole={x0:el.x-LIFT_HALF_SIZE-.15,x1:el.x+LIFT_HALF_SIZE+.15,z0:el.z-LIFT_HALF_SIZE-.15,z1:el.z+LIFT_HALF_SIZE+.15};
  this.slab(g,-.15,.3,pal.floor,'floor',f?[...floorShaftHoles,liftHole]:[]);this.slab(g,3.7,.18,0x343e39,'ceiling',f<3?[...ceilingShaftHoles,liftHole]:[]);
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   if(WORLD.floors[f][z][x]==='#'){this.box(g,x*CELL_X,1.8,z*CELL,CELL_X,3.6,CELL,pal.wall,false,'wall');this.box(g,x*CELL_X,.18,z*CELL,CELL_X+.018,.18,CELL+.018,0x323e36);}
  }
  this.architecture(g,f,pal);
  // Expansion joints stop at stair shafts instead of bridging their openings.
  for(let n=0;n<21;n++){const x=n*CELL_X,z=n*CELL,shaftX=WORLD.stairs.some(s=>{const b=stairBounds(s,.2);return s.f===f&&x>b.x0&&x<b.x1;}),shaftZ=WORLD.stairs.some(s=>s.f===f&&Math.abs(z-s.z)<STAIR_HALF_WIDTH+.2);if(!shaftX){this.box(g,x,3.58,24,.035,.05,48,0x222d2c);}}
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
   this.hides.set(h.id,buildHideLocker(this,g,h));
  }
  for(const room of WORLD.rooms[f]){
   const label=this.text(room.name,2.1,.35,'#a5a497','#29312d');label.position.set(room.x*CELL_X,2.65,room.z*CELL);label.rotation.y=Math.PI;g.add(label);for(const side of [-.7,.7])this.box(g,room.x*CELL_X+side,3.12,room.z*CELL,.018,.60,.018,0x565951);
  }
  if(f===3){
   const roof=new THREE.Group();roof.name='attic-roof';roof.userData.skipLightmap=true;g.add(roof);
   // Shallow sloped eaves and continuous timber trusses preserve walkable headroom.
   for(const side of [-1,1]){const slope=this.box(roof,side<0?7.5:52.5,3.05,24,12,.10,44,0x49473e,false,'wood');slope.rotation.z=-side*.10;}
   for(const z of [5,15,33,43]){this.box(roof,30,3.30,z,56,.17,.19,0x575142,false,'wood');for(const x of [9,30,51])this.box(roof,x,3.45,z,.16,.5,.2,0x484236,false,'wood');}
   this.mergeStatic(roof);
  }
  if(f<3)for(const stair of WORLD.stairs.filter(p=>p.f===f))this.buildStairFlight(stair,f);
  // Door panels are created here (userData.dynamic keeps them out of the static
  // merge) and moved to the always-visible scene-level group by buildLiftShaft;
  // the shaft walls and opening frame live there too, so intermediate floors
  // never hide the tube the cabin travels through.
  for(const side of [-1,1]){const panel=this.box(g,el.x+side*(f===0?2.22:1.12),1.5,el.z+LIFT_HALF_SIZE,f===0?.08:2.2,3,.12,0x7b8389,false,'metal');panel.userData.dynamic=true;this.liftDoors.push({mesh:panel,f,side});}
  const liftSign=this.text(`ЛИФТ ${f+1}\nПАНЕЛЬ 1 — 4`,1.9,.55,'#172023','#e7d7a4');liftSign.position.set(el.x,2.8,el.z+LIFT_HALF_SIZE+.08);liftSign.rotation.y=Math.PI;g.add(liftSign);this.liftSigns.push(liftSign);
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
  if(f===3){this.storyView.build(g);const labLamp=this.box(g,54,3.43,5,3,.04,.5,0xddc99e,true);this.ceilingLamps.push({f:3,position:new THREE.Vector3(54,18.35,5),color:0xddc99e,intensity:65,material:labLamp.material});}
  this.mergeStatic(g);
 }this.buildLiftShaft();this.buildLiftCabin();
 }
 buildStairFlight(stair,f){
  const sg=new THREE.Group(),{innerX,landingX,outerEdgeX,lowerZ,upperZ}=stairEndpoints(stair),steps=12,run=(landingX-innerX)/steps,rise=FLOOR_HEIGHT/2/steps,laneWidth=STAIR_LANE_OFFSET*2,inward=Math.sign(innerX-landingX),outer=Math.sign(outerEdgeX-landingX);
  sg.position.y=f*FLOOR_HEIGHT;this.scene.add(sg);this.stairFlights.push(sg);
  // A narrow fascia closes only the construction gap between the lower
  // ceiling and the underside of the next floor. The stairwell itself remains
  // open along both flights and around the intermediate landing.
  const shaftCenter=(innerX+outerEdgeX)/2,shaftLength=Math.abs(innerX-outerEdgeX),wallColor=palettes[f].wall,infillBottom=3.78,infillTop=4.72,infillHeight=infillTop-infillBottom,infillY=(infillBottom+infillTop)/2;
  for(const z of [stair.z-STAIR_HALF_WIDTH-.09,stair.z+STAIR_HALF_WIDTH+.09])this.box(sg,shaftCenter,infillY,z,shaftLength+.22,infillHeight,.18,wallColor,false,'wall');
  this.box(sg,outerEdgeX-outer*.09,infillY,stair.z,.18,infillHeight,STAIR_HALF_WIDTH*2+.36,wallColor,false,'wall');
  for(let k=0;k<steps;k++){
   const lowerHeight=(k+1)*rise,lowerX=innerX+(k+.5)*run;
   this.box(sg,lowerX,lowerHeight/2,lowerZ,Math.abs(run)+.055,lowerHeight,laneWidth+.06,0x83868a,false,'concrete');
   const upperHeight=(k+1)*rise,upperX=landingX-(k+.5)*run;
   this.box(sg,upperX,FLOOR_HEIGHT/2+upperHeight/2,upperZ,Math.abs(run)+.055,upperHeight,laneWidth+.06,0x83868a,false,'concrete');
  }
  this.box(sg,(landingX+outerEdgeX)/2,FLOOR_HEIGHT/2-.11,stair.z,STAIR_LANDING_DEPTH+.08,.22,STAIR_HALF_WIDTH*2+.08,0x85898b,false,'concrete');
  const rail=(fromX,toX,z,fromY,toY,posts=6)=>{const bar=this.box(sg,(fromX+toX)/2,(fromY+toY)/2,z,Math.hypot(toX-fromX,toY-fromY),.11,.08,0x626a6c,false,'metal');bar.rotation.z=Math.atan2(toY-fromY,toX-fromX);for(let k=0;k<posts;k++){const t=k/(posts-1);this.box(sg,fromX+(toX-fromX)*t,fromY+(toY-fromY)*t-.48,z,.06,.96,.06,0x626a6c,false,'metal');}};
  const lowerOuterZ=lowerZ-laneWidth/2,upperOuterZ=upperZ+laneWidth/2,lowerInnerZ=lowerZ+laneWidth/2,upperInnerZ=upperZ-laneWidth/2,centerStop=landingX+inward*.9,centerT=(centerStop-innerX)/(landingX-innerX),centerLowerY=.95+2.5*centerT,centerUpperY=5.95-2.5*centerT;
  rail(innerX,landingX,lowerOuterZ,.95,3.45);rail(innerX,centerStop,lowerInnerZ,.95,centerLowerY,5);rail(landingX,innerX,upperOuterZ,3.45,5.95);rail(centerStop,innerX,upperInnerZ,centerUpperY,5.95,5);
  const landingRail=(x,z,w,d)=>this.box(sg,x,3.28,z,w,.11,d,0x626a6c,false,'metal');
  landingRail((landingX+outerEdgeX)/2,stair.z-STAIR_HALF_WIDTH+.09,STAIR_LANDING_DEPTH,.09);landingRail((landingX+outerEdgeX)/2,stair.z+STAIR_HALF_WIDTH-.09,STAIR_LANDING_DEPTH,.09);landingRail(outerEdgeX-outer*.04,stair.z,.09,STAIR_HALF_WIDTH*2-.18);
  for(const z of [stair.z-STAIR_HALF_WIDTH+.09,stair.z+STAIR_HALF_WIDTH-.09])for(const x of [landingX+outer*.12,outerEdgeX-outer*.12])this.box(sg,x,2.8,z,.07,1,.07,0x626a6c,false,'metal');
  for(const z of [lowerOuterZ,upperOuterZ])this.box(sg,outerEdgeX-outer*.12,2.8,z,.07,1,.07,0x626a6c,false,'metal');
  const label=this.text('ЛЕСТНИЦА',1.7,.42,'#555b62','#f0ebe0');label.position.set(innerX-inward*.08,2.75,stair.z-STAIR_HALF_WIDTH+.03);sg.add(label);
 }
 buildLiftShaft(){
  // Always-visible scene-level shaft: three solid walls from y=0 to y=18.7
  // replace the per-floor copies, so the cabin never rides through hidden
  // geometry and every landing opens into a closed tube. The front is a frame,
  // not a wall: full-height flanks beside the doorway strip plus horizontal
  // rails between the landings (door spans 0..3, 5..8, 10..13; each rail tops
  // out inside the next level's floor slab, so no faces are coplanar).
  // prepareLightmap never visits this group, so the shared wall material keeps
  // its procedural detail and the ride is lit by the cabin lamp and the
  // players' flashlights.
  const tube=new THREE.Group(),el=WORLD.elevators[0];this.scene.add(tube);
  this.box(tube,el.x-LIFT_HALF_SIZE-.12,9.35,el.z,.22,18.7,LIFT_HALF_SIZE*2+.45,0x4d5958,false,'wall');this.box(tube,el.x+LIFT_HALF_SIZE+.12,9.35,el.z,.22,18.7,LIFT_HALF_SIZE*2+.45,0x4d5958,false,'wall');this.box(tube,el.x,9.35,el.z-LIFT_HALF_SIZE-.12,LIFT_HALF_SIZE*2+.65,18.7,.22,0x4d5958,false,'wall');
  this.box(tube,el.x-2.365,9.35,el.z+LIFT_HALF_SIZE+.23,.33,18.7,.22,0x4d5958,false,'wall');this.box(tube,el.x+2.365,9.35,el.z+LIFT_HALF_SIZE+.23,.33,18.7,.22,0x4d5958,false,'wall');this.box(tube,el.x,4,el.z+LIFT_HALF_SIZE+.23,4.36,2,.22,0x4d5958,false,'wall');this.box(tube,el.x,9,el.z+LIFT_HALF_SIZE+.23,4.36,2,.22,0x4d5958,false,'wall');this.box(tube,el.x,14,el.z+LIFT_HALF_SIZE+.23,4.36,2,.22,0x4d5958,false,'wall');
  this.mergeStatic(tube);
  // Door panels leave their floor groups (parent absolute y=f*5+1.5) and join an
  // always-visible scene-level group; the ride animation keeps addressing them
  // through this.liftDoors, so openings line up on every floor.
  const doors=new THREE.Group();this.scene.add(doors);
  for(const {mesh,f} of this.liftDoors){mesh.parent.remove(mesh);mesh.position.y=f*FLOOR_HEIGHT+1.5;doors.add(mesh);}
 }
 buildLiftCabin(){const el=WORLD.elevators[0],cabin=new THREE.Group();cabin.position.set(el.x,0,el.z);this.scene.add(cabin);this.liftCabin=cabin;const lamp=new THREE.PointLight(0xffd9a0,4,6,1.6);lamp.position.set(0,2.7,.4);cabin.add(lamp);this.box(cabin,0,.03,0,4.35,.08,4.35,0x686e73,false,'metal');this.box(cabin,-2.18,1.5,0,.14,3,4.35,0x81868b,false,'metal');this.box(cabin,2.18,1.5,0,.14,3,4.35,0x81868b,false,'metal');this.box(cabin,0,1.5,-2.18,4.35,3,.14,0x6d747a,false,'metal');this.box(cabin,0,3,0,4.35,.1,4.35,0xa4a8a5);this.box(cabin,0,2.92,0,2,.03,.5,0xded2b3,true);const sign=this.text('КАБИНА ЛИФТА\nЭТАЖИ 1 — 4',1.9,.55,'#172023','#e7d7a4');sign.position.set(0,2.6,-2.08);cabin.add(sign);for(let n=0;n<4;n++){const button=this.text(String(n+1),.48,.48,'#353b40','#e2ded0');button.position.set(.85+(n%2)*.62,1.7-Math.floor(n/2)*.62,-2.08);cabin.add(button);this.liftButtons.push({mesh:button,n,active:false});}}
 architecture(group,f,pal){
  // Physical diagonal cuts are shared with the simulation, so their silhouettes
  // and collision stay in agreement.
  for(const s of WORLD.structures.filter(s=>s.f===f&&!s.kind.startsWith('lab-'))){
   if(s.kind==='gpon-window'){
    this.box(group,s.x,.42,s.z,.28,.84,s.d,pal.wall,false,'wall');this.box(group,s.x,3.28,s.z,.28,.64,s.d,pal.wall,false,'wall');
    for(const z of [s.z-s.d/2+.08,s.z+s.d/2-.08])this.box(group,s.x,1.85,z,.3,2.25,.16,0x4b5d55,false,'metal');
    const glass=new THREE.Mesh(new THREE.BoxGeometry(.035,2.05,s.d-.28),new THREE.MeshStandardMaterial({color:0x78978f,transparent:true,opacity:.24,roughness:.18,metalness:.08,depthWrite:false}));glass.position.set(s.x-.16,1.82,s.z);glass.castShadow=false;glass.receiveShadow=true;group.add(glass);
    const label=this.text('GPON / АВАРИЙНОЕ ОКНО',1.8,.34,'#223a31','#c5c995');label.position.set(s.x-.2,2.92,s.z);label.rotation.y=-Math.PI/2;group.add(label);continue;
   }
   const wall=this.box(group,s.x,1.8,s.z,s.w,3.6,s.d,pal.wall,false,'wall');wall.rotation.y=s.rot;
   const base=this.box(group,s.x,.18,s.z,s.w+.04,.2,s.d+.04,0x2d3c36);base.rotation.y=s.rot;
   const cap=this.box(group,s.x,3.48,s.z,s.w+.08,.13,s.d+.08,pal.accent);cap.rotation.y=s.rot;
  }
  // Crooked service bulkheads break the long, flat ceiling line while keeping
  // the full walking volume clear underneath.
  const shifts=[[.16,-.1,.12],[-.12,.14,-.16],[.1,-.15,.12],[-.14,.1,-.12]][f];
  for(let i=0;i<3;i++){
   const x=[15,30,45][i],z=[18,25.1,18][i],beam=this.box(group,x,3.34,z,.38,.5,7.1,0x34453f,false,'metal');beam.rotation.y=shifts[i];
   for(const side of [-1,1]){const brace=this.box(group,x+side*1.05,3.14,z,.12,.62,1.15,pal.accent);brace.rotation.z=side*.42;brace.rotation.y=shifts[i];}
  }
  // Shallow wall ribs make the corridors feel built in layers rather than cut
  // from a single grid of cubes.
  for(const [x,z,rot] of [[7.5,20.52,0],[22.5,27.48,Math.PI],[40.5,20.52,0],[55.5,27.48,Math.PI]]){
   const rib=this.box(group,x,1.7,z,.46,3.4,.18,0x43554d,false,'metal');rib.rotation.y=rot;
   const plate=this.box(group,x,1.45,z+(rot?-.11:.11),.31,.52,.035,pal.accent);plate.rotation.y=rot;
  }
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
 mergeStatic(g){const batches=new Map(),remove=[];g.updateMatrixWorld(true);for(const child of g.children){if(child.isMesh&&child.userData.box&&!child.userData.dynamic){const geo=child.geometry.clone();child.updateMatrix();geo.applyMatrix4(child.matrix);const list=batches.get(child.material)||[];list.push(geo);batches.set(child.material,list);remove.push(child);if(child.geometry!==this.unit)child.geometry.dispose();}}for(const child of remove)g.remove(child);for(const [mat,geos] of batches){const geo=mergeGeometries(geos);for(const old of geos)old.dispose();const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=mat.emissive.getHex()===0;mesh.receiveShadow=true;g.add(mesh);}}
 prop(group,p){
  if(functionalProp(this,group,p)||equipmentProp(this,group,p))return;
  const specs=officeSpecs(p.kind,p);
  if(!specs){this.legacyProp(group,p);return;}
  const fallback=new THREE.Group();fallback.name='fallback-'+p.kind;fallback.userData.skipLightmap=true;group.add(fallback);this.legacyProp(fallback,p,true);
  installOfficeProp(this,group,p,fallback,specs);
 }
 legacyProp(group,p,replaced=false){const {x,z,kind}=p,rot=p.rot||0,c=Math.cos(rot),s=Math.sin(rot),metalKinds=['rack','shelf','cabinet','ups','panel','locker','trolley','console'];const b=(dx,y,dz,w,h,d,color,e=false)=>{const mesh=this.box(group,x+dx*c+dz*s,y,z-dx*s+dz*c,w,h,d,color,e,e?null:color===0x6e7057?'wood':metalKinds.includes(kind)||color===0x344641?'metal':'plastic');mesh.rotation.y=rot;return mesh;};const wood=0x6e7057,steel=0x344641;
  furnishingDetails(this,group,p);
  const key=group.uuid+kind,count=this.detailCounts.get(key)||0;this.detailCounts.set(key,count+1);const detailed=!replaced,first=group.children.length;
  if(['desk','reception','table','tools','workbench'].includes(kind)){
   const w=kind==='reception'?2.2:1.7;b(0,.78,0,w,.13,.85,wood);for(const a of [-.7,.7])b(a,.38,0,.09,.76,.65,steel);
   if(kind!=='table'){const old=[b(.3,1.12,.12,.65,.52,.12,0x172823),b(.3,1.12,.049,.55,.40,.025,0x395c4a),b(.3,.86,.12,.12,.22,.12,steel)];b(.2,.86,-.25,.55,.035,.19,0x282f2b);b(-.55,.94,0,.13,.22,.13,0x949886);if(detailed&&['desk','workbench'].includes(kind)){old.forEach(m=>m.userData.dynamic=true);replaceProp(this,group,p,kind,old);}}
   if(kind==='workbench'){for(let i=0;i<4;i++)b(-.55+i*.34,.9,-.22,.18,.13,.16,[0x6f4f36,0x3f5a4d,0x6b6a55,0x826243][i]);b(-.58,1.36,.18,.05,.7,.05,steel);b(-.25,1.66,.18,.7,.05,.05,steel);}
   b(0,.45,-.85,.6,.12,.55,steel);b(0,.79,-1.1,.6,.7,.09,steel);for(const dx of [-.23,.23])for(const dz of [-1.03,-.68])b(dx,.2,dz,.055,.4,.055,steel);
  }else if(['rack','shelf','cabinet','ups','panel'].includes(kind)){
   b(0,1.3,0,1.2,2.6,.9,kind==='shelf'?0x5a6252:0x203532);
   for(let j=0;j<8;j++){b(0,.3+j*.28,-.47,1.08,.18,.035,kind==='shelf'?0x888b6d:0x162521);if(kind!=='shelf')for(let k=0;k<3;k++)b(-.42+k*.16,.3+j*.28,-.497,.045,.025,.015,j%3===0?0xb69b54:0x65a894,true);}
   if(kind==='rack')b(0,2.75,0,.7,.12,.4,0x161e1c);
   if(detailed&&['shelf','rack'].includes(kind)){const old=kind==='shelf'?group.children.slice(first):[];old.forEach(m=>m.userData.dynamic=true);replaceProp(this,group,p,kind,old);}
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
 makeDon(){return createDon();}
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
  const flash=new THREE.SpotLight(0xf3e6bf,33.6,28,.54,.75,1.35),target=new THREE.Object3D();flash.castShadow=true;flash.shadow.mapSize.set(this.lowQuality?256:512,this.lowQuality?256:512);flash.shadow.camera.near=.08;flash.shadow.camera.far=28;flash.shadow.bias=-.00015;flash.shadow.normalBias=.035;flash.target=target;this.scene.add(root,flash,target);return {mesh:root,rig,limbs,flashArm,lamp,lampTip,flash,target,namePanels,shirt,shirtColor,name:player.name};
 }
 pickLiftFloor(){const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),this.camera);const hit=ray.intersectObjects(this.liftButtons.map(b=>b.mesh))[0];return hit&&hit.distance<4?this.liftButtons.find(b=>b.mesh===hit.object).n:undefined;}
 setQuality(low){this.lowQuality=low;this.flash.shadow.mapSize.set(low?512:1024,low?512:1024);this.flash.shadow.map?.dispose();this.flash.shadow.map=null;for(const {flash} of this.teammates.values()){flash.shadow.mapSize.set(low?256:512,low?256:512);flash.shadow.map?.dispose();flash.shadow.map=null;}this.renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);}
 update(s,p,dt,t,menu=false){
  const activeFloor=p?.f??0;for(let f=0;f<4;f++)this.groups[f].visible=f===activeFloor||p?.transition?.to===f||p?.stair?.to===f||p?.inLift&&(f===s?.lift?.floor||f===s?.lift?.to);
  if(menu){this.camera.position.set(5.5*CELL_X,1.7,10.25*CELL);this.camera.rotation.set(-.035,-Math.PI/2+Math.sin(t*.05)*.07,0);}
  else if(p){
   let x=p.x,z=p.z,y=(p.y??p.f*FLOOR_HEIGHT)+(p.down?.38:p.hidden?.95:p.crawl?.64:1.65);
   if(p.transition){const tr=p.transition,a=Math.min(tr.t/tr.duration,1),ease=a*a*(3-2*a);y=THREE.MathUtils.lerp(tr.from*5,tr.to*5,ease)+1.65;x=THREE.MathUtils.lerp(tr.fromX,tr.x,ease);z=THREE.MathUtils.lerp(tr.fromZ,tr.z,ease);}
   if(p.hidden){const h=WORLD.hides.find(h=>h.id===p.hidden);if(h){x=h.x;z=h.z+.12;y=p.f*FLOOR_HEIGHT+.94;}}
   if(p.moving&&!p.hidden&&!p.crawl&&!p.transition)y+=Math.sin(t*(p.sprinting?16:9))*(p.sprinting?.035:.018);
   const a=1-Math.exp(-dt*22);this.camera.position.lerp(new THREE.Vector3(x,y,z),p.hidden||this.camera.position.distanceTo(new THREE.Vector3(x,y,z))>8?1:a);
   this.camera.rotation.set(p.hidden?THREE.MathUtils.clamp(p.pitch||0,-.28,.28):p.pitch||0,p.hidden?THREE.MathUtils.clamp(Math.atan2(Math.sin(p.yaw||0),Math.cos(p.yaw||0)),-.65,.65):p.yaw||0,0);this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,p.sprinting?82:76,dt*5);this.camera.updateProjectionMatrix();
  }
  if(p?.roll?.until>s?.time){const k=Math.max(0,Math.min(1,(s.time-p.roll.startedAt)/.55));this.camera.position.y-=Math.sin(k*Math.PI)*.65;this.camera.rotation.z=this.reducedFlash?0:Math.sin(k*Math.PI)*.22;}
  for(const [id,root] of this.hides){const occupied=Object.values(s?.players||{}).some(q=>q.hidden===id);root.userData.door.rotation.y=occupied?0:-1.15;}
  this.flash.position.set(.22,-.12,-.08).applyQuaternion(this.camera.quaternion).add(this.camera.position);const forward=new THREE.Vector3(0,0,-1).applyQuaternion(this.camera.quaternion);this.flash.target.position.copy(this.camera.position).add(forward.multiplyScalar(11));this.flash.visible=menu||!!p?.flash;this.flash.intensity=44.8*(.7+.3*Math.min(1,(p?.battery??100)/20));this.localLight.position.copy(this.camera.position);this.localLight.intensity=.35;
  if(s){if(s.liftBroken&&!this.failureSet){this.failureSet=true;for(const sign of this.liftSigns){const old=sign.material;sign.material=this.text('ОБРЫВ КАБЕЛЯ\nТОЛЬКО ЛЕСТНИЦЫ',1.8,.6,'#281d14','#db9d60').material;old.map.dispose();old.dispose();}for(const group of this.groups){this.box(group,23.6,2,25,.035,2,.035,0x101b17);this.box(group,24.5,2.4,25,.035,1.3,.035,0x18221c);}}for(const [id,door] of this.doors){const target=s.open[id]?Math.PI/2:0;door.rotation.y=THREE.MathUtils.lerp(door.rotation.y,target,1-Math.exp(-dt*7));}
   if(this.liftCabin){this.liftCabin.position.y=s.lift.y??s.lift.floor*FLOOR_HEIGHT;this.liftCabin.visible=!s.liftBroken||s.lift.moving;}for(const {mesh,f,side} of this.liftDoors){const closed=s.liftBroken||s.lift.moving||s.lift.floor!==f;const el=WORLD.elevators[f];mesh.position.x=THREE.MathUtils.lerp(mesh.position.x,el.x+side*(closed?1.12:2.22),Math.min(1,dt*5));mesh.scale.x=closed?2.2:.08;}
   for(const button of this.liftButtons){const active=!s.liftBroken&&s.lift.queue.includes(button.n);if(active!==button.active){button.active=active;const old=button.mesh.material;button.mesh.material=this.text(String(button.n+1),.48,.48,active?'#b87722':'#353b40',active?'#ffffff':'#e2ded0').material;old.map.dispose();old.dispose();}}
   const all=[...s.fragments.map(q=>({...q,type:'fragment',visible:!q.taken})),{...s.keyPos,id:'sasha-key',type:'key',visible:!s.key}];
   for(const item of all){let mesh=this.items.get(item.id);if(!mesh){const group=new THREE.Group();group.position.set(item.x,.58,item.z);this.groups[item.f].add(group);if(item.type==='fragment'){const note=this.text('ТАЛМУД\nНОВОЙ МАТЕМАТИКИ\n∑ БУЗА ≠ 0',.58,.4,'#b79ac0','#292134');note.rotation.x=-Math.PI/3;group.add(note);this.box(group,0,-.02,0,.64,.09,.48,0x745579);this.box(group,-.29,.03,0,.035,.015,.45,0xbaa0cc,true);}else{this.box(group,0,0,0,.4,.035,.26,0xc3c6ae);this.box(group,0,.021,.07,.36,.007,.05,0x203c33);this.box(group,-.12,.023,-.04,.065,.007,.06,0xc49c58);const card=this.text('САША / ДОПУСК',.34,.09,'#c3c6ae','#203c33');card.rotation.x=-Math.PI/2;card.position.set(0,.025,-.065);group.add(card);}
    const glow=new THREE.Mesh(new THREE.RingGeometry(.2,.22,24),new THREE.MeshBasicMaterial({color:item.type==='key'?0xedba67:0xb7cb85,side:THREE.DoubleSide,transparent:true,opacity:.2}));glow.rotation.x=-Math.PI/2;glow.position.y=-.5;group.add(glow);mesh=group;this.items.set(item.id,mesh);}
    mesh.visible=item.visible;mesh.position.y=.6+Math.sin(t*2+item.x)*.025;
   }
   const d=s.don;this.monster.visible=d.f===activeFloor||d.transition?.to===activeFloor||d.stair?.to===activeFloor;let dy=d.y??d.f*FLOOR_HEIGHT,dx=d.x,dz=d.z;if(d.transition){const tr=d.transition,a=tr.t/tr.duration;dy=THREE.MathUtils.lerp(tr.from*5,tr.to*5,a);dx=THREE.MathUtils.lerp(tr.fromX,tr.x,a);dz=THREE.MathUtils.lerp(tr.fromZ,tr.z,a);}
   this.monster.position.lerp(new THREE.Vector3(dx,dy,dz),Math.min(1,dt*16));this.monster.rotation.y=d.yaw;animateDon(this.monster,d,s.time,dt);
   for(const q of Object.values(s.players)){if(q.id===p?.id)continue;let actor=this.teammates.get(q.id);if(!actor){actor=this.makeTeammate(q);installColleague(actor);this.teammates.set(q.id,actor);}animateColleague(actor,q,dt);const {mesh,rig,limbs,flashArm,lampTip,flash,target}=actor,visible=(q.f===activeFloor||q.transition?.to===activeFloor||q.stair?.to===activeFloor||q.inLift&&(activeFloor===s.lift.floor||activeFloor===s.lift.to))&&!q.hidden;let qy=q.y??q.f*FLOOR_HEIGHT;if(q.transition){const a=Math.min(1,q.transition.t/q.transition.duration);qy=THREE.MathUtils.lerp(q.transition.from*FLOOR_HEIGHT,q.transition.to*FLOOR_HEIGHT,a*a*(3-2*a));}const rescue=q.transition?.kind==='rescueRope'?rescuePosition(q.transition,q.transition.t/q.transition.duration):null;mesh.visible=visible;mesh.position.set(rescue?.x??q.x,rescue?.y??qy,rescue?.z??q.z);mesh.rotation.set(0,q.yaw||0,q.down?Math.PI/2:0);mesh.scale.y=q.down?.3:q.crawl?.67:1;if(q.roll?.until>s.time){const k=Math.max(0,Math.min(1,(s.time-q.roll.startedAt)/.55));mesh.rotation.x=-k*Math.PI*2;mesh.position.y+=.65;mesh.scale.y=.65;}const gait=q.moving&&!q.down?Math.sin(t*(q.sprinting?12:7))*(q.sprinting?.72:.46):0;for(const limb of limbs){limb.leg.rotation.x=gait*limb.side;limb.arm.rotation.x=limb.arm===flashArm&&q.flash&&!q.down?Math.PI/2+(q.pitch||0):-gait*limb.side;}rig.position.y=q.moving&&!q.down?Math.abs(Math.sin(t*(q.sprinting?12:7)))*.035:0;flash.visible=visible&&!!q.flash&&!q.down&&q.connected!==false;flash.intensity=33.6*(.7+.3*Math.min(1,(q.battery??100)/20));if(flash.visible){mesh.updateMatrixWorld(true);lampTip.getWorldPosition(flash.position);this.remoteFlashEuler.set(q.pitch||0,q.yaw||0,0);this.remoteFlashDirection.set(0,0,-1).applyEuler(this.remoteFlashEuler);target.position.copy(flash.position).addScaledVector(this.remoteFlashDirection,11);}}
   for(const [id,{mesh,flash}] of this.teammates)if(!s.players[id]){mesh.visible=false;flash.visible=false;}
   this.localShadow.visible=!menu&&!!p&&!p.hidden&&!p.transition&&!p.down&&[...this.teammates.values()].some(({flash})=>flash.visible);if(this.localShadow.visible){this.localShadow.position.set(p.x,p.y??p.f*FLOOR_HEIGHT,p.z);this.localShadow.rotation.y=p.yaw||0;this.localShadow.scale.y=p.crawl?.55:1;}
   if(s.count>=9&&!this.reducedFlash)this.localLight.intensity*=Math.sin(t*21)>.91?.12:1;
  }
  const ceilingPower=s?.liftBroken?.18:1;for(const material of this.bakedMaterials)material.lightMapIntensity=LIGHTMAP_INTENSITY*ceilingPower;for(const lamp of this.ceilingLamps)lamp.material.emissiveIntensity=(lamp.glow??.8)*ceilingPower;
  this.storyView.update(s,p,t);this.fireView.update(s,p,t);this.basementView.update(s,p,t);
  if(this.scareTime===null||!this.donScare.render(this.renderer,this.scareTime,dt,this.reducedFlash))this.renderer.render(this.scene,this.camera);
  if(this.scareTime===null)this.donScare.last=null;
 }
}
