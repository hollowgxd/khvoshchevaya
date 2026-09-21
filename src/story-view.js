import {animateDon} from './don-model.js';
import * as THREE from 'three';
import {STORY} from '../shared/story.js';
import {installStoryActors,animateStoryAssets} from './horror-assets.js';

// Native geometry and the same worn materials as the existing four floors.
export class StoryView{
 constructor(view){this.v=view;this.air=[];this.lastDisplay='';}
 cable(group,points,color=0x263c37,r=.035){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,24,r,6,false),this.v.mat(color));mesh.castShadow=true;group.add(mesh);return mesh;}
 build(g){
  const v=this.v,b=(...a)=>v.box(g,...a);
  // Long laboratory bench; apparatus sits on top, leaving a circulation aisle.
  b(54, .84,3.6,6,.16,1.2,0x6e7057,false,'wood');for(const x of [51.3,56.7])b(x,.4,3.6,.13,.8,1,0x344641,false,'metal');
  for(let n=0;n<5;n++){const x=51.5+n*1.2;b(x,1.16,3.7,.85,.5,.65,0x5c7065,false,'metal');b(x,1.2,4.04,.65,.3,.035,0x6a9d85,true);for(let k=0;k<3;k++)b(x-.25+k*.23,.99,4.08,.06,.06,.04,0xd6bd76);this.cable(g,[[x,1,3.9],[x+.3,.7,4.3],[x+.5,.1,4.5],[x+.8,.08,3]],0x24332e);}
  for(const x of [51,54,57]){b(x,1.35,1.7,1.4,2.7,.6,0x263e36,false,'metal');for(let k=0;k<7;k++){b(x,.3+k*.33,2.03,1.2,.2,.025,0x151f1c);b(x-.4,.3+k*.33,2.05,.04,.04,.02,0xa9c679,true);}}
  const label=v.text('ПАЯЛЬНАЯ / ХВОЩЕВАЯ\nВЫСОКОЕ НАПРЯЖЕНИЕ',2.6,.5,'#b8a975','#28352c');label.position.set(47.77,2.9,7.2);label.rotation.y=-Math.PI/2;g.add(label);
  b(46.3,1.45,9.6,.2,1.2,1.2,0x34483f,false,'metal');const diagram=v.text('PE → N → L → DATA\n1     2     3     4',1.6,.44,'#b4ba9d','#1c3931');diagram.position.set(46.18,2.35,9.6);diagram.rotation.y=-Math.PI/2;g.add(diagram);
  for(let i=0;i<4;i++){const z=9.1+i*.28;this.cable(g,[[46.15,1.9,z],[46,1.5,z+.1],[45.95,1.1-i*.08,z]],STORY.colors[i],.047);for(let n=0;n<3;n++)b(45.95+n*.025,1.07-i*.08,z+n*.015,.012,.15,.012,0xbf9152);}
  // Key-card reader. The surrounding wall is a real closed room in WORLD.
  b(47.76,1.5,8.1,.1,.35,.2,0x182d28);b(47.69,1.58,8.1,.025,.055,.13,0x94aa6d,true);
  const outside=new THREE.Group();outside.position.y=15;v.scene.add(outside);this.outside=outside;
  const ob=(...a)=>v.box(outside,...a);
  ob(76,.0,6,12,.2,10,0x303f3b,false,'floor');ob(76,3.5,6,12,.18,10,0x34443d,false,'ceiling');
  for(const z of [1.2,10.8])ob(76,1.75,z,12,3.5,.25,0x4f6860,false,'wall');ob(81.8,1.75,6,.25,3.5,10,0x4f6860,false,'wall');
  for(const [z,len] of [[2.65,2.9],[8.05,5.5]])ob(70.2,1.75,z,.25,3.5,len,0x4f6860,false,'wall');ob(70.2,3.1,4.8,.3,.8,2,0x34483f);
  ob(78.5,.8,3,3,.18,2,0x6e7057,false,'wood');for(let n=0;n<3;n++){ob(77.5+n,1.25,2.9,.8,.65,.3,0x223b33);ob(77.5+n,1.25,3.065,.68,.48,.02,0x649180,true);}
  const denisSign=v.text('ДЭНИС\nАНАЛОГОВОЕ НАБЛЮДЕНИЕ',3,.6,'#90aa96','#152d24');denisSign.position.set(77,2.7,1.36);outside.add(denisSign);
  // Both endpoints have an actual window aperture, rails and a thick fibre span.
  for(const x of [59,70.2]){ob(x,.9,4.8,.25,.16,2,0x7e897a);ob(x,2.9,4.8,.25,.16,2,0x7e897a);for(const z of [3.8,5.8])ob(x,1.9,z,.22,2,.12,0x7e897a,false,'metal');}
  this.cable(outside,[[57,1,4.8],[60,1,4.8],[64,.1,4.8],[68,.55,4.8],[73,1,4.8]],0x809987,.095);
  for(const z of [4.35,5.25])this.cable(outside,[[58,2, z],[64,1.15,z],[71,2,z]],0x4f665b,.025);
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(18,18),new THREE.MeshBasicMaterial({color:0x07100e,side:THREE.DoubleSide}));sky.position.set(65,-6,6);sky.rotation.x=-Math.PI/2;outside.add(sky);
  for(const [x,z]of [[56,2.2],[79,9.9]]){ob(x,2.7,z,1.6,.45,.4,0x99aaa0,false,'plastic');for(let n=0;n<6;n++)ob(x-.65+n*.26,2.64,z+.23,.16,.12,.04,0x263b33);}
  const fill=new THREE.PointLight(0x91b8a5,16,15,1.5);fill.position.set(76,17.5,6);v.scene.add(fill);this.fill=fill;v.mergeStatic(outside);
 }
 init(){
  const v=this.v;this.sasha=v.makeTeammate({name:'САША / ПЕРЕПРОВЕРКА',shirtColor:0x9b7543});this.denis=v.makeTeammate({name:'ДЭНИС',shirtColor:0x477e80});this.denis.mesh.position.set(78,15,6);this.denis.mesh.rotation.y=Math.PI;this.denis.flash.visible=false;
  // Aluminised flame-resistant hood, dark visor and insulated gloves.
  const rig=this.sasha.rig;v.box(rig,0,1.79,.02,.49,.49,.46,0x8c927f,false,'metal');v.box(rig,0,1.8,-.225,.34,.2,.025,0x101c18);v.box(rig,0,1.08,-.2,.32,.45,.04,0x6a715f,false,'metal');for(const {arm}of this.sasha.limbs)v.box(arm,0,-.5,0,.18,.24,.18,0x353c30);
  this.cineDon=v.makeDon();v.scene.add(this.cineDon);
  const panel=document.createElement('canvas');panel.width=768;panel.height=384;this.canvas=panel;this.texture=new THREE.CanvasTexture(panel);this.texture.colorSpace=THREE.SRGBColorSpace;this.monitor=new THREE.Mesh(new THREE.PlaneGeometry(2.8,1.4),new THREE.MeshBasicMaterial({map:this.texture}));this.monitor.position.set(54,17.35,2.15);v.scene.add(this.monitor);
  const button=v.text('ОБНОВИТЬ ВРЕМЯ',1.25,.23,'#a88961','#20281f');button.position.set(54.4,16.07,4.03);v.scene.add(button);this.button=button;
  this.arm=new THREE.Group();v.scene.add(this.arm);v.box(this.arm,0,0,-.5,.12,.13,1,0x68675e);v.box(this.arm,0,0,-1,.25,.12,.2,0x918c7d);
  this.phone=new THREE.Group();this.phone.position.set(56.3,16.5,3.7);v.scene.add(this.phone);v.box(this.phone,0,0,0,.38,.13,.25,0x182f28);v.box(this.phone,0,.11,0,.48,.1,.13,0x4a6255);this.cable(this.phone,[[.2,.1,0],[.35,0,.1],[.42,-.5,.12]],0x15231c,.02);
  this.wireLinks=STORY.colors.map((color,i)=>{const group=new THREE.Group();v.scene.add(group);const z=9.1+i*.28;this.cable(group,[[45.95,16.1-i*.08,z],[45.8,16.45,z],[46.1,16.85,z]],color,.04);v.box(group,46.06,16.92,z,.04,.065,.065,0xa5cf85,true);return group;});
  this.powerLead=new THREE.Group();v.scene.add(this.powerLead);this.cable(this.powerLead,[[54.3,16.3,3.3],[54.4,16.05,3.8],[54.4,16.1,4.03]],0xb6945d,.04);
  this.sinfaze=new THREE.Group();v.scene.add(this.sinfaze);const beam=this.cable(this.sinfaze,[[54,17.5,7.6],[55,17.8,5],[54,16.8,2.9]],0xbdb28a,.035);beam.material=new THREE.MeshBasicMaterial({color:0xbdb28a,transparent:true,opacity:.45});
  this.mark=new THREE.Mesh(new THREE.RingGeometry(.45,.55,32),new THREE.MeshBasicMaterial({color:0xe3bb72,side:THREE.DoubleSide,transparent:true,opacity:.85}));this.mark.rotation.x=-Math.PI/2;v.scene.add(this.mark);
  this.usb=new THREE.Group();v.box(this.usb,0,0,0,.18,.07,.34,0x364b42);v.box(this.usb,0,0,-.21,.14,.05,.13,0xb4bfa9,false,'metal');v.scene.add(this.usb);
  this.assetsReady=installStoryActors(v);
 }
 display(text,percent,reversed){const key=text+percent+reversed;if(key===this.lastDisplay)return;this.lastDisplay=key;const c=this.canvas.getContext('2d');c.fillStyle='#091913';c.fillRect(0,0,768,384);c.fillStyle=reversed?'#c18a64':'#b5caa6';c.font='bold 33px monospace';c.fillText('МАТЕМАТИКА / ГЛАВНЫЙ МОДУЛЬ',30,55);c.font='bold 80px monospace';c.fillText(`${percent}%`,35,165);c.fillRect(35,200,6.9*percent,18);c.font='25px monospace';c.fillText(text,35,278);c.fillText(reversed?'23:59 ← 23:58 ← 23:57':'СИНХРОНИЗАЦИЯ ШТАТНАЯ',35,332);this.texture.needsUpdate=true;}
 update(s,p,t){
  if(!this.sasha)return;const v=this.v,story=s?.story,stage=story?.stage,cin=stage==='cinematic',escape=stage==='escape',hunt=stage==='hunt'||stage==='fire',elapsed=cin?s.time-story.startedAt:0;
  this.outside.visible=p?.f===3;this.fill.visible=p?.f===3;this.monitor.visible=p?.f===3;this.button.visible=p?.f===3;this.phone.visible=p?.f===3;this.denis.mesh.visible=p?.f===3;this.denis.flash.visible=false;
  this.sasha.mesh.visible=p?.f===(story?.sasha?.f??3)&&(cin||escape||hunt);this.sasha.flash.visible=false;
  const a=story?.sasha;this.sasha.mesh.position.set(hunt?a.x:54,(hunt?a.f:3)*5,hunt?a.z:2.9);this.sasha.mesh.rotation.y=hunt?a.yaw:Math.PI;this.sasha.mesh.scale.y=1;if(hunt&&a.transition)this.sasha.mesh.position.y=5*THREE.MathUtils.lerp(a.transition.from,a.transition.to,Math.min(1,a.transition.t/a.transition.duration));
  for(const limb of this.sasha.limbs){limb.arm.rotation.x=cin&&elapsed>=14&&elapsed<25?1.3:Math.sin(t*5)*.2;limb.leg.rotation.x=hunt&&a.stunnedUntil>s.time?0:Math.sin(t*5)*.23*limb.side;}
  animateStoryAssets(this,hunt?a:null,t,!!a&&(a.stunnedUntil>s.time||a.state==='STUNNED'));
  this.cineDon.visible=p?.f===3&&(escape||cin&&elapsed>=9);this.cineDon.position.set(54,15,7.6);this.cineDon.rotation.y=0;this.cineDon.scale.y=1;animateDon(this.cineDon,{state:escape?'STUNNED':'PATROL'},t);
  this.wireLinks.forEach((link,i)=>link.visible=p?.f===3&&(story?.wires.length||0)>i);this.powerLead.visible=cin&&elapsed>=14&&elapsed<30;
  this.sinfaze.visible=cin&&elapsed>=26&&elapsed<36;
  this.arm.visible=cin&&elapsed>=20&&elapsed<30;if(this.arm.visible){this.arm.position.set(54.4,16.25,7);this.arm.scale.z=1+Math.min(1,(elapsed-20)/3)*2;this.arm.rotation.x=-.05;}
  const percent=cin?(elapsed<9?Math.floor(elapsed/9*90):elapsed<24?90:Math.max(0,90-Math.floor((elapsed-24)*15))):0;this.display(stage==='collect'||stage==='wiring'?'ОЖИДАНИЕ КОМПОНЕНТОВ':cin&&elapsed<24?'ОБНОВЛЕНИЕ ШТАТНО': 'ОБНОВЛЕНИЕ ПРЕРВАНО',percent,elapsed>=24||hunt||escape);
  this.phone.rotation.z=cin&&elapsed>=36&&elapsed<40?Math.sin(t*40)*.07:0;
  if(cin){v.monster.visible=false;v.localShadow.visible=false;v.camera.position.set(elapsed>=9&&elapsed<14?53:52,16.65,elapsed>=9&&elapsed<14?4.7:7.7);v.camera.lookAt(elapsed>=9&&elapsed<14?new THREE.Vector3(54,17,7.6):new THREE.Vector3(54,16.5,3.1));if(elapsed>=36){v.camera.position.set(55,16.9,6.1);v.camera.lookAt(56.3,16.5,3.7);}v.flash.position.copy(v.camera.position);v.flash.target.position.set(elapsed>=36?56.3:54,16.5,elapsed>=36?3.7:3);}
  if(escape)v.monster.visible=false;
  if(p?.transition?.kind==='rope'){const q=p.transition,k=Math.min(1,q.t/q.duration);v.camera.position.set(THREE.MathUtils.lerp(q.fromX,q.x,k),16.25-Math.sin(k*Math.PI)*.8,THREE.MathUtils.lerp(q.fromZ,q.z,k));v.camera.lookAt(q.x,16.2,q.z);}
  while(this.air.length<(story?.fields.length||0)){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(STORY.acRadius,STORY.acRadius,2,32,1,true),new THREE.MeshBasicMaterial({color:0x90cbbb,wireframe:true,transparent:true,opacity:.1,depthWrite:false}));v.scene.add(mesh);this.air.push(mesh);}
  this.air.forEach((mesh,i)=>{const q=story?.fields[i];mesh.visible=!!q&&q.f===p?.f;if(q){mesh.position.set(q.x,q.f*5+1,q.z);mesh.rotation.y=t*.15;}});
  const m=p?.cameraMark;this.mark.visible=!!m&&m.until>s.time&&m.f===p.f;if(m)this.mark.position.set(m.x,m.f*5+.08,m.z);
  const usb=story?.flash;this.usb.visible=hunt&&(usb?.status==='dropped'||usb?.status==='don')&&p?.f===(usb.status==='don'?s.don.f:usb.f);if(this.usb.visible){const q=usb.status==='don'?s.don:usb;this.usb.position.set(q.x+(usb.status==='don'?.45*Math.cos(q.yaw):0),q.f*5+(usb.status==='don'?1.3:.15),q.z-(usb.status==='don'?.45*Math.sin(q.yaw):0));this.usb.rotation.y=t;}
 }
}
