// Synthesizes the soundtrack from the same timeline as the picture. No samples, no licenses.
import { writeFileSync } from 'node:fs';
const SR = 48000, TAU = Math.PI * 2, SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26, 783.99, 880, 1046.5];

export function writeScore(tl, commits, dir, mix = {}) {
  const N = Math.ceil(SR * tl.dur), L = new Float32Array(N), R = new Float32Array(N); let sd = 7;
  const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 1073741823.5 - 1; };
  const add = (t, d, f, pan = 0, g = 1) => { const s = Math.floor(t * SR), n = Math.floor(d * SR); for (let i = 0; i < n && s + i < N; i++) { const v = f(i / SR, i / n) * g; L[s + i] += v * (1 - pan * .6); R[s + i] += v * (1 + pan * .6); } };
  const saw = (f, x) => { let v = 0; for (let h = 1; h < 9; h++) v += Math.sin(TAU * f * h * x) / h; return v; };
  const braam = (t, f, d, g) => (g *= mix.braam ?? 1) && [[1, -.5], [1.006, .5], [.5, 0], [1.498, -.2], [2.004, .3]].forEach(([m, p], j) => { let lp = 0; add(t, d, (x, k) => { const o = Math.tanh(saw(f * m * (1 - .015 * k), x) * 1.6); lp += (.03 + .3 * Math.exp(-x * 2.2)) * (o - lp); return lp * Math.min(1, x / .04) * (1 - k) ** 1.6; }, p, g * (j === 2 ? 1.3 : .8)); });
  const boom = (t, g) => { g *= mix.boom ?? 1; let ph = 0, lp = 0; add(t, 1.8, (x) => { ph += TAU * (34 + 95 * Math.exp(-x * 16)) / SR; return Math.sin(ph) * Math.exp(-x * 2.6); }, 0, g); add(t, .35, (x) => { lp += .25 * (rn() - lp); return lp * Math.exp(-x * 17); }, 0, g * .8); };
  const riser = (t, d, g) => { let lp = 0, ph = 0; add(t, d, (x, k) => { lp += (.01 + .5 * k * k) * (rn() - lp); ph += TAU * (110 + 700 * k * k) / SR; return (lp * 1.3 + Math.sin(ph) * .25) * k * k; }, 0, g); };
  const ping = (t, f, g, p = 0) => add(t, 2.6, (x) => (Math.sin(TAU * f * x) + .4 * Math.sin(TAU * f * 2.01 * x) * Math.exp(-x * 3)) * Math.exp(-x * 2) * Math.min(1, x * 300), p, g * (mix.ping ?? 1));
  const drone = (t, d, f, g) => [1, 1.004, 1.5, 2].forEach((m, j) => add(t, d, (x, k) => Math.sin(TAU * f * m * x + Math.sin(x * .7 + j)) * Math.min(1, k * 5, (1 - k) * 8), (j - 1.5) * .5, g / (j + 1)));
  // Every star plays the note its commit hash picks, so each repository has its own melody.
  const star = (i, g, p) => ping(tl.ignite[i], SCALE[parseInt(commits[i][0].slice(0, 2), 16) % 12], g, p);
  const root = [55, 58.27, 61.74, 65.41][parseInt(commits[0][0][0], 16) % 4], chord = (t, r, g) => r.forEach((m, i) => ping(t + i * .12, root * m, g, i - 1));
  let joke = 0;
  for (const s of tl.scenes) { const { t0, dur } = s;
    if (s.type === 'first') { ping(t0, root * 8, .22); boom(t0, .4); drone(t0 + .5, dur + 3, root, .12); ping(t0 + 2, root * 4, .12); }
    if (s.type === 'run') { const n = s.i1 - s.i0, step = Math.ceil(n / 90); for (let i = s.i0; i < s.i1; i += step) star(i, s.labels ? .12 : .045, rn() * .7); if (s.line) ping(s.lineAt, root * 4, .1); }
    if (s.type === 'silence') { ping(t0 + .6, root * 2, .09); riser(t0 + dur - 1.1, 1.1, .22); }
    if (s.type === 'burst') { for (let i = s.i0; i < Math.min(s.i1, s.i0 + 8); i++) star(i, .11, rn()); boom(t0, .9); braam(t0, root, 2.4, .13); drone(t0 + .4, 8, root, .1); }
    if (s.type === 'storm') { const step = Math.ceil((s.i1 - s.i0) / 110); for (let i = s.i0; i < s.i1; i += step) star(i, .045, rn()); drone(t0, dur + 2, root, .1); if (s.line) boom(s.lineAt, .5); }
    if (s.type === 'quote') { chord(t0 + .2, [6, 8], .1); if (s.punchline) ping(t0 + dur - 1.6, root * 4.24, .13); }
    if (s.type === 'rename') { ping(t0 + .2, root * 4, .12); chord(t0 + 2, [6, 8, 12], .14); boom(t0 + 2, .6); }
    if (s.type === 'bang') { riser(Math.max(t0, s.hit - 2.3), Math.min(2.25, s.hit - t0), .5); braam(s.hit, root * .794, 4, .28); boom(s.hit, 1.2); boom(s.hit + .12, .8); drone(s.hit + .2, 7, root * 1.19, .17); }
    if (s.type === 'galaxy') s.numbers?.forEach((_, i) => { boom(t0 + i * 2.15, .6); chord(t0 + i * 2.15, [9.5, 12, 14.25], .07); });
    // Jokes play almost dry: the score stepping back is what makes them land.
    if (s.type === 'figure') { chord(t0 + 1.1, [[5.33, 8], [4.75, 7.12], [4, 6]][joke++ % 3], .13); if (s.punchline) ping(t0 + dur - 1.7, root * 4.24, .13); }
    if (s.type === 'title') { riser(t0, 1.5, .45); braam(s.hit, root, 4.4, .2); braam(s.hit, root * 2, 3.4, .08); boom(s.hit, 1.1); drone(s.hit, 6, root, .16); [8, 9.5, 12, 16, 19].forEach((m, i) => ping(s.hit + .05 + i * .13, root * m, .09, i / 2 - 1)); }
    if (s.type === 'stinger') { ping(t0 + 1.1, root * 8, .13); if (s.punchline) ping(t0 + dur - 2, root * 4, .14); } }
  const wav = (file, A, B) => { const n = A.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF'); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE((Math.tanh(A[i] * .8) * 32000) | 0, 44 + i * 4); b.writeInt16LE((Math.tanh(B[i] * .8) * 32000) | 0, 46 + i * 4); } writeFileSync(file, b); };
  wav(`${dir}/dry.wav`, L, R);
  const M = (SR * 2.6) | 0, a = new Float32Array(M), c = new Float32Array(M); let p = 0, q = 0; for (let i = 0; i < M; i++) { const e = Math.exp(-i / SR * 2.4) * .7; p += .35 * (rn() - p); q += .35 * (rn() - q); a[i] = p * e; c[i] = q * e; } wav(`${dir}/room.wav`, a, c);
  return `[0]asplit[d][s];[s][1]afir=dry=1:wet=1[w];[w]loudnorm=I=-26[wn];[d]loudnorm=I=-17[dn];[dn][wn]amix=2:normalize=0,alimiter=limit=0.9,atrim=0:${tl.dur},afade=t=out:st=${tl.dur - 1}:d=1`;
}
