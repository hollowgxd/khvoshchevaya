import * as THREE from 'three';
import {OLEG} from '../shared/oleg.js';
import {fittedAsset} from './horror-assets.js';

// Original articulated cult compiler; no additional remote assets or per-frame geometry allocation.
function compiler(v,worker=false){
 const root=new THREE.Group();root.name=worker?'hollow-worker':'oleg-compiler';
 const mat=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:.84,metalness:.15});
 const cloth=mat(worker?0x51584a:0x242b2a),skin=mat(0x92917d),iron=mat(0x434b49),black=mat(0x101718);
 const mesh=(parent,g,m,x,y,z,s=[1,1,1])=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(...s);parent.add(o);return o;};
 const ell=(p,m,x,y,z,s)=>mesh(p,new THREE.SphereGeometry(1,16,12),m,x,y,z,s);
 const box=(p,m,x,y,z,s)=>mesh(p,new THREE.BoxGeometry(...s),m,x,y,z);
 const torso=new THREE.Group();torso.position.y=1.35;root.add(torso);
 ell(torso,cloth,0,.24,0,[.49,.67,.26]);box(torso,iron,0,-.22,0,[.83,.1,.52]);
 for(let i=0;i<5;i++)box(torso,iron,-.26+i*.13,.18,-.245,[.07,.52,.035]);
 const head=new THREE.Group();head.position.y=.92;torso.add(head);
 if(worker){ell(head,skin,0,0,0,[.2,.25,.19]);ell(head,iron,0,.15,0,[.25,.12,.23]);box(head,black,0,-.02,-.181,[.3,.07,.035]);}
 else{
  box(head,iron,0,0,0,[.65,.49,.46]);box(head,black,0,0,-.245,[.55,.38,.04]);
  const screen=v.text('SEGFAULT\n0xDEAD',.5,.3,'#061512','#95e3b8');screen.position.set(0,0,-.27);screen.rotation.y=Math.PI;head.add(screen);
  for(const x of [-.37,.37]){box(head,iron,x,.1,.02,[.08,.7,.12]);ell(head,skin,x,.43,.02,[.06,.09,.06]);}
  for(let i=0;i<7;i++)box(head,black,-.23+i*.077,.255,.04,[.024,.025,.34]);
  const badge=v.text('ОЛЭГ\nC / ROOT',.43,.25,'#293331','#c3c5aa');badge.position.set(.02,.34,-.285);badge.rotation.y=Math.PI;torso.add(badge);
 }
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.position.set(side*.52,.53,0);torso.add(arm);arms.push(arm);
  ell(arm,cloth,side*.045,-.22,0,[.20,.33,.21]);const elbow=new THREE.Group();elbow.position.set(side*.07,-.48,0);arm.add(elbow);arm.userData.elbow=elbow;
  ell(elbow,skin,0,-.23,0,[.135,.27,.14]);ell(elbow,black,0,-.47,-.015,[.14,.16,.14]);
  if(!worker){box(elbow,iron,0,-.2,-.145,[.24,.36,.07]);for(let r=0;r<4;r++)for(let c=0;c<3;c++)box(elbow,black,-.07+c*.07,-.08-r*.075,-.19,[.045,.04,.025]);}
  const leg=new THREE.Group();leg.position.set(side*.25,1.15,0);root.add(leg);legs.push(leg);ell(leg,cloth,0,-.25,0,[.21,.42,.23]);ell(leg,cloth,0,-.71,0,[.17,.29,.18]);box(leg,black,0,-1.03,-.09,[.35,.22,.49]);
 }
 if(!worker){
  const coat=mesh(torso,new THREE.CylinderGeometry(.42,.70,1.15,12,1,true),cloth,0,-.47,.035);coat.material.side=THREE.DoubleSide;
  for(let n=0;n<5;n++){const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.36+n*.17,.9,.19),new THREE.Vector3(-.5+n*.22,.5,.40),new THREE.Vector3(-.25+n*.12,-.4,.28)]);torso.add(new THREE.Mesh(new THREE.TubeGeometry(curve,14,.025,5,false),black));}
 }
 root.userData={torso,head,arms,legs};if(!worker)root.scale.setScalar(1.3);return root;
}
export class OlegView{
 constructor(v,parent){
  this.v=v;this.root=new THREE.Group();this.root.name='oleg-encounter';parent.add(this.root);this.actor=compiler(v);this.root.add(this.actor);
  this.minions=new Map();this.zones=new Map();this.shots=[];
  // Shared numeral textures/materials: at most 72 active bullet sprites.
  this.bitTemplates=[0,1].map(n=>v.text(String(n),.3,.42,'#071a1400','#acffca'));
  this.neckMaterial=new THREE.MeshStandardMaterial({color:0x867b65,roughness:.95});
  this.headTemplate=null;
  const task=fittedAsset('don-rigged',[1.65,3.1,.65],Math.PI,{uniform:true,preserveMaterials:true}).then(asset=>{
   asset.root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(asset.root),height=bounds.max.y-bounds.min.y,cut=bounds.min.y+height*.80,center=new THREE.Vector3();bounds.getCenter(center);const template=new THREE.Group();
   asset.root.traverse(m=>{if(!m.isMesh)return;if(m.isSkinnedMesh)m.skeleton.update();const pos=m.geometry.attributes.position,index=m.geometry.index,groups=m.geometry.groups.length?m.geometry.groups:[{start:0,count:index?index.count:pos.count,materialIndex:0}];
    for(const group of groups){const vertices=[],uvs=[];for(let n=group.start;n<group.start+group.count;n+=3){const ids=[0,1,2].map(k=>index?index.getX(n+k):n+k),points=ids.map(id=>{const p=new THREE.Vector3();m.getVertexPosition(id,p);return p.applyMatrix4(m.matrixWorld);});if(points.some(p=>p.y<cut))continue;for(let k=0;k<3;k++){const p=points[k];vertices.push(p.x-center.x,p.y-cut,p.z-center.z);const uv=m.geometry.attributes.uv;uvs.push(uv?uv.getX(ids[k]):0,uv?uv.getY(ids[k]):0);}}
     if(!vertices.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeVertexNormals();template.add(new THREE.Mesh(g,Array.isArray(m.material)?m.material[group.materialIndex]:m.material));}
   });if(!template.children.length)throw Error('Don head extraction failed');template.name='don-head-extracted';template.scale.setScalar(2.3);this.headTemplate=template;
  });v.assetTasks.push(task);
  this.label=v.text('gcc nightmare.c\n[ КОМПИЛЯЦИЯ ]',3,.7,'#081913','#a4e7b2');this.label.position.y=4;this.actor.add(this.label);
  this.hud=document.createElement('section');this.hud.id='oleg-hud';this.hud.innerHTML='<strong>ОЛЭГ · КОМПИЛЯТОР БЕЗДНЫ</strong><progress max="1000" value="1000"></progress><span></span>';document.body.append(this.hud);
 }
 update(s,p,t){
  const o=s?.basement?.boss;this.root.visible=!!o&&p?.f===-1;this.hud.hidden=!this.root.visible||o.state==='dormant';if(!o||!this.root.visible)return;
  this.hud.querySelector('progress').value=o.hp;this.hud.querySelector('span').textContent=o.state==='defeated'?'ПОВЕРЖЕН · ВОСКРЕШЕНИЕ САШИ ОТКРЫТО':`${Math.ceil(o.hp)} / 1000 · ${ {compile:'КОМПИЛЯЦИЯ → БИНАРНЫЙ ШТОРМ',summon:'ПРИЗЫВ БРИГАДЫ',heads:'НЕЧТО — ВЫЙДИТЕ ИЗ КРУГОВ',recover:'V ХОЛОД · ПРОБЕЛ ПЕРЕКАТ (20)'}[o.state]||''}`;
  this.actor.position.set(o.x,o.state==='defeated'?.25:0,o.z);this.actor.rotation.set(o.state==='defeated'?Math.PI/2:0,o.yaw||0,0);this.label.visible=o.state==='compile';this.animate(this.actor,o.state,t);
  const sync=(map,items,create,update)=>{const ids=new Set(items.map(q=>q.id));for(const [id,m]of map)if(!ids.has(id)){this.root.remove(m);map.delete(id);m.traverse(child=>{if(m.name==='hollow-worker'&&child.isMesh){child.geometry.dispose();child.material.dispose();}else if(child.userData.ownedGeometry){child.geometry.dispose();if(child.userData.ownedMaterial)child.material.dispose();}});}for(const q of items){let m=map.get(q.id);if(!m){m=create(q);map.set(q.id,m);this.root.add(m);}update(m,q);}};
  sync(this.minions,o.minions,()=>compiler(this.v,true),(m,q)=>{m.position.set(q.x,0,q.z);m.rotation.y=q.yaw;this.animate(m,'worker',t);});
  while(this.shots.length<o.projectiles.length){const m=this.bitTemplates[this.shots.length%2].clone();this.root.add(m);this.shots.push(m);}this.shots.forEach((m,i)=>{const q=o.projectiles[i];m.visible=!!q&&s.time>=q.launchAt;if(q){m.position.set(q.x,.95+Math.sin(t*8+q.id)*.12,q.z);m.quaternion.copy(this.v.camera.quaternion);}});
  sync(this.zones,o.zones,()=>{const g=new THREE.Group(),ring=new THREE.Mesh(new THREE.RingGeometry(0,OLEG.radius,64),new THREE.MeshBasicMaterial({color:0xe45e35,transparent:true,opacity:.23,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.035;ring.userData.ownedGeometry=true;ring.userData.ownedMaterial=true;g.add(ring);const neck=new THREE.Mesh(new THREE.CylinderGeometry(.30,.5,1,12),this.neckMaterial);neck.userData.ownedGeometry=true;g.add(neck);const head=this.headTemplate?.clone(true)||new THREE.Group();g.add(head);g.userData={ring,neck,head};return g;},(m,q)=>{m.position.set(q.x,0,q.z);const active=s.time>=q.at,{ring,neck,head}=m.userData;ring.material.opacity=active?.08:.18+Math.sin(t*8)*.07;neck.visible=head.visible=active;const h=Math.min(3.4,Math.max(0,(s.time-q.at)*10));neck.scale.y=h;neck.position.y=h/2;head.position.y=h-.05;head.rotation.y=Math.atan2(p.x-q.x,p.z-q.z);});

 }
 animate(m,state,t){const {torso,head,arms,legs}=m.userData,walk=state==='recover'||state==='worker',cast=['compile','summon','heads'].includes(state);torso.rotation.z=Math.sin(t*2)*.025;head.rotation.y=Math.sin(t*.8)*.12;arms.forEach((a,i)=>{a.rotation.x=cast?-1.25:state==='worker'?-1.05:Math.sin(t*4+i*Math.PI)*.3;a.rotation.z=cast?(i?-.45:.45):0;a.userData.elbow.rotation.x=cast?-.6:0;});legs.forEach((a,i)=>a.rotation.x=walk?Math.sin(t*4+i*Math.PI)*.30:0);}
}
