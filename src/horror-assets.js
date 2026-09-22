import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

const loader=new GLTFLoader(),cache=new Map();
export function sourceAsset(name){
 if(!cache.has(name))cache.set(name,loader.loadAsync(import.meta.env.BASE_URL+`models/horror/${name}.glb`));
 return cache.get(name);
}
// A separate fit node leaves skeleton bind matrices and animation tracks intact.
export async function fittedAsset(name,size,yaw=0,{uniform=false,preserveMaterials=false}={}){
 const source=await sourceAsset(name),model=clone(source.scene),pivot=new THREE.Group();pivot.add(model);model.rotation.y=yaw;model.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(model),extent=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 model.position.sub(new THREE.Vector3(center.x,box.min.y,center.z));pivot.scale.set(size[0]/extent.x,size[1]/extent.y,size[2]/extent.z);
 if(uniform)pivot.scale.setScalar(size[1]/extent.y);
 model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;const mats=Array.isArray(o.material)?o.material:[o.material];o.material=mats.map(m=>{const copy=m.clone();if(!preserveMaterials){copy.roughness=Math.max(.78,copy.roughness||0);copy.metalness=Math.min(.25,copy.metalness||0);copy.color.multiply(new THREE.Color(.67,.71,.62));}return copy;});if(!Array.isArray(o.material)||mats.length===1)o.material=o.material[0];});
 pivot.name=`asset-${name}`;pivot.userData.licensedAsset=name;return {root:pivot,model,clips:source.animations};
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
  // Establish the authored idle pose BEFORE converting accessory transforms to
  // bone-local space. Independent fit nodes keep bind matrices untouched.
  const mixer=new THREE.AnimationMixer(asset.model),clip=asset.clips.find(c=>c.name.endsWith('|Idle_Neutral'))||asset.clips.find(c=>c.name.endsWith('|Idle'));
  if(!clip)throw Error('Denis idle animation missing');mixer.clipAction(clip).play();mixer.update(0);
  const attachments=[];
  // Fit to the animated skin surface, not the old primitive actor's dimensions.
  shell.updateMatrixWorld(true);
  function frontAt(y){
   let front=Infinity;const vertex=new THREE.Vector3(),inverse=shell.matrixWorld.clone().invert();
   asset.model.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;mesh.skeleton.update();for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,vertex);vertex.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);if(Math.abs(vertex.x)<.085&&Math.abs(vertex.y-y)<.065)front=Math.min(front,vertex.z);}});
   if(!Number.isFinite(front))throw Error(`Denis surface fitting failed at ${y}`);return front;
  }
  function attach(object,boneName,name){
   const bone=asset.model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(boneName));if(!bone?.isBone)throw Error(`Denis bone missing: ${boneName}`);
   object.name=name;shell.updateMatrixWorld(true);
   // Bone.attach decomposes non-uniform fit scales. A matrix-preserving mount
   // retains the exact affine offset (including shear) under animated bones.
   const mount=new THREE.Group();mount.name=`socket-${name}`;mount.matrixAutoUpdate=false;
   mount.matrix.copy(bone.matrixWorld).invert().multiply(object.matrixWorld);
   bone.add(mount);object.removeFromParent();object.position.set(0,0,0);object.quaternion.identity();object.scale.set(1,1,1);mount.add(object);
   attachments.push({object,mount,bone});return object;
  }
  // Keep source skinned legs; rigid trouser boxes used to drift through knees.
  const glasses=new THREE.Group();shell.add(glasses);
  for(const x of [-.048,.048]){box(glasses,metal,x,1.70,-.187,.084,.042,.015);box(glasses,dark,x,1.70,-.198,.066,.029,.008);}
  box(glasses,metal,0,1.70,-.195,.020,.01,.012);
  for(const side of [-1,1])box(glasses,metal,side*.092,1.70,-.13,.012,.012,.12);
  glasses.position.z=frontAt(1.70)+.187-.012;
  attach(glasses,'Head','denis-glasses');
  const badgeGroup=new THREE.Group();shell.add(badgeGroup);
  box(badgeGroup,metal,.015,1.28,frontAt(1.28)-.012,.07,.09,.01);
  const badge=view.makeShirtLabel('ДЭНИС');badge.position.set(0,1.40,frontAt(1.40)-.018);badge.rotation.y=Math.PI;badge.scale.setScalar(.7);badgeGroup.add(badge);
  attach(badgeGroup,'Chest','denis-badge');
  const tablet=await fittedAsset('tablet',[.31,.23,.035]);shell.updateMatrixWorld(true);const wrist=asset.model.getObjectByName('WristR');if(!wrist?.isBone)throw Error('Denis wrist missing');tablet.root.position.copy(shell.worldToLocal(wrist.getWorldPosition(new THREE.Vector3()))).add(new THREE.Vector3(0,-.22,-.025));tablet.root.rotation.x=-.12;shell.add(tablet.root);
  attach(tablet.root,'Wrist.R','denis-tablet');
  denis.rig.visible=false;denis.mesh.add(shell);denis.art={shell,mixer,attachments,clips:asset.clips,lastTime:null};denis.mesh.userData.asset='denis';return shell;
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

// Remote colleagues use the same licensed skinned character family, including
// authored locomotion clips; gameplay, names and flashlights stay authoritative.
export function installColleague(actor){
 const original=[...actor.rig.children];
 actor.assetReady=fittedAsset('denis',[.62,1.88,.55],Math.PI).then(asset=>{
  const mixer=new THREE.AnimationMixer(asset.model),actions={};
  for(const name of ['Idle_Neutral','Walk','Run']){const source=asset.clips.find(c=>c.name.endsWith('|'+name));if(!source)throw Error(`Colleague clip missing: ${name}`);actions[name]=mixer.clipAction(source);}
  actions.Idle_Neutral.play();mixer.update(0);actor.rig.add(asset.root);
  asset.model.traverse(o=>{if(o.isMesh&&o.material.name==='Purple')o.material=actor.shirt;if(o.isSkinnedMesh)o.frustumCulled=false;});
  actor.mesh.updateMatrixWorld(true);
  const sockets=[];
  const mount=(object,boneName)=>{const bone=asset.model.getObjectByName(boneName);if(!bone?.isBone)throw Error(`Colleague bone missing: ${boneName}`);const socket=new THREE.Group();socket.matrixAutoUpdate=false;socket.matrix.copy(bone.matrixWorld).invert().multiply(actor.rig.matrixWorld);bone.add(socket);socket.add(object);sockets.push({object,bone,socket});};
  actor.namePanels.forEach((panel,i)=>{panel.position.set(0,1.40,i? .25:-.25);mount(panel,'Chest');});
  const wrist=asset.model.getObjectByName('WristR'),hand=actor.rig.worldToLocal(wrist.getWorldPosition(new THREE.Vector3()));
  const holder=new THREE.Group();holder.position.copy(hand);actor.rig.add(holder);
  const lamp=actor.lamp;holder.add(lamp);lamp.position.set(0,0,-.09);lamp.rotation.x=Math.PI/2;
  const tip=actor.lampTip;holder.add(tip);tip.position.set(0,0,-.25);mount(holder,'WristR');actor.flashArm=holder;
  for(const o of original)if(o.parent===actor.rig)o.visible=false;
  actor.art={...asset,mixer,actions,current:'Idle_Neutral',sockets};actor.mesh.userData.asset='skinned-colleague';
 }).catch(error=>{actor.mesh.userData.assetError=String(error);console.warn('Colleague model fallback:',error);});
 return actor.assetReady;
}
export function animateColleague(actor,state,dt){
 if(!actor.art)return;const art=actor.art;
 const next=state.moving&&!state.down?(state.sprinting?'Run':'Walk'):'Idle_Neutral';
 if(next!==art.current){art.actions[art.current].fadeOut(.15);art.actions[next].reset().fadeIn(.15).play();art.current=next;}
 art.mixer.update(Math.min(.1,dt));
}
