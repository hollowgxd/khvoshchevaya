import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exerciseOffice} from '../shared/native-probe.js';

function fakeUE(mode) {
  return (bin, port, tickets, ready, exit) => {
    assert.equal(bin, 'server');
    assert.equal(port, 7777);
    assert.equal(tickets.length, 1);
    assert.match(tickets[0], /^[a-f0-9]{48}$/);
    if (mode === 'exit') queueMicrotask(exit);
    if (mode === 'dies') queueMicrotask(() => { ready(); exit(); });
    if (mode === 'stable') queueMicrotask(ready);
    return () => queueMicrotask(exit);
  };
}
test('Office must stay alive after signalling ready', async () => {
  for (const mode of ['exit','dies']) {
    assert.match(await exerciseOffice(fakeUE(mode), 'server', 100, 15), /exited/);
  }
});
test('Office never ready fails the check', async () => {
  assert.equal(await exerciseOffice(fakeUE('hang'), 'server', 15, 15), 'No ready marker');
});
test('Office ready and stable then cleanly stopped', async () => {
  assert.equal(await exerciseOffice(fakeUE('stable'), 'server', 100, 15), 'PASS');
});
test('Unable to launch the server fails the check', async () => {
  await assert.rejects(exerciseOffice(() => { throw new Error('spawn'); }, 'server'), /spawn/);
});
