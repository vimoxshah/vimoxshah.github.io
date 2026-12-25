#!/usr/bin/env node
// facts.mjs — the one script that owns every number on the page.
//
//   node build/facts.mjs            report: ok / DRIFT / MISSING per fact, exit 1 on drift
//   node build/facts.mjs --write    rewrite archive.html spans + the stamp, write facts.json + facts.js
//
// It reads GitHub (repos, releases, one README, one JSON file) and the npm
// registry, never a typed value — with one dated exception: RESUME holds the
// career facts no API serves, typed once here and labelled as such in the panel. A fact lives on the page as
// <span data-fact="id">value</span>; the stamp is <meta name="facts-stamp">.
// Uses GITHUB_TOKEN or `gh auth token` when available (rate limits), works
// anonymously otherwise. Node >= 18.
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const WRITE = process.argv.includes('--write');
const today = new Date().toISOString().slice(0, 10);

let token = process.env.GITHUB_TOKEN || '';
if (!token) { try { token = execSync('gh auth token', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {} }
const gh = async (path) => {
  const r = await fetch('https://api.github.com' + path, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'vimoxshah.github.io facts', ...(token ? { authorization: 'Bearer ' + token } : {}) } });
  if (!r.ok) throw new Error(`GitHub ${path} → ${r.status}`);
  return r.json();
};
const raw = async (repo, file) => { const r = await fetch(`https://raw.githubusercontent.com/vimoxshah/${repo}/main/${file}`); if (!r.ok) throw new Error(`raw ${repo}/${file} → ${r.status}`); return r.text(); };
const npm = async (pkg) => { const r = await fetch('https://registry.npmjs.org/' + pkg); if (!r.ok) throw new Error(`npm ${pkg} → ${r.status}`); return r.json(); };

// The six tools the page shows. Adding one here is the only way a count grows.
const TOOLS = ['skills', 'tokenflow', 'clockwork', 'claude-session-replay', 'claude-router', 'claude-codex-orchestrator'];
const NPM = { skills: '@vimoxshah/skills', tokenflow: '@vimoxshah/tokenflow', 'claude-session-replay': 'claude-session-replay' };
const FIRST_YEAR = 2016;   // first engineering role; the one constant, dated in the arc

const facts = [];
const fact = (id, value, source, url) => facts.push({ id, value: String(value), source, url });

const repos = {};
for (const t of TOOLS) repos[t] = await gh(`/repos/vimoxshah/${t}`);
fact('tools', TOOLS.filter(t => repos[t] && !repos[t].private).length, 'GitHub: the six repos exist and are public', 'https://github.com/vimoxshah?tab=repositories');
fact('years', new Date().getFullYear() - FIRST_YEAR, `now − ${FIRST_YEAR} (first role)`, 'https://www.linkedin.com/in/vimoxshah/');
fact('mit_count', TOOLS.filter(t => (repos[t].license || {}).spdx_id === 'MIT').length, 'GitHub: license.spdx_id === MIT across the six', 'https://github.com/vimoxshah?tab=repositories');
const lastPush = TOOLS.map(t => repos[t].pushed_at).sort().pop();
const d = new Date(lastPush);
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
fact('last_push', `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`, 'GitHub: max(pushed_at) across the six repos', 'https://github.com/vimoxshah?tab=repositories');

const pk = {};
for (const [repo, name] of Object.entries(NPM)) pk[repo] = await npm(name);
fact('npm_pkgs', Object.keys(pk).length, 'npm registry: the packages resolve', 'https://www.npmjs.com/~vimoxshah');
fact('skills_v', pk.skills['dist-tags'].latest, 'npm: dist-tags.latest', 'https://www.npmjs.com/package/@vimoxshah/skills');
fact('tokenflow_v', pk.tokenflow['dist-tags'].latest, 'npm: dist-tags.latest', 'https://www.npmjs.com/package/@vimoxshah/tokenflow');
fact('replay_v', pk['claude-session-replay']['dist-tags'].latest, 'npm: dist-tags.latest', 'https://www.npmjs.com/package/claude-session-replay');

const cwRel = await gh('/repos/vimoxshah/clockwork/releases/latest');
fact('clockwork_v', String(cwRel.tag_name).replace(/^v/, ''), 'GitHub: releases/latest tag', 'https://github.com/vimoxshah/clockwork/releases/latest');

const harnesses = JSON.parse(await raw('skills', 'harnesses.json'));
fact('harnesses', Object.keys(harnesses.harnesses || harnesses).length, 'skills/harnesses.json: one row per harness', 'https://github.com/vimoxshah/skills/blob/main/harnesses.json');
const skillsReadme = await raw('skills', 'README.md');
const m = skillsReadme.match(/(\d+) skills and (\d+) agents/);
if (m) { fact('skills_count', m[1], 'skills/README.md: the social-preview alt text', 'https://github.com/vimoxshah/skills'); fact('agents_count', m[2], 'skills/README.md: the social-preview alt text', 'https://github.com/vimoxshah/skills'); }

const tfReadme = await raw('tokenflow', 'README.md');
const tests = tfReadme.match(/(\d+) tests/); const adapters = tfReadme.match(/(\d+) adapters/);
if (tests) fact('tokenflow_tests', tests[1], 'tokenflow/README.md: "N tests"', 'https://github.com/vimoxshah/tokenflow');
if (adapters) fact('tokenflow_adapters', adapters[1], 'tokenflow/README.md: "N adapters"', 'https://github.com/vimoxshah/tokenflow');
const cwReadme = await raw('clockwork', 'README.md');
const profiles = cwReadme.match(/(\d+) production-grade agent profiles/);
if (profiles) fact('clockwork_profiles', profiles[1], 'clockwork/README.md: "N production-grade agent profiles"', 'https://github.com/vimoxshah/clockwork');
// Career facts no API serves. Typed once, here, dated; the panel names the source.
const RESUME = { date: '2026-09-04', label: 'résumé dated 2026-09-04 (not hosted here)', url: '' };   // no link: the public LinkedIn view cannot verify these
fact('services_migrated', '12+', `${RESUME.label}: "moving 12+ services onto Fargate ECS"`, RESUME.url);
fact('effort_cut', '~70%', `${RESUME.label}: "cut users' day-to-day operational effort by ~70%"`, RESUME.url);
fact('gcp_certs', 4, `${RESUME.label}: "Google Cloud Architect track (4 certs)"`, RESUME.url);
fact('stamp', today, 'the day this script last ran');

// ── compare with the page, rewrite on --write ─────────────────────────────
const page = join(ROOT, 'archive.html');
let html = readFileSync(page, 'utf8');
let drift = 0, missing = 0;
for (const f of facts) {
  const re = new RegExp(`(<span data-fact="${f.id}">)([^<]*)(</span>)`, 'g');
  const hits = [...html.matchAll(re)];
  f.hits = hits.length;
  if (!hits.length) { missing++; console.log(`  MISSING  ${f.id}  (${f.value}) — no <span data-fact="${f.id}"> on the page`); continue; }
  const stale = hits.filter(h => h[2] !== f.value).length;
  if (stale) { drift++; console.log(`  DRIFT    ${f.id}  page=${hits.map(h => h[2]).join('|')} → ${f.value}`); }
  else console.log(`  ok       ${f.id}  ${f.value} ×${hits.length}`);
  if (WRITE) html = html.replace(re, `$1${f.value}$3`);
}
if (WRITE) {
  html = html.replace(/(<meta name="facts-stamp" content=")[^"]*(")/, `$1${today}$2`);
  writeFileSync(page, html);
  const report = { date: today, facts, drift, missing, gates: ['node build/facts.mjs (this report)', 'node build/qa.mjs (6 viewports: console, overflow, hrefs, media, contrast, reduced motion)', 'node build/og.mjs (the share image, no numbers on it)', 'python3 writing/build.py (essays rendered from Markdown)'] };
  writeFileSync(join(ROOT, 'facts.json'), JSON.stringify(report, null, 2) + '\n');
  writeFileSync(join(ROOT, 'facts.js'), '/* written by build/facts.mjs — do not hand-edit */\nwindow.FACTS = ' + JSON.stringify(report) + ';\n');
  console.log(`\nwrote archive.html (stamp ${today}), facts.json, facts.js — ${facts.length} facts, ${drift} rewritten, ${missing} missing`);
} else {
  console.log(`\n${facts.length} facts · ${drift} drift · ${missing} missing${drift || missing ? '  → run with --write' : ''}`);
  if (drift || missing) process.exit(1);
}
