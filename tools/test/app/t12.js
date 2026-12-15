const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const e=[];
p.on('pageerror',x=>e.push(x.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts\.g/.test(m.text()))e.push(m.text())});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(800);await p.fill('#wzBody input >> nth=0','T');for(let i=0;i<5;i++){await p.click('#wzNext');await p.waitForTimeout(120);}
await p.waitForTimeout(400);
console.log('drill',await p.evaluate(()=>{const d=drillById('b-dynamic-stretches');return [d.phase,d.area,d.image]}));
await p.click('.tabs [data-v=drills]');await p.click('#filtBtn');await p.click('#libQuick .qf:has-text("With a diagram")');await p.click('#q');;await p.waitForTimeout(200);
console.log('thumbs',await p.locator('#libList .thumb').count(),await p.evaluate(()=>[...document.querySelectorAll('#libList .thumb img')].map(i=>i.naturalWidth)));
await p.click('.tabs [data-v=diagram]');await p.waitForTimeout(1500);
const f=p.frame({url:/designer/});
await f.click('aside .pk-btn:has-text("Warm-ups")');await f.click('aside [data-tpl=u-dynstretch]');await p.waitForTimeout(400);
console.log('template',await f.evaluate(()=>document.getElementById('title').value));
await p.screenshot({path:'d-dyn.png'});
console.log('errors',e);await b.close();})();
