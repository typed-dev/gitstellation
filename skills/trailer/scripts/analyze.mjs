#!/usr/bin/env node
// Usage: node analyze.mjs [repo] [--out dir] [--branch name] [--title NAME] [--from commit] [--since date] [--until date]
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { basename, resolve, join } from 'node:path';
import { parseArgs } from 'node:util';
import { SECRET } from './check.mjs';

const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, branch: { type: 'string', default: 'HEAD' }, title: { type: 'string' }, from: { type: 'string' }, since: { type: 'string' }, until: { type: 'string' } } });
const git = (...a) => execFileSync('git', ['-C', resolve(positionals[0] ?? '.'), ...a], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
let root;
try { root = git('rev-parse', '--is-bare-repository') === 'true' ? resolve(git('rev-parse', '--absolute-git-dir')) : git('rev-parse', '--show-toplevel'); } catch { console.error('Not a git repository.'); process.exit(1); }
const out = resolve(opt.out ?? join(root, '.trailer'));
mkdirSync(out, { recursive: true });
if (!existsSync(join(out, '.gitignore'))) writeFileSync(join(out, '.gitignore'), '*\n');
if (git('rev-parse', '--is-shallow-repository') === 'true') console.error('Warning: shallow clone, the history is incomplete. Run `git fetch --unshallow` first.');

const range = [opt.branch, ...(opt.from ? ['--not', `${git('rev-parse', '--verify', `${opt.from}^{commit}`)}^@`, '--not'] : []), ...(opt.since ? [`--since=${opt.since}`] : []), ...(opt.until ? [`--until=${opt.until}`] : [])];
// Line stats need every blob: slow on huge histories, a network request each in partial clones.
const total = +git('rev-list', '--count', ...range, '--');
let partial = false; try { partial = !!git('config', '--get-regexp', String.raw`^remote\..*\.partialclonefilter$`); } catch { /* not a partial clone */ }
if (total > 20000) { console.error(`${total} commits are too many for one trailer. Pick a period with --since and --until.`); process.exit(1); }
if (!total) { console.error('No commits here yet.'); process.exit(1); }
const stats = total <= 12000 && !partial;
const raw = git('log', '--reverse', ...range, '--date=format:%Y-%m-%d %H:%M %u', '--format=%x1e%h%x1f%ad%x1f%at%x1f%p%x1f%s', ...(stats ? ['--shortstat'] : total <= 60000 ? ['--name-only', '--no-renames'] : []), '--');
const commits = raw.split('\x1e').slice(1).map((block) => {
  const [head, ...rest] = block.split('\n');
  const [hash, ad, at, parents, subject] = head.split('\x1f');
  const [day, time, dow] = ad.split(' ');
  const s = rest.join(' ');
  const n = (re) => +(s.match(re)?.[1] ?? 0);
  return { hash, day, time, dow: +dow, at: +at, merge: parents.includes(' '), subject, files: stats ? n(/(\d+) files? changed/) : rest.filter(Boolean).length, ins: n(/(\d+) insertion/), del: n(/(\d+) deletion/) };
}).sort((a, b) => a.at - b.at);
const start = opt.from && git('rev-parse', opt.from);
if (start) commits.splice(0, commits.findIndex((c) => start.startsWith(c.hash)));

const hour = (c) => +c.time.slice(0, 2);
const first = commits[0], last = commits.at(-1);
const tally = (key, list = commits) => [...list.reduce((m, c) => m.set(key(c), (m.get(key(c)) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
const brief = (c) => ({ hash: c.hash, date: `${c.day} ${c.time}`, subject: c.subject });
const own = commits.filter((c) => !c.merge);
const pick = (re, n = 12) => own.filter((c) => re.test(c.subject)).slice(-n).map(brief);
const gaps = commits.slice(1).map((c, i) => ({ hours: Math.floor((c.at - commits[i].at) / 3600), days: Math.floor((c.at - commits[i].at) / 86400), after: brief(commits[i]), before: brief(c) })).sort((a, b) => b.hours - a.hours);
const minutes = tally((c) => `${c.day} ${c.time}`).filter(([, n]) => n > 2);
const STOP = new Set('the and for with from that this into when your not are fix feat add chore docs test refactor update merge pull request branch remove use make bump its out one all after before'.split(' '));
const words = tally((w) => w, own.flatMap((c) => [...new Set(c.subject.toLowerCase().match(/\p{L}{4,}/gu) ?? [])].filter((w) => !STOP.has(w))));
const night = commits.filter((c) => hour(c) < 5);

const facts = {
  title: (opt.title ?? basename(root)).toUpperCase(),
  branch: opt.branch === 'HEAD' ? git('rev-parse', '--abbrev-ref', 'HEAD') : opt.branch,
  numbers: {
    commits: commits.length, authors: +git('shortlog', '-sn', ...range, '--').split('\n').length,
    files: git('ls-tree', '-r', '--name-only', opt.branch).split('\n').length,
    hours: Math.round((last.at - first.at) / 3600), days: Math.round((last.at - first.at) / 86400), activeDays: tally((c) => c.day).length,
    merges: commits.length - own.length, nightCommits: night.length, weekendCommits: commits.filter((c) => c.dow > 5).length, fridayEveningCommits: commits.filter((c) => c.dow === 5 && hour(c) >= 17).length,
    ...(stats && { linesAdded: commits.reduce((a, c) => a + c.ins, 0), linesDeleted: commits.reduce((a, c) => a + c.del, 0) }),
    fixes: own.filter((c) => /\bfix/i.test(c.subject)).length, reverts: own.filter((c) => /^revert/i.test(c.subject)).length,
  },
  first: { ...brief(first), files: first.files, linesAdded: first.ins }, last: brief(last),
  busiestDays: tally((c) => c.day).slice(0, 3), busiestMonths: tally((c) => c.day.slice(0, 7)).slice(0, 3), busiestHours: tally(hour).slice(0, 3),
  longestSilences: gaps.slice(0, 4),
  sameMinuteBursts: minutes.slice(0, 3).map(([when, count]) => ({ when, count })),
  repeatedMessages: tally((c) => c.subject, own).filter(([, n]) => n > 1).slice(0, 10),
  recurringWords: words.slice(0, 25),
  ...(stats && { biggestCommits: [...own].sort((a, b) => b.ins + b.del - a.ins - a.del).slice(0, 5).map((c) => ({ ...brief(c), files: c.files, ins: c.ins, del: c.del })) }),
  candidates: {
    renames: pick(/\brename|\brebrand/i), reverts: pick(/^revert|roll ?back|undo/i),
    drama: pick(/finally|hopefully|actually|again|really|oops|please|wtf|hack|temporary|for now|last (time|try)|this time|damn|broke|broken|hotfix|urgent|never|forever|why/i, 25),
    terse: own.filter((c) => c.subject.length < 9).slice(-12).map(brief), shouting: own.filter((c) => c.subject.length > 5 && c.subject === c.subject.toUpperCase() && /[A-Z]{4}/.test(c.subject)).slice(-8).map(brief),
    drawable: pick(/\b(rocket|bugs?|lock|phone|mobile|coffee|ghost|database|cloud|keys?|heart|star|crown|fire|bomb|404|500|robot|ship|launch)\b/i, 20),
    holidays: own.filter((c) => /-(12-(24|25|31)|01-01)$/.test(c.day)).slice(-8).map(brief),
    lateNight: night.filter((c) => !c.merge).slice(-15).map(brief),
  },
};

// Subjects stay out of the render data: only quoted lines ever reach the page.
writeFileSync(join(out, 'commits.json'), JSON.stringify(commits.map((c) => [c.hash, `${c.day} ${c.time}`, c.at, c.files, c.ins])));
writeFileSync(join(out, 'log.txt'), commits.map((c) => `${c.hash} ${c.day} ${c.time}${stats ? ` +${c.ins}/-${c.del}` : ''} ${c.subject}`).join('\n') + '\n');
writeFileSync(join(out, 'facts.json'), JSON.stringify(facts, null, 1));

// A plain but valid cut, so there is always something to render and improve.
const N = commits.length, plural = (n, w) => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`;
const gap = gaps[0], gapAt = commits.findIndex((c) => c.hash === gap?.before.hash), useGap = gap?.hours >= 12 && gapAt > 2 && gapAt < N - 2;
const span = facts.numbers.days > 3 ? [facts.numbers.days, 'days'] : [facts.numbers.hours, 'hours'];
const closing = commits.findLast((c) => c.subject.trim() && !SECRET.test(c.subject));
const scenes = [{ type: 'first', commit: first.hash }];
if (N > 6) scenes.push({ type: 'run', count: useGap ? Math.min(12, gapAt - 1) : Math.min(12, N - 3) });
if (useGap) { if (gapAt > 13) scenes.push({ type: 'run', until: gap.after.hash }); scenes.push({ type: 'silence', line: gap.days > 2 ? `Then, ${gap.days} days of darkness.` : `Then, ${gap.hours} hours of darkness.` }); }
if (N > 1) scenes.push({ type: 'storm', ...(night.length > 2 && { line: `${plural(night.length, 'commit')} after midnight.`, highlight: 'night' }) }, { type: 'bang' });
else scenes.push({ type: 'bang' });
scenes.push(
  { type: 'galaxy', numbers: [[N.toLocaleString('en-US'), N === 1 ? 'commit' : 'commits'], [span[0].toLocaleString('en-US'), span[1]]].filter(([n]) => n !== '0') },
  { type: 'title', line: 'Based on a true git log.' }, ...(closing ? [{ type: 'stinger', commit: closing.hash, quote: closing.subject.slice(0, 90), punchline: 'To be continued.' }] : []));
const sp = join(out, 'screenplay.json');
if (!existsSync(sp)) writeFileSync(sp, JSON.stringify({ title: facts.title, scenes }, null, 2) + '\n');
console.log(`${N} commits analyzed.\nfacts:      ${join(out, 'facts.json')}\nlog:        ${join(out, 'log.txt')}\nscreenplay: ${sp}`);
