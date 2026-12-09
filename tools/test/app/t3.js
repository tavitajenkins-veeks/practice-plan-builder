const {chromium}=require('playwright');
const APP='file:///home/user/practice-plan-builder/app/_claude-test.html';
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1300,height:900}});
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('pageerror: '+e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
await p.goto(APP); await p.waitForTimeout(800);
console.log('mode', await p.evaluate(()=>Store.mode));
await p.fill('#wzBody input >> nth=0','Eastside Eagles'); await p.click('#wzNext');
await p.setInputFiles('#wzBody input[type=file]','/home/user/practice-plan-builder/assets/eb-badge-cutout.png'); await p.waitForTimeout(500);
await p.click('#wzNext'); await p.fill('.coach-row input >> nth=0','Jordan Smith');
for (let i=0;i<3;i++){ await p.click('#wzNext'); await p.waitForTimeout(150); }
await p.waitForTimeout(600);
await p.click('.plan-actions button:has-text("Auto-fill")'); await p.waitForTimeout(200);
await p.click('#pSave'); await p.waitForTimeout(300);
await p.click('#pdfBtn'); await p.waitForTimeout(6000);
// drill: link import via AI
await p.click('text=+ New drill'); await p.fill('#dName','Backhand drill'); await p.fill('#dLink','https://youtu.be/abc'); await p.click('#dFill'); await p.waitForTimeout(300);
await p.click('#dSave'); await p.waitForTimeout(300);
// hide a starter drill
await p.click('.drill >> nth=0 >> button[title=Hide]'); await p.click('#cfOk'); await p.waitForTimeout(300);
// players + game
await p.evaluate(async()=>{ for(let i=1;i<=11;i++){ const pl={id:'pl'+i,first:'Kid',last:'N'+i,num:String(i),pos:i==1?['P']:i==2?['C']:[],bats:'R',throws:'R',active:true}; await Store.put('players',pl); S.players.push(pl);} });
await p.click('.tabs [data-v=games]'); await p.click('text=+ New game');
await p.click('#gOpp'); await p.keyboard.type('Wolves'); await p.click('.achip >> nth=3'); await p.waitForTimeout(200);
console.log('absent after typing+click', await p.evaluate(()=>Object.keys(S.games[0].absent).length));
await p.click('text=⚡ Auto-fill positions'); await p.waitForTimeout(900);
await p.click('button:has-text("Print lineup card")'); await p.waitForTimeout(500); await p.screenshot({path:'c-preview.png'}); await p.click('#previewModal .mf button');
await p.click('button:has-text("Umpire cards")'); await p.waitForTimeout(5000);
await p.click('button:has-text("Lineup card PDF")'); await p.waitForTimeout(5000);
await p.waitForTimeout(1200);
console.log('downloads before reload', JSON.stringify(await p.evaluate(()=>window.__saved)));
await p.reload(); await p.waitForTimeout(1200);
console.log('after reload', JSON.stringify(await p.evaluate(()=>({team:S.team&&S.team.name, logo:!!S.logo, drills:S.drills.length, custom:Object.keys(S.drillDocs).length, plans:S.plans.length, players:S.players.length, games:S.games.length, draftBlocks:S.plan.blocks.length, lineupSet:Object.keys(S.games[0].def).length}))));
console.log('downloads', JSON.stringify(await p.evaluate(()=>window.__saved)));
await p.click('.tabs [data-v=team]'); await p.waitForTimeout(200); await p.screenshot({path:'c-team.png',fullPage:true});
console.log('errors',errs); await b.close();
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
