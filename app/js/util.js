/* Shared helpers: DOM, escaping, dates, dialogs, colors, images, files. */
var $ = function (id) { return document.getElementById(id); };
var uid = function () { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 7)); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var safeUrl = function (u) { u = String(u || '').trim(); return /^https:\/\//i.test(u) ? u : ''; };
var IN_CLAUDE = !!(window.claude && typeof window.claude.use === 'function');

function todayIso() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
function fmtDate(iso, opts) { if (!iso) return ''; var d = new Date(iso + 'T12:00:00'); return isNaN(d) ? iso : d.toLocaleDateString([], opts || { weekday: 'short', month: 'short', day: 'numeric' }); }
function fmtClock(hhmm) { if (!hhmm) return ''; var p = hhmm.split(':'), h = +p[0], m = +p[1]; return (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + (h >= 12 ? 'PM' : 'AM'); }
function debounce(fn, ms) { var t, a, s; var d = function () { a = arguments; s = this; clearTimeout(t); t = setTimeout(function () { t = null; fn.apply(s, a); }, ms); }; d.flush = function () { if (t) { clearTimeout(t); t = null; fn.apply(s, a); } }; return d; }

/* ---------- toast, modals, confirm ---------- */
var _tT;
function toast(msg, err) { var t = $('toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : ''); clearTimeout(_tT); _tT = setTimeout(function () { t.className = ''; }, err ? 6000 : 2600); }
function openModal(id) { $(id).classList.add('open'); }
function closeModal(id) { $(id).classList.remove('open'); if (window.onModalClosed) window.onModalClosed(id); }
function busy(btn, on, label) { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.l = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> ' + esc(label || 'Working…'); } else if (btn.dataset.l) { btn.innerHTML = btn.dataset.l; } }

// Promise-based confirm dialog (window.confirm is blocked inside claude.ai pages)
function confirmBox(msg, okLabel, danger) {
  return new Promise(function (res) {
    $('cfMsg').textContent = msg;
    var ok = $('cfOk'); ok.textContent = okLabel || 'OK'; ok.className = danger ? 'danger' : 'primary';
    function done(v) { ok.onclick = null; $('cfCancel').onclick = null; $('confirmModal').classList.remove('open'); res(v); }
    ok.onclick = function () { done(true); };
    $('cfCancel').onclick = function () { done(false); };
    openModal('confirmModal'); setTimeout(function () { ok.focus(); }, 30);
  });
}

/* ---------- colors ---------- */
function hexToRgb(h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return isNaN(n) ? [26, 86, 168] : [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgbToHex(r) { return '#' + r.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
function mix(hexA, hexB, t) { var a = hexToRgb(hexA), b = hexToRgb(hexB); return rgbToHex(a.map(function (v, i) { return v + (b[i] - v) * t; })); }
function lum(hex) { return hexToRgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
// Darken a color until white text on it is readable (4.5:1)
function readableOnWhite(hex) { var c = hex, i = 0; while (contrast(c, '#ffffff') < 4.5 && i++ < 20) c = mix(c, '#000000', 0.08); return c; }

/* ---------- images ---------- */
function readFileAsDataUrl(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(new Error('Couldn’t read that file.')); }; r.readAsDataURL(file); }); }
/* Drill pictures/diagrams: shrink to fit 1000px and keep whichever of JPEG or PNG is smaller (PNG when the image has transparency). */
function prepareDrillImage(file, max) {
  max = max || 1000;
  if (file && file.type && !/^image\//.test(file.type)) return Promise.reject(new Error('Choose an image file (PNG, JPG, …).'));
  return readFileAsDataUrl(file).then(loadImage).then(function (img) {
    var s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    var w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h);
    var px = x.getImageData(0, 0, w, h).data, alpha = false;
    for (var i = 3; i < px.length; i += 16) if (px[i] < 250) { alpha = true; break; }
    var png = c.toDataURL('image/png');
    if (alpha) return png;
    var f = document.createElement('canvas'); f.width = w; f.height = h;
    var fx = f.getContext('2d'); fx.fillStyle = '#fff'; fx.fillRect(0, 0, w, h); fx.drawImage(c, 0, 0);
    var jpg = f.toDataURL('image/jpeg', 0.84);
    return jpg.length < png.length ? jpg : png;
  });
}
// A drill image is either a saved picture (data URL) or a picture that ships with the app (relative path)
function imgSrc(v) {
  v = String(v || '');
  if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(v)) return v;
  if (/^[\w][\w\/.-]*\.(png|jpe?g|gif|webp|svg)$/i.test(v) && v.indexOf('..') < 0) { try { return new URL(v, location.href).href; } catch (e) { return v; } }
  return '';
}
function loadImage(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('That file isn’t an image this device can open. Try a PNG or JPG.')); }; i.src = src; }); }
// Shrink a logo to at most `max` px on its long side; keep transparency (PNG) when it has any, else JPEG.
function prepareLogo(file, max) {
  max = max || 480;
  return readFileAsDataUrl(file).then(loadImage).then(function (img) {
    var box = logoBounds(img);
    var s = Math.min(1, max / Math.max(box.w, box.h));
    var w = Math.max(1, Math.round(box.w * s)), h = Math.max(1, Math.round(box.h * s));
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d'); x.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, w, h);
    var id = x.getImageData(0, 0, w, h), px = id.data, alpha = false;
    // A plain white / light-gray background becomes transparent, so the logo sits cleanly on any banner or page
    if (box.lightBg) {
      var bg = box.bg;
      for (var q = 0; q < px.length; q += 4) {
        var dist = Math.abs(px[q] - bg[0]) + Math.abs(px[q + 1] - bg[1]) + Math.abs(px[q + 2] - bg[2]);
        if (dist < 36) px[q + 3] = 0; else if (dist < 80) px[q + 3] = Math.round(px[q + 3] * (dist - 36) / 44);
      }
      x.putImageData(id, 0, 0);
    }
    for (var i = 3; i < px.length; i += 16) if (px[i] < 250) { alpha = true; break; }
    var url = alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
    return { dataUrl: url, colors: logoColors(px) };
  });
}
// The part of the image that isn't empty margin (transparent, or the plain color in the corners), so the logo fills its space.
function logoBounds(img) {
  var W = img.naturalWidth, H = img.naturalHeight, full = { x: 0, y: 0, w: W, h: H };
  var k = Math.min(1, 800 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  var d; try { d = x.getImageData(0, 0, w, h).data; } catch (e) { return full; }
  var at = function (i, j) { var o = (j * w + i) * 4; return [d[o], d[o + 1], d[o + 2], d[o + 3]]; };
  var cs = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  var bg = cs[0], same = cs.every(function (q) { return Math.abs(q[0] - bg[0]) + Math.abs(q[1] - bg[1]) + Math.abs(q[2] - bg[2]) + Math.abs(q[3] - bg[3]) < 60; });
  var see = function (o) {
    if (d[o + 3] < 20) return false;
    if (!same || bg[3] < 20) return true;
    return Math.abs(d[o] - bg[0]) + Math.abs(d[o + 1] - bg[1]) + Math.abs(d[o + 2] - bg[2]) > 54;
  };
  var x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (see((j * w + i) * 4)) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  if (x1 < 0 || (x1 - x0) < w * 0.05 || (y1 - y0) < h * 0.05) return full;
  var pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  return { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k, bg: bg, lightBg: same && bg[3] > 200 && Math.min(bg[0], bg[1], bg[2]) > 225 };
}
// Most common strong colors in the logo, as suggestions for team colors.
function logoColors(px) {
  var buckets = {};
  for (var i = 0; i < px.length; i += 16) {
    if (px[i + 3] < 200) continue;
    var r = px[i], g = px[i + 1], b = px[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    var l = (mx + mn) / 510, sat = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
    if (sat < 0.35 || l < 0.12 || l > 0.85) continue;
    var hue; if (mx === r) hue = ((g - b) / (mx - mn) + 6) % 6; else if (mx === g) hue = (b - r) / (mx - mn) + 2; else hue = (r - g) / (mx - mn) + 4;
    var k = Math.round(hue * 4) % 24;
    var e = buckets[k] || (buckets[k] = { n: 0, r: 0, g: 0, b: 0 }); e.n++; e.r += r; e.g += g; e.b += b;
  }
  return Object.keys(buckets).map(function (k) { return buckets[k]; }).sort(function (a, b) { return b.n - a.n; })
    .slice(0, 3).filter(function (e) { return e.n > 6; }).map(function (e) { return rgbToHex([e.r / e.n, e.g / e.n, e.b / e.n]); });
}
// A round badge with the team's initials, used until a logo is uploaded.
function monogram(name, color) {
  var c = document.createElement('canvas'); c.width = c.height = 240; var x = c.getContext('2d');
  x.fillStyle = color || '#1a56a8'; x.beginPath(); x.arc(120, 120, 116, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 8; x.beginPath(); x.arc(120, 120, 100, 0, Math.PI * 2); x.stroke();
  var ini = String(name || '?').split(/\s+/).filter(Boolean).map(function (w) { return w[0]; }).join('').slice(0, 3).toUpperCase() || '?';
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'italic 800 ' + (ini.length > 2 ? 70 : 92) + 'px "Saira Condensed","Arial Narrow",Arial,sans-serif'; x.fillText(ini, 120, 128);
  return c.toDataURL('image/png');
}

/* ---------- files ---------- */
// Save a generated file: inside claude.ai through the downloads capability, elsewhere with a normal download link.
function saveFile(name, blob) {
  if (IN_CLAUDE) {
    return window.claude.use('downloads').catch(function () { return null; }).then(function (dl) {
      if (!dl) throw new Error('Downloads aren’t available in this view. Open the page in a web browser on a computer.');
      return dl.save({ filename: name, data: blob }).then(function () { return true; }, function (e) {
        if (e && e.code === 'declined') return false;
        if (e && e.code === 'rate_limited') throw new Error('Another download is still open. Try again in a moment.');
        throw new Error('The file couldn’t be saved here. Open the page in a web browser on a computer to download it.');
      });
    });
  }
  var url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  return Promise.resolve(true);
}
function cleanFileName(s) { return String(s || 'file').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim(); }

/* ---------- CSV / pasted spreadsheet cells ---------- */
function parseTable(text) {
  text = String(text || '').replace(/\r\n?/g, '\n');
  var first = text.split('\n')[0] || '', sep = first.indexOf('\t') >= 0 ? '\t' : ',';
  var rows = [], row = [], cell = '', q = false;
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"' && cell === '') { q = true; continue; }
    if (ch === sep) { row.push(cell); cell = ''; continue; }
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(function (r) { return r.map(function (c) { return c.trim(); }); }).filter(function (r) { return r.some(Boolean); });
}
function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
