/**
 * Practice Plan Builder
 * Google Apps Script web app bound to the drills Google Sheet.
 *
 * The Sheet IS the database: everything the app shows is read live from the
 * sheet, and every drill you add/edit/delete in the app is written straight
 * back to it. Edits made directly in the sheet show up in the app within ~20s.
 */

// ---------- Settings ----------
var SETTINGS = {
  // Leave blank to auto-detect the tab that has a "Phase ... Drill" header row.
  DRILL_SHEET_NAME: '',
  PLANS_SHEET_NAME: 'Saved Plans',
  PDF_FOLDER_NAME: 'Practice Plans',
  TEAM_NAME: '',
  CLAUDE_MODEL: 'claude-opus-5-5',
  ANTHROPIC_VERSION: '2026-10-21'
};

var FIELDS = {
  phase:   /^phase/i,
  area:    /area|focus/i,
  name:    /drill|activity/i,
  details: /detail|instruction/i,
  link:    /link|url|video/i
};

// ---------- Web app entry + sheet menu ----------
function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Practice Plan Builder')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('⚾ Practice Planner')
    .addItem('Open the app', 'menuOpenApp')
    .addItem('Set Claude API key (for link import)', 'menuSetApiKey')
    .addToUi();
}

function menuOpenApp() {
  var url = ScriptApp.getService().getUrl();
  var html = url
    ? '<p style="font-family:sans-serif"><a href="' + url + '" target="_blank">Open Practice Plan Builder ↗</a></p>'
    : '<p style="font-family:sans-serif">Deploy the script first: Extensions → Apps Script → Deploy → New deployment → Web app.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(320).setHeight(90), 'Practice Planner');
}

function menuSetApiKey() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Claude API key', 'Paste your Anthropic API key (stored privately in this script\'s properties):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() === ui.Button.OK && r.getResponseText().trim()) {
    PropertiesService.getScriptProperties().setProperty('ANTHROPIC_API_KEY', r.getResponseText().trim());
    ui.alert('Saved. Link import is now enabled in the app.');
  }
}

// ---------- Sheet helpers ----------
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

/** Finds the drill tab, its header row and column positions. */
function layout_() {
  var sheets = SETTINGS.DRILL_SHEET_NAME ? [ss_().getSheetByName(SETTINGS.DRILL_SHEET_NAME)] : ss_().getSheets();
  for (var s = 0; s < sheets.length; s++) {
    var sh = sheets[s];
    if (!sh || sh.getName() === SETTINGS.PLANS_SHEET_NAME) continue;
    var scan = sh.getRange(1, 1, Math.min(30, Math.max(sh.getLastRow(), 1)), Math.max(sh.getLastColumn(), 1)).getDisplayValues();
    for (var r = 0; r < scan.length; r++) {
      var cols = {};
      scan[r].forEach(function (v, c) {
        v = String(v).trim();
        if (!v) return;
        Object.keys(FIELDS).forEach(function (k) {
          if (cols[k] === undefined && FIELDS[k].test(v)) cols[k] = c;
        });
      });
      if (cols.phase !== undefined && cols.name !== undefined) {
        // "Area of Focus" can also match /focus/ only — fine. Make sure details/link don't collide with name.
        return { sheet: sh, headerRow: r + 1, cols: cols, preamble: scan.slice(0, r) };
      }
    }
  }
  throw new Error('Could not find the drill table. Expected a header row with "Phase" and "Drill / Activity" columns.');
}

function readDrills_(L) {
  var sh = L.sheet, first = L.headerRow + 1, last = sh.getLastRow();
  if (last < first) return [];
  var width = sh.getLastColumn();
  var vals = sh.getRange(first, 1, last - first + 1, width).getDisplayValues();
  var c = L.cols, out = [];
  vals.forEach(function (row, i) {
    var get = function (k) { return c[k] === undefined ? '' : String(row[c[k]] || '').trim(); };
    var d = { row: first + i, phase: get('phase'), area: get('area'), name: get('name'), details: get('details'), link: get('link') };
    if (d.name) out.push(d);
  });
  return out;
}

function readStandard_(L) {
  var lines = [];
  L.preamble.forEach(function (row) {
    var t = row.filter(function (v) { return String(v).trim(); }).join(' ').trim();
    if (t) lines.push(t);
  });
  var title = '', rules = [], subtitle = '';
  lines.forEach(function (t) {
    if (/^\d+[.)]\s*/.test(t)) rules.push(t.replace(/^\d+[.)]\s*/, ''));
    else if (!title) title = t;
    else subtitle = t;
  });
  title = title.replace(/\s*[-–—:|]?\s*(the\s+)?east\s+boise\s+way\b/ig, '').trim();
  return { title: title, rules: rules, subtitle: subtitle };
}

function hash_(obj) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(obj));
  return Utilities.base64Encode(bytes);
}

// ---------- API used by the web app ----------
function getData() {
  var L = layout_();
  var drills = readDrills_(L);
  return {
    team: SETTINGS.TEAM_NAME,
    standard: readStandard_(L),
    drills: drills,
    version: hash_(drills),
    sheetUrl: ss_().getUrl() + '#gid=' + L.sheet.getSheetId(),
    aiEnabled: !!PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY')
  };
}

/** Cheap poll so the app can notice edits made directly in the sheet. */
function getVersion() {
  return hash_(readDrills_(layout_()));
}

function rowValues_(L, d, existing) {
  var width = L.sheet.getLastColumn();
  var row = existing ? existing.slice() : new Array(width).fill('');
  ['phase', 'area', 'name', 'details', 'link'].forEach(function (k) {
    if (L.cols[k] !== undefined) row[L.cols[k]] = (d[k] || '').toString().trim();
  });
  return row;
}

function clean_(d) {
  d = d || {};
  if (!String(d.name || '').trim()) throw new Error('Drill name is required.');
  if (!String(d.phase || '').trim()) throw new Error('Phase is required.');
  return d;
}

/** Adds a drill, placing it right after the last drill with the same Phase + Area so the sheet stays grouped. */
function addDrill(d) {
  clean_(d);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var L = layout_();
    var after = groupEnd_(L, d, 0);
    var target;
    if (after) { L.sheet.insertRowAfter(after); target = after + 1; }
    else { target = Math.max(L.sheet.getLastRow(), L.headerRow) + 1; }
    L.sheet.getRange(target, 1, 1, L.sheet.getLastColumn()).setValues([rowValues_(L, d)]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return getData();
}

function lc_(s) { return String(s || '').trim().toLowerCase(); }
/** Last row of the drill's Phase + Area group (else of its Phase), ignoring row `skip`. 0 = no match. */
function groupEnd_(L, d, skip) {
  var ds = readDrills_(L).filter(function (x) { return x.row !== skip; }), after = 0;
  ds.forEach(function (x) { if (lc_(x.phase) === lc_(d.phase) && lc_(x.area) === lc_(d.area)) after = x.row; });
  if (!after) ds.forEach(function (x) { if (lc_(x.phase) === lc_(d.phase)) after = x.row; });
  return after;
}

/** Re-locates a drill row in case someone inserted/deleted rows in the sheet since the app loaded. */
function locate_(L, row, expectedName) {
  var drills = readDrills_(L);
  for (var i = 0; i < drills.length; i++) if (drills[i].row === row && drills[i].name === expectedName) return row;
  for (var j = 0; j < drills.length; j++) if (drills[j].name === expectedName) return drills[j].row;
  throw new Error('"' + expectedName + '" was changed or removed in the sheet. The app has been refreshed — please try again.');
}

function updateDrill(row, expectedName, d) {
  clean_(d);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var L = layout_();
    var r = locate_(L, row, expectedName);
    var rng = L.sheet.getRange(r, 1, 1, L.sheet.getLastColumn());
    var old = rng.getValues()[0], c = L.cols;
    var moved = lc_(old[c.phase]) !== lc_(d.phase) || (c.area !== undefined && lc_(old[c.area]) !== lc_(d.area));
    rng.setValues([rowValues_(L, d, old)]);
    if (moved) {
      // Phase/Area changed: move the row to sit with the other drills in its new group.
      var after = groupEnd_(L, d, r);
      if (after && after !== r - 1) L.sheet.moveRows(L.sheet.getRange(r + ':' + r), after + 1);
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return getData();
}

function deleteDrill(row, expectedName) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var L = layout_();
    L.sheet.deleteRow(locate_(L, row, expectedName));
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return getData();
}

// ---------- Saved plans (stored on their own tab) ----------
function plansSheet_() {
  var sh = ss_().getSheetByName(SETTINGS.PLANS_SHEET_NAME);
  if (!sh) {
    sh = ss_().insertSheet(SETTINGS.PLANS_SHEET_NAME);
    sh.getRange(1, 1, 1, 5).setValues([['Plan ID', 'Practice Date', 'Title', 'Last Saved', 'Plan JSON (used by the app — do not edit)']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function listPlans() {
  var sh = plansSheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 4).getDisplayValues()
    .map(function (r) { return { id: r[0], date: r[1], title: r[2], saved: r[3] }; })
    .filter(function (p) { return p.id; })
    .reverse();
}

function loadPlan(id) {
  var sh = plansSheet_(), n = sh.getLastRow() - 1;
  if (n < 1) throw new Error('Plan not found.');
  var rows = sh.getRange(2, 1, n, 5).getValues();
  for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === String(id)) return JSON.parse(rows[i][4]);
  throw new Error('Plan not found.');
}

function savePlan(plan) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = plansSheet_();
    plan.id = plan.id || Utilities.getUuid().slice(0, 8);
    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    var values = [[plan.id, plan.date || '', plan.title || 'Practice', stamp, JSON.stringify(plan)]];
    var n = sh.getLastRow() - 1, row = 0;
    if (n > 0) {
      var ids = sh.getRange(2, 1, n, 1).getDisplayValues();
      for (var i = 0; i < ids.length; i++) if (ids[i][0] === plan.id) row = i + 2;
    }
    if (!row) row = sh.getLastRow() + 1;
    sh.getRange(row, 1, 1, 5).setValues(values);
  } finally { lock.releaseLock(); }
  return { id: plan.id, plans: listPlans() };
}

function deletePlan(id) {
  var sh = plansSheet_(), n = sh.getLastRow() - 1;
  if (n > 0) {
    var ids = sh.getRange(2, 1, n, 1).getDisplayValues();
    for (var i = ids.length - 1; i >= 0; i--) if (ids[i][0] === String(id)) sh.deleteRow(i + 2);
  }
  return listPlans();
}

// ---------- PDF export ----------
/** html is the print-ready plan built by the app. Saves a PDF to Drive and returns it for download. */
function exportPdf(html, fileName) {
  var name = (fileName || 'Practice Plan').replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
  var blob = Utilities.newBlob(html, 'text/html', 'plan.html').getAs('application/pdf').setName(name);
  var url = '';
  try {
    var it = DriveApp.getFoldersByName(SETTINGS.PDF_FOLDER_NAME);
    var folder = it.hasNext() ? it.next() : DriveApp.createFolder(SETTINGS.PDF_FOLDER_NAME);
    url = folder.createFile(blob).getUrl();
  } catch (e) { /* Drive copy is a bonus; the download still works. */ }
  return { name: name, base64: Utilities.base64Encode(blob.getBytes()), driveUrl: url };
}

// ---------- Link → drill (uses Claude) ----------
function importFromUrl(url, hint) {
  url = String(url || '').trim();
  if (!/^https?:\/\//i.test(url)) throw new Error('That doesn\'t look like a web link: ' + url);
  var key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) throw new Error('Link import needs a Claude API key. In the sheet: ⚾ Practice Planner → Set Claude API key.');

  var page = fetchPage_(url);
  var L = layout_(), drills = readDrills_(L);
  var phases = {}, areas = {};
  drills.forEach(function (d) { phases[d.phase] = 1; areas[d.phase + ' → ' + d.area] = 1; });

  var prompt =
    'You help a youth baseball coach (10U team) turn a web page or video into a drill for their practice drill sheet.\n\n' +
    'Existing Phase values: ' + Object.keys(phases).join(', ') + '\n' +
    'Existing Phase → Area of Focus values:\n- ' + Object.keys(areas).join('\n- ') + '\n' +
    'Existing drill names (avoid duplicates): ' + drills.map(function (d) { return d.name; }).join('; ') + '\n\n' +
    'Rules:\n' +
    '- Reuse an existing Phase and Area of Focus when one fits. Only invent a new Area (e.g. "Catching", "Throwing", "Bunting") if none fit.\n' +
    '- name: short, coach-friendly drill name (2-5 words).\n' +
    '- details: written like the sheet — plain sentences a volunteer coach can run on the field: setup and equipment, how it runs, 1-3 key coaching points. Keep it under ~90 words and age-appropriate for 10-year-olds. No markdown.\n' +
    '- If the page content is thin (e.g. a social video with only a caption), infer the most likely drill from the title, caption and coach note, and set confidence to "low".\n' +
    '- suggestedMinutes: typical time for this drill in a 1-hour practice.\n\n' +
    'Coach\'s note about this link: ' + (hint || '(none)') + '\n\n' +
    'Link: ' + url + '\n\n<page>\n' + page + '\n</page>';

  var body = {
    model: SETTINGS.CLAUDE_MODEL,
    max_tokens: 16000,
    output_config: {
      effort: 'low',
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          additionalProperties: false,
          required: ['phase', 'area', 'name', 'details', 'suggestedMinutes', 'confidence'],
          properties: {
            phase: { type: 'string' },
            area: { type: 'string' },
            name: { type: 'string' },
            details: { type: 'string' },
            suggestedMinutes: { type: 'integer' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] }
          }
        }
      }
    },
    fallbacks: 'default',
    messages: [{ role: 'user', content: prompt }]
  };

  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': key,
      'anthropic-version': SETTINGS.ANTHROPIC_VERSION,
      'anthropic-beta': 'server-side-fallback-2026-07-01'
    },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode(), json = JSON.parse(res.getContentText() || '{}');
  if (code !== 200) throw new Error('Claude API error ' + code + ': ' + ((json.error && json.error.message) || res.getContentText().slice(0, 300)));
  if (json.stop_reason === 'refusal') throw new Error('Claude declined to process this link.');
  if (json.stop_reason === 'max_tokens') throw new Error('Claude\'s answer was cut off — please try again.');
  var text = (json.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  var draft = JSON.parse(text);
  draft.link = url;
  draft.pageWasThin = page.length < 200;
  return draft;
}

/** Pulls the useful text out of a page/video link. */
function fetchPage_(url) {
  var parts = [];
  var get = function (u) {
    try {
      var r = UrlFetchApp.fetch(u, { muteHttpExceptions: true, followRedirects: true,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' } });
      return r.getResponseCode() < 400 ? r.getContentText() : '';
    } catch (e) { return ''; }
  };
  var decode = function (s) {
    return String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); });
  };

  // YouTube: title + full description
  if (/youtube\.com|youtu\.be/i.test(url)) {
    var o = get('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url));
    try { var oj = JSON.parse(o); parts.push('Video title: ' + oj.title + '\nChannel: ' + oj.author_name); } catch (e) {}
    var yt = get(url);
    var m = yt.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
    if (m) { try { parts.push('Video description:\n' + JSON.parse('"' + m[1] + '"')); } catch (e) {} }
    return parts.join('\n\n').slice(0, 20000);
  }
  // TikTok: caption via oEmbed
  if (/tiktok\.com/i.test(url)) {
    try { var tj = JSON.parse(get('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url))); parts.push('Video caption: ' + tj.title + '\nCreator: ' + tj.author_name); } catch (e) {}
  }

  var html = get(url);
  if (html) {
    var meta = function (p) {
      var re = new RegExp('<meta[^>]+(?:property|name)=["\']' + p + '["\'][^>]+content=["\']([^"\']*)', 'i');
      var mm = html.match(re); return mm ? decode(mm[1]) : '';
    };
    var title = meta('og:title') || ((html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '');
    var desc = meta('og:description') || meta('description');
    if (title) parts.push('Title: ' + decode(title).trim());
    if (desc) parts.push('Description: ' + desc.trim());
    var text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<(nav|footer|header)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>|<\/(p|li|h\d|div)>/gi, '\n').replace(/<[^>]+>/g, ' ');
    text = decode(text).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    if (text.length > 80) parts.push('Page text:\n' + text.slice(0, 20000));
  }
  return parts.join('\n\n');
}
