// Drives any installed Chromium over the DevTools protocol, so the skill needs no npm install.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir, platform } from 'node:os';
import { join, delimiter } from 'node:path';

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = platform() === 'darwin' ? join(homedir(), 'Library/Caches/ms-playwright') : platform() === 'win32' ? join(process.env.LOCALAPPDATA ?? '', 'ms-playwright') : join(homedir(), '.cache/ms-playwright');
  const cached = existsSync(cache) ? readdirSync(cache).filter((d) => d.startsWith('chromium')).sort().reverse().flatMap((d) => readdirSync(join(cache, d)).filter((s) => s.startsWith('chrom')).flatMap((s) => ['chrome-headless-shell', 'headless_shell', 'chrome', 'chrome.exe', 'chrome-headless-shell.exe', 'Chromium.app/Contents/MacOS/Chromium', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'].map((b) => join(cache, d, s, b)))) : [];
  const apps = platform() === 'darwin' ? ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser'].flatMap((a) => ['/Applications', join(homedir(), 'Applications')].map((d) => `${d}/${a}.app/Contents/MacOS/${a}`))
    : platform() === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap((d) => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map((p) => join(d, p)))
      : (process.env.PATH ?? '').split(delimiter).flatMap((d) => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].map((b) => join(d, b)));
  const hit = [...cached, ...apps].find(existsSync);
  if (!hit) throw new Error('No Chrome, Chromium or Edge found. Install one, or set CHROME_PATH.');
  return hit;
}

export async function openTabs(urls) {
  const profile = mkdtempSync(join(tmpdir(), 'trailer-'));
  const root = process.getuid?.() === 0 || process.env.CI;
  const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...(root ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((ok, no) => { let s = ''; const timer = setTimeout(() => no(new Error('The browser did not start in 20 s.')), 20000); proc.on('error', no); proc.on('exit', (c) => no(new Error(`The browser quit with code ${c}.\n${s.slice(-400)}`))); proc.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) { clearTimeout(timer); ok(m[0]); } }); });
  const ws = new WebSocket(endpoint), pending = new Map(); let id = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('Could not reach the browser.')); });
  ws.onmessage = ({ data }) => { const m = JSON.parse(data), p = pending.get(m.id); if (!p) return; pending.delete(m.id); if (m.error) p[1](new Error(m.error.message)); else p[0](m.result); };
  ws.onclose = () => { pending.forEach((p) => p[1](new Error('The browser closed.'))); pending.clear(); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pending.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const close = async () => { proc.removeAllListeners('exit'); const gone = new Promise((r) => proc.once('exit', r)); await send('Browser.close').catch(() => proc.kill()); await gone; rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); };
  const run = async (sessionId, expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  try {
    const tabs = await Promise.all(urls.map(async (url) => {
      const { targetId } = await send('Target.createTarget', { url }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      for (let i = 0; i < 400 && !(await run(sessionId, 'typeof ready==="object"||!!window.failure')); i++) await new Promise((r) => setTimeout(r, 50));
      if (await run(sessionId, 'typeof ready !== "object" || !!window.failure')) throw new Error(`The page failed to start: ${await run(sessionId, 'window.failure ?? "unknown error"')}`);
      await run(sessionId, 'ready'); return (expression) => run(sessionId, expression);
    }));
    return { tabs, close };
  } catch (e) { await close(); throw e; }
}
