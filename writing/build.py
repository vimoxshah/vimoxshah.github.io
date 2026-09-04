#!/usr/bin/env python3
"""Turn writing/*.md into writing/*.html using the site's article layout.

No dependencies. Handles the Markdown this site uses: headings, paragraphs,
bold/italic/inline code, links, fenced code blocks, simple lists, tables,
blockquotes and horizontal rules. Run from anywhere:

    python3 writing/build.py
"""
import html
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = "https://vimoxshah.github.io"

TEMPLATE = """<!doctype html>
<html lang="en" class="paper">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} — Vimox Shah</title>
<meta name="description" content="{summary}">
<link rel="canonical" href="{site}/writing/{slug}.html">
<link rel="icon" href="../favicon.png" type="image/png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Vimox Shah">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{summary}">
<meta property="og:url" content="{site}/writing/{slug}.html">
<meta property="og:image" content="{site}/img/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:creator" content="@Vimox_shah">
<meta name="theme-color" content="#F4EFE6">
<link rel="stylesheet" href="../styles.css?v=5">
<script>try {{ var h = localStorage.getItem('vs_hue'); if (h) document.documentElement.setAttribute('data-hue', h); }} catch (e) {{}}</script>
<script type="application/ld+json">
{{"@context":"https://schema.org","@type":"Article","headline":{title_json},"description":{summary_json},"datePublished":"{date}","author":{{"@type":"Person","name":"Vimox Shah","url":"{site}/"}},"url":"{site}/writing/{slug}.html"}}
</script>
</head>
<body class="paper">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header paper">
  <div class="wrap">
    <a class="mark" href="../">vimox<b>.</b>shah</a>
    <nav class="nav" aria-label="Sections">
      <a href="../#work">Work</a>
      <a href="../#open-source">Tools</a>
      <a href="../#principles">Principles</a>
      <a href="../#writing">Writing</a>
      <a href="../#now">Now</a>
    </nav>
    <div class="nav-right"><a class="nav-cta" href="../#hire">Hire me →</a></div>
  </div>
</header>
<main class="article" id="main">
  <p class="eyebrow">Writing · {date_h}</p>
  <h1>{title}</h1>
  <p class="summary">{summary}</p>
  <p class="byline">Vimox Shah · {reading_time}</p>
  <div class="body">
{body}
  </div>
  <a class="back" href="../#writing">← All writing</a>
</main>
<footer>
  <div class="wrap">
    <span>Vimox Shah · Ahmedabad, India</span>
    <span class="mono">Static pages, no build step. Fonts self-hosted.</span>
  </div>
</footer>
<script>
// The hue picked on the home page carries into the essays.
(function () {{
  var H = {{copper:['#E0803F','#F09A5E','224,128,63','#9E3E1B','158,62,27'],sage:['#8FBF9F','#A9D4B5','143,191,159','#2F6B45','47,107,69'],amber:['#F2B84B','#F7CB74','242,184,75','#7A5A0F','122,90,15'],ice:['#7FB0FF','#A3C6FF','127,176,255','#2D56B8','45,86,184'],lilac:['#C4B2F2','#D8CCF7','196,178,242','#5A3E9E','90,62,158']}};
  var id = document.documentElement.getAttribute('data-hue'), v = H[id]; if (!v) return;
  var s = document.documentElement.style; s.setProperty('--accent', v[0]); s.setProperty('--accent-2', v[1]); s.setProperty('--accent-rgb', v[2]); s.setProperty('--accent-paper', v[3]); s.setProperty('--accent-paper-rgb', v[4]);
}})();
</script>
</body>
</html>
"""


def inline(s: str) -> str:
    s = html.escape(s, quote=False)
    s = re.sub(r"`([^`]+)`", lambda m: "<code>" + m.group(1) + "</code>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", s)
    s = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', s)
    return s


def frontmatter(text: str):
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        return {}, text
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip().strip('"').strip("'")
    return meta, m.group(2)


def render(md: str) -> str:
    out, i, lines = [], 0, md.splitlines()
    para = []

    def flush():
        if para:
            out.append("<p>" + inline(" ".join(x.strip() for x in para)) + "</p>")
            para.clear()

    while i < len(lines):
        ln = lines[i]
        if ln.startswith("```"):
            flush()
            j = i + 1
            code = []
            while j < len(lines) and not lines[j].startswith("```"):
                code.append(lines[j]); j += 1
            out.append("<pre><code>" + html.escape("\n".join(code)) + "</code></pre>")
            i = j + 1
            continue
        if re.match(r"^\s*$", ln):
            flush(); i += 1; continue
        if re.match(r"^---+\s*$", ln):
            flush(); out.append("<hr>"); i += 1; continue
        m = re.match(r"^(#{1,3})\s+(.*)$", ln)
        if m:
            flush()
            lvl = len(m.group(1)) + 1  # article H1 is the title; body headings start at h2
            lvl = min(lvl, 3) if lvl >= 2 else 2
            out.append(f"<h{lvl}>{inline(m.group(2))}</h{lvl}>")
            i += 1; continue
        if ln.startswith(">"):
            flush()
            q = []
            while i < len(lines) and lines[i].startswith(">"):
                q.append(lines[i][1:].strip()); i += 1
            out.append("<blockquote><p>" + inline(" ".join(q)) + "</p></blockquote>")
            continue
        if re.match(r"^\s*[-*]\s+", ln) or re.match(r"^\s*\d+\.\s+", ln):
            flush()
            ordered = bool(re.match(r"^\s*\d+\.\s+", ln))
            items = []
            while i < len(lines) and (re.match(r"^\s*[-*]\s+", lines[i]) or re.match(r"^\s*\d+\.\s+", lines[i])):
                items.append(re.sub(r"^\s*([-*]|\d+\.)\s+", "", lines[i])); i += 1
            tag = "ol" if ordered else "ul"
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>")
            continue
        if ln.startswith("|"):
            flush()
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(lines[i]); i += 1
            cells = lambda r: [c.strip() for c in r.strip().strip("|").split("|")]
            head = cells(rows[0])
            body_rows = [cells(r) for r in rows[2:]] if len(rows) > 2 and re.match(r"^\|\s*:?-", rows[1]) else [cells(r) for r in rows[1:]]
            t = "<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>"
            for r in body_rows:
                t += "<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>"
            out.append(t + "</tbody></table>")
            continue
        para.append(ln); i += 1
    flush()
    return "\n".join("    " + x for x in out)


def main():
    import json
    built = []
    for src in sorted(HERE.glob("*.md")):
        meta, body = frontmatter(src.read_text(encoding="utf-8"))
        slug = re.sub(r"^\d+-", "", src.stem)
        title = meta.get("title", slug.replace("-", " ").title())
        summary = meta.get("summary", "")
        date = meta.get("date", "2026-08-30")
        date_h = date  # keep ISO; the index card shows the month
        page = TEMPLATE.format(
            title=html.escape(title, quote=True), summary=html.escape(summary, quote=True), slug=slug, site=SITE,
            date=date, date_h=date_h, reading_time=html.escape(meta.get("reading_time", "5 min read")),
            title_json=json.dumps(title), summary_json=json.dumps(summary), body=render(body),
        )
        (HERE / f"{slug}.html").write_text(page, encoding="utf-8")
        built.append(f"{slug}.html")
    print("built:", ", ".join(built) if built else "(no .md files found)")


if __name__ == "__main__":
    sys.exit(main())
