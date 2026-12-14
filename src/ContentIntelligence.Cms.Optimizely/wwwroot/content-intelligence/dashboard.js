var rs = (a) => {
  throw TypeError(a);
};
var me = (a, s, t) => s.has(a) || rs("Cannot " + t);
var d = (a, s, t) => (me(a, s, "read from private field"), t ? t.call(a) : s.get(a)), v = (a, s, t) => s.has(a) ? rs("Cannot add the same private member more than once") : s instanceof WeakSet ? s.add(a) : s.set(a, t), j = (a, s, t, e) => (me(a, s, "write to private field"), e ? e.call(a, t) : s.set(a, t), t), h = (a, s, t) => (me(a, s, "access private method"), t);
var b = (a, s, t, e) => ({
  set _(i) {
    j(a, s, i, t);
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
const Vt = globalThis, Je = Vt.ShadowRoot && (Vt.ShadyCSS === void 0 || Vt.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, Qe = Symbol(), as = /* @__PURE__ */ new WeakMap();
let Ss = class {
  constructor(s, t, e) {
    if (this._$cssResult$ = !0, e !== Qe) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = s, this.t = t;
  }
  get styleSheet() {
    let s = this.o;
    const t = this.t;
    if (Je && s === void 0) {
      const e = t !== void 0 && t.length === 1;
      e && (s = as.get(t)), s === void 0 && ((this.o = s = new CSSStyleSheet()).replaceSync(this.cssText), e && as.set(t, s));
    }
    return s;
  }
  toString() {
    return this.cssText;
  }
};
const Gi = (a) => new Ss(typeof a == "string" ? a : a + "", void 0, Qe), E = (a, ...s) => {
  const t = a.length === 1 ? a[0] : s.reduce((e, i, o) => e + ((n) => {
    if (n._$cssResult$ === !0) return n.cssText;
    if (typeof n == "number") return n;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + n + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + a[o + 1], a[0]);
  return new Ss(t, a, Qe);
}, Fi = (a, s) => {
  if (Je) a.adoptedStyleSheets = s.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of s) {
    const e = document.createElement("style"), i = Vt.litNonce;
    i !== void 0 && e.setAttribute("nonce", i), e.textContent = t.cssText, a.appendChild(e);
  }
}, os = Je ? (a) => a : (a) => a instanceof CSSStyleSheet ? ((s) => {
  let t = "";
  for (const e of s.cssRules) t += e.cssText;
  return Gi(t);
})(a) : a;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: Ii, defineProperty: Wi, getOwnPropertyDescriptor: Ki, getOwnPropertyNames: Yi, getOwnPropertySymbols: Zi, getPrototypeOf: Ji } = Object, q = globalThis, ns = q.trustedTypes, Qi = ns ? ns.emptyScript : "", ve = q.reactiveElementPolyfillSupport, At = (a, s) => a, ye = { toAttribute(a, s) {
  switch (s) {
    case Boolean:
      a = a ? Qi : null;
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
} }, ks = (a, s) => !Ii(a, s), ls = { attribute: !0, type: String, converter: ye, reflect: !1, useDefault: !1, hasChanged: ks };
Symbol.metadata ?? (Symbol.metadata = Symbol("metadata")), q.litPropertyMetadata ?? (q.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
let st = class extends HTMLElement {
  static addInitializer(s) {
    this._$Ei(), (this.l ?? (this.l = [])).push(s);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(s, t = ls) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(s) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(s, t), !t.noAccessor) {
      const e = Symbol(), i = this.getPropertyDescriptor(s, e, t);
      i !== void 0 && Wi(this.prototype, s, i);
    }
  }
  static getPropertyDescriptor(s, t, e) {
    const { get: i, set: o } = Ki(this.prototype, s) ?? { get() {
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
    return this.elementProperties.get(s) ?? ls;
  }
  static _$Ei() {
    if (this.hasOwnProperty(At("elementProperties"))) return;
    const s = Ji(this);
    s.finalize(), s.l !== void 0 && (this.l = [...s.l]), this.elementProperties = new Map(s.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(At("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(At("properties"))) {
      const t = this.properties, e = [...Yi(t), ...Zi(t)];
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
      for (const i of e) t.unshift(os(i));
    } else s !== void 0 && t.push(os(s));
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
    return Fi(s, this.constructor.elementStyles), s;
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
      const n = (((o = e.converter) == null ? void 0 : o.toAttribute) !== void 0 ? e.converter : ye).toAttribute(t, e.type);
      this._$Em = s, n == null ? this.removeAttribute(i) : this.setAttribute(i, n), this._$Em = null;
    }
  }
  _$AK(s, t) {
    var o, n;
    const e = this.constructor, i = e._$Eh.get(s);
    if (i !== void 0 && this._$Em !== i) {
      const l = e.getPropertyOptions(i), u = typeof l.converter == "function" ? { fromAttribute: l.converter } : ((o = l.converter) == null ? void 0 : o.fromAttribute) !== void 0 ? l.converter : ye;
      this._$Em = i;
      const f = u.fromAttribute(t, l.type);
      this[i] = f ?? ((n = this._$Ej) == null ? void 0 : n.get(i)) ?? f, this._$Em = null;
    }
  }
  requestUpdate(s, t, e, i = !1, o) {
    var n;
    if (s !== void 0) {
      const l = this.constructor;
      if (i === !1 && (o = this[s]), e ?? (e = l.getPropertyOptions(s)), !((e.hasChanged ?? ks)(o, t) || e.useDefault && e.reflect && o === ((n = this._$Ej) == null ? void 0 : n.get(s)) && !this.hasAttribute(l._$Eu(s, e)))) return;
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
st.elementStyles = [], st.shadowRootOptions = { mode: "open" }, st[At("elementProperties")] = /* @__PURE__ */ new Map(), st[At("finalized")] = /* @__PURE__ */ new Map(), ve == null || ve({ ReactiveElement: st }), (q.reactiveElementVersions ?? (q.reactiveElementVersions = [])).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Lt = globalThis, cs = (a) => a, Qt = Lt.trustedTypes, hs = Qt ? Qt.createPolicy("lit-html", { createHTML: (a) => a }) : void 0, Es = "$lit$", R = `lit$${Math.random().toFixed(9).slice(2)}$`, As = "?" + R, Xi = `<${As}>`, X = document, Tt = () => X.createComment(""), Pt = (a) => a === null || typeof a != "object" && typeof a != "function", Xe = Array.isArray, tr = (a) => Xe(a) || typeof (a == null ? void 0 : a[Symbol.iterator]) == "function", $e = `[ 	
\f\r]`, wt = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ds = /-->/g, us = />/g, B = RegExp(`>|${$e}(?:([^\\s"'>=/]+)(${$e}*=${$e}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), ps = /'/g, gs = /"/g, Ls = /^(?:script|style|textarea|title)$/i, Ts = (a) => (s, ...t) => ({ _$litType$: a, strings: s, values: t }), r = Ts(1), et = Ts(2), _t = Symbol.for("lit-noChange"), x = Symbol.for("lit-nothing"), fs = /* @__PURE__ */ new WeakMap(), G = X.createTreeWalker(X, 129);
function Ps(a, s) {
  if (!Xe(a) || !a.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return hs !== void 0 ? hs.createHTML(s) : s;
}
const er = (a, s) => {
  const t = a.length - 1, e = [];
  let i, o = s === 2 ? "<svg>" : s === 3 ? "<math>" : "", n = wt;
  for (let l = 0; l < t; l++) {
    const u = a[l];
    let f, p, $ = -1, _ = 0;
    for (; _ < u.length && (n.lastIndex = _, p = n.exec(u), p !== null); ) _ = n.lastIndex, n === wt ? p[1] === "!--" ? n = ds : p[1] !== void 0 ? n = us : p[2] !== void 0 ? (Ls.test(p[2]) && (i = RegExp("</" + p[2], "g")), n = B) : p[3] !== void 0 && (n = B) : n === B ? p[0] === ">" ? (n = i ?? wt, $ = -1) : p[1] === void 0 ? $ = -2 : ($ = n.lastIndex - p[2].length, f = p[1], n = p[3] === void 0 ? B : p[3] === '"' ? gs : ps) : n === gs || n === ps ? n = B : n === ds || n === us ? n = wt : (n = B, i = void 0);
    const w = n === B && a[l + 1].startsWith("/>") ? " " : "";
    o += n === wt ? u + Xi : $ >= 0 ? (e.push(f), u.slice(0, $) + Es + u.slice($) + R + w) : u + R + ($ === -2 ? l : w);
  }
  return [Ps(a, o + (a[t] || "<?>") + (s === 2 ? "</svg>" : s === 3 ? "</math>" : "")), e];
};
class Mt {
  constructor({ strings: s, _$litType$: t }, e) {
    let i;
    this.parts = [];
    let o = 0, n = 0;
    const l = s.length - 1, u = this.parts, [f, p] = er(s, t);
    if (this.el = Mt.createElement(f, e), G.currentNode = this.el.content, t === 2 || t === 3) {
      const $ = this.el.content.firstChild;
      $.replaceWith(...$.childNodes);
    }
    for (; (i = G.nextNode()) !== null && u.length < l; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const $ of i.getAttributeNames()) if ($.endsWith(Es)) {
          const _ = p[n++], w = i.getAttribute($).split(R), L = /([.?@])?(.*)/.exec(_);
          u.push({ type: 1, index: o, name: L[2], strings: w, ctor: L[1] === "." ? ir : L[1] === "?" ? rr : L[1] === "@" ? ar : pe }), i.removeAttribute($);
        } else $.startsWith(R) && (u.push({ type: 6, index: o }), i.removeAttribute($));
        if (Ls.test(i.tagName)) {
          const $ = i.textContent.split(R), _ = $.length - 1;
          if (_ > 0) {
            i.textContent = Qt ? Qt.emptyScript : "";
            for (let w = 0; w < _; w++) i.append($[w], Tt()), G.nextNode(), u.push({ type: 2, index: ++o });
            i.append($[_], Tt());
          }
        }
      } else if (i.nodeType === 8) if (i.data === As) u.push({ type: 2, index: o });
      else {
        let $ = -1;
        for (; ($ = i.data.indexOf(R, $ + 1)) !== -1; ) u.push({ type: 7, index: o }), $ += R.length - 1;
      }
      o++;
    }
  }
  static createElement(s, t) {
    const e = X.createElement("template");
    return e.innerHTML = s, e;
  }
}
function bt(a, s, t = a, e) {
  var n, l;
  if (s === _t) return s;
  let i = e !== void 0 ? (n = t._$Co) == null ? void 0 : n[e] : t._$Cl;
  const o = Pt(s) ? void 0 : s._$litDirective$;
  return (i == null ? void 0 : i.constructor) !== o && ((l = i == null ? void 0 : i._$AO) == null || l.call(i, !1), o === void 0 ? i = void 0 : (i = new o(a), i._$AT(a, t, e)), e !== void 0 ? (t._$Co ?? (t._$Co = []))[e] = i : t._$Cl = i), i !== void 0 && (s = bt(a, i._$AS(a, s.values), i, e)), s;
}
class sr {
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
    const { el: { content: t }, parts: e } = this._$AD, i = ((s == null ? void 0 : s.creationScope) ?? X).importNode(t, !0);
    G.currentNode = i;
    let o = G.nextNode(), n = 0, l = 0, u = e[0];
    for (; u !== void 0; ) {
      if (n === u.index) {
        let f;
        u.type === 2 ? f = new Dt(o, o.nextSibling, this, s) : u.type === 1 ? f = new u.ctor(o, u.name, u.strings, this, s) : u.type === 6 && (f = new or(o, this, s)), this._$AV.push(f), u = e[++l];
      }
      n !== (u == null ? void 0 : u.index) && (o = G.nextNode(), n++);
    }
    return G.currentNode = X, i;
  }
  p(s) {
    let t = 0;
    for (const e of this._$AV) e !== void 0 && (e.strings !== void 0 ? (e._$AI(s, e, t), t += e.strings.length - 2) : e._$AI(s[t])), t++;
  }
}
class Dt {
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
    s = bt(this, s, t), Pt(s) ? s === x || s == null || s === "" ? (this._$AH !== x && this._$AR(), this._$AH = x) : s !== this._$AH && s !== _t && this._(s) : s._$litType$ !== void 0 ? this.$(s) : s.nodeType !== void 0 ? this.T(s) : tr(s) ? this.k(s) : this._(s);
  }
  O(s) {
    return this._$AA.parentNode.insertBefore(s, this._$AB);
  }
  T(s) {
    this._$AH !== s && (this._$AR(), this._$AH = this.O(s));
  }
  _(s) {
    this._$AH !== x && Pt(this._$AH) ? this._$AA.nextSibling.data = s : this.T(X.createTextNode(s)), this._$AH = s;
  }
  $(s) {
    var o;
    const { values: t, _$litType$: e } = s, i = typeof e == "number" ? this._$AC(s) : (e.el === void 0 && (e.el = Mt.createElement(Ps(e.h, e.h[0]), this.options)), e);
    if (((o = this._$AH) == null ? void 0 : o._$AD) === i) this._$AH.p(t);
    else {
      const n = new sr(i, this), l = n.u(this.options);
      n.p(t), this.T(l), this._$AH = n;
    }
  }
  _$AC(s) {
    let t = fs.get(s.strings);
    return t === void 0 && fs.set(s.strings, t = new Mt(s)), t;
  }
  k(s) {
    Xe(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let e, i = 0;
    for (const o of s) i === t.length ? t.push(e = new Dt(this.O(Tt()), this.O(Tt()), this, this.options)) : e = t[i], e._$AI(o), i++;
    i < t.length && (this._$AR(e && e._$AB.nextSibling, i), t.length = i);
  }
  _$AR(s = this._$AA.nextSibling, t) {
    var e;
    for ((e = this._$AP) == null ? void 0 : e.call(this, !1, !0, t); s !== this._$AB; ) {
      const i = cs(s).nextSibling;
      cs(s).remove(), s = i;
    }
  }
  setConnected(s) {
    var t;
    this._$AM === void 0 && (this._$Cv = s, (t = this._$AP) == null || t.call(this, s));
  }
}
class pe {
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
    if (o === void 0) s = bt(this, s, t, 0), n = !Pt(s) || s !== this._$AH && s !== _t, n && (this._$AH = s);
    else {
      const l = s;
      let u, f;
      for (s = o[0], u = 0; u < o.length - 1; u++) f = bt(this, l[e + u], t, u), f === _t && (f = this._$AH[u]), n || (n = !Pt(f) || f !== this._$AH[u]), f === x ? s = x : s !== x && (s += (f ?? "") + o[u + 1]), this._$AH[u] = f;
    }
    n && !i && this.j(s);
  }
  j(s) {
    s === x ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, s ?? "");
  }
}
class ir extends pe {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(s) {
    this.element[this.name] = s === x ? void 0 : s;
  }
}
class rr extends pe {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(s) {
    this.element.toggleAttribute(this.name, !!s && s !== x);
  }
}
class ar extends pe {
  constructor(s, t, e, i, o) {
    super(s, t, e, i, o), this.type = 5;
  }
  _$AI(s, t = this) {
    if ((s = bt(this, s, t, 0) ?? x) === _t) return;
    const e = this._$AH, i = s === x && e !== x || s.capture !== e.capture || s.once !== e.once || s.passive !== e.passive, o = s !== x && (e === x || i);
    i && this.element.removeEventListener(this.name, this, e), o && this.element.addEventListener(this.name, this, s), this._$AH = s;
  }
  handleEvent(s) {
    var t;
    typeof this._$AH == "function" ? this._$AH.call(((t = this.options) == null ? void 0 : t.host) ?? this.element, s) : this._$AH.handleEvent(s);
  }
}
class or {
  constructor(s, t, e) {
    this.element = s, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = e;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(s) {
    bt(this, s);
  }
}
const _e = Lt.litHtmlPolyfillSupport;
_e == null || _e(Mt, Dt), (Lt.litHtmlVersions ?? (Lt.litHtmlVersions = [])).push("3.3.3");
const nr = (a, s, t) => {
  const e = (t == null ? void 0 : t.renderBefore) ?? s;
  let i = e._$litPart$;
  if (i === void 0) {
    const o = (t == null ? void 0 : t.renderBefore) ?? null;
    e._$litPart$ = i = new Dt(s.insertBefore(Tt(), o), o, void 0, t ?? {});
  }
  return i._$AI(a), i;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Q = globalThis;
class S extends st {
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
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(s), this._$Do = nr(t, this.renderRoot, this.renderOptions);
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
    return _t;
  }
}
var xs;
S._$litElement$ = !0, S.finalized = !0, (xs = Q.litElementHydrateSupport) == null || xs.call(Q, { LitElement: S });
const be = Q.litElementPolyfillSupport;
be == null || be({ LitElement: S });
(Q.litElementVersions ?? (Q.litElementVersions = [])).push("4.2.2");
const lr = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "ThisMonth", label: "This month" },
  { value: "Custom", label: "Custom range" }
], ms = 366;
function ge(a) {
  const s = (t) => String(t).padStart(2, "0");
  return `${a.getFullYear()}-${s(a.getMonth() + 1)}-${s(a.getDate())}`;
}
function vs(a, s) {
  const t = /* @__PURE__ */ new Date(`${a}T12:00:00`);
  return t.setDate(t.getDate() + s), ge(t);
}
function Ms(a = ge(/* @__PURE__ */ new Date())) {
  return { from: vs(a, -30), to: vs(a, -1) };
}
function ts(a) {
  return Math.round((Date.parse(`${a.to}T12:00:00Z`) - Date.parse(`${a.from}T12:00:00Z`)) / 864e5) + 1;
}
function Ut(a, s = ge(/* @__PURE__ */ new Date())) {
  return !a.from || !a.to ? "Choose a start and an end date." : a.from > a.to ? "The start date is after the end date." : a.to > s ? "The end date is in the future." : ts(a) > ms ? `A custom range covers at most ${ms} days.` : "";
}
function Us(a, s) {
  return a === "Custom" ? `from=${s.from}&to=${s.to}` : `period=${a}`;
}
function Cs(a, s, t, e) {
  const i = ge(/* @__PURE__ */ new Date()), o = a === "Custom" ? Ut(s, i) : "", n = hr(a);
  return r`
    <div class="toolbar">
      <select aria-label="Period" .value=${a} @change=${(l) => t(l.target.value)}>
        ${lr.map((l) => r`<option value=${l.value} ?selected=${l.value === a}>${l.label}</option>`)}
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
const Rs = "Last30Days", cr = "Matomo processes today's figures periodically, so they can lag behind the live count.";
function hr(a) {
  switch (a) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return cr;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    default:
      return "";
  }
}
function Ns(a, s) {
  switch (a) {
    case "Custom": {
      const t = s ? ts(s) : 0;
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
const $s = "Matomo doesn't calculate unique visitors for this period.";
function Os(a) {
  return r`<span class="na" title=${a}>n/a</span>`;
}
function zs(a, s) {
  return s === "rate" ? `${a.toFixed(1)}%` : s === "duration" ? Ds(a) : a.toLocaleString();
}
function D(a) {
  const { value: s, previous: t, kind: e } = a;
  if (s === null || t === void 0 || t === null) return "";
  const i = `Before: ${zs(t, e)}`;
  if (e !== "rate" && t === 0)
    return r`<span class="trend flat" title=${i}>\u2013</span>`;
  const o = e === "rate" ? s - t : (s - t) / t * 100, n = Math.abs(o) < 10 ? Math.round(Math.abs(o) * 10) / 10 : Math.round(Math.abs(o));
  if (n === 0) return r`<span class="trend flat" title=${i}>\u00b10${e === "rate" ? " pp" : "%"}</span>`;
  const l = o > 0, u = e === "rate" || a.lowerIsBetter ? !l : l, f = `${n}${e === "rate" ? " pp" : "%"}`;
  return r`<span class="trend ${u ? "good" : "bad"}" title=${i}
    aria-label="${l ? "up" : "down"} ${f}">${l ? "▲" : "▼"} ${f}</span>`;
}
function qs(a) {
  return r`
    <div class="stats">
      ${a.map(
    (s) => r`
          <div class="stat">
            <span class="value">${s.value === null ? Os(s.missing ?? "No figure for this period.") : zs(s.value, s.kind)}</span>
            <span class="label">${s.label}</span>
            ${D(s)}
          </div>
        `
  )}
    </div>
  `;
}
function Ds(a) {
  const s = Math.floor(a / 60), t = a % 60;
  return s > 0 ? `${s}m ${t}s` : `${t}s`;
}
var U, rt;
const es = class es extends S {
  constructor() {
    super();
    /** Requests still under way, by key; a settled request is removed. */
    v(this, U, /* @__PURE__ */ new Map());
    /** A disconnect cut requests off, so they are fetched again on reconnect (US-1357). */
    v(this, rt, !1);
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
   * A cancelled request never settles (US-1357): it was replaced, or the element was removed, so
   * its AbortError must not reach a section as "Could not load".
   */
  async apiGetLatest(t, e, i = {}) {
    var f;
    (f = d(this, U).get(t)) == null || f.abort();
    const o = new AbortController();
    d(this, U).set(t, o);
    const n = () => new Promise(() => {
    });
    let l;
    try {
      l = await this.apiGet(e, { ...i, signal: o.signal });
    } catch (p) {
      if (o.signal.aborted) return n();
      throw p;
    } finally {
      d(this, U).get(t) === o && d(this, U).delete(t);
    }
    const u = l.json.bind(l);
    return l.json = () => u().catch((p) => o.signal.aborted ? n() : Promise.reject(p)), l;
  }
  /**
   * Called on reconnect when the last disconnect cancelled requests (US-1357): their sections are
   * still waiting, so fetch them again. Nothing by default.
   */
  refetchAfterReconnect() {
  }
  connectedCallback() {
    super.connectedCallback(), d(this, rt) && (j(this, rt, !1), this.refetchAfterReconnect());
  }
  disconnectedCallback() {
    super.disconnectedCallback(), j(this, rt, d(this, U).size > 0);
    for (const t of d(this, U).values()) t.abort();
    d(this, U).clear();
  }
};
U = new WeakMap(), rt = new WeakMap(), es.properties = {
  apiBase: { type: String, attribute: "api-base" },
  _setupProblems: { state: !0 },
  _setupWarnings: { state: !0 }
};
let yt = es;
function Hs(a) {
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
function dr(a) {
  return a.length ? r`
    <section class="setup-warning" role="status">
      ${a.map((s) => r`<p>${s}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  ` : "";
}
const Ht = E`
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
`, ur = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" }
};
function js(a) {
  const { icon: s, label: t } = ur[a];
  return r`<span class="status-badge ${a}" data-level=${a}><span class="status-icon" aria-hidden="true">${s}</span>${t}</span>`;
}
const Bs = E`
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
`, we = {
  overview: ["analytics", "attention", "visits"],
  visitors: ["audience"],
  behaviour: ["topPages", "events", "search"],
  acquisition: ["sources"],
  goals: ["goals"]
}, pr = Object.values(we).flat(), xe = "ci-tab";
var Ct, Rt, at, c, Gt, Ft, ke, St, N, kt, Vs, Ee, Gs, Fs, Is, Ws, Ks, Ys, Zs, Js, P, It, ot, Qs, Xs, nt, ti, lt, ei, ct, si, ht, ii, dt, ri, ut, ai, pt, oi, F, Wt, gt, ni, li, ci, hi, di, Ae, Le, Te, Pe, Me, Ue, ui, Kt, pi, gi;
const te = class te extends yt {
  constructor() {
    super();
    v(this, c);
    v(this, Ct, () => {
      h(this, c, Gt).call(this);
    });
    /** Lets report blocks fetch with the CMS's authentication. */
    v(this, Rt, (t, e) => this.apiGet(t, e));
    v(this, at, 0);
    /** The parts fetched for the current period and site. */
    v(this, N, /* @__PURE__ */ new Set());
    v(this, ot, 0);
    /** Guards against a slow response for an earlier period overwriting a newer one. */
    v(this, nt, 0);
    v(this, lt, 0);
    v(this, ct, 0);
    v(this, ht, 0);
    v(this, dt, 0);
    v(this, ut, 0);
    v(this, pt, 0);
    v(this, F, 0);
    v(this, gt, 0);
    this._loadState = "loading", this._summary = null, this._errorMessage = "", this._period = Rs, this._range = Ms(), this._sites = [], this._site = "", this._topPagesState = "loading", this._topPages = [], this._topPagesError = "", this._live = null, this._visitsState = "loading", this._visits = null, this._visitsError = "", this._sourcesState = "loading", this._sources = null, this._goalsState = "loading", this._goals = null, this._goalsError = "", this._eventsState = "loading", this._events = null, this._eventsError = "", this._searchState = "loading", this._search = null, this._searchError = "", this._audienceState = "loading", this._audience = null, this._audienceError = "", this._sourcesError = "", this._liveLoading = !0, this._liveError = "", this._attentionState = "loading", this._attention = null, this._attentionError = "", this._catalog = null, this._catalogState = "loading", this._tab = gr();
  }
  connectedCallback() {
    super.connectedCallback(), this.checkSetup(), h(this, c, Wt).call(this), h(this, c, Fs).call(this), h(this, c, Gt).call(this), h(this, c, kt).call(this), this.addEventListener("content-intelligence-settings-saved", d(this, Ct));
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this.removeEventListener("content-intelligence-settings-saved", d(this, Ct));
  }
  /** Runs before connectedCallback's own fetches, which then fetch the active tab's parts again (US-1357). */
  refetchAfterReconnect() {
    d(this, N).clear();
  }
  render() {
    return this._setupProblems.length ? r`<h1>Content Intelligence</h1>${Hs(this._setupProblems)}` : r`
      <h1>Content Intelligence</h1>
      ${dr(this._setupWarnings)}
      ${h(this, c, Ks).call(this)}
      ${d(this, c, St) === "settings" ? "" : Cs(this._period, this._range, (t) => h(this, c, Zs).call(this, t), (t) => h(this, c, Js).call(this, t))}
      ${this._catalogState === "loading" ? h(this, c, Kt).call(this) : d(this, c, Ft) ? h(this, c, pi).call(this) : h(this, c, gi).call(this)}
    `;
  }
};
Ct = new WeakMap(), Rt = new WeakMap(), at = new WeakMap(), c = new WeakSet(), Gt = async function() {
  const t = ++b(this, at)._;
  try {
    const e = await this.apiGetLatest("catalog", `/reports/catalog${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, at)) return;
    this._catalog = i, this._catalogState = "loaded";
  } catch {
    if (t !== d(this, at)) return;
    this._catalog = null, this._catalogState = "error";
  }
  h(this, c, kt).call(this);
}, Ft = function() {
  return !!this._catalog && this._catalog.sections.length > 0;
}, ke = function() {
  const t = this._catalog;
  return t ? [
    { id: "overview", name: "Overview" },
    ...t.sections.map((e) => ({ id: e.id, name: e.name })),
    ...t.canEditSettings ? [{ id: "settings", name: "Settings" }] : []
  ] : [{ id: "overview", name: "Overview" }];
}, St = function() {
  return d(this, c, Ft) && d(this, c, ke).some((t) => t.id === this._tab) ? this._tab : "overview";
}, N = new WeakMap(), /**
 * Fetches the dashboard's own parts that the open tab shows (US-1313: Matomo is queried only for the
 * open tab), or all of them on the one-page layout. Each part once per period and site.
 */
kt = function() {
  if (this._period === "Custom" && Ut(this._range)) return;
  const t = this._catalogState === "loading" ? we.overview : d(this, c, Ft) ? we[d(this, c, St)] ?? [] : pr;
  for (const e of t)
    d(this, N).has(e) || (d(this, N).add(e), h(this, c, Vs).call(this, e));
}, Vs = function(t) {
  switch (t) {
    case "analytics":
      return h(this, c, oi).call(this);
    case "attention":
      return h(this, c, Qs).call(this);
    case "visits":
      return h(this, c, ti).call(this);
    case "audience":
      return h(this, c, ai).call(this);
    case "topPages":
      return h(this, c, ni).call(this);
    case "events":
      return h(this, c, ii).call(this);
    case "search":
      return h(this, c, ri).call(this);
    case "sources":
      return h(this, c, ei).call(this);
    case "goals":
      return h(this, c, si).call(this);
  }
}, Ee = function(t) {
  t !== this._tab && (this._tab = t, fr(t), h(this, c, kt).call(this));
}, Gs = function(t, e) {
  const i = e.indexOf(d(this, c, St)), o = t.key === "ArrowRight" ? e[(i + 1) % e.length] : t.key === "ArrowLeft" ? e[(i - 1 + e.length) % e.length] : t.key === "Home" ? e[0] : t.key === "End" ? e[e.length - 1] : void 0;
  o && (t.preventDefault(), h(this, c, Ee).call(this, o), this.updateComplete.then(() => {
    var n;
    return (n = this.renderRoot.querySelector(`[data-tab="${o}"]`)) == null ? void 0 : n.focus();
  }));
}, Fs = async function() {
  try {
    const t = await this.apiGet("/sites");
    t.ok && (this._sites = await t.json());
  } catch {
  }
}, Is = function(t) {
  this._site = t.target.value, h(this, c, Wt).call(this), d(this, N).clear(), this._catalogState = "loading", h(this, c, Gt).call(this), h(this, c, It).call(this);
}, Ws = function() {
  return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
}, Ks = function() {
  return this._sites.length < 2 ? "" : r`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${h(this, c, Is)}>
          ${this._sites.map((t) => r`<option value=${t.isDefault ? "" : t.key} ?selected=${(t.isDefault ? "" : t.key) === this._site}>${t.name}</option>`)}
        </select>
      </div>
    `;
}, Ys = function() {
  h(this, c, Wt).call(this);
}, Zs = function(t) {
  this._period = t, h(this, c, It).call(this);
}, Js = function(t) {
  this._range = t, h(this, c, It).call(this);
}, P = function() {
  return Us(this._period, this._range) + d(this, c, Ws);
}, /**
 * Refetches what depends on the period for the open tab; other tabs fetch when opened. Nothing while
 * a custom range is invalid (the picker says why). Report blocks refetch themselves when the query changes.
 */
It = function() {
  this._period === "Custom" && Ut(this._range) || (this._loadState = "loading", this._topPagesState = "loading", d(this, N).clear(), h(this, c, kt).call(this));
}, ot = new WeakMap(), Qs = async function() {
  const t = ++b(this, ot)._;
  this._attentionState = "loading";
  try {
    const e = await this.apiGetLatest("attention", `/attention?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ot)) return;
    this._attention = i, this._attentionState = "loaded";
  } catch (e) {
    if (t !== d(this, ot)) return;
    this._attentionError = e instanceof Error ? e.message : "Unknown error", this._attentionState = "error";
  }
}, Xs = function() {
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
                  ${js(o.status.level)}
                  <span class="page">${o.editUrl ? r`<a href=${o.editUrl}>${o.url}</a>` : o.url}</span>
                  <span class="muted reason">${((n = o.status.reasons[0]) == null ? void 0 : n.text) ?? ""}</span>
                </li>
              `;
    }
  )}
          </ul>`}
    `;
}, nt = new WeakMap(), ti = async function() {
  const t = ++b(this, nt)._;
  this._visitsState = "loading";
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, nt)) return;
    this._visits = i, this._visitsState = "loaded";
  } catch (e) {
    if (t !== d(this, nt)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error", this._visitsState = "error";
  }
}, lt = new WeakMap(), ei = async function() {
  const t = ++b(this, lt)._;
  this._sourcesState = "loading";
  try {
    const e = await this.apiGetLatest("sources", `/sources?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, lt)) return;
    this._sources = i, this._sourcesState = "loaded";
  } catch (e) {
    if (t !== d(this, lt)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error", this._sourcesState = "error";
  }
}, ct = new WeakMap(), si = async function() {
  const t = ++b(this, ct)._;
  this._goalsState = "loading";
  try {
    const e = await this.apiGetLatest("goals", `/goals?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ct)) return;
    this._goals = i, this._goalsState = "loaded";
  } catch (e) {
    if (t !== d(this, ct)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error", this._goalsState = "error";
  }
}, ht = new WeakMap(), ii = async function() {
  const t = ++b(this, ht)._;
  this._eventsState = "loading";
  try {
    const e = await this.apiGetLatest("events", `/events?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ht)) return;
    this._events = i, this._eventsState = "loaded";
  } catch (e) {
    if (t !== d(this, ht)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error", this._eventsState = "error";
  }
}, dt = new WeakMap(), ri = async function() {
  const t = ++b(this, dt)._;
  this._searchState = "loading";
  try {
    const e = await this.apiGetLatest("site-search", `/site-search?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, dt)) return;
    this._search = i, this._searchState = "loaded";
  } catch (e) {
    if (t !== d(this, dt)) return;
    this._searchError = e instanceof Error ? e.message : "Unknown error", this._searchState = "error";
  }
}, ut = new WeakMap(), ai = async function() {
  const t = ++b(this, ut)._;
  this._audienceState = "loading";
  try {
    const e = await this.apiGetLatest("audience", `/audience?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, ut)) return;
    this._audience = i, this._audienceState = "loaded";
  } catch (e) {
    if (t !== d(this, ut)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error", this._audienceState = "error";
  }
}, pt = new WeakMap(), oi = async function() {
  const t = ++b(this, pt)._;
  try {
    const e = await this.apiGetLatest("analytics", `/analytics?${d(this, c, P)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, pt)) return;
    this._summary = i, this._loadState = "loaded";
  } catch (e) {
    if (t !== d(this, pt)) return;
    this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
  }
}, F = new WeakMap(), Wt = async function() {
  const t = ++b(this, F)._;
  this._liveLoading = !0, this._liveError = "";
  try {
    const e = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, F)) return;
    this._live = i;
  } catch (e) {
    if (t !== d(this, F)) return;
    this._liveError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, F) && (this._liveLoading = !1);
  }
}, gt = new WeakMap(), ni = async function() {
  const t = ++b(this, gt)._;
  try {
    const e = await this.apiGetLatest("top-pages", `/top-pages?${d(this, c, P)}&count=10`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, gt)) return;
    this._topPages = i, this._topPagesState = "loaded";
  } catch (e) {
    if (t !== d(this, gt)) return;
    this._topPagesError = e instanceof Error ? e.message : "Unknown error", this._topPagesState = "error";
  }
}, li = function() {
  var t;
  return r`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError ? r`<span class="error">Live count unavailable: ${this._liveError}</span>` : r`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "–"}</span>`}
          <span class="label">Visitors right now &middot; last ${((t = this._live) == null ? void 0 : t.lastMinutes) ?? 30} min</span>
        </div>
        <button @click=${h(this, c, Ys)} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    `;
}, ci = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Unique visitors", value: t.uniqueVisitors, previous: e == null ? void 0 : e.uniqueVisitors, kind: "count", missing: $s },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on site", value: t.avgTimeOnSiteSeconds, previous: e == null ? void 0 : e.avgTimeOnSiteSeconds, kind: "duration" },
    { label: "Goals converted", value: t.goalsConverted, previous: e == null ? void 0 : e.goalsConverted, kind: "count" }
  ];
}, hi = function() {
  return this._loadState === "loading" ? r`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? r`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : r`
          ${this._summary.previous ? r`<p class="muted compare-note">${Ns(this._period, this._range)}</p>` : ""}
          ${qs(h(this, c, ci).call(this, this._summary))}
        `;
}, di = function() {
  return this._visitsState === "error" ? r`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits === null ? r`<p class="muted">Loading visits over time&hellip;</p>` : r`<content-intelligence-visits-chart .series=${this._visits}
          ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`;
}, Ae = function() {
  return this._sourcesState === "error" ? r`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources === null ? r`<p class="muted">Loading traffic sources&hellip;</p>` : r`<content-intelligence-sources .sources=${this._sources}
          ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`;
}, Le = function() {
  return this._goalsState === "error" ? r`<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals === null ? r`<p class="muted">Loading goals&hellip;</p>` : r`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`;
}, Te = function() {
  return this._eventsState === "error" ? r`<p class="error">Could not load events: ${this._eventsError}</p>` : this._events === null ? r`<p class="muted">Loading events&hellip;</p>` : r`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`;
}, Pe = function() {
  return this._searchState === "error" ? r`<p class="error">Could not load site search: ${this._searchError}</p>` : this._search === null ? r`<p class="muted">Loading site search&hellip;</p>` : r`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`;
}, Me = function() {
  return this._audienceState === "error" ? r`<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience === null ? r`<p class="muted">Loading devices and locations&hellip;</p>` : r`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`;
}, Ue = function() {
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
                    <td class="numeric">${t.uniqueVisitors === null ? Os($s) : t.uniqueVisitors.toLocaleString()}</td>
                    <td class="numeric">${t.bounceRate.toFixed(1)}%</td>
                  </tr>
                `
  )}
            </tbody>
          </table>
        `;
}, /** The dashboard's own parts a section's tab shows above Matomo's reports (US-1313). */
ui = function(t) {
  switch (t) {
    case "visitors":
      return r`<h2>Devices and locations</h2>${h(this, c, Me).call(this)}`;
    case "behaviour":
      return r`<h2>Top pages</h2>${h(this, c, Ue).call(this)}
          <h2>Events</h2>${h(this, c, Te).call(this)}
          <h2>Site search</h2>${h(this, c, Pe).call(this)}`;
    case "acquisition":
      return r`<h2>Traffic sources</h2>${h(this, c, Ae).call(this)}`;
    case "goals":
      return r`<h2>Goals</h2>${h(this, c, Le).call(this)}`;
    default:
      return "";
  }
}, Kt = function() {
  return r`
      ${h(this, c, li).call(this)}
      ${h(this, c, hi).call(this)}
      <h2>Needs attention</h2>
      ${h(this, c, Xs).call(this)}
      <h2>Visits over time</h2>
      ${h(this, c, di).call(this)}
    `;
}, pi = function() {
  const t = d(this, c, ke), e = t.map((n) => n.id), i = d(this, c, St), o = this._catalog.sections.find((n) => n.id === i);
  return r`
      <div class="tabs" role="tablist" aria-label="Report sections">
        ${t.map((n) => r`<button role="tab" id="tab-${n.id}" data-tab=${n.id} class=${n.id === "settings" ? "settings-tab" : ""}
          aria-selected=${n.id === i} aria-controls="panel" tabindex=${n.id === i ? 0 : -1}
          @click=${() => h(this, c, Ee).call(this, n.id)} @keydown=${(l) => h(this, c, Gs).call(this, l, e)}>${n.name}</button>`)}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby="tab-${i}">
        ${i === "overview" ? h(this, c, Kt).call(this) : i === "settings" ? r`<content-intelligence-report-settings .site=${this._site} .load=${d(this, Rt)}></content-intelligence-report-settings>` : o ? r`<content-intelligence-report-section .section=${o} .query=${d(this, c, P)} .load=${d(this, Rt)}>
              ${h(this, c, ui).call(this, i)}
            </content-intelligence-report-section>` : ""}
      </div>
    `;
}, /** The one-page layout, when the site has no report sections (or they couldn't be loaded). */
gi = function() {
  return r`
      ${h(this, c, Kt).call(this)}
      <h2>Traffic sources</h2>
      ${h(this, c, Ae).call(this)}
      <h2>Goals</h2>
      ${h(this, c, Le).call(this)}
      <h2>Events</h2>
      ${h(this, c, Te).call(this)}
      <h2>Site search</h2>
      ${h(this, c, Pe).call(this)}
      <h2>Devices and locations</h2>
      ${h(this, c, Me).call(this)}
      <h2>Top pages</h2>
      ${h(this, c, Ue).call(this)}
    `;
}, te.properties = {
  ...yt.properties,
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
}, te.styles = [
  Ht,
  Bs,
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
let Se = te;
function gr() {
  try {
    return new URL(window.location.href).searchParams.get(xe) || "overview";
  } catch {
    return "overview";
  }
}
function fr(a) {
  try {
    const s = new URL(window.location.href);
    a === "overview" ? s.searchParams.delete(xe) : s.searchParams.set(xe, a), window.history.replaceState(window.history.state, "", s);
  } catch {
  }
}
const mr = ["Last7Days", "Last30Days", "ThisMonth"];
var ft, I, W, m, Re, C, Ne, fi, mi, vi, K, $i, _i, Y, bi, yi, Z, wi, xi, O, Yt, Si, ki, Ei, Oe, Ai, Li;
const ee = class ee extends yt {
  constructor() {
    super();
    v(this, m);
    /** Guards against a slow response for an earlier page or period overwriting a newer one. */
    v(this, ft, 0);
    v(this, I, 0);
    v(this, W, 0);
    v(this, K, 0);
    v(this, Y, 0);
    v(this, Z, 0);
    v(this, O, 0);
    this.pageUrl = void 0, this.site = void 0, this.siteName = void 0, this._period = Rs, this._range = Ms(), this._loadState = "loading", this._page = null, this._errorMessage = "", this._visits = null, this._visitsLoading = !1, this._visitsError = "", this._sources = null, this._sourcesLoading = !1, this._sourcesError = "", this._goals = null, this._goalsLoading = !1, this._goalsError = "", this._events = null, this._eventsLoading = !1, this._eventsError = "", this._audience = null, this._audienceLoading = !1, this._audienceError = "", this._flowRequested = !1, this._flow = null, this._flowLoading = !1, this._flowError = "";
  }
  updated(t) {
    if (t.has("apiBase") && this.checkSetup(), t.has("pageUrl") || t.has("site") || t.has("_period") || t.has("_range") || t.has("apiBase")) {
      if (this._period === "Custom" && Ut(this._range)) return;
      h(this, m, Re).call(this), t.has("pageUrl") ? (b(this, O)._++, this._flowRequested = !1, this._flow = null, this._flowError = "", this._flowLoading = !1) : this._flowRequested && h(this, m, Yt).call(this);
    }
  }
  /** The figures (and the page flow, if asked for) again after a disconnect cancelled them (US-1357). */
  refetchAfterReconnect() {
    this._period === "Custom" && Ut(this._range) || (h(this, m, Re).call(this), this._flowRequested && h(this, m, Yt).call(this));
  }
  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    return this._setupProblems.length ? Hs(this._setupProblems) : h(this, m, Li).call(this);
  }
};
ft = new WeakMap(), I = new WeakMap(), W = new WeakMap(), m = new WeakSet(), Re = function() {
  h(this, m, fi).call(this), h(this, m, mi).call(this), h(this, m, vi).call(this), h(this, m, $i).call(this), h(this, m, bi).call(this), h(this, m, wi).call(this);
}, C = function() {
  return Us(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
}, Ne = function() {
  return this._period === "Custom" ? ts(this._range) > 1 : mr.includes(this._period);
}, fi = async function() {
  const t = ++b(this, ft)._;
  if (this.pageUrl) {
    this._loadState = "loading";
    try {
      const e = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, C)}`);
      if (!e.ok) throw new Error(`HTTP ${e.status}`);
      const i = await e.json();
      if (t !== d(this, ft)) return;
      this._page = i, this._loadState = "loaded";
    } catch (e) {
      if (t !== d(this, ft)) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
    }
  }
}, mi = async function() {
  const t = ++b(this, I)._;
  if (this._visitsError = "", !this.pageUrl || !d(this, m, Ne)) {
    this._visits = null;
    return;
  }
  this._visitsLoading = !0;
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, C)}`);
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
}, vi = async function() {
  const t = ++b(this, W)._;
  if (this._sourcesError = "", !this.pageUrl) {
    this._sources = null;
    return;
  }
  this._sourcesLoading = !0;
  try {
    const e = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, C)}`);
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
}, K = new WeakMap(), $i = async function() {
  const t = ++b(this, K)._;
  if (this._goalsError = "", !this.pageUrl) {
    this._goals = null;
    return;
  }
  this._goalsLoading = !0;
  try {
    const e = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, C)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, K)) return;
    this._goals = i;
  } catch (e) {
    if (t !== d(this, K)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, K) && (this._goalsLoading = !1);
  }
}, _i = function() {
  const t = r`<h3>Goals</h3>`;
  return this._goalsError ? r`${t}<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals ? r`${t}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>` : r`${t}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
}, Y = new WeakMap(), bi = async function() {
  const t = ++b(this, Y)._;
  if (this._eventsError = "", !this.pageUrl) {
    this._events = null;
    return;
  }
  this._eventsLoading = !0;
  try {
    const e = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, C)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, Y)) return;
    this._events = i;
  } catch (e) {
    if (t !== d(this, Y)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, Y) && (this._eventsLoading = !1);
  }
}, yi = function() {
  const t = r`<h3>Events</h3>`;
  return this._eventsError ? r`${t}<p class="error">Could not load events: ${this._eventsError}</p>` : this._events ? r`${t}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>` : r`${t}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, Z = new WeakMap(), wi = async function() {
  const t = ++b(this, Z)._;
  if (this._audienceError = "", !this.pageUrl) {
    this._audience = null;
    return;
  }
  this._audienceLoading = !0;
  try {
    const e = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, C)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== d(this, Z)) return;
    this._audience = i;
  } catch (e) {
    if (t !== d(this, Z)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === d(this, Z) && (this._audienceLoading = !1);
  }
}, xi = function() {
  const t = r`<h3>Devices and locations</h3>`;
  return this._audienceError ? r`${t}<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience ? r`${t}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>` : r`${t}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, O = new WeakMap(), Yt = async function() {
  const t = ++b(this, O)._;
  if (this._flowRequested = !0, this._flowError = "", !!this.pageUrl) {
    this._flowLoading = !0;
    try {
      const e = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${d(this, m, C)}`);
      if (!e.ok) {
        const o = await e.json().catch(() => null);
        throw new Error((o == null ? void 0 : o.detail) ?? `HTTP ${e.status}`);
      }
      const i = await e.json();
      if (t !== d(this, O)) return;
      this._flow = i;
    } catch (e) {
      if (t !== d(this, O)) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      t === d(this, O) && (this._flowLoading = !1);
    }
  }
}, Si = function() {
  const t = r`<h3>Page flow</h3>`;
  return this._flowRequested ? this._flowError ? r`${t}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>` : this._flow ? r`${t}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>` : r`${t}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>` : r`${t}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => h(this, m, Yt).call(this)}>Show page flow</button>`;
}, ki = function() {
  const t = r`<h3>Where visitors came from</h3>`;
  return this._sourcesError ? r`${t}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources ? r`${t}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>` : r`${t}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
}, Ei = function() {
  return d(this, m, Ne) ? this._visitsError ? r`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits ? r`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>` : r`<p class="muted">Loading visits over time&hellip;</p>` : "";
}, /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
Oe = function(t) {
  return t ? r`
      <div class="page-status">
        ${js(t.level)}
        <ul class="status-reasons">
          ${t.reasons.map((e) => r`<li data-code=${e.code}>${e.text}</li>`)}
        </ul>
      </div>
    ` : "";
}, Ai = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on page", value: t.avgTimeOnPageSeconds, previous: e == null ? void 0 : e.avgTimeOnPageSeconds, kind: "duration" },
    { label: "Exit rate", value: t.exitRate, previous: e == null ? void 0 : e.exitRate, kind: "rate" }
  ];
}, Li = function() {
  return this.pageUrl === void 0 ? r`<p class="muted">Loading page&hellip;</p>` : this.pageUrl === "" ? r`<p class="muted no-url">Publish this page to see its analytics.</p>` : r`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? r`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${Cs(this._period, this._range, (t) => this._period = t, (t) => this._range = t)}
      ${this._loadState === "loading" ? r`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? r`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : this._page.hasData ? r`
            ${h(this, m, Oe).call(this, this._page.status)}
            ${this._page.previous ? r`<p class="muted compare-note">${Ns(this._period, this._range)}</p>` : ""}
            ${qs(h(this, m, Ai).call(this, this._page))}
            ${h(this, m, Ei).call(this)}
            ${h(this, m, ki).call(this)}
            ${h(this, m, _i).call(this)}
            ${h(this, m, yi).call(this)}
            ${h(this, m, xi).call(this)}
            ${h(this, m, Si).call(this)}
          ` : r`${h(this, m, Oe).call(this, this._page.status)}<p class="muted no-data">No analytics for this page in this period.</p>`}
    `;
}, ee.properties = {
  ...yt.properties,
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
}, ee.styles = [
  Ht,
  Bs,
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
let Ce = ee;
const V = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" }
], Bt = 220, k = { top: 12, right: 56, bottom: 28, left: 48 }, vr = 14;
function $r(a) {
  const [s, t, e, i, o] = a.split(/[-T:]/).map(Number);
  return new Date(s, t - 1, e, i, o);
}
function xt(a, s) {
  const t = $r(a);
  return s === "hour" ? `${String(t.getHours()).padStart(2, "0")}:00` : t.toLocaleDateString(void 0, { day: "numeric", month: "short" });
}
function _r(a) {
  if (a <= 0) return { top: 4, step: 1 };
  const s = a / 4, t = 10 ** Math.floor(Math.log10(s)), e = Math.max(1, [1, 2, 5, 10].map((i) => i * t).find((i) => i >= s));
  return { top: Math.ceil(a / e) * e, step: e };
}
function br(a, s) {
  return s >= 1e4 && a > 0 ? `${Math.round(a / 1e3)}K` : a.toLocaleString();
}
var Nt, H, Ti, Pi, Mi;
const se = class se extends S {
  constructor() {
    super();
    v(this, H);
    v(this, Nt, new ResizeObserver(([t]) => this._width = Math.round(t.contentRect.width)));
    this.series = null, this.loading = !1, this._width = 0, this._active = null;
  }
  connectedCallback() {
    super.connectedCallback(), d(this, Nt).observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), d(this, Nt).disconnect();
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
    const i = Math.max(this._width, 280), o = i - k.left - k.right, n = Bt - k.top - k.bottom, { top: l, step: u } = _r(Math.max(...e.map((g) => Math.max(g.visits, g.pageViews)))), f = (g) => k.top + n - g / l * n, p = (g) => h(this, H, Ti).call(this, g, e.length, o), $ = Array.from({ length: Math.round(l / u) + 1 }, (g, T) => T * u), _ = Math.max(1, Math.ceil(e.length / Math.max(2, Math.floor(o / 64)))), w = e.map((g, T) => ({ i: T, text: xt(g.start, t.interval) })).filter(({ i: g }) => g % _ === 0), L = e[e.length - 1], tt = V.map((g) => ({ ...g, value: L[g.key], y: f(L[g.key]) })), jt = Math.abs(tt[0].y - tt[1].y) >= vr, A = this._active, ss = t.interval === "hour" ? "hour" : "day", is = (g) => e.reduce((T, fe) => T + fe[g], 0).toLocaleString(), Bi = `Visits and page views per ${ss}, ${xt(e[0].start, t.interval)} to ${xt(L.start, t.interval)}: ${is("visits")} visits and ${is("pageViews")} page views in total. Use the arrow keys to read each ${ss}.`, Vi = A === null ? 0 : Math.min(Math.max(p(A) + 12, 0), i - 150);
    return r`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${V.map((g) => r`<span><span class="key" style="background:${g.color}"></span>${g.label}</span>`)}
        </div>
        <svg width=${i} height=${Bt} role="img" tabindex="0" aria-label=${Bi}
          @pointermove=${(g) => h(this, H, Pi).call(this, g, e.length, o)}
          @pointerleave=${() => this._active = null}
          @keydown=${(g) => h(this, H, Mi).call(this, g, e.length)}
          @blur=${() => this._active = null}>
          ${$.map((g) => et`
            <line class="grid" x1=${k.left} x2=${k.left + o} y1=${f(g)} y2=${f(g)}></line>
            <text class="axis-text" x=${k.left - 8} y=${f(g)} text-anchor="end" dominant-baseline="middle">${br(g, l)}</text>
          `)}
          ${w.map(({ i: g, text: T }) => et`
            <text class="axis-text x-label" x=${p(g)} y=${Bt - 8} text-anchor="middle">${T}</text>
          `)}
          ${[...V].reverse().map((g) => et`
            <polyline class="line line-${g.key}" fill="none" stroke=${g.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${e.map((T, fe) => `${p(fe)},${f(T[g.key])}`).join(" ")}></polyline>
          `)}
          ${jt ? tt.map((g) => et`
            <text class="end-label" x=${p(e.length - 1) + 8} y=${g.y} dominant-baseline="middle">${g.value.toLocaleString()}</text>
          `) : ""}
          ${A === null ? "" : et`
            <line class="crosshair" x1=${p(A)} x2=${p(A)} y1=${k.top} y2=${k.top + n}></line>
            ${V.map((g) => et`<circle class="dot" cx=${p(A)} cy=${f(e[A][g.key])} r="4" fill=${g.color}></circle>`)}
          `}
          <rect x=${k.left - 8} y="0" width=${o + 16} height=${Bt} fill="transparent"></rect>
        </svg>
        ${A === null ? "" : r`
          <div class="tooltip" style="left:${Vi}px; top:${k.top + 24}px" role="status">
            <div>${xt(e[A].start, t.interval)}</div>
            ${V.map((g) => r`
              <div><span class="key" style="background:${g.color}"></span><strong>${e[A][g.key].toLocaleString()}</strong> ${g.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${t.interval === "hour" ? "Hour" : "Day"}</th>${V.map((g) => r`<th>${g.label}</th>`)}</tr></thead>
          <tbody>
            ${e.map((g) => r`<tr><td>${xt(g.start, t.interval)}</td>${V.map((T) => r`<td>${g[T.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
};
Nt = new WeakMap(), H = new WeakSet(), Ti = function(t, e, i) {
  return k.left + (e === 1 ? i / 2 : t / (e - 1) * i);
}, Pi = function(t, e, i) {
  const o = t.currentTarget.getBoundingClientRect().left, n = e === 1 ? 0 : (t.clientX - o - k.left) / i;
  this._active = Math.max(0, Math.min(e - 1, Math.round(n * (e - 1))));
}, Mi = function(t, e) {
  const i = { ArrowRight: 1, ArrowLeft: -1 };
  if (t.key === "Home") this._active = 0;
  else if (t.key === "End") this._active = e - 1;
  else if (t.key in i) this._active = Math.max(0, Math.min(e - 1, (this._active ?? -i[t.key]) + i[t.key]));
  else if (t.key === "Escape") this._active = null;
  else return;
  t.preventDefault();
}, se.properties = {
  series: { attribute: !1 },
  loading: { type: Boolean },
  _width: { state: !0 },
  _active: { state: !0 }
}, se.styles = E`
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
let ze = se;
const Ui = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other"
};
var mt, Zt;
const ie = class ie extends S {
  constructor() {
    super();
    v(this, mt);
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
                <span class="name">${Ui[n.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${n.visits === 0 ? "zero" : ""}" style="display:block; width:${n.visits / i * 100}%"></span>
                </span>
                <span class="figure"><strong>${n.share.toFixed(1)}%</strong> <span class="count">(${n.visits.toLocaleString()})</span></span>
              </li>
            `
    )}
        </ul>
        <div class="lists">
          ${h(this, mt, Zt).call(this, "Top websites", "websites", t.websites, "No visits from other websites in this period.")}
          ${h(this, mt, Zt).call(this, "Campaigns", "campaigns", t.campaigns, "No campaign visits in this period.")}
          ${t.aiAssistantsAvailable === !1 ? r`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>` : t.aiAssistants ? h(this, mt, Zt).call(this, "AI assistants", "ai-assistants", t.aiAssistants, "No visits from AI assistants in this period.") : ""}
        </div>
      </div>
    `;
  }
};
mt = new WeakSet(), Zt = function(t, e, i, o) {
  return r`
      <section class=${e}>
        <h4>${t}</h4>
        ${i.length === 0 ? r`<p class="muted empty">${o}</p>` : r`<ol>
              ${i.map((n) => r`<li><span class="name">${n.name}</span><span class="visits">${n.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
}, ie.properties = {
  sources: { attribute: !1 },
  loading: { type: Boolean },
  entryPage: { type: Boolean, attribute: "entry-page" }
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
let qe = ie;
const _s = "Set them up in Matomo under Goals → Manage goals to see their conversions here.", bs = (a) => a.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), re = class re extends S {
  constructor() {
    super(), this.goals = null, this.loading = !1, this.page = !1;
  }
  render() {
    var i;
    const s = this.goals;
    if (!s) return r``;
    if (!s.configured && s.goals.length === 0)
      return r`<p class="muted no-goals">No goals are set up in Matomo for this site. ${_s}</p>`;
    const t = s.goals.some((o) => o.revenue > 0), e = D({ value: s.conversions, previous: (i = s.previous) == null ? void 0 : i.conversions, kind: "count" });
    return r`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page ? r`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>` : ""}
        ${this.page && s.conversions === 0 ? r`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>` : r`
              <p class="summary">
                <strong>${s.conversions.toLocaleString()}</strong> ${s.conversions === 1 ? "conversion" : "conversions"}${e}
                <span class="muted">&middot; ${s.conversionRate.toFixed(2)}% conversion rate${s.revenue > 0 ? r` &middot; ${bs(s.revenue)} revenue` : ""}</span>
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
                        <td class="numeric">${o.conversions.toLocaleString()}${D({ value: o.conversions, previous: o.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${o.conversionRate.toFixed(2)}%</td>
                        ${t ? r`<td class="numeric">${bs(o.revenue)}</td>` : ""}
                      </tr>
                    `
    )}
                </tbody>
              </table>
            `}
        ${s.configured ? "" : r`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${_s}</p>`}
      </div>
    `;
  }
};
re.properties = {
  goals: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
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
let De = re;
const yr = "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.", ae = class ae extends S {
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
        this.page ? r`<p class="muted no-events">No events were sent from this page in this period.</p>` : r`<p class="muted no-events">No events were recorded in this period. ${yr}</p>`
      );
    const e = s.events.some((l) => l.value > 0), i = s.highlightCategories;
    return t(r`
      ${this.page ? r`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${s.total.toLocaleString()}</strong> ${s.total === 1 ? "event" : "events"}${D({ value: s.total, previous: (o = s.previous) == null ? void 0 : o.total, kind: "count" })}
        ${i.length > 0 ? r`<span class="highlighted-total"
              >&middot; <strong>${s.highlightedEvents.toLocaleString()}</strong> ${i.join(", ")}${D({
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
                <td class="numeric">${l.events.toLocaleString()}${D({ value: l.events, previous: l.previousEvents, kind: "count" })}</td>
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
ae.properties = {
  events: { attribute: !1 },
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
let He = ae;
const wr = "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";
var Ot, Be;
const oe = class oe extends S {
  constructor() {
    super();
    v(this, Ot);
    this.search = null, this.loading = !1;
  }
  render() {
    var i, o;
    const t = this.search;
    if (!t) return r``;
    const e = (n) => r`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${n}</div>`;
    return t.enabled ? t.searches === 0 ? e(r`<p class="muted no-searches">No searches on the site in this period.</p>`) : e(r`
      <p class="summary">
        <strong>${t.searches.toLocaleString()}</strong> ${t.searches === 1 ? "search" : "searches"}${D({ value: t.searches, previous: (i = t.previous) == null ? void 0 : i.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${t.noResultSearches.toLocaleString()} found nothing${D({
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
          ${h(this, Ot, Be).call(this, "keywords", t.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${t.noResultKeywords.length > 0 ? h(this, Ot, Be).call(this, "no-results", t.noResultKeywords) : r`<p class="muted none-without-results">Every search found something in this period.</p>`}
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
    `) : e(r`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${wr}</p>`);
  }
};
Ot = new WeakSet(), Be = function(t, e) {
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
}, oe.properties = {
  search: { attribute: !1 },
  loading: { type: Boolean }
}, oe.styles = E`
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
let je = oe;
var zt, Ge;
const ne = class ne extends S {
  constructor() {
    super();
    v(this, zt);
    this.flow = null, this.loading = !1;
  }
  render() {
    const t = this.flow;
    if (!t) return r``;
    if (!t.hasData) return r`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;
    const e = (l) => ({ kind: "Page", label: l.label === "Others" ? "Other pages" : l.label, count: l.count }), i = (l) => ({ kind: "Site search", label: l.label === "Others" ? "Other searches" : l.label, count: l.count }), o = [
      ...t.previousPages.map(e),
      ...t.entrySources.map((l) => ({ kind: "From outside", label: Ui[l.channel] ?? l.channel, count: l.visits })),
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
            ${h(this, zt, Ge).call(this, "came-from", o, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${h(this, zt, Ge).call(this, "went-next", n, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
};
zt = new WeakSet(), Ge = function(t, e, i) {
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
}, ne.properties = {
  flow: { attribute: !1 },
  loading: { type: Boolean }
}, ne.styles = E`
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
let Ve = ne;
var z, it;
const le = class le extends S {
  constructor() {
    super();
    v(this, z);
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
            ${h(this, z, it).call(this, "Device type", "device-types", t.deviceTypes)}
            ${h(this, z, it).call(this, "Browser", "browsers", t.browsers)}
            ${h(this, z, it).call(this, "Operating system", "operating-systems", t.operatingSystems)}
          </div>
          <div class="locations">
            ${h(this, z, it).call(this, "Country", "countries", t.countries.map((e) => ({ label: e.name, visits: e.visits, share: e.share })))}
            ${h(this, z, it).call(this, "Region", "regions", t.regions)}
          </div>
        </div>
      </div>
    ` : r``;
  }
};
z = new WeakSet(), it = function(t, e, i) {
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
}, le.properties = {
  audience: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, le.styles = E`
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
let Fe = le;
const xr = [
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
function Xt(a, s, t) {
  if (s == null || Number.isNaN(s)) return "–";
  switch (a) {
    case "percent":
      return `${(s * 100).toLocaleString(void 0, { maximumFractionDigits: 1 })}%`;
    case "duration":
      return Ds(Math.round(s));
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
const Sr = 0.1;
function ys(a) {
  return a.length > 1 && a[1] === a[1].toLowerCase() ? a[0].toLowerCase() + a.slice(1) : a;
}
function kr(a) {
  var o;
  const s = a.report.metrics;
  if (s.length === 0) return null;
  if (a.report.single) {
    const n = s[0];
    if (a.totals[n.id] === 0 && !((o = a.previousTotals) != null && o[n.id])) return `No ${ys(n.name)} in this period.`;
    const u = [];
    return s.forEach((f, p) => {
      var jt;
      if (u.length >= 2) return;
      const $ = a.totals[f.id], _ = (jt = a.previousTotals) == null ? void 0 : jt[f.id];
      if ($ == null) return;
      const w = Xt(f.kind, $, a.currency);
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
        u.push(`${f.name} ${A > 0 ? "rose" : "fell"} from ${Xt(f.kind, _)} to ${w}.`);
        return;
      }
      if (_ === 0) {
        p === 0 && u.push(`${f.name}: ${w}, from none in the previous period.`);
        return;
      }
      const L = ($ - _) / _;
      if (Math.abs(L) < Sr && p > 0) return;
      const tt = Math.round(Math.abs(L) * 100);
      u.push(tt === 0 ? `${f.name} held steady at ${w}.` : `${f.name} ${L > 0 ? "rose" : "fell"} ${tt}% to ${w} compared with the previous period.`);
    }), u.length ? u.join(" ") : null;
  }
  const t = a.rows[0];
  if (!t) return null;
  const e = s[0], i = t.share !== null && t.share !== void 0 ? ` with ${Math.round(t.share * 100)}% of ${ys(e.name)}` : "";
  return `${t.label} leads${i}.`;
}
function Er(a) {
  return a.reports.find((s) => s.single) ?? a.reports[0];
}
const Ci = E`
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
var J, vt, $t, M, Et, Ri, Ni;
const ce = class ce extends S {
  constructor() {
    super();
    v(this, M);
    v(this, J, !1);
    v(this, vt);
    v(this, $t, 0);
    this.query = "", this._data = null, this._state = "idle", this._error = "", this._expanded = !1;
  }
  connectedCallback() {
    if (super.connectedCallback(), typeof IntersectionObserver > "u") {
      j(this, J, !0), h(this, M, Et).call(this);
      return;
    }
    j(this, vt, new IntersectionObserver((t) => {
      t.some((e) => e.isIntersecting) && !d(this, J) && (j(this, J, !0), h(this, M, Et).call(this));
    }, { rootMargin: "200px" })), d(this, vt).observe(this);
  }
  disconnectedCallback() {
    var t;
    super.disconnectedCallback(), (t = d(this, vt)) == null || t.disconnect();
  }
  updated(t) {
    const e = t.has("report") && t.get("report") !== void 0;
    (t.has("query") && t.get("query") !== void 0 || e) && (this._expanded = !1, e && (this._data = null), d(this, J) && h(this, M, Et).call(this));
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
      ${h(this, M, Ni).call(this)}
    </section>`;
  }
};
J = new WeakMap(), vt = new WeakMap(), $t = new WeakMap(), M = new WeakSet(), Et = async function() {
  if (!this.report || !this.load) return;
  const t = ++b(this, $t)._;
  this._state = "loading";
  const e = this._expanded ? 100 : 10, i = this.report.single ? "&compare=true" : "";
  try {
    const o = await this.load(`/reports/report?id=${encodeURIComponent(this.report.id)}&limit=${e}${i}&${this.query}`);
    if (!o.ok) throw new Error(o.status === 503 ? "Matomo didn't answer in time" : `HTTP ${o.status}`);
    const n = await o.json();
    if (t !== d(this, $t)) return;
    this._data = n, this._state = "loaded";
  } catch (o) {
    if (t !== d(this, $t)) return;
    this._error = o instanceof Error ? o.message : "Unknown error", this._state = "error";
  }
}, Ri = function() {
  this._expanded = !0, h(this, M, Et).call(this);
}, Ni = function() {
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
            <span class="value">${Xt(o.kind, n, t.currency)}</span>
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
                ${Xt(o.kind, i.values[o.id], t.currency)}${n === 0 && i.share !== null ? r` <span class="muted">(${Math.round(i.share * 100)}%)</span><span class="share" style="width:${Math.max(2, Math.round(i.share * 60))}px" aria-hidden="true"></span>` : ""}
              </td>`)}
            </tr>`
  )}
        </tbody>
      </table>
      ${t.hasMore && !this._expanded ? r`<button class="more" @click=${h(this, M, Ri)} ?disabled=${this._state === "loading"}>Show more</button>` : ""}
    `;
}, ce.properties = {
  report: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _data: { state: !0 },
  _state: { state: !0 },
  _error: { state: !0 },
  _expanded: { state: !0 }
}, ce.styles = [Ht, Ci];
let Ie = ce;
var qt, he, Oi;
const de = class de extends S {
  constructor() {
    super();
    v(this, he);
    v(this, qt, 0);
    this.query = "", this._summary = null;
  }
  updated(t) {
    (t.has("query") || t.has("section")) && h(this, he, Oi).call(this);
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
qt = new WeakMap(), he = new WeakSet(), Oi = async function() {
  const t = this.section ? Er(this.section) : void 0;
  if (!t || !this.load) return;
  const e = ++b(this, qt)._;
  this._summary = null;
  try {
    const i = await this.load(`/reports/report?id=${encodeURIComponent(t.id)}&limit=10&compare=true&${this.query}`);
    if (!i.ok) return;
    const o = await i.json();
    e === d(this, qt) && (this._summary = kr(o));
  } catch {
  }
}, de.properties = {
  section: { attribute: !1 },
  query: { type: String },
  load: { attribute: !1 },
  _summary: { state: !0 }
}, de.styles = [
  Ht,
  Ci,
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
let We = de;
const ws = {
  default: "Default",
  config: "appsettings.json",
  siteConfig: "appsettings.json (this site)",
  settings: "Set here"
};
var y, Jt, zi, qi, Di, Hi, Ye, Ze, ji;
const ue = class ue extends S {
  constructor() {
    super();
    v(this, y);
    this.site = "", this._settings = null, this._changes = {}, this._state = "loading", this._message = "";
  }
  updated(t) {
    (t.has("site") || t.has("load") && !this._settings) && h(this, y, zi).call(this);
  }
  render() {
    if (this._state === "error") return r`<p class="error">Could not load the settings: ${this._message}</p>`;
    if (!this._settings) return r`<p class="muted">Loading settings&hellip;</p>`;
    const t = this._settings, e = new Set(t.sections.map((l) => l.id)), i = xr.filter((l) => !e.has(l.id)), o = Object.keys(this._changes).length > 0, n = this._state === "saving";
    return r`
      <p class="intro">
        Choose which sections and reports editors see for this site. The settings apply to everyone.
        ${t.canEdit ? "" : r`<strong>Only administrators can change them.</strong>`}
        Defaults come from the site's appsettings.json (<code>ContentIntelligence:Reports</code>) and the built-in choice;
        what you set here overrides them.
      </p>
      ${i.length ? r`<p class="muted missing">Not available in this site's Matomo: ${i.map((l) => l.name).join(", ")}. They appear when the Matomo plugin is active.</p>` : ""}
      <div class="actions">
        <button @click=${h(this, y, Di)} ?disabled=${!t.canEdit || !o || n}>Save</button>
        <button @click=${h(this, y, Hi)} ?disabled=${!t.canEdit || n}>Reset to defaults</button>
        <span role="status" class="muted">${this._message}</span>
      </div>
      ${t.sections.map((l) => {
      const u = h(this, y, Ze).call(this, l.id, l.visible);
      let f;
      return r`<fieldset>
          <legend>${l.name}</legend>
          <label class="row section-row">
            <input type="checkbox" .checked=${u} ?disabled=${!t.canEdit || n}
              @change=${(p) => h(this, y, Ye).call(this, l.id, p.target.checked)} />
            <span class=${l.id in this._changes ? "changed" : ""}>Show the ${l.name} tab</span>
            <span class="source muted">${ws[l.source]}</span>
          </label>
          ${l.reports.map((p) => {
        const $ = p.group !== f ? r`<div class="group">${p.group ?? ""}</div>` : "";
        f = p.group;
        const _ = h(this, y, ji).call(this, p.hiddenReason);
        return r`${$}<label class="row">
              <input type="checkbox" .checked=${h(this, y, Ze).call(this, p.id, p.visible)} ?disabled=${!t.canEdit || n || !u}
                @change=${(w) => h(this, y, Ye).call(this, p.id, w.target.checked)} />
              <span class=${p.id in this._changes ? "changed" : ""} title=${`Id for configuration: ${p.id}`}>${p.name}${p.name !== p.originalName ? r` <span class="muted">(${p.originalName})</span>` : ""}</span>
              <span class="source muted">${ws[p.source]}</span>
              ${_ ? r`<span class="note muted">${_}</span>` : ""}
            </label>`;
      })}
        </fieldset>`;
    })}
    `;
  }
};
y = new WeakSet(), Jt = function() {
  return this.site ? `?site=${encodeURIComponent(this.site)}` : "";
}, zi = async function() {
  if (this.load) {
    this._state = "loading", this._changes = {};
    try {
      const t = await this.load(`/reports/settings${d(this, y, Jt)}`);
      if (!t.ok) throw new Error(`HTTP ${t.status}`);
      this._settings = await t.json(), this._state = "loaded";
    } catch (t) {
      this._message = t instanceof Error ? t.message : "Unknown error", this._state = "error";
    }
  }
}, /** The overrides to save: every item already set here, plus the changes, minus changes back to the item's own default. */
qi = function() {
  var e;
  const t = {};
  for (const i of ((e = this._settings) == null ? void 0 : e.sections) ?? []) {
    i.source === "settings" && (t[i.id] = i.visible);
    for (const o of i.reports) o.source === "settings" && (t[o.id] = o.visible);
  }
  return { ...t, ...this._changes };
}, Di = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${d(this, y, Jt)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ overrides: h(this, y, qi).call(this) })
    });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Saved. The tabs show the new settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Hi = async function() {
  this._state = "saving";
  try {
    const t = await this.load(`/reports/settings${d(this, y, Jt)}`, { method: "DELETE" });
    if (!t.ok) throw new Error(t.status === 403 ? "Only administrators can change these settings" : `HTTP ${t.status}`);
    this._settings = await t.json(), this._changes = {}, this._message = "Back to the defaults from appsettings.json and the built-in settings.", this._state = "loaded", this.dispatchEvent(new CustomEvent("content-intelligence-settings-saved", { bubbles: !0, composed: !0 }));
  } catch (t) {
    this._message = t instanceof Error ? t.message : "Unknown error", this._state = "loaded";
  }
}, Ye = function(t, e) {
  this._changes = { ...this._changes, [t]: e }, this._message = "";
}, Ze = function(t, e) {
  return t in this._changes ? this._changes[t] : e;
}, ji = function(t) {
  return t === "technical" ? "Starts hidden: technical detail most editors don't need." : t === "summarised" ? "Starts hidden: the tab already shows a summary of it." : "";
}, ue.properties = {
  site: { type: String },
  load: { attribute: !1 },
  _settings: { state: !0 },
  _changes: { state: !0 },
  _state: { state: !0 },
  _message: { state: !0 }
}, ue.styles = [
  Ht,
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
let Ke = ue;
customElements.get("content-intelligence-visits-chart") || customElements.define("content-intelligence-visits-chart", ze);
customElements.get("content-intelligence-sources") || customElements.define("content-intelligence-sources", qe);
customElements.get("content-intelligence-goals") || customElements.define("content-intelligence-goals", De);
customElements.get("content-intelligence-events") || customElements.define("content-intelligence-events", He);
customElements.get("content-intelligence-site-search") || customElements.define("content-intelligence-site-search", je);
customElements.get("content-intelligence-page-flow") || customElements.define("content-intelligence-page-flow", Ve);
customElements.get("content-intelligence-audience") || customElements.define("content-intelligence-audience", Fe);
customElements.get("content-intelligence-report-block") || customElements.define("content-intelligence-report-block", Ie);
customElements.get("content-intelligence-report-section") || customElements.define("content-intelligence-report-section", We);
customElements.get("content-intelligence-report-settings") || customElements.define("content-intelligence-report-settings", Ke);
customElements.get("content-intelligence-dashboard") || customElements.define("content-intelligence-dashboard", Se);
customElements.get("content-intelligence-page-insights") || customElements.define("content-intelligence-page-insights", Ce);
