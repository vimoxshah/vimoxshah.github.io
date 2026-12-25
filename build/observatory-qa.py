#!/usr/bin/env python3
"""Static checks for the new routes, preserved legacy anchors and link integrity."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse,unquote
from collections import Counter
import re, subprocess
root=Path(__file__).resolve().parent.parent
pages=[root/"index.html",root/"archive.html",root/"404.html"]+list((root/"work").rglob("*.html"))+[(root/x/"index.html") for x in ("lab","writing","about","now","contact","hire")]+list((root/"writing").glob("*.html"))
pages=sorted(set(pages))
class Doc(HTMLParser):
 def __init__(self,path): super().__init__();self.path=path;self.ids=[];self.refs=[];self.h1=0;self.title=False;self.title_text=""
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if "id" in a:self.ids.append(a["id"])
  if tag=="h1":self.h1+=1
  if tag=="title":self.title=True
  for k in ("href","src"):
   if k in a:self.refs.append(a[k])
 def handle_endtag(self,tag):
  if tag=="title":self.title=False
 def handle_data(self,data):
  if self.title:self.title_text+=data
docs={}
for p in pages:
 d=Doc(p);d.feed(p.read_text());docs[p.resolve()]=d
issues=[]
for p,d in docs.items():
 label=str(p.relative_to(root)); 
 if d.h1!=1:issues.append(f"{label}: h1 count {d.h1}")
 dup=[x for x,n in Counter(d.ids).items() if n>1]
 if dup:issues.append(f"{label}: duplicate IDs {dup}")
 for raw in d.refs:
  u=urlparse(raw)
  if u.scheme or u.netloc:continue
  target=(root/u.path.lstrip("/") if u.path.startswith("/") else p.parent/unquote(u.path)) if u.path else p
  if target.is_dir():target=target/"index.html"
  if not target.exists():issues.append(f"{label}: missing {raw}");continue
  if u.fragment and target.resolve() in docs and unquote(u.fragment) not in docs[target.resolve()].ids:issues.append(f"{label}: missing anchor {raw}")
 titles=[x.title_text for x in docs.values()]
 if len(titles)!=len(set(titles)): issues.append("Duplicate titles")
old=["#top","#work","#open-source","#principles","#writing","#now","#hire"]
for a in old:
 if a[1:] not in docs[(root/"index.html").resolve()].ids:issues.append(f"Missing legacy root anchor {a}")
for p in (root/"writing").glob("*.html"):
 if p.name=="index.html":continue
 original=subprocess.run(["git","show","HEAD:"+str(p.relative_to(root))],cwd=root,capture_output=True).stdout
 old=original.decode();new=p.read_text()
 def body(s):return s.split('<div class="body">',1)[1].split('</div>',1)[0]
 if body(old)!=body(new):issues.append(f"Changed original essay text: {p.name}")
if issues:
 print("\n".join(dict.fromkeys(issues)));raise SystemExit(1)
print(f"PASS: {len(docs)} pages, {sum(len(d.refs) for d in docs.values())} link/media references, legacy anchors and three preserved original essay bodies.")
