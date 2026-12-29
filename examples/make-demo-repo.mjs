#!/usr/bin/env node
// Builds the fictional BREWBOT repository behind the README images: node examples/make-demo-repo.mjs <empty dir>
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
const dir = resolve(process.argv[2] ?? 'brewbot');
if (existsSync(dir) && readdirSync(dir).length) { console.error(`${dir} is not empty.`); process.exit(1); }
mkdirSync(dir, { recursive: true });
const env = { ...process.env, GIT_AUTHOR_NAME: 'Demo', GIT_AUTHOR_EMAIL: 'demo@example.com', GIT_COMMITTER_NAME: 'Demo', GIT_COMMITTER_EMAIL: 'demo@example.com', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (args, extra = {}) => execFileSync('git', ['-C', dir, ...args], { env: { ...env, ...extra }, stdio: 'pipe' });
git(['init', '-q', '-b', 'main']);
const STORY = [
  ['03-02 23:41', 'feat: teach the office coffee machine to code', 41], ['03-02 23:58', 'feat: make coffee', 9], ['03-03 00:20', 'fix: it made tea', 3], ['03-03 00:31', 'fix: it made soup', 4], ['03-03 00:52', 'fix: stop making soup', 2], ['03-03 01:15', 'feat: add a cup sensor', 7], ['03-03 01:16', 'fix: wait for the cup BEFORE pouring', 2], ['03-03 01:44', 'docs: how to clean the ceiling', 1], ['03-03 02:10', 'feat: order beans automatically', 12], ['03-03 02:48', 'fix: cancel 400 kg of beans', 2],
  ['03-09 09:00', 'feat: say good morning', 6], ['03-09 09:00', 'feat: learn everyone by name', 11], ['03-09 09:00', 'feat: remember who takes sugar', 8], ['03-09 09:00', 'feat: judge people who take sugar', 5], ['03-09 09:00', 'test: judge fairly', 4],
  ['03-09 22:14', 'feat: add a big red button', 6], ['03-09 22:15', 'fix: label the big red button', 1], ['03-10 03:07', 'fix: do not say good morning at 3 AM', 2], ['03-10 11:30', 'refactor: rename CoffeeThing to BrewBot', 23], ['03-10 14:02', 'revert: judge people who take sugar', 5], ['03-10 14:40', 'fix: remove the big red button', 6],
  ['03-11 16:20', 'feat: draw a coffee cup on the display', 7], ['03-11 23:55', 'fix: there is a real bug in the grinder', 3], ['03-12 00:12', 'fix: the bug has moved to the milk', 3], ['03-12 10:05', 'feat: launch the espresso rocket mode', 14], ['03-12 15:59', 'feat: descale at full pressure', 18], ['03-12 16:01', 'docs: how to clean the ceiling, second edition', 2], ['03-12 18:30', 'chore: tell facilities everything is fine', 1],
];
const VERB = ['feat: support', 'fix: calibrate', 'refactor: simplify', 'test: cover', 'perf: speed up', 'fix: descale', 'docs: explain'], NOUN = ['oat milk', 'the foam level', 'the grinder', 'decaf, reluctantly', 'the drip tray', 'espresso timing', 'the water tank', 'latte art', 'the steam wand', 'cup sizes'];
const all = [...STORY]; let seed = 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 68; i++) { const day = 9 + Math.floor(rnd() * 4), h = rnd() < .22 ? Math.floor(rnd() * 5) : 10 + Math.floor(rnd() * 13); if ((day === 9 && h < 10) || (day === 12 && h > 17)) { i--; continue; } all.push([`03-${String(day).padStart(2, '0')} ${String(h).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}`, `${VERB[Math.floor(rnd() * 7)]} ${NOUN[Math.floor(rnd() * 10)]}`, 1 + Math.floor(rnd() * 9)]); }
all.map((c, i) => [c, i]).sort((a, b) => a[0][0].localeCompare(b[0][0]) || a[1] - b[1]).forEach(([[when, msg, files]], n) => {
  for (let f = 0; f < files; f++) { const d = join(dir, 'src', `part-${(n * 7 + f) % 23}`); mkdirSync(d, { recursive: true }); writeFileSync(join(d, `file-${(n * 3 + f) % 40}.js`), Array.from({ length: 3 + ((n * 13 + f * 5) % 60) }, (_, l) => `// ${n}.${f}.${l}`).join('\n')); }
  git(['add', '-A']); const date = `2026-${when.replace(' ', 'T')}:00+00:00`; git(['commit', '-q', '--allow-empty', '--no-gpg-sign', '-m', msg], { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
});
console.log(dir);
