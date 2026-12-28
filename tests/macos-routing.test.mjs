import assert from 'node:assert/strict';
import {createHash, generateKeyPairSync, sign} from 'node:crypto';
import {once} from 'node:events';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createServer, request} from 'node:http';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {nativeFeed, verifyMacRelease} from '../shared/native-feed.js';
import {configureLobby, lobbyPlatform, serveLobby} from '../shared/native-lobby.js';

const reference = {Version: '0.4.19', Engine: '5.9.0', Server: '127.0.0.1:7777', Commit: 'a'.repeat(40)};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const platforms = ['macos', 'win64', 'linux'];
const names = {macos: 'Ольга', win64: 'Саша', linux: 'Роман'};

async function fixture(t, changes = {}, corrupt = false) {
  const root = await mkdtemp(join(dirname(fileURLToPath(import.meta.url)), '.macos-routing-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  const builds = {};
  for (const Platform of ['win64', 'linux']) {
    const raw = Buffer.from(JSON.stringify({...reference, Platform}));
    await mkdir(join(root, Platform));
    await writeFile(join(root, Platform, 'current.json'), raw);
    builds[Platform] = sha(raw);
  }
  const Files = ['Info.plist', 'MacOS/Khvosh', '_CodeSignature/CodeResources', 'UE/Content/Paks/Office.ucas']
    .map(name => ({Path: 'Khvosh.app/Contents/' + name, Size: Buffer.byteLength(name), Hash: sha(name)}));
  // Whitespace is signed and participates in the build ID.
  const raw = Buffer.from(JSON.stringify({...reference, Platform: 'macos', Files, ...changes}, null, 2) + '\n');
  const {publicKey, privateKey} = generateKeyPairSync('ed25519');
  const sig = sign(null, raw, privateKey);
  if (corrupt) sig[0] ^= 1;
  const envelope = {Payload: raw.toString('base64'), Signature: sig.toString('base64')};
  builds.macos = sha(raw);
  assert.equal(new Set(Object.values(builds)).size, 3);

  // configureLobby checks for an executable. No game or start action is used.
  const lobby = configureLobby({
    KHVOSH_SERVER_BIN: process.execPath, KHVOSH_VERSION: reference.Version, KHVOSH_RELEASE_ROOT: root
  }, ref => verifyMacRelease(envelope, ref, publicKey));
  const server = createServer(async (req, res) => {
    try {
      const platform = lobbyPlatform(req.url);
      if (platform) return await serveLobby(req, res, lobby, platform);
      if (await nativeFeed(req.url, res, req, lobby)) return;
      res.writeHead(404).end();
    } catch (error) {
      res.destroy(error);
    }
  });
  t.after(async () => {
    lobby.shutdown();
    if (server.listening) await new Promise(resolve => server.close(resolve));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;

  // Use loopback directly, with no proxy, redirect following or external DNS.
  async function send(path, method = 'GET', body, status = 200) {
    const req = request({host: '127.0.0.1', port, path, method, agent: false,
      headers: body && {'Content-Type': 'application/json'}, signal: AbortSignal.timeout(5000)});
    const response = once(req, 'response');
    req.end(body && JSON.stringify(body));
    const [res] = await response, chunks = [];
    for await (const chunk of res) chunks.push(chunk);
    assert.equal(res.statusCode, status, method + ' ' + path);
    return {headers: res.headers, data: Buffer.concat(chunks)};
  }
  async function post(platform, action, fields = {}, status = 200) {
    const {data} = await send('/native/' + platform + '/lobby', 'POST',
      {action, build: builds[platform], ...fields}, status);
    return JSON.parse(data);
  }
  return {send, post, builds, raw, sig, gameBytes: Files.reduce((sum, f) => sum + f.Size, 0)};
}

test('Mac HTTP feed serves the exact signed manifest and raw signature of the registered build', async t => {
  const {send, raw, sig, gameBytes} = await fixture(t);
  const {data} = await send('/native/macos/status.json');
  assert.deepEqual(JSON.parse(data), {available: true, version: reference.Version, gameBytes});
  for (const [file, bytes, type] of [['current.json', raw, 'application/json'], ['current.sig', sig, 'application/octet-stream']]) {
    const path = '/native/macos/' + file;
    for (const method of ['GET', 'HEAD']) {
      const {headers, data} = await send(path, method);
      assert.equal(headers['cache-control'], 'no-store');
      assert.equal(headers['content-type'], type);
      assert.equal(Number(headers['content-length']), bytes.length);
      assert.deepEqual(data, method === 'HEAD' ? Buffer.alloc(0) : bytes);
    }
  }
  await send('/native/macos/objects/' + sha(raw), 'GET', undefined, 404);
});

test('all three host roles share one HTTP room and accept only their own platform build', async t => {
  const {post, builds} = await fixture(t);
  for (const platform of platforms) {
    for (const other of platforms.filter(p => p !== platform)) {
      await post(platform, 'create', {name: names[platform], title: 'Чужая', build: builds[other]}, 412);
    }
    assert.deepEqual((await post(platform, 'list')).rooms, []);
  }
  for (const host of platforms) {
    const title = 'Смена ' + host;
    const owner = await post(host, 'create', {name: names[host], title});
    assert.equal(owner.host, true);
    const code = owner.code, members = new Map([[host, owner]]);
    for (const guest of platforms.filter(p => p !== host)) {
      const {rooms} = await post(guest, 'list', {includeActive: true});
      assert.equal(rooms.length, 1);
      assert.equal(rooms[0].code, code);
      assert.equal(rooms[0].count, members.size);
      assert.equal(rooms[0].title, title);
      assert.equal(rooms[0].phase, 'waiting');
      await post(guest, 'join', {name: names[guest], code, build: builds[host]}, 412);
      const joined = await post(guest, 'join', {name: names[guest], code});
      assert.equal(joined.code, code);
      assert.equal(joined.host, false);
      members.set(guest, joined);
    }
    for (const [platform, {token}] of members) {
      const state = await post(platform, 'poll', {code, token});
      assert.equal(state.phase, 'waiting');
      assert.deepEqual(state.players.map(p => p.name), [...members.keys()].map(p => names[p]));
    }
    for (const [platform, {token}] of members) await post(platform, 'leave', {code, token});
    assert.deepEqual((await post(host, 'list')).rooms, []);
  }
});

for (const [reason, changes] of [
  ['invalid signature', null], ['different commit', {Commit: 'b'.repeat(40)}],
  ['different version', {Version: '0.4.18'}], ['different engine', {Engine: '5.8.0'}],
  ['different server', {Server: '127.0.0.1:7778'}]
]) {
  test('Mac ' + reason + ' leaves Linux and Windows rooms available over HTTP', async t => {
    const {send, post, builds} = await fixture(t, changes ?? {}, changes === null);
    const {data} = await send('/native/macos/status.json');
    assert.deepEqual(JSON.parse(data), {available: false});
    for (const file of ['current.json', 'current.sig']) await send('/native/macos/' + file, 'GET', undefined, 404);
    const owner = await post('linux', 'create', {name: names.linux, title: 'Смена'});
    const {code} = owner;
    for (const build of Object.values(builds)) {
      await post('macos', 'list', {build}, 412);
      await post('macos', 'join', {code, build, name: names.macos}, 412);
    }
    assert.equal((await post('win64', 'list')).rooms[0].code, code);
    const joined = await post('win64', 'join', {name: names.win64, code});
    assert.equal(joined.code, code);
    assert.deepEqual(joined.players.map(p => p.name), [names.linux, names.win64]);
  });
}
