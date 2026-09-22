import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildDoor} from '../src/doors.js';
const view={text(){return new THREE.Mesh(new THREE.PlaneGeometry(1,1));},box(group,x,y,z,w,h,d){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d));m.position.set(x,y,z);group.add(m);return m;}};
for(const axis of ['x','z'])test(`door ${axis} pivots on its edge and its frame reaches the ceiling`,()=>{
 const floor=new THREE.Group(),pivot=buildDoor(view,floor,{x:12,z:24,axis},0x777777),frame=pivot.parent,leaf=pivot.children[0];floor.updateMatrixWorld(true);
 assert.ok(Math.abs(leaf.position.x-pivot.userData.leafWidth/2)<1e-6);
 const closed=leaf.getWorldPosition(new THREE.Vector3()),hinge=pivot.getWorldPosition(new THREE.Vector3());
 assert.ok(Math.abs(closed.distanceTo(hinge)-leaf.position.length())<1e-6);
 const header=new THREE.Box3().setFromObject(floor.getObjectByName('door-lintel'));assert.ok(Math.abs(header.max.y-3.6)<1e-6);
 pivot.rotation.y=Math.PI/2;floor.updateMatrixWorld(true);
 const open=leaf.getWorldPosition(new THREE.Vector3());assert.ok(open.distanceTo(closed)>pivot.userData.leafWidth*.7);
 assert.ok(pivot.getWorldPosition(new THREE.Vector3()).distanceTo(hinge)<1e-6,'Hinges stay fixed');
 assert.ok(Math.abs(open.distanceTo(hinge)-closed.distanceTo(hinge))<1e-6,'Leaf rotates without shrinking');
});

test('doors require a close player looking directly at the leaf',async()=>{
 const {Game}=await import('../shared/sim.js');const {WORLD,WALL_THICKNESS}=await import('../shared/world.js');
 for(const axis of ['x','z']){
  const d=WORLD.doors.find(d=>d.axis===axis),g=new Game(42);g.addPlayer('p','Test');const p=g.players.p,depth=WALL_THICKNESS;
  for(const sign of [-1,1]){
   Object.assign(p,{f:d.f,x:d.x+(axis==='z'?sign*(depth/2+1.4):0),z:d.z+(axis==='x'?sign*(depth/2+1.4):0)});p.yaw=Math.atan2(-(d.x-p.x),-(d.z-p.z));
   assert.equal(g.nearby(p)?.item.id,d.id);g.interact(p,{});assert.equal(g.open[d.id],true);g.interact(p,{});assert.equal(g.open[d.id],false);
   p.yaw+=Math.PI;assert.notEqual(g.nearby(p)?.type,'door');
  }
 }
});
