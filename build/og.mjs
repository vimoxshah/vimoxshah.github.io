#!/usr/bin/env node
// og.mjs — the share image, drawn from the same tokens the page wears.
// 1200×630, rendered by Chrome from an inline card so the typeface is the site's
// own. No numbers on it: an image cannot be rewritten by facts.mjs.
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './_browser.mjs';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '..');
const fonts = 'file://' + join(ROOT, 'fonts') + '/';
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Instrument Serif";src:url(${fonts}instrument-serif-regular.woff2) format("woff2")}
@font-face{font-family:"Instrument Serif";font-style:italic;src:url(${fonts}instrument-serif-italic.woff2) format("woff2")}
@font-face{font-family:"Inter";font-weight:500;src:url(${fonts}inter-500.woff2) format("woff2")}
@font-face{font-family:"JetBrains Mono";font-weight:500;src:url(${fonts}jetbrains-mono-500.woff2) format("woff2")}
html,body{margin:0}body{width:1200px;height:630px;background:#0B0B0F;color:#F2EDE4;font-family:Inter,sans-serif;position:relative;overflow:hidden}
.aurora{position:absolute;inset:-20% -10% auto -10%;height:90%;background:radial-gradient(700px 420px at 18% 22%,rgba(224,128,63,.20),transparent 62%),radial-gradient(640px 380px at 82% 72%,rgba(224,128,63,.10),transparent 60%)}
.grid{position:absolute;left:0;right:0;bottom:-40px;height:280px;background:linear-gradient(rgba(242,237,228,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(242,237,228,.08) 1px,transparent 1px);background-size:56px 44px;transform:perspective(620px) rotateX(63deg);transform-origin:50% 0;-webkit-mask-image:linear-gradient(180deg,transparent 0%,black 34%,transparent 96%);opacity:.6}
.in{position:absolute;inset:0;padding:72px 84px;display:flex;flex-direction:column;justify-content:space-between}
.chip{display:inline-flex;align-items:center;gap:10px;font:500 15px/1 "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#C9C3B8}
.chip i{width:8px;height:8px;border-radius:50%;background:#E0803F;box-shadow:0 0 14px #E0803F}
h1{margin:0;font:400 78px/1.02 "Instrument Serif",Georgia,serif;letter-spacing:-.015em;max-width:980px}
h1 em{color:#E0803F}
.foot{display:flex;justify-content:space-between;align-items:flex-end;font:500 18px/1.3 Inter,sans-serif;color:#C9C3B8}
.foot b{display:block;font-size:24px;color:#F2EDE4;margin-bottom:6px;font-weight:500}
.foot .m{font:500 15px/1 "JetBrains Mono",monospace;color:#8B857B}
</style><div class="aurora"></div><div class="grid"></div><div class="in">
<span class="chip"><i></i>Lead Software Engineer · AI infrastructure</span>
<h1>Agents don't need to be smarter. They need something <em>true</em> to stand on.</h1>
<div class="foot"><div><b>Vimox Shah</b>Deterministic infrastructure for AI agents · tools you can install today</div><span class="m">vimoxshah.github.io</span></div></div>`;
const b = await launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
const out = join(ROOT, 'img', 'og.png');
writeFileSync(out, await p.screenshot({ type: 'png' }));
await b.close();
console.log('wrote', out);
