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
