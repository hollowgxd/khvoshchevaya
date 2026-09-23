import * as THREE from 'three';
import {WORLD} from '../shared/world.js';
import {fittedAsset} from './horror-assets.js';
import {donVocalEnvelope} from './horror-cues.js';
import {finishDonMaterial} from './don-materials.js';

export function createDon(){
 const root=new THREE.Group();root.name='don-khvoshcheone';
 root.userData={stride:0,motion:0,crouch:0,lastPosition:null};
 root.assetReady=fittedAsset('don-rigged',[1.65,3.1,.65],Math.PI,{uniform:true,preserveMaterials:true}).then(asset=>{
  asset.model.traverse(o=>{if(o.isMesh)for(const m of (Array.isArray(o.material)?o.material:[o.material]))finishDonMaterial(m);});
  const meshes=[],bones=[];asset.model.traverse(o=>{if(o.isSkinnedMesh){if(!o.geometry.attributes.skinWeight||!o.geometry.attributes.skinIndex)throw Error('Don skin attributes missing');meshes.push(o);o.frustumCulled=false;}if(o.isBone)bones.push(o);});
  if(meshes.length<1||bones.length<20)throw Error('Don deform rig missing');
  const mixer=new THREE.AnimationMixer(asset.model),actions={};for(const name of ['Idle','Walk','Chase','Attack']){const clip=asset.clips.find(c=>c.name===name);if(!clip)throw Error(`Don ${name} missing`);actions[name]=mixer.clipAction(clip);}
  actions.Idle.play();mixer.update(0);root.add(asset.root);root.updateMatrixWorld(true);
  // Cache sole/lower-leg support vertices once. Evaluating every face/hair vertex
  // every frame needlessly ran the full skinning pass on the CPU twice per actor.
  const contacts=[],vertex=new THREE.Vector3(),inverse=root.matrixWorld.clone().invert();
  for(const mesh of meshes){mesh.skeleton.update();const indices=[];for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,vertex);vertex.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);if(vertex.y<.42||(vertex.y<1.16&&Math.abs(vertex.x)>.50))indices.push(i);}if(indices.length)contacts.push({mesh,indices});}
  if(!contacts.length)throw Error('Don support skin missing');
  // Foot support needs a bounded sample, not all vertices of detailed boots.
  for(const contact of contacts){const step=Math.max(1,Math.floor(contact.indices.length/64));contact.indices=contact.indices.filter((_,i)=>i%step===0);}
  root.art={...asset,baseScale:asset.root.scale.clone(),mixer,actions,current:'Idle',meshes,bones,contacts};root.userData.asset='don-volumetric-reference';return asset.root;
 }).catch(error=>{root.userData.assetError=String(error);throw error;});
 return root;
}
export function animateDon(root,actor,t,dt=.016){
 const data=root.userData,last=data.lastPosition,position=root.position,travelled=last?Math.hypot(position.x-last.x,position.z-last.z):0;data.lastPosition=position.clone();
 const moving=actor.state!=='STUNNED'&&travelled>.0002&&travelled<2;
 const doorway=Number.isFinite(actor.x)&&WORLD.doors.some(d=>d.f===actor.f&&Math.hypot(actor.x-d.x,actor.z-d.z)<2.1);
 data.crouch=THREE.MathUtils.lerp(data.crouch||0,doorway?1:0,Math.min(1,dt*12));
 if(!root.art||!root.visible)return;const art=root.art;
 const desired=actor.attack>0?'Attack':moving?(actor.state==='CHASE'?'Chase':'Walk'):'Idle';
 if(art.current!==desired){art.actions[art.current].fadeOut(.18);art.actions[desired].reset().fadeIn(.18).play();art.current=desired;}
 art.mixer.update(Math.min(.1,Math.max(0,dt))*(actor.state==='STUNNED'?.15:1));
 // .8 s authoritative foot phase drives each half of the 1.6 s gait. Reconcile
 // softly across network snapshots without resetting independent spasm curves.
 if(moving&&Number.isFinite(actor.foot)&&desired!=='Attack'){
  const action=art.actions[desired],period=desired==='Chase'?.4:.8,phase=action.time%period;
  let error=actor.foot-phase;if(error>period/2)error-=period;if(error<-period/2)error+=period;
  action.time=Math.max(0,action.time+error*Math.min(1,dt*10));art.mixer.update(0);
 }
 const jaw=art.bones.find(b=>b.name==='Jaw');if(jaw&&desired!=='Attack'&&actor.state!=='STUNNED')jaw.rotation.x+=donVocalEnvelope(t)*.22;
 art.root.scale.y=art.baseScale.y*(1-.29*data.crouch);
 // Sample skinned vertices, not static bind-pose bounds, to keep the lowest
 // supporting foot on the ground throughout all gait and doorway blends.
 root.updateMatrixWorld(true);let minimum=Infinity;const vertex=new THREE.Vector3(),inverse=root.matrixWorld.clone().invert();
 for(const {mesh,indices} of art.contacts){mesh.skeleton.update();for(const i of indices){mesh.getVertexPosition(i,vertex);vertex.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);minimum=Math.min(minimum,vertex.y);}}
 if(Number.isFinite(minimum))art.root.position.y-=minimum;
}
