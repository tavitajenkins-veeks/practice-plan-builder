/* Team: first-run setup wizard, Team tab settings, theme, logo, backup/restore, drill import. */
var LEVELS = ['T-Ball', '6U', '7U', '8U', '9U', '10U', '11U', '12U', '13U', '14U', 'High School JV', 'High School Varsity', 'College', 'Adult'];
var SWATCHES = ['#1a56a8', '#14294f', '#3d8fd6', '#0f7c86', '#1f7a4d', '#2e9b45', '#c62828', '#7b1e2b', '#e0681c', '#c99700', '#5b2a86', '#222222'];
var COACH_ROLES = ['Head Coach', 'Assistant Coach', 'Pitching Coach', 'Hitting Coach', 'Team Manager', 'Team Parent'];
var RULE_IDEAS = ['100% effort, every play', 'Stay positive — baseball is hard', 'Be a good teammate', 'Hustle on and off the field', 'Respond with class — next play'];

var _monoCache = {};
function logoSrc() {
  if (S.logo) return S.logo;
  var t = S.team || {}, k = (t.name || '') + '|' + ((t.colors && t.colors.primary) || '');
  return _monoCache[k] || (_monoCache[k] = monogram(t.name, readableOnWhite((t.colors && t.colors.primary) || '#1a56a8')));
}

/* ---------- theme + header ---------- */
function applyTheme(team) {
  var c = (team && team.colors) || {}, p = readableOnWhite(c.primary || '#1a56a8'), a = c.accent || '#c62828', r = hexToRgb(p);
  var st = document.documentElement.style;
  st.setProperty('--brand', p);
  st.setProperty('--brand-2', mix(p, '#ffffff', 0.14));
  st.setProperty('--brand-dark', mix(p, '#000000', 0.18));
  st.setProperty('--brand-tint', mix(p, '#ffffff', 0.9));
  st.setProperty('--brand-line', mix(p, '#ffffff', 0.72));
  st.setProperty('--brand-rgb', r.join(','));
  st.setProperty('--accent', a);
  var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = p;
}
function renderHeader() {
  var t = S.team || {};
  $('teamLogo').src = logoSrc();
  $('teamLogo').classList.toggle('has-logo', !!S.logo);
  $('teamLogo').alt = S.logo ? (t.name || 'Team') + ' logo' : '';
  $('teamTitle').textContent = t.name || 'Your Team';
  $('teamSub').textContent = [t.level, t.season].filter(Boolean).join(' · ') || 'Practice planner & team manager';
  document.title = (t.name ? t.name + ' · ' : '') + 'The Dugout';
  var rules = (t.standard && t.standard.rules || []).filter(Boolean);
  $('standard').innerHTML = rules.length ? '<div class="std-t"><span class="disp">' + esc(t.standard.title || 'Our Standard') + '</span></div>' +
    rules.map(function (r, i) { return '<div class="pledge"><span class="n">' + (i + 1) + '</span><span class="t">' + esc(r) + '</span></div>'; }).join('') : '';
  $('standard').style.display = rules.length ? '' : 'none';
  $('standard').style.gridTemplateColumns = rules.length ? 'auto repeat(' + Math.min(rules.length, 3) + ',minmax(0,1fr))' : '';
}

/* ---------- shared team form (used by the wizard and the Team tab) ---------- */
var TF = null;   // working copy being edited
function teamDraftFrom(team, logo) {
  var t = JSON.parse(JSON.stringify(team || {}));
  return {
    name: t.name || '', level: t.level || '', season: t.season || '', homeField: t.homeField || '',
    colors: { primary: (t.colors && t.colors.primary) || '#1a56a8', accent: (t.colors && t.colors.accent) || '#c62828' },
    coaches: (t.coaches && t.coaches.length) ? t.coaches : [{ id: uid(), name: '', role: 'Head Coach', phone: '', email: '' }],
    standard: { title: (t.standard && t.standard.title) || 'Our Standard', rules: (t.standard && t.standard.rules) || [] },
    starter: t.starter !== false, logo: logo || null, logoColors: [], dirty: false
  };
}
function tfTeam() {
  return { name: TF.name.trim(), level: TF.level.trim(), season: TF.season.trim(), homeField: TF.homeField.trim(), colors: TF.colors,
    coaches: TF.coaches.filter(function (c) { return c.name.trim(); }).map(function (c) { return { id: c.id, name: c.name.trim(), role: c.role, phone: (c.phone || '').trim(), email: (c.email || '').trim() }; }),
    standard: { title: TF.standard.title.trim() || 'Our Standard', rules: TF.standard.rules.map(function (r) { return r.trim(); }).filter(Boolean).slice(0, 5) },
    starter: TF.starter, updated: Date.now(), created: (S.team && S.team.created) || Date.now() };
}
function tfTouched() { TF.dirty = true; var b = $('tSaveBar'); if (b) b.classList.add('show'); tfPreview(); }
function tfSet(k, v) { TF[k] = v; tfTouched(); }

function tfBasicsHtml() {
  return '<div class="fgrid">' +
    '<div class="span2"><label>Team name *</label><input value="' + esc(TF.name) + '" maxlength="60" placeholder="e.g. Eastside Eagles" oninput="tfSet(\'name\',this.value)"></div>' +
    '<div><label>Age group / level</label><input list="levelList" value="' + esc(TF.level) + '" placeholder="e.g. 10U" oninput="tfSet(\'level\',this.value)"></div>' +
    '<div><label>Season</label><input value="' + esc(TF.season) + '" placeholder="e.g. Spring 2027" oninput="tfSet(\'season\',this.value)"></div>' +
    '<div class="span2"><label>Home field</label><input value="' + esc(TF.homeField) + '" placeholder="Used as the default practice and game location" oninput="tfSet(\'homeField\',this.value)"></div></div>';
}
function tfBrandHtml() {
  var sw = function (k) {
    var sugg = (TF.logoColors || []).filter(function (c) { return SWATCHES.indexOf(c) < 0; });
    return '<div class="swatches">' + sugg.concat(SWATCHES).map(function (c, i) {
      return '<button type="button" class="sw' + (c.toLowerCase() === String(TF.colors[k]).toLowerCase() ? ' on' : '') + (i < sugg.length ? ' fromlogo' : '') + '" style="background:' + c + '" title="' + (i < sugg.length ? 'From your logo' : c) + '" onclick="tfColor(\'' + k + '\',\'' + c + '\')"></button>';
    }).join('') + '<label class="sw custom" title="Pick any color"><input type="color" value="' + esc(TF.colors[k]) + '" onchange="tfColor(\'' + k + '\',this.value)">＋</label></div>';
  };
  return '<div class="brandrow"><div class="logo-drop">' +
    '<img class="tf-logo" src="' + esc(TF.logo || monogram(TF.name, readableOnWhite(TF.colors.primary))) + '" alt="">' +
    '<div><label class="btn">' + (TF.logo ? 'Change logo' : 'Upload logo') + '<input type="file" accept="image/*" hidden onchange="tfLogo(this)"></label>' +
    (TF.logo ? ' <button type="button" class="ghost" onclick="tfLogoRemove()">Remove</button>' : '') +
    '<div class="hint">PNG with a transparent background looks best. Until you add one, your initials are used.</div></div></div>' +
    '<div class="colors"><label>Main team color</label>' + sw('primary') + '<label style="margin-top:10px">Second color</label>' + sw('accent') +
    ((TF.logoColors || []).length ? '<div class="hint">Colors with a dot came from your logo.</div>' : '') + '</div></div>' +
    '<div class="tf-preview"></div>';
}
function tfCoachesHtml() {
  return '<div class="coach-list">' + TF.coaches.map(function (c, i) {
    return '<div class="coach-row"><input placeholder="Name" value="' + esc(c.name) + '" oninput="tfCoach(' + i + ',\'name\',this.value)">' +
      '<select onchange="tfCoach(' + i + ',\'role\',this.value)">' + COACH_ROLES.concat(COACH_ROLES.indexOf(c.role) < 0 && c.role ? [c.role] : []).map(function (r) { return '<option' + (r === c.role ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>' +
      '<input placeholder="Phone (optional)" inputmode="tel" value="' + esc(c.phone) + '" oninput="tfCoach(' + i + ',\'phone\',this.value)">' +
      '<input placeholder="Email (optional)" inputmode="email" value="' + esc(c.email) + '" oninput="tfCoach(' + i + ',\'email\',this.value)">' +
      '<button type="button" class="ghost" title="Remove" onclick="tfDelCoach(' + i + ')">✕</button></div>';
  }).join('') + '</div><button type="button" onclick="tfAddCoach()">+ Add coach</button>';
}
function tfRulesHtml() {
  var r = TF.standard.rules;
  return '<div><label>Title</label><input value="' + esc(TF.standard.title) + '" placeholder="Our Standard" oninput="TF.standard.title=this.value;tfTouched()"></div>' +
    '<div class="rule-list">' + r.map(function (x, i) {
      return '<div class="rule-row"><span class="n">' + (i + 1) + '</span><input value="' + esc(x) + '" maxlength="70" oninput="TF.standard.rules[' + i + ']=this.value;tfTouched()"><button type="button" class="ghost" title="Remove" onclick="TF.standard.rules.splice(' + i + ',1);tfTouched();tfRerender(\'rules\')">✕</button></div>';
    }).join('') + '</div>' +
    (r.length < 5 ? '<div class="idea-row"><button type="button" onclick="TF.standard.rules.push(\'\');tfTouched();tfRerender(\'rules\')">+ Add a rule</button>' +
      RULE_IDEAS.filter(function (x) { return r.indexOf(x) < 0; }).slice(0, 3).map(function (x) { return '<button type="button" class="chip" onclick="TF.standard.rules.push(this.textContent);tfTouched();tfRerender(\'rules\')">' + esc(x) + '</button>'; }).join('') + '</div>' : '') +
    '<div class="hint">Up to 5. They show at the top of the planner and on every practice plan PDF. Leave empty to hide.</div>';
}
var TF_SECTIONS = { basics: tfBasicsHtml, brand: tfBrandHtml, coaches: tfCoachesHtml, rules: tfRulesHtml };
function tfRerender(sec) { document.querySelectorAll('[data-tf="' + sec + '"]').forEach(function (el) { el.innerHTML = TF_SECTIONS[sec](); }); tfPreview(); }
function tfCoach(i, k, v) { TF.coaches[i][k] = v; tfTouched(); }
function tfAddCoach() { TF.coaches.push({ id: uid(), name: '', role: 'Assistant Coach', phone: '', email: '' }); tfTouched(); tfRerender('coaches'); }
function tfDelCoach(i) { TF.coaches.splice(i, 1); if (!TF.coaches.length) TF.coaches.push({ id: uid(), name: '', role: 'Head Coach', phone: '', email: '' }); tfTouched(); tfRerender('coaches'); }
function tfColor(k, v) { TF.colors[k] = v; TF.colorsPicked = true; tfTouched(); tfRerender('brand'); }
function tfLogo(input) {
  var f = input.files && input.files[0]; if (!f) return;
  if (f.size > 15 * 1024 * 1024) return toast('That image is too large (over 15 MB).', true);
  prepareLogo(f, 360).then(function (r) {
    TF.logo = r.dataUrl; TF.logoColors = r.colors;
    if (r.colors[0] && !TF.colorsPicked) { TF.colors.primary = r.colors[0]; if (r.colors[1]) TF.colors.accent = r.colors[1]; }
    tfTouched(); tfRerender('brand'); toast(r.colors.length ? 'Logo added — team colors suggested from it' : 'Logo added');
  }).catch(function (e) { toast(e.message, true); });
}
function tfLogoRemove() { TF.logo = null; TF.logoColors = []; tfTouched(); tfRerender('brand'); }
function tfPreview() {
  document.querySelectorAll('.tf-preview').forEach(function (el) {
    var p = readableOnWhite(TF.colors.primary);
    el.innerHTML = '<div class="pv-head" style="--pv:' + p + ';--pv-a:' + esc(TF.colors.accent) + '"><img src="' + esc(TF.logo || monogram(TF.name, p)) + '" alt="">' +
      '<div><b>' + esc(TF.name || 'Your Team') + '</b><span>' + esc([TF.level, TF.season].filter(Boolean).join(' · ') || 'Preview') + '</span></div><i></i></div>';
  });
}

/* ---------- first-run wizard ---------- */
var WZ = { step: 0 };
var WZ_STEPS = [
  { key: 'basics', title: 'Welcome to The Dugout', sub: 'Let’s set up your team. It takes about a minute, and you can change anything later on the Team tab.' },
  { key: 'brand', title: 'Logo & team colors', sub: 'Your logo and colors appear across the app and on every PDF you print.' },
  { key: 'coaches', title: 'Coaches', sub: 'Coach names fill in automatically on practice plans and lineup cards.' },
  { key: 'rules', title: 'Team rules (optional)', sub: 'A few short standards your team lives by.' },
  { key: 'drills', title: 'Drill library', sub: 'Start with our library, then add your own drills any time.' }
];
function startWizard() {
  TF = teamDraftFrom(null, null); WZ.step = 0;
  $('setup').classList.add('open'); document.body.classList.add('wizard'); renderWizard();
}
function renderWizard() {
  var s = WZ_STEPS[WZ.step], body;
  if (s.key === 'drills') {
    body = '<label class="check big"><input type="checkbox" ' + (TF.starter ? 'checked' : '') + ' onchange="TF.starter=this.checked"> <span><b>Include the starter library</b><br><span class="hint">' + STARTER_DRILLS.length + ' drills: warm-ups, throwing, fielding, hitting, pitching, catching, baserunning and team drills. Edit or hide any of them.</span></span></label>' +
      '<div class="hint" style="margin-top:12px">Have drills in a spreadsheet? After setup, go to <b>Team › Drill library › Import drills</b> and paste them in.</div>';
  } else body = '<div data-tf="' + s.key + '">' + TF_SECTIONS[s.key]() + '</div>';
  $('wzBody').innerHTML = '<div class="wz-brand"><svg><use href="#i-ball"/></svg>The Dugout<span>Step ' + (WZ.step + 1) + ' of ' + WZ_STEPS.length + '</span></div><div class="wz-steps">' + WZ_STEPS.map(function (x, i) { return '<i class="' + (i < WZ.step ? 'done' : i === WZ.step ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
    '<h2 class="disp">' + esc(s.title) + '</h2><p class="hint">' + esc(s.sub) + '</p>' + body;
  $('wzBack').style.visibility = WZ.step ? 'visible' : 'hidden';
  $('wzNext').textContent = WZ.step === WZ_STEPS.length - 1 ? 'Create team' : 'Next';
  $('wzSkip').style.display = s.key === 'rules' ? '' : 'none';
  tfPreview();
  var first = $('wzBody').querySelector('input:not([type=file]):not([type=checkbox]):not([type=color])'); if (first && WZ.step === 0) setTimeout(function () { first.focus(); }, 30);
}
function wizardNext(skip) {
  var s = WZ_STEPS[WZ.step];
  if (s.key === 'basics' && !TF.name.trim()) return toast('Enter your team name to continue', true);
  if (skip && s.key === 'rules') TF.standard.rules = [];
  if (WZ.step < WZ_STEPS.length - 1) { WZ.step++; return renderWizard(); }
  var btn = $('wzNext'); busy(btn, true, 'Creating…');
  var team = tfTeam();
  (TF.logo ? Store.setDoc('logo', { dataUrl: TF.logo }) : Promise.resolve())
    .then(function () { return Store.setDoc('team', team); })
    .then(function () {
      S.team = team; S.logo = TF.logo; TF = null;
      $('setup').classList.remove('open'); document.body.classList.remove('wizard');
      applyTheme(S.team); rebuildDrills(); S.plan = blankPlan(); renderAll();
      toast('Welcome, ' + team.name + '! Start by building a practice.');
    }).catch(function (e) { toast(e.message, true); }).then(function () { busy(btn, false); });
}
function wizardBack() { if (WZ.step) { WZ.step--; renderWizard(); } }

/* ---------- Team tab ---------- */
function renderTeamView() {
  TF = teamDraftFrom(S.team, S.logo);
  var custom = Object.keys(S.drillDocs).filter(function (k) { return k.indexOf('c') === 0 && !S.drillDocs[k].deleted; }).length;
  var hidden = Object.keys(S.drillDocs).filter(function (k) { return k.indexOf('b-') === 0 && S.drillDocs[k].deleted; }).length;
  $('view-team').innerHTML = '<div class="page">' +
    card('Team info', '<div data-tf="basics">' + tfBasicsHtml() + '</div>') +
    card('Logo & colors', '<div data-tf="brand">' + tfBrandHtml() + '</div>') +
    card('Coaches', '<div data-tf="coaches">' + tfCoachesHtml() + '</div>') +
    card('Team rules', '<div data-tf="rules">' + tfRulesHtml() + '</div>') +
    card('Drill library', '<label class="check"><input type="checkbox" ' + (TF.starter ? 'checked' : '') + ' onchange="TF.starter=this.checked;tfTouched()"> Show the starter library (' + STARTER_DRILLS.length + ' drills)</label>' +
      '<div class="hint">' + custom + ' drill' + (custom === 1 ? '' : 's') + ' of your own' + (hidden ? ' · ' + hidden + ' starter drill' + (hidden === 1 ? '' : 's') + ' hidden <button class="linkish" onclick="unhideStarters()">show again</button>' : '') + '</div>' +
      '<div class="btnrow"><button onclick="openDrillImport()">⬆ Import drills</button><button onclick="exportDrillsCsv(this)">⬇ Export drills (CSV)</button></div>') +
    card('Your data', '<p class="hint">' + storageNote() + '</p><div class="btnrow"><button onclick="downloadBackup(this)">⬇ Download backup</button>' +
      '<label class="btn">⬆ Restore from backup<input type="file" accept=".json,application/json" hidden onchange="restoreBackup(this)"></label>' +
      '<button class="danger-ghost" onclick="eraseAll()">Erase everything</button></div>') +
    '</div><div class="savebar" id="tSaveBar"><span>You have unsaved team changes</span><button onclick="renderTeamView()">Discard</button><button class="primary" id="tSave" onclick="saveTeam()">Save changes</button></div>';
  tfPreview();
  function card(h, b) { return '<section class="card"><h2>' + esc(h) + '</h2>' + b + '</section>'; }
}
function storageNote() {
  if (Store.mode === 'cloud') return 'Your team’s data is saved to your claude.ai account and is private to you. Other coaches who open this page get their own separate team.';
  if (Store.mode === 'local') return 'Your team’s data is saved on this device and browser. Download a backup now and then so you never lose it.';
  return 'This browser isn’t letting the app save data, so changes last only until you close the page. Download a backup before you leave.';
}
function saveTeam() {
  if (!TF.name.trim()) return toast('Team name can’t be empty', true);
  var btn = $('tSave'); busy(btn, true, 'Saving…');
  var team = tfTeam(), logoChanged = TF.logo !== S.logo, newLogo = TF.logo;
  (logoChanged ? (newLogo ? Store.setDoc('logo', { dataUrl: newLogo }) : Store.delDoc('logo')) : Promise.resolve())
    .then(function () { return Store.setDoc('team', team); })
    .then(function () {
      S.team = team; S.logo = newLogo; applyTheme(team); rebuildDrills(); renderHeader(); renderTeamView();
      if (S.ready.practice) { renderFilters(); renderLibrary(); }
      toast('Team saved');
    }).catch(function (e) { toast(e.message, true); busy(btn, false); });
}
function unhideStarters() {
  var ids = Object.keys(S.drillDocs).filter(function (k) { return k.indexOf('b-') === 0 && S.drillDocs[k].deleted; });
  Promise.all(ids.map(function (id) { return Store.remove('drills', id).then(function () { delete S.drillDocs[id]; }); }))
    .then(function () { rebuildDrills(); renderTeamView(); toast('Starter drills are back'); }).catch(function (e) { toast(e.message, true); });
}

/* ---------- drill import (paste from a spreadsheet or CSV file) ---------- */
var IMP = { rows: [] };
function openDrillImport() { $('dimText').value = ''; IMP.rows = []; renderImportPreview(); openModal('drillImportModal'); }
function dimFile(input) { var f = input.files && input.files[0]; if (!f) return; f.text().then(function (t) { $('dimText').value = t; parseDrillImport(); }); input.value = ''; }
function parseDrillImport() {
  var rows = parseTable($('dimText').value), hi = -1, map = null;
  var guess = function (h) { h = h.toLowerCase(); if (/phase|category|section/.test(h)) return 'phase'; if (/area|focus|skill/.test(h)) return 'area'; if (/drill|activity|name|title/.test(h)) return 'name'; if (/detail|instruction|description|how/.test(h)) return 'details'; if (/link|url|video/.test(h)) return 'link'; return null; };
  for (var i = 0; i < Math.min(rows.length, 20); i++) {
    var m = rows[i].map(guess);
    if (m.indexOf('name') >= 0 && m.filter(Boolean).length >= 2) { hi = i; map = m; break; }
  }
  if (!map) map = ['phase', 'area', 'name', 'details', 'link'];
  var last = { phase: '', area: '' }, have = {};
  S.drills.forEach(function (d) { have[d.name.toLowerCase()] = 1; });
  IMP.rows = rows.slice(hi + 1).map(function (r) {
    var o = { phase: '', area: '', name: '', details: '', link: '' };
    r.forEach(function (v, j) { if (map[j] && !o[map[j]]) o[map[j]] = v; });
    o.phase = o.phase || last.phase; o.area = o.area || last.area; last = { phase: o.phase, area: o.area };
    o.link = safeUrl(o.link); o.dup = !!have[o.name.toLowerCase()];
    return o;
  }).filter(function (o) { return o.name; });
  renderImportPreview();
}
function renderImportPreview() {
  var n = IMP.rows.length, d = IMP.rows.filter(function (r) { return r.dup; }).length;
  $('dimPreview').innerHTML = n ? '<div class="hint">' + n + ' drill' + (n === 1 ? '' : 's') + ' found' + (d ? ' · ' + d + ' already in your library (skipped)' : '') + '</div>' +
    '<div class="imp-list">' + IMP.rows.slice(0, 60).map(function (r) { return '<div class="' + (r.dup ? 'dup' : '') + '"><b>' + esc(r.name) + '</b> <span class="hint">' + esc([r.phase, r.area].filter(Boolean).join(' › ') || 'No phase/area — goes under “My Drills”') + '</span></div>'; }).join('') + '</div>' : '';
  $('dimGo').disabled = !(n - d);
}
function runDrillImport() {
  var todo = IMP.rows.filter(function (r) { return !r.dup; }), btn = $('dimGo'); busy(btn, true, 'Importing…');
  var i = 0;
  (function next() {
    if (i >= todo.length) { busy(btn, false); rebuildDrills(); if (S.ready.practice) { renderFilters(); renderLibrary(); } closeModal('drillImportModal'); if ($('view-team').classList.contains('on')) renderTeamView(); return toast('Imported ' + todo.length + ' drill' + (todo.length === 1 ? '' : 's')); }
    var r = todo[i++], doc = { id: 'c' + uid(), phase: r.phase || 'My Drills', area: r.area || 'General', name: r.name, details: r.details, link: r.link, created: Date.now() };
    btn.innerHTML = '<span class="spin"></span> ' + i + ' of ' + todo.length;
    Store.put('drills', doc).then(function () { S.drillDocs[doc.id] = doc; next(); }).catch(function (e) { busy(btn, false); rebuildDrills(); toast(e.message, true); });
  })();
}
function exportDrillsCsv(btn) {
  var lines = [['Phase', 'Area of Focus', 'Drill / Activity', 'Details & Instructions', 'Link'].join(',')].concat(
    S.drills.map(function (d) { return [d.phase, d.area, d.name, d.details, d.link].map(csvCell).join(','); }));
  saveFile(cleanFileName((S.team.name || 'Team') + ' drills') + '.csv', new Blob([lines.join('\n')], { type: 'text/csv' }))
    .then(function (ok) { if (ok) toast('Drills exported'); }).catch(function (e) { toast(e.message, true); });
}

/* ---------- backup / restore / erase ---------- */
var LISTS = ['drills', 'plans', 'players', 'games'];
function downloadBackup(btn) {
  var data = { app: 'practice-plan-builder', version: 1, exported: new Date().toISOString(), team: S.team, logo: S.logo,
    drills: Object.keys(S.drillDocs).map(function (k) { return S.drillDocs[k]; }), plans: S.plans, players: S.players, games: S.games, draft: S.plan, favs: S.favs };
  saveFile(cleanFileName((S.team.name || 'Team') + ' backup ' + todayIso()) + '.json', new Blob([JSON.stringify(data)], { type: 'application/json' }))
    .then(function (ok) { if (ok) toast('Backup downloaded'); }).catch(function (e) { toast(e.message, true); });
}
function restoreBackup(input) {
  var f = input.files && input.files[0]; input.value = ''; if (!f) return;
  f.text().then(function (t) {
    var d; try { d = JSON.parse(t); } catch (e) { throw new Error('That file isn’t a backup from this app.'); }
    if (!d || d.app !== 'practice-plan-builder' || !d.team) throw new Error('That file isn’t a backup from this app.');
    return confirmBox('Replace everything for “' + (S.team.name || 'this team') + '” with the backup of “' + d.team.name + '” from ' + fmtDate(String(d.exported || '').slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' }) + '?', 'Restore', true).then(function (ok) {
      if (!ok) return;
      toast('Restoring…');
      return wipe().then(function () {
        var jobs = [Store.setDoc('team', d.team)];
        if (d.logo) jobs.push(Store.setDoc('logo', { dataUrl: d.logo }));
        if (d.draft) jobs.push(Store.setDoc('draft', d.draft));
        if (d.favs && d.favs.length) jobs.push(Store.setDoc('favs', { ids: d.favs }));
        LISTS.forEach(function (c) { (d[c] || []).forEach(function (it) { if (it && it.id) jobs.push(Store.put(c, it)); }); });
        return Promise.all(jobs);
      }).then(function () { toast('Backup restored'); return boot(); });
    });
  }).catch(function (e) { toast(e.message, true); });
}
function wipe() {
  var jobs = [Store.delDoc('team'), Store.delDoc('logo'), Store.delDoc('draft'), Store.delDoc('favs')];
  LISTS.forEach(function (c) { jobs.push(Store.list(c).then(function (items) { return Promise.all(items.map(function (it) { return Store.remove(c, it.id); })); })); });
  return Promise.all(jobs);
}
function eraseAll() {
  confirmBox('Erase this team and all of its drills, plans, players and games? This can’t be undone. Download a backup first if you might want it back.', 'Erase everything', true).then(function (ok) {
    if (!ok) return;
    wipe().then(function () { toast('Everything erased'); return boot(); }).catch(function (e) { toast(e.message, true); });
  });
}
