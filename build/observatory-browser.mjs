#!/usr/bin/env node
// Local app QA only; no external navigation or live-site changes.
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,mkdirSync} from 'node:fs';
import {dirname,join,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch} from './_browser.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,'build','observatory-shots');mkdirSync(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer((req,res)=>{
 let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));
 if(!p.startsWith(root+'/')&&p!==root){res.writeHead(403);res.end();return;}
 if(existsSync(p)&&statSync(p).isDirectory())p=join(p,'index.html');
 if(!existsSync(p)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream'});res.end(readFileSync(p));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await launch({args:['--no-sandbox','--disable-dev-shm-usage']});
const routes=['/','/work/','/work/gdk/','/work/tokenflow/','/work/clockwork/','/work/shipmnts/','/work/aws-migration/','/lab/','/writing/','/about/','/now/','/contact/','/writing/knowledge-graph-that-checks-itself.html'];
let passes=0;const fails=[];
const assert=(what,b)=>{if(b)passes++;else fails.push(what)};
try{
 for(const width of [1440,768,390,360]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  const p=await context.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  for(const route of routes){
   errors.length=0;await p.goto(base+route,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);
   const state=await p.evaluate(()=>({h1:document.querySelector('h1')?.textContent,overflow:document.documentElement.scrollWidth-innerWidth,missingImgs:[...document.images].filter(i=>i.complete&&!i.naturalWidth).length}));
   assert(width+' '+route+' heading',!!state.h1);
   assert(width+' '+route+' no overflow '+state.overflow,state.overflow<=1);
   assert(width+' '+route+' no failed assets '+errors.join(' | '),errors.length===0);
   assert(width+' '+route+' images',state.missingImgs===0);
   if([1440,390].includes(width)&&['/','/work/','/work/gdk/','/lab/','/about/'].includes(route))await p.screenshot({path:join(out,route.replace(/\//g,'_')+'-'+width+'.png'),fullPage:false});
   if(route==='/'||route==='/lab/'){
    const stage=p.getByRole('button',{name:'04 Evidence'});
    await stage.click();
    assert(width+' '+route+' evidence selection',await stage.getAttribute('aria-pressed')==='true');
    assert(width+' '+route+' stale notice',await p.getByRole('heading',{name:'Show what actually checks out'}).isVisible());
    await stage.press('Home');
    assert(width+' '+route+' keyboard home',await p.getByRole('button',{name:'01 Intent'}).getAttribute('aria-pressed')==='true');
    assert(width+' '+route+' one receipt',(await p.locator('.stage-receipt:visible').count())===1);
   }
   if(route==='/'&&width<=850){
    const menu=p.getByRole('button',{name:'Menu'});
    assert(width+' menu collapsed',await menu.getAttribute('aria-expanded')==='false');
    await menu.click();assert(width+' menu opens',await p.locator('#mobile-navigation').isVisible());
    await menu.press('Escape');assert(width+' menu Escape',await menu.getAttribute('aria-expanded')==='false');
   }
  }
  await context.close();
 }
 const context=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});const p=await context.newPage();
 await p.goto(base+'/',{waitUntil:'load'});
 assert('no-JS mobile navigation',await p.locator('#mobile-navigation').isVisible());
 assert('no-JS all four receipt texts',(await p.locator('.stage-receipt:visible').count())===4);
 assert('no-JS dead menu hidden',!(await p.locator('.menu-toggle').isVisible()));
 await context.close();
 const desktop=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 const p2=await desktop.newPage();await p2.goto(base+'/',{waitUntil:'load'});await p2.screenshot({path:join(out,'home-full.png'),fullPage:true});
 await desktop.close();
}finally{await browser.close();server.close();}
console.log(passes+' checks passed; '+fails.length+' failed.');for(const f of fails)console.log('FAIL '+f);
if(fails.length)process.exit(1);
