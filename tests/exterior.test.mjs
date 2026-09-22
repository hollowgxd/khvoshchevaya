import test from 'node:test';
import assert from 'node:assert/strict';
import {FIRE} from '../shared/fire.js';
import {exteriorFits,STREET_PROPS} from '../shared/exterior.js';
import {fits} from '../shared/world.js';
const point=(x,z)=>({x,z,f:0,escaped:true});
test('south exit and east anchor require walking around the same building',()=>{
 assert.ok(FIRE.yard.z>49.2);assert.ok(FIRE.anchor.x>61.5);assert.ok(FIRE.anchor.z<20);
 const route=[FIRE.yard,{x:64,z:51},FIRE.anchor,FIRE.block];
 for(let j=1;j<route.length;j++){const a=route[j-1],b=route[j],n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.1);for(let i=0;i<=n;i++)assert.ok(fits(point(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n)),`route blocked at ${j}/${i}`);}
 let blocked=false;for(let i=0;i<=100;i++){const t=i/100;if(!exteriorFits(point(FIRE.yard.x+(FIRE.anchor.x-FIRE.yard.x)*t,FIRE.yard.z+(FIRE.anchor.z-FIRE.yard.z)*t)))blocked=true;}assert.ok(blocked,'diagonal shortcut through building must not exist');
});
test('street furniture and world limits are collision-authoritative',()=>{
 for(const p of STREET_PROPS)assert.equal(exteriorFits(p),false,p.kind);
 for(const p of [point(30,24),point(90,30),point(65,64)])assert.equal(fits(p),false);
});
