const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const e=[];
for (const url of ['http://localhost:8766/designer-orig.html','http://localhost:8765/designer.html']){
const p=await b.newPage({viewport:{width:1300,height:950}});p.on('pageerror',x=>e.push(x.message));p.on('console',m=>{if(m.type()==='error'&&!/fonts\.g/.test(m.text()))e.push(m.text())});
await p.goto(url);await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(1200);
await p.click('aside .pk-btn:has-text("Paths")');await p.click('aside [data-mode=line]');
const bb=await p.locator('#cv').boundingBox();
await p.mouse.move(bb.x+150,bb.y+150);await p.mouse.down();await p.mouse.move(bb.x+300,bb.y+250,{steps:6});await p.mouse.move(bb.x+450,bb.y+150,{steps:6});await p.mouse.up();
await p.waitForTimeout(400);
let st=await p.evaluate(()=>JSON.parse(localStorage.getItem('drillmaker-v1')));const ln=st.paths.find(x=>x.t==='line');
console.log(url.split('/').pop(),'line',!!ln,'straight',ln&&Math.abs(ln.cx-(ln.x1+ln.x2)/2)<0.01&&Math.abs(ln.cy-(ln.y1+ln.y2)/2)<0.01);
// select it and colour it
await p.mouse.click(bb.x+300,bb.y+150);await p.waitForTimeout(200);
console.log(' inspector',await p.locator('#insp').innerText().then(t=>t.slice(0,40).replace(/\n/g,' ')));
await p.click('#insp [data-v="#d6312b"]');await p.waitForTimeout(400);
st=await p.evaluate(()=>JSON.parse(localStorage.getItem('drillmaker-v1')));console.log(' color',st.paths.find(x=>x.t==='line').color);
// drag an end: stays straight
await p.mouse.move(bb.x+450,bb.y+150);await p.mouse.down();await p.mouse.move(bb.x+480,bb.y+300,{steps:5});await p.mouse.up();await p.waitForTimeout(400);
st=await p.evaluate(()=>JSON.parse(localStorage.getItem('drillmaker-v1')));const l2=st.paths.find(x=>x.t==='line');
console.log(' still straight',Math.abs(l2.cx-(l2.x1+l2.x2)/2)<0.01,Math.round(l2.y2));
await p.screenshot({path:'line-'+url.split('/').pop()+'.png'});
await p.click('#playRow [data-play]');await p.waitForTimeout(1500);
await p.click('#export');await p.waitForTimeout(1500);
console.log(' export modal',await p.evaluate(()=>!document.getElementById('modal').hidden));
await p.close();}
console.log('errors',e);await b.close();})();
