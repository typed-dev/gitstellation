#!/usr/bin/env node
// Usage: node check.mjs [dir]. Fails when a trailer says something git does not.
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { FIGURES } = require('../engine/figures.cjs');
const { buildTimeline } = require('../engine/timeline.cjs');

export const STYLES = require('../engine/styles.json');

const ACT = { first: 0, run: 1, silence: 1, burst: 1, quote: 1, storm: 2, rename: 2, bang: 3, galaxy: 4, figure: 5, title: 6, stinger: 7 };
const FIELDS = { first: ['commit', 'note'], run: ['count', 'until', 'line'], silence: ['line'], burst: ['count', 'until', 'line'], quote: ['commit', 'quote', 'punchline'], storm: ['line', 'highlight'], rename: ['kicker', 'from', 'to', 'commit'], bang: ['commit', 'quote'], galaxy: ['numbers'], figure: ['figure', 'text', 'strokes', 'commit', 'quote', 'line', 'punchline', 'highlight'], title: ['line'], stinger: ['commit', 'quote', 'punchline'] };
export const SECRET = /[\w.+-]+@[\w-]+\.\w{2,}|\b(gh[pousr]_|github_pat_|sk-|xox[abp]-|AKIA)[\w-]{8,}|\b(?=[a-z]*\d)(?=\d*[a-z])[a-f\d]{32,}\b/i;
// A commit message as a trailer may show it.
export const shown = (m) => (SECRET.test(m) ? '…' : m.replace(/ \(#\d+\)$/, ''));
const WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };

export function check(play, facts, commits, log) {
  const errors = [], err = (i, m) => errors.push(`scene ${i + 1} (${play.scenes[i]?.type}): ${m}`);
  const subject = new Map(log.trim().split('\n').map((l) => [l.split(' ')[0], l.replace(/^\S+ \S+ \S+ (\+\d+\/-\d+ )?/, '')]));
  const find = (h) => subject.get(h) ?? [...subject].find(([k]) => typeof h === 'string' && h.length >= 6 && (k.startsWith(h) || h.startsWith(k)))?.[1];
  const known = new Set(), parts = (d) => (d?.match(/\d+/g) ?? []).map(Number), dates = new Map(commits.map((c) => [c[0], c[1]]));
  JSON.stringify(facts, (k, v) => { if (typeof v === 'number') known.add(v); return v; });
  if (!Array.isArray(play.scenes) || !play.title) return ['screenplay needs a title and scenes'];
  if (play.style && !Object.hasOwn(STYLES, play.style)) errors.push(`unknown style "${play.style}", use one of ${Object.keys(STYLES).join(', ')}`);
  const types = play.scenes.map((s) => s.type);
  for (const t of ['first', 'bang', 'title']) if (types.filter((x) => x === t).length !== 1) errors.push(`exactly one "${t}" scene is required`);
  if (types.filter((x) => x === 'storm').length > 1) errors.push('only one "storm" scene is allowed');
  if (types[0] !== 'first') errors.push('the first scene must be "first"');
  let act = 0;
  play.scenes.forEach((s, i) => {
    if (!(s.type in ACT)) return err(i, `unknown type, use one of ${Object.keys(ACT).join(', ')}`);
    if (s.type !== 'quote' || act > 2) { if (ACT[s.type] < act) err(i, `out of order, it must come before "${play.scenes[i - 1].type}"`); act = Math.max(act, ACT[s.type]); }
    for (const k of Object.keys(s)) if (!['type', 'verified', ...FIELDS[s.type]].includes(k)) err(i, `unknown field "${k}"`);
    if (s.commit && find(s.commit) === undefined) err(i, `commit ${s.commit} does not exist`);
    if (s.until && find(s.until) === undefined) err(i, `commit ${s.until} does not exist`);
    if (s.quote) {
      if (!s.commit) err(i, 'a quote needs the "commit" it comes from');
      else if (!find(s.commit)?.toLowerCase().includes(s.quote.toLowerCase().replace(/[…]|\.\.\.$/g, '').trim())) err(i, `quote is not in the message of ${s.commit}: "${find(s.commit)}"`);
    }
    if (['quote', 'stinger'].includes(s.type) && !s.quote) err(i, 'needs a quote');
    if (s.type === 'rename' && !(s.from && s.to)) err(i, 'needs "from" and "to"');
    if (s.type === 'galaxy' && !s.numbers?.length) err(i, 'needs "numbers"');
    if (s.type === 'figure') {
      if ([s.figure, s.text, s.strokes].filter(Boolean).length !== 1) err(i, 'needs one of "figure", "text" or "strokes"');
      if (s.figure && !Object.hasOwn(FIGURES, s.figure)) err(i, `unknown figure, use one of ${Object.keys(FIGURES).join(', ')}`);
      if (s.text && s.text.length > 8) err(i, '"text" is limited to 8 characters');
    }
    if (Array.isArray(s.highlight)) s.highlight.forEach((h) => find(h) === undefined && err(i, `highlighted commit ${h} does not exist`));
    const said = [s.note, s.line, s.punchline, s.kicker, ...(s.numbers ?? []).flat()].filter(Boolean).map(String);
    for (const x of [...said, s.quote ?? '', s.from ?? '', s.to ?? '']) if (SECRET.test(x)) err(i, `looks like an email address or a secret: "${x}"`);
    // "verified" states how a number absent from facts.json was counted.
    if (!s.verified) for (const x of said) {
      const nums = [...(x.replace(/(\d)[,\u00a0 ](?=\d{3}\b)/g, '$1').match(/\d+/g) ?? []).map(Number), ...(x.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => Object.hasOwn(WORDS, w)).map((w) => WORDS[w])];
      const local = new Set([...parts(s.commit && [...dates].find(([k]) => k.startsWith(s.commit) || s.commit.startsWith(k))?.[1]), ...parts(facts.first.date), ...parts(facts.last.date), s.count]);
      for (const n of nums) if (!known.has(n) && !local.has(n) && !(s.quote ?? '').includes(String(n))) err(i, `${n} is not in facts.json. Count it in log.txt, then add "verified": "how you counted"`);
    }
  });
  if (!errors.length) {
    const tl = buildTimeline(play, commits);
    tl.scenes.forEach((s, i) => { if (['run', 'burst'].includes(s.type) && s.i1 <= s.i0) err(i, 'covers no commits: "until" is earlier than the previous scenes'); if (s.type === 'storm' && s.i1 <= s.i0) err(i, 'no commits left for the storm'); });
    if (!types.includes('storm') && tl.scenes.at(-1).i1 < commits.length) errors.push('a "storm" scene is required: some commits never appear');
    if (tl.dur > 90) errors.push(`the trailer runs ${Math.round(tl.dur)} s, keep it under 90`);
  }
  return errors;
}
export const load = (dir) => { const j = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8')); return [j('screenplay.json'), j('facts.json'), j('commits.json'), readFileSync(join(dir, 'log.txt'), 'utf8')]; };
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const args = load(resolve(process.argv[2] ?? '.trailer')), errors = check(...args);
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log(`Screenplay is true to git. ${buildTimeline(args[0], args[2]).dur.toFixed(1)} s.`);
}
