/* Roster import: bring players in from an Excel (.xlsx) or CSV file, or cells pasted from a spreadsheet.
   The coach checks which column is which, then players are added (or updated when the name already exists). */
var RI = { rows: [], header: true, map: [], file: '', update: true };

var RI_FIELDS = [
  ['', '— Ignore —'], ['name', 'Full name'], ['first', 'First name'], ['last', 'Last name'], ['num', 'Jersey #'],
  ['pos', 'Positions'], ['bats', 'Bats'], ['throws', 'Throws'], ['bt', 'Bats/Throws (e.g. R/R)'], ['grade', 'Age / grade / birth date'],
  ['guardian', 'Parent / guardian'], ['phone', 'Phone'], ['email', 'Email'], ['notes', 'Notes']
];
var RI_TEMPLATE = ['First Name', 'Last Name', 'Jersey #', 'Positions', 'Bats', 'Throws', 'Age/Grade', 'Parent/Guardian', 'Phone', 'Email', 'Notes'];

function openRosterImport() {
  RI.rows = []; RI.map = []; RI.file = ''; RI.header = true;
  $('riText').value = ''; $('riFileName').textContent = ''; $('riFileIn').value = '';
  riRender(); openModal('rosterImportModal');
}

/* ---------- reading the input ---------- */
function riFile(file) {
  if (!file) return;
  var ext = (file.name.split('.').pop() || '').toLowerCase();
  RI.file = file.name; $('riFileName').textContent = file.name; $('riText').value = '';
  if (ext === 'xls' || ext === 'numbers') { RI.rows = []; riRender(); return toast('That file type can’t be read here. In Excel or Numbers, save it as .xlsx or CSV and try again.', true); }
  var done = function (rows) { riLoad(rows); }, fail = function (e) { RI.rows = []; riRender(); toast('Couldn’t read that file: ' + (e && e.message || e), true); };
  if (ext === 'xlsx' || ext === 'xlsm') file.arrayBuffer().then(readXlsx).then(done, fail);
  else file.text().then(function (t) { done(parseTable(t.replace(/^﻿/, ''))); }, fail);
}
function riPaste() { RI.file = ''; $('riFileName').textContent = ''; riLoad(parseTable($('riText').value)); }
function riDrop(e) { e.preventDefault(); $('riDrop').classList.remove('over'); var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) riFile(f); }

/* A minimal .xlsx reader (an .xlsx is a zip of XML files); reads the first sheet. */
function readXlsx(buf) {
  var dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  var eocd = -1;
  for (var i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return Promise.reject(new Error('it doesn’t look like an Excel file'));
  var count = dv.getUint16(eocd + 10, true), p = dv.getUint32(eocd + 16, true), entries = {};
  for (var n = 0; n < count && dv.getUint32(p, true) === 0x02014b50; n++) {
    var nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    entries[dec.decode(u8.subarray(p + 46, p + 46 + nl))] = { method: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
    p += 46 + nl + el + cl;
  }
  function read(name) {
    var e = entries[name]; if (!e) return Promise.resolve(null);
    var start = e.off + 30 + dv.getUint16(e.off + 26, true) + dv.getUint16(e.off + 28, true), data = u8.subarray(start, start + e.size);
    if (e.method === 0) return Promise.resolve(dec.decode(data));
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('this browser can’t open .xlsx files; save the sheet as CSV instead'));
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  function xml(s) { return s ? new DOMParser().parseFromString(s, 'application/xml') : null; }
  function tags(doc, t) { return doc ? Array.prototype.slice.call(doc.getElementsByTagNameNS('*', t)) : []; }
  return Promise.all([read('xl/workbook.xml'), read('xl/_rels/workbook.xml.rels'), read('xl/sharedStrings.xml')]).then(function (r) {
    var wb = xml(r[0]), rels = xml(r[1]), shared = tags(xml(r[2]), 'si').map(function (si) { return tags(si, 't').map(function (t) { return t.textContent; }).join(''); });
    var sheet = tags(wb, 'sheet')[0], path = 'xl/worksheets/sheet1.xml';
    if (sheet && rels) {
      var rid = sheet.getAttribute('r:id') || sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      var rel = tags(rels, 'Relationship').filter(function (x) { return x.getAttribute('Id') === rid; })[0];
      if (rel) { var t = rel.getAttribute('Target'); path = t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
    }
    return read(path).then(function (s) {
      if (!s) throw new Error('no worksheet found');
      var rows = [];
      tags(xml(s), 'row').forEach(function (row, ri) {
        var out = [], rn = parseInt(row.getAttribute('r'), 10) || ri + 1;
        tags(row, 'c').forEach(function (c, ci) {
          var ref = c.getAttribute('r') || '', col = ci, m = /^([A-Z]+)/.exec(ref);
          if (m) { col = 0; for (var k = 0; k < m[1].length; k++) col = col * 26 + m[1].charCodeAt(k) - 64; col--; }
          var type = c.getAttribute('t'), v = tags(c, 'v')[0], val = v ? v.textContent : '';
          if (type === 's') val = shared[parseInt(val, 10)] || '';
          else if (type === 'inlineStr') val = tags(c, 't').map(function (t) { return t.textContent; }).join('');
          else if (type === 'b') val = val === '1' ? 'TRUE' : 'FALSE';
          while (out.length < col) out.push('');
          out[col] = String(val).trim();
        });
        rows[rn - 1] = out;
      });
      return rows.filter(function (r) { return r && r.some(Boolean); });
    });
  });
}

/* ---------- working out the columns ---------- */
function riGuessHeader(h) {
  h = String(h || '').toLowerCase().trim();
  if (!h) return '';
  if (/^(#|no\.?|num|number)$|jersey|uniform/.test(h)) return 'num';
  if (/e-?mail/.test(h)) return 'email';
  if (/phone|cell|mobile|tel/.test(h)) return 'phone';
  if (/parent|guardian|mom|dad|mother|father|contact name|emergency contact/.test(h)) return 'guardian';
  if (/first/.test(h)) return 'first';
  if (/last|surname|family name/.test(h)) return 'last';
  if (/^(player|name|full name|player name|athlete|athlete name)$/.test(h)) return 'name';
  if (/pos/.test(h)) return 'pos';
  if (/^b\s*\/\s*t$|bats\s*\/\s*throws/.test(h)) return 'bt';
  if (/bat/.test(h)) return 'bats';
  if (/throw/.test(h)) return 'throws';
  if (/age|grade|dob|birth|year|class/.test(h)) return 'grade';
  if (/note|medical|allerg|comment|health/.test(h)) return 'notes';
  return '';
}
function riGuessContent(rows, c) {
  var vals = rows.map(function (r) { return r[c] || ''; }).filter(Boolean); if (!vals.length) return '';
  function share(re) { return vals.filter(function (v) { return re.test(v); }).length / vals.length; }
  if (share(/@.+\./) > .6) return 'email';
  if (share(/^\+?[\d\s().-]{7,}$/) > .6 && share(/\d{3}.*\d{4}/) > .6) return 'phone';
  if (share(/^\d{1,2}$/) > .7) return 'num';
  if (share(/^[RLSB]\s*\/\s*[RL]$/i) > .6) return 'bt';
  if (vals.every(function (v) { return riPositions(v).length; })) return 'pos';
  if (share(/^(r|l|s|right|left|switch|both)$/i) > .7) return 'bats';
  if (share(/[a-z]{2,}/i) > .7) return 'name';
  return '';
}
function riLoad(rows) {
  RI.rows = rows.filter(function (r) { return r.some(Boolean); });
  var hi = -1;
  for (var i = 0; i < Math.min(10, RI.rows.length); i++) if (RI.rows[i].filter(riGuessHeader).length >= 2) { hi = i; break; }
  if (hi > 0) RI.rows = RI.rows.slice(hi);
  RI.header = hi >= 0; riGuessMap(); riRender();
}
function riGuessMap() {
  var cols = RI.rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0), used = {}, body = RI.header ? RI.rows.slice(1) : RI.rows;
  RI.map = [];
  for (var c = 0; c < cols; c++) {
    var f = RI.header ? riGuessHeader(RI.rows[0][c]) : riGuessContent(body, c);
    if (f && used[f] && f !== 'notes') { f = (f === 'bats' && !used.throws) ? 'throws' : ''; }
    if (f) used[f] = true; RI.map.push(f);
  }
  // A lone name column next to another name-like column: "First" + "Last" without headers
  if (!RI.header) { var n = RI.map.indexOf('name'), n2 = RI.map.indexOf('', n + 1); if (n >= 0 && n2 === n + 1 && riGuessContent(body, n2) === '' && body.every(function (r) { return /^[a-z' .-]+$/i.test(r[n2] || ''); }) && body.some(function (r) { return r[n2]; })) { RI.map[n] = 'first'; RI.map[n2] = 'last'; } }
}
function riSetHeader(on) { RI.header = on; riGuessMap(); riRender(); }
function riSetMap(c, f) {
  if (f && f !== 'notes') RI.map = RI.map.map(function (x, i) { return i !== c && x === f ? '' : x; });
  RI.map[c] = f; riRender();
}

/* ---------- turning rows into players ---------- */
var RI_POS = { p: 'P', pitcher: 'P', rhp: 'P', lhp: 'P', c: 'C', catcher: 'C', '1b': '1B', first: '1B', 'first base': '1B', '1st': '1B', '1st base': '1B',
  '2b': '2B', second: '2B', 'second base': '2B', '2nd': '2B', '2nd base': '2B', '3b': '3B', third: '3B', 'third base': '3B', '3rd': '3B', '3rd base': '3B',
  ss: 'SS', short: 'SS', shortstop: 'SS', lf: 'LF', 'left field': 'LF', left: 'LF', cf: 'CF', 'center field': 'CF', center: 'CF', 'centre field': 'CF',
  rf: 'RF', 'right field': 'RF', right: 'RF' };
function riPositions(v) {
  var out = [];
  String(v || '').toLowerCase().split(/[,;\/|&+]+|\s+and\s+/).forEach(function (part) {
    part = part.trim().replace(/\.$/, ''); if (!part) return;
    var hit = RI_POS[part] ? [RI_POS[part]] : part.split(/\s+/).map(function (w) { return RI_POS[w]; });
    hit.forEach(function (x) { if (x && out.indexOf(x) < 0) out.push(x); });
    if (/\b(if|infield)\b/.test(part)) ['1B', '2B', '3B', 'SS'].forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    if (/\b(of|outfield)\b/.test(part)) ['LF', 'CF', 'RF'].forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
  });
  return out;
}
function riHand(v) { v = String(v || '').trim().toLowerCase(); return /^(r|right)/.test(v) ? 'R' : /^(l|left)/.test(v) ? 'L' : /^(s|switch|b|both)/.test(v) ? 'S' : ''; }
function riDate(v, head) {
  if (/^\d{5}(\.\d+)?$/.test(v) && +v > 20000 && +v < 60000 && /dob|birth|date/i.test(head || '')) {
    var d = new Date(Math.round((+v - 25569) * 86400000)); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '/' + d.getUTCFullYear();
  }
  return v;
}
function riNameKey(first, last) { return (first + ' ' + last).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function riRowToPlayer(r) {
  var p = {}, heads = RI.header ? RI.rows[0] : [];
  RI.map.forEach(function (f, c) {
    var v = String(r[c] == null ? '' : r[c]).trim(); if (!f || !v) return;
    if (f === 'name') {
      if (v.indexOf(',') > 0) { var a = v.split(','); p.last = a[0].trim(); p.first = a.slice(1).join(',').trim(); }
      else { var w = v.split(/\s+/); p.last = w.length > 1 ? w.pop() : ''; p.first = w.join(' '); }
    } else if (f === 'pos') p.pos = riPositions(v);
    else if (f === 'bats' || f === 'throws') { var h = riHand(v); if (h) p[f] = f === 'throws' && h === 'S' ? '' : h; }
    else if (f === 'bt') { var bt = v.split(/[\/\-\s]+/); p.bats = riHand(bt[0]); p.throws = riHand(bt[1]); if (p.throws === 'S') p.throws = ''; }
    else if (f === 'num') p.num = v.replace(/^#/, '').replace(/\.0+$/, '');
    else if (f === 'grade') p.grade = riDate(v, heads[c]);
    else if (f === 'notes') p.notes = p.notes ? p.notes + ' · ' + v : v;
    else p[f] = v;
  });
  if (p.pos && !p.pos.length) delete p.pos;
  ['bats', 'throws'].forEach(function (k) { if (!p[k]) delete p[k]; });
  return p;
}
function riPlan() {
  var body = RI.header ? RI.rows.slice(1) : RI.rows, byName = {}, seen = {}, add = [], upd = [], skip = 0;
  S.players.forEach(function (p) { byName[riNameKey(p.first || '', p.last || '')] = p; });
  body.forEach(function (r) {
    var d = riRowToPlayer(r);
    if (!d.first && !d.last) { skip++; return; }
    var key = riNameKey(d.first || '', d.last || '');
    if (seen[key]) { skip++; return; } seen[key] = true;
    var ex = byName[key];
    if (ex) { if (RI.update) upd.push({ ex: ex, d: d }); else skip++; }
    else add.push(d);
  });
  return { add: add, upd: upd, skip: skip };
}

/* ---------- UI ---------- */
function riRender() {
  var box = $('riPreview'), go = $('riGo');
  if (!RI.rows.length) { box.innerHTML = ''; go.disabled = true; go.textContent = 'Import'; return; }
  var cols = RI.map.length, body = RI.header ? RI.rows.slice(1) : RI.rows, shown = body.slice(0, 8);
  var opts = function (c) { return RI_FIELDS.map(function (f) { return '<option value="' + f[0] + '"' + (RI.map[c] === f[0] ? ' selected' : '') + '>' + esc(f[1]) + '</option>'; }).join(''); };
  var head = '', sel = '';
  for (var c = 0; c < cols; c++) {
    sel += '<th><select class="' + (RI.map[c] ? 'on' : '') + '" onchange="riSetMap(' + c + ',this.value)" aria-label="Column ' + (c + 1) + '">' + opts(c) + '</select></th>';
    if (RI.header) head += '<th class="src">' + esc(RI.rows[0][c] || '') + '</th>';
  }
  var rows = shown.map(function (r) { var t = ''; for (var c = 0; c < cols; c++) var v = r[c] || ''; if (RI.map[c] === 'grade' && RI.header) v = riDate(v, RI.rows[0][c]); t += '<td class="' + (RI.map[c] ? '' : 'off') + '">' + esc(v) + '</td>'; return '<tr>' + t + '</tr>'; }).join('');
  var hasName = RI.map.some(function (f) { return f === 'name' || f === 'first' || f === 'last'; });
  var plan = hasName ? riPlan() : null, sum;
  if (!hasName) sum = '<div class="ri-sum warn">Choose which column holds the player’s name (Full name, or First name and Last name).</div>';
  else {
    var bits = [];
    if (plan.add.length) bits.push('<b>' + plan.add.length + '</b> new player' + (plan.add.length === 1 ? '' : 's'));
    if (plan.upd.length) bits.push('<b>' + plan.upd.length + '</b> already on your roster (will be updated)');
    if (plan.skip) bits.push(plan.skip + ' row' + (plan.skip === 1 ? '' : 's') + ' skipped (no name, duplicate' + (RI.update ? '' : ' or already on roster') + ')');
    sum = '<div class="ri-sum">' + (bits.join(' · ') || 'Nothing to import') + '</div>';
    if (plan.add.length) sum += '<div class="hint">First up: ' + plan.add.slice(0, 4).map(function (d) { return esc((d.num ? '#' + d.num + ' ' : '') + ((d.first || '') + ' ' + (d.last || '')).trim()); }).join(', ') + (plan.add.length > 4 ? '…' : '') + '</div>';
  }
  box.innerHTML = '<div class="ri-bar"><b>' + (RI.file ? esc(RI.file) : 'Pasted cells') + '</b> · ' + body.length + ' row' + (body.length === 1 ? '' : 's') +
    '<span class="grow"></span><label class="check small"><input type="checkbox" ' + (RI.header ? 'checked' : '') + ' onchange="riSetHeader(this.checked)"> First row is column names</label></div>' +
    '<div class="hint">Check what each column is. Change any the app got wrong, or set it to “Ignore”.</div>' +
    '<div class="tscroll ri-table"><table class="grid"><thead><tr>' + sel + '</tr>' + (RI.header ? '<tr>' + head + '</tr>' : '') + '</thead><tbody>' + rows + '</tbody></table></div>' +
    (body.length > shown.length ? '<div class="hint">…and ' + (body.length - shown.length) + ' more rows</div>' : '') + sum +
    (plan && (plan.upd.length || S.players.length) ? '<label class="check small"><input type="checkbox" ' + (RI.update ? 'checked' : '') + ' onchange="RI.update=this.checked;riRender()"> Update players already on the roster with info from this file (matched by name)</label>' : '');
  var n = plan ? plan.add.length + plan.upd.length : 0;
  go.disabled = !n; go.textContent = n ? 'Import ' + n + ' player' + (n === 1 ? '' : 's') : 'Import';
}

function riGo() {
  var plan = riPlan(), go = $('riGo'), total = plan.add.length + plan.upd.length, done = 0, now = Date.now();
  if (!total) return;
  busy(go, true, 'Importing…');
  var list = plan.add.map(function (d, i) {
    return Object.assign({ id: 'pl' + uid(), first: '', last: '', num: '', pos: [], bats: '', throws: '', grade: '', guardian: '', phone: '', email: '', notes: '', active: true, created: now + i }, d);
  }).concat(plan.upd.map(function (u) { return Object.assign({}, u.ex, u.d, { active: true }); }));
  var chain = Promise.resolve();
  list.forEach(function (p) {
    chain = chain.then(function () { return Store.put('players', p); }).then(function () {
      var i = S.players.findIndex(function (x) { return x.id === p.id; });
      if (i >= 0) S.players[i] = p; else S.players.push(p);
      done++; go.innerHTML = '<span class="spin"></span> Importing ' + done + ' of ' + total + '…';
    });
  });
  chain.then(function () {
    busy(go, false); closeModal('rosterImportModal');
    renderRoster(); if (S.ready && S.ready.games && typeof renderGames === 'function') renderGames();
    var msg = [];
    if (plan.add.length) msg.push(plan.add.length + ' added'); if (plan.upd.length) msg.push(plan.upd.length + ' updated');
    var nums = {}, dupNums = [];
    activePlayers().forEach(function (p) { if (p.num) { if (nums[p.num]) dupNums.push('#' + p.num); nums[p.num] = 1; } });
    toast('Roster imported: ' + msg.join(', ') + (dupNums.length ? '. Heads up: jersey ' + dupNums.join(', ') + ' used twice' : ''), !!dupNums.length);
  }, function (e) {
    busy(go, false); renderRoster(); toast('Import stopped after ' + done + ' of ' + total + ': ' + (e && e.message || e), true);
  });
}

function riTemplate() {
  var rows = [RI_TEMPLATE, ['Alex', 'Rivera', '7', 'SS, P', 'R', 'R', '12U', 'Maria Rivera', '555-0101', 'parent@example.com', ''], ['Sam', 'Lee', '12', 'C, 1B', 'L', 'R', '12U', 'Chris Lee', '555-0102', '', 'Inhaler in bag']];
  saveFile('roster-template.csv', new Blob(['﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n')], { type: 'text/csv' }))
    .then(function () { toast('Template downloaded'); }, function (e) { toast(e.message || String(e), true); });
}
