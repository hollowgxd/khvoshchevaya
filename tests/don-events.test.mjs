import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../shared/sim.js';
import {WORLD,distance} from '../shared/world.js';
test('player footsteps and lethal catch retain numeric ordered event IDs',()=>{const g=new Game(1);g.addPlayer('local','Player');g.ready('local');g.input('local',{forward:true});for(let i=0;i<40;i++)g.tick(.025);g.catch(g.players.local);g.tick(.025);assert.equal(g.phase,'lost');assert.ok(g.events.some(e=>e.type==='step'&&e.actorId==='local'));assert.ok(g.events.some(e=>e.type==='caught'&&e.text==='local'));g.events.forEach((e,i)=>{assert.equal(typeof e.id,'number');if(i)assert.ok(e.id>g.events[i-1].id);});});
test('before two fragments Don never leaves floor despite remote patrol goal',()=>{const g=new Game(1),d=g.don;g.count=1;d.patrolGoal={...WORLD.spawns.find(p=>p.f!==d.f)};for(let i=0;i<800;i++){g.time+=.05;g.updateDon(.05);assert.equal(d.transition,null);assert.equal(d.f,2);}});
test('after two fragments Don walks into player stair sector then arrives at same stairwell',()=>{const g=new Game(2),d=g.don;g.count=2;const stair=WORLD.stairs.find(s=>s.f===2&&s.up);Object.assign(d,{x:stair.x+2,z:stair.z,f:2,patrolGoal:{...WORLD.spawns.find(p=>p.f===3)},pauseUntil:0});let start;
 for(let i=0;i<400&&!d.transition;i++){g.time+=.05;g.updateDon(.05);}assert.ok(d.transition);assert.ok(distance(d,stair)<.7);start={...d.transition};assert.equal(start.to,3);assert.equal(start.x,stair.x);assert.ok(g.events.some(e=>e.type==='donStairs'));for(let i=0;i<61;i++)g.updateDon(.05);assert.equal(d.f,3);});
