/* vimoxshah.github.io — the behaviour layer. Progressive throughout: every
   effect is a layer on top of a page that already reads complete with no
   JavaScript, under reduced motion, and on a coarse pointer. */
(function () {
  'use strict';
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var root = document.documentElement;

  /* ── 1 · the hue: the page wears the color you pick ─────────────────────
     Five accents, each with a night value (text on near-black) and a paper
     value (text on warm paper); both were contrast-checked. Persisted under
     its own key so nothing else on the site can clobber it. */
  var HUES = {
    copper: { n: '#E0803F', n2: '#F09A5E', nr: '224,128,63', p: '#9E3E1B', pr: '158,62,27', name: 'Copper' },
    sage:   { n: '#8FBF9F', n2: '#A9D4B5', nr: '143,191,159', p: '#2F6B45', pr: '47,107,69', name: 'Sage' },
    amber:  { n: '#F2B84B', n2: '#F7CB74', nr: '242,184,75', p: '#7A5A0F', pr: '122,90,15', name: 'Amber' },
    ice:    { n: '#7FB0FF', n2: '#A3C6FF', nr: '127,176,255', p: '#2D56B8', pr: '45,86,184', name: 'Ice' },
    lilac:  { n: '#C4B2F2', n2: '#D8CCF7', nr: '196,178,242', p: '#5A3E9E', pr: '90,62,158', name: 'Lilac' }
  };
  var ORDER = ['copper', 'sage', 'amber', 'ice', 'lilac'];
  var hue = 'copper';
  try { var sv = localStorage.getItem('vs_hue'); if (sv && HUES[sv]) hue = sv; } catch (e) {}
  function applyHue(id, save) {
    var H = HUES[id]; if (!H) return; hue = id;
    var s = root.style;
    s.setProperty('--accent', H.n); s.setProperty('--accent-2', H.n2); s.setProperty('--accent-rgb', H.nr);
    s.setProperty('--accent-paper', H.p); s.setProperty('--accent-paper-rgb', H.pr);
    root.setAttribute('data-hue', id);
    if (save) { try { localStorage.setItem('vs_hue', id); } catch (e) {} }
    var hs = document.getElementById('hues');
    if (hs) [].forEach.call(hs.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.h === id)); });
  }
  var hs = document.getElementById('hues');
  if (hs) {
    hs.innerHTML = ORDER.map(function (id) {
      return '<button type="button" data-h="' + id + '" aria-pressed="' + (id === hue) + '" aria-label="' + HUES[id].name + ' accent" title="' + HUES[id].name + '" style="--h:' + HUES[id].n + '"><i></i></button>';
    }).join('');
    hs.addEventListener('click', function (e) { var b = e.target.closest('button[data-h]'); if (b) applyHue(b.dataset.h, true); });
  }
  applyHue(hue, false);
  function accentRGB() { return (getComputedStyle(root).getPropertyValue('--accent-rgb') || '224,128,63').trim(); }

  /* ── 2 · the constellation: what I have built and what it runs on ───────
     Real names only. Pulses travel the edges; the headline's box stays clear. */
  var cv = document.getElementById('constel');
  if (cv && cv.getContext) (function () {
    var ctx = cv.getContext('2d');
    var NAMES = ['skills', 'tokenflow', 'clockwork', 'claude-session-replay', 'claude-router', 'claude-codex-orchestrator',
      'PostgreSQL', 'AWS · Fargate', 'Kubernetes', 'Terraform', 'MCP', 'Claude Code', 'AWS IoT Core', 'TypeScript', 'Python', 'event bus'];
    var W, H, dpr, nodes = [], edges = [], pulses = [], keep = null, running = false, raf = 0;
    function clearRect() {
      var h1 = document.querySelector('.hero h1'), zone = cv.getBoundingClientRect();
      if (!h1) { keep = null; return; }
      var r = h1.getBoundingClientRect();
      keep = { x0: (r.left - zone.left - 40) * dpr, x1: (r.right - zone.left + 40) * dpr, y0: (r.top - zone.top - 60) * dpr, y1: (r.bottom - zone.top + 90) * dpr };
    }
    function build() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.width = cv.offsetWidth * dpr; H = cv.height = cv.offsetHeight * dpr;
      clearRect();
      nodes = []; edges = []; pulses = [];
      var n = 40, seed = 7;
      function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
      for (var i = 0; i < n; i++) {
        var x, y, tries = 0;
        do { x = rnd() * W; y = rnd() * H * 0.94; tries++; }
        while (tries < 24 && keep && x > keep.x0 && x < keep.x1 && y > keep.y0 && y < keep.y1);
        nodes.push({ x: x, y: y, vx: (rnd() - .5) * .05 * dpr, vy: (rnd() - .5) * .05 * dpr, r: (i < NAMES.length ? 3 : 1.8) * dpr, hub: i < NAMES.length, label: i < NAMES.length ? NAMES[i] : null });
      }
      for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) {
        var dx = nodes[a].x - nodes[b].x, dy = nodes[a].y - nodes[b].y;
        if (Math.sqrt(dx * dx + dy * dy) < W * 0.16 && rnd() < .5) edges.push([a, b]);
      }
      for (var k = 0; k < 8; k++) if (edges.length) pulses.push({ e: Math.floor(rnd() * edges.length), t: rnd(), s: .003 + rnd() * .004 });
    }
    function draw() {
      var rgb = accentRGB();
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = .8 * dpr;
      for (var i = 0; i < edges.length; i++) {
        var na = nodes[edges[i][0]], nb = nodes[edges[i][1]];
        ctx.strokeStyle = 'rgba(242,237,228,.09)';
        ctx.beginPath(); ctx.moveTo(na.x, na.y); ctx.lineTo(nb.x, nb.y); ctx.stroke();
      }
      for (var p = 0; p < pulses.length; p++) {
        var P = pulses[p], e = edges[P.e] || [0, 0], A = nodes[e[0]], B = nodes[e[1]];
        var x = A.x + (B.x - A.x) * P.t, y = A.y + (B.y - A.y) * P.t;
        ctx.shadowColor = 'rgba(' + rgb + ',.95)'; ctx.shadowBlur = 12 * dpr;
        ctx.fillStyle = 'rgba(' + rgb + ',.95)';
        ctx.beginPath(); ctx.arc(x, y, 1.9 * dpr, 0, 7); ctx.fill();
        ctx.shadowBlur = 0;
        if (!RM) { P.t += P.s; if (P.t >= 1) { P.t = 0; P.e = Math.floor(Math.random() * edges.length); } }
      }
      ctx.font = (10.5 * dpr) + 'px "JetBrains Mono", monospace';
      for (var j = 0; j < nodes.length; j++) {
        var nd = nodes[j];
        ctx.shadowColor = nd.hub ? 'rgba(' + rgb + ',.9)' : 'rgba(242,237,228,.4)';
        ctx.shadowBlur = (nd.hub ? 12 : 6) * dpr;
        ctx.fillStyle = nd.hub ? 'rgba(' + rgb + ',.95)' : 'rgba(201,195,184,.55)';
        ctx.beginPath(); ctx.arc(nd.x, nd.y, nd.r, 0, 7); ctx.fill();
        ctx.shadowBlur = 0;
        if (nd.label) { ctx.fillStyle = 'rgba(201,195,184,.42)'; ctx.fillText(nd.label, nd.x + 9 * dpr, nd.y + 3.5 * dpr); }
        if (!RM) {
          nd.x += nd.vx; nd.y += nd.vy;
          if (nd.x < 0 || nd.x > W) nd.vx *= -1;
          if (nd.y < 0 || nd.y > H) nd.vy *= -1;
          if (keep && nd.x > keep.x0 && nd.x < keep.x1 && nd.y > keep.y0 && nd.y < keep.y1) { nd.vx *= -1; nd.vy *= -1; }
        }
      }
      if (!RM && running) raf = requestAnimationFrame(draw);
    }
    function start() { if (running) return; running = true; draw(); }
    function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    build(); draw();
    if (!RM) {
      running = true; raf = requestAnimationFrame(draw);
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? start() : stop(); }); }, { threshold: 0 }).observe(cv);
      document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    }
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { build(); if (RM) draw(); }, 120); });
    document.addEventListener('vs:hue', function () { if (RM) draw(); });
  })();

  /* ── 3 · the deck: real commands, their real captured output ────────────
     Each transcript was captured by running the command; the tail count says
     how many lines were left out so a short excerpt never poses as the whole. */
  var CAPTURED = '2026-09-04';
  var TABS = [
    { cmd: 'npx @vimoxshah/skills --help', more: 11, lines: [
      ['k', 'vimoxshah/skills - skills and agents for every AI coding harness'],
      ['d', ''],
      ['d', '  npx @vimoxshah/skills [command] [flags]'],
      ['d', ''],
      ['a', 'Commands'],
      ['k', '  install      ', 'd', '(default) pick bundles and harnesses, then wire them up'],
      ['k', '  update       ', 'd', 'git pull the central checkout, then re-run install'],
      ['k', '  doctor       ', 'd', 'report broken links, drift and harnesses that are not wired'],
      ['k', '  uninstall    ', 'd', 'remove exactly the paths in the install receipt'],
      ['k', '  list         ', 'd', 'show every bundle with its skills and agents']
    ] },
    { cmd: 'npx @vimoxshah/tokenflow --help', more: 44, lines: [
      ['k', '  tokenflow — local-first AI token usage & activity analytics'],
      ['d', ''],
      ['a', '  Getting started'],
      ['k', '    tokenflow setup                 ', 'd', 'detect local AI tools and write config'],
      ['k', '    tokenflow up                    ', 'd', 'refresh + rebuild the offline file + open it'],
      ['k', '    tokenflow refresh               ', 'd', 'ingest new usage (incremental, resumable)'],
      ['k', '    tokenflow dashboard             ', 'd', 'open the local dashboard (no refresh)'],
      ['k', '    tokenflow demo                  ', 'd', 'explore with clearly-labelled synthetic data'],
      ['d', ''],
      ['a', '  Live'],
      ['k', '    tokenflow watch                 ', 'd', 'keep data + status current in the background']
    ] },
    { cmd: 'npx claude-session-replay --help', more: 10, lines: [
      ['k', 'claude-session-replay — Claude Code transcript → self-contained HTML player'],
      ['d', ''],
      ['k', '  claude-session-replay                 ', 'd', 'latest transcript for this repo'],
      ['k', '  claude-session-replay --latest        ', 'd', 'most recent across all projects'],
      ['k', '  claude-session-replay <file.jsonl>    ', 'd', 'a specific transcript'],
      ['k', '  claude-session-replay --list          ', 'd', 'list transcripts for this repo'],
      ['k', '  claude-session-replay <file> -o out.html'],
      ['k', '  claude-session-replay --full          ', 'd', 'keep full tool output (no per-event cap)'],
      ['d', ''],
      ['d', 'Flags: -o/--out · --latest · --list · --project <dir> · --full · --cap <n>']
    ] }
  ];
  var term = document.getElementById('term'), tabs = document.querySelector('.ttabs');
  if (term && tabs) (function () {
    var cur = 0, timer = 0, typer = 0, userTouched = 0;
    tabs.innerHTML = TABS.map(function (t, i) {
      return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" data-t="' + i + '">' + t.cmd.replace(/^npx /, '').replace(/ --help$/, '') + '</button>';
    }).join('');
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function render(i, instant) {
      clearTimeout(timer); clearInterval(typer);
      cur = i;
      [].forEach.call(tabs.children, function (b) { b.setAttribute('aria-selected', String(+b.dataset.t === i)); });
      var T = TABS[i];
      term.textContent = '';
      var tc = el('div', 'tc'), caret = el('span', 'caret'); term.appendChild(tc); tc.appendChild(caret);
      var out = el('div', 'out'); term.appendChild(out);
      var rows = T.lines.map(function (L) {
        var d = el('div');
        for (var k = 0; k < L.length; k += 2) d.appendChild(el('span', L[k], L[k + 1]));
        if (!L[1] && L.length === 2) d.appendChild(document.createTextNode(' '));
        out.appendChild(d); return d;
      });
      var tail = el('div'); tail.appendChild(el('span', 'd', '… ' + T.more + ' more lines · captured ' + CAPTURED)); out.appendChild(tail); rows.push(tail);
      function reveal() {
        rows.forEach(function (r, k) { if (instant || RM) r.classList.add('on'); else setTimeout(function () { r.classList.add('on'); }, 40 * k); });
        if (!userTouched) timer = setTimeout(function () { render((cur + 1) % TABS.length); }, 9000);
      }
      if (instant || RM) { tc.insertBefore(document.createTextNode(T.cmd), caret); reveal(); return; }
      var n = 0, text = document.createTextNode(''); tc.insertBefore(text, caret);
      typer = setInterval(function () {
        text.nodeValue = T.cmd.slice(0, ++n);
        if (n >= T.cmd.length) { clearInterval(typer); setTimeout(reveal, 140); }
      }, 30);
    }
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-t]'); if (!b) return;
      userTouched = 1; term.setAttribute('aria-live', 'polite'); render(+b.dataset.t);   // announce only what the reader asked for
    });
    render(0);
  })();

  /* ── 4 · scroll story: the stage follows the act you are reading ─────── */
  var story = document.getElementById('story'), stage = document.getElementById('stage');
  if (story && stage) (function () {
    var acts = [].slice.call(story.querySelectorAll('.act')), rail = document.getElementById('rail'), cap = document.getElementById('cap');
    var scenes = acts.map(function (a) {
      var src = a.querySelector('.scene-inline svg'), d = document.createElement('div'); d.className = 'scene';
      if (src) d.appendChild(src.cloneNode(true));
      stage.insertBefore(d, rail); return d;
    });
    var cur = -1, queued = false;
    function paint() {
      queued = false;
      var mid = innerHeight * .46, best = 0, bd = Infinity;
      acts.forEach(function (a, i) { var r = a.getBoundingClientRect(); var d = Math.abs((r.top + r.bottom) / 2 - mid); if (d < bd) { bd = d; best = i; } });
      if (best === cur) return; cur = best;
      scenes.forEach(function (s, i) { s.classList.toggle('on', i === cur); });
      if (rail) [].forEach.call(rail.children, function (b, i) { b.classList.toggle('on', i === cur); });
      if (cap) cap.textContent = (acts[cur].querySelector('.k') || {}).textContent || '';
    }
    function onScroll() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll, { passive: true });
    paint();
  })();

  /* ── 5 · reveals + hero choreography: GSAP when present, IO otherwise ── */
  function ioReveal() {
    var els = [].slice.call(document.querySelectorAll('.reveal'));
    if (RM || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .08 });
    els.forEach(function (e) { io.observe(e); });
    setTimeout(function () { els.forEach(function (e) { if (e.getBoundingClientRect().top < innerHeight && !e.classList.contains('in')) e.classList.add('in'); }); }, 1600);
  }
  function countUp() {
    document.querySelectorAll('.num[data-count]').forEach(function (el) {
      var span = el.querySelector('[data-fact]') || el, raw = span.textContent.trim();
      if (!/^\d[\d,]*$/.test(raw)) return;
      var target = parseInt(raw.replace(/,/g, ''), 10), o = { v: 0 };
      gsap.to(o, { v: target, duration: 1.2, ease: 'power2.out', delay: .3, onUpdate: function () { span.textContent = Math.round(o.v).toLocaleString(); }, onComplete: function () { span.textContent = raw; }, scrollTrigger: { trigger: el, start: 'top 95%', once: true } });
    });
  }
  function wrapWords(el) {
    if (!el) return [];
    var targets = [];
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.textContent.trim()) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else { var s = document.createElement('span'); s.className = 'gw'; s.textContent = part; frag.appendChild(s); targets.push(s); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') { if (n.tagName === 'EM') { n.style.display = 'inline-block'; targets.push(n); } else walk(n); }
      });
    })(el);
    return targets;
  }
  addEventListener('DOMContentLoaded', function () {
    if (!window.gsap || !window.ScrollTrigger || RM) { ioReveal(); return; }
    gsap.registerPlugin(ScrollTrigger);
    root.classList.add('gsap-on');
    var words = wrapWords(document.querySelector('.hero h1'));
    var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from('.hero .chip', { y: -14, autoAlpha: 0, duration: .5 });
    if (words.length) tl.from(words, { y: 30, autoAlpha: 0, duration: .65, stagger: .035 }, '-=.15');
    tl.from('.hero .lede', { y: 18, autoAlpha: 0, duration: .6 }, '-=.35')
      .from('.hero .cta > *', { y: 14, autoAlpha: 0, duration: .5, stagger: .08 }, '-=.35')
      .from('.deck', { y: 40, autoAlpha: 0, duration: .8 }, '-=.5');
    setTimeout(function () { if (tl.progress() < 1) tl.progress(1); }, 4000);   // frame-stall rescue
    countUp();
    gsap.set('.reveal', { autoAlpha: 0, y: 24 });
    ScrollTrigger.batch('.reveal', { start: 'top 88%', once: true, onEnter: function (batch) {
      gsap.to(batch, { autoAlpha: 1, y: 0, duration: .7, ease: 'power2.out', stagger: .08 });
      setTimeout(function () { gsap.set(batch, { autoAlpha: 1, y: 0 }); }, 3000);
    } });
    ScrollTrigger.refresh();
    setTimeout(function () {
      gsap.utils.toArray('.reveal').forEach(function (el) { if (el.getBoundingClientRect().top < innerHeight && getComputedStyle(el).visibility === 'hidden') gsap.set(el, { autoAlpha: 1, y: 0 }); });
    }, 5000);
  });

  /* ── 6 · the wow pack: hairline, aura, magnetic CTAs, card tilt + glow ── */
  addEventListener('DOMContentLoaded', function () {
    var hair = document.createElement('div'); hair.id = 'hair'; document.body.appendChild(hair);
    function onScroll() { var max = root.scrollHeight - innerHeight; hair.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + '%'; }
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (RM || !FINE) return;
    var aura = document.createElement('div'); aura.id = 'aura'; document.body.appendChild(aura);
    var ax = innerWidth / 2, ay = innerHeight / 2, tx = ax, ty = ay, live = false, raf = 0;
    function tick() { ax += (tx - ax) * .12; ay += (ty - ay) * .12; aura.style.left = ax + 'px'; aura.style.top = ay + 'px'; if (Math.abs(tx - ax) + Math.abs(ty - ay) > .5) raf = requestAnimationFrame(tick); else raf = 0; }
    addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; if (!live) { live = true; ax = tx; ay = ty; aura.style.opacity = 1; } if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
    root.addEventListener('pointerleave', function () { aura.style.opacity = 0; });
    document.querySelectorAll('.btn, .nav-cta').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); b.style.transform = 'translate(' + (dx * .12).toFixed(1) + 'px,' + (dy * .18).toFixed(1) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
    document.querySelectorAll('.card').forEach(function (c) {
      c.classList.add('tiltable');
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
        c.style.transform = 'perspective(900px) rotateX(' + (-py * 3).toFixed(2) + 'deg) rotateY(' + (px * 4).toFixed(2) + 'deg) translateY(-2px)';
      });
      c.addEventListener('pointerleave', function () { c.style.transform = ''; });
    });
  });

  /* ── 7 · lite video: the poster until you press play ─────────────────── */
  function play(box) {
    if (!box || box.querySelector('iframe')) return;
    var id = box.getAttribute('data-video'), title = box.getAttribute('data-title') || 'Video', f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1';
    f.title = title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.setAttribute('allowfullscreen', '');
    box.appendChild(f);
  }
  document.querySelectorAll('.video .play').forEach(function (b) { b.addEventListener('click', function () { play(b.closest('.video')); }); });

  /* ── 8 · the dock and the honesty stamp ──────────────────────────────── */
  (function () {
    var stampMeta = document.querySelector('meta[name="facts-stamp"]'), stamp = stampMeta ? stampMeta.getAttribute('content') : '';
    var dock = document.createElement('div'); dock.className = 'dock'; dock.setAttribute('role', 'navigation'); dock.setAttribute('aria-label', 'Site');
    var TABS2 = [['#work', 'Work'], ['#open-source', 'Tools'], ['#principles', 'Principles'], ['#writing', 'Writing'], ['#hire', 'Hire me']];
    dock.innerHTML = '<a class="wm" href="#top"><i></i>vimox.shah <span style="color:var(--mute);font-weight:400"> · Ahmedabad</span></a>' +
      '<nav>' + TABS2.map(function (t) { return '<a href="' + t[0] + '" data-for="' + t[0].slice(1) + '">' + t[1] + '</a>'; }).join('') + '</nav>' +
      '<span class="sp"></span>' +
      (stamp ? '<button type="button" class="stamp" id="stamp" title="How this page checked its own numbers"><span class="long">numbers from GitHub + npm + résumé · </span><b>' + stamp + '</b> · <u>how</u></button>' : '');
    document.body.appendChild(dock);
    var links = dock.querySelectorAll('nav a');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) links.forEach(function (a) { a.classList.toggle('on', a.dataset.for === e.target.id); }); });
      }, { rootMargin: '-40% 0px -50% 0px' });
      TABS2.forEach(function (t) { var s = document.getElementById(t[0].slice(1)); if (s) io.observe(s); });
    }
    var btn = dock.querySelector('#stamp');
    if (btn) btn.addEventListener('click', function () {
      var R = window.FACTS;
      var panel = document.getElementById('facts');
      if (!panel) {
        panel = document.createElement('div'); panel.id = 'facts'; panel.className = 'facts'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'How this page checked its numbers');
        document.body.appendChild(panel);
        panel.addEventListener('click', function (e) { if (e.target === panel || e.target.closest('.close')) panel.hidden = true; });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') panel.hidden = true; });
      }
      if (!R) { panel.innerHTML = '<div class="in"><div class="hd"><div><div class="k">numbers</div><h2>The facts file did not load.</h2></div><button class="close" aria-label="Close">esc ✕</button></div><p>facts.js is written by <code>node build/facts.mjs --write</code>; it is missing from this copy of the site.</p></div>'; panel.hidden = false; return; }
      var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
      var rows = R.facts.map(function (f) { return '<tr><td><code>' + f.id + '</code></td><td><b>' + esc(f.value) + '</b></td><td>' + f.hits + '×</td><td>' + (f.url ? '<a href="' + f.url + '" target="_blank" rel="noopener">' + esc(f.source) + '</a>' : esc(f.source)) + '</td></tr>'; }).join('');
      panel.innerHTML = '<div class="in"><div class="hd"><div><div class="k">numbers from GitHub + npm + a dated résumé · ' + R.date + '</div><h2>This page <em>checked itself.</em></h2></div><button class="close" aria-label="Close">esc ✕</button></div>' +
        '<p>Every count on this page is owned by one script, <code>build/facts.mjs</code>, that reads GitHub and the npm registry and rewrites the page when a number moves. Career facts no API can serve (services migrated, the effort cut at a previous employer, certifications) come from a dated résumé block inside the same script and are marked as such below; nothing else was typed by hand. This is the record of the last run: <b>' + R.facts.length + ' facts</b> checked, <b>' + R.drift + '</b> drifting before the rewrite, ' + R.missing + ' missing.</p>' +
        '<div class="scroll"><table><thead><tr><th>fact</th><th>value</th><th>on the page</th><th>where it comes from</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<h3 style="margin:18px 0 6px;font-size:15px">Gates this site runs before anything ships</h3><ul style="margin:0;padding-left:18px;font-size:13px">' + (R.gates || []).map(function (g) { return '<li><code>' + esc(g) + '</code></li>'; }).join('') + '</ul>' +
        '<p class="fine">The terminal on the hero replays commands I ran on my own machine on ' + R.date + '; excerpts say how many lines were left out. Star counts are not shown anywhere because they are small and would be the least interesting true thing on the page.</p></div>';
      panel.hidden = false;
    });
  })();

  window.__siteQA = function () {
    return { hue: hue, tabs: TABS.length, stage: !!stage, dock: !!document.querySelector('.dock'), facts: !!window.FACTS, gsap: root.classList.contains('gsap-on'), rm: RM };
  };
})();
