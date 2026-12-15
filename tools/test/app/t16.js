// Drill Designer copy: new equipment + straight line still work
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:950}});const e=[];
p.on('pageerror',x=>e.push(x.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts\.g/.test(m.text()))e.push(m.text())});
await p.goto('http://localhost:8765/designer.html');await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(1200);
await p.click('aside .pk-btn:has-text("Equipment")');
const eq=await p.locator('aside .pk-list [data-add]').evaluateAll(b=>b.map(x=>x.dataset.add));console.log('equipment',eq.join(','));
for(const k of ['bat','glove','helmet','fence','bench']){await p.evaluate(k=>document.querySelector('aside [data-add='+k+']').click(),k);await p.waitForTimeout(80);}
await p.click('aside .pk-btn:has-text("Paths")');await p.click('aside [data-mode=line]');const bb=await p.locator('#cv').boundingBox();
await p.mouse.move(bb.x+100,bb.y+120);await p.mouse.down();await p.mouse.move(bb.x+400,bb.y+120,{steps:6});await p.mouse.up();await p.waitForTimeout(400);
const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('drillmaker-v1')));
console.log('items',st.items.filter(i=>['bat','glove','helmet','fence','bench'].includes(i.k)).length,'line',st.paths.some(x=>x.t==='line'));
await p.click('#export');await p.waitForTimeout(1200);console.log('export',await p.evaluate(()=>!document.getElementById('modal').hidden));
console.log('errors',e);await b.close();})();
