import * as THREE from 'three';
// Authored construction details (not a replacement imported character claim).
// Added as a child group so their lightmap exclusion is explicit and stable.
export function furnishingDetails(view,parent,p){
 const g=new THREE.Group();g.name=`detailed-${p.kind}`;g.position.set(p.x,0,p.z);g.rotation.y=p.rot||0;g.userData.skipLightmap=true;parent.add(g);
 const b=(x,y,z,w,h,d,color=0x526157,surface='metal')=>view.box(g,x,y,z,w,h,d,color,false,surface);
 const screw=(x,y,z)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(.017,.017,.014,8),view.mat(0xadb19e,false,'metal'));m.userData.box=true;m.rotation.x=Math.PI/2;m.position.set(x,y,z);g.add(m);b(x,y,z-.01,.019,.004,.003,0x1d2a24);};
 const label=(text,x,y,z,w=.7,h=.16)=>{const m=view.text(text,w,h,'#c0c6ae','#172b27');m.rotation.y=Math.PI;m.position.set(x,y,z);g.add(m);};
 if(['rack','ups','panel','cabinet','locker'].includes(p.kind)){
  for(const x of [-.565,.565]){b(x,1.32,-.51,.045,2.56,.06,0x6b7c70);for(let y=.14;y<2.6;y+=.14)b(x,y,-.546,.014,.032,.008,0x19251f);}
  for(let j=0;j<8;j++){const y=.3+j*.28;for(const x of [-.48,.48])screw(x,y,-.535);
   for(let k=0;k<12;k++)b(-.29+k*.049,y,-.522,.026,.075,.013,0x101c18);
   for(const x of [-.39,.39])b(x,y,-.565,.065,.11,.07,0x758175);
  }
  label(`ХВЩ / ${p.kind==='rack'?'SRV':'PWR'}-${p.f+1}-${Math.round(p.x)}`,0,2.49,-.54,.86,.15);
  // Bundled cable runs and patch loops have round cross-sections.
  for(let j=0;j<4;j++){const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(.35,2.1-j*.25,-.58),new THREE.Vector3(.52,1.95-j*.25,-.72),new THREE.Vector3(.50,.28,-.7),new THREE.Vector3(.2,.08,-.54)]);const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,16,.012,5),view.mat([0x768858,0x566e83,0x897445,0x283830][j]));g.add(mesh);}
 }
 if(['desk','workbench','table','reception','tools'].includes(p.kind)){
  // Laminated edge strips, pedestal drawers, recessed pulls and rubber feet.
  b(0,.78,-.435,p.kind==='reception'?2.2:1.7,.1,.024,0x47463a,'wood');
  b(-.47,.4,.04,.43,.67,.69,0x838372,'wood');
  for(let j=0;j<3;j++){const y=.2+j*.205;b(-.47,y,-.315,.4,.185,.035,0x8b8975,'wood');b(-.47,y+.035,-.345,.17,.024,.028,0x9ca294);}
  for(const x of [-.7,.7])b(x,.04,0,.12,.08,.69,0x172720);
  const spool=new THREE.Mesh(new THREE.TorusGeometry(.08,.012,6,16),view.mat(0x1f3028));spool.rotation.x=Math.PI/2;spool.position.set(.67,.865,-.23);g.add(spool);
  label('ИНВ. ХВЩ-042',-.65,.785,-.453,.24,.045);
 }
 view.mergeStatic(g);return g;
}
