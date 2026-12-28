// Only the isolated deployment candidate imports this module. The lobby and the
// probe must share one runtime, just like the lobby and a real match.
import {randomBytes} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {startServer} from './native-lobby.js';

export function exerciseOffice(launch, bin, readyMs = 90000, steadyMs = 25000) {
  return new Promise((resolve, reject) => {
    let result = 'UE exited before the post-ready check completed';
    const timer = setTimeout(() => {
      result = 'No ready marker';
      stop();
    }, readyMs);
    let stable, stop;
    try {
      stop = launch(bin, 7777, [randomBytes(24).toString('hex')], () => {
        clearTimeout(timer);
        stable = setTimeout(() => { result = 'PASS'; stop(); }, steadyMs);
      }, () => {
        clearTimeout(timer);
        clearTimeout(stable);
        resolve(result);
      });
    } catch (error) {
      clearTimeout(timer);
      reject(error);
    }
  });
}

export async function probeCandidate() {
  // The host checks web routes and verifies the previous lobby is idle before
  // touching the marker. No endpoint on the public server can trigger a probe.
  while (!existsSync('/tmp/probe-start')) await delay(250);
  let peak = 0;
  const sampler = setInterval(() => {
    const stat = readFileSync('/sys/fs/cgroup/memory.stat', 'utf8');
    const bytes = key => Number(stat.match(new RegExp('^'+key+' ([0-9]+)$','m'))?.[1] ?? 0);
    peak = Math.max(peak, bytes('anon') + bytes('kernel'));
  }, 250);
  let result = await exerciseOffice(startServer, process.env.KHVOSH_SERVER_BIN);
  clearInterval(sampler);
  const events = readFileSync('/sys/fs/cgroup/memory.events', 'utf8');
  if (!/^oom_kill 0$/m.test(events)) result = 'Candidate failed memory check';
  writeFileSync('/tmp/probe-memory', 'Peak sampled anon + kernel MiB: ' + Math.ceil(peak / 1048576) + '\n');
  writeFileSync('/tmp/probe-result', result + '\n', {flag: 'wx'});
}
