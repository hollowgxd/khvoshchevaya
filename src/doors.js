import * as THREE from 'three';
import {CELL,CELL_X,DOOR_WIDTH,DOOR_HEIGHT,WALL_THICKNESS} from '../shared/world.js';

export function buildDoor(view,group,door,wallColor){
 const span=door.axis==='x'?CELL_X:CELL,depth=WALL_THICKNESS;
 const jamb=.08,opening=Math.min(DOOR_WIDTH,span-.4),leafWidth=opening-2*jamb,leafHeight=DOOR_HEIGHT-.06,shoulder=(span-opening)/2;
 const frame=new THREE.Group();frame.position.set(door.x,0,door.z);frame.rotation.y=door.axis==='x'?0:Math.PI/2;group.add(frame);
 // A human-sized opening with real wall shoulders and a deep lintel. Signs over
 // these portals now have masonry behind them instead of floating in empty cells.
 for(const side of [-1,1]){
  const offset=side*(opening+shoulder)/2;
  if(door.axis==='x')view.box(group,door.x+offset,1.8,door.z,shoulder,3.6,depth,wallColor,false,'wall');
  else view.box(group,door.x,1.8,door.z-offset,depth,3.6,shoulder,wallColor,false,'wall');
 }
 const header=door.axis==='x'?view.box(group,door.x,(DOOR_HEIGHT+3.6)/2,door.z,opening,3.6-DOOR_HEIGHT,depth,wallColor,false,'wall'):view.box(group,door.x,(DOOR_HEIGHT+3.6)/2,door.z,depth,3.6-DOOR_HEIGHT,opening,wallColor,false,'wall');header.name='door-lintel';
 for(const side of [-1,1])view.box(frame,side*(opening-jamb)/2,DOOR_HEIGHT/2,-depth/2-.025,jamb,DOOR_HEIGHT,.1,0x56625c,false,'metal');
 view.box(frame,0,DOOR_HEIGHT-jamb/2,-depth/2-.025,opening,jamb,.1,0x56625c,false,'metal');
 const pivot=new THREE.Group();pivot.position.set(-leafWidth/2,0,-depth/2-.085);frame.add(pivot);
 view.box(pivot,leafWidth/2,leafHeight/2+.02,0,leafWidth,leafHeight,.12,0x34483f,false,'metal');
 for(const side of [-1,1]){
  view.box(pivot,leafWidth-.22,1.28,side*.09,.09,.2,.06,0x777b72,false,'metal');
  view.box(pivot,leafWidth-.33,1.3,side*.14,.27,.06,.06,0xbac1aa,false,'metal');
 }
 for(const y of [.35,2.95])view.box(pivot,.025,y,-.09,.055,.2,.06,0x777b72,false,'metal');
 // Recessed stamped panels, kick plate and ventilation grille follow the leaf.
 for(const side of [-1,1]){
  view.box(pivot,leafWidth/2,.24,side*.071,leafWidth-.12,.36,.024,0x909588,false,'metal');
  for(const y of [.85,1.96]){
   view.box(pivot,leafWidth/2,y,side*.067,leafWidth-.25,.57,.016,0x526255,false,'metal');
   for(const x of [.12,leafWidth-.12])view.box(pivot,x,y,side*.082,.018,.61,.024,0x8b9483,false,'metal');
  }
  for(let n=0;n<7;n++)view.box(pivot,leafWidth/2,.59+n*.038,side*.081,leafWidth-.46,.016,.018,0x1c2c25);
  const plate=view.text(`ХВЩ · ${door.f+1}\n${door.id}`,leafWidth*.55,.22,'#d2cfac','#263b31');plate.position.set(leafWidth/2,2.25,side*.078);plate.rotation.y=side>0?0:Math.PI;pivot.add(plate);
 }
 pivot.userData.leafWidth=leafWidth;
 return pivot;
}
