# Vimox Shah · Engineering Observatory

A static, evidence-led personal site. The current home page gives the recruiter a short introduction, and the observatory exposes the mechanisms, public artifacts, engineering decisions and their limits.

## Routes

- `/` — homepage with the fictional four-stage agent-delivery exhibit, featured work, principles, open-source inventory, writing and contact; all previous section anchors remain.
- `/work/` and five case-study routes — GDK architecture, TokenFlow, Clockwork, Shipmnts and the Heroku-to-AWS migration.
- `/lab/` — interactive exhibit with explicit context, execution and evidence, no live model or internal data.
- `/writing/` — essay index; all original article URLs and text preserved, with restyled shells.
- `/about/`, `/now/`, `/contact/` — background, current interests and contact.
- `/hire/` — a 30-second hiring manager brief, targeted roles and ownership evidence.
- `/archive.html` — dated previous portfolio including its full detail, previous terminal captures, project cards and fact receipts. Not indexed in the new sitemap.

No new runtime dependencies, accounts, trackers or remote fonts. Existing public project sites, GitHub links, npm commands, screenshots, essays and legacy anchors are preserved. The example illustration is synthetic. Public repo visibility was checked December 25, 2026; versions are linked to source rather than printed as live facts. Historical metrics remain in the dated archive with source provenance.

## Build and test

```sh
python3 build/observatory.py       # generate the static routes, sitemap and RSS feed
python3 writing/build.py          # render original essays with Observatory shell
python3 build/observatory-qa.py    # links, local assets, IDs, headings, preserved essay bodies
node --check observatory.js        # syntax
node build/observatory-browser.mjs # optional Playwright QA at 4 widths + interaction checks
```

The browser check requires a usable installed Chromium/Chrome and Playwright. Set `GENEA_PLAYWRIGHT_MODULES` or `GENEA_BROWSER` where needed. Browser screenshots are ignored by Git. The new Open Graph card uses `img/observatory-og.svg` and a generated 1200 × 630 PNG.

The previous portfolio's legacy `build/facts.mjs` now targets its archive page; avoid running `--write` if preserving the historical September 2026 snapshot. The prior browser gate `build/qa.mjs` targets the archived home page, and `build/og.mjs` retains its old share image.

Preview locally from the repository root:

```sh
python3 -m http.server 4875
```

Then open `http://localhost:4875/`. Hosting on GitHub Pages needs no build step.
