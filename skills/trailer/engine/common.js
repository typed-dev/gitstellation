/* global frame, SUBJECTS, PLAY, COMMITS, FIGURES, drawable, wordStrokes, buildTimeline, isNight */
const W = 1920, H = 1080, N = COMMITS.length;
const BG = '#04060d', ICE = '#dfe8ff', MUTED = '#8b9bc4', FIRE = '#ffb070';
const SANS = '"Archivo", "Helvetica Neue", Arial, sans-serif', BLACK = '"Archivo Black", "Arial Black", Arial, sans-serif';
const TL = buildTimeline(PLAY, COMMITS), SC = TL.scenes, IGN = TL.ignite, one = (k) => SC.find((s) => s.type === k);
const BANG = one('bang').hit, TITLE = one('title'), STING = one('stinger'), STORM = one('storm'), FIGS = SC.filter((s) => s.type === 'figure');
const HITS = [BANG, TITLE.hit, ...SC.filter((s) => s.type === 'burst').map((s) => s.t0)];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
const outExpo = (k) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k)), inOut = (k) => (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const fade = (t, a, b, i = .35, o = .3) => Math.min(seg(t, a, a + i), 1 - seg(t, b - o, b));
// Seeded so frames rendered in parallel tabs still match.
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Draws one line. x defaults to the center; long lines shrink to "max".
function text(c, s, y, { x = W / 2, align = 'center', size = 54, font = SANS, weight = 500, fill = ICE, alpha = 1, max = 1640, glow = 0, glowColor = BG, ls = 0 } = {}) {
  if (alpha <= 0 || !s) return 0;
  c.save(); c.globalAlpha *= clamp(alpha); const set = () => { c.font = `${weight} ${size}px ${font}`; c.letterSpacing = `${ls * size}px`; }; set();
  let w = c.measureText(s).width - ls * size; if (w > max) { size *= max / w; set(); w = max; }
  if (glow) { c.shadowBlur = glow; c.shadowColor = glowColor; }
  c.fillStyle = typeof fill === 'function' ? fill(c, y - size * .75, y) : fill; c.fillText(s, align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, y); c.restore(); return w;
}
// Wraps words into the biggest size that fits the box.
function wrap(c, s, w, h, { font = SANS, weight = 500, max = 400, lh = 1, ls = 0 } = {}) {
  const words = String(s).split(/\s+/); let size = max;
  for (; size > 20; size *= .94) { c.font = `${weight} ${size}px ${font}`; c.letterSpacing = `${ls * size}px`; const lines = ['']; let ok = true;
    for (const q of words) { const j = lines.at(-1) ? `${lines.at(-1)} ${q}` : q; if (c.measureText(j).width <= w) lines[lines.length - 1] = j; else { if (c.measureText(q).width > w) ok = false; lines.push(q); } }
    if (ok && lines.length * size * lh <= h) { c.letterSpacing = '0px'; return { lines: lines.filter(Boolean), size }; } }
  c.letterSpacing = '0px'; return { lines: [s], size };
}
const NOISE = [0, 1, 2, 3].map((k) => { const g = mk(256, 256), x = g.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = rnd(i + k * 70000) * 255; d.data.set([v, v, v, 255], i * 4); } x.putImageData(d, 0, 0); return g; });
const when = (c) => { const [d, h] = c[1].split(' '); return `${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}, ${h}`; };
const quoted = (s) => (s ? `“${s}”` : '');

function grain(c, t, a) { const f = Math.floor(t * 24); c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'overlay'; c.translate(-rnd(f) * 256, -rnd(f + 9) * 256); c.fillStyle = c.createPattern(NOISE[f % 4], 'repeat'); c.fillRect(0, 0, W + 256, H + 256); c.restore(); }
function vignette(c, a) { const g = c.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, W * .6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function shake(c, t, power = 1) { const f = Math.floor(t * 24); let k = 0; for (const h of HITS) if (t >= h) k = Math.max(k, 1 - seg(t, h, h + .5)); c.translate((rnd(f) - .5) * 24 * k * k * power, (rnd(f + 5) - .5) * 18 * k * k * power); }
const lit = (t) => { let a = 0, b = N; while (a < b) { const m = (a + b) >> 1; if (IGN[m] <= t) a = m + 1; else b = m; } return a; };
const count = (n) => n.toLocaleString('en-US');

const len = (p) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
function anchors(ps, M) {
  const ls = ps.map(len), tot = ls.reduce((a, b) => a + b, 0), pts = [], ed = [];
  ps.forEach((p, j) => { const n = Math.max(2, Math.round(ls[j] / tot * M));
    for (let i = 0; i < n; i++) { let d = ls[j] * i / (n - 1), k = 0, h; while (k < p.length - 2 && d > (h = Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]))) { d -= h; k++; }
      h = Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]) || 1; const q = Math.min(1, d / h); if (i) ed.push([pts.length - 1, pts.length]); pts.push([lerp(p[k][0], p[k + 1][0], q), lerp(p[k][1], p[k + 1][1], q)]); } });
  return { pts, ed };
}
const strokesOf = (s) => s.strokes ?? (s.text ? wordStrokes(s.text) : FIGURES[s.figure]);
function scaled(ps, bw, bh, cx, cy) { const a = ps.flat(), X = a.map((q) => q[0]), Y = a.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = Math.min(bw / (x1 - x0 || 1), bh / (y1 - y0 || 1)); return ps.map((p) => p.map(([x, y]) => [cx + (x - (x0 + x1) / 2) * k, cy + (y - (y0 + y1) / 2) * k])); }
// Draws polylines as if by hand: k runs from 0 to 1 over the whole figure.
function sketch(c, ps, k, width, color) { const tot = ps.reduce((a, p) => a + len(p), 0); let left = tot * k; c.save(); c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
  for (const p of ps) { if (left <= 0) break; c.beginPath(); c.moveTo(...p[0]); for (let i = 1; i < p.length && left > 0; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1e-6, q = Math.min(1, left / d); c.lineTo(lerp(p[i - 1][0], p[i][0], q), lerp(p[i - 1][1], p[i][1], q)); left -= d; } c.stroke(); } c.restore(); }

// The current title card, so that typographic styles only decide how it looks.
function cardAt(t) {
  const s = SC.find((q) => t >= q.t0 && t < q.t1) ?? (t < SC[0].t0 ? SC[0] : SC.at(-1)), i = SC.indexOf(s), card = (a, b, o) => ({ s, i, type: s.type, a, b, ...o }), { t0, t1 } = s, date = s.commit ? when(COMMITS[TL.idx(s.commit)]) : '';
  switch (s.type) {
    case 'first': return card(t0, t1, { kick: when(COMMITS[0]), main: quoted(PLAY.firstSubject), foot: s.note });
    case 'run': if (s.line && t >= s.lineAt - .1) return card(s.lineAt - .1, t1, { main: s.line }); { const n = Math.max(1, lit(t)); return card(t0, s.line ? s.lineAt - .1 : t1, s.labels ? { clock: COMMITS[n - 1][1].slice(11), n } : { big: count(n), unit: 'commits', n }); }
    case 'silence': return card(t0, t1, { main: s.line, quiet: true });
    case 'burst': return card(t0, t1, { big: count(s.i1 - s.i0), unit: 'commits at once', foot: s.line, n: s.i1 - s.i0 });
    case 'storm': return card(t0, t1, { big: count(Math.max(1, lit(t))), unit: 'commits', foot: t >= s.lineAt ? s.line : '', n: lit(t), footAt: s.lineAt });
    case 'rename': return card(t0, t1, { kick: s.kicker, from: s.from, to: s.to });
    case 'bang': return t < s.hit ? card(t0, s.hit, { kick: s.quote && date, main: quoted(s.quote), charge: seg(t, s.hit - 1.1, s.hit) }) : card(s.hit, t1, { boom: t - s.hit });
    case 'galaxy': { const n = s.numbers ?? [], j = clamp(Math.floor((t - t0) / 2.15), 0, n.length - 1), a = t0 + j * 2.15; return card(a, j === n.length - 1 ? t1 : a + 2.15, { big: String(n[j]?.[0] ?? ''), unit: n[j]?.[1], j }); }
    case 'figure': return card(t0, t1, { figure: s, main: s.quote ? quoted(s.quote) : s.line, punch: s.punchline, punchAt: t1 - 1.7 });
    case 'title': return card(t0, t1, { title: PLAY.title, foot: s.line, hit: s.hit });
    case 'quote': return card(t0, t1, { kick: date, main: quoted(s.quote), punch: s.punchline, punchAt: t1 - 1.6 });
    default: return card(t0, t1, { main: quoted(s.quote), punch: s.punchline, punchAt: t1 - 2 });
  }
}

const canvas = mk(W, H);
window.ready = Promise.all([...document.fonts].map((f) => f.load())).then(() => true);
window.shot = (t, scale = 1, badge = '') => { canvas.width = W * scale; canvas.height = H * scale; const c = canvas.getContext('2d', { willReadFrequently: true }); c.scale(scale, scale); frame(c, t);
  if (badge) { c.setTransform(scale, 0, 0, scale, 0, 0); c.font = `400 56px ${BLACK}`; c.fillStyle = '#000'; c.fillRect(0, 0, c.measureText(badge).width + 72, 104); c.fillStyle = '#fff'; c.fillText(badge, 36, 72); }
  return canvas.toDataURL('image/jpeg', .93).slice(23); };
