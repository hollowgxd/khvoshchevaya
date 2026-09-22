import * as THREE from 'three';
import {createDon,animateDon} from './don-model.js';
// Reuse the game's WebGL renderer. The scare is the actual articulated Don,
// not a stretched face photograph, second WebGL context or prerecorded video.
export class DonScare {
 constructor(){
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x030405);
  this.don=createDon();this.scene.add(this.don);this.assetReady=this.don.assetReady;
  this.camera=new THREE.PerspectiveCamera(67,1,.025,12);
  this.scene.add(new THREE.HemisphereLight(0x929a99,0x170b08,.8));
  const key=new THREE.DirectionalLight(0xddd0b3,3.7);key.position.set(-1,3,-3);this.scene.add(key);
  const rim=new THREE.DirectionalLight(0x695957,1.8);rim.position.set(1,2,1);this.scene.add(rim);
  this.last=null;
 }
 render(renderer,time,dt,reduced=false){
  if(!this.don.art)return false;
  if(this.last===null||time<this.last){this.don.art.mixer.stopAllAction();this.don.art.current='Idle';this.don.art.actions.Idle.reset().play();}
  this.last=time;animateDon(this.don,{state:'CHASE',attack:1},time,dt);
  this.don.updateMatrixWorld(true);
  const head=this.don.art.bones.find(b=>b.name==='Head').getWorldPosition(new THREE.Vector3());
  const target=head.clone().add(new THREE.Vector3(0,.075,-.17));
  const approach=reduced?.9:1.05-.37*Math.min(1,time/.65),jolt=reduced?0:Math.sin(time*37)*.012;
  this.camera.position.set(target.x+jolt,target.y+.035,target.z-approach);
  this.camera.lookAt(target);const size=renderer.getSize(new THREE.Vector2());this.camera.aspect=size.x/size.y;this.camera.updateProjectionMatrix();renderer.render(this.scene,this.camera);return true;
 }
}
