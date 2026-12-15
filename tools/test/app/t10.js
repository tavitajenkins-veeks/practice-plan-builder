const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900},acceptDownloads:true});const e=[];p.on('pageerror',x=>e.push(x.message));p.on('console',m=>{if(m.type()==='error')e.push(m.text())});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(800);await p.fill('#wzBody input >> nth=0','T');for(let i=0;i<5;i++){await p.click('#wzNext');await p.waitForTimeout(120);}
await p.waitForTimeout(400);await p.click('.tabs [data-v=drills]');await p.waitForTimeout(300);
console.log('thumbs',await p.locator('#libList .thumb').count());
await (async()=>{await p.click('#filtBtn');await p.click('#libQuick .qf:has-text("With a diagram")');await p.click('#q');})();await p.waitForTimeout(200);console.log('filtered rows',await p.locator('#libList .drill').count());
await p.click('#libList .drill:has-text("Double-Play") .thumb');await p.waitForTimeout(200);await p.click('#dvModal .dv-img');await p.waitForTimeout(300);
console.log('viewer',await p.evaluate(()=>[document.getElementById('imgModal').classList.contains('open'),document.getElementById('ivTitle').textContent,document.getElementById('ivImg').naturalWidth]));
await p.screenshot({path:'v-viewer.png'});await p.click('#imgModal .mf button');await p.click('#dvModal .dv-x');
await p.click('#libList .drill:has-text("Double-Play") .add-btn');await p.waitForTimeout(200);
// new drill with uploaded image
await (async()=>{await p.click('.add-main');await p.click('#addMenu button:has-text("Write a drill")');})();await p.waitForTimeout(200);
await p.setInputFiles('#dImgIn','/tmp/claude-0/s/885926439145/scratchpad/field.png');await p.waitForTimeout(500);
console.log('preview',await p.locator('#dImgPrev img').count(),await p.textContent('#dImgPick'));
await p.screenshot({path:'v-editor.png'});
await p.selectOption('#dAreaSel',{index:1});await p.fill('#dName','Bucket Relay');await p.click('#dSave');await p.waitForTimeout(400);
const mine=await p.evaluate(()=>{const d=S.drills.find(d=>d.name==='Bucket Relay');return d&&d.image.slice(0,22)+' '+d.image.length});console.log('saved image',mine);
await p.click('.tabs [data-v=practice]');await p.waitForTimeout(300);
console.log('toggle',await p.locator('.it-pic .pic-tg input').count());
await p.check('.it-pic .pic-tg input');await p.waitForTimeout(300);
console.log('plan img',await p.locator('.it-pic .it-img img').count(),'doc has img',await p.evaluate(()=>/class="im"><img/.test(planDoc().body)));
await p.screenshot({path:'v-plan.png',fullPage:true});console.log(await p.evaluate(()=>[JSON.stringify(S.plan.blocks.map(b=>b.items.map(i=>i.name+i.showImg))),(localStorage['ppb:doc:draft']||'').slice(0,300)]));console.log('stored before pdf',await p.evaluate(()=>/showImg":true/.test(localStorage['ppb:doc:draft']||'')));
const [dl]=await Promise.all([p.waitForEvent('download',{timeout:30000}),p.click('#pdfBtn')]);await dl.saveAs('plan.pdf');console.log('pdf ok',await p.evaluate(()=>/showImg":true/.test(localStorage['ppb:doc:draft']||'')));
// remove image from built-in via editor, persists after reload
await p.reload();await p.waitForTimeout(900);console.log('after reload showImg',await p.evaluate(()=>S.plan.blocks.some(b=>b.items.some(i=>i.showImg))),await p.locator('.it-pic .it-img').count());
await p.click('.tabs [data-v=drills]');await p.waitForTimeout(300);
await p.click('#libList .drill:has-text("Double-Play Feed") .info');await p.click('#dvFoot button:has-text("Edit")');await p.waitForTimeout(200);await p.click('#dImgDel');await p.click('#dSave');await p.waitForTimeout(400);
console.log('after remove: plan pics',await p.evaluate(()=>[S.plan.blocks.some(b=>b.items.some(i=>i.showImg)),document.querySelectorAll('#libList .thumb').length]));
console.log('errors',e);await b.close();})();
