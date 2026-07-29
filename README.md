# vimoxshah.github.io

My personal site, served by GitHub Pages from the `master` branch at the repo root:
[vimoxshah.github.io](https://vimoxshah.github.io/)

## How it is built

There is no build step, no framework and no package manager. The whole site is one
file, `index.html`, with its CSS and JavaScript inline. Edit it and push, and Pages
serves the result.

```
index.html          the entire page (markup, tokens, CSS, ~50 lines of JS)
img/vimox.png       portrait
img/oss/*.svg       architecture diagrams, vendored from my own repos
img/oss/*.gif       claude-session-replay demo capture
favicon.ico|png     icons
```

## Design notes

- **Design tokens** are CSS custom properties on `:root`. One accent (emerald), one
  corner radius (6px), one warm-neutral scale.
- **Theming** follows `prefers-color-scheme` by default. The nav toggle sets
  `data-theme` on `<html>` and persists an explicit choice to `localStorage`.
- **Motion** is a scroll reveal driven by `IntersectionObserver`, never a scroll
  listener. It is gated behind a `.js` class and a 1.5s safety timer, so content can
  never be left invisible if the script fails. Everything collapses under
  `prefers-reduced-motion: reduce`.
- **Accessibility**: skip link, visible focus rings, semantic landmarks, alt text on
  every image, and WCAG AA contrast verified in both themes.
- **No third-party requests.** Fonts are the system stack, and the diagrams are local
  copies rather than hot-links, so the page renders offline.

## Local preview

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Contact

vmoksh.shah179@gmail.com
