import assert from 'node:assert/strict';
import {execFile, spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {promisify} from 'node:util';

test('standalone launcher serves the download page and passes the deployment checks', {timeout: 15000}, async t => {
  const env = {
    ...process.env, HOST: '127.0.0.1', PORT: process.env.TEST_PORT || '28748',
    KHVOSH_TLS: '', KHVOSH_SERVER_BIN: '',
  };
  const server = spawn(process.execPath, ['launcher-server.mjs'], {env, stdio: ['ignore', 'pipe', 'inherit']});
  t.after(() => server.kill());
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(code => { throw Error('Launcher exited during startup with code ' + code) }),
  ]);
  await promisify(execFile)(process.execPath, ['scripts/check-launcher.mjs'], {env, signal: t.signal});
  const origin = 'http://' + env.HOST + ':' + env.PORT;
  const html = await readFile('public/launcher.html', 'utf8');
  assert.equal(await (await fetch(origin)).text(), html);
  for (const [path] of html.matchAll(/\/night\/[\w-]+\.webp/g)) {
    const response = await fetch(origin + path, {method: 'HEAD'});
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), 'image/webp', path);
  }
});
