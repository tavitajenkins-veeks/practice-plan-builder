/* Drill Designer tab: the drill diagram designer (designer.html) runs in a frame. Its "Add to drill" button sends the
 * finished picture here, and the coach picks which drill it belongs to. */
var DG = { pending: null, target: null };
function openDiagram() {
  var f = $('dgFrame');
  if (!f.getAttribute('src')) f.setAttribute('src', 'designer.html');
}
// From the drill editor: remember which drill the coach is drawing for
function drawDiagramFor() {
  DG.target = S.editing ? S.editing.id : null;
  closeModal('drillModal'); showView('diagram');
  toast(S.editing ? 'Draw the diagram, then tap “Add to drill”' : 'Draw the diagram, then tap “Add to drill”');
}
window.addEventListener('message', function (e) {
  var f = $('dgFrame'), m = e.data;
  if (!f || e.source !== f.contentWindow || !m || m.type !== 'dugout:diagram') return;
  if (!/^data:image\/png;base64,/.test(String(m.image || ''))) return;
  DG.pending = { image: m.image, title: String(m.title || '').trim(), notes: String(m.notes || '').trim() };
  var name = DG.pending.title.toLowerCase(), pick = DG.target && drillById(DG.target) ? DG.target : '';
  if (!pick && name) { var hit = S.drills.filter(function (d) { return d.name.toLowerCase() === name; })[0]; if (hit) pick = hit.id; }
  var groups = {};
  S.drills.forEach(function (d) { (groups[d.phase] = groups[d.phase] || []).push(d); });
  $('dgmSel').innerHTML = '<option value="">＋ New drill' + (DG.pending.title ? ': “' + esc(DG.pending.title) + '”' : '') + '</option>' +
    Object.keys(groups).map(function (p) {
      return '<optgroup label="' + esc(p) + '">' + groups[p].map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.name) + (imgSrc(d.image) ? ' (replace picture)' : '') + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  $('dgmSel').value = pick;
  $('dgmImg').src = DG.pending.image;
  openModal('dgModal');
});
function dataUrlToFile(url) {
  var p = url.split(','), bin = atob(p[1]), a = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new File([a], 'diagram.png', { type: 'image/png' });
}
function diagramToDrill() {
  var d = DG.pending; if (!d) return;
  var id = $('dgmSel').value;
  prepareDrillImage(dataUrlToFile(d.image)).then(function (img) {
    closeModal('dgModal'); DG.pending = null; DG.target = null;
    if (id && drillById(id)) {
      openDrillEditor(id); setEditImg(img);
    } else {
      openDrillEditor();
      $('dName').value = d.title; if (d.notes) $('dDetails').value = d.notes;
      setEditImg(img);
    }
  }).catch(function (err) { toast(err.message, true); });
}
