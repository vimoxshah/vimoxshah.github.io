# vimoxshah.github.io

Personal site of Vimox Shah. Static pages, no build step to view; three small scripts to keep it honest.

- `index.html` — the page. `styles.css` — one token system, two registers (night for the theater, paper for reading). `site.js` — the behaviour layer: the hue picker, the constellation, the terminal that replays real captures, the scroll story, the reveals, the dock and the facts panel. Everything degrades: no JavaScript, reduced motion and coarse pointers all get a complete page.
- `writing/*.md` — essays in Markdown. `python3 writing/build.py` renders them to HTML with the site layout (stdlib only).
- `fonts/` — Inter, JetBrains Mono and Instrument Serif, self-hosted under the OFL, so nothing loads from a third party. `vendor/` — GSAP 3.13 + ScrollTrigger, optional; the page works without them.
- `img/og.png` — the share image, drawn by `node build/og.mjs` from the same tokens the page wears. No numbers on it: an image cannot be rewritten by the facts script, so a number on it is a number that will be wrong one day.

## The numbers are generated, not typed

`node build/facts.mjs` reads GitHub and the npm registry and compares every `<span data-fact="…">` on the page with its source; `--write` rewrites the page, `facts.json` and `facts.js` (the dock stamp opens that record). A new number on the page means a new fact in the script, never a typed digit. The one exception is the `RESUME` block: three career facts no API serves (services migrated, effort cut at a previous employer, certifications), typed once in the script with the résumé's date and labelled as such in the panel. The résumé itself is not hosted here.

The hero terminal replays commands captured by running them; each excerpt says how many lines were left out.

## Before anything ships

```
node build/facts.mjs --write   # every number matches its source; stamp updated
python3 writing/build.py       # essays rebuilt
node build/qa.mjs              # 6 viewports: console errors, overflow, hrefs, media, contrast, reduced motion
node build/og.mjs              # share image, if the headline changed
```

`qa.mjs` and `og.mjs` need Playwright and a Chrome; set `GENEA_PLAYWRIGHT_MODULES` to a `node_modules` that has `playwright` if it is not on the path. Preview with `python3 -m http.server` from the repo root.
