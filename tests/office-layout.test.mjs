import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,fits,path,sight} from '../shared/world.js';
import {Game} from '../shared/sim.js';
const open=Object.fromEntries(WORLD.doors.map(d=>[d.id,true]));
test('room plan has no detached diagonal walls and every objective is accessible',()=>{
 assert.equal(WORLD.structures.filter(s=>s.kind==='angled-wall').length,0);
 for(const q of WORLD.spawns){assert.ok(fits(q,open),q.id);assert.ok(path(WORLD.elevators[q.f],q,open).length,q.id);}
});
test('all twenty shelters have clear approaches, enter and exit through their front',()=>{
 const g=new Game(78);g.addPlayer('p','Test');g.ready('p');g.open={...open};g.fragments=[];g.key=true;
 const p=g.players.p;
 for(const h of WORLD.hides){
  const approach={x:h.x,z:h.z-1.25,f:h.f};assert.ok(fits(approach,open),h.id);
  assert.ok(path(WORLD.elevators[h.f],approach,open).length,h.id);
  Object.assign(p,approach,{hidden:null,yaw:0});assert.equal(g.nearby(p)?.type,'hide',h.id);g.interact(p,{});assert.equal(p.hidden,h.id);assert.equal(p.yaw,0);
  g.interact(p,{});assert.equal(p.hidden,null);assert.ok(fits(p,open),h.id);
 }
});
test('central evacuation corridor remains continuous on all floors',()=>{
 for(let f=0;f<4;f++)for(let x=17;x<=43;x+=.25)assert.ok(fits({f,x,z:24},open),`${f}:${x}`);
});
test('departments have the requested equipment rather than repeated generic desks',()=>{
 const has=(f,kind)=>WORLD.props.some(p=>p.f===f&&p.kind===kind);
 for(const kind of ['pallet','palletjack','machine','microscope','towerstack'])assert.ok(has(0,kind));
 for(const kind of ['accountdesk','meeting','merch'])assert.ok(has(1,kind));
 for(const kind of ['devdesk','rack','ups'])assert.ok(has(2,kind));
 for(const kind of ['camera','backdrop','softbox','television'])assert.ok(has(3,kind));
});
