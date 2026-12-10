var Ee = (r) => {
  throw TypeError(r);
};
var Vt = (r, s, t) => s.has(r) || Ee("Cannot " + t);
var c = (r, s, t) => (Vt(r, s, "read from private field"), t ? t.call(r) : s.get(r)), m = (r, s, t) => s.has(r) ? Ee("Cannot add the same private member more than once") : s instanceof WeakSet ? s.add(r) : s.set(r, t), Ds = (r, s, t, e) => (Vt(r, s, "write to private field"), e ? e.call(r, t) : s.set(r, t), t), h = (r, s, t) => (Vt(r, s, "access private method"), t);
var _ = (r, s, t, e) => ({
  set _(i) {
    Ds(r, s, i, t);
  },
  get _() {
    return c(r, s, e);
  }
});
/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const St = globalThis, ve = St.ShadowRoot && (St.ShadyCSS === void 0 || St.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, $e = Symbol(), ke = /* @__PURE__ */ new WeakMap();
let je = class {
  constructor(s, t, e) {
    if (this._$cssResult$ = !0, e !== $e) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = s, this.t = t;
  }
  get styleSheet() {
    let s = this.o;
    const t = this.t;
    if (ve && s === void 0) {
      const e = t !== void 0 && t.length === 1;
      e && (s = ke.get(t)), s === void 0 && ((this.o = s = new CSSStyleSheet()).replaceSync(this.cssText), e && ke.set(t, s));
    }
    return s;
  }
  toString() {
    return this.cssText;
  }
};
const qs = (r) => new je(typeof r == "string" ? r : r + "", void 0, $e), E = (r, ...s) => {
  const t = r.length === 1 ? r[0] : s.reduce((e, i, o) => e + ((n) => {
    if (n._$cssResult$ === !0) return n.cssText;
    if (typeof n == "number") return n;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + n + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(i) + r[o + 1], r[0]);
  return new je(t, r, $e);
}, Bs = (r, s) => {
  if (ve) r.adoptedStyleSheets = s.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of s) {
    const e = document.createElement("style"), i = St.litNonce;
    i !== void 0 && e.setAttribute("nonce", i), e.textContent = t.cssText, r.appendChild(e);
  }
}, Ae = ve ? (r) => r : (r) => r instanceof CSSStyleSheet ? ((s) => {
  let t = "";
  for (const e of s.cssRules) t += e.cssText;
  return qs(t);
})(r) : r;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: Vs, defineProperty: js, getOwnPropertyDescriptor: Gs, getOwnPropertyNames: Ws, getOwnPropertySymbols: Is, getPrototypeOf: Fs } = Object, C = globalThis, Le = C.trustedTypes, Ks = Le ? Le.emptyScript : "", jt = C.reactiveElementPolyfillSupport, gt = (r, s) => r, Ft = { toAttribute(r, s) {
  switch (s) {
    case Boolean:
      r = r ? Ks : null;
      break;
    case Object:
    case Array:
      r = r == null ? r : JSON.stringify(r);
  }
  return r;
}, fromAttribute(r, s) {
  let t = r;
  switch (s) {
    case Boolean:
      t = r !== null;
      break;
    case Number:
      t = r === null ? null : Number(r);
      break;
    case Object:
    case Array:
      try {
        t = JSON.parse(r);
      } catch {
        t = null;
      }
  }
  return t;
} }, Ge = (r, s) => !Vs(r, s), Pe = { attribute: !0, type: String, converter: Ft, reflect: !1, useDefault: !1, hasChanged: Ge };
Symbol.metadata ?? (Symbol.metadata = Symbol("metadata")), C.litPropertyMetadata ?? (C.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
let Z = class extends HTMLElement {
  static addInitializer(s) {
    this._$Ei(), (this.l ?? (this.l = [])).push(s);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(s, t = Pe) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(s) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(s, t), !t.noAccessor) {
      const e = Symbol(), i = this.getPropertyDescriptor(s, e, t);
      i !== void 0 && js(this.prototype, s, i);
    }
  }
  static getPropertyDescriptor(s, t, e) {
    const { get: i, set: o } = Gs(this.prototype, s) ?? { get() {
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
    return this.elementProperties.get(s) ?? Pe;
  }
  static _$Ei() {
    if (this.hasOwnProperty(gt("elementProperties"))) return;
    const s = Fs(this);
    s.finalize(), s.l !== void 0 && (this.l = [...s.l]), this.elementProperties = new Map(s.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(gt("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(gt("properties"))) {
      const t = this.properties, e = [...Ws(t), ...Is(t)];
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
      for (const i of e) t.unshift(Ae(i));
    } else s !== void 0 && t.push(Ae(s));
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
    return Bs(s, this.constructor.elementStyles), s;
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
      const n = (((o = e.converter) == null ? void 0 : o.toAttribute) !== void 0 ? e.converter : Ft).toAttribute(t, e.type);
      this._$Em = s, n == null ? this.removeAttribute(i) : this.setAttribute(i, n), this._$Em = null;
    }
  }
  _$AK(s, t) {
    var o, n;
    const e = this.constructor, i = e._$Eh.get(s);
    if (i !== void 0 && this._$Em !== i) {
      const l = e.getPropertyOptions(i), p = typeof l.converter == "function" ? { fromAttribute: l.converter } : ((o = l.converter) == null ? void 0 : o.fromAttribute) !== void 0 ? l.converter : Ft;
      this._$Em = i;
      const f = p.fromAttribute(t, l.type);
      this[i] = f ?? ((n = this._$Ej) == null ? void 0 : n.get(i)) ?? f, this._$Em = null;
    }
  }
  requestUpdate(s, t, e, i = !1, o) {
    var n;
    if (s !== void 0) {
      const l = this.constructor;
      if (i === !1 && (o = this[s]), e ?? (e = l.getPropertyOptions(s)), !((e.hasChanged ?? Ge)(o, t) || e.useDefault && e.reflect && o === ((n = this._$Ej) == null ? void 0 : n.get(s)) && !this.hasAttribute(l._$Eu(s, e)))) return;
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
        const { wrapped: l } = n, p = this[o];
        l !== !0 || this._$AL.has(o) || p === void 0 || this.C(o, void 0, n, p);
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
Z.elementStyles = [], Z.shadowRootOptions = { mode: "open" }, Z[gt("elementProperties")] = /* @__PURE__ */ new Map(), Z[gt("finalized")] = /* @__PURE__ */ new Map(), jt == null || jt({ ReactiveElement: Z }), (C.reactiveElementVersions ?? (C.reactiveElementVersions = [])).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const ft = globalThis, Te = (r) => r, Lt = ft.trustedTypes, Ue = Lt ? Lt.createPolicy("lit-html", { createHTML: (r) => r }) : void 0, We = "$lit$", U = `lit$${Math.random().toFixed(9).slice(2)}$`, Ie = "?" + U, Ys = `<${Ie}>`, K = document, mt = () => K.createComment(""), vt = (r) => r === null || typeof r != "object" && typeof r != "function", _e = Array.isArray, Zs = (r) => _e(r) || typeof (r == null ? void 0 : r[Symbol.iterator]) == "function", Gt = `[ 	
\f\r]`, dt = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Me = /-->/g, Re = />/g, O = RegExp(`>|${Gt}(?:([^\\s"'>=/]+)(${Gt}*=${Gt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Ce = /'/g, Ne = /"/g, Fe = /^(?:script|style|textarea|title)$/i, Ke = (r) => (s, ...t) => ({ _$litType$: r, strings: s, values: t }), a = Ke(1), Y = Ke(2), ct = Symbol.for("lit-noChange"), b = Symbol.for("lit-nothing"), ze = /* @__PURE__ */ new WeakMap(), D = K.createTreeWalker(K, 129);
function Ye(r, s) {
  if (!_e(r) || !r.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Ue !== void 0 ? Ue.createHTML(s) : s;
}
const Js = (r, s) => {
  const t = r.length - 1, e = [];
  let i, o = s === 2 ? "<svg>" : s === 3 ? "<math>" : "", n = dt;
  for (let l = 0; l < t; l++) {
    const p = r[l];
    let f, $, v = -1, w = 0;
    for (; w < p.length && (n.lastIndex = w, $ = n.exec(p), $ !== null); ) w = n.lastIndex, n === dt ? $[1] === "!--" ? n = Me : $[1] !== void 0 ? n = Re : $[2] !== void 0 ? (Fe.test($[2]) && (i = RegExp("</" + $[2], "g")), n = O) : $[3] !== void 0 && (n = O) : n === O ? $[0] === ">" ? (n = i ?? dt, v = -1) : $[1] === void 0 ? v = -2 : (v = n.lastIndex - $[2].length, f = $[1], n = $[3] === void 0 ? O : $[3] === '"' ? Ne : Ce) : n === Ne || n === Ce ? n = O : n === Me || n === Re ? n = dt : (n = O, i = void 0);
    const k = n === O && r[l + 1].startsWith("/>") ? " " : "";
    o += n === dt ? p + Ys : v >= 0 ? (e.push(f), p.slice(0, v) + We + p.slice(v) + U + k) : p + U + (v === -2 ? l : k);
  }
  return [Ye(r, o + (r[t] || "<?>") + (s === 2 ? "</svg>" : s === 3 ? "</math>" : "")), e];
};
class $t {
  constructor({ strings: s, _$litType$: t }, e) {
    let i;
    this.parts = [];
    let o = 0, n = 0;
    const l = s.length - 1, p = this.parts, [f, $] = Js(s, t);
    if (this.el = $t.createElement(f, e), D.currentNode = this.el.content, t === 2 || t === 3) {
      const v = this.el.content.firstChild;
      v.replaceWith(...v.childNodes);
    }
    for (; (i = D.nextNode()) !== null && p.length < l; ) {
      if (i.nodeType === 1) {
        if (i.hasAttributes()) for (const v of i.getAttributeNames()) if (v.endsWith(We)) {
          const w = $[n++], k = i.getAttribute(v).split(U), P = /([.?@])?(.*)/.exec(w);
          p.push({ type: 1, index: o, name: P[2], strings: k, ctor: P[1] === "." ? Xs : P[1] === "?" ? ti : P[1] === "@" ? ei : Ht }), i.removeAttribute(v);
        } else v.startsWith(U) && (p.push({ type: 6, index: o }), i.removeAttribute(v));
        if (Fe.test(i.tagName)) {
          const v = i.textContent.split(U), w = v.length - 1;
          if (w > 0) {
            i.textContent = Lt ? Lt.emptyScript : "";
            for (let k = 0; k < w; k++) i.append(v[k], mt()), D.nextNode(), p.push({ type: 2, index: ++o });
            i.append(v[w], mt());
          }
        }
      } else if (i.nodeType === 8) if (i.data === Ie) p.push({ type: 2, index: o });
      else {
        let v = -1;
        for (; (v = i.data.indexOf(U, v + 1)) !== -1; ) p.push({ type: 7, index: o }), v += U.length - 1;
      }
      o++;
    }
  }
  static createElement(s, t) {
    const e = K.createElement("template");
    return e.innerHTML = s, e;
  }
}
function ht(r, s, t = r, e) {
  var n, l;
  if (s === ct) return s;
  let i = e !== void 0 ? (n = t._$Co) == null ? void 0 : n[e] : t._$Cl;
  const o = vt(s) ? void 0 : s._$litDirective$;
  return (i == null ? void 0 : i.constructor) !== o && ((l = i == null ? void 0 : i._$AO) == null || l.call(i, !1), o === void 0 ? i = void 0 : (i = new o(r), i._$AT(r, t, e)), e !== void 0 ? (t._$Co ?? (t._$Co = []))[e] = i : t._$Cl = i), i !== void 0 && (s = ht(r, i._$AS(r, s.values), i, e)), s;
}
class Qs {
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
    const { el: { content: t }, parts: e } = this._$AD, i = ((s == null ? void 0 : s.creationScope) ?? K).importNode(t, !0);
    D.currentNode = i;
    let o = D.nextNode(), n = 0, l = 0, p = e[0];
    for (; p !== void 0; ) {
      if (n === p.index) {
        let f;
        p.type === 2 ? f = new xt(o, o.nextSibling, this, s) : p.type === 1 ? f = new p.ctor(o, p.name, p.strings, this, s) : p.type === 6 && (f = new si(o, this, s)), this._$AV.push(f), p = e[++l];
      }
      n !== (p == null ? void 0 : p.index) && (o = D.nextNode(), n++);
    }
    return D.currentNode = K, i;
  }
  p(s) {
    let t = 0;
    for (const e of this._$AV) e !== void 0 && (e.strings !== void 0 ? (e._$AI(s, e, t), t += e.strings.length - 2) : e._$AI(s[t])), t++;
  }
}
class xt {
  get _$AU() {
    var s;
    return ((s = this._$AM) == null ? void 0 : s._$AU) ?? this._$Cv;
  }
  constructor(s, t, e, i) {
    this.type = 2, this._$AH = b, this._$AN = void 0, this._$AA = s, this._$AB = t, this._$AM = e, this.options = i, this._$Cv = (i == null ? void 0 : i.isConnected) ?? !0;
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
    s = ht(this, s, t), vt(s) ? s === b || s == null || s === "" ? (this._$AH !== b && this._$AR(), this._$AH = b) : s !== this._$AH && s !== ct && this._(s) : s._$litType$ !== void 0 ? this.$(s) : s.nodeType !== void 0 ? this.T(s) : Zs(s) ? this.k(s) : this._(s);
  }
  O(s) {
    return this._$AA.parentNode.insertBefore(s, this._$AB);
  }
  T(s) {
    this._$AH !== s && (this._$AR(), this._$AH = this.O(s));
  }
  _(s) {
    this._$AH !== b && vt(this._$AH) ? this._$AA.nextSibling.data = s : this.T(K.createTextNode(s)), this._$AH = s;
  }
  $(s) {
    var o;
    const { values: t, _$litType$: e } = s, i = typeof e == "number" ? this._$AC(s) : (e.el === void 0 && (e.el = $t.createElement(Ye(e.h, e.h[0]), this.options)), e);
    if (((o = this._$AH) == null ? void 0 : o._$AD) === i) this._$AH.p(t);
    else {
      const n = new Qs(i, this), l = n.u(this.options);
      n.p(t), this.T(l), this._$AH = n;
    }
  }
  _$AC(s) {
    let t = ze.get(s.strings);
    return t === void 0 && ze.set(s.strings, t = new $t(s)), t;
  }
  k(s) {
    _e(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let e, i = 0;
    for (const o of s) i === t.length ? t.push(e = new xt(this.O(mt()), this.O(mt()), this, this.options)) : e = t[i], e._$AI(o), i++;
    i < t.length && (this._$AR(e && e._$AB.nextSibling, i), t.length = i);
  }
  _$AR(s = this._$AA.nextSibling, t) {
    var e;
    for ((e = this._$AP) == null ? void 0 : e.call(this, !1, !0, t); s !== this._$AB; ) {
      const i = Te(s).nextSibling;
      Te(s).remove(), s = i;
    }
  }
  setConnected(s) {
    var t;
    this._$AM === void 0 && (this._$Cv = s, (t = this._$AP) == null || t.call(this, s));
  }
}
class Ht {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(s, t, e, i, o) {
    this.type = 1, this._$AH = b, this._$AN = void 0, this.element = s, this.name = t, this._$AM = i, this.options = o, e.length > 2 || e[0] !== "" || e[1] !== "" ? (this._$AH = Array(e.length - 1).fill(new String()), this.strings = e) : this._$AH = b;
  }
  _$AI(s, t = this, e, i) {
    const o = this.strings;
    let n = !1;
    if (o === void 0) s = ht(this, s, t, 0), n = !vt(s) || s !== this._$AH && s !== ct, n && (this._$AH = s);
    else {
      const l = s;
      let p, f;
      for (s = o[0], p = 0; p < o.length - 1; p++) f = ht(this, l[e + p], t, p), f === ct && (f = this._$AH[p]), n || (n = !vt(f) || f !== this._$AH[p]), f === b ? s = b : s !== b && (s += (f ?? "") + o[p + 1]), this._$AH[p] = f;
    }
    n && !i && this.j(s);
  }
  j(s) {
    s === b ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, s ?? "");
  }
}
class Xs extends Ht {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(s) {
    this.element[this.name] = s === b ? void 0 : s;
  }
}
class ti extends Ht {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(s) {
    this.element.toggleAttribute(this.name, !!s && s !== b);
  }
}
class ei extends Ht {
  constructor(s, t, e, i, o) {
    super(s, t, e, i, o), this.type = 5;
  }
  _$AI(s, t = this) {
    if ((s = ht(this, s, t, 0) ?? b) === ct) return;
    const e = this._$AH, i = s === b && e !== b || s.capture !== e.capture || s.once !== e.once || s.passive !== e.passive, o = s !== b && (e === b || i);
    i && this.element.removeEventListener(this.name, this, e), o && this.element.addEventListener(this.name, this, s), this._$AH = s;
  }
  handleEvent(s) {
    var t;
    typeof this._$AH == "function" ? this._$AH.call(((t = this.options) == null ? void 0 : t.host) ?? this.element, s) : this._$AH.handleEvent(s);
  }
}
class si {
  constructor(s, t, e) {
    this.element = s, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = e;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(s) {
    ht(this, s);
  }
}
const Wt = ft.litHtmlPolyfillSupport;
Wt == null || Wt($t, xt), (ft.litHtmlVersions ?? (ft.litHtmlVersions = [])).push("3.3.3");
const ii = (r, s, t) => {
  const e = (t == null ? void 0 : t.renderBefore) ?? s;
  let i = e._$litPart$;
  if (i === void 0) {
    const o = (t == null ? void 0 : t.renderBefore) ?? null;
    e._$litPart$ = i = new xt(s.insertBefore(mt(), o), o, void 0, t ?? {});
  }
  return i._$AI(r), i;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const F = globalThis;
class x extends Z {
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
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(s), this._$Do = ii(t, this.renderRoot, this.renderOptions);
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
    return ct;
  }
}
var Ve;
x._$litElement$ = !0, x.finalized = !0, (Ve = F.litElementHydrateSupport) == null || Ve.call(F, { LitElement: x });
const It = F.litElementPolyfillSupport;
It == null || It({ LitElement: x });
(F.litElementVersions ?? (F.litElementVersions = [])).push("4.2.2");
const ri = [
  { value: "Today", label: "Today" },
  { value: "Yesterday", label: "Yesterday" },
  { value: "Last7Days", label: "Last 7 days" },
  { value: "Last30Days", label: "Last 30 days" },
  { value: "ThisMonth", label: "This month" },
  { value: "Custom", label: "Custom range" }
], Oe = 366;
function Dt(r) {
  const s = (t) => String(t).padStart(2, "0");
  return `${r.getFullYear()}-${s(r.getMonth() + 1)}-${s(r.getDate())}`;
}
function He(r, s) {
  const t = /* @__PURE__ */ new Date(`${r}T12:00:00`);
  return t.setDate(t.getDate() + s), Dt(t);
}
function Ze(r = Dt(/* @__PURE__ */ new Date())) {
  return { from: He(r, -30), to: He(r, -1) };
}
function be(r) {
  return Math.round((Date.parse(`${r.to}T12:00:00Z`) - Date.parse(`${r.from}T12:00:00Z`)) / 864e5) + 1;
}
function ye(r, s = Dt(/* @__PURE__ */ new Date())) {
  return !r.from || !r.to ? "Choose a start and an end date." : r.from > r.to ? "The start date is after the end date." : r.to > s ? "The end date is in the future." : be(r) > Oe ? `A custom range covers at most ${Oe} days.` : "";
}
function Je(r, s) {
  return r === "Custom" ? `from=${s.from}&to=${s.to}` : `period=${r}`;
}
function Qe(r, s, t, e) {
  const i = Dt(/* @__PURE__ */ new Date()), o = r === "Custom" ? ye(s, i) : "", n = oi(r);
  return a`
    <div class="toolbar">
      <select aria-label="Period" .value=${r} @change=${(l) => t(l.target.value)}>
        ${ri.map((l) => a`<option value=${l.value} ?selected=${l.value === r}>${l.label}</option>`)}
      </select>
      ${r === "Custom" ? a`<span class="range">
            <input type="date" aria-label="From" class="range-from" .value=${s.from} max=${i}
              @change=${(l) => e({ ...s, from: l.target.value })} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To" class="range-to" .value=${s.to} max=${i}
              @change=${(l) => e({ ...s, to: l.target.value })} />
          </span>` : ""}
      ${o ? a`<span class="error range-error" role="alert">${o}</span>` : n ? a`<span class="muted period-note">${n}</span>` : ""}
    </div>
  `;
}
const Xe = "Last30Days", ai = "Matomo processes today's figures periodically, so they can lag behind the live count.";
function oi(r) {
  switch (r) {
    case "Custom":
      return "Days in the analytics site's time zone.";
    case "Today":
      return ai;
    case "Last7Days":
    case "Last30Days":
      return "Up to and including yesterday.";
    default:
      return "";
  }
}
function ts(r, s) {
  switch (r) {
    case "Custom": {
      const t = s ? be(s) : 0;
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
const De = "Matomo doesn't calculate unique visitors for this period.";
function es(r) {
  return a`<span class="na" title=${r}>n/a</span>`;
}
function ss(r, s) {
  return s === "rate" ? `${r.toFixed(1)}%` : s === "duration" ? ni(r) : r.toLocaleString();
}
function N(r) {
  const { value: s, previous: t, kind: e } = r;
  if (s === null || t === void 0 || t === null) return "";
  const i = `Before: ${ss(t, e)}`;
  if (e !== "rate" && t === 0)
    return a`<span class="trend flat" title=${i}>\u2013</span>`;
  const o = e === "rate" ? s - t : (s - t) / t * 100, n = Math.abs(o) < 10 ? Math.round(Math.abs(o) * 10) / 10 : Math.round(Math.abs(o));
  if (n === 0) return a`<span class="trend flat" title=${i}>\u00b10${e === "rate" ? " pp" : "%"}</span>`;
  const l = o > 0, p = e === "rate" || r.lowerIsBetter ? !l : l, f = `${n}${e === "rate" ? " pp" : "%"}`;
  return a`<span class="trend ${p ? "good" : "bad"}" title=${i}
    aria-label="${l ? "up" : "down"} ${f}">${l ? "▲" : "▼"} ${f}</span>`;
}
function is(r) {
  return a`
    <div class="stats">
      ${r.map(
    (s) => a`
          <div class="stat">
            <span class="value">${s.value === null ? es(s.missing ?? "No figure for this period.") : ss(s.value, s.kind)}</span>
            <span class="label">${s.label}</span>
            ${N(s)}
          </div>
        `
  )}
    </div>
  `;
}
function ni(r) {
  const s = Math.floor(r / 60), t = r % 60;
  return s > 0 ? `${s}m ${t}s` : `${t}s`;
}
var q;
const xe = class xe extends x {
  constructor() {
    super();
    m(this, q, /* @__PURE__ */ new Map());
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
    (n = c(this, q).get(t)) == null || n.abort();
    const o = new AbortController();
    return c(this, q).set(t, o), this.apiGet(e, { ...i, signal: o.signal });
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    for (const t of c(this, q).values()) t.abort();
    c(this, q).clear();
  }
};
q = new WeakMap(), xe.properties = {
  apiBase: { type: String, attribute: "api-base" },
  _setupProblems: { state: !0 },
  _setupWarnings: { state: !0 }
};
let ut = xe;
function rs(r) {
  return a`
    <section class="not-configured" role="alert">
      <h2>Matomo is not configured</h2>
      <p>Content Intelligence needs your Matomo address, the site's ID in Matomo and a read-only API token.
        A developer adds them to the site's settings (appsettings.json, or environment variables for the token) and restarts the site.</p>
      <p>To fix:</p>
      <ul>${r.map((s) => a`<li><code>${s}</code></li>`)}</ul>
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
function li(r) {
  return r.length ? a`
    <section class="setup-warning" role="status">
      ${r.map((s) => a`<p>${s}</p>`)}
      <p class="muted">A developer can create a token for a Matomo user with view access and replace it in the site's settings.</p>
    </section>
  ` : "";
}
const as = E`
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
`, ci = {
  healthy: { icon: "✓", label: "Healthy" },
  watch: { icon: "●", label: "Watch" },
  needsAttention: { icon: "!", label: "Needs attention" },
  notEnoughData: { icon: "–", label: "Not enough data" }
};
function os(r) {
  const { icon: s, label: t } = ci[r];
  return a`<span class="status-badge ${r}" data-level=${r}><span class="status-icon" aria-hidden="true">${s}</span>${t}</span>`;
}
const ns = E`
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
`;
var u, ls, cs, hs, us, ds, ps, gs, L, Et, Q, Yt, fs, X, Zt, tt, Jt, et, Qt, st, Xt, it, te, rt, ee, at, se, B, kt, ot, ie, ms, vs;
const Pt = class Pt extends ut {
  constructor() {
    super();
    m(this, u);
    m(this, Q, 0);
    /** Guards against a slow response for an earlier period overwriting a newer one. */
    m(this, X, 0);
    m(this, tt, 0);
    m(this, et, 0);
    m(this, st, 0);
    m(this, it, 0);
    m(this, rt, 0);
    m(this, at, 0);
    m(this, B, 0);
    m(this, ot, 0);
    this._loadState = "loading", this._summary = null, this._errorMessage = "", this._period = Xe, this._range = Ze(), this._sites = [], this._site = "", this._topPagesState = "loading", this._topPages = [], this._topPagesError = "", this._live = null, this._visitsState = "loading", this._visits = null, this._visitsError = "", this._sourcesState = "loading", this._sources = null, this._goalsState = "loading", this._goals = null, this._goalsError = "", this._eventsState = "loading", this._events = null, this._eventsError = "", this._searchState = "loading", this._search = null, this._searchError = "", this._audienceState = "loading", this._audience = null, this._audienceError = "", this._sourcesError = "", this._liveLoading = !0, this._liveError = "", this._attentionState = "loading", this._attention = null, this._attentionError = "";
  }
  connectedCallback() {
    super.connectedCallback(), this.checkSetup(), h(this, u, kt).call(this), h(this, u, se).call(this), h(this, u, ie).call(this), h(this, u, Zt).call(this), h(this, u, Jt).call(this), h(this, u, Qt).call(this), h(this, u, Xt).call(this), h(this, u, te).call(this), h(this, u, ee).call(this), h(this, u, Yt).call(this), h(this, u, ls).call(this);
  }
  render() {
    return this._setupProblems.length ? a`<h1>Content Intelligence</h1>${rs(this._setupProblems)}` : a`
      <h1>Content Intelligence</h1>
      ${li(this._setupWarnings)}
      ${h(this, u, us).call(this)}
      ${h(this, u, ms).call(this)}
      ${Qe(this._period, this._range, (t) => h(this, u, ps).call(this, t), (t) => h(this, u, gs).call(this, t))}
      ${this._loadState === "loading" ? a`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? a`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : a`
            ${this._summary.previous ? a`<p class="muted compare-note">${ts(this._period, this._range)}</p>` : ""}
            ${is(h(this, u, vs).call(this, this._summary))}
          `}
      <h2>Needs attention</h2>
      ${h(this, u, fs).call(this)}
      <h2>Visits over time</h2>
      ${this._visitsState === "error" ? a`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits === null ? a`<p class="muted">Loading visits over time&hellip;</p>` : a`<content-intelligence-visits-chart .series=${this._visits}
            ?loading=${this._visitsState === "loading"}></content-intelligence-visits-chart>`}
      <h2>Traffic sources</h2>
      ${this._sourcesState === "error" ? a`<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources === null ? a`<p class="muted">Loading traffic sources&hellip;</p>` : a`<content-intelligence-sources .sources=${this._sources}
            ?loading=${this._sourcesState === "loading"}></content-intelligence-sources>`}
      <h2>Goals</h2>
      ${this._goalsState === "error" ? a`<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals === null ? a`<p class="muted">Loading goals&hellip;</p>` : a`<content-intelligence-goals .goals=${this._goals} ?loading=${this._goalsState === "loading"}></content-intelligence-goals>`}
      <h2>Events</h2>
      ${this._eventsState === "error" ? a`<p class="error">Could not load events: ${this._eventsError}</p>` : this._events === null ? a`<p class="muted">Loading events&hellip;</p>` : a`<content-intelligence-events .events=${this._events} ?loading=${this._eventsState === "loading"}></content-intelligence-events>`}
      <h2>Site search</h2>
      ${this._searchState === "error" ? a`<p class="error">Could not load site search: ${this._searchError}</p>` : this._search === null ? a`<p class="muted">Loading site search&hellip;</p>` : a`<content-intelligence-site-search .search=${this._search} ?loading=${this._searchState === "loading"}></content-intelligence-site-search>`}
      <h2>Devices and locations</h2>
      ${this._audienceState === "error" ? a`<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience === null ? a`<p class="muted">Loading devices and locations&hellip;</p>` : a`<content-intelligence-audience .audience=${this._audience} ?loading=${this._audienceState === "loading"}></content-intelligence-audience>`}
      <h2>Top pages</h2>
      ${this._topPagesState === "loading" ? a`<p class="muted">Loading top pages&hellip;</p>` : this._topPagesState === "error" ? a`<p class="error">Could not load top pages: ${this._topPagesError}</p>` : this._topPages.length === 0 ? a`<p class="muted">No page traffic for this period.</p>` : a`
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
      (t) => a`
                    <tr>
                      <td>${t.url}</td>
                      <td class="numeric">${t.pageViews.toLocaleString()}</td>
                      <td class="numeric">${t.uniqueVisitors === null ? es(De) : t.uniqueVisitors.toLocaleString()}</td>
                      <td class="numeric">${t.bounceRate.toFixed(1)}%</td>
                    </tr>
                  `
    )}
              </tbody>
            </table>
          `}
    `;
  }
};
u = new WeakSet(), ls = async function() {
  try {
    const t = await this.apiGet("/sites");
    t.ok && (this._sites = await t.json());
  } catch {
  }
}, cs = function(t) {
  this._site = t.target.value, h(this, u, kt).call(this), h(this, u, Et).call(this);
}, hs = function() {
  return this._site ? `&site=${encodeURIComponent(this._site)}` : "";
}, us = function() {
  return this._sites.length < 2 ? "" : a`
      <div class="toolbar">
        <select aria-label="Site" class="site-select" .value=${this._site} @change=${h(this, u, cs)}>
          ${this._sites.map((t) => a`<option value=${t.isDefault ? "" : t.key} ?selected=${(t.isDefault ? "" : t.key) === this._site}>${t.name}</option>`)}
        </select>
      </div>
    `;
}, ds = function() {
  h(this, u, kt).call(this);
}, ps = function(t) {
  this._period = t, h(this, u, Et).call(this);
}, gs = function(t) {
  this._range = t, h(this, u, Et).call(this);
}, L = function() {
  return Je(this._period, this._range) + c(this, u, hs);
}, /** Refetches everything that depends on the period; nothing while a custom range is invalid (the picker says why). */
Et = function() {
  this._period === "Custom" && ye(this._range) || (this._loadState = "loading", this._topPagesState = "loading", h(this, u, se).call(this), h(this, u, ie).call(this), h(this, u, Zt).call(this), h(this, u, Jt).call(this), h(this, u, Qt).call(this), h(this, u, Xt).call(this), h(this, u, te).call(this), h(this, u, ee).call(this), h(this, u, Yt).call(this));
}, Q = new WeakMap(), Yt = async function() {
  const t = ++_(this, Q)._;
  this._attentionState = "loading";
  try {
    const e = await this.apiGetLatest("attention", `/attention?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, Q)) return;
    this._attention = i, this._attentionState = "loaded";
  } catch (e) {
    if (t !== c(this, Q)) return;
    this._attentionError = e instanceof Error ? e.message : "Unknown error", this._attentionState = "error";
  }
}, fs = function() {
  if (this._attentionState === "error") return a`<p class="error">Could not load pages that need attention: ${this._attentionError}</p>`;
  if (this._attention === null) return a`<p class="muted">Judging pages&hellip;</p>`;
  const { covered: t, pages: e } = this._attention, i = t === 1 ? "page" : "pages";
  return t === 0 ? a`<p class="muted attention-empty">No page traffic to judge in this period.</p>` : a`
      <p class="muted attention-note">
        ${e.length === 0 ? `None of the ${t.toLocaleString()} most visited ${i} in this period and the one before needs attention.` : `Based on the ${t.toLocaleString()} most visited ${i} in this period and the one before.`}
      </p>
      ${e.length === 0 ? "" : a`<ul class="attention" aria-busy=${this._attentionState === "loading"}>
            ${e.map(
    (o) => {
      var n;
      return a`
                <li data-level=${o.status.level}>
                  ${os(o.status.level)}
                  <span class="page">${o.editUrl ? a`<a href=${o.editUrl}>${o.url}</a>` : o.url}</span>
                  <span class="muted reason">${((n = o.status.reasons[0]) == null ? void 0 : n.text) ?? ""}</span>
                </li>
              `;
    }
  )}
          </ul>`}
    `;
}, X = new WeakMap(), Zt = async function() {
  const t = ++_(this, X)._;
  this._visitsState = "loading";
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, X)) return;
    this._visits = i, this._visitsState = "loaded";
  } catch (e) {
    if (t !== c(this, X)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error", this._visitsState = "error";
  }
}, tt = new WeakMap(), Jt = async function() {
  const t = ++_(this, tt)._;
  this._sourcesState = "loading";
  try {
    const e = await this.apiGetLatest("sources", `/sources?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, tt)) return;
    this._sources = i, this._sourcesState = "loaded";
  } catch (e) {
    if (t !== c(this, tt)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error", this._sourcesState = "error";
  }
}, et = new WeakMap(), Qt = async function() {
  const t = ++_(this, et)._;
  this._goalsState = "loading";
  try {
    const e = await this.apiGetLatest("goals", `/goals?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, et)) return;
    this._goals = i, this._goalsState = "loaded";
  } catch (e) {
    if (t !== c(this, et)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error", this._goalsState = "error";
  }
}, st = new WeakMap(), Xt = async function() {
  const t = ++_(this, st)._;
  this._eventsState = "loading";
  try {
    const e = await this.apiGetLatest("events", `/events?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, st)) return;
    this._events = i, this._eventsState = "loaded";
  } catch (e) {
    if (t !== c(this, st)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error", this._eventsState = "error";
  }
}, it = new WeakMap(), te = async function() {
  const t = ++_(this, it)._;
  this._searchState = "loading";
  try {
    const e = await this.apiGetLatest("site-search", `/site-search?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, it)) return;
    this._search = i, this._searchState = "loaded";
  } catch (e) {
    if (t !== c(this, it)) return;
    this._searchError = e instanceof Error ? e.message : "Unknown error", this._searchState = "error";
  }
}, rt = new WeakMap(), ee = async function() {
  const t = ++_(this, rt)._;
  this._audienceState = "loading";
  try {
    const e = await this.apiGetLatest("audience", `/audience?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, rt)) return;
    this._audience = i, this._audienceState = "loaded";
  } catch (e) {
    if (t !== c(this, rt)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error", this._audienceState = "error";
  }
}, at = new WeakMap(), se = async function() {
  const t = ++_(this, at)._;
  try {
    const e = await this.apiGetLatest("analytics", `/analytics?${c(this, u, L)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, at)) return;
    this._summary = i, this._loadState = "loaded";
  } catch (e) {
    if (t !== c(this, at)) return;
    this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
  }
}, B = new WeakMap(), kt = async function() {
  const t = ++_(this, B)._;
  this._liveLoading = !0, this._liveError = "";
  try {
    const e = await this.apiGet(`/live${this._site ? `?site=${encodeURIComponent(this._site)}` : ""}`, { cache: "no-store" });
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, B)) return;
    this._live = i;
  } catch (e) {
    if (t !== c(this, B)) return;
    this._liveError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, B) && (this._liveLoading = !1);
  }
}, ot = new WeakMap(), ie = async function() {
  const t = ++_(this, ot)._;
  try {
    const e = await this.apiGetLatest("top-pages", `/top-pages?${c(this, u, L)}&count=10`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, ot)) return;
    this._topPages = i, this._topPagesState = "loaded";
  } catch (e) {
    if (t !== c(this, ot)) return;
    this._topPagesError = e instanceof Error ? e.message : "Unknown error", this._topPagesState = "error";
  }
}, ms = function() {
  var t;
  return a`
      <div class="live ${this._liveLoading ? "is-loading" : ""}" aria-live="polite" aria-busy=${this._liveLoading}>
        <span class="live-dot" aria-hidden="true"></span>
        <div class="live-body">
          ${this._liveError ? a`<span class="error">Live count unavailable: ${this._liveError}</span>` : a`<span class="value">${this._live ? this._live.visitors.toLocaleString() : "–"}</span>`}
          <span class="label">Visitors right now &middot; last ${((t = this._live) == null ? void 0 : t.lastMinutes) ?? 30} min</span>
        </div>
        <button @click=${h(this, u, ds)} ?disabled=${this._liveLoading}>
          ${this._liveLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    `;
}, vs = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Unique visitors", value: t.uniqueVisitors, previous: e == null ? void 0 : e.uniqueVisitors, kind: "count", missing: De },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on site", value: t.avgTimeOnSiteSeconds, previous: e == null ? void 0 : e.avgTimeOnSiteSeconds, kind: "duration" },
    { label: "Goals converted", value: t.goalsConverted, previous: e == null ? void 0 : e.goalsConverted, kind: "count" }
  ];
}, Pt.properties = {
  ...ut.properties,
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
  _attentionError: { state: !0 }
}, Pt.styles = [
  as,
  ns,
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
  `
];
let Kt = Pt;
const hi = ["Last7Days", "Last30Days", "ThisMonth"];
var nt, V, j, g, T, ae, $s, _s, bs, G, ys, xs, W, ws, Ss, I, Es, ks, M, oe, As, Ls, Ps, ne, Ts, Us;
const Tt = class Tt extends ut {
  constructor() {
    super();
    m(this, g);
    /** Guards against a slow response for an earlier page or period overwriting a newer one. */
    m(this, nt, 0);
    m(this, V, 0);
    m(this, j, 0);
    m(this, G, 0);
    m(this, W, 0);
    m(this, I, 0);
    m(this, M, 0);
    this.pageUrl = void 0, this.site = void 0, this.siteName = void 0, this._period = Xe, this._range = Ze(), this._loadState = "loading", this._page = null, this._errorMessage = "", this._visits = null, this._visitsLoading = !1, this._visitsError = "", this._sources = null, this._sourcesLoading = !1, this._sourcesError = "", this._goals = null, this._goalsLoading = !1, this._goalsError = "", this._events = null, this._eventsLoading = !1, this._eventsError = "", this._audience = null, this._audienceLoading = !1, this._audienceError = "", this._flowRequested = !1, this._flow = null, this._flowLoading = !1, this._flowError = "";
  }
  updated(t) {
    if (t.has("apiBase") && this.checkSetup(), t.has("pageUrl") || t.has("site") || t.has("_period") || t.has("_range") || t.has("apiBase")) {
      if (this._period === "Custom" && ye(this._range)) return;
      h(this, g, $s).call(this), h(this, g, _s).call(this), h(this, g, bs).call(this), h(this, g, ys).call(this), h(this, g, ws).call(this), h(this, g, Es).call(this), t.has("pageUrl") ? (_(this, M)._++, this._flowRequested = !1, this._flow = null, this._flowError = "", this._flowLoading = !1) : this._flowRequested && h(this, g, oe).call(this);
    }
  }
  /** Performance only: the SEO, Accessibility and AI tabs return if and when those features are built (US-1177). */
  render() {
    return this._setupProblems.length ? rs(this._setupProblems) : h(this, g, Us).call(this);
  }
};
nt = new WeakMap(), V = new WeakMap(), j = new WeakMap(), g = new WeakSet(), T = function() {
  return Je(this._period, this._range) + (this.site ? `&site=${encodeURIComponent(this.site)}` : "");
}, ae = function() {
  return this._period === "Custom" ? be(this._range) > 1 : hi.includes(this._period);
}, $s = async function() {
  const t = ++_(this, nt)._;
  if (this.pageUrl) {
    this._loadState = "loading";
    try {
      const e = await this.apiGetLatest("page", `/page?url=${encodeURIComponent(this.pageUrl)}&${c(this, g, T)}`);
      if (!e.ok) throw new Error(`HTTP ${e.status}`);
      const i = await e.json();
      if (t !== c(this, nt)) return;
      this._page = i, this._loadState = "loaded";
    } catch (e) {
      if (t !== c(this, nt)) return;
      this._errorMessage = e instanceof Error ? e.message : "Unknown error", this._loadState = "error";
    }
  }
}, _s = async function() {
  const t = ++_(this, V)._;
  if (this._visitsError = "", !this.pageUrl || !c(this, g, ae)) {
    this._visits = null;
    return;
  }
  this._visitsLoading = !0;
  try {
    const e = await this.apiGetLatest("visits-over-time", `/visits-over-time?url=${encodeURIComponent(this.pageUrl)}&${c(this, g, T)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, V)) return;
    this._visits = i;
  } catch (e) {
    if (t !== c(this, V)) return;
    this._visitsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, V) && (this._visitsLoading = !1);
  }
}, bs = async function() {
  const t = ++_(this, j)._;
  if (this._sourcesError = "", !this.pageUrl) {
    this._sources = null;
    return;
  }
  this._sourcesLoading = !0;
  try {
    const e = await this.apiGetLatest("sources", `/sources?url=${encodeURIComponent(this.pageUrl)}&${c(this, g, T)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, j)) return;
    this._sources = i;
  } catch (e) {
    if (t !== c(this, j)) return;
    this._sourcesError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, j) && (this._sourcesLoading = !1);
  }
}, G = new WeakMap(), ys = async function() {
  const t = ++_(this, G)._;
  if (this._goalsError = "", !this.pageUrl) {
    this._goals = null;
    return;
  }
  this._goalsLoading = !0;
  try {
    const e = await this.apiGetLatest("goals", `/goals?url=${encodeURIComponent(this.pageUrl)}&${c(this, g, T)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, G)) return;
    this._goals = i;
  } catch (e) {
    if (t !== c(this, G)) return;
    this._goalsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, G) && (this._goalsLoading = !1);
  }
}, xs = function() {
  const t = a`<h3>Goals</h3>`;
  return this._goalsError ? a`${t}<p class="error">Could not load goals: ${this._goalsError}</p>` : this._goals ? a`${t}<content-intelligence-goals page .goals=${this._goals} ?loading=${this._goalsLoading}></content-intelligence-goals>` : a`${t}<p class="muted goals-loading">Loading goals&hellip; the first time for a page can take up to a minute while Matomo processes it.</p>`;
}, W = new WeakMap(), ws = async function() {
  const t = ++_(this, W)._;
  if (this._eventsError = "", !this.pageUrl) {
    this._events = null;
    return;
  }
  this._eventsLoading = !0;
  try {
    const e = await this.apiGetLatest("events", `/events?url=${encodeURIComponent(this.pageUrl)}&${c(this, g, T)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, W)) return;
    this._events = i;
  } catch (e) {
    if (t !== c(this, W)) return;
    this._eventsError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, W) && (this._eventsLoading = !1);
  }
}, Ss = function() {
  const t = a`<h3>Events</h3>`;
  return this._eventsError ? a`${t}<p class="error">Could not load events: ${this._eventsError}</p>` : this._events ? a`${t}<content-intelligence-events page .events=${this._events} ?loading=${this._eventsLoading}></content-intelligence-events>` : a`${t}<p class="muted events-loading">Loading events&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, I = new WeakMap(), Es = async function() {
  const t = ++_(this, I)._;
  if (this._audienceError = "", !this.pageUrl) {
    this._audience = null;
    return;
  }
  this._audienceLoading = !0;
  try {
    const e = await this.apiGetLatest("audience", `/audience?url=${encodeURIComponent(this.pageUrl)}&${c(this, g, T)}`);
    if (!e.ok) throw new Error(`HTTP ${e.status}`);
    const i = await e.json();
    if (t !== c(this, I)) return;
    this._audience = i;
  } catch (e) {
    if (t !== c(this, I)) return;
    this._audienceError = e instanceof Error ? e.message : "Unknown error";
  } finally {
    t === c(this, I) && (this._audienceLoading = !1);
  }
}, ks = function() {
  const t = a`<h3>Devices and locations</h3>`;
  return this._audienceError ? a`${t}<p class="error">Could not load devices and locations: ${this._audienceError}</p>` : this._audience ? a`${t}<content-intelligence-audience page .audience=${this._audience} ?loading=${this._audienceLoading}></content-intelligence-audience>` : a`${t}<p class="muted audience-loading">Loading devices and locations&hellip; the first time for a page can take a while as Matomo processes it.</p>`;
}, M = new WeakMap(), oe = async function() {
  const t = ++_(this, M)._;
  if (this._flowRequested = !0, this._flowError = "", !!this.pageUrl) {
    this._flowLoading = !0;
    try {
      const e = await this.apiGetLatest("page-flow", `/page-flow?url=${encodeURIComponent(this.pageUrl)}&${c(this, g, T)}`);
      if (!e.ok) {
        const o = await e.json().catch(() => null);
        throw new Error((o == null ? void 0 : o.detail) ?? `HTTP ${e.status}`);
      }
      const i = await e.json();
      if (t !== c(this, M)) return;
      this._flow = i;
    } catch (e) {
      if (t !== c(this, M)) return;
      this._flowError = e instanceof Error ? e.message : "Unknown error";
    } finally {
      t === c(this, M) && (this._flowLoading = !1);
    }
  }
}, As = function() {
  const t = a`<h3>Page flow</h3>`;
  return this._flowRequested ? this._flowError ? a`${t}<p class="error flow-error">Could not load the page flow: ${this._flowError}</p>` : this._flow ? a`${t}<content-intelligence-page-flow .flow=${this._flow} ?loading=${this._flowLoading}></content-intelligence-page-flow>` : a`${t}<p class="muted flow-loading">Loading the page flow&hellip; this can take up to half a minute.</p>` : a`${t}
        <p class="muted flow-intro">Where visitors came from and went next. Matomo works this out from raw visit data, which can take up to half a minute for a long period.</p>
        <button class="show-flow" @click=${() => h(this, g, oe).call(this)}>Show page flow</button>`;
}, Ls = function() {
  const t = a`<h3>Where visitors came from</h3>`;
  return this._sourcesError ? a`${t}<p class="error">Could not load traffic sources: ${this._sourcesError}</p>` : this._sources ? a`${t}
      <content-intelligence-sources entry-page .sources=${this._sources} ?loading=${this._sourcesLoading}></content-intelligence-sources>` : a`${t}<p class="muted sources-loading">Loading traffic sources&hellip; the first time for a page can take a few seconds.</p>`;
}, Ps = function() {
  return c(this, g, ae) ? this._visitsError ? a`<p class="error">Could not load visits over time: ${this._visitsError}</p>` : this._visits ? a`<h3>Visits per day</h3>
      <content-intelligence-visits-chart .series=${this._visits} ?loading=${this._visitsLoading}></content-intelligence-visits-chart>` : a`<p class="muted">Loading visits over time&hellip;</p>` : "";
}, /** The badge with every reason visible, no click needed; NotEnoughData is shown as such, never as healthy. */
ne = function(t) {
  return t ? a`
      <div class="page-status">
        ${os(t.level)}
        <ul class="status-reasons">
          ${t.reasons.map((e) => a`<li data-code=${e.code}>${e.text}</li>`)}
        </ul>
      </div>
    ` : "";
}, Ts = function(t) {
  const e = t.previous ?? void 0;
  return [
    { label: "Page views", value: t.pageViews, previous: e == null ? void 0 : e.pageViews, kind: "count" },
    { label: "Visits", value: t.visits, previous: e == null ? void 0 : e.visits, kind: "count" },
    { label: "Bounce rate", value: t.bounceRate, previous: e == null ? void 0 : e.bounceRate, kind: "rate" },
    { label: "Avg. time on page", value: t.avgTimeOnPageSeconds, previous: e == null ? void 0 : e.avgTimeOnPageSeconds, kind: "duration" },
    { label: "Exit rate", value: t.exitRate, previous: e == null ? void 0 : e.exitRate, kind: "rate" }
  ];
}, Us = function() {
  return this.pageUrl === void 0 ? a`<p class="muted">Loading page&hellip;</p>` : this.pageUrl === "" ? a`<p class="muted no-url">Publish this page to see its analytics.</p>` : a`
      <p class="muted page-url">${this.pageUrl}</p>
      ${this.siteName ? a`<p class="muted site-name">Site: ${this.siteName}</p>` : ""}
      ${Qe(this._period, this._range, (t) => this._period = t, (t) => this._range = t)}
      ${this._loadState === "loading" ? a`<p class="muted">Loading analytics&hellip;</p>` : this._loadState === "error" ? a`<p class="error">Could not load analytics: ${this._errorMessage}</p>` : this._page.hasData ? a`
            ${h(this, g, ne).call(this, this._page.status)}
            ${this._page.previous ? a`<p class="muted compare-note">${ts(this._period, this._range)}</p>` : ""}
            ${is(h(this, g, Ts).call(this, this._page))}
            ${h(this, g, Ps).call(this)}
            ${h(this, g, Ls).call(this)}
            ${h(this, g, xs).call(this)}
            ${h(this, g, Ss).call(this)}
            ${h(this, g, ks).call(this)}
            ${h(this, g, As).call(this)}
          ` : a`${h(this, g, ne).call(this, this._page.status)}<p class="muted no-data">No analytics for this page in this period.</p>`}
    `;
}, Tt.properties = {
  ...ut.properties,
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
}, Tt.styles = [
  as,
  ns,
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
let re = Tt;
const H = [
  { key: "visits", label: "Visits", color: "var(--ci-series-1, #2a78d6)" },
  { key: "pageViews", label: "Page views", color: "var(--ci-series-2, #eb6834)" }
], wt = 220, y = { top: 12, right: 56, bottom: 28, left: 48 }, ui = 14;
function di(r) {
  const [s, t, e, i, o] = r.split(/[-T:]/).map(Number);
  return new Date(s, t - 1, e, i, o);
}
function pt(r, s) {
  const t = di(r);
  return s === "hour" ? `${String(t.getHours()).padStart(2, "0")}:00` : t.toLocaleDateString(void 0, { day: "numeric", month: "short" });
}
function pi(r) {
  if (r <= 0) return { top: 4, step: 1 };
  const s = r / 4, t = 10 ** Math.floor(Math.log10(s)), e = [1, 2, 5, 10].map((i) => i * t).find((i) => i >= s);
  return { top: Math.ceil(r / e) * e, step: e };
}
function gi(r, s) {
  return s >= 1e4 && r > 0 ? `${Math.round(r / 1e3)}K` : r.toLocaleString();
}
var _t, z, Ms, Rs, Cs;
const Ut = class Ut extends x {
  constructor() {
    super();
    m(this, z);
    m(this, _t, new ResizeObserver(([t]) => this._width = Math.round(t.contentRect.width)));
    this.series = null, this.loading = !1, this._width = 0, this._active = null;
  }
  connectedCallback() {
    super.connectedCallback(), c(this, _t).observe(this);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), c(this, _t).disconnect();
  }
  willUpdate(t) {
    t.has("series") && (this._active = null);
  }
  render() {
    const t = this.series;
    if (!t) return a``;
    const e = t.points;
    if (e.every((d) => d.visits === 0 && d.pageViews === 0))
      return a`<p class="muted no-visits">No visits in this period.</p>`;
    const i = Math.max(this._width, 280), o = i - y.left - y.right, n = wt - y.top - y.bottom, { top: l, step: p } = pi(Math.max(...e.map((d) => Math.max(d.visits, d.pageViews)))), f = (d) => y.top + n - d / l * n, $ = (d) => h(this, z, Ms).call(this, d, e.length, o), v = Array.from({ length: Math.round(l / p) + 1 }, (d, S) => S * p), w = Math.max(1, Math.ceil(e.length / Math.max(2, Math.floor(o / 64)))), k = e.map((d, S) => ({ i: S, text: pt(d.start, t.interval) })).filter(({ i: d }) => d % w === 0), P = e[e.length - 1], qt = H.map((d) => ({ ...d, value: P[d.key], y: f(P[d.key]) })), zs = Math.abs(qt[0].y - qt[1].y) >= ui, A = this._active, we = t.interval === "hour" ? "hour" : "day", Se = (d) => e.reduce((S, Bt) => S + Bt[d], 0).toLocaleString(), Os = `Visits and page views per ${we}, ${pt(e[0].start, t.interval)} to ${pt(P.start, t.interval)}: ${Se("visits")} visits and ${Se("pageViews")} page views in total. Use the arrow keys to read each ${we}.`, Hs = A === null ? 0 : Math.min(Math.max($(A) + 12, 0), i - 150);
    return a`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <div class="legend">
          ${H.map((d) => a`<span><span class="key" style="background:${d.color}"></span>${d.label}</span>`)}
        </div>
        <svg width=${i} height=${wt} role="img" tabindex="0" aria-label=${Os}
          @pointermove=${(d) => h(this, z, Rs).call(this, d, e.length, o)}
          @pointerleave=${() => this._active = null}
          @keydown=${(d) => h(this, z, Cs).call(this, d, e.length)}
          @blur=${() => this._active = null}>
          ${v.map((d) => Y`
            <line class="grid" x1=${y.left} x2=${y.left + o} y1=${f(d)} y2=${f(d)}></line>
            <text class="axis-text" x=${y.left - 8} y=${f(d)} text-anchor="end" dominant-baseline="middle">${gi(d, l)}</text>
          `)}
          ${k.map(({ i: d, text: S }) => Y`
            <text class="axis-text x-label" x=${$(d)} y=${wt - 8} text-anchor="middle">${S}</text>
          `)}
          ${[...H].reverse().map((d) => Y`
            <polyline class="line line-${d.key}" fill="none" stroke=${d.color} stroke-width="2"
              stroke-linejoin="round" stroke-linecap="round"
              points=${e.map((S, Bt) => `${$(Bt)},${f(S[d.key])}`).join(" ")}></polyline>
          `)}
          ${zs ? qt.map((d) => Y`
            <text class="end-label" x=${$(e.length - 1) + 8} y=${d.y} dominant-baseline="middle">${d.value.toLocaleString()}</text>
          `) : ""}
          ${A === null ? "" : Y`
            <line class="crosshair" x1=${$(A)} x2=${$(A)} y1=${y.top} y2=${y.top + n}></line>
            ${H.map((d) => Y`<circle class="dot" cx=${$(A)} cy=${f(e[A][d.key])} r="4" fill=${d.color}></circle>`)}
          `}
          <rect x=${y.left - 8} y="0" width=${o + 16} height=${wt} fill="transparent"></rect>
        </svg>
        ${A === null ? "" : a`
          <div class="tooltip" style="left:${Hs}px; top:${y.top + 24}px" role="status">
            <div>${pt(e[A].start, t.interval)}</div>
            ${H.map((d) => a`
              <div><span class="key" style="background:${d.color}"></span><strong>${e[A][d.key].toLocaleString()}</strong> ${d.label}</div>
            `)}
          </div>
        `}
      </div>
      <details>
        <summary>Show figures</summary>
        <table>
          <thead><tr><th>${t.interval === "hour" ? "Hour" : "Day"}</th>${H.map((d) => a`<th>${d.label}</th>`)}</tr></thead>
          <tbody>
            ${e.map((d) => a`<tr><td>${pt(d.start, t.interval)}</td>${H.map((S) => a`<td>${d[S.key].toLocaleString()}</td>`)}</tr>`)}
          </tbody>
        </table>
      </details>
    `;
  }
};
_t = new WeakMap(), z = new WeakSet(), Ms = function(t, e, i) {
  return y.left + (e === 1 ? i / 2 : t / (e - 1) * i);
}, Rs = function(t, e, i) {
  const o = t.currentTarget.getBoundingClientRect().left, n = e === 1 ? 0 : (t.clientX - o - y.left) / i;
  this._active = Math.max(0, Math.min(e - 1, Math.round(n * (e - 1))));
}, Cs = function(t, e) {
  const i = { ArrowRight: 1, ArrowLeft: -1 };
  if (t.key === "Home") this._active = 0;
  else if (t.key === "End") this._active = e - 1;
  else if (t.key in i) this._active = Math.max(0, Math.min(e - 1, (this._active ?? -i[t.key]) + i[t.key]));
  else if (t.key === "Escape") this._active = null;
  else return;
  t.preventDefault();
}, Ut.properties = {
  series: { attribute: !1 },
  loading: { type: Boolean },
  _width: { state: !0 },
  _active: { state: !0 }
}, Ut.styles = E`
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
let le = Ut;
const Ns = {
  search: "Search engines",
  direct: "Direct",
  websites: "Websites",
  social: "Social networks",
  aiassistants: "AI assistants",
  campaigns: "Campaigns",
  other: "Other"
};
var lt, At;
const Mt = class Mt extends x {
  constructor() {
    super();
    m(this, lt);
    this.sources = null, this.loading = !1, this.entryPage = !1;
  }
  render() {
    const t = this.sources;
    if (!t) return a``;
    if (t.totalVisits === 0)
      return a`<p class="muted no-sources">${this.entryPage ? "No visits started on this page in this period." : "No visits in this period."}</p>`;
    const e = [...t.channels].sort((n, l) => l.visits - n.visits), i = Math.max(...e.map((n) => n.visits)), o = (n) => `${n.toLocaleString()} ${n === 1 ? "visit" : "visits"}`;
    return a`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">${this.entryPage ? `${o(t.totalVisits)} started on this page.` : `${o(t.totalVisits)} in total.`}</p>
        <ul class="channels" aria-label="Visits by channel">
          ${e.map(
      (n) => a`
              <li class="channel" data-channel=${n.channel}>
                <span class="name">${Ns[n.channel]}</span>
                <span class="track" aria-hidden="true">
                  <span class="bar ${n.visits === 0 ? "zero" : ""}" style="display:block; width:${n.visits / i * 100}%"></span>
                </span>
                <span class="figure"><strong>${n.share.toFixed(1)}%</strong> <span class="count">(${n.visits.toLocaleString()})</span></span>
              </li>
            `
    )}
        </ul>
        <div class="lists">
          ${h(this, lt, At).call(this, "Top websites", "websites", t.websites, "No visits from other websites in this period.")}
          ${h(this, lt, At).call(this, "Campaigns", "campaigns", t.campaigns, "No campaign visits in this period.")}
          ${t.aiAssistantsAvailable === !1 ? a`<section class="ai-assistants"><h4>AI assistants</h4>
                <p class="muted empty ai-unavailable">Not reported by this Matomo (AI assistants need Matomo 5.5 or later).</p></section>` : t.aiAssistants ? h(this, lt, At).call(this, "AI assistants", "ai-assistants", t.aiAssistants, "No visits from AI assistants in this period.") : ""}
        </div>
      </div>
    `;
  }
};
lt = new WeakSet(), At = function(t, e, i, o) {
  return a`
      <section class=${e}>
        <h4>${t}</h4>
        ${i.length === 0 ? a`<p class="muted empty">${o}</p>` : a`<ol>
              ${i.map((n) => a`<li><span class="name">${n.name}</span><span class="visits">${n.visits.toLocaleString()}</span></li>`)}
            </ol>`}
      </section>
    `;
}, Mt.properties = {
  sources: { attribute: !1 },
  loading: { type: Boolean },
  entryPage: { type: Boolean, attribute: "entry-page" }
}, Mt.styles = E`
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
let ce = Mt;
const qe = "Set them up in Matomo under Goals → Manage goals to see their conversions here.", Be = (r) => r.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), Rt = class Rt extends x {
  constructor() {
    super(), this.goals = null, this.loading = !1, this.page = !1;
  }
  render() {
    var i;
    const s = this.goals;
    if (!s) return a``;
    if (!s.configured && s.goals.length === 0)
      return a`<p class="muted no-goals">No goals are set up in Matomo for this site. ${qe}</p>`;
    const t = s.goals.some((o) => o.revenue > 0), e = N({ value: s.conversions, previous: (i = s.previous) == null ? void 0 : i.conversions, kind: "count" });
    return a`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        ${this.page ? a`<p class="muted attribution">Conversions in visits that viewed this page: a conversion counts for every page its visit viewed.</p>` : ""}
        ${this.page && s.conversions === 0 ? a`<p class="muted no-conversions">No conversions in visits that viewed this page in this period.</p>` : a`
              <p class="summary">
                <strong>${s.conversions.toLocaleString()}</strong> ${s.conversions === 1 ? "conversion" : "conversions"}${e}
                <span class="muted">&middot; ${s.conversionRate.toFixed(2)}% conversion rate${s.revenue > 0 ? a` &middot; ${Be(s.revenue)} revenue` : ""}</span>
              </p>
              <table class="goals">
                <thead>
                  <tr>
                    <th>Goal</th>
                    <th class="numeric">Conversions</th>
                    <th class="numeric">Conversion rate</th>
                    ${t ? a`<th class="numeric">Revenue</th>` : ""}
                  </tr>
                </thead>
                <tbody>
                  ${s.goals.map(
      (o) => a`
                      <tr data-goal=${o.id}>
                        <td class="name">${o.name}</td>
                        <td class="numeric">${o.conversions.toLocaleString()}${N({ value: o.conversions, previous: o.previousConversions, kind: "count" })}</td>
                        <td class="numeric">${o.conversionRate.toFixed(2)}%</td>
                        ${t ? a`<td class="numeric">${Be(o.revenue)}</td>` : ""}
                      </tr>
                    `
    )}
                </tbody>
              </table>
            `}
        ${s.configured ? "" : a`<p class="muted no-goals-hint">No other goals are set up in Matomo for this site. ${qe}</p>`}
      </div>
    `;
  }
};
Rt.properties = {
  goals: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Rt.styles = E`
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
let he = Rt;
const fi = "Events come from Matomo event tracking, for example a form's submit sent as category Form, action Submit.", Ct = class Ct extends x {
  constructor() {
    super(), this.events = null, this.loading = !1, this.page = !1;
  }
  render() {
    var o, n;
    const s = this.events;
    if (!s) return a``;
    const t = (l) => a`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${l}</div>`;
    if (s.total === 0)
      return t(
        this.page ? a`<p class="muted no-events">No events were sent from this page in this period.</p>` : a`<p class="muted no-events">No events were recorded in this period. ${fi}</p>`
      );
    const e = s.events.some((l) => l.value > 0), i = s.highlightCategories;
    return t(a`
      ${this.page ? a`<p class="muted attribution">Events sent from this page.</p>` : ""}
      <p class="summary">
        <strong>${s.total.toLocaleString()}</strong> ${s.total === 1 ? "event" : "events"}${N({ value: s.total, previous: (o = s.previous) == null ? void 0 : o.total, kind: "count" })}
        ${i.length > 0 ? a`<span class="highlighted-total"
              >&middot; <strong>${s.highlightedEvents.toLocaleString()}</strong> ${i.join(", ")}${N({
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
            ${e ? a`<th class="numeric">Value</th>` : ""}
          </tr>
        </thead>
        <tbody>
          ${s.events.map(
      (l) => a`
              <tr class=${l.highlighted ? "highlighted" : ""} data-event=${`${l.category}/${l.action}`}>
                <td class="category">${l.category}${l.highlighted ? a`<span class="tag">conversion-like</span>` : ""}</td>
                <td class="action">${l.action}</td>
                <td class="numeric">${l.events.toLocaleString()}${N({ value: l.events, previous: l.previousEvents, kind: "count" })}</td>
                <td class="numeric">${l.visits.toLocaleString()}</td>
                ${e ? a`<td class="numeric">${l.value.toLocaleString()}</td>` : ""}
              </tr>
            `
    )}
        </tbody>
      </table>
      ${s.names.length > 0 ? a`
            <h4>Top event names</h4>
            <table class="names">
              <thead>
                <tr>
                  <th>Name</th>
                  <th class="numeric">Events</th>
                </tr>
              </thead>
              <tbody>
                ${s.names.map((l) => a`<tr><td>${l.name}</td><td class="numeric">${l.events.toLocaleString()}</td></tr>`)}
              </tbody>
            </table>
          ` : ""}
    `);
  }
};
Ct.properties = {
  events: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Ct.styles = E`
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
let ue = Ct;
const mi = "Turn it on in Matomo under Administration → Websites → Manage: edit the site and enable Site search, with the query parameter your search page uses (for example q).";
var bt, pe;
const Nt = class Nt extends x {
  constructor() {
    super();
    m(this, bt);
    this.search = null, this.loading = !1;
  }
  render() {
    var i, o;
    const t = this.search;
    if (!t) return a``;
    const e = (n) => a`<div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>${n}</div>`;
    return t.enabled ? t.searches === 0 ? e(a`<p class="muted no-searches">No searches on the site in this period.</p>`) : e(a`
      <p class="summary">
        <strong>${t.searches.toLocaleString()}</strong> ${t.searches === 1 ? "search" : "searches"}${N({ value: t.searches, previous: (i = t.previous) == null ? void 0 : i.searches, kind: "count" })}
        <span class="muted no-result-total"
          >&middot; ${t.noResultSearches.toLocaleString()} found nothing${N({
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
          ${h(this, bt, pe).call(this, "keywords", t.keywords)}
        </section>
        <section>
          <h4>Searches that found nothing</h4>
          <p class="muted">Possible content gaps: visitors looked for these and got no results.</p>
          ${t.noResultKeywords.length > 0 ? h(this, bt, pe).call(this, "no-results", t.noResultKeywords) : a`<p class="muted none-without-results">Every search found something in this period.</p>`}
        </section>
        <section>
          <h4>Pages opened after a search</h4>
          <p class="muted">Where searching visitors went next.</p>
          ${t.pagesAfterSearch === null ? a`<p class="muted pages-unavailable">Matomo couldn't report the pages opened after a search for this period.</p>` : t.pagesAfterSearch.length === 0 ? a`<p class="muted">No pages were opened after a search in this period.</p>` : a`
                <table class="pages-after">
                  <thead>
                    <tr>
                      <th>Page title</th>
                      <th class="numeric">After a search</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${t.pagesAfterSearch.map(
      (n) => a`<tr><td class="title">${n.title}</td><td class="numeric">${n.visits.toLocaleString()}</td></tr>`
    )}
                  </tbody>
                </table>
              `}
        </section>
      </div>
    `) : e(a`<p class="muted search-off">Site search tracking is off in Matomo for this site. ${mi}</p>`);
  }
};
bt = new WeakSet(), pe = function(t, e) {
  return a`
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
    (i) => a`<tr>
              <td class="keyword">${i.keyword}</td>
              <td class="numeric">${i.searches.toLocaleString()}</td>
              <td class="numeric">${Math.round(i.exitRate)}%</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, Nt.properties = {
  search: { attribute: !1 },
  loading: { type: Boolean }
}, Nt.styles = E`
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
let de = Nt;
var yt, fe;
const zt = class zt extends x {
  constructor() {
    super();
    m(this, yt);
    this.flow = null, this.loading = !1;
  }
  render() {
    const t = this.flow;
    if (!t) return a``;
    if (!t.hasData) return a`<p class="muted no-flow">No views of this page in this period, so there is no flow to show.</p>`;
    const e = (l) => ({ kind: "Page", label: l.label === "Others" ? "Other pages" : l.label, count: l.count }), i = (l) => ({ kind: "Site search", label: l.label === "Others" ? "Other searches" : l.label, count: l.count }), o = [
      ...t.previousPages.map(e),
      ...t.entrySources.map((l) => ({ kind: "From outside", label: Ns[l.channel] ?? l.channel, count: l.visits })),
      ...t.previousSiteSearches.map(i)
    ].sort((l, p) => p.count - l.count), n = [
      ...t.followingPages.map(e),
      ...t.followingSiteSearches.map(i),
      ...t.outlinks.map((l) => ({ kind: "Link", label: l.label === "Others" ? "Other links" : l.label, count: l.count })),
      ...t.downloads.map((l) => ({ kind: "Download", label: l.label === "Others" ? "Other downloads" : l.label, count: l.count })),
      ...t.exits > 0 ? [{ kind: "Left", label: "Left the site", count: t.exits }] : []
    ].sort((l, p) => p.count - l.count);
    return a`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="summary">
          <strong>${t.pageViews.toLocaleString()}</strong> ${t.pageViews === 1 ? "view" : "views"}:
          ${t.entries.toLocaleString()} started the visit here, ${t.exits.toLocaleString()} ended it here${t.loops > 0 ? a`, ${t.loops.toLocaleString()} ${t.loops === 1 ? "reload" : "reloads"}` : ""}.
        </p>
        <div class="columns">
          <section>
            <h4>Came from</h4>
            ${h(this, yt, fe).call(this, "came-from", o, "Nothing recorded.")}
          </section>
          <section>
            <h4>Went next</h4>
            ${h(this, yt, fe).call(this, "went-next", n, "Nothing recorded.")}
          </section>
        </div>
      </div>
    `;
  }
};
yt = new WeakSet(), fe = function(t, e, i) {
  return e.length === 0 ? a`<p class="muted">${i}</p>` : a`
      <table class=${t}>
        <tbody>
          ${e.map(
    (o) => a`<tr>
              <td class="kind">${o.kind}</td>
              <td class="label">${o.label}</td>
              <td class="numeric">${o.count.toLocaleString()}</td>
            </tr>`
  )}
        </tbody>
      </table>
    `;
}, zt.properties = {
  flow: { attribute: !1 },
  loading: { type: Boolean }
}, zt.styles = E`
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
let ge = zt;
var R, J;
const Ot = class Ot extends x {
  constructor() {
    super();
    m(this, R);
    this.audience = null, this.loading = !1, this.page = !1;
  }
  render() {
    const t = this.audience;
    return t ? t.visits === 0 ? a`<p class="muted no-visits">${this.page ? "No visits viewed this page in this period." : "No visits in this period."}</p>` : a`
      <div class="frame ${this.loading ? "loading" : ""}" aria-busy=${this.loading}>
        <p class="muted total">
          Share of ${t.visits.toLocaleString()} ${t.visits === 1 ? "visit" : "visits"}${this.page ? " that viewed this page" : ""}.
        </p>
        <div class="groups">
          <div class="devices">
            ${h(this, R, J).call(this, "Device type", "device-types", t.deviceTypes)}
            ${h(this, R, J).call(this, "Browser", "browsers", t.browsers)}
            ${h(this, R, J).call(this, "Operating system", "operating-systems", t.operatingSystems)}
          </div>
          <div class="locations">
            ${h(this, R, J).call(this, "Country", "countries", t.countries.map((e) => ({ label: e.name, visits: e.visits, share: e.share })))}
            ${h(this, R, J).call(this, "Region", "regions", t.regions)}
          </div>
        </div>
      </div>
    ` : a``;
  }
};
R = new WeakSet(), J = function(t, e, i) {
  if (i.length === 0) return "";
  const o = Math.max(...i.map((n) => n.visits));
  return a`
      <section class=${e}>
        <h4>${t}</h4>
        <ul aria-label=${t}>
          ${i.map(
    (n) => a`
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
}, Ot.properties = {
  audience: { attribute: !1 },
  loading: { type: Boolean },
  page: { type: Boolean }
}, Ot.styles = E`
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
let me = Ot;
customElements.get("content-intelligence-visits-chart") || customElements.define("content-intelligence-visits-chart", le);
customElements.get("content-intelligence-sources") || customElements.define("content-intelligence-sources", ce);
customElements.get("content-intelligence-goals") || customElements.define("content-intelligence-goals", he);
customElements.get("content-intelligence-events") || customElements.define("content-intelligence-events", ue);
customElements.get("content-intelligence-site-search") || customElements.define("content-intelligence-site-search", de);
customElements.get("content-intelligence-page-flow") || customElements.define("content-intelligence-page-flow", ge);
customElements.get("content-intelligence-audience") || customElements.define("content-intelligence-audience", me);
customElements.get("content-intelligence-dashboard") || customElements.define("content-intelligence-dashboard", Kt);
customElements.get("content-intelligence-page-insights") || customElements.define("content-intelligence-page-insights", re);
