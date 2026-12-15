// shared harness: loads the local app (port 3123) with a theme folder injected, measures main-thread busy %
const { chromium } = require('playwright'); const fs=require('fs'), path=require('path');
const APP=process.env.APP_URL||'http://localhost:3123'; if(/railway/.test(APP)) process.exit(1);
const CSS=["kit.css","npad.css","npad4.css","village.css","gifts.css","quality.css"];
const JS=["kit.js","npad-art.js","npad4-art.js","npad.js","candy.js","village-art.js","village.js","gifts.js","quality.js","opt.js","boot.js"];
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function open(b,{dir,dev='desktop',quality='full',css=CSS,js=JS}){
  const phone=dev==='phone'; const ctx=await b.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:860},isMobile:phone,deviceScaleFactor:phone?3:1});
  await ctx.addInitScript((q)=>localStorage.setItem('xk-quality',q),quality);
  if (dir) { await ctx.route('**/__xk/*',r=>{const f=path.join(dir,path.basename(new URL(r.request().url()).pathname)); r.fulfill({status:200,contentType:f.endsWith('.css')?'text/css':'text/javascript',body:fs.existsSync(f)?fs.readFileSync(f):''});});
    await ctx.route(APP+'/',async r=>{const res=await r.fetch(); let h=await res.text(); h=h.replace('</head>',css.map(f=>`<link rel="stylesheet" href="/__xk/${f}">`).join('')+'</head>').replace('</body>',js.map(f=>`<script src="/__xk/${f}"></script>`).join('')+'</body>'); r.fulfill({response:res,body:h});}); }
  const p=await ctx.newPage(); const cdp=await ctx.newCDPSession(p); await cdp.send('Performance.enable');
  if (phone) await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await p.goto(APP+'/'); if(dir) await p.waitForSelector('.n-scene',{timeout:30000}).catch(()=>{}); await sleep(4000);
  const task=async()=>(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='TaskDuration').value;
  const busy=async(sec=6)=>{ await sleep(1000); const a=await task(); await sleep(sec*1000); const z=await task(); return +(((z-a)/sec)*100).toFixed(1); };
  return {ctx,p,cdp,busy};
}
// the theme's current file list, read from a preview.mjs (its FILES = { css: [...], js: [...] }) at run time, so new files are picked up
function themeFiles(previewMjs){ try{ const t=fs.readFileSync(previewMjs,'utf8'); const arr=(k)=>{const m=new RegExp('\\b'+k+'\\s*[:=]\\s*\\[([^\\]]*)\\]','i').exec(t); return m?[...m[1].matchAll(/["']([^"']+)["']/g)].map(x=>x[1]):null;}; const css=arr('css'), js=arr('js'); if(css&&js) return {css,js}; }catch(e){} return {css:CSS,js:JS}; }
module.exports={open,sleep,CSS,JS,themeFiles};
