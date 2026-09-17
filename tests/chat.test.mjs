import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../shared/sim.js';
const make=()=>{const g=new Game(42);g.addPlayer('a','Аня');g.addPlayer('b','Борис');return g;};
test('room chat derives sender, strips controls, bounds history and cannot cross rooms',()=>{
 const g=make(),other=make();assert.equal(g.chat('intruder','bad').ok,false);assert.equal(g.chat('a',{}).ok,false);
 g.chat('a','<img src=x onerror=alert(1)>\u0000\u202e',0);assert.equal(g.chatMessages[0].name,'Аня');assert.ok(!g.chatMessages[0].text.includes('\u202e'));assert.equal(other.chatMessages.length,0);
 for(let i=1;i<70;i++)g.chat('b','x'.repeat(500),i*11000);assert.equal(g.chatMessages.length,50);assert.equal(g.chatMessages.at(-1).text.length,240);assert.equal(JSON.parse(JSON.stringify(g.snapshot())).chatMessages.length,50);
});
test('chat throttle uses wall time even while simulation is paused',()=>{const g=make();for(let i=0;i<6;i++)assert.equal(g.chat('a','hello',1000).ok,true);assert.equal(g.chat('a','blocked',1001).ok,false);assert.equal(g.chat('b','independent',1001).ok,true);assert.equal(g.chat('a','later',11001).ok,true);});
test('hidden command revives only its sender and enables campaign testing without skipping the story',()=>{
 const g=make();g.ready('a');g.ready('b');g.catch(g.players.a);const r=g.chat('a','/whosurdaddy');assert.ok(r.private);assert.equal(g.chatMessages.length,0);assert.ok(g.players.a.testMode);assert.equal(g.players.a.down,false);assert.equal(g.players.b.testMode,undefined);assert.equal(g.count,10);assert.equal(g.key,true);assert.equal(g.story.stage,'collect');g.catch(g.players.a);assert.equal(g.players.a.down,false);
 Object.assign(g.players.a,{battery:0,stamina:0,exhausted:3,recheckUntil:500});g.tick(.025);assert.ok(g.players.a.battery>99);assert.ok(g.players.a.stamina>99);assert.equal(g.players.a.recheckUntil,0);
 g.chat('a','/whosurdaddy');assert.equal(g.players.a.testMode,false);g.catch(g.players.a);assert.equal(g.players.a.down,true);assert.equal(g.count,10);
});
