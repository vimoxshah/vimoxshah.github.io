// _browser.mjs — find Playwright and a Chrome on this machine, no hard-coded paths.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
export function playwright() {
  const tried = [];
  const attempt = (label, fn) => { try { return fn(); } catch { tried.push(label); return null; } };
  let pw = null;
  if (process.env.GENEA_PLAYWRIGHT_MODULES) pw = attempt('GENEA_PLAYWRIGHT_MODULES', () => require(require.resolve('playwright', { paths: [process.env.GENEA_PLAYWRIGHT_MODULES] })));
  if (!pw) pw = attempt("require('playwright')", () => require('playwright'));
  if (!pw) pw = attempt('npm root -g', () => { const g = execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); return require(require.resolve('playwright', { paths: [g] })); });
  if (!pw) throw new Error('Playwright not found. Tried: ' + tried.join(' · ') + '\nFix: npm i -g playwright, or export GENEA_PLAYWRIGHT_MODULES=/path/to/node_modules');
  return pw;
}
export async function launch(opts = {}) {
  const { chromium } = playwright();
  const tries = [];
  if (process.env.GENEA_BROWSER) tries.push({ executablePath: process.env.GENEA_BROWSER });
  tries.push({ channel: 'chrome' }, { channel: 'msedge' }, {});
  let last;
  for (const t of tries) { try { return await chromium.launch({ headless: true, ...t, ...opts }); } catch (e) { last = e; } }
  throw last;
}
