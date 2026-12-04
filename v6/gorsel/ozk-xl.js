/* Özkanoğlu — fabrika kesim Excel'lerinin formül hesaplayıcısı (OZKXL).
 * Excel dosyalarındaki hücreler (değer + formül) v6/excel/model.json'dan gelir (build.py çıkarır).
 * Desteklenen: + - * / ^ & = <> < > <= >= %, IF OR AND NOT SUM ROUNDUP ROUNDDOWN ROUND TODAY ABS MIN MAX INT,
 * sayfa başvurusu ('Sayfa adı'!A1, Sayfa!A1, [1]Sayfa!A1), $ işaretleri, aralık (A1:B5).
 * Boş hücre sayıda 0, metinde "" sayılır (Excel gibi). Hata değeri {e:'#DIV/0!'} olarak yayılır. */
(function (root) {
  'use strict';
  const ERR = (e) => ({ e });
  const isErr = (v) => v && typeof v === 'object' && 'e' in v;
  const colNum = (s) => { let n = 0; for (const ch of s) n = n * 26 + (ch.charCodeAt(0) - 64); return n; };
  const colStr = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };

  // ---- tokenizer
  function tokenize(src) {
    const t = []; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t') { i++; continue; }
      if (c === '"') { let j = i + 1, s = ''; for (;;) { if (j >= src.length) break; if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; } s += src[j++]; } t.push({ k: 'str', v: s }); i = j + 1; continue; }
      const num = /^(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)/.exec(src.slice(i));
      // başvuru: [1]Sayfa!A1, 'Sayfa'!A1, Sayfa!A1, $A$1, A1:B2
      const ref = /^(?:\[\d+\])?(?:'((?:[^']|'')+)'!|([A-Za-z_À-ɏ][\w.À-ɏ]*)!)?(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?/.exec(src.slice(i));
      if (ref && !(num && num[0].length >= ref[0].length) && !/^[A-Za-z_]+\(/.test(src.slice(i, i + ref[0].length + 1).replace(/\$/g, '')) ) {
        const sheet = ref[1] != null ? ref[1].replace(/''/g, "'") : ref[2] != null ? ref[2] : null;
        t.push({ k: 'ref', sheet, a: ref[3].replace(/\$/g, ''), b: ref[4] ? ref[4].replace(/\$/g, '') : null }); i += ref[0].length; continue;
      }
      if (num) { t.push({ k: 'num', v: parseFloat(num[0]) }); i += num[0].length; continue; }
      const id = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
      if (id) { t.push({ k: 'id', v: id[0].toUpperCase() }); i += id[0].length; continue; }
      const er = /^#(?:REF!|N\/A|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!)/.exec(src.slice(i));
      if (er) { t.push({ k: 'err', v: er[0] }); i += er[0].length; continue; }
      const two = src.slice(i, i + 2);
      if (two === '<=' || two === '>=' || two === '<>') { t.push({ k: 'op', v: two }); i += 2; continue; }
      if ('+-*/^&=<>(),;%:'.includes(c)) { t.push({ k: c === ';' ? 'op' : 'op', v: c === ';' ? ',' : c }); i++; continue; }
      throw new Error('Formül okunamadı: ' + src + ' @' + i);
    }
    return t;
  }

  // ---- parser → AST
  function parse(src) {
    const t = tokenize(src); let p = 0;
    const peek = () => t[p], take = () => t[p++];
    const isOp = (v) => t[p] && t[p].k === 'op' && t[p].v === v;
    function cmp() { let l = cat(); while (t[p] && t[p].k === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(t[p].v)) { const o = take().v; l = { o, l, r: cat() }; } return l; }
    function cat() { let l = add(); while (isOp('&')) { take(); l = { o: '&', l, r: add() }; } return l; }
    function add() { let l = mul(); while (isOp('+') || isOp('-')) { const o = take().v; l = { o, l, r: mul() }; } return l; }
    function mul() { let l = pow(); while (isOp('*') || isOp('/')) { const o = take().v; l = { o, l, r: pow() }; } return l; }
    function pow() { let l = un(); while (isOp('^')) { take(); l = { o: '^', l, r: un() }; } return l; }
    function un() { if (isOp('-')) { take(); return { o: 'neg', l: un() }; } if (isOp('+')) { take(); return un(); } return pct(); }
    function pct() { let x = prim(); while (isOp('%')) { take(); x = { o: '/', l: x, r: { n: 100 } }; } return x; }
    function prim() {
      const k = take(); if (!k) throw new Error('Eksik formül: ' + src);
      if (k.k === 'num') return { n: k.v };
      if (k.k === 'str') return { s: k.v };
      if (k.k === 'ref') return { ref: k };
      if (k.k === 'err') return { er: k.v };
      if (k.k === 'op' && k.v === '(') { const e = cmp(); take(); return e; }
      if (k.k === 'id') {
        if (isOp('(')) { take(); const args = []; if (!isOp(')')) { for (;;) { if (isOp(',') ) { args.push(null); take(); continue; } args.push(cmp()); if (isOp(',')) { take(); if (isOp(')')) { args.push(null); break; } continue; } break; } } take(); return { f: k.v, args }; }
        if (k.v === 'TRUE') return { b: true }; if (k.v === 'FALSE') return { b: false };
        throw new Error('Bilinmeyen ad: ' + k.v + ' / ' + src);
      }
      throw new Error('Beklenmeyen: ' + JSON.stringify(k) + ' / ' + src);
    }
    const ast = cmp(); if (p < t.length) throw new Error('Fazla parça: ' + src); return ast;
  }

  // ---- değer dönüştürme (Excel kuralları)
  const toNum = (v) => { if (isErr(v)) return v; if (v == null || v === '') return 0; if (typeof v === 'boolean') return v ? 1 : 0; if (typeof v === 'number') return v; const n = Number(String(v).replace(',', '.')); return isNaN(n) ? ERR('#VALUE!') : n; };
  const toStr = (v) => (v == null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'number' ? String(+v.toPrecision(15)) : String(v));
  const toBool = (v) => { if (isErr(v)) return v; if (v == null || v === '') return false; if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; const s = String(v).toUpperCase(); if (s === 'TRUE') return true; if (s === 'FALSE') return false; return ERR('#VALUE!'); };
  const rnd = (x, d, mode) => { const f = Math.pow(10, d); const y = +(x * f).toPrecision(15); const a = Math.abs(y); const r = mode === 'up' ? Math.ceil(a - 1e-9) : mode === 'down' ? Math.floor(a + 1e-9) : Math.floor(a + 0.5 + 1e-9); return Math.sign(y) * r / f; };
  function compare(a, b, o) {
    if (isErr(a)) return a; if (isErr(b)) return b;
    const ta = a == null || a === '' ? (typeof b === 'string' ? 's' : typeof b === 'boolean' ? 'b' : 'n') : typeof a === 'string' ? 's' : typeof a === 'boolean' ? 'b' : 'n';
    const tb = b == null || b === '' ? (ta) : typeof b === 'string' ? 's' : typeof b === 'boolean' ? 'b' : 'n';
    let c;
    if (ta === tb) {
      if (ta === 's') { const x = toStr(a).toUpperCase(), y = toStr(b).toUpperCase(); c = x < y ? -1 : x > y ? 1 : 0; }
      else { const x = toNum(a), y = toNum(b); c = x < y ? -1 : x > y ? 1 : 0; }
    } else { const rank = { n: 0, s: 1, b: 2 }; c = rank[ta] < rank[tb] ? -1 : 1; }
    return o === '=' ? c === 0 : o === '<>' ? c !== 0 : o === '<' ? c < 0 : o === '>' ? c > 0 : o === '<=' ? c <= 0 : c >= 0;
  }

  // ---- çalışma kitabı
  function Book(cells, opts) {
    this.cells = cells; // { 'Sayfa!A1': değer | '=formül' }
    this.ast = {}; this.inputs = {}; this.cache = {}; this.opts = opts || {};
  }
  Book.prototype.set = function (sheet, addr, v) { this.inputs[sheet + '!' + addr] = v; this.cache = {}; return this; };
  Book.prototype.setMany = function (o) { for (const k in o) this.inputs[k] = o[k]; this.cache = {}; return this; };
  Book.prototype.raw = function (key) { return key in this.inputs ? this.inputs[key] : this.cells[key]; };
  Book.prototype.get = function (sheet, addr) { return this.val(sheet + '!' + addr); };
  Book.prototype.val = function (key) {
    if (key in this.cache) { const c = this.cache[key]; if (c === Book.BUSY) return ERR('#REF!'); return c; }
    const raw = this.raw(key);
    if (!(typeof raw === 'string' && raw[0] === '=')) return raw == null ? null : raw;
    this.cache[key] = Book.BUSY;
    let ast = this.ast[key];
    if (!ast) { try { ast = this.ast[key] = parse(raw.slice(1)); } catch (e) { ast = this.ast[key] = { err: String(e.message || e) }; } }
    let v; if (ast.err) v = ERR('#NAME?'); else { const sh = key.slice(0, key.lastIndexOf('!')); v = this.ev(ast, sh); if (Array.isArray(v)) v = v[0]; }
    this.cache[key] = v; return v;
  };
  Book.BUSY = { busy: 1 };
  Book.prototype.range = function (ref, sh) {
    const s = ref.sheet != null ? ref.sheet : sh;
    if (!ref.b) return [this.val(s + '!' + ref.a)];
    const m1 = /^([A-Z]+)(\d+)$/.exec(ref.a), m2 = /^([A-Z]+)(\d+)$/.exec(ref.b);
    const c1 = colNum(m1[1]), c2 = colNum(m2[1]), r1 = +m1[2], r2 = +m2[2], out = [];
    for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) out.push(this.val(s + '!' + colStr(c) + r));
    return out;
  };
  Book.prototype.ev = function (n, sh) {
    if ('n' in n) return n.n; if ('s' in n) return n.s; if ('b' in n) return n.b; if ('er' in n) return ERR(n.er);
    if (n.ref) { return n.ref.b ? this.range(n.ref, sh) : this.val((n.ref.sheet != null ? n.ref.sheet : sh) + '!' + n.ref.a); }
    if (n.f) return this.fn(n.f, n.args, sh);
    if (n.o === 'neg') { const x = toNum(this.ev(n.l, sh)); return isErr(x) ? x : -x; }
    const a = this.ev(n.l, sh), b = this.ev(n.r, sh);
    if (n.o === '&') { if (isErr(a)) return a; if (isErr(b)) return b; return toStr(a) + toStr(b); }
    if (['=', '<>', '<', '>', '<=', '>='].includes(n.o)) return compare(a, b, n.o);
    const x = toNum(a), y = toNum(b); if (isErr(x)) return x; if (isErr(y)) return y;
    switch (n.o) { case '+': return x + y; case '-': return x - y; case '*': return x * y; case '/': return y === 0 ? ERR('#DIV/0!') : x / y; case '^': return Math.pow(x, y); }
    return ERR('#N/A');
  };
  Book.prototype.fn = function (f, args, sh) {
    const E = (i) => (args[i] == null ? null : this.ev(args[i], sh));
    const flat = () => { const o = []; for (let i = 0; i < args.length; i++) { const v = E(i); if (Array.isArray(v)) o.push(...v.map((x) => ({ x, r: 1 }))); else o.push({ x: v, r: 0 }); } return o; };
    switch (f) {
      case 'IF': { const c = toBool(E(0)); if (isErr(c)) return c; if (c) return args.length > 1 ? (args[1] == null ? 0 : E(1)) : true; return args.length > 2 ? (args[2] == null ? 0 : E(2)) : false; }
      case 'AND': case 'OR': { let res = f === 'AND'; for (const { x, r } of flat()) { if (isErr(x)) return x; if (r && (x == null || typeof x === 'string')) continue; const b = toBool(x); if (isErr(b)) return b; if (f === 'AND' && !b) res = false; if (f === 'OR' && b) res = true; } return res; }
      case 'NOT': { const b = toBool(E(0)); return isErr(b) ? b : !b; }
      case 'SUM': { let s = 0; for (const { x, r } of flat()) { if (isErr(x)) return x; if (r) { if (typeof x === 'number') s += x; } else { const v = toNum(x); if (isErr(v)) return v; s += v; } } return s; }
      case 'MIN': case 'MAX': { const v = flat().map((o) => o.x).filter((x) => typeof x === 'number'); return v.length ? (f === 'MIN' ? Math.min(...v) : Math.max(...v)) : 0; }
      case 'ROUNDUP': case 'ROUNDDOWN': case 'ROUND': { const x = toNum(E(0)), d = args.length > 1 ? toNum(E(1)) : 0; if (isErr(x)) return x; if (isErr(d)) return d; return rnd(x, d, f === 'ROUNDUP' ? 'up' : f === 'ROUNDDOWN' ? 'down' : 'n'); }
      case 'INT': { const x = toNum(E(0)); return isErr(x) ? x : Math.floor(x); }
      case 'ABS': { const x = toNum(E(0)); return isErr(x) ? x : Math.abs(x); }
      case 'TODAY': { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 864e5); }
    }
    return ERR('#NAME?');
  };

  const API = { Book, parse, colNum, colStr, isErr };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.OZKXL = API;
})(typeof window !== 'undefined' ? window : globalThis);
