import * as THREE from 'three';
import {WORLD} from '../shared/world.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {installDonCavity} from './horror-assets.js';

// The screamer is projected onto a sculpted, closed volume, not a billboard.
// All limbs have explicit shoulders/elbows/wrists or hips/knees/ankles.
const up=new THREE.Vector3(0,1,0),v=(x,y,z)=>new THREE.Vector3(x,y,z);
let materials;
function palette(){
 if(materials)return materials;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');c.fillStyle='#817e67';c.fillRect(0,0,256,256);
 let seed=41;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<9000;i++){c.fillStyle=i%7===0?'#35483a55':i%3===0?'#bab29266':'#323c2e44';const r=rnd()*2+.3;c.beginPath();c.ellipse(rnd()*256,rnd()*256,r,r*.6,0,0,7);c.fill();}
 const map=new THREE.CanvasTexture(canvas);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;
 const face=new THREE.TextureLoader().load(new URL('../public/images/don-face-v2.png',import.meta.url).href);face.colorSpace=THREE.SRGBColorSpace;
 materials={skin:new THREE.MeshStandardMaterial({color:0xaaa28b,map,bumpMap:map,bumpScale:.026,roughness:.89}),cloth:new THREE.MeshStandardMaterial({color:0x252d27,map,roughness:1}),bone:new THREE.MeshStandardMaterial({color:0xa49c78,roughness:.75}),hair:new THREE.MeshStandardMaterial({color:0x727b6a,roughness:1}),mould:new THREE.MeshStandardMaterial({color:0x52664a,roughness:1}),black:new THREE.MeshStandardMaterial({color:0x060907,roughness:.25}),face:new THREE.MeshStandardMaterial({map:face,color:0xb7b9a2,roughness:.86})};return materials;
}
function mesh(parent,geometry,material,position=v(0,0,0),scale){const m=new THREE.Mesh(geometry,material);m.position.copy(position);if(scale)m.scale.copy(scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function ellipsoid(parent,position,scale,material,detail=18){return mesh(parent,new THREE.SphereGeometry(1,detail,12),material,position,scale);}
function tube(parent,points,r,mat){return mesh(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),12,r,5,false),mat);}
function consolidate(group){group.updateMatrixWorld(true);const buckets=new Map();for(const child of [...group.children])if(child.isMesh){child.updateMatrix();const geom=child.geometry.clone().applyMatrix4(child.matrix);if(!buckets.has(child.material))buckets.set(child.material,[]);buckets.get(child.material).push(geom);group.remove(child);child.geometry.dispose();}
 for(const [material,geometries]of buckets){const flat=geometries.map(g=>g.index?g.toNonIndexed():g),merged=mergeGeometries(flat);mesh(group,merged,material);for(const g of new Set([...flat,...geometries]))g.dispose();}}
function segment(parent,r1,r2,material){const profile=[[0,-.5],[r2*.65,-.46],[r2,-.31],[r2*.85,-.1],[r1*.9,.16],[r1,.31],[r1*.7,.45],[0,.5]].map(([x,y])=>new THREE.Vector2(x,y));return mesh(parent,new THREE.LatheGeometry(profile,16),material);}
function between(mesh,a,b){mesh.position.copy(a).add(b).multiplyScalar(.5);const d=b.clone().sub(a);mesh.quaternion.setFromUnitVectors(up,d.clone().normalize());mesh.scale.y=d.length();}
export function createDon(){
 const m=palette(),root=new THREE.Group();root.name='don-khvoshcheone';root.body=new THREE.Group();root.add(root.body);root.arms=[];root.legs=[];
 const body=root.body;
 ellipsoid(body,v(0,1.65,.14),v(.27,.48,.20),m.skin);
 ellipsoid(body,v(-.05,2.12,.16),v(.43,.52,.25),m.skin);
 ellipsoid(body,v(-.12,2.40,.28),v(.39,.23,.27),m.cloth);
 // Torn classic jacket, collapsed around a second toothed mouth in the ribcage.
 for(const side of [-1,1]){const lap=ellipsoid(body,v(side*.27,1.9,.20),v(.14,.49,.24),m.cloth);lap.rotation.z=side*-.17;
  for(let j=0;j<6;j++)tube(body,[v(side*.06,2.26-j*.11,-.055),v(side*.23,2.21-j*.105,-.10),v(side*.32,2.16-j*.10,.01)],.025,m.skin);
  for(let j=0;j<5;j++){const strip=mesh(body,new THREE.ConeGeometry(.08,.42+(j%2)*.14,5),m.cloth,v(side*(.12+j*.045),1.15+(j%2)*.08,.17));strip.rotation.z=Math.PI+side*.15;}
 }
 for(let j=0;j<10;j++)ellipsoid(body,v(-.045,1.48+j*.095,.34),v(.055,.045,.065),m.bone,10);
 for(let j=0;j<22;j++){const a=j*2.4;ellipsoid(body,v(Math.sin(a)*.36,1.6+(j%8)*.105,.18+Math.cos(a)*.19),v(.025+(j%3)*.008,.022,.018),j%3?m.mould:m.bone,8);}
 // Pointed lapels, torn shirt collar and oxidised buttons: remnants of a suit.
 for(const side of [-1,1]){
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([side*.10,2.47,-.11,side*.40,2.24,-.16,side*.22,1.99,-.22],3));geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,.5,.5,0],2));geo.setIndex([0,1,2]);geo.computeVertexNormals();const lapel=mesh(body,geo,m.cloth);lapel.material.side=THREE.DoubleSide;
  tube(body,[v(side*.08,2.49,-.12),v(side*.18,2.38,-.20),v(side*.12,2.31,-.22)],.025,m.bone);
  for(let i=0;i<3;i++)ellipsoid(body,v(side*.29,1.6+i*.17,-.09),v(.020,.023,.012),m.bone,8);
 }
 tube(body,[v(.03,2.38,.08),v(.04,2.52,-.05),v(.12,2.6,-.26)],.105,m.skin);
 consolidate(body);
 const head=root.head=new THREE.Group();head.position.set(.09,2.64,-.30);body.add(head);
 ellipsoid(head,v(0,0,.035),v(.30,.52,.25),m.skin,32);
 const positions=[],uv=[],indices=[];const rows=36,cols=36;
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  const phi=y/rows*Math.PI,theta=(x/cols-.5)*Math.PI;
  const px=.30*Math.sin(phi)*Math.sin(theta),py=.52*Math.cos(phi);
  let pz=-.25*Math.sin(phi)*Math.cos(theta);
  const nose=Math.exp(-((px/.065)**2+((py-.02)/.19)**2));
  const mouth=Math.exp(-((px/.105)**2+((py+.25)/.14)**2));
  pz-=nose*.065;pz+=mouth*.045;
  positions.push(px,py,pz-.007);uv.push(.50+px*.92,.515+py*.88);
  if(y<rows&&x<cols){const a=y*(cols+1)+x,b=a+cols+1;indices.push(a,a+1,b,a+1,b+1,b);}
 }
 const faceGeo=new THREE.BufferGeometry();faceGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));faceGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));faceGeo.setIndex(indices);faceGeo.computeVertexNormals();
 // UV surface winds towards -Z (the same forward direction used by the AI).
 const face=mesh(head,faceGeo,m.face);face.material.side=THREE.DoubleSide;face.name='sculpted-screamer-face';
 for(const side of [-1,1]){ellipsoid(head,v(side*.29,-.02,.02),v(.06,.13,.045),m.skin);}
 // Uneven physical teeth and a recessed jaw silhouette survive side lighting,
 // unlike the original face photograph alone.
 ellipsoid(head,v(0,-.25,-.243),v(.125,.16,.040),m.black,20);
 for(const side of [-1,1])for(let i=0;i<9;i++){
  const x=(i-4)*.026,length=.045+((i*7)%5)*.012;
  const tooth=mesh(head,new THREE.ConeGeometry(.014,length,6),m.bone,v(x,-.25+side*.11,-.278-Math.cos(x*9)*.006));tooth.rotation.z=side>0?Math.PI:0;tooth.rotation.x=(i%3-1)*.14;
 }
 consolidate(head);
 const hair=root.hair=new THREE.Group();head.add(hair);
 for(let i=0;i<210;i++){
  const a=(i/210)*Math.PI*2,x=Math.cos(a)*.29,z=Math.sin(a)*.23;
  // Keep the face readable; the longest damp strands hang at the temples/back.
  if(z<-.08&&Math.abs(x)<.20)continue;
  const length=.48+(i%17)*.037,wind=Math.sin(i*23.4)*.045;
  tube(hair,[v(x*.7,.41,z*.7),v(x*1.15+wind,.18,z+.04),v(x*1.25-wind,-.25,z+.08),v(x*1.35+Math.sin(i)*.07,-length,z+.1)],.0015+(i%4)*.001,i%6===0?m.mould:m.hair);
 }
 for(let i=0;i<16;i++)tube(hair,[v(Math.sin(i*2)*.24,.4,Math.cos(i*2)*.16),v(Math.sin(i*2)*.27,.48+(i%3)*.012,Math.cos(i*2)*.22)],.004,m.hair);
 consolidate(hair);root.veilHair=hair;
 for(const side of [-1,1]){
  const hand=new THREE.Group();root.add(hand);hand.name=side<0?'left-dragging-claws':'right-dragging-claws';
  ellipsoid(hand,v(0,0,0),v(.115,.075,.19),m.skin);
  for(let i=0;i<5;i++){const x=(i-2)*.055,len=.23+(2-Math.abs(i-2))*.075;
   tube(hand,[v(x,0,-.10),v(x*1.6,-.035,-.22),v(x*1.8,-.08,-.23-len*.55)],.021,m.skin);
   tube(hand,[v(x*1.8,-.08,-.23-len*.55),v(x*1.9,-.13,-.28-len),v(x*1.8,-.12,-.39-len)],.011,m.bone);
  }consolidate(hand);
  const shoulder=ellipsoid(root,v(0,0,0),v(.16,.17,.17),m.skin),elbow=ellipsoid(root,v(0,0,0),v(.085,.10,.085),m.bone);
  const upper=segment(root,.13,.085,m.skin),lower=segment(root,.085,.045,m.skin);
  root.arms.push({side,hand,shoulder,elbow,upper,lower});
  const foot=new THREE.Group();root.add(foot);ellipsoid(foot,v(0,0,-.08),v(.09,.10,.22),m.skin);
  for(let i=0;i<3;i++)tube(foot,[v((i-1)*.055,0,-.20),v((i-1)*.07,-.055,-.36)],.017,m.bone);consolidate(foot);
  const knee=ellipsoid(root,v(0,0,0),v(.11,.11,.10),m.bone),thigh=segment(root,.15,.09,m.cloth),shin=segment(root,.085,.05,m.skin);
  root.legs.push({side,foot,knee,thigh,shin});
 }
 root.userData.lastPosition=null;root.userData.stride=0;root.userData.motion=0;
 installDonCavity(root);
 animateDon(root,{state:'PATROL'},0,.016);return root;
}
export function animateDon(root,actor,t,dt=.016){
 const data=root.userData,last=data.lastPosition,position=root.position;
 const travelled=last?Math.hypot(position.x-last.x,position.z-last.z):0;data.lastPosition=position.clone();
 const stunned=actor.state==='STUNNED',chasing=actor.state==='CHASE';
 const moving=!stunned&&travelled>.0002&&travelled<2;
 data.motion=THREE.MathUtils.lerp(data.motion,moving?1:0,Math.min(1,dt*10));if(moving)data.stride+=travelled*(chasing?4:3.2);
 const phase=data.stride,motion=data.motion,breathe=Math.sin(t*1.7)*.018;
 const doorway=Number.isFinite(actor.x)&&WORLD.doors.some(d=>d.f===actor.f&&Math.hypot(actor.x-d.x,actor.z-d.z)<2.1);
 data.crouch=THREE.MathUtils.lerp(data.crouch||0,doorway?1:0,Math.min(1,dt*12));const bodyScale=1-.32*data.crouch,fold=1-.43*data.crouch;root.body.scale.y=bodyScale;
 root.body.position.y=(stunned?-.30:0)+breathe+Math.sin(phase*2)*.024*motion;
 root.body.rotation.set(stunned?.18:chasing?.16:.035,Math.sin(phase)*.04*motion,Math.sin(phase)*.06*motion);
 root.head.rotation.set(-.04+Math.sin(t*1.3)*.025,Math.sin(t*.8)*.08,-.13+Math.sin(t*2.3)*.018);
 if(chasing&&Math.sin(t*2.1)>.96)root.head.rotation.z-=.12;
 root.hair.rotation.x=Math.sin(phase+1)*.04*motion;
 // Foot contact is explicit; only the short recovery phase lifts a limb.
 for(const arm of root.arms){const side=arm.side,p=phase+(side<0?0:Math.PI),lift=Math.pow(Math.max(0,Math.sin(p)),4)*.17*motion;
  const shoulder=v(side*.43,2.18*bodyScale+root.body.position.y,.1),wrist=v(side*(.58+.10*Math.cos(p)*motion)*fold,.17+lift,.10+Math.cos(p)*.35*motion);
  const elbow=v(side*(.86+.05*Math.sin(p))*fold,1.19*bodyScale+lift*.4,.37+Math.cos(p)*.12*motion);
  arm.shoulder.position.copy(shoulder);arm.elbow.position.copy(elbow);between(arm.upper,shoulder,elbow);between(arm.lower,elbow,wrist);arm.hand.position.copy(wrist);arm.hand.rotation.y=side*-.15;
 }
 for(const leg of root.legs){const side=leg.side,p=phase+(side<0?Math.PI:0),lift=Math.pow(Math.max(0,Math.sin(p)),3)*.20*motion;
  const hip=v(side*.19,1.43*bodyScale+root.body.position.y,.17),ankle=v(side*.32,.115+lift,.30+Math.cos(p)*.32*motion),knee=v(side*.50,.82*bodyScale+lift*.2,-.10+Math.cos(p)*.10*motion);
  leg.knee.position.copy(knee);between(leg.thigh,hip,knee);between(leg.shin,knee,ankle);leg.foot.position.copy(ankle);leg.foot.rotation.y=-side*.20;
 }
}
