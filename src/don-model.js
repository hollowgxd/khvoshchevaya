import * as THREE from 'three';
import {WORLD} from '../shared/world.js';
import {fittedAsset} from './horror-assets.js';

export function createDon(){
 const root=new THREE.Group();root.name='don-khvoshcheone';
 root.userData={stride:0,motion:0,crouch:0,lastPosition:null};
 root.assetReady=fittedAsset('don-rigged',[3.07,3.1,.752],Math.PI).then(asset=>{
  const meshes=[],bones=[];asset.model.traverse(o=>{if(o.isSkinnedMesh){if(!o.geometry.attributes.skinWeight||!o.geometry.attributes.skinIndex)throw Error('Don skin attributes missing');meshes.push(o);o.frustumCulled=false;}if(o.isBone)bones.push(o);});
  if(meshes.length<1||bones.length<20)throw Error('Don deform rig missing');
  const mixer=new THREE.AnimationMixer(asset.model),actions={};for(const name of ['Idle','Walk','Chase','Attack']){const clip=asset.clips.find(c=>c.name===name);if(!clip)throw Error(`Don ${name} missing`);actions[name]=mixer.clipAction(clip);}
  actions.Idle.play();mixer.update(0);root.add(asset.root);root.updateMatrixWorld(true);
  // Cache sole/lower-leg support vertices once. Evaluating every face/hair vertex
  // every frame needlessly ran the full skinning pass on the CPU twice per actor.
  const contacts=[],vertex=new THREE.Vector3(),inverse=root.matrixWorld.clone().invert();
  for(const mesh of meshes){mesh.skeleton.update();const indices=[];for(let i=0;i<mesh.geometry.attributes.position.count;i++){mesh.getVertexPosition(i,vertex);vertex.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);if(vertex.y<.42)indices.push(i);}if(indices.length)contacts.push({mesh,indices});}
  if(!contacts.length)throw Error('Don support skin missing');
  root.art={...asset,baseScale:asset.root.scale.clone(),mixer,actions,current:'Idle',meshes,bones,contacts};root.userData.asset='crawlmaster-full-skinned';return asset.root;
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
 art.root.scale.y=art.baseScale.y*(1-.29*data.crouch);
 // Sample skinned vertices, not static bind-pose bounds, to keep the lowest
 // supporting foot on the ground throughout all gait and doorway blends.
 root.updateMatrixWorld(true);let minimum=Infinity;const vertex=new THREE.Vector3(),inverse=root.matrixWorld.clone().invert();
 for(const {mesh,indices} of art.contacts){mesh.skeleton.update();for(const i of indices){mesh.getVertexPosition(i,vertex);vertex.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);minimum=Math.min(minimum,vertex.y);}}
 if(Number.isFinite(minimum))art.root.position.y-=minimum;
}
