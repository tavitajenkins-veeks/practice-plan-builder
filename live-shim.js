/* Live version: talks to the Google Sheet through the viewer's claude.ai Google Sheets connector. */
var SID = '1oliZviTso5ZVdDOj-aW5GvBSyNQPn7y3KvmnEfIB570';
var SRV = 'Google Sheets';
var PTAB = 'Saved Plans';
var TEAM = '';
var FIELDS = { phase: /^phase/i, area: /area|focus/i, name: /drill|activity/i, details: /detail|instruction/i, link: /link|url|video/i };

function cap(n) { return (window.claude && window.claude.use) ? window.claude.use(n).catch(function () { return null; }) : Promise.resolve(null); }

function mcpMsg(e) {
  switch (e && e.code) {
    case 'needs_reauth': return 'Google Sheets needs reconnecting: claude.ai Settings → Connectors → Google Sheets.';
    case 'server_not_connected': return 'Add the Google Sheets connector in claude.ai Settings → Connectors, then reload.';
    case 'selection_required': return 'Choose which Google Sheets connection to use when claude.ai asks, then reload.';
    case 'not_in_manifest': case 'approval_required': case 'consent_required':
      return 'This page needs your OK to use Google Sheets. Click Allow when claude.ai asks, then try again.';
    case 'blocked_by_policy': return 'Your organization blocks this Google Sheets action.';
    case 'server_unavailable': return 'Google Sheets didn’t answer. Try again in a moment.';
    case 'tool_error': return 'Google Sheets reported an error: ' + (e.message || '');
    case 'not_granted': case 'capability_disabled': case 'capability_removed':
      return 'Google Sheets isn’t available in this view. Open this page in claude.ai.';
    default: return (e && e.message) || 'Something went wrong talking to Google Sheets.';
  }
}

function tool(name, input) {
  return cap('mcp').then(function (m) {
    if (!m) throw new Error('Google Sheets isn’t available in this view. Open this page in claude.ai while signed in.');
    return m.callTool(SRV, name, input, { cache: false });
  }).then(function (r) {
    var p = r.payload;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) {} }
    if (p && p.content && typeof p.content === 'object' && !p.values && !p.sheets) p = p.content;
    return p || {};
  }, function (e) { throw new Error(mcpMsg(e)); });
}

function colL(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function q(t) { return "'" + String(t).replace(/'/g, "''") + "'"; }
function hashStr(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h); }

var META = null;
function meta(force) {
  if (META && !force) return Promise.resolve(META);
  return tool('get_spreadsheet', { spreadsheetId: SID, fields: ['sheets.properties.sheetId', 'sheets.properties.title'] }).then(function (p) {
    var sheets = (p.sheets || []).map(function (s) { return s.properties || {}; });
    META = { sheets: sheets };
    return META;
  });
}
function plansTab() { return (META.sheets || []).filter(function (s) { return s.title === PTAB; })[0] || null; }

/* Reads the drill tab and finds the header row + columns (same rules as the Apps Script version). */
function readMain() {
  return meta().then(function (M) {
    var cands = M.sheets.filter(function (s) { return s.title !== PTAB; });
    var i = 0;
    function tryNext() {
      if (i >= cands.length) throw new Error('Couldn’t find the drill table. The sheet needs a header row with “Phase” and “Drill / Activity”.');
      var sh = cands[i++];
      return tool('get_values', { spreadsheetId: SID, range: q(sh.title) + '!A1:Z1000' }).then(function (p) {
        var rows = (p.values || []).map(function (r) { return (r || []).map(function (v) { return v == null ? '' : String(v); }); });
        for (var r = 0; r < Math.min(30, rows.length); r++) {
          var cols = {};
          rows[r].forEach(function (v, c) {
            v = v.trim(); if (!v) return;
            Object.keys(FIELDS).forEach(function (k) { if (cols[k] === undefined && FIELDS[k].test(v)) cols[k] = c; });
          });
          if (cols.phase !== undefined && cols.name !== undefined) return { sheet: sh, rows: rows, headerRow: r + 1, cols: cols };
        }
        return tryNext();
      });
    }
    return tryNext();
  });
}

function drillsOf(L) {
  var out = [], c = L.cols;
  for (var r = L.headerRow; r < L.rows.length; r++) {
    var row = L.rows[r];
    var get = function (k) { return c[k] === undefined ? '' : String(row[c[k]] || '').trim(); };
    var d = { row: r + 1, phase: get('phase'), area: get('area'), name: get('name'), details: get('details'), link: get('link') };
    if (d.name) out.push(d);
  }
  return out;
}

function standardOf(L) {
  var title = '', rules = [], subtitle = '';
  L.rows.slice(0, L.headerRow - 1).forEach(function (row) {
    var t = row.filter(function (v) { return v.trim(); }).join(' ').trim();
    if (!t) return;
    if (/^\d+[.)]\s*/.test(t)) rules.push(t.replace(/^\d+[.)]\s*/, ''));
    else if (!title) title = t; else subtitle = t;
  });
  title = title.replace(/\s*[-–—:|]?\s*(the\s+)?east\s+boise\s+way\b/ig, '').trim();
  return { title: title, rules: rules, subtitle: subtitle };
}

function writeRow(L, rowNum, d, existing) {
  var keys = ['phase', 'area', 'name', 'details', 'link'].filter(function (k) { return L.cols[k] !== undefined; });
  var idx = keys.map(function (k) { return L.cols[k]; });
  var lo = Math.min.apply(null, idx), hi = Math.max.apply(null, idx);
  var vals = [];
  for (var c = lo; c <= hi; c++) vals.push(existing && existing[c] != null ? existing[c] : '');
  keys.forEach(function (k) { vals[L.cols[k] - lo] = String(d[k] || '').trim(); });
  return tool('update_values', { spreadsheetId: SID, range: q(L.sheet.title) + '!' + colL(lo) + rowNum + ':' + colL(hi) + rowNum, values: [vals] });
}

function locate(L, row, name) {
  var ds = drillsOf(L);
  for (var i = 0; i < ds.length; i++) if (ds[i].row === row && ds[i].name === name) return row;
  for (var j = 0; j < ds.length; j++) if (ds[j].name === name) return ds[j].row;
  throw new Error('“' + name + '” was changed or removed in the sheet. The app has been refreshed — please try again.');
}
function need(d) {
  if (!String(d.name || '').trim()) throw new Error('Drill name is required.');
  if (!String(d.phase || '').trim()) throw new Error('Phase is required.');
}

function lc(s) { return String(s || '').trim().toLowerCase(); }
/* Last row of the drill's Phase + Area group (else of its Phase), ignoring row `skip`. 0 = no match. */
function groupEnd(L, d, skip) {
  var ds = drillsOf(L).filter(function (x) { return x.row !== skip; }), after = 0;
  ds.forEach(function (x) { if (lc(x.phase) === lc(d.phase) && lc(x.area) === lc(d.area)) after = x.row; });
  if (!after) ds.forEach(function (x) { if (lc(x.phase) === lc(d.phase)) after = x.row; });
  return after;
}

var SAMPLE_OK = false;
var API = {
  getData: function () {
    return Promise.all([readMain(), cap('sample')]).then(function (a) {
      var L = a[0], drills = drillsOf(L);
      SAMPLE_OK = !!a[1];
      return { team: TEAM, standard: standardOf(L), drills: drills, version: hashStr(JSON.stringify(drills)),
        sheetUrl: 'https://docs.google.com/spreadsheets/d/' + SID + '/edit#gid=' + L.sheet.sheetId, aiEnabled: SAMPLE_OK };
    });
  },
  getVersion: function () { return readMain().then(function (L) { return hashStr(JSON.stringify(drillsOf(L))); }); },

  addDrill: function (d) {
    need(d);
    return readMain().then(function (L) {
      var after = groupEnd(L, d, 0);
      if (after) {
        return tool('insert_dimension', { spreadsheetId: SID, sheetId: L.sheet.sheetId, dimension: 'ROWS', startIndex: after, endIndex: after + 1, inheritFromBefore: true })
          .then(function () { return writeRow(L, after + 1, d, L.rows[after - 1] ? L.rows[after - 1].map(function () { return ''; }) : null); });
      }
      return writeRow(L, Math.max(L.rows.length, L.headerRow) + 1, d, null);
    }).then(API.getData);
  },

  /* Saves the edit; if the Phase or Area changed, moves the row so it sits with the other drills in its new group. */
  updateDrill: function (row, name, d) {
    need(d);
    return readMain().then(function (L) {
      var r = locate(L, row, name), old = L.rows[r - 1] || [], c = L.cols;
      var moved = lc(old[c.phase]) !== lc(d.phase) || (c.area !== undefined && lc(old[c.area]) !== lc(d.area));
      return writeRow(L, r, d, old).then(function () {
        if (!moved) return null;
        var after = groupEnd(L, d, r);
        if (!after || after === r - 1) return null;
        return tool('update_spreadsheet', { spreadsheetId: SID, requests: [{ moveDimension: {
          source: { sheetId: L.sheet.sheetId, dimension: 'ROWS', startIndex: r - 1, endIndex: r }, destinationIndex: after } }] });
      });
    }).then(API.getData);
  },

  deleteDrill: function (row, name) {
    return readMain().then(function (L) {
      var r = locate(L, row, name);
      return tool('update_spreadsheet', { spreadsheetId: SID, requests: [{ deleteDimension: { range: { sheetId: L.sheet.sheetId, dimension: 'ROWS', startIndex: r - 1, endIndex: r } } }] });
    }).then(API.getData);
  },

  /* Saved plans live on a "Saved Plans" tab, same as the Apps Script version. */
  listPlans: function () {
    return meta(true).then(function () {
      if (!plansTab()) return [];
      return tool('get_values', { spreadsheetId: SID, range: q(PTAB) + '!A2:D1000' }).then(function (p) {
        return (p.values || []).map(function (r) { return { id: r[0] || '', date: r[1] || '', title: r[2] || '', saved: r[3] || '' }; })
          .filter(function (x) { return x.id; }).reverse();
      });
    });
  },
  loadPlan: function (id) {
    return tool('get_values', { spreadsheetId: SID, range: q(PTAB) + '!A2:E1000' }).then(function (p) {
      var r = (p.values || []).filter(function (x) { return String(x[0]) === String(id); })[0];
      if (!r) throw new Error('Plan not found.');
      return JSON.parse(r[4]);
    });
  },
  savePlan: function (plan) {
    plan.id = plan.id || Math.random().toString(36).slice(2, 10);
    var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var stamp = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    var row = [plan.id, plan.date || '', plan.title || 'Practice', stamp, JSON.stringify(plan)];
    return meta(true).then(function () {
      if (plansTab()) return null;
      return tool('update_spreadsheet', { spreadsheetId: SID, requests: [{ addSheet: { properties: { title: PTAB } } }] })
        .then(function () { return tool('update_values', { spreadsheetId: SID, range: q(PTAB) + '!A1:E1', values: [['Plan ID', 'Practice Date', 'Title', 'Last Saved', 'Plan JSON (used by the app — do not edit)']] }); })
        .then(function () { return meta(true); });
    }).then(function () {
      return tool('get_values', { spreadsheetId: SID, range: q(PTAB) + '!A1:A1000' });
    }).then(function (p) {
      var ids = (p.values || []).map(function (r) { return String(r[0] || ''); });
      var at = ids.indexOf(plan.id);
      if (at > 0) return tool('update_values', { spreadsheetId: SID, range: q(PTAB) + '!A' + (at + 1) + ':E' + (at + 1), values: [row] });
      return tool('update_values', { spreadsheetId: SID, range: q(PTAB) + '!A' + (Math.max(ids.length, 1) + 1) + ':E' + (Math.max(ids.length, 1) + 1), values: [row] });
    }).then(function () { return API.listPlans(); }).then(function (plans) { return { id: plan.id, plans: plans }; });
  },
  deletePlan: function (id) {
    return meta(true).then(function () {
      var t = plansTab(); if (!t) return [];
      return tool('get_values', { spreadsheetId: SID, range: q(PTAB) + '!A1:A1000' }).then(function (p) {
        var ids = (p.values || []).map(function (r) { return String(r[0] || ''); }), at = ids.indexOf(String(id));
        if (at < 1) return null;
        return tool('update_spreadsheet', { spreadsheetId: SID, requests: [{ deleteDimension: { range: { sheetId: t.sheetId, dimension: 'ROWS', startIndex: at, endIndex: at + 1 } } }] });
      }).then(API.listPlans);
    });
  },

  /* Claude can't open web pages from inside this page, so it works from the coach's description of the link. */
  importFromUrl: function (url, hint) {
    url = String(url || '').trim();
    if (!/^https:\/\//i.test(url)) return Promise.reject(new Error('That doesn’t look like a web link: ' + url));
    if (!String(hint || '').trim()) return Promise.reject(new Error('Add a short description of what the video or page shows (Claude can’t open links from inside this page). Or paste the links to Claude in chat and ask it to add them to your sheet.'));
    return cap('sample').then(function (sample) {
      if (!sample) throw new Error('Claude isn’t available in this view. Open this page in claude.ai.');
      var ds = (S.data && S.data.drills) || [], ph = {}, ar = {};
      ds.forEach(function (d) { ph[d.phase] = 1; ar[d.phase + ' → ' + d.area] = 1; });
      var prompt = 'You help a youth baseball coach (10U team) write a drill for their practice drill sheet, from a link and the coach\'s description of it.\n\n' +
        'Existing Phase values: ' + Object.keys(ph).join(', ') + '\nExisting Phase → Area of Focus values:\n- ' + Object.keys(ar).join('\n- ') +
        '\nExisting drill names (avoid duplicates): ' + ds.map(function (d) { return d.name; }).join('; ') +
        '\n\nRules:\n- Reuse an existing Phase and Area of Focus when one fits; only invent a new Area if none fit.\n' +
        '- name: short, coach-friendly drill name (2-5 words).\n' +
        '- details: plain sentences a volunteer coach can run on the field: setup and equipment, how it runs, 1-3 key coaching points. Under ~90 words, right for 10-year-olds, no markdown.\n' +
        '- You cannot open the link; rely on the coach\'s description and what the URL itself reveals. Set confidence "low" if the description is vague.\n' +
        '- suggestedMinutes: typical time for this drill in a 1-hour practice.\n\n' +
        'Link: ' + url + '\nCoach\'s description: ' + hint + '\n\n' +
        'Reply with only a JSON object: {"phase": string, "area": string, "name": string, "details": string, "suggestedMinutes": integer, "confidence": "high"|"medium"|"low"}';
      return sample.json(prompt).then(function (v) {
        if (!v || typeof v !== 'object') throw new Error('Claude’s answer couldn’t be read. Try again.');
        return { phase: String(v.phase || ''), area: String(v.area || ''), name: String(v.name || ''), details: String(v.details || ''),
          suggestedMinutes: parseInt(v.suggestedMinutes, 10) || 10, confidence: /^(high|medium|low)$/.test(v.confidence) ? v.confidence : 'medium', link: url, pageWasThin: false };
      }, function (e) {
        if (e && e.code === 'not_granted') throw new Error('Allow Claude for this page when claude.ai asks, then try again.');
        if (e && e.code === 'rate_limited') throw new Error('Too many requests to Claude just now. Wait a minute and try again.');
        throw new Error((e && e.message) || 'Claude couldn’t write this drill. Try again.');
      });
    });
  }
};
