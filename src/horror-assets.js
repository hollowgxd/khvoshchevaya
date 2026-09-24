import {SASHA_CLIPS,sashaAnimation} from './sasha-animation.js';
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
 const sashaReady=fittedAsset('sasha-rigged',[1.3,2.32,.7],Math.PI,{uniform:true,preserveMaterials:true}).then(asset=>{
  const shell=new THREE.Group();shell.name='sasha-reference-rig';shell.add(asset.root);
  const bones=[],meshes=[];asset.model.traverse(o=>{if(o.isBone)bones.push(o);if(o.isSkinnedMesh){if(!o.geometry.attributes.skinWeight)throw Error('Sasha skin weights missing');meshes.push(o);o.frustumCulled=false;}});
  if(bones.length<20||!meshes.length)throw Error('Sasha deformation rig missing');
  const mixer=new THREE.AnimationMixer(asset.model),actions={};for(const name of SASHA_CLIPS){const clip=asset.clips.find(c=>c.name===name);if(!clip)throw Error(`Sasha clip missing: ${name}`);actions[name]=mixer.clipAction(clip);}
  actions.Idle.play();mixer.update(0);sasha.rig.visible=false;sasha.mesh.add(shell);shell.updateMatrixWorld(true);
  const contacts=[];for(const mesh of meshes){const joints=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight,indices=[];for(let i=0;i<joints.count;i++){for(let j=0;j<4;j++){if(weights.getComponent(i,j)>.5&&/ankle/i.test(mesh.skeleton.bones[joints.getComponent(i,j)]?.name)){indices.push(i);break;}}}const step=Math.max(1,Math.ceil(indices.length/48));if(indices.length)contacts.push({mesh,indices:indices.filter((_,i)=>i%step===0)});}
  sasha.art={...asset,shell,bones,meshes,mixer,actions,contacts,current:'Idle',last:null,lastTime:null,motionUntil:0};sasha.mesh.userData.asset='sasha-volumetric-reference';return shell;
 }).catch(error=>{sasha.mesh.userData.assetError=String(error);throw error;});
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
export function animateStoryAssets(storyView,a,t,stunned,s){
 const art=storyView.sasha.art;
 if(art){
  const dt=art.lastTime===null?0:Math.min(.1,Math.max(0,t-art.lastTime));art.lastTime=t;
  const distance=art.last&&a?Math.hypot(a.x-art.last.x,a.z-art.last.z):0;if(a)art.last={x:a.x,z:a.z};else art.last=null;
  if(!stunned&&distance>.00001&&distance<2)art.motionUntil=t+.12;
  const b=s?.basement,desired=sashaAnimation({stage:s?.story?.stage,elapsed:(s?.time||0)-(s?.story?.startedAt||0),actor:a,ally:!!b?.ally,revive:b?.revive||0,cooling:b?.acReadyAt>(s?.time||0)+50,moving:t<art.motionUntil,time:s?.time||0});
  if(art.current!==desired){art.actions[art.current].fadeOut(.16);art.actions[desired].reset().fadeIn(.16).play();art.current=desired;}
  art.mixer.update(dt);
  // Bounded sole samples preserve floor contact across blends, without full mesh CPU skinning.
  art.shell.updateMatrixWorld(true);const inverse=art.shell.matrixWorld.clone().invert(),v=new THREE.Vector3();let low=Infinity;
  for(const {mesh,indices} of art.contacts){mesh.skeleton.update();for(const i of indices){mesh.getVertexPosition(i,v);v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);low=Math.min(low,v.y);}}
  if(Number.isFinite(low))art.root.position.y-=low;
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
