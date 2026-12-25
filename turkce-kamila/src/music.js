// Original tune in makam Hicaz, synthesised in the browser: long-neck lute, darbuka, ney. No audio files.
const E = .29, SCALE = [0, 1, 4, 5, 7, 8, 10]; // eighth note in seconds; Hicaz on D
const hz = d => 293.66 * 2 ** ((SCALE[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)) / 12);
const A = [[[4, 2], [3, 1], [2, 1], [3, 2], [4, 2]], [[5, 1], [4, 1], [3, 1], [2, 1], [3, 4]], [[3, 2], [2, 1], [1, 1], [2, 2], [3, 2]], [[2, 1], [1, 1], [0, 1], [1, 1], [0, 4]]];
const C = [[[4, 1], [5, 1], [4, 1], [3, 1], [4, 4]], [[7, 2], [6, 1], [5, 1], [6, 2], [5, 1], [4, 1]], [[5, 1], [4, 1], [3, 1], [2, 1], [3, 2], [2, 1], [1, 1]], [[2, 1], [1, 1], [0, 6]]];
const TUNE = [...A, ...A, ...C, ...A], NEY = i => i >= 8 && i < 12, BASS = [0, 3, 0, 0, 0, 3, 0, 0, 4, 3, 3, 0, 0, 3, 0, 0];
export const BAR = E * 8, BARS = TUNE.length;
export function createMusic(c, dest) {
  const sr = c.sampleRate, buf = (s, f) => { const b = c.createBuffer(1, sr * s | 0, sr), d = b.getChannelData(0); f(d); return b; }, cache = {};
  // Karplus-Strong double course
  const string = f => { if (cache[f]) return cache[f]; const b = buf(1.7, d => { for (const [k, v] of [[1, .55], [1.0035, .45]]) { const n = Math.round(sr / (f * k)), r = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { p = p * .35 + (Math.random() * 2 - 1) * .65; r[i] = p; } const m = r.reduce((a, b) => a + b, 0) / n; for (let i = 0; i < n; i++) r[i] -= m; const g = Math.pow(.0012, 1 / (f * 1.5)); for (let i = 0, j = 0; i < d.length; i++) { const q = (j + 1) % n, x = r[j]; r[j] = (r[j] * .62 + r[q] * .38) * g; j = q; d[i] += x * v; } } const L = d.length; for (let i = 0; i < 2000; i++) d[L - 1 - i] *= i / 2000; let k = 0; for (const v of d) k = Math.max(k, Math.abs(v)); for (let i = 0; i < L; i++) d[i] /= k; }); b.rate = f * (Math.round(sr / f) + .38) / sr; return cache[f] = b; };
  const dum = buf(.4, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += (72 + 70 * Math.exp(-t * 45)) * 2 * Math.PI / sr; d[i] = Math.sin(p) * Math.exp(-t * 11) * Math.min(1, t * 600); } });
  const tek = buf(.12, d => { let l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1, h = n - l; l = n; d[i] = (h * .35 + Math.sin(t * 2 * Math.PI * 930) * .5) * Math.exp(-t * 52); } });
  const out = c.createGain(), wet = c.createGain(), rev = c.createConvolver(); out.gain.value = .62; wet.gain.value = .2;
  rev.buffer = buf(1.5, d => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3) * .5; });
  const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; out.connect(lim); out.connect(rev).connect(wet).connect(lim); lim.connect(dest);
  const hit = (b, t, v) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = b.rate || 1; g.gain.value = v; s.connect(g).connect(out); s.start(Math.max(t, c.currentTime)); };
  const ney = (f, t, len) => { const o = c.createOscillator(), h = c.createOscillator(), g = c.createGain(), hg = c.createGain(), v = c.createOscillator(), vg = c.createGain(); o.frequency.value = f; h.frequency.value = f * 2; hg.gain.value = .16; v.frequency.value = 5.2; vg.gain.value = f * .006; v.connect(vg); vg.connect(o.frequency); o.connect(g); h.connect(hg).connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .07); g.gain.setValueAtTime(.12, t + len * .8); g.gain.linearRampToValueAtTime(0, t + len); g.connect(out); for (const x of [o, h, v]) { x.start(t); x.stop(t + len + .02); } };
  return { bar(n, t0) {
    const i = n % BARS; let t = t0;
    for (const [d, L] of TUNE[i]) { const b = string(hz(d)); if (L >= 4) { for (let k = 0; k < 6; k++) hit(b, t + k * E / 2, .5 * (k ? .5 + k * .05 : 1)); } else { if (L === 2) hit(string(hz(d + 1)), t - .055, .2); hit(b, t, .5); } if (NEY(i)) ney(hz(d), t, L * E * .97); t += L * E; }
    for (const k of [0, 4]) hit(string(hz(BASS[i] - 7)), t0 + k * E, .42);
    if (n > 0) for (const [k, b, v] of [[0, dum, .75], [1, tek, .3], [3, tek, .36], [4, dum, .62], [6, tek, .38], [6.5, tek, .16], [7, tek, .2]]) hit(b, t0 + k * E, v);
  } };
}
