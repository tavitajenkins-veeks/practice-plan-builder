const {chromium}=require('playwright');const D=__dirname+'/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1300,height:900}});const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('file:///home/user/practice-plan-builder/app/index.html');await p.waitForTimeout(800);await p.fill('#wzBody input >> nth=0','Eastside Eagles');for(let i=0;i<5;i++){await p.click('#wzNext');await p.waitForTimeout(120);}
await p.waitForTimeout(400);
const h=()=>p.evaluate(()=>[document.getElementById('library').className, document.getElementById('libList').clientHeight]);
console.log('top',await h());
await p.hover('#libList'); await p.mouse.wheel(0,600); await p.waitForTimeout(300); console.log('scrolled',await h(), await p.textContent('#libMini'));
await p.screenshot({path:D+'6-compact.png'});
await p.click('#libMini'); await p.waitForTimeout(200); console.log('expanded',await h());
await p.mouse.wheel(0,400); await p.waitForTimeout(300); console.log('scroll more',await h());
await p.evaluate(()=>{document.getElementById('libList').scrollTop=0}); await p.waitForTimeout(200); console.log('back top',await h());
await p.setViewportSize({width:390,height:844}); await p.reload(); await p.waitForTimeout(900);
await p.evaluate(()=>{document.getElementById('libList').scrollTop=500}); await p.waitForTimeout(200); await p.screenshot({path:D+'7-mobile.png'}); console.log('mobile',await h());
console.log('errors',e);await b.close();})();
