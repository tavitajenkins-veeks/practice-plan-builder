const {chromium}=require('playwright');
const APP='file:///home/user/practice-plan-builder/app/index.html', D=__dirname+'/ri/';
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:900},acceptDownloads:true});
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
await p.goto(APP); await p.waitForTimeout(800);
await p.fill('#wzBody input >> nth=0','Eastside Eagles');
for (let i=0;i<5;i++){ await p.click('#wzNext'); await p.waitForTimeout(150); }
await p.click('.tabs [data-v=roster]'); await p.waitForTimeout(200);
await p.screenshot({path:D+'1-empty.png'});
// template download
await p.click('text=⬆ Upload a roster file');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('text=Download a template')]); console.log('template', dl.suggestedFilename());
// CSV
await p.setInputFiles('#riFileIn',D+'roster.csv'); await p.waitForTimeout(400);
console.log('csv map', JSON.stringify(await p.evaluate(()=>[RI.header,RI.map])), await p.textContent('#riGo'));
await p.screenshot({path:D+'2-csv.png'});
await p.click('#riGo'); await p.waitForTimeout(800);
console.log('after csv', JSON.stringify(await p.evaluate(()=>S.players.map(x=>[x.num,x.first,x.last,x.pos.join('/'),x.bats,x.throws,x.grade,x.guardian,x.phone,x.email]))));
// XLSX with update
await p.click('text=⬆ Import roster'); await p.setInputFiles('#riFileIn',D+'roster.xlsx'); await p.waitForTimeout(800);
console.log('xlsx map', JSON.stringify(await p.evaluate(()=>[RI.header,RI.map])), await p.textContent('#riGo'), await p.textContent('.ri-sum'));
await p.screenshot({path:D+'3-xlsx.png'});
await p.click('#riGo'); await p.waitForTimeout(800);
console.log('toast', await p.textContent('#toast'));
// paste, no header, tab separated
await p.click('text=⬆ Import roster');
await p.fill('#riText','9\tRiley Park\tP, 3B\n14\tDrew Kim\tCF\n'); await p.dispatchEvent('#riText','input'); await p.waitForTimeout(200);
console.log('paste map', JSON.stringify(await p.evaluate(()=>[RI.header,RI.map])), await p.textContent('#riGo'));
await p.click('#riGo'); await p.waitForTimeout(600);
await p.reload(); await p.waitForTimeout(1200);
console.log('after reload', JSON.stringify(await p.evaluate(()=>S.players.map(x=>[x.num,x.first,x.last,x.pos.join('/'),x.bats,x.throws,x.grade,x.notes]))));
await p.click('.tabs [data-v=roster]'); await p.waitForTimeout(200); await p.screenshot({path:D+'4-roster.png'});
console.log('errors',errs); await b.close();
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
