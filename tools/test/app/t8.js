const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const e=[];
for (const [vw,logo,name] of [[1300,'/home/user/practice-plan-builder/assets/eb-badge-cutout.png','desk-badge'],[1300,'/root/.claude/uploads/45a3695a-ed06-56fc-9854-7b09ea83aa70/5806c233-image.jpg','desk-wordmark'],[390,'/home/user/practice-plan-builder/assets/eb-badge-cutout.png','mob-badge'],[1300,null,'desk-nologo']]){
const p=await b.newPage({viewport:{width:vw,height:800}});p.on('pageerror',x=>e.push(x.message));
await p.goto('file:///home/user/practice-plan-builder/app/index.html');await p.waitForTimeout(700);await p.fill('#wzBody input >> nth=0','East Boise');
await p.click('#wzNext'); if(logo){await p.setInputFiles('#wzBody input[type=file]',logo);await p.waitForTimeout(600);}
for(let i=0;i<4;i++){await p.click('#wzNext');await p.waitForTimeout(150);} await p.waitForTimeout(600);
const m=await p.evaluate(()=>({hdr:document.querySelector('header.top').getBoundingClientRect().height|0,lib:document.getElementById('library').getBoundingClientRect().top|0,logo:document.getElementById('teamLogo').getBoundingClientRect().height|0}));
await p.evaluate(()=>scrollTo(0,300)); await p.waitForTimeout(100);
m.libAfterScroll=await p.evaluate(()=>document.getElementById('library').getBoundingClientRect().top|0);
console.log(name,JSON.stringify(m));
await p.evaluate(()=>scrollTo(0,0));
await p.screenshot({path:__dirname+'/'+name+'.png',clip:{x:0,y:0,width:vw,height:200}});await p.close();}
console.log('errors',e);await b.close();})();
