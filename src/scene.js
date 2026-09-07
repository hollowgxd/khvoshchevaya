import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {WORLD,CELL,SIZE,FLOOR_HEIGHT,POSTERS,FLOOR_NAMES} from '../shared/world.js';
const palettes=[{wall:0x777a68,floor:0x464c43,accent:0xb2b785},{wall:0x647577,floor:0x303d3f,accent:0x9db7b6},{wall:0x717252,floor:0x3d4230,accent:0xb1b67b},{wall:0x40575b,floor:0x253235,accent:0x87b8ab}];
export class View{
 constructor(container){
  this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.5;container.appendChild(this.renderer.domElement);
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x090e0e);this.scene.fog=new THREE.FogExp2(0x101919,.028);this.camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.06,100);this.camera.rotation.order='YXZ';this.scene.add(new THREE.HemisphereLight(0xa4c4be,0x192224,1.25));
  const sun=new THREE.DirectionalLight(0xccd2af,1.25);sun.position.set(12,30,-15);this.scene.add(sun);
  this.flash=new THREE.SpotLight(0xf3e6bf,48,29,.58,.62,1.1);this.flash.position.set(0,0,0);this.scene.add(this.flash,this.flash.target);
  this.localLight=new THREE.PointLight(0xb1c3b0,7,13,1.5);this.scene.add(this.localLight);
  this.materials=new Map();this.unit=new THREE.BoxGeometry(1,1,1);this.groups=[];this.doors=new Map();this.items=new Map();this.hides=new Map();this.teammates=new Map();this.pools=[];this.liftSigns=[];this.failureSet=false;
  this.build();this.monster=this.makeDon();this.scene.add(this.monster);this.monster.visible=false;
  window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);});
 }
 mat(color,emissive=false){const key=`${color}-${emissive}`;if(!this.materials.has(key))this.materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.94,metalness:.05,...(emissive?{emissive:color,emissiveIntensity:.8}:{})}));return this.materials.get(key);}
 box(group,x,y,z,w,h,d,color,emissive=false){const m=new THREE.Mesh(this.unit,this.mat(color,emissive));m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;}
 text(text,w=2,h=1.2,bg='#d1cdb6',fg='#252f29'){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384;const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,768,384);c.fillStyle=fg;c.font='bold 32px monospace';c.textAlign='center';const lines=text.split('\n');for(let i=0;i<lines.length;i++)c.fillText(lines[i],384,160+(i-(lines.length-1)/2)*43);c.font='13px monospace';c.fillText('ХВОЩЕВАЯ  /  ВНУТРЕННИЙ ДОКУМЕНТ',384,350);c.strokeStyle=fg;c.strokeRect(22,22,724,340);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));return mesh;
 }
 pool(group,x,z,color){if(!this.poolTexture){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(220,236,186,.18)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);this.poolTexture=new THREE.CanvasTexture(c);}const plane=new THREE.Mesh(new THREE.PlaneGeometry(11,11),new THREE.MeshBasicMaterial({map:this.poolTexture,transparent:true,depthWrite:false,color}));plane.rotation.x=-Math.PI/2;plane.position.set(x,.012,z);group.add(plane);}
 build(){for(let f=0;f<4;f++){
  const g=new THREE.Group();g.position.y=f*FLOOR_HEIGHT;this.groups.push(g);this.scene.add(g);const pal=palettes[f];
  this.box(g,24,-.15,24,50,.3,50,pal.floor);this.box(g,24,3.7,24,50,.18,50,0x343e39);
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
   if(WORLD.floors[f][z][x]==='#'){this.box(g,x*CELL,1.8,z*CELL,CELL,3.6,CELL,pal.wall);this.box(g,x*CELL,.18,z*CELL,CELL+.018,.18,CELL+.018,0x323e36);}
  }
  // Ceiling grid and floor expansion joints use long shared geometry.
  for(let n=0;n<21;n++){this.box(g,n*CELL,.003,24,.018,.008,48,0x192623);this.box(g,24,.003,n*CELL,48,.008,.018,0x192623);this.box(g,n*CELL,3.58,24,.035,.05,48,0x222d2c);}
  for(const [x,z] of [[4,10],[10,10],[16,10],[4,4],[10,4],[16,4],[4,16],[10,16],[16,16]]){this.box(g,x*CELL,3.5,z*CELL,1.7,.08,.35,pal.accent,true);this.box(g,x*CELL,3.56,z*CELL,1.9,.08,.5,0x263530);this.pool(g,x*CELL,z*CELL,pal.accent);}
  for(const p of WORLD.props.filter(p=>p.f===f))this.prop(g,p);
  for(const d of WORLD.doors.filter(p=>p.f===f)){
   const hinge=new THREE.Group();hinge.position.set(d.x,0,d.z);hinge.rotation.y=d.axis==='x'?0:Math.PI/2;g.add(hinge);const panel=new THREE.Group();hinge.add(panel);this.box(panel,0,1.4,0,2.15,2.8,.13,0x34483f);this.box(panel,.65,1.2,-.13,.12,.06,.2,0xbac1aa);this.box(panel,0,2.0,-.075,.6,.7,.02,0x6b8580);this.doors.set(d.id,panel);
  }
  for(const h of WORLD.hides.filter(p=>p.f===f)){
   const box=new THREE.Group();box.position.set(h.x,0,h.z);g.add(box);this.box(box,0,1.25,.6,1.55,2.5,.08,0x33423c);this.box(box,-.75,1.25,0,.1,2.5,1.2,0x3c5148);this.box(box,.75,1.25,0,.1,2.5,1.2,0x3c5148);this.box(box,0,2.5,0,1.6,.1,1.2,0x3c5148);this.box(box,-.52,1.25,-.55,.4,2.5,.08,0x4b6558);
   const label=this.text(h.kind==='кабинка'?'WC':'ТИХИЙ РЕЖИМ',1,.32,'#59745d','#c2d0b7');label.position.set(0,2.25,-.62);box.add(label);this.hides.set(h.id,box);
  }
  for(const s of WORLD.stairs.filter(p=>p.f===f)){
   const sg=new THREE.Group();sg.position.set(s.x,0,s.z);g.add(sg);const dir=s.up?1:-1;
   for(let k=0;k<7;k++)this.box(sg,0,.065+k*.09,dir*(k*.22-.6),1.8,.13+k*.18,.22,0x546459);
   this.box(sg,-1,1.1,0,.05,1.6,2.2,0x99a994);this.box(sg,1,1.1,0,.05,1.6,2.2,0x99a994);
   const label=this.text(s.up?'ЛЕСТНИЦА ↑\nЭТАЖ '+Math.min(4,f+2):'ЛЕСТНИЦА ↓\nЭТАЖ '+Math.max(1,f),2,.9,'#234334','#b2cab3');label.position.set(0,2.6,.8);sg.add(label);
  }
  const el=WORLD.elevators[f];this.box(g,el.x,0.03,el.z,2.2,.05,2.2,0x78837a);this.box(g,el.x-1.1,1.5,el.z+.9,.1,3,.15,0xaab6a0);this.box(g,el.x+1.1,1.5,el.z+.9,.1,3,.15,0xaab6a0);this.box(g,el.x,3,el.z+.9,2.3,.12,.15,0xaab6a0);
  const liftSign=this.text(`ЛИФТ  ${String(f+1).padStart(2,'0')}\n↑ E   /   Q ↓`,1.8,.6,'#172a25','#c2bd89');liftSign.position.set(el.x,2.6,el.z+.82);g.add(liftSign);this.liftSigns.push(liftSign);
  const bathroom=this.text('САНУЗЕЛ\nНЕ СМЫВАЙТЕ МАТЕМАТИКУ',2,.65);bathroom.position.set(2*CELL,2.7,15*CELL-.15);g.add(bathroom);
  const floorSign=this.text(`ХВОЩЕВАЯ / ${f+1}\n${FLOOR_NAMES[f].toUpperCase()}`,4,1,'#b4ba9d','#1c3931');floorSign.position.set(10*CELL,2.4,8*CELL-1.22);g.add(floorSign);
  for(let i=0;i<4;i++){const note=this.text(POSTERS[(f*3+i)%POSTERS.length],1.15,.8);note.position.set((3+i*4)*CELL,1.7,.02+CELL);g.add(note);}
  if(f===0){
   const glass=new THREE.Mesh(new THREE.BoxGeometry(.045,2.8,3.6),new THREE.MeshStandardMaterial({color:0x86a49a,transparent:true,opacity:.18,roughness:.2,depthWrite:false}));glass.position.set(12*CELL,1.4,3*CELL);g.add(glass);this.box(g,12*CELL,2.85,3*CELL,.07,.07,3.7,0x304d40);
   for(let n=0;n<3;n++)this.box(g,(5+n*.7)*CELL,1.3,2*CELL,.27,1.1,.12,[0x544f38,0x3e4f3f,0x596058][n]);
  }
  if(f>=2){
   for(const x of [7,13]){this.box(g,x*CELL,3.15,24,.65,.5,43,0x3c5049);for(let k=0;k<10;k++)this.box(g,x*CELL,2.89,3+k*4,.7,.04,.07,0x728070);}
   const panel=this.text(f===2?'СДЕРЖИВАНИЕ: НЕ СНИМАТЬ ПИТАНИЕ':'СЕРВЕР 12: НЕ ОТВЕЧАЙТЕ',2.2,.65,'#bbb077','#39372a');panel.position.set(16*CELL,2.3,12*CELL-.13);g.add(panel);
  }
  // Hand-placed loose paper, cables and forgotten mugs. Clutter differs by floor.
  for(let i=0;i<20;i++){const x=2+(i*7+f*3)%17,z=2+(i*11+f)%17;if(WORLD.floors[f][z][x]==='.'){
   const paper=this.box(g,x*CELL+.3,.018,z*CELL-.3,.3,.01,.42,0xaab39a);paper.rotation.y=i*1.7;
   if(f>1)this.box(g,x*CELL,.04,z*CELL,1.6,.045,.055,0x151e1c);
  }}
  this.mergeStatic(g);
 }
 const g=this.groups[3],q=WORLD.final;this.box(g,q.x,1.4,q.z+.8,2.3,2.8,.18,0x233e32);const label=this.text('САША ПАЯЛЬНИК\nМАТЕМАТИКА — ВНУТРЬ\nПОСТОРОННИМ ПО ЗАПИСИ',2.1,1.1,'#d6be7d','#20392b');label.position.set(q.x,1.8,q.z+.69);g.add(label);this.box(g,q.x,.8,q.z-.4,1.8,.1,.6,0x556d5a);this.box(g,q.x+.45,1,q.z-.4,.1,.3,.1,0xdca15b,true);
 }
 mergeStatic(g){const batches=new Map(),remove=[];g.updateMatrixWorld(true);for(const child of g.children){if(child.isMesh&&child.geometry===this.unit){const geo=child.geometry.clone();child.updateMatrix();geo.applyMatrix4(child.matrix);const list=batches.get(child.material)||[];list.push(geo);batches.set(child.material,list);remove.push(child);}}for(const child of remove)g.remove(child);for(const [mat,geos] of batches){const geo=mergeGeometries(geos);for(const old of geos)old.dispose();g.add(new THREE.Mesh(geo,mat));}}
 prop(group,p){const {x,z,kind}=p;const b=(dx,y,dz,w,h,d,c,e=false)=>this.box(group,x+dx,y,z+dz,w,h,d,c,e);const wood=0x6e7057,steel=0x344641;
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
 makeDon(){const root=new THREE.Group(),body=new THREE.Group();root.add(body);const b=(parent,x,y,z,w,h,d,col)=>this.box(parent,x,y,z,w,h,d,col);
  b(body,0,1.9,0,.7,1.2,.38,0x242d27);b(body,.04,2.58,-.05,.39,.57,.35,0x9b9c77);b(body,.04,2.92,0,.6,.09,.52,0x161f1a);b(body,.04,3.02,0,.38,.2,.35,0x161f1a);
  b(body,-.04,2.63,-.231,.065,.025,.015,0x090d0b);b(body,.13,2.63,-.231,.065,.025,.015,0x090d0b);b(body,.04,2.43,-.24,.21,.12,.02,0x303328);b(body,.03,1.9,-.21,.055,.72,.015,0x948663);
  root.limbs=[];for(const side of [-1,1]){const arm=new THREE.Group();arm.position.set(side*.44,2.3,0);body.add(arm);b(arm,side*.07,-.85,0,.15,1.8,.17,0x343d30);b(arm,side*.1,-1.87,-.05,.18,.4,.1,0x999d77);root.limbs.push(arm);const leg=new THREE.Group();leg.position.set(side*.18,1.35,0);body.add(leg);b(leg,side*.12,-.63,0,.19,1.3,.23,0x303b30);b(leg,side*.15,-1.3,-.12,.22,.12,.44,0x18291f);root.limbs.push(leg);}
  root.body=body;return root;
 }
 setQuality(low){this.renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.5));this.renderer.setSize(innerWidth,innerHeight);}
 update(s,p,dt,t,menu=false){
  const activeFloor=p?.f??0;for(let f=0;f<4;f++)this.groups[f].visible=f===activeFloor||p?.transition?.to===f;
  if(menu){this.camera.position.set(5.5*CELL,1.7,10.25*CELL);this.camera.rotation.set(-.035,-Math.PI/2+Math.sin(t*.05)*.07,0);}
  else if(p){
   let x=p.x,z=p.z,y=p.f*5+(p.down?.38:p.hidden?.95:p.crawl?.64:1.65);
   if(p.transition){const tr=p.transition,a=Math.min(tr.t/tr.duration,1),ease=a*a*(3-2*a);y=THREE.MathUtils.lerp(tr.from*5,tr.to*5,ease)+1.65;x=THREE.MathUtils.lerp(tr.fromX,tr.x,ease);z=THREE.MathUtils.lerp(tr.fromZ,tr.z,ease);}
   if(p.moving&&!p.hidden&&!p.crawl&&!p.transition)y+=Math.sin(t*(p.sprinting?16:9))*(p.sprinting?.035:.018);
   const a=1-Math.exp(-dt*22);this.camera.position.lerp(new THREE.Vector3(x,y,z),this.camera.position.distanceTo(new THREE.Vector3(x,y,z))>8?1:a);
   this.camera.rotation.set(p.pitch||0,p.yaw||0,0);this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,p.sprinting?82:76,dt*5);this.camera.updateProjectionMatrix();
  }
  this.flash.position.copy(this.camera.position);const forward=new THREE.Vector3(0,0,-1).applyQuaternion(this.camera.quaternion);this.flash.target.position.copy(this.camera.position).add(forward.multiplyScalar(8));this.flash.visible=menu||!!p?.flash;this.localLight.position.copy(this.camera.position);this.localLight.intensity=menu?9:5;
  if(s){if(s.liftBroken&&!this.failureSet){this.failureSet=true;for(const sign of this.liftSigns){const old=sign.material;sign.material=this.text('ОБРЫВ КАБЕЛЯ\nТОЛЬКО ЛЕСТНИЦЫ',1.8,.6,'#281d14','#db9d60').material;old.map.dispose();old.dispose();}for(const group of this.groups){this.box(group,23.6,2,25,.035,2,.035,0x101b17);this.box(group,24.5,2.4,25,.035,1.3,.035,0x18221c);}}for(const [id,door] of this.doors){const target=s.open[id]?Math.PI/2:0;door.rotation.y=THREE.MathUtils.lerp(door.rotation.y,target,Math.min(1,dt*7));}
   const all=[...s.fragments.map(q=>({...q,type:'fragment',visible:!q.taken})),{...s.keyPos,id:'sasha-key',type:'key',visible:!s.key}];
   for(const item of all){let mesh=this.items.get(item.id);if(!mesh){const group=new THREE.Group();group.position.set(item.x,.58,item.z);this.groups[item.f].add(group);if(item.type==='fragment'){const note=this.text('ТАЛМУД\nНОВОЙ МАТЕМАТИКИ\n∑ БУЗА ≠ 0',.58,.4,'#cfcca4','#344737');note.rotation.x=-Math.PI/3;group.add(note);this.box(group,0,-.5,0,.6,.13,.5,0x465240);}else{this.box(group,0,0,0,.3,.06,.08,0xe3b968,true);this.box(group,-.14,0,0,.07,.06,.24,0xe3b968,true);this.box(group,.14,0,.05,.07,.06,.14,0xe3b968,true);}
    const glow=new THREE.Mesh(new THREE.RingGeometry(.2,.22,24),new THREE.MeshBasicMaterial({color:item.type==='key'?0xedba67:0xb7cb85,side:THREE.DoubleSide,transparent:true,opacity:.5}));glow.rotation.x=-Math.PI/2;glow.position.y=-.5;group.add(glow);mesh=group;this.items.set(item.id,mesh);}
    mesh.visible=item.visible;mesh.position.y=.6+Math.sin(t*2+item.x)*.025;
   }
   const d=s.don;this.monster.visible=d.f===activeFloor||d.transition?.to===activeFloor;let dy=d.f*5,dx=d.x,dz=d.z;if(d.transition){const tr=d.transition,a=tr.t/tr.duration;dy=THREE.MathUtils.lerp(tr.from*5,tr.to*5,a);dx=THREE.MathUtils.lerp(tr.fromX,tr.x,a);dz=THREE.MathUtils.lerp(tr.fromZ,tr.z,a);}
   this.monster.position.lerp(new THREE.Vector3(dx,dy,dz),Math.min(1,dt*16));this.monster.rotation.y=d.yaw;this.monster.body.rotation.z=Math.sin(t*3)*.055;this.monster.body.position.y=Math.sin(t*5)*.045;
   this.monster.limbs.forEach((l,i)=>{l.rotation.x=Math.sin(t*(d.state==='CHASE'?9:4)+i*2.3)*(i%2?.5:.16);l.rotation.z=Math.sin(t*3+i)*.1;});
   for(const q of Object.values(s.players)){if(q.id===p?.id)continue;let mesh=this.teammates.get(q.id);if(!mesh){mesh=new THREE.Group();this.box(mesh,0,.9,0,.45,1.2,.3,0x728b77);this.box(mesh,0,1.65,0,.28,.3,.28,0xb1af88);this.box(mesh,0,1.1,-.18,.17,.3,.04,0xbc8f52);const name=this.text(q.name,.9,.24,'#20362d','#c1caa2');name.position.y=2.1;mesh.add(name);this.scene.add(mesh);this.teammates.set(q.id,mesh);}mesh.visible=q.f===activeFloor&&!q.hidden;mesh.position.set(q.x,q.f*5,q.z);mesh.rotation.y=q.yaw;mesh.scale.y=q.down?.25:q.crawl?.5:1;}
   for(const [id,mesh] of this.teammates)if(!s.players[id])mesh.visible=false;
   if(s.count>=9&&!this.reducedFlash)this.localLight.intensity*=Math.sin(t*21)>.91?.12:1;
  }
  this.renderer.render(this.scene,this.camera);
 }
}
