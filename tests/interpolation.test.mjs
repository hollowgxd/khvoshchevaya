import test from 'node:test';
import assert from 'node:assert/strict';
import {addSnapshot,renderSnapshot} from '../src/interpolation.js';

const sample=(time,x,yaw=0)=>({phase:'playing',time,players:{local:{id:'local',x:99,z:0,f:0,yaw:0},remote:{id:'remote',x,z:0,f:0,yaw,pitch:0,flash:true}},don:{x:x*2,z:0,f:0,yaw}});

test('network snapshots interpolate remote actors while keeping the local player authoritative',()=>{
 const history=[];addSnapshot(history,sample(1,0),1000);addSnapshot(history,sample(1.1,1),1100);addSnapshot(history,sample(1.2,2),1200);
 const state=renderSnapshot(history,'local',1200,.1);
 assert.ok(Math.abs(state.players.remote.x-1)<1e-9);
 assert.ok(Math.abs(state.don.x-2)<1e-9);
 assert.equal(state.players.local.x,99);
});

test('rotation interpolation takes the shortest path across the angle boundary',()=>{
 const history=[];addSnapshot(history,sample(1,0,Math.PI-.1),1000);addSnapshot(history,sample(1.1,1,-Math.PI+.1),1100);
 const yaw=renderSnapshot(history,'local',1100,.05).players.remote.yaw;
 assert.ok(Math.abs(Math.abs(yaw)-Math.PI)<.001);
});

test('joining players at zero lobby time never become undefined actors',()=>{
 const history=[],host={id:'host',x:0,z:0,f:0,yaw:0},guest={id:'guest',x:1,z:0,f:0,yaw:0};
 const state=players=>({phase:'lobby',time:0,players,don:{x:0,z:0,f:0,yaw:0}});
 addSnapshot(history,state({host}),1000);addSnapshot(history,state({host,guest}),1010);
 const rendered=renderSnapshot(history,'host',1010);
 assert.equal(history.length,1);assert.equal(rendered.players.guest.id,'guest');
});

test('shared elevator time is interpolated between network snapshots',()=>{
 const history=[],state=(time,t)=>({...sample(time,0),lift:{floor:0,to:2,moving:true,t,duration:5,queue:[2]}});
 addSnapshot(history,state(1,0),1000);addSnapshot(history,state(1.1,.1),1100);
 const rendered=renderSnapshot(history,'local',1100,.05);
 assert.ok(Math.abs(rendered.lift.t-.05)<1e-9);
});
