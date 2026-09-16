import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,fits,path,sight,PLAYER_RADIUS} from '../shared/world.js';
const local=(p,x,z)=>{const c=Math.cos(p.rot||0),s=Math.sin(p.rot||0);return {...p,x:p.x+x*c+z*s,z:p.z-x*s+z*c};};

test('chairs block their visible footprint, leaving the rest of the old cell walkable',()=>{
 const chair=WORLD.props.find(p=>p.f===0&&p.kind==='chair');
 assert.equal(fits(chair),false);
 for(const side of [-1,1])assert.equal(fits(local(chair,side*(.65/2+PLAYER_RADIUS+.02),0)),true);
 assert.equal(fits(local(chair,0,-.3-PLAYER_RADIUS-.02)),true);
});
test('desk and its accompanying chair use separate compact footprints',()=>{
 const desk=WORLD.props.find(p=>p.f===0&&p.kind==='reception');
 assert.equal(fits(desk),false);
 assert.equal(fits(local(desk,0,.85/2+PLAYER_RADIUS+.02)),true);
 assert.equal(fits(local(desk,1.1+PLAYER_RADIUS+.02,0)),true);
 assert.equal(fits(local(desk,0,-.85)),false);
 assert.equal(fits(local(desk,.3+PLAYER_RADIUS+.02,-1)),true);
});
test('Don can route around a chair to a player inside the formerly blocked cell',()=>{
 const chair=WORLD.props.find(p=>p.f===0&&p.kind==='chair');
 const a={...chair,x:chair.x-1.2},b={...chair,x:chair.x+1.2};
 const route=path(a,b);assert.ok(route.length>1);
 let previous=a;
 for(const next of route){const length=Math.hypot(next.x-previous.x,next.z-previous.z),steps=Math.ceil(length/.05);for(let i=1;i<=steps;i++)assert.ok(fits({f:a.f,x:previous.x+(next.x-previous.x)*i/steps,z:previous.z+(next.z-previous.z)*i/steps}));previous=next;}
 assert.deepEqual(route.at(-1),b);
});
test('sight through empty space beside furniture is not blocked by the old cell',()=>{
 const chair=WORLD.props.find(p=>p.f===0&&p.kind==='chair');
 assert.equal(sight({...chair,x:chair.x+.8,z:chair.z-1},{...chair,x:chair.x+.8,z:chair.z+1}),true);
 assert.equal(sight({...chair,x:chair.x-1},{...chair,x:chair.x+1}),false);
});
test('routes through closed doors retain an explicit door waypoint',()=>{
 const door=WORLD.doors[0],a={...door},b={...door};if(door.axis==='x'){a.z-=2.4;b.z+=2.4;}else{a.x-=3;b.x+=3;}
 assert.ok(path(a,b).some(p=>Math.abs(p.x-door.x)<.1&&Math.abs(p.z-door.z)<.1));
});
