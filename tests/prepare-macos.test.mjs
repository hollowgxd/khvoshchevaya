import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash, generateKeyPairSync, sign} from 'node:crypto';
import {chmod, link, mkdir, mkdtemp, readFile, rm, symlink, unlink, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {prepare, seal} from '../scripts/prepare-macos.mjs';
import {verifyMacRelease} from '../shared/native-feed.js';

const script = fileURLToPath(new URL('../scripts/prepare-macos.mjs', import.meta.url));
const run = (...args) => promisify(execFile)(process.execPath, [script, ...args]);
const release = {version: '0.4.19', commit: 'a'.repeat(40), server: 'game.invalid:7777'};
const reference = {Version: release.version, Commit: release.commit, Server: release.server, Engine: '5.9.0'};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const paks = 'UE/Khvosh/Content/Paks/Khvosh-Mac.ucas';

// Synthetic Mach-O headers and data only. No binary is executed.
function header(cpu = 0x0100000c) {
  const b = Buffer.alloc(112);
  const words = [0xfeedfacf, cpu, 0, 2, 3, 64, 0, 0,
    0x32, 24, 1, 0, 0, 0, 0x80000028, 24, 96, 0, 0, 0, 0x1d, 16, 97, 15];
  words.forEach((value, i) => b.writeUInt32LE(value, i * 4));
  return b;
}

async function fixture(t) {
  const dir = await mkdtemp(join(dirname(fileURLToPath(import.meta.url)), '.prepare-macos-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const app = join(dir, 'KhvoshLauncher.app');
  const game = join(app, 'Contents/Helpers/Khvosh.app/Contents');
  const put = async (path, data) => {
    await mkdir(dirname(path), {recursive: true});
    await writeFile(path, data);
  };
  for (const [contents, name] of [[game, 'Khvosh'], [join(app, 'Contents'), 'KhvoshLauncher']]) {
    await put(join(contents, 'Info.plist'), name);
    await put(join(contents, '_CodeSignature/CodeResources'), 'resources');
    const binary = join(contents, 'MacOS', name);
    await put(binary, header());
    await chmod(binary, 0o755);
  }
  await put(join(game, paks), 'cooked');
  await put(join(game, '.binariesdir'), '');
  return {dir, app, game};
}

test('prepare CLI inventories every embedded game file, deterministically and exclusively', async t => {
  const {dir, app, game} = await fixture(t);
  const out = join(dir, 'macos.json');
  const args = ['prepare', '--app', app, '--version', release.version,
    '--server', release.server, '--commit', release.commit];
  await run(...args, '--out', out);
  const raw = await readFile(out);
  const {Files, ...meta} = JSON.parse(raw);
  assert.deepEqual(meta, {...reference, Platform: 'macos'});
  const expected = [paks, '.binariesdir', 'Info.plist', '_CodeSignature/CodeResources', 'MacOS/Khvosh'].sort();
  assert.deepEqual(Files.map(f => f.Path), expected.map(path => 'Khvosh.app/Contents/' + path));
  for (const [i, file] of Files.entries()) {
    const bytes = await readFile(join(game, expected[i]));
    assert.deepEqual(file, {Path: file.Path, Size: bytes.length, Hash: sha(bytes)});
  }
  assert.deepEqual(await prepare({app, ...release}), raw);
  await writeFile(join(game, paks), 'different');
  assert.notDeepEqual(await prepare({app, ...release}), raw);
  await assert.rejects(run(...args, '--out', out), /EEXIST/);
  assert.deepEqual(await readFile(out), raw);
  await assert.rejects(run(...args, '--out', join(game, 'new.json')), /outside the app/);
  await assert.rejects(run(...args, '--version', '0.4.20', '--out', out), /exactly once/);
});

test('prepare rejects invalid releases and incomplete or linked packages', async t => {
  const {app} = await fixture(t);
  for (const bad of [{version: 'v0.4.19'}, {commit: 'deadbeef'}, {server: 'host:65536'},
    {server: 'https://host:7777'}, {server: 'host:0'}, {server: '1.2.3.400:7777'}]) {
    await assert.rejects(prepare({app, ...release, ...bad}), /Invalid release reference/);
  }
  const cases = {
    'wrong CPU': ({game}) => writeFile(join(game, 'MacOS/Khvosh'), header(0x01000007)),
    'truncated launcher': ({app}) => writeFile(join(app, 'Contents/MacOS/KhvoshLauncher'), header().subarray(0, 32)),
    'not executable': ({game}) => chmod(join(game, 'MacOS/Khvosh'), 0o644),
    'missing signature': ({game}) => unlink(join(game, '_CodeSignature/CodeResources')),
    'missing plist': ({game}) => unlink(join(game, 'Info.plist')),
    'empty cooked data': ({game}) => writeFile(join(game, paks), ''),
    'symlink': ({game}) => symlink(join(game, 'Info.plist'), join(game, 'alias')),
    'hard link': ({game}) => link(join(game, 'Info.plist'), join(game, 'alias')),
    'ambiguous path': ({game}) => writeFile(join(game, 'a\\b'), 'extra')
  };
  for (const [name, change] of Object.entries(cases)) {
    await t.test(name, async t => {
      const pack = await fixture(t);
      await change(pack);
      await assert.rejects(prepare({app: pack.app, ...release}));
    });
  }
});

test('seal preserves signed bytes and the CLI rejects a non-project signature', async t => {
  const {app, dir} = await fixture(t);
  const raw = Buffer.concat([await prepare({app, ...release}), Buffer.from('\n')]);
  const {publicKey, privateKey} = generateKeyPairSync('ed25519');
  const sig = sign(null, raw, privateKey);
  const envelope = JSON.parse(seal(raw, sig, publicKey));
  assert.deepEqual(envelope, {Payload: raw.toString('base64'), Signature: sig.toString('base64')});
  const verified = verifyMacRelease(envelope, reference, publicKey);
  assert.equal(verified.build, sha(raw));
  assert.deepEqual(verified.signature, sig);
  assert.equal(verifyMacRelease(envelope, {...reference, Version: '0.4.20'}, publicKey), null);
  assert.throws(() => seal(raw.subarray(0, -1), sig, publicKey));
  assert.throws(() => seal(raw, sig.subarray(1), publicKey));
  assert.throws(() => seal(raw, sig));
  const wrong = Buffer.from(JSON.stringify({...JSON.parse(raw), Platform: 'linux'}));
  assert.throws(() => seal(wrong, sign(null, wrong, privateKey), publicKey));
  const manifest = join(dir, 'macos.json'), signature = join(dir, 'macos.sig'), out = join(dir, 'macos-release.json');
  await writeFile(manifest, raw);
  await writeFile(signature, sig);
  await assert.rejects(run('seal', '--manifest', manifest, '--signature', signature, '--out', out),
    /Invalid signed macOS release/);
  await assert.rejects(readFile(out), {code: 'ENOENT'});
});
