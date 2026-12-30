// Tells a finger snap from a clap, a knock, typing, talking and music. One snap, or three in a row.
// It only looks at a crack for a quarter of a second, as numbers. No sound is kept, saved or sent, and no words are ever worked out here.
// Tuned on real recordings of one person's snaps, claps and desk knocks. A snap is over in a few thousandths of a second, strongest near 1900 Hz,
// with almost nothing low. A clap is louder and half of it is low. A knock is nearly all low.
export function judge(q) {
  // q: the numbers from one microphone
  const E = q.env;
  let k = 20;
  for (let i = 20; i < 60; i++) if (E[i] > E[k]) k = i;
  const p = E[k];
  let d = 0;
  while (k + d < E.length && Math.max(...E.slice(k + d, k + d + 4)) > p * 0.2) d++;
  let pre = 0;
  for (let i = 0; i < k - 8; i++) pre = Math.max(pre, E[i]);
  const s = q.sp,
    sum = (a, b) => {
      let x = 0;
      for (let i = a; i < b; i++) x += s[i];
      return x;
    },
    all = sum(0, 32) || 1;
  return {
    loud: p,
    ms: d * 2,
    pre: pre / p,
    lo: sum(0, 6) / all,
    mid: sum(6, 16) / all,
    hi: sum(16, 32) / all,
  };
}
// a snap as the laptop hears it, on its own: short, crisp, nothing low in it
const alone = (r) =>
  r.loud >= 0.05 && r.loud <= 0.65 && r.ms <= 16 && r.lo < 0.2 && r.mid > 0.36 && r.hi < 0.6 && r.pre < 0.45;
export function kindOf(room, head) {
  const r = room && judge(room),
    h = head && judge(head),
    o = { r, h, kind: 'other' };
  // the headset has the last word only when it heard it too. Plugged in but lying on the desk, it hears almost nothing, and that used to throw away every good snap (Dec 28)
  if (h) {
    if (
      r &&
      r.loud >= 0.03 &&
      r.loud <= 0.3 &&
      h.loud >= 0.035 &&
      r.ms <= 16 &&
      h.ms <= 14 &&
      h.lo < 0.17 &&
      h.mid > 0.38 &&
      r.lo < 0.36 &&
      r.mid > 0.4 &&
      r.pre < 0.45 &&
      h.pre < 0.45
    )
      o.kind = 'snap';
    else if (r && h.loud < Math.max(0.035, r.loud * 0.45) && alone(r)) {
      o.kind = 'snap';
      o.soft = 1;
    } else if (
      r &&
      r.loud >= 0.2 &&
      h.loud >= 0.06 &&
      r.ms <= 44 &&
      h.ms <= 24 &&
      h.lo >= 0.2 &&
      h.lo < 0.78 &&
      h.hi >= 0.09 &&
      r.hi >= 0.09
    )
      o.kind = 'clap';
  } else if (r) {
    if (
      alone(r) ||
      (r.loud >= 0.04 && r.loud <= 0.26 && r.ms <= 12 && r.lo < 0.31 && r.mid > 0.45 && r.pre < 0.4)
    )
      o.kind = 'snap';
    else if (r.loud >= 0.2 && r.ms <= 44 && r.lo < 0.64 && r.hi >= 0.09) o.kind = 'clap';
  }
  return o;
}
// one microphone: the last second of it, and a tap on the shoulder when something cracks
class Ear {
  constructor(room) {
    this.room = room;
    this.b = new Float32Array(16000);
    this.i = 0;
    this.px = 0;
    this.nf = 0.002;
    this.e = 0;
    this.w = 0;
    this.c = 0;
    this.am = 0.003;
    this.H = new Float32Array(600);
    this.h = 0;
  }
  feed(a, hit) {
    for (let j = 0; j < a.length; j++) {
      const v = a[j];
      this.b[this.i++ % 16000] = v;
      const y = v - 0.86 * this.px;
      this.px = v;
      this.e += y * y;
      this.w += v * v;
      if (++this.c === 32) {
        const r = Math.sqrt(this.e / 32),
          w = Math.sqrt(this.w / 32);
        this.e = this.w = 0;
        this.c = 0;
        this.H[this.h++ % 600] = w;
        this.am += (w - this.am) * (w > this.am ? 0.0015 : 0.012);
        if (r > Math.max(this.nf * 6, this.room ? 0.022 : 0.02)) hit(this, this.i);
        this.nf += (r - this.nf) * (r > this.nf ? 0.0012 : 0.02);
      }
    }
  }
  // how loud it was from one moment to another, with the sound of the room taken off
  was(at, from, to) {
    const now = this.h - Math.round((this.i - at) / 32);
    let x = 0,
      c = 0;
    for (let j = (now + from / 2) | 0; j < now + to / 2; j++)
      if (j >= 0 && j > this.h - 600) {
        x += this.H[j % 600];
        c++;
      }
    return Math.max(0, (c ? x / c : 0) - this.am * 1.45);
  }
  look(at) {
    const x = new Float32Array(4000),
      o = at - 1000;
    for (let j = 0; j < 4000; j++) x[j] = this.b[(((o + j) % 16000) + 16000) % 16000];
    const env = [];
    let p = 0,
      m = 20;
    for (let j = 0; j < 4000; j += 32) {
      let e = 0;
      for (let q = 0; q < 32; q++) {
        const v = x[j + q],
          y = v - 0.86 * p;
        p = v;
        e += y * y;
      }
      env.push(Math.sqrt(e / 32));
    }
    for (let i = 20; i < 60; i++) if (env[i] > env[m]) m = i;
    const f0 = m * 32 - 64,
      sp = [];
    for (let f = 125; f < 8000; f += 250) {
      let re = 0,
        im = 0;
      for (let j = 0; j < 256; j++) {
        const w = 0.5 - 0.5 * Math.cos((6.28318 * j) / 256),
          v = (x[f0 + j] || 0) * w,
          t = (6.28318 * f * j) / 16000;
        re += v * Math.cos(t);
        im += v * Math.sin(t);
      }
      sp.push(Math.sqrt(re * re + im * im) / 256);
    }
    return { env, sp };
  }
}
// time here is counted in sound, not in clock time, so a busy computer changes nothing
export function makeHits({ two = false } = {}) {
  const R = new Ear(true),
    Hd = two ? new Ear(false) : null,
    info = { n: 0, snaps: 0, threes: 0, recent: [] };
  let wait = [],
    hits = [],
    lastAt = -1e9;
  const ms = (x) => x * 16;
  const crack = (m, i) => {
    const at = m === R ? i : R.i - (m.i - i);
    if (at - lastAt < ms(110)) return;
    lastAt = at;
    wait.push(at);
  };
  function step() {
    let out = null;
    while (wait.length && R.i - wait[0] >= ms(230)) {
      const at = wait.shift(),
        hAt = Hd && Hd.i - (R.i - at),
        o = kindOf(R.look(at), Hd && Hd.look(hAt));
      info.n++;
      const before = R.was(at, -500, -40);
      o.at = at;
      /* the user has to break a silence. In the middle of music or talking it does not count */ if (
        o.kind === 'snap' &&
        (before > o.r.loud * 0.35 || (Hd && Hd.was(hAt, -400, -40) > (o.soft ? 0.035 : o.h.loud * 0.35)))
      ) {
        o.kind = 'busy';
      }
      const f = (j) => j && [j.loud, j.ms, j.lo, j.mid, j.hi].map((v) => +v.toFixed(3));
      info.recent.push({ t: Date.now(), k: o.kind + (o.soft ? ' by the room' : ''), r: f(o.r), h: f(o.h) });
      if (info.recent.length > 24) info.recent.shift();
      hits.push(o);
    }
    while (hits.length && R.i - hits[0].at > ms(3000)) hits.shift();
    /* snaps that follow each other closely are one thing the user said. It is over once nothing has cracked for a moment, then it is counted: one is rest, three is Claude. If one of the three was missed, two still means three, because nobody means two */
    const run = [];
    for (const o of hits)
      if (!o.used && o.kind === 'snap') {
        if (run.length && o.at - run[run.length - 1].at > ms(750)) break;
        run.push(o);
      }
    /* a muddy one right after a good one may be the second of three, so it buys a little more time, once */ const end =
        run.length ? run[run.length - 1].at : 0,
      mud = run.length && hits.find((q) => q.kind !== 'snap' && q.at - end > ms(270) && q.at - end < ms(620));
    if (run.length && !wait.length && R.i - (mud ? mud.at : end) >= ms(620)) {
      const a = run[0],
        z = run[run.length - 1],
        odd = hits.filter(
          (q) =>
            q.kind !== 'snap' &&
            /* the echo of the user's own snap is not a second sound */ (q.r?.loud || 0) > a.r.loud * 0.4 &&
            q.at > a.at - ms(450) &&
            q.at < z.at + ms(260),
        ).length;
      for (const o of run) o.used = 1;
      /* on its own a snap has to be clean. Between two good ones, one that came out muddy is let go. Five or more is the user keeping time to a song */
      if (
        run.length === 1
          ? !odd && !hits.some((q) => q !== a && q.used && a.at - q.at > 0 && a.at - q.at < ms(1100))
          : run.length < 5 && odd < 2
      ) {
        const k = run.length > 1 ? 'three' : 'snap';
        info[k === 'snap' ? 'snaps' : 'threes']++;
        out = { kind: k, n: run.length, ms: (R.i - a.at) / 16 + 40, sure: !!Hd && run.every((o) => !o.soft) };
      }
    }
    return out;
  }
  return {
    info,
    head(a) {
      Hd?.feed(a, crack);
    },
    feed(a) {
      R.feed(a, crack);
      return step();
    },
  };
}
// Two jobs, and they do not want the same microphone. Claps and snaps fill the room, so the laptop's own one hears them, untouched.
// The user's voice comes from the wired headset when one is plugged in: it is at the user's mouth and has none of the fan in it. With no headset the laptop does both.
// A microphone in wireless earbuds would turn the user's music to phone quality the whole time, so those are never used. A wired one shows its USB number, that is how they are told apart.
const AIR = /bluetooth|hands.?free/i,
  USB = /\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i,
  HEAD = /headset|ear.?pod|headphone|buds/i,
  LAP = /array|realtek|internal|built/i,
  FAKE = /steam|virtual|stereo mix|cable|obs/i;
export function pickMics(D) {
  const L = D.filter(
      (d) =>
        d.kind === 'audioinput' &&
        !/^(default|communications)$/.test(d.deviceId) &&
        !AIR.test(d.label) &&
        !FAKE.test(d.label) &&
        (!HEAD.test(d.label) || USB.test(d.label)),
    ),
    lap = L.find((d) => LAP.test(d.label)),
    head = L.find((d) => HEAD.test(d.label)),
    room = lap || L.find((d) => d !== head) || head;
  return { room, voice: head || room };
}
// takes the rumble of a fan out from under a voice
export function makeThin(hz = 140, rate = 16000) {
  const w = Math.tan((Math.PI * hz) / rate),
    n = 1 / (1 + Math.SQRT2 * w + w * w),
    b = n,
    a1 = 2 * n * (w * w - 1),
    a2 = n * (1 - Math.SQRT2 * w + w * w);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  return (x) => {
    const o = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const v = x[i],
        y = b * (v - 2 * x1 + x2) - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = v;
      y2 = y1;
      y1 = y;
      o[i] = y;
    }
    return o;
  };
}
export async function hearClaps({ onClap, onSound }) {
  const thin = makeThin();
  let S = [],
    dead = false,
    busy = 0;
  const info = {};
  async function mic(d, audio, f, me) {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: { exact: d.deviceId }, channelCount: 1, echoCancellation: true, ...audio },
    });
    if (dead || me !== busy) return s.getTracks().forEach((t) => t.stop());
    const A = new AudioContext({ sampleRate: 16000 });
    S.push({ s, A });
    await A.audioWorklet.addModule(new URL('./mic16.js', import.meta.url));
    const w = new AudioWorkletNode(A, 'm16');
    A.createMediaStreamSource(s).connect(w);
    w.port.onmessage = (e) => {
      if (!dead && me === busy) f(e.data);
    };
    if (A.state !== 'running') A.resume().catch(() => {});
    s.getTracks()[0].onended = () => {
      if (me === busy) setTimeout(open, 1500);
    };
  }
  const loud = (a) => {
    let x = 0;
    for (const v of a) x += v * v;
    const r = Math.sqrt(x / a.length);
    info.voiceFloor =
      info.voiceFloor == null
        ? r
        : info.voiceFloor + (r - info.voiceFloor) * (r > info.voiceFloor ? 0.001 : 0.05);
    info.voiceTop = Math.max(r, (info.voiceTop || 0) * 0.9995);
  };
  async function open() {
    const me = ++busy;
    for (const { s, A } of S) {
      s.getTracks().forEach((t) => t.stop());
      A.close().catch(() => {});
    }
    S = [];
    if (dead) return;
    try {
      const { room, voice } = pickMics(await navigator.mediaDevices.enumerateDevices());
      info.mic = room?.label || '';
      info.voice = voice?.label || '';
      info.err = '';
      if (!room) return;
      const two = voice !== room;
      let H = null;
      // the headset first, so there is never a moment where only half of it is listening
      if (two)
        await mic(
          voice,
          { noiseSuppression: true, autoGainControl: true },
          (a) => {
            if (onSound) {
              loud(a);
              onSound(a);
            }
            H?.head(a);
          },
          me,
        );
      if (me !== busy || dead) return;
      H = makeHits({ two });
      info.hits = H.info;
      await mic(
        room,
        { noiseSuppression: false, autoGainControl: false },
        (a) => {
          if (!two && onSound) {
            loud(a);
            onSound(thin(a));
          }
          const y = H.feed(a);
          if (y) onClap(y);
        },
        me,
      );
    } catch (e) {
      info.err = String(e.message || e);
      if (!dead && me === busy) setTimeout(open, 20000);
    }
  }
  let dT = 0;
  const ch = () => {
    clearTimeout(dT);
    dT = setTimeout(open, 1200);
  };
  navigator.mediaDevices.addEventListener('devicechange', ch);
  await open();
  return {
    info,
    stop() {
      dead = true;
      clearTimeout(dT);
      navigator.mediaDevices.removeEventListener('devicechange', ch);
      open();
    },
  };
}
