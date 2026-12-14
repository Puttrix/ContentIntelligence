var ts = (a) => {
  throw TypeError(a);
};
var pe = (a, s, t) => s.has(a) || ts("Cannot " + t);
var d = (a, s, t) => (pe(a, s, "read from private field"), t ? t.call(a) : s.get(a)), v = (a, s, t) => s.has(a) ? ts("Cannot add the same private member more than once") : s instanceof WeakSet ? s.add(a) : s.set(a, t), bt = (a, s, t, e) => (pe(a, s, "write to private field"), e ? e.call(a, t) : s.set(a, t), t), h = (a, s, t) => (pe(a, s, "access private method"), t);
var b = (a, s, t, e) => ({
  set _(i) {
    bt(a, s, i, t);
  },
  get _() {
    return d(a, s, e);
  }
});
/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Ht = globalThis, Fe = Ht.ShadowRoot && (Ht.ShadyCSS === void 0 || Ht.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, Ke = Symbol(), es = /* @__PURE__ */ new WeakMap();
let bs = class {
  constructor(s, t, e) {
    if (this._$cssResult$ = !0, e !== Ke) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = s, this.t = t;
  }
  get styleSheet() {
    let s = this.o;
    const t = this.t;
    if (Fe && s === void 0) {
      const e = t !== void 0 && t.length === 1;
      e && (s = es.get(t)), s === void 0 && ((this.o = s = new CSSStyleSheet()).replaceSync(this.cssText), e && es.set(t, s));
    }
    return s;
  }
  toString() {
    return this.cssText;
  }
};
const Hi = (a) => new bs(typeof a == "string" ? a : a + "", void 0, Ke), E = (a, ...s) => {
  const t = a.length === 1 ? a[0] : s.reduce((e, i, o) => e + ((n) => {
    if (n._$cssResult$ === !0) return n.cssText;
    if (typeof n == "number") return n;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + n + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + a[o + 1], a[0]);
  return new bs(t, a, Ke);
}, ji = (a, s) => {
  if (Fe) a.adoptedStyleSheets = s.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of s) {
    const e = document.createElement("style"), i = Ht.litNonce;
    i !== void 0 && e.setAttribute("nonce", i), e.textContent = t.cssText, a.appendChild(e);
  }
}, ss = Fe ? (a) => a : (a) => a instanceof CSSStyleSheet ? ((s) => {
  let t = "";
  for (const e of s.cssRules) t += e.cssText;
  return Hi(t);
})(a) : a;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: Bi, defineProperty: Vi, getOwnPropertyDescriptor: Gi, getOwnPropertyNames: Ii, getOwnPropertySymbols: Wi, getPrototypeOf: Fi } = Object, O = globalThis, is = O.trustedTypes, Ki = is ? is.emptyScript : "", ge = O.reactiveElementPolyfillSupport, kt = (a, s) => a, $e = { toAttribute(a, s) {
  switch (s) {
    case Boolean:
      a = a ? Ki : null;
      break;
    case Object:
    case Array:
      a = a == null ? a : JSON.stringify(a);
  }
  return a;
}, fromAttribute(a, s) {
  let t = a;
  switch (s) {
    case Boolean:
      t = a !== null;
      break;
    case Number:
      t = a === null ? null : Number(a);
      break;
    case Object:
    case Array:
      try {
        t = JSON.parse(a);
      } catch {
        t = null;
      }
  }
  return t;
} }, ys = (a, s) => !Bi(a, s), rs = { attribute: !0, type: String, converter: $e, reflect: !1, useDefault: !1, hasChanged: ys };
Symbol.metadata ?? (Symbol.metadata = Symbol("metadata")), O.litPropertyMetadata ?? (O.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
let et = class extends HTMLElement {
  static addInitializer(s) {
    this._$Ei(), (this.l ?? (this.l = [])).push(s);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(s, t = rs) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(s) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(s, t), !t.noAccessor) {
      const e = Symbol(), i = this.getPropertyDescriptor(s, e, t);
      i !== void 0 && Vi(this.prototype, s, i);
    }
  }
  static getPropertyDescriptor(s, t, e) {
    const { get: i, set: o } = Gi(this.prototype, s) ?? { get() {
      return this[t];
    }, set(n) {
      this[t] = n;
    } };
    return { get: i, set(n) {
      const l = i == null ? void 0 : i.call(this);
      o == null || o.call(this, n), this.requestUpdate(s, l, e);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(s) {
    return this.elementProperties.get(s) ?? rs;
  }
  static _$Ei() {
    if (this.hasOwnProperty(kt("elementProperties"))) return;
    const s = Fi(this);
    s.finalize(), s.l !== void 0 && (this.l = [...s.l]), this.elementProperties = new Map(s.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(kt("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(kt("properties"))) {
      const t = this.properties, e = [...Ii(t), ...Wi(t)];
      for (const i of e) this.createProperty(i, t[i]);
    }
    const s = this[Symbol.metadata];
    if (s !== null) {
      const t = litPropertyMetadata.get(s);
      if (t !== void 0) for (const [e, i] of t) this.elementProperties.set(e, i);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t, e] of this.elementProperties) {
      const i = this._$Eu(t, e);
      i !== void 0 && this._$Eh.set(i, t);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(s) {
    const t = [];
    if (Array.isArray(s)) {
      const e = new Set(s.flat(1 / 0).reverse());
      for (const i of e) t.unshift(ss(i));
    } else s !== void 0 && t.push(ss(s));
    return t;
  }
  static _$Eu(s, t) {
    const e = t.attribute;
    return e === !1 ? void 0 : typeof e == "string" ? e : typeof s == "string" ? s.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    var s;
    this._$ES = new Promise((t) => this.enableUpdating = t), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), (s = this.constructor.l) == null || s.forEach((t) => t(this));
  }
  addController(s) {
    var t;
    (this._$EO ?? (this._$EO = /* @__PURE__ */ new Set())).add(s), this.renderRoot !== void 0 && this.isConnected && ((t = s.hostConnected) == null || t.call(s));
  }
  removeController(s) {
    var t;
    (t = this._$EO) == null || t.delete(s);
  }
  _$E_() {
    const s = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
    for (const e of t.keys()) this.hasOwnProperty(e) && (s.set(e, this[e]), delete this[e]);
    s.size > 0 && (this._$Ep = s);
  }
  createRenderRoot() {
    const s = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return ji(s, this.constructor.elementStyles), s;
  }
  connectedCallback() {
    var s;
    this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this.enableUpdating(!0), (s = this._$EO) == null || s.forEach((t) => {
      var e;
      return (e = t.hostConnected) == null ? void 0 : e.call(t);
    });
  }
  enableUpdating(s) {
  }
  disconnectedCallback() {
    var s;
    (s = this._$EO) == null || s.forEach((t) => {
      var e;
      return (e = t.hostDisconnected) == null ? void 0 : e.call(t);
    });
  }
  attributeChangedCallback(s, t, e) {
    this._$AK(s, e);
  }
  _$ET(s, t) {
    var o;
    const e = this.constructor.elementProperties.get(s), i = this.constructor._$Eu(s, e);
    if (i !== void 0 && e.reflect === !0) {
      const n = (((o = e.converter) == null ? void 0 : o.toAttribute) !== void 0 ? e.converter : $e).toAttribute(t, e.type);
      this._$Em = s, n == null ? this.removeAttribute(i) : this.setAttribute(i, n), this._$Em = null;
    }
  }
  _$AK(s, t) {
    var o, n;
    const e = this.constructor, i = e._$Eh.get(s);
    if (i !== void 0 && this._$Em !== i) {
      const l = e.getPropertyOptions(i), u = typeof l.converter == "function" ? { fromAttribute: l.converter } : ((o = l.converter) == null ? void 0 : o.fromAttribute) !== void 0 ? l.converter : $e;
      this._$Em = i;
      const f = u.fromAttribute(t, l.type);
      this[i] = f ?? ((n = this._$Ej) == null ? void 0 : n.get(i)) ?? f, this._$Em = null;
    }
  }
  requestUpdate(s, t, e, i = !1, o) {
    var n;
    if (s !== void 0) {
      const l = this.constructor;
      if (i === !1 && (o = this[s]), e ?? (e = l.getPropertyOptions(s)), !((e.hasChanged ?? ys)(o, t) || e.useDefault && e.reflect && o === ((n = this._$Ej) == null ? void 0 : n.get(s)) && !this.hasAttribute(l._$Eu(s, e)))) return;
      this.C(s, t, e);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(s, t, { useDefault: e, reflect: i, wrapped: o }, n) {
    e && !(this._$Ej ?? (this._$Ej = /* @__PURE__ */ new Map())).has(s) && (this._$Ej.set(s, n ?? t ?? this[s]), o !== !0 || n !== void 0) || (this._$AL.has(s) || (this.hasUpdated || e || (t = void 0), this._$AL.set(s, t)), i === !0 && this._$Em !== s && (this._$Eq ?? (this._$Eq = /* @__PURE__ */ new Set())).add(s));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (t) {
      Promise.reject(t);
    }
    const s = this.scheduleUpdate();
    return s != null && await s, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    var e;
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this._$Ep) {
        for (const [o, n] of this._$Ep) this[o] = n;
        this._$Ep = void 0;
      }
      const i = this.constructor.elementProperties;
      if (i.size > 0) for (const [o, n] of i) {
        const { wrapped: l } = n, u = this[o];
        l !== !0 || this._$AL.has(o) || u === void 0 || this.C(o, void 0, n, u);
      }
    }
    let s = !1;
    const t = this._$AL;
    try {
      s = this.shouldUpdate(t), s ? (this.willUpdate(t), (e = this._$EO) == null || e.forEach((i) => {
        var o;
        return (o = i.hostUpdate) == null ? void 0 : o.call(i);
      }), this.update(t)) : this._$EM();
    } catch (i) {
      throw s = !1, this._$EM(), i;
    }
    s && this._$AE(t);
  }
  willUpdate(s) {
  }
  _$AE(s) {
    var t;
    (t = this._$EO) == null || t.forEach((e) => {
      var i;
      return (i = e.hostUpdated) == null ? void 0 : i.call(e);
    }), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(s)), this.updated(s);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(s) {
    return !0;
  }
  update(s) {
    this._$Eq && (this._$Eq = this._$Eq.forEach((t) => this._$ET(t, this[t]))), this._$EM();
  }
  updated(s) {
  }
  firstUpdated(s) {
  }
};
et.elementStyles = [], et.shadowRootOptions = { mode: "open" }, et[kt("elementProperties")] = /* @__PURE__ */ new Map(), et[kt("finalized")] = /* @__PURE__ */ new Map(), ge == null || ge({ ReactiveElement: et }), (O.reactiveElementVersions ?? (O.reactiveElementVersions = [])).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Et = globalThis, as = (a) => a, Kt = Et.trustedTypes, os = Kt ? Kt.createPolicy("lit-html", { createHTML: (a) => a }) : void 0, ws = "$lit$", C = `lit$${Math.random().toFixed(9).slice(2)}$`, xs = "?" + C, Yi = `<${xs}>`, Q = document, At = () => Q.createComment(""), Lt = (a) => a === null || typeof a != "object" && typeof a != "function", Ye = Array.isArray, Zi = (a) => Ye(a) || typeof (a == null ? void 0 : a[Symbol.iterator]) == "function", fe = `[ 	
\f\r]`, yt = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ns = /-->/g, ls = />/g, D = RegExp(`>|${fe}(?:([^\\s"'>=/]+)(${fe}*=${fe}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), cs = /'/g, hs = /"/g, Ss = /^(?:script|style|textarea|title)$/i, ks = (a) => (s, ...t) => ({ _$litType$: a, strings: s, values: t }), r = ks(1), tt = ks(2), vt = Symbol.for("lit-noChange"), x = Symbol.for("lit-nothing"), ds = /* @__PURE__ */ new WeakMap(), j = Q.createTreeWalker(Q, 129);
function Es(a, s) {
  if (!Ye(a) || !a.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return os !== void 0 ? os.createHTML(s) : s;
}
const Ji = (a, s) => {
  const t = a.length - 1, e = [];
  let i, o = s === 2 ? "<svg>" : s === 3 ? "<math>" : "", n = yt;
  for (let l = 0; l < t; l++) {
    const u = a[l];
    let f, p, $ = -1, _ = 0;
    for (; _ < u.length && (n.lastIndex = _, p = n.exec(u), p !== null); ) _ = n.lastIndex, n === yt ? p[1] === "!--" ? n = ns : p[1] !== void 0 ? n = ls : p[2] !== void 0 ? (Ss.test(p[2]) && (i = RegExp("</" + p[2], "g")), n = D) : p[3] !== void 0 && (n = D) : n === D ? p[0] === ">" ? (n = i ?? yt, $ = -1) : p[1] === void 0 ? $ = -2 : ($ = n.lastIndex - p[2].length, f = p[1], n = p[3] === void 0 ? D : p[3] === '"' ? hs : cs) : n === hs || n === cs ? n = D : n === ns || n === ls ? n = yt : (n = D, i = void 0);
    const w = n === D && a[l + 1].startsWith("/>") ? " " : "";
    o += n === yt ? u + Yi : $ >= 0 ? (e.push(f), u.slice(0, $) + ws + u.slice($) + C + w) : u + C + ($ === -2 ? l : w);
  }
  return [Es(a, o + (a[t] || "<?>") + (s === 2 ? "</svg>" : s === 3 ? "</math>" : "")), e];
};
class Tt {
  constructor({ strings: s, _$litType$: t }, e) {
    let i;
    this.parts = [];
    let o = 0, n = 0;
    const l = s.length - 1, u = this.parts, [f, p] = Ji(s, t);
    if (this.el = Tt.createElement(f, e), j.currentNode = this.el.content, t === 2 || t === 3) {
      const $ = this.el.content.firstChild;
      $.replaceWith(...$.childNodes);
    }
    for (; (i = j.nextNode()) !== null && u.length < l; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const $ of i.getAttributeNames()) if ($.endsWith(ws)) {
          const _ = p[n++], w = i.getAttribute($).split(C), L = /([.?@])?(.*)/.exec(_);
          u.push({ type: 1, index: o, name: L[2], strings: w, ctor: L[1] === "." ? Xi : L[1] === "?" ? tr : L[1] === "@" ? er : he }), i.removeAttribute($);
        } else $.startsWith(C) && (u.push({ type: 6, index: o }), i.removeAttribute($));
        if (Ss.test(i.tagName)) {
          const $ = i.textContent.split(C), _ = $.length - 1;
          if (_ > 0) {
            i.textContent = Kt ? Kt.emptyScript : "";
            for (let w = 0; w < _; w++) i.append($[w], At()), j.nextNode(), u.push({ type: 2, index: ++o });
            i.append($[_], At());
          }
        }
      } else if (i.nodeType === 8) if (i.data === xs) u.push({ type: 2, index: o });
      else {
        let $ = -1;
        for (; ($ = i.data.indexOf(C, $ + 1)) !== -1; ) u.push({ type: 7, index: o }), $ += C.length - 1;
      }
      o++;
    }
  }
  static createElement(s, t) {
    const e = Q.createElement("template");
    return e.innerHTML = s, e;
  }
}
function $t(a, s, t = a, e) {
  var n, l;
  if (s === vt) return s;
  let i = e !== void 0 ? (n = t._$Co) == null ? void 0 : n[e] : t._$Cl;
  const o = Lt(s) ? void 0 : s._$litDirective$;
  return (i == null ? void 0 : i.constructor) !== o && ((l = i == null ? void 0 : i._$AO) == null || l.call(i, !1), o === void 0 ? i = void 0 : (i = new o(a), i._$AT(a, t, e)), e !== void 0 ? (t._$Co ?? (t._$Co = []))[e] = i : t._$Cl = i), i !== void 0 && (s = $t(a, i._$AS(a, s.values), i, e)), s;
}
class Qi {
  constructor(s, t) {
    this._$AV = [], this._$AN = void 0, this._$AD = s, this._$AM = t;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(s) {
    const { el: { content: t }, parts: e } = this._$AD, i = ((s == null ? void 0 : s.creationScope) ?? Q).importNode(t, !0);
    j.currentNode = i;
    let o = j.nextNode(), n = 0, l = 0, u = e[0];
    for (; u !== void 0; ) {
      if (n === u.index) {
        let f;
        u.type === 2 ? f = new Ot(o, o.nextSibling, this, s) : u.type === 1 ? f = new u.ctor(o, u.name, u.strings, this, s) : u.type === 6 && (f = new sr(o, this, s)), this._$AV.push(f), u = e[++l];
      }
      n !== (u == null ? void 0 : u.index) && (o = j.nextNode(), n++);
    }
    return j.currentNode = Q, i;
  }
  p(s) {
    let t = 0;
    for (const e of this._$AV) e !== void 0 && (e.strings !== void 0 ? (e._$AI(s, e, t), t += e.strings.length - 2) : e._$AI(s[t])), t++;
  }
}
class Ot {
  get _$AU() {
    var s;
    return ((s = this._$AM) == null ? void 0 : s._$AU) ?? this._$Cv;
  }
  constructor(s, t, e, i) {
    this.type = 2, this._$AH = x, this._$AN = void 0, this._$AA = s, this._$AB = t, this._$AM = e, this.options = i, this._$Cv = (i == null ? void 0 : i.isConnected) ?? !0;
  }
  get parentNode() {
    let s = this._$AA.parentNode;
    const t = this._$AM;
    return t !== void 0 && (s == null ? void 0 : s.nodeType) === 11 && (s = t.parentNode), s;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(s, t = this) {
    s = $t(this, s, t), Lt(s) ? s === x || s == null || s === "" ? (this._$AH !== x && this._$AR(), this._$AH = x) : s !== this._$AH && s !== vt && this._(s) : s._$litType$ !== void 0 ? this.$(s) : s.nodeType !== void 0 ? this.T(s) : Zi(s) ? this.k(s) : this._(s);
  }
  O(s) {
    return this._$AA.parentNode.insertBefore(s, this._$AB);
  }
  T(s) {
    this._$AH !== s && (this._$AR(), this._$AH = this.O(s));
  }
  _(s) {
    this._$AH !== x && Lt(this._$AH) ? this._$AA.nextSibling.data = s : this.T(Q.createTextNode(s)), this._$AH = s;
  }
  $(s) {
    var o;
    const { values: t, _$litType$: e } = s, i = typeof e == "number" ? this._$AC(s) : (e.el === void 0 && (e.el = Tt.createElement(Es(e.h, e.h[0]), this.options)), e);
    if (((o = this._$AH) == null ? void 0 : o._$AD) === i) this._$AH.p(t);
    else {
      const n = new Qi(i, this), l = n.u(this.options);
      n.p(t), this.T(l), this._$AH = n;
    }
  }
  _$AC(s) {
    let t = ds.get(s.strings);
    return t === void 0 && ds.set(s.strings, t = new Tt(s)), t;
  }
  k(s) {
    Ye(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let e, i = 0;
    for (const o of s) i === t.length ? t.push(e = new Ot(this.O(At()), this.O(At()), this, this.options)) : e = t[i], e._$AI(o), i++;
    i < t.length && (this._$AR(e && e._$AB.nextSibling, i), t.length = i);
  }
  _$AR(s = this._$AA.nextSibling, t) {
    var e;
    for ((e = this._$AP) == null ? void 0 : e.call(this, !1, !0, t); s !== this._$AB; ) {
      const i = as(s).nextSibling;
      as(s).remove(), s = i;
    }
  }
  setConnected(s) {
    var t;
    this._$AM === void 0 && (this._$Cv = s, (t = this._$AP) == null || t.call(this, s));
  }
}
class he {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(s, t, e, i, o) {
    this.type = 1, this._$AH = x, this._$AN = void 0, this.element = s, this.name = t, this._$AM = i, this.options = o, e.length > 2 || e[0] !== "" || e[1] !== "" ? (this._$AH = Array(e.length - 1).fill(new String()), this.strings = e) : this._$AH = x;
  }
  _$AI(s, t = this, e, i) {
    const o = this.strings;
    let n = !1;
    if (o === void 0) s = $t(this, s, t, 0), n = !Lt(s) || s !== this._$AH && s !== vt, n && (this._$AH = s);
    else {
      const l = s;
      let u, f;
      for (s = o[0], u = 0; u < o.length - 1; u++) f = $t(this, l[e + u], t, u), f === vt && (f = this._$AH[u]), n || (n = !Lt(f) || f !== this._$AH[u]), f === x ? s = x : s !== x && (s += (f ?? "") + o[u + 1]), this._$AH[u] = f;
    }
    n && !i && this.j(s);
  }
  j(s) {
    s === x ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, s ?? "");
  }
}
class Xi extends he {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(s) {
    this.element[this.name] = s === x ? void 0 : s;
  }
}
class tr extends he {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(s) {
    this.element.toggleAttribute(this.name, !!s && s !== x);
  }
}
class er extends he {
  constructor(s, t, e, i, o) {
    super(s, t, e, i, o), this.type = 5;
  }
  _$AI(s, t = this) {
    if ((s = $t(this, s, t, 0) ?? x) === vt) return;
    const e = this._$AH, i = s === x && e !== x || s.capture !== e.capture || s.once !== e.once || s.passive !== e.passive, o = s !== x && (e === x || i);
    i && this.element.removeEventListener(this.name, this, e), o && this.element.addEventListener(this.name, this, s), this._$AH = s;
  }
  handleEvent(s) {
    var t;
    typeof this._$AH == "function" ? this._$AH.call(((t = this.options) == null ? void 0 : t.host) ?? this.element, s) : this._$AH.handleEvent(s);
  }
}
class sr {
  constructor(s, t, e) {
    this.element = s, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = e;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(s) {
    $t(this, s);
  }
}
const me = Et.litHtmlPolyfillSupport;
me == null || me(Tt, Ot), (Et.litHtmlVersions ?? (Et.litHtmlVersions = [])).push("3.3.3");
const ir = (a, s, t) => {
  const e = (t == null ? void 0 : t.renderBefore) ?? s;
  let i = e._$litPart$;
  if (i === void 0) {
    const o = (t == null ? void 0 : t.renderBefore) ?? null;
    e._$litPart$ = i = new Ot(s.insertBefore(At(), o), o, void 0, t ?? {});
  }
  return i._$AI(a), i;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const J = globalThis;
class S extends et {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    var t;
    const s = super.createRenderRoot();
    return (t = this.renderOptions).renderBefore ?? (t.renderBefore = s.firstChild), s;
  }
  update(s) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(s), this._$Do = ir(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    var s;
    super.connectedCallback(), (s = this._$Do) == null || s.setConnected(!0);
  }
  disconnectedCallback() {
    var s;
    super.disconnectedCallback(), (s = this._$Do) == null || s.setConnected(!1);
  }
  render() {
    return vt;
  }
}
var _s;
S._$litElement$ = !0, S.finalized = !0, (_s = J.litElementHydrateSupport) == null || _s.call(J, { LitElement: S });
const ve = J.litElementPolyfillSupport;
ve == null || ve({ LitElement: S });
(J.litElementVersions ?? (J.litElementVersions = [])).push("4.2.2");
const rr = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "ThisMonth", label: "This month" },
  { value: "Custom", label: "Custom range" }
], us = 366;
function de(a) {
  const s = (t) => String(t).padStart(2, "0");
  return `${a.getFullYear()}-${s(a.getMonth() + 1)}-${s(a.getDate())}`;
}
function ps(a, s) {
  const t = /* @__PURE__ */ new Date(`${a}T12:00:00`);
  return t.setDate(t.getDate() + s), de(t);
}
function As(a = de(/* @__PURE__ */ new Date())) {
  return { from: ps(a, -30), to: ps(a, -1) };
}
function Ze(a) {
  return Math.round((Date.parse(`${a.to}T12:00:00Z`) - Date.parse(`${a.from}T12:00:00Z`)) / 864e5) + 1;
}
function Yt(a, s = de(/* @__PURE__ */ new Date())) {
  return !a.from || !a.to ? "Choose a start and an end date." : a.from > a.to ? "The start date is after the end date." : a.to > s ? "The end date is in the future." : Ze(a) > us ? `A custom range covers at most ${us} days.` : "";
}
function Ls(a, s) {
  return a === "Custom" ? `from=${s.from}&to=${s.to}` : `period=${a}`;
}
function Ts(a, s, t, e) {
  const i = de(/* @__PURE__ */ new Date()), o = a === "Custom" ? Yt(s, i) : "", n = or(a);
  return r`
    <div class="toolbar">
      <select aria-label="Period" .value=${a} @change=${(l) => t(l.target.value)}>
        ${rr.map((l) => r`<option value=${l.value} ?selected=${l.value === a}>${l.label}</option>`)}
      </select>
      ${a === "Custom" ? r`<span class="range">
            <input type="date" aria-label="From" class="range-from" .value=${s.from} max=${i}
              @change=${(l) => e({ ...s, from: l.target.value })} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To" class="range-to" .value=${s.to} max=${i}
              @change=${(l) => e({ ...s, to: l.target.value })} />
          </span>` : ""}
      ${o ? r`<span class="error range-error" role="alert">${o}</span>` : n ? r`<span class="muted period-note">${n}</span>` : ""}
    </div>
  `;
}
const Ps = "Last30Days", ar = "Matomo processes today's figures periodically, so they can lag behind the live count.";
function or(a) {
  switch (a) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return ar;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    default:
      return "";
  }
}
function Ms(a, s) {
  switch (a) {
    case "Custom": {
      const t = s ? Ze(s) : 0;
      return t === 1 ? "Trends compare with the day before." : `Trends compare with the ${t} days before.`;
    }
    case "Today":
      return "Trends compare with the same weekday last week (a full day, so today catches up as the day goes on).";
    case "Yesterday":
      return "Trends compare with the day before.";
    case "Last7Days":
      return "Trends compare with the 7 days before.";
    case "Last30Days":
      return "Trends compare with the 30 days before.";
    case "ThisMonth":
      return "Trends compare with the same days last month.";
  }
}
const gs = "Matomo doesn't calculate unique visitors for this period.";
function Us(a) {
  return r`<span class="na" title=${a}>n/a</span>`;
}
function Cs(a, s) {
  return s === "rate" ? `${a.toFixed(1)}%` : s === "duration" ? Ns(a) : a.toLocaleString();
}
function z(a) {
  const { value: s, previous: t, kind: e } = a;
  if (s === null || t === void 0 || t === null) return "";
  const i = `Before: ${Cs(t, e)}`;
  if (e !== "rate" && t === 0)
    return r`<span class="trend flat" title=${i}>\u2013</span>`;
  const o = e === "rate" ? s - t : (s - t) / t * 100, n = Math.abs(o) < 10 ? Math.round(Math.abs(o) * 10) / 10 : Math.round(Math.abs(o));
  if (n === 0) return r`<span class="trend flat" title=${i}>\u00b10${e === "rate" ? " pp" : "%"}</span>`;
  const l = o > 0, u = e === "rate" || a.lowerIsBetter ? !l : l, f = `${n}${e === "rate" ? " pp" : "%"}`;
  return r`<span class="trend ${u ? "good" : "bad"}" title=${i}
    aria-label="${l ? "up" : "down"} ${f}">${l ? "▲" : "▼"} ${f}</span>`;
}
function Rs(a) {
  return r`
    <div class="stats">
      ${a.map(
    (s) => r`
          <div class="stat">
            <span class="value">${s.value === null ? Us(s.missing ?? "No figure for this period.") : Cs(s.value, s.kind)}</span>
            <span class="label">${s.label}</span>
            ${z(s)}
          </div>
        `
  )}
    </div>
  `;
}
function Ns(a) {
  const s = Math.floor(a / 60), t = a % 60;
  return s > 0 ? `${s}m ${t}s` : `${t}s`;
}
var B;
const Je = class Je extends S {
  constructor() {
    super();
    v(this, B, /* @__PURE__ */ new Map());
    this.apiBase = "", this._setupProblems = [], this._setupWarnings = [];
  }
  /**
   * Asks the API whether analytics is set up (US-1222). Runs alongside the data requests, which
   * would each fail with "not configured", so the element can show one setup message instead.
   * A failed or missing endpoint (an older server) changes nothing.
   */
  async checkSetup() {
    var t;
    try {
      const e = await this.apiGet("/setup");
      if (!e.ok) return;
      const i = await e.json();
      this._setupProblems = i.configured ? [] : (t = i.problems) != null && t.length ? i.problems : ["Unknown setup problem."], this._setupWarnings = i.configured ? i.warnings ?? [] : [];
    } catch {
    }
  }
  /**
   * Extra request options for every API call. Default: none, so cookie-authenticated
   * hosts (Optimizely, CmsEdit policy) work as-is. The Umbraco entry overrides this
   * to send the backoffice bearer token (US-1114).
   */
  async requestInit() {
    return {};
  }
  async apiGet(t, e = {}) {
    const i = await this.requestInit();
    return fetch(`${this.apiBase}${t}`, { ...i, ...e, headers: { ...i.headers, ...e.headers } });
  }
  /**
   * {@link apiGet}, cancelling the previous request with the same `key` (one per section). Over
   * HTTP/1.1 a browser opens only a few connections per host, so requests for a period the editor has
   * already left (slow the first time in Matomo) would otherwise make the new period's requests queue.
   * A cancelled request rejects; the sections' request counters already ignore stale answers.
   */
  apiGetLatest(t, e, i = {}) {
    var n;
    (n = d(this, B).get(t)) == null || n.abort();
    const o = new AbortController();
    return d(this, B).set(t, o), this.apiGet(e, { ...i, signal: o.signal });
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    for (const t of d(this, B).values()) t.abort();
    d(this, B).clear();
  }
};
B = new WeakMap(), Je.properties = {
  apiBase: { type: String, attribute: "api-base" },
  _setupProblems: { state: !0 },
  _setupWarnings: { state: !0 }
};
let _t = Je;
function Os(a) {
  return r`
    <section class="not-configured" role="alert">
      <h2>Matomo is not configured</h2>
      <p>Content Intelligence needs your Matomo address, the site's ID in Matomo and a read-only API token.
        A developer adds them to the site's settings (appsettings.json, or environment variables for the token) and restarts the site.</p>
      <p>To fix:</p>
      <ul>${a.map((s) => r`<li><code>${s}</code></li>`)}</ul>
      <pre>"ContentIntelligence": {
  "Matomo": {
    "BaseUrl": "https://your-matomo-instance",
    "SiteId": 1,
    "ApiToken": "a-read-only-api-token"
  }
}</pre>
    </section>
  `;
}
function nr(a) {
  return a.length ? r`
    <section class="setup-warning" role="status">
      ${a.map((s) => r`<p>${s}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  ` : "";
}
const zt = E`
  :host {
    display: block;
    padding: var(--uui-size-layout-1, 24px);
  }

  .stats {
    display: flex;
    gap: 24px;
    flex-wrap: wrap;
  }

  .stat {
    background: var(--uui-color-surface, #fff);
    border: 1px solid var(--uui-color-border, #e0e0e0);
    border-radius: 6px;
    padding: 20px 28px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 140px;
  }

  .value {
    font-size: 2rem;
    font-weight: 700;
    line-height: 1;
    color: var(--uui-color-text, #1a1a1a);
  }

  .label {
    font-size: 0.8rem;
    color: var(--uui-color-text-alt, #6f6f72);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .trend {
    font-size: 0.8rem;
    font-weight: 600;
  }

  .trend.good {
    color: var(--uui-color-positive-standalone, #1d7b4d);
  }

  .trend.bad {
    color: var(--uui-color-danger-standalone, #b81c41);
  }

  .trend.flat {
    color: var(--uui-color-text-alt, #6f6f72);
  }

  .compare-note {
    font-size: 0.85rem;
    margin: 0 0 12px;
  }

  .na {
    color: var(--uui-color-text-alt, #6f6f72);
    cursor: help;
  }

  .muted {
    color: var(--uui-color-text-alt, #6f6f72);
  }

  .error {
    color: var(--uui-color-danger, #d42054);
  }

  .toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 16px;
  }

  .period-note,
  .range-error {
    font-size: 0.85rem;
  }

  .range {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  input[type="date"] {
    font: inherit;
    padding: 5px 8px;
    border-radius: 4px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
  }

  select {
    font: inherit;
    padding: 6px 10px;
    border-radius: 4px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
  }

  button {
    font: inherit;
    padding: 6px 14px;
    border-radius: 4px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
    cursor: pointer;
  }

  button:disabled {
    cursor: default;
    opacity: 0.6;
  }

  .not-configured {
    background: var(--uui-color-surface, #fff);
    border: 1px solid var(--uui-color-warning, #f0ac00);
    border-left-width: 4px;
    border-radius: 6px;
    padding: 16px 20px;
    max-width: 720px;
  }

  .setup-warning {
    background: var(--uui-color-surface, #fff);
    border: 1px solid var(--uui-color-warning, #f0ac00);
    border-left-width: 4px;
    border-radius: 6px;
    padding: 4px 16px;
    margin: 0 0 16px;
    max-width: 720px;
  }

  .not-configured h2 {
    margin-top: 0;
  }

  .not-configured pre {
    background: var(--uui-color-background, #f3f3f5);
    padding: 12px;
    border-radius: 4px;
    font-size: 0.85rem;
    overflow-x: auto;
  }
`, lr = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" }
};
function zs(a) {
  const { icon: s, label: t } = lr[a];
  return r`<span class="status-badge ${a}" data-level=${a}><span class="status-icon" aria-hidden="true">${s}</span>${t}</span>`;
}
const qs = E`
  .status-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px 2px 4px;
    border-radius: 999px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    background: var(--uui-color-surface, #fff);
    color: var(--uui-color-text, #1a1a1a);
    font-size: 0.85rem;
    font-weight: 600;
    white-space: nowrap;
  }

  .status-icon {
    display: inline-grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    font-size: 0.7rem;
    font-weight: 700;
    color: #fff;
  }

  .healthy .status-icon {
    background: var(--uui-color-positive, #1d7b4d);
  }

  .watch .status-icon {
    background: var(--uui-color-warning, #b35f00);
  }

  .needsAttention .status-icon {
    background: var(--uui-color-danger, #b81c41);
  }

  .notEnoughData .status-icon {
    background: var(--uui-color-text-alt, #6f6f72);
  }

  .status-reasons {
    margin: 8px 0 0;
    padding-left: 20px;
    font-size: 0.9rem;
  }

  .status-reasons li {
    margin: 2px 0;
  }
`, _e = {
  overview: ["analytics", "attention", "visits"],
  visitors: ["audience"],
  behaviour: ["topPages", "events", "search"],
  acquisition: ["sources"],
  goals: ["goals"]
}, cr = Object.values(_e).flat(), be = "ci-tab";
var Pt, Mt, it, c, jt, Bt, V, xt, Ds, we, Hs, js, Bs, Vs, Gs, Is, Ws, Fs, P, Vt, rt, Ks, Ys, at, Zs, ot, Js, nt, Qs, lt, Xs, ct, ti, ht, ei, dt, si, G, Gt, ut, ii, ri, ai, oi, ni, xe, Se, ke, Ee, Ae, Le, li, It, ci, hi;
const Jt = class Jt extends _t {
  constructor() {
    super();
    v(this, c);
    v(this, Pt, () => {
      h(this, c, jt).call(this);
    });
    /** Lets report blocks fetch with the CMS's authentication. */
    v(this, Mt, (t, e) => this.apiGet(t, e));
    v(this, it, 0);
    /** The parts fetched for the current period and site. */
    v(this, V, /* @__PURE__ */ new Set());
    v(this, rt, 0);
    /** Guards against a slow response for an earlier period overwriting a newer one. */
    v(this, at, 0);
    v(this, ot, 0);
    v(this, nt, 0);
    v(this, lt, 0);
    v(this, ct, 0);
    v(this, ht, 0);
    v(this, dt, 0);
    v(this, G, 0);
    v(this, ut, 0);
    this._loadState = "loading", this._summary = null, this._errorMessage = "", this._period = Ps, this._range = As(), this._sites = [], this._site = "", this._topPagesState = "loading", this._topPages = [], this._topPagesError = "", this._live = null, this._visitsState = "loading", this._visits = null, this._visitsError = "", this._sourcesState = "loading", this._sources = null, this._goalsState = "loading", this._goals = null, this._goalsError = "", this._eventsState = "loading", this._events = null, this._eventsError = "", this._searchState = "loading", this._search = null, this._searchError = "", this._audienceState = "loading", this._audience = null, this._audienceError = "", this._sourcesError = "", this._liveLoading = !0, this._liveError = "", this._attentionState = "loading", this._attention = null, this._attentionError = "", this._catalog = null, this._catalogState = "loading", this._tab = hr();
  }
  connectedCallback() {
    super.connectedCallback(), this.checkSetup(), h(this, c, Gt).call(this), h(this, c, js).call(this), h(this, c, jt).call(this), h(this, c, xt).call(this), this.addEventListener("content-intelligence-settings-saved", d(this, Pt));
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this.removeEventListener("content-intelligence-settings-saved", d(this, Pt));
  }
  render() {
    return this._setupProblems.length ? r`<h1>Content Intelligence</h1>${Os(this._setupProblems)}` : r`
      <h1>Content Intelligence</h1>
      ${nr(this._setupWarnings)}
      ${h(this, c, Gs).call(this)}
      ${this._tab === "settings" && d(this, c, Bt) ? "" : Ts(this._period, this._range, (t) => h(this, c, Ws).call(this, t), (t) => h(this, c, Fs).call(this, t))}
      ${this._catalogState === "loading" ? h(this, c, It).call(this) : d(this, c, Bt) ? h(this, c, ci).call(this) : h(this, c, hi).call(this)}
    `;
  }
};
Pt = new WeakMap(), Mt = new WeakMap(), it = new WeakMap(), c = new WeakSet(), jt = async function() {
  const t = ++b(this, it)._;
  try {
    const e = await this.apiGetLatest("catalog", `/reports/catalog${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, it)) return;
    this._catalog = i, this._catalogState = "loaded";
  } catch {
    if (t !== d(this, it)) return;
    this._catalog = null, this._catalogState = "error";
  }
  h(this, c, xt).call(this);
}, Bt = function() {
  return !!this._catalog && this._catalog.sections.length > 0;
}, V = new WeakMap(), /**
 * Fetches the dashboard's own parts that the open tab shows (US-1313: Matomo is queried only for the
 * open tab), or all of them on the one-page layout. Each part once per period and site.
 */
xt = function() {
  if (this._period === "Custom" && Yt(this._range)) return;
  const t = this._catalogState === "loading" ? _e.overview : d(this, c, Bt) ? _e[this._tab] ?? [] : cr;
  for (const e of t)
    d(this, V).has(e) || (d(this, V).add(e), h(this, c, Ds).call(this, e));
}, Ds = function(t) {
  switch (t) {
    case "analytics":
      return h(this, c, si).call(this);
    case "attention":
      return h(this, c, Ks).call(this);
    case "visits":
      return h(this, c, Zs).call(this);
    case "audience":
      return h(this, c, ei).call(this);
    case "topPages":
      return h(this, c, ii).call(this);
    case "events":
      return h(this, c, Xs).call(this);
    case "search":
      return h(this, c, ti).call(this);
    case "sources":
      return h(this, c, Js).call(this);
    case "goals":
      return h(this, c, Qs).call(this);
  }
}, we = function(t) {
  t !== this._tab && (this._tab = t, dr(t), h(this, c, xt).call(this));
}, Hs = function(t, e) {
  const i = e.indexOf(this._tab), o = t.key === "ArrowRight" ? e[(i + 1) % e.length] : t.key === "ArrowLeft" ? e[(i - 1 + e.length) % e.length] : t.key === "Home" ? e[0] : t.key === "End" ? e[e.length - 1] : void 0;
  o && (t.preventDefault(), h(this, c, we).call(this, o), this.updateComplete.then(() => {
    var n;
    return (n = this.renderRoot.querySelector(`[data-tab="${o}"]`)) == null ? void 0 : n.focus();
  }));
}, js = async function() {
  try {
    const t = await this.apiGet("/sites");
    t.ok && (this._sites = await t.json());
  } catch {
  }
}, Bs = function(t) {
  this._site = t.target.value, h(this, c, Gt).call(this), d(this, V).clear(), this._catalogState = "loading", h(this, c, jt).call(this), h(this, c, Vt).call(this);
}, Vs = function() {
  return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
}, Gs = function() {
  return this._sites.length < 2 ? "" : r`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${h(this, c, Bs)}>
          ${this._sites.map((t) => r`<option value=${t.isDefault ? "" : t.key} ?selected=${(t.isDefault ? "" : t.key) === this._site}>${t.name}</option>`)}
        </select>
      </div>
    `;
}, Is = function() {
  h(this, c, Gt).call(this);
}, Ws = function(t) {
  this._period = t, h(this, c, Vt).call(this);
}, Fs = function(t) {
  this._range = t, h(this, c, Vt).call(this);
}, P = function() {
  return Ls(this._period, this._range) + d(this, c, Vs);
}, /**
 * Refetches what depends on the period for the open tab; other tabs fetch when opened. Nothing while
 * a custom range is invalid (the picker says why). Report blocks refetch themselves when the query changes.
 */
Vt = function() {
  this._period === "Custom" && Yt(this._range) || (this._loadState = "loading", this._topPagesState = "loading", d(this, V).clear(), h(this, c, xt).call(this));
}, rt = new WeakMap(), Ks = async function() {
  const t = ++b(this, rt)._;
  this._attentionState = "loading";
  try {
    const e = await this.apiGetLatest("attention", `/attention?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, rt)) return;
    this._attention = i, this._attentionState = "loaded";
  } catch (e) {
    if (t !== d(this, rt)) return;
    this._attentionError = e instanceof Error ? e.message : "Unknown error", this._attentionState = "error";
  }
}, Ys = function() {
  if (this._attentionState === "error") return r`<p class="error">Could not load pages that need attention: ${this._attentionError}</p>`;
  if (this._attention === null) return r`<p class="muted">Judging pages&hellip;</p>`;
  const { covered: t, pages: e } = this._attention, i = t === 1 ? "page" : "pages";
  return t === 0 ? r`<p class="muted attention-empty">No page traffic to judge in this period.</p>` : r`
      <p class="muted attention-note">
        ${e.length === 0 ? `None of the ${t.toLocaleString()} most visited ${i} in this period and the one before needs attention.` : `Based on the ${t.toLocaleString()} most visited ${i} in this period and the one before.`}
      </p>
      ${e.length === 0 ? "" : r`<ul class="attention" aria-busy=${this._attentionState === "loading"}>
            ${e.map(
    (o) => {
      var n;
      return r`
                <li data-level=${o.status.level}>
                  ${zs(o.status.level)}
                  <span class="page">${o.editUrl ? r`<a href=${o.editUrl}>${o.url}</a>` : o.url}</span>
                  <span class="muted reason">${((n = o.status.reasons[0]) == null ? void 0 : n.text) ?? ""}</span>
                </li>
              `;
    }
  )}
          </ul>`}
    `;
}, at = new WeakMap(), Zs = async function() {
  const t = ++b(this, at)._;
  this._visitsState = "loading";
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, at)) return;
    this._visits = i, this._visitsState = "loaded";
  } catch (e) {
    if (t !== d(this, at)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error", this._visitsState = "error";
  }
}, ot = new WeakMap(), Js = async function() {
  const t = ++b(this, ot)._;
  this._sourcesState = "loading";
  try {
    const e = await this.apiGetLatest("sources", `/sources?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ot)) return;
    this._sources = i, this._sourcesState = "loaded";
  } catch (e) {
    if (t !== d(this, ot)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error", this._sourcesState = "error";
  }
}, nt = new WeakMap(), Qs = async function() {
  const t = ++b(this, nt)._;
  this._goalsState = "loading";
  try {
    const e = await this.apiGetLatest("goals", `/goals?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, nt)) return;
    this._goals = i, this._goalsState = "loaded";
  } catch (e) {
    if (t !== d(this, nt)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error", this._goalsState = "error";
  }
}, lt = new WeakMap(), Xs = async function() {
  const t = ++b(this, lt)._;
  this._eventsState = "loading";
  try {
    const e = await this.apiGetLatest("events", `/events?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, lt)) return;
    this._events = i, this._eventsState = "loaded";
  } catch (e) {
    if (t !== d(this, lt)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error", this._eventsState = "error";
  }
}, ct = new WeakMap(), ti = async function() {
  const t = ++b(this, ct)._;
  this._searchState = "loading";
  try {
    const e = await this.apiGetLatest("site-search", `/site-search?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ct)) return;
    this._search = i, this._searchState = "loaded";
  } catch (e) {
    if (t !== d(this, ct)) return;
    this._searchError = e instanceof Error ? e.message : "Unknown error", this._searchState = "error";
  }
}, ht = new WeakMap(), ei = async function() {
  const t = ++b(this, ht)._;
  this._audienceState = "loading";
  try {
    const e = await this.apiGetLatest("audience", `/audience?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ht)) return;
    this._audience = i, this._audienceState = "loaded";
  } catch (e) {
    if (t !== d(this, ht)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error", this._audienceState = "error";
  }
}, dt = new WeakMap(), si = async function() {
  const t = ++b(this, dt)._;
  try {
    const e = await this.apiGetLatest("analytics", `/analytics?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, dt)) return;
    this._summary = i, this._loadState = "loaded";
  } catch (e) {
    if (t !== d(this, dt)) return;
    this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
  }
}, G = new WeakMap(), Gt = async function() {
  const t = ++b(this, G)._;
  this._liveLoading = !0, this._liveError = "";
  try {
    const e = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, G)) return;
    this._live = i;
  } catch (e) {
    if (t !== d(this, G)) return;
    this._liveError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, G) && (this._liveLoading = !1);
  }
}, ut = new WeakMap(), ii = async function() {
  const t = ++b(this, ut)._;
  try {
    const e = await this.apiGetLatest("top-pages", `/top-pages?${d(this, c, P)}&count=10`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ut)) return;
    this._topPages = i, this._topPagesState = "loaded";
  } catch (e) {
    if (t !== d(this, ut)) return;
    this._topPagesError = e instanceof Error ? e.message : "Unknown error", this._topPagesState = "error";
  }
}, ri = function() {
  var t;
  return r`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError ? r`<span class="error">Live count unavailable: ${this._liveError}</span>` : r`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "–"}</span>`}
          <span class="label">Visitors right now &middot; last ${((t = this._live) == null ? void 0 : t.lastMinutes) ?? 30} min</span>
        </div>
        <button @click=${h(this, c, Is)} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    `;
}, ai = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Unique visitors", value: t.uniqueVisitors, previous: e == null ? void 0 : e.uniqueVisitors, kind: "count", missing: gs },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on site", value: t.avgTimeOnSiteSeconds, previous: e == null ? void 0 : e.avgTimeOnSiteSeconds, kind: "duration" },
    { label: "Goals converted", value: t.goalsConverted, previous: e == null ? void 0 : e.goalsConverted, kind: "count" }
  ];
}, oi = function() {
  return this._loadState === "loading" ? r`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? r`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : r`
          ${this._summary.previous ? r`<p class="muted compare-note">${Ms(this._period, this._range)}</p>` : ""}
          ${Rs(h(this, c, ai).call(this, this._summary))}
        `;
}, ni = function() {
  return this._visitsState === "error" ? r`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits === null ? r`<p class="muted">Loading visits over time&hellip;</p>` : r`<content-intelligence-visits-chart .series=${this._visits}
          ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`;
}, xe = function() {
  return this._sourcesState === "error" ? r`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources === null ? r`<p class="muted">Loading traffic sources&hellip;</p>` : r`<content-intelligence-sources .sources=${this._sources}
          ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`;
}, Se = function() {
  return this._goalsState === "error" ? r`<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals === null ? r`<p class="muted">Loading goals&hellip;</p>` : r`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`;
}, ke = function() {
  return this._eventsState === "error" ? r`<p class="error">Could not load events: ${this._eventsError}</p>` : this._events === null ? r`<p class="muted">Loading events&hellip;</p>` : r`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`;
}, Ee = function() {
  return this._searchState === "error" ? r`<p class="error">Could not load site search: ${this._searchError}</p>` : this._search === null ? r`<p class="muted">Loading site search&hellip;</p>` : r`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`;
}, Ae = function() {
  return this._audienceState === "error" ? r`<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience === null ? r`<p class="muted">Loading devices and locations&hellip;</p>` : r`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`;
}, Le = function() {
  return this._topPagesState === "loading" ? r`<p class="muted">Loading top pages&hellip;</p>` : this._topPagesState === "error" ? r`<p class="error">Could not load top pages: ${this._topPagesError}</p>` : this._topPages.length === 0 ? r`<p class="muted">No page traffic for this period.</p>` : r`
          <table class="top-pages">
            <thead>
              <tr>
                <th>URL</th>
                <th class="numeric">Page views</th>
                <th class="numeric">Unique visitors</th>
                <th class="numeric">Bounce rate</th>
              </tr>
            </thead>
            <tbody>
              ${this._topPages.map(
    (t) => r`
                  <tr>
                    <td>${t.url}</td>
                    <td class="numeric">${t.pageViews.toLocaleString()}</td>
                    <td class="numeric">${t.uniqueVisitors === null ? Us(gs) : t.uniqueVisitors.toLocaleString()}</td>
                    <td class="numeric">${t.bounceRate.toFixed(1)}%</td>
                  </tr>
                `
  )}
            </tbody>
          </table>
        `;
}, /** The dashboard's own parts a section's tab shows above Matomo's reports (US-1313). */
li = function(t) {
  switch (t) {
    case "visitors":
      return r`<h2>Devices and locations</h2>${h(this, c, Ae).call(this)}`;
    case "behaviour":
      return r`<h2>Top pages</h2>${h(this, c, Le).call(this)}
          <h2>Events</h2>${h(this, c, ke).call(this)}
          <h2>Site search</h2>${h(this, c, Ee).call(this)}`;
    case "acquisition":
      return r`<h2>Traffic sources</h2>${h(this, c, xe).call(this)}`;
    case "goals":
      return r`<h2>Goals</h2>${h(this, c, Se).call(this)}`;
    default:
      return "";
  }
}, It = function() {
  return r`
      ${h(this, c, ri).call(this)}
      ${h(this, c, oi).call(this)}
      <h2>Needs attention</h2>
      ${h(this, c, Ys).call(this)}
      <h2>Visits over time</h2>
      ${h(this, c, ni).call(this)}
    `;
}, ci = function() {
  const t = this._catalog, e = [
    { id: "overview", name: "Overview" },
    ...t.sections.map((l) => ({ id: l.id, name: l.name })),
    ...t.canEditSettings ? [{ id: "settings", name: "Settings" }] : []
  ], i = e.map((l) => l.id), o = i.includes(this._tab) ? this._tab : "overview", n = t.sections.find((l) => l.id === o);
  return r`
      <div class="tabs" role="tablist" aria-label="Report sections">
        ${e.map((l) => r`<button role="tab" id="tab-${l.id}" data-tab=${l.id} class=${l.id === "settings" ? "settings-tab" : ""}
          aria-selected=${l.id === o} aria-controls="panel" tabindex=${l.id === o ? 0 : -1}
          @click=${() => h(this, c, we).call(this, l.id)} @keydown=${(u) => h(this, c, Hs).call(this, u, i)}>${l.name}</button>`)}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby="tab-${o}">
        ${o === "overview" ? h(this, c, It).call(this) : o === "settings" ? r`<content-intelligence-report-settings .site=${this._site} .load=${d(this, Mt)}></content-intelligence-report-settings>` : n ? r`<content-intelligence-report-section .section=${n} .query=${d(this, c, P)} .load=${d(this, Mt)}>
              ${h(this, c, li).call(this, o)}
            </content-intelligence-report-section>` : ""}
      </div>
    `;
}, /** The one-page layout, when the site has no report sections (or they couldn't be loaded). */
hi = function() {
  return r`
      ${h(this, c, It).call(this)}
      <h2>Traffic sources</h2>
      ${h(this, c, xe).call(this)}
      <h2>Goals</h2>
      ${h(this, c, Se).call(this)}
      <h2>Events</h2>
      ${h(this, c, ke).call(this)}
      <h2>Site search</h2>
      ${h(this, c, Ee).call(this)}
      <h2>Devices and locations</h2>
      ${h(this, c, Ae).call(this)}
      <h2>Top pages</h2>
      ${h(this, c, Le).call(this)}
    `;
}, Jt.properties = {
  ..._t.properties,
  _loadState: { state: !0 },
  _summary: { state: !0 },
  _errorMessage: { state: !0 },
  _period: { state: !0 },
  _range: { state: !0 },
  _sites: { state: !0 },
  _site: { state: !0 },
  _topPagesState: { state: !0 },
  _topPages: { state: !0 },
  _topPagesError: { state: !0 },
  _live: { state: !0 },
  _visitsState: { state: !0 },
  _visits: { state: !0 },
  _visitsError: { state: !0 },
  _sourcesState: { state: !0 },
  _goalsState: { state: !0 },
  _goals: { state: !0 },
  _goalsError: { state: !0 },
  _eventsState: { state: !0 },
  _events: { state: !0 },
  _eventsError: { state: !0 },
  _searchState: { state: !0 },
  _search: { state: !0 },
  _searchError: { state: !0 },
  _audienceState: { state: !0 },
  _audience: { state: !0 },
  _audienceError: { state: !0 },
  _sources: { state: !0 },
  _sourcesError: { state: !0 },
  _liveLoading: { state: !0 },
  _liveError: { state: !0 },
  _attentionState: { state: !0 },
  _attention: { state: !0 },
  _attentionError: { state: !0 },
  _catalog: { state: !0 },
  _catalogState: { state: !0 },
  _tab: { state: !0 }
}, Jt.styles = [
  zt,
  qs,
  E`
    h1 {
      margin: 0 0 16px;
    }

    h2 {
      margin: 32px 0 12px;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      max-width: 900px;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 8px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    td.numeric,
    th.numeric {
      text-align: right;
    }

    /* Live visitors (US-698): set apart from the period-aware cards - it ignores the period picker. */
    .live {
      display: inline-flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 20px;
      padding: 14px 20px;
      border: 1px solid var(--uui-color-border, #e0e0e0);
      border-left: 4px solid var(--uui-color-positive, #2bc37c);
      border-radius: 6px;
      background: var(--uui-color-surface, #fff);
    }

    .live .value {
      font-size: 1.6rem;
    }

    .live.is-loading .value {
      opacity: 0.4;
    }

    .live-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--uui-color-positive, #2bc37c);
      animation: live-pulse 1.6s ease-in-out infinite;
    }

    @keyframes live-pulse {
      50% {
        opacity: 0.3;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .live-dot {
        animation: none;
      }
    }

    .live-body {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    /* Needs attention (US-1215): one row per page, badge first, so the status reads before the URL. */
    .attention {
      list-style: none;
      margin: 0;
      padding: 0;
      max-width: 900px;
      background: var(--uui-color-surface, #fff);
      border: 1px solid var(--uui-color-border, #e0e0e0);
      border-radius: 6px;
    }

    .attention li {
      display: grid;
      grid-template-columns: 11rem 1fr;
      gap: 4px 16px;
      align-items: baseline;
      padding: 10px 14px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
    }

    .attention li:last-child {
      border-bottom: none;
    }

    .attention .page {
      word-break: break-all;
    }

    .attention .reason {
      grid-column: 2;
      font-size: 0.85rem;
    }

    .attention-note {
      font-size: 0.85rem;
      margin: 0 0 12px;
    }

    /* Tabs (US-1313): Overview first, then Matomo's sections, Settings last for administrators. */
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      margin: 8px 0 20px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
    }

    .tabs button {
      padding: 8px 14px;
      border: none;
      border-bottom: 3px solid transparent;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }

    .tabs button[aria-selected="true"] {
      border-bottom-color: var(--uui-color-interactive, #3544b1);
      font-weight: bold;
    }

    .tabs button:focus-visible {
      outline: 2px solid var(--uui-color-focus, #3879ff);
      outline-offset: -2px;
    }

    .tabs .settings-tab {
      margin-left: auto;
    }
  `
];
let ye = Jt;
function hr() {
  try {
    return new URL(window.location.href).searchParams.get(be) || "overview";
  } catch {
    return "overview";
  }
}
function dr(a) {
  try {
    const s = new URL(window.location.href);
    a === "overview" ? s.searchParams.delete(be) : s.searchParams.set(be, a), window.history.replaceState(window.history.state, "", s);
  } catch {
  }
}
const ur = ["Last7Days", "Last30Days", "ThisMonth"];
var pt, I, W, m, U, Pe, di, ui, pi, F, gi, fi, K, mi, vi, Y, $i, _i, R, Me, bi, yi, wi, Ue, xi, Si;
const Qt = class Qt extends _t {
  constructor() {
    super();
    v(this, m);
    /** Guards against a slow response for an earlier page or period overwriting a newer one. */
    v(this, pt, 0);
    v(this, I, 0);
    v(this, W, 0);
    v(this, F, 0);
    v(this, K, 0);
    v(this, Y, 0);
    v(this, R, 0);
    this.pageUrl = void 0, this.site = void 0, this.siteName = void 0, this._period = Ps, this._range = As(), this._loadState = "loading", this._page = null, this._errorMessage = "", this._visits = null, this._visitsLoading = !1, this._visitsError = "", this._sources = null, this._sourcesLoading = !1, this._sourcesError = "", this._goals = null, this._goalsLoading = !1, this._goalsError = "", this._events = null, this._eventsLoading = !1, this._eventsError = "", this._audience = null, this._audienceLoading = !1, this._audienceError = "", this._flowRequested = !1, this._flow = null, this._flowLoading = !1, this._flowError = "";
  }
  updated(t) {
    if (t.has("apiBase") && this.checkSetup(), t.has("pageUrl") || t.has("site") || t.has("_period") || t.has("_range") || t.has("apiBase")) {
      if (this._period === "Custom" && Yt(this._range)) return;
      h(this, m, di).call(this), h(this, m, ui).call(this), h(this, m, pi).call(this), h(this, m, gi).call(this), h(this, m, mi).call(this), h(this, m, $i).call(this), t.has("pageUrl") ? (b(this, R)._++, this._flowRequested = !1, this._flow = null, this._flowError = "", this._flowLoading = !1) : this._flowRequested && h(this, m, Me).call(this);
    }
  }
  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    return this._setupProblems.length ? Os(this._setupProblems) : h(this, m, Si).call(this);
  }
};
pt = new WeakMap(), I = new WeakMap(), W = new WeakMap(), m = new WeakSet(), U = function() {
  return Ls(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
}, Pe = function() {
  return this._period === "Custom" ? Ze(this._range) > 1 : ur.includes(this._period);
}, di = async function() {
  const t = ++b(this, pt)._;
  if (this.pageUrl) {
    this._loadState = "loading";
    try {
      const e = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, U)}`);
      if (!e.ok) throw new Error(`HTTP ${e.status}`);
      const i = await e.json();
      if (t !== d(this, pt)) return;
      this._page = i, this._loadState = "loaded";
    } catch (e) {
      if (t !== d(this, pt)) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
    }
  }
}, ui = async function() {
  const t = ++b(this, I)._;
  if (this._visitsError = "", !this.pageUrl || !d(this, m, Pe)) {
    this._visits = null;
    return;
  }
  this._visitsLoading = !0;
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, U)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, I)) return;
    this._visits = i;
  } catch (e) {
    if (t !== d(this, I)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, I) && (this._visitsLoading = !1);
  }
}, pi = async function() {
  const t = ++b(this, W)._;
  if (this._sourcesError = "", !this.pageUrl) {
    this._sources = null;
    return;
  }
  this._sourcesLoading = !0;
  try {
    const e = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, U)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, W)) return;
    this._sources = i;
  } catch (e) {
    if (t !== d(this, W)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, W) && (this._sourcesLoading = !1);
  }
}, F = new WeakMap(), gi = async function() {
  const t = ++b(this, F)._;
  if (this._goalsError = "", !this.pageUrl) {
    this._goals = null;
    return;
  }
  this._goalsLoading = !0;
  try {
    const e = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, U)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, F)) return;
    this._goals = i;
  } catch (e) {
    if (t !== d(this, F)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, F) && (this._goalsLoading = !1);
  }
}, fi = function() {
  const t = r`<h3>Goals</h3>`;
  return this._goalsError ? r`${t}<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals ? r`${t}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>` : r`${t}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
}, K = new WeakMap(), mi = async function() {
  const t = ++b(this, K)._;
  if (this._eventsError = "", !this.pageUrl) {
    this._events = null;
    return;
  }
  this._eventsLoading = !0;
  try {
    const e = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, U)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, K)) return;
    this._events = i;
  } catch (e) {
    if (t !== d(this, K)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, K) && (this._eventsLoading = !1);
  }
}, vi = function() {
  const t = r`<h3>Events</h3>`;
  return this._eventsError ? r`${t}<p class="error">Could not load events: ${this._eventsError}</p>` : this._events ? r`${t}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>` : r`${t}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, Y = new WeakMap(), $i = async function() {
  const t = ++b(this, Y)._;
  if (this._audienceError = "", !this.pageUrl) {
    this._audience = null;
    return;
  }
  this._audienceLoading = !0;
  try {
    const e = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, U)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, Y)) return;
    this._audience = i;
  } catch (e) {
    if (t !== d(this, Y)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, Y) && (this._audienceLoading = !1);
  }
}, _i = function() {
  const t = r`<h3>Devices and locations</h3>`;
  return this._audienceError ? r`${t}<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience ? r`${t}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>` : r`${t}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, R = new WeakMap(), Me = async function() {
  const t = ++b(this, R)._;
  if (this._flowRequested = !0, this._flowError = "", !!this.pageUrl) {
    this._flowLoading = !0;
    try {
      const e = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, U)}`);
      if (!e.ok) {
        const o = await e.json().catch(() => null);
        throw new Error((o == null ? void 0 : o.detail) ?? `HTTP ${e.status}`);
      }
      const i = await e.json();
      if (t !== d(this, R)) return;
      this._flow = i;
    } catch (e) {
      if (t !== d(this, R)) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      t === d(this, R) && (this._flowLoading = !1);
    }
  }
}, bi = function() {
  const t = r`<h3>Page flow</h3>`;
  return this._flowRequested ? this._flowError ? r`${t}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>` : this._flow ? r`${t}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>` : r`${t}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>` : r`${t}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => h(this, m, Me).call(this)}>Show page flow</button>`;
}, yi = function() {
  const t = r`<h3>Where visitors came from</h3>`;
  return this._sourcesError ? r`${t}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources ? r`${t}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>` : r`${t}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
}, wi = function() {
  return d(this, m, Pe) ? this._visitsError ? r`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits ? r`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>` : r`<p class="muted">Loading visits over time&hellip;</p>` : "";
}, /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
Ue = function(t) {
  return t ? r`
      <div class="page-status">
        ${zs(t.level)}
        <ul class="status-reasons">
          ${t.reasons.map((e) => r`<li data-code=${e.code}>${e.text}</li>`)}
        </ul>
      </div>
    ` : "";
}, xi = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on page", value: t.avgTimeOnPageSeconds, previous: e == null ? void 0 : e.avgTimeOnPageSeconds, kind: "duration" },
    { label: "Exit rate", value: t.exitRate, previous: e == null ? void 0 : e.exitRate, kind: "rate" }
  ];
}, Si = function() {
  return this.pageUrl === void 0 ? r`<p class="muted">Loading page&hellip;</p>` : this.pageUrl === "" ? r`<p class="muted no-url">Publish this page to see its analytics.</p>` : r`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? r`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${Ts(this._period, this._range, (t) => this._period = t, (t) => this._range = t)}
      ${this._loadState === "loading" ? r`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? r`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : this._page.hasData ? r`
            ${h(this, m, Ue).call(this, this._page.status)}
            ${this._page.previous ? r`<p class="muted compare-note">${Ms(this._period, this._range)}</p>` : ""}
            ${Rs(h(this, m, xi).call(this, this._page))}
            ${h(this, m, wi).call(this)}
            ${h(this, m, yi).call(this)}
            ${h(this, m, fi).call(this)}
            ${h(this, m, vi).call(this)}
            ${h(this, m, _i).call(this)}
            ${h(this, m, bi).call(this)}
          ` : r`${h(this, m, Ue).call(this, this._page.status)}<p class="muted no-data">No analytics for this page in this period.</p>`}
    `;
}, Qt.properties = {
  ..._t.properties,
  pageUrl: { type: String, attribute: "page-url" },
  site: { type: String },
  siteName: { type: String, attribute: "site-name" },
  _period: { state: !0 },
  _range: { state: !0 },
  _loadState: { state: !0 },
  _page: { state: !0 },
  _errorMessage: { state: !0 },
  _visits: { state: !0 },
  _visitsLoading: { state: !0 },
  _visitsError: { state: !0 },
  _sources: { state: !0 },
  _sourcesLoading: { state: !0 },
  _sourcesError: { state: !0 },
  _goals: { state: !0 },
  _goalsLoading: { state: !0 },
  _goalsError: { state: !0 },
  _events: { state: !0 },
  _eventsLoading: { state: !0 },
  _eventsError: { state: !0 },
  _audience: { state: !0 },
  _audienceLoading: { state: !0 },
  _audienceError: { state: !0 },
  _flowRequested: { state: !0 },
  _flow: { state: !0 },
  _flowLoading: { state: !0 },
  _flowError: { state: !0 }
}, Qt.styles = [
  zt,
  qs,
  E`
      h3 {
        margin: 24px 0 8px;
        font-size: 1rem;
      }

      .page-url {
        margin: 0 0 16px;
        word-break: break-all;
      }

      .site-name {
        margin: -12px 0 16px;
        font-size: 0.85rem;
      }

      .page-status {
        margin: 0 0 16px;
      }
    `
];
let Te = Qt;
const H = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" }
], Dt = 220, k = { top: 12, right: 56, bottom: 28, left: 48 }, pr = 14;
function gr(a) {
  const [s, t, e, i, o] = a.split(/[-T:]/).map(Number);
  return new Date(s, t - 1, e, i, o);
}
function wt(a, s) {
  const t = gr(a);
  return s === "hour" ? `${String(t.getHours()).padStart(2, "0")}:00` : t.toLocaleDateString(void 0, { day: "numeric", month: "short" });
}
function fr(a) {
  if (a <= 0) return { top: 4, step: 1 };
  const s = a / 4, t = 10 ** Math.floor(Math.log10(s)), e = [1, 2, 5, 10].map((i) => i * t).find((i) => i >= s);
  return { top: Math.ceil(a / e) * e, step: e };
}
function mr(a, s) {
  return s >= 1e4 && a > 0 ? `${Math.round(a / 1e3)}K` : a.toLocaleString();
}
var Ut, q, ki, Ei, Ai;
const Xt = class Xt extends S {
  constructor() {
    super();
    v(this, q);
    v(this, Ut, new ResizeObserver(([t]) => this._width = Math.round(t.contentRect.width)));
    this.series = null, this.loading = !1, this._width = 0, this._active = null;
  }
  connectedCallback() {
    super.connectedCallback(), d(this, Ut).observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), d(this, Ut).disconnect();
  }
  willUpdate(t) {
    t.has("series") && (this._active = null);
  }
  render() {
    const t = this.series;
    if (!t) return r``;
    const e = t.points;
    if (e.every((g) => g.visits === 0 && g.pageViews === 0))
      return r`<p class="muted no-visits">No visits in this period.</p>`;
    const i = Math.max(this._width, 280), o = i - k.left - k.right, n = Dt - k.top - k.bottom, { top: l, step: u } = fr(Math.max(...e.map((g) => Math.max(g.visits, g.pageViews)))), f = (g) => k.top + n - g / l * n, p = (g) => h(this, q, ki).call(this, g, e.length, o), $ = Array.from({ length: Math.round(l / u) + 1 }, (g, T) => T * u), _ = Math.max(1, Math.ceil(e.length / Math.max(2, Math.floor(o / 64)))), w = e.map((g, T) => ({ i: T, text: wt(g.start, t.interval) })).filter(({ i: g }) => g % _ === 0), L = e[e.length - 1], X = H.map((g) => ({ ...g, value: L[g.key], y: f(L[g.key]) })), qt = Math.abs(X[0].y - X[1].y) >= pr, A = this._active, Qe = t.interval === "hour" ? "hour" : "day", Xe = (g) => e.reduce((T, ue) => T + ue[g], 0).toLocaleString(), qi = `Visits and page views per ${Qe}, ${wt(e[0].start, t.interval)} to ${wt(L.start, t.interval)}: ${Xe("visits")} visits and ${Xe("pageViews")} page views in total. Use the arrow keys to read each ${Qe}.`, Di = A === null ? 0 : Math.min(Math.max(p(A) + 12, 0), i - 150);
    return r`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${H.map((g) => r`<span><span class="key" style="background:${g.color}"></span>${g.label}</span>`)}
        </div>
        <svg width=${i} height=${Dt} role="img" tabindex="0" aria-label=${qi}
          @pointermove=${(g) => h(this, q, Ei).call(this, g, e.length, o)}
          @pointerleave=${() => this._active = null}
          @keydown=${(g) => h(this, q, Ai).call(this, g, e.length)}
          @blur=${() => this._active = null}>
          ${$.map((g) => tt`
            <line class="grid" x1=${k.left} x2=${k.left + o} y1=${f(g)} y2=${f(g)}></line>
            <text class="axis-text" x=${k.left - 8} y=${f(g)} text-anchor="end" dominant-baseline="middle">${mr(g, l)}</text>
          `)}
          ${w.map(({ i: g, text: T }) => tt`
            <text class="axis-text x-label" x=${p(g)} y=${Dt - 8} text-anchor="middle">${T}</text>
          `)}
          ${[...H].reverse().map((g) => tt`
            <polyline class="line line-${g.key}" fill="none" stroke=${g.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${e.map((T, ue) => `${p(ue)},${f(T[g.key])}`).join(" ")}></polyline>
          `)}
          ${qt ? X.map((g) => tt`
            <text class="end-label" x=${p(e.length - 1) + 8} y=${g.y} dominant-baseline="middle">${g.value.toLocaleString()}</text>
          `) : ""}
          ${A === null ? "" : tt`
            <line class="crosshair" x1=${p(A)} x2=${p(A)} y1=${k.top} y2=${k.top + n}></line>
            ${H.map((g) => tt`<circle class="dot" cx=${p(A)} cy=${f(e[A][g.key])} r="4" fill=${g.color}></circle>`)}
          `}
          <rect x=${k.left - 8} y="0" width=${o + 16} height=${Dt} fill="transparent"></rect>
        </svg>
        ${A === null ? "" : r`
          <div class="tooltip" style="left:${Di}px; top:${k.top + 24}px" role="status">
            <div>${wt(e[A].start, t.interval)}</div>
            ${H.map((g) => r`
              <div><span class="key" style="background:${g.color}"></span><strong>${e[A][g.key].toLocaleString()}</strong> ${g.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${t.interval === "hour" ? "Hour" : "Day"}</th>${H.map((g) => r`<th>${g.label}</th>`)}</tr></thead>
          <tbody>
            ${e.map((g) => r`<tr><td>${wt(g.start, t.interval)}</td>${H.map((T) => r`<td>${g[T.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
};
Ut = new WeakMap(), q = new WeakSet(), ki = function(t, e, i) {
  return k.left + (e === 1 ? i / 2 : t / (e - 1) * i);
}, Ei = function(t, e, i) {
  const o = t.currentTarget.getBoundingClientRect().left, n = e === 1 ? 0 : (t.clientX - o - k.left) / i;
  this._active = Math.max(0, Math.min(e - 1, Math.round(n * (e - 1))));
}, Ai = function(t, e) {
  const i = { ArrowRight: 1, ArrowLeft: -1 };
  if (t.key === "Home") this._active = 0;
  else if (t.key === "End") this._active = e - 1;
  else if (t.key in i) this._active = Math.max(0, Math.min(e - 1, (this._active ?? -i[t.key]) + i[t.key]));
  else if (t.key === "Escape") this._active = null;
  else return;
  t.preventDefault();
}, Xt.properties = {
  series: { attribute: !1 },
  loading: { type: Boolean },
  _width: { state: !0 },
  _active: { state: !0 }
}, Xt.styles = E`
    :host {
      display: block;
      max-width: 900px;
    }

    .frame {
      position: relative;
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .legend {
      display: flex;
      gap: 16px;
      margin-bottom: 8px;
      font-size: 0.85rem;
      color: var(--uui-color-text, #1a1a1a);
    }

    .legend span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .key {
      width: 14px;
      height: 2px;
      border-radius: 1px;
    }

    svg {
      display: block;
      overflow: visible;
    }

    svg:focus-visible {
      outline: 2px solid var(--uui-color-focus, #3879ff);
      outline-offset: 2px;
    }

    .grid {
      stroke: var(--uui-color-border, #e0e0e0);
      stroke-width: 1;
    }

    .axis-text {
      font-size: 11px;
      fill: var(--uui-color-text-alt, #6f6f72);
      font-variant-numeric: tabular-nums;
    }

    .end-label {
      font-size: 11px;
      font-weight: 600;
      fill: var(--uui-color-text, #1a1a1a);
    }

    .crosshair {
      stroke: var(--uui-color-text-alt, #6f6f72);
      stroke-width: 1;
    }

    .dot {
      stroke: var(--uui-color-surface, #fff);
      stroke-width: 2;
    }

    .tooltip {
      position: absolute;
      top: 0;
      pointer-events: none;
      background: var(--uui-color-surface, #fff);
      border: 1px solid var(--uui-color-border, #e0e0e0);
      border-radius: 4px;
      padding: 6px 10px;
      font-size: 0.8rem;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgb(0 0 0 / 0.12);
      color: var(--uui-color-text-alt, #6f6f72);
    }

    .tooltip div {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .tooltip strong {
      color: var(--uui-color-text, #1a1a1a);
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    details {
      margin-top: 8px;
      font-size: 0.85rem;
    }

    summary {
      cursor: pointer;
      color: var(--uui-color-text-alt, #6f6f72);
    }

    table {
      border-collapse: collapse;
      margin-top: 8px;
    }

    th,
    td {
      padding: 4px 12px;
      text-align: right;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-variant-numeric: tabular-nums;
    }

    th:first-child,
    td:first-child {
      text-align: left;
    }
  `;
let Ce = Xt;
const Li = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other"
};
var gt, Wt;
const te = class te extends S {
  constructor() {
    super();
    v(this, gt);
    this.sources = null, this.loading = !1, this.entryPage = !1;
  }
  render() {
    const t = this.sources;
    if (!t) return r``;
    if (t.totalVisits === 0)
      return r`<p class="muted no-sources">${this.entryPage ? "No visits started on this page in this period." : "No visits in this period."}</p>`;
    const e = [...t.channels].sort((n, l) => l.visits - n.visits), i = Math.max(...e.map((n) => n.visits)), o = (n) => `${n.toLocaleString()} ${n === 1 ? "visit" : "visits"}`;
    return r`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">${this.entryPage ? `${o(t.totalVisits)} started on this page.` : `${o(t.totalVisits)} in total.`}</p>
        <ul class="channels" aria-label="Visits by channel">
          ${e.map(
      (n) => r`
              <li class="channel" data-channel=${n.channel}>
                <span class="name">${Li[n.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${n.visits === 0 ? "zero" : ""}" style="display:block; width:${n.visits / i * 100}%"></span>
                </span>
                <span class="figure"><strong>${n.share.toFixed(1)}%</strong> <span class="count">(${n.visits.toLocaleString()})</span></span>
              </li>
            `
    )}
        </ul>
        <div class="lists">
          ${h(this, gt, Wt).call(this, "Top websites", "websites", t.websites, "No visits from other websites in this period.")}
          ${h(this, gt, Wt).call(this, "Campaigns", "campaigns", t.campaigns, "No campaign visits in this period.")}
          ${t.aiAssistantsAvailable === !1 ? r`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>` : t.aiAssistants ? h(this, gt, Wt).call(this, "AI assistants", "ai-assistants", t.aiAssistants, "No visits from AI assistants in this period.") : ""}
        </div>
      </div>
    `;
  }
};
gt = new WeakSet(), Wt = function(t, e, i, o) {
  return r`
      <section class=${e}>
        <h4>${t}</h4>
        ${i.length === 0 ? r`<p class="muted empty">${o}</p>` : r`<ol>
              ${i.map((n) => r`<li><span class="name">${n.name}</span><span class="visits">${n.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
}, te.properties = {
  sources: { attribute: !1 },
  loading: { type: Boolean },
  entryPage: { type: Boolean, attribute: "entry-page" }
}, te.styles = E`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    .total {
      margin: 0 0 12px;
      font-size: 0.85rem;
    }

    .channels {
      list-style: none;
      margin: 0 0 20px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .channels li {
      display: grid;
      grid-template-columns: 8.5rem minmax(60px, 1fr) 7.5rem;
      align-items: center;
      gap: 12px;
      font-size: 0.9rem;
    }

    .track {
      height: 10px;
    }

    .bar {
      height: 100%;
      min-width: 2px;
      border-radius: 0 4px 4px 0;
      background: var(--ci-series-1, #2a78d6);
    }

    .bar.zero {
      min-width: 0;
    }

    .figure {
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }

    .figure .count {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    .lists {
      display: flex;
      flex-wrap: wrap;
      gap: 16px 48px;
    }

    .lists section {
      flex: 1 1 220px;
    }

    h4 {
      margin: 0 0 8px;
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    ol li {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    ol .name {
      overflow-wrap: anywhere;
    }

    ol .visits {
      font-variant-numeric: tabular-nums;
    }

    p.empty {
      margin: 0;
      font-size: 0.9rem;
    }
  `;
let Re = te;
const fs = "Set them up in Matomo under Goals → Manage goals to see their conversions here.", ms = (a) => a.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), ee = class ee extends S {
  constructor() {
    super(), this.goals = null, this.loading = !1, this.page = !1;
  }
  render() {
    var i;
    const s = this.goals;
    if (!s) return r``;
    if (!s.configured && s.goals.length === 0)
      return r`<p class="muted no-goals">No goals are set up in Matomo for this site. ${fs}</p>`;
    const t = s.goals.some((o) => o.revenue > 0), e = z({ value: s.conversions, previous: (i = s.previous) == null ? void 0 : i.conversions, kind: "count" });
    return r`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page ? r`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>` : ""}
        ${this.page && s.conversions === 0 ? r`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>` : r`
              <p class="summary">
                <strong>${s.conversions.toLocaleString()}</strong> ${s.conversions === 1 ? "conversion" : "conversions"}${e}
                <span class="muted">&middot; ${s.conversionRate.toFixed(2)}% conversion rate${s.revenue > 0 ? r` &middot; ${ms(s.revenue)} revenue` : ""}</span>
              </p>
              <table class="goals">
                <thead>
                  <tr>
                    <th>Goal</th>
                    <th class="numeric">Conversions</th>
                    <th class="numeric">Conversion rate</th>
                    ${t ? r`<th class="numeric">Revenue</th>` : ""}
                  </tr>
                </thead>
                <tbody>
                  ${s.goals.map(
      (o) => r`
                      <tr data-goal=${o.id}>
                        <td class="name">${o.name}</td>
                        <td class="numeric">${o.conversions.toLocaleString()}${z({ value: o.conversions, previous: o.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${o.conversionRate.toFixed(2)}%</td>
                        ${t ? r`<td class="numeric">${ms(o.revenue)}</td>` : ""}
                      </tr>
                    `
    )}
                </tbody>
              </table>
            `}
        ${s.configured ? "" : r`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${fs}</p>`}
      </div>
    `;
  }
};
ee.properties = {
  goals: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, ee.styles = E`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .summary strong {
      font-size: 1.1rem;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 8px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .no-goals-hint {
      margin-top: 12px;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .trend {
      font-size: 0.8rem;
      font-weight: 600;
      margin-left: 6px;
    }

    .trend.good {
      color: var(--uui-color-positive-standalone, #1d7b4d);
    }

    .trend.bad {
      color: var(--uui-color-danger-standalone, #b81c41);
    }

    .trend.flat {
      color: var(--uui-color-text-alt, #6f6f72);
    }
  `;
let Ne = ee;
const vr = "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.", se = class se extends S {
  constructor() {
    super(), this.events = null, this.loading = !1, this.page = !1;
  }
  render() {
    var o, n;
    const s = this.events;
    if (!s) return r``;
    const t = (l) => r`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${l}</div>`;
    if (s.total === 0)
      return t(
        this.page ? r`<p class="muted no-events">No events were sent from this page in this period.</p>` : r`<p class="muted no-events">No events were recorded in this period. ${vr}</p>`
      );
    const e = s.events.some((l) => l.value > 0), i = s.highlightCategories;
    return t(r`
      ${this.page ? r`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${s.total.toLocaleString()}</strong> ${s.total === 1 ? "event" : "events"}${z({ value: s.total, previous: (o = s.previous) == null ? void 0 : o.total, kind: "count" })}
        ${i.length > 0 ? r`<span class="highlighted-total"
              >&middot; <strong>${s.highlightedEvents.toLocaleString()}</strong> ${i.join(", ")}${z({
      value: s.highlightedEvents,
      previous: (n = s.previous) == null ? void 0 : n.highlightedEvents,
      kind: "count"
    })}</span
            >` : ""}
      </p>
      <table class="events">
        <thead>
          <tr>
            <th>Category</th>
            <th>Action</th>
            <th class="numeric">Events</th>
            <th class="numeric">Visits</th>
            ${e ? r`<th class="numeric">Value</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${s.events.map(
      (l) => r`
              <tr class=${l.highlighted ? "highlighted" : ""} data-event=${`${l.category}/${l.action}`}>
                <td class="category">${l.category}${l.highlighted ? r`<span class="tag">conversion-like</span>` : ""}</td>
                <td class="action">${l.action}</td>
                <td class="numeric">${l.events.toLocaleString()}${z({ value: l.events, previous: l.previousEvents, kind: "count" })}</td>
                <td class="numeric">${l.visits.toLocaleString()}</td>
                ${e ? r`<td class="numeric">${l.value.toLocaleString()}</td>` : ""}
              </tr>
            `
    )}
        </tbody>
      </table>
      ${s.names.length > 0 ? r`
            <h4>Top event names</h4>
            <table class="names">
              <thead>
                <tr>
                  <th>Name</th>
                  <th class="numeric">Events</th>
                </tr>
              </thead>
              <tbody>
                ${s.names.map((l) => r`<tr><td>${l.name}</td><td class="numeric">${l.events.toLocaleString()}</td></tr>`)}
              </tbody>
            </table>
          ` : ""}
    `);
  }
};
se.properties = {
  events: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, se.styles = E`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .summary strong {
      font-size: 1.1rem;
    }

    h4 {
      margin: 16px 0 8px;
      font-size: 0.9rem;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 8px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    tr.highlighted td {
      background: var(--uui-color-surface-alt, #f3f3f5);
    }

    .tag {
      display: inline-block;
      margin-left: 6px;
      padding: 0 6px;
      border-radius: 4px;
      border: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.75rem;
      color: var(--uui-color-text-alt, #6f6f72);
      white-space: nowrap;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .trend {
      font-size: 0.8rem;
      font-weight: 600;
      margin-left: 6px;
    }

    .trend.good {
      color: var(--uui-color-positive-standalone, #1d7b4d);
    }

    .trend.bad {
      color: var(--uui-color-danger-standalone, #b81c41);
    }

    .trend.flat {
      color: var(--uui-color-text-alt, #6f6f72);
    }
  `;
let Oe = se;
const $r = "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";
var Ct, qe;
const ie = class ie extends S {
  constructor() {
    super();
    v(this, Ct);
    this.search = null, this.loading = !1;
  }
  render() {
    var i, o;
    const t = this.search;
    if (!t) return r``;
    const e = (n) => r`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${n}</div>`;
    return t.enabled ? t.searches === 0 ? e(r`<p class="muted no-searches">No searches on the site in this period.</p>`) : e(r`
      <p class="summary">
        <strong>${t.searches.toLocaleString()}</strong> ${t.searches === 1 ? "search" : "searches"}${z({ value: t.searches, previous: (i = t.previous) == null ? void 0 : i.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${t.noResultSearches.toLocaleString()} found nothing${z({
      value: t.noResultSearches,
      previous: (o = t.previous) == null ? void 0 : o.noResultSearches,
      kind: "count",
      lowerIsBetter: !0
    })}</span
        >
      </p>
      <div class="lists">
        <section>
          <h4>Top keywords</h4>
          <p class="muted">What visitors searched for most.</p>
          ${h(this, Ct, qe).call(this, "keywords", t.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${t.noResultKeywords.length > 0 ? h(this, Ct, qe).call(this, "no-results", t.noResultKeywords) : r`<p class="muted none-without-results">Every search found something in this period.</p>`}
        </section>
        <section>
          <h4>Pages opened after a search</h4>
          <p class="muted">Where searching visitors went next.</p>
          ${t.pagesAfterSearch === null ? r`<p class="muted pages-unavailable">Matomo couldn't report the pages opened after a search for this period.</p>` : t.pagesAfterSearch.length === 0 ? r`<p class="muted">No pages were opened after a search in this period.</p>` : r`
                <table class="pages-after">
                  <thead>
                    <tr>
                      <th>Page title</th>
                      <th class="numeric">After a search</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${t.pagesAfterSearch.map(
      (n) => r`<tr><td class="title">${n.title}</td><td class="numeric">${n.visits.toLocaleString()}</td></tr>`
    )}
                  </tbody>
                </table>
              `}
        </section>
      </div>
    `) : e(r`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${$r}</p>`);
  }
};
Ct = new WeakSet(), qe = function(t, e) {
  return r`
      <table class=${t}>
        <thead>
          <tr>
            <th>Keyword</th>
            <th class="numeric">Searches</th>
            <th class="numeric" title="Searches after which the visitor left the site">Left the site</th>
          </tr>
        </thead>
        <tbody>
          ${e.map(
    (i) => r`<tr>
              <td class="keyword">${i.keyword}</td>
              <td class="numeric">${i.searches.toLocaleString()}</td>
              <td class="numeric">${Math.round(i.exitRate)}%</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, ie.properties = {
  search: { attribute: !1 },
  loading: { type: Boolean }
}, ie.styles = E`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .summary strong {
      font-size: 1.1rem;
    }

    .lists {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px 24px;
    }

    h4 {
      margin: 0 0 4px;
      font-size: 0.9rem;
    }

    h4 + p {
      font-size: 0.8rem;
      margin-bottom: 8px;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    th,
    td {
      text-align: left;
      padding: 6px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    th {
      font-size: 0.8rem;
      color: var(--uui-color-text-alt, #6f6f72);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    td.title {
      overflow-wrap: anywhere;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .trend {
      font-size: 0.8rem;
      font-weight: 600;
      margin-left: 6px;
    }

    .trend.good {
      color: var(--uui-color-positive-standalone, #1d7b4d);
    }

    .trend.bad {
      color: var(--uui-color-danger-standalone, #b81c41);
    }

    .trend.flat {
      color: var(--uui-color-text-alt, #6f6f72);
    }
  `;
let ze = ie;
var Rt, He;
const re = class re extends S {
  constructor() {
    super();
    v(this, Rt);
    this.flow = null, this.loading = !1;
  }
  render() {
    const t = this.flow;
    if (!t) return r``;
    if (!t.hasData) return r`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;
    const e = (l) => ({ kind: "Page", label: l.label === "Others" ? "Other pages" : l.label, count: l.count }), i = (l) => ({ kind: "Site search", label: l.label === "Others" ? "Other searches" : l.label, count: l.count }), o = [
      ...t.previousPages.map(e),
      ...t.entrySources.map((l) => ({ kind: "From outside", label: Li[l.channel] ?? l.channel, count: l.visits })),
      ...t.previousSiteSearches.map(i)
    ].sort((l, u) => u.count - l.count), n = [
      ...t.followingPages.map(e),
      ...t.followingSiteSearches.map(i),
      ...t.outlinks.map((l) => ({ kind: "Link", label: l.label === "Others" ? "Other links" : l.label, count: l.count })),
      ...t.downloads.map((l) => ({ kind: "Download", label: l.label === "Others" ? "Other downloads" : l.label, count: l.count })),
      ...t.exits > 0 ? [{ kind: "Left", label: "Left the site", count: t.exits }] : []
    ].sort((l, u) => u.count - l.count);
    return r`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="summary">
          <strong>${t.pageViews.toLocaleString()}</strong> ${t.pageViews === 1 ? "view" : "views"}:
          ${t.entries.toLocaleString()} started the visit here, ${t.exits.toLocaleString()} ended it here${t.loops > 0 ? r`, ${t.loops.toLocaleString()} ${t.loops === 1 ? "reload" : "reloads"}` : ""}.
        </p>
        <div class="columns">
          <section>
            <h4>Came from</h4>
            ${h(this, Rt, He).call(this, "came-from", o, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${h(this, Rt, He).call(this, "went-next", n, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
};
Rt = new WeakSet(), He = function(t, e, i) {
  return e.length === 0 ? r`<p class="muted">${i}</p>` : r`
      <table class=${t}>
        <tbody>
          ${e.map(
    (o) => r`<tr>
              <td class="kind">${o.kind}</td>
              <td class="label">${o.label}</td>
              <td class="numeric">${o.count.toLocaleString()}</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, re.properties = {
  flow: { attribute: !1 },
  loading: { type: Boolean }
}, re.styles = E`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .columns {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px 24px;
    }

    h4 {
      margin: 0 0 8px;
      font-size: 0.9rem;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      background: var(--uui-color-surface, #fff);
    }

    td {
      text-align: left;
      padding: 6px 12px;
      border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
      font-size: 0.9rem;
    }

    td.kind {
      color: var(--uui-color-text-alt, #6f6f72);
      font-size: 0.8rem;
      white-space: nowrap;
    }

    td.label {
      overflow-wrap: anywhere;
    }

    .numeric {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  `;
let De = re;
var N, st;
const ae = class ae extends S {
  constructor() {
    super();
    v(this, N);
    this.audience = null, this.loading = !1, this.page = !1;
  }
  render() {
    const t = this.audience;
    return t ? t.visits === 0 ? r`<p class="muted no-visits">${this.page ? "No visits viewed this page in this period." : "No visits in this period."}</p>` : r`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">
          Share of ${t.visits.toLocaleString()} ${t.visits === 1 ? "visit" : "visits"}${this.page ? " that viewed this page" : ""}.
        </p>
        <div class="groups">
          <div class="devices">
            ${h(this, N, st).call(this, "Device type", "device-types", t.deviceTypes)}
            ${h(this, N, st).call(this, "Browser", "browsers", t.browsers)}
            ${h(this, N, st).call(this, "Operating system", "operating-systems", t.operatingSystems)}
          </div>
          <div class="locations">
            ${h(this, N, st).call(this, "Country", "countries", t.countries.map((e) => ({ label: e.name, visits: e.visits, share: e.share })))}
            ${h(this, N, st).call(this, "Region", "regions", t.regions)}
          </div>
        </div>
      </div>
    ` : r``;
  }
};
N = new WeakSet(), st = function(t, e, i) {
  if (i.length === 0) return "";
  const o = Math.max(...i.map((n) => n.visits));
  return r`
      <section class=${e}>
        <h4>${t}</h4>
        <ul aria-label=${t}>
          ${i.map(
    (n) => r`
              <li title="${n.visits.toLocaleString()} ${n.visits === 1 ? "visit" : "visits"}">
                <span class="name">${n.label}</span>
                <span class="track" aria-hidden="true"><span class="bar" style="width:${n.visits / o * 100}%"></span></span>
                <span class="figure">${n.share.toFixed(1)}%</span>
              </li>
            `
  )}
        </ul>
      </section>
    `;
}, ae.properties = {
  audience: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, ae.styles = E`
    :host {
      display: block;
      max-width: 900px;
      color: var(--uui-color-text, #1a1a1a);
    }

    .frame {
      transition: opacity 0.15s;
    }

    .frame.loading {
      opacity: 0.5;
    }

    .muted {
      color: var(--uui-color-text-alt, #6f6f72);
    }

    p {
      margin: 0 0 12px;
      font-size: 0.9rem;
    }

    .groups {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px 32px;
    }

    h4 {
      margin: 0 0 8px;
      font-size: 0.9rem;
    }

    ul {
      list-style: none;
      margin: 0 0 16px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    li {
      display: grid;
      grid-template-columns: minmax(6rem, 10rem) minmax(40px, 1fr) 4rem;
      align-items: center;
      gap: 10px;
      font-size: 0.85rem;
    }

    .name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .track {
      height: 8px;
    }

    .bar {
      display: block;
      height: 100%;
      min-width: 2px;
      border-radius: 0 4px 4px 0;
      background: var(--ci-series-1, #2a78d6);
    }

    .figure {
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
  `;
let je = ae;
const _r = [
  { id: "visitors", name: "Visitors" },
  { id: "behaviour", name: "Behaviour" },
  { id: "acquisition", name: "Acquisition" },
  { id: "goals", name: "Goals" },
  { id: "ecommerce", name: "Ecommerce" },
  { id: "funnels", name: "Funnels" },
  { id: "forms", name: "Forms" },
  { id: "media", name: "Media" },
  { id: "ab-tests", name: "A/B Tests" },
  { id: "custom-reports", name: "Custom Reports" },
  { id: "crashes", name: "Crashes" },
  { id: "ai-assistants", name: "AI Assistants" }
];
function Zt(a, s, t) {
  if (s == null || Number.isNaN(s)) return "–";
  switch (a) {
    case "percent":
      return `${(s * 100).toLocaleString(void 0, { maximumFractionDigits: 1 })}%`;
    case "duration":
      return Ns(Math.round(s));
    case "money":
      try {
        return t ? s.toLocaleString(void 0, { style: "currency", currency: t, maximumFractionDigits: 0 }) : s.toLocaleString(void 0, { maximumFractionDigits: 2 });
      } catch {
        return s.toLocaleString(void 0, { maximumFractionDigits: 2 });
      }
    default:
      return s.toLocaleString(void 0, { maximumFractionDigits: s < 10 ? 1 : 0 });
  }
}
const br = 0.1;
function vs(a) {
  return a.length > 1 && a[1] === a[1].toLowerCase() ? a[0].toLowerCase() + a.slice(1) : a;
}
function yr(a) {
  var o;
  const s = a.report.metrics;
  if (s.length === 0) return null;
  if (a.report.single) {
    const n = s[0];
    if (a.totals[n.id] === 0 && !((o = a.previousTotals) != null && o[n.id])) return `No ${vs(n.name)} in this period.`;
    const u = [];
    return s.forEach((f, p) => {
      var qt;
      if (u.length >= 2) return;
      const $ = a.totals[f.id], _ = (qt = a.previousTotals) == null ? void 0 : qt[f.id];
      if ($ == null) return;
      const w = Zt(f.kind, $, a.currency);
      if (_ == null) {
        p === 0 && u.push(`${f.name}: ${w}.`);
        return;
      }
      if (f.kind === "percent") {
        const A = ($ - _) * 100;
        if (Math.abs(A) < 1) {
          p === 0 && u.push(`${f.name} held steady at ${w}.`);
          return;
        }
        u.push(`${f.name} ${A > 0 ? "rose" : "fell"} from ${Zt(f.kind, _)} to ${w}.`);
        return;
      }
      if (_ === 0) {
        p === 0 && u.push(`${f.name}: ${w}, from none in the previous period.`);
        return;
      }
      const L = ($ - _) / _;
      if (Math.abs(L) < br && p > 0) return;
      const X = Math.round(Math.abs(L) * 100);
      u.push(X === 0 ? `${f.name} held steady at ${w}.` : `${f.name} ${L > 0 ? "rose" : "fell"} ${X}% to ${w} compared with the previous period.`);
    }), u.length ? u.join(" ") : null;
  }
  const t = a.rows[0];
  if (!t) return null;
  const e = s[0], i = t.share !== null && t.share !== void 0 ? ` with ${Math.round(t.share * 100)}% of ${vs(e.name)}` : "";
  return `${t.label} leads${i}.`;
}
function wr(a) {
  return a.reports.find((s) => s.single) ?? a.reports[0];
}
const Ti = E`
  .report {
    margin: 0 0 28px;
    max-width: 900px;
  }

  .report h4 {
    margin: 0 0 2px;
    font-size: 1rem;
  }

  .report .about {
    margin: 0 0 8px;
    font-size: 0.9rem;
  }

  .report .original {
    font-size: 0.75rem;
  }

  .report table {
    border-collapse: collapse;
    width: 100%;
    background: var(--uui-color-surface, #fff);
  }

  .report th,
  .report td {
    text-align: left;
    padding: 6px 10px;
    border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
  }

  .report th {
    font-size: 0.75rem;
    color: var(--uui-color-text-alt, #6f6f72);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .report .numeric {
    text-align: right;
    white-space: nowrap;
  }

  .report .item {
    word-break: break-word;
  }

  .report .share {
    display: inline-block;
    height: 6px;
    margin-left: 8px;
    vertical-align: middle;
    border-radius: 3px;
    background: var(--uui-color-interactive, #3544b1);
    opacity: 0.5;
  }

  .report .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .report .tile {
    min-width: 9rem;
    padding: 10px 14px;
    border: 1px solid var(--uui-color-border, #e0e0e0);
    border-radius: 6px;
    background: var(--uui-color-surface, #fff);
  }

  .report .tile .value {
    display: block;
    font-size: 1.3rem;
  }

  .report .tile .change {
    font-size: 0.8rem;
  }

  .report button.more {
    margin-top: 6px;
  }
`;
var Z, ft, mt, M, St, Pi, Mi;
const oe = class oe extends S {
  constructor() {
    super();
    v(this, M);
    v(this, Z, !1);
    v(this, ft);
    v(this, mt, 0);
    this.query = "", this._data = null, this._state = "idle", this._error = "", this._expanded = !1;
  }
  connectedCallback() {
    if (super.connectedCallback(), typeof IntersectionObserver > "u") {
      bt(this, Z, !0), h(this, M, St).call(this);
      return;
    }
    bt(this, ft, new IntersectionObserver((t) => {
      t.some((e) => e.isIntersecting) && !d(this, Z) && (bt(this, Z, !0), h(this, M, St).call(this));
    }, { rootMargin: "200px" })), d(this, ft).observe(this);
  }
  disconnectedCallback() {
    var t;
    super.disconnectedCallback(), (t = d(this, ft)) == null || t.disconnect();
  }
  updated(t) {
    const e = t.has("report") && t.get("report") !== void 0;
    (t.has("query") && t.get("query") !== void 0 || e) && (this._expanded = !1, e && (this._data = null), d(this, Z) && h(this, M, St).call(this));
  }
  render() {
    if (!this.report) return "";
    const t = this.report;
    return r`<section class="report" aria-label=${t.name}>
      <h4>${t.name}</h4>
      <p class="about muted">
        ${t.description ?? ""}
        ${t.name !== t.originalName ? r` <span class="original">(In Matomo: ${t.originalName})</span>` : ""}
      </p>
      ${h(this, M, Mi).call(this)}
    </section>`;
  }
};
Z = new WeakMap(), ft = new WeakMap(), mt = new WeakMap(), M = new WeakSet(), St = async function() {
  if (!this.report || !this.load) return;
  const t = ++b(this, mt)._;
  this._state = "loading";
  const e = this._expanded ? 100 : 10, i = this.report.single ? "&compare=true" : "";
  try {
    const o = await this.load(`/reports/report?id=${encodeURIComponent(this.report.id)}&limit=${e}${i}&${this.query}`);
    if (!o.ok) throw new Error(o.status === 503 ? "Matomo didn't answer in time" : `HTTP ${o.status}`);
    const n = await o.json();
    if (t !== d(this, mt)) return;
    this._data = n, this._state = "loaded";
  } catch (o) {
    if (t !== d(this, mt)) return;
    this._error = o instanceof Error ? o.message : "Unknown error", this._state = "error";
  }
}, Pi = function() {
  this._expanded = !0, h(this, M, St).call(this);
}, Mi = function() {
  if (this._state === "error") return r`<p class="error">Could not load this report: ${this._error}</p>`;
  if (!this._data) return r`<p class="muted">Loading&hellip;</p>`;
  const t = this._data, e = t.report.metrics;
  return t.report.single ? e.some((o) => t.totals[o.id] !== null && t.totals[o.id] !== void 0) ? r`<div class="tiles" aria-busy=${this._state === "loading"}>
        ${e.map((o) => {
    var f;
    const n = t.totals[o.id], l = (f = t.previousTotals) == null ? void 0 : f[o.id];
    let u = "";
    if (n != null && l !== null && l !== void 0) {
      if (o.kind === "percent") {
        const p = Math.round((n - l) * 1e3) / 10;
        u = p === 0 ? "no change" : `${p > 0 ? "+" : ""}${p} pts`;
      } else if (l !== 0) {
        const p = Math.round((n - l) / l * 100);
        u = p === 0 ? "no change" : `${p > 0 ? "+" : ""}${p}%`;
      }
    }
    return r`<div class="tile" title=${o.description ?? ""}>
            <span class="label muted">${o.name}</span>
            <span class="value">${Zt(o.kind, n, t.currency)}</span>
            ${u ? r`<span class="change muted">${u} vs previous period</span>` : ""}
          </div>`;
  })}
      </div>` : r`<p class="muted">No data for this period.</p>` : t.rows.length === 0 ? r`<p class="muted">No data for this period.</p>` : r`
      <table aria-busy=${this._state === "loading"}>
        <thead>
          <tr>
            <th scope="col">${t.report.dimension ?? "Item"}</th>
            ${e.map((i, o) => r`<th scope="col" class="numeric" title=${i.description ?? ""}>${i.name}${o === 0 ? " (share)" : ""}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${t.rows.map(
    (i) => r`<tr>
              <td class="item">${i.editUrl ? r`<a href=${i.editUrl}>${i.label}</a>` : i.label}</td>
              ${e.map((o, n) => r`<td class="numeric">
                ${Zt(o.kind, i.values[o.id], t.currency)}${n === 0 && i.share !== null ? r` <span class="muted">(${Math.round(i.share * 100)}%)</span><span class="share" style="width:${Math.max(2, Math.round(i.share * 60))}px" aria-hidden="true"></span>` : ""}
              </td>`)}
            </tr>`
  )}
        </tbody>
      </table>
      ${t.hasMore && !this._expanded ? r`<button class="more" @click=${h(this, M, Pi)} ?disabled=${this._state === "loading"}>Show more</button>` : ""}
    `;
}, oe.properties = {
  report: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _data: { state: !0 },
  _state: { state: !0 },
  _error: { state: !0 },
  _expanded: { state: !0 }
}, oe.styles = [zt, Ti];
let Be = oe;
var Nt, ne, Ui;
const le = class le extends S {
  constructor() {
    super();
    v(this, ne);
    v(this, Nt, 0);
    this.query = "", this._summary = null;
  }
  updated(t) {
    (t.has("query") || t.has("section")) && h(this, ne, Ui).call(this);
  }
  render() {
    if (!this.section) return "";
    const t = /* @__PURE__ */ new Map();
    for (const e of this.section.reports) {
      const i = e.group ?? "";
      t.has(i) || t.set(i, []), t.get(i).push(e);
    }
    return r`
      ${this._summary ? r`<p class="summary" role="status">${this._summary}</p>` : ""}
      <slot></slot>
      ${[...t.entries()].map(
      ([e, i]) => r`
          ${e && !(i.length === 1 && i[0].name === e) ? r`<h3>${e}</h3>` : ""}
          ${i.map((o) => r`<content-intelligence-report-block .report=${o} .query=${this.query} .load=${this.load}></content-intelligence-report-block>`)}
        `
    )}
    `;
  }
};
Nt = new WeakMap(), ne = new WeakSet(), Ui = async function() {
  const t = this.section ? wr(this.section) : void 0;
  if (!t || !this.load) return;
  const e = ++b(this, Nt)._;
  this._summary = null;
  try {
    const i = await this.load(`/reports/report?id=${encodeURIComponent(t.id)}&limit=10&compare=true&${this.query}`);
    if (!i.ok) return;
    const o = await i.json();
    e === d(this, Nt) && (this._summary = yr(o));
  } catch {
  }
}, le.properties = {
  section: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _summary: { state: !0 }
}, le.styles = [
  zt,
  Ti,
  E`
      .summary {
        max-width: 900px;
        margin: 0 0 20px;
        padding: 12px 16px;
        border-left: 4px solid var(--uui-color-interactive, #3544b1);
        background: var(--uui-color-surface, #fff);
        font-size: 1.05rem;
      }

      h3 {
        margin: 28px 0 12px;
      }
    `
];
let Ve = le;
const $s = {
  default: "Default",
  config: "appsettings.json",
  siteConfig: "appsettings.json (this site)",
  settings: "Set here"
};
var y, Ft, Ci, Ri, Ni, Oi, Ie, We, zi;
const ce = class ce extends S {
  constructor() {
    super();
    v(this, y);
    this.site = "", this._settings = null, this._changes = {}, this._state = "loading", this._message = "";
  }
  updated(t) {
    (t.has("site") || t.has("load") && !this._settings) && h(this, y, Ci).call(this);
  }
  render() {
    if (this._state === "error") return r`<p class="error">Could not load the settings: ${this._message}</p>`;
    if (!this._settings) return r`<p class="muted">Loading settings&hellip;</p>`;
    const t = this._settings, e = new Set(t.sections.map((l) => l.id)), i = _r.filter((l) => !e.has(l.id)), o = Object.keys(this._changes).length > 0, n = this._state === "saving";
    return r`
      <p class="intro">
        Choose which sections and reports editors see for this site. The settings apply to everyone.
        ${t.canEdit ? "" : r`<strong>Only administrators can change them.</strong>`}
        Defaults come from the site's appsettings.json (<code>ContentIntelligence:Reports</code>) and the built-in choice;
        what you set here overrides them.
      </p>
      ${i.length ? r`<p class="muted missing">Not available in this site's Matomo: ${i.map((l) => l.name).join(", ")}. They appear when the Matomo plugin is active.</p>` : ""}
      <div class="actions">
        <button @click=${h(this, y, Ni)} ?disabled=${!t.canEdit || !o || n}>Save</button>
        <button @click=${h(this, y, Oi)} ?disabled=${!t.canEdit || n}>Reset to defaults</button>
        <span role="status" class="muted">${this._message}</span>
      </div>
      ${t.sections.map((l) => {
      const u = h(this, y, We).call(this, l.id, l.visible);
      let f;
      return r`<fieldset>
          <legend>${l.name}</legend>
          <label class="row section-row">
            <input type="checkbox" .checked=${u} ?disabled=${!t.canEdit || n}
              @change=${(p) => h(this, y, Ie).call(this, l.id, p.target.checked)} />
            <span class=${l.id in this._changes ? "changed" : ""}>Show the ${l.name} tab</span>
            <span class="source muted">${$s[l.source]}</span>
          </label>
          ${l.reports.map((p) => {
        const $ = p.group !== f ? r`<div class="group">${p.group ?? ""}</div>` : "";
        f = p.group;
        const _ = h(this, y, zi).call(this, p.hiddenReason);
        return r`${$}<label class="row">
              <input type="checkbox" .checked=${h(this, y, We).call(this, p.id, p.visible)} ?disabled=${!t.canEdit || n || !u}
                @change=${(w) => h(this, y, Ie).call(this, p.id, w.target.checked)} />
              <span class=${p.id in this._changes ? "changed" : ""} title=${`Id for configuration: ${p.id}`}>${p.name}${p.name !== p.originalName ? r` <span class="muted">(${p.originalName})</span>` : ""}</span>
              <span class="source muted">${$s[p.source]}</span>
              ${_ ? r`<span class="note muted">${_}</span>` : ""}
            </label>`;
      })}
        </fieldset>`;
    })}
    `;
  }
};
y = new WeakSet(), Ft = function() {
  return this.site ? `?site=${encodeURIComponent(this.site)}` : "";
}, Ci = async function() {
  if (this.load) {
    this._state = "loading", this._changes = {};
    try {
      const t = await this.load(`/reports/settings${d(this, y, Ft)}`);
      if (!t.ok) throw new Error(`HTTP ${t.status}`);
      this._settings = await t.json(), this._state = "loaded";
    } catch (t) {
      this._message = t instanceof Error ? t.message : "Unknown error", this._state = "error";
    }
  }
}, /** The overrides to save: every item already set here, plus the changes, minus changes back to the item's own default. */
Ri = function() {
  var e;
  const t = {};
  for (const i of ((e = this._settings) == null ? void 0 : e.sections) ?? []) {
    i.source === "settings" && (t[i.id] = i.visible);
    for (const o of i.reports) o.source === "settings" && (t[o.id] = o.visible);
  }
  return { ...t, ...this._changes };
}, Ni = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${d(this, y, Ft)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrides: h(this, y, Ri).call(this) })
    });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Saved. The tabs show the new settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Oi = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${d(this, y, Ft)}`, { method: "DELETE" });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Back to the defaults from appsettings.json and the built-in settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Ie = function(t, e) {
  this._changes = { ...this._changes, [t]: e }, this._message = "";
}, We = function(t, e) {
  return t in this._changes ? this._changes[t] : e;
}, zi = function(t) {
  return t === "technical" ? "Starts hidden: technical detail most editors don't need." : t === "summarised" ? "Starts hidden: the tab already shows a summary of it." : "";
}, ce.properties = {
  site: { type: String },
  load: { attribute: !1 },
  _settings: { state: !0 },
  _changes: { state: !0 },
  _state: { state: !0 },
  _message: { state: !0 }
}, ce.styles = [
  zt,
  E`
      .intro {
        max-width: 900px;
      }

      fieldset {
        max-width: 900px;
        margin: 0 0 20px;
        padding: 12px 16px;
        border: 1px solid var(--uui-color-border, #e0e0e0);
        border-radius: 6px;
        background: var(--uui-color-surface, #fff);
      }

      legend {
        font-weight: bold;
        padding: 0 6px;
      }

      .row {
        display: grid;
        grid-template-columns: 1.5rem 1fr auto;
        gap: 4px 10px;
        align-items: baseline;
        padding: 4px 0;
      }

      .row.section-row {
        border-bottom: 1px solid var(--uui-color-border, #e0e0e0);
        padding-bottom: 8px;
        margin-bottom: 6px;
      }

      .group {
        margin: 10px 0 2px;
        font-size: 0.8rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--uui-color-text-alt, #6f6f72);
      }

      .source {
        font-size: 0.75rem;
        white-space: nowrap;
      }

      .note {
        grid-column: 2 / 4;
        font-size: 0.8rem;
      }

      .actions {
        display: flex;
        gap: 12px;
        align-items: center;
        margin: 0 0 20px;
      }

      .changed {
        font-weight: bold;
      }
    `
];
let Ge = ce;
customElements.get("content-intelligence-visits-chart") || customElements.define("content-intelligence-visits-chart", Ce);
customElements.get("content-intelligence-sources") || customElements.define("content-intelligence-sources", Re);
customElements.get("content-intelligence-goals") || customElements.define("content-intelligence-goals", Ne);
customElements.get("content-intelligence-events") || customElements.define("content-intelligence-events", Oe);
customElements.get("content-intelligence-site-search") || customElements.define("content-intelligence-site-search", ze);
customElements.get("content-intelligence-page-flow") || customElements.define("content-intelligence-page-flow", De);
customElements.get("content-intelligence-audience") || customElements.define("content-intelligence-audience", je);
customElements.get("content-intelligence-report-block") || customElements.define("content-intelligence-report-block", Be);
customElements.get("content-intelligence-report-section") || customElements.define("content-intelligence-report-section", Ve);
customElements.get("content-intelligence-report-settings") || customElements.define("content-intelligence-report-settings", Ge);
customElements.get("content-intelligence-dashboard") || customElements.define("content-intelligence-dashboard", ye);
customElements.get("content-intelligence-page-insights") || customElements.define("content-intelligence-page-insights", Te);
