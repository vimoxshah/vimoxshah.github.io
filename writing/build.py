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
<html lang="en">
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
<meta name="theme-color" content="#f3f1e9">
<link rel="stylesheet" href="../observatory.css?v=1">
<script src="../observatory.js?v=1" defer></script>
<script type="application/ld+json">
{{"@context":"https://schema.org","@type":"Article","headline":{title_json},"description":{summary_json},"datePublished":"{date}","author":{{"@type":"Person","name":"Vimox Shah","url":"{site}/"}},"url":"{site}/writing/{slug}.html"}}
</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a><header class="site-head"><div class="shell navline"><a class="brand" href="/" aria-label="Vimox Shah, home"><span class="brand-mark" aria-hidden="true">VS<span>.</span></span><span>Vimox Shah<small>ENGINEERING OBSERVATORY</small></span></a><nav class="nav" aria-label="Main navigation"><a href="/">Home</a><a href="/work/">Work</a><a href="/lab/">Lab</a><a href="/writing/" aria-current="page">Writing</a><a href="/about/">About</a><a href="/now/">Now</a></nav><a class="contact-nav" href="/contact/">Get in touch</a><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-navigation" hidden>Menu <span aria-hidden="true">+</span></button></div><nav class="mobile-nav" id="mobile-navigation" aria-label="Mobile navigation"><a href="/">Home</a><a href="/work/">Work</a><a href="/lab/">Lab</a><a href="/writing/" aria-current="page">Writing</a><a href="/about/">About</a><a href="/now/">Now</a><a href="/contact/">Contact</a></nav></header>
<main class="article" id="main">
  <p class="eyebrow">Writing · {date_h}</p>
  <h1>{title}</h1>
  <p class="summary">{summary}</p>
  <p class="byline">Vimox Shah · {reading_time}</p>
  <div class="body">
{body}
  </div>
  <a class="back" href="/writing/">← All writing</a>
</main>
<footer class="site-footer"><div class="shell footer-grid"><div><p class="eyebrow">VIMOX SHAH / FIELD NOTES</p><h2>More from the <em>observatory.</em></h2><p>Engineering systems, developer tools and the evidence to reason about them.</p></div><div class="footer-links"><a href="/writing/">All writing</a><a href="/work/">Selected work</a><a href="/lab/">Engineering lab</a><a href="/contact/">Contact</a></div><div class="site-meta"><span>Self-hosted type. No tracking. Static by design.</span><a href="/archive.html">Previous portfolio archive</a><a href="/about/#evidence">Evidence &amp; limitations</a></div></div></footer>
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
