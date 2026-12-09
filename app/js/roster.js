/* Roster: players, the player editor, and the printable team roster. */
var POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
var POS_NAMES = { P: 'Pitcher', C: 'Catcher', '1B': 'First base', '2B': 'Second base', '3B': 'Third base', SS: 'Shortstop', LF: 'Left field', CF: 'Center field', RF: 'Right field', LCF: 'Left-center', RCF: 'Right-center', BN: 'Bench' };
var RO = { showInactive: false, editing: null, pos: [] };

function playerName(p, short) { if (!p) return ''; var f = (p.first || '').trim(), l = (p.last || '').trim(); return short ? (f + (l ? ' ' + l[0] + '.' : '')) : (f + ' ' + l).trim(); }
function playerById(id) { return S.players.filter(function (p) { return p.id === id; })[0]; }
function byNumber(a, b) { var x = parseInt(a.num, 10), y = parseInt(b.num, 10); x = isNaN(x) ? 999 : x; y = isNaN(y) ? 999 : y; return x - y || playerName(a).localeCompare(playerName(b)); }
function activePlayers() { return S.players.filter(function (p) { return p.active !== false; }).sort(byNumber); }

function renderRoster() {
  var all = S.players.slice().sort(byNumber), act = all.filter(function (p) { return p.active !== false; }), list = RO.showInactive ? all : act;
  var rows = list.map(function (p) {
    return '<tr class="' + (p.active === false ? 'inactive' : '') + '" onclick="openPlayer(\'' + p.id + '\')">' +
      '<td class="num">' + esc(p.num || '–') + '</td>' +
      '<td><b>' + esc(playerName(p)) + '</b>' + (p.active === false ? ' <span class="tag">inactive</span>' : '') + (p.notes ? '<div class="hint clamp1">' + esc(p.notes) + '</div>' : '') + '</td>' +
      '<td>' + (p.pos || []).map(function (x, i) { return '<span class="pchip' + (i === 0 ? ' first' : '') + '">' + esc(x) + '</span>'; }).join('') + '</td>' +
      '<td class="c">' + esc((p.bats || '–') + '/' + (p.throws || '–')) + '</td>' +
      '<td class="hide-sm">' + esc(p.grade || '') + '</td>' +
      '<td class="hide-sm">' + esc(p.guardian || '') + (p.phone ? '<div class="hint">' + esc(p.phone) + '</div>' : '') + '</td>' +
      '<td class="c"><button class="ghost" title="Edit">✎</button></td></tr>';
  }).join('');
  $('view-roster').innerHTML = '<div class="page wide"><section class="card">' +
    '<div class="card-h"><h2>Roster <span class="tag">' + act.length + ' active</span></h2>' +
    (all.length > act.length ? '<label class="check small"><input type="checkbox" ' + (RO.showInactive ? 'checked' : '') + ' onchange="RO.showInactive=this.checked;renderRoster()"> Show inactive (' + (all.length - act.length) + ')</label>' : '') +
    '<span class="grow"></span><button onclick="openRosterImport()">⬆ Import roster</button><button onclick="openRosterPrint()">🖨 Print roster</button><button class="primary" onclick="openPlayer()">+ Add player</button></div>' +
    (list.length ? '<div class="tscroll"><table class="grid roster"><thead><tr><th class="num">#</th><th>Player</th><th>Positions</th><th class="c">B/T</th><th class="hide-sm">Age / grade</th><th class="hide-sm">Parent / guardian</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="empty"><b>No players yet</b><br>Add your players to set game lineups and print a team roster.<div class="empty-acts"><button class="primary" onclick="openPlayer()">+ Add players one at a time</button><button onclick="openRosterImport()">⬆ Upload a roster file</button></div><div class="hint">Upload Excel (.xlsx) or CSV, or paste cells from a spreadsheet.</div></div>') +
    '</section></div>';
}

/* ---------- player editor ---------- */
function openPlayer(id) {
  var p = id ? playerById(id) : null; RO.editing = p;
  $('plTitle').textContent = p ? 'Edit player' : 'Add player';
  $('plFirst').value = p ? p.first || '' : ''; $('plLast').value = p ? p.last || '' : ''; $('plNum').value = p ? p.num || '' : '';
  $('plBats').value = p ? p.bats || 'R' : 'R'; $('plThrows').value = p ? p.throws || 'R' : 'R'; $('plGrade').value = p ? p.grade || '' : '';
  $('plGuardian').value = p ? p.guardian || '' : ''; $('plPhone').value = p ? p.phone || '' : ''; $('plEmail').value = p ? p.email || '' : '';
  $('plNotes').value = p ? p.notes || '' : ''; $('plActive').checked = p ? p.active !== false : true;
  $('plDelete').style.display = p ? '' : 'none'; $('plAnother').style.display = p ? 'none' : '';
  RO.pos = p ? (p.pos || []).slice() : []; renderPosPicker();
  openModal('playerModal'); setTimeout(function () { $('plFirst').focus(); }, 50);
}
function renderPosPicker() {
  $('plPos').innerHTML = POSITIONS.map(function (x) {
    var i = RO.pos.indexOf(x);
    return '<button type="button" class="poschip' + (i >= 0 ? ' on' : '') + '" title="' + POS_NAMES[x] + '" onclick="togglePos(\'' + x + '\')">' + x + (i >= 0 ? '<sup>' + (i + 1) + '</sup>' : '') + '</button>';
  }).join('');
}
function togglePos(x) { var i = RO.pos.indexOf(x); if (i >= 0) RO.pos.splice(i, 1); else RO.pos.push(x); renderPosPicker(); }
function savePlayer(another) {
  var first = $('plFirst').value.trim(), last = $('plLast').value.trim();
  if (!first && !last) return toast('Enter the player’s name', true);
  var num = $('plNum').value.trim(), e = RO.editing;
  var clash = num && S.players.filter(function (p) { return p.active !== false && p.num === num && (!e || p.id !== e.id); })[0];
  var p = Object.assign({}, e || { id: 'pl' + uid(), created: Date.now() }, {
    first: first, last: last, num: num, pos: RO.pos.slice(), bats: $('plBats').value, throws: $('plThrows').value, grade: $('plGrade').value.trim(),
    guardian: $('plGuardian').value.trim(), phone: $('plPhone').value.trim(), email: $('plEmail').value.trim(), notes: $('plNotes').value.trim(), active: $('plActive').checked
  });
  var btn = another ? $('plAnother') : $('plSave'); busy(btn, true, 'Saving…');
  Store.put('players', p).then(function () {
    S.players = S.players.filter(function (x) { return x.id !== p.id; }).concat([p]);
    renderRoster(); if (S.ready.games) renderGames();
    if (clash) toast('Saved — note: #' + num + ' is also ' + playerName(clash) + '’s number', true); else toast(e ? 'Player updated' : playerName(p) + ' added');
    if (another) { openPlayer(); } else closeModal('playerModal');
  }).catch(function (err) { toast(err.message, true); }).then(function () { busy(btn, false); });
}
function deletePlayer() {
  var p = RO.editing; if (!p) return;
  closeModal('playerModal');
  confirmBox('Remove ' + playerName(p) + ' from the roster? They’ll also be taken off saved lineups. To keep their history, mark them inactive instead.', 'Remove', true).then(function (ok) {
    if (!ok) return openPlayer(p.id);
    Store.remove('players', p.id).then(function () {
      S.players = S.players.filter(function (x) { return x.id !== p.id; }); renderRoster(); if (S.ready.games) renderGames(); toast(playerName(p) + ' removed');
    }).catch(function (e) { toast(e.message, true); });
  });
}

/* ---------- printable roster ---------- */
function openRosterPrint() { if (!activePlayers().length) return toast('Add players first', true); openModal('rosterPrintModal'); }
function rosterDoc() {
  var t = S.team || {}, contacts = $('rpContacts').checked, coaches = $('rpCoaches').checked, B = Doc.brand(), line = mix(B.p, '#ffffff', 0.72), tint = mix(B.p, '#ffffff', 0.92);
  var ps = activePlayers();
  var css = Doc.baseCss() + 'table.r{width:100%;font-size:10pt}table.r th{background:' + B.p + ';color:#fff;text-align:left;padding:5pt 6pt;font-size:8.5pt;text-transform:uppercase;letter-spacing:.5px}' +
    'table.r td{padding:5pt 6pt;border-bottom:1px solid ' + line + ';vertical-align:top}table.r tr:nth-child(even) td{background:' + tint + '}td.n{width:26pt;text-align:center;font-weight:bold;font-size:12pt;color:' + B.p + '}' +
    'h2{font-size:11pt;margin:14pt 0 5pt;color:' + B.p + ';text-transform:uppercase;letter-spacing:.6px}.sm{font-size:8.5pt;color:#555}';
  var head = '<tr><th>#</th><th>Player</th><th>Positions</th><th>B/T</th><th>Age / grade</th>' + (contacts ? '<th>Parent / guardian</th><th>Phone</th><th>Email</th>' : '') + '</tr>';
  var rows = ps.map(function (p) {
    return '<tr><td class="n">' + esc(p.num || '') + '</td><td><b>' + esc(playerName(p)) + '</b></td><td>' + esc((p.pos || []).join(', ')) + '</td><td>' + esc((p.bats || '') + '/' + (p.throws || '')) + '</td><td>' + esc(p.grade || '') + '</td>' +
      (contacts ? '<td>' + esc(p.guardian || '') + '</td><td>' + esc(p.phone || '') + '</td><td class="sm">' + esc(p.email || '') + '</td>' : '') + '</tr>';
  }).join('');
  var cs = (t.coaches || []).filter(function (c) { return c.name; });
  var body = Doc.header('Team roster', t.name || 'Roster', esc([t.level, t.season, t.homeField].filter(Boolean).join('  ·  ')), ps.length + ' players') +
    '<table class="r">' + head + rows + '</table>' +
    (coaches && cs.length ? '<h2>Coaches</h2><table class="r"><tr><th>Name</th><th>Role</th>' + (contacts ? '<th>Phone</th><th>Email</th>' : '') + '</tr>' +
      cs.map(function (c) { return '<tr><td><b>' + esc(c.name) + '</b></td><td>' + esc(c.role || '') + '</td>' + (contacts ? '<td>' + esc(c.phone || '') + '</td><td class="sm">' + esc(c.email || '') + '</td>' : '') + '</tr>'; }).join('') + '</table>' : '') +
    Doc.footer('Updated ' + new Date().toLocaleDateString());
  return { css: css, body: body, title: 'Team roster', fileName: (t.name || 'Team') + ' roster', landscape: contacts };
}
