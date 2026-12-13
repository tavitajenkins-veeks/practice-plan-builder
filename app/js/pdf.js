/* Printable documents (practice plans, rosters, lineup cards): build once as {css, body},
 * then export to PDF, print, or show a preview where printing isn't possible. */
var Doc = (function () {
  function brand() { var t = S.team || {}; return { p: readableOnWhite((t.colors && t.colors.primary) || '#1a56a8'), a: (t.colors && t.colors.accent) || '#c62828' }; }

  function baseCss() {
    var b = brand(), tint = mix(b.p, '#ffffff', 0.9), line = mix(b.p, '#ffffff', 0.72);
    return 'body,.pdoc{font-family:Helvetica,Arial,sans-serif;color:#1b2430;font-size:11pt;margin:0}' +
      'table{border-collapse:collapse}' +
      'table.hd{width:100%;background:#eceef1;border-bottom:4pt solid ' + b.p + ';margin-bottom:8pt}table.hd td{vertical-align:middle;padding:7pt 10pt;color:#2a2a2f}' +
      'td.lg{width:1%;padding-right:2pt!important}td.lg img{height:64pt;width:auto;max-width:110pt;display:block}' +
      '.kick{font-size:8.5pt;color:' + b.p + ';font-weight:bold;text-transform:uppercase;letter-spacing:.8px;margin-bottom:2pt}' +
      'h1{font-size:21pt;line-height:1.05;margin:0 0 3pt;color:' + b.p + ';font-family:"Inter",Helvetica,Arial,sans-serif;font-weight:800;letter-spacing:-.02em}' +
      '.pmeta{font-size:9.5pt;color:#4a4f57}' +
      'td.hr{text-align:right;font-size:9pt;color:#4a4f57;white-space:nowrap}' +
      '.tint{background:' + tint + '}.bline{border-color:' + line + '}' +
      '.ft{margin-top:12px;font-size:8pt;color:#888;border-top:1px solid #ddd;padding-top:4px}';
  }
  function header(kicker, title, meta, right) {
    return '<table class="hd"><tr><td class="lg"><img src="' + esc(logoSrc()) + '" alt=""></td><td><div class="kick">' + esc(kicker) + '</div><h1>' + esc(title) + '</h1>' +
      (meta ? '<div class="pmeta">' + meta + '</div>' : '') + '</td>' + (right ? '<td class="hr">' + right + '</td>' : '') + '</tr></table>';
  }
  function footer(txt) { return '<div class="ft">' + esc((S.team && S.team.name) || '') + (txt ? ' · ' + esc(txt) : '') + '<span style="float:right">Made with The Dugout</span></div>'; }

  function preview(doc, note) {
    $('pvTitle').textContent = doc.title || 'Preview';
    $('pvNote').textContent = note || '';
    // A frame keeps the document's styles from leaking into the app
    var w = doc.landscape ? '10in' : '7.5in';
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#fff}body{padding:.5in}' + doc.css + '</style></head><body><div class="pdoc" style="width:' + w + '">' + doc.body + '</div></body></html>';
    $('pvBody').innerHTML = '<iframe class="pv-frame" title="Document preview"></iframe>';
    var f = $('pvBody').firstChild;
    f.style.width = 'calc(' + w + ' + 1in)'; f.style.height = doc.landscape ? '8.5in' : '11in';
    f.onload = function () { try { f.style.height = (f.contentDocument.documentElement.scrollHeight + 4) + 'px'; } catch (e) {} };
    f.srcdoc = html;
    openModal('previewModal');
  }

  function print(doc) {
    if (IN_CLAUDE) return preview(doc, 'Printing straight from this page isn’t possible here. Use Export PDF, then print the file.');
    $('printArea').innerHTML = '<style>@page{size:letter ' + (doc.landscape ? 'landscape' : 'portrait') + ';margin:0.5in}' + doc.css + '</style><div class="pdoc">' + doc.body + '</div>';
    window.addEventListener('afterprint', function clear() { window.removeEventListener('afterprint', clear); $('printArea').innerHTML = ''; });
    setTimeout(function () { window.print(); }, 60);
  }

  function pdf(doc, btn) {
    if (!window.html2pdf) return toast('The PDF tool didn’t load. Reload the page and try again.', true);
    busy(btn, true, 'Building PDF…');
    var width = doc.landscape ? '10in' : '7.5in';
    var src = '<div style="width:' + width + ';background:#fff"><style>' + doc.css + '</style><div class="pdoc">' + doc.body + '</div></div>';
    return html2pdf().set({
      margin: 0.5, image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 },
      jsPDF: { unit: 'in', format: 'letter', orientation: doc.landscape ? 'landscape' : 'portrait' },
      pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.it', '.uc'] }
    }).from(src).outputPdf('blob').then(function (blob) {
      return saveFile(cleanFileName(doc.fileName) + '.pdf', blob).then(function (ok) { if (ok) toast('PDF saved — check your Downloads'); });
    }).catch(function (e) {
      if (IN_CLAUDE) preview(doc, (e && e.message ? e.message + ' ' : '') + 'Here’s the document to read or screenshot instead.');
      else toast((e && e.message) || 'The PDF couldn’t be made.', true);
    }).then(function () { busy(btn, false); });
  }

  return { brand: brand, baseCss: baseCss, header: header, footer: footer, preview: preview, print: print, pdf: pdf };
})();
