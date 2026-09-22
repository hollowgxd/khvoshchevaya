import test from 'node:test';
import assert from 'node:assert/strict';
import {sashaStepCue} from '../src/horror-cues.js';
test('Sasha audio tracks travelled distance, floors and stun; no join/teleport burst',()=>{
 const a={x:0,z:0,f:2};let q=sashaStepCue(null,a,0,2,'hunt');assert.equal(q.cue,null);
 q=sashaStepCue(q.state,{...a,x:1},.5,2,'hunt');assert.ok(q.cue);
 q=sashaStepCue(q.state,{...a,x:2},1,1,'hunt');assert.equal(q.cue,null);
 q=sashaStepCue(q.state,{...a,x:3,stunnedUntil:9},1.5,2,'hunt');assert.equal(q.cue,null);
 q=sashaStepCue(q.state,{...a,x:50},2,2,'hunt');assert.equal(q.cue,null);
 q=sashaStepCue(q.state,{...a,x:51},30,2,'hunt');assert.equal(q.cue,null);
 q=sashaStepCue(q.state,{...a,x:52},30.5,2,'collect');assert.equal(q.cue,null);
});

test('Don sobs are floor/range-local, once per cycle, without reconnect or stun bursts',async()=>{
 const {donVoiceCue,donVocalEnvelope}=await import('../src/horror-cues.js');const actor={x:3,z:0,f:1,state:'CHASE'},p={x:0,z:0,f:1};
 let q=donVoiceCue(null,actor,5.5,p,'playing');assert.equal(q.cue,null);
 q=donVoiceCue(q.state,actor,5.61,p,'playing');assert.ok(q.cue);
 q=donVoiceCue(q.state,actor,5.8,p,'playing');assert.equal(q.cue,null);
 for(const bad of [{...actor,f:2},{...actor,x:30},{...actor,state:'STUNNED'},{...actor,stunnedUntil:20}])assert.equal(donVoiceCue({cycle:1,time:11.1},bad,11.21,p,'playing').cue,null);
 assert.equal(donVoiceCue(q.state,actor,112,p,'playing').cue,null);
 assert.equal(donVoiceCue({cycle:1,time:11.1},actor,11.21,p,'lost').cue,null);
 assert.ok(donVocalEnvelope(1.5)>.5);assert.equal(donVocalEnvelope(3),0);
});
