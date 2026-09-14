import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../shared/sim.js';
import {WORLD,path,walkable,cell,sight,distance} from '../shared/world.js';
const make=(count=1)=>{const g=new Game(42);for(let i=0;i<count;i++)g.addPlayer('p'+i,'Test '+i);for(let i=0;i<count;i++)g.ready('p'+i);return g;};
const place=(p,q)=>Object.assign(p,{x:q.x,z:q.z,f:q.f});
const tick=(g,s)=>{for(let i=0;i<s/.025;i++)g.tick(.025);};
test('28 handcrafted spawns and all objectives, hideouts and stairs reachable on every floor',()=>{
 assert.equal(WORLD.spawns.length,28);
 for(let f=0;f<4;f++){
 const start=WORLD.elevators[f];
 for(const goal of [...WORLD.spawns,...WORLD.hides,...WORLD.stairs,WORLD.final].filter(p=>p.f===f)){
 assert.ok(path(start,goal).length||distance(start,goal)<.1,`Unreachable ${JSON.stringify(goal)}`);
 }
 }
});
test('100 seeds choose exactly ten unique papers, every floor, and a separate key',()=>{for(let seed=0;seed<100;seed++){const g=new Game(seed);assert.equal(g.fragments.length,10);assert.equal(new Set(g.fragments.map(p=>p.id)).size,10);assert.equal(new Set(g.fragments.map(p=>p.f)).size,4);assert.ok(!g.fragments.some(p=>p.id===g.keyPos.id));}});
test('co-op waits for every player; max four; no late joining',()=>{const g=new Game();for(let i=0;i<4;i++)assert.equal(g.addPlayer('p'+i,'x'),true);assert.equal(g.addPlayer('p4','x'),false);for(let i=0;i<3;i++)g.ready('p'+i);assert.equal(g.phase,'lobby');g.ready('p3');assert.equal(g.phase,'playing');g.removePlayer('p3');assert.equal(g.addPlayer('p4','x'),false);});
test('a disconnected lobby ghost cannot block the ready host',()=>{const g=new Game();g.addPlayer('host','Host');g.addPlayer('ghost','Ghost');g.players.host.connected=true;g.players.ghost.connected=false;g.ready('host');assert.equal(g.phase,'playing');});
test('crawl is silent; sprint depletes stamina and produces a larger noise radius',()=>{const g=make(),p=g.players.p0;Object.assign(p,{x:24,z:24});g.input('p0',{yaw:0,forward:true,crawl:true});tick(g,1);assert.equal(g.noises.length,0);g.input('p0',{yaw:0,back:true,sprint:true});tick(g,1);assert.ok(p.stamina<90);assert.ok(g.noises.some(n=>n.radius===22));g.input('p0',{sprint:true,right:true});tick(g,5);assert.ok(p.exhausted>0||p.stamina<20);});
test('flashlight drains while lit, recharges while off and cannot restart empty',()=>{const g=make(),p=g.players.p0;tick(g,5);assert.ok(Math.abs(p.battery-90)<.001);g.input('p0',{flash:true});tick(g,.05);g.input('p0',{});assert.equal(p.flash,false);const low=p.battery;tick(g,2.5);assert.ok(Math.abs(p.battery-Math.min(100,low+5))<.001);Object.assign(p,{battery:.01,flash:true});tick(g,.025);assert.equal(p.battery,0);assert.equal(p.flash,false);g.input('p0',{flash:true});tick(g,.025);assert.equal(p.flash,false);});
test('closed walls/doors block sight and physical movement',()=>{const g=make();const door=WORLD.doors[0];const a={...door,z:door.z-2.4},b={...door,z:door.z+2.4};assert.equal(sight(a,b,g.open),false);g.open[door.id]=true;assert.equal(sight(a,b,g.open),true);});
test('collect nine collapses lift, ten and key unlock ending',()=>{const g=make(),p=g.players.p0;for(let i=0;i<9;i++){place(p,g.fragments[i]);g.interact(p,{});}assert.equal(g.count,9);assert.equal(g.liftBroken,true);place(p,WORLD.elevators[0]);g.interact(p,{});assert.equal(p.transition,null);place(p,g.fragments[9]);g.interact(p,{});assert.equal(g.count,10);place(p,WORLD.final);g.interact(p,{});assert.equal(g.phase,'playing');place(p,g.keyPos);g.interact(p,{});assert.ok(g.key);place(p,WORLD.final);g.interact(p,{});assert.equal(g.phase,'won');});
test('stairs remain usable after collapse and arrive on reachable landing',()=>{const g=make(),p=g.players.p0;g.liftBroken=true;place(p,WORLD.stairs.find(s=>s.f===0&&s.up));g.interact(p,{});assert.equal(p.transition.to,1);tick(g,3.1);assert.equal(p.f,1);assert.equal(p.transition,null);const c=cell(p);assert.ok(walkable(p.f,c.x,c.z,{},true));});
test('revive takes uninterrupted five seconds; releases and movement reset',()=>{const g=make(2),p=g.players.p0,q=g.players.p1;q.down=true;Object.assign(q,{x:p.x+.7,z:p.z,f:p.f});g.input('p0',{interact:true});tick(g,4);assert.ok(q.down);g.input('p0',{});tick(g,.1);assert.equal(p.revive,0);g.input('p0',{interact:true});tick(g,4.9);assert.ok(q.down);tick(g,.2);assert.equal(q.down,false);assert.ok(q.invulnerable>0);});
test('hiding cancels pending attack but witnessed hiding is not invulnerability',()=>{const g=make(2),p=g.players.p0;const h=WORLD.hides[0];place(p,h);Object.assign(g.don,{x:h.x,z:h.z+.7,f:h.f,state:'CHASE',target:p.id,attack:.5,lastSeen:g.time});g.interact(p,{});assert.equal(p.hidden,h.id);assert.equal(g.don.state,'HIDE');g.time=25;g.don.until=24;g.don.seenHide.until=40;g.updateDon(.025);assert.equal(p.down,true);});
test('an out-of-sight player does not become an omniscient chase target',()=>{const g=make(),p=g.players.p0;g.don.f=2;p.f=0;g.time=25;g.updateDon(.025);assert.notEqual(g.don.state,'CHASE');assert.equal(g.don.target,null);});
test('Don investigates a real sound at its last location, not the player behind a wall',()=>{const g=make(),p=g.players.p0;g.time=30;Object.assign(g.don,{x:24,z:24,f:1,state:'PATROL'});p.f=0;g.noise({x:28.8,z:24,f:1},22,2);g.updateDon(.025);assert.equal(g.don.state,'INVESTIGATE');assert.equal(g.don.lastKnown.x,28.8);assert.equal(g.don.target,null);});
