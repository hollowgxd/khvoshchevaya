import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const loader=new GLTFLoader(),cache=new Map();
export function sourceAsset(name){
 if(!cache.has(name))cache.set(name,loader.loadAsync(import.meta.env.BASE_URL+`models/horror/${name}.glb`));
 return cache.get(name);
}
// A separate fit node leaves skeleton bind matrices and animation tracks intact.
export async function fittedAsset(name,size,yaw=0){
 const source=await sourceAsset(name),model=clone(source.scene),pivot=new THREE.Group();pivot.add(model);model.rotation.y=yaw;model.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(model),extent=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 model.position.sub(new THREE.Vector3(center.x,box.min.y,center.z));pivot.scale.set(size[0]/extent.x,size[1]/extent.y,size[2]/extent.z);
 model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;const mats=Array.isArray(o.material)?o.material:[o.material];o.material=mats.map(m=>{const copy=m.clone();copy.roughness=Math.max(.78,copy.roughness||0);copy.metalness=Math.min(.25,copy.metalness||0);copy.color.multiply(new THREE.Color(.67,.71,.62));return copy;});if(!Array.isArray(o.material)||mats.length===1)o.material=o.material[0];});
 pivot.name=`asset-${name}`;pivot.userData.licensedAsset=name;return {root:pivot,model,clips:source.animations};
}

export function installDonCavity(root){
 root.assetReady=fittedAsset('don-body',[.83,1.20,.59],Math.PI).then(asset=>{
  const cavity=asset.root;cavity.position.set(0,1.22,-.13);root.body.add(cavity);root.cavity=cavity;
  cavity.traverse(o=>{if(o.isMesh)o.material.color.multiply(new THREE.Color(.46,.58,.51));});
  // The donor's jaw remains skinned, but our grounded locomotion drives the body.
  root.userData.asset='angler-toothed-ribcage';return cavity;
 }).catch(error=>{root.userData.assetError=String(error);console.warn('Don asset fallback:',error);});
}

function part(parent,geometry,material,x,y,z){const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function box(parent,material,x,y,z,w,h,d){return part(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z);}
function agedMaterial(color,metal=false){return new THREE.MeshStandardMaterial({color,roughness:metal?.72:.97,metalness:metal?.45:.02});}

export function installStoryActors(view){
 const {sasha,denis}=view.storyView;
 const sashaReady=fittedAsset('sasha-body',[1.24,2.32,.64],Math.PI).then(asset=>{
  const shell=new THREE.Group();shell.name='sasha-welding-rig';shell.add(asset.root);
  const steel=agedMaterial(0x404c46,true),black=agedMaterial(0x101716),leather=agedMaterial(0x3b3328),brass=agedMaterial(0x857556,true);
  const mask=new THREE.Group();mask.position.set(0,2.13,-.025);shell.add(mask);
  const outline=new THREE.Shape();outline.moveTo(-.30,.30);outline.lineTo(.30,.30);outline.lineTo(.29,-.18);outline.lineTo(.19,-.37);outline.lineTo(-.19,-.37);outline.lineTo(-.29,-.18);outline.closePath();
  const shield=part(mask,new THREE.ExtrudeGeometry(outline,{depth:.29,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025}),steel,0,0,-.36);
  box(mask,black,0,.06,-.394,.40,.145,.035);const glass=agedMaterial(0x1b4039,true);glass.emissive=new THREE.Color(0x164b3d);glass.emissiveIntensity=.35;box(mask,glass,0,.06,-.415,.32,.088,.01);
  for(const x of [-.235,.235])for(const y of [-.23,.23])part(mask,new THREE.SphereGeometry(.023,8,6),brass,x,y,-.39);
  for(let i=0;i<7;i++)box(mask,black,-.15+i*.05,-.20,-.394,.018,.08,.014);
  const apron=new THREE.Shape();apron.moveTo(-.27,1.61);apron.lineTo(.27,1.61);apron.lineTo(.42,.51);apron.lineTo(.19,.47);apron.lineTo(.02,.61);apron.lineTo(-.05,.47);apron.lineTo(-.42,.52);apron.closePath();
  part(shell,new THREE.ExtrudeGeometry(apron,{depth:.035,bevelEnabled:false}),leather,0,0,-.34);
  for(const x of [-.24,.24]){box(shell,leather,x,1.78,-.20,.065,.40,.36);box(shell,brass,x,1.61,-.38,.065,.06,.025);}
  box(shell,black,0,1.28,-.377,.37,.23,.025);box(shell,brass,.22,1.26,-.40,.035,.32,.035);
  for(let i=0;i<8;i++)box(shell,black,-.30+i*.078,.64+(i%3)*.07,-.382,.025,.15,.01);
  const bones=[];asset.model.traverse(o=>{if(o.isBone&&/^(thigh|upper_arm)/.test(o.name))bones.push({bone:o,rest:o.quaternion.clone(),side:/L$/.test(o.name)?1:-1,arm:o.name.startsWith('upper_arm')});});
  sasha.rig.visible=false;sasha.mesh.add(shell);sasha.art={shell,bones,mask,last:null,stride:0};sasha.mesh.userData.asset='sasha-body';return shell;
 }).catch(error=>{sasha.mesh.userData.assetError=String(error);console.warn('Sasha asset fallback:',error);});
 const denisReady=fittedAsset('denis',[.62,1.88,.55],Math.PI).then(async asset=>{
  const shell=new THREE.Group();shell.name='denis-devops-rig';shell.add(asset.root);
  const dark=agedMaterial(0x182b29),metal=agedMaterial(0x6e7f76,true);
  // Long trousers over the original shorts; glasses, badge and tablet distinguish
  // the developer without copying another game's character.
  for(const x of [-.13,.13])box(shell,dark,x,.46,0,.19,.69,.22);
  for(const x of [-.048,.048]){box(shell,metal,x,1.70,-.187,.084,.042,.015);box(shell,dark,x,1.70,-.198,.066,.029,.008);}
  box(shell,metal,0,1.70,-.195,.020,.01,.012);box(shell,metal,.17,1.33,-.225,.09,.13,.01);
  const badge=view.makeShirtLabel('ДЭНИС');badge.position.set(0,1.40,-.249);badge.rotation.y=Math.PI;badge.scale.setScalar(.7);shell.add(badge);
  const tablet=await fittedAsset('tablet',[.31,.23,.035]);tablet.root.position.set(.05,.98,-.37);tablet.root.rotation.x=-.4;shell.add(tablet.root);
  const mixer=new THREE.AnimationMixer(asset.model),clip=asset.clips.find(c=>c.name.endsWith('|Idle_Neutral'))||asset.clips.find(c=>c.name.endsWith('|Idle'));if(clip)mixer.clipAction(clip).play();
  denis.rig.visible=false;denis.mesh.add(shell);denis.art={shell,mixer,lastTime:null};denis.mesh.userData.asset='denis';return shell;
 }).catch(error=>{denis.mesh.userData.assetError=String(error);console.warn('Denis asset fallback:',error);});
 return Promise.all([sashaReady,denisReady]);
}
export function animateStoryAssets(storyView,a,t,stunned){
 const art=storyView.sasha.art;
 if(art){const distance=art.last&&a?Math.hypot(a.x-art.last.x,a.z-art.last.z):0;if(a)art.last={x:a.x,z:a.z};const moving=!stunned&&distance>.00001&&distance<2;if(moving)art.stride+=distance*4.2;
  const dt=Math.min(.1,Math.max(0,t-(art.lastTime??t)));art.lastTime=t;art.motion=THREE.MathUtils.lerp(art.motion||0,moving?1:0,Math.min(1,dt*8));
  for(const q of art.bones){q.bone.quaternion.copy(q.rest);q.bone.rotateX(Math.sin(art.stride)*q.side*(q.arm?-.16:.32)*art.motion);}
  art.mask.rotation.z=Math.sin(t*.8)*.015;
 }
 const denis=storyView.denis.art;if(denis){const dt=denis.lastTime===null?0:Math.min(.1,Math.max(0,t-denis.lastTime));denis.lastTime=t;denis.mixer.update(dt);}
}

// Asynchronous replacement: leave the existing prop in place on load failure.
// Existing collision volumes, route geometry and lightmap charts are untouched.
export function replaceProp(view,group,p,kind,fallback=[]){
 const parent=new THREE.Group();parent.position.set(p.x,0,p.z);parent.rotation.y=p.rot||0;group.add(parent);
 const task=(async()=>{
  const specs=kind==='shelf'?[['shelf',[1.12,2.50,.82],0,0,0,Math.PI/2]]:
   kind==='rack'?[['switch',[.98,.16,.59],0,2.63,0,0],['modem',[.30,.30,.31],.35,2.82,0,0]]:
   [['crt',[.54,.45,.39],.27,.855,.10,-Math.PI/2],['laptop',[.40,.22,.29],-.43,.855,0,0]];
  for(const [name,size,x,y,z,yaw]of specs){const asset=await fittedAsset(name,size,yaw);asset.root.position.set(x,y,z);parent.add(asset.root);}
  // No geometry removal is required for rack-mounted extras. Desk/shelf
  // placeholders are separate groups so they can be hidden after successful load.
  parent.userData.ready=true;
  fallback.forEach(mesh=>mesh.visible=false);
 })().catch(error=>{parent.userData.assetError=String(error);console.warn('Office asset fallback:',error);});
 view.assetTasks.push(task);return parent;
}
