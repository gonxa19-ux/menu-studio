/* Carta digital — app shell: fit-to-screen, saved settings, photo shrinking, idle reset, Android kiosk bridge. */
(function () {
  'use strict';
  var W = 1280, H = 800, KEY = 'carta-digital-v1';
  var PERSIST = ['hours', 'mode', 'sugPlan', 'trEdits', 'reviewed', 'themeO', 'accentO', 'typeO', 'bodyO', 'sizeO', 'logo', 'restName', 'restSub',
    'bgImg', 'overlay', 'dishEdits', 'extra', 'deleted', 'tabsCfg', 'tableNo', 'kiosk', 'kioskOpts', 'pinCode', 'callEnabled'];

  // Fill the whole screen: the layout keeps a height of 800 and takes whatever width the tablet's shape gives
  // (16:10 -> 1280, 16:9 -> 1422, 4:3 -> 1067). Narrow screens (4:3) keep a minimum width of 1180 and grow taller.
  var MIN_W = 1180;
  function fit() {
    var st = document.getElementById('stage');
    var vw = window.innerWidth || document.documentElement.clientWidth, vh = window.innerHeight || document.documentElement.clientHeight;
    if (!vw || !vh) return;
    var s = vh / H, w = vw / s, h = H;
    if (w < MIN_W) { s = vw / MIN_W; w = MIN_W; h = vh / s; }
    st.style.width = Math.round(w) + 'px';
    st.style.height = Math.round(h) + 'px';
    st.style.webkitTransform = st.style.transform = 'scale(' + s + ')';
  }

  // Shrink uploaded photos so they fit in the tablet's storage (max 1600 px, JPEG).
  window.CartaShrink = function (dataUrl, type) {
    return new Promise(function (resolve) {
      if (!type || type.indexOf('svg') >= 0) return resolve(dataUrl);
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        try { resolve(type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82)); } catch (e) { resolve(dataUrl); }
      };
      img.onerror = function () { resolve(dataUrl); };
      img.src = dataUrl;
    });
  };

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  var saveTimer = null, lastSaved = '', lastRefs = null;
  function save(state) {
    // only serialise when a saved setting actually changed (photos make this JSON large)
    var refs = PERSIST.map(function (k) { return state[k]; });
    if (lastRefs && refs.every(function (v, i) { return v === lastRefs[i]; })) return;
    lastRefs = refs;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      var o = {}; PERSIST.forEach(function (k) { if (state[k] !== undefined) o[k] = state[k]; });
      var json = JSON.stringify(o);
      if (json === lastSaved) return;
      try { localStorage.setItem(KEY, json); lastSaved = json; }
      catch (e) { console.warn('Sem espaço para guardar as definições', e); }
    }, 400);
  }

  var lastKiosk = '';
  function applyKiosk(state) {
    var sig = JSON.stringify({ on: !!state.kiosk, opts: state.kioskOpts || {} });
    if (sig === lastKiosk) return;
    lastKiosk = sig;
    if (window.AndroidKiosk && window.AndroidKiosk.apply) { try { window.AndroidKiosk.apply(sig); } catch (e) { console.error(e); } }
  }

  var lastTouch = Date.now();
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, function () { lastTouch = Date.now(); }, true); });

  window.addEventListener('DOMContentLoaded', function () {
    var tpl = document.getElementById('carta-template');
    var stage = document.getElementById('stage');
    var props = JSON.parse(document.getElementById('carta-props').textContent);
    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', function () { setTimeout(fit, 250); });
    setTimeout(fit, 300);
    var inst = window.CartaRuntime.mount(tpl, stage, window.Component, props, {
      init: function (c) { var saved = load(); Object.keys(saved).forEach(function (k) { c.state[k] = saved[k]; }); },
      after: function (c) { save(c.state); applyKiosk(c.state); }
    });
    // Back to the start screen after 2 minutes without use (kiosk option).
    setInterval(function () {
      var s = inst.state;
      if (!s.kiosk || !(s.kioskOpts && s.kioskOpts.idleReset)) return;
      if (Date.now() - lastTouch < 120000) return;
      lastTouch = Date.now();
      inst.setState({ lang: 'PT', tab: 'carta', cat: 'entradas', detail: false, pinOpen: false, pin: '', callOpen: false, setOpen: false, form: null });
    }, 5000);
    window.CartaApp = inst;
  });
})();
