// Drills tab: search, phases/areas, filters menu, favorites via the drill card, groups, station mode, plan bar
const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const e=[];let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m)}else console.log('ok  ',m)};
for (const [name,opts] of [['desk',{viewport:{width:1300,height:900}}],['phone',devices['iPhone 13']]]){
const p=await b.newPage(opts);p.on('pageerror',x=>e.push(x.message));p.on('console',m=>{if(m.type()==='error')e.push(m.text())});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(800);await p.fill('#wzBody input >> nth=0','T');for(let i=0;i<5;i++){await p.click('#wzNext');await p.waitForTimeout(120);}
await p.waitForTimeout(2600);await p.click('.tabs [data-v=drills]');await p.waitForTimeout(300);
const rows=()=>p.locator('#libList .drill').count();
const all=await rows();ok(all===47,name+' all drills listed ('+all+')');
ok(await p.evaluate(()=>document.getElementById('libStatus').hidden),name+' no status line when nothing is filtered');
// search
await p.fill('#q','grounder');await p.waitForTimeout(200);const n1=await rows();
ok(n1>0&&n1<all&&await p.locator('#libList mark').count()>0,name+' search narrows + highlights ('+n1+')');
ok((await p.textContent('#libStatus')).includes('of 47'),name+' status shows count');
await p.click('#qClear');await p.waitForTimeout(150);ok(await rows()===all,name+' clear search');
// phase + area
await p.click('#libPhases .ptab:has-text("Skill Stations")');await p.waitForTimeout(150);
ok(await rows()===30,name+' phase tab');
ok(await p.locator('#libAreas .achip2').count()>3,name+' area chips appear for a phase');
await p.click('#libAreas .achip2:has-text("Hitting")');await p.waitForTimeout(150);ok(await rows()===7,name+' area chip');
await p.click('#libPhases .ptab:has-text("All")');await p.waitForTimeout(150);
ok(await p.locator('#libAreas .achip2').count()===0,name+' area chips hide on All');
// favorite through the card
await p.click('#libList .drill:has-text("Wall Ball") .info');await p.waitForTimeout(200);
ok(await p.evaluate(()=>document.getElementById('dvModal').classList.contains('open')),name+' card opens');
await p.click('#dvFoot button:has-text("Favorite")');await p.waitForTimeout(150);
ok((await p.textContent('#dvFoot')).includes('★ Favorite'),name+' card shows starred');
await p.click('#dvModal .dv-x');await p.waitForTimeout(100);
ok(await p.locator('#libList .drill:has-text("Wall Ball") .marks .fav').count()===1,name+' row shows ★');
await p.click('#filtBtn');await p.click('#libQuick .qf:has-text("Favorites")');await p.waitForTimeout(150);
ok(await rows()===1&&(await p.textContent('#filtN'))==='1',name+' favorites filter + badge');
await p.click('#q');await p.waitForTimeout(100);ok(await p.evaluate(()=>document.getElementById('libQuick').hidden),name+' filters menu closes');
await p.click('#libStatus a');await p.waitForTimeout(150);ok(await rows()===all&&!(await p.textContent('#filtN')),name+' clear resets');
// collapse a group, it stays collapsed after reload
await p.click('#libList .grp-h:has-text("Hitting")');await p.waitForTimeout(150);ok(await rows()===40,name+' collapse group');
// add + station mode
await p.click('#libList .drill:has-text("Wall Ball") .add-btn');await p.waitForTimeout(150);
ok(await p.locator('#libList .drill.used').count()===1&&(await p.textContent('#planBar')).includes('1 drill'),name+' add marks row + plan bar');
await p.click('#planBar .pb-go');await p.waitForTimeout(200);ok(await p.evaluate(()=>S.view)==='practice',name+' plan bar opens practice');
await p.evaluate(()=>addStations());await p.waitForTimeout(250);
ok(await p.evaluate(()=>S.view)==='drills'&&(await p.textContent('#planBar')).includes('Adding stations'),name+' station mode bar');
await p.reload();await p.waitForTimeout(1200);await p.click('.tabs [data-v=drills]');await p.waitForTimeout(250);
ok(await rows()===40,name+' collapsed group kept after reload');
ok(await p.evaluate(()=>isFav('b-wall-ball')||S.favs.length===1),name+' favorite kept after reload');
await p.screenshot({path:'t15-'+name+'.png'});await p.close();}
console.log('errors',e,'failures',fail);await b.close();})();
