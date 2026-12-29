// Turns a screenplay into timed scenes and star ignitions. Shared by the page, the score and the checker.
const LABELS_MAX = 24;
const read = (s, base) => base + Math.min(3, (s ?? '').split(/\s+/).filter(Boolean).length * .2);
function buildTimeline(play, commits) {
  const N = commits.length, at = new Map(commits.map((c, i) => [c[0], i])), idx = (h) => at.get(h) ?? commits.findIndex((c) => c[0].startsWith(h) || h.startsWith(c[0]));
  let t = 1, p = 0; const ignite = new Array(N).fill(0), scenes = [];
  for (const s of play.scenes) {
    const o = { ...s, t0: t, i0: p };
    if (s.type === 'first') { ignite[0] = t; p = 1; o.dur = 4.2; }
    else if (s.type === 'run' || s.type === 'burst') {
      const to = Math.min(N, s.until ? idx(s.until) + 1 : p + (s.count ?? 12)), n = to - p;
      if (s.type === 'burst') { for (let i = p; i < to; i++) ignite[i] = t + (i - p) * Math.min(.02, .3 / n); o.dur = read(s.line, 2.2); }
      else { o.labels = n <= LABELS_MAX; const d = o.labels ? Math.max(1.6, n * .225) : 3; for (let i = p; i < to; i++) { const k = (i - p) / n; ignite[i] = t + .3 + d * (o.labels ? k : 1 - Math.pow(1 - k, 1.6)); } o.lineAt = t + d + .45; o.dur = d + (s.line ? read(s.line, 1.3) : .8); }
      p = to;
    } else if (s.type === 'silence') o.dur = 3.8;
    else if (s.type === 'storm') { const n = N - p; for (let i = p; i < N; i++) ignite[i] = t + 3.2 * (1 - Math.pow(1 - (i - p) / n, 1.8)); p = N; o.lineAt = t + 2.7; o.dur = s.line ? read(s.line, 3.8) : 3.8; }
    else if (s.type === 'quote') o.dur = read(s.quote, 2) + (s.punchline ? 1.4 : 0);
    else if (s.type === 'rename') o.dur = 4;
    else if (s.type === 'bang') { o.quoteDur = s.quote ? read(s.quote, 1.6) : .4; o.hit = t + o.quoteDur + 1.1; o.dur = o.quoteDur + 1.1 + 1.7; }
    else if (s.type === 'galaxy') o.dur = (s.numbers?.length ?? 0) * 2.15 + .2;
    else if (s.type === 'figure') o.dur = 1.3 + read(s.quote ?? s.line, 1.1) + (s.punchline ? 1.5 : 0);
    else if (s.type === 'title') { o.hit = t + 1.5; o.dur = 1.5 + read(s.line, 3.6); }
    else if (s.type === 'stinger') o.dur = 1.2 + read(s.quote, 1.3) + 1.9;
    o.i1 = p; o.t1 = t + o.dur; t = o.t1; scenes.push(o);
  }
  return { scenes, ignite, dur: Math.ceil((t + .5) * 24) / 24, idx };
}
const isNight = (c) => +c[1].slice(11, 13) < 5;
module.exports = { buildTimeline, isNight, LABELS_MAX };
