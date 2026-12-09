/* Storage: one small API over two backends.
 *  - cloud: inside claude.ai, each coach's private store (claude.use('db'), under data/users/<id>/)
 *  - local: this device's localStorage (standalone web page, and the future phone app)
 * Singletons ("docs") hold the team, logo and the plan being edited.
 * Lists ("collections") hold drills, saved plans, players and games, one document per item.
 */
var Store = (function () {
  var mode = 'memory', db = null, me = null, mem = {}, LS = 'ppb:';
  var chains = {};   // one write at a time per document

  function timeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej({ code: 'timeout' }); }, ms); })]);
  }
  function plain(o) { return o == null ? null : JSON.parse(JSON.stringify(o)); }

  /* ---------- local backend ---------- */
  function lsGet(k) { try { var v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : (mem[k] || null); } catch (e) { return mem[k] || null; } }
  function lsSet(k, v) { mem[k] = v; try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { if (e && /quota/i.test(e.name + e.message)) throw new Error('This device is out of storage space for the app.'); } }
  function lsDel(k) { delete mem[k]; try { localStorage.removeItem(LS + k); } catch (e) {} }
  function probeLocal() { try { localStorage.setItem(LS + 'probe', '1'); localStorage.removeItem(LS + 'probe'); return 'local'; } catch (e) { return 'memory'; } }

  /* ---------- cloud backend ---------- */
  function docRef(name) { return db.collection('data/users/' + me).doc(name); }
  function listRef(coll) { return db.doc('data/users/' + me + '/lists').collection(coll); }
  // Read once, but wait for the store's own answer rather than a cached copy (up to 10 s).
  function fresh(ref) {
    return new Promise(function (res, rej) {
      var last = null, done = false, un = null;
      var t = setTimeout(function () { finish(last ? null : { code: 'timeout' }); }, 10000);
      function finish(err) { if (done) return; done = true; clearTimeout(t); if (un) un(); err ? rej(err) : res(last); }
      un = ref.onSnapshot(function (snap) { last = snap; if (!snap.metadata.fromCache) finish(null); }, function (e) { finish(e || { code: 'unavailable' }); });
      if (done && un) un();
    });
  }
  function cloudErr(e) {
    var c = e && e.code;
    if (c === 'quota_exceeded') return new Error('Storage is full. Delete some old plans or games and try again.');
    if (c === 'timeout' || c === 'unavailable') return new Error('Couldn’t reach your saved data. Check your connection and try again.');
    if (c === 'invalid_argument') return new Error('That couldn’t be saved (it may be too large, or you have view-only access).');
    return new Error((e && e.message) || 'Saving failed. Try again.');
  }
  // Serialize writes per document; if several arrive while one is in flight, only the newest runs.
  function queued(key, fn) {
    var c = chains[key] || (chains[key] = { p: Promise.resolve(), next: null });
    var mine = { fn: fn, waiters: [] };
    var wait = new Promise(function (res, rej) { mine.waiters.push([res, rej]); });
    if (c.next) { c.next.waiters.forEach(function (w) { mine.waiters.push(w); }); }
    c.next = mine;
    c.p = c.p.then(function () {
      if (c.next !== mine) return;           // superseded by a newer write
      c.next = null;
      return mine.fn().then(function (v) { mine.waiters.forEach(function (w) { w[0](v); }); },
        function (e) { mine.waiters.forEach(function (w) { w[1](e); }); });
    });
    return wait;
  }

  return {
    get mode() { return mode; },

    init: function () {
      var hasClaude = !!(window.claude && typeof window.claude.use === 'function');
      if (!hasClaude) { mode = probeLocal(); return Promise.resolve(mode); }
      return timeout(Promise.all([window.claude.use('db'), window.claude.use('user')]), 15000)
        .then(function (r) { if (!r[0] || !r[1]) throw 0; db = r[0]; return r[1].id(); })
        .then(function (id) { if (!id) throw 0; me = id; mode = 'cloud'; return mode; })
        .catch(function () { db = null; mode = probeLocal(); return mode; });
    },

    getDoc: function (name) {
      if (mode !== 'cloud') return Promise.resolve(plain(lsGet('doc:' + name)));
      return fresh(docRef(name)).then(function (s) { return s && s.exists ? plain(s.data()) : null; }, function (e) { throw cloudErr(e); });
    },
    setDoc: function (name, obj) {
      if (mode !== 'cloud') { lsSet('doc:' + name, plain(obj)); return Promise.resolve(); }
      var body = plain(obj);
      return queued('doc:' + name, function () { return docRef(name).set(body); }).catch(function (e) { throw cloudErr(e); });
    },
    delDoc: function (name) {
      if (mode !== 'cloud') { lsDel('doc:' + name); return Promise.resolve(); }
      return queued('doc:' + name, function () { return docRef(name).delete(); }).catch(function (e) { throw cloudErr(e); });
    },

    list: function (coll) {
      if (mode !== 'cloud') { var m = lsGet('list:' + coll) || {}; return Promise.resolve(Object.keys(m).map(function (k) { return plain(m[k]); })); }
      return fresh(listRef(coll)).then(function (s) { return s ? s.docs.map(function (d) { return plain(d.data()); }) : []; }, function (e) { throw cloudErr(e); });
    },
    put: function (coll, item) {
      if (!item || !item.id) return Promise.reject(new Error('Missing id'));
      if (mode !== 'cloud') { var m = lsGet('list:' + coll) || {}; m[item.id] = plain(item); lsSet('list:' + coll, m); return Promise.resolve(); }
      var body = plain(item);
      return queued(coll + '/' + item.id, function () { return listRef(coll).doc(item.id).set(body); }).catch(function (e) { throw cloudErr(e); });
    },
    remove: function (coll, id) {
      if (mode !== 'cloud') { var m = lsGet('list:' + coll) || {}; delete m[id]; lsSet('list:' + coll, m); return Promise.resolve(); }
      return queued(coll + '/' + id, function () { return listRef(coll).doc(id).delete(); }).catch(function (e) { throw cloudErr(e); });
    }
  };
})();
