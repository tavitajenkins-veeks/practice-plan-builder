(function(){
 const seed=window.__seed;
 const S0=[[],['','The Standard - East Boise Way'],['','1. 100% Effort Everyday, Every Play'],['','2. Stay positive, baseball is not easy'],['','3. Respond - Good Sport, Next Play'],[],['','1 Hr Workouts'],['','Phase','Area of Focus','Drill / Activity','Details & Instructions','Link']].concat(seed.map(r=>[''].concat(r)));
 const book={sheets:[{sheetId:0,title:'Sheet1',rows:S0}]}; window.__book=book;
 const L=s=>s.split('').reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)-1;
 function parse(range){ const m=range.match(/^'((?:[^']|'')*)'!([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/); const t=m[1].replace(/''/g,"'"); return {sh:book.sheets.find(s=>s.title===t), c1:L(m[2]), r1:+m[3]-1, c2:m[4]?L(m[4]):L(m[2]), r2:m[5]?+m[5]-1:+m[3]-1}; }
 function trim(rows){ rows=rows.map(r=>{r=r.slice();while(r.length&&(r[r.length-1]===''||r[r.length-1]==null))r.pop();return r;}); while(rows.length&&!rows[rows.length-1].length)rows.pop(); return rows; }
 const tools={
  get_spreadsheet:()=>({content:{sheets:book.sheets.map(s=>({properties:{sheetId:s.sheetId,title:s.title}}))}}),
  get_values:({range})=>{const p=parse(range); if(!p.sh) throw {code:'tool_error',message:'Unable to parse range'}; const out=[]; for(let r=p.r1;r<=Math.min(p.r2,p.sh.rows.length-1);r++){const row=p.sh.rows[r]||[];out.push(row.slice(p.c1,p.c2+1).map(v=>v==null?'':v));} return {range,values:trim(out)};},
  update_values:({range,values})=>{const p=parse(range); values.forEach((row,i)=>{const r=p.r1+i; while(p.sh.rows.length<=r)p.sh.rows.push([]); row.forEach((v,j)=>{const a=p.sh.rows[r]; while(a.length<p.c1+j)a.push(''); a[p.c1+j]=v;});}); return {updatedCells:1};},
  insert_dimension:({sheetId,startIndex})=>{book.sheets.find(s=>s.sheetId===sheetId).rows.splice(startIndex,0,[]); return {};},
  update_spreadsheet:({requests})=>{requests.forEach(q=>{ if(q.addSheet) book.sheets.push({sheetId:book.sheets.length*111,title:q.addSheet.properties.title,rows:[]}); if(q.moveDimension){const m=q.moveDimension, sh=book.sheets.find(s=>s.sheetId===m.source.sheetId), n=m.source.endIndex-m.source.startIndex; let dst=m.destinationIndex; const moved=sh.rows.splice(m.source.startIndex,n); if(dst>m.source.startIndex) dst-=n; sh.rows.splice(dst,0,...moved);} if(q.deleteDimension){const r=q.deleteDimension.range; book.sheets.find(s=>s.sheetId===r.sheetId).rows.splice(r.startIndex,r.endIndex-r.startIndex);} }); return {};},
 };
 window.__calls=[];
 const mcp={callTool:(srv,t,input)=>new Promise((res,rej)=>setTimeout(()=>{window.__calls.push(t); try{ if(srv!=='Google Sheets') throw {code:'not_in_manifest'}; res({payload:JSON.parse(JSON.stringify(tools[t](JSON.parse(JSON.stringify(input)))))}); }catch(e){rej(e.code?e:{code:'tool_error',message:String(e)});}},20))};
 const sample=async()=>({text:''}); sample.json=async(p)=>({phase:'Breakout Sessions',area:'Fielding (Infield)',name:'Knee Field & Throw',details:'Start on one knee...',suggestedMinutes:8,confidence:'high'});
 const downloads={save:async({filename,data})=>{window.__saved={filename,size:data.size}; window.__blob=data;return {status:'saved'};}};
 window.claude={use:n=>new Promise(r=>setTimeout(()=>r({mcp,sample,downloads}[n]||null),10))};
})();
