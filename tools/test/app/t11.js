const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const e=[];
p.on('pageerror',x=>e.push(x.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts\.g/.test(m.text()))e.push(m.text())});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(800);await p.fill('#wzBody input >> nth=0','T');for(let i=0;i<5;i++){await p.click('#wzNext');await p.waitForTimeout(120);}
await p.waitForTimeout(400);await p.click('.tabs [data-v=diagram]');await p.waitForTimeout(1500);
const fr=p.frameLocator('#dgFrame');
console.log('frame title',await fr.locator('#title').inputValue(),'toDrill visible',await fr.locator('#toDrill').isVisible());
await p.screenshot({path:'d-desk.png'});
await fr.locator('#toDrill').click();await p.waitForTimeout(500);
console.log('modal',await p.evaluate(()=>[document.getElementById('dgModal').classList.contains('open'),document.getElementById('dgmSel').value]));
await p.click('#dgModal .primary');await p.waitForTimeout(700);
console.log('editor',await p.evaluate(()=>[document.getElementById('drillModal').classList.contains('open'),document.getElementById('dName').value,(S.editImg||'').slice(0,22)]));
await p.click('#dSave');await p.waitForTimeout(500);
console.log('saved',await p.evaluate(()=>{const d=drillById('b-dp-feed');return d.image.slice(0,22)+' '+d.image.length}));
// new drill path
await fr.locator('#title').fill('Cutoff relay');await fr.locator('#notes').fill('x').catch(()=>{});
await fr.locator('#toDrill').click();await p.waitForTimeout(500);
console.log('sel for new',JSON.stringify(await p.inputValue('#dgmSel')));
await p.click('#dgModal .primary');await p.waitForTimeout(700);
console.log('new editor',await p.evaluate(()=>[document.getElementById('dmTitle').textContent,document.getElementById('dName').value,!!S.editImg]));
await p.click('#drillModal .mf button:has-text("Cancel")');
// draw-one from editor
await p.click('.tabs [data-v=drills]');await p.click('#libList .drill >> nth=0 >> .info');await p.click('#dvFoot button:has-text("Edit")');await p.click('text=✏️ Draw one');await p.waitForTimeout(300);
console.log('draw one -> view',await p.evaluate(()=>[S.view,DG.target]));
// iframe storage separate
console.log('frame storage keys',await p.evaluate(()=>Object.keys(localStorage).filter(k=>/drillmaker/.test(k))));
const ph=await b.newPage({...devices['iPhone 13']});ph.on('pageerror',x=>e.push('ph '+x.message));
await ph.goto('http://localhost:8765/index.html#diagram');await ph.waitForTimeout(800);await ph.fill('#wzBody input >> nth=0','T');for(let i=0;i<5;i++){await ph.click('#wzNext');await ph.waitForTimeout(120);}
await ph.waitForTimeout(300);await ph.click('.tabs [data-v=diagram]');await ph.waitForTimeout(1500);await ph.screenshot({path:'d-phone.png'});
console.log('phone scroll',await ph.evaluate(()=>[document.documentElement.scrollHeight,innerHeight]));
console.log('errors',e);await b.close();})();
