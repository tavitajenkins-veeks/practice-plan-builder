const {chromium}=require('playwright');const D=__dirname+'/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('file:///home/user/practice-plan-builder/app/index.html');await p.waitForTimeout(800);await p.fill('#wzBody input >> nth=0','Eastside Eagles');for(let i=0;i<5;i++){await p.click('#wzNext');await p.waitForTimeout(120);}
await p.waitForTimeout(400);await p.click('.tabs [data-v=drills]');await p.waitForTimeout(300);
await p.waitForTimeout(400);
const st=()=>p.evaluate(()=>{const l=document.getElementById('libList');return {filtersTop:document.querySelector('#library .filters').getBoundingClientRect().top|0, listH:l.clientHeight, scroll:l.scrollTop|0}});
console.log('top',await st());
await p.hover('#libList'); await p.mouse.wheel(0,900); await p.waitForTimeout(300); console.log('scrolled',await st());
// collapse a pinned/visible group header while scrolled
const y0=await p.evaluate(()=>{const h=[...document.querySelectorAll('#libList .grp-h')].find(h=>h.getBoundingClientRect().top>document.getElementById('libList').getBoundingClientRect().top+20);window.__k=h.dataset.k;return h.getBoundingClientRect().top|0});
await p.evaluate(()=>[...document.querySelectorAll('#libList .grp-h')].find(h=>h.dataset.k===window.__k).click()); await p.waitForTimeout(200);
const y1=await p.evaluate(()=>[...document.querySelectorAll('#libList .grp-h')].find(h=>h.dataset.k===window.__k).getBoundingClientRect().top|0);
console.log('header y before/after collapse',y0,y1, await st());
await p.evaluate(()=>[...document.querySelectorAll('#libList .grp-h')].find(h=>h.dataset.k===window.__k).click()); await p.waitForTimeout(200);
console.log('after expand', await p.evaluate(()=>[...document.querySelectorAll('#libList .grp-h')].find(h=>h.dataset.k===window.__k).getBoundingClientRect().top|0));
await p.click('#libStatus a:has-text("Collapse all")'); await p.waitForTimeout(200); console.log('collapse all',await st());
await p.mouse.wheel(0,500); await p.waitForTimeout(200); console.log('wheel after collapse',await st());
await p.click('#libStatus a:has-text("Expand all")'); await p.mouse.wheel(0,1500); await p.waitForTimeout(300);
await p.screenshot({path:D+'8-frozen.png'}); console.log('end',await st());
console.log('errors',e);await b.close();})();
