#!/usr/bin/env node
// qa.mjs — the gate. Read-only on the pages: it measures, it never edits.
//   node build/qa.mjs            all checks, screenshots to build/shots/
//   node build/qa.mjs --quick    1440 + 390 only
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { launch } from './_browser.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const OUT = join(HERE, 'shots'); mkdirSync(OUT, { recursive: true });
const QUICK = process.argv.includes('--quick');
const PAGES = ['archive.html', 'writing/knowledge-graph-that-checks-itself.html', '404.html'];
const VPS = QUICK ? [[1440, 900], [390, 844]] : [[1440, 900], [1280, 800], [1024, 768], [768, 1024], [390, 844], [360, 800]];
const MIME = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', woff2: 'font/woff2', ico: 'image/x-icon', xml: 'application/xml', txt: 'text/plain' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'archive.html';
  let file = join(ROOT, p), status = 200;
  if (!existsSync(file)) { file = join(ROOT, '404.html'); status = 404; }
  res.writeHead(status, { 'content-type': MIME[file.split('.').pop()] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/';
const url = f => BASE + f;
let fails = [], okc = 0;
const ok = (name, cond, detail) => { if (cond) { okc++; console.log('  ✓ ' + name); } else { fails.push(name + (detail ? ' — ' + detail : '')); console.log('  ✗ ' + name + (detail ? ' — ' + detail : '')); } };

// static: every local href / src on every page resolves; anchors exist
for (const f of PAGES) {
  const html = readFileSync(join(ROOT, f), 'utf8'), dir = dirname(join(ROOT, f));
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const refs = [...html.matchAll(/\s(?:href|src)="([^"#][^"]*)"/g)].map(m => m[1]).filter(r => !/^(https?:|mailto:|data:|\/\/)/.test(r));
  const missing = refs.map(r => r.replace(/[?#].*$/, '')).filter(r => r && !existsSync(r.startsWith('/') ? join(ROOT, r) : join(dir, r)));
  ok(`${f}: local hrefs/srcs resolve (${refs.length})`, !missing.length, missing.join(', '));
  const anchors = [...html.matchAll(/\shref="#([^"]+)"/g)].map(m => m[1]).filter(a => !ids.has(a));
  ok(`${f}: in-page anchors exist`, !anchors.length, anchors.join(', '));
}

const lum = (r, g, b) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const ratio = (a, b) => { const la = lum(...a), lb = lum(...b); return (Math.max(la, lb) + .05) / (Math.min(la, lb) + .05); };

const b = await launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const titles = new Map();
for (const f of PAGES) for (const [w, h] of VPS) {
  if (f !== 'archive.html' && ![1440, 390].includes(w)) continue;
  const label = `${f} @ ${w}×${h}`;
  console.log('\n' + label);
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  const errors = [], failed = [];
  p.on('pageerror', e => errors.push(String(e.message || e)));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('requestfailed', r => failed.push(r.url()));
  await p.goto(url(f), { waitUntil: 'load' });
  await p.waitForTimeout(900);
  titles.set(f, await p.title());
  ok('no console/page errors', !errors.length, errors.slice(0, 3).join(' | '));
  ok('no failed requests', !failed.length, failed.slice(0, 3).join(' | '));
  const over = await p.evaluate(() => {
    const vw = innerWidth, bad = [];
    document.querySelectorAll('body *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > vw + 1 && getComputedStyle(el).position !== 'fixed') { const s = getComputedStyle(el); if (s.overflowX === 'auto' || s.overflowX === 'scroll') return; if (el.closest('.install, .term, pre, .scroll, .dock, [aria-hidden="true"]')) return; bad.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + ' right=' + Math.round(r.right)); } });
    const dock = document.querySelector('.dock'); if (dock) { const st = dock.querySelector('.stamp'); if (st && st.getBoundingClientRect().right > vw + 1) bad.push('dock .stamp right=' + Math.round(st.getBoundingClientRect().right)); }
    return { sw: document.documentElement.scrollWidth, vw, bad: bad.slice(0, 5) };
  });
  ok('no horizontal overflow', over.sw <= over.vw + 1 && !over.bad.length, `scrollWidth ${over.sw} > ${over.vw}; ${over.bad.join(', ')}`);
  // reduced-motion boot: the page reads complete without waiting for any animation
  const rm = await p.evaluate(() => {
    const hidden = [...document.querySelectorAll('.reveal, .hero h1, .hero .lede, .deck')].filter(el => { const s = getComputedStyle(el); return s.opacity === '0' || s.visibility === 'hidden'; });
    return hidden.length;
  });
  ok('reduced-motion boot shows everything', rm === 0, rm + ' hidden');
  // targets ≥ 24px (WCAG 2.5.8), inline text links exempt
  const tiny = await p.evaluate(() => [...document.querySelectorAll('a, button')].filter(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; if (el.closest('p, li, td, .ex, .desc, .fine')) return false; return r.width < 24 || r.height < 24; }).map(el => (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30) + ` ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`));
  ok('interactive targets ≥ 24px', !tiny.length, tiny.slice(0, 5).join(' | '));
  // contrast: text ink vs the first opaque ancestor background (WCAG 1.4.3)
  const con = await p.evaluate(() => {
    const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(Number); return { rgb: v.slice(0, 3), a: v.length > 3 ? v[3] : 1 }; };
    const bgOf = el => { let e = el; while (e && e !== document.documentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a >= .9) return c.rgb; e = e.parentElement; } const c = parse(getComputedStyle(document.body).backgroundColor); return c && c.a > 0 ? c.rgb : [11, 11, 15]; };
    const out = [];
    document.querySelectorAll('h1, h2, h3, p, a, li, td, th, span, b, em, small, button, code, div').forEach(el => {
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (!own) return;
      const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      if (el.closest('canvas, svg, .facts, .dock, [aria-hidden="true"]')) return;
      const fg = parse(s.color); if (!fg) return;
      out.push({ t: (el.textContent || '').trim().slice(0, 40), fg: fg.rgb, bg: bgOf(el), size: parseFloat(s.fontSize), bold: +s.fontWeight >= 600, sel: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '') });
    });
    return out;
  });
  const bad = con.filter(c => { const need = (c.size >= 24 || (c.size >= 18.66 && c.bold)) ? 3 : 4.5; return ratio(c.fg, c.bg) < need; }).map(c => `${c.sel} "${c.t}" ${ratio(c.fg, c.bg).toFixed(2)}:1 (${c.size}px)`);
  ok(`contrast ≥ 4.5:1 / 3:1 large (${con.length} texts)`, !bad.length, bad.slice(0, 4).join(' | '));
  if (f === 'archive.html') {
    const qa = await p.evaluate(() => window.__siteQA ? window.__siteQA() : null);
    ok('site.js booted (dock, facts, 3 tabs)', qa && qa.dock && qa.facts && qa.tabs === 3, JSON.stringify(qa));
  }
  const slug = f.replace(/[\/.]/g, '_');
  await p.screenshot({ path: join(OUT, `${slug}-${w}.png`) });
  // full-page mode reflows a vh-based layout under itself; frames at real scroll offsets are the honest whole-page record
  if (f === 'archive.html' && (w === 1440 || w === 390)) {
    const dir = join(OUT, `frames-${w}`); mkdirSync(dir, { recursive: true });
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let i = 0, y = 0; y < H && i < 40; i++, y += Math.round(h * .92)) {
      await p.evaluate(yy => scrollTo(0, yy), y); await p.waitForTimeout(260);
      await p.screenshot({ path: join(dir, String(i).padStart(2, '0') + '.png') });
    }
    await p.evaluate(() => scrollTo(0, 0));
  }
  await ctx.close();
}
// motion on: the animated boot lands too (frame-stall rescues), and the deck typed
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', e => errors.push(String(e.message || e)));
  await p.goto(url('archive.html'), { waitUntil: 'load' }); await p.waitForTimeout(3200);
  const vis = await p.evaluate(() => ({ h1: getComputedStyle(document.querySelector('.hero h1')).opacity, words: document.querySelectorAll('.hero h1 .gw').length, tc: (document.querySelector('.term .tc') || {}).textContent || '', gsap: document.documentElement.classList.contains('gsap-on') }));
  console.log('\narchive.html @ 1440×900, motion on');
  ok('no page errors with motion on', !errors.length, errors.slice(0, 2).join(' | '));
  ok('GSAP choreography ran and landed', vis.gsap && vis.words > 5 && +vis.h1 === 1, JSON.stringify(vis));
  ok('deck typed a real command', /npx @vimoxshah\/skills --help/.test(vis.tc), vis.tc);
  for (let y = 0; y <= 6; y++) { await p.evaluate(yy => scrollTo(0, yy), y * 800); await p.waitForTimeout(350); }
  await p.waitForTimeout(600);
  const stuck = await p.evaluate(() => [...document.querySelectorAll('.reveal')].filter(el => el.getBoundingClientRect().top < innerHeight && getComputedStyle(el).visibility === 'hidden').length);
  ok('no reveal stuck hidden after a scroll', stuck === 0, stuck + ' hidden');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
  await p.screenshot({ path: join(OUT, 'archive_html-1440-motion.png') });
  await ctx.close();
}
await b.close(); server.close();
ok('unique titles', new Set(titles.values()).size === titles.size, [...titles.values()].join(' | '));
console.log(`\n${fails.length ? 'QA FAIL' : 'QA PASS'} · ${okc} ok · ${fails.length} failed` + (fails.length ? '\n  - ' + fails.join('\n  - ') : '') + `\nscreenshots → ${OUT}`);
process.exit(fails.length ? 1 : 0);
