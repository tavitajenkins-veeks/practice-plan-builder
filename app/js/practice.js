/* Practice: drill library + plan builder + saved plans + practice plan PDF. */

/* ---------- drill library (starter drills + the coach's own) ---------- */
function rebuildDrills() {
  var out = [], docs = S.drillDocs;
  if (!S.team || S.team.starter !== false) STARTER_DRILLS.forEach(function (b) {
    var o = docs[b.id];
    if (o && o.deleted) return;
    var d = o ? Object.assign({}, b, o) : Object.assign({}, b);
    d.builtin = true; d.edited = !!o; d.link = d.link || ''; out.push(d);
  });
  Object.keys(docs).map(function (k) { return docs[k]; })
    .filter(function (d) { return d.id.indexOf('c') === 0 && !d.deleted; })
    .sort(function (a, b) { return (a.created || 0) - (b.created || 0); })
    .forEach(function (d) { out.push(Object.assign({ link: '' }, d, { builtin: false })); });
  S.drills = out;
}
function drillById(id) { return S.drills.filter(function (d) { return d.id === id; })[0]; }
function phases() { var o = []; S.drills.forEach(function (d) { if (d.phase && o.indexOf(d.phase) < 0) o.push(d.phase); }); return o; }
function areas(phase) { var o = []; S.drills.forEach(function (d) { if ((!phase || d.phase === phase) && d.area && o.indexOf(d.area) < 0) o.push(d.area); }); return o; }

/* Library navigation state: phase tab, focus-area chip, quick filters, collapsed groups. Favorites are saved per coach. */
var LIB = { phase: '', area: '', fav: false, video: false, pic: false, mine: false, collapsed: {} };
try { LIB.collapsed = JSON.parse(localStorage.getItem('ppb-ui:collapsed') || '{}') || {}; } catch (e) {}
function saveCollapsed() { try { localStorage.setItem('ppb-ui:collapsed', JSON.stringify(LIB.collapsed)); } catch (e) {} }
function isFav(id) { return S.favs.indexOf(id) >= 0; }
function toggleFav(id, ev) {
  if (ev) ev.stopPropagation();
  var i = S.favs.indexOf(id); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(id);
  Store.setDoc('favs', { ids: S.favs }).catch(function (e) { toast(e.message, true); });
  renderFilters(); renderLibrary();
}
function shortPhase(p) { return String(p || '').replace(/\s*\(.*\)$/, ''); }

// Drills matching everything except the filter named in `skip` (so each control can show honest counts)
function libMatch(d, skip) {
  var q = $('q').value.trim().toLowerCase();
  if (skip !== 'phase' && LIB.phase && d.phase !== LIB.phase) return false;
  if (skip !== 'area' && skip !== 'phase' && LIB.area && d.area !== LIB.area) return false;
  if (LIB.fav && !isFav(d.id)) return false;
  if (LIB.video && !safeUrl(d.link)) return false;
  if (LIB.mine && d.builtin) return false;
  if (LIB.pic && !imgSrc(d.image)) return false;
  if (q && q.split(/\s+/).some(function (w) { return (d.name + ' ' + d.details + ' ' + d.area + ' ' + d.phase).toLowerCase().indexOf(w) < 0; })) return false;
  return true;
}
function countBy(fn) { return S.drills.filter(fn).length; }

function renderFilters() {
  var ph = phases();
  if (LIB.phase && ph.indexOf(LIB.phase) < 0) LIB.phase = '';
  var tab = function (val, label) {
    var n = countBy(function (d) { return (!val || d.phase === val) && libMatch(d, 'phase'); });
    return '<button type="button" role="tab" aria-selected="' + (LIB.phase === val) + '" class="ptab' + (LIB.phase === val ? ' on' : '') + '" onclick="setLibPhase(this.dataset.v)" data-v="' + esc(val) + '">' + esc(label) + ' <span class="n">' + n + '</span></button>';
  };
  $('libPhases').innerHTML = tab('', 'All') + ph.map(function (p) { return tab(p, shortPhase(p)); }).join('');
  var ar = areas(LIB.phase);
  if (LIB.area && ar.indexOf(LIB.area) < 0) LIB.area = '';
  var chip = function (val, label) {
    var n = countBy(function (d) { return (!val || d.area === val) && libMatch(d, 'area'); });
    return '<button type="button" class="achip2' + (LIB.area === val ? ' on' : '') + (n ? '' : ' zero') + '" onclick="setLibArea(this.dataset.v)" data-v="' + esc(val) + '">' + esc(label) + ' <span class="n">' + n + '</span></button>';
  };
  $('libAreas').innerHTML = LIB.phase && ar.length > 1 ? chip('', 'All areas') + ar.map(function (a) { return chip(a, a); }).join('') : '';
  var qf = function (key, label, sub) { return '<label class="qf' + (LIB[key] ? ' on' : '') + '"><input type="checkbox"' + (LIB[key] ? ' checked' : '') + ' onchange="LIB.' + key + '=this.checked;renderFilters();renderLibrary()"><span><b>' + label + '</b><small>' + sub + '</small></span></label>'; };
  $('libQuick').innerHTML = '<div class="pop-h">Show only</div>' + qf('fav', '★ Favorites', 'Drills you starred') + qf('video', '▶ With a video', 'Drills that have a video link') +
    (S.drills.some(function (d) { return imgSrc(d.image); }) ? qf('pic', '🖼 With a diagram', 'Drills that have a picture') : '') +
    (S.drills.some(function (d) { return !d.builtin; }) ? qf('mine', '✎ My drills', 'Drills you added') : '');
  var nq = ['fav', 'video', 'pic', 'mine'].filter(function (k) { return LIB[k]; }).length;
  $('filtN').textContent = nq || ''; $('filtBtn').classList.toggle('on', !!nq);
}
function renderAreaFilter() { renderFilters(); }
function setLibPhase(v) { LIB.phase = v; LIB.area = ''; renderFilters(); renderLibrary(); $('libList').scrollTop = 0; }
function setLibArea(v) { LIB.area = LIB.area === v ? '' : v; renderFilters(); renderLibrary(); $('libList').scrollTop = 0; }
function libSearch() { $('qClear').style.display = $('q').value ? '' : 'none'; renderFilters(); renderLibrary(); }
function clearSearch() { $('q').value = ''; libSearch(); $('q').focus(); }
function resetLibFilters() { LIB.phase = ''; LIB.area = ''; LIB.fav = LIB.video = LIB.pic = LIB.mine = false; $('q').value = ''; libSearch(); }
// Keep the heading you tapped in the same spot, so the list doesn't jump when a group opens or closes
function toggleGroup(key) {
  var list = $('libList'), find = function () { return Array.prototype.filter.call(list.querySelectorAll('.grp-h'), function (h) { return h.dataset.k === key; })[0]; };
  var h = find(), grp = h && h.parentNode, before = grp ? grp.offsetTop - list.scrollTop : 0;
  if (LIB.collapsed[key]) delete LIB.collapsed[key]; else LIB.collapsed[key] = 1; saveCollapsed(); renderLibrary();
  h = find(); if (h) list.scrollTop = h.parentNode.offsetTop - Math.max(0, before);
}
function setAllGroups(collapse) {
  var keys = {}; S.drills.forEach(function (d) { keys[d.phase + '|' + d.area] = 1; });
  Object.keys(keys).forEach(function (k) { if (collapse) LIB.collapsed[k] = 1; else delete LIB.collapsed[k]; });
  saveCollapsed(); renderLibrary();
}
function hl(text, q) {
  var out = esc(text); if (!q) return out;
  q.split(/\s+/).filter(function (w) { return w.length > 1; }).forEach(function (w) {
    out = out.replace(new RegExp('(' + esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![^<]*>)', 'ig'), '<mark>$1</mark>');
  });
  return out;
}

function inPlan() { var o = {}; (S.plan ? S.plan.blocks : []).forEach(function (b) { b.items.forEach(function (it) { if (it.drillId) o[it.drillId] = 1; }); }); return o; }

function drillRow(d, used, q) {
  var fav = isFav(d.id), pic = imgSrc(d.image), marks = (safeUrl(d.link) ? '<i title="Has a video">▶</i>' : '') + (fav ? '<i class="fav" title="Favorite">★</i>' : '');
  return '<div class="drill' + (used[d.id] ? ' used' : '') + '">' +
    '<button class="add-btn" title="Add to practice" aria-label="Add ' + esc(d.name) + ' to practice" onclick="addToPlan(\'' + d.id + '\')">+</button>' +
    '<button type="button" class="info" onclick="viewDrill(\'' + d.id + '\')" aria-label="Open ' + esc(d.name) + '">' +
    '<span class="nm">' + hl(d.name, q) + (marks ? '<span class="marks">' + marks + '</span>' : '') + (used[d.id] ? '<span class="in-plan">✓ In practice</span>' : '') + '</span>' +
    '<span class="dt' + (d.details ? '' : ' empty') + '">' + (d.details ? hl(d.details, q) : (safeUrl(d.link) ? 'Video only' : 'No details yet')) + '</span></button>' +
    (pic ? '<img class="thumb" src="' + esc(pic) + '" alt="" loading="lazy" onclick="viewDrill(\'' + d.id + '\')">' : '') + '</div>';
}
/* Drill card: everything about one drill, with its actions */
function viewDrill(id) {
  var d = drillById(id); if (!d) return;
  var link = safeUrl(d.link), pic = imgSrc(d.image), fav = isFav(d.id), used = inPlan()[d.id];
  $('dvKick').textContent = [shortPhase(d.phase), d.area].filter(Boolean).join(' › ');
  $('dvTitle').textContent = d.name;
  $('dvBody').innerHTML = (pic ? '<button class="dv-img" onclick="viewDrillImage(\'' + d.id + '\')" title="View larger"><img src="' + esc(pic) + '" alt="Diagram for ' + esc(d.name) + '"></button>' : '') +
    '<p class="dv-dt">' + (d.details ? esc(d.details) : '<i>No written instructions yet.</i>') + '</p>' +
    (link ? '<a class="dv-vid" href="' + esc(link) + '" target="_blank" rel="noopener">▶ Watch the video</a>' : '');
  $('dvFoot').innerHTML = '<button class="ghost' + (fav ? ' fav-on' : '') + '" onclick="toggleFav(\'' + d.id + '\');viewDrill(\'' + d.id + '\')">' + (fav ? '★ Favorite' : '☆ Favorite') + '</button>' +
    '<button class="ghost" onclick="closeModal(\'dvModal\');openDrillEditor(\'' + d.id + '\')">✎ Edit</button>' +
    '<button class="ghost danger-ghost" onclick="closeModal(\'dvModal\');quickDelete(\'' + d.id + '\')">' + (d.builtin ? 'Hide' : 'Delete') + '</button>' +
    '<button class="primary dv-add" onclick="addToPlan(\'' + d.id + '\');closeModal(\'dvModal\')">' + (used ? '＋ Add again' : '＋ Add to practice') + '</button>';
  openModal('dvModal');
}
/* Small pop-up menus (Filters, Add drill) */
function togglePop(id, btn) {
  var el = $(id), open = el.hidden; closePops();
  if (open) { el.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
}
function closePops() {
  document.querySelectorAll('.pop').forEach(function (p) { p.hidden = true; });
  document.querySelectorAll('.pop-wrap > [aria-expanded]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
}
document.addEventListener('click', function (e) { if (!e.target.closest('.pop-wrap')) closePops(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePops(); });

function renderLibrary() {
  var q = $('q').value.trim().toLowerCase(), used = inPlan(), searching = !!q;
  var list = S.drills.filter(function (d) { return libMatch(d); });
  // Group by phase, then focus area, in library order
  var groups = [], byKey = {};
  list.forEach(function (d) {
    var k = d.phase + '|' + d.area;
    if (!byKey[k]) { byKey[k] = { key: k, phase: d.phase, area: d.area, items: [] }; groups.push(byKey[k]); }
    byKey[k].items.push(d);
  });
  var pOrder = phases(); groups.sort(function (a, b) { return pOrder.indexOf(a.phase) - pOrder.indexOf(b.phase); });
  var narrowed = searching || LIB.fav || LIB.video || LIB.pic || LIB.mine;
  $('libStatus').innerHTML = narrowed && list.length ? '<span><b>' + list.length + '</b> of ' + S.drills.length + ' drills</span><a href="#" onclick="resetLibFilters();return false">Clear</a>' : '';
  $('libStatus').hidden = !(narrowed && list.length);
  var html = '';
  var lastPhase = null;
  groups.forEach(function (g) {
    if (!LIB.phase && g.phase !== lastPhase) { html += '<div class="phase-h">' + esc(g.phase || 'Other') + '</div>'; lastPhase = g.phase; }
    var shut = !searching && !LIB.area && LIB.collapsed[g.key];
    html += '<div class="grp' + (shut ? ' shut' : '') + '"><button type="button" class="grp-h" aria-expanded="' + !shut + '" onclick="toggleGroup(this.dataset.k)" data-k="' + esc(g.key) + '">' +
      '<span class="chev">▾</span><span class="ar">' + esc(g.area || 'General') + '</span><span class="n">' + g.items.length + '</span></button>' +
      (shut ? '' : g.items.map(function (d) { return drillRow(d, used, q); }).join('')) + '</div>';
  });
  if (!list.length) html += '<div class="hint" style="padding:14px">' + (S.drills.length ? 'No drills match. <a href="#" onclick="resetLibFilters();return false">Clear filters</a>' + (LIB.fav && !S.favs.length ? '<br>Tap ☆ on any drill to add it to your favorites.' : '') : 'Your library is empty. Add a drill, or turn the starter library on in the Team tab.') + '</div>';
  $('libList').innerHTML = html;
}
function quickDelete(id) {
  var d = drillById(id); if (!d) return;
  confirmBox(d.builtin ? 'Hide “' + d.name + '” from your library? You can bring starter drills back from the Team tab.' : 'Delete “' + d.name + '”?', d.builtin ? 'Hide' : 'Delete', true).then(function (ok) { if (ok) removeDrill(d); });
}
function removeDrill(d) {
  var p = d.builtin ? Store.put('drills', { id: d.id, deleted: true }).then(function () { S.drillDocs[d.id] = { id: d.id, deleted: true }; })
    : Store.remove('drills', d.id).then(function () { delete S.drillDocs[d.id]; });
  return p.then(function () { rebuildDrills(); renderFilters(); renderLibrary(); toast('“' + d.name + '” ' + (d.builtin ? 'hidden' : 'deleted')); })
    .catch(function (e) { toast(e.message, true); });
}

/* Summary of the practice plan, shown above the drill library */
function renderPlanBar() {
  var el = $('planBar'); if (!el || !S.plan) return;
  var n = 0; S.plan.blocks.forEach(function (b) { n += b.items.length; });
  var sel = findBlock(S.selBlock), tot = totalMinutes(), tgt = +S.plan.target || 60;
  var pct = Math.min(100, Math.round(tot / tgt * 100));
  el.innerHTML = (sel && sel.kind === 'stations'
      ? '<div class="pb-sel">Adding stations to <b>' + esc(sel.label || 'Station rotation') + '</b> · ' + sel.items.length + '<button class="ghost" onclick="S.selBlock=null;renderPlan();renderPlanBar()">Done</button></div>'
      : '<div class="pb-main"><span><b>' + n + '</b> drill' + (n === 1 ? '' : 's') + ' · <b>' + tot + '</b> / ' + tgt + ' min</span><span class="pb-meter"><i style="width:' + pct + '%"></i></span></div>') +
    '<button class="pb-go" onclick="showView(\'practice\')">Practice →</button>';
}

/* ---------- plan ---------- */
function coachNames() { return ((S.team && S.team.coaches) || []).map(function (c) { return c.name; }).filter(Boolean); }
function blankPlan() {
  return { id: null, title: 'Practice', date: todayIso(), start: '17:30', target: 60, location: (S.team && S.team.homeField) || '', coaches: coachNames().join(', '), focus: '', blocks: [] };
}
var persistDraft = debounce(function () { Store.setDoc('draft', S.plan).catch(function () {}); }, 900);
function persist() { persistDraft(); }
window.addEventListener('pagehide', function () { persistDraft.flush(); });
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') persistDraft.flush(); });

function blockMinutes(b) { return b.kind === 'stations' ? (+b.minutes || 0) * Math.max(1, +b.rotations || 1) : (+b.minutes || 0); }
function totalMinutes() { return S.plan.blocks.reduce(function (s, b) { return s + blockMinutes(b); }, 0); }
function fmtTime(start, add) {
  if (!start) return '';
  var p = start.split(':'), m = (+p[0]) * 60 + (+p[1]) + add;
  var h = Math.floor(m / 60) % 24, mm = m % 60;
  return (h % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + ' ' + (h >= 12 ? 'PM' : 'AM');
}
function defaultMinutes(d) { var a = (d.area || '').toLowerCase(), p = (d.phase || '').toLowerCase(); if (/stretch|movement/.test(a)) return 2; if (/warm/.test(p)) return 8; return 10; }
function itemFrom(d) { return { id: uid(), drillId: d.id, fromLib: true, name: d.name, phase: d.phase, area: d.area, details: d.details, link: d.link, coach: '', notes: '' }; }
// Keep plan items in step with library edits
function refreshPlanFromLibrary() {
  if (!S.plan) return;
  S.plan.blocks.forEach(function (b) { b.items.forEach(function (it) {
    var d = it.fromLib && it.drillId && drillById(it.drillId);
    if (d) { it.name = d.name; it.details = d.details; it.link = d.link; it.phase = d.phase; it.area = d.area; }
    if (it.showImg && !itemImg(it)) it.showImg = false;
  }); });
}

function addToPlan(id) {
  var d = drillById(id); if (!d) return;
  var sel = findBlock(S.selBlock);
  if (sel && sel.kind === 'stations') {
    sel.items.push(itemFrom(d));
    if (sel.items.length > (+sel.rotations || 0)) sel.rotations = sel.items.length;
    toast('Added “' + d.name + '” as a station');
  } else {
    S.plan.blocks.push({ id: uid(), kind: 'single', label: '', minutes: defaultMinutes(d), rotations: 1, items: [itemFrom(d)] });
    toast('Added “' + d.name + '”');
  }
  changed();
}
function addBreak() { S.plan.blocks.push({ id: uid(), kind: 'break', label: 'Water break', minutes: 3, rotations: 1, items: [] }); changed(); }
function addCustom() { S.plan.blocks.push({ id: uid(), kind: 'single', label: '', minutes: 5, rotations: 1, items: [{ id: uid(), fromLib: false, name: 'Team huddle', phase: '', area: '', details: '', link: '', coach: '', notes: '' }] }); changed(); }
function addStations() {
  var b = { id: uid(), kind: 'stations', label: 'Skill Stations', minutes: 12, rotations: 3, items: [] };
  S.plan.blocks.push(b); S.selBlock = b.id; changed();
  showView('drills'); toast('Station rotation added. Tap + on drills to fill the stations');
}
function quickTemplate() {
  (S.plan.blocks.length ? confirmBox('Replace the current plan with an auto-filled 1-hour practice?', 'Replace') : Promise.resolve(true)).then(function (ok) {
    if (!ok) return;
    var D = S.drills, pick = function (fn, n) { return D.filter(fn).sort(function () { return Math.random() - 0.5; }).slice(0, n); };
    var stretch = D.filter(function (d) { return /stretch|movement/i.test(d.area); }).slice(0, 4);
    var throwing = pick(function (d) { return /throw/i.test(d.area); }, 1);
    var game = pick(function (d) { return /agility|fun|compet/i.test(d.area); }, 1);
    var stationAreas = areas(phases().filter(function (p) { return /station|breakout|skill/i.test(p); })[0] || '');
    var want = ['Fielding (Infield)', 'Hitting', 'Baserunning'].filter(function (a) { return stationAreas.indexOf(a) >= 0; });
    if (want.length < 3) want = stationAreas.slice(0, 3);
    var stations = want.map(function (a) { return pick(function (d) { return d.area === a; }, 1)[0]; }).filter(Boolean);
    var std = S.team && S.team.standard && S.team.standard.rules && S.team.standard.rules.length;
    var blocks = [];
    if (stretch.length) blocks.push({ id: uid(), kind: 'single', label: 'Stretching', minutes: 5, rotations: 1, items: stretch.map(itemFrom) });
    if (throwing.length) blocks.push({ id: uid(), kind: 'single', label: '', minutes: 8, rotations: 1, items: throwing.map(itemFrom) });
    if (game.length) blocks.push({ id: uid(), kind: 'single', label: '', minutes: 8, rotations: 1, items: game.map(itemFrom) });
    blocks.push({ id: uid(), kind: 'break', label: 'Water break', minutes: 3, rotations: 1, items: [] });
    if (stations.length) blocks.push({ id: uid(), kind: 'stations', label: 'Skill Stations', minutes: 10, rotations: stations.length, items: stations.map(itemFrom) });
    blocks.push({ id: uid(), kind: 'single', label: '', minutes: 3, rotations: 1, items: [{ id: uid(), fromLib: false, name: 'Wrap-up huddle', phase: '', area: '', details: std ? 'Recap ' + (S.team.standard.title || 'our standard') + '. Shout-outs for great effort.' : 'Recap what we worked on. Shout-outs for great effort.', link: '', coach: '', notes: '' }] });
    S.plan.blocks = blocks; S.selBlock = null; changed();
    toast('Auto-filled — swap drills or minutes as needed');
  });
}

function findBlock(id) { return S.plan.blocks.filter(function (b) { return b.id === id; })[0]; }
function setMeta(k, v) { S.plan[k] = v; persist(); renderTotals(); renderSummary(); if (k === 'start') renderTimes(); }
function setB(id, k, v) { var b = findBlock(id); b[k] = (k === 'minutes' || k === 'rotations') ? Math.max(0, +v || 0) : v; persist(); renderTotals(); if (k !== 'label') renderTimes(); }
function setI(bid, iid, k, v) { var b = findBlock(bid); var it = b.items.filter(function (i) { return i.id === iid; })[0]; it[k] = v; if (k === 'name' || k === 'details') it.fromLib = false; persist(); }
function delBlock(id) { S.plan.blocks = S.plan.blocks.filter(function (b) { return b.id !== id; }); if (S.selBlock === id) S.selBlock = null; changed(); }
function delItem(bid, iid) { var b = findBlock(bid); b.items = b.items.filter(function (i) { return i.id !== iid; }); if (!b.items.length && b.kind === 'single') return delBlock(bid); changed(); }
function moveBlock(id, dir) { var a = S.plan.blocks, i = a.findIndex(function (b) { return b.id === id; }), j = i + dir; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; changed(); }
function toStations(id) { var b = findBlock(id); b.kind = 'stations'; b.rotations = Math.max(2, b.items.length); b.label = b.label || 'Skill Stations'; S.selBlock = id; changed(); }
function changed() { persist(); renderPlan(); renderLibrary(); renderPlanBar(); }

function renderMeta() {
  var p = S.plan;
  $('pTitle').value = p.title || ''; $('pDate').value = p.date || ''; $('pStart').value = p.start || ''; $('pLoc').value = p.location || '';
  $('pTarget').value = p.target || 60; $('pCoaches').value = p.coaches || ''; $('pFocus').value = p.focus || '';
  $('coachList').innerHTML = coachNames().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
  renderSummary(); showDetails(PLANUI.details);
}
/* One-line summary of the practice details; the full form opens with "Details" */
var PLANUI = { details: false };
try { PLANUI.details = localStorage.getItem('ppb-ui:details') === '1'; } catch (e) {}
function renderSummary() {
  var p = S.plan, t = totalMinutes(), g = +p.target || 60;
  var when = p.start ? fmtTime(p.start, 0) + '–' + fmtTime(p.start, Math.max(t, g)) : '';
  var bits = [p.date ? fmtDate(p.date, { weekday: 'short', month: 'short', day: 'numeric' }) : '', when, p.location].filter(Boolean);
  $('pSumText').textContent = bits.length ? bits.join(' · ') : 'Add the date, time and place';
  var f = String(p.focus || '').trim();
  $('pFocusLine').hidden = !f || PLANUI.details; $('pFocusLine').innerHTML = f ? '<b>Focus</b> ' + esc(f) : '';
}
function showDetails(on) {
  PLANUI.details = !!on; $('pDetails').hidden = !on; $('pSum').setAttribute('aria-expanded', on ? 'true' : 'false');
  $('pSum').classList.toggle('open', !!on); renderSummary();
}
function toggleDetails() {
  showDetails(!PLANUI.details);
  try { localStorage.setItem('ppb-ui:details', PLANUI.details ? '1' : '0'); } catch (e) {}
  if (PLANUI.details) setTimeout(function () { $('pDate').focus(); }, 0);
}
function renderTotals() {
  var t = totalMinutes(), g = +S.plan.target || 60;
  $('totText').textContent = t + ' / ' + g + ' min';
  $('bar').className = 'bar' + (t > g ? ' over' : '');
  $('bar').firstElementChild.style.width = Math.min(100, t / g * 100) + '%';
  if ($('pSumText')) renderSummary();
  $('endText').textContent = (S.plan.start ? 'Ends ' + fmtTime(S.plan.start, t) + ' · ' : '') + (t > g ? (t - g) + ' min over' : (t < g ? (g - t) + ' min left' : 'right on time'));
}
function renderTimes() {
  var acc = 0; S.plan.blocks.forEach(function (b) {
    document.querySelectorAll('[data-when="' + b.id + '"]').forEach(function (el) { el.querySelector('.t').textContent = S.plan.start ? fmtTime(S.plan.start, acc) : '+' + acc; el.querySelector('.d').textContent = blockMinutes(b) + ' min'; });
    acc += blockMinutes(b);
  });
}
function renderPlan() {
  renderMeta(); renderTotals();
  var p = S.plan, acc = 0;
  if (!p.blocks.length) {
    $('blocks').innerHTML = '<div class="empty-plan"><img src="' + esc(logoSrc()) + '" alt=""><b>Build your practice</b><br>Pick drills from the <b>Drills</b> tab, add a station rotation,<br>or use <b>⚡ Auto-fill 1-hr practice</b> to start from a template.<div class="empty-acts"><button class="primary" onclick="showView(\'drills\')">Browse drills</button><button onclick="quickTemplate()">⚡ Auto-fill 1-hr practice</button></div></div>';
    return;
  }
  var n = p.blocks.length;
  $('blocks').innerHTML = p.blocks.map(function (b, bi) {
    var mins = blockMinutes(b), t = p.start ? fmtTime(p.start, acc) : '+' + acc; acc += mins;
    var bid = "'" + b.id + "'", body = '', label, minsHtml, kick = '';
    var menu = '<div class="pop-wrap"><button type="button" class="ghost more-btn sm" aria-label="Block options" aria-expanded="false" aria-controls="bm-' + b.id + '" onclick="togglePop(\'bm-' + b.id + '\',this)">⋯</button>' +
      '<div class="pop menu" id="bm-' + b.id + '" hidden>' +
      (bi > 0 ? '<button type="button" onclick="closePops();moveBlock(' + bid + ',-1)"><b>↑ Move up</b></button>' : '') +
      (bi < n - 1 ? '<button type="button" onclick="closePops();moveBlock(' + bid + ',1)"><b>↓ Move down</b></button>' : '') +
      (b.kind === 'single' ? '<button type="button" onclick="closePops();toStations(' + bid + ')"><b>⇉ Turn into stations</b><small>Groups rotate through drills at the same time</small></button>' : '') +
      '<button type="button" class="danger-item" onclick="closePops();delBlock(' + bid + ')"><b>✕ Remove</b></button></div></div>';
    var num = function (k, v, min) { return '<input type="number" inputmode="numeric" min="' + min + '" value="' + v + '" aria-label="' + (k === 'rotations' ? 'Rotations' : 'Minutes') + '" oninput="setB(' + bid + ',\'' + k + '\',this.value)">'; };
    if (b.kind === 'break') {
      label = '<input class="blabel" value="' + esc(b.label) + '" aria-label="Break name" oninput="setB(' + bid + ',\'label\',this.value)">';
      minsHtml = '<label class="mins">' + num('minutes', b.minutes, 0) + 'min</label>';
    } else if (b.kind === 'stations') {
      kick = '<div class="kicker">Station rotation<span class="kx"> · groups rotate at the same time</span></div>';
      label = '<input class="blabel" value="' + esc(b.label) + '" aria-label="Station rotation name" oninput="setB(' + bid + ',\'label\',this.value)">';
      minsHtml = '<span class="mins">' + num('minutes', b.minutes, 1) + 'min ×' + num('rotations', b.rotations, 1) + '</span>';
      body = b.items.map(function (it, i) { return itemHtml(b, it, 'Station ' + String.fromCharCode(65 + i)); }).join('') +
        '<button class="slot" onclick="S.selBlock=' + bid + ';showView(\'drills\')">＋ Add a station</button>';
    } else {
      var ph = b.items[0] ? (b.items[0].area || shortPhase(b.items[0].phase) || 'Block label') : 'Block label';
      label = '<input class="blabel sub" placeholder="' + esc(ph) + '" value="' + esc(b.label) + '" aria-label="Block label" oninput="setB(' + bid + ',\'label\',this.value)">';
      minsHtml = '<label class="mins">' + num('minutes', b.minutes, 0) + 'min</label>';
      body = b.items.map(function (it) { return itemHtml(b, it, ''); }).join('');
    }
    var whenM = '<span class="when-m" data-when="' + b.id + '"><span class="t">' + t + '</span><span class="d">' + mins + ' min</span></span>';
    return '<div class="block ' + b.kind + (S.selBlock === b.id ? ' sel' : '') + '" data-id="' + b.id + '">' +
      '<div class="when" draggable="true" data-when="' + b.id + '" title="Drag to reorder"><div class="t">' + t + '</div><div class="d">' + mins + ' min</div><div class="grip">⋮⋮</div></div>' +
      '<div class="bbody">' + kick + '<div class="brow">' + whenM + label + minsHtml + menu + '</div>' + (body ? '<div class="items">' + body + '</div>' : '') + '</div></div>';
  }).join('');
  wireDrag();
}
function itemHtml(b, it, station) {
  var ids = "'" + b.id + "','" + it.id + "'", link = safeUrl(it.link), extra = it.coach || it.notes;
  var nameField = '<span>' + (station ? '<span class="kicker">' + station + '</span>' : '') +
    (it.fromLib ? esc(it.name) : '<input class="iname" value="' + esc(it.name) + '" aria-label="Activity name" oninput="setI(' + ids + ',\'name\',this.value)">') + '</span>';
  return '<div class="item' + (extra ? ' has-extra' : '') + '"><div class="nm">' + nameField +
    (link ? '<a class="ibtn" href="' + esc(link) + '" target="_blank" rel="noopener" title="Watch video">▶</a>' : '') +
    '<button class="ghost ibtn" title="Remove" aria-label="Remove ' + esc(it.name) + '" onclick="delItem(' + ids + ')">✕</button></div>' +
    (it.fromLib ? (it.details ? '<div class="dt" onclick="this.classList.toggle(\'open\')" title="Tap to show more">' + esc(it.details) + '</div>' : '') :
      '<textarea rows="2" placeholder="Details" oninput="setI(' + ids + ',\'details\',this.value)">' + esc(it.details) + '</textarea>') +
    itemPicHtml(it, ids) +
    '<button type="button" class="add-extra" onclick="showExtra(this)">＋ Coach &amp; notes</button>' +
    '<div class="row2"><input placeholder="Coach" list="coachList" value="' + esc(it.coach) + '" oninput="setI(' + ids + ',\'coach\',this.value)">' +
    '<input placeholder="Notes for today" value="' + esc(it.notes) + '" oninput="setI(' + ids + ',\'notes\',this.value)"></div></div>';
}
function showExtra(btn) { var it = btn.closest('.item'); it.classList.add('has-extra'); var i = it.querySelector('.row2 input'); if (i) i.focus(); }
// The picture of a plan item comes from its library drill, so editing the drill's picture updates every plan
function itemImg(it) { var d = it.drillId && drillById(it.drillId); return d ? imgSrc(d.image) : ''; }
function itemPicHtml(it, ids) {
  var src = itemImg(it); if (!src) return '';
  return '<div class="it-pic' + (it.showImg ? ' on' : '') + '">' +
    (it.showImg ? '<button class="it-img" title="View larger" onclick="viewDrillImage(\'' + it.drillId + '\')"><img src="' + esc(src) + '" alt="Diagram for ' + esc(it.name) + '"></button>' : '') +
    '<label class="pic-tg">' + (it.showImg ? '' : '<img src="' + esc(src) + '" alt="">') + '<input type="checkbox"' + (it.showImg ? ' checked' : '') + ' onchange="setItemImg(' + ids + ',this.checked)"> Show diagram on the plan</label></div>';
}
function setItemImg(bid, iid, on) { var b = findBlock(bid); var it = b.items.filter(function (i) { return i.id === iid; })[0]; if (!it) return; it.showImg = !!on; Store.setDoc('draft', S.plan).catch(function () {}); renderPlan(); }
function viewDrillImage(id) {
  var d = drillById(id), src = d && imgSrc(d.image); if (!src) return;
  $('ivTitle').textContent = d.name; $('ivImg').src = src; $('ivImg').alt = 'Diagram for ' + d.name;
  $('ivDetails').textContent = d.details || '';
  openModal('imgModal');
}
function wireDrag() {
  var dragId = null;
  document.querySelectorAll('.when[draggable]').forEach(function (h) {
    h.addEventListener('dragstart', function (e) { dragId = h.dataset.when; h.parentNode.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    h.addEventListener('dragend', function () { document.querySelectorAll('.block').forEach(function (x) { x.classList.remove('dragging', 'drop-before'); }); });
  });
  document.querySelectorAll('.block').forEach(function (el) {
    el.addEventListener('dragover', function (e) { if (!dragId) return; e.preventDefault(); document.querySelectorAll('.block').forEach(function (x) { x.classList.remove('drop-before'); }); el.classList.add('drop-before'); });
    el.addEventListener('drop', function (e) {
      e.preventDefault(); var to = el.dataset.id; if (!dragId || dragId === to) return;
      var a = S.plan.blocks, from = a.findIndex(function (b) { return b.id === dragId; }); var item = a.splice(from, 1)[0];
      var ti = a.findIndex(function (b) { return b.id === to; }); a.splice(ti, 0, item); dragId = null; changed();
    });
  });
  var c = $('blocks'); c.ondragover = function (e) { if (e.target === c) e.preventDefault(); };
  c.ondrop = function (e) { if (e.target !== c || !dragId) return; var a = S.plan.blocks, from = a.findIndex(function (b) { return b.id === dragId; }); a.push(a.splice(from, 1)[0]); dragId = null; changed(); };
}

/* ---------- saved plans ---------- */
function newPlan() {
  (S.plan.blocks.length ? confirmBox('Start a new blank plan? Save this one first if you want to keep it.', 'Start new') : Promise.resolve(true))
    .then(function (ok) { if (ok) { S.plan = blankPlan(); S.selBlock = null; changed(); } });
}
function savePlan() {
  var btn = $('pSave'); busy(btn, true, 'Saving…');
  if (!S.plan.id) S.plan.id = 'p' + uid();
  var rec = { id: S.plan.id, title: S.plan.title || 'Practice', date: S.plan.date || '', saved: Date.now(), plan: JSON.parse(JSON.stringify(S.plan)) };
  Store.put('plans', rec).then(function () {
    S.plans = S.plans.filter(function (p) { return p.id !== rec.id; }).concat([rec]); persist(); toast('Plan saved');
  }).catch(function (e) { toast(e.message, true); }).then(function () { busy(btn, false); });
}
function openPlans() { renderPlanList(); openModal('plansModal'); }
function renderPlanList() {
  var list = S.plans.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || b.saved - a.saved; });
  $('planList').innerHTML = list.length ? list.map(function (p) {
    return '<div class="pl"><div><b>' + esc(p.title) + '</b><br><span class="hint">' + esc(p.date ? fmtDate(p.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : 'No date') + ' · saved ' + esc(new Date(p.saved).toLocaleDateString()) + '</span></div>' +
      '<button onclick="loadPlan(\'' + p.id + '\',false)">Open</button><button onclick="loadPlan(\'' + p.id + '\',true)" title="Copy as a new plan for today">Copy</button><button class="ghost" title="Delete" onclick="removePlan(\'' + p.id + '\')">🗑</button></div>';
  }).join('') : '<div class="hint">No saved plans yet. Use 💾 Save on a plan.</div>';
}
function loadPlan(id, asCopy) {
  var rec = S.plans.filter(function (p) { return p.id === id; })[0]; if (!rec) return;
  S.plan = JSON.parse(JSON.stringify(rec.plan));
  if (asCopy) { S.plan.id = null; S.plan.date = todayIso(); S.plan.blocks.forEach(function (b) { b.items.forEach(function (it) { it.notes = ''; }); }); }
  S.selBlock = null; refreshPlanFromLibrary(); changed(); closeModal('plansModal'); toast(asCopy ? 'Copied “' + rec.title + '” — save it to keep it' : 'Opened “' + rec.title + '”');
}
function removePlan(id) {
  var rec = S.plans.filter(function (p) { return p.id === id; })[0];
  confirmBox('Delete the saved plan “' + (rec ? rec.title : '') + '”?', 'Delete', true).then(function (ok) {
    if (!ok) return openModal('plansModal');
    Store.remove('plans', id).then(function () { S.plans = S.plans.filter(function (p) { return p.id !== id; }); if (S.plan.id === id) S.plan.id = null; renderPlanList(); openModal('plansModal'); }).catch(function (e) { toast(e.message, true); });
  });
}

/* ---------- drill editor ---------- */
function openDrillEditor(id) {
  var d = id ? drillById(id) : null;
  S.editing = d;
  $('dmTitle').textContent = d ? 'Edit drill' : 'New drill';
  var ps = phases();
  $('dPhase').innerHTML = ps.map(function (p) { return '<option>' + esc(p) + '</option>'; }).join('') + '<option value="__new">+ New phase…</option>';
  $('dPhase').value = d ? d.phase : ((ps.indexOf(LIB.phase) >= 0 && LIB.phase) || ps[ps.length - 1] || '__new');
  $('dPhaseNew').value = '';
  var startArea = d ? d.area : (LIB.area && areas($('dPhase').value).indexOf(LIB.area) >= 0 ? LIB.area : '');
  phaseChanged(startArea);
  $('dName').value = d ? d.name : ''; $('dDetails').value = d ? d.details : ''; $('dLink').value = d ? d.link : '';
  setEditImg(d ? d.image || '' : '');
  $('dDelete').style.display = d ? '' : 'none'; $('dDelete').textContent = d && d.builtin ? 'Hide drill' : 'Delete drill';
  $('dReset').style.display = d && d.builtin && d.edited ? '' : 'none';
  $('dFill').style.display = IN_CLAUDE ? '' : 'none';
  openModal('drillModal'); setTimeout(function () { $('dName').focus(); }, 50);
}
function phaseChanged(keep) {
  var v = $('dPhase').value; $('dPhaseNew').style.display = v === '__new' ? '' : 'none';
  if (v === '__new') setTimeout(function () { $('dPhaseNew').focus(); }, 0);
  var list = v === '__new' ? [] : areas(v), cur = keep;
  if (cur === undefined) { cur = $('dArea').value.trim(); if (list.indexOf(cur) < 0) cur = ''; }
  setAreaOptions(list, cur);
}
function setAreaOptions(list, cur) {
  var sel = $('dAreaSel'), inp = $('dArea');
  sel.innerHTML = '<option value="">Choose where it goes…</option>' + list.map(function (a) { return '<option>' + esc(a) + '</option>'; }).join('') + '<option value="__new">+ New area…</option>';
  if (cur && list.indexOf(cur) >= 0) { sel.value = cur; inp.value = cur; inp.style.display = 'none'; }
  else if (cur || !list.length) { sel.value = '__new'; inp.value = cur || ''; inp.style.display = ''; }
  else { sel.value = ''; inp.value = ''; inp.style.display = 'none'; }
}
function areaChanged() { var v = $('dAreaSel').value, inp = $('dArea'); if (v === '__new') { inp.value = ''; inp.style.display = ''; inp.focus(); } else { inp.value = v; inp.style.display = 'none'; } }
function drillForm() {
  return { phase: $('dPhase').value === '__new' ? $('dPhaseNew').value.trim() : $('dPhase').value, area: $('dArea').value.trim(),
    name: $('dName').value.trim(), details: $('dDetails').value.trim(), link: $('dLink').value.trim(), image: S.editImg || '' };
}
/* Drill picture in the editor: upload, drop or paste */
function setEditImg(v) {
  S.editImg = v || ''; var src = imgSrc(S.editImg);
  $('dImgPrev').innerHTML = src ? '<img src="' + esc(src) + '" alt="Drill diagram">' : '<span>No picture yet.<br>Drop or paste an image here, or choose a file.</span>';
  $('dImgBox').classList.toggle('has', !!src);
  $('dImgPick').textContent = src ? 'Replace picture' : 'Choose picture';
  $('dImgDel').style.display = src ? '' : 'none';
}
function takeDrillImage(file) {
  if (!file) return;
  $('dImgPrev').innerHTML = '<span>Loading picture…</span>';
  prepareDrillImage(file).then(function (url) {
    if (url.length > 1500000) throw new Error('That picture is too large. Try a smaller image or a screenshot.');
    setEditImg(url);
  }).catch(function (err) { setEditImg(S.editImg); toast(err.message, true); });
}
function wireDrillImage() {
  var box = $('dImgBox');
  $('dImgIn').addEventListener('change', function () { takeDrillImage(this.files[0]); this.value = ''; });
  box.addEventListener('dragover', function (e) { e.preventDefault(); box.classList.add('drag'); });
  box.addEventListener('dragleave', function () { box.classList.remove('drag'); });
  box.addEventListener('drop', function (e) { e.preventDefault(); box.classList.remove('drag'); takeDrillImage(e.dataTransfer.files[0]); });
  document.addEventListener('paste', function (e) {
    if (!$('drillModal').classList.contains('open')) return;
    var f = Array.prototype.filter.call((e.clipboardData && e.clipboardData.files) || [], function (x) { return /^image\//.test(x.type); })[0];
    if (f) { e.preventDefault(); takeDrillImage(f); }
  });
}
function saveDrill() {
  var f = drillForm(), e = S.editing;
  if (!f.name || !f.phase) return toast('Phase and drill name are required', true);
  if (!f.area) return toast('Choose an Area of Focus (where the drill goes)', true);
  if (f.link && !safeUrl(f.link)) return toast('Links need to start with https://', true);
  var dupe = !e && S.drills.some(function (d) { return d.name.toLowerCase() === f.name.toLowerCase(); });
  (dupe ? confirmBox('A drill named “' + f.name + '” already exists. Add another?', 'Add anyway') : Promise.resolve(true)).then(function (ok) {
    if (!ok) return openModal('drillModal');
    var doc = e ? Object.assign({}, S.drillDocs[e.id] || {}, f, { id: e.id }) : Object.assign({ id: 'c' + uid(), created: Date.now() }, f);
    if (e && e.builtin) doc.edited = true;
    busy($('dSave'), true, 'Saving…');
    Store.put('drills', doc).then(function () {
      S.drillDocs[doc.id] = doc; rebuildDrills(); refreshPlanFromLibrary(); renderFilters(); renderLibrary(); renderPlan();
      closeModal('drillModal'); toast(e ? 'Drill updated' : 'Drill added to your library');
    }).catch(function (err) { toast(err.message, true); }).then(function () { busy($('dSave'), false); });
  });
}
function deleteDrill() { var e = S.editing; if (!e) return; closeModal('drillModal'); quickDelete(e.id); }
function resetDrill() {
  var e = S.editing; if (!e || !e.builtin) return;
  Store.remove('drills', e.id).then(function () { delete S.drillDocs[e.id]; rebuildDrills(); refreshPlanFromLibrary(); renderLibrary(); renderPlan(); closeModal('drillModal'); toast('Drill reset to the original'); })
    .catch(function (err) { toast(err.message, true); });
}

/* ---------- link → drill (uses Claude inside claude.ai) ---------- */
function aiDrill(url, hint) {
  url = String(url || '').trim();
  if (!safeUrl(url)) return Promise.reject(new Error('That doesn’t look like a web link (it should start with https://): ' + url));
  if (!String(hint || '').trim()) return Promise.reject(new Error('Add a short description of what the video or page shows — Claude can’t open links from inside this page.'));
  return window.claude.use('sample').catch(function () { return null; }).then(function (sample) {
    if (!sample) throw new Error('Claude isn’t available in this view.');
    var ph = {}, ar = {}; S.drills.forEach(function (d) { ph[d.phase] = 1; ar[d.phase + ' → ' + d.area] = 1; });
    var level = (S.team && S.team.level) || 'youth';
    var prompt = 'You help a baseball coach (' + level + ' team) add a drill to their practice drill library, from a link and the coach\'s description of it.\n\n' +
      'Existing Phase values: ' + Object.keys(ph).join(', ') + '\nExisting Phase → Area of Focus values:\n- ' + Object.keys(ar).join('\n- ') +
      '\nExisting drill names (avoid duplicates): ' + S.drills.map(function (d) { return d.name; }).join('; ') +
      '\n\nRules:\n- Reuse an existing Phase and Area of Focus when one fits; only invent a new Area if none fit.\n- name: short, coach-friendly drill name (2-5 words).\n' +
      '- details: plain sentences a volunteer coach can run on the field: setup and equipment, how it runs, 1-3 key coaching points. Under ~90 words, right for the age group, no markdown.\n' +
      '- You cannot open the link; rely on the coach\'s description and what the URL itself reveals. Set confidence "low" if the description is vague.\n- suggestedMinutes: typical time for this drill in a 1-hour practice.\n\n' +
      'Link: ' + url + '\nCoach\'s description: ' + hint + '\n\nReply with only a JSON object: {"phase": string, "area": string, "name": string, "details": string, "suggestedMinutes": integer, "confidence": "high"|"medium"|"low"}';
    return sample.json(prompt).then(function (v) {
      if (!v || typeof v !== 'object') throw new Error('Claude’s answer couldn’t be read. Try again.');
      return { phase: String(v.phase || ''), area: String(v.area || ''), name: String(v.name || ''), details: String(v.details || ''), suggestedMinutes: parseInt(v.suggestedMinutes, 10) || 10,
        confidence: /^(high|medium|low)$/.test(v.confidence) ? v.confidence : 'medium', link: url };
    }, function (e) {
      if (e && e.code === 'not_granted') throw new Error('Allow Claude for this page when claude.ai asks, then try again.');
      if (e && e.code === 'rate_limited') throw new Error('Too many requests to Claude just now. Wait a minute and try again.');
      throw new Error((e && e.message) || 'Claude couldn’t write this drill. Try again.');
    });
  });
}
function fillFromLink() {
  var url = $('dLink').value.trim(); if (!url) return toast('Paste a link first', true);
  var hint = $('dName').value.trim() + (($('dDetails').value.trim()) ? ' — ' + $('dDetails').value.trim() : '');
  busy($('dFill'), true, 'Writing…');
  aiDrill(url, hint).then(function (r) {
    if (!$('dName').value.trim()) $('dName').value = r.name;
    $('dDetails').value = r.details;
    if (!$('dArea').value.trim() && r.area) { var ph = $('dPhase').value; setAreaOptions(ph === '__new' ? [] : areas(ph), r.area); }
    toast(r.confidence === 'low' ? 'Draft written — double-check it' : 'Details drafted');
  }).catch(function (e) { toast(e.message.replace('Add a short description of what the video or page shows', 'Type the drill name or a few words about it first'), true); }).then(function () { busy($('dFill'), false); });
}
function openImport() {
  $('iAiNote').innerHTML = IN_CLAUDE ? 'Describe what each video or page shows, and Claude writes it up as a drill for your library. Review each one before saving.'
    : '<b>Link import is coming to the app version.</b> For now, use “+ New drill” and paste the link into the drill.';
  $('iGo').disabled = !IN_CLAUDE;
  openModal('importModal'); setTimeout(function () { $('iLinks').focus(); }, 50);
}
function runImport() {
  var links = $('iLinks').value.split(/[\s,]+/).map(function (s) { return s.trim(); }).filter(function (s) { return /^https?:\/\//i.test(s); });
  if (!links.length) return toast('Paste at least one link (starting with https://)', true);
  var hint = $('iHint').value.trim(), go = $('iGo'); busy(go, true, 'Writing…');
  var existing = {}; S.drills.forEach(function (d) { if (d.link) existing[d.link.split('?')[0]] = d.name; });
  var i = 0;
  (function next() {
    if (i >= links.length) { busy(go, false); $('iStatus').textContent = ''; $('iLinks').value = ''; return; }
    var url = links[i++]; $('iStatus').textContent = 'Link ' + i + ' of ' + links.length + '…';
    var dr = { id: uid(), url: url, state: 'loading', dup: existing[url.split('?')[0]] || null };
    S.drafts.push(dr); renderDrafts();
    aiDrill(url, hint).then(function (r) { dr.state = 'ready'; dr.d = r; }).catch(function (e) { dr.state = 'error'; dr.err = e.message; }).then(function () { renderDrafts(); next(); });
  })();
}
function renderDrafts() {
  var ps = phases();
  $('drafts').innerHTML = S.drafts.map(function (dr) {
    var head = '<div class="dh"><span style="flex:1">🔗 ' + esc(dr.url) + '</span>' + (dr.d ? '<span class="conf ' + dr.d.confidence + '">' + dr.d.confidence + ' confidence</span>' : '') + '</div>';
    if (dr.state === 'loading') return '<div class="draft">' + head + '<div class="hint"><span class="spin"></span> Writing the drill…</div></div>';
    if (dr.state === 'error') return '<div class="draft err">' + head + '<div>' + esc(dr.err) + '</div><div><button onclick="dropDraft(\'' + dr.id + '\')">Dismiss</button></div></div>';
    if (dr.state === 'saved') return '<div class="draft saved">' + head + '<div>✓ Saved “' + esc(dr.d.name) + '” to your library</div></div>';
    var d = dr.d, f = function (k) { return 'data-k="' + k + '" data-id="' + dr.id + '" oninput="editDraft(this)"'; };
    var phaseOpts = ps.indexOf(d.phase) < 0 ? ps.concat([d.phase]) : ps;
    var areaList = areas(d.phase), aOpts = areaList.indexOf(d.area) < 0 && d.area ? areaList.concat([d.area]) : areaList;
    return '<div class="draft">' + head + (dr.dup ? '<div style="color:var(--warn);font-size:12.5px">⚠ This link is already in your library as “' + esc(dr.dup) + '”.</div>' : '') +
      '<div class="two"><div><label>Phase</label><select ' + f('phase') + '>' + phaseOpts.map(function (p) { return '<option' + (p === d.phase ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Area of Focus</label><input list="dl-' + dr.id + '" value="' + esc(d.area) + '" ' + f('area') + '><datalist id="dl-' + dr.id + '">' + aOpts.map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist></div></div>' +
      '<div><label>Drill / Activity</label><input value="' + esc(d.name) + '" ' + f('name') + '></div>' +
      '<div><label>Details &amp; Instructions <span class="hint">(suggested ' + d.suggestedMinutes + ' min)</span></label><textarea rows="4" ' + f('details') + '>' + esc(d.details) + '</textarea></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button onclick="dropDraft(\'' + dr.id + '\')">Discard</button><button class="primary" onclick="saveDraft(\'' + dr.id + '\')">Save to library</button></div></div>';
  }).join('');
  $('iSaveAll').disabled = !S.drafts.some(function (d) { return d.state === 'ready'; });
}
function findDraft(id) { return S.drafts.filter(function (d) { return d.id === id; })[0]; }
function editDraft(el) { var dr = findDraft(el.dataset.id); dr.d[el.dataset.k] = el.value; if (el.dataset.k === 'phase') renderDrafts(); }
function dropDraft(id) { S.drafts = S.drafts.filter(function (d) { return d.id !== id; }); renderDrafts(); }
function saveDraft(id) {
  var dr = findDraft(id); if (!dr || dr.state !== 'ready') return Promise.resolve();
  var d = dr.d;
  if (!String(d.area || '').trim() || !String(d.name || '').trim()) { toast('Each drill needs a name and an Area of Focus', true); return Promise.resolve(); }
  var doc = { id: 'c' + uid(), created: Date.now(), phase: d.phase, area: d.area.trim(), name: d.name.trim(), details: d.details, link: safeUrl(d.link || dr.url) };
  dr.state = 'saving';
  return Store.put('drills', doc).then(function () { dr.state = 'saved'; S.drillDocs[doc.id] = doc; rebuildDrills(); renderFilters(); renderLibrary(); renderDrafts(); })
    .catch(function (e) { dr.state = 'ready'; toast(e.message, true); renderDrafts(); });
}
function saveAllDrafts() {
  var ids = S.drafts.filter(function (d) { return d.state === 'ready'; }).map(function (d) { return d.id; }), b = $('iSaveAll'); busy(b, true, 'Saving…');
  ids.reduce(function (p, id) { return p.then(function () { return saveDraft(id); }); }, Promise.resolve()).then(function () { busy(b, false); renderDrafts(); toast('Saved ' + ids.length + ' drill(s)'); });
}

/* ---------- practice plan document ---------- */
function planDoc() {
  var p = S.plan, t = S.team || {}, st = t.standard || {}, rules = (st.rules || []).filter(Boolean), acc = 0, total = totalMinutes(), B = Doc.brand();
  var rows = p.blocks.map(function (b) {
    var mins = blockMinutes(b), tm = p.start ? fmtTime(p.start, acc) : '+' + acc + ' min'; acc += mins;
    var title = b.label || (b.items[0] ? [b.items[0].phase, b.items[0].area].filter(Boolean).join(' · ') : ''), content;
    if (b.kind === 'break') content = '<div class="bk">' + esc(b.label || 'Break') + '</div>';
    else if (b.kind === 'stations') {
      var g = b.items.map(function (_, i) { return String.fromCharCode(65 + i); });
      content = '<div class="bt">' + esc(title) + '</div><div class="rot">Stations run at the same time · ' + b.minutes + ' min each · ' + b.rotations + ' rotation' + (b.rotations > 1 ? 's' : '') + (g.length > 1 ? ' · Groups rotate ' + g.join(' → ') + ' → ' + g[0] : '') + '</div>' +
        '<table class="st"><tr>' + b.items.map(function (it, i) { return '<td><div class="sl">Station ' + g[i] + (it.coach ? ' · Coach ' + esc(it.coach) : '') + '</div>' + itemDoc(it, true) + '</td>'; }).join('') + '</tr></table>';
    } else content = (title ? '<div class="bt">' + esc(title) + '</div>' : '') + b.items.map(function (it) { return itemDoc(it, false); }).join('');
    return '<tr class="' + b.kind + '"><td class="tm"><b>' + tm + '</b><br><span>' + mins + ' min</span></td><td>' + content + '</td><td class="ck"></td></tr>';
  }).join('');
  var meta = [fmtDate(p.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), p.start ? fmtTime(p.start, 0) + ' – ' + fmtTime(p.start, total) : '', p.location, p.coaches ? 'Coaches: ' + p.coaches : ''].filter(Boolean).map(esc).join('  ·  ');
  var tint = mix(B.p, '#ffffff', 0.9), line = mix(B.p, '#ffffff', 0.72), mid = mix(B.p, '#ffffff', 0.82);
  var css = Doc.baseCss() +
    'table.sd{width:100%;border-collapse:separate;border-spacing:5pt 0;margin:0 -5pt 10pt}table.sd td{background:' + tint + ';border:1px solid ' + line + ';border-radius:6pt;padding:6pt 8pt;vertical-align:middle;font-size:9.5pt;font-weight:bold}' +
    'table.sd td.sl{background:none;border:0;padding:0 4pt 0 5pt;width:1%;white-space:nowrap;font-size:13pt;font-style:italic;font-weight:800;color:' + B.p + ';font-family:"Saira Condensed","Arial Narrow",Helvetica,sans-serif}' +
    'table.pl{width:100%}table.pl td{background:none!important;border:0!important;padding:0!important;font-size:9.5pt;font-weight:bold}table.pl td.pn{width:20pt}' +
    '.nb{display:inline-block;width:15pt;height:15pt;line-height:15pt;border-radius:8pt;background:' + B.p + ';color:#fff;text-align:center;font-size:9.5pt}' +
    '.focus{font-size:10.5pt;margin:0 0 10px}table.plan{width:100%}table.plan>tbody>tr>td{border-top:1px solid #d5dae1;padding:7px 8px;vertical-align:top}' +
    'td.tm{width:62pt;text-align:center;background:#f2f4f7;font-size:10pt}td.tm span{color:#666;font-size:9pt}td.ck{width:16pt}' +
    'tr.break td{background:#eef6f0}tr.stations td.tm{background:' + mid + '}.bt{font-size:8.5pt;text-transform:uppercase;letter-spacing:.6px;color:' + B.p + ';font-weight:bold;margin-bottom:3px}' +
    '.bk{font-weight:bold;color:#1f7a4d}.rot{font-size:9pt;color:#555;margin-bottom:4px}.it{margin:2px 0 6px}.nm{font-weight:bold;font-size:11pt}.dt{font-size:9.5pt;color:#333;margin-top:1px}' +
    '.nt{font-size:9.5pt;color:#b26a00;margin-top:2px}.lk{font-size:8pt;color:#1e3354;word-break:break-all}.im{margin-top:4pt}.im img{display:block;max-width:3.4in;max-height:3.4in;width:auto;height:auto;border:1px solid #d5dae1;border-radius:4pt}table.st .im img{max-width:100%;max-height:2.4in}' +
    'table.st{width:100%;table-layout:fixed}table.st td{border:1px solid ' + line + ';background:' + tint + ';padding:5px 6px;vertical-align:top}.sl{font-size:8.5pt;font-weight:bold;text-transform:uppercase;margin-bottom:2px}';
  var body = Doc.header('Practice plan', p.title || 'Practice', meta) +
    (rules.length ? '<table class="sd"><tr><td class="sl">' + esc(st.title || 'Our Standard') + '</td>' + rules.map(function (r, i) { return '<td><table class="pl"><tr><td class="pn"><span class="nb">' + (i + 1) + '</span></td><td>' + esc(r) + '</td></tr></table></td>'; }).join('') + '</tr></table>' : '') +
    (p.focus ? '<div class="focus"><b>Today’s focus:</b> ' + esc(p.focus) + '</div>' : '') +
    '<table class="plan"><tbody>' + rows + '</tbody></table>' + Doc.footer('Total ' + total + ' min · Target ' + (p.target || 60) + ' min');
  return { css: css, body: body, title: p.title || 'Practice plan', fileName: (p.title || 'Practice') + (p.date ? ' ' + p.date : '') };
}
function itemDoc(it, compact) {
  var link = safeUrl(it.link);
  return '<div class="it"><div class="nm">' + esc(it.name) + (!compact && it.coach ? ' <span style="font-weight:normal;color:#666;font-size:9.5pt">— Coach ' + esc(it.coach) + '</span>' : '') + '</div>' +
    (it.details ? '<div class="dt">' + esc(it.details) + '</div>' : '') + (it.notes ? '<div class="nt">▸ ' + esc(it.notes) + '</div>' : '') +
    (link ? '<div class="lk">Video: ' + esc(link) + '</div>' : '') +
    (it.showImg && itemImg(it) ? '<div class="im"><img src="' + esc(itemImg(it)) + '" alt=""></div>' : '') + '</div>';
}
function printPlan() { if (!S.plan.blocks.length) return toast('Add some drills first', true); Doc.print(planDoc()); }
function downloadPdf() { if (!S.plan.blocks.length) return toast('Add some drills first', true); Doc.pdf(planDoc(), $('pdfBtn')); }
wireDrillImage();
