const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'ok  ':'FAIL')+' '+m);if(!c)fails++;};
for(const mode of ['desk','phone']){
const ctx=await b.newContext(mode=='phone'?devices['iPhone 13']:{viewport:{width:1280,height:900}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/');for(let i=0;i<5;i++){await p.fill('#wzBody input',('T'+i)).catch(()=>{});await p.click('#wzNext').catch(()=>{});}
await p.waitForTimeout(400);await p.evaluate(()=>showView('practice'));
await p.screenshot({path:`t17-${mode}-empty.png`});
await p.evaluate(()=>addCustom());await p.waitForTimeout(200);
ok(await p.locator('#blocks textarea').count()>0,mode+' custom activity has textarea');
await p.evaluate(()=>addBreak());await p.waitForTimeout(200);
const n0=await p.locator('#blocks .block').count();
await p.locator('#blocks .block').last().locator('.more-btn').click();
await p.screenshot({path:`t17-${mode}-bmenu.png`});
await p.locator('#blocks .block').last().locator('.pop.menu button:has-text("Remove")').click();await p.waitForTimeout(300);
ok(await p.locator('#blocks .block').count()==n0-1,mode+' block removed via menu');
await p.click('#pSum');ok(await p.locator('#pDetails').isVisible(),mode+' details open');
await p.fill('#pLoc','Field 7');await p.click('#pSum');
ok((await p.textContent('#pSumText')).includes('Field 7'),mode+' summary shows location');
await p.reload();await p.waitForTimeout(600);await p.evaluate(()=>showView('practice'));
ok(!(await p.locator('#pDetails').isVisible()),mode+' details stay collapsed after reload');
ok(await p.locator('#blocks textarea').count()>0,mode+' custom activity kept after reload');
console.log(mode,'errors',errs);if(errs.length)fails++;await ctx.close();}
console.log('failures',fails);await b.close();})();
