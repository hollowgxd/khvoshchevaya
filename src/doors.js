import * as THREE from 'three';
import {CELL,CELL_X} from '../shared/world.js';

export function buildDoor(view,group,door,wallColor){
 const span=door.axis==='x'?CELL_X:CELL,depth=door.axis==='x'?CELL:CELL_X;
 const jamb=.12,leafWidth=span-2*jamb,leafHeight=3.4;
 const frame=new THREE.Group();frame.position.set(door.x,0,door.z);frame.rotation.y=door.axis==='x'?0:Math.PI/2;group.add(frame);
 // Fill the actual wall thickness, including the space above the leaf.
 for(const side of [-1,1])view.box(frame,side*(span-jamb)/2,1.8,0,jamb,3.6,depth,wallColor,false,'wall');
 view.box(frame,0,3.52,0,span,.16,depth,wallColor,false,'wall');
 const pivot=new THREE.Group();pivot.position.set(-leafWidth/2,0,-depth/2-.085);frame.add(pivot);
 view.box(pivot,leafWidth/2,leafHeight/2+.02,0,leafWidth,leafHeight,.12,0x34483f,false,'metal');
 for(const side of [-1,1]){
  view.box(pivot,leafWidth-.22,1.28,side*.09,.09,.2,.06,0x777b72,false,'metal');
  view.box(pivot,leafWidth-.33,1.3,side*.14,.27,.06,.06,0xbac1aa,false,'metal');
 }
 for(const y of [.35,2.95])view.box(pivot,.025,y,-.09,.055,.2,.06,0x777b72,false,'metal');
 pivot.userData.leafWidth=leafWidth;
 return pivot;
}
