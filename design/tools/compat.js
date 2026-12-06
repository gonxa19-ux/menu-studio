/* Carta digital — compatibility for older Android WebViews + on-screen diagnostics. Must load first. */
(function () {
  'use strict';
  // ---- diagnostics: show any error on screen so it can be photographed ----
  function chromeVersion() { var m = /Chrome\/(\d+)/.exec(navigator.userAgent); return m ? parseInt(m[1], 10) : 0; }
  window.CartaChromeVersion = chromeVersion();
  function showError(msg) {
    try {
      var box = document.getElementById('carta-error');
      if (!box) {
        box = document.createElement('div');
        box.id = 'carta-error';
        box.setAttribute('style', 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;padding:14px 16px;border-radius:12px;background:#B42318;color:#fff;font:14px/1.45 sans-serif;white-space:pre-wrap;max-height:45%;overflow:auto');
        (document.body || document.documentElement).appendChild(box);
      }
      box.textContent = 'Erro na carta (envie uma fotografia deste aviso):\n' + msg + '\nWebView: Chrome ' + (window.CartaChromeVersion || '?') + ' · Android ' + ((/Android ([\d.]+)/.exec(navigator.userAgent) || [])[1] || '?');
    } catch (e) { /* nothing else to do */ }
  }
  window.CartaShowError = showError;
  window.addEventListener('error', function (e) { showError((e.message || 'erro') + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')); });
  window.addEventListener('unhandledrejection', function (e) { showError('Promise: ' + (e.reason && e.reason.message || e.reason)); });

  // ---- small polyfills ----
  if (!Object.assign) Object.assign = function (t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; } return t; };
  function def(o, name, fn) { if (!o[name]) Object.defineProperty(o, name, { value: fn, configurable: true, writable: true }); }
  def(Array.prototype, 'find', function (f, t) { for (var i = 0; i < this.length; i++) if (f.call(t, this[i], i, this)) return this[i]; });
  def(Array.prototype, 'findIndex', function (f, t) { for (var i = 0; i < this.length; i++) if (f.call(t, this[i], i, this)) return i; return -1; });
  def(Array.prototype, 'includes', function (v) { for (var i = 0; i < this.length; i++) if (this[i] === v || (v !== v && this[i] !== this[i])) return true; return false; });
  def(String.prototype, 'includes', function (s, p) { return this.indexOf(s, p || 0) !== -1; });
  def(String.prototype, 'startsWith', function (s, p) { p = p || 0; return this.substr(p, s.length) === s; });
  def(String.prototype, 'padStart', function (n, c) { var s = String(this); c = c === undefined ? ' ' : String(c); if (!c || s.length >= n) return s; var pad = ''; while (pad.length < n - s.length) pad += c; return pad.slice(0, n - s.length) + s; });
  if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;

  // ---- does this WebView space flex items with "gap"? (Chrome 84+) ----
  window.CartaFlexGap = (function () {
    try {
      var d = document.createElement('div');
      d.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
      d.appendChild(document.createElement('div')); d.appendChild(document.createElement('div'));
      (document.body || document.documentElement).appendChild(d);
      var ok = d.scrollHeight === 1;
      d.parentNode.removeChild(d);
      return ok;
    } catch (e) { return true; }
  })();
})();
