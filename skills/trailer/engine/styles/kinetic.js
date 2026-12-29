// Flat color, giant type, one square per commit.
const INK = '#111', PAPER = '#f1efe9', BLUE = '#1f3cff', RED = '#ff4b1f', PAIRS = [[PAPER, INK, RED], [BLUE, PAPER, '#ffd400'], [RED, INK, PAPER], [INK, PAPER, RED]];
const BIGF = { font: BLACK, weight: 400, ls: -.035 };
function words(c, s, t, a, x, y, w, h, fill, max = 330) { // each word slides up behind its own line
  const { lines, size } = wrap(c, s, w, h, { ...BIGF, lh: .98, max }); let n = 0;
  lines.forEach((line, i) => { const base = y + size * (.8 + i * .98); let dx = 0; c.save(); c.beginPath(); c.rect(0, base - size * .92, W, size * 1.2); c.clip();
    for (const q of line.split(' ')) { const e = outExpo(seg(t, a + n * .07, a + n * .07 + .5)); text(c, q, base + (1 - e) * size * 1.1, { ...BIGF, x: x + dx, align: 'left', size, fill, max: 9999 }); c.font = `400 ${size}px ${BLACK}`; c.letterSpacing = `${-.035 * size}px`; dx += c.measureText(`${q} `).width; c.letterSpacing = '0px'; n++; }
    c.restore(); });
  return y + lines.length * size * .98;
}
function squares(c, n, total, x, y, w, h, fill, hot, mark) { const cols = Math.ceil(Math.sqrt(total * w / h)), p = Math.min(w / cols, h / Math.ceil(total / cols)), z = p > 5 ? p * .68 : p * .85; for (let i = 0; i < n; i++) { c.fillStyle = mark?.(i) ? hot : fill; c.fillRect(x + (i % cols) * p, y + Math.floor(i / cols) * p, z, z); } }
const HOT = STORM?.highlight === 'night' ? (i) => isNight(COMMITS[i]) : Array.isArray(STORM?.highlight) ? ((q) => (i) => q.has(i))(new Set(STORM.highlight.map(TL.idx))) : null;
function frame(c, t) {
  const d = cardAt(t), shift = d.type === 'galaxy' ? d.j : 0; let [bg, fg, hot] = PAIRS[(d.i + shift) % 4]; if (d.quiet || d.type === 'stinger') [bg, fg, hot] = PAIRS[3]; if (d.title) [bg, fg, hot] = PAIRS[2]; const k = t - d.a;
  c.save(); c.fillStyle = bg; c.fillRect(0, 0, W, H); shake(c, t, 1.4);
  const small = (s, y, a, o = {}) => text(c, s, y, { x: 84, align: 'left', size: 52, font: BLACK, weight: 400, ls: -.02, fill: fg, alpha: seg(t, a, a + .08), max: 1740, ...o });
  if (d.clock) { text(c, d.clock, 660, { ...BIGF, x: 70, align: 'left', size: 660, fill: fg, max: 1780 }); squares(c, d.n, Math.max(12, d.s.i1), 84, 800, 1750, 190, fg); }
  else if (d.big && ['storm', 'run'].includes(d.type)) { squares(c, d.n, N, 84, 84, 1752, 912, d.foot ? `${fg}40` : fg, hot, d.foot ? HOT : null); const size = 330; c.font = `400 ${size}px ${BLACK}`; c.fillStyle = bg; const w = Math.min(1700, c.measureText(d.big).width * .97 + 60); c.fillRect(0, 600, w + 60, 480); text(c, d.big, 855, { ...BIGF, x: 70, align: 'left', size, fill: fg, max: 1640 }); small(d.foot || 'commits', 985, 0, { fill: d.foot ? hot : fg, size: 64 }); }
  else if (d.big) { const e = outExpo(seg(k, 0, .5)); if (d.type === 'burst') squares(c, d.n, d.n, 1060, 90, 780, 560, hot); text(c, d.big, lerp(1500, 700, e), { ...BIGF, x: 60, align: 'left', size: 680, fill: fg, max: 1790 }); small(d.foot || d.unit, 860, d.a + .3, { size: 100 }); }
  else if (d.from) { words(c, d.to, t, d.a + 2, 70, 330, 1780, 520, fg); if (k < 2) { c.fillStyle = bg; c.fillRect(0, 300, W, 700); const y = words(c, d.from, t, d.a, 70, 330, 1780, 520, fg); c.fillStyle = hot; c.fillRect(70, (330 + y) / 2 - 22, 1780 * inOut(seg(k, 1.2, 1.8)), 44); } small(d.kick, 140, d.a + .2); }
  else if (d.boom !== undefined) { [RED, PAPER, BLUE, INK].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.arc(W / 2, H / 2, 1300 * outExpo(seg(d.boom, i * .16, i * .16 + .9)), 0, 7); c.fill(); }); squares(c, Math.round(N * outExpo(seg(d.boom, .55, 1.6))), N, 84, 84, 1752, 912, PAPER); }
  else if (d.figure) { sketch(c, scaled(strokesOf(d.figure), 900, 620, 1360, 450), inOut(seg(k, .1, 1.3)), d.figure.text ? 60 : 40, fg); words(c, d.main ?? '', t, d.a + .5, 84, 110, 800, 640, fg, 170); if (d.punch && t > d.punchAt) words(c, d.punch, t, d.punchAt, 84, 850, 1750, 160, hot, 130); }
  else if (d.title) { const e = outExpo(seg(t, d.hit - .05, d.hit + .5)); if (t < d.hit) squares(c, Math.ceil(N * seg(k, 0, 1.3)), N, 84, 84, 1752, 912, fg); else { const { lines, size } = wrap(c, d.title.toLowerCase().replace(/-/g, '- '), 1800, 640, { ...BIGF, lh: .85, max: 620 }); lines.forEach((q, i) => text(c, q.replace(/- /g, '-'), lerp(1500, 0, e) + 540 + size * (.34 + (i - (lines.length - 1) / 2) * .85), { ...BIGF, x: 56, align: 'left', size, fill: fg, max: 1810 })); } small(d.foot, 990, d.hit + 1, { size: 64 }); }
  else if (d.main) { small(d.kick, 140, d.a + .1); const y = words(c, d.main, t, d.a + .25, 70, 220, 1780, d.punch || d.foot ? 520 : 700, fg, d.type === 'stinger' ? 150 : 300); small(d.foot, y + 110, d.a + 2, { size: 80, fill: hot }); if (d.punch && t > d.punchAt) words(c, d.punch, t, d.punchAt, 70, Math.max(y + 50, 780), 1780, 220, hot, 170); if (d.charge > 0) { c.fillStyle = RED; c.beginPath(); c.arc(W / 2, H / 2, 40 * inOut(d.charge), 0, 7); c.fill(); } }
  c.restore(); if (t > TL.dur - .5) { c.fillStyle = `rgba(0,0,0,${seg(t, TL.dur - .5, TL.dur - .1)})`; c.fillRect(0, 0, W, H); }
}
