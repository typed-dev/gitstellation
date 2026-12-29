// Every star is a commit. In histories above 250 commits, height is the time of day: up is midnight.
// The sky map: time runs left to right, silences stay wide and empty.
const owner = new Array(N); SC.forEach((s) => { for (let i = s.i0; i < s.i1; i++) owner[i] = s; });
const SILENT = new Set(SC.filter((s) => s.type === 'silence').map((s) => s.i0));
// Big scenes follow the calendar half way, so quiet months read as gaps without eating the frame.
const share = (i, s) => { const n = s.i1 - s.i0, a = COMMITS[Math.max(0, s.i0 - 1)][2], b = COMMITS[s.i1 - 1][2]; return .5 / n + (b > a ? .5 * (COMMITS[i][2] - COMMITS[i - 1][2]) / (b - a) : .5 / n); };
const sky = []; { let x = 0;
  for (let i = 0; i < N; i++) { const s = owner[i], n = s.i1 - s.i0, small = s.type === 'run' && s.labels, burst = s.type === 'burst';
    if (i) x += small ? 45 : burst ? Math.min(60, 900 / n) : (s.type === 'storm' ? 3400 : 2000) * share(i, s); if (SILENT.has(i)) x += 2800;
    const cloud = N > 250 && !small && !burst, [h, m] = COMMITS[i][1].slice(11).split(':'), y = cloud ? ((+h * 60 + +m) / 1440 - .5) * 1250 + (rnd(i * 3 + 2) - .5) * 26 : (rnd(i * 3 + 2) - .5) * (small ? 330 : burst ? 420 : 760);
    sky.push(i ? [x + (rnd(i + 1) - .5) * (small ? 210 : burst ? 480 : 420), y] : [0, 0]); } }
function fit(a, b) { const p = sky.slice(a, b), X = p.map((q) => q[0]), Y = p.map((q) => q[1]), m = (f, v) => v.reduce((q, z) => f(q, z)), x0 = m(Math.min, X), x1 = m(Math.max, X), y0 = m(Math.min, Y), y1 = m(Math.max, Y);
  return [(x0 + x1) / 2, (y0 + y1) / 2, Math.min(2.5, 1560 / (x1 - x0 || 1), 640 / (y1 - y0 || 1))]; }
const KEY = [[0, 0, 0, 1.6]]; { let cur = [0, 0, 1.6]; const go = (a, b, v) => { KEY.push([a, ...cur], [b, ...v]); cur = v; };
  SC.forEach((s, i) => {
    if (s.type === 'run') go(s.t0, s.t0 + (s.labels ? 1.1 : 3), fit(Math.max(SILENT.has(s.i0) ? s.i0 : 0, s.i0 - (s.labels ? 1 : 0)), s.i1));
    if (s.type === 'burst') go(s.t0 - .01, s.t0, fit(s.i0, s.i1));
    if (s.type === 'silence') { const n = SC.slice(i + 1).find((q) => q.i1 > q.i0), v = n.type === 'burst' ? fit(n.i0, n.i1) : [sky[n.i0][0], sky[n.i0][1], 1.5]; go(s.t0, s.t1, v); }
    if (s.type === 'storm') go(s.t0, s.t0 + 3.4, fit(Math.max(0, ...[...SILENT].filter((q) => q < N - 2)), N)); }); }
function cam(t) { let i = 0; while (i < KEY.length - 2 && t > KEY[i + 1][0]) i++; const a = KEY[i], b = KEY[i + 1] ?? a, k = inOut(seg(t, a[0], b[0] + 1e-6)); return [1, 2, 3].map((j) => lerp(a[j], b[j], k)); }

// Stars sit on evenly spaced anchors along the strokes, the surplus gathers around them.
const place = (ps, bw, bh, cy, M) => anchors(scaled(ps, bw, bh, W / 2, cy), M);
function mask(s) { const c = mk(W, H), x = c.getContext('2d'); text(x, s, 560, { size: 300, font: BLACK, weight: 400, fill: '#fff' }); const d = x.getImageData(0, 0, W, H).data, pts = []; for (let y = 5; y < H; y += 15) for (let z = 5; z < W; z += 15) if (d[(y * W + z) * 4 + 3] > 128) pts.push([z, y]); return { pts, ed: [], solid: s }; }
function titleShape(s) {
  if (!drawable(s)) return mask(s);
  const cut = s.length > 9 ? [...s.matchAll(/[ \-_/.]/g)].map((m) => m.index).sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0] : undefined, M = clamp(s.replace(/ /g, '').length * 16, 100, 240);
  if (!cut) return place(wordStrokes(s), 1640, 300, 480, M);
  const a = wordStrokes(s.slice(0, cut)), b = wordStrokes(s.slice(cut + (/[ -]/.test(s[cut]) ? 1 : 0))), w = (p) => Math.max(...p.flat().map((q) => q[0])), wa = w(a), wb = w(b), m = Math.max(wa, wb), sh = (p, dx, dy) => p.map((q) => q.map(([x, y]) => [x + dx, y + dy]));
  return place([...sh(a, (m - wa) / 2, 0), ...sh(b, (m - wb) / 2, 1.4)], 1500, 560, 470, M);
}
const shapes = new Map([[TITLE, titleShape(PLAY.title)], ...FIGS.map((s) => [s, place(strokesOf(s), 1100, 540, 430, clamp(N, 110, 170))])]);
const gcd = (a, b) => (b ? gcd(b, a % b) : a); let STEP = Math.max(1, Math.floor(N * .4137)); while (gcd(STEP, N) > 1) STEP++;
const PERM = Array.from({ length: N }, (_, i) => (i * STEP) % N);
function slot(sh, i) { const M = sh.pts.length, j = PERM[i]; if (N <= M) return [sh.pts[Math.floor((j + .5) * M / N)], 1]; if (j < M) return [sh.pts[j], 1];
  const p = sh.pts[j % M], a = rnd(i + 61) * 6.283, r = (sh.solid ? 7 : 26) * rnd(i + 62) ** 1.3; return [[p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r], .36 * Math.min(1, Math.sqrt(4 * M / N))]; }
const spiral = (i, t) => { const age = t - BANG, ex = outExpo(clamp(age / 2.6)), u = (i + .5) / N, a = (i % 3) * 2.094 + u ** .6 * 5.6 + (rnd(i + 9) - .5) * .6 + age * .2 * (1.6 - u), r = (u ** .7 + (rnd(i + 19) - .5) * .06) * 900 * ex * (1 + .014 * age); return [W / 2 + Math.cos(a) * r, 520 + Math.sin(a) * r * .46 + Math.cos(a) * r * .14]; };
const MOVES = [[BANG - 1.1, BANG - .1, () => [W / 2, 520]], [BANG, BANG + .001, spiral], ...[...FIGS, TITLE].map((s) => [s.t0, s.type === 'title' ? s.hit : s.t0 + 1.2, (i) => slot(shapes.get(s), i)[0]])];
function pos(i, t, v) { let p = [W / 2 + (sky[i][0] - v[0]) * v[2], 500 + (sky[i][1] - v[1]) * v[2]]; for (const [a, b, f] of MOVES) { if (t < a) break; const q = f(i, t), k = inOut(clamp((t - a) / (b - a) * 1.4 - rnd(i + 8) * .4)); p = [lerp(p[0], q[0], k), lerp(p[1], q[1], k)]; } return p; }

// One speck per changed file, thinned out only when the repository is too big to draw them all.
const FILES = COMMITS.reduce((a, c) => a + c[3], 0), THIN = Math.min(1, 3500 / (FILES || 1));
const DUST = COMMITS.flatMap((c, i) => Array.from({ length: Math.floor(c[3] * THIN + (THIN < 1 ? rnd(i + 41) : 0)) }, (_, k) => [i, k]));
const CROWD = clamp(Math.sqrt(114 / N), .24, 1.2);
function sprite(col) { const c = mk(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, '#fff'], [.07, '#fff'], [.16, `rgba(${col},.55)`], [.42, `rgba(${col},.12)`], [1, `rgba(${col},0)`]].forEach((s) => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; }
const ICE_S = sprite('120,165,255'), FIRE_S = sprite('255,140,70');
const SMALL = mk(384, 216);
const hits = (s) => (Array.isArray(s?.highlight) ? new Set(s.highlight.map(TL.idx)) : s?.highlight === 'night' ? new Set(COMMITS.flatMap((c, i) => (isNight(c) ? [i] : []))) : null);
SC.forEach((s) => { s.hot = hits(s); });
const NIGHT = COMMITS.map(isNight), LAST = STING ? TL.idx(STING.commit) : -1;
function captions(c, t) {
  const small = { size: 38, fill: MUTED }, hot = { fill: FIRE }, show = (s, y, a, b, o) => { if (t > a && t < b) text(c, s, y, { ...o, alpha: fade(t, a, b) }); };
  for (const s of SC) { if (t < s.t0 - .5 || t > s.t1 + .1) continue; const { t0, t1 } = s;
    if (s.type === 'first') { show(when(COMMITS[0]), 780, t0 + .6, t1 - .1, small); show(quoted(PLAY.firstSubject), 860, t0 + 1.1, t1 - .1); show(s.note, 240, t0 + 2.2, t1 - .1, small); }
    if (s.type === 'run') { if (s.labels && t < s.lineAt - .05) { let i = -1; for (let j = s.i0; j < s.i1; j++) if (t >= IGN[j]) i = j; if (i >= 0) text(c, COMMITS[i][1].slice(11), 920, { size: 44, fill: NIGHT[i] ? FIRE : MUTED }); } show(s.line, 930, s.lineAt, t1); }
    if (s.type === 'silence') show(s.line, 540, t0 + .6, t1 - .3);
    if (s.type === 'burst') show(s.line, 930, t0 + .6, t1);
    if (s.type === 'storm') show(s.line, 930, s.lineAt, t1, hot);
    if (s.type === 'quote') { show(when(COMMITS[TL.idx(s.commit)]), 440, t0 + .1, t1, small); show(quoted(s.quote), 540, t0 + .2, t1, { size: 60 }); show(s.punchline, 640, t1 - 1.6, t1, hot); }
    if (s.type === 'rename' && t > t0 && t < t1) { const a = fade(t, t0 + .2, t1 - .1), k = inOut(seg(t, t0 + 1.5, t0 + 2)), m = inOut(seg(t, t0 + 2, t0 + 2.6)); text(c, s.kicker, 330, { ...small, alpha: a });
      const w = text(c, s.from, 560, { size: 190, font: BLACK, weight: 400, fill: '#6f7da3', alpha: a * (1 - m) }); c.save(); c.globalAlpha = a * (1 - m); c.fillStyle = FIRE; c.fillRect(W / 2 - w / 2 - 20, 488, (w + 40) * k, 12); c.restore(); text(c, s.to, 560, { size: 190, font: BLACK, weight: 400, glow: 70 * m, glowColor: 'rgba(120,165,255,.8)', alpha: a * m }); }
    if (s.type === 'bang' && s.quote) { show(when(COMMITS[TL.idx(s.commit)]), 850, t0 + .1, t0 + s.quoteDur + .5, small); show(quoted(s.quote), 940, t0 + .2, t0 + s.quoteDur + .4, { size: 60 }); }
    if (s.type === 'galaxy') (s.numbers ?? []).forEach(([v, u], i) => { const a = t0 + i * 2.15, b = a + 2; if (t < a || t > b) return; const al = fade(t, a, b, .12, .25), z = lerp(1.2, 1, outExpo(seg(t, a, a + .6))) * (1 + .02 * (t - a)); c.save(); c.translate(W / 2, 610); c.scale(z, z); c.translate(-W / 2, 0); text(c, String(v), 0, { size: 420, font: BLACK, weight: 400, glow: 110, alpha: al, max: 1500 }); c.restore(); text(c, u, 760, { size: 60, glow: 30, alpha: al }); });
    if (s.type === 'figure') { show(s.quote ? quoted(s.quote) : s.line, 850, t0 + 1.2, t1 - .1); show(s.punchline, 930, t1 - 1.7, t1 - .1, hot); }
    if (s.type === 'title') show(s.line, 900, s.hit + 1.1, t1);
    if (s.type === 'stinger') { show(quoted(s.quote), 640, t0 + 1.1, t1 - .1, { size: 50 }); show(s.punchline, 740, t1 - 2, t1 - .1, hot); } }
}
// With few stars the lines have to carry the drawing.
function edges(c, sh, a) { c.save(); c.strokeStyle = '#9dbcff'; c.lineWidth = lerp(5, 2.4, seg(N, 10, 90)); c.lineCap = 'round'; sh.ed.forEach(([u, v], i) => { const q = clamp(a * 1.6 - rnd(i + 4) * .6); if (q <= 0) return; const p = sh.pts[u], w = sh.pts[v]; c.globalAlpha = lerp(.95, .55, seg(N, 10, 90)) * q; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(lerp(p[0], w[0], q), lerp(p[1], w[1], q)); c.stroke(); }); c.restore(); }

function frame(c, t) {
  const f = Math.floor(t * 24), v = cam(t), chart = t < BANG - 1.1, shaped = t > (FIGS[0] ?? TITLE).t0, fig = FIGS.find((s) => t > s.t0 && t < s.t1), named = t > TITLE.t0, now = SC.find((s) => t >= s.t0 && t < s.t1), end = STING ? 1 - seg(t, STING.t0, STING.t0 + 1) : 1 - seg(t, TITLE.t1 - .4, TITLE.t1);
  c.save(); c.fillStyle = BG; c.fillRect(0, 0, W, H);
  shake(c, t);
  c.globalCompositeOperation = 'lighter';
  [[.24, .34, '40,70,190', .17], [.74, .62, '90,50,170', .13], [.55, .2, '20,110,150', .1], [.4, .85, '160,70,50', .06]].forEach(([x, y, k, b], i) => { const X = W * x + Math.sin(t * .11 + i * 2) * 160, Y = H * y + Math.cos(t * .09 + i) * 80, g = c.createRadialGradient(X, Y, 0, X, Y, 800); g.addColorStop(0, `rgba(${k},${b * seg(t, 1, 4) * (t < BANG ? .8 : 1.25) * (.2 + .8 * end)})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(0, 0, W, H); });
  const P = COMMITS.map((_, i) => (t < IGN[i] - .2 ? null : pos(i, t, v)));
  const dim = 1 - .8 * (now && ['rename', 'quote'].includes(now.type) ? fade(t, now.t0, now.t1, .5, .5) : 0), focus = STORM?.hot && t < STORM.t1 ? fade(t, STORM.lineAt - .1, STORM.t1, .3, .3) : 0;
  if (chart || t < BANG) { c.strokeStyle = '#8fb0ff'; c.lineWidth = 1.6; const la = 1 - seg(t, BANG - 2, BANG - 1.1); for (let i = 1; i < N && la; i++) { const q = seg(t, IGN[i] - .18, IGN[i]); if (q <= 0 || SILENT.has(i) || !P[i - 1]) continue; const u = P[i - 1], w = P[i]; if (w[0] < -900 || w[0] > W + 900) continue; c.globalAlpha = (owner[i].labels || owner[i].type === 'burst' ? .5 : .2 * CROWD) * dim * la; c.beginPath(); c.moveTo(u[0], u[1]); c.lineTo(lerp(u[0], w[0], q), lerp(u[1], w[1], q)); c.stroke(); } }
  const pull = t < BANG ? 1 - inOut(seg(t, BANG - 1.1, BANG - .1)) : outExpo(seg(t, BANG, BANG + 2)), tight = shaped ? lerp(1, .26, seg(t, (FIGS[0] ?? TITLE).t0, (FIGS[0] ?? TITLE).t0 + 1.2)) : 1;
  for (const [i, k] of DUST) { const age = t - IGN[i]; if (age < 0) continue; const h = i * 977 + k, g = outExpo(clamp(i ? age / 1.2 : (age - 2) / 1.8)); if (g <= 0) continue;
    const R = (14 + Math.sqrt(COMMITS[i][3] * THIN) * 13) * Math.sqrt(rnd(h)) * g * pull * tight * (t < BANG ? Math.min(1.5, .35 + v[2] * .55) : 1.5), a = rnd(h + 5) * 6.283 + t * (.12 + .25 * rnd(h + 7)), x = P[i][0] + Math.cos(a) * R, y = P[i][1] + Math.sin(a) * R * .72; if (x < 0 || x > W || y < 0 || y > H) continue;
    c.globalAlpha = (.2 + .5 * rnd(h + 3)) * dim * (shaped ? .4 : 1) * end; c.fillStyle = NIGHT[i] ? '#ffb380' : '#a9c4ff'; const s = 1.2 + rnd(h + 2) * 1.7; c.fillRect(x, y, s, s); }
  for (const s of [...FIGS, TITLE]) if (t > s.t0 && t < s.t1 + 1) { const S = shapes.get(s), a = s === TITLE ? Math.min(seg(t, s.hit - .3, s.hit + .5), end) : Math.min(seg(t, s.t0 + 1, s.t0 + 1.7), 1 - seg(t, s.t1 - .3, s.t1)); if (a > 0) edges(c, S, a); if (S.solid && a > 0) text(c, S.solid, 560, { size: 300, font: BLACK, weight: 400, fill: 'rgba(110,150,255,.4)', alpha: a }); }
  const cur = named ? TITLE : fig, curShape = cur && shapes.get(cur), into = cur ? seg(t, cur.t0, cur.t0 + 1.2) : 0;
  for (let i = 0; i < N; i++) { const age = t - IGN[i]; if (age < 0) continue; const mark = fig?.hot?.has(i), fire = fig ? mark : focus && Array.isArray(STORM.highlight) ? STORM.hot.has(i) : NIGHT[i]; let s = (.32 + .17 * Math.log10((COMMITS[i][4] || COMMITS[i][3] * 20) + 1)) * (1 + Math.exp(-age * 4) * 1.8), al = .85 + .15 * Math.sin(t * 2.3 + i * 1.7); al *= dim;
    const free = chart ? clamp(.5 + v[2] * .38, .5, 1.2) * (owner[i].labels || owner[i].type === 'burst' || !i ? lerp(CROWD, 1, seg(v[2], .6, 1.4)) : CROWD) : .8 * CROWD, still = curShape ? slot(curShape, i)[1] * (named ? .85 : .62) : 0; s *= curShape ? lerp(free, still, into) : free;
    if (focus && !STORM.hot.has(i)) al *= 1 - .75 * focus; if (focus && Array.isArray(STORM.highlight) && STORM.hot.has(i)) s = lerp(s, .62, focus); if (mark) s = Math.max(s, .3) * (2.9 + .7 * Math.sin(t * 9)); if (N < 40) s = Math.max(s, lerp(.95, .4, N / 40)); if (i === 0 && t < SC[0].t1) s *= 1.7;
    let [x, y] = P[i]; if (STING && i === LAST) { const k = inOut(seg(t, STING.t0, STING.t0 + 1.2)); x = lerp(x, W / 2, k); y = lerp(y, 400, k); s = lerp(s, 1.5, k); al = lerp(al, 1, k) * (1 - seg(t, STING.t1 - .4, STING.t1)); } else al *= end;
    if (x < -200 || x > W + 200 || al <= 0) continue; c.globalAlpha = clamp(al); c.drawImage(fire ? FIRE_S : ICE_S, x - 64 * s, y - 64 * s, 128 * s, 128 * s);
    if (s > .75) { c.globalAlpha = clamp(al) * .5 * clamp(s - .6); c.fillStyle = fire ? '#ffc79c' : '#cfdfff'; const l = 90 * s; c.fillRect(x - l, y - .8, l * 2, 1.6); c.fillRect(x - .8, y - l, 1.6, l * 2); } }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; captions(c, t); c.restore();
  const b = SMALL.getContext('2d'); b.drawImage(c.canvas, 0, 0, 384, 216); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .28; c.drawImage(SMALL, 0, 0, W, H); c.restore();
  vignette(c, .5); grain(c, t, .08);
  const k = t >= BANG ? 1 - seg(t, BANG, BANG + 1.1) : 0, w = Math.max(k * k, t >= TITLE.hit ? (1 - seg(t, TITLE.hit, TITLE.hit + .3)) * .25 : 0); if (w) { c.fillStyle = `rgba(235,242,255,${w})`; c.fillRect(0, 0, W, H); }
}
