import {OlegView} from './oleg-view.js';
import * as THREE from 'three';
import {BASEMENT,ENERGY} from '../shared/basement.js';
import {fittedAsset} from './horror-assets.js';
import {functionalProp} from './functional-props.js';
export class BasementView{
 constructor(v){this.v=v;this.root=new THREE.Group();this.root.name='basement-p';this.root.position.y=-5;v.scene.add(this.root);this.fragments=[];this.flames=[];
  const box=(x,y,z,w,h,d,c,s='metal')=>v.box(this.root,x,y,z,w,h,d,c,false,s);
  box(30,-.15,25,36,.3,38,0x77736b,'floor');box(30,4.4,25,36,.3,38,0x363a35,'wall');
  box(12,2.1,25,.35,4.4,38,0x55564d,'wall');box(48,2.1,22,.35,4.4,32,0x55564d,'wall');box(48,.5,40,.35,1,4,0x55564d,'wall');box(48,3.7,40,.35,1.4,4,0x55564d,'wall');box(48,2.1,43,.35,4.4,2,0x55564d,'wall');box(19.85,2.1,6,15.7,4.4,.3,0x55564d,'wall');box(40.15,2.1,6,15.7,4.4,.3,0x55564d,'wall');box(30,3.8,6,4.6,1.2,.3,0x55564d,'wall');box(30,2.1,44,36,4.4,.3,0x55564d,'wall');
  const label=v.text('П\nПАРАШИ / УЗЕЛ СВАРКИ',4,1,'#302b25','#b0a28a');label.position.set(30,3.8,6.2);this.root.add(label);
  this.line=(parent,points,color,r=.025)=>{const curve=new THREE.CatmullRomCurve3(points.map(q=>new THREE.Vector3(...q)));const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(12,points.length*8),r,8,false),v.mat(color,false,'metal'));parent.add(mesh);return mesh;};
  for(let n=0;n<5;n++){const x=13+n*.35;this.line(this.root,[[x,.3,43],[x,3.6,42],[x,3.6,8],[45,3.6,8]],0x594a3d,.08);for(const z of [11,20,29,38])box(x,3.6,z,.23,.23,.08,0x72685b);}
  for(const x of [17,30,43]){const lamp=new THREE.PointLight(0xd39c56,25,19,2);lamp.position.set(x,3.3,23);this.root.add(lamp);}
  for(const [x,z] of [[22,21],[39,24],[30,36]]){
   const ring=new THREE.Mesh(new THREE.RingGeometry(2.05,2.11,64),new THREE.MeshStandardMaterial({color:0x50241f,roughness:1,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(x,.01,z);this.root.add(ring);
   const pts=Array.from({length:6},(_,i)=>{const a=(i*2%5)*Math.PI*2/5-Math.PI/2;return [x+Math.cos(a)*2,.025,z+Math.sin(a)*2];});
   // Straight chalk strokes, rather than a smoothed star.
   const star=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(...p))),new THREE.LineBasicMaterial({color:0x873b2d}));this.root.add(star);
   for(let j=0;j<7;j++){const a=j/7*Math.PI*2,cx=x+Math.cos(a)*2.5,cz=z+Math.sin(a)*2.5;const candle=new THREE.Mesh(new THREE.CylinderGeometry(.065,.09,.25+(j%3)*.08,12),v.mat(0xb4a582));candle.position.set(cx,.17,cz);this.root.add(candle);if(j%3!==0){this.flames.push({x:cx,y:.4,z:cz,scale:.18});const light=new THREE.PointLight(0xffa34e,1.3,3,2);light.position.set(cx,.5,cz);this.root.add(light);}}
  }
  for(const [x,z] of [[18,12],[43,12],[18,30],[43,30]]){functionalProp(v,this.root,{x,z,kind:'microscope'});const task=fittedAsset('ph-portable_welding_cart',[.9,1.2,.6],0,{preserveMaterials:true}).then(a=>{a.root.position.set(x+2,0,z);this.root.add(a.root);});v.assetTasks.push(task);this.line(this.root,[[x+2,.6,z],[x+2.5,.1,z+1],[x+.5,.85,z]],0x242520,.025);}
  box(30,.85,26,3.2,.12,1.2,0x69665b);for(const x of [28.6,31.4])box(x,.4,26,.1,.8,.9,0x434641);
  box(30,1.12,26,.9,.44,.64,0x252b28);box(30,1.36,26,.48,.08,.3,0x121d1b);box(30,1.50,26.25,.7,.4,.05,0x647168);const screen=v.text('FUSION / ОПТИКА\nЗАЧИСТКА → ДУГА → ТЕСТ',.62,.3,'#142b25','#a5c9ab');screen.position.set(30,1.5,26.29);screen.rotation.y=0;this.root.add(screen);
  for(const dx of [-.30,.30]){box(30+dx,1.38,26,.12,.07,.20,0x929780);box(30+dx,1.43,26,.08,.06,.10,0x34392f);this.line(this.root,[[30+dx*2,1.37,26],[30+dx,1.40,26],[30,1.4,26]],0xc59d63,.009);}for(let i=0;i<5;i++)box(29.72+i*.14,1.37,26.22,.085,.025,.08,0x74796c);
  for(const [x,z]of [[14,18],[14,24],[14,37],[46,18],[46,24],[46,35]]){const task=fittedAsset('ph-worn_metal_rack',[1.2,2.5,.85],x<30?Math.PI/2:-Math.PI/2,{preserveMaterials:true}).then(a=>{a.root.position.set(x,0,z);this.root.add(a.root);});v.assetTasks.push(task);}
  for(const x of [24,36])for(const z of [15,32]){box(x,2,z,.55,4,.55,0x53554e,'concrete');box(x,3.95,z,2,.22,.7,0x3b413a);}
  for(const [i,q] of BASEMENT.pieces.entries()){const coil=new THREE.Group();coil.position.set(q.x,.18,q.z);this.root.add(coil);for(let n=0;n<3;n++){const mesh=new THREE.Mesh(new THREE.TorusGeometry(.22+n*.055,.016,8,32),v.mat(0x91a3a0,false,'metal'));mesh.rotation.x=Math.PI/2;mesh.position.y=n*.012;coil.add(mesh);}this.line(coil,[[0,0,.25],[.45,.03,.35],[.6,.02,.05]],0xc69259,.018);this.fragments.push(coil);}
  this.drone=new THREE.Group();this.drone.position.set(BASEMENT.drone.x,.85,BASEMENT.drone.z);this.root.add(this.drone);v.box(this.drone,0,0,0,.42,.18,.4,0x414a45);this.rotors=[];for(const x of [-.4,.4])for(const z of [-.4,.4]){this.line(this.drone,[[0,0,0],[x,0,z]],0x6a6b5c,.035);const rotor=new THREE.Group();rotor.position.set(x,.08,z);this.drone.add(rotor);v.box(rotor,0,0,0,.5,.018,.055,0x333632);this.rotors.push(rotor);}
  const controller=v.text('ДРОН / МАРШРУТ\n1 ОКНО → 2 КОЛОДЕЦ → 3 ЭТАЖ 1',2,.6,'#273b32','#c1c4a7');controller.position.set(42,.45,38.6);controller.rotation.x=-.6;controller.rotation.y=Math.PI;this.root.add(controller);
  this.rope=this.line(this.root,[[42,.85,39],[47,1.6,40],[49,1.6,40],[50,5,43],[54,6.3,48]],0xad9d73,.035);this.rope.visible=false;
  const task=fittedAsset('energy-vending',[.95,1.95,.88],Math.PI,{preserveMaterials:true}).then(a=>{a.root.position.set(ENERGY.x,10,ENERGY.z);a.root.name='energy-vending';v.groups[2].add(a.root);a.root.position.y=0;this.vending=a.root;});v.assetTasks.push(task);
  const sign=v.text('БУЗА ENERGY\n100 / 60 СЕКУНД',.84,.3,'#28392d','#beca84');sign.rotation.y=Math.PI;sign.position.set(ENERGY.x,1.7,ENERGY.z-.48);v.groups[2].add(sign);
  const productWindow=new THREE.Mesh(new THREE.PlaneGeometry(.62,1.04),v.mat(0x101a15));productWindow.position.set(ENERGY.x-.12,1.02,ENERGY.z-.451);productWindow.rotation.y=Math.PI;v.groups[2].add(productWindow);
  for(let row=0;row<3;row++)for(let col=0;col<4;col++){const can=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.15,16),v.mat(col%2?0x819247:0x34423b,false,'metal'));can.position.set(ENERGY.x-.29+col*.14,.76+row*.25,ENERGY.z-.46);v.groups[2].add(can);const rim=new THREE.Mesh(new THREE.TorusGeometry(.038,.005,5,16),v.mat(0x8d968d,false,'metal'));rim.rotation.x=Math.PI/2;rim.position.copy(can.position);rim.position.y+=.077;v.groups[2].add(rim);}
  this.fall=new THREE.Group();v.scene.add(this.fall);for(let j=0;j<24;j++){const bar=v.box(this.fall,(j%2?1:-1)*2.05,j*.6-7,2.1,.18,.22,.12,0x736e60);bar.userData.phase=j*.6;}
  const sparkCanvas=document.createElement('canvas');sparkCanvas.width=16;sparkCanvas.height=16;const sc=sparkCanvas.getContext('2d'),sg=sc.createRadialGradient(8,8,0,8,8,8);sg.addColorStop(0,'#ffffffff');sg.addColorStop(.2,'#ffffffe0');sg.addColorStop(1,'#ffffff00');sc.fillStyle=sg;sc.fillRect(0,0,16,16);const sparkTexture=new THREE.CanvasTexture(sparkCanvas);this.sparkGeometry=new THREE.BufferGeometry();this.sparkData=new Float32Array(240*3);this.sparkGeometry.setAttribute('position',new THREE.BufferAttribute(this.sparkData,3));this.sparks=new THREE.Points(this.sparkGeometry,new THREE.PointsMaterial({map:sparkTexture,color:0xffcc76,size:.085,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}));v.scene.add(this.sparks);
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;const c=canvas.getContext('2d'),grad=c.createRadialGradient(32,90,1,32,70,54);grad.addColorStop(0,'#fff9bf');grad.addColorStop(.25,'#ffc34ddd');grad.addColorStop(.55,'#ed4a1490');grad.addColorStop(1,'#54190400');c.fillStyle=grad;c.fillRect(0,0,64,128);const texture=new THREE.CanvasTexture(canvas);this.flameSprites=[];for(let i=0;i<this.flames.length+8;i++){const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));this.root.add(sprite);this.flameSprites.push(sprite);}
  this.fallSign=v.text('П\nАВАРИЯ / ТОРМОЗ ОТКАЗАЛ',1.9,.55,'#230d08','#ed9a54');this.fallSign.position.set(0,2.6,-2.065);v.liftCabin.add(this.fallSign);this.fallSign.visible=false;
  this.oleg=new OlegView(v,this.root);
  this.fallLight=new THREE.PointLight(0xff8b31,12,8);v.scene.add(this.fallLight);
 }
 update(s,p,t){const b=s?.basement,v=this.v;this.root.visible=p?.f===-1||p?.transition?.kind==='basementRope';const falling=b?.stage==='fall'&&p?.inLift;if(p?.f===-1&&b?.stage!=='fall')v.liftCabin.visible=true;this.fallSign.visible=!!falling;this.fall.visible=falling;this.sparks.visible=falling;this.fallLight.visible=falling;
  if(falling){const l=s.lift;this.fall.position.set(30,l.y+1.6,4.8);for(const bar of this.fall.children)bar.position.y=((bar.userData.phase+t*19)%14)-7;this.fallLight.position.set(30,l.y+2,4.8);this.fallLight.intensity=8+Math.sin(t*28)*4;if(!v.reducedFlash){v.camera.position.x+=Math.sin(t*67)*.035;v.camera.rotation.z=Math.sin(t*23)*.013;}
   for(let i=0;i<240;i++){const age=(t*2+i*.073)%1,side=i%2?1:-1;this.sparkData[i*3]=30+side*(2-age*.9);this.sparkData[i*3+1]=l.y+2.3-age*age*3;this.sparkData[i*3+2]=3+(i%13)*.28+age*.8;}this.sparkGeometry.attributes.position.needsUpdate=true;
  }
  this.fragments.forEach((m,i)=>m.visible=!b?.pieces[i]?.taken);
  this.flameSprites.forEach((m,i)=>{const q=this.flames[i];m.visible=!!q||falling;if(q){m.position.set(q.x,q.y+.12,q.z);m.scale.set(.15,.35+Math.sin(t*8+i)*.05,1);}else if(falling){const j=i-this.flames.length;m.position.set(28.2+(j%2)*3.6,s.lift.y+5+.35+(j%3)*.4,3.3+Math.floor(j/2)*.75);m.scale.set(.45,.8+Math.sin(t*13+j)*.2,1);}});
  // Fall flames belong to the shaft even while the basement itself is hidden.
  for(let i=this.flames.length;i<this.flameSprites.length;i++){const m=this.flameSprites[i];if(m.parent===this.root)v.scene.attach(m);if(falling)m.position.y=s.lift.y+.4+(i%3)*.4;}
  this.rope.visible=['drone','ready','complete'].includes(b?.stage);
  if(b?.stage==='drone'){const k=Math.min(1,(s.time-b.droneAt)/12);const route=[[42,.85,39],[47,1.6,40],[49,1.6,40],[50,5,43],[54,6.55,48]],part=Math.min(3,Math.floor(k*4)),a=route[part],c=route[part+1],u=k*4-part;this.drone.position.set(...a.map((n,i)=>n+(c[i]-n)*u));this.rotors.forEach(r=>r.rotation.y=t*45);}else if(['ready','complete'].includes(b?.stage))this.drone.position.set(54,6.55,48);
  this.oleg.update(s,p,t);
  if(p?.transition?.kind==='basementRope'){const k=p.transition.t/p.transition.duration;v.camera.position.set(47+7*k+Math.sin(k*Math.PI),-3.4+k*5,40+8*k);v.camera.lookAt(54,2,48);}
 }
}
