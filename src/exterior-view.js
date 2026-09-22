import * as THREE from 'three';
import {EXTERIOR,STREET_PROPS} from '../shared/exterior.js';
export function buildExterior(v){
 const root=new THREE.Group();root.name='continuous-service-street';v.scene.add(root);
 const b=(...a)=>v.box(root,...a);
 // Ground and continuous raised pavements cover every authoritative walkable cell.
 b(40,-.19,27.5,110,.3,81,0x747c77,false,'asphalt');
 b(30,-.025,52,65,.08,5.6,0x8a897e,false,'concrete');
 b(65,-.025,24,6.9,.08,57,0x8a897e,false,'concrete');
 b(30,.07,54.9,65,.18,.22,0xb1b0a0,false,'concrete');b(68.5,.07,24,.22,.18,57,0xb1b0a0,false,'concrete');
 for(let x=-3;x<86;x+=6)b(x,.005,59.5,3,.012,.14,0xc2bda0);
 for(let z=-3;z<54;z+=6)b(79.5,.005,z,.14,.012,3,0xc2bda0);
 // Facade exists independently of floor visibility, including the inset GPON aperture.
 // South wall leaves the real service exit at x=54 open; east wall leaves z=16.8.
 for(const [x,w] of [[25.5,54],[58.5,6]])b(x,9.3,49.25,w,18.6,.12,0x77786d,false,'concrete');
 b(54,10.85,49.25,3,15.5,.12,0x77786d,false,'concrete');
 for(const [z,d] of [[7.2,16.8],[33.6,31.2]])b(61.55,9.3,z,.12,18.6,d,0x77786d,false,'concrete');
 b(61.55,4.9,16.8,.12,9.8,2.4,0x77786d,false,'concrete');b(61.55,15.9,16.8,.12,5.4,2.4,0x77786d,false,'concrete');
 // Deep window reveal connects the previously inset window to the same facade.
 for(const z of [15.6,18])b(60.05,11.5,z,3,3,.12,0x77786d,false,'concrete');
 b(60.05,10,16.8,3,.13,2.4,0x77786d,false,'concrete');b(60.05,13,16.8,3,.13,2.4,0x77786d,false,'concrete');
 b(-1.55,9.3,24,.12,18.6,50.5,0x77786d,false,'concrete');b(30,9.3,-1.3,63,18.6,.12,0x77786d,false,'concrete');
 b(30,18.65,24,63,.22,50.7,0x424b45,false,'metal');
 for(const y of [4.6,9.6,14.6,18.5]){b(30,y,49.38,63,.22,.24,0x4c554e,false,'concrete');b(61.68,y,24,.24,.22,50.6,0x4c554e,false,'concrete');}
 const window=(x,y,z,rot=0)=>{const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rot;root.add(g);const pane=v.box(g,0,0,0,2.1,2.05,.08,0x283c3d);pane.material=new THREE.MeshStandardMaterial({color:0x102329,roughness:.26,metalness:.28});for(const a of [-1,0,1])v.box(g,a,0,.075,.055,2.1,.08,0x8c9282,false,'metal');for(const a of [-1,1])v.box(g,0,a,.075,2.15,.065,.08,0x8c9282,false,'metal');v.box(g,0,-1.1,.12,2.35,.10,.35,0x646d60,false,'metal');};
 for(let y=2;y<18;y+=5){for(let x=3;x<60;x+=6)if(!(x>51&&y<4))window(x,y,49.36);for(let z=3;z<48;z+=6)if(!(z===15&&y===12))window(61.67,y,z,Math.PI/2);}
 for(const x of [2,43,60]){b(x,9.2,49.5,.12,18.4,.12,0x4c5c56,false,'metal');for(let y=1;y<18;y+=2)b(x,y,49.57,.25,.08,.12,0x303d35,false,'metal');}
 const sign=v.text('ХВОЩЕВАЯ · СЛУЖЕБНЫЙ ВЫХОД',4,.48,'#e1dec4','#233c34');sign.position.set(54,3.25,49.5);root.add(sign);
 for(const side of [-1,1])b(54+side*1.4,1.5,48.2,.13,3,2.3,0x45564a,false,'metal');
 b(54,3.05,48.2,2.9,.13,2.3,0x45564a,false,'metal');
 // Boundary fencing prevents the traversable world ending as unmarked void.
 for(const z of [EXTERIOR.minZ,EXTERIOR.maxZ]){b(40,.55,z,94,1.1,.3,0x545c53,false,'concrete');for(let x=-7;x<88;x+=3)b(x,1.5,z,.065,3,.065,0x687568,false,'metal');}
 for(const x of [EXTERIOR.minX,EXTERIOR.maxX]){b(x,.55,27,.3,1.1,70,0x545c53,false,'concrete');for(let z=-7;z<63;z+=3)b(x,1.5,z,.065,3,.065,0x687568,false,'metal');}
 for(const o of STREET_PROPS){const g=new THREE.Group();g.name=`street-${o.kind}`;g.position.set(o.x,0,o.z);root.add(g);const q=(...a)=>v.box(g,...a);
  if(o.kind==='lamp'){q(0,2.6,0,.12,5.2,.12,0x47544c,false,'metal');q(-.6,5.1,0,1.25,.12,.12,0x47544c,false,'metal');q(-1.1,5,0,.55,.08,.35,0xeac18a,true);}
  if(o.kind==='bin'){q(0,.6,0,2.1,1.05,1.2,0x456453,false,'metal');q(0,1.18,0,2.25,.12,1.3,0x273e32,false,'metal');for(const x of [-.85,.85])q(x,.14,0,.2,.28,.8,0x212b26);for(let x=-.9;x<1;x+=.3)q(x,.6,-.62,.045,.85,.025,0x87917b,false,'metal');}
  if(o.kind==='bench'){if(o.d>o.w)g.rotation.y=Math.PI/2;for(let z=-.3;z<=.3;z+=.15)q(0,.52,z,2.4,.08,.12,0x928671,false,'wood');for(let y=.7;y<1.2;y+=.16)q(0,y,.35,2.4,.12,.06,0x928671,false,'wood');for(const x of [-.85,.85])q(x,.28,0,.1,.56,.65,0x293e36,false,'metal');}
  if(o.kind==='planter'){q(0,.35,0,1.5,.7,1.5,0x787d70,false,'concrete');q(0,.72,0,1.25,.06,1.25,0x29312a,false,'floor');const branch=(a,b,r)=>{const delta=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),m=new THREE.Mesh(new THREE.CylinderGeometry(r*.35,r,delta.length(),7),v.mat(0x605849,false,'wood'));m.position.copy(new THREE.Vector3(...a).addScaledVector(delta,.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());g.add(m);};branch([0,.7,0],[.05,3.1,.1],.085);for(let j=0;j<7;j++){const angle=j*2.4,y=1.3+j*.22,end=[Math.sin(angle)*.65,y+.55,Math.cos(angle)*.65];branch([0,y,0],end,.025);branch(end,[end[0]*1.3,end[1]+.3,end[2]*1.3],.012);}}
  if(o.kind==='car'){if(o.d>o.w)g.rotation.y=Math.PI/2;const profile=new THREE.Shape();profile.moveTo(-2.06,.38);profile.lineTo(-2.06,.73);profile.lineTo(-1.25,.88);profile.lineTo(-.83,1.36);profile.lineTo(.65,1.36);profile.lineTo(1.16,.87);profile.lineTo(2.06,.75);profile.lineTo(2.06,.38);profile.closePath();const body=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:1.66,bevelEnabled:true,bevelSize:.04,bevelThickness:.035,bevelSegments:2,steps:1}),v.mat(0x526161,false,'metal'));body.position.z=-.83;g.add(body);
   for(const side of [-1,1]){q(-.45,1.14,side*.871,.64,.28,.015,0x10292e);q(.3,1.14,side*.871,.58,.28,.015,0x10292e);for(const x of [-.83,.0,.75])q(x,.68,side*.88,.012,.51,.012,0x1d2c29);for(const x of [-.65,.52])q(x,.91,side*.89,.14,.025,.025,0x9b9e8d,false,'metal');q(0,.42,side*.88,3.98,.065,.025,0x192b25);}q(2.09,.47,0,.09,.10,1.75,0x77857c,false,'metal');q(-2.09,.47,0,.09,.10,1.75,0x77857c,false,'metal');for(const x of [-1.3,1.3])for(const z of [-.82,.82]){const m=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.2,16),v.mat(0x161f1b));m.rotation.x=Math.PI/2;m.position.set(x,.34,z);g.add(m);}for(const z of [-.65,.65])q(2.12,.7,z,.02,.16,.3,0xb8ad82);}
  if(o.kind==='transformer'){q(0,1.5,0,2.4,3,3,0x657768,false,'metal');for(let z=-1.2;z<=1.2;z+=.24)q(-1.27,1.5,z,.16,2.35,.1,0x3e5345,false,'metal');const sign=v.text('⚡ 10 кВ\nНЕ ВЛЕЗАЙ — УБЬЁТ',1.5,.8,'#ded091','#433b27');sign.rotation.y=-Math.PI/2;sign.position.set(-1.22,1.9,0);g.add(sign);}
  v.mergeStatic(g);
 }
 // Drains, expansion seams and service markings connect the street to the building.
 for(const z of [12,26,40]){b(68.1,.023,z,.6,.025,.95,0x182321);for(let j=0;j<9;j++)b(68.1,.039,z-.4+j*.1,.58,.012,.018,0x738076,false,'metal');}
 for(let z=-4;z<51;z+=2)b(65,.022,z,6.9,.008,.015,0x3b4840);
 for(let x=-2;x<62;x+=2)b(x,.022,52,.015,.008,5.6,0x3b4840);
 for(const [x,z,rot,text]of [[59,49.55,0,'GPON / ОПТИКА →'],[61.7,44,Math.PI/2,'← GPON · АВАРИЙНОЕ ОКНО']]){const plate=v.text(text,2.6,.38,'#c6ccb1','#24372f');plate.position.set(x,2,z);plate.rotation.y=rot;root.add(plate);}
 // Nearby buildings establish street scale without adding invisible collisions.
 for(const x of [6,28,50,73]){b(x,7,71,17,14,12,0x4f5852,false,'concrete');for(let y=2;y<14;y+=4)for(let dx=-6;dx<8;dx+=4)window(x+dx,y,64.95,Math.PI);}
 // The camera room across the alley sits on a real four-storey annex.
 b(76,7.4,6,12,14.8,10,0x656f64,false,'concrete');
 b(76,18.65,6,12.2,.18,10.2,0x45534c,false,'metal');
 for(const z of [1,11])b(76,16.7,z,12,3.4,.16,0x656f64,false,'concrete');b(82,16.7,6,.16,3.4,10,0x656f64,false,'concrete');
 for(const [z,d] of [[2.4,2.8],[8.4,5.2]])b(70,16.7,z,.16,3.4,d,0x656f64,false,'concrete');
 b(70,17.95,4.8,.16,.9,2);b(70,15.4,4.8,.16,.8,2);
 for(let y=2;y<14;y+=5)for(const z of [3,8])window(69.9,y,z,-Math.PI/2);
 const ambient=new THREE.HemisphereLight(0xaec4c6,0x4b5144,1.35);root.add(ambient);
 const moon=new THREE.DirectionalLight(0x9fb5bb,1.3);moon.position.set(75,30,60);root.add(moon);
 for(const z of [17,49]){const light=new THREE.PointLight(0xffc98b,70,22,1.6);light.position.set(65.9,4.85,z);root.add(light);}
 root.userData.outdoorLights=[ambient,moon,...root.children.filter(o=>o.isPointLight)];
 v.mergeStatic(root);return root;
}
