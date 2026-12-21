import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {signedDesktop} from '../shared/native-feed.js';

const channel=JSON.parse(readFileSync(new URL('../launcher-update.json',import.meta.url),'utf8'));
test('website can use the shipped signed desktop feed as an offline fallback',()=>{
 const result=signedDesktop(channel);
 for(const platform of ['linux','win64']){
  const item=JSON.parse(Buffer.from(channel[platform].Payload,'base64').toString('utf8'));
  assert.equal(result.version,item.Version);
  assert.equal(result.sizes[platform],item.Launcher.Size);
 }
});
test('website rejects missing, tampered and cross-platform desktop rows',()=>{
 assert.equal(signedDesktop({linux:channel.linux}),null);
 assert.equal(signedDesktop({linux:channel.win64,win64:channel.linux}),null);
 const changed=structuredClone(channel);
 changed.win64.Signature=Buffer.alloc(64).toString('base64');
 assert.equal(signedDesktop(changed),null);
});
