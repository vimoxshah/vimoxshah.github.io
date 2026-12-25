#!/usr/bin/env python3
"""Check all published pages, legacy links, neutral terminology and original essay bodies."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse,unquote
from collections import Counter
import re, subprocess
root=Path(__file__).resolve().parent.parent
pages=sorted(p for p in root.rglob("*.html") if ".git" not in p.parts and "build" not in p.relative_to(root).parts)
legacy={"archive.html","404.html","work/gdk/index.html","writing/how-gdk-remembers.html","writing/how-gdk-counts.html"}
class Doc(HTMLParser):
 def __init__(self): super().__init__();self.ids=[];self.refs=[];self.h1=0;self.title=False;self.title_text="";self.skip=0;self.terms=[];self.robots=""
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag in ("script","style"):self.skip+=1
  if "id" in a:self.ids.append(a["id"])
  if tag=="h1":self.h1+=1
  if tag=="title":self.title=True
  if tag=="meta" and a.get("name")=="robots":self.robots=a.get("content","")
  for k in ("href","src","poster"):
   if k in a:self.refs.append(a[k])
  for k in ("alt","aria-label","title","content","placeholder"):
   if a.get(k) and re.search(r"\bGDK\b",a[k],re.I):self.terms.append(a[k])
 def handle_endtag(self,tag):
  if tag=="title":self.title=False
  if tag in ("script","style"):self.skip-=1
 def handle_data(self,data):
  if self.title:self.title_text+=data
  if not self.skip and re.search(r"\bGDK\b",data,re.I):self.terms.append(data)
docs={}
for p in pages:
 d=Doc();d.feed(p.read_text());docs[p.resolve()]=d
issues=[];refs=0
for p,d in docs.items():
 label=str(p.relative_to(root))
 if d.h1!=1:issues.append(f"{label}: h1 count {d.h1}")
 if d.terms and label!="archive.html":issues.append(f"{label}: employer-specific terminology")
 if label not in legacy and "noindex" in d.robots:issues.append(f"{label}: production noindex")
 dup=[x for x,n in Counter(d.ids).items() if n>1]
 if dup:issues.append(f"{label}: duplicate IDs {dup}")
 for raw in d.refs:
  u=urlparse(raw)
  if u.scheme or u.netloc:continue
  refs+=1
  target=(root/u.path.lstrip("/") if u.path.startswith("/") else p.parent/unquote(u.path)) if u.path else p
  if target.is_dir():target=target/"index.html"
  if not target.exists():issues.append(f"{label}: missing {raw}");continue
  if u.fragment and target.resolve() in docs and unquote(u.fragment) not in docs[target.resolve()].ids:issues.append(f"{label}: missing anchor {raw}")
for a in ["top","work","open-source","principles","writing","now","hire"]:
 if a not in docs[(root/"index.html").resolve()].ids:issues.append(f"Missing legacy root anchor {a}")
# Baseline from the existing public site before the redesign, not the mutable HEAD.
baseline="637764c16b813a00a940e385bfc2562c8105d752"
for name in ("knowledge-graph-that-checks-itself","mcp-surface-under-the-attention-ceiling","the-agent-that-cannot-merge"):
 p=root/"writing"/(name+".html")
 raw=subprocess.run(["git","show",baseline+":"+str(p.relative_to(root))],cwd=root,capture_output=True)
 if raw.returncode==0:
  def body(s):return s.split('<div class="body">',1)[1].split('</div>',1)[0]
  if body(raw.stdout.decode())!=body(p.read_text()):issues.append(f"Changed original essay text: {name}")
 else:issues.append("Public baseline unavailable; use a full Git history")
if issues:
 print("\n".join(issues));raise SystemExit(1)
print(f"PASS: {len(docs)} HTML routes; {refs} internal references; 3 preserved essay bodies.")
