/* App shell: state, startup, tabs. */
var S = {
  team: null, logo: null,
  drillDocs: {}, drills: [], favs: [], plans: [], players: [], games: [],
  plan: null, selBlock: null, editing: null, drafts: [],
  view: 'practice', ready: {}
};
var VIEWS = ['practice', 'drills', 'diagram', 'roster', 'games', 'team'];

function showView(v) {
  if (VIEWS.indexOf(v) < 0) v = 'practice';
  S.view = v;
  VIEWS.forEach(function (x) {
    $('view-' + x).classList.toggle('on', x === v);
    var t = document.querySelector('.tabs [data-v="' + x + '"]'); if (t) { t.classList.toggle('on', x === v); t.setAttribute('aria-selected', x === v ? 'true' : 'false'); }
  });
  if (v === 'drills') { renderFilters(); renderLibrary(); renderPlanBar(); }
  if (v === 'diagram') openDiagram();
  if (v === 'roster') renderRoster();
  if (v === 'games') { renderGames(); S.ready.games = true; }
  if (v === 'team') renderTeamView();
  if (location.hash !== '#' + v) try { history.replaceState(null, '', '#' + v); } catch (e) {}
  window.scrollTo(0, 0);
}
function renderAll() {
  renderHeader();
  renderFilters(); renderLibrary(); renderPlan(); S.ready.practice = true;
  showView(S.view);
}
function setSync(text, err) { var el = $('sync'); el.innerHTML = '<span class="dot' + (err ? ' err' : '') + '"></span><span>' + esc(text) + '</span>'; el.title = storageNote(); }

// Keep the sticky drill library just below the header, whatever the header's height (it grows with a big logo)
function syncHeaderHeight() { var h = document.querySelector('header.top'); if (h) document.documentElement.style.setProperty('--hdr', Math.round(h.getBoundingClientRect().height) + 'px'); }
if (window.ResizeObserver) document.addEventListener('DOMContentLoaded', function () { var h = document.querySelector('header.top'); if (h) new ResizeObserver(syncHeaderHeight).observe(h); });
window.addEventListener('resize', syncHeaderHeight);

function boot() {
  $('loading').classList.add('on');
  return Store.init().then(function (mode) {
    return Promise.all([Store.getDoc('team'), Store.getDoc('logo'), Store.getDoc('draft'),
      Store.list('drills'), Store.list('plans'), Store.list('players'), Store.list('games'), Store.getDoc('favs')]).then(function (r) {
      S.favs = (r[7] && r[7].ids) || [];
      S.team = r[0]; S.logo = r[1] && r[1].dataUrl || null;
      S.drillDocs = {}; r[3].forEach(function (d) { S.drillDocs[d.id] = d; });
      S.plans = r[4]; S.players = r[5]; S.games = r[6].map(function (g) { g.innings = +g.innings || 6; return g; });
      applyTheme(S.team); rebuildDrills();
      S.plan = r[2] && r[2].blocks ? r[2] : blankPlan(); refreshPlanFromLibrary();
      setSync(mode === 'cloud' ? 'Saved to your account' : mode === 'local' ? 'Saved on this device' : 'Not saving', mode === 'memory');
      $('loading').classList.remove('on');
      if (!S.team) return startWizard();
      renderAll();
    });
  }).catch(function (e) {
    $('loading').innerHTML = '<div class="load-err"><b>Couldn’t load your team</b><p>' + esc(e.message || 'Something went wrong.') + '</p><button class="primary" onclick="location.reload()">Try again</button></div>';
  });
}

window.onModalClosed = function (id) { if (id === 'importModal') S.drafts = S.drafts.filter(function (d) { return d.state !== 'saved'; }); };
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  if ($('confirmModal').classList.contains('open')) return $('cfCancel').click();
  document.querySelectorAll('.modal-bg.open').forEach(function (m) { closeModal(m.id); });
});
document.querySelectorAll('.modal-bg').forEach(function (m) {
  m.addEventListener('mousedown', function (e) { if (e.target === m) { if (m.id === 'confirmModal') $('cfCancel').click(); else closeModal(m.id); } });
});
document.querySelectorAll('.tabs [data-v]').forEach(function (b) { b.addEventListener('click', function () { showView(b.dataset.v); }); });
S.view = (location.hash || '').slice(1) || 'practice';
boot();

// Installable app: offline support when served from a website (not inside Claude, not from a file)
if ('serviceWorker' in navigator && !IN_CLAUDE && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
