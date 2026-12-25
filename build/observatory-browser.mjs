#!/usr/bin/env node
// Local, same-origin browser QA; no external navigation or state changes.
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync,readdirSync} from 'node:fs';
import {dirname,join,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {launch} from './_browser.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.woff':'font/woff','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer((req,res)=>{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));if(!p.startsWith(root+'/')&&p!==root){res.writeHead(403);res.end();return;}if(existsSync(p)&&statSync(p).isDirectory())p=join(p,'index.html');if(!existsSync(p)){res.writeHead(404);res.end();return;}res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream'});res.end(readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
function walk(p){return readdirSync(p,{withFileTypes:true}).flatMap(e=>e.name.startsWith('.')||e.name==='build'||e.name==='node_modules'?[]:e.isDirectory()?walk(join(p,e.name)):e.name.endsWith('.html')?[join(p,e.name)]:[])}
const legacy=['/archive.html','/work/gdk/','/writing/how-gdk-remembers.html','/writing/how-gdk-counts.html'];
const routes=walk(root).map(p=>p.slice(root.length).replace(/\/index\.html$/,'/')).filter(r=>!legacy.includes(r));
const browser=await launch({args:['--no-sandbox','--disable-dev-shm-usage']});
let layouts=0;
try{
 for(const width of [360,390,768,1280]){
  const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(r.status()+' '+r.url())});
  for(const route of routes){errors.length=0;await page.goto(base+route,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);const state=await page.evaluate(()=>({h1:document.querySelectorAll('h1').length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,missing:[...document.images].filter(i=>i.complete&&!i.naturalWidth).length}));assert.equal(state.h1,1,width+' '+route);assert(state.overflow<=2,width+' '+route+' overflow '+state.overflow);assert.equal(state.missing,0,width+' '+route+' missing image');assert.deepEqual(errors,[],width+' '+route);layouts++;}
  await ctx.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'});
 await page.goto(base+'/');await page.getByRole('button',{name:'Menu'}).click();await page.getByRole('button',{name:'Menu'}).press('Escape');assert.equal(await page.getByRole('button',{name:'Menu'}).getAttribute('aria-expanded'),'false');
 await page.getByRole('button',{name:'Refresh source & retry'}).click();await page.getByRole('button',{name:'Approve simulated attempt'}).click();assert((await page.locator('[data-hero-status]').textContent()||'').includes('APPROVED'));
 await page.goto(base+'/lab/delivery/');await page.getByRole('button',{name:'Load remediated inputs →'}).click();await page.getByRole('button',{name:'Run linked retry'}).click();await page.getByRole('button',{name:'Approve attempt'}).click();await page.getByRole('tab',{name:'Receipt JSON'}).click();assert((await page.getByRole('tabpanel',{name:'Receipt JSON'}).textContent()).includes('"mergePerformed": false'));
 await page.goto(base+'/writing/');await page.getByRole('searchbox',{name:'Find an essay'}).fill('green check');assert.equal(await page.locator('#essay-count').textContent(),'1 essay');await page.getByRole('searchbox',{name:'Find an essay'}).fill('');assert.equal(await page.locator('#essay-count').textContent(),'11 essays');
 for(const [old,dest] of [['/writing/how-gdk-remembers.html','/writing/how-agents-remember.html'],['/writing/how-gdk-counts.html','/writing/how-we-measure-agent-work.html'],['/work/gdk/','/work/agent-engineering/']]){await page.goto(base+old);await page.waitForURL(base+dest);}
 console.log('PASS:',layouts,'responsive renders; menu, hero, lab, writing filters, legacy redirects.');
}finally{await browser.close();server.close();}
