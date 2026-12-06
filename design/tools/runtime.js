/* Carta digital — mini runtime for the exported design component.
   Interprets the template ({{holes}}, sc-for, sc-if, events) and re-renders with a small DOM diff. */
(function () {
  'use strict';
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;

  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^'.*'$/.test(path)) return path.slice(1, -1);
    var parts = path.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function interp(str, scope) {
    return str.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null || v === false ? '' : String(v); });
  }
  function attrVal(a, scope) {
    if (a.whole) return lookup(a.whole, scope);
    if (a.hasHole) return interp(a.raw, scope);
    return a.raw;
  }

  // ---------- compile template DOM into descriptors ----------
  function compile(node) {
    var out = [];
    Array.prototype.forEach.call(node.childNodes, function (n) {
      if (n.nodeType === 3) {
        if (!n.nodeValue) return;
        out.push({ t: 'text', raw: n.nodeValue, hasHole: n.nodeValue.indexOf('{{') >= 0 });
      } else if (n.nodeType === 1) {
        var tag = n.tagName.toLowerCase();
        if (tag === 'template' && n.hasAttribute('data-sc')) {
          var kind = n.getAttribute('data-sc');
          var d = { t: kind, children: compile(n.content) };
          if (kind === 'for') { d.list = (n.getAttribute('list') || '').replace(/^\{\{\s*|\s*\}\}$/g, ''); d.as = n.getAttribute('as') || 'item'; }
          else { d.value = (n.getAttribute('value') || '').replace(/^\{\{\s*|\s*\}\}$/g, ''); }
          out.push(d);
          return;
        }
        var attrs = [];
        for (var i = 0; i < n.attributes.length; i++) {
          var at = n.attributes[i];
          if (at.name.indexOf('hint-') === 0) continue;
          var m = WHOLE.exec(at.value);
          attrs.push({ name: at.name, raw: at.value, whole: m ? m[1] : null, hasHole: at.value.indexOf('{{') >= 0 });
        }
        out.push({ t: 'el', tag: tag, ns: n.namespaceURI, attrs: attrs, children: compile(tag === 'template' ? n.content : n) });
      }
    });
    return out;
  }

  // ---------- render descriptors to virtual nodes ----------
  function render(descs, scope, out) {
    for (var i = 0; i < descs.length; i++) {
      var d = descs[i];
      if (d.t === 'text') out.push({ text: d.hasHole ? interp(d.raw, scope) : d.raw });
      else if (d.t === 'if') { if (lookup(d.value, scope)) render(d.children, scope, out); }
      else if (d.t === 'for') {
        var list = lookup(d.list, scope) || [];
        for (var j = 0; j < list.length; j++) {
          var sc = Object.create(scope); sc[d.as] = list[j]; sc.$index = j;
          render(d.children, sc, out);
        }
      } else {
        var attrs = {};
        for (var k = 0; k < d.attrs.length; k++) attrs[d.attrs[k].name] = attrVal(d.attrs[k], scope);
        var kids = []; render(d.children, scope, kids);
        out.push({ tag: d.tag, ns: d.ns, attrs: attrs, children: kids });
      }
    }
    return out;
  }

  // ---------- patch real DOM ----------
  function eventName(el, name) {
    var ev = name.slice(2);
    if (ev === 'change') {
      var tag = el.tagName.toLowerCase();
      if (tag === 'textarea' || (tag === 'input' && el.type !== 'file' && el.type !== 'checkbox' && el.type !== 'radio')) return 'input';
    }
    return ev;
  }
  function setAttrs(el, attrs) {
    var prev = el.__a || {};
    var tag = el.tagName.toLowerCase();
    var name;
    for (name in prev) if (!(name in attrs)) {
      if (name.indexOf('on') === 0 && typeof prev[name] === 'function') el['__h_' + eventName(el, name)] = null;
      else el.removeAttribute(name);
    }
    for (name in attrs) {
      var v = attrs[name];
      if (name.indexOf('on') === 0 && (typeof v === 'function' || v == null)) {
        var ev = eventName(el, name);
        if (!el['__l_' + ev]) {
          el['__l_' + ev] = true;
          el.addEventListener(ev, (function (evn) { return function (e) { var h = el['__h_' + evn]; if (h) h(e); }; })(ev));
        }
        el['__h_' + ev] = v;
        continue;
      }
      if (name === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) {
        if (el.type === 'file') continue;
        var sv = v == null ? '' : String(v);
        if (tag !== 'select' && el.value !== sv) el.value = sv;
        el.__val = sv;
        continue;
      }
      if (v == null || v === false) { el.removeAttribute(name); continue; }
      if (prev[name] !== v || el.getAttribute(name) !== String(v)) el.setAttribute(name, v === true ? '' : String(v));
    }
    el.__a = attrs;
  }
  function create(v) {
    if (v.text != null) return document.createTextNode(v.text);
    return v.ns && v.ns !== 'http://www.w3.org/1999/xhtml' ? document.createElementNS(v.ns, v.tag) : document.createElement(v.tag);
  }
  function patch(parent, vkids) {
    var nodes = parent.childNodes;
    for (var i = 0; i < vkids.length; i++) {
      var v = vkids[i], cur = nodes[i];
      var same = cur && (v.text != null ? cur.nodeType === 3 : (cur.nodeType === 1 && cur.tagName.toLowerCase() === v.tag && (cur.namespaceURI === (v.ns || cur.namespaceURI))));
      if (!same) { var nn = create(v); if (cur) parent.replaceChild(nn, cur); else parent.appendChild(nn); cur = nn; }
      if (v.text != null) { if (cur.nodeValue !== v.text) cur.nodeValue = v.text; continue; }
      setAttrs(cur, v.attrs);
      patch(cur, v.children);
      if (cur.tagName.toLowerCase() === 'select' && cur.__val != null && cur.value !== cur.__val) cur.value = cur.__val;
    }
    while (nodes.length > vkids.length) parent.removeChild(parent.lastChild);
  }

  // ---------- component base ----------
  var scheduled = false, instance = null, mountEl = null, tree = null, afterRender = [];
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    (window.requestAnimationFrame || setTimeout)(function () { scheduled = false; doRender(); });
  }
  // Older WebViews (before Chrome 84) ignore "gap" on flex boxes: space the children with margins instead.
  function px(v) { var m = /([\d.]+)px/.exec(v || ''); return m ? parseFloat(m[1]) : 0; }
  function fixFlexGaps(root) {
    if (window.CartaFlexGap !== false) return;
    var els = root.querySelectorAll('[style*="gap"]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], css = el.getAttribute('style') || '';
      if (!/display:\s*(inline-)?flex/.test(css)) continue;
      var g = /(?:^|;)\s*gap:\s*([\d.]+px)(?:\s+([\d.]+px))?/.exec(css);
      var rg = g ? px(g[1]) : px((/row-gap:\s*([\d.]+px)/.exec(css) || [])[1]);
      var cg = g ? px(g[2] || g[1]) : px((/column-gap:\s*([\d.]+px)/.exec(css) || [])[1]);
      var col = /flex-direction:\s*column/.test(css), wrap = /flex-wrap:\s*wrap/.test(css);
      var first = true, prevEl = null;
      for (var c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          // text next to an icon: push the icon away from the text
          if (/\S/.test(c.nodeValue) && prevEl && !wrap) { if (col) prevEl.style.marginBottom = rg + 'px'; else prevEl.style.marginRight = cg + 'px'; }
          if (/\S/.test(c.nodeValue)) { first = false; prevEl = null; }
          continue;
        }
        if (c.nodeType !== 1) continue;
        var cs = c.getAttribute('style') || '';
        if (c.tagName === 'TEMPLATE' || /position:\s*absolute/.test(cs)) continue;
        var autoM = /margin-(left|top):\s*auto/.test(cs);
        if (wrap) { c.style.marginRight = cg + 'px'; c.style.marginBottom = rg + 'px'; }
        else if (!first && !autoM) { if (col) c.style.marginTop = rg + 'px'; else c.style.marginLeft = cg + 'px'; }
        first = false; prevEl = c;
      }
    }
  }
  function doRender() {
    var vals = instance.renderVals();
    patch(mountEl, render(tree, vals, []));
    try { fixFlexGaps(mountEl); } catch (e) { console.error(e); }
    afterRender.forEach(function (fn) { try { fn(instance); } catch (e) { console.error(e); } });
  }
  window.DCLogic = function (props) { this.props = props || {}; this.state = {}; };
  window.DCLogic.prototype.setState = function (patchObj, cb) {
    var p = typeof patchObj === 'function' ? patchObj(this.state, this.props) : patchObj;
    if (p) this.state = Object.assign({}, this.state, p);
    schedule();
    if (cb) setTimeout(cb, 0);
  };
  window.DCLogic.prototype.forceUpdate = function () { schedule(); };

  window.CartaRuntime = {
    mount: function (templateEl, el, Comp, props, hooks) {
      tree = compile(templateEl.content);
      mountEl = el;
      el.innerHTML = '';
      instance = new Comp(props);
      if (!instance.state) instance.state = {};
      if (hooks && hooks.init) hooks.init(instance);
      if (hooks && hooks.after) afterRender.push(hooks.after);
      doRender();
      if (instance.componentDidMount) instance.componentDidMount();
      return instance;
    }
  };
})();
