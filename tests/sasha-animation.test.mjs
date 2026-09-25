import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sashaAnimation as choose,SASHA_CLIPS} from '../src/sasha-animation.js';
test('Sasha uses actual cinematic work and shock beats',()=>{
 assert.equal(choose({stage:'cinematic',elapsed:5}),'Talk');
 assert.equal(choose({stage:'cinematic',elapsed:18}),'Weld');
 assert.equal(choose({stage:'cinematic',elapsed:29}),'Stunned');
 assert.equal(choose({stage:'escape'}),'Stunned');
});
test('Sasha ally actions override gait and never choose attack',()=>{
 assert.equal(choose({ally:true,revive:2,moving:true,cooling:true}),'Revive');
 assert.equal(choose({ally:true,cooling:true,moving:true}),'Cool');
 assert.equal(choose({ally:true,actor:{attack:.4,state:'CHASE'},moving:true}),'Walk');
 assert.equal(choose({actor:{stunnedUntil:8},time:7,ally:true,revive:2}),'Stunned');
});
test('Sasha combat and real stair movement use dedicated clips',()=>{
 assert.equal(choose({actor:{attack:.1},moving:true}),'Attack');
 assert.equal(choose({actor:{state:'CHASE'},moving:true}),'Run');
 assert.equal(choose({actor:{stair:{}},moving:false}),'Walk');
 assert.equal(choose({}),'Idle');assert.equal(SASHA_CLIPS.length,9);
});
