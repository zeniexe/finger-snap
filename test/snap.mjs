// Made up sounds, not recordings: a short ring near 1900 Hz for a snap, a low thump for a knock, noise bursts for typing.
import { makeHits } from '../snap.js';

let bad = 0;
const ok = (t, v, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, x) };
const RATE = 16000;
const ring = (f, ms, loud) => (t) => (t < 0 ? 0 : loud * Math.sin(6.28318 * f * t) * Math.exp((-t * 1000) / ms));
const snap = ring(1900, 2.2, 0.55), knock = ring(130, 22, 0.6);
const run = (sounds, secs = 4) => {
  const H = makeHits(), out = [];
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5 };
  for (let i = 0; i < secs * RATE; i += 512) {
    const a = new Float32Array(512);
    for (let j = 0; j < 512; j++) { const t = (i + j) / RATE; a[j] = rnd() * 0.002; for (const [at, f] of sounds) if (t >= at && t < at + 0.3) a[j] += f(t - at) }
    const y = H.feed(a);
    if (y) out.push(y.kind);
  }
  return out.join();
};
ok('one snap', run([[1.5, snap]]) === 'snap', run([[1.5, snap]]));
ok('three snaps', run([[1.5, snap], [1.85, snap], [2.2, snap]]) === 'three', run([[1.5, snap], [1.85, snap], [2.2, snap]]));
ok('a knock is not a snap', run([[1.5, knock]]) === '');
ok('silence is nothing', run([]) === '');
process.exit(bad ? 1 : 0);
