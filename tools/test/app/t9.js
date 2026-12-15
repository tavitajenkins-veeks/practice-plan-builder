const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const e=[];p.on('pageerror',x=>e.push(x.message));p.on('console',m=>{if(m.type()==='error')e.push(m.text())});
await p.goto('file:///home/user/practice-plan-builder/app/index.html');await p.waitForTimeout(800);await p.fill('#wzBody input >> nth=0','T');for(let i=0;i<5;i++){await p.click('#wzNext');await p.waitForTimeout(120);}
await p.waitForTimeout(400);await p.click('.tabs [data-v=drills]');await p.waitForTimeout(300);
const open=()=>p.evaluate(()=>document.getElementById('drillModal').classList.contains('open'));
// 1: no filter
await (async()=>{await p.click('.add-main');await p.click('#addMenu button:has-text("Write a drill")');})();await p.waitForTimeout(200);console.log('no filter: open',await open(),await p.inputValue('#dPhase'));
await p.selectOption('#dAreaSel',{index:1});await p.fill('#dName','Bucket Relay');await p.fill('#dDetails','Relay race with buckets.');await p.click('#dSave');await p.waitForTimeout(400);
console.log('saved', await open(), await p.evaluate(()=>S.drills.filter(d=>!d.builtin).map(d=>d.name+'|'+d.phase+'|'+d.area)));
// 2: with phase + area filter
await p.click('.ptab:has-text("Skill Stations")');await p.click('.achip2:has-text("Hitting")');
await (async()=>{await p.click('.add-main');await p.click('#addMenu button:has-text("Write a drill")');})();await p.waitForTimeout(200);console.log('filtered: open',await open(),await p.inputValue('#dPhase'),await p.evaluate(()=>{const s=document.getElementById('dAreaSel');return s?s.value:''}));
await p.fill('#dName','Soft Toss Ladder');await p.click('#dSave');await p.waitForTimeout(400);
console.log('saved2', await p.evaluate(()=>S.drills.filter(d=>!d.builtin).map(d=>d.name+'|'+d.phase+'|'+d.area)), 'visible', await p.locator('#libList .drill:has-text("Soft Toss Ladder")').count());
// 3: edit existing
await p.click('#libList .drill >> nth=0 >> .info');await p.click('#dvFoot button:has-text("Edit")');await p.waitForTimeout(200);console.log('edit open',await open());await p.click('#drillModal .mf button:has-text("Cancel")').catch(()=>{});
await p.reload();await p.waitForTimeout(900);await p.click('.tabs [data-v=drills]');await p.waitForTimeout(300);console.log('after reload',await p.evaluate(()=>S.drills.filter(d=>!d.builtin).length));
console.log('errors',e);await b.close();})();
