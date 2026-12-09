import re
import os
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')+os.sep
html=open(P+'Index.html').read()
shim=open(P+'live-shim.js').read()
old_call=html[html.index('function call(fn){'):html.index('/* ---------------- state')]
new_call='''function call(fn){
  var args = Array.prototype.slice.call(arguments,1);
  return Promise.resolve().then(function(){ return API[fn].apply(null,args); }).catch(function(e){ throw (e instanceof Error) ? e : new Error(mcpMsg(e)); });
}
'''
html=html.replace(old_call,new_call,1)
html=html.replace('<script>\n/* ---------------- server bridge','<script>\n'+shim+'\n</script>\n<script>\n/* ---------------- server bridge',1)
html=html.replace('confirm(','askTwice(')
html=html.replace('<button onclick="openSheet()">Open sheet ↗</button>','<a id="sheetLink" href="https://docs.google.com/spreadsheets/d/1oliZviTso5ZVdDOj-aW5GvBSyNQPn7y3KvmnEfIB570/edit" target="_blank" class="btn" rel="noopener" style="border:1px solid;border-radius:8px;padding:7px 12px;text-decoration:none">Open sheet ↗</a>')
html=html.replace('<label>Optional note to help (what the drill is about, which area it belongs in)</label>','<label>What does the video or page show? (needed — Claude can’t open links from inside this page)</label>')
html=html.replace('placeholder="e.g. Infield footwork drill for backhands"','placeholder="e.g. Kneeling one-hand fielding, then stand and throw to first"')
preview='''<div class="modal-bg" id="pdfModal"><div class="modal wide"><h3>Practice plan</h3><div class="mb"><div class="hint" id="pdfNote"></div><div id="pdfPrev" style="border:1px solid var(--line);border-radius:8px;padding:28px;background:#fff;color:#1b2430"></div></div><div class="mf"><button class="primary" onclick="closeModal('pdfModal')">Close</button></div></div></div>
<div id="toast"></div>'''
html=html.replace('<div id="toast"></div>',preview,1)
extra='''<script>
var _askT={};
function askTwice(msg){ var now=Date.now(); if(_askT[msg] && now-_askT[msg]<5000){ delete _askT[msg]; return true; } _askT[msg]=now; toast(msg.replace(/\\?.*$/,'?')+' — click again to confirm'); return false; }
var _applyData=applyData;
applyData=function(d){ _applyData(d); if(d && /^https:\\/\\//.test(d.sheetUrl)) $('sheetLink').href=d.sheetUrl; };
var _openImport=openImport;
openImport=function(){ _openImport(); $('iAiNote').innerHTML = S.data && S.data.aiEnabled
  ? 'Claude writes the drill in your sheet’s style from your description. Review each one, then save it to the sheet. <b>Tip:</b> for links Claude should watch/read itself, paste them to Claude in chat and ask it to add them to your sheet.'
  : '<b style="color:var(--accent)">Claude isn’t available in this view.</b> Open this page in claude.ai, or paste the links to Claude in chat. You can still add drills by hand with “+ New drill”.'; };
function planParts(){ var h=planDocHtml(); return { css:h.match(/<style>([\\s\\S]*?)<\\/style>/)[1].replace(/@page\\{[^}]*\\}/,''), body:h.match(/<body>([\\s\\S]*)<\\/body>/)[1] }; }
function showPrev(note){ if(!S.plan.blocks.length) return toast('Add some drills first',true);
  var p=planParts(); $('pdfPrev').innerHTML='<style>'+p.css.replace(/body\\{/,'#pdfPrev{')+'</style>'+p.body; $('pdfNote').textContent=note||''; openModal('pdfModal'); }
printPlan=function(){ showPrev('Printing straight from this page isn’t possible here. Use Export PDF, then print the file.'); };
downloadPdf=function(){
  if(!S.plan.blocks.length) return toast('Add some drills first',true);
  var b=$('pdfBtn'); busy(b,true,'Building PDF…');
  var p=planParts();
  var pdfSrc='<div style="width:7.5in;background:#fff"><style>'+p.css.replace(/body\\{/,'.pdoc{')+'</style><div class="pdoc">'+p.body+'</div></div>';
  var name=fileName().replace(/[\\\\/:*?"<>|]/g,'-')+'.pdf';
  var dlP=(window.claude&&claude.use)?claude.use('downloads').catch(function(){return null;}):Promise.resolve(null);
  Promise.all([dlP, window.html2pdf ? html2pdf().set({margin:0.5, image:{type:'jpeg',quality:0.95}, html2canvas:{scale:2,backgroundColor:'#ffffff',scrollX:0,scrollY:0}, jsPDF:{unit:'in',format:'letter',orientation:'portrait'}, pagebreak:{mode:['css','legacy'], avoid:['tr','.it']}}).from(pdfSrc).outputPdf('blob') : Promise.reject(new Error('The PDF tool didn’t load. Check your connection and reload.'))])
  .then(function(r){ var dl=r[0], blob=r[1];
    if(!dl){ showPrev('Downloads aren’t available in this view, so here’s the plan to read or screenshot.'); return; }
    return dl.save({filename:name, data:blob}).then(function(){ toast('PDF saved — check your Downloads'); }, function(e){
      if(e && e.code==='declined') return toast('PDF not saved');
      if(e && e.code==='rate_limited') return toast('Another save is still open — try again in a moment', true);
      if(e && e.code==='host_unavailable') return showPrev('This app can’t save files here. Open the page in a browser on a computer to download the PDF.');
      showPrev('The PDF couldn’t be saved here, so here’s the plan instead.'); });
  }).catch(function(e){ toast(e.message||String(e),true); }).then(function(){ busy(b,false); });
};
</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
</body>'''
i=html.rfind('</body>'); html=html[:i]+extra+html[i+7:]
open(P+'live.html','w').write(html)
print(len(html))
