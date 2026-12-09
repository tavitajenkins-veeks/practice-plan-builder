/* Games: schedule, who's playing, batting order, inning-by-inning defense, fair auto-fill,
 * field view, and printable lineup + umpire exchange cards. */
var GM = { cur: null, inning: 0, saving: false };
var IF_POS = ['P', 'C', '1B', '2B', '3B', 'SS'];

function gamePositions(g) { return +g.outfielders === 4 ? ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'LCF', 'RCF', 'RF'] : POSITIONS.slice(); }
function posClass(x) { return !x ? 'empty' : x === 'BN' ? 'bn' : x === 'P' ? 'pp' : x === 'C' ? 'cc' : IF_POS.indexOf(x) >= 0 ? 'if' : 'of'; }
function gameById(id) { return S.games.filter(function (g) { return g.id === id; })[0]; }
function gameTitle(g) { return (g.homeAway === 'away' ? '@ ' : 'vs ') + (g.opponent || 'Opponent TBD'); }

// Players in the lineup: active, not marked out, in batting order (new players go to the end).
function lineup(g) {
  var present = activePlayers().filter(function (p) { return !(g.absent || {})[p.id]; }), ids = present.map(function (p) { return p.id; });
  var order = (g.order || []).filter(function (id) { return ids.indexOf(id) >= 0; });
  present.forEach(function (p) { if (order.indexOf(p.id) < 0) order.push(p.id); });
  return order.map(playerById);
}
function cell(g, pid, i) { return ((g.def || {})[pid] || [])[i] || ''; }
function setCell(g, pid, i, v) { g.def = g.def || {}; var a = g.def[pid] || (g.def[pid] = []); while (a.length < g.innings) a.push(''); a[i] = v; }

/* ---------- list ---------- */
function renderGames() {
  var today = todayIso();
  var up = S.games.filter(function (g) { return (g.date || '') >= today; }).sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
  var past = S.games.filter(function (g) { return (g.date || '') < today; }).sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
  var item = function (g) {
    var st = lineupStatus(g);
    return '<button class="gitem' + (GM.cur === g.id ? ' on' : '') + '" onclick="openGame(\'' + g.id + '\')"><span class="gd"><b>' + esc(fmtDate(g.date, { month: 'short', day: 'numeric' }) || 'TBD') + '</b>' + esc(g.time ? fmtClock(g.time) : '') + '</span>' +
      '<span class="gt"><b>' + esc(gameTitle(g)) + '</b><span class="' + (st.ok ? 'ok' : 'warn') + '">' + esc(st.text) + '</span></span></button>';
  };
  $('view-games').innerHTML = '<div class="split"><section class="card glist"><div class="card-h"><h2>Games</h2><span class="grow"></span><button class="primary" onclick="newGame()">+ New game</button></div>' +
    (S.games.length ? (up.length ? '<div class="sub-h">Upcoming</div>' + up.map(item).join('') : '') + (past.length ? '<div class="sub-h">Past</div>' + past.map(item).join('') : '')
      : '<div class="empty">' + (activePlayers().length ? 'No games yet.<br>Add one to build a lineup.' : 'Add players on the <b>Roster</b> tab first, then create a game to build its lineup.') + '</div>') +
    '</section><section class="card geditor" id="gEditor"></section></div>';
  renderGameEditor();
}
function lineupStatus(g) {
  var L = lineup(g), pos = gamePositions(g), bad = 0, empty = 0;
  for (var i = 0; i < g.innings; i++) {
    var seen = {};
    L.forEach(function (p) { var v = cell(g, p.id, i); if (!v) empty++; else if (v !== 'BN') seen[v] = (seen[v] || 0) + 1; });
    pos.forEach(function (x) { if ((seen[x] || 0) !== 1 && L.length >= pos.length) bad++; });
  }
  if (!L.length) return { ok: false, text: 'No players' };
  if (empty === L.length * g.innings) return { ok: false, text: L.length + ' playing · no positions yet' };
  return bad || empty ? { ok: false, text: 'Lineup unfinished' } : { ok: true, text: '✓ Lineup ready' };
}
function newGame() {
  if (!activePlayers().length) { toast('Add players to your roster first', true); return showView('roster'); }
  var g = { id: 'g' + uid(), opponent: '', date: todayIso(), time: '', location: (S.team && S.team.homeField) || '', homeAway: 'home', innings: 6, outfielders: 3, notes: '',
    absent: {}, order: activePlayers().map(function (p) { return p.id; }), def: {}, created: Date.now() };
  S.games.push(g); GM.cur = g.id; GM.inning = 0; saveGameNow(g); renderGames();
  setTimeout(function () { var el = $('gOpp'); if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 60);
}
function openGame(id) { GM.cur = id; GM.inning = 0; renderGames(); if (window.innerWidth < 980) setTimeout(function () { $('gEditor').scrollIntoView({ behavior: 'smooth' }); }, 30); }

/* ---------- saving ---------- */
var saveGameLater = debounce(function () { var g = gameById(GM.cur); if (g) saveGameNow(g); }, 700);
function saveGameNow(g) {
  g.updated = Date.now(); setGState('Saving…');
  return Store.put('games', g).then(function () { setGState('Saved ✓'); }).catch(function (e) { setGState('Not saved'); toast(e.message, true); });
}
function setGState(t) { var el = $('gState'); if (el) el.textContent = t; }
function gChanged(full) { saveGameLater(); if (full) renderGameEditor(); updateGameListItem(); }
function updateGameListItem() {
  var g = gameById(GM.cur), el = document.querySelector('.gitem.on'); if (!g || !el) return;
  var st = lineupStatus(g); el.querySelector('.gt').innerHTML = '<b>' + esc(gameTitle(g)) + '</b><span class="' + (st.ok ? 'ok' : 'warn') + '">' + esc(st.text) + '</span>';
}
function gSet(k, v) {
  var g = gameById(GM.cur); if (!g) return;
  if (k === 'innings') { v = Math.max(1, Math.min(12, parseInt(v, 10) || 6)); if (GM.inning >= v) GM.inning = v - 1; }
  if (k === 'outfielders') { v = +v; var drop = v === 4 ? ['CF'] : ['LCF', 'RCF']; Object.keys(g.def || {}).forEach(function (pid) { g.def[pid] = g.def[pid].map(function (x) { return drop.indexOf(x) >= 0 ? '' : x; }); }); }
  g[k] = v; gChanged(k === 'innings' || k === 'outfielders');
  if (k === 'date' || k === 'time') renderGames();
}
function deleteGame() {
  var g = gameById(GM.cur); if (!g) return;
  confirmBox('Delete the game ' + gameTitle(g) + (g.date ? ' on ' + fmtDate(g.date) : '') + ' and its lineup?', 'Delete', true).then(function (ok) {
    if (!ok) return;
    Store.remove('games', g.id).then(function () { S.games = S.games.filter(function (x) { return x.id !== g.id; }); GM.cur = null; renderGames(); toast('Game deleted'); }).catch(function (e) { toast(e.message, true); });
  });
}

/* ---------- editor ---------- */
function renderGameEditor() {
  var el = $('gEditor'); if (!el) return;
  var g = gameById(GM.cur);
  if (!g) { el.innerHTML = '<div class="empty">' + (S.games.length ? 'Pick a game to set its lineup.' : '<b>Build a game lineup</b><br>Set who’s playing, the batting order and every player’s position for each inning. Auto-fill shares playing time fairly, then print a dugout lineup card and umpire cards.') + '</div>'; return; }
  var L = lineup(g), pos = gamePositions(g), act = activePlayers();
  var opts = function (v) { return '<option value=""></option>' + pos.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '<option value="BN"' + (v === 'BN' ? ' selected' : '') + '>Bench</option>'; };
  var inn = []; for (var i = 0; i < g.innings; i++) inn.push(i);
  var checks = inn.map(function (i) { return inningCheck(g, L, pos, i); });
  var others = S.games.filter(function (x) { return x.id !== g.id && (x.order || []).length; }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });

  var rows = L.map(function (p, r) {
    var c = counts(g, p.id);
    return '<tr><td class="ord"><span>' + (r + 1) + '</span><span class="mv"><button class="ghost" title="Move up" onclick="gMove(' + r + ',-1)" ' + (r ? '' : 'disabled') + '>▲</button><button class="ghost" title="Move down" onclick="gMove(' + r + ',1)" ' + (r < L.length - 1 ? '' : 'disabled') + '>▼</button></span></td>' +
      '<td class="num">' + esc(p.num || '') + '</td><td class="pn"><b>' + esc(playerName(p, true)) + '</b><span class="hint">' + esc((p.pos || []).slice(0, 3).join(' ')) + '</span></td>' +
      inn.map(function (i) { var v = cell(g, p.id, i), dup = v && v !== 'BN' && checks[i].dup.indexOf(v) >= 0; return '<td><select class="pos ' + posClass(v) + (dup ? ' dup' : '') + '" aria-label="Inning ' + (i + 1) + ' position for ' + esc(playerName(p)) + '" onchange="gPos(\'' + p.id + '\',' + i + ',this.value)">' + opts(v) + '</select></td>'; }).join('') +
      '<td class="cnt">' + c.inf + '</td><td class="cnt">' + c.of + '</td><td class="cnt' + (c.bn ? ' b' : '') + '">' + c.bn + '</td></tr>';
  }).join('');

  el.innerHTML = '<div class="card-h"><h2>' + esc(gameTitle(g)) + '</h2><span class="hint" id="gState">Saved ✓</span><span class="grow"></span><button class="ghost" title="Delete game" onclick="deleteGame()">🗑</button></div>' +
    '<div class="fgrid g4">' +
    '<div class="span2"><label>Opponent</label><input id="gOpp" value="' + esc(g.opponent) + '" placeholder="Team name" oninput="gSet(\'opponent\',this.value);gTitleRefresh()"></div>' +
    '<div><label>Date</label><input type="date" value="' + esc(g.date) + '" onchange="gSet(\'date\',this.value)"></div>' +
    '<div><label>Time</label><input type="time" value="' + esc(g.time) + '" onchange="gSet(\'time\',this.value)"></div>' +
    '<div class="span2"><label>Location</label><input value="' + esc(g.location) + '" oninput="gSet(\'location\',this.value)"></div>' +
    '<div><label>Home / away</label><select onchange="gSet(\'homeAway\',this.value);renderGames()"><option value="home"' + (g.homeAway !== 'away' ? ' selected' : '') + '>Home</option><option value="away"' + (g.homeAway === 'away' ? ' selected' : '') + '>Away</option></select></div>' +
    '<div class="two-sm"><div><label>Innings</label><input type="number" min="1" max="12" value="' + g.innings + '" onchange="gSet(\'innings\',this.value)"></div>' +
    '<div><label>Outfield</label><select onchange="gSet(\'outfielders\',this.value)"><option value="3"' + (+g.outfielders !== 4 ? ' selected' : '') + '>3 OF</option><option value="4"' + (+g.outfielders === 4 ? ' selected' : '') + '>4 OF</option></select></div></div>' +
    '</div>' +
    '<h3>Who’s playing <span class="hint">' + L.length + ' of ' + act.length + ' · tap a name to mark them out</span></h3>' +
    '<div class="avail">' + act.map(function (p) { var out = (g.absent || {})[p.id]; return '<button class="achip' + (out ? ' out' : '') + '" onclick="gAvail(\'' + p.id + '\')">' + (p.num ? '<b>' + esc(p.num) + '</b> ' : '') + esc(playerName(p, true)) + (out ? ' · out' : '') + '</button>'; }).join('') + '</div>' +
    (L.length < pos.length ? '<div class="note warn">Only ' + L.length + ' players for ' + pos.length + ' positions — some spots will stay open.</div>' : '') +
    '<h3>Batting order &amp; positions</h3>' +
    '<div class="btnrow"><button class="primary" onclick="gAutoFill()">⚡ Auto-fill positions</button><button onclick="gClear()">Clear positions</button>' +
    (others.length ? '<select class="inline" onchange="gCopyOrder(this.value);this.value=\'\'"><option value="">Copy batting order from…</option>' + others.slice(0, 15).map(function (o) { return '<option value="' + o.id + '">' + esc(fmtDate(o.date, { month: 'short', day: 'numeric' }) + ' ' + gameTitle(o)) + '</option>'; }).join('') + '</select>' : '') +
    '<span class="hint">Auto-fill keeps any spots you set and fills the rest, using each player’s preferred positions and rotating the bench fairly.</span></div>' +
    '<div class="tscroll"><table class="grid lineup"><thead><tr><th class="ord">Bat</th><th class="num">#</th><th class="pn">Player</th>' + inn.map(function (i) { return '<th class="inn' + (i === GM.inning ? ' on' : '') + '" onclick="GM.inning=' + i + ';renderGameEditor()" title="Show on field">' + (i + 1) + '</th>'; }).join('') +
    '<th class="cnt" title="Innings in the infield">IF</th><th class="cnt" title="Innings in the outfield">OF</th><th class="cnt" title="Innings on the bench">BN</th></tr></thead><tbody>' + rows + '</tbody>' +
    '<tfoot><tr><td colspan="3" class="hint">Check</td>' + checks.map(function (c, i) { return '<td class="chk ' + (c.ok ? 'ok' : 'bad') + '" title="' + esc(c.text) + '" onclick="GM.inning=' + i + ';renderGameEditor()">' + (c.ok ? '✓' : '!') + '</td>'; }).join('') + '<td colspan="3"></td></tr></tfoot></table></div>' +
    warningsHtml(g, L, checks) +
    '<h3>Field view</h3><div class="inn-tabs">' + inn.map(function (i) { return '<button class="' + (i === GM.inning ? 'on' : '') + (checks[i].ok ? '' : ' bad') + '" onclick="GM.inning=' + i + ';renderGameEditor()">Inning ' + (i + 1) + '</button>'; }).join('') + '</div>' +
    '<div class="field-wrap">' + fieldSvg(g, L, GM.inning) + '</div>' +
    '<div><label>Game notes</label><textarea rows="2" placeholder="Pitch counts, reminders, uniform color…" oninput="gSet(\'notes\',this.value)">' + esc(g.notes || '') + '</textarea></div>' +
    '<div class="btnrow end"><button onclick="Doc.print(lineupDoc())">🖨 Print lineup card</button><button onclick="Doc.pdf(umpireDoc(),this)">⬇ Umpire cards</button><button class="primary" onclick="Doc.pdf(lineupDoc(),this)">⬇ Lineup card PDF</button></div>';
}
function counts(g, pid) {
  var c = { inf: 0, of: 0, bn: 0, p: 0 };
  for (var i = 0; i < g.innings; i++) { var v = cell(g, pid, i); if (v === 'BN') c.bn++; else if (IF_POS.indexOf(v) >= 0) c.inf++; else if (v) c.of++; if (v === 'P') c.p++; }
  return c;
}
function inningCheck(g, L, pos, i) {
  var seen = {}, open = 0;
  L.forEach(function (p) { var v = cell(g, p.id, i); if (!v) open++; else if (v !== 'BN') seen[v] = (seen[v] || 0) + 1; });
  var miss = pos.filter(function (x) { return !seen[x]; }), dup = pos.filter(function (x) { return seen[x] > 1; });
  var parts = []; if (miss.length) parts.push('Open: ' + miss.join(', ')); if (dup.length) parts.push('Doubled: ' + dup.join(', ')); if (open) parts.push(open + ' player' + (open > 1 ? 's' : '') + ' not set');
  return { ok: !parts.length, miss: miss, dup: dup, text: parts.join(' · ') || 'Inning ' + (i + 1) + ' is set' };
}
function warningsHtml(g, L, checks) {
  var w = [];
  checks.forEach(function (c, i) { if (!c.ok && c.text.indexOf('not set') < 0) w.push('Inning ' + (i + 1) + ': ' + c.text); });
  var bn = L.map(function (p) { return counts(g, p.id).bn; }), min = Math.min.apply(null, bn.concat([99])), max = Math.max.apply(null, bn.concat([0]));
  L.forEach(function (p) {
    var c = counts(g, p.id), filled = 0, back = false;
    for (var i = 0; i < g.innings; i++) { if (cell(g, p.id, i)) filled++; if (i && cell(g, p.id, i) === 'BN' && cell(g, p.id, i - 1) === 'BN') back = true; }
    if (filled < g.innings) return;
    if (c.bn - min >= 2) w.push(playerName(p, true) + ' sits ' + c.bn + ' innings — others sit as few as ' + min);
    if (back && max <= 1 + min) w.push(playerName(p, true) + ' sits back-to-back innings');
    if (!c.inf && g.innings >= 4 && L.length > 9) w.push(playerName(p, true) + ' has no infield innings');
  });
  return w.length ? '<ul class="warns">' + w.slice(0, 8).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '';
}

/* ---------- edits ---------- */
function gTitleRefresh() { var g = gameById(GM.cur), h = document.querySelector('#gEditor .card-h h2'); if (g && h) h.textContent = gameTitle(g); updateGameListItem(); }
function gPos(pid, i, v) { var g = gameById(GM.cur); setCell(g, pid, i, v); GM.inning = i; gChanged(true); }
function gMove(r, dir) {
  var g = gameById(GM.cur), ids = lineup(g).map(function (p) { return p.id; }), j = r + dir; if (j < 0 || j >= ids.length) return;
  var t = ids[r]; ids[r] = ids[j]; ids[j] = t;
  var outs = (g.order || []).filter(function (id) { return ids.indexOf(id) < 0; });
  g.order = ids.concat(outs); gChanged(true);
}
function gAvail(pid) { var g = gameById(GM.cur); g.absent = g.absent || {}; if (g.absent[pid]) delete g.absent[pid]; else g.absent[pid] = true; gChanged(true); }
function gCopyOrder(id) {
  var src = gameById(id), g = gameById(GM.cur); if (!src || !g) return;
  var ids = lineup(g).map(function (p) { return p.id; });
  var order = (src.order || []).filter(function (x) { return ids.indexOf(x) >= 0; }); ids.forEach(function (x) { if (order.indexOf(x) < 0) order.push(x); });
  g.order = order.concat((g.order || []).filter(function (x) { return order.indexOf(x) < 0; })); gChanged(true); toast('Batting order copied');
}
function gClear() {
  var g = gameById(GM.cur);
  confirmBox('Clear every position in this lineup? The batting order stays.', 'Clear', true).then(function (ok) { if (ok) { g.def = {}; gChanged(true); } });
}

/* ---------- fair auto-fill ----------
 * Inning by inning: keep spots the coach set, sit the players who have sat least (and not twice in a row),
 * then fill each open position with the best fit: preferred positions first, variety, and an infield turn for everyone. */
function gAutoFill() {
  var g = gameById(GM.cur), L = lineup(g), pos = gamePositions(g), filled = 0;
  if (!L.length) return toast('Mark at least one player as playing', true);
  var fillOrder = ['P', 'C', 'SS', '2B', '3B', '1B', 'CF', 'LCF', 'RCF', 'LF', 'RF'].filter(function (x) { return pos.indexOf(x) >= 0; });
  var benchSlots = Math.max(0, L.length - pos.length);
  for (var i = 0; i < g.innings; i++) {
    var free = L.filter(function (p) { return !cell(g, p.id, i); });
    var taken = {}; L.forEach(function (p) { var v = cell(g, p.id, i); if (v && v !== 'BN') taken[v] = 1; });
    var openPos = fillOrder.filter(function (x) { return !taken[x]; });
    var needBn = Math.max(0, free.length - openPos.length);   // everyone left over after the open spots sits
    // who sits
    var bnSort = free.map(function (p, k) {
      var c = counts(g, p.id), prev = i > 0 && cell(g, p.id, i - 1) === 'BN', idx = L.indexOf(p);
      return { p: p, key: [c.bn, prev ? 1 : 0, (idx - i * benchSlots + L.length * 12) % L.length] };
    }).sort(function (a, b) { return a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2]; });
    var sit = bnSort.slice(0, needBn).map(function (x) { return x.p; });
    sit.forEach(function (p) { setCell(g, p.id, i, 'BN'); filled++; });
    var avail = free.filter(function (p) { return sit.indexOf(p) < 0; });
    // who plays where
    openPos.forEach(function (x) {
      if (!avail.length) return;
      var best = null, bestS = -1e9;
      avail.forEach(function (p) { var s = fitScore(g, p, x, i, L); if (s > bestS) { bestS = s; best = p; } });
      setCell(g, best.id, i, x); filled++; avail.splice(avail.indexOf(best), 1);
    });
    avail.forEach(function (p) { setCell(g, p.id, i, 'BN'); filled++; });
  }
  gChanged(true);
  toast(filled ? 'Filled ' + filled + ' spot' + (filled === 1 ? '' : 's') + ' — adjust anything you like' : 'Every spot is already set');
}
function fitScore(g, p, x, i, L) {
  var prefs = p.pos || [], k = prefs.indexOf(x), c = counts(g, p.id), s = 0;
  if (k >= 0) s += [30, 22, 16][k] || 12;
  else if (x === 'P' || x === 'C') s -= 25;          // only use non-pitchers/catchers there if no one else can
  else if (!prefs.length) s += 10;
  var times = 0; for (var j = 0; j < g.innings; j++) if (j !== i && cell(g, p.id, j) === x) times++;
  s -= times * 5;
  if (IF_POS.indexOf(x) >= 0 && !c.inf) s += 8;
  if (IF_POS.indexOf(x) < 0 && !c.of && c.inf >= 2) s += 3;
  if ((x === 'P' || x === 'C') && i > 0 && cell(g, p.id, i - 1) === x) s += 14;   // keep the battery together
  if (x === 'P' && times >= 3) s -= 80;             // spread pitching: auto-fill caps it at 3 innings (set more by hand)
  if (x === 'C' && times >= 4) s -= 60;
  return s - L.indexOf(p) * 0.01;
}

/* ---------- field view ---------- */
var FIELD_XY = { P: [150, 168], C: [150, 238], '1B': [222, 160], '2B': [190, 100], SS: [110, 100], '3B': [78, 160], LF: [58, 62], CF: [150, 34], RF: [242, 62], LCF: [100, 40], RCF: [200, 40] };
function fieldSvg(g, L, i) {
  var at = {}, bench = [];
  L.forEach(function (p) { var v = cell(g, p.id, i); if (v === 'BN' || !v) bench.push(p); else (at[v] = at[v] || []).push(p); });
  var marks = gamePositions(g).map(function (x) {
    var xy = FIELD_XY[x], ps = at[x] || [], nm = ps.length ? ps.map(function (p) { return (p.num ? '#' + p.num + ' ' : '') + playerName(p, true); }).join(' / ') : 'Open';
    return '<g class="fpos' + (ps.length === 1 ? '' : ' warn') + '"><circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="13"/><text x="' + xy[0] + '" y="' + (xy[1] + 4) + '" class="pl">' + x + '</text>' +
      '<text x="' + xy[0] + '" y="' + (xy[1] + 27) + '" class="nm">' + esc(nm) + '</text></g>';
  }).join('');
  return '<svg viewBox="0 0 300 268" class="field" role="img" aria-label="Positions in inning ' + (i + 1) + '">' +
    '<path d="M150 252 L20 122 A184 184 0 0 1 280 122 Z" class="grass"/><path d="M150 236 L210 176 L150 116 L90 176 Z" class="dirt"/>' +
    '<path d="M150 236 L210 176 L150 116 L90 176 Z" class="lines"/>' + marks + '</svg>' +
    '<div class="benchlist"><b>Bench, inning ' + (i + 1) + ':</b> ' + (bench.length ? bench.map(function (p) { return esc((p.num ? '#' + p.num + ' ' : '') + playerName(p, true)) + (cell(g, p.id, i) ? '' : ' <span class="hint">(not set)</span>'); }).join(', ') : 'nobody') + '</div>';
}

/* ---------- printable lineup card (landscape) ---------- */
function lineupDoc() {
  var g = gameById(GM.cur), t = S.team || {}, L = lineup(g), B = Doc.brand(), line = mix(B.p, '#ffffff', 0.7), tint = mix(B.p, '#ffffff', 0.9);
  var inn = []; for (var i = 0; i < g.innings; i++) inn.push(i);
  var cs = (t.coaches || []).filter(function (c) { return c.name; });
  var meta = [fmtDate(g.date, { weekday: 'long', month: 'long', day: 'numeric' }), g.time ? fmtClock(g.time) : '', g.location, g.homeAway === 'away' ? 'Away' : 'Home'].filter(Boolean).map(esc).join('  ·  ');
  var css = Doc.baseCss() + 'table.lu{width:100%;font-size:11pt}table.lu th{background:' + B.p + ';color:#fff;padding:5pt 4pt;font-size:9pt;text-align:center}table.lu th.l{text-align:left}' +
    'table.lu td{border:1px solid ' + line + ';padding:6pt 4pt;text-align:center;font-weight:bold}table.lu td.l{text-align:left}table.lu td.o{width:22pt;color:' + B.p + ';font-size:12pt}table.lu td.n{width:26pt}' +
    'td.bn{color:#999;font-weight:normal!important;background:#f4f4f4}td.pp{background:' + tint + '}td.cnt{width:22pt;font-weight:normal!important;color:#555}' +
    'table.lu tr.bench td{background:#fafafa;font-weight:normal;font-size:8.5pt;color:#444;vertical-align:top}' +
    '.notes{margin-top:8pt;font-size:9.5pt}.notes b{color:' + B.p + '}';
  var rows = L.map(function (p, r) {
    var c = counts(g, p.id);
    return '<tr><td class="o">' + (r + 1) + '</td><td class="n">' + esc(p.num || '') + '</td><td class="l">' + esc(playerName(p)) + '</td>' +
      inn.map(function (i) { var v = cell(g, p.id, i); return '<td class="' + (v === 'BN' ? 'bn' : v === 'P' ? 'pp' : '') + '">' + esc(v === 'BN' ? '—' : v) + '</td>'; }).join('') + '<td class="cnt">' + c.bn + '</td></tr>';
  }).join('');
  var benchRow = '<tr class="bench"><td colspan="3" class="l"><b>On the bench</b></td>' + inn.map(function (i) {
    return '<td>' + L.filter(function (p) { return cell(g, p.id, i) === 'BN'; }).map(function (p) { return esc(p.num ? '#' + p.num : playerName(p, true)); }).join('<br>') + '</td>';
  }).join('') + '<td></td></tr>';
  var out = activePlayers().filter(function (p) { return (g.absent || {})[p.id]; });
  var body = Doc.header('Lineup card', (t.name || 'Us') + ' ' + gameTitle(g), meta, cs.slice(0, 3).map(function (c) { return esc(c.name) + '<br><span style="font-size:8pt">' + esc(c.role || '') + '</span>'; }).join('<br>')) +
    '<table class="lu"><tr><th>Bat</th><th>#</th><th class="l">Player</th>' + inn.map(function (i) { return '<th>' + (i + 1) + '</th>'; }).join('') + '<th>BN</th></tr>' + rows + benchRow + '</table>' +
    '<div class="notes">' + (out.length ? '<b>Not playing:</b> ' + out.map(function (p) { return esc((p.num ? '#' + p.num + ' ' : '') + playerName(p)); }).join(', ') + '<br>' : '') + (g.notes ? '<b>Notes:</b> ' + esc(g.notes) : '') + '</div>' +
    Doc.footer('P pitcher · C catcher · — bench');
  return { css: css, body: body, title: 'Lineup card', fileName: (t.name || 'Lineup') + ' ' + gameTitle(g).replace('@', 'at') + (g.date ? ' ' + g.date : ''), landscape: true };
}

/* ---------- umpire / exchange cards: two copies on one page ---------- */
function umpireDoc() {
  var g = gameById(GM.cur), t = S.team || {}, L = lineup(g), B = Doc.brand(), line = mix(B.p, '#ffffff', 0.7);
  var head = cs0();
  function cs0() { var c = (t.coaches || []).filter(function (c) { return c.name; })[0]; return c ? c.name : ''; }
  var card = '<div class="uc"><div class="ch"><img src="' + esc(logoSrc()) + '" alt=""><div><b>' + esc(t.name || '') + '</b><br>' + esc(gameTitle(g)) + '<br><span>' + esc([fmtDate(g.date, { month: 'short', day: 'numeric', year: 'numeric' }), g.homeAway === 'away' ? 'Visitor' : 'Home'].filter(Boolean).join(' · ')) + '</span></div></div>' +
    '<table class="ex"><tr><th>Bat</th><th>#</th><th class="l">Player</th><th>Pos</th></tr>' + L.map(function (p, r) { var v = cell(g, p.id, 0); return '<tr><td>' + (r + 1) + '</td><td>' + esc(p.num || '') + '</td><td class="l">' + esc(playerName(p)) + '</td><td>' + esc(v === 'BN' ? 'EH' : v) + '</td></tr>'; }).join('') + '</table>' +
    '<div class="sig">Manager: ' + esc(head) + '<span></span></div><div class="sm">Pos = starting position · EH = extra hitter (bats, starts on the bench)</div></div>';
  var css = Doc.baseCss() + 'table.two{width:100%;border-collapse:separate;border-spacing:10pt 0}table.two>tbody>tr>td{width:50%;vertical-align:top;padding:0}' +
    'td.half{width:3.6in}.uc{border:1.5pt solid ' + B.p + ';border-radius:6pt;padding:8pt}.ch{display:flex;gap:8pt;align-items:center;font-size:10pt;border-bottom:2pt solid ' + B.p + ';padding-bottom:6pt;margin-bottom:6pt}.ch img{height:38pt;width:auto}.ch b{color:' + B.p + ';font-size:11pt}.ch span{color:#555;font-size:9pt}' +
    'table.ex{width:100%;font-size:10pt}table.ex th{font-size:8pt;color:#555;text-transform:uppercase;border-bottom:1px solid ' + line + ';padding:3pt}table.ex td{border-bottom:1px solid ' + line + ';padding:4pt 3pt;text-align:center}table.ex .l{text-align:left}' +
    '.sig{margin-top:12pt;font-size:9pt;display:flex;gap:6pt}.sig span{flex:1;border-bottom:1px solid #333}.sm{font-size:7.5pt;color:#777;margin-top:6pt}';
  return { css: css, body: '<table class="two"><tr><td class="half">' + card + '</td><td class="half">' + card + '</td></tr></table>', title: 'Umpire cards', fileName: (t.name || 'Team') + ' umpire cards ' + (g.date || ''), landscape: false };
}
