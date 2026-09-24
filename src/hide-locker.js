import * as THREE from 'three';
// Hollow shell and real openings: outside visibility is determined by geometry.
export function buildHideLocker(view,parent,h){
 const root=new THREE.Group();root.name='hide-locker-'+h.id;root.position.set(h.x,0,h.z);root.userData.skipLightmap=true;parent.add(root);
 const color=h.kind==='кабинка'?0x706f64:0x636f69;
 const b=(group,x,y,z,w,ht,d,c=color)=>view.box(group,x,y,z,w,ht,d,c,false,'metal');
 b(root,0,1.25,.6,1.55,2.5,.08);for(const x of [-.75,.75])b(root,x,1.25,0,.1,2.5,1.2);b(root,0,2.5,0,1.6,.1,1.2);b(root,0,.05,0,1.5,.10,1.2);
 b(root,0,2.15,.05,1.38,.035,1.02,0x4d5751);b(root,0,1.91,.36,1.20,.025,.025,0x9b9c8c);
 for(const x of [-.63,.63])for(const y of [.1,2.38])b(root,x,y,-.61,.025,.025,.012,0x999b8d);
 const pivot=new THREE.Group();pivot.name='locker-door';pivot.position.set(-.69,0,-.56);pivot.userData.dynamic=true;root.add(pivot);
 const leaf=new THREE.Group();leaf.position.x=.69;pivot.add(leaf);
 // Solid door surrounds a narrow eye-height vent. Back and sides remain opaque.
 b(leaf,0,.39,0,1.36,.76,.045);b(leaf,0,1.76,0,1.36,1.42,.045);
 for(const x of [-.55,.55])b(leaf,x,.91,0,.27,.28,.045);
 for(let i=0;i<5;i++)b(leaf,0,.79+i*.06,-.008,.83,.020,.045,0x333d38);
 for(const x of [-.38,-.19,0,.19,.38])b(leaf,x,.92,-.015,.012,.26,.025,0x4a534c);
 b(leaf,.49,1.18,-.065,.045,.19,.075,0x9d9c8c);b(leaf,.49,1.08,-.071,.022,.025,.009,0x202723);
 for(const y of [.30,2.18])b(root,-.72,y,-.56,.08,.16,.08,0x8e9287);
 const label=view.text(h.kind==='кабинка'?'WC':'ХВЩ / '+h.id.split('-').slice(1).join('-'),.72,.16,'#bab7a4','#31372f');label.position.set(0,2.24,-.031);label.rotation.y=Math.PI;leaf.add(label);
 // Doors are ajar when unused so the interaction remains discoverable.
 pivot.rotation.y=-1.15;root.userData.door=pivot;root.userData.grille={minY:.78,maxY:1.04,width:.83};
 view.mergeStatic(root);view.mergeStatic(leaf);return root;
}
