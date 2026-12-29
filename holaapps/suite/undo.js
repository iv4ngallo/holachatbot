/* Deshacer y rehacer para Hola Apps. La app entrega su estado como {clave: valor} y aplica los cambios inversos.
   El historial se guarda en este dispositivo, así que sigue disponible al recargar. */
window.HolaUndo = function (o) {
  "use strict";
  var MAX_STEPS = 100, MAX_CHARS = 1000000;
  var key = null, base = {}, past = [], future = [], gesture = 0, typing = null, paused = false;

  function stable(v) {
    if (v === undefined) return undefined;
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(function (x) { var s = stable(x); return s === undefined ? "null" : s; }).join(",") + "]";
    return "{" + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ":" + stable(v[k]); }).join(",") + "}";
  }
  function snapshot() {
    var cur = o.read(), out = {};
    Object.keys(cur).forEach(function (k) { var s = stable(cur[k]); if (s !== undefined) out[k] = s; });
    return out;
  }
  function has(m, k) { return Object.prototype.hasOwnProperty.call(m, k); }
  function state() { if (o.onState) o.onState(past.length > 0, future.length > 0); }
  function persist() {
    if (!key) return;
    var p = past.slice(), f = future.slice();
    for (;;) {
      var txt = JSON.stringify({ past: p, future: f });
      if (txt.length <= MAX_CHARS) { try { localStorage.setItem(key, txt); return; } catch (e) { /* sin espacio: se recorta */ } }
      if (p.length) p.shift(); else if (f.length) f.shift(); else { try { localStorage.removeItem(key); } catch (e) { /* ignorar */ } return; }
    }
  }
  function commit() {
    if (!key || paused) return;
    var now = snapshot(), changes = [], keys = {};
    Object.keys(base).concat(Object.keys(now)).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      var b = has(base, k) ? base[k] : null, a = has(now, k) ? now[k] : null;
      if (a !== b) changes.push({ k: k, b: b, a: a });
    });
    base = now;
    /* sin interacción del usuario no hay nada que deshacer (ajustes al cargar) */
    if (!changes.length || !gesture) return;
    var top = past[past.length - 1], t = Date.now();
    var same = top && (top.g === gesture || (typing && top.typing === typing && t - top.t < 1500));
    if (same) {
      changes.forEach(function (c) {
        var prev = top.c.filter(function (x) { return x.k === c.k; })[0];
        if (prev) prev.a = c.a; else top.c.push(c);
      });
      top.c = top.c.filter(function (c) { return c.a !== c.b; });
      top.g = gesture; top.t = t;
      if (!top.c.length) past.pop();
    } else {
      past.push({ c: changes, g: gesture, t: t, typing: typing });
      if (past.length > MAX_STEPS) past.shift();
    }
    future = [];
    persist(); state();
  }
  function move(from, to, back) {
    if (!key || paused) return;
    commit();
    while (from.length) {
      var step = from.pop(), now = snapshot(), list = [];
      step.c.forEach(function (c) {
        var expected = back ? c.a : c.b, target = back ? c.b : c.a;
        /* si otro dispositivo cambió ese dato, no se pisa */
        if ((has(now, c.k) ? now[c.k] : null) !== expected) return;
        list.push({ k: c.k, value: target === null ? undefined : JSON.parse(target) });
      });
      if (!list.length) continue;
      step.g = 0; step.typing = null;
      to.push(step);
      paused = true;
      try { o.write(list); } finally { base = snapshot(); paused = false; }
      persist(); state();
      if (o.notify) o.notify(back ? "Cambio deshecho" : "Cambio rehecho");
      return;
    }
    persist(); state();
    if (o.notify) o.notify(back ? "No hay nada para deshacer" : "No hay nada para rehacer");
  }
  var api = {
    commit: commit,
    undo: function () { move(past, future, true); },
    redo: function () { move(future, past, false); },
    /* antes de aplicar datos que llegan de la nube */
    pause: function () { commit(); paused = true; },
    resume: function () { if (key) base = snapshot(); paused = false; },
    start: function (k) {
      key = k; past = []; future = []; paused = false; gesture = 0;
      try { var h = JSON.parse(localStorage.getItem(k) || "{}"); past = h.past || []; future = h.future || []; } catch (e) { /* historial dañado: se descarta */ }
      past.concat(future).forEach(function (s) { s.g = 0; s.typing = null; });
      base = snapshot(); state();
    },
    stop: function () { key = null; past = []; future = []; base = {}; state(); },
    refresh: state
  };

  function editable(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === "TEXTAREA") return true;
    return el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|file|range|color)$/.test(el.type);
  }
  function combo(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
    var k = String(e.key).toLowerCase();
    if (k === "z") return e.shiftKey ? "redo" : "undo";
    return null;
  }
  function isHistoryButton(e) { return !!(e.target && e.target.closest && e.target.closest("[data-hist]")); }
  ["pointerdown", "change", "drop"].forEach(function (n) {
    document.addEventListener(n, function (e) { if (n === "change" && editable(e.target)) return; if (!isHistoryButton(e)) { gesture++; typing = null; } }, true);
  });
  document.addEventListener("keydown", function (e) {
    var c = combo(e);
    if (c) {
      /* dentro de un campo con texto, Ctrl + Z sigue deshaciendo la escritura */
      var el = e.target;
      if (editable(el) && (el.value || el.textContent)) return;
      if (o.blocked && o.blocked()) return;
      e.preventDefault(); e.stopPropagation(); api[c]();
      return;
    }
    if (/^(Control|Meta|Shift|Alt)$/.test(e.key) || isHistoryButton(e)) return;
    gesture++;
    typing = editable(e.target) && (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete") ? (e.target.id || e.target.getAttribute("data-f") || e.target.tagName) : null;
  }, true);
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-hist]"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); api[b.getAttribute("data-hist")]();
  }, true);
  return api;
};
