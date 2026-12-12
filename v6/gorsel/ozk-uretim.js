/* Özkanoğlu — Üretim föyü / iş emri (OZKU)
 * Fabrika kesim Excel'leri (ADO 770 Thermo Slide, ADO 880 HBSB, REHAU SYNEGO HST, SYNEGO SLIDE, INOVA) bu serilerde
 * kesim listesinin, cam net ölçülerinin ve bar optimizasyonunun kaynağıdır (kullanıcı kararı 04.12).
 * Diğer bütün doğramalar Vinesso'nun kendi hesabıyla kalır.
 * FİYATA DOKUNMAZ: yalnız optimizasyon (U2) ve cam sipariş listesi (zE) okur; teklif / maliyet hesabı aynı kalır.
 * Excel hücreleri (değer + formül) build sırasında M değişkenine gömülür (v6/excel/model.json); hesap OZKXL ile yapılır. */
(function () {
  'use strict'
  var X = window.OZKXL
  var M = __OZK_EXCEL__
  var OZ = window.OZKV || (window.OZKV = {})

  // ---------------------------------------------------------------- seri / şema → Excel sayfası
  // girdi hücreleri: genişlik W, yükseklik H (Vinesso dış ölçü), adet 1 (Vinesso poz adedi ile çarpar)
  function ado770(sheet) {
    return { s: sheet, inp: function (W, H) { var o = {}; o[sheet + '!I3'] = W; o[sheet + '!I4'] = H; o[sheet + '!H8'] = 1; return o } }
  }
  function hbsb(sheet) {
    return { s: sheet, inp: function (W, H) { var o = {}; o[sheet + '!F3'] = W; o[sheet + '!F4'] = H; o[sheet + '!F6'] = 36.5; o[sheet + '!F9'] = 1; return o } }
  }
  function hst3(sheet) {
    return { s: sheet, inp: function (W, H) { var o = {}; o[sheet + '!E18'] = W / 3; o[sheet + '!G18'] = W / 3; o[sheet + '!I18'] = W / 3; o[sheet + '!C24'] = H; return o } }
  }
  var SER = {
    THERMO_SLIDE_770: {
      x: '770', ado: true, name: 'ADOPEN 770 Thermo Slide', hw: 'Roto',
      sch: {
        '2_panel': ado770('Şema A Normal O.K'), '4_panel': ado770('Şema C Çift Kanat'),
        // a_top (' Şema A Üst Sabitli') bağlanmadı: Excel'de kanat dikey L21 '=I5-44+29+6' yatay ölçüyü kullanıyor (fabrikaya sorulacak)
        b_mid: ado770('Şema B Orta Hareketli'), b_side: ado770('Şema B Tek Hreketli 2 Sabit'), c_side: ado770('Şema C Yanlar Çift Kanat'),
      },
    },
    AKDENIZ_HEBESCHIEBE: {
      x: 'HBSB', ado: true, name: 'ADOPEN 880 Hebeschiebe', hw: 'Roto',
      sch: { '2_panel': hbsb('Şema A1-A2 Tek Kanat Hareketli'), '4_panel': hbsb('Şema D1 ( 2 Sabit 2 Hareket '), k2: hbsb('Şema B1-B2 Çift Kanat Hareketli'), b_mid: hbsb('Şema C1(2 Sabit 1 hareketli )') },
    },
    REHAU_SYNEGO_HST: {
      x: 'HST', name: 'REHAU SYNEGO HST', hw: 'Siegenia',
      col: function (ic, oc) { return { 'BASISDATEN!C19': !ic && !oc ? 1 : ic ? 3 : 2 } },
      sch: {
        '2_panel': { s: 'SI - A ', inp: function (W, H) { return { 'SI - A !E19': W / 2, 'SI - A !G19': W / 2, 'SI - A !C25': H } } },
        '4_panel': { s: 'SI - C', inp: function (W, H) { return { 'SI - C!E20': W / 4, 'SI - C!G20': W / 4, 'SI - C!I20': W / 4, 'SI - C!K20': W / 4, 'SI - C!C26': H } } },
        b_side: hst3('SI - A 3-teilig'), b_mid: hst3('SI - GA'), k3: hst3('SI - K 3-teilig'),
        k4: { s: 'SI - K', inp: function (W, H) { return { 'SI - K!E18': W / 4, 'SI - K!G18': W / 4, 'SI - K!I18': W / 4, 'SI - K!K18': W / 4, 'SI - K!C24': H } } },
        k2: { s: 'SI - D', inp: function (W, H) { return { 'SI - D!G31': W, 'SI - D!C23': H } } },
        f4: { s: 'SI - F', inp: function (W, H) { return { 'SI - F!G33': W, 'SI - F!C25': H } } },
      },
    },
    REHAU_SYNEGO_SLIDE: {
      x: 'SLIDE', name: 'REHAU SYNEGO SLIDE', hw: 'Roto',
      col: function (ic, oc, s) { var o = {}; o[s + '!D1'] = !ic && !oc ? 1 : ic && oc ? 3 : oc ? 2 : 4; return o },
      sch: {
        '2_panel': { s: 'ROTO - A', inp: function (W, H) { return { 'ROTO - A!E28': W / 2, 'ROTO - A!G28': W / 2, 'ROTO - A!C34': H } } },
        a_kc: { s: 'ROTO - A mit KC', inp: function (W, H) { return { 'ROTO - A mit KC!E26': W / 2, 'ROTO - A mit KC!G26': W / 2, 'ROTO - A mit KC!C32': H } } },
      },
    },
    REHAU_INOVA: {
      x: 'INOVA', name: 'REHAU INOVA', hw: 'Roto',
      sch: {
        '2_panel': { s: '2 BÖLMELİ', inp: function (W, H) { return { '2 BÖLMELİ!B6': W, '2 BÖLMELİ!B7': H } } },
        c_side: { s: '3 BÖLMELİ', inp: function (W, H) { return { '3 BÖLMELİ!B6': W, '3 BÖLMELİ!B7': H } } },
      },
    },
  }

  function isWhite(cat, k) {
    if (!k || k === 'WHITE') return true
    var c = cat && cat.colors && cat.colors[k]
    return !!(c && /^beyaz|^white/i.test(c.name || '') && !/kaplama|lamin|folyo/i.test(c.name || ''))
  }
  function colName(cat, k) {
    var c = cat && cat.colors && cat.colors[k]
    return (c && c.name) || k || 'Beyaz'
  }

  // poz için Excel planı (yoksa null → Vinesso standardı)
  function plan(pos, geo, cat) {
    if (!pos || !geo || !M) return null
    var cfg = SER[pos.series]
    if (!cfg) return null
    if (pos.coupledUnits && pos.coupledUnits.length) return null
    if (geo.shapeCategory && geo.shapeCategory !== 'rect') return null
    if (Number(pos.slideSashW) > 0) return null // v13.162: elle sürme bölmesi → fabrika Excel'i eşit böler, Vinesso standardı
    var scheme = pos.slideScheme || '2_panel'
    var sc = cfg.sch[scheme]
    if (!sc || !M[cfg.x] || !M[cfg.x].layout[sc.s]) return null
    var W = Math.round(geo.W), H = Math.round(geo.H)
    if (!(W > 0 && H > 0)) return null
    var inK = pos.color || 'WHITE', outK = pos.colorOutside || pos.color || 'WHITE'
    var ic = !isWhite(cat, inK), oc = !isWhite(cat, outK)
    var inp = sc.inp(W, H, pos)
    if (cfg.col) { var cc = cfg.col(ic, oc, sc.s); for (var k in cc) inp[k] = cc[k] }
    return { cfg: cfg, key: cfg.x, sheet: sc.s, scheme: scheme, W: W, H: H, inp: inp, ic: ic, oc: oc, inName: colName(cat, inK), outName: colName(cat, outK), series: pos.series }
  }

  // ---------------------------------------------------------------- Excel satırlarını oku
  var str = function (v) { return v == null || (typeof v === 'object') ? '' : String(v).replace(/\s+/g, ' ').trim() }
  var num = function (v) { return typeof v === 'number' && isFinite(v) ? v : null }
  var GLASS_DESC = /^(glas|glass)$|\bCAM\b.*(GENİŞLİK|YÜKSEKLİK)|Cam Ölçüsü/i
  function barFromNotes(notes) {
    for (var i = 0; i < notes.length; i++) {
      var m = /(\d+(?:[.,]\d+)?)\s*m\s*\/\s*(bar|stange|boy)/i.exec(notes[i])
      if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1000)
    }
    return 0
  }
  // Türkçe büyük İ/I küçük harfe doğru çevrilsin (JS /i bayrağı İ↔i eşlemez)
  function low(s) { return String(s || '').toLocaleLowerCase('tr-TR') }
  function kindOf(a) {
    var t = low(a.code + ' ' + a.desc), d = low(a.desc)
    if (a.glass) return 'glass'
    if (/conta(?!lı)|dichtung|seal|bürsten|brush/i.test(d) || /^34024-/.test(a.code)) return 'gasket'
    if (/destek sac|armierung|reinforcement/i.test(d) || /^3402[27]-/.test(a.code)) return 'steel'
    if (/alüminyum|\balm\b|alm\.|\balu\b|siegenia|\broto\b|schiene|bodenschwelle|aufbauprofil|step protection|ray prof/i.test(t) || /^AD ?16/.test(a.code)) return 'alu'
    return 'pvc'
  }
  function read(p) {
    var L = M[p.key].layout[p.sheet], c = L.cols
    var b = new X.Book(M[p.key].cells)
    b.setMany(p.inp)
    var g = function (k, r) { if (!c[k]) return null; var v = b.val(p.sheet + '!' + c[k] + r); return X.isErr(v) ? null : v }
    var arts = [], cur = null
    for (var r = L.hdr + 1; r <= L.end; r++) {
      var code = str(g('code', r)), desc = str(g('desc', r)), pos = str(g('pos', r)), dir = str(g('dir', r))
      var qty = num(g('qty', r)), len = num(g('len', r)), unit = str(g('unit', r))
      var ang = str(g('ang', r)) || [str(g('angL', r)), str(g('angR', r))].filter(Boolean).join(' / ')
      var junk = /^(NEU!|Vergl|Vergkl|richtlinie)/i.test(code)
      var isNew = false
      if (code && /^nach\b/i.test(code)) { cur = { code: 'ÇITA', desc: desc || 'Cam çıtası', bead: true }; isNew = true }
      else if (code && !junk && code !== '0') { cur = { code: code, desc: desc }; isNew = true }
      else if (GLASS_DESC.test(desc) && (!cur || !cur.glass || cur.desc !== desc)) { cur = { code: 'CAM', desc: desc }; isNew = true }
      else if (!code && desc && qty && len == null && !(cur && cur.glass)) { cur = { code: '', desc: desc }; isNew = true }
      if (isNew) {
        cur.notes = []; cur.rows = []; cur.lastPos = ''
        cur.glass = cur.code === 'CAM' || cur.code === 'C32-001' || GLASS_DESC.test(cur.desc)
        cur.boy = num(g('boy', r)); cur.paket = num(g('paket', r))
        arts.push(cur)
      }
      if (!cur) continue
      if (qty == null && len == null) {
        var nt = !isNew ? desc : ''
        if (nt) cur.notes.push(nt)
        if (pos && !isNew && !dir) cur.notes.push(pos)
        continue
      }
      if (!isNew && desc && !cur.glass) cur.notes.push(desc)
      if (pos) cur.lastPos = pos
      cur.rows.push({ r: r, pos: pos || cur.lastPos, dir: dir, qty: qty, len: len, unit: unit, ang: ang })
    }
    arts.forEach(function (a) {
      a.kind = kindOf(a)
      a.opt = /^X{3,}$/i.test(a.code) || a.notes.some(function (n) { return /alternative|nur für rc2|optional/i.test(n) })
      var bl = barFromNotes(a.notes)
      if (!bl && a.boy >= 4 && a.boy <= 7.5) bl = Math.round(a.boy * 1000)
      if (!bl && p.key === 'HBSB' && a.paket >= 4 && a.paket <= 7.5) bl = Math.round(a.paket * 1000)
      if (!bl && p.cfg.ado) bl = a.kind === 'steel' ? 6000 : 6500
      a.bar = bl || 0
    })
    return arts
  }

  // ---------------------------------------------------------------- Türkçe adlar (fabrika Almanca / İngilizce terimleri)
  var TR = [
    [/Set Form- und Dichtstücke/gi, 'Şekil ve conta parçaları seti'], [/Länge ist durch Messung zu überprüfen!?/gi, 'Uzunluk ölçülerek kontrol edilmeli'],
    [/Measurement to be checked by measuring!?/gi, 'Ölçerek kontrol edilmeli'], [/measurement incl\.? front foot/gi, 'ön ayak dahil ölçü'],
    [/Nur für RC2 notwendig!?/gi, 'Yalnız RC2 için'], [/Alternative zu Art\.?/gi, 'Alternatif: art.'], [/optional depending on size of Sash/gi, 'kanat boyuna göre opsiyonel'],
    [/Je nach Öffnungsart/gi, 'Açılım yönüne göre'], [/Zuschnittlängen beziehen/gi, 'Kesim boyları'], [/sich auf Flügelglasfalz!?/gi, 'kanat cam yuvasına göredir'],
    [/kaschierte Ausführung/gi, 'kaplamalı'], [/konfektioniert/gi, 'hazır kesim'], [/auf der Innenspur/gi, 'iç rayda'], [/auf der Außenspur/gi, 'dış rayda'],
    [/Ecke mechanisch verbunden/gi, 'mekanik köşe birleşim'], [/welded corner/gi, 'kaynaklı köşe'], [/Set mech\.? connector frame/gi, 'Kasa mekanik bağlantı seti'],
    [/Mech\.? Connector/gi, 'Mekanik bağlantı'], [/Bürstendichtung/gi, 'Fırça conta'], [/Brush seal/gi, 'Fırça conta'], [/Dichtleiste Alu/gi, 'Alüminyum conta profili'],
    [/Dichtung Zargenleiste/gi, 'Kasa çıtası contası'], [/Dichtung Mittelschluss/gi, 'Orta birleşim contası'], [/Dichtung Flügel/gi, 'Kanat contası'],
    [/ISO-Dichtung/gi, 'Yalıtım contası'], [/Anschlagdichtung/gi, 'Dayama contası'], [/Glazing seal/gi, 'Cam contası'], [/Dichtkissen?/gi, 'Conta yastığı'],
    [/Dichtstück MS oben (rechts|links)/gi, function (m, a) { return 'Orta birleşim üst conta parçası (' + (/rechts/i.test(a) ? 'sağ' : 'sol') + ')' }],
    [/Armierung Flügel/gi, 'Kanat destek sacı'], [/Armierung Zarge Alu/gi, 'Kasa destek profili (alüminyum)'], [/Armierung Zarge Stahl/gi, 'Kasa destek sacı (çelik)'],
    [/Armierung Mittelschluss/gi, 'Orta birleşim destek sacı'], [/Sash-reinforcement/gi, 'Kanat destek sacı'], [/Reinforcement Mullion/gi, 'Orta kayıt destek sacı'],
    [/Reinforcement Sash/gi, 'Kanat destek sacı'], [/Exterior reinforcement profile/gi, 'Dış takviye profili'], [/Reinforcement/gi, 'Destek sacı'],
    [/Abdeckprofil/gi, 'Kapama profili'], [/Cover profile/gi, 'Kapama profili'], [/Zargenleiste/gi, 'Kasa çıtası'], [/Framestrip/gi, 'Kasa çıtası'],
    [/Anschlagleiste/gi, 'Dayama profili'], [/Mittelschluss/gi, 'Orta birleşim profili'], [/Führungsschiene( HK)?/gi, 'Kılavuz ray'], [/Laufschiene/gi, 'Yürüme rayı'],
    [/Aufbauprofil/gi, 'Eşik yükseltme profili'], [/Bodenschwelle/gi, 'Eşik'], [/Glasleisten/gi, 'Cam çıtası'], [/Glazing bead/gi, 'Cam çıtası'],
    [/grey dual-durometer Glazing fin/gi, 'Gri çift sertlikli cam fitili'], [/fixed Glazing/gi, 'Sabit cam'], [/Cuiding bar|Guiding bar|guide rail/gi, 'Kılavuz ray'],
    [/Running strip/gi, 'Yürüme rayı'], [/Adapter rail/gi, 'Adaptör ray'], [/Striker plate rail|Striker Rail/gi, 'Karşılık rayı'], [/Step protection/gi, 'Basamak koruma'],
    [/End cap with IDS/gi, 'Uç kapağı (IDS)'], [/End cap/gi, 'Uç kapağı'], [/Filler piece/gi, 'Dolgu parçası'], [/Lauf- und Führungsschiene/gi, 'Yürüme ve kılavuz ray'],
    [/Laufwagengehäuse/gi, 'Araba gövdesi'], [/Distanzstück/gi, 'Mesafe parçası'], [/Nippelschraube/gi, 'Nipel vida'], [/Bohrschraube/gi, 'Matkap uçlu vida'],
    [/Bohrschablone/gi, 'Delme şablonu'], [/Frame runner/gi, 'Kasa yürüme yolu'], [/Frame\+Mullion\+Frame/gi, 'Kasa+orta kayıt+kasa'],
    [/Schiebeflügel/gi, 'Sürme kanat'], [/Festflügel|Festflg\.?/gi, 'Sabit kanat'], [/Flügel/gi, 'Kanat'], [/Zarge/gi, 'Kasa'], [/Mullion/gi, 'Orta kayıt'],
    [/\bSash\b/gi, 'Kanat'], [/\bFrame\b/gi, 'Kasa'], [/\bGlass?\b/gi, 'Cam'], [/getriebestg/gi, 'mekanizma tarafı'], [/zargenstg/gi, 'kasa tarafı'],
    [/Außenspur/gi, 'dış ray'], [/Innenspur/gi, 'iç ray'], [/\(aktiv\)/gi, '(aktif)'], [/\(passiv\)|- passiv/gi, '(pasif)'], [/\bli\b/g, 'sol'], [/\bre\b/g, 'sağ'],
    [/horizontal/gi, 'yatay'], [/vertikal|vertical/gi, 'dikey'], [/horiz\.\/vert\./gi, 'yatay/dikey'], [/\boben\b/gi, 'üst'], [/\bunten\b/gi, 'alt'],
    [/\bBreite\b|\bwidth\b/gi, 'genişlik'], [/\bHöhe\b|\bheight\b/gi, 'yükseklik'], [/\bweiß\b|\bwhite\b/gi, 'beyaz'], [/\bgrau\b|\bgrey\b/gi, 'gri'],
    [/\bSF\b/g, 'SK'], [/\bFF\b/g, 'SbK'], [/\bAS\b/g, 'dış ray'], [/\bIS\b/g, 'iç ray'], [/laufend/gi, 'sürekli'],
  ]
  function tr(s) {
    s = String(s || '')
    for (var i = 0; i < TR.length; i++) s = s.replace(TR[i][0], TR[i][1])
    return s
  }
  function angTxt(a) {
    a = String(a || '').replace(/°/g, '').replace(/\s+/g, '')
    if (!a || a === '-/-' || a === '-') return ''
    return tr(a)
  }

  // ---------------------------------------------------------------- hesap (önbellekli)
  var CACHE = {}
  function calc(p) {
    var k = JSON.stringify([p.key, p.sheet, p.inp])
    if (CACHE[k]) return CACHE[k]
    var arts = read(p)
    var G = {}, GL = [], pieces = [], gaskets = [], acc = [], opt = []
    arts.forEach(function (a) {
      var name = tr(a.desc) || a.code
      if (a.glass) {
        var cur = null
        a.rows.forEach(function (rw) {
          var t = low(a.desc + ' ' + rw.pos)
          var role = /üst bölme/i.test(t) ? 'top' : /sabit|fest|fixed|kasa (sabit )?cam/i.test(t) ? 'fixed' : /kanat|schiebe|sash/i.test(t) ? 'sash' : 'any'
          var tx = low(rw.dir + ' ' + rw.pos + ' ' + a.desc)
          var ax = /yatay|genişlik|breite|width/i.test(tx) ? 'w' : /dikey|yükseklik|höhe|height/i.test(tx) ? 'h' : ''
          if (!ax || rw.len == null) return
          // bir cam = genişlik + yükseklik satırı; INOVA'da ikisi ayrı başlıkta (aynı rol) gelir
          if (!cur || cur.role !== role || cur[ax] != null) { cur = { role: role, qty: 0 }; GL.push(cur) }
          cur[ax] = rw.len
          if (rw.qty) cur.qty = rw.qty
        })
        return
      }
      if (!a.rows.length && a.code && !a.opt) acc.push({ code: a.code, name: name, posTr: '', dirTr: '', count: null, notesTr: a.notes.map(tr) })
      a.rows.forEach(function (rw) {
        if (rw.qty === 0 || rw.len === 0) return
        var code = a.code
        var sl = /^(\d+)\/(\d{1,2})$/.exec(code)
        if (sl) code = p.ic || p.oc ? sl[1].slice(0, sl[1].length - sl[2].length) + sl[2] : sl[1]
        if (a.code === 'Siegenia' || a.code === 'ÇITA') code = (a.code === 'ÇITA' ? 'ÇITA ' + p.key : 'Siegenia') + ' · ' + name
        var item = { r: rw.r, code: code, xcode: a.code, name: name, desc: a.desc, kind: a.kind, pos: rw.pos, posTr: tr(rw.pos), dir: rw.dir, dirTr: tr(rw.dir), qty: rw.qty, len: rw.len, unit: rw.unit, ang: angTxt(rw.ang), bar: a.bar, notes: a.notes, notesTr: a.notes.map(tr), opt: a.opt }
        var lenItem = rw.len != null && rw.len >= 60 && (rw.qty != null || p.key === 'HST' || p.key === 'SLIDE') && !/takım/i.test(rw.unit)
        if (a.opt) return opt.push(item)
        if (!lenItem) {
          item.count = rw.qty != null ? rw.qty : rw.len
          return acc.push(item)
        }
        if (item.qty == null) item.qty = 1
        if (a.kind === 'gasket') return gaskets.push(item)
        pieces.push(item)
      })
    })
    // INOVA: genişlik ve yükseklik ayrı başlıklarda → aynı rolün yarım kayıtlarını birleştir
    var full = []
    GL.forEach(function (g) {
      var last = full[full.length - 1]
      if (last && last.role === g.role && (last.w == null) !== (g.w == null) && (last.h == null) !== (g.h == null)) { last.w = last.w != null ? last.w : g.w; last.h = last.h != null ? last.h : g.h; last.qty = last.qty || g.qty; return }
      full.push(g)
    })
    // aynı rol + aynı ölçü tek satır (ör. HST Şema C'de iki kanat camı)
    var glist = []
    full.forEach(function (g) {
      if (g.w == null || g.h == null) return
      var m = glist.filter(function (x) { return x.role === g.role && x.w === g.w && x.h === g.h })[0]
      if (m) { m.n++; m.qty = m.qty || g.qty; return }
      g.n = 1; glist.push(g)
      if (!G[g.role]) G[g.role] = g
    })
    var res = { arts: arts, glass: G, glist: glist, pieces: pieces, gaskets: gaskets, acc: acc, opt: opt }
    CACHE[k] = res
    return res
  }

  // kaplama: renkli yüz varsa PVC parça kaplanır (alüminyum / sac / conta hariç)
  function coat(p) {
    if (!p.ic && !p.oc) return ''
    if (p.ic && p.oc) return p.inName === p.outName ? 'Çift yüz · ' + p.inName : 'Çift yüz · iç ' + p.inName + ' / dış ' + p.outName
    return p.oc ? 'Dış yüz · ' + p.outName : 'İç yüz · ' + p.inName
  }

  // ---------------------------------------------------------------- Vinesso kancaları (yalnız optimizasyon / cam listesi)
  function profileCode(cat, series, code) {
    // beyazda Vinesso'daki kod (ör. P.A.770.1100 → P.A.770.1100.650.0.BB)
    var se = cat && cat.series && cat.series[series]
    if (!se || !se.profiles) return code
    var ks = Object.keys(se.profiles)
    for (var i = 0; i < ks.length; i++) {
      var pc = se.profiles[ks[i]] && se.profiles[ks[i]].code
      if (pc && pc.indexOf(code + '.') === 0) return pc
    }
    return code
  }
  function catBar(cat, series, code) {
    var se = cat && cat.series && cat.series[series]
    if (!se || !se.profiles) return 0
    var ks = Object.keys(se.profiles)
    for (var i = 0; i < ks.length; i++) { var x = se.profiles[ks[i]]; if (x && x.code === code && x.barLength) return +x.barLength }
    return 0
  }
  // renkli kodun beyaz karşılığı (aynı Excel satırı beyaz girdiyle): boy Vinesso kataloğundan bulunur (ör. 1539570 → 1536570 6,8 m)
  function whiteCodes(p) {
    if (!p.cfg.col || (!p.ic && !p.oc)) return null
    var q = Object.assign({}, p, { inp: Object.assign({}, p.inp), ic: false, oc: false })
    var cc = p.cfg.col(false, false, p.sheet)
    for (var k in cc) q.inp[k] = cc[k]
    var m = {}
    calc(q).pieces.forEach(function (it) { m[it.r] = it.code })
    return m
  }
  function xlPieces(line, cat) {
    try {
      var p = plan(line.pos, line.geo, cat)
      if (!p) return null
      var r = calc(p), cl = coat(p), wc = whiteCodes(p)
      var out = (line.pieces || []).filter(function (x) { return x.category !== 'pvc' && x.category !== 'steel' })
      r.pieces.forEach(function (it) {
        var code = !p.ic && !p.oc && p.cfg.ado ? profileCode(cat, p.series, it.code) : it.code
        var pc = { category: it.kind === 'steel' ? 'steel' : 'pvc', role: 'xl', code: code, name: it.name, length: it.len, qty: it.qty, angle: it.ang ? it.ang.replace(/\s/g, '') : '90/90', label: (it.posTr + ' ' + it.dirTr).trim() || it.name, seriesKey: p.series, xl: true }
        var bar = it.bar || catBar(cat, p.series, it.code) || (wc && wc[it.r] ? catBar(cat, p.series, wc[it.r]) : 0)
        if (bar) pc.barLength = bar
        if (it.kind === 'alu') pc.colorLabel = 'Alüminyum'
        if (it.kind === 'pvc' && cl) pc.coat = cl
        out.push(pc)
      })
      return out
    } catch (e) {
      console.warn('OZKU xlPieces', e)
      return null
    }
  }
  function xlPanes(unitPos, geo, cat) {
    try {
      var p = plan(unitPos, geo, cat)
      if (!p) return null
      var G = calc(p).glass
      var out = []
      for (var i = 0; i < geo.panes.length; i++) {
        var pn = geo.panes[i]
        if (pn.panelKind) { out.push(pn); continue }
        var g = (pn.inSash ? G.sash : G.fixed) || G.any
        if (!g || g.w == null || g.h == null) return null
        out.push(Object.assign({}, pn, { w: g.w, h: g.h, xl: true }))
      }
      return out
    } catch (e) {
      console.warn('OZKU xlPanes', e)
      return null
    }
  }

  // ---------------------------------------------------------------- İş emri sayfası
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] })
  }
  function n0(v) { return v == null ? '' : (Math.round(v * 10) / 10).toString().replace('.', ',') }
  var KIND = { pvc: 'PVC', steel: 'Sac', alu: 'Alüm.', gasket: 'Conta' }

  function collect() {
    var A = OZ.app && OZ.app()
    if (!A || !OZ.calcTotals) return null
    var pr = A.getProject(), cat = A.getCatalog(), st = A.getSettings()
    var t = OZ.calcTotals(pr.positions, cat, pr.commercial || {}, st, pr.priceOverrides || {})
    var od = OZ.orderData(t, cat, st)
    var poz = t.lines.map(function (ln, i) {
      var pos = ln.pos, p = plan(pos, ln.geo, cat)
      var qn = Math.max(1, Math.round(pos.qty) || 1)
      var se = cat.series[pos.series] || {}
      return { i: i, pos: pos, geo: ln.geo, qn: qn, label: OZ.pozLabel ? OZ.pozLabel(pos, i) : 'POZ ' + (i + 1), series: (se.brand ? se.brand + ' ' : '') + (se.shortName || se.name || pos.series), p: p, r: p ? calc(p) : null, pieces: ln.pieces || [], inName: colName(cat, pos.color || 'WHITE'), outName: colName(cat, pos.colorOutside || pos.color || 'WHITE') }
    })
    return { pr: pr, cat: cat, st: st, t: t, od: od, poz: poz }
  }

  function pozHtml(z) {
    var h = '<h3>' + esc(z.label) + ' · ' + esc(z.series) + ' · ' + Math.round(z.geo.W) + '×' + Math.round(z.geo.H) + ' mm · ' + z.qn + ' adet</h3>'
    h += '<p class="ozk-doc-note">Renk: iç ' + esc(z.inName) + ' / dış ' + esc(z.outName) + (z.pos.title ? ' · ' + esc(z.pos.title) : '') + '</p>'
    // N4 poz notları (kullanıcı 06.12: "pozlara not da yazabilelim üretime verirken de müşteriye sunarken de")
    if (z.pos.prodNote) h += '<p class="ozk-doc-note ozk-uf-pn"><b>⚙ Üretim notu:</b> ' + esc(z.pos.prodNote) + '</p>'
    if (z.pos.note) h += '<p class="ozk-doc-note"><b>📝 Not:</b> ' + esc(z.pos.note) + '</p>'
    if (z.r) {
      var p = z.p, cl = coat(p)
      h += '<p class="ozk-doc-note"><b>Kaynak: fabrika Excel\'i</b> — ' + esc(p.cfg.name) + ' · sayfa "' + esc(p.sheet.trim()) + '" · aksesuar ' + esc(p.cfg.hw) + (cl ? ' · <b>Kaplama: ' + esc(cl) + '</b>' : '') + '</p>'
      h += '<table class="ozk-doc-t"><tr><th>Kod</th><th>Parça</th><th>Yer</th><th>Yön</th><th class="r">Adet</th><th class="r">Ölçü mm</th><th>Açı</th><th>Tür</th><th>Kaplama</th></tr>'
      z.r.pieces.forEach(function (it) {
        h += '<tr><td class="c">' + esc(it.code) + '</td><td>' + esc(it.name) + (it.notesTr.length ? '<small>' + esc(it.notesTr.join(' · ')) + '</small>' : '') + '</td><td>' + esc(it.posTr) + '</td><td>' + esc(it.dirTr) + '</td><td class="r"><b>' + it.qty * z.qn + '</b></td><td class="r"><b>' + n0(it.len) + '</b></td><td>' + esc(it.ang) + '</td><td>' + KIND[it.kind] + '</td><td>' + (it.kind === 'pvc' && cl ? esc(cl) : '') + '</td></tr>'
      })
      h += '</table>'
      var gl = z.r.glist
      if (gl.length) {
        h += '<table class="ozk-doc-t"><tr><th>Cam (net ölçü, fabrika Excel\'i)</th><th class="r">Genişlik</th><th class="r">Yükseklik</th><th class="r">Adet</th></tr>'
        gl.forEach(function (g) {
          h += '<tr><td>' + { sash: 'Kanat camı', fixed: 'Sabit cam', top: 'Üst bölme camı', any: 'Cam' }[g.role] + '</td><td class="r"><b>' + n0(g.w) + '</b></td><td class="r"><b>' + n0(g.h) + '</b></td><td class="r">' + (g.qty || g.n) * z.qn + '</td></tr>'
        })
        h += '</table>'
      }
      if (z.r.gaskets.length) {
        h += '<table class="ozk-doc-t"><tr><th>Conta</th><th>Kod</th><th>Yer</th><th class="r">Adet</th><th class="r">Boy mm</th><th class="r">Toplam m</th></tr>'
        z.r.gaskets.forEach(function (it) {
          h += '<tr><td>' + esc(it.name) + '</td><td class="c">' + esc(it.code) + '</td><td>' + esc((it.posTr + ' ' + it.dirTr).trim()) + '</td><td class="r">' + it.qty * z.qn + '</td><td class="r">' + n0(it.len) + '</td><td class="r"><b>' + n0((it.qty * z.qn * it.len) / 1000) + '</b></td></tr>'
        })
        h += '</table>'
      }
      if (z.r.acc.length) {
        h += '<table class="ozk-doc-t"><tr><th>Aksesuar / parça</th><th>Kod</th><th>Yer</th><th class="r">Adet (poz başı × ' + z.qn + ')</th></tr>'
        z.r.acc.forEach(function (it) {
          h += '<tr><td>' + esc(it.name) + (it.notesTr.length ? '<small>' + esc(it.notesTr.join(' · ')) + '</small>' : '') + '</td><td class="c">' + esc(it.code) + '</td><td>' + esc((it.posTr + ' ' + it.dirTr).trim()) + '</td><td class="r">' + (it.count != null ? it.count * z.qn : '') + '</td></tr>'
        })
        h += '</table>'
      }
      if (z.r.opt.length) h += '<p class="ozk-doc-note">Opsiyonel / alternatif (kesime alınmadı): ' + z.r.opt.map(function (it) { return esc(it.code + ' ' + it.name + ' ' + n0(it.len)) }).join(' · ') + '</p>'
    } else {
      h += '<p class="ozk-doc-note">Kaynak: Vinesso standart hesabı</p>'
      h += '<table class="ozk-doc-t"><tr><th>Kod</th><th>Parça</th><th>Yer</th><th class="r">Adet</th><th class="r">Ölçü mm</th><th>Açı</th></tr>'
      z.pieces.forEach(function (x) {
        if (x.category !== 'pvc' && x.category !== 'steel') return
        h += '<tr><td class="c">' + esc(x.code) + '</td><td>' + esc(x.name) + '</td><td>' + esc(x.label) + '</td><td class="r"><b>' + x.qty * z.qn + '</b></td><td class="r"><b>' + n0(x.length) + '</b></td><td>' + esc(x.angle) + '</td></tr>'
      })
      h += '</table>'
    }
    return '<div class="ozk-uf-poz">' + h + '</div>'
  }
  function optHtml(od) {
    var cut = od.cut, h = '<h3>Bar optimizasyonu (kesim planı)</h3><p class="ozk-doc-note">Excel serilerinde boy ve ölçüler fabrika Excel\'inden; testere payı ve kullanılabilir artık Ayarlar › Kesim\'den.</p>'
    ;[['PVC / alüminyum profil', cut.pvcGroups], ['Destek sacı', cut.steelGroups], ['Panjur dikmesi', cut.shutterRailGroups], ['Sineklik', cut.flyscreenGroups]].forEach(function (G) {
      if (!G[1] || !G[1].length) return
      h += '<table class="ozk-doc-t"><tr><th class="ozk-doc-sub" colspan="6">' + esc(G[0]) + '</th></tr><tr><th>Kod</th><th>Ad / renk</th><th class="r">Boy</th><th class="r">Bar</th><th>Kesimler (mm · poz)</th><th class="r">Fire %</th></tr>'
      G[1].forEach(function (g) {
        var bars = g.bars.map(function (b, i) { return '<div>' + (i + 1) + ') ' + b.cuts.map(function (c) { return n0(c.length) + (c.posIndex != null ? '<sub>P' + (c.posIndex + 1) + '</sub>' : '') }).join(' · ') + ' <i>artık ' + n0(b.waste) + '</i></div>' }).join('')
        h += '<tr><td class="c">' + esc(g.code) + '</td><td>' + esc(g.name) + '<small>' + esc(g.colorName) + '</small></td><td class="r">' + n0(g.barLength / 1000) + ' m</td><td class="r"><b>' + g.bars.length + '</b></td><td class="ozk-uf-bars">' + bars + (g.oversize && g.oversize.length ? '<div style="color:#b91c1c">Boydan uzun: ' + g.oversize.map(function (o) { return n0(o.length) }).join(', ') + '</div>' : '') + '</td><td class="r">' + n0(g.wastePercent) + '</td></tr>'
      })
      h += '</table>'
    })
    return h
  }
  function glassHtml(od) {
    var g = od.glass, h = '<h3>Cam sipariş listesi (net ölçü)</h3>'
    if (!g || !g.glassRows || !g.glassRows.length) return h + '<p class="ozk-doc-note">Cam yok.</p>'
    h += '<table class="ozk-doc-t"><tr><th>#</th><th>Poz</th><th>Cam</th><th class="r">Genişlik</th><th class="r">Yükseklik</th><th class="r">Adet</th><th class="r">m²</th><th>Çıta / not</th></tr>'
    g.glassRows.forEach(function (r) {
      h += '<tr><td>' + r.lineNo + '</td><td>' + esc(r.pozLabel) + '<small>' + esc(r.unitLabel) + '</small></td><td>' + esc(r.glassName) + '<small>' + esc(r.spacerLabel) + '</small></td><td class="r"><b>' + n0(r.widthMm) + '</b></td><td class="r"><b>' + n0(r.heightMm) + '</b></td><td class="r"><b>' + r.qty + '</b></td><td class="r">' + n0(Math.round(r.totalAreaM2 * 100) / 100) + '</td><td>' + esc(r.beadNote) + '</td></tr>'
    })
    return h + '</table>'
  }
  function coatHtml(D) {
    var rows = []
    D.poz.forEach(function (z) {
      var ic = !isWhite(D.cat, z.pos.color || 'WHITE'), oc = !isWhite(D.cat, z.pos.colorOutside || z.pos.color || 'WHITE')
      if (!ic && !oc) return
      var cl = z.p ? coat(z.p) : ic && oc ? (z.inName === z.outName ? 'Çift yüz · ' + z.inName : 'Çift yüz · iç ' + z.inName + ' / dış ' + z.outName) : oc ? 'Dış yüz · ' + z.outName : 'İç yüz · ' + z.inName
      var list = z.r ? z.r.pieces.filter(function (it) { return it.kind === 'pvc' }).map(function (it) { return { code: it.code, name: it.name, qty: it.qty * z.qn, len: it.len } }) : z.pieces.filter(function (x) { return x.category === 'pvc' }).map(function (x) { return { code: x.code, name: x.name + ' · ' + x.label, qty: x.qty * z.qn, len: x.length } })
      list.forEach(function (x) { rows.push('<tr><td>' + esc(z.label) + '</td><td class="c">' + esc(x.code) + '</td><td>' + esc(x.name) + '</td><td class="r">' + x.qty + '</td><td class="r">' + n0(x.len) + '</td><td><b>' + esc(cl) + '</b></td></tr>') })
    })
    if (!rows.length) return ''
    return '<h3>Kaplanacak parçalar</h3><p class="ozk-doc-note">Renkli yüzü olan pozların PVC parçaları (alüminyum, sac ve conta hariç). İç ve dış renk farklıysa ikisi de yazılır.</p><table class="ozk-doc-t"><tr><th>Poz</th><th>Kod</th><th>Parça</th><th class="r">Adet</th><th class="r">Ölçü mm</th><th>Kaplama</th></tr>' + rows.join('') + '</table>'
  }

  function open() {
    var D = collect()
    if (!D) return OZ.toast && OZ.toast('Proje açık değil')
    var pr = D.pr, c = pr.commercial || {}, cu = pr.customer || {}
    var head = '<div class="ozk-doc-h"><div><b>ÜRETİM FÖYÜ · İŞ EMRİ</b><small>' + esc(pr.projectName || '') + (c.quoteNo || pr.quoteNo ? ' · Teklif ' + esc(c.quoteNo || pr.quoteNo) : '') + '</small></div><div class="r"><small>' + esc(cu.name || cu.company || '') + '</small><small>' + new Date().toLocaleDateString('tr-TR') + '</small></div></div>'
    var sum = '<table class="ozk-doc-t"><tr><th>Poz</th><th>Seri</th><th class="r">Ölçü</th><th class="r">Adet</th><th>Renk iç / dış</th><th>Kesim kaynağı</th></tr>' + D.poz.map(function (z) {
      return '<tr><td>' + esc(z.label) + (z.pos.prodNote ? ' <b title="' + esc(z.pos.prodNote) + '">⚙</b>' : '') + '</td><td>' + esc(z.series) + '</td><td class="r">' + Math.round(z.geo.W) + '×' + Math.round(z.geo.H) + '</td><td class="r">' + z.qn + '</td><td>' + esc(z.inName) + ' / ' + esc(z.outName) + '</td><td>' + (z.p ? '<b>Fabrika Excel\'i</b> · ' + esc(z.p.sheet.trim()) : 'Vinesso') + '</td></tr>'
    }).join('') + '</table>'
    var html = '<div class="ozk-doc-page ozk-uf">' + head + sum + D.poz.map(pozHtml).join('') + coatHtml(D) + optHtml(D.od) + glassHtml(D.od) +
      '<div class="ozk-uf-sign"><div>Hazırlayan</div><div>Üretim sorumlusu</div><div>Kontrol</div></div></div>'
    var d = OZ.docOpen('uf', 'Üretim föyü · İş emri', html, '<button data-ux>⬇ Excel (xlsx)</button><button data-uf>⬇ Fabrika Excel\'leri</button>')
    d.querySelector('[data-ux]').onclick = function () { xlsxIsEmri(D) }
    d.querySelector('[data-uf]').onclick = function () { factoryPick(D) }
  }

  // ---------------------------------------------------------------- xlsx yazıcı (sıkıştırmasız zip; formül korunur)
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], cen = [], off = 0
    files.forEach(function (f) {
      var nm = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, cr = crc32(data)
      var h = new DataView(new ArrayBuffer(30))
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true)
      h.setUint32(14, cr, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true)
      parts.push(new Uint8Array(h.buffer), nm, data)
      var c = new DataView(new ArrayBuffer(46))
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true)
      c.setUint32(16, cr, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true)
      cen.push(new Uint8Array(c.buffer), nm)
      off += 30 + nm.length + data.length
    })
    var cs = cen.reduce(function (s, a) { return s + a.length }, 0)
    var e = new DataView(new ArrayBuffer(22))
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true)
    return new Blob(parts.concat(cen, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  }
  function xe(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '') }
  // sheets: [{name, cells:{A1:{v, f}}, widths:[...] }]
  function xlsx(sheets) {
    var files = [], ws = []
    sheets.forEach(function (s, i) {
      var byRow = {}
      Object.keys(s.cells).forEach(function (a) { var m = /^([A-Z]+)(\d+)$/.exec(a); (byRow[m[2]] = byRow[m[2]] || []).push([X.colNum(m[1]), a, s.cells[a]]) })
      var rows = Object.keys(byRow).map(Number).sort(function (a, b) { return a - b }).map(function (r) {
        return '<row r="' + r + '">' + byRow[r].sort(function (a, b) { return a[0] - b[0] }).map(function (x) {
          var a = x[1], c = x[2], v = c.v, st = c.b ? ' s="1"' : ''
          if (c.f) {
            var fv = X.isErr(v) ? '<v>' + xe(v.e) + '</v>' : v == null ? '' : typeof v === 'number' ? '<v>' + v + '</v>' : typeof v === 'boolean' ? '<v>' + (v ? 1 : 0) + '</v>' : '<v>' + xe(v) + '</v>'
            var tt = X.isErr(v) ? ' t="e"' : typeof v === 'string' ? ' t="str"' : typeof v === 'boolean' ? ' t="b"' : ''
            return '<c r="' + a + '"' + st + tt + '><f>' + xe(c.f) + '</f>' + fv + '</c>'
          }
          if (typeof v === 'number') return '<c r="' + a + '"' + st + '><v>' + v + '</v></c>'
          if (typeof v === 'boolean') return '<c r="' + a + '"' + st + ' t="b"><v>' + (v ? 1 : 0) + '</v></c>'
          if (v == null || v === '') return ''
          return '<c r="' + a + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xe(v) + '</t></is></c>'
        }).join('') + '</row>'
      }).join('')
      var cols = s.widths ? '<cols>' + s.widths.map(function (w, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>' }).join('') + '</cols>' : ''
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + cols + '<sheetData>' + rows + '</sheetData></worksheet>' })
      ws.push(s.name)
    })
    files.unshift(
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + ws.map(function (n, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' }).join('') + '</Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + ws.map(function (n, i) { return '<sheet name="' + xe(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>' }).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + ws.map(function (n, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>' }).join('') + '<Relationship Id="rId' + (ws.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>' }
    )
    return zip(files)
  }
  function save(blob, name) {
    var a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    document.body.appendChild(a)
    a.click()
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove() }, 1500)
  }
  function fname(D, s) {
    var b = String(D.pr.projectName || (D.pr.customer && D.pr.customer.name) || 'proje') + ' - ' + s
    var m = { ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U' }
    b = b.replace(/[çÇğĞıİöÖşŞüÜ]/g, function (c) { return m[c] }).replace(/[^\w .()-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)
    return b + '.xlsx'
  }
  function table(name, head, rows, widths) {
    var cells = {}
    head.forEach(function (h, j) { cells[X.colStr(j + 1) + '1'] = { v: h, b: 1 } })
    rows.forEach(function (r, i) { r.forEach(function (v, j) { if (v != null && v !== '') cells[X.colStr(j + 1) + (i + 2)] = { v: v } }) })
    return { name: name, cells: cells, widths: widths }
  }
  function xlsxIsEmri(D) {
    var kes = [], cam = [], kap = [], opt = [], ak = []
    D.poz.forEach(function (z) {
      if (z.r) {
        var cl = coat(z.p)
        z.r.pieces.forEach(function (it) { kes.push([z.label, z.series, 'Excel: ' + z.p.sheet.trim(), it.code, it.name, it.posTr, it.dirTr, it.qty * z.qn, it.len, it.ang, KIND[it.kind], it.kind === 'pvc' ? cl : '']) })
        z.r.gaskets.forEach(function (it) { ak.push([z.label, 'Conta', it.code, it.name, (it.posTr + ' ' + it.dirTr).trim(), it.qty * z.qn, Math.round(it.qty * z.qn * it.len) / 1000 + ' m']) })
        z.r.acc.forEach(function (it) { ak.push([z.label, 'Aksesuar', it.code, it.name, (it.posTr + ' ' + it.dirTr).trim(), it.count != null ? it.count * z.qn : '', '']) })
        if (cl) z.r.pieces.forEach(function (it) { if (it.kind === 'pvc') kap.push([z.label, it.code, it.name, it.qty * z.qn, it.len, cl]) })
      } else {
        z.pieces.forEach(function (x) { if (x.category === 'pvc' || x.category === 'steel') kes.push([z.label, z.series, 'Vinesso', x.code, x.name, x.label, '', x.qty * z.qn, x.length, x.angle, x.category === 'steel' ? 'Sac' : 'PVC', '']) })
      }
    })
    var cut = D.od.cut
    ;[].concat(cut.pvcGroups || [], cut.steelGroups || [], cut.shutterRailGroups || [], cut.flyscreenGroups || []).forEach(function (g) {
      g.bars.forEach(function (b, i) { opt.push([g.code, g.name, g.colorName, g.barLength, i + 1, b.cuts.map(function (c) { return c.length + (c.posIndex != null ? ' (P' + (c.posIndex + 1) + ')' : '') }).join(' + '), Math.round(b.waste)]) })
    })
    ;((D.od.glass && D.od.glass.glassRows) || []).forEach(function (r) { cam.push([r.pozLabel, r.unitLabel, r.glassName, r.widthMm, r.heightMm, r.qty, Math.round(r.totalAreaM2 * 100) / 100, r.beadNote]) })
    var sh = [
      table('Kesim listesi', ['Poz', 'Seri', 'Kaynak', 'Kod', 'Parça', 'Yer', 'Yön', 'Adet', 'Ölçü mm', 'Açı', 'Tür', 'Kaplama'], kes, [10, 22, 24, 22, 34, 26, 10, 7, 10, 10, 8, 30]),
      table('Optimizasyon', ['Kod', 'Ad', 'Renk', 'Boy mm', 'Bar no', 'Kesimler mm', 'Artık mm'], opt, [22, 34, 22, 9, 7, 70, 9]),
      table('Camlar', ['Poz', 'Birim', 'Cam', 'Genişlik', 'Yükseklik', 'Adet', 'm²', 'Çıta / not'], cam, [10, 14, 40, 10, 10, 7, 8, 30]),
      table('Conta ve aksesuar', ['Poz', 'Tür', 'Kod', 'Ad', 'Yer', 'Adet', 'Miktar'], ak, [10, 10, 18, 40, 30, 7, 10]),
    ]
    if (kap.length) sh.push(table('Kaplama', ['Poz', 'Kod', 'Parça', 'Adet', 'Ölçü mm', 'Kaplama'], kap, [10, 22, 34, 7, 10, 36]))
    var nt = D.poz.filter(function (z) { return z.pos.prodNote || z.pos.note }).map(function (z) { return [z.label, z.pos.prodNote || '', z.pos.note || ''] })
    if (nt.length) sh.push(table('Notlar', ['Poz', 'Üretim notu', 'Not (teklifte görünen)'], nt, [10, 60, 60]))
    save(xlsx(sh), fname(D, 'İş emri'))
  }

  // fabrika Excel'i: sayfa + bağlı sayfalar formülleriyle (girdiler pozun ölçüsüyle dolu, Excel açınca yeniden hesaplar)
  function factoryBook(p) {
    var cells = M[p.key].cells, b = new X.Book(cells)
    b.setMany(p.inp)
    var bySheet = {}
    Object.keys(cells).forEach(function (k) {
      var i = k.lastIndexOf('!'), s = k.slice(0, i), a = k.slice(i + 1)
      var raw = Object.prototype.hasOwnProperty.call(p.inp, k) ? p.inp[k] : cells[k]
      var f = typeof raw === 'string' && raw.charAt(0) === '=' ? raw.slice(1) : null
      ;(bySheet[s] = bySheet[s] || {})[a] = f ? { f: f, v: b.val(k) } : { v: raw }
    })
    Object.keys(p.inp).forEach(function (k) { var i = k.lastIndexOf('!'), s = k.slice(0, i); (bySheet[s] = bySheet[s] || {})[k.slice(i + 1)] = { v: p.inp[k] } })
    // yalnız bu pozun sayfası + diğer şema sayfaları olmayan yardımcı sayfalar
    // bu sayfanın formüllerinin eriştiği sayfalar (zincir)
    var names = [p.sheet], all = Object.keys(bySheet)
    for (var q = 0; q < names.length; q++) {
      var fs = bySheet[names[q]] || {}
      Object.keys(fs).forEach(function (a) {
        var f = fs[a].f
        if (!f) return
        all.forEach(function (t) { if (names.indexOf(t) < 0 && (f.indexOf("'" + t.replace(/'/g, "''") + "'!") >= 0 || f.indexOf(t + '!') >= 0)) names.push(t) })
      })
    }
    return xlsx(names.map(function (s) { return { name: s.slice(0, 31), cells: bySheet[s] || {} } }))
  }
  function factoryPick(D) {
    var xs = D.poz.filter(function (z) { return z.p })
    if (!xs.length) return OZ.toast && OZ.toast('Bu projede fabrika Excel\'i olan seri yok')
    xs.forEach(function (z, i) {
      setTimeout(function () { save(factoryBook(z.p), fname(D, z.label + ' ' + z.p.cfg.x + ' ' + z.p.sheet.trim())) }, i * 400)
    })
  }

  OZ.xlPlan = plan
  OZ.xlCalc = calc
  OZ.xlPieces = xlPieces
  OZ.xlPanes = xlPanes
  window.OZKU = { open: open, plan: plan, calc: calc, xlsx: xlsx, factoryBook: factoryBook, tr: tr, SER: SER, collect: collect }
})()
