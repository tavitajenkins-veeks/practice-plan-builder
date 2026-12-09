const {chromium}=require('playwright');
const APP='file:///home/user/practice-plan-builder/app/index.html';
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:900},acceptDownloads:true});
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
await p.goto(APP); await p.waitForTimeout(600);
await p.fill('#wzBody input >> nth=0','Eastside Eagles'); await p.fill('#wzBody input >> nth=1','10U');
await p.click('#wzNext'); await p.setInputFiles('#wzBody input[type=file]','/home/user/practice-plan-builder/assets/eb-badge-cutout.png'); await p.waitForTimeout(500);
await p.click('#wzNext'); await p.fill('.coach-row input >> nth=0','Jordan Smith');
for (let i=0;i<3;i++){ await p.click('#wzNext'); await p.waitForTimeout(150); }
await p.waitForTimeout(500);
// roster via UI
await p.click('.tabs [data-v=roster]'); await p.waitForTimeout(200);
await p.click('text=+ Add your first player');
await p.fill('#plFirst','Mason'); await p.fill('#plLast','Rivera'); await p.fill('#plNum','7');
await p.click('.poschip:has-text("SS")'); await p.click('.poschip:has-text("P")'); await p.fill('#plGuardian','Ana Rivera'); await p.fill('#plPhone','555-0101');
await p.screenshot({path:'r0.png'});
await p.click('#plAnother'); await p.waitForTimeout(300);
await p.fill('#plFirst','Liam'); await p.fill('#plLast','Chen'); await p.fill('#plNum','12'); await p.click('.poschip:has-text("C")');
await p.click('#plSave'); await p.waitForTimeout(300);
// 10 more programmatically
await p.evaluate(async()=>{
  const names=[['Noah','Patel','3',['P','1B']],['Eli','Brooks','5',['2B','SS']],['Owen','Kim','9',['CF','LF']],['Lucas','Ortiz','11',['3B','P']],['Jack','Nguyen','14',['RF']],['Henry','Diaz','17',['1B','C']],['Leo','Ward','21',['LF','RF']],['Sam','Foster','22',['2B']],['Ben','Hayes','24',[]],['Max','Cole','27',['CF','SS']]];
  for(const n of names){ const pl={id:'pl'+uid(),first:n[0],last:n[1],num:n[2],pos:n[3],bats:'R',throws:'R',grade:'10',guardian:'Parent '+n[1],phone:'555-01'+n[2],email:n[0].toLowerCase()+'@example.com',active:true,created:Date.now()}; await Store.put('players',pl); S.players.push(pl); }
  renderRoster();
});
await p.screenshot({path:'r1.png'});
// roster PDF
await p.click('text=🖨 Print roster'); const [d1]=await Promise.all([p.waitForEvent('download'),p.click('#rpPdf')]); await d1.saveAs('roster.pdf'); await p.click('#rosterPrintModal button:has-text("Cancel")');
// games
await p.click('.tabs [data-v=games]'); await p.waitForTimeout(200);
await p.click('text=+ New game'); await p.fill('#gOpp','Westside Wolves'); await p.waitForTimeout(100);
await p.click('.achip:has-text("Sam")'); await p.waitForTimeout(100);
await p.click('text=⚡ Auto-fill positions'); await p.waitForTimeout(300);
await p.screenshot({path:'g1.png',fullPage:true});
const [d2]=await Promise.all([p.waitForEvent('download'),p.click('button:has-text("Lineup card PDF")')]); await d2.saveAs('lineup.pdf');
const [d3]=await Promise.all([p.waitForEvent('download'),p.click('button:has-text("Umpire cards")')]); await d3.saveAs('umpire.pdf');
// check counts: each inning each position once
const rep=await p.evaluate(()=>{const g=S.games[0],L=lineup(g),pos=gamePositions(g);const out=[];for(let i=0;i<g.innings;i++){const c=inningCheck(g,L,pos,i);out.push(c.ok?'ok':c.text)};return {innings:out,bench:L.map(p=>playerName(p,true)+':'+counts(g,p.id).bn+'/IF'+counts(g,p.id).inf)};});
console.log(JSON.stringify(rep));
// reload persists?
await p.reload(); await p.waitForTimeout(800); console.log('after reload', await p.evaluate(()=>[S.players.length,S.games.length,S.view]));
// team tab
await p.click('.tabs [data-v=team]'); await p.waitForTimeout(200); await p.screenshot({path:'t1.png',fullPage:true});
// mobile
const m=await ctx.newPage(); await m.setViewportSize({width:390,height:844}); await m.goto(APP+'#games'); await m.waitForTimeout(800); await m.click('.gitem'); await m.waitForTimeout(400); await m.screenshot({path:'m1.png',fullPage:true});
console.log('errors',errs); await b.close();
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
