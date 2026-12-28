// prepare --app KhvoshLauncher.app --version X.Y.Z --commit SHA --server host:port --out macos.json
// seal --manifest macos.json --signature macos.sig --out macos-release.json
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat, open, readdir, realpath, writeFile} from 'node:fs/promises';
import {isIP} from 'node:net';
import {basename, dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {desktopKey, verifyMacRelease} from '../shared/native-feed.js';

const limit = 8 << 20;
const game = 'Contents/Helpers/Khvosh.app';
const executable = 'Contents/MacOS/Khvosh';
const launcher = 'Contents/MacOS/KhvoshLauncher';
const required = ['Contents/Info.plist', 'Contents/_CodeSignature/CodeResources'];
const readFlags = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
const stable = /^(0|[1-9]\d{0,6})(\.(0|[1-9]\d{0,6})){2}$/;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function validServer(server) {
  const m = /^(\[[0-9a-fA-F:.]+\]|[A-Za-z0-9.-]{1,253}):([1-9]\d{0,4})$/.exec(server);
  if (!m || Number(m[2]) > 65535) return false;
  const host = m[1];
  if (host.startsWith('[')) return isIP(host.slice(1, -1)) === 6;
  if (/^[\d.]+$/.test(host)) return isIP(host) === 4;
  return host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

async function readAt(file, size, offset = 0) {
  const data = Buffer.alloc(size);
  for (let n = 0; n < size;) {
    const {bytesRead} = await file.read(data, n, size - n, offset + n);
    check(bytesRead, 'Truncated file');
    n += bytesRead;
  }
  return data;
}

// Inspect the arm64 Mach-O without executing it. Apple signature verification
// belongs to the macOS packaging step, before these final bytes are hashed.
async function checkExecutable(file, stat) {
  const header = await readAt(file, 32);
  const count = header.readUInt32LE(16), size = header.readUInt32LE(20);
  check((stat.mode & 0o111n) && header.readUInt32LE(0) === 0xfeedfacf &&
    header.readUInt32LE(4) === 0x0100000c && header.readUInt32LE(12) === 2 &&
    count > 0 && count <= size / 8 && size <= (1 << 20) && size + 32 <= stat.size,
    'Expected an executable arm64 Mach-O');
  const commands = await readAt(file, size, 32);
  let at = 0, mac = false, main = false, signed = false;
  for (let i = 0; i < count; i++) {
    check(at + 8 <= size, 'Truncated Mach-O command');
    const type = commands.readUInt32LE(at), len = commands.readUInt32LE(at + 4);
    check(len >= 8 && len % 8 === 0 && at + len <= size, 'Invalid Mach-O command');
    if (type === 0x32 && len >= 24) mac = commands.readUInt32LE(at + 8) === 1; // LC_BUILD_VERSION
    if (type === 0x80000028 && len === 24) { // LC_MAIN
      const entry = commands.readBigUInt64LE(at + 8);
      main = entry >= 32 + size && entry < stat.size;
    }
    if (type === 0x1d && len === 16) { // LC_CODE_SIGNATURE
      const start = commands.readUInt32LE(at + 8), length = commands.readUInt32LE(at + 12);
      signed = start >= 32 + size && length > 0 && start + length <= stat.size;
    }
    at += len;
  }
  check(at === size && mac && main && signed, 'Incomplete macOS executable');
}

function unchanged(a, b) {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mode === b.mode &&
    a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
}

async function gameFiles(root) {
  const files = [], snapshot = new Map(), seen = new Set();
  async function visit(name) {
    const path = join(root, name);
    const stat = await lstat(path, {bigint: true});
    snapshot.set(name, stat);
    if (stat.isDirectory()) {
      for (const child of await readdir(path)) {
        const relative = name ? name + '/' + child : child;
        const folded = relative.normalize('NFC').toLowerCase();
        check(!/[\x00-\x1f\x7f:\\\ufffd]/.test(child) && !seen.has(folded), 'Ambiguous package path');
        seen.add(folded);
        await visit(relative);
      }
      return;
    }
    check(stat.isFile() && stat.nlink === 1n && stat.size <= Number.MAX_SAFE_INTEGER,
      'Expected regular files without links');
    const embedded = name.startsWith(game + '/');
    const binary = name === game + '/' + executable || name === launcher;
    if (!embedded && !binary) return;
    check(!embedded || name.startsWith(game + '/Contents/'), 'Unexpected game path');
    const file = await open(path, readFlags);
    try {
      check(unchanged(stat, await file.stat({bigint: true})), 'Package changed during inspection');
      if (binary) await checkExecutable(file, stat);
      if (embedded) {
        const hash = createHash('sha256');
        for await (const chunk of file.createReadStream({start: 0, autoClose: false})) hash.update(chunk);
        const Path = name.slice('Contents/Helpers/'.length);
        files.push({Path, Size: Number(stat.size), Hash: hash.digest('hex')});
      }
    } finally {
      await file.close();
    }
  }
  await visit('');
  for (const [prefix, entry] of [['', launcher], [game + '/', executable]]) {
    for (const name of [...required, entry]) {
      const stat = snapshot.get(prefix + name);
      check(stat?.isFile() && stat.size > 0n, 'Missing package file ' + prefix + name);
    }
  }
  check(files.some(f => f.Path.endsWith('.ucas') && f.Size > 0), 'Missing cooked UE data');
  for (const [name, before] of snapshot) {
    check(unchanged(before, await lstat(join(root, name), {bigint: true})), 'Package changed during inspection');
  }
  return files.sort((a, b) => a.Path < b.Path ? -1 : a.Path > b.Path ? 1 : 0);
}

export async function prepare({app, version, commit, server}) {
  check(stable.test(version) && /^[a-f0-9]{40}$/.test(commit) && validServer(server), 'Invalid release reference');
  const root = resolve(app);
  check(basename(root) === 'KhvoshLauncher.app' && (await lstat(root)).isDirectory(), 'Expected KhvoshLauncher.app');
  const Files = await gameFiles(root);
  const bytes = Buffer.from(JSON.stringify({Platform: 'macos', Version: version, Commit: commit,
    Engine: '5.9.0', Server: server, Files}));
  check(bytes.length <= limit, 'Manifest too large');
  return bytes;
}

// An owner signs the unmodified output of prepare separately. Never reserialize
// the payload: its exact bytes also identify the build in the lobby.
export function seal(raw, signature, key = desktopKey) {
  check(raw.length > 0 && raw.length <= limit && signature.length === 64, 'Invalid manifest or signature size');
  const {Server, Version, Commit} = JSON.parse(raw.toString('utf8'));
  const envelope = {Payload: raw.toString('base64'), Signature: signature.toString('base64')};
  check(stable.test(Version) && validServer(Server) &&
    verifyMacRelease(envelope, {Server, Version, Commit, Engine: '5.9.0'}, key),
    'Invalid signed macOS release');
  return Buffer.from(JSON.stringify(envelope) + '\n');
}

async function input(path, max) {
  const file = await open(path, readFlags);
  try {
    const stat = await file.stat();
    check(stat.isFile() && stat.size > 0 && stat.size <= max, 'Invalid input file');
    return await readAt(file, stat.size);
  } finally {
    await file.close();
  }
}

async function main(command, args) {
  check(command === 'prepare' || command === 'seal', 'Expected prepare or seal');
  const names = command === 'prepare' ? ['app', 'version', 'commit', 'server', 'out'] : ['manifest', 'signature', 'out'];
  const options = Object.fromEntries(names.map(name => [name, {type: 'string', multiple: true}]));
  const {values} = parseArgs({args, options});
  for (const name of names) {
    check(values[name]?.length === 1 && values[name][0], 'Specify --' + name + ' exactly once');
    values[name] = values[name][0];
  }
  const destination = join(await realpath(dirname(values.out)), basename(values.out));
  let result;
  if (command === 'prepare') {
    check(!destination.startsWith(await realpath(values.app) + sep), 'Output must be outside the app');
    result = await prepare(values);
  } else {
    result = seal(await input(values.manifest, limit), await input(values.signature, 64));
  }
  await writeFile(destination, result, {flag: 'wx'});
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv[2], process.argv.slice(3)).catch(error => {
    console.error('prepare-macos:', error.message);
    process.exitCode = 1;
  });
}
