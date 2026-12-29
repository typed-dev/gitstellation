#!/usr/bin/env node
// Usage: node render.mjs [dir] [--style name] [--styles | --sheet | --draft | --still 12.5 | --gif 20:6] [--out file]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { check, load, SECRET, STYLES } from './check.mjs';
import { writeScore } from './score.mjs';
import { openTabs } from './chrome.mjs';

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: { style: { type: 'string' }, styles: { type: 'boolean' }, sheet: { type: 'boolean' }, draft: { type: 'boolean' }, still: { type: 'string' }, gif: { type: 'string' }, out: { type: 'string' } } });
const fail = (m) => { console.error(m); process.exit(1); };
if (+process.versions.node.split('.')[0] < 22) fail('Node.js 22 or newer is required.');
if (spawnSync('ffmpeg', ['-version']).error) fail('ffmpeg is required: brew install ffmpeg, apt install ffmpeg or winget install ffmpeg.');
const engine = join(dirname(fileURLToPath(import.meta.url)), '../engine'), { buildTimeline } = createRequire(import.meta.url)('../engine/timeline.cjs');
const dir = resolve(positionals[0] ?? '.trailer');
let data; try { data = load(dir); } catch (e) { fail(`Run analyze.mjs first: ${e.message}`); }
const [play, facts, commits, log] = data, errors = check(...data);
if (errors.length) fail(errors.join('\n'));

const tl = buildTimeline(play, commits), slug = play.title.toLowerCase().replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '') || 'repo';
const style = o.style ?? play.style ?? 'constellation'; if (!STYLES[style]) fail(`Unknown style "${style}". Use one of ${Object.keys(STYLES).join(', ')}.`);
const FONTS = { archivo: ['Archivo', 500, 'archivo-500'], black: ['Archivo Black', 400, 'archivo-black'], mono: ['JetBrains Mono', 400, 'jetbrains-mono'], 'mono-700': ['JetBrains Mono', 700, 'jetbrains-mono-700'], cinzel: ['Cinzel', 700, 'cinzel-700'], 'cinzel-900': ['Cinzel', 900, 'cinzel-900'], bowlby: ['Bowlby One', 400, 'bowlby-one'], fell: ['IM Fell English', 400, 'im-fell-english'], limelight: ['Limelight', 400, 'limelight'] };
const tmp = mkdtempSync(join(tmpdir(), 'trailer-out-')), read = (f) => readFileSync(join(engine, f), 'utf8'), js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const tidy = (s) => s.replace(/ \(#\d+\)$/, ''), opening = tidy(facts.first.subject), subject = opening.length > 90 ? `${opening.slice(0, 88)}…` : opening;
// Only styles that show the log get the messages, and never a line that looks like an email or a token.
const messages = () => log.trim().split('\n').map((l) => l.replace(/^\S+ \S+ \S+ (\+\d+\/-\d+ )?/, '')).map((m) => (SECRET.test(m) ? '…' : tidy(m)));
function page(id) {
  const { fonts, messages: say } = STYLES[id], css = fonts.map((f) => FONTS[f]).map(([n, w, f]) => `@font-face{font-family:"${n}";font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(join(engine, 'fonts', `${f}.woff2`)).toString('base64')})}`).join(''), file = join(tmp, `${id}.html`);
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${css}</style><script>window.onerror=(m)=>{window.failure=m};var module={};</script><script>const PLAY=${js({ ...play, firstSubject: subject })},COMMITS=${js(commits)},SUBJECTS=${js(say ? messages() : [])};</script>${['figures.cjs', 'timeline.cjs', 'common.js', `styles/${id}.js`].map((f) => `<script>${read(f)}</script>`).join('')}`);
  return pathToFileURL(file).href;
}
const ff = (args, input = 'ignore') => { const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: [input, 'inherit', 'inherit'] }); return [p, new Promise((r) => p.on('close', r))]; };

// A row of three real moments per style, to choose from.
async function styleSheet() {
  const ids = Object.keys(STYLES), at = (type, f) => tl.scenes.filter((s) => s.type === type).slice(0, 1).map(f), third = at('figure', (s) => (s.punchline ? s.t1 - .5 : s.t1 - .8));
  const moments = [...(at('burst', (s) => s.t0 + 1.4).length && !facts.numbers.nightCommits ? at('burst', (s) => s.t0 + 1.4) : tl.scenes.some((s) => s.type === 'storm') ? at('storm', (s) => s.t1 - .6) : at('first', (s) => s.t1 - .8)), ...(third.length ? third : at('galaxy', (s) => s.t0 + 1.2)), ...at('title', (s) => s.t1 - .8)], dirOut = join(dir, 'styles'); mkdirSync(dirOut, { recursive: true });
  const b = await openTabs(ids.map(page));
  try {
    await Promise.all(ids.map(async (id, i) => { const [enc, done] = ff(['-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=640:-1,tile=3x1:padding=6', '-frames:v', '1', join(dirOut, `${id}.jpg`)], 'pipe'); for (const [j, t] of moments.entries()) enc.stdin.write(Buffer.from(await b.tabs[i](`shot(${t},.5,${js(j ? '' : `${'ABCDEF'[i]}  ${STYLES[id].name}`)})`), 'base64')); enc.stdin.end(); if (await done) throw new Error('ffmpeg could not write the preview.'); }));
    const all = resolve(o.out ?? join(dir, 'styles.jpg')); if (await ff([...ids.flatMap((id) => ['-i', join(dirOut, `${id}.jpg`)]), '-filter_complex', `vstack=${ids.length}`, '-frames:v', '1', all])[1]) throw new Error('ffmpeg could not write the preview.');
    console.log(`${all}\n${ids.map((id, i) => `${'ABCDEF'[i]}. ${id}: ${STYLES[id].about}`).join('\n')}`);
  } finally { await b.close(); }
}
if (o.styles) { try { await styleSheet(); } catch (e) { console.error(e.message); process.exitCode = 1; } rmSync(tmp, { recursive: true, force: true }); process.exit(); }

const [from, length] = o.gif ? o.gif.split(':').map(Number) : [0, tl.dur], fps = o.gif ? 15 : o.draft ? 12 : 24, scale = o.gif || o.draft || o.sheet ? .5 : 1;
const peak = (s) => (s.hit && s.type === 'bang' ? s.hit + 1.3 : s.type === 'title' ? s.t1 - 1 : s.type === 'galaxy' || s.type === 'burst' ? s.t0 + 1.2 : s.t1 - .6);
const times = o.sheet ? tl.scenes.map(peak) : o.still ? [+o.still] : Array.from({ length: Math.round(length * fps) }, (_, i) => from + i / fps);
const single = o.sheet || o.still, out = resolve(o.out ?? join(dir, o.sheet ? 'sheet.jpg' : o.still ? 'still.png' : o.gif ? `${slug}.gif` : o.draft ? `${slug}-draft.mp4` : `${slug}-${style}.mp4`));
const encode = o.sheet ? ['-vf', `scale=640:-1,tile=3x${Math.ceil(times.length / 3)}`, '-frames:v', '1'] : o.still ? ['-frames:v', '1'] : o.gif ? ['-vf', 'scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle'] : ['-c:v', 'libx264', '-crf', o.draft ? '24' : '19', '-preset', o.draft ? 'veryfast' : 'medium', '-pix_fmt', 'yuv420p'];
const video = single || o.gif ? out : join(tmp, 'video.mp4');

let browser, code = 0;
try {
  const score = single || o.gif ? null : ff(['-i', join(tmp, 'dry.wav'), '-i', join(tmp, 'room.wav'), '-filter_complex', writeScore(tl, commits, tmp, STYLES[style].mix), '-ar', '48000', join(tmp, 'score.wav')])[1];
  browser = await openTabs(Array(Math.min(times.length, 5, Math.max(1, availableParallelism() - 2))).fill(page(style)));
  const [enc, done] = ff(['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', ...encode, video], 'pipe'); enc.stdin.on('error', () => {});
  const ready = new Map(); let next = 0, written = 0, shown = 0;
  await Promise.all(browser.tabs.map(async (tab) => { while (next < times.length) { const i = next++; ready.set(i, Buffer.from(await tab(`shot(${times[i]},${scale})`), 'base64'));
    while (ready.has(written)) { enc.stdin.write(ready.get(written)); ready.delete(written++); } const pct = Math.floor(written / times.length * 10); if (!single && pct > shown) { shown = pct; console.log(`${pct * 10}%`); } } }));
  enc.stdin.end(); if (await done) throw new Error('ffmpeg could not encode the video.');
  if (score) { if (await score) throw new Error('ffmpeg could not mix the score.'); if (await ff(['-i', video, '-i', join(tmp, 'score.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out])[1]) throw new Error('ffmpeg could not write the file.'); }
  console.log(out); if (o.sheet) console.log(tl.scenes.map((s, i) => `${i + 1}. ${s.type} ${s.t0.toFixed(1)}-${s.t1.toFixed(1)} s`).join('\n'));
} catch (e) { console.error(e.message); code = 1; } finally { await browser?.close(); rmSync(tmp, { recursive: true, force: true }); }
process.exit(code);
