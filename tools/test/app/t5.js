const {chromium}=require('playwright');
const APP='file:///home/user/practice-plan-builder/app/index.html', D=__dirname+'/';
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:900}});
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
await p.goto(APP); await p.waitForTimeout(800);
await p.fill('#wzBody input >> nth=0','Eastside Eagles');
for (let i=0;i<5;i++){ await p.click('#wzNext'); await p.waitForTimeout(150); }
await p.waitForTimeout(500);
const cnt=async()=>p.evaluate(()=>[document.querySelectorAll('#libList .drill').length, document.querySelector('.lib-status').textContent]);
console.log('tabs', await p.$$eval('.ptab',e=>e.map(x=>x.textContent)), await cnt());
await p.screenshot({path:D+'1-all.png'});
await p.click('.ptab:has-text("Skill Stations")'); console.log('stations', await cnt(), await p.$$eval('.achip2',e=>e.map(x=>x.textContent)));
await p.click('.achip2:has-text("Hitting")'); console.log('hitting', await cnt());
await p.screenshot({path:D+'2-hitting.png'});
await p.click('#libList .drill >> nth=0 >> .star'); await p.click('#libList .drill >> nth=2 >> .star');
await p.click('.ptab:has-text("All")'); await p.click('.qf:has-text("Favorites")'); console.log('favs', await cnt());
await p.click('.qf:has-text("Favorites")');
await p.fill('#q','ground'); await p.dispatchEvent('#q','input'); console.log('search', await cnt(), await p.$$eval('#libList mark',e=>e.length));
await p.screenshot({path:D+'3-search.png'});
await p.click('#qClear'); console.log('cleared', await cnt());
await p.click('.lib-status a:has-text("Collapse all")'); console.log('collapsed', await cnt(), await p.$$eval('.grp-h',e=>e.length));
await p.click('.grp-h >> nth=3'); console.log('opened one', await cnt());
await p.screenshot({path:D+'4-collapsed.png'});
await p.reload(); await p.waitForTimeout(1000);
console.log('after reload favs', await p.evaluate(()=>S.favs.length), await cnt());
await p.setViewportSize({width:390,height:844}); await p.waitForTimeout(200); await p.screenshot({path:D+'5-mobile.png'});
console.log('errors',errs); await b.close();
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
