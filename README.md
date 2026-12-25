# Vimox Shah · Engineering Observatory

A static personal engineering portfolio for agent infrastructure, developer tools and technical leadership. The site uses self-hosted Space Grotesk, DM Sans and monospace type, a graphite/chartreuse identity, and progressively enhanced interactions. The public case studies distinguish individual and team contributions; demonstrations are synthetic and don't access repositories or model APIs.

## Routes

- `/` — portfolio, personal introduction, six-gate interactive evidence instrument.
- `/work/` — five case studies: agent engineering platform, TokenFlow, Clockwork, Shipmnts and the Heroku-to-AWS migration.
- `/lab/` and `/lab/delivery/` — interactive evidence lab with three fictional scenarios, linked attempts, independent checks, explicit human decisions and JSON receipts.
- `/writing/` — eleven searchable essays. The original three article URLs and essay bodies remain intact. Eight notes are adapted for public use without employer-specific measurements and identifiers.
- `/about/`, `/now/`, `/contact/`, `/hire/` — background, contact and hiring information.
- `/archive.html` — original portfolio snapshot, excluded from indexing. Three older preview routes redirect to neutral agent terminology.

## Develop and verify

The static HTML, CSS and JavaScript are canonical source; GitHub Pages serves them directly. Do not rerun the earlier prototype generators (`build/observatory.py` or `writing/build.py`) over the current files; retained historical tools are for reproduction of earlier revisions.

```sh
python3 build/observatory-qa.py
node --test build/delivery-engine.test.mjs
node --check hero-evidence.js
node --check writing/filter.js
python3 -m http.server 4875
```

The independent review checked 26 active/404 routes at 360, 390, 768, and 1280 CSS pixel widths, 25,920 deterministic gate combinations, and the deployed private preview's files and redirects. These checks do not constitute a full accessibility certification or real-device performance benchmark.

The previous public project sites, npm commands, screenshots, original essays and root section anchors remain accessible. The original legacy build scripts and archived fact receipts are retained. Production Pages uses the same GitHub Pages URL with canonical metadata, sitemap, RSS and a consistent social sharing card.
