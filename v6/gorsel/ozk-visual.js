/* ==========================================================================
   Vinesso CAD (eski adı PenCAD) — Görsel Katman (OZKV)
   --------------------------------------------------------------------------
   Bu dosya 6.0'ın hesap/fiyat/veri mantığına DOKUNMAZ. Sadece:
     • cam türlerine göre gerçekçi cam görselleri (SVG + 3D)
     • gerçekçi doğrama profili (gönye, ışık-gölge, conta, folyo dokusu)
     • REHAU renk kartelası (44 renk, gerçek folyo dokusu)
     • cam adlarının 8 dilde karşılığı (teklif)
     • gündüz / gece / otomatik tema + göz koruma (mavi ışık filtresi)
   Her fonksiyon hata yakalar; bir sorun olursa orijinal 6.0 çizimi aynen kalır.
   ========================================================================== */
(function () {
  'use strict'
  var TEX = __OZK_TEX__ // { p03: "data:image/jpeg;base64,...", ... }
  var ASSETS = __OZK_ASSETS__ // antet, profil kesitleri vb.
  var NEW_ADDRESS = 'Fatih Mah. Şht. A.Kadir Acar Sok. No: 8/A Merkez / ÇANKIRI — TÜRKİYE'
  var REHAU = __OZK_REHAU__ // kartela verisi

  /* ---------------------------------------------------------------- yardımcı */
  function hexKey(h) {
    return String(h || '').trim().toLowerCase()
  }
  function rng(seed) {
    var s = seed >>> 0
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0
      return s / 4294967296
    }
  }

  /* ------------------------------------------------- REHAU renkleri → katalog */
  var rehauColors = {}
  var texByColorKey = {}
  REHAU.forEach(function (r) {
    var nm = r.nameTR + ' (REHAU ' + r.series + (r.code ? ' · ' + r.code : '') + ')'
    rehauColors[r.key] = {
      key: r.key,
      code: r.code || r.renolit,
      name: nm,
      tier: 'colored',
      fill: r.fill,
      stroke: r.stroke,
      woodgrain: r.kind === 'wood' ? true : undefined,
      matte: /matt/i.test(r.nameEN) ? true : undefined,
      category: 'other',
      rehau: { series: r.series, renolit: r.renolit, nameEN: r.nameEN, kind: r.kind },
    }
    texByColorKey[r.key] = r.tex
  })
  // 6.0'daki mevcut ahşap renklerini aynı desenin gerçek dokusuna bağla
  var LEGACY_TEX = {
    GOLDEN_OAK: 'p06', WINCHESTER: 'p05', IRISH_OAK: 'p04', DARK_OAK: 'p10',
    ANTHRACITE: 'p20', ANTHRACITE_SMOOTH: 'p21', TROMPET: 'p46', BLACK: 'p35', QUARTZ_GREY: 'p16',
  }

  /* Kullanıcının eklediği renkler (Katalog'a kalıcı eklenir; fiyat sınıfı: renkli) */
  var CKEY = 'ozk.customColors'
  function customColors() {
    try {
      var list = JSON.parse(localStorage.getItem(CKEY) || '[]')
      var o = {}
      list.forEach(function (c) {
        if (c && c.key && c.fill) o[c.key] = { key: c.key, code: c.code || '-', name: c.name, tier: 'colored', fill: c.fill, stroke: c.stroke || c.fill, woodgrain: c.woodgrain || undefined, category: 'other', custom: true }
      })
      return o
    } catch (e) {
      return {}
    }
  }

  /* ---------- Sandviç paneller (Furkan: PVC ve alüminyum, 24 ve 42 mm) ----------
     Fiyatlar başlangıç olarak mevcut "24 mm Düz Sandviç Panel" ile aynı (150 €/m²);
     Katalog & Fiyat'tan güncellenir — kayıtlı fiyat her zaman bunun önüne geçer. */
  function extraGlasses() {
    function pnl(key, name, t, ug, kg, rw) {
      return { key: key, name: name, ug: ug, price: 150, category: 'Panel / Dolgu', thicknessMm: t, weightKgPerM2: kg, panel: true, rwDb: rw }
    }
    return {
      PNL42PVC: pnl('PNL42PVC', '42 mm PVC Sandviç Panel', 42, 0.9, 9, 30),
      PNL24ALU: pnl('PNL24ALU', '24 mm Alüminyum Sandviç Panel', 24, 1.1, 9, 29),
      PNL42ALU: pnl('PNL42ALU', '42 mm Alüminyum Sandviç Panel', 42, 0.8, 11, 31),
      PNL24LAMBRI: Object.assign(pnl('PNL24LAMBRI', '24 mm PVC Lambri Dolgu', 24, 1.6, 8, 26), { lambri: true }),
    }
  }
  // Bölme dolgusu düğmeleri (Cam / PVC Panel / Lambri)
  var LAMBRI = 'PNL24LAMBRI'
  function isLambri(leaf) {
    return !!(leaf && leaf.glass === LAMBRI && !leaf.panelModel)
  }
  // Düz sandviç panel (kullanıcı 14.12: "cam yerine … bir de düz sandviç panel, metre karesi 150 €") — katalogda zaten olan
  // "24 mm Düz Sandviç Panel" (PNL58114S, 150 €/m²) bölme dolgusu olarak tek düğmeyle seçilir; fiyat katalogdan.
  var SANDW = 'PNL58114S'
  function isSandw(leaf) {
    return !!(leaf && leaf.glass === SANDW && !leaf.panelModel)
  }
  function isFill(leaf) {
    return isLambri(leaf) || isSandw(leaf)
  }
  function camPatch(leaf) {
    return isFill(leaf) ? { panelModel: void 0, glass: void 0 } : { panelModel: void 0 }
  }
  function sandwBtn(n, leaf, upd, panelOn) {
    var on = !panelOn && isSandw(leaf)
    return n.jsx(
      'button',
      {
        type: 'button',
        onClick: function () {
          upd({ panelModel: void 0, glass: SANDW })
        },
        title: '24 mm düz sandviç panel (150 €/m² · fiyatı Katalog & Fiyat → Cam & Panel)',
        className: 'rounded px-2 py-0.5 text-[10px] font-bold ' + (on ? 'bg-amber-500 text-ink-950' : 'bg-ink-900 text-ink-300 hover:text-white'),
        children: 'Düz Sandviç (150€/m²)',
      },
      'ozk-sandw',
    )
  }
  function lambriBtn(n, leaf, upd, panelOn) {
    var on = !panelOn && isLambri(leaf)
    return [sandwBtn(n, leaf, upd, panelOn), n.jsx(
      'button',
      {
        type: 'button',
        onClick: function () {
          upd({ panelModel: void 0, glass: LAMBRI })
        },
        title: '24 mm PVC lambri dolgu (fiyatı Katalog & Fiyat → Cam & Panel)',
        className: 'rounded px-2 py-0.5 text-[10px] font-bold ' + (on ? 'bg-amber-500 text-ink-950' : 'bg-ink-900 text-ink-300 hover:text-white'),
        children: 'Lambri',
      },
      'ozk-lambri',
    )]
  }
  // Navlun / ambalaj tutarı (kullanıcı 19.12: "navlunu ve paletleri girerken hep euro giriyorum, projenin para birimi ne ise o olsun"):
  // kutu projenin para biriminde gösterir ve alır; kayıt eskisi gibi EUR tabanlı (hesap aynı) → eski projelerin tutarı değişmez.
  function ovRate(c) {
    try {
      var cat = APP && APP.getCatalog && APP.getCatalog()
      return Number(((cat && cat.exchangeRates) || {})[(c && c.currency) || 'EUR']) || 1
    } catch (e) {
      return 1
    }
  }
  function ovShow(v, c) {
    if (v == null || v === '' || !isFinite(v)) return ''
    return Math.round(Number(v) * ovRate(c) * 100) / 100
  }
  function ovIn(str, c) {
    if (str === '' || str == null) return null
    return Math.max(0, (parseFloat(str) || 0) / ovRate(c))
  }
  // v13.218: yazılan tutar kendi para biriminde saklanır (freightOverrideAmt / Cur, ambalajda packagingOverrideAmt / Cur) → kur
  // güncellenince kutu ve teklif yazılan tutarda kalır (eskiden 1000 USD ertesi gün 1004,12 oluyordu). EUR karşılığı (…Override) eskisi
  // gibi yazılır; başka bir yol EUR tutarı değiştirirse (…Eur farklı) yazılan tutar sayılmaz. EUR projede yalnız …Override (eskisi gibi).
  function ovKey(kind) { return kind === 'pack' ? 'packagingOverride' : 'freightOverride' }
  function ovMine(c, kind) {
    var k = ovKey(kind), cur = (c && c.currency) || 'EUR'
    if (!c || cur === 'EUR' || c[k] == null || c[k + 'Cur'] !== cur) return null
    var a = Number(c[k + 'Amt'])
    return isFinite(a) && a >= 0 && Number(c[k + 'Eur']) === Number(c[k]) ? a : null
  }
  function ovSet(kind, str, c) {
    var k = ovKey(kind), o = {}, cur = (c && c.currency) || 'EUR'
    var eur = ovIn(str, c)
    o[k] = eur
    var a = str === '' || str == null ? null : Math.max(0, parseFloat(str) || 0)
    if (eur != null && cur !== 'EUR') {
      o[k + 'Amt'] = a
      o[k + 'Cur'] = cur
      o[k + 'Eur'] = eur
    } else {
      o[k + 'Amt'] = void 0
      o[k + 'Cur'] = void 0
      o[k + 'Eur'] = void 0
    }
    return o
  }
  function ovShowK(kind, v, c) {
    var a = ovMine(c, kind)
    return a != null ? a : ovShow(v, c)
  }
  // hesapta (EUR): yazılan tutar varsa hesabın kuruyla çevrilir
  function ovEur(t, kind, cat) {
    var k = ovKey(kind), a = ovMine(t, kind)
    if (a == null) return t[k]
    var er = (cat && cat.exchangeRates) || (function () { try { var c2 = APP && APP.getCatalog && APP.getCatalog(); return c2 && c2.exchangeRates } catch (e) { return null } })() || {}
    var r = Number(er[t.currency]) || 0
    return r > 0 ? a / r : t[k]
  }
  function ovPh(c, auto) {
    var cur = (c && c.currency) || 'EUR'
    return cur === 'EUR' ? auto : 'Tutar ' + cur + ' · boş = ' + auto
  }
  // RAL 1019 Gri Bej (kullanıcı 19.12: LEVEL GROUP RUSSIA projesinin rengi). Fiyat sınıfı: 2. grup (OZKV.isG2 listesinde değil).
  var FIXED_COLORS = {
    RAL_1019: { key: 'RAL_1019', code: 'RAL 1019', name: 'Gri Bej (RAL 1019)', tier: 'colored', fill: '#a4917b', stroke: '#5e5245', category: 'other' },
  }
  function extraColors() {
    var o = {}
    for (var k0 in FIXED_COLORS) o[k0] = FIXED_COLORS[k0]
    for (var k in rehauColors) o[k] = rehauColors[k]
    var c = customColors()
    for (var k2 in c) o[k2] = c[k2]
    return o
  }

  function texFor(color) {
    if (!color) return null
    var k = color.key
    if (texByColorKey[k] && TEX[texByColorKey[k]]) return { id: texByColorKey[k], mode: 'replace' }
    if (LEGACY_TEX[k] && TEX[LEGACY_TEX[k]]) return { id: LEGACY_TEX[k], mode: 'replace' }
    if (color.woodgrain) {
      var tid = tintTex(color.fill)
      if (tid) return { id: tid, mode: 'replace' }
      return { id: 'grain', mode: 'blend' }
    }
    return null
  }

  /* Kendi kartela dokusu olmayan ahşap renkler (Fındık, Sheffield, kullanıcının eklediği ahşaplar):
     kullanıcı 04.12 "cevizdeki desen müthiş, hepsi onun gibi olsun" → Ceviz (REHAU 2050L, p10) damarı o rengin tonuna boyanır.
     Yalnız görünüm; renk adı / kodu / fiyat sınıfı değişmez. */
  var WSRC = null
  function loadWSrc() {
    if (WSRC || !TEX.p10) return
    WSRC = 'yükleniyor'
    try {
      var im = new Image()
      im.onload = function () {
        try {
          var c = document.createElement('canvas')
          c.width = im.width
          c.height = im.height
          var x = c.getContext('2d')
          x.drawImage(im, 0, 0)
          var d = x.getImageData(0, 0, c.width, c.height).data
          var n = d.length / 4,
            L = new Float32Array(n),
            s = 0,
            s2 = 0
          for (var i = 0; i < n; i++) {
            var l = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11
            L[i] = l
            s += l
            s2 += l * l
          }
          var m = s / n
          WSRC = { w: c.width, h: c.height, L: L, mean: m, sd: Math.sqrt(Math.max(1, s2 / n - m * m)) }
        } catch (e) {
          WSRC = null
        }
      }
      im.src = TEX.p10
    } catch (e) {
      WSRC = null
    }
  }
  function tintTex(hex) {
    var h = String(hex || '').replace('#', '').toLowerCase()
    if (!/^[0-9a-f]{6}$/.test(h)) return null
    var id = 'wt' + h
    if (TEX[id]) return id
    if (!WSRC || typeof WSRC === 'string') {
      loadWSrc()
      return null
    }
    try {
      var r = parseInt(h.slice(0, 2), 16),
        g = parseInt(h.slice(2, 4), 16),
        b = parseInt(h.slice(4, 6), 16)
      var c = document.createElement('canvas')
      c.width = WSRC.w
      c.height = WSRC.h
      var x = c.getContext('2d')
      var img = x.createImageData(c.width, c.height)
      var o = img.data,
        L = WSRC.L,
        m = WSRC.mean,
        sd = WSRC.sd
      for (var i = 0; i < L.length; i++) {
        var z = (L[i] - m) / sd
        var k = Math.max(0.35, Math.min(1.8, 1 + z * 0.24)) // ceviz damar kontrastı: ±%24 (1 sapma)
        o[i * 4] = Math.min(255, r * k)
        o[i * 4 + 1] = Math.min(255, g * k)
        o[i * 4 + 2] = Math.min(255, b * k)
        o[i * 4 + 3] = 255
      }
      x.putImageData(img, 0, 0)
      TEX[id] = c.toDataURL('image/jpeg', 0.85)
      return id
    } catch (e) {
      return null
    }
  }
  // Renk düğmesi / küçük örnek: gerçek doku (ahşap, hareli, metalik) ya da düz renk üzerinde hafif ışık
  function swatchBg(color) {
    try {
      if (!color) return null
      var t = texFor(color)
      if (t && t.mode === 'replace' && TEX[t.id]) return color.fill + ' url(' + TEX[t.id] + ') center / cover'
      return 'linear-gradient(145deg, rgba(255,255,255,.22), rgba(255,255,255,0) 45%, rgba(0,0,0,.18)), ' + color.fill
    } catch (e) {
      return null
    }
  }

  /* ---------------------------------------------- çalışma anı dokuları (cam) */
  var GEN = {}
  function genTextures() {
    try {
      var c = document.createElement('canvas')
      // Satina: ince asit gravür kumlama tanesi
      c.width = c.height = 160
      var x = c.getContext('2d')
      var r = rng(91)
      var img = x.createImageData(160, 160)
      for (var i = 0; i < img.data.length; i += 4) {
        var v = 228 + Math.floor(r() * 27)
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v
        img.data[i + 3] = Math.floor(70 + r() * 90)
      }
      x.putImageData(img, 0, 0)
      GEN.satin = c.toDataURL('image/png')
      // Buzlu / desenli cam: organik çakıl-kristal kabartma
      var d = document.createElement('canvas')
      d.width = d.height = 220
      var y = d.getContext('2d')
      var r2 = rng(7)
      y.fillStyle = 'rgba(255,255,255,0.35)'
      y.fillRect(0, 0, 220, 220)
      for (var k = 0; k < 340; k++) {
        var px = r2() * 220,
          py = r2() * 220,
          rad = 3 + r2() * 9
        var g = y.createRadialGradient(px - rad * 0.35, py - rad * 0.35, 0, px, py, rad)
        g.addColorStop(0, 'rgba(255,255,255,0.85)')
        g.addColorStop(0.55, 'rgba(255,255,255,0.25)')
        g.addColorStop(1, 'rgba(120,140,160,0.18)')
        y.fillStyle = g
        y.beginPath()
        y.arc(px, py, rad, 0, Math.PI * 2)
        y.fill()
        // kenar sarma (dikişsiz)
        if (px < rad || px > 220 - rad || py < rad || py > 220 - rad) {
          ;[-220, 0, 220].forEach(function (ox) {
            ;[-220, 0, 220].forEach(function (oy) {
              if (!ox && !oy) return
              y.beginPath()
              y.arc(px + ox, py + oy, rad, 0, Math.PI * 2)
              y.fill()
            })
          })
        }
      }
      GEN.pattern = d.toDataURL('image/png')
      // Genel ahşap damarı (dokusu olmayan ahşap renkler için, soft-light)
      if (TEX.p03) {
        var im = new Image()
        im.onload = function () {
          var e = document.createElement('canvas')
          e.width = im.width
          e.height = im.height
          var z = e.getContext('2d')
          z.drawImage(im, 0, 0)
          var data = z.getImageData(0, 0, e.width, e.height)
          var sum = 0
          for (var j = 0; j < data.data.length; j += 4) sum += data.data[j] * 0.3 + data.data[j + 1] * 0.59 + data.data[j + 2] * 0.11
          var mean = sum / (data.data.length / 4)
          for (var j2 = 0; j2 < data.data.length; j2 += 4) {
            var l = data.data[j2] * 0.3 + data.data[j2 + 1] * 0.59 + data.data[j2 + 2] * 0.11
            var vv = Math.max(0, Math.min(255, 128 + (l - mean) * 2.2))
            data.data[j2] = data.data[j2 + 1] = data.data[j2 + 2] = vv
          }
          z.putImageData(data, 0, 0)
          TEX.grain = e.toDataURL('image/jpeg', 0.8)
        }
        im.src = TEX.p03
      }
    } catch (e) {}
  }

  /* ===== Şişecam GlassTool camı: eksiksiz kayıt (kullanıcı: "camı oluştururken rengi, adı, fiyatı düzgün girilsin;
     diğer camlar gibi olsun, olmadan kaydetmesin" · "teklifteki görsellerinde cam çıkmıyor")
     GlassTool'un adı ("Şişecam 4(#2) + 16 Ar + 4 …") cam dizilimi olarak okunamıyordu → tek cam sanılıyor, ısıcam çıtası ve
     rengi çizilmiyordu. Kayıttan önce tamamlama penceresi: ad, kategori, görünüm (renk) ve fiyat zorunlu; dizilim (4+16+4),
     ısıcam / üçlü bilgisi camın üstüne yazılır. Fiyat GlassTool'un önerisiyle gelir, kullanıcı ne yazarsa o kaydedilir. */
  var GT_STYLE = [
    ['clear', 'Şeffaf (düzcam / klasik ısıcam)'],
    ['lowe', 'Low-E'],
    ['solar', 'Solar Low-E · Konfor'],
    ['triple', 'Üçlü cam'],
    ['reflect', 'Reflekte (aynalı)'],
    ['tint', 'Renkli / füme / bronz'],
    ['lam', 'Lamine (güvenlik)'],
    ['lamAc', 'Akustik lamine'],
    ['satin', 'Satina (mat)'],
    ['pattern', 'Buzlu (desenli)'],
  ]
  var GT_CAT = { clear: 'Standart Çift Isıcam', lowe: 'Isıcam Sinerji (Low-E)', solar: 'Isıcam Konfor (Solar Low-E)', triple: 'Üçlü Camlar (Triple)', reflect: 'Reflekte & Renkli Camlar', tint: 'Reflekte & Renkli Camlar', lam: 'Lamine & Akustik Güvenlik', lamAc: 'Lamine & Akustik Güvenlik', satin: 'Buzlu / Satina Camlar', pattern: 'Buzlu / Satina Camlar' }
  function gtNum(v) {
    var n = Math.round((+v || 0) * 10) / 10
    return String(n).replace('.', ',')
  }
  // GlassTool yapılandırmasından dizilim + görünüm
  function gtInfo(ctx) {
    var perf = ctx.perf || {},
      P = ctx.products || {},
      M = ctx.pvb || {}
    var panes = perf.activePanes || [],
      cav = perf.activeCavities || []
    var parts = []
    panes.forEach(function (p, i) {
      parts.push(p.isLaminated ? gtNum(p.thicknessMm) + gtNum(p.thickness2Mm) : gtNum(p.thicknessMm))
      if (cav[i]) parts.push(gtNum(cav[i].widthMm))
    })
    var fam = panes.map(function (p) {
      var pr = P[p.productId] || {}
      return { id: p.productId || '', fam: String(pr.family || ''), short: String(pr.shortName || '') }
    })
    var has = function (re) {
      return fam.some(function (f) {
        return re.test(f.fam + ' ' + f.id + ' ' + f.short)
      })
    }
    var lam = panes.some(function (p) {
        return p.isLaminated
      }),
      ac = panes.some(function (p) {
        return p.isLaminated && (M[p.pvbType] || {}).acoustic
      }),
      temp = panes.some(function (p) {
        return p.heatTreatment === 'tempered'
      })
    var n = panes.length,
      triple = n >= 3,
      igu = n >= 2
    var style = 'clear'
    if (has(/SATINA/)) style = 'satin'
    else if (has(/Reflektif|TENTESOL/)) style = 'reflect'
    else if (has(/TINTED/)) style = 'tint'
    else if (ac) style = 'lamAc'
    else if (lam) style = 'lam'
    else if (triple) style = 'triple'
    else if (has(/Solar Low-E|NEUTRAL|DEEP_BLUE/)) style = 'solar'
    else if (has(/Low-E/)) style = 'lowe'
    // ad: katalogdaki camlarla aynı düzen ("4+16+4 Isıcam Sinerji")
    var w = []
    var sol = has(/Solar Low-E|NEUTRAL|DEEP_BLUE/),
      low = has(/^Isı Kontrol/)
    if (triple) w.push(sol && low ? 'İç Sinerji Dış Konfor' : sol ? 'Konfor' : low ? 'Sinerji' : '', 'Üçlü Cam')
    else if (igu) w.push(style === 'satin' ? 'Satina Isıcam' : 'Isıcam', sol ? 'Konfor' : low ? 'Sinerji' : '')
    else w.push(lam ? 'Lamine Cam' : style === 'satin' ? 'Satina Cam' : 'Düzcam')
    if (style === 'reflect') w.push('Reflekte')
    if (style === 'tint') w.push('Dış Cam Renkli')
    if (lam && (igu || triple)) w.push('Lamine')
    if (ac) w.push('Akustik')
    if (temp) w.push('Temperli')
    var comp = parts.join('+')
    var name = (comp + (igu ? ' ' : 'mm ') + w.filter(Boolean).join(' ')).replace(/\s+/g, ' ').trim()
    return { comp: comp, igu: igu, triple: triple, style: style, name: name, cat: igu || lam ? GT_CAT[style] : 'Tek Camlar' }
  }
  function gtSave(Y, ctx, done) {
    var info
    try {
      info = gtInfo(ctx || {})
    } catch (e) {
      info = { comp: '', igu: true, triple: false, style: 'clear', name: Y.name, cat: 'Şişecam GlassTool Özel' }
    }
    var cat = (ctx && ctx.catalog) || {},
      G = cat.glasses || {}
    var typed = String((ctx && ctx.typed) || '').trim()
    var name0 = typed && !/^Şişecam\s/.test(typed) ? typed : info.name
    var taken = function (nm) {
      return Object.keys(G).some(function (k) {
        return G[k] && String(G[k].name).toLocaleLowerCase('tr') === String(nm).toLocaleLowerCase('tr')
      })
    }
    // katalogda aynı adlı cam varsa öneri ayrışsın (kayıtta aynı ad kabul edilmez)
    if (taken(name0)) name0 = name0 + ' Şişecam'
    for (var nn = 2; taken(name0) && nn < 50; nn++) name0 = name0.replace(/ \(\d+\)$/, '') + ' (' + nn + ')'
    var cats = []
    Object.keys(G).forEach(function (k) {
      var c = G[k] && G[k].category
      if (c && cats.indexOf(c) < 0 && !G[k].panel) cats.push(c)
    })
    if (cats.indexOf('Şişecam GlassTool Özel') < 0) cats.push('Şişecam GlassTool Özel')
    var sw = function (s) {
      var p = PAPER[s] || PAPER.clear
      return 'linear-gradient(135deg,' + p[0][0] + ',' + p[1][0] + ',' + p[2][0] + ')'
    }
    var m = aiModal(
      '<div class="ozk-ai-h"><b>🪟 Camı kataloğa ekle — bilgileri tamamla</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p">Cam, katalogdaki diğer camlar gibi kaydedilir: çizimde, 3D\'de ve teklif görselinde bu görünümle çıkar. Ad, kategori, görünüm ve fiyat girilmeden kaydedilmez.</p>' +
        '<div class="ozk-gt-info"><span>Dizilim <b>' + esc(info.comp || '–') + '</b></span><span>' + (info.triple ? 'Üçlü ısıcam' : info.igu ? 'Çift ısıcam' : 'Tek cam') + '</span><span>Ug <b>' + esc(String(Y.ug)) + '</b></span><span>' + esc(String(Y.thicknessMm)) + ' mm</span><span>' + esc(String(Y.weightKgPerM2)) + ' kg/m²</span>' + (Y.rwDb ? '<span>Rw ' + esc(String(Y.rwDb)) + ' dB</span>' : '') + '</div>' +
        '<label class="ozk-ai-lbl">Cam adı (teklifte bu ad görünür)<input data-n value="' + esc(name0) + '"></label>' +
        '<label class="ozk-ai-lbl">Kategori<select data-c>' +
        cats
          .map(function (c) {
            return '<option' + (c === info.cat ? ' selected' : '') + '>' + esc(c) + '</option>'
          })
          .join('') +
        '</select></label>' +
        '<div class="ozk-ai-lbl">Görünüm / renk (çizim, 3D ve teklif görseli)<div class="ozk-gt-sty">' +
        GT_STYLE.map(function (s) {
          return '<label><input type="radio" name="ozk-gt-s" value="' + s[0] + '"' + (s[0] === info.style ? ' checked' : '') + '><i style="background:' + sw(s[0]) + '"></i>' + esc(s[1]) + '</label>'
        }).join('') +
        '</div></div>' +
        '<label class="ozk-ai-lbl">Fiyat (€ / m², KDV hariç)<input data-p type="number" min="0" step="0.01" value="' + esc(String(Y.price || '')) + '"></label>' +
        '<p class="ozk-ai-p" style="margin-top:-4px">GlassTool önerisi: ' + esc(String(Y.price)) + ' € / m² (cam zammı dahil). Değiştirirsen yazdığın fiyat kaydedilir.</p>' +
        (Y.rwDb
          ? '<label class="ozk-ai-lbl">Ses yalıtımı Rw (dB)<input data-rw type="number" min="20" max="60" step="1" value="' + esc(String(Y.rwDb)) + '"></label>' +
            '<p class="ozk-ai-p" style="margin-top:-4px">Hesaplanan: ' + esc(String(Y.rwDb)) + ' dB. Şişecam GlassTool (glasstool.sisecam.com) aynı dizilimde farklı gösteriyorsa onu yaz — teklifte ve cam listesinde o yazılır.</p>'
          : '') +
        '<div class="ozk-ai-f"><span data-msg></span><button class="ozk-ai-go" data-ok>Kaydet</button></div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('[data-ok]').onclick = function () {
      var nm = m.querySelector('[data-n]').value.replace(/\s+/g, ' ').trim()
      var c = m.querySelector('[data-c]').value
      var sr = m.querySelector('input[name="ozk-gt-s"]:checked')
      var pr = +String(m.querySelector('[data-p]').value).replace(',', '.')
      var msg = m.querySelector('[data-msg]')
      if (nm.length < 3) return (msg.textContent = '⚠ Cam adını yazın')
      var dup = Object.keys(G).some(function (k) {
        return G[k] && String(G[k].name).toLocaleLowerCase('tr') === nm.toLocaleLowerCase('tr')
      })
      if (dup) return (msg.textContent = '⚠ Bu adla bir cam zaten var — farklı bir ad yazın')
      if (!c) return (msg.textContent = '⚠ Kategori seçin')
      if (!sr) return (msg.textContent = '⚠ Görünüm / renk seçin')
      if (!(pr > 0)) return (msg.textContent = '⚠ Fiyatı girin (0\'dan büyük)')
      var st = sr.value
      var rwI = m.querySelector('[data-rw]'),
        rwV = rwI ? Math.round(+String(rwI.value).replace(',', '.')) : 0,
        rwX = {}
      if (rwI && String(rwI.value).trim() !== '') {
        if (!(rwV >= 20 && rwV <= 60)) return (msg.textContent = '⚠ Rw 20–60 dB arasında olmalı')
        if (rwV !== Math.round(+Y.rwDb))
          rwX = { rwDb: rwV, ozkRw: 2, ozkRwSrc: 'sisecam', sisecamSpec: String(Y.sisecamSpec || '').replace(/Rw \d+ dB/, 'Rw ' + rwV + ' dB') }
      }
      var Y2 = Object.assign({}, Y, rwX, {
        name: nm,
        category: c,
        price: Math.round(pr * 100) / 100,
        ozkStyle: st,
        ozkComp: info.comp || undefined,
        ozkIgu: !!info.igu,
        ozkTriple: !!info.triple,
        frosted: st === 'satin' || st === 'pattern' ? true : !!Y.frosted,
      })
      aiClose()
      done(Y2)
    }
    setTimeout(function () {
      var i = m.querySelector('[data-n]')
      if (i) i.focus()
    }, 50)
  }
  // Eski (bu düzeltmeden önce kaydedilmiş) GlassTool camları: dizilimi adından / spec'inden çıkar
  function gtLegacy(g) {
    if (!g || !/^SISECAM_/.test(String(g.key || '')) || g.ozkComp) return null
    var s = String(g.sisecamSpec || g.name || '').split(' · ')[0].replace(/^Şişecam\s*/, '')
    var seg = s.split('+')
    var nums = seg.map(function (x) {
      var m = x.match(/(\d+(?:[.,]\d+)?)/)
      return m ? m[1] : ''
    })
    if (nums.some(function (x) {
      return !x
    }))
      return null
    return { comp: nums.join('+'), igu: seg.length >= 3, triple: seg.length >= 5 }
  }
  /* ------------------------------------------------------- cam sınıflandırma */
  var G_CACHE = {}
  function classify(g) {
    if (!g) return { style: 'clear', igu: true, triple: false }
    var ck = g.key + '|' + g.name + '|' + (g.ozkStyle || '')
    if (G_CACHE[ck]) return G_CACHE[ck]
    // GlassTool'dan eksiksiz kaydedilen cam: görünüm ve dizilim camın kendisinde
    if (g.ozkStyle && PAPER[g.ozkStyle]) return (G_CACHE[ck] = { style: g.panel ? 'panel' : g.ozkStyle, igu: !!g.ozkIgu && !g.panel, triple: !!g.ozkTriple })
    var lg = gtLegacy(g)
    // Tür, kategoriden değil camın kendi adından/kodundan belirlenir (kategoriler birden çok türü kapsar)
    var n = (String(g.name || '') + ' ' + String(g.key || '')).toLocaleLowerCase('tr')
    var cat = String(g.category || '')
    var single = /tek camlar/i.test(cat) || (!/\d\s*\+\s*\d/.test(String(g.name)) && !/ısıcam|isicam/.test(n))
    if (/^LMN/.test(g.key) || /^STN/.test(g.key)) single = true
    var compM = String(g.name || '').match(/^\s*(\d+(?:[.,]\d+)?(?:\s*lamine)?(?:\s*\+\s*\d+(?:[.,]\d+)?)+)/i)
    var triple = /üçlü|triple/.test(n) || (compM ? (compM[1].match(/\+/g) || []).length >= 4 : false)
    if (lg) {
      single = !lg.igu
      triple = lg.triple
    }
    var style = 'clear'
    if (g.panel) style = 'panel'
    else if (/jaluzi/.test(n)) style = 'blinds'
    else if (/satina|satin/.test(n)) style = 'satin'
    else if (/buzlu/.test(n) || g.frosted) style = 'pattern'
    else if (/reflekte|reflective/.test(n)) style = 'reflect'
    else if (/renkli|tinted|füme|bronz/.test(n)) style = 'tint'
    else if (/akustik|acoustic/.test(n)) style = 'lamAc'
    else if (/lamine|vsg|laminated/.test(n)) style = 'lam'
    else if (triple) style = 'triple'
    else if (/konfor|solar/.test(n)) style = 'solar'
    else if (/sinerji|low-?e|lowe/.test(n)) style = 'lowe'
    var r = { style: style, igu: !single && !g.panel, triple: triple }
    G_CACHE[ck] = r
    return r
  }

  /* --------------------------------------------------- cam renk paletleri */
  // [renk, opaklık] × 3 durak — paper: teklif kâğıdı (sabit, baskı dostu)
  var PAPER = {
    clear: [['#e4f3fb', 0.95], ['#bfe0f2', 0.9], ['#e9f6fc', 0.95]],
    lowe: [['#e5f5f1', 0.95], ['#bfe3da', 0.9], ['#eaf7f3', 0.95]],
    solar: [['#e2eaf3', 0.95], ['#bccbdd', 0.9], ['#e7eef6', 0.95]],
    triple: [['#dcf0ea', 0.96], ['#a9d6cb', 0.92], ['#e2f3ee', 0.96]],
    reflect: [['#eef2f6', 1], ['#a7b7c8', 0.95], ['#f2f5f8', 1]],
    tint: [['#efe5d8', 0.96], ['#cdb79d', 0.92], ['#f2eadf', 0.96]],
    lam: [['#e6f4fa', 0.96], ['#c6e3f1', 0.92], ['#ecf7fb', 0.96]],
    lamAc: [['#e7ebf9', 0.96], ['#c5cdf0', 0.92], ['#edf0fb', 0.96]],
    satin: [['#f3f6f8', 0.98], ['#e7edf1', 0.98], ['#f5f8f9', 0.98]],
    pattern: [['#eef3f6', 0.98], ['#dfe7ec', 0.98], ['#f1f5f7', 0.98]],
    blinds: [['#e4f3fb', 0.95], ['#bfe0f2', 0.9], ['#e9f6fc', 0.95]],
  }
  var STYLES = Object.keys(PAPER)

  /* ----------------------------------------------------------- SVG tanımları */
  function stops(n, list, cssPrefix) {
    var offs = ['0%', '52%', '100%']
    return list.map(function (s, i) {
      return n.jsx(
        'stop',
        cssPrefix
          ? { offset: offs[i], style: { stopColor: 'var(' + cssPrefix + i + 'c)', stopOpacity: 'var(' + cssPrefix + i + 'o)' } }
          : { offset: offs[i], stopColor: s[0], stopOpacity: s[1] },
        'st' + i,
      )
    })
  }

  function glassDefs(n, R, P) {
    var out = []
    STYLES.forEach(function (st) {
      var gid = 'ozkgg-' + st + '-' + R
      out.push(
        n.jsx(
          'linearGradient',
          { id: gid, x1: '0%', y1: '0%', x2: '100%', y2: '100%', children: stops(n, PAPER[st], P ? null : '--ozkg-' + st + '-') },
          gid,
        ),
      )
      if (st !== 'satin' && st !== 'pattern' && st !== 'blinds') return
      var pid = 'ozkg-' + st + '-' + R
      var size = st === 'satin' ? 60 : st === 'pattern' ? 110 : 24
      var kids = [n.jsx('rect', { width: 400, height: size, fill: 'url(#' + gid + ')' }, 'b')]
      if (st === 'satin' && GEN.satin)
        kids.push(n.jsx('image', { href: GEN.satin, width: 60, height: 60, opacity: P ? 0.55 : 0.75 }, 'n'))
      if (st === 'pattern' && GEN.pattern)
        kids.push(n.jsx('image', { href: GEN.pattern, width: 110, height: 110, opacity: P ? 0.7 : 0.85 }, 'n'))
      if (st === 'blinds') {
        kids.push(n.jsx('rect', { y: 3, width: 400, height: 17, fill: 'url(#ozkg-slat-' + R + ')' }, 's'))
        kids.push(n.jsx('line', { x1: 0, y1: 20.5, x2: 400, y2: 20.5, stroke: '#64748b', strokeOpacity: 0.35, strokeWidth: 1 }, 'l'))
      }
      out.push(
        n.jsx(
          'pattern',
          { id: pid, patternUnits: 'userSpaceOnUse', width: st === 'blinds' ? 400 : size, height: size, children: kids },
          pid,
        ),
      )
    })
    // Jaluzi lameli
    out.push(
      n.jsx(
        'linearGradient',
        {
          id: 'ozkg-slat-' + R,
          x1: '0',
          y1: '0',
          x2: '0',
          y2: '1',
          children: [
            n.jsx('stop', { offset: '0%', stopColor: '#f8fafc', stopOpacity: 0.95 }, 'a'),
            n.jsx('stop', { offset: '55%', stopColor: '#d5dce3', stopOpacity: 0.95 }, 'b'),
            n.jsx('stop', { offset: '100%', stopColor: '#a9b4bf', stopOpacity: 0.95 }, 'c'),
          ],
        },
        'slat',
      ),
    )
    // Gökyüzü yansıması (parlama bantları)
    var k = P ? 0.55 : 1
    out.push(
      n.jsx(
        'linearGradient',
        {
          id: 'ozk-sheen-' + R,
          x1: '0',
          y1: '0',
          x2: '1',
          y2: '1',
          children: [
            [0, 0],
            [0.13, 0],
            [0.165, 0.32 * k],
            [0.2, 0.05 * k],
            [0.245, 0.17 * k],
            [0.275, 0],
            [0.6, 0],
            [0.68, 0.06 * k],
            [0.78, 0],
            [1, 0],
          ].map(function (s, i) {
            return n.jsx('stop', { offset: s[0], stopColor: '#ffffff', stopOpacity: s[1] }, 'sh' + i)
          }),
        },
        'sheen',
      ),
    )
    // Üstten yumuşak gök ışığı (camın üst yarısı biraz daha aydınlık)
    out.push(
      n.jsx(
        'linearGradient',
        {
          id: 'ozk-sky-' + R,
          x1: '0',
          y1: '0',
          x2: '0',
          y2: '1',
          children: [
            n.jsx('stop', { offset: '0%', stopColor: '#ffffff', stopOpacity: P ? 0.22 : 0.16 }, 'a'),
            n.jsx('stop', { offset: '45%', stopColor: '#ffffff', stopOpacity: 0 }, 'b'),
            n.jsx('stop', { offset: '100%', stopColor: '#0b1b2b', stopOpacity: P ? 0.05 : 0.12 }, 'c'),
          ],
        },
        'sky',
      ),
    )
    return out
  }

  // Profil ışık-gölge (eğim) gradyanları: üst/alt/sol/sağ yüz + ortakayıt
  function bevelDefs(n, R, P) {
    var a = P ? 0.62 : 1
    function grad(id, x1, y1, x2, y2, st) {
      return n.jsx(
        'linearGradient',
        {
          id: id + '-' + R,
          x1: x1,
          y1: y1,
          x2: x2,
          y2: y2,
          children: st.map(function (s, i) {
            return n.jsx('stop', { offset: s[0], stopColor: s[1], stopOpacity: s[2] * a }, i)
          }),
        },
        id,
      )
    }
    var face = [
      [0, '#ffffff', 0.3],
      [0.12, '#ffffff', 0.1],
      [0.5, '#ffffff', 0],
      [0.84, '#000000', 0.04],
      [0.95, '#000000', 0.11],
      [1, '#000000', 0.22],
    ]
    var faceDark = [
      [0, '#000000', 0.05],
      [0.14, '#000000', 0.015],
      [0.5, '#000000', 0],
      [0.84, '#000000', 0.04],
      [0.95, '#000000', 0.11],
      [1, '#000000', 0.22],
    ]
    var bar = [
      [0, '#000000', 0.3],
      [0.07, '#000000', 0.08],
      [0.3, '#ffffff', 0.16],
      [0.5, '#ffffff', 0.05],
      [0.86, '#000000', 0.05],
      [0.93, '#000000', 0.12],
      [1, '#000000', 0.32],
    ]
    return [
      grad('ozkb-t', '0', '0', '0', '1', face),
      grad('ozkb-l', '0', '0', '1', '0', face),
      grad('ozkb-r', '1', '0', '0', '0', faceDark),
      grad('ozkb-b', '0', '1', '0', '0', faceDark),
      grad('ozkb-mv', '0', '0', '1', '0', bar),
      grad('ozkb-mh', '0', '0', '0', '1', bar),
    ]
  }

  var TW = 240,
    TH = 274
  function texPatterns(n, R, ckey, tex) {
    var src = TEX[tex.id]
    if (!src) return []
    function pat(dir) {
      var id = 'ozkw-' + ckey + '-' + dir + '-' + R
      return n.jsx(
        'pattern',
        {
          id: id,
          patternUnits: 'userSpaceOnUse',
          width: TW,
          height: TH * 2,
          patternTransform: dir === 'h' ? 'rotate(90)' : undefined,
          children: [
            n.jsx('image', { href: src, width: TW, height: TH, preserveAspectRatio: 'none' }, 'a'),
            n.jsx('image', { href: src, width: TW, height: TH, preserveAspectRatio: 'none', transform: 'translate(0,' + TH * 2 + ') scale(1,-1)' }, 'b'),
          ],
        },
        id,
      )
    }
    return [pat('v'), pat('h')]
  }

  // Çizim başına: kullanılan renk → doku eşlemesi (fill hex → renk)
  var HEX = {}

  function defs(n, R, P, t, i, L) {
    try {
      var out = glassDefs(n, R, P).concat(bevelDefs(n, R, P))
      var keys = {}
      ;[i && i.color, i && i.colorOutside].forEach(function (k) {
        if (k) keys[k] = 1
      })
      ;(L || []).forEach(function (u) {
        var p = u && u.unitPos
        if (p) {
          if (p.color) keys[p.color] = 1
          if (p.colorOutside) keys[p.colorOutside] = 1
        }
      })
      Object.keys(keys).forEach(function (k) {
        var c = t && t.colors && t.colors[k]
        if (!c) return
        var tx = texFor(c)
        if (!tx) return
        HEX[R + '|' + hexKey(c.fill)] = { key: k, tex: tx }
        out = out.concat(texPatterns(n, R, k, tx))
      })
      return out
    } catch (e) {
      return []
    }
  }

  /* --------------------------------------------------------------- cam dolgu */
  function glassFill(g, R, P) {
    try {
      var c = classify(g)
      if (c.style === 'panel') return null
      if (c.style === 'satin' || c.style === 'pattern' || c.style === 'blinds') return 'url(#ozkg-' + c.style + '-' + R + ')'
      return 'url(#ozkgg-' + c.style + '-' + R + ')'
    } catch (e) {
      return null
    }
  }

  function lambriFx(n, r, P) {
    var kids = [],
      step = 100 // mm: lambri çıta genişliği
    for (var y = r.y + step; y < r.y + r.h - 10; y += step)
      kids.push(n.jsx('line', { x1: r.x + 2, x2: r.x + r.w - 2, y1: y, y2: y, stroke: P ? '#94a3b8' : 'rgba(148,163,184,.75)', strokeWidth: 3 }, 'l' + y))
    kids.push(n.jsx('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: P ? 'rgba(241,245,249,.55)' : 'rgba(226,232,240,.12)' }, 'lb'))
    return n.jsx('g', { 'data-ozk': 'lambri', pointerEvents: 'none', children: kids })
  }
  function paneFx(n, r, g, P, O, R) {
    try {
      if (r && g && g.lambri && r.w >= 30 && r.h >= 30) return lambriFx(n, r, P)
      if (!r || !g || g.panel || r.w < 30 || r.h < 30) return null
      var c = classify(g)
      var kids = []
      kids.push(n.jsx('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: 'url(#ozk-sky-' + R + ')' }, 'sky'))
      if (c.style !== 'satin' && c.style !== 'pattern')
        kids.push(n.jsx('rect', { x: r.x, y: r.y, width: r.w, height: r.h, fill: 'url(#ozk-sheen-' + R + ')', opacity: c.style === 'reflect' ? 1.6 : 1 }, 'sheen'))
      var ins = Math.min(5, r.w / 30, r.h / 30)
      if (c.igu) {
        // Isıcam ara çıtası (warm-edge) — cam kenarında koyu ince bant
        var sw = Math.max(O * 1.1, 7)
        kids.push(
          n.jsx(
            'rect',
            {
              x: r.x + ins + sw / 2,
              y: r.y + ins + sw / 2,
              width: Math.max(1, r.w - 2 * ins - sw),
              height: Math.max(1, r.h - 2 * ins - sw),
              fill: 'none',
              className: 'ozk-spacer',
              stroke: P ? '#6b7280' : 'var(--ozk-spacer)',
              strokeOpacity: P ? 0.55 : 0.85,
              strokeWidth: sw,
            },
            'sp',
          ),
        )
        if (c.triple)
          kids.push(
            n.jsx(
              'rect',
              {
                x: r.x + ins + sw * 1.9,
                y: r.y + ins + sw * 1.9,
                width: Math.max(1, r.w - 2 * ins - sw * 3.8),
                height: Math.max(1, r.h - 2 * ins - sw * 3.8),
                fill: 'none',
                stroke: P ? '#9ca3af' : 'var(--ozk-spacer)',
                strokeOpacity: P ? 0.35 : 0.45,
                strokeWidth: Math.max(1, sw * 0.35),
              },
              'sp2',
            ),
          )
      }
      if (c.style === 'lam' || c.style === 'lamAc') {
        kids.push(
          n.jsx(
            'rect',
            {
              x: r.x + 2,
              y: r.y + 2,
              width: Math.max(1, r.w - 4),
              height: Math.max(1, r.h - 4),
              fill: 'none',
              stroke: c.style === 'lamAc' ? '#a5b4fc' : '#ffffff',
              strokeOpacity: P ? 0.9 : 0.55,
              strokeWidth: Math.max(1.2, O * 0.55),
              strokeDasharray: c.style === 'lamAc' ? O * 3 + ' ' + O * 1.5 : undefined,
            },
            'lm',
          ),
        )
      }
      return n.jsx('g', { pointerEvents: 'none', children: kids }, 'ozkfx')
    } catch (e) {
      return null
    }
  }

  /* ------------------------------------------------- gerçekçi profil halkası */
  function pts(a) {
    return a
      .map(function (p) {
        return p[0] + ',' + p[1]
      })
      .join(' ')
  }

  function ring(n, R, P, O, orig, Ee, ke, $, z, D, me, We, be) {
    var base = orig(Ee, ke, $, z, D, me, We, be)
    try {
      // v13.185: be dizi = eşik parça parça (yalnız kapı altı; OZKV.thrSeg)
      var seg = Array.isArray(be) ? be : null
      var e = Math.min(D, $ / 3, z / 3),
        lt = seg ? thrSide(seg, !1, e) : be ? 20 : e,
        ltR = seg ? thrSide(seg, !0, e) : lt
      if (!(e > 0)) return base
      var faces = {
        t: [[Ee, ke], [Ee + $, ke], [Ee + $ - e, ke + e], [Ee + e, ke + e]],
        l: [[Ee, ke], [Ee + e, ke + e], [Ee + e, ke + z - lt], [Ee, ke + z]],
        r: [[Ee + $, ke], [Ee + $, ke + z], [Ee + $ - e, ke + z - ltR], [Ee + $ - e, ke + e]],
      }
      if (!be) faces.b = [[Ee, ke + z], [Ee + e, ke + z - e], [Ee + $ - e, ke + z - e], [Ee + $, ke + z]]
      var thrParts = null
      if (seg) {
        thrParts = []
        seg.forEach(function (q, i) {
          var a = Ee + q.a * $, b2 = Ee + q.b * $
          if (q.t) thrParts.push([a, b2 - a])
          else faces['b' + (i ? i : '')] = [[a, ke + z], [b2, ke + z], [q.b >= 1 ? b2 - e : b2, ke + z - e], [q.a <= 0 ? a + e : a, ke + z - e]]
        })
      }
      var info = HEX[R + '|' + hexKey(me)]
      var kids = [base]
      Object.keys(faces).forEach(function (f) {
        var p = pts(faces[f])
        if (info) {
          var dir = f === 't' || f.charAt(0) === 'b' ? 'h' : 'v'
          kids.push(
            n.jsx(
              'polygon',
              {
                points: p,
                fill: 'url(#ozkw-' + info.key + '-' + dir + '-' + R + ')',
                style: info.tex.mode === 'blend' ? { mixBlendMode: 'soft-light' } : undefined,
                opacity: info.tex.mode === 'blend' ? 0.9 : 1,
              },
              'w' + f,
            ),
          )
        }
        kids.push(n.jsx('polygon', { points: p, fill: 'url(#ozkb-' + f.charAt(0) + '-' + R + ')' }, 'b' + f))
        kids.push(n.jsx('polygon', { points: p, fill: 'none', stroke: We, strokeWidth: O * 0.55, strokeOpacity: 0.75, strokeLinejoin: 'round' }, 'o' + f))
      })
      // İç conta (EPDM) çizgisi
      var g = [[Ee + e, ke + z - lt], [Ee + e, ke + e], [Ee + $ - e, ke + e], [Ee + $ - e, ke + z - ltR]]
      if (!be) g.push([Ee + e, ke + z - lt])
      kids.push(
        n.jsx(
          'polyline',
          {
            points: pts(g),
            fill: 'none',
            stroke: P ? '#334155' : '#111418',
            strokeOpacity: P ? 0.45 : 0.6,
            strokeWidth: Math.max(1, O * 0.9),
            strokeLinejoin: 'miter',
          },
          'gs',
        ),
      )
      // Alüminyum düşük eşik: belirgin metal profil (gerçek ölçü 20 mm), çerçevenin üstünde
      if (be) {
        var ty = ke + z - 20,
          gid = 'ozkthr-' + R
        kids.push(
          n.jsx(
            'defs',
            {
              children: n.jsxs('linearGradient', {
                id: gid,
                x1: 0,
                y1: 0,
                x2: 0,
                y2: 1,
                children: [
                  n.jsx('stop', { offset: '0', stopColor: '#f4f7fa' }, 'a'),
                  n.jsx('stop', { offset: '0.35', stopColor: '#c9d1da' }, 'b'),
                  n.jsx('stop', { offset: '0.6', stopColor: '#9aa6b3' }, 'c'),
                  n.jsx('stop', { offset: '1', stopColor: '#5f6b78' }, 'd'),
                ],
              }),
            },
            'thd',
          ),
        )
        var parts = thrParts || [[Ee, $]], big = parts[0]
        parts.forEach(function (pp, j) {
          if (pp[1] > big[1]) big = pp
          kids.push(n.jsx('rect', { x: pp[0], y: ty, width: pp[1], height: 20, fill: 'url(#' + gid + ')', stroke: '#2a3542', strokeWidth: Math.max(1.2, O * 0.9) }, 'thr' + (j || '')))
          ;[6.5, 13.5].forEach(function (dy, k) {
            kids.push(n.jsx('line', { x1: pp[0] + 6, y1: ty + dy, x2: pp[0] + pp[1] - 6, y2: ty + dy, stroke: '#4b5866', strokeOpacity: 0.7, strokeWidth: Math.max(0.6, O * 0.45) }, 'thg' + k + '-' + j))
          })
        })
        // okunur etiket (çizimde ve teklifte) — en geniş eşik parçasının ortasında
        var bx = big[0], bw = big[1]
        var fs = Math.max(22, Math.min(40, bw / 14)),
          lw = fs * 10,
          lh = fs * 1.5
        if (bw > lw + 40) {
          var lx = bx + bw / 2 - lw / 2,
            ly = ty - lh - 6
          kids.push(n.jsx('rect', { x: lx, y: ly, width: lw, height: lh, rx: lh / 2, fill: '#e8edf2', fillOpacity: 0.92, stroke: '#5f6b78', strokeWidth: Math.max(1, O * 0.6) }, 'thl'))
          kids.push(n.jsx('text', { x: bx + bw / 2, y: ly + lh / 2, textAnchor: 'middle', dominantBaseline: 'central', fontSize: fs, fontWeight: 700, fontFamily: 'ui-monospace, Menlo, monospace', fill: '#1f2933', children: 'ALU EŞİK 20 mm' }, 'tht'))
        }
      }
      return n.jsx('g', { children: kids })
    } catch (e2) {
      return base
    }
  }

  function bar(n, R, P, O, ge, me, be) {
    var vert = ge.dir === 'v'
    var x = vert ? ge.axis - me / 2 : ge.from,
      y = vert ? ge.from : ge.axis - me / 2,
      w = vert ? me : ge.to - ge.from,
      h = vert ? ge.to - ge.from : me
    var kids = [n.jsx('rect', { x: x, y: y, width: w, height: h, fill: be.fill, stroke: be.stroke, strokeWidth: O }, 'base')]
    try {
      var info = HEX[R + '|' + hexKey(be.fill)]
      if (info)
        kids.push(
          n.jsx(
            'rect',
            {
              x: x,
              y: y,
              width: w,
              height: h,
              fill: 'url(#ozkw-' + info.key + '-' + (vert ? 'v' : 'h') + '-' + R + ')',
              style: info.tex.mode === 'blend' ? { mixBlendMode: 'soft-light' } : undefined,
              opacity: info.tex.mode === 'blend' ? 0.9 : 1,
            },
            'w',
          ),
        )
      kids.push(n.jsx('rect', { x: x, y: y, width: w, height: h, fill: 'url(#ozkb-' + (vert ? 'mv' : 'mh') + '-' + R + ')' }, 'bv'))
      kids.push(n.jsx('rect', { x: x, y: y, width: w, height: h, fill: 'none', stroke: be.stroke, strokeWidth: O * 0.55, strokeOpacity: 0.75 }, 'o'))
    } catch (e) {}
    return n.jsx('g', { children: kids }, ge.id)
  }

  /* -------------------------------------------------- cam adı — 8 dil */
  var GT = {
    EN: { igu: 'Insulating glass unit', triple: 'Triple glazing', lowe: 'Low-E', doubleLowe: 'double Low-E', solar: 'solar-control Low-E (Konfor)', inLoweOutSolar: 'inner Low-E / outer solar-control', satin: 'satin, acid-etched', frosted: 'frosted / patterned', laminated: 'laminated safety glass (VSG)', acoustic: 'acoustic laminated', tempered: 'tempered (ESG)', bothTempered: 'both panes tempered', reflective: 'reflective', tinted: 'tinted outer pane', blinds: 'integrated blinds', float: 'Float glass', lamGlass: 'Laminated safety glass', satinGlass: 'Satin glass', frostedGlass: 'Frosted glass', sandwich: 'Sandwich panel', deco: 'Decorative door panel' },
    DE: { igu: 'Isolierglas', triple: 'Dreifach-Isolierglas', lowe: 'Wärmeschutz Low-E', doubleLowe: 'zweifach Low-E', solar: 'Sonnenschutz Low-E (Konfor)', inLoweOutSolar: 'innen Low-E / außen Sonnenschutz', satin: 'satiniert', frosted: 'Ornamentglas, matt', laminated: 'Verbundsicherheitsglas (VSG)', acoustic: 'Schallschutz-VSG', tempered: 'Einscheibensicherheitsglas (ESG)', bothTempered: 'beidseitig ESG', reflective: 'Reflexionsglas', tinted: 'Außenscheibe getönt', blinds: 'mit integrierter Jalousie', float: 'Floatglas', lamGlass: 'Verbundsicherheitsglas (VSG)', satinGlass: 'Satinatoglas', frostedGlass: 'Ornamentglas', sandwich: 'Sandwichpaneel', deco: 'Dekor-Türfüllung' },
    NL: { igu: 'Isolatieglas (HR)', triple: 'Triple beglazing (HR+++)', lowe: 'Low-E', doubleLowe: 'dubbel Low-E', solar: 'zonwerend Low-E (Konfor)', inLoweOutSolar: 'binnen Low-E / buiten zonwerend', satin: 'gesatineerd', frosted: 'figuurglas, mat', laminated: 'gelaagd veiligheidsglas', acoustic: 'akoestisch gelaagd', tempered: 'gehard (ESG)', bothTempered: 'beide ruiten gehard', reflective: 'reflecterend', tinted: 'getinte buitenruit', blinds: 'met geïntegreerde jaloezie', float: 'Floatglas', lamGlass: 'Gelaagd veiligheidsglas', satinGlass: 'Satijnglas', frostedGlass: 'Figuurglas', sandwich: 'Sandwichpaneel', deco: 'Decoratief deurpaneel' },
    FR: { igu: 'Double vitrage isolant', triple: 'Triple vitrage', lowe: 'faible émissivité', doubleLowe: 'double faible émissivité', solar: 'contrôle solaire (Konfor)', inLoweOutSolar: 'int. faible émissivité / ext. contrôle solaire', satin: 'satiné à l’acide', frosted: 'imprimé, dépoli', laminated: 'feuilleté de sécurité', acoustic: 'feuilleté acoustique', tempered: 'trempé', bothTempered: 'deux vitres trempées', reflective: 'réfléchissant', tinted: 'vitre extérieure teintée', blinds: 'store intégré', float: 'Verre float', lamGlass: 'Verre feuilleté de sécurité', satinGlass: 'Verre satiné', frostedGlass: 'Verre imprimé', sandwich: 'Panneau sandwich', deco: 'Panneau de porte décoratif' },
    IT: { igu: 'Vetrocamera', triple: 'Triplo vetro', lowe: 'basso emissivo', doubleLowe: 'doppio basso emissivo', solar: 'controllo solare (Konfor)', inLoweOutSolar: 'int. basso emissivo / est. controllo solare', satin: 'satinato all’acido', frosted: 'stampato, opaco', laminated: 'stratificato di sicurezza', acoustic: 'stratificato acustico', tempered: 'temperato', bothTempered: 'entrambe le lastre temperate', reflective: 'riflettente', tinted: 'lastra esterna colorata', blinds: 'con veneziana integrata', float: 'Vetro float', lamGlass: 'Vetro stratificato di sicurezza', satinGlass: 'Vetro satinato', frostedGlass: 'Vetro stampato', sandwich: 'Pannello sandwich', deco: 'Pannello porta decorativo' },
    RU: { igu: 'Однокамерный стеклопакет', triple: 'Двухкамерный стеклопакет', lowe: 'энергосберегающий Low-E', doubleLowe: 'двойной Low-E', solar: 'солнцезащитный Low-E (Konfor)', inLoweOutSolar: 'внутр. Low-E / наруж. солнцезащитный', satin: 'сатинированный', frosted: 'узорчатый матовый', laminated: 'триплекс', acoustic: 'шумозащитный триплекс', tempered: 'закалённый', bothTempered: 'оба стекла закалённые', reflective: 'зеркальный (отражающий)', tinted: 'тонированное наружное стекло', blinds: 'со встроенными жалюзи', float: 'Флоат-стекло', lamGlass: 'Триплекс', satinGlass: 'Сатинированное стекло', frostedGlass: 'Узорчатое стекло', sandwich: 'Сэндвич-панель', deco: 'Декоративная дверная панель' },
    AR: { igu: 'زجاج عازل مزدوج', triple: 'زجاج عازل ثلاثي', lowe: 'منخفض الانبعاث', doubleLowe: 'منخفض الانبعاث مزدوج', solar: 'تحكم شمسي منخفض الانبعاث (Konfor)', inLoweOutSolar: 'داخلي منخفض الانبعاث / خارجي تحكم شمسي', satin: 'ساتان مُعالج بالحمض', frosted: 'منقوش مثلّج', laminated: 'زجاج أمان مصفّح', acoustic: 'مصفّح عازل للصوت', tempered: 'مقسّى', bothTempered: 'اللوحان مقسّيان', reflective: 'عاكس', tinted: 'لوح خارجي ملوّن', blinds: 'بستائر مدمجة', float: 'زجاج فلوت', lamGlass: 'زجاج أمان مصفّح', satinGlass: 'زجاج ساتان', frostedGlass: 'زجاج منقوش', sandwich: 'لوح ساندويتش', deco: 'لوح باب زخرفي' },
    ES: { igu: 'Doble acristalamiento aislante', triple: 'Triple acristalamiento', lowe: 'bajo emisivo', doubleLowe: 'doble bajo emisivo', solar: 'control solar bajo emisivo (Konfor)', inLoweOutSolar: 'int. bajo emisivo / ext. control solar', satin: 'satinado al ácido', frosted: 'impreso, mate', laminated: 'laminado de seguridad', acoustic: 'laminado acústico', tempered: 'templado', bothTempered: 'ambas lunas templadas', reflective: 'reflectante', tinted: 'luna exterior tintada', blinds: 'con persiana integrada', float: 'Vidrio float', lamGlass: 'Vidrio laminado de seguridad', satinGlass: 'Vidrio satinado', frostedGlass: 'Vidrio impreso', sandwich: 'Panel sándwich', deco: 'Panel de puerta decorativo' },
    PT: { igu: 'Vidro duplo isolante', triple: 'Vidro triplo', lowe: 'baixo emissivo', doubleLowe: 'duplo baixo emissivo', solar: 'controlo solar baixo emissivo (Konfor)', inLoweOutSolar: 'int. baixo emissivo / ext. controlo solar', satin: 'acetinado a ácido', frosted: 'impresso, fosco', laminated: 'laminado de segurança', acoustic: 'laminado acústico', tempered: 'temperado', bothTempered: 'ambos os vidros temperados', reflective: 'refletor', tinted: 'vidro exterior colorido', blinds: 'com estore integrado', float: 'Vidro float', lamGlass: 'Vidro laminado de segurança', satinGlass: 'Vidro acetinado', frostedGlass: 'Vidro impresso', sandwich: 'Painel sanduíche', deco: 'Painel de porta decorativo' },
  }

  // v13.156 camsız teklif (kullanıcı 12.12: "camsız teklif vermek gibi bir durumumuz da var öyle olduğunda camı her yerden çıkarsın teklifteki
  // cam yerine de none yazsın"): pos.noGlass → cam fiyata, ağırlığa, cam / camcı listesine girmez; teklifte cam yerine "None" (10 dil).
  // Cam kalınlığı (pos.glass) çıta seçimi için yerinde kalır; panel / lambri dolgular aynen. noGlass yoksa her şey birebir aynı.
  var NG_T = { TR: 'Camsız', EN: 'None', DE: 'Keine', NL: 'Geen', FR: 'Aucun', IT: 'Nessuno', RU: 'Нет', AR: 'لا يوجد', ES: 'Ninguno', PT: 'Nenhum' }
  function ngTxt(lang) {
    return NG_T[String(lang || 'TR').toUpperCase()] || NG_T.EN
  }
  function ngRow(pos, geo, lang) {
    var pv = []
    ;((geo && geo.panes) || []).forEach(function (pn) {
      if (pn.panelKind === 'pvc' && pn.panelModel && pv.indexOf(pn.panelModel) < 0) pv.push(pn.panelModel)
    })
    return ngTxt(lang) + (pv.length ? ' · PVC Panel: ' + pv.join(', ') : '')
  }
  function gName(g, lang) {
    try {
      if (!g) return ''
      var name = String(g.name || '')
      var T = GT[String(lang || 'TR').toUpperCase()]
      if (!T) return name // TR ve bilinmeyen dil: Furkan'ın orijinal adı
      var low = name.toLocaleLowerCase('tr')
      if (g.panel && g.lambri) {
        var LB = { EN: 'PVC tongue-and-groove infill panel', DE: 'PVC-Paneelfüllung (Nut und Feder)', NL: 'PVC rabatdeel-vulling', FR: 'Remplissage lambris PVC', IT: 'Pannello perlinato in PVC', RU: 'Заполнение ПВХ-вагонкой', AR: 'حشوة ألواح PVC', ES: 'Relleno de lamas machihembradas de PVC', PT: 'Enchimento de lambrim em PVC' }
        var mm0 = (name.match(/^\s*(\d+)\s*mm/i) || [])[1]
        return (mm0 ? mm0 + ' mm ' : '') + (LB[String(lang || '').toUpperCase()] || LB.EN)
      }
      if (g.panel) {
        var mm = (name.match(/^\s*(\d+)\s*mm/i) || [])[1]
        return /dekor/i.test(low) ? T.deco + (name.match(/\b0\d{4}s\b/i) ? ' ' + name.match(/\b0\d{4}s\b/i)[0] : '') : (mm ? mm + ' mm ' : '') + T.sandwich
      }
      var comp = ''
      var m = name.match(/^\s*(\d+(?:[.,]\d+)?(?:\s*lamine)?(?:\s*\+\s*\d+(?:[.,]\d+)?)+)/i)
      var lgc = g.ozkComp || (gtLegacy(g) || {}).comp
      if (m) comp = m[1].replace(/\s*lamine/i, '').replace(/\s+/g, '')
      else if (lgc) comp = lgc
      else {
        var m2 = name.match(/^\s*(\d+(?:[.,]\d+)?)\s*mm/i)
        if (m2) comp = m2[1] + ' mm'
      }
      var c = classify(g)
      var f = []
      var doubleL = /çift\s*(yuz|yüz)?\s*sinerji/i.test(low)
      var inOut = /iç\s*sinerji\s*dış\s*konfor/i.test(low)
      if (inOut) f.push(T.inLoweOutSolar)
      else if (doubleL) f.push(T.doubleLowe)
      else {
        if (/konfor/.test(low)) f.push(T.solar)
        if (/sinerji/.test(low)) f.push(T.lowe)
        else if (/low-?e|lowe/.test(low)) f.push(T.lowe.replace(/\s*\(Sinerji\)/, ''))
      }
      if (/satina/.test(low)) f.push(T.satin)
      if (/buzlu/.test(low)) f.push(T.frosted)
      if (/akustik/.test(low)) f.push(T.acoustic)
      else if (/lamine|vsg/.test(low)) f.push(T.laminated)
      if (/çift taraf temper|dc temper \+ dc temper/.test(low)) f.push(T.bothTempered)
      else if (/temper/.test(low)) f.push(T.tempered)
      if (/reflekte/.test(low)) f.push(T.reflective)
      if (/renkli/.test(low)) f.push(T.tinted)
      if (/jaluzi/.test(low)) f.push(T.blinds)
      var type
      if (c.igu) type = c.triple ? T.triple : T.igu
      else if (/lamine/.test(low)) {
        type = T.lamGlass
        f = f.filter(function (x) {
          return x !== T.laminated
        })
      } else if (/satina/.test(low)) {
        type = T.satinGlass
        f = f.filter(function (x) {
          return x !== T.satin
        })
      } else if (/buzlu/.test(low)) {
        type = T.frostedGlass
        f = f.filter(function (x) {
          return x !== T.frosted
        })
      } else type = T.float
      if (!comp && !f.length && !/düzcam|isıcam|lamine|satina|buzlu|jaluzi|üçlü/.test(low)) return name
      return (comp ? comp + ' ' : '') + type + (f.length ? ' — ' + f.join(', ') : '')
    } catch (e) {
      return g && g.name
    }
  }

  /* ------------------------------------------------------------------ 3D */
  var IMG = {}
  function imgFor(id) {
    if (IMG[id]) return IMG[id]
    var im = new Image()
    im.src = TEX[id]
    IMG[id] = im
    return im
  }

  function mat3D(mat, color, CT) {
    try {
      var tx = texFor(color)
      if (!tx || tx.mode !== 'replace' || !CT || !TEX[tx.id]) return mat
      var im = imgFor(tx.id)
      var t = new CT(im)
      t.wrapS = t.wrapT = 1000 // RepeatWrapping
      t.colorSpace = 'srgb'
      t.anisotropy = 4
      if (im.complete) t.needsUpdate = true
      else
        im.addEventListener('load', function () {
          t.needsUpdate = true
        })
      mat.map = t
      mat.color && mat.color.set && mat.color.set(0xffffff)
      mat.roughness = 0.62
      mat.userData = mat.userData || {}
      mat.userData.ozkTex = true
      mat.needsUpdate = true
    } catch (e) {}
    return mat
  }

  var G3 = {
    clear: { color: 0x8fd3f0, opacity: 0.3 },
    lowe: { color: 0x93d6cb, opacity: 0.32 },
    solar: { color: 0x8eaccd, opacity: 0.4 },
    triple: { color: 0x7fcbbf, opacity: 0.4 },
    reflect: { color: 0xb9c9d9, opacity: 0.74, metalness: 0.65, roughness: 0.04 },
    tint: { color: 0x9a7b5a, opacity: 0.52 },
    lam: { color: 0xa9dcf2, opacity: 0.36 },
    lamAc: { color: 0xb3bff0, opacity: 0.38 },
    satin: { color: 0xeef3f6, opacity: 0.84, roughness: 0.62, metalness: 0 },
    pattern: { color: 0xe6edf2, opacity: 0.8, roughness: 0.5, metalness: 0 },
    blinds: { color: 0xdfe6ec, opacity: 0.78, roughness: 0.45, metalness: 0 },
  }
  function glass3D(g, base) {
    try {
      var c = classify(g)
      var o = G3[c.style]
      if (!o) return base
      var r = {}
      for (var k in base) r[k] = base[k]
      for (var k2 in o) r[k2] = o[k2]
      r.envMapIntensity = 1.25
      return r
    } catch (e) {
      return base
    }
  }


  /* ============================================= 3D GERÇEKÇİLİK (6.2) */
  function clamp01(x) {
    return x < 0 ? 0 : x > 1 ? 1 : x
  }
  function ease(x) {
    x = clamp01(x)
    return x * x * (3 - 2 * x)
  }
  // Cam dizilimi: "4+16+4+16+4" → [4,16,4,16,4]; "44+12+4" → lamine 8.76 + 12 + 4
  function glassStack(g) {
    var name = String((g && g.name) || '')
    var total = (g && g.thicknessMm) || 24
    var m = name.match(/^\s*(\d+(?:[.,]\d+)?(?:\s*lamine)?(?:\s*\+\s*\d+(?:[.,]\d+)?)+)/i)
    var parts = []
    if (m) {
      m[1].split('+').forEach(function (t, i) {
        var v = parseFloat(t.replace(',', '.'))
        if (!(v > 0)) return
        if (i % 2 === 0) {
          // 44 / 33 / 55 / 44.2 → iki cam + PVB
          var lam = /^\s*(\d)\1(?:[.,]\d)?\s*$/.test(t.replace(/lamine/i, '')) || /lamine/i.test(t)
          if (lam && v >= 11) {
            var a = Math.floor(v / 10)
            parts.push({ glass: true, t: a * 2 + 0.76, lam: true })
          } else parts.push({ glass: true, t: v })
        } else parts.push({ glass: false, t: v })
      })
    }
    if (!parts.length || !parts[0].glass) {
      if (total <= 12) parts = [{ glass: true, t: total }]
      else parts = [{ glass: true, t: 4 }, { glass: false, t: total - 8 }, { glass: true, t: 4 }]
    }
    var sum = parts.reduce(function (a, b) {
      return a + b.t
    }, 0)
    var k = Math.abs(sum - total) > 2 && total > 0 ? total / sum : 1
    parts.forEach(function (x) {
      x.t *= k
    })
    return parts
  }
  // Tek kutu cam → gerçek katmanlar: cam levhaları, aradaki boşluk, ara çıta (warm-edge), lamine PVB
  function glassLayers(mesh, g, pane) {
    try {
      if (!mesh || !mesh.geometry || !mesh.material || !g || g.panel || (pane && pane.panelModel)) return
      var mat = mesh.material
      if (!mat.transparent) return
      var P = mesh.geometry.parameters
      if (!P || !P.width || !P.height) return
      var W = P.width,
        H = P.height,
        U = 0.001
      var parts = glassStack(g)
      var nGlass = parts.filter(function (x) {
        return x.glass
      }).length
      var Box = mesh.geometry.constructor,
        Mesh = mesh.constructor,
        Mat = mat.constructor
      var op = mat.opacity == null ? 0.34 : mat.opacity
      var a = 1 - Math.pow(1 - Math.min(0.92, op), 1 / Math.max(1, nGlass * 2))
      var face = mat.clone()
      face.opacity = Math.max(0.05, a)
      face.depthWrite = false
      var edge = new Mat({ color: 0x8fcfb8, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.78 })
      var spacerM = new Mat({ color: 0x2b2f34, roughness: 0.62, metalness: 0.15 })
      var pvb = new Mat({ color: 0xf4f6f2, roughness: 0.4, transparent: true, opacity: 0.12, depthWrite: false })
      var total = parts.reduce(function (s, x) {
        return s + x.t
      }, 0)
      var z = -total / 2
      var mats = [edge, edge, edge, edge, face, face]
      var sp = 0.0095 // ara çıta görünen yüksekliği
      parts.forEach(function (x) {
        var t = x.t * U,
          zc = (z + x.t / 2) * U
        if (x.glass) {
          var gm = new Mesh(new Box(W, H, t), mats)
          gm.position.set(0, 0, zc)
          gm.renderOrder = 2
          mesh.add(gm)
          if (x.lam) {
            var pv = new Mesh(new Box(W * 0.999, H * 0.999, 0.00076), pvb)
            pv.position.set(0, 0, zc)
            mesh.add(pv)
          }
        } else {
          // ara çıta çerçevesi (kenardan 1 mm içeride, butil dahil)
          var d = t * 0.98,
            ins = 0.001
          ;[
            [W - 2 * ins, sp, 0, H / 2 - ins - sp / 2],
            [W - 2 * ins, sp, 0, -H / 2 + ins + sp / 2],
            [sp, H - 2 * ins - 2 * sp, -W / 2 + ins + sp / 2, 0],
            [sp, H - 2 * ins - 2 * sp, W / 2 - ins - sp / 2, 0],
          ].forEach(function (b) {
            var sm = new Mesh(new Box(b[0], b[1], d), spacerM)
            sm.position.set(b[2], b[3], zc)
            mesh.add(sm)
          })
        }
        z += x.t
      })
      var hidden = mat.clone()
      hidden.visible = false
      mesh.material = hidden
      mesh.userData.ozkLayered = true
    } catch (e) {}
  }

  // Gerçekçi pencere / kapı kolu (rozet + boyun + kavrama); kapalıyken aşağı bakar
  function lever3D(C, T, o) {
    try {
      var M = C.M,
        B = C.B,
        Cy = C.C,
        Sp = C.S,
        G = C.G
      var t = o.t,
        door = o.door,
        hs = o.hs
      var mat = o.mat.clone ? o.mat.clone() : o.mat
      if (mat.roughness != null) mat.roughness = Math.min(mat.roughness, 0.3)
      function cyl(r1, r2, h, seg) {
        return new M(new Cy(r1, r2, h, seg || 24), mat)
      }
      // rozet (yuvarlatılmış dikdörtgen)
      var rw = door ? 0.034 : hs ? 0.036 : 0.029,
        rh = door ? 0.2 : hs ? 0.15 : 0.052,
        rd = 0.011
      var ro = new G()
      ro.position.set(o.r, o.y - (door ? 0.03 : 0), o.k + t * (rd / 2))
      var core = new M(new B(rw, rh, rd), mat)
      ro.add(core)
      ;[rh / 2, -rh / 2].forEach(function (yy) {
        var c = cyl(rw / 2, rw / 2, rd, 28)
        c.rotation.x = Math.PI / 2
        c.position.y = yy
        ro.add(c)
      })
      if (door) {
        var key = new M(new Cy(0.0085, 0.0085, 0.004, 20), new mat.constructor({ color: 0x1d1f22, roughness: 0.5, metalness: 0.6 }))
        key.rotation.x = Math.PI / 2
        key.position.set(0, -0.06, t * (rd / 2 + 0.001))
        ro.add(key)
      }
      T.add(ro)
      // döner kısım
      var w = new G()
      w.position.set(o.r, o.y, o.k + t * rd)
      var collar = cyl(0.0135, 0.0135, 0.004, 28)
      collar.rotation.x = Math.PI / 2
      collar.position.z = t * 0.002
      w.add(collar)
      var neckL = 0.03
      var neck = cyl(0.0092, 0.0102, neckL, 24)
      neck.rotation.x = Math.PI / 2
      neck.position.z = t * (0.004 + neckL / 2)
      w.add(neck)
      var zg = t * (0.004 + neckL)
      var elbow = new M(new Sp(0.0102, 20, 16), mat)
      elbow.position.z = zg
      elbow.castShadow = true
      w.add(elbow)
      var L = door ? 0.135 : hs ? 0.19 : 0.118
      var grip = cyl(0.0098, 0.0082, L, 24)
      var tip = new M(new Sp(0.0082, 20, 16), mat)
      grip.castShadow = true
      if (door) {
        var dir = o.right ? -1 : 1
        grip.rotation.z = Math.PI / 2
        grip.position.set((dir * L) / 2, 0, zg)
        tip.position.set(dir * L, 0, zg)
      } else {
        // aşağı doğru, uca doğru hafif dışa kıvrık
        grip.position.set(0, -L / 2, zg + t * 0.003)
        grip.rotation.x = t * 0.05
        tip.position.set(0, -L, zg + t * 0.0085)
      }
      w.add(grip)
      w.add(tip)
      T.add(w)
      return { group: T, leverPivot: w }
    } catch (e) {
      return null
    }
  }

  // Kanat animasyonu: kol dönüşü, HOK sırası (aktif → levye → pasif), çift açılım vasistas
  var REG = new Set()
  var TILT = { target: 0, cur: 0 }
  function sashInfo(j) {
    var z = j.__ozk
    if (!z) return null
    if (z.role === undefined) {
      z.role = 'single'
      var par = j.pivot.parent
      var list = (par && par.userData.ozkSashes) || []
      if (par) par.userData.ozkSashes = list
      if (list.indexOf(j) < 0) list.push(j)
      list.forEach(function (x) {
        var a = x.__ozk,
          b = list.filter(function (y) {
            return y !== x && y.__ozk.sash.leafId === a.sash.leafId && (y.opening === 'turn' || y.opening === 'tiltturn')
          })[0]
        if (!b || (x.opening !== 'turn' && x.opening !== 'tiltturn')) return
        a.role = a.sash.active ? 'hokActive' : 'hokPassive'
      })
    }
    return z
  }
  function levye(j) {
    var z = j.__ozk
    if (z.levye) return z.levye
    var C = z.C,
      mat = z.hw && z.hw.clone ? z.hw.clone() : z.hw
    // Stulp levyesi kanadın ön yüzünde değil, birleşme kenarında (ispanyolet kanalında) durur — kullanıcı düzeltmesi;
    // aktif kanat kapalıyken görünmez, açılınca kenarda görünür ve dışa doğru çevrilir
    var sx = z.sash.hinge === 'right' ? -1 : 1
    var edgeX = (z.sash.hinge === 'right' ? 0 : z.w) + sx * 0.002
    var zz = z.depth * 0.12
    var base = new C.M(new C.B(0.004, 0.19, 0.016), mat)
    base.position.set(edgeX, z.h / 2, zz)
    z.inner.add(base)
    var piv = new C.G()
    piv.position.set(edgeX + sx * 0.005, z.h / 2 + 0.07, zz)
    var bar = new C.M(new C.B(0.006, 0.13, 0.012), mat)
    bar.position.set(0, -0.065, 0)
    bar.castShadow = true
    piv.add(bar)
    var grip = new C.M(new C.B(0.009, 0.022, 0.016), mat)
    grip.position.set(sx * 0.002, -0.124, 0)
    piv.add(grip)
    var ax = new C.M(new C.C(0.005, 0.005, 0.02, 16), mat)
    ax.rotation.z = Math.PI / 2
    piv.add(ax)
    z.inner.add(piv)
    z.levye = piv
    tagPivot(j, z)
    return piv
  }
  // Müşteri 3D dosyası için: kanat hareket bilgisi sahne verisine yazılır (fiyat yok)
  function tagPivot(j, z) {
    try {
      var s = z.sash
      j.pivot.userData.ozk = {
        opening: j.opening,
        hinge: j.hinge,
        openDirection: j.openDirection,
        baseX: j.baseX,
        baseY: j.baseY,
        baseZ: j.baseZ,
        slideDir: j.slideDir,
        slideTravelM: j.slideTravelM,
        role: z.role,
        door: !!s.door,
        right: s.handleSide ? s.handleSide === 'right' : s.hinge === 'left',
        lever: j.leverPivot ? j.leverPivot.uuid : null,
        levye: z.levye ? z.levye.uuid : null,
      }
    } catch (e) {}
  }
  function anim3D(j, O, orig) {
    try {
      j.__lastO = O
      j.__orig = orig
      var z = sashInfo(j)
      if (!z) return orig(j, O)
      REG.add(j)
      tagPivot(j, z)
      try {
        hinge3D(j)
      } catch (e) {}
      var op = j.opening
      if (j.psk) {
        // Volkswagen: Kanat sürgüsü → paralel çıkış + kayma; Vasistas sürgüsü → devirme (havalandırma)
        var tl = TILT.cur
        if (tl > 0.001 && O < 0.001) {
          j.pivot.rotation.y = 0
          j.pivot.position.set(j.baseX, j.baseY, j.baseZ)
          j.pivot.rotation.x = ease((tl - 0.08) / 0.92) * (Math.PI / 9)
          if (j.leverPivot) j.leverPivot.rotation.z = (Math.PI / 2) * ease(tl / 0.12)
          return
        }
        psk3d(j, ease((O - 0.08) / 0.92))
        if (j.leverPivot) j.leverPivot.rotation.z = Math.PI * ease(O / 0.1)
        return
      }
      if (op !== 'turn' && op !== 'tiltturn') return orig(j, O)
      var s = z.sash
      var right = s.handleSide ? s.handleSide === 'right' : s.hinge === 'left'
      if (z.role === 'hokPassive') {
        var lv = ease((O - 0.6) / 0.12)
        levye(j).rotation.x = -lv * Math.PI * 0.55
        j.pivot.rotation.x = 0
        return orig(j, ease((O - 0.72) / 0.28))
      }
      var p = z.role === 'hokActive' ? ease((O - 0.08) / 0.5) : ease((O - 0.08) / 0.92)
      var tilt = op === 'tiltturn' ? TILT.cur : 0
      var hp = j.leverPivot
      if (tilt > 0.001 && O < 0.001) {
        j.pivot.rotation.y = 0
        var I = j.openDirection === 'outward' ? -1 : 1
        j.pivot.rotation.x = I * ease((tilt - 0.08) / 0.92) * (Math.PI / 9)
        if (hp && !s.door) hp.rotation.z = Math.PI * ease(tilt / 0.12)
        return
      }
      j.pivot.rotation.x = 0
      orig(j, p)
      if (hp) {
        if (s.door) {
          var dir = right ? -1 : 1
          hp.rotation.z = -dir * 0.6 * Math.sin(Math.PI * clamp01(O / 0.2))
        } else hp.rotation.z = (right ? -1 : 1) * (Math.PI / 2) * ease(O / 0.1)
      }
    } catch (e) {
      return orig(j, O)
    }
  }
  function tiltLoop() {
    var d = TILT.target - TILT.cur
    if (Math.abs(d) > 0.0008) {
      TILT.cur += d * 0.14
      if (Math.abs(TILT.target - TILT.cur) <= 0.0008) TILT.cur = TILT.target
      REG.forEach(function (j) {
        if (!j.pivot || !j.pivot.parent) return REG.delete(j)
        if ((j.opening === 'tiltturn' || j.psk) && j.__orig) anim3D(j, j.__lastO || 0, j.__orig)
      })
    }
    requestAnimationFrame(tiltLoop)
  }
  requestAnimationFrame(tiltLoop)
  // 3D görünüme "Vasistas" kaydırma çubuğu (çift açılımlı kanatlar)
  // Vasistas sürgüsü üst çubukta Kanat / Panjur / Sineklik sürgülerinin yanında (aynı görünüm)
  function tiltBar(has) {
    var kin = document.querySelector('input[type=range].accent-emerald-500')
    var grp = kin && kin.parentElement,
      row = grp && grp.parentElement
    var cur = document.getElementById('ozk-tilt-bar')
    if (!has || !row) {
      if (cur) cur.style.display = 'none'
      return !!row
    }
    if (!cur || cur.parentElement !== row) {
      if (cur) cur.remove()
      cur = document.createElement('div')
      cur.id = 'ozk-tilt-bar'
      cur.className = grp.className
      cur.title = 'Çift açılımlı kanatları vasistas (devirme) konumuna getirir. Kanat açıkken önce kanadı kapatın.'
      cur.innerHTML = '<button type="button" class="flex items-center gap-1 font-bold text-ink-300 hover:text-white"><span style="font-size:12px;line-height:1">⤓</span><span>Vasistas</span></button><input type="range" min="0" max="100" step="1" class="w-14" style="accent-color:#8b5cf6">'
      var inp = cur.querySelector('input'),
        btn = cur.querySelector('button')
      inp.addEventListener('input', function () {
        TILT.target = inp.value / 100
      })
      btn.addEventListener('click', function () {
        TILT.target = TILT.target > 0 ? 0 : 1
        inp.value = Math.round(TILT.target * 100)
      })
      // en sona: Kanat / Panjur / Sineklik gruplarının hemen arkasına
      var groups = Array.prototype.filter.call(row.children, function (c) {
        return c.querySelector && c.querySelector('input[type=range].w-14')
      })
      var last = groups[groups.length - 1] || grp
      row.insertBefore(cur, last.nextSibling)
    }
    cur.style.display = ''
    var v = Math.round(TILT.target * 100)
    var inp2 = cur.querySelector('input')
    if (document.activeElement !== inp2) inp2.value = v
    cur.querySelector('button').style.color = v > 0 ? '#a78bfa' : ''
    return true
  }
  function tiltUI() {
    try {
      var has = false
      REG.forEach(function (j) {
        if (j.opening === 'tiltturn' && j.pivot && j.pivot.parent) has = true
      })
      if (tiltBar(has)) {
        document.querySelectorAll('.ozk-tilt').forEach(function (u) {
          u.style.display = 'none'
        })
        return
      }
      document.querySelectorAll('canvas[data-engine^="three"]').forEach(function (cv) {
        var box = cv.parentElement
        if (!box) return
        var ui = box.querySelector(':scope > .ozk-tilt')
        if (!has) {
          if (ui) ui.style.display = 'none'
          return
        }
        if (!ui) {
          if (getComputedStyle(box).position === 'static') box.style.position = 'relative'
          ui = document.createElement('label')
          ui.className = 'ozk-tilt'
          ui.title = 'Çift açılımlı kanatları vasistas (devirme) konumuna getirir. Kanat açıkken önce kanadı kapatın.'
          ui.innerHTML = '<span>⤓ Vasistas</span><input type="range" min="0" max="100" step="1"><b>0%</b>'
          var inp = ui.querySelector('input'),
            lab = ui.querySelector('b')
          inp.addEventListener('input', function () {
            TILT.target = inp.value / 100
            lab.textContent = inp.value + '%'
            document.querySelectorAll('.ozk-tilt input').forEach(function (x) {
              if (x !== inp) {
                x.value = inp.value
                x.parentNode.querySelector('b').textContent = inp.value + '%'
              }
            })
          })
          ;['pointerdown', 'wheel', 'mousedown', 'touchstart'].forEach(function (ev) {
            ui.addEventListener(ev, function (e) {
              e.stopPropagation()
            })
          })
          box.appendChild(ui)
        }
        ui.style.display = ''
        ui.querySelector('input').value = Math.round(TILT.target * 100)
        ui.querySelector('b').textContent = Math.round(TILT.target * 100) + '%'
      })
    } catch (e) {}
  }


  /* ============================================= AKSESUAR: menteşe kapakları + tahliye kapakları (6.2) */
  // Renk: programın aksesuar / kol rengi (Beyaz, Gümüş Gri, Koyu Kahve, Siyah …)
  function capRect(n, k, x, y, w, h, hw, O) {
    return n.jsxs(
      'g',
      {
        className: 'pointer-events-none',
        children: [
          // renk style ile: gündüz modunun çizim renk eşlemesi aksesuar rengini değiştirmesin
          n.jsx('rect', { x: x, y: y, width: w, height: h, rx: Math.min(w, h) * 0.35, style: { fill: hw.body, stroke: hw.stroke, strokeWidth: Math.max(1.2, O * 0.9) } }),
          n.jsx('rect', { x: x + w * 0.18, y: y + h * 0.14, width: w * 0.64, height: Math.max(1, h * 0.12), rx: 1, style: { fill: hw.lever, fillOpacity: 0.55 } }),
        ],
      },
      k,
    )
  }
  // 2D kanat: menteşe tarafında kapaklar (pencere 2, kapı 3); içe açılan kanatta içeriden, dışa açılanda dışarıdan görünür
  // 2D 3D ayarlı kapı menteşesi (kullanıcı 08.12: "2D çizimini yaparken de görünsün bu menteşe türü"): menteşe kenarında,
  // kasa–kanat çizgisinin üstünde iki parçalı silindir gövde (metal parlaklığı + pim çizgisi) + kanat plakası. Koyu doğramada da
  // seçilsin diye açık kontur. Kapıda iç ve dış görünüşün ikisinde de çizilir (müşteri menteşeyi her çizimde görsün).
  function doorHinge2D(n, k, x, y, w, h, hw, O, dir) {
    // örnek (kullanıcı 08.12): üstte kısa gövde + kanat tarafında yaprak (daha geniş), ince ara çizgi, altta uzun silindir
    var sw = Math.max(1.1, O * 0.8),
      g = Math.max(3, h * 0.03),
      th = h * 0.36,
      bh = h - th - g,
      bx = x - w / 2,
      lw = w * 0.62,
      lx = dir > 0 ? bx + w * 0.55 : bx + w * 0.45 - lw,
      bw2 = w * 0.9
    var body = hw.body || '#eef0f2',
      edge = hw.stroke || '#5b636c'
    var halo = function (xx, yy, ww, hh, rr, kk) {
      return n.jsx('rect', { x: xx - sw, y: yy - sw, width: ww + 2 * sw, height: hh + 2 * sw, rx: rr + sw, style: { fill: 'none', stroke: '#f3f5f7', strokeOpacity: 0.85, strokeWidth: sw } }, kk)
    }
    var shade = function (xx, yy, ww, hh, kk) {
      return [
        n.jsx('rect', { x: xx + ww * 0.18, y: yy + hh * 0.07, width: ww * 0.22, height: hh * 0.86, rx: ww * 0.11, style: { fill: '#ffffff', fillOpacity: 0.55 } }, kk + 'h'),
        n.jsx('rect', { x: xx + ww * 0.66, y: yy + hh * 0.07, width: ww * 0.14, height: hh * 0.86, rx: ww * 0.07, style: { fill: '#000000', fillOpacity: 0.16 } }, kk + 's'),
      ]
    }
    var bbx = x - bw2 / 2,
      by = y + th + g
    var kids = [
      halo(lx, y, lw, th, 2, 'lo'),
      halo(bx, y, w, th, w / 2, 'to'),
      halo(bbx, by, bw2, bh, bw2 / 2, 'bo'),
      n.jsx('rect', { x: lx, y: y, width: lw, height: th, rx: 2, style: { fill: body, stroke: edge, strokeWidth: sw } }, 'leaf'),
      n.jsx('rect', { x: bx, y: y, width: w, height: th, rx: w / 2, style: { fill: body, stroke: edge, strokeWidth: sw } }, 'top'),
      n.jsx('rect', { x: bbx, y: by, width: bw2, height: bh, rx: bw2 / 2, style: { fill: body, stroke: edge, strokeWidth: sw } }, 'bot'),
    ]
      .concat(shade(bx, y, w, th, 't'))
      .concat(shade(bbx, by, bw2, bh, 'b'))
    return n.jsxs('g', { className: 'pointer-events-none ozk-dhinge', children: kids }, k)
  }
  function sashHw(n, s, hw, outside, O, P, geo) {
    try {
      if (!s || !hw || !s.rect) return null
      if (s.opening !== 'turn' && s.opening !== 'tiltturn') return null
      if (s.door || (geo && sashDoorHw(s, geo))) return null // kapı menteşesi kasanın üstünde (frameHw → doorHinges)
      var inward = s.openDirection !== 'outward'
      if (inward === !!outside) return null
      var r = s.rect,
        w = Math.max(18, Math.min(26, (s.face || 60) * 0.4)),
        h = s.door ? 120 : 90
      var x = (s.hinge === 'right' ? r.x + r.w : r.x) - w / 2
      var ys = s.door ? [r.y + 180, r.y + r.h / 2 - h / 2, r.y + r.h - 180 - h] : [r.y + 40, r.y + r.h - 40 - h]
      return n.jsx(
        'g',
        {
          children: ys.map(function (y, i) {
            return capRect(n, 'hc' + i, x, y, w, h, hw, O)
          }),
        },
        'ozk-hinge',
      )
    } catch (e) {
      return null
    }
  }
  // Tahliye kapağı rengi: doğrama (dış) rengine göre 4 seçenekten biri — beyaz / antrasit / koyu kahve / siyah
  var DRAIN = {
    white: { body: '#f4f4f1', lever: '#ffffff', stroke: '#8b939c', hex: 0xf4f4f1 },
    anthracite: { body: '#3a4046', lever: '#58606a', stroke: '#1d2125', hex: 0x3a4046 },
    brown: { body: '#4a2e20', lever: '#6b4532', stroke: '#24150d', hex: 0x4a2e20 },
    black: { body: '#1c1c1e', lever: '#38383c', stroke: '#000000', hex: 0x1c1c1e },
  }
  function drainColor(fill, wood) {
    try {
      var hx = String(fill || '').replace('#', '')
      if (hx.length === 3) hx = hx.replace(/(.)/g, '$1$1')
      var r = parseInt(hx.slice(0, 2), 16),
        g = parseInt(hx.slice(2, 4), 16),
        b = parseInt(hx.slice(4, 6), 16)
      if (!(r >= 0)) return DRAIN.white
      var lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
      if (wood || (r - b > 28 && lum < 0.75)) return DRAIN.brown
      if (lum > 0.62) return DRAIN.white
      if (lum < 0.13) return DRAIN.black
      return DRAIN.anthracite
    } catch (e) {
      return DRAIN.white
    }
  }
  // 2D kasa: dış görünümde alt kasada tahliye delik kapakları (doğrama renginde)
  // Orta kayıt istenen ölçüye (kullanıcı 08.12: "yatay ve dikey orta kayıtta istediğimiz ölçüye atabilelim"):
  // seçili bölmeyi ikiye böler; ölçü = bölmenin başından (dikey: soldan, yatay: üstten) ya da sonundan (yatay: alttan)
  // orta kayıt eksenine kadar mm. Programın kendi bölme yapısı (Qv ile aynı biçim) — geometri / fiyat aynı hesapla çıkar.
  function mkId(p) {
    return p + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7)
  }
  /* v13.119 (kullanıcı 09.12: "orta kayıt atarken doğramanın total ölçüsüne göre baz alıp atılması lazım … doğramayı enden
     bölen büyük bir orta kayıt var ise doğramanın hangi tarafı seçilirse oraya atsın; orta kayıt türünü de seçebilelim
     hareketli mi sabit mi statik mi"): yazılan ölçü kasanın dış kenarından (dikey: soldan, yatay: üstten / alttan) orta kayıt
     eksenine kadardır; kayıt seçili bölmeye atılır. Bölmenin yeri programın kendi geometrisinden (calcTotals → geo.leaves.rect,
     kasa koordinatı) okunur; yapı Qv ile aynı biçim, fiyat aynı hesapla çıkar. */
  function cellOf(pos, leafId) {
    try {
      var cat = APP && APP.getCatalog ? APP.getCatalog() : PJ.catalog
      var pr = APP && APP.getProject ? APP.getProject() : PJ.project
      var st = APP && APP.getSettings ? APP.getSettings() : {}
      var line = OZKV.calcTotals([Object.assign({}, pos, { qty: 1 })], cat, (pr && pr.commercial) || {}, st, (pr && pr.priceOverrides) || {}).lines[0]
      var geo = line && line.geo
      if (!geo || !geo.leaves) return null
      var lf = geo.leaves.filter(function (l) {
        return l.id === leafId
      })[0]
      if (!lf || !lf.rect) return null
      var W = 0,
        H = 0
      geo.leaves.forEach(function (l) {
        W = Math.max(W, l.rect.x + l.rect.w)
        H = Math.max(H, l.rect.y + l.rect.h)
      })
      return { rect: lf.rect, W: W, H: H, kind: geo.kind }
    } catch (e) {
      return null
    }
  }
  // Ölçüyü seçili bölmeye çevir: { ok, size, fromEnd } ya da { ok:false, msg }
  function mlPlan(pos, leafId, dir, mm, fromEnd) {
    var v = Math.round(Number(mm))
    if (!(v >= 150)) return { ok: false, msg: 'Orta kayıt ölçüsünü yazın (en az 150 mm)' }
    var c = cellOf(pos, leafId)
    if (!c) return { ok: true, size: v, fromEnd: !!fromEnd } // geometri okunamadı: eski davranış (bölmeden)
    var r = c.rect,
      lo = dir === 'v' ? r.x : r.y,
      len = dir === 'v' ? r.w : r.h
    var axis = dir === 'v' ? v : fromEnd ? c.H - v : v
    var from = Math.round(lo + 150),
      to = Math.round(lo + len - 150)
    if (axis < from || axis > to) {
      var a = dir === 'v' ? from : fromEnd ? Math.round(c.H - to) : from,
        b = dir === 'v' ? to : fromEnd ? Math.round(c.H - from) : to
      var side = dir === 'v' ? 'soldan' : fromEnd ? 'alttan' : 'üstten'
      return { ok: false, msg: 'Seçili bölme kasanın ' + side + ' ' + Math.min(a, b) + '–' + Math.max(a, b) + ' mm arasında. Ölçüyü kasanın dış kenarından bu aralıkta yazın ya da kaydın atılacağı bölmeyi seçin.' }
    }
    var size = Math.round(axis - lo)
    return fromEnd && dir === 'h' ? { ok: true, size: Math.round(lo + len - axis), fromEnd: true } : { ok: true, size: size, fromEnd: false }
  }
  // Orta kayıt türleri: sabit (serinin kayıt profili) · statik takviyeli (REHAU Statik Takviye Profili Nr.1 / Nr.2 kayıt boyunca
  // ek profil, katalogdaki metre fiyatıyla) · hareketli (HOK: bölme çift kanat olur, ortada hareketli orta kayıt).
  var MT_EXTRA = { static1: 'REHAU_STATIC_1', static2: 'REHAU_STATIC_2' }
  function mtProf(mt, cat, series) {
    var k = MT_EXTRA[mt]
    var x = k && cat && cat.extras && cat.extras[k]
    if (!x || !(x.price > 0)) return null
    var code = (/\((\d{6,8})/.exec(x.name || '') || [])[1] || x.key
    return { code: code, name: String(x.name || x.key).replace(/\s*\(\d{6,8}\s*·\s*/, ' (').trim(), white: x.price, colored: x.colored != null ? x.colored : x.price, barLength: 6000 }
  }
  function mtOk(pos, mt) {
    if (!MT_EXTRA[mt]) return true
    var cat = APP && APP.getCatalog ? APP.getCatalog() : PJ.catalog
    var se = cat && cat.series && pos && cat.series[pos.series]
    return !!(se && /REHAU/i.test(se.brand || '') && mtProf(mt, cat, se))
  }
  // tür listesi (statik: fiyat etiketi; REHAU dışı seride kapalı)
  function mtOpts(pos) {
    var cat = APP && APP.getCatalog ? APP.getCatalog() : PJ.catalog
    var lab = function (k, t) {
      var x = mtProf(k, cat)
      return x ? t + ' (+' + String(x.white).replace('.', ',') + ' / ' + String(x.colored).replace('.', ',') + ' €/m)' : t
    }
    return [
      ['fixed', 'Sabit orta kayıt'],
      ['static1', lab('static1', 'Statik takviyeli Nr.1'), !mtOk(pos, 'static1')],
      ['static2', lab('static2', 'Statik takviyeli Nr.2 (güçlü)'), !mtOk(pos, 'static2')],
      ['hok', 'Hareketli orta kayıt (HOK)'],
    ]
  }
  // bölmeyi saran (ebeveyn) bölmeye kayıt türünü yaz — "Seçili kayda uygula"
  function setMt(root, leafId, mt) {
    var walk = function (node) {
      if (!node || node.kind !== 'split' || !node.children) return node
      if (
        node.children.some(function (c) {
          return c.field && c.field.id === leafId
        })
      ) {
        var o = Object.assign({}, node)
        if (MT_EXTRA[mt]) o.mt = mt
        else delete o.mt
        return o
      }
      var ch = false
      var kids = node.children.map(function (c) {
        var f = walk(c.field)
        if (f !== c.field) ch = true
        return f !== c.field ? Object.assign({}, c, { field: f }) : c
      })
      return ch ? Object.assign({}, node, { children: kids }) : node
    }
    return walk(root)
  }
  // eşit bölmede (2 / 3) yeni açılan bölmelere türü yaz
  function markNew(oldRoot, newRoot, mt) {
    if (!MT_EXTRA[mt] || !newRoot) return newRoot
    var seen = {}
    ;(function idx(n) {
      if (!n) return
      seen[n.id] = 1
      if (n.children)
        n.children.forEach(function (c) {
          idx(c.field)
        })
    })(oldRoot)
    var walk = function (node) {
      if (!node || node.kind !== 'split') return node
      var kids = node.children.map(function (c) {
        var f = walk(c.field)
        return f !== c.field ? Object.assign({}, c, { field: f }) : c
      })
      var o = Object.assign({}, node, { children: kids })
      if (!seen[node.id]) o.mt = mt
      return o
    }
    return walk(newRoot)
  }
  // hareketli orta kayıt: seçili bölme çift kanat + HOK (kapıysa çift kanat kapı); elle seçilmiş tek kanat aksesuarı kalkar
  function setHok(root, leafId) {
    var walk = function (node) {
      if (!node) return node
      if (node.kind === 'leaf' && node.id === leafId) {
        var o = Object.assign({}, node, { fill: node.fill === 'door' || node.fill === 'doorPair' ? 'doorPair' : 'pair' })
        if (!o.opening || o.opening === 'fixed') o.opening = 'tiltturn'
        delete o.hardware
        return o
      }
      if (node.kind === 'split' && node.children) {
        var ch = false
        var kids = node.children.map(function (c) {
          var f = walk(c.field)
          if (f !== c.field) ch = true
          return f !== c.field ? Object.assign({}, c, { field: f }) : c
        })
        return ch ? Object.assign({}, node, { children: kids }) : node
      }
      return node
    }
    return walk(root)
  }
  // Orta Kayıt panelindeki tür seçimi (yalnız ekranda hatırlanır)
  function mtSel() {
    var s = document.querySelector('select[data-ozk-mt]')
    return (s && s.value) || 'fixed'
  }
  function splitAt(root, leafId, dir, mm, fromEnd, mt) {
    var v = Math.round(Number(mm))
    if (!root || !leafId || !(v >= 150)) return root
    var newLeaf = function () {
      return { kind: 'leaf', id: mkId('lf'), fill: 'fixed', opening: 'tiltturn', hinge: 'right', handleMode: 'center', handleHeightMm: 1050 }
    }
    var walk = function (node) {
      if (!node) return node
      if (node.id === leafId && node.kind === 'leaf') {
        var a = Object.assign({}, node, { id: mkId('lf') })
        var sp = {
          kind: 'split',
          id: mkId('sp'),
          dir: dir,
          children: [
            { size: fromEnd ? null : v, field: a },
            { size: fromEnd ? v : null, field: newLeaf() },
          ],
        }
        if (MT_EXTRA[mt]) sp.mt = mt
        return sp
      }
      if (node.kind === 'split' && node.children) {
        var ch = false
        var kids = node.children.map(function (c) {
          var f = walk(c.field)
          if (f !== c.field) ch = true
          return f !== c.field ? Object.assign({}, c, { field: f }) : c
        })
        return ch ? Object.assign({}, node, { children: kids }) : node
      }
      return node
    }
    return walk(root)
  }
  /* Orta kayıt araç çubuğu (kullanıcı 14.12, ABT örneği: "kasayı atıp orta kayıtları atıp kanatları atıp devam etme …
     ctrl-q attığın bütün orta kayıtları kasa içerisinde ortalıyor … her bir parçası 500 oldu, bu 500'leri de üzerinde
     tıklayıp değiştirebileyim"). Programın kendi bölme ağacı ({kind:'split', dir, children:[{size, field}]}) kullanılır;
     ölçü anlamı programın geometrisiyle aynı (k1 / Yv): bölme ölçüsü = bölmenin başından orta kayıt eksenine (ilk bölmede
     kasanın dış kenarından), boş (null) ölçüler kalanı eşit paylaşır. Fiyat / geometri programın hesabından çıkar. */
  var ML_MIN = 150
  function mlYv(total, arr) {
    var t = 0, r = 0
    arr.forEach(function (h) {
      if (h === null || h === undefined) r++
      else t += h
    })
    var o = total - t
    if (r === 0) {
      var c = arr.map(function (h) { return h == null ? 0 : h })
      c[c.length - 1] += o
      return c
    }
    if (o <= r * 50) {
      var k = total / Math.max(1, t + r * 200)
      return arr.map(function (h) { return (h == null ? 200 : h) * k })
    }
    var l = o / r
    return arr.map(function (h) { return h == null ? l : h })
  }
  // geometri: kasa ölçüsü (W × H) programın hesabından; düzen programın k1 fonksiyonunun aynısı
  function mlGeo(pos) {
    try {
      var cat = APP && APP.getCatalog ? APP.getCatalog() : PJ.catalog
      var pr = APP && APP.getProject ? APP.getProject() : PJ.project
      var st = APP && APP.getSettings ? APP.getSettings() : {}
      var line = OZKV.calcTotals([Object.assign({}, pos, { qty: 1 })], cat, (pr && pr.commercial) || {}, st, (pr && pr.priceOverrides) || {}).lines[0]
      return (line && line.geo) || null
    } catch (e) {
      return null
    }
  }
  function mlLayout(root, W, H) {
    var out = { mullions: [], leaves: {}, splits: {} }
    ;(function walk(node, rc) {
      if (!node) return
      if (node.kind !== 'split' || !node.children || !node.children.length) {
        out.leaves[node.id] = rc
        return
      }
      var v = node.dir === 'v'
      var sizes = mlYv(v ? rc.w : rc.h, node.children.map(function (c) { return c.size == null ? null : c.size }))
      out.splits[node.id] = { node: node, sizes: sizes, rect: rc }
      var re = v ? rc.x : rc.y
      node.children.forEach(function (c, g) {
        var z = sizes[g]
        walk(c.field, v ? { x: re, y: rc.y, w: z, h: rc.h } : { x: rc.x, y: re, w: rc.w, h: z })
        re += z
        if (g < node.children.length - 1) out.mullions.push({ id: node.id + '-' + g, sp: node.id, g: g, dir: node.dir, axis: re })
      })
    })(root, { x: 0, y: 0, w: W, h: H })
    return out
  }
  // kasa ölçüsü + kendi düzenimiz programın geometrisiyle birebir mi (değilse hiçbir şey yapılmaz)
  function mlCtx(pos) {
    if (!pos || !pos.root) return { err: 'Poz bulunamadı' }
    var geo = mlGeo(pos)
    if (!geo || !(geo.W > 0) || !(geo.H > 0)) return { err: 'Çizim okunamadı' }
    if (geo.kind && geo.kind !== 'casement') return { err: 'Bu seride (sürme sistem) orta kayıt bu yoldan atılmaz' }
    var L = mlLayout(pos.root, geo.W, geo.H)
    var gm = (geo.mullions || []).filter(function (m) { return !m.ozSash }) // kanat içi kayıtlar (v13.174) bu ağaçta değil
    var bad = gm.some(function (m) {
      var mine = L.mullions.filter(function (x) { return x.id === m.id })[0]
      return !mine || Math.abs(mine.axis - m.axis) > 0.6
    })
    if (bad || gm.length !== L.mullions.length) return { err: 'Bölme düzeni okunamadı' }
    return { geo: geo, W: geo.W, H: geo.H, L: L }
  }
  function mlRep(root, id, fn) {
    if (!root) return root
    if (root.id === id) return fn(root)
    if (root.kind !== 'split' || !root.children) return root
    var ch = false
    var kids = root.children.map(function (c) {
      var f = mlRep(c.field, id, fn)
      if (f !== c.field) ch = true
      return f !== c.field ? Object.assign({}, c, { field: f }) : c
    })
    return ch ? Object.assign({}, root, { children: kids }) : root
  }
  function mlParent(root, id) {
    if (!root || root.kind !== 'split' || !root.children) return null
    for (var i = 0; i < root.children.length; i++) {
      if (root.children[i].field && root.children[i].field.id === id) return { split: root, k: i }
      var r = mlParent(root.children[i].field, id)
      if (r) return r
    }
    return null
  }
  function mlLeaf() {
    return { kind: 'leaf', id: mkId('lf'), fill: 'fixed', opening: 'tiltturn', hinge: 'right', handleMode: 'center', handleHeightMm: 1050 }
  }
  // ölçüleri yaz: sonuncu boş (kalanı alır; toplam ölçü değişince son bölme uyar), diğerleri 0,1 mm
  function mlSizes(node, sizes) {
    var n = node.children.length
    return Object.assign({}, node, {
      children: node.children.map(function (c, i) {
        return Object.assign({}, c, { size: i === n - 1 ? null : Math.round(sizes[i] * 10) / 10 })
      }),
    })
  }
  // değişiklik sonrası denetim: hiçbir bölme 150 mm'nin (ya da zaten daha darsa eski ölçüsünün) altına inmez
  function mlCheck(ctx, root) {
    var L = mlLayout(root, ctx.W, ctx.H)
    var bad = null
    Object.keys(L.leaves).forEach(function (id) {
      var r = L.leaves[id], o = ctx.L.leaves[id]
      var mw = Math.min(ML_MIN, o ? o.w : ML_MIN), mh = Math.min(ML_MIN, o ? o.h : ML_MIN)
      if (r.w < mw - 0.5 || r.h < mh - 0.5) bad = r
    })
    return bad ? { err: 'Bölme çok dar kalır (' + Math.round(bad.w) + ' × ' + Math.round(bad.h) + ' mm). En az ' + ML_MIN + ' mm olmalı.' } : { root: root, L: L }
  }
  function mlTxt(L, spId) {
    var s = L.splits[spId]
    return s ? s.sizes.map(function (x) { return Math.round(x) }).join(' · ') : ''
  }
  // Dikey / yatay kayıt ekle: seçili bölmenin bağlı olduğu kayıt grubu aynı yöndeyse gruba bir bölme eklenir ve grup eşit
  // bölünür; değilse seçili bölme ikiye (eşit) bölünür. whole = bütün kasa (Shift ile).
  function mlAdd(pos, leafId, dir, whole, mt) {
    var ctx = mlCtx(pos)
    if (ctx.err) return ctx
    var root = pos.root, spId = null, out
    var mtOn = MT_EXTRA[mt] && mtOk(pos, mt) ? mt : null
    var wrap = function (node) {
      var sp = { kind: 'split', id: mkId('sp'), dir: dir, children: [{ size: null, field: node }, { size: null, field: mlLeaf() }] }
      if (mtOn) sp.mt = mtOn
      spId = sp.id
      return sp
    }
    var grow = function (node, at) {
      var kids = node.children.slice()
      kids.splice(at, 0, { size: null, field: mlLeaf() })
      spId = node.id
      return Object.assign({}, node, {
        children: kids.map(function (c) { return Object.assign({}, c, { size: null }) }),
      })
    }
    if (whole || !leafId) {
      out = root.kind === 'split' && root.dir === dir ? grow(root, root.children.length) : wrap(root)
    } else {
      if (!ctx.L.leaves[leafId]) return { err: 'Önce çizimde bir bölme seçin' }
      var p = mlParent(root, leafId)
      out =
        p && p.split.dir === dir
          ? mlRep(root, p.split.id, function (n) { return grow(n, p.k + 1) })
          : mlRep(root, leafId, function (n) { return wrap(n) })
    }
    var ck = mlCheck(ctx, out)
    if (ck.err) return { err: 'Kayıt atılamadı: ' + ck.err }
    return { root: out, msg: (dir === 'v' ? 'Dikey' : 'Yatay') + ' orta kayıt atıldı · ' + mlTxt(ck.L, spId) + ' mm' }
  }
  // Ctrl+Q: bütün orta kayıtlar kendi grubunda eşit aralıklı (ölçüler "Oto")
  function mlEqual(pos) {
    var ctx = mlCtx(pos)
    if (ctx.err) return ctx
    if (!ctx.L.mullions.length) return { err: 'Bu pozda orta kayıt yok' }
    var out = (function walk(node) {
      if (!node || node.kind !== 'split' || !node.children) return node
      return Object.assign({}, node, {
        children: node.children.map(function (c) { return Object.assign({}, c, { size: null, field: walk(c.field) }) }),
      })
    })(pos.root)
    var ck = mlCheck(ctx, out)
    if (ck.err) return { err: 'Eşitlenemedi: ' + ck.err }
    return { root: out, msg: 'Kayıtlar eşitlendi · ' + mlTxt(ck.L, out.id) + ' mm' }
  }
  // Ölçü zincirindeki bir parçayı (a → b, kasa dış kenarından mm) val yap: sağdaki / alttaki kayıt kayar, komşu bölme farkı
  // alır; son parçaysa soldaki / üstteki kayıt kayar. Toplam ölçü değişmez.
  function mlSeg(pos, dir, a, b, val) {
    var ctx = mlCtx(pos)
    if (ctx.err) return ctx
    val = Math.round(Number(val) * 10) / 10
    if (!(val > 0)) return { err: 'Ölçü yazın' }
    var at = function (x) {
      return ctx.L.mullions.filter(function (m) { return m.dir === dir && Math.abs(m.axis - x) < 0.6 })
    }
    var sash = function (x) {
      return (ctx.geo.mullions || []).some(function (m) { return m.ozSash && m.dir === dir && Math.abs(m.axis - x) < 0.6 })
    }
    var ms = at(b), to = a + val
    if (!ms.length && sash(b)) return { err: 'Bu ölçü kanat içi orta kayda kadar; kanat içi kayıtlar eşit aralıklıdır (kanat panelinden)' }
    if (!ms.length) {
      ms = at(a)
      to = b - val
    }
    if (!ms.length) return { err: sash(a) ? 'Bu ölçü kanat içi orta kayıttan başlıyor; kanat içi kayıtlar eşit aralıklıdır (kanat panelinden)' : 'Bu ölçünün yanında orta kayıt yok (kasa ölçüsü sağdaki kutudan değişir)' }
    var root = pos.root, lo = -Infinity, hi = Infinity
    ms.forEach(function (m) {
      var s = ctx.L.splits[m.sp].sizes.slice(), d = to - m.axis
      lo = Math.max(lo, m.axis - s[m.g] + ML_MIN)
      hi = Math.min(hi, m.axis + s[m.g + 1] - ML_MIN)
      s[m.g] += d
      s[m.g + 1] -= d
      root = mlRep(root, m.sp, function (n) { return mlSizes(n, s) })
    })
    if (to < lo - 0.01 || to > hi + 0.01) {
      var vmin = ms[0] && Math.abs(ms[0].axis - b) < 0.6 ? lo - a : b - hi, vmax = ms[0] && Math.abs(ms[0].axis - b) < 0.6 ? hi - a : b - lo
      return { err: 'Bu bölme ' + Math.ceil(Math.max(ML_MIN, vmin)) + '–' + Math.floor(vmax) + ' mm arasında olabilir (komşu bölme en az ' + ML_MIN + ' mm)' }
    }
    var ck = mlCheck(ctx, root)
    if (ck.err) return ck
    return { root: root, msg: 'Bölme ' + Math.round(val) + ' mm' }
  }
  // Seçili bölmenin sağındaki / altındaki kayıt kalkar (son bölmeyse solundaki / üstündeki); iki bölme birleşir, seçili
  // bölmenin dolgusu kalır, diğer bölmelerin ölçüsü değişmez.
  function mlDel(pos, leafId) {
    var ctx = mlCtx(pos)
    if (ctx.err) return ctx
    var p = leafId && mlParent(pos.root, leafId)
    if (!p) return { err: 'Seçili bölmenin bağlı olduğu bir orta kayıt yok' }
    var sp = p.split, k = p.k, n = sp.children.length, j = k < n - 1 ? k + 1 : k - 1
    var s = ctx.L.splits[sp.id].sizes.slice()
    var nb = sp.children[j] && sp.children[j].field
    if (nb && nb.kind === 'split')
      return { err: 'Yanındaki bölme kendi içinde orta kayıtla bölünmüş; önce o bölmedeki kayıtları kaldırın (ya da o bölmeyi seçip kaldırın)' }
    var side = sp.dir === 'v' ? (j > k ? 'sağındaki' : 'solundaki') : j > k ? 'altındaki' : 'üstündeki'
    var root = mlRep(pos.root, sp.id, function (node) {
      if (n === 2) return node.children[k].field
      var kids = node.children.slice(), ns = s.slice()
      ns[k] = s[k] + s[j]
      kids.splice(j, 1)
      ns.splice(j, 1)
      return mlSizes(Object.assign({}, node, { children: kids }), ns)
    })
    var ck = mlCheck(ctx, root)
    if (ck.err) return ck
    return { root: root, msg: 'Seçili bölmenin ' + side + ' orta kayıt kaldırıldı' }
  }
  // Kapı kanatlarının 3D ayarlı menteşeleri: kasa çizildikten sonra, en üstte (iç ve dış görünüşte)
  function doorHinges(n, W, hw, O) {
    try {
      if (!W || !hw || !W.sashes) return null
      var out = []
      W.sashes.forEach(function (s, si) {
        if (!s || !s.rect || (s.opening !== 'turn' && s.opening !== 'tiltturn')) return
        if (!(s.door || sashDoorHw(s, W))) return
        var r0 = s.rect,
          bw = Math.max(20, Math.min(28, (s.face || 70) * 0.36)),
          bh = 116,
          hx = s.hinge === 'right' ? r0.x + r0.w : r0.x,
          dir = s.hinge === 'right' ? -1 : 1
        ;[r0.y + 170, r0.y + r0.h / 2 - bh / 2, r0.y + r0.h - 170 - bh].forEach(function (y, i) {
          out.push(doorHinge2D(n, 'dh' + si + '-' + i, hx, y, bw, bh, hw, O, dir))
        })
      })
      return out.length ? n.jsx('g', { children: out }, 'ozk-dhinges') : null
    } catch (e) {
      return null
    }
  }
  function frameHw(n, frame, W, hw, outside, O, P, D, frameFill) {
    var dh = doorHinges(n, W, hw, O)
    if (dh) frame = n.jsxs('g', { children: [frame, dh] })
    try {
      if (!outside || !W || W.threshold || !(W.W > 300)) return frame
      hw = drainColor(frameFill)
      var cnt = Math.max(2, Math.round(W.W / 650)),
        cw = 50,
        ch = Math.max(10, Math.min(14, (D || 60) * 0.2)),
        y = W.H - (D || 60) / 2 - ch / 2
      var caps = []
      for (var i = 0; i < cnt; i++) {
        var cx = (W.W * (i + 0.5)) / cnt
        caps.push(capRect(n, 'dr' + i, cx - cw / 2, y, cw, ch, hw, O))
      }
      return n.jsxs('g', { children: [frame, n.jsx('g', { children: caps }, 'ozk-drain')] })
    } catch (e) {
      return frame
    }
  }
  // 3D: menteşe kapakları (kanat grubunda, kanatla birlikte döner)
  function hinge3D(j) {
    var z = j.__ozk
    if (!z || z.hinges || (j.opening !== 'turn' && j.opening !== 'tiltturn')) return
    z.hinges = true
    var C = z.C,
      mat = z.hw && z.hw.clone ? z.hw.clone() : z.hw
    if (mat && mat.metalness != null) mat.metalness = 0.35
    var x = z.sash.hinge === 'right' ? z.w : 0
    var side = z.sash.openDirection === 'outward' ? -1 : 1
    var zz = side * (z.depth * 0.5 + 0.004)
    var dr = z.sash.door || !!j.dhw
    var ys = dr ? [z.h - 0.24, z.h / 2, 0.24] : [z.h - 0.075, 0.075]
    if (dr && C.C) {
      // kapı: 3 boyutlu ayarlı kapı menteşesi — kasa ile kanat arasında silindir gövde (iki parça) + kanat plakası
      if (mat && mat.metalness != null) mat.metalness = 0.55
      if (mat && mat.roughness != null) mat.roughness = 0.35
      var ox = z.sash.hinge === 'right' ? 1 : -1
      var bx = x + ox * 0.012
      var bz = side * (z.depth * 0.5 + 0.011)
      ys.forEach(function (y) {
        // örnek (kullanıcı 08.12): üstte kısa gövde + kanat tarafında yaprak, altta uzun silindir (toplam ~116 mm)
        var add = function (m, px, py, pz) {
          m.position.set(px, py, pz)
          m.castShadow = true
          z.inner.add(m)
        }
        add(new C.M(new C.C(0.011, 0.011, 0.042, 24), mat), bx, y + 0.037, bz)
        add(new C.M(new C.B(0.016, 0.042, 0.012), mat), bx - ox * 0.017, y + 0.037, bz)
        add(new C.M(new C.C(0.0098, 0.0098, 0.071, 24), mat), bx, y - 0.0225, bz)
        add(new C.M(new C.C(0.0102, 0.0102, 0.003, 24), mat), bx, y + 0.0595, bz)
        add(new C.M(new C.C(0.0092, 0.0092, 0.003, 24), mat), bx, y - 0.0595, bz)
      })
      return
    }
    ys.forEach(function (y) {
      var m = new C.M(new C.B(0.018, dr ? 0.11 : 0.072, 0.012), mat)
      m.position.set(x, y, zz)
      m.castShadow = true
      z.inner.add(m)
    })
  }
  // 3D: kasa dış yüzünde tahliye kapakları
  function drain3D(group) {
    group.traverse(function (o) {
      var f = o.userData && o.userData.ozkF
      if (!f || o.userData.ozkDrain || f.thr || !(f.w > 0.3)) return
      o.userData.ozkDrain = true
      var C = f.M,
        mat = f.hw && f.hw.clone ? f.hw.clone() : f.hw
      if (mat && mat.color && mat.color.setHex) mat.color.setHex(drainColor(f.col, f.wood).hex)
      if (mat && mat.metalness != null) mat.metalness = 0.05
      if (mat && mat.roughness != null) mat.roughness = 0.6
      var cnt = Math.max(2, Math.round(f.w / 0.65))
      for (var i = 0; i < cnt; i++) {
        var m = new C.M(new C.B(0.04, 0.009, 0.006), mat)
        m.position.set((f.w * (i + 0.5)) / cnt, f.face / 2, -f.depth / 2 - 0.003)
        o.add(m)
      }
    })
  }

  var SCENES = []
  function envTexture(CT) {
    var c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    var x = c.getContext('2d')
    var g = x.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#9cc7ec')
    g.addColorStop(0.42, '#e8f1f8')
    g.addColorStop(0.5, '#ffffff')
    g.addColorStop(0.56, '#c9c3b6')
    g.addColorStop(1, '#6f6a62')
    x.fillStyle = g
    x.fillRect(0, 0, 512, 256)
    // pencere ışığı (yumuşak parlak alanlar)
    x.fillStyle = 'rgba(255,255,255,0.85)'
    x.fillRect(60, 40, 90, 70)
    x.fillRect(330, 50, 120, 60)
    var t = new CT(c)
    t.mapping = 303 // EquirectangularReflectionMapping
    t.colorSpace = 'srgb'
    t.needsUpdate = true
    return t
  }
  function sceneBg() {
    return document.documentElement.getAttribute('data-ozk-theme') === 'day' ? 0xe7ebef : 0x0d121a
  }
  var LIVE3D = { group: null, pos: null, t: 0 }
  function fix3D(group, CT, scene, pos) {
    try {
      if (group && pos) {
        LIVE3D.group = group
        LIVE3D.pos = pos
        LIVE3D.t = Date.now()
      }
      if (scene) {
        if (!scene.environment && CT) scene.environment = envTexture(CT)
        if (scene.background && scene.background.setHex) scene.background.setHex(sceneBg())
        if (SCENES.indexOf(scene) < 0) SCENES.push(scene)
      }
      if (!group || !group.traverse) return
      group.traverse(function (o) {
        var m = o.material
        if (!o.isMesh || !m || Array.isArray(m) || !m.userData || !m.userData.ozkTex || !m.map) return
        var p = o.geometry && o.geometry.parameters
        if (!p || !p.width || !p.height) return
        var horiz = p.width > p.height
        var len = horiz ? p.width : p.height
        var mm = m.clone()
        mm.map = m.map.clone()
        mm.map.needsUpdate = true
        mm.map.center && mm.map.center.set(0.5, 0.5)
        mm.map.rotation = horiz ? Math.PI / 2 : 0
        var rep = Math.max(1, len / 0.55)
        if (mm.map.repeat) horiz ? mm.map.repeat.set(rep, 1) : mm.map.repeat.set(1, rep)
        mm.userData = { ozkTexClone: true }
        o.material = mm
      })
      try {
        drain3D(group)
      } catch (e) {}
      setTimeout(tiltUI, 60)
    } catch (e) {}
  }

  /* ------------------------------------------------ kullanıcı profilleri */
  // ERP'ye geçince giriş yapan kullanıcıdan gelecek; şimdilik bu bilgisayarda seçilir.
  var UKEY = 'ozk.users',
    AKEY = 'ozk.activeUser'
  var DEFAULT_USERS = [
    { id: 'tarik', name: 'Tarık Buğra', phone: '', email: '' },
    { id: 'furkan', name: 'Furkan', phone: '', email: '' },
    { id: 'volkan', name: 'Volkan', phone: '', email: '' },
  ]
  var ERP_USER = null // OIE ERP içinde: giriş yapan kişi (ad, telefon, e-posta) — elle seçim yok
  function users() {
    if (ERP_USER) return [ERP_USER]
    try {
      var u = JSON.parse(localStorage.getItem(UKEY) || 'null')
      return Array.isArray(u) && u.length ? u : DEFAULT_USERS.slice()
    } catch (e) {
      return DEFAULT_USERS.slice()
    }
  }
  function saveUsers(list) {
    setPref(UKEY, JSON.stringify(list))
  }
  function activeUser() {
    if (ERP_USER) return ERP_USER
    var list = users()
    var id = getPref(AKEY, list[0].id)
    return list.filter(function (u) {
      return u.id === id
    })[0] || list[0]
  }
  function userName() {
    return activeUser().name
  }
  var PLACEHOLDER_DRAWN = /^(abt cad|özkanoğlu cad|ozkanoglu cad|abt)?$/i
  // ERP girişi pencere açıldıktan sonra geldiyse: "Yeni çizim" penceresindeki Çizen kutusu yerel varsayılanı (Tarık/Furkan/Volkan) gösteriyorsa giriş yapan kişiye çevrilir.
  // Başka birinin gerçek projesindeki ad (ör. "Furkan KOCA") yerel listede olmadığı için dokunulmaz.
  function fixOpenDrawn(pre) {
    try {
      document.querySelectorAll('label').forEach(function (lb) {
        if (!/^\s*Çizen/.test(lb.textContent || '')) return
        var inp = lb.parentElement && lb.parentElement.querySelector('input')
        if (!inp || inp.value === ERP_USER.name) return
        var v = inp.value.trim()
        if (v && !PLACEHOLDER_DRAWN.test(v) && pre.indexOf(v) < 0) return
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ERP_USER.name)
        inp.dispatchEvent(new Event('input', { bubbles: true }))
      })
    } catch (e) {}
  }
  function fixDrawn(v) {
    v = String(v || '').trim()
    return PLACEHOLDER_DRAWN.test(v) ? userName() : v
  }
  // Teklifte "Çizen / Teklif veren": ad soyad + telefon
  function drawnByLabel(v) {
    var name = fixDrawn(v)
    var u = users().filter(function (x) {
      return x.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr')
    })[0]
    var extra = u ? [u.phone, u.email].filter(Boolean).join(' · ') : ''
    return extra ? name + ' · ' + extra : name
  }

  /* -------------------------------------------- Vinesso imzası (by Özkanoğlu) */
  function vinessoLockup(n, src, mark) {
    return n.jsxs('span', {
      className: 'ozk-vin',
      children: [
        n.jsx('img', { src: src, alt: 'VINESSO', className: 'ozk-vin-logo' }, 'v'),
        n.jsxs(
          'span',
          {
            className: 'ozk-vin-by',
            children: [
              n.jsx('i', { children: 'by' }, 'b'),
              mark ? n.jsx('img', { src: mark, alt: '', className: 'ozk-vin-mark' }, 'm') : null,
              n.jsx('b', { children: 'ÖZKANOĞLU' }, 'o'),
            ],
          },
          'by',
        ),
      ],
    })
  }

  /* ------------------------------------------------ kayıtlı veri: adres */
  ;(function migrateAddress() {
    try {
      var k = 'ozkanoglu_pencad60_settings'
      var raw = localStorage.getItem(k)
      if (!raw) return
      var st = JSON.parse(raw)
      if (st && st.company && /Yapraklı Bulvarı/.test(st.company.address || '')) {
        st.company.address = NEW_ADDRESS
        localStorage.setItem(k, JSON.stringify(st))
      }
    } catch (e) {}
  })()

  /* ------------------------------------------------------ tema & göz koruma */
  var TKEY = 'ozk.ui.theme',
    EKEY = 'ozk.ui.eye'
  function getPref(k, d) {
    try {
      return localStorage.getItem(k) || d
    } catch (e) {
      return d
    }
  }
  function setPref(k, v) {
    try {
      localStorage.setItem(k, v)
    } catch (e) {}
  }
  function resolveTheme(pref) {
    if (pref === 'day' || pref === 'night') return pref
    var h = new Date().getHours()
    return h >= 7 && h < 19 ? 'day' : 'night'
  }
  function applyTheme() {
    var pref = getPref(TKEY, 'auto')
    var th = resolveTheme(pref)
    var root = document.documentElement
    root.setAttribute('data-ozk-theme', th)
    root.setAttribute('data-ozk-eye', getPref(EKEY, '1'))
    root.setAttribute('data-ozk-sade', '1') // kullanıcı onaylı sade görünüm (düz zemin, cam/gölge/renkli düğme yok) — yalnız ekran, çıktıya dokunmaz
    var meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', th === 'day' ? '#eceef1' : '#0e1217')
    SCENES.forEach(function (s) {
      try {
        s.background && s.background.setHex && s.background.setHex(sceneBg())
      } catch (e) {}
    })
    var ui = document.getElementById('ozk-theme-ui')
    if (ui) {
      ui.querySelectorAll('[data-v]').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-v') === pref ? 'true' : 'false')
      })
      var cy = ui.querySelector('[data-cycle]')
      if (cy) cy.innerHTML = { day: '☀<span>Gündüz</span>', night: '☾<span>Gece</span>', auto: '◐<span>Oto</span>' }[pref] || '◐<span>Oto</span>'
      var eb = ui.querySelector('[data-eye]')
      if (eb) eb.setAttribute('aria-pressed', getPref(EKEY, '1') === '1' ? 'true' : 'false')
    }
  }

  /* ============================================= PREMİUM TEKLİF (6.2) */
  var QT = {
    TR: { inst: 'Montaj', incl: 'Fiyata dahildir', excl: 'Fiyata dahil değildir', vat: 'Alıcı ülke KDV’si (VAT)', spec: 'Kullanılan Profil Sistemleri & Ürün Detayları', depth: 'Profil derinliği', ch: 'Odacık', seal: 'Conta sistemi', gr: 'Cam kapasitesi', cls: 'Profil sınıfı', hw: 'Donanım', glass: 'Kullanılan Camlar', thick: 'Kalınlık', g: 'g değeri', lt: 'Işık geçirgenliği', rw: 'Ses yalıtımı', pos: 'Poz', brand: 'Marka' },
    EN: { inst: 'Installation', incl: 'Included in the price', excl: 'Not included in the price', vat: 'Buyer country VAT', spec: 'Profile Systems & Product Details', depth: 'Profile depth', ch: 'Chambers', seal: 'Gasket system', gr: 'Glazing range', cls: 'Profile class', hw: 'Hardware', glass: 'Glazing Used', thick: 'Thickness', g: 'g-value', lt: 'Light transmittance', rw: 'Sound insulation', pos: 'Pos.', brand: 'Brand' },
    DE: { inst: 'Montage', incl: 'Im Preis enthalten', excl: 'Nicht im Preis enthalten', vat: 'Mehrwertsteuer des Käuferlandes', spec: 'Profilsysteme & Produktdetails', depth: 'Bautiefe', ch: 'Kammern', seal: 'Dichtungssystem', gr: 'Glasstärken', cls: 'Profilklasse', hw: 'Beschlag', glass: 'Verwendete Verglasungen', thick: 'Dicke', g: 'g-Wert', lt: 'Lichtdurchlässigkeit', rw: 'Schalldämmung', pos: 'Pos.', brand: 'Marke' },
    NL: { inst: 'Montage', incl: 'Inbegrepen in de prijs', excl: 'Niet inbegrepen in de prijs', vat: 'Btw van het land van de koper', spec: 'Profielsystemen & productdetails', depth: 'Bouwdiepte', ch: 'Kamers', seal: 'Dichtingssysteem', gr: 'Glasdiktes', cls: 'Profielklasse', hw: 'Beslag', glass: 'Gebruikte beglazing', thick: 'Dikte', g: 'g-waarde', lt: 'Lichttoetreding', rw: 'Geluidsisolatie', pos: 'Pos.', brand: 'Merk' },
    FR: { inst: 'Pose / installation', incl: 'Inclus dans le prix', excl: 'Non inclus dans le prix', vat: 'TVA du pays de l’acheteur', spec: 'Systèmes de profilés & détails produit', depth: 'Profondeur', ch: 'Chambres', seal: 'Système de joints', gr: 'Épaisseurs de vitrage', cls: 'Classe de profilé', hw: 'Quincaillerie', glass: 'Vitrages utilisés', thick: 'Épaisseur', g: 'Facteur g', lt: 'Transmission lumineuse', rw: 'Isolation acoustique', pos: 'Pos.', brand: 'Marque' },
    IT: { inst: 'Posa in opera', incl: 'Incluso nel prezzo', excl: 'Non incluso nel prezzo', vat: 'IVA del paese dell’acquirente', spec: 'Sistemi di profili & dettagli prodotto', depth: 'Profondità', ch: 'Camere', seal: 'Sistema guarnizioni', gr: 'Spessori vetro', cls: 'Classe profilo', hw: 'Ferramenta', glass: 'Vetri utilizzati', thick: 'Spessore', g: 'Fattore g', lt: 'Trasmissione luminosa', rw: 'Isolamento acustico', pos: 'Pos.', brand: 'Marca' },
    RU: { inst: 'Монтаж', incl: 'Включено в цену', excl: 'Не включено в цену', vat: 'НДС страны покупателя', spec: 'Профильные системы и детали изделий', depth: 'Монтажная глубина', ch: 'Камеры', seal: 'Система уплотнения', gr: 'Толщина остекления', cls: 'Класс профиля', hw: 'Фурнитура', glass: 'Используемое остекление', thick: 'Толщина', g: 'Коэфф. g', lt: 'Светопропускание', rw: 'Звукоизоляция', pos: 'Поз.', brand: 'Бренд' },
    AR: { inst: 'التركيب', incl: 'مشمول في السعر', excl: 'غير مشمول في السعر', vat: 'ضريبة القيمة المضافة في بلد المشتري', spec: 'أنظمة البروفيل وتفاصيل المنتج', depth: 'عمق البروفيل', ch: 'الحجرات', seal: 'نظام الجوانات', gr: 'سماكات الزجاج', cls: 'فئة البروفيل', hw: 'الإكسسوارات', glass: 'الزجاج المستخدم', thick: 'السماكة', g: 'معامل g', lt: 'نفاذية الضوء', rw: 'العزل الصوتي', pos: 'بند', brand: 'العلامة' },
    ES: { inst: 'Instalación', incl: 'Incluido en el precio', excl: 'No incluido en el precio', vat: 'IVA del país del comprador', spec: 'Sistemas de perfiles y detalles del producto', depth: 'Profundidad del perfil', ch: 'Cámaras', seal: 'Sistema de juntas', gr: 'Espesores de vidrio', cls: 'Clase de perfil', hw: 'Herrajes', glass: 'Vidrios utilizados', thick: 'Espesor', g: 'Factor g', lt: 'Transmisión luminosa', rw: 'Aislamiento acústico', pos: 'Pos.', brand: 'Marca' },
    PT: { inst: 'Instalação', incl: 'Incluído no preço', excl: 'Não incluído no preço', vat: 'IVA do país do comprador', spec: 'Sistemas de perfis e detalhes do produto', depth: 'Profundidade do perfil', ch: 'Câmaras', seal: 'Sistema de vedação', gr: 'Espessuras de vidro', cls: 'Classe do perfil', hw: 'Ferragens', glass: 'Vidros utilizados', thick: 'Espessura', g: 'Fator g', lt: 'Transmissão luminosa', rw: 'Isolamento acústico', pos: 'Pos.', brand: 'Marca' },
  }
  function qt(lang) {
    return QT[String(lang || 'TR').toUpperCase()] || QT.EN
  }
  var AKEY_ANTET = 'ozk.ui.antet'
  function antetOn() {
    return getPref(AKEY_ANTET, '1') === '1' && !!ASSETS.antet
  }
  function quoteVisible() {
    var q = document.querySelector('.print-sheet:not(.print-only)')
    return !!(q && q.offsetParent !== null)
  }
  // Antet (kullanıcı kararı): teklifin kendi logosu + yazısı yalnız başta kalır; antet bandı (adresler + logo)
  // her sayfaya basılmaz, yalnız teklifin EN SONUNA bir kez eklenir — ekranda da PDF'te de.
  function applyAntet(forPrint) {
    try {
      var on = antetOn()
      document.documentElement.setAttribute('data-ozk-antet', on ? '1' : '0')
      // eski "her sayfaya tam antet" baskı kuralı ve resmi kalksın
      var st = document.getElementById('ozk-antet-print')
      if (st) st.remove()
      var oi = document.getElementById('ozk-antet-img')
      if (oi) oi.remove()
      placeAntetEnd()
    } catch (e) {}
  }
  function placeAntetEnd() {
    var sh = document.querySelector('.print-sheet:not(.print-only)')
    var ex = document.getElementById('ozk-antet-end')
    if (!antetOn() || !sh || !ASSETS.antet_alt) {
      if (ex) ex.remove()
      return
    }
    if (!ex) {
      ex = document.createElement('div')
      ex.id = 'ozk-antet-end'
      ex.className = 'ozk-antet-end'
      var im = document.createElement('img')
      im.alt = ''
      im.src = ASSETS.antet_alt
      ex.appendChild(im)
    }
    if (ex.parentNode !== sh || sh.lastElementChild !== ex) sh.appendChild(ex)
  }
  /* PDF dosya adı: kaydederken Chrome sayfa başlığını dosya adı yapar.
     Teklif → TEKLİF-MÜŞTERİ-ÜLKE-SERİ, Maliyet (birim fiyatlar) → BİRİM-FİYAT-…; ilk kelime teklif diline göre. */
  var PDF_WORD = {
    TR: ['TEKLİF', 'BİRİM-FİYAT', 'ÇİZİM'],
    EN: ['QUOTE', 'UNIT-PRICES', 'DRAWING'],
    DE: ['ANGEBOT', 'EINZELPREISE', 'ZEICHNUNG'],
    NL: ['OFFERTE', 'EENHEIDSPRIJZEN', 'TEKENING'],
    FR: ['DEVIS', 'PRIX-UNITAIRES', 'PLAN'],
    IT: ['OFFERTA', 'PREZZI-UNITARI', 'DISEGNO'],
    RU: ['ПРЕДЛОЖЕНИЕ', 'ЦЕНЫ-ЗА-ЕДИНИЦУ', 'ЧЕРТЁЖ'],
    AR: ['عرض-سعر', 'أسعار-الوحدة', 'رسم-فني'],
    ES: ['PRESUPUESTO', 'PRECIOS-UNITARIOS', 'PLANO'],
    PT: ['ORÇAMENTO', 'PREÇOS-UNITÁRIOS', 'DESENHO'],
  }
  // Seri kısa kodu: marka + seri numarası (ADOPEN Pasifik 888 → ADOPEN888); numara yoksa seri adı
  function seriesCode(se, id) {
    var t = String((se && (se.shortName || se.name)) || id || '').replace(/\(.*$/, '').trim()
    var w = t.split(/\s+/)
    var num = (t.match(/\d{3,4}/) || [])[0] || ''
    var brand = (se && se.brand) || (num ? '' : '') || ''
    var code = brand ? brand + (num || w[0] || '') : (w[0] || '') + num
    return code.replace(/[^\wÇĞİÖŞÜçğıöşü+]/g, '').toLocaleUpperCase('tr')
  }
  function pdfName(kind) {
    var pr = APP && APP.getProject ? APP.getProject() : PJ.project
    var cat = APP && APP.getCatalog ? APP.getCatalog() : PJ.catalog
    if (!pr) return ''
    var lang = String((pr.commercial && pr.commercial.language) || 'TR').toUpperCase()
    var word = (PDF_WORD[lang] || PDF_WORD.EN)[kind === 'unit' ? 1 : 0]
    var cu = pr.customer || {}
    var cnt = {}
    ;(pr.positions || []).forEach(function (p) {
      var se = cat && cat.series && cat.series[p.series]
      var c = seriesCode(se, p.series)
      if (c) cnt[c] = (cnt[c] || 0) + 1
    })
    var codes = Object.keys(cnt).sort(function (a, b) {
      return cnt[b] - cnt[a]
    })
    // aynı marka tekrar yazılmaz: ADOPEN888+750
    var ser = codes
      .map(function (c, i) {
        var m = c.match(/^(\D+)(\d.*)$/),
          m0 = codes[0].match(/^(\D+)/)
        return i && m && m0 && m[1] === m0[1] ? m[2] : c
      })
      .join('+')
    // müşteri adı yabancı olabilir (ENERVIA, AHMET); ülke Türkçe yazılır (BELÇİKA, ALMANYA)
    var who = String(cu.company || cu.name || '').toUpperCase()
    var land = String(cu.country || '').toLocaleUpperCase('tr')
    return [word, who, land, ser]
      .filter(Boolean)
      .join('-')
      .replace(/[\\/:*?"<>|&.,;'’`()\[\]{}#%]+/g, ' ')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 150)
  }
  function unitPricesVisible() {
    return Array.prototype.slice.call(document.querySelectorAll('h2,h3,div,span')).some(function (e) {
      return e.childElementCount === 0 && /^Kalem Kalem Maliyet & Teklife Özel Birim Fiyatlar/.test(e.textContent || '') && e.offsetParent !== null
    })
  }
  /* ---- v13.193 Teklif klasörü (kullanıcı 16.12: "teklifi verdikten sonra birim fiyatların ve bütün teklif detaylarının olduğu pdf'i
     teklifler klasöründe biriktiriyoruz … dosya konumunu sorsun, herkesin masaüstünde bir klasörü var … ülke ve teklif ismi ile klasör ve
     dosya olarak biriktiriyoruz"): "✔ Teklif Verildi"den sonra teklif PDF'i (müşterinin aldığı sayfa) + BİRİM FİYATLAR PDF'i (Maliyet raporu:
     kalem kalem birim fiyat × miktar) kişinin seçtiği klasöre <ÜLKE>/<MÜŞTERİ - ÜLKE>/ altına yazılır. Klasör bir kez seçilir (tarayıcı
     hatırlar; kişiye ayrı). PDF sayfaları tarayıcının kendi çizimiyle (baskı görünümü) A4'e dizilir; fiyat / proje / kayıt değişmez.
     Klasör erişimi olmayan tarayıcıda (telefon, Firefox) iki PDF indirilir. */
  var AR_MM = 96 / 25.4,
    AR_W = Math.round(194 * AR_MM),
    AR_H = Math.floor(281 * AR_MM),
    AR_BUSY = false
  function arOk() {
    return !!(window.showDirectoryPicker && window.indexedDB)
  }
  function arDb(fn) {
    return new Promise(function (res, rej) {
      var rq = indexedDB.open('ozk-arsiv', 1)
      rq.onupgradeneeded = function () {
        rq.result.createObjectStore('h')
      }
      rq.onerror = function () {
        rej(rq.error)
      }
      rq.onsuccess = function () {
        var db = rq.result,
          tx = db.transaction('h', 'readwrite'),
          r = fn(tx.objectStore('h'))
        tx.oncomplete = function () {
          db.close()
          res(r && 'result' in r ? r.result : undefined)
        }
        tx.onerror = function () {
          db.close()
          rej(tx.error)
        }
      }
    })
  }
  function arKey() {
    var u = ERP_USER || {}
    return 'root:' + (u.email || u.id || activeUser().name || 'yerel')
  }
  function arGetRoot() {
    return arDb(function (s) {
      return s.get(arKey())
    }).catch(function () {
      return null
    })
  }
  function arSetRoot(h) {
    return arDb(function (s) {
      s.put(h, arKey())
    })
  }
  // izin: tıklamayla (gesture) istenir; izin yoksa ya da klasör seçilmemişse klasör seçici açılır
  function arRoot(ask, pick) {
    return arGetRoot().then(function (h) {
      var o = { mode: 'readwrite' }
      if (h && !pick)
        return h.queryPermission(o).then(function (p) {
          if (p === 'granted') return h
          if (!ask) return null
          return h.requestPermission(o).then(function (p2) {
            return p2 === 'granted' ? h : null
          })
        })
      if (!ask) return null
      return window.showDirectoryPicker({ id: 'ozk-teklifler', mode: 'readwrite', startIn: h || 'desktop' }).then(function (d) {
        return arSetRoot(d).then(function () {
          return d
        })
      })
    })
  }
  function arNorm(v) {
    return String(v || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^0-9a-z]+/g, ' ').trim()
  }
  var AR_CX = {
    amerika: ['abd', 'usa', 'us', 'amerika birlesik devletleri', 'united states', 'united states of america', 'america'],
    ingiltere: ['uk', 'birlesik krallik', 'great britain', 'england'],
    hollanda: ['holland'],
  }
  var AR_CTR = { amerika: 'ABD' }
  function arCountry(raw) {
    var n = arNorm(raw),
      row = null
    if (n)
      for (var i = 0; i < I18N_TERMS.length && !row; i++) {
        var r = I18N_TERMS[i]
        if (!Array.isArray(r)) continue
        for (var j = 0; j < r.length; j++)
          if (arNorm(r[j]) === n) {
            row = r
            break
          }
      }
    if (!row)
      Object.keys(AR_CX).forEach(function (k) {
        if (!row && AR_CX[k].indexOf(n) >= 0)
          row = I18N_TERMS.filter(function (r) {
            return Array.isArray(r) && arNorm(r[0]) === k
          })[0] || null
      })
    var al = {}
    ;(row || [raw]).concat(row ? AR_CX[arNorm(row[0])] || [] : []).forEach(function (x) {
      if (arNorm(x)) al[arNorm(x)] = 1
    })
    var tr = row ? AR_CTR[arNorm(row[0])] || row[0] : String(raw || '').trim()
    return { name: (tr || 'ÜLKESİZ').toLocaleUpperCase('tr-TR'), alias: al }
  }
  function arSafe(s) {
    return String(s || '')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/, '')
      .slice(0, 120)
  }
  function arDirs(dir) {
    var out = []
    var it = dir.values()
    return (function next() {
      return it.next().then(function (r) {
        if (r.done) return out
        if (r.value.kind === 'directory') out.push(r.value.name)
        return next()
      })
    })()
  }
  // mevcut klasör (ALMANYA / Almanya / GERMANY …) bulunursa ona, yoksa yeni klasör
  function arFolders(root, pr) {
    var cu = pr.customer || {}
    var cn = arCountry(cu.country)
    var who = arSafe(cu.company || cu.name || pr.projectName || 'MÜŞTERİ')
    return arDirs(root)
      .then(function (ds) {
        var hit = ds.filter(function (d) {
          var n = arNorm(d)
          if (cn.alias[n]) return true
          return Object.keys(cn.alias).some(function (a) {
            return a.length > 2 && n.indexOf(a + ' ') === 0
          })
        })[0]
        return root.getDirectoryHandle(hit || arSafe(cn.name), { create: true })
      })
      .then(function (cd) {
        return arDirs(cd).then(function (ds) {
          var w = arNorm(who)
          var hit =
            ds.filter(function (d) {
              return arNorm(d) === w
            })[0] ||
            ds.filter(function (d) {
              var n = arNorm(d)
              if (n.indexOf(w + ' ') !== 0) return false
              var rest = n.slice(w.length + 1)
              return !!cn.alias[rest] || arNorm(cd.name) === rest
            })[0]
          var nm = hit || arSafe(who.toLocaleUpperCase('tr-TR') + ' - ' + cd.name)
          return cd.getDirectoryHandle(nm, { create: true }).then(function (fd) {
            // v13.202 bayi düzeni (PAUL AGIUS › PAUL AGIUS - MARK A): müşteri klasöründe "MÜŞTERİ - …" alt klasörleri varsa
            // teklif projenin adıyla (son müşteri) alt klasöre: varsa onu bulur, yoksa "MÜŞTERİ - PROJE" açar
            var pn = arSafe(pr.projectName || '')
            if (!pn || arNorm(pn) === w) return { dir: fd, path: [root.name, cd.name, nm] }
            return arDirs(fd).then(function (sub) {
              var pre = sub.filter(function (d) {
                return arNorm(d).indexOf(w + ' ') === 0
              })
              if (!pre.length) return { dir: fd, path: [root.name, cd.name, nm] }
              var p0 = arNorm(pn)
              var sh =
                pre.filter(function (d) {
                  var r = arNorm(d).slice(w.length + 1).replace(/^- ?/, '').trim()
                  return r === p0
                })[0] || arSafe(who.toLocaleUpperCase('tr-TR') + ' - ' + pn)
              return fd.getDirectoryHandle(sh, { create: true }).then(function (sd) {
                return { dir: sd, path: [root.name, cd.name, nm, sh] }
              })
            })
          })
        })
      })
  }
  // aynı adda dosya varsa üzerine yazılmaz: başına "-" eklenir (klasördeki revize alışkanlığı)
  var AR_MINE = {}
  function arWrite(dir, name, blob, path) {
    var pk = (path || []).join('/') + '/'
    function tryN(nm, k) {
      var mine = AR_MINE[pk + nm] && Date.now() - AR_MINE[pk + nm] < 15 * 60000
      return (mine ? Promise.reject(0) : dir.getFileHandle(nm)).then(
        function () {
          if (k > 30) throw new Error('çok fazla aynı adlı dosya')
          return tryN('-' + nm, k + 1)
        },
        function () {
          return dir.getFileHandle(nm, { create: true }).then(function (fh) {
            return fh.createWritable().then(function (w) {
              return w
                .write(blob)
                .then(function () {
                  return w.close()
                })
                .then(function () {
                  AR_MINE[pk + nm] = Date.now()
                  return nm
                })
            })
          })
        },
      )
    }
    return tryN(name, 0)
  }
  /* ---- PDF: baskı görünümü (print CSS) A4 genişliğinde çerçevede kurulur, sayfa sınırları kırılmaz bloklardan seçilir,
     her sayfa tarayıcının kendi çizimiyle (SVG foreignObject → canvas) JPEG'e alınır, sayfalar PDF'e dizilir. */
  function arCss() {
    var out = []
    function walk(rs) {
      for (var j = 0; j < rs.length; j++) {
        var r = rs[j]
        if (r.type === 4) {
          var m = String(r.media.mediaText || '').toLowerCase()
          if (/\bprint\b/.test(m) && !/not\s+print/.test(m)) walk(r.cssRules)
          else if (/\bscreen\b/.test(m) || /not\s+print/.test(m)) continue
          else out.push(r.cssText)
        } else if (r.type !== 6) out.push(r.cssText)
      }
    }
    for (var i = 0; i < document.styleSheets.length; i++) {
      try {
        walk(document.styleSheets[i].cssRules)
      } catch (e) {}
    }
    return out.join('\n')
  }
  function arClone(sh) {
    var cl = sh.cloneNode(true)
    var src = sh.querySelectorAll('input,select,textarea'),
      dst = cl.querySelectorAll('input,select,textarea')
    for (var k = 0; k < dst.length && k < src.length; k++) {
      var s0 = src[k],
        v
      if (s0.type === 'checkbox' || s0.type === 'radio') v = s0.checked ? '☑' : '☐'
      else if (s0.tagName === 'SELECT') v = (s0.options[s0.selectedIndex] || {}).text || ''
      else v = s0.value || ''
      var sp = document.createElement('span')
      sp.textContent = v
      dst[k].parentNode.replaceChild(sp, dst[k])
    }
    var cs = sh.querySelectorAll('canvas'),
      cd = cl.querySelectorAll('canvas')
    for (var c = 0; c < cd.length && c < cs.length; c++) {
      try {
        var im = document.createElement('img')
        im.src = cs[c].toDataURL('image/png')
        im.className = cd[c].className
        im.style.cssText = cd[c].style.cssText
        im.style.width = (cs[c].clientWidth || cs[c].width) + 'px'
        cd[c].parentNode.replaceChild(im, cd[c])
      } catch (e) {
        cd[c].remove()
      }
    }
    Array.prototype.forEach.call(cl.querySelectorAll('script,iframe,object,embed'), function (x) {
      x.remove()
    })
    return cl
  }
  function arAttrs() {
    return Array.prototype.map
      .call(document.documentElement.attributes, function (a) {
        if (a.name === 'data-ozk-theme') return 'data-ozk-theme="day"'
        if (a.name === 'style' || a.name === 'class') return ''
        return a.name + '="' + esc(a.value) + '"'
      })
      .join(' ')
  }
  function arCuts(doc) {
    var total = Math.ceil(doc.body.scrollHeight),
      atoms = [],
      forced = []
    Array.prototype.forEach.call(doc.body.querySelectorAll('*'), function (e) {
      var r = e.getBoundingClientRect()
      if (!r.height) return
      var cs = doc.defaultView.getComputedStyle(e)
      if (cs.breakBefore === 'page' || cs.pageBreakBefore === 'always') forced.push(r.top)
      if (cs.breakAfter === 'page' || cs.pageBreakAfter === 'always') forced.push(r.bottom)
      if (cs.breakInside === 'avoid' || /^(TR|IMG|svg|H1|H2|H3|H4|P|LI)$/.test(e.tagName) || e.childElementCount === 0) atoms.push([r.top, r.bottom])
    })
    forced.sort(function (a, b) {
      return a - b
    })
    var out = [],
      T = 0,
      g = 0
    while (T < total - 2 && g++ < 500) {
      var L = T + AR_H
      var fb = forced.filter(function (y) {
        return y > T + 4 && y < L
      })
      if (fb.length) L = fb[0]
      if (L < total) {
        for (var it = 0; it < 40; it++) {
          var c = L
          atoms.forEach(function (a) {
            if (a[0] < c - 0.5 && a[1] > c + 0.5 && a[1] - a[0] <= AR_H && a[0] > T + 40) c = Math.min(c, a[0])
          })
          if (c === L) break
          L = c
        }
      } else L = total
      out.push([T, L])
      T = L
    }
    return out
  }
  var AR_BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='
  function arPage(doc, head, T, H, sc) {
    // sayfanın dışında kalan görseller bu sayfanın kopyasına konmaz (boyutları aynı kalır, yalnız veri boşalır)
    var ims = doc.__arIms,
      saved = []
    ims.forEach(function (o) {
      if (o.b > T - 2 && o.t < T + H + 2) return
      var v = o.el.getAttribute(o.a)
      if (!v || v.indexOf('data:') !== 0) return
      saved.push([o, v])
      o.el.setAttribute(o.a, AR_BLANK)
    })
    var body = new XMLSerializer().serializeToString(doc.body)
    saved.forEach(function (s) {
      s[0].el.setAttribute(s[0].a, s[1])
    })
    body = body.replace(/^<body([^>]*)>/, '<body$1><div style="margin-top:' + -T + 'px">').replace(/<\/body>$/, '</div></body>')
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + AR_W * sc + '" height="' + H * sc + '" viewBox="0 0 ' + AR_W + ' ' + H + '"><foreignObject x="0" y="0" width="' + AR_W + '" height="' + H + '">' +
      head + body + '</html></foreignObject></svg>'
    return new Promise(function (res, rej) {
      var im = new Image()
      im.onload = function () {
        try {
          var cv = document.createElement('canvas')
          cv.width = Math.round(AR_W * sc)
          cv.height = Math.round(H * sc)
          var g = cv.getContext('2d')
          g.fillStyle = '#fff'
          g.fillRect(0, 0, cv.width, cv.height)
          g.drawImage(im, 0, 0, cv.width, cv.height)
          cv.toBlob(
            function (b) {
              if (!b) return rej(new Error('sayfa çizilemedi'))
              b.arrayBuffer().then(function (ab) {
                res({ jpg: new Uint8Array(ab), w: cv.width, h: cv.height, H: H })
              })
            },
            'image/jpeg',
            0.86,
          )
        } catch (e) {
          rej(e)
        }
      }
      im.onerror = function () {
        rej(new Error('sayfa çizilemedi'))
      }
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    })
  }
  function arPdfBytes(pages, title) {
    var enc = new TextEncoder(),
      parts = [],
      off = 0,
      xr = []
    function put(x) {
      var b = typeof x === 'string' ? enc.encode(x) : x
      parts.push(b)
      off += b.length
    }
    function obj(id, body) {
      xr[id] = off
      put(id + ' 0 obj\n')
      ;(Array.isArray(body) ? body : [body]).forEach(put)
      put('\nendobj\n')
    }
    var n = pages.length,
      kids = []
    for (var i = 0; i < n; i++) kids.push(4 + i * 3 + ' 0 R')
    put('%PDF-1.4\n')
    put(new Uint8Array([37, 226, 227, 207, 211, 10]))
    var th = ''
    String(title || '').split('').forEach(function (ch) {
      th += ('000' + ch.charCodeAt(0).toString(16)).slice(-4)
    })
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>')
    obj(3, '<< /Title <FEFF' + th + '> /Producer (Vinesso CAD) >>')
    var A4W = 595.28,
      A4H = 841.89,
      M = (8 * 72) / 25.4,
      IW = A4W - 2 * M
    pages.forEach(function (p, i) {
      var id = 4 + i * 3,
        ih = (IW * p.H) / AR_W
      var cs = 'q ' + IW.toFixed(2) + ' 0 0 ' + ih.toFixed(2) + ' ' + M.toFixed(2) + ' ' + (A4H - M - ih).toFixed(2) + ' cm /Im0 Do Q'
      obj(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + A4W + ' ' + A4H + '] /Resources << /XObject << /Im0 ' + (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>')
      obj(id + 1, ['<< /Length ' + cs.length + ' >>\nstream\n', cs, '\nendstream'])
      obj(id + 2, ['<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpg.length + ' >>\nstream\n', p.jpg, '\nendstream'])
    })
    var xo = off,
      cnt = 4 + n * 3
    var x = 'xref\n0 ' + cnt + '\n0000000000 65535 f \n'
    for (var k = 1; k < cnt; k++) x += ('000000000' + xr[k]).slice(-10) + ' 00000 n \n'
    put(x + 'trailer\n<< /Size ' + cnt + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xo + '\n%%EOF')
    return new Blob(parts, { type: 'application/pdf' })
  }
  function arPdf(sh, title) {
    var css = arCss(),
      at = arAttrs(),
      st = '<style>html,body{margin:0;padding:0;background:#fff!important}</style>'
    var html = '<!doctype html><html ' + at + '><head><meta charset="utf-8"><style>' + css + '</style>' + st + '</head><body>' + arClone(sh).outerHTML + '</body></html>'
    return new Promise(function (res) {
      var f = document.createElement('iframe')
      f.setAttribute('aria-hidden', 'true')
      f.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + AR_W + 'px;height:' + AR_H + 'px;border:0;visibility:hidden;pointer-events:none'
      f.onload = function () {
        res(f)
      }
      f.srcdoc = html
      document.body.appendChild(f)
    }).then(function (f) {
      var d = f.contentDocument
      return Promise.all(
        Array.prototype.map.call(d.images, function (im) {
          return im.decode ? im.decode().catch(function () {}) : 0
        }),
      )
        .then(function () {
          return new Promise(function (r) {
            setTimeout(r, 120)
          })
        })
        .then(function () {
          var cuts = arCuts(d)
          d.__arIms = []
          Array.prototype.forEach.call(d.querySelectorAll('img,image'), function (el) {
            var a = el.tagName.toLowerCase() === 'img' ? 'src' : el.hasAttribute('href') ? 'href' : 'xlink:href'
            var box = el
            if (el.ownerSVGElement) while (box.ownerSVGElement) box = box.ownerSVGElement
            var r = box.getBoundingClientRect()
            d.__arIms.push({ el: el, a: a, t: r.top, b: r.bottom })
          })
          var head = '<html xmlns="http://www.w3.org/1999/xhtml" ' + at + '><head><style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>' + st + '</head>'
          var pages = [],
            i = 0
          function next() {
            if (i >= cuts.length) return Promise.resolve()
            var c = cuts[i++]
            return arPage(d, head, c[0], c[1] - c[0], 1.75).then(function (p) {
              pages.push(p)
              return next()
            })
          }
          return next().then(
            function () {
              f.remove()
              return arPdfBytes(pages, title)
            },
            function (e) {
              f.remove()
              throw e
            },
          )
        })
    })
  }
  function arTab(re) {
    var b = Array.prototype.filter.call(document.querySelectorAll('#root header nav button'), function (x) {
      return re.test((x.textContent || '').trim())
    })[0]
    if (b) b.click()
    return !!b
  }
  function arWait(fn, ms) {
    var t0 = Date.now()
    return new Promise(function (res) {
      ;(function w() {
        var v = null
        try {
          v = fn()
        } catch (e) {}
        if (v || Date.now() - t0 > (ms || 6000)) return res(v)
        setTimeout(w, 80)
      })()
    })
  }
  // iki PDF: teklif (müşterinin gördüğü) + birim fiyatlar (Maliyet raporu). Sekme gerekirse geçilir, sonra Müşteri Teklifi'ne dönülür.
  function arBuild() {
    var out = {}
    var wasQ = quoteVisible()
    var qName = pdfName('quote') || 'TEKLIF'
    var uName = pdfName('unit') || 'BIRIM-FIYAT'
    return Promise.resolve()
      .then(function () {
        if (!wasQ) arTab(/^Müşteri Teklifi/)
        return arWait(quoteVisible)
      })
      .then(function (ok) {
        if (!ok) throw new Error('Müşteri Teklifi sayfası açılamadı')
        try {
          applyAntet(true)
          placeQCover()
          qFitPages()
          i18nApply()
        } catch (e) {}
        return new Promise(function (r) {
          requestAnimationFrame(function () {
            setTimeout(r, 60)
          })
        })
      })
      .then(function () {
        return arPdf(document.querySelector('.print-sheet:not(.print-only)'), qName.replace(/-/g, ' '))
      })
      .then(
        function (b) {
          out.quote = { name: qName + '.pdf', blob: b }
          try {
            qFitUndo()
            applyAntet()
          } catch (e) {}
          arTab(/^Maliyet/)
          return arWait(function () {
            var s = document.querySelector('.print-sheet.print-only')
            return s && /MALİYET/.test(s.textContent || '') ? s : null
          })
        },
        function (e) {
          try {
            qFitUndo()
            applyAntet()
          } catch (x) {}
          throw e
        },
      )
      .then(function (s) {
        if (!s) throw new Error('Maliyet raporu açılamadı')
        return new Promise(function (r) {
          setTimeout(r, 250)
        }).then(function () {
          return arPdf(document.querySelector('.print-sheet.print-only'), uName.replace(/-/g, ' '))
        })
      })
      .then(
        function (b) {
          out.unit = { name: uName + '.pdf', blob: b }
          arTab(/^Müşteri Teklifi/)
          return out
        },
        function (e) {
          arTab(/^Müşteri Teklifi/)
          throw e
        },
      )
  }
  function arDownload(f) {
    var a = document.createElement('a')
    a.href = URL.createObjectURL(f.blob)
    a.download = f.name
    document.body.appendChild(a)
    a.click()
    setTimeout(function () {
      URL.revokeObjectURL(a.href)
      a.remove()
    }, 1500)
  }
  function arBusy(on, msg) {
    var b = document.getElementById('ozk-arbusy')
    if (!on) return b && b.remove()
    if (!b) {
      b = document.createElement('div')
      b.id = 'ozk-arbusy'
      b.className = 'ozk-arbusy'
      b.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(8,12,18,.55);color:#fff;font:600 14px system-ui'
      document.body.appendChild(b)
    }
    b.innerHTML = '<div><b>📁 ' + esc(msg || 'Teklif klasörüne kaydediliyor…') + '</b><br><small style="opacity:.8;font-weight:500">Teklif PDF\'i ve birim fiyatlar hazırlanıyor</small></div>'
  }
  // root: izinli klasör (null → indirme). Dönüş: { path, files }
  function arSave(root) {
    if (AR_BUSY) return Promise.reject(new Error('kayıt sürüyor'))
    var pr = APP && APP.getProject ? APP.getProject() : PJ.project
    if (!pr) return Promise.reject(new Error('açık proje yok'))
    AR_BUSY = true
    arBusy(true)
    return arBuild()
      .then(function (fs) {
        if (!root) {
          arDownload(fs.quote)
          setTimeout(function () {
            arDownload(fs.unit)
          }, 600)
          return { path: null, files: [fs.quote.name, fs.unit.name] }
        }
        return arFolders(root, pr).then(function (fd) {
          return arWrite(fd.dir, fs.quote.name, fs.quote.blob, fd.path).then(function (n1) {
            return arWrite(fd.dir, fs.unit.name, fs.unit.blob, fd.path).then(function (n2) {
              return { path: fd.path, files: [n1, n2] }
            })
          })
        })
      })
      .then(
        function (r) {
          AR_BUSY = false
          arBusy(false)
          setPref('ozk.arsiv.last', r.path ? r.path.join(' › ') : '')
          return r
        },
        function (e) {
          AR_BUSY = false
          arBusy(false)
          throw e
        },
      )
  }
  function arDone(r) {
    if (!r) return
    toast(r.path ? '📁 Kaydedildi: ' + r.path.join(' › ') + ' — ' + r.files.join(' + ') : '⬇ İndirildi: ' + r.files.join(' + '))
  }
  // Teklif Verildi'den sonra: klasör izinliyse kendiliğinden kaydedilir; değilse küçük pencere (tıklama = tarayıcı izni)
  function arPrompt(auto) {
    if (document.documentElement.hasAttribute('data-ozk-saha')) return
    if (getPref('ozk.arsiv.off', '') === '1' && auto) return
    var api = arOk()
    ;(api ? arRoot(false) : Promise.resolve(null)).then(function (h) {
      if (h && auto)
        return arSave(h).then(arDone, function (e) {
          toast('⚠ Teklif klasörüne kaydedilemedi: ' + e.message)
        })
      arAsk(api, h)
    })
  }
  function arAsk(api, granted) {
    arGetRoot().then(function (h) {
      var nm = h ? h.name : ''
      var m = aiModal(
        '<div class="ozk-ai-h"><b>📁 Teklif klasörüne kaydet</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">Teklif PDF\'i ve <b>BİRİM FİYATLAR</b> PDF\'i (kalem kalem birim fiyat × miktar) ' +
          (api ? 'klasörüne <b>Ülke › Müşteri - Ülke</b> altına kaydedilir. Aynı adlı dosya varsa üzerine yazılmaz, başına “-” eklenir.' : 'indirilir (bu tarayıcı klasöre doğrudan kaydedemiyor — Chrome / Edge\'de klasöre kaydedilir).') +
          '</p>' +
          (api
            ? '<p class="ozk-ai-p" style="opacity:.85">' +
              (nm ? 'Klasör: <b>' + esc(nm) + '</b>' : 'İlk sefer: masaüstündeki teklifler klasörünü seç (ör. <b>TEKLİFLERİM</b>). Bir kez seçilir, sonra hep oraya kaydedilir.') +
              '</p>'
            : '') +
          '<label class="ozk-ai-chk" style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-off style="width:auto"' + (getPref('ozk.arsiv.off', '') === '1' ? ' checked' : '') + '> <span>Teklif Verildi\'den sonra sorma</span></label>' +
          '<div class="ozk-ai-f" style="flex-wrap:wrap;gap:8px"><span></span>' +
          (api && nm ? '<button class="ozk-ai-go ghost" data-pick>Klasörü değiştir</button>' : '') +
          '<button class="ozk-ai-go" data-go>' + (api ? (nm ? '📁 Kaydet' : '📁 Klasör seç ve kaydet') : '⬇ PDF\'leri indir') + '</button></div>',
      )
      m.querySelector('[data-x]').onclick = aiClose
      m.querySelector('[data-off]').onchange = function (ev) {
        setPref('ozk.arsiv.off', ev.target.checked ? '1' : '')
      }
      function go(pick) {
        var p = api ? arRoot(true, pick) : Promise.resolve(null)
        p.then(
          function (root) {
            if (api && !root) return toast('Klasör izni verilmedi — kaydedilmedi')
            aiClose()
            return arSave(root).then(arDone)
          },
          function (e) {
            if (e && e.name === 'AbortError') return
            throw e
          },
        ).catch(function (e) {
          toast('⚠ Teklif klasörüne kaydedilemedi: ' + ((e && e.message) || e))
        })
      }
      m.querySelector('[data-go]').onclick = function () {
        go(false)
      }
      var pk = m.querySelector('[data-pick]')
      if (pk)
        pk.onclick = function () {
          go(true)
        }
    })
  }
  var AR_PEND = 0
  function arAfterIssue() {
    // v13.202: art arda iki "Teklif Verildi" olayı iki kez kaydediyordu (ikinci bekleyen, ilk kayıt bitince yeniden yazıyordu) → tek bekleyen kayıt
    if (AR_PEND && Date.now() - AR_PEND < 30000) return
    AR_PEND = Date.now()
    // revize akışındaki link güncellemesi (900 ms) ve açık pencereler bitsin
    setTimeout(function () {
      arWait(function () {
        return !document.getElementById('ozk-ai') && !AR_BUSY
      }, 20000).then(function () {
        AR_PEND = 0
        arPrompt(true)
      })
    }, 2600)
  }
  /* ---- v13.109 Online teklif linki (kullanıcı 07–08.12: "teklife online link — müşteri tarayıcıda açsın") ----
     Müşteri Teklifi sayfasının o anki hâli (dil, görünüm, fiyatlar ekranda ne ise) donmuş bir HTML kopyası olarak alınır,
     gzip'lenip ERP'ye gönderilir; ERP teklifi Teklifler'e işler (PDF'teki gibi) ve oie.ozkanoglu.com.tr/teklif/<anahtar>
     linkini döndürür. Fiyat / hesap / proje değişmez; yalnız görünen sayfa kopyalanır. */
  function shareHTML() {
    var sh = document.querySelector('.print-sheet:not(.print-only)')
    if (!sh) return null
    var css = []
    for (var i = 0; i < document.styleSheets.length; i++) {
      try {
        var rs = document.styleSheets[i].cssRules
        for (var j = 0; j < rs.length; j++) css.push(rs[j].cssText)
      } catch (e) {}
    }
    var cl = sh.cloneNode(true)
    // form alanları yazıya çevrilir (kopyada canlı değer yok)
    var src = sh.querySelectorAll('input,select,textarea'),
      dst = cl.querySelectorAll('input,select,textarea')
    for (var k = 0; k < dst.length && k < src.length; k++) {
      var s0 = src[k],
        v
      if (s0.type === 'checkbox' || s0.type === 'radio') v = s0.checked ? '☑' : '☐'
      else if (s0.tagName === 'SELECT') v = (s0.options[s0.selectedIndex] || {}).text || ''
      else v = s0.value || ''
      var sp = document.createElement('span')
      sp.textContent = v
      dst[k].parentNode.replaceChild(sp, dst[k])
    }
    Array.prototype.forEach.call(cl.querySelectorAll('script,iframe,object,embed,button,.no-print,.ozk-int,[class*="print:hidden"]'), function (x) {
      x.remove()
    })
    Array.prototype.forEach.call(cl.querySelectorAll('canvas'), function (x) {
      x.remove()
    })
    // v13.143 satın alma: müşteri sayfası her pozun altına "ölçüleri inceledim, onaylıyorum" imzasını buraya koyar
    var pi = 0
    Array.prototype.forEach.call(cl.querySelectorAll('.print-avoid-break.rounded-xl'), function (x) {
      var cn = String(x.className || '')
      if (cn.indexOf('border-indigo-200') < 0 && cn.indexOf('grid-cols-[200px_1fr_130px]') < 0) return
      if (x.parentElement && x.parentElement.closest('[data-oie-pos]')) return
      x.setAttribute('data-oie-pos', String(pi++))
    })
    var apb = Array.prototype.filter.call(cl.querySelectorAll('.print-avoid-break.border-dashed'), function (x) {
      return !x.closest('[data-oie-pos]')
    })
    if (apb.length) apb[apb.length - 1].setAttribute('data-oie-sign', '1')
    SHARE_POS = pi
    var at = Array.prototype.map
      .call(document.documentElement.attributes, function (a) {
        if (a.name === 'data-ozk-theme') return 'data-ozk-theme="day"'
        if (a.name === 'style' || a.name === 'class') return ''
        return a.name + '="' + esc(a.value) + '"'
      })
      .join(' ')
    var title = (pdfName('quote') || 'Teklif').replace(/-/g, ' ')
    return shareDedupe(
      '<!doctype html><html ' + at + '><head><meta charset="utf-8"><meta name="viewport" content="width=900">' +
      '<meta name="robots" content="noindex,nofollow"><title>' + esc(title) + '</title><style>' + css.join('\n') + '</style>' +
      '<style>html,body{background:#e9edf1!important;margin:0}body{padding:24px 0 40px}.ozk-share{max-width:210mm;margin:0 auto}' +
      '@media print{html,body{background:#fff!important;padding:0}}</style></head><body><main class="ozk-share">' +
      cl.outerHTML + piShareHTML() + '</main></body></html>'
    )
  }
  /* v13.145 (kullanıcı 10.12: "Online link oluşturulamadı: Maximum call stack size exceeded"): renk dokuları her poz
     çiziminde aynı görsel olarak tekrar ediyor (11 pozda 9 görsel 151 kez → 6,5 MB; gzip uzak tekrarı yakalamıyor).
     Tekrar eden her data:image bir kez sona yorum olarak yazılır (oie-du:N), yerlerinde oie-du/N/ kalır;
     müşteri sayfası (functions/teklif) açarken geri yerleştirir → müşterinin gördüğü sayfa birebir aynı. */
  function shareDedupe(h) {
    var K = 'data:image/', occ = [], cnt = Object.create(null), i = 0
    while ((i = h.indexOf(K, i)) >= 0) {
      var b = h.indexOf(';base64,', i)
      if (b < 0 || b - i > 40) {
        i += K.length
        continue
      }
      var j = b + 8
      for (var c; j < h.length; j++) {
        c = h.charCodeAt(j)
        if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 43 || c === 47 || c === 61)) break
      }
      if (j - i >= 1000) {
        var u = h.slice(i, j)
        occ.push([i, j, u])
        cnt[u] = (cnt[u] || 0) + 1
      }
      i = j
    }
    var ids = Object.create(null), defs = [], out = [], p = 0
    occ.forEach(function (o) {
      if (cnt[o[2]] < 2) return
      var n = ids[o[2]]
      if (n === undefined) {
        n = ids[o[2]] = defs.length
        defs.push('<' + '!--oie-du:' + n + ':' + o[2] + '--' + '>')
      }
      out.push(h.slice(p, o[0]), 'oie-du/' + n + '/')
      p = o[1]
    })
    if (!defs.length) return h
    out.push(h.slice(p))
    var r = out.join(''),
      e = r.lastIndexOf('</body>')
    return e < 0 ? r + defs.join('') : r.slice(0, e) + defs.join('') + r.slice(e)
  }
  var SHARE_POS = 0
  var PI_OPEN = '<' + '!--oie-pi--' + '>', PI_CLOSE = '<' + '!--/oie-pi--' + '>'
  function gzip64(s) {
    var st = new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))
    return new Response(st).arrayBuffer().then(function (buf) {
      var u = new Uint8Array(buf),
        out = ''
      for (var i = 0; i < u.length; i += 0x8000) out += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000))
      return btoa(out)
    })
  }
  /* v13.152 (kullanıcı 12.12: "Müşteri 3D Teklifi İndir özelliğini teklif linkinin içine gömsek" + "hatta bunu da" → ünite çizimi):
     link oluşturulurken / güncellenirken 3D verisi (fiyatsız; indirilen 3D dosyasıyla aynı) ve ünite çizimi (fiyatsız, üretim notu yok)
     linke bağlanır → müşteri sayfasında 🧊 3D / 📏 Ünite çizimi. Tik kapalıysa (ozk.share.x = '0') eklenmez. */
  function shareXOn() {
    return getPref('ozk.share.x', '1') !== '0'
  }
  function allCss() {
    var css = []
    for (var i = 0; i < document.styleSheets.length; i++) {
      try {
        var rs = document.styleSheets[i].cssRules
        for (var j = 0; j < rs.length; j++) css.push(rs[j].cssText)
      } catch (e) {}
    }
    return css.join('\n')
  }
  async function unitShareHTML() {
    var U = { scale: 0, size: 'a', prod: false }
    try {
      var o = JSON.parse(localStorage.getItem('ozk.ud') || '{}')
      if (UD_SIZES[o.size]) U.size = o.size
      if (UD_SCALES.indexOf(+o.scale) >= 0) U.scale = +o.scale
    } catch (e) {}
    var R = await unitBuild(U)
    if (!R || R.err || !R.html) return ''
    var L = UD_L[R.lang] || UD_L.EN
    return shareDedupe(
      '<!doctype html><html class="ozk-docprint" lang="' + esc(String(R.lang || 'en').toLowerCase()) + '"><head><meta charset="utf-8"><meta name="viewport" content="width=900">' +
        '<meta name="robots" content="noindex,nofollow"><title>' + esc(L[0]) + '</title><style>' + allCss() + '</style>' +
        '<style>html,body{background:#dfe5ec!important;margin:0}#ozk-doc{position:static!important;inset:auto!important;overflow:visible!important;z-index:auto!important}' +
        '@media print{html,body{background:#fff!important}}</style></head><body><div id="ozk-doc">' + R.html + '</div></body></html>',
    )
  }
  // 3D verisi: tekrar eden görseller (renk dokuları, çizim desenleri) bir kez yazılır → {du:[…], d:{… "oie-du/N/" …}}
  function d3Pack(D) {
    var h = JSON.stringify(D),
      K = 'data:image/',
      du = [],
      ids = Object.create(null),
      out = [],
      p = 0,
      i = 0
    while ((i = h.indexOf(K, i)) >= 0) {
      var b = h.indexOf(';base64,', i)
      if (b < 0 || b - i > 40) {
        i += K.length
        continue
      }
      var j = b + 8
      for (var c; j < h.length; j++) {
        c = h.charCodeAt(j)
        if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 43 || c === 47 || c === 61)) break
      }
      if (j - i >= 1000) {
        var u = h.slice(i, j),
          n = ids[u]
        if (n === undefined) {
          n = ids[u] = du.length
          du.push(u)
        }
        out.push(h.slice(p, i), 'oie-du/' + n + '/')
        p = j
      }
      i = j
    }
    out.push(h.slice(p))
    return '{"v":1,"du":' + JSON.stringify(du) + ',"d":' + out.join('') + '}'
  }
  async function shareExtras(ctx) {
    var x = { d3_gz: null, unit_gz: null, miss: [] }
    if (!ctx || !shareXOn()) return x
    try {
      var uh = await unitShareHTML()
      if (uh) x.unit_gz = await gzip64(uh)
    } catch (e) {}
    try {
      var D = await collect3D(ctx)
      if (D) {
        x.miss = D.positions
          .filter(function (q) {
            return !q.scene
          })
          .map(function (q) {
            return q.label
          })
        x.d3_gz = await gzip64(d3Pack(D))
      }
    } catch (e) {}
    return x
  }
  function shareOnline(ctx, opt) {
    opt = opt || {}
    if (!ERP.on || isDom()) return toast('⚠ Online link yalnız ERP içinde, ihracat teklifinde')
    if (!quoteVisible()) return toast('⚠ Önce Müşteri Teklifi sekmesini aç')
    var pr
    try {
      pr = APP.getProject()
    } catch (e) {}
    if (!pr || !pr.id) return
    var html = shareHTML()
    if (!html) return toast('⚠ Teklif sayfası bulunamadı')
    var snap = JSON.parse(JSON.stringify(pr))
    toast('⏳ Online link hazırlanıyor…')
    matchCard(pr)
      .then(function (m) {
        if (!m.ask) return m.id || null
        return cardPick(pr, m.ask).then(function (id) {
          if (!id) throw new Error('müşteri kartı seçilmedi')
          return id
        })
      })
      .then(function (cardId) {
        if (cardId) {
          var nm0 = (snap.customer && (snap.customer.company || snap.customer.name)) || ''
          snap.customer = Object.assign({}, snap.customer || {}, { erpId: cardId, erpName: nm0 })
        }
        var pos = SHARE_POS,
          xt = null
        return shareExtras(ctx)
          .then(function (x) {
            xt = x
            if (x.d3_gz || x.unit_gz) toast('⏳ Online link hazırlanıyor… (3D + ünite çizimi eklendi)')
            return gzip64(html)
          })
          .then(function (gz) {
            return saveNow().then(function () {
              return erpCall(
                'pcd:share',
                { localId: snap.id, project: snap, summary: projectSummary(snap), html_gz: gz, lang: quoteLang(), title: pdfName('quote'), pi: html.indexOf(PI_OPEN) >= 0, pos: pos, d3_gz: xt.d3_gz, unit_gz: xt.unit_gz, replace: opt.replace || '' },
                180000,
              )
            })
          })
          .then(function (r) {
            if (r && xt && xt.miss.length) r.miss = xt.miss
            return r
          })
      })
      .then(
        function (r) {
          if (!r || !r.ok || !r.url) return toast('⚠ ' + ((r && r.reason) || 'Online link oluşturulamadı'))
          shareDialog(r)
        },
        function (e) {
          toast('⚠ Online link oluşturulamadı: ' + e.message)
        },
      )
  }
  function shareDialog(r) {
    var url = r.url
    var nm = r.customer || ''
    var msg = (quoteLang() === 'TR' ? 'Teklifinizi buradan görüntüleyebilirsiniz: ' : 'You can view your quotation here: ') + url
    var exp = r.expires_at ? new Date(r.expires_at).toLocaleDateString('tr-TR') : ''
    var m = aiModal(
      '<div class="ozk-ai-h"><b>🔗 Online teklif linki</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p">' + (nm ? '<b>' + esc(nm) + '</b> · ' : '') + 'Müşteri bu linki tarayıcıda açar, isterse yazdırır / PDF alır. Açtığında sana bildirim gelir.' +
        (exp ? ' Link ' + esc(exp) + ' tarihine kadar açık.' : '') + ' Teklifi değiştirirsen yeni link al — bu link bu hâlini gösterir.</p>' +
        (r.extras && (r.extras.d3 || r.extras.unit)
          ? '<p class="ozk-ai-p">✔ Linkte ' + [r.extras.d3 ? '🧊 3D görünüm' : '', r.extras.unit ? '📏 ünite çizimi' : ''].filter(Boolean).join(' + ') + ' de var (fiyatsız).' +
            (r.miss && r.miss.length ? ' 3D alınamayan: ' + esc(r.miss.join(', ')) : '') + '</p>'
          : '') +
        (r.extras && r.extras.warn ? '<p class="ozk-ai-p" style="color:#f59e0b">' + esc(r.extras.msg) + '</p>' : '') +
        '<input class="ozk-cp-q" data-u readonly value="' + esc(url) + '">' +
        '<div class="ozk-ai-f" style="flex-wrap:wrap;gap:8px"><span></span>' +
        '<a class="ozk-ai-go ghost" data-open target="_blank" rel="noopener" href="' + esc(url + '?p=1') + '">Aç (önizleme)</a>' +
        '<a class="ozk-ai-go ghost" target="_blank" rel="noopener" href="mailto:?subject=' + encodeURIComponent(pdfName('quote') || 'Quotation') + '&body=' + encodeURIComponent(msg) + '">✉ E-posta</a>' +
        '<a class="ozk-ai-go ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '">WhatsApp</a>' +
        '<button class="ozk-ai-go" data-copy>📋 Kopyala</button></div>',
    )
    var inp = m.querySelector('[data-u]')
    inp.onclick = function () {
      inp.select()
    }
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('[data-copy]').onclick = function (e) {
      var b = e.currentTarget
      var ok = function () {
        b.textContent = '✔ Kopyalandı'
      }
      try {
        navigator.clipboard.writeText(url).then(ok, function () {
          inp.select()
          document.execCommand('copy')
          ok()
        })
      } catch (er) {
        inp.select()
        document.execCommand('copy')
        ok()
      }
    }
  }
  var titleBeforePrint = null
  // Teklif PDF'i alınınca ERP Teklifler'e işlenir (proje başına tek kayıt, her PDF'te güncellenir).
  // Sonuç yazdırma penceresi kapanınca gösterilir (bildirim PDF'e girmesin).
  var printing = false,
    printMsg = null
  function pdfToErp(name) {
    if (!ERP.on || !APP) return
    var pr
    try {
      pr = APP.getProject()
    } catch (e) {}
    if (!pr || !pr.id) return
    var snap = JSON.parse(JSON.stringify(pr))
    // v13.95: müşteri kartı belli değilse baskı penceresi kapanınca sorulur (PDF'e pencere girmesin), sonra işlenir
    matchCard(pr).then(function (m) {
      if (!m.ask) return sendQuote(snap, name, m.id)
      var go = function () {
        cardPick(pr, m.ask).then(function (id) {
          if (id) sendQuote(snap, name, id)
          else toast('⚠ Teklif ERP\'ye işlenmedi — müşteri kartı seçilmedi (PDF\'i tekrar alınca sorulur)')
        })
      }
      if (printing) ERP.afterPrint = go
      else go()
    })
  }
  function sendQuote(snap, name, cardId) {
    if (cardId) {
      var nm0 = (snap.customer && (snap.customer.company || snap.customer.name)) || ''
      snap.customer = Object.assign({}, snap.customer || {}, { erpId: cardId, erpName: nm0 })
    }
    saveNow()
      .then(function () {
        return erpCall('pcd:quote', { localId: snap.id, project: snap, summary: projectSummary(snap), pdf: name })
      })
      .then(
        function (r) {
          if (r && r.ok && r.msg) return '✔ ' + r.msg
          return r && r.ok ? '✔ Teklif ERP\'ye işlendi' + (r.customer ? ' · ' + r.customer : '') + ' — ERP > Teklifler' : '⚠ ' + ((r && r.reason) || 'Teklif ERP\'ye işlenemedi')
        },
        function (e) {
          return '⚠ Teklif ERP\'ye işlenemedi: ' + e.message
        },
      )
      .then(function (msg) {
        if (printing) printMsg = msg
        else toast(msg)
      })
  }
  window.addEventListener('beforeprint', function () {
    // 📄 Çıktılar (fiyatsız çizim / proforma / birim fiyat listesi): teklif ERP'ye işlenmez, dosya adı çıktınınki
    if (DOC.kind) {
      if (DOC.kind === 'draw') applyAntet(true)
      printing = true
      if (titleBeforePrint === null) titleBeforePrint = document.title
      document.title = DOC.title
      return
    }
    applyAntet(true)
    printing = true
    try {
      var kind = quoteVisible() ? 'quote' : unitPricesVisible() ? 'unit' : ''
      var nm = kind ? pdfName(kind) : ''
      if (nm) {
        titleBeforePrint = document.title
        document.title = nm
      }
      if (kind === 'quote') pdfToErp(nm)
    } catch (e) {}
  })
  window.addEventListener('afterprint', function () {
    printing = false
    if (ERP.afterPrint) {
      var ap = ERP.afterPrint
      ERP.afterPrint = null
      setTimeout(ap, 400)
    }
    if (printMsg) {
      var pm = printMsg
      printMsg = null
      setTimeout(function () {
        toast(pm)
      }, 300)
    }
    applyAntet()
    if (titleBeforePrint !== null) {
      document.title = titleBeforePrint
      titleBeforePrint = null
    }
  })
  function setAntet(on) {
    setPref(AKEY_ANTET, on ? '1' : '0')
    applyAntet()
  }

  /* ============================================= YURT İÇİ (v13.85) =============================================
     Kullanıcı (05.12): "bu çizim programını yurtiçine Bahadıra da ekleyeceğiz … TL de ekleyeğiz ve yol maliyeti ölçü alma
     maliyeti gibi şeyleri de ekleyelim … bizim fiyatlarla çizsin kdv sini de koyabilsin ileride yurtiçi fiyatlarını ekleyeceğim"
     OIE yurt içi panelinden açılınca (oie:init market = domestic):
       · projeye bir kez yurt içi varsayılanları: ₺ TL, Türkçe, KDV %20, ihracat ambalajı / palet / navlun kapalı
       · ticari panelde "Yurt içi masrafları": ölçü alma, yol, montaj, söküm, nakliye, diğer — tutar yazıldığı para biriminde
         saklanır, toplamda kurla ürünlere eklenir (iskontoya girmez, KDV'ye girer); teklifte ayrı satır + "fiyata dahildir"
       · ürün fiyatları ihracatla AYNI (yurt içi fiyat listesi gelince domPrice kancası) — masraf satırı yoksa toplam birebir eski
       · "Satış oldu" (ihracat satışı + depo) yurt içinde gizli */
  var DOM_COSTS = [
    ['olcu', 'Ölçü alma', 'Site measurement'],
    ['yol', 'Yol / ulaşım', 'Travel costs'],
    ['montaj', 'Montaj', 'Installation'],
    ['sokum', 'Eski doğrama sökümü', 'Removal of old frames'],
    ['nakliye', 'Nakliye', 'Delivery'],
    ['diger', 'Diğer', 'Other'],
  ]
  function isDom() {
    return ERP.market === 'domestic'
  }
  function domList(c) {
    return c && Array.isArray(c.domCosts) ? c.domCosts : []
  }
  function domRate(cat, cur) {
    var r = cat && cat.exchangeRates && +cat.exchangeRates[cur]
    return r > 0 ? r : 1
  }
  function domBase(x, c, cat) {
    var a = +x.amount
    return x.on !== false && a > 0 ? a / domRate(cat, x.cur || (c && c.currency) || 'EUR') : 0
  }
  // Montaj bedeli: yazılan tutar yazıldığı para birimindedir (installationCur; eski kayıtta teklifin para birimi).
  // Toplam fonksiyonu EUR tabanında çalışır → tutar o kurla tabana çevrilir, teklifte yazılan rakam aynen çıkar.
  function instCost(c, cat) {
    if (!c || !c.includeInstallation) return 0
    var a = +c.installationPrice
    if (!(a > 0)) return 0
    cat = cat || (APP && APP.getCatalog()) || {}
    return a / domRate(cat, c.installationCur || c.currency || 'EUR')
  }
  // Masraf teklifte başlık olarak görünsün mü. Kullanıcı (05.12, ikinci açıklama): "teklifte göster demesem bile fiyatın
  // teklife ekleniyor olması lazım … başlık olarak düşüp düşmeme durumunu bir tikle seçebilsinler … oraya yazılan her
  // tutarın teklife işlemesi lazım". Yazılan HER tutar fiyata girer:
  //   · tikli  → teklifte ayrı satır ("fiyata dahildir"), iskontoya girmez
  //   · tiksiz → satır yok; tutar poz fiyatlarına orantılı gömülür (müşteri yalnız poz fiyatı + ürün toplamı görür).
  //     İskonto varsa iskontodan sonra tutar TAM kalacak şekilde gömülür (hiddenGross).
  function domShown(x) {
    return !!(x && x.show === true)
  }
  function domSum(c, cat, shown) {
    var L = domList(c)
    if (!L.length) return 0
    cat = cat || (APP && APP.getCatalog()) || {}
    var s = 0
    L.forEach(function (x) {
      if (domShown(x) === shown) s += domBase(x, c, cat)
    })
    return s
  }
  // Toplam fonksiyonu çağırır (EUR tabanında). Satır yoksa 0 → ihracat toplamları değişmez.
  function extraCost(c, cat) {
    return domSum(c, cat, true)
  }
  function hiddenCost(c, cat) {
    return domSum(c, cat, false)
  }
  // Gömülü masrafın iskonto öncesi karşılığı: ürün tutarına eklenir, iskonto ondan da düşülür → net'te tutar aynen kalır
  function hiddenGross(c, cat) {
    var h = hiddenCost(c, cat)
    if (!(h > 0)) return 0
    var d = Math.min(100, Math.max(0, +(c && c.discountPercent) || 0))
    return d < 99.99 ? h / (1 - d / 100) : h
  }
  // Teklif sayfasına giden toplamlar: gömülü masraf varsa poz birim/satır fiyatları ve ürün toplamı orantılı büyür.
  // Hesap (toplam fonksiyonu) değişmez; yalnız müşteriye görünen dağılım. Gömülü yoksa aynı nesne döner.
  function quoteView(e, c) {
    try {
      var G = e && +e.domHiddenGross
      if (!(G > 0) || e._raw) return e
      var P = +e.products || 0,
        f = P > 0 ? (P + G) / P : 1
      return Object.assign({}, e, {
        _raw: e,
        products: P + G,
        lines: (e.lines || []).map(function (l) {
          return P > 0 ? Object.assign({}, l, { priceUnit: l.priceUnit * f, priceLine: l.priceLine * f }) : l
        }),
      })
    } catch (err) {
      return e
    }
  }
  // Hedef fiyattan iskonto (gömülü masraf iskontodan sonra tam kaldığı için oran ham ürün tutarına göre)
  function targetDisc(e, r) {
    var t = (e && e._raw) || e
    if (!(t.products > 0)) return 100
    return ((t.subtotal - (t.domHiddenGross || 0) + (t.domHidden || 0) - r) / t.products) * 100
  }
  function domLabel(x, lang) {
    var d = DOM_COSTS.filter(function (r) {
      return r[0] === x.k
    })[0]
    if (x.k === 'diger' && x.label) return String(x.label)
    if (!d) return String(x.label || '')
    return String(lang || 'TR').toUpperCase() === 'TR' ? d[1] : d[2]
  }
  // teklifte görünen (müşteriye) masraflar
  function domActive(c) {
    return domList(c).filter(function (x) {
      return x.on !== false && +x.amount > 0 && domShown(x)
    })
  }
  // Teklif özetinde masraf satırları (nakliye / montaj satırının altında)
  function domRows(n, c, g, lang) {
    var cat = (APP && APP.getCatalog()) || {}
    return domActive(c).map(function (x) {
      return n.jsxs(
        'div',
        {
          className: 'flex justify-between text-slate-600',
          children: [n.jsxs('span', { children: [domLabel(x, lang), ':'] }), n.jsx('strong', { children: g(domBase(x, c, cat)) })],
        },
        'dom-' + x.k,
      )
    })
  }
  // Yurt içi varsayılanları: projeye bir kez (commercial.market = 'domestic' işaretiyle)
  function domEnsure() {
    if (!isDom() || !APP || isRO()) return
    var pr
    try {
      pr = APP.getProject()
    } catch (e) {
      return
    }
    if (!pr || !pr.id || (pr.commercial && pr.commercial.market === 'domestic')) return
    // ERP'den gelen eski kayıt (ilk otomatik kayıt cevabı) üstüne yazabilir → tutana kadar tekrar dener (1,5 sn arayla)
    var now = Date.now(),
      again = domEnsure._id === pr.id
    if (again && now - (domEnsure._t || 0) < 1500) return
    domEnsure._id = pr.id
    domEnsure._t = now
    setTimeout(function () {
      try {
        var cur = APP.getProject()
        if (!cur || cur.id !== pr.id || (cur.commercial || {}).market === 'domestic') return
        APP.load(
          Object.assign({}, cur, {
            commercial: Object.assign({}, cur.commercial || {}, {
              market: 'domestic',
              currency: 'TRY',
              language: 'TR',
              vatPercent: 20,
              includePackaging: false,
              includePallet: false,
              includeFreight: false,
              incoterm: 'EXW',
              incotermPlace: '', // teslim yeri varsayılan boş (kullanıcı 05.12: "ben kendim yazayım")
              domCosts: domList(cur.commercial),
              domTerms: typeof (cur.commercial || {}).domTerms === 'string' ? cur.commercial.domTerms : domTermsTpl(),
            }),
          }),
        )
        if (!again) toast('Yurt içi teklif: ₺ TL · KDV %20 — Müşteri Teklifi > ticari panelden değiştirilebilir')
        domEnsure._n = again ? (domEnsure._n || 0) + 1 : 0
        if (domEnsure._n < 5) setTimeout(domEnsure, 1600)
      } catch (e) {}
    }, 0)
  }
  function domPatch(c, b, k, patch) {
    var L = domList(c).slice(),
      i = -1
    L.forEach(function (x, j) {
      if (x.k === k) i = j
    })
    var x = Object.assign({ k: k, on: true, amount: 0, cur: c.currency || 'TRY' }, i >= 0 ? L[i] : {}, patch)
    if (i >= 0) L[i] = x
    else L.push(x)
    b({ domCosts: L })
  }
  // Ticari panel: para birimi, KDV, yurt içi masrafları
  function domUI(n, c, b, g, cat) {
    cat = cat || (APP && APP.getCatalog()) || {}
    var cur = c.currency || 'TRY',
      sym = { TRY: '₺', EUR: '€', USD: '$' }[cur] || cur,
      L = domList(c)
    var inCls = 'h-7 w-full rounded border border-ink-700 bg-ink-950 px-2 font-mono text-[11px] text-white'
    function shown(x) {
      if (!(+x.amount > 0)) return ''
      if ((x.cur || cur) === cur) return x.amount
      return Math.round((x.amount / domRate(cat, x.cur)) * domRate(cat, cur) * 100) / 100
    }
    return n.jsxs('div', {
      className: 'ozk-dom space-y-1.5',
      children: [
        n.jsxs('div', {
          className: 'flex items-center justify-between gap-2',
          children: [
            n.jsx('span', { className: 'font-semibold text-white', children: '🇹🇷 Yurt içi teklif' }),
            n.jsx('div', {
              className: 'ozk-dom-cur flex gap-1',
              children: ['TRY', 'EUR', 'USD'].map(function (k) {
                return n.jsx(
                  'button',
                  {
                    type: 'button',
                    onClick: function () {
                      b({ currency: k })
                    },
                    className: 'rounded px-2 py-0.5 text-[10.5px] font-bold ' + (cur === k ? 'bg-brand-600 text-white' : 'bg-ink-950 text-ink-300 hover:text-white'),
                    children: k === 'TRY' ? '₺ TL' : k === 'EUR' ? '€ EUR' : '$ USD',
                  },
                  k,
                )
              }),
            }),
          ],
        }),
        n.jsxs('label', {
          className: 'flex cursor-pointer items-center justify-between gap-2',
          children: [
            n.jsxs('span', {
              className: 'flex items-center gap-1.5 text-white',
              children: [
                n.jsx('input', {
                  type: 'checkbox',
                  checked: c.vatPercent > 0,
                  onChange: function (ev) {
                    b({ vatPercent: ev.target.checked ? 20 : 0 })
                  },
                  className: 'h-4 w-4 rounded accent-brand-500',
                }),
                n.jsx('span', { children: 'KDV ekle' }),
              ],
            }),
            c.vatPercent > 0 &&
              n.jsxs('span', {
                className: 'flex items-center gap-1 text-ink-400',
                children: [
                  '%',
                  n.jsx('input', {
                    type: 'number',
                    min: 0,
                    max: 50,
                    value: c.vatPercent,
                    onChange: function (ev) {
                      b({ vatPercent: Math.max(0, Math.min(50, parseFloat(ev.target.value) || 0)) })
                    },
                    className: 'h-6 w-14 rounded border border-ink-700 bg-ink-950 px-1 font-mono text-[11px] text-white',
                  }),
                ],
              }),
          ],
        }),
        n.jsx('div', { className: 'border-t border-ink-800 pt-1.5 text-[10.5px] font-bold uppercase tracking-wider text-ink-400', children: 'Yurt içi masrafları (' + sym + ')' }),
        n.jsx('div', {
          className: 'ozk-dom-rows space-y-1',
          children: DOM_COSTS.map(function (d) {
            var x =
              L.filter(function (y) {
                return y.k === d[0]
              })[0] || null
            var on = !!(x && x.on !== false)
            return n.jsxs(
              'div',
              {
                className: 'ozk-dom-row grid items-center gap-x-1.5 gap-y-1',
                children: [
                  n.jsxs('label', {
                    className: 'flex cursor-pointer items-center gap-1.5 text-[11px] text-white',
                    children: [
                      n.jsx('input', {
                        type: 'checkbox',
                        checked: on,
                        onChange: function (ev) {
                          domPatch(c, b, d[0], { on: ev.target.checked })
                        },
                        className: 'h-4 w-4 rounded accent-brand-500',
                      }),
                      d[0] === 'diger' && on
                        ? n.jsx('input', {
                            type: 'text',
                            placeholder: 'Masraf adı',
                            value: (x && x.label) || '',
                            onChange: function (ev) {
                              domPatch(c, b, 'diger', { label: ev.target.value.slice(0, 60) })
                            },
                            className: 'h-6 min-w-0 flex-1 rounded border border-ink-700 bg-ink-950 px-1.5 text-[11px] text-white',
                          })
                        : n.jsx('span', { children: d[1] }),
                    ],
                  }),
                  on
                    ? n.jsx('input', {
                        type: 'number',
                        min: 0,
                        step: 'any',
                        inputMode: 'decimal',
                        placeholder: '0 ' + sym,
                        value: x ? shown(x) : '',
                        onChange: function (ev) {
                          var v = ev.target.value
                          domPatch(c, b, d[0], { amount: v === '' ? 0 : Math.max(0, parseFloat(v) || 0), cur: cur })
                        },
                        className: inCls,
                      })
                    : n.jsx('span', {}),
                  on
                    ? n.jsxs('label', {
                        className: 'ozk-dom-show flex cursor-pointer items-center gap-1.5 text-[10.5px] ' + (x && domShown(x) ? 'text-gold-400' : 'text-ink-400'),
                        title: 'Tutar her durumda teklif fiyatına girer. Tikliyse teklifte ayrı başlık/satır olarak yazılır; tiksizse satır yok, tutar poz fiyatlarına gömülür.',
                        children: [
                          n.jsx('input', {
                            type: 'checkbox',
                            checked: !!(x && domShown(x)),
                            onChange: function (ev) {
                              domPatch(c, b, d[0], { show: ev.target.checked })
                            },
                            className: 'h-3.5 w-3.5 rounded accent-brand-500',
                          }),
                          n.jsx('span', { children: x && domShown(x) ? 'Teklifte ayrı satır olarak yazılır' : 'Teklifte ayrı satır yok (poz fiyatlarına gömülü)' }),
                        ],
                      })
                    : null,
                ],
              },
              d[0],
            )
          }),
        }),
        n.jsx('div', {
          className: 'text-[10px] leading-snug text-ink-400',
          children: 'Yazılan her tutar teklif fiyatına girer (KDV dahil hesaplanır). Alttaki tik yalnız teklifte ayrı satır/başlık olup olmayacağını seçer: tiksizse tutar poz fiyatlarına orantılı gömülür, iskonto olsa da tutar eksiksiz kalır. Ürün fiyatları şimdilik ihracat listesinden; yurt içi fiyat listesi gelince geçer.',
        }),
        n.jsxs('div', {
          className: 'ozk-dom-terms space-y-1 border-t border-ink-800 pt-1.5',
          children: [
            n.jsx('div', { className: 'font-semibold text-white', children: '📋 Teklif şartları / teknik şartname' }),
            n.jsx('textarea', {
              rows: 6,
              value: domTermsText(c),
              placeholder: 'Her satır teklifte bir madde olur. Örn:\nTeslim süresi sipariş onayından itibaren 3 hafta.\n%50 peşin, kalanı montajda.\nCamlar 4+16+4 Isıcam.',
              onChange: function (ev) {
                var v = ev.target.value
                try {
                  localStorage.setItem(DOM_TERMS_KEY, v)
                } catch (e) {}
                b({ domTerms: v })
              },
              className: 'w-full rounded border border-ink-700 bg-ink-950 px-2 py-1 text-[11px] leading-snug text-white',
            }),
            n.jsx('div', {
              className: 'text-[10px] leading-snug text-ink-400',
              children: 'Teklifte “Teklif Şartları” başlığıyla madde madde çıkar (ihracat şartları yazılmaz). Son yazdığın şablon olur, yeni tekliflere kendiliğinden gelir; bu teklifte değiştirdiğin yalnız bu teklifte ve şablonda kalır.',
            }),
          ],
        }),
      ],
    })
  }

  // Ticari şartlar paneli: Montaj + Antet (Nakliye/Palet kutularıyla aynı görünüm)
  function montajUI(n, c, b, g, e, ctx) {
    try {
      var on = !!c.includeInstallation
      if (isDom()) domEnsure()
      return n.jsxs('div', {
        className: 'ozk-montaj rounded-lg border border-ink-800 bg-ink-900/80 p-2 space-y-1.5' + (isDom() ? ' ozk-montaj-dom' : ''),
        children: [
          isDom() ? domUI(n, c, b, g, ctx && ctx.catalog) : null,
          isDom() && !on ? null : n.jsxs('label', {
            className: 'flex cursor-pointer items-center justify-between',
            children: [
              n.jsxs('span', {
                className: 'flex items-center gap-1.5 font-semibold text-white',
                children: [
                  n.jsx('input', {
                    type: 'checkbox',
                    checked: on,
                    onChange: function (ev) {
                      b({ includeInstallation: ev.target.checked })
                    },
                    className: 'h-4 w-4 rounded accent-brand-500',
                  }),
                  n.jsx('span', { children: '🔧' }),
                  n.jsx('span', { children: 'Montaj Bedeli' }),
                ],
              }),
              n.jsx('span', { className: 'font-mono text-[11px] font-bold text-gold-400', children: g(e.installation || 0) }),
            ],
          }),
          on &&
            n.jsx('input', {
              type: 'number',
              min: 0,
              placeholder: 'Montaj tutarı (teklif para birimi)',
              // başka para biriminde yazılmışsa şimdiki teklif para birimine çevrilmiş göster
              value: (function () {
                if (c.installationPrice == null) return ''
                var from = c.installationCur || c.currency
                if (!from || from === c.currency) return c.installationPrice
                var cat = (ctx && ctx.catalog) || {}
                return Math.round(((+c.installationPrice || 0) * domRate(cat, c.currency)) / domRate(cat, from) * 100) / 100
              })(),
              onChange: function (ev) {
                var v = ev.target.value
                b({ installationPrice: v === '' ? null : Math.max(0, parseFloat(v) || 0), installationCur: c.currency || 'EUR' })
              },
              className: 'h-7 w-full rounded border border-ink-700 bg-ink-950 px-2 font-mono text-[11px] text-white',
            }),
          isDom()
            ? null
            : n.jsx('div', {
                className: 'text-[10px] leading-snug text-ink-400',
                children: 'Tikli kalemler teklifte “dahildir”, tiksizler “dahil değildir” olarak yazılır. Alıcı ülke KDV’si hiçbir zaman dahil değildir.',
              }),
          n.jsxs('label', {
            className: 'flex cursor-pointer items-center gap-1.5 border-t border-ink-800 pt-1.5 font-semibold text-white',
            children: [
              n.jsx('input', {
                type: 'checkbox',
                defaultChecked: antetOn(),
                onChange: function (ev) {
                  setAntet(ev.target.checked)
                },
                className: 'h-4 w-4 rounded accent-brand-500',
              }),
              n.jsx('span', { children: '📄 Antet (teklifin sonunda adres + logo)' }),
            ],
          }),
          ctx ? issueButton(n, Object.assign({ totals: e, fmt: g }, ctx)) : null,
          ctx ? customer3DButton(n, Object.assign({ totals: e }, ctx)) : null,
          // v13.94 (kullanıcı 06.12: "fiyatsız ünite çizimi alabileceğim bir yer … nerede"): Araçlar › Çıktılar'da gömülüydü → teklif panelinde doğrudan
          ctx
            ? n.jsx('button', {
                type: 'button',
                'data-unit-draw': '',
                onClick: function () {
                  unitOpen()
                },
                className: 'mt-1 w-full rounded-lg border border-sky-500/50 bg-ink-900 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-ink-800',
                children: '📏 Ünite çizimi — fiyatsız, ölçülü (PDF)',
              })
            : null,
          // R3 (kullanıcı 07.12: "pozun detay kesiti lazım bassandaki gibi")
          ctx
            ? n.jsx('button', {
                type: 'button',
                'data-pd-open': '',
                onClick: function () {
                  pdOpen()
                },
                className: 'mt-1 w-full rounded-lg border border-sky-500/50 bg-ink-900 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-ink-800',
                children: '🔎 Poz detay kesiti — A-A / B-B (PDF)',
              })
            : null,
          // v13.109 online teklif linki (yalnız ERP içinde, ihracat)
          ctx && ERP.on && !isDom()
            ? n.jsx('button', {
                type: 'button',
                'data-share-online': '',
                onClick: function () {
                  shareOnline(Object.assign({ totals: e }, ctx))
                },
                className: 'mt-1 w-full rounded-lg border border-emerald-500/60 bg-ink-900 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-ink-800',
                children: '🔗 Online teklif linki — müşteri tarayıcıda açar',
              })
            : null,
          // v13.193 teklif klasörü: teklif PDF'i + birim fiyatlar PDF'i seçilen klasöre (Ülke › Müşteri - Ülke)
          ctx
            ? n.jsx('button', {
                type: 'button',
                'data-arsiv': '',
                onClick: function () {
                  arAsk(arOk())
                },
                className: 'mt-1 w-full rounded-lg border border-amber-500/50 bg-ink-900 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-ink-800',
                children: '📁 Teklif klasörüne kaydet — teklif + birim fiyatlar PDF',
              })
            : null,
          ctx && ERP.on && !isDom()
            ? n.jsxs('label', {
                className: 'mt-1 flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-emerald-200/90',
                title: 'Müşteri linkte teklifin yanında 3D görünümü ve ölçülü ünite çizimini de açar (ikisi de fiyatsız)',
                children: [
                  n.jsx('input', {
                    type: 'checkbox',
                    'data-share-x': '',
                    defaultChecked: shareXOn(),
                    onChange: function (ev) {
                      setPref('ozk.share.x', ev.target.checked ? '1' : '0')
                    },
                    className: 'h-3.5 w-3.5 rounded accent-emerald-500',
                  }),
                  n.jsx('span', { children: '🧊 3D + 📏 ünite çizimi de linkte olsun' }),
                ],
              })
            : null,
          ctx && !isDom()
            ? n.jsx('button', {
                type: 'button',
                'data-terms-ed': '',
                title: 'Teklifin altındaki notlar / şartlar: hazır maddeleri çıkar ya da geri koy, kendi maddeni ekle',
                onClick: function () {
                  termsEdit(c, b)
                },
                className: 'mt-1 w-full rounded-lg border border-sky-500/50 bg-ink-900 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-ink-800',
                children:
                  '📋 Teklif notları / şartları — ekle · çıkar' +
                  ((Array.isArray(c.termsHide) && c.termsHide.length) || termsAddLines(c).length
                    ? ' (' + [Array.isArray(c.termsHide) && c.termsHide.length ? c.termsHide.length + ' gizli' : '', termsAddLines(c).length ? '+' + termsAddLines(c).length + ' ek' : ''].filter(Boolean).join(', ') + ')'
                    : ''),
              })
            : null,
          ctx ? soldButton(n) : null,
        ],
      })
    } catch (err) {
      return null
    }
  }

  // Özet kutusu: montaj satırı
  function montajLine(n, c, e, g, lang) {
    var inst =
      c.includeInstallation && e.installation > 0
        ? n.jsxs(
            'div',
            {
              className: 'flex justify-between text-slate-600',
              children: [n.jsxs('span', { children: [qt(lang).inst, ':'] }), n.jsx('strong', { children: g(e.installation) })],
            },
            'inst',
          )
        : null
    // v13.85 yurt içi masrafları (ölçü alma, yol, montaj …) ayrı satırlar
    var dom = domActive(c).length ? domRows(n, c, g, lang) : []
    if (!dom.length) return inst
    return n.jsxs(n.Fragment, { children: [inst].concat(dom) })
  }

  // Ticari şartlar listesinin sonuna: dahil / dahil değil
  // Yurt içi teklif şartları şablonu (kullanıcı 05.12: "ihracattaki gibi kalmasın … ayarlar gibi bişey koy oraya yazabilsin
  // teknik şartname şablonunu"): her satır bir madde; projede commercial.domTerms, yeni projelere şablon (localStorage).
  var DOM_TERMS_KEY = 'ozk.dom.terms'
  function domTermsTpl() {
    try {
      return localStorage.getItem(DOM_TERMS_KEY) || ''
    } catch (e) {
      return ''
    }
  }
  function domTermsText(c) {
    return c && typeof c.domTerms === 'string' ? c.domTerms : domTermsTpl()
  }
  function domTermsLines(c) {
    return String(domTermsText(c) || '')
      .split(/\r?\n/)
      .map(function (t) {
        return t.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim()
      })
      .filter(Boolean)
  }
  var EORI_T = {
    TR: 'Sorunsuz bir gümrükleme için alıcının geçerli bir EORI numarasına (AB dışındaki ülkelerde muadil ithalatçı kaydına) sahip olması gerekmektedir. Varış ülkesindeki gümrükleme ve teslim alma işlemleri alıcının sorumluluğundadır; bu aşamada oluşabilecek gecikme veya aksaklıklar Özkanoğlu’nun sorumluluğu dışındadır.',
    EN: 'For smooth customs clearance, the buyer must hold a valid EORI number (or the equivalent importer registration outside the EU). Customs clearance and receipt of the goods in the destination country are the buyer’s responsibility; any delays or issues arising at this stage are outside Özkanoğlu’s responsibility.',
    DE: 'Für eine reibungslose Verzollung benötigt der Käufer eine gültige EORI-Nummer (außerhalb der EU eine gleichwertige Importeursregistrierung). Verzollung und Warenannahme im Bestimmungsland liegen in der Verantwortung des Käufers; Verzögerungen oder Schwierigkeiten in dieser Phase liegen außerhalb der Verantwortung von Özkanoğlu.',
    NL: 'Voor een vlotte douaneafhandeling moet de koper beschikken over een geldig EORI-nummer (buiten de EU een gelijkwaardige importeursregistratie). Douaneafhandeling en inontvangstname in het land van bestemming vallen onder de verantwoordelijkheid van de koper; eventuele vertragingen of problemen in deze fase vallen buiten de verantwoordelijkheid van Özkanoğlu.',
    FR: 'Pour un dédouanement sans difficulté, l’acheteur doit disposer d’un numéro EORI valide (hors UE, d’un enregistrement d’importateur équivalent). Le dédouanement et la réception des marchandises dans le pays de destination relèvent de la responsabilité de l’acheteur ; les retards ou difficultés éventuels à ce stade ne relèvent pas de la responsabilité d’Özkanoğlu.',
    IT: 'Per uno sdoganamento senza intoppi, l’acquirente deve disporre di un numero EORI valido (fuori dall’UE, di una registrazione equivalente come importatore). Lo sdoganamento e il ricevimento della merce nel paese di destinazione sono a carico dell’acquirente; eventuali ritardi o inconvenienti in questa fase esulano dalla responsabilità di Özkanoğlu.',
    RU: 'Для беспрепятственного таможенного оформления покупатель должен иметь действующий номер EORI (за пределами ЕС — равноценную регистрацию импортёра). Таможенное оформление и приёмка товара в стране назначения находятся в зоне ответственности покупателя; возможные задержки или трудности на этом этапе не входят в зону ответственности Özkanoğlu.',
    AR: 'لضمان تخليص جمركي سلس، يجب أن يمتلك المشتري رقم EORI ساري المفعول (أو تسجيل مستورد معادل خارج الاتحاد الأوروبي). يتحمل المشتري مسؤولية التخليص الجمركي واستلام البضائع في بلد الوصول، ولا تتحمل Özkanoğlu مسؤولية أي تأخير أو صعوبات قد تحدث في هذه المرحلة.',
    ES: 'Para un despacho aduanero sin contratiempos, el comprador debe disponer de un número EORI válido (fuera de la UE, de un registro de importador equivalente). El despacho de aduanas y la recepción de la mercancía en el país de destino son responsabilidad del comprador; los posibles retrasos o incidencias en esta fase quedan fuera de la responsabilidad de Özkanoğlu.',
    PT: 'Para um desembaraço aduaneiro sem contratempos, o comprador deve possuir um número EORI válido (fora da UE, um registo de importador equivalente). O desembaraço aduaneiro e a receção da mercadoria no país de destino são da responsabilidade do comprador; eventuais atrasos ou problemas nesta fase estão fora da responsabilidade da Özkanoğlu.',
  }
  var TERMS_LAST = null
  function termsAddLines(c) {
    return String((c && typeof c.termsAdd === 'string' && c.termsAdd) || '')
      .split(/\r?\n/)
      .map(function (t) {
        return t.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim()
      })
      .filter(Boolean)
  }
  // Müşteri Teklifi paneli: "📋 Teklif notları / şartları" — hazır maddeleri tikle (teklifte olsun / olmasın) + kendi maddelerini yaz
  function termsEdit(c, b) {
    if (TERMS_LAST && c) terms(TERMS_LAST.list, c, TERMS_LAST.h)
    var L = TERMS_LAST
    if (!L) return toast('Teklif sayfası açılınca maddeler gelir — Müşteri Teklifi sekmesinde tekrar dene')
    var hide = Array.isArray(c.termsHide) ? c.termsHide.slice() : []
    var m = aiModal(
      '<div class="ozk-ai-h"><b>📋 Teklif notları / şartları — bu teklif</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p">Tiki kaldırdığın madde bu teklifte yazılmaz (sonra geri tikleyebilirsin). Alttaki kutuya yazdığın her satır teklife ayrı madde olarak eklenir. Fiyat değişmez.</p>' +
        '<div class="ozk-pl-pick ozk-tm-list">' +
        L.items
          .map(function (x) {
            return '<label class="ozk-pl-row ozk-tm-row"><input type="checkbox" data-k="' + esc(x.k) + '"' + (hide.indexOf(x.k) < 0 ? ' checked' : '') + '> <span>' + esc(x.t) + '</span></label>'
          })
          .join('') +
        '</div>' +
        '<b style="font-size:12px">＋ Kendi maddelerin (her satır bir madde)</b>' +
        '<textarea data-add rows="4" style="width:100%;margin-top:4px;border-radius:8px;border:1px solid rgba(148,163,184,.45);background:transparent;color:inherit;padding:6px 8px;font:inherit;font-size:12px" placeholder="Örn: Delivery to site is not included.\nPrices are valid for 30 days.">' +
        esc(typeof c.termsAdd === 'string' ? c.termsAdd : '') +
        '</textarea>' +
        '<div class="ozk-ai-f"><button class="ozk-ai-go ghost" data-reset>Hepsini varsayılana döndür</button><span></span><button class="ozk-ai-go ghost" data-no>Vazgeç</button><button class="ozk-ai-go" data-ok>Kaydet</button></div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('[data-no]').onclick = aiClose
    m.querySelector('[data-reset]').onclick = function () {
      m.querySelectorAll('[data-k]').forEach(function (cb) {
        cb.checked = true
      })
      m.querySelector('[data-add]').value = ''
    }
    m.querySelector('[data-ok]').onclick = function () {
      var h2 = []
      m.querySelectorAll('[data-k]').forEach(function (cb) {
        if (!cb.checked) h2.push(cb.getAttribute('data-k'))
      })
      var add = m.querySelector('[data-add]').value.replace(/\s+$/, '')
      b({ termsHide: h2.length ? h2 : undefined, termsAdd: add ? add : undefined })
      aiClose()
      toast('Teklif notları güncellendi' + (h2.length ? ' · ' + h2.length + ' madde gizli' : '') + (termsAddLines({ termsAdd: add }).length ? ' · ' + termsAddLines({ termsAdd: add }).length + ' madde eklendi' : ''))
    }
  }
  function terms(list, c, h) {
    try {
      var T = qt(c.language)
      if (c.market === 'domestic') {
        var dIn = domActive(c).map(function (x) {
          return domLabel(x, c.language)
        })
        if (c.includeInstallation && c.installationPrice > 0) dIn.unshift(T.inst)
        var dOut = dIn.length ? [T.incl + ': ' + dIn.join(', ') + '.'] : []
        return dOut.concat(domTermsLines(c))
      }
      var inc = [],
        exc = []
      ;[
        // v13.149: palet ayrı kalem değil, ambalaj / sandığın içinde (kullanıcı 11.12)
        [c.includePackaging || c.includePallet, h.packaging],
        [c.includeFreight, h.freight],
        [c.includeInstallation && c.installationPrice > 0, T.inst],
      ].forEach(function (x) {
        if (!x[1]) return
        // yurt içinde tiksiz ihracat kalemleri (ambalaj / palet / navlun) "dahil değil" diye yazılmaz
        if (!x[0] && c.market === 'domestic') return
        ;(x[0] ? inc : exc).push(x[1])
      })
      domActive(c).forEach(function (x) {
        inc.push(domLabel(x, c.language))
      })
      // İhracat kuralı: alıcı ülke KDV'si asla dahil değil (yurt içi KDV'li tekliflerde yazılmaz)
      if (!(c.vatPercent > 0)) exc.push(T.vat)
      var dom = c.market === 'domestic'
      var instIn =
        (c.includeInstallation && c.installationPrice > 0) ||
        domActive(c).some(function (x) {
          return x.k === 'montaj'
        })
      // Montaj dahilse Furkan'ın "montaj hariçtir" maddesi çelişmesin diye çıkarılır;
      // yurt içi teklifte ithalat gümrüğü / varış ülkesi maddesi yazılmaz
      var items = []
      list.forEach(function (t, i) {
        if (dom && /gümrük|ithalat|varış ülkesi|customs|import duties/i.test(String(t))) return
        if (instIn && /montaj|installation|montage|التركيب/i.test(String(t))) return
        items.push({ k: 'b' + i, t: t })
      })
      // v13.192 (kullanıcı 16.12): ihracat teklifinde EORI + varış ülkesi gümrük / teslim alma maddesi (kurumsal, yumuşak dil)
      if (!dom) items.push({ k: 'eori', t: EORI_T[String(c.language || 'TR').toUpperCase()] || EORI_T.EN })
      if (inc.length) items.push({ k: 'inc', t: T.incl + ': ' + inc.join(', ') + '.' })
      if (exc.length) items.push({ k: 'exc', t: T.excl + ': ' + exc.join(', ') + '.' })
      // v13.214 (kullanıcı 19.12: "proje notları kısmına ekle çıkar yapabilelim"): hazır maddeler gizlenir / geri gelir, kendi maddelerin eklenir
      TERMS_LAST = { list: list, h: h, items: items, lang: c.language }
      var hide = Array.isArray(c.termsHide) ? c.termsHide : []
      return items
        .filter(function (x) {
          return hide.indexOf(x.k) < 0
        })
        .map(function (x) {
          return x.t
        })
        .concat(termsAddLines(c))
    } catch (e) {
      return list
    }
  }

  // Teklif altı: kullanılan profil sistemleri (kesit görseli + teknik) ve cam özeti — fiyat yok
  function specSection(n, project, cat, c, totals) {
    try {
      var lang = c.language,
        T = qt(lang),
        isTR = String(lang || 'TR').toUpperCase() === 'TR'
      var sKeys = [],
        gKeys = []
      function add(arr, k) {
        if (k && arr.indexOf(k) < 0) arr.push(k)
      }
      ;(project.positions || []).forEach(function (p) {
        add(sKeys, p.series)
        if (!p.noGlass) add(gKeys, p.glass)
        ;(p.coupledUnits || []).forEach(function (u) {
          add(sKeys, u.series || (u.unitPos && u.unitPos.series))
          if (!p.noGlass) add(gKeys, u.glass || (u.unitPos && u.unitPos.glass))
        })
      })
      ;((totals && totals.lines) || []).forEach(function (l) {
        ;(l.glass || []).forEach(function (x) {
          add(gKeys, x && (x.code || x.glassKey))
        })
      })
      var series = sKeys
        .map(function (k) {
          return cat.series && cat.series[k]
        })
        .filter(Boolean)
      var glasses = gKeys
        .map(function (k) {
          return cat.glasses && cat.glasses[k]
        })
        .filter(Boolean)
      if (!series.length && !glasses.length) return altSection(n, project, c)
      function row(k, v) {
        return v === undefined || v === null || v === ''
          ? null
          : n.jsxs('div', { className: 'ozk-spec-row', children: [n.jsx('span', { children: k }), n.jsx('b', { children: v })] }, k)
      }
      var cards = series.map(function (s) {
        var img = ASSETS['prof_' + s.key]
        return n.jsxs(
          'div',
          {
            className: 'ozk-spec-card',
            children: [
              img ? n.jsx('img', { src: img, alt: s.name, className: 'ozk-spec-img' }) : null,
              n.jsxs('div', {
                className: 'ozk-spec-body',
                children: [
                  n.jsx('div', { className: 'ozk-spec-brand', children: s.brand || '' }),
                  n.jsx('div', { className: 'ozk-spec-name', children: s.name }),
                  row(T.depth, s.thickness ? s.thickness + ' mm' : ''),
                  row(T.ch, s.chambers),
                  row('Uf', s.uf ? s.uf + ' W/m²K' : ''),
                  row(T.gr, s.glassRange),
                  row(T.cls, s.profileClass),
                  isTR ? row(T.seal, s.sealSystem) : null,
                  row(T.hw, hwBrandSeries(project, cat, s.key, s.hardwareBrand)),
                ],
              }),
            ],
          },
          s.key,
        )
      })
      var gRows = glasses.map(function (g) {
        return n.jsxs(
          'tr',
          {
            children: [
              n.jsx('td', { children: gName(g, lang) }),
              n.jsx('td', { children: g.ug != null ? g.ug : '–' }),
              n.jsx('td', { children: g.thicknessMm ? g.thicknessMm + ' mm' : '–' }),
              n.jsx('td', { children: g.solarFactor ? '%' + g.solarFactor : '–' }),
              n.jsx('td', { children: g.lightTransmittance ? '%' + g.lightTransmittance : '–' }),
              n.jsx('td', { children: g.rwDb ? g.rwDb + ' dB' : '–' }),
            ],
          },
          g.key,
        )
      })
      return n.jsxs('div', {
        className: 'ozk-spec print-avoid-break',
        children: [
          altSection(n, project, c),
          n.jsx('h4', { className: 'ozk-spec-title', children: T.spec }),
          cards.length ? n.jsx('div', { className: 'ozk-spec-grid', children: cards }) : null,
          gRows.length
            ? n.jsxs('table', {
                className: 'ozk-spec-glass',
                children: [
                  n.jsx('thead', {
                    children: n.jsxs('tr', {
                      children: (qdUS() ? (/^EN/.test(String(c.language || 'EN').toUpperCase()) ? [T.glass, 'COG U-factor (Btu/h·ft²·°F)', T.thick, 'SHGC', 'VT', T.rw] : [T.glass, 'Ug (Btu/h·ft²·°F)', T.thick, T.g, T.lt, T.rw]) : [T.glass, 'Ug (W/m²K)', T.thick, T.g, T.lt, T.rw]).map(function (x) {
                        return n.jsx('th', { children: x }, x)
                      }),
                    }),
                  }),
                  n.jsx('tbody', { children: gRows }),
                ],
              })
            : null,
        ],
      })
    } catch (err) {
      return null
    }
  }


  /* ============================================= VERİLEN TEKLİFLER KAYDI (6.2) */
  // Furkan'ın arşivinden ayrı: teklif verildiği andaki birim fiyatlar + toplamlar + proje kopyası
  var IKEY = 'ozk.issuedQuotes'
  function issuedList() {
    try {
      var a = JSON.parse(localStorage.getItem(IKEY) || '[]')
      return Array.isArray(a) ? a : []
    } catch (e) {
      return []
    }
  }
  function issuedSave(a) {
    try {
      localStorage.setItem(IKEY, JSON.stringify(a))
      return true
    } catch (e) {
      toast('Kayıt alanı doldu: eski teklifleri JSON olarak indirip silin')
      return false
    }
  }
  function nm(o) {
    return (o && (o.name || o.shortName)) || ''
  }
  function issueQuote(ctx) {
    var pr = ctx.project,
      tot = ctx.totals
    var lines = (tot && tot.lines) || []
    if (!lines.length) return toast('Teklifte poz yok')
    var noPrice = lines.filter(function (l) {
      return !(l.priceUnit > 0)
    })
    if (noPrice.length) {
      return toast(
        'Birim fiyatı olmayan poz var: ' +
          noPrice
            .map(function (l) {
              return (l.pos && (l.pozCode || l.pos.pozCode || l.pos.title)) || '?'
            })
            .join(', ') +
          ' — teklif kayda alınmadı',
      )
    }
    // v13.95: önce müşteri kartı netleşsin (ad ERP'deki kartla birebir değilse benzer kartlar sorulur)
    matchCard(pr, true).then(function (m) {
      if (!m.ask) return issueGo(ctx)
      cardPick(pr, m.ask, true).then(function (id) {
        if (id) issueGo(ctx)
      })
    })
  }
  function issueGo(ctx) {
    var pr = ctx.project
    try {
      var cur = APP && APP.getProject()
      if (cur && cur.id === pr.id) ctx = Object.assign({}, ctx, { project: (pr = cur) }) // seçilen kart (customer.erpId) kopyaya da geçsin
    } catch (e) {}
    // v13.94: bu projeye daha önce teklif verildiyse sor — mevcut teklifi revize et ya da yeni revize teklif projesi aç
    var before = issuedList().some(function (q) {
      return q.project && q.project.id === pr.id
    })
    if (before) return reviseAsk(ctx)
    if (!ERP.on) return doIssue(ctx)
    erpCall('pcd:info', { localId: pr.id }, 6000)
      .then(function (r) {
        if (r && (r.quoted || r.status === 'quoted' || r.status === 'sold')) reviseAsk(ctx)
        else doIssue(ctx)
      })
      .catch(function () {
        doIssue(ctx)
      })
  }
  /* v13.95 müşteri kartı (kullanıcı 06.12: "paul sadece örnekti öyle çok müşteri var ve sürekli başkaları da olabilir"):
     Vinesso'da elle yazılan ad ERP'deki kartla birebir değilse ("PAUL" ↔ "PAUL AGIUS", "ÖZTÜRK" ↔ "TURGUT ÖZTÜRK") yeni kart
     açılmadan önce benzer kartlar sorulur; seçilen kart projede customer.erpId (+ seçildiği andaki ad erpName) olarak durur.
     Fiyat / teklif içeriği değişmez — yalnız ERP'deki kayıt yeri. */
  function cnorm(v) {
    return String(v || '').toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^0-9a-z]+/g, ' ').trim()
  }
  function setErpId(prId, id) {
    var cur = null
    try {
      cur = APP && APP.getProject()
    } catch (e) {}
    if (!cur || cur.id !== prId) return Promise.resolve(null)
    var nm0 = (cur.customer && (cur.customer.company || cur.customer.name)) || ''
    if (cur.customer && cur.customer.erpId === id && cur.customer.erpName === nm0) return Promise.resolve(cur)
    editPJ(function (p) {
      return Object.assign({}, p, { customer: Object.assign({}, p.customer || {}, { erpId: id, erpName: nm0 }) })
    })
    var t0 = Date.now()
    return new Promise(function (res) {
      ;(function w() {
        var p = null
        try {
          p = APP.getProject()
        } catch (e) {}
        if ((p && p.customer && p.customer.erpId === id) || Date.now() - t0 > 3000) return res(p)
        setTimeout(w, 60)
      })()
    })
  }
  /* v13.151 kart ↔ proje (kullanıcı 11.12: "hepsi full entegre çalışsın"): ERP müşteri kartındaki bilgiler projenin BOŞ müşteri
     alanlarına yazılır (yetkili, ülke, adres, telefon, e-posta, vergi no, teslimat adresi); elle yazılan hiçbir şey değişmez.
     Fiyata girmez — yalnız teklif / proforma başlığı. */
  function fillCust(prId, card) {
    if (!card) return Promise.resolve(null)
    var cur = null
    try {
      cur = APP && APP.getProject()
    } catch (e) {}
    if (!cur || cur.id !== prId || isRO()) return Promise.resolve(cur)
    // kullanıcı 11.12: "eski tekliflerdeki verilerle oynama yapma" → teklifi verilmiş / satılmış projede hiçbir alan değişmez
    if (cur.status === 'sold' || issuedList().some(function (q) {
      return q.project && q.project.id === prId
    })) return Promise.resolve(cur)
    var cu = cur.customer || {},
      add = {}
    function put(k, v) {
      v = String(v == null ? '' : v).trim()
      if (v && !String(cu[k] || '').trim()) add[k] = v.slice(0, 600)
    }
    if (String(cu.company || '').trim()) put('name', card.contact)
    put('country', card.country)
    put('address', card.address)
    put('phone', card.phone)
    put('email', card.email)
    if (!String(cu.taxNo || '').trim()) put('vat', card.vat)
    put('ship', card.ship)
    var ks = Object.keys(add)
    if (!ks.length) return Promise.resolve(cur)
    editPJ(function (p) {
      return Object.assign({}, p, { customer: Object.assign({}, p.customer || {}, add) })
    })
    var t0 = Date.now()
    return new Promise(function (res) {
      ;(function w() {
        var p = null
        try {
          p = APP.getProject()
        } catch (e) {}
        if ((p && p.customer && p.customer[ks[0]] === add[ks[0]]) || Date.now() - t0 > 3000) return res(p)
        setTimeout(w, 60)
      })()
    })
  }
  function cardSync(prId, id) {
    if (!ERP.on || isDom() || !id) return Promise.resolve(null)
    return erpCall('pcd:custcard', { id: id, localId: prId }, 6000).then(
      function (r) {
        return fillCust(prId, r && r.card)
      },
      function () {
        return null
      },
    )
  }
  // {} = devam (kart kesin ya da hiç benzeri yok → teklif işlenirken yeni kart) · {ask: r} = sor
  // fill: yalnız "Teklif Verildi" akışında (teklif kaydedilmeden önce) kart bilgisi projeye gelir; PDF / link anında proje değişmez
  function matchCard(pr, fill) {
    if (!ERP.on || isDom() || !pr || !pr.id) return Promise.resolve({})
    return erpCall('pcd:custmatch', { localId: pr.id, revOf: pr.revOf || null, customer: pr.customer || {} }, 10000).then(
      function (r) {
        if (!r || r.skip || r.noName) return {}
        if (r.id) return setErpId(pr.id, r.id).then(function () {
          return fill ? fillCust(pr.id, r.detail) : null
        }).then(function () {
          return { id: r.id }
        })
        if (r.similar && r.similar.length) return { ask: r }
        return {}
      },
      function () {
        return {}
      },
    )
  }
  // kart seçtirir; seçilen kartın id'si (yeni açılan dahil) ya da vazgeçilirse null
  function cardPick(pr, r, fill) {
    var cu = pr.customer || {}
    var nm0 = cu.company || cu.name || ''
    return new Promise(function (done) {
      var fin = false
      function end(v) {
        if (fin) return
        fin = true
        aiClose()
        done(v)
      }
      function row(x) {
        return (
          '<button class="ozk-cp-row" data-id="' + esc(String(x.id)) + '"><b>' + esc(x.company || '—') + '</b>' +
          '<span>' + esc([x.country, x.contact, x.sales ? x.sales + ' satış' : ''].filter(Boolean).join(' · ')) + '</span></button>'
        )
      }
      var m = aiModal(
        '<div class="ozk-ai-h"><b>Bu teklif hangi müşteri kartına?</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">Vinesso\'daki ad: <b>' + esc(nm0) + '</b>' + (cu.country ? ' · ' + esc(cu.country) : '') +
          '<br>ERP\'de birebir aynı adlı kart yok, benzerleri var. Aynı müşteriyse kartını seç — teklif o kartta ayrı teklif olarak görünür, yeni kart açılmaz.</p>' +
          '<div class="ozk-cp-list" data-sim>' + r.similar.map(row).join('') + '</div>' +
          '<input class="ozk-cp-q" data-q placeholder="Başka kart ara (ad / ülke)…">' +
          '<div class="ozk-cp-list" data-res></div>' +
          '<div class="ozk-ai-f" style="flex-wrap:wrap;gap:8px"><span></span>' +
          '<button class="ozk-ai-go ghost" data-no>Vazgeç</button>' +
          '<button class="ozk-ai-go" data-newc>➕ Yeni müşteri kartı aç: ' + esc(nm0) + '</button></div>',
      )
      var box = m.querySelector('.ozk-ai-box')
      function pick(id) {
        box.style.opacity = '.6'
        setErpId(pr.id, id)
          .then(function () {
            return fill ? cardSync(pr.id, id) : null
          })
          .then(function () {
            end(id)
          })
      }
      m.addEventListener('click', function (e) {
        if (e.target === m) end(null)
        var b = e.target.closest && e.target.closest('[data-id]')
        if (b) pick(b.getAttribute('data-id'))
      })
      m.querySelector('[data-x]').onclick = function () {
        end(null)
      }
      m.querySelector('[data-no]').onclick = function () {
        end(null)
      }
      var nb = m.querySelector('[data-newc]')
      nb.onclick = function () {
        nb.disabled = true
        nb.textContent = 'Kart açılıyor…'
        erpCall('pcd:custnew', { customer: cu }, 15000).then(
          function (x) {
            if (x && x.id) pick(x.id)
          },
          function (e) {
            nb.disabled = false
            nb.textContent = '➕ Yeni müşteri kartı aç: ' + nm0
            toast('Kart açılamadı: ' + e.message)
          },
        )
      }
      var q = m.querySelector('[data-q]'),
        res = m.querySelector('[data-res]'),
        all = r.all || []
      q.oninput = function () {
        var t = cnorm(q.value)
        if (t.length < 2) return (res.innerHTML = '')
        var hit = all.filter(function (x) {
          return cnorm(x.company + ' ' + x.country).indexOf(t) >= 0
        })
        res.innerHTML = hit.length ? hit.slice(0, 8).map(row).join('') : '<p class="ozk-ai-p" style="opacity:.7">Bulunamadı</p>'
      }
    })
  }
  function reviseAsk(ctx) {
    var pr = ctx.project
    var nm0 = (pr.quoteNo ? '#' + pr.quoteNo + ' — ' : '') + (pr.projectName || 'proje')
    var m = aiModal(
      '<div class="ozk-ai-h"><b>Bu projeye daha önce teklif verildi</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p"><b>' + esc(nm0) + '</b></p>' +
        '<p class="ozk-ai-p"><b>↻ Teklifi revize et:</b> mevcut teklif kaydı güncellenir (aynı teklif, yeni Rev.).<br>' +
        '<b>⧉ Yeni revize teklif:</b> “' + esc((baseName(pr.projectName) || 'Proje') + ' — Revize …') + '” adıyla yeni teklif projesi açılır; eski teklif olduğu gibi kalır, ikisi de aynı müşteri kartında ayrı teklif olarak görünür.</p>' +
        // v13.152 (kullanıcı 12.12: "teklifte yaptığım revizeler müşterinin linkinde de güncellensin ama ben istersem")
        '<label class="ozk-ai-chk" data-lnk style="display:none;gap:8px;align-items:flex-start;margin:6px 0 2px">' +
        '<input type="checkbox" data-lnkc style="width:auto;margin-top:3px"> <span><b>🔗 Müşterinin online linkini de güncelle</b>' +
        '<br><small data-lnki style="opacity:.75">Müşteri aynı adresten revize teklifi görür (eski hâl arşivde kalır).</small></span></label>' +
        '<div class="ozk-ai-f" style="flex-wrap:wrap;gap:8px"><span></span>' +
        '<button class="ozk-ai-go ghost" data-upd>↻ Teklifi revize et</button>' +
        '<button class="ozk-ai-go" data-new>⧉ Yeni revize teklif</button></div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    if (ERP.on && !isDom())
      erpCall('pcd:links', { localId: pr.id }, 8000)
        .then(function (r) {
          var lb = m.querySelector('[data-lnk]')
          if (!lb || !r || !(r.n > 0)) return
          lb.style.display = 'flex'
          lb.setAttribute('data-on', '1')
          var inf = m.querySelector('[data-lnki]')
          if (inf && r.views) inf.textContent = 'Müşteri linke ' + r.views + ' kez girdi. Tiklersen aynı adresten revize teklifi görür (eski hâl arşivde kalır).'
        })
        .catch(function () {})
    m.querySelector('[data-upd]').onclick = function () {
      var c = m.querySelector('[data-lnkc]'),
        lb = m.querySelector('[data-lnk]'),
        upLink = !!(c && c.checked && lb && lb.getAttribute('data-on'))
      aiClose()
      doIssue(ctx)
      if (upLink)
        setTimeout(function () {
          if (!quoteVisible()) return toast('⚠ Link güncellenmedi — Müşteri Teklifi sekmesini açıp "🔗 Online teklif linki" ile güncelle')
          var cur = ctx.project
          try {
            cur = APP.getProject() || cur
          } catch (e) {}
          shareOnline(Object.assign({}, ctx, { project: cur }), { replace: 'auto' })
        }, 900)
    }
    var b = m.querySelector('[data-new]')
    b.onclick = function () {
      b.disabled = true
      b.textContent = 'Açılıyor…'
      freshCopy(pr, 'rev')
        .then(function (np) {
          return openFresh(np).then(function (ok) {
            aiClose()
            if (!ok) return toast('Yeni revize teklif açılamadı — tekrar deneyin')
            // pozlar / fiyatlar aynı: toplamlar aynen geçerli; kayıt yeni projeye yazılır
            doIssue(Object.assign({}, ctx, { project: np }))
          })
        })
        .catch(function (e) {
          b.disabled = false
          toast('Açılamadı: ' + e.message)
        })
    }
  }
  function doIssue(ctx) {
    var pr = ctx.project,
      cat = ctx.catalog,
      tot = ctx.totals,
      c = pr.commercial || {}
    var lines = (tot && tot.lines) || []
    var list = issuedList()
    var rev = list.filter(function (q) {
      return q.quoteNo === pr.quoteNo
    }).length
    if (pr.revOf) rev = Math.max(rev, Number(pr.revision) || 0) // yeni revize teklif projesi: Rev. no projeden
    var rate = (cat.exchangeRates && cat.exchangeRates[c.currency]) || 1
    var rec = {
      id: 'iq_' + Date.now().toString(36),
      issuedAt: new Date().toISOString(),
      quoteNo: pr.quoteNo || '',
      rev: rev,
      projectName: pr.projectName || '',
      customer: JSON.parse(JSON.stringify(pr.customer || {})),
      drawnBy: fixDrawn(pr.drawnBy),
      issuedBy: userName(),
      currency: c.currency || 'EUR',
      rate: rate,
      language: c.language || 'TR',
      incoterm: [c.incoterm, c.incotermPlace].filter(Boolean).join(' — '),
      includes: {
        packaging: !!c.includePackaging,
        pallet: !!c.includePallet,
        freight: !!c.includeFreight,
        installation: !!c.includeInstallation,
      },
      totals: {
        products: tot.products,
        packaging: tot.packaging,
        pallet: tot.pallet,
        freight: tot.freight,
        installation: tot.installation || 0,
        domExtra: tot.domExtra || 0,
        subtotal: tot.subtotal,
        discount: tot.discount,
        net: tot.net,
        vat: tot.vat,
        grand: tot.grand,
        totalArea: tot.totalArea,
        totalUnits: tot.totalUnits,
        totalWeightKg: tot.totalWeightKg,
      },
      grandText: ctx.fmt ? ctx.fmt(tot.grand) : '',
      lines: lines.map(function (l, i) {
        var p = l.pos || {}
        return {
          poz: p.pozCode || 'POZ ' + (i + 1),
          title: p.title || '',
          qty: Math.max(1, Math.round(p.qty) || 1),
          w: p.totalW || (l.geo && l.geo.W_total) || '',
          h: p.totalH || (l.geo && l.geo.H_total) || '',
          series: nm(cat.series && cat.series[p.series]),
          glass: p.noGlass ? ngTxt(c.language) : nm(cat.glasses && cat.glasses[p.glass]),
          color: nm(cat.colors && cat.colors[p.color]),
          unit: l.priceUnit,
          unitText: ctx.fmt ? ctx.fmt(l.priceUnit) : '',
          line: l.priceLine,
          lineText: ctx.fmt ? ctx.fmt(l.priceLine) : '',
        }
      }),
      project: JSON.parse(JSON.stringify(pr)),
    }
    list.unshift(rec)
    try {
      saveNow('quoted')
    } catch (e) {}
    if (issuedSave(list)) {
      toast('#' + rec.quoteNo + (rev ? ' (Rev.' + rev + ')' : '') + ' verilen teklifler kaydına alındı · ' + rec.grandText)
      try {
        window.dispatchEvent(new Event('ozk-issued'))
      } catch (e) {}
      arAfterIssue()
    }
  }
  function downloadJSON(name, data) {
    var a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = name
    document.body.appendChild(a)
    a.click()
    setTimeout(function () {
      URL.revokeObjectURL(a.href)
      a.remove()
    }, 500)
  }
  function issueButton(n, ctx) {
    return n.jsx('button', {
      type: 'button',
      onClick: function () {
        issueQuote(ctx)
      },
      className: 'mt-1 w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500',
      children: '✔ Teklif Verildi — Kayda Al (birim fiyatlarla)',
    })
  }
  // Projeler sekmesi: Verilen Teklifler paneli (React bileşeni; React örneği props.R ile gelir)
  function IssuedPanel(props) {
    var n = props.n,
      R = props.R
    var st = R.useState(0),
      bump = st[1]
    var op = R.useState(null),
      open = op[0],
      setOpen = op[1]
    var qs = R.useState(''),
      q = qs[0],
      setQ = qs[1]
    R.useEffect(function () {
      function f() {
        bump(function (x) {
          return x + 1
        })
      }
      window.addEventListener('ozk-issued', f)
      return function () {
        window.removeEventListener('ozk-issued', f)
      }
    }, [])
    var all = issuedList()
    var ql = q.toLocaleLowerCase('tr')
    var list = all.filter(function (x) {
      if (!ql) return true
      return [x.quoteNo, x.projectName, x.customer && x.customer.company, x.customer && x.customer.name, x.customer && x.customer.country, x.issuedBy]
        .join(' ')
        .toLocaleLowerCase('tr')
        .indexOf(ql) >= 0
    })
    function del(id) {
      if (!confirm('Bu verilen teklif kaydı silinsin mi?')) return
      issuedSave(
        issuedList().filter(function (x) {
          return x.id !== id
        }),
      )
      bump(function (x) {
        return x + 1
      })
    }
    var rows = list.map(function (x) {
      var d = new Date(x.issuedAt)
      var isOpen = open === x.id
      return n.jsxs(
        'div',
        {
          className: 'rounded-xl border border-ink-800 bg-ink-950 p-3',
          children: [
            n.jsxs('div', {
              className: 'flex items-center justify-between gap-2',
              children: [
                n.jsxs('div', {
                  className: 'min-w-0',
                  children: [
                    n.jsx('div', {
                      className: 'truncate font-bold text-white',
                      children: '#' + x.quoteNo + (x.rev ? ' · Rev.' + x.rev : '') + ' — ' + (x.projectName || ''),
                    }),
                    n.jsx('div', {
                      className: 'truncate text-[10px] text-ink-400',
                      children: [
                        (x.customer && (x.customer.company || x.customer.name)) || '',
                        x.customer && x.customer.country,
                        d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
                        'Veren: ' + (x.issuedBy || x.drawnBy || ''),
                        x.lines.length + ' poz',
                        x.incoterm,
                      ]
                        .filter(Boolean)
                        .join(' · '),
                    }),
                  ],
                }),
                n.jsxs('div', {
                  className: 'flex shrink-0 items-center gap-1.5',
                  children: [
                    n.jsx('span', { className: 'font-mono text-[12px] font-bold text-gold-400', children: x.grandText }),
                    n.jsx('button', {
                      type: 'button',
                      onClick: function () {
                        setOpen(isOpen ? null : x.id)
                      },
                      className: 'rounded-lg bg-ink-800 px-2.5 py-1 font-semibold text-ink-200 hover:bg-ink-700',
                      children: isOpen ? 'Kapat' : 'Detay',
                    }),
                    n.jsx('button', {
                      type: 'button',
                      onClick: function () {
                        if (!confirm('#' + x.quoteNo + ' teklifindeki proje açılsın mı? (Açık çalışma dosyası bununla değişir)')) return
                        props.load(JSON.parse(JSON.stringify(x.project)))
                        goDraw()
                        props.notify && props.notify('#' + x.quoteNo + ' verilen tekliften açıldı', 'ok')
                      },
                      className: 'rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-500',
                      children: 'Aç',
                    }),
                    n.jsx('button', {
                      type: 'button',
                      onClick: function () {
                        del(x.id)
                      },
                      className: 'rounded-lg bg-ink-800 px-2 py-1 text-red-300 hover:bg-red-900/40',
                      children: '✕',
                    }),
                  ],
                }),
              ],
            }),
            isOpen &&
              n.jsxs('table', {
                className: 'mt-2 w-full text-[10.5px]',
                children: [
                  n.jsx('thead', {
                    children: n.jsx('tr', {
                      className: 'text-left text-ink-400',
                      children: ['Poz', 'Açıklama', 'Ölçü', 'Adet', 'Seri / Cam / Renk', 'Birim Fiyat', 'Tutar'].map(function (h) {
                        return n.jsx('th', { className: 'py-1 pe-2 font-semibold', children: h }, h)
                      }),
                    }),
                  }),
                  n.jsx('tbody', {
                    children: x.lines.map(function (l, i) {
                      return n.jsx(
                        'tr',
                        {
                          className: 'border-t border-ink-800 text-ink-200',
                          children: [
                            l.poz,
                            l.title,
                            l.w + ' × ' + l.h,
                            l.qty,
                            [l.series, l.glass, l.color].filter(Boolean).join(' · '),
                            l.unitText,
                            l.lineText,
                          ].map(function (v, j) {
                            return n.jsx('td', { className: 'py-1 pe-2' + (j >= 5 ? ' whitespace-nowrap font-mono text-gold-400' : j === 2 || j === 0 ? ' whitespace-nowrap' : ''), children: v }, j)
                          }),
                        },
                        i,
                      )
                    }),
                  }),
                ],
              }),
          ],
        },
        x.id,
      )
    })
    return n.jsxs('div', {
      className: 'rounded-2xl border border-emerald-500/30 bg-ink-900/60 p-4 space-y-3',
      children: [
        n.jsxs('div', {
          className: 'flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 pb-2',
          children: [
            n.jsx('span', { className: 'font-bold text-emerald-300', children: '✔ Verilen Teklifler (' + all.length + ')' }),
            n.jsxs('div', {
              className: 'flex items-center gap-1.5',
              children: [
                n.jsx('input', {
                  value: q,
                  onChange: function (ev) {
                    setQ(ev.target.value)
                  },
                  placeholder: 'Ara: müşteri, ülke, teklif no…',
                  className: 'h-7 w-48 rounded border border-ink-700 bg-ink-950 px-2 text-[11px] text-white',
                }),
                n.jsx('button', {
                  type: 'button',
                  onClick: function () {
                    downloadJSON('verilen-teklifler-' + new Date().toISOString().slice(0, 10) + '.json', issuedList())
                  },
                  className: 'rounded-lg border border-ink-700 bg-ink-900 px-3 py-1 font-semibold text-ink-200 hover:bg-ink-800',
                  children: '⬇ JSON',
                }),
              ],
            }),
          ],
        }),
        rows.length
          ? n.jsx('div', { className: 'space-y-2', children: rows })
          : n.jsx('div', {
              className: 'py-3 text-center italic text-ink-500',
              children: 'Henüz kayıt yok. Müşteri Teklifi sekmesinde “✔ Teklif Verildi — Kayda Al” düğmesiyle eklenir; teklif anındaki birim fiyatlar ve toplamlar saklanır.',
            }),
      ],
    })
  }
  function issuedPanel(n, R, props) {
    try {
      if (ERP.on) {
        return n.jsxs(n.Fragment, { children: [erpPanel(n, R), n.jsx(IssuedPanel, Object.assign({ n: n, R: R }, props))] })
      }
      PJ.load = props.load
      PJ.save = props.save
      PJ.project = props.project
      PJ.catalog = props.catalog
      PJ.t = Date.now()
      return n.jsx(IssuedPanel, Object.assign({ n: n, R: R }, props))
    } catch (e) {
      return null
    }
  }


  /* ============================================= FAVORİLER (6.2) */
  // ozk.fav.<tür> = [anahtar, ...]  — favoriler listelerin en üstüne çıkar
  function favList(kind) {
    try {
      var a = JSON.parse(localStorage.getItem('ozk.fav.' + kind) || '[]')
      return Array.isArray(a) ? a : []
    } catch (e) {
      return []
    }
  }
  function isFav(kind, key) {
    return favList(kind).indexOf(key) >= 0
  }
  function toggleFav(kind, key) {
    if (!key) return
    var a = favList(kind),
      i = a.indexOf(key)
    if (i >= 0) a.splice(i, 1)
    else a.unshift(key)
    setPref('ozk.fav.' + kind, JSON.stringify(a))
    try {
      window.dispatchEvent(new Event('ozk-fav'))
    } catch (e) {}
  }
  function useFav(R) {
    var st = R.useState(0)
    R.useEffect(function () {
      function f() {
        st[1](function (x) {
          return x + 1
        })
      }
      window.addEventListener('ozk-fav', f)
      return function () {
        window.removeEventListener('ozk-fav', f)
      }
    }, [])
    return st[0]
  }
  // Renk grupları: favoriler ve kendi eklediğimiz renkler "Çok Kullanılan" grubunun başına
  function favColors(g) {
    try {
      var fav = favList('colors')
      var all = g.popular.concat(g.standard, g.other)
      var byKey = {}
      all.forEach(function (c) {
        byKey[c.key] = c
      })
      var top = fav
        .map(function (k) {
          return byKey[k]
        })
        .filter(Boolean)
      all.forEach(function (c) {
        if (c.custom && top.indexOf(c) < 0) top.push(c)
      })
      function rest(arr) {
        return arr.filter(function (c) {
          return top.indexOf(c) < 0
        })
      }
      return { popular: top.concat(rest(g.popular)), standard: rest(g.standard), other: rest(g.other) }
    } catch (e) {
      return g
    }
  }
  // Hızlı renk düğmelerindeki minik yıldız
  function starMini(n, kind, key) {
    var on = isFav(kind, key)
    return n.jsx('span', {
      role: 'button',
      title: on ? 'Favorilerden çıkar' : 'Favorilere ekle (en üste taşır)',
      className: 'ozk-star-mini' + (on ? ' on' : ''),
      onClick: function (ev) {
        ev.stopPropagation()
        ev.preventDefault()
        toggleFav(kind, key)
      },
      children: on ? '★' : '☆',
    })
  }
  // Seçim kutusu + ★ düğmesi + en üstte "★ Favorilerim" grubu
  function collectOpts(el, out, depth) {
    if (!el || depth > 6) return
    if (Array.isArray(el)) {
      el.forEach(function (x) {
        collectOpts(x, out, depth + 1)
      })
      return
    }
    if (typeof el !== 'object') return
    if (el.type === 'option') {
      if (el.props && el.props.value != null) out.push({ v: String(el.props.value), c: el.props.children })
      return
    }
    if (typeof el.type === 'function') {
      try {
        collectOpts(el.type(el.props), out, depth + 1)
      } catch (e) {}
      return
    }
    if (el.props && el.props.children) collectOpts(el.props.children, out, depth + 1)
  }
  function FavSelect(p) {
    var n = p.n
    useFav(p.R)
    var props = p.props,
      kind = p.kind
    var opts = []
    collectOpts(props.children, opts, 0)
    var fav = favList(kind)
    var favOpts = fav
      .map(function (k) {
        for (var i = 0; i < opts.length; i++) if (opts[i].v === k) return opts[i]
        return null
      })
      .filter(Boolean)
    var ch = props.children
    var children = favOpts.length
      ? [
          n.jsx(
            'optgroup',
            {
              label: '★ Favorilerim',
              children: favOpts.map(function (o) {
                return n.jsx('option', { value: o.v, children: o.c }, 'fav-' + o.v)
              }),
            },
            'ozk-fav',
          ),
        ].concat(Array.isArray(ch) ? ch : [ch])
      : Array.isArray(ch)
        ? ch
        : [ch]
    var sel = n.jsxs(p.type, Object.assign({}, props, { children: children }))
    var cur = String(props.value == null ? '' : props.value)
    var on = fav.indexOf(cur) >= 0
    var canStar = opts.some(function (o) {
      return o.v === cur
    })
    return n.jsxs('div', {
      className: 'ozk-favwrap',
      children: [
        sel,
        n.jsx('button', {
          type: 'button',
          disabled: !canStar,
          title: on ? 'Seçili olanı favorilerden çıkar' : 'Seçili olanı favorilere ekle (listenin en üstüne çıkar)',
          className: 'ozk-star' + (on ? ' on' : ''),
          onClick: function () {
            toggleFav(kind, cur)
          },
          children: on ? '★' : '☆',
        }),
      ],
    })
  }
  function ws(R, n, kind, type, props, key) {
    try {
      return n.jsx(FavSelect, { R: R, n: n, kind: kind, type: type, props: props }, key)
    } catch (e) {
      return n.jsx(type, props, key)
    }
  }


  /* ============================================= MÜŞTERİ 3D TEKLİF DOSYASI (6.2) */
  // Fiyat, maliyet, katalog YOK: yalnızca ölçü, sistem, cam/renk adları, çizim ve 3D sahne
  function sleep(ms) {
    return new Promise(function (r) {
      setTimeout(r, ms)
    })
  }
  function clickNav(re) {
    var b = Array.prototype.slice.call(document.querySelectorAll('header button')).filter(function (x) {
      return re.test((x.innerText || '').replace(/\s+/g, ' ').trim())
    })[0]
    if (b) b.click()
    return !!b
  }
  function busy(msg) {
    var d = document.getElementById('ozk-busy')
    if (!msg) {
      if (d) d.remove()
      return
    }
    if (!d) {
      d = document.createElement('div')
      d.id = 'ozk-busy'
      document.body.appendChild(d)
    }
    d.textContent = msg
  }
  function posLabel(p, i) {
    return p.pozCode || 'POZ ' + (i + 1)
  }
  // Sineklik 3D nesnesine hareket bilgisi (müşteri 3D dosyası aynı hareketi oynatır)
  function tagFs(o) {
    try {
      if (!o) return
      if (o.hingePivot) o.hingePivot.userData.ozkFs = { t: 'h' }
      else if (o.meshGroup && o.pullBar)
        o.meshGroup.userData.ozkFs = { t: o.type === 'PILELI_DIKEY' ? 'v' : 'x', iw: o.innerW, ih: o.innerH, f: o.fsFace, bar: o.pullBar.uuid }
    } catch (e) {}
  }
  function navBtn(re) {
    return Array.prototype.slice.call(document.querySelectorAll('button')).filter(function (x) {
      return re.test(x.innerText || '')
    })[0]
  }
  async function exportCustomer3D(ctx) {
    var D = await collect3D(ctx)
    if (!D) return
    var missing = D.positions.filter(function (x) {
      return !x.scene
    })
    var html = customerHTML(D)
    var a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    a.download = 'Teklif-' + (D.quoteNo || 'VinessoCAD') + '-3D.html'
    document.body.appendChild(a)
    a.click()
    setTimeout(function () {
      URL.revokeObjectURL(a.href)
      a.remove()
    }, 1500)
    toast(
      'Müşteri 3D teklifi indirildi (fiyatsız) · ' +
        (html.length / 1048576).toFixed(1) +
        ' MB' +
        (missing.length
          ? ' · 3D alınamayan: ' +
            missing
              .map(function (x) {
                return x.label
              })
              .join(', ')
          : ''),
    )
  }
  // v13.152: müşteri 3D verisi (fiyatsız) — indirilen dosya ve online link aynı veriyi kullanır
  async function collect3D(ctx) {
    var pr = ctx.project,
      cat = ctx.catalog,
      st = ctx.settings || {},
      c = pr.commercial || {}
    var lang = String(c.language || 'TR').toUpperCase()
    var positions = pr.positions || []
    if (!positions.length) {
      toast('Teklifte poz yok')
      return null
    }
    // 1) teklif sayfasından çizimler ve profil bölümü (fiyatsız parçalar)
    var sheet = document.querySelector('.print-sheet:not(.print-only)')
    var svgs = [],
      specHTML = '',
      logo = ''
    if (sheet) {
      var list = Array.prototype.slice.call(sheet.children).filter(function (d) {
        return d.classList.contains('space-y-4')
      })[0]
      if (list)
        Array.prototype.slice.call(list.children).forEach(function (card) {
          var sv = card.querySelector('svg')
          svgs.push(sv ? sv.outerHTML : '')
        })
      var sp = sheet.querySelector('.ozk-spec')
      if (sp) specHTML = sp.outerHTML
      var lg = sheet.querySelector('img[alt^="Özkanoğlu"]')
      if (lg) logo = lg.src
    }
    // 2) her pozun 3D sahnesini topla (Çizim Stüdyosu → 3D)
    var scenes = {}
    try {
      busy('Müşteri 3D teklifi hazırlanıyor… 3D sahneler toplanıyor')
      OZKV.forceShutter = true // panjur perdesi tam inik kurulur; müşteri dosyasında kaydırıcıyla iner / kalkar
      clickNav(/^Çizim/)
      await sleep(700)
      var b2 = navBtn(/2D CAD/)
      if (b2) {
        b2.click()
        await sleep(300)
      }
      var b3 = navBtn(/3D 360/)
      if (b3) b3.click()
      await sleep(1200)
      for (var i = 0; i < positions.length; i++) {
        var p = positions[i]
        busy('Müşteri 3D teklifi hazırlanıyor… ' + posLabel(p, i) + ' (' + (i + 1) + '/' + positions.length + ')')
        var cards = document.querySelectorAll('aside div.group.cursor-pointer.rounded-xl')
        var t0 = Date.now()
        if (cards[i]) cards[i].click()
        var ok = false
        for (var k = 0; k < 40; k++) {
          await sleep(100)
          if (LIVE3D.pos && LIVE3D.pos.id === p.id && LIVE3D.group && (LIVE3D.t >= t0 || k > 8)) {
            ok = true
            break
          }
        }
        if (ok) {
          await sleep(350)
          try {
            scenes[p.id] = LIVE3D.group.toJSON()
          } catch (e) {}
        }
      }
    } finally {
      OZKV.forceShutter = false
      clickNav(/^Müşteri/)
      busy(null)
    }
    // 3) veri (fiyatsız)
    function geoOf(i) {
      var l = ctx.totals && ctx.totals.lines && ctx.totals.lines[i]
      return (l && l.geo) || {}
    }
    function nm(o) {
      return (o && (o.name || o.shortName)) || ''
    }
    var D = {
      v: 1,
      lang: lang,
      quoteNo: pr.quoteNo || '',
      date: new Date().toISOString().slice(0, 10),
      project: pr.projectName || '',
      customer: { name: (pr.customer && pr.customer.name) || '', company: (pr.customer && pr.customer.company) || '', country: (pr.customer && pr.customer.country) || '' },
      company: st.company
        ? { name: st.company.name || 'ÖZKANOĞLU', phone: st.company.phone || '', email: st.company.email || '', web: st.company.web || '', address: st.company.address || '' }
        : {},
      contact: drawnByLabel(pr.drawnBy),
      vinesso: !!c.includeVinesso,
      logo: logo,
      vinLogo: (document.querySelector('.ozk-vin-logo') || {}).src || '',
      incoterm: [c.incoterm, c.incotermPlace].filter(Boolean).join(' — '),
      spec: specHTML,
      positions: positions.map(function (p, i) {
        var g = cat.glasses && cat.glasses[p.glass]
        var hasTilt = false,
          has3Shut = false,
          has3Fs = false
        try {
          var sj = JSON.stringify(scenes[p.id] || {})
          hasTilt = /"opening":"tiltturn"/.test(sj)
          has3Shut = /"ozkShut"/.test(sj)
          has3Fs = /"ozkFs"/.test(sj)
        } catch (e) {}
        return {
          id: p.id,
          label: posLabel(p, i),
          title: p.title || '',
          qty: Math.max(1, Math.round(p.qty) || 1),
          w: geoOf(i).W_total || p.width || '',
          h: geoOf(i).H_total || p.height || '',
          series: nm(cat.series && cat.series[p.series]),
          glass: p.noGlass ? ngTxt(lang) : g ? gName(g, lang) : '',
          colorIn: nm(cat.colors && cat.colors[p.color]),
          colorOut: nm(cat.colors && cat.colors[p.colorOutside || p.color]),
          shutter: !!(p.shutter && (p.shutter.enabled || (p.shutter.type && p.shutter.type !== 'NONE'))),
          flyscreen: !!(p.flyscreen && (p.flyscreen.enabled || (p.flyscreen.type && p.flyscreen.type !== 'NONE'))),
          svg: svgs[i] || '',
          scene: scenes[p.id] || null,
          tilt: hasTilt,
          shut3: has3Shut,
          fs3: has3Fs,
        }
      }),
    }
    return D
  }
  function customer3DButton(n, ctx) {
    return n.jsx('button', {
      type: 'button',
      onClick: function () {
        exportCustomer3D(ctx)
      },
      className: 'mt-1 w-full rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500',
      children: '📱 Müşteri 3D Teklifi İndir (fiyatsız)',
    })
  }

  /*<c3d>*/
  // v13.152 müşteri 3D sayfası: dil, stil ve iskelet — indirilen dosya ve online link (/teklif/<anahtar>?g=3d) aynı parçalardan.
  // Bu bölüm (customerApp dahil) derlemede ayrıca release/teklif3d.js olarak yazılır; dış değişken kullanmaz.
  function c3dL(lang) {
    var K = ['title', 'quote', 'date', 'customer', 'open', 'tilt', 'inside', 'outside', 'spin', 'size', 'qty', 'series', 'glass', 'cin', 'cout', 'shutter', 'fly', 'yes', 'contact', 'hint', 'drawing', 'noscene', 'shutDrop', 'flyOpen', 'all', 'allOff', 'positions']
    var X = {
      TR: ['Teklif', 'Teklif No', 'Tarih', 'Müşteri', 'Kanatlar', 'Vasistas', 'İçeriden', 'Dışarıdan', '360°', 'Ölçü', 'Adet', 'Profil sistemi', 'Cam', 'İç renk', 'Dış renk', 'Panjur', 'Sineklik', 'Var', 'Teklifi hazırlayan', 'Döndürmek için sürükleyin · Yakınlaştırmak için iki parmak / tekerlek', 'Teknik çizim (içeriden bakış)', '3D görünüm bu poz için hazır değil', 'Panjur', 'Sineklik', 'Hepsini aç', 'Hepsini kapat', 'Pozlar'],
      EN: ['Offer', 'Offer No', 'Date', 'Customer', 'Sashes', 'Tilt', 'Inside', 'Outside', '360°', 'Size', 'Qty', 'Profile system', 'Glazing', 'Inside colour', 'Outside colour', 'Roller shutter', 'Insect screen', 'Yes', 'Prepared by', 'Drag to rotate · Pinch / wheel to zoom', 'Technical drawing (inside view)', '3D view not available for this item', 'Roller shutter', 'Insect screen', 'Open all', 'Close all', 'Items'],
      DE: ['Angebot', 'Angebot Nr.', 'Datum', 'Kunde', 'Flügel', 'Kippen', 'Innen', 'Außen', '360°', 'Maß', 'Menge', 'Profilsystem', 'Verglasung', 'Farbe innen', 'Farbe außen', 'Rollladen', 'Insektenschutz', 'Ja', 'Ihr Ansprechpartner', 'Zum Drehen ziehen · Zoomen mit zwei Fingern / Mausrad', 'Technische Zeichnung (Innenansicht)', '3D-Ansicht für diese Position nicht verfügbar', 'Rollladen', 'Insektenschutz', 'Alle öffnen', 'Alle schließen', 'Positionen'],
      FR: ['Devis', 'Devis n°', 'Date', 'Client', 'Ouvrants', 'Oscillo', 'Intérieur', 'Extérieur', '360°', 'Dimensions', 'Qté', 'Système de profilés', 'Vitrage', 'Couleur intérieure', 'Couleur extérieure', 'Volet roulant', 'Moustiquaire', 'Oui', 'Votre contact', 'Faites glisser pour tourner · Pincez / molette pour zoomer', 'Plan technique (vue intérieure)', 'Vue 3D non disponible pour cet élément', 'Volet roulant', 'Moustiquaire', 'Tout ouvrir', 'Tout fermer', 'Éléments'],
      NL: ['Offerte', 'Offerte nr.', 'Datum', 'Klant', 'Vleugels', 'Kiepstand', 'Binnen', 'Buiten', '360°', 'Maat', 'Aantal', 'Profielsysteem', 'Beglazing', 'Kleur binnen', 'Kleur buiten', 'Rolluik', 'Horscherm', 'Ja', 'Uw contactpersoon', 'Sleep om te draaien · Knijp / scrollwiel om te zoomen', 'Technische tekening (binnenaanzicht)', '3D-weergave niet beschikbaar voor dit element', 'Rolluik', 'Horscherm', 'Alles openen', 'Alles sluiten', 'Elementen'],
      IT: ['Offerta', 'Offerta n.', 'Data', 'Cliente', 'Ante', 'Ribalta', 'Interno', 'Esterno', '360°', 'Misure', 'Q.tà', 'Sistema di profili', 'Vetro', 'Colore interno', 'Colore esterno', 'Tapparella', 'Zanzariera', 'Sì', 'Il suo referente', 'Trascina per ruotare · Pizzica / rotella per lo zoom', 'Disegno tecnico (vista interna)', 'Vista 3D non disponibile per questo elemento', 'Tapparella', 'Zanzariera', 'Apri tutto', 'Chiudi tutto', 'Elementi'],
      RU: ['Предложение', 'Предложение №', 'Дата', 'Заказчик', 'Створки', 'Откидное', 'Изнутри', 'Снаружи', '360°', 'Размер', 'Кол-во', 'Профильная система', 'Стеклопакет', 'Цвет внутри', 'Цвет снаружи', 'Рольставни', 'Москитная сетка', 'Да', 'Ваш менеджер', 'Перетащите для вращения · Два пальца / колесо — масштаб', 'Технический чертёж (вид изнутри)', '3D-вид для этой позиции недоступен', 'Рольставни', 'Москитная сетка', 'Открыть всё', 'Закрыть всё', 'Позиции'],
      AR: ['عرض سعر', 'رقم العرض', 'التاريخ', 'العميل', 'الدرف', 'قلاب', 'من الداخل', 'من الخارج', '360°', 'المقاس', 'الكمية', 'نظام البروفيل', 'الزجاج', 'اللون الداخلي', 'اللون الخارجي', 'شتر', 'شبك حشرات', 'نعم', 'مسؤول العرض', 'اسحب للتدوير · إصبعان / العجلة للتكبير', 'رسم فني (منظر داخلي)', 'العرض ثلاثي الأبعاد غير متاح لهذا البند', 'شتر', 'شبك حشرات', 'فتح الكل', 'إغلاق الكل', 'البنود'],
      ES: ['Oferta', 'Oferta n.º', 'Fecha', 'Cliente', 'Hojas', 'Abatible', 'Interior', 'Exterior', '360°', 'Medidas', 'Cant.', 'Sistema de perfiles', 'Acristalamiento', 'Color interior', 'Color exterior', 'Persiana', 'Mosquitera', 'Sí', 'Su contacto', 'Arrastre para girar · Pellizque / rueda para ampliar', 'Plano técnico (vista interior)', 'Vista 3D no disponible para este elemento', 'Persiana', 'Mosquitera', 'Abrir todo', 'Cerrar todo', 'Elementos'],
      PT: ['Proposta', 'Proposta n.º', 'Data', 'Cliente', 'Folhas', 'Basculante', 'Interior', 'Exterior', '360°', 'Medidas', 'Qtd.', 'Sistema de perfis', 'Vidro', 'Cor interior', 'Cor exterior', 'Estore', 'Rede mosquiteira', 'Sim', 'O seu contacto', 'Arraste para rodar · Belisque / roda para ampliar', 'Desenho técnico (vista interior)', 'Vista 3D não disponível para este elemento', 'Estore', 'Rede mosquiteira', 'Abrir tudo', 'Fechar tudo', 'Elementos'],
    }
    var a = X[String(lang || '').toUpperCase()] || X.EN,
      L = {}
    for (var i = 0; i < K.length; i++) L[K[i]] = a[i]
    return L
  }
  function c3dCSS() {
    return (
      ':root{--ink:#0f172a;--mut:#64748b;--line:#e5e7eb;--navy:#0b2a55;--gold:#b08d3c;--bg:#f3efe8;--card:#ffffffee}' +
      '*{box-sizing:border-box}html,body{margin:0}body{min-height:100vh;background:radial-gradient(70vmax 50vmax at -10% -10%,#f7e3c6,transparent 65%),radial-gradient(60vmax 50vmax at 110% 110%,#d9e6f5,transparent 65%),var(--bg);color:var(--ink);font:14px/1.45 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-font-smoothing:antialiased}' +
      '.wrap{max-width:1240px;margin:0 auto;padding:16px}' +
      'header{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;padding:14px 20px;border-radius:22px;background:rgba(255,255,255,.66);backdrop-filter:blur(20px) saturate(1.3);box-shadow:0 10px 40px rgba(15,23,42,.08);border:1px solid rgba(255,255,255,.85)}' +
      '.brand img{height:52px;width:auto;display:block}.vin{display:flex;align-items:baseline;gap:6px}.vin img{height:26px}.vin i{font-size:12px;color:var(--mut)}.vin b,.wm{letter-spacing:.14em;color:#2e3192;font-size:13px}' +
      '.meta{text-align:end;font-size:12.5px;color:var(--mut)}.meta b{color:var(--ink)}.meta h1{margin:0 0 4px;font-size:15px;letter-spacing:.16em;color:var(--navy);text-transform:uppercase}.meta h1 span{color:var(--gold)}' +
      '.rail{display:flex;gap:10px;overflow-x:auto;padding:16px 4px 10px;scroll-snap-type:x mandatory;scrollbar-width:none}.rail::-webkit-scrollbar{display:none}' +
      '.chip{flex:none;scroll-snap-align:center;display:flex;align-items:center;gap:10px;border:1px solid rgba(15,23,42,.08);background:rgba(255,255,255,.72);backdrop-filter:blur(10px);border-radius:16px;padding:7px 14px 7px 7px;cursor:pointer;transition:transform .25s,box-shadow .25s,background .25s,border-color .25s;color:var(--ink)}' +
      '.chip:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(15,23,42,.10)}.chip.on{background:#fff;border-color:var(--gold);box-shadow:0 12px 28px rgba(176,141,60,.22)}' +
      '.chip .th{width:46px;height:46px;border-radius:11px;background:#f8fafc;border:1px solid #eef2f7;display:grid;place-items:center;overflow:hidden}.chip .th svg{width:40px;height:40px}' +
      '.chip .tx{display:flex;flex-direction:column;text-align:start}.chip .tx b{font-size:12.5px;letter-spacing:.06em}.chip .tx small{color:var(--mut);font-size:11.5px}' +
      '.grid{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(0,1fr);gap:16px;margin-top:6px}@media(max-width:900px){.grid{grid-template-columns:1fr}}' +
      '.card{background:var(--card);border-radius:22px;box-shadow:0 14px 44px rgba(15,23,42,.08);border:1px solid rgba(255,255,255,.9);overflow:hidden}' +
      '#view{position:relative;height:min(70vh,640px);min-height:360px;background:radial-gradient(120% 90% at 50% 18%,#ffffff 0%,#eef1f5 55%,#e4e0d8 100%)}#view canvas{display:block;width:100%!important;height:100%!important;touch-action:none}' +
      '.nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:1px solid rgba(15,23,42,.08);background:rgba(255,255,255,.8);backdrop-filter:blur(8px);font-size:20px;cursor:pointer;box-shadow:0 8px 20px rgba(15,23,42,.10);transition:transform .2s,background .2s;color:var(--navy)}.nav:hover{transform:translateY(-50%) scale(1.08);background:#fff}#prev{left:12px}#next{right:12px}' +
      '#count{position:absolute;top:12px;left:50%;transform:translateX(-50%);font:700 11px/1 Inter,system-ui;letter-spacing:.18em;color:var(--navy);background:rgba(255,255,255,.8);padding:7px 12px;border-radius:999px}' +
      '.seg{position:absolute;top:10px;right:10px;display:flex;gap:2px;padding:3px;border-radius:12px;background:rgba(255,255,255,.75);backdrop-filter:blur(8px);box-shadow:0 6px 16px rgba(15,23,42,.08)}.seg button{border:0;background:transparent;border-radius:9px;padding:7px 11px;font-weight:700;font-size:12px;cursor:pointer;color:var(--mut)}.seg button.on{background:var(--navy);color:#fff}' +
      '.hint{position:absolute;left:12px;bottom:10px;font-size:11px;color:var(--mut);background:rgba(255,255,255,.75);padding:5px 9px;border-radius:9px}.nos{position:absolute;inset:0;display:grid;place-items:center;color:var(--mut)}' +
      '.ctrl{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;padding:14px 16px;border-top:1px solid var(--line)}.ctrl label{display:flex;align-items:center;gap:8px;font-weight:700;font-size:12px;color:var(--mut);letter-spacing:.02em}.ctrl input[type=range]{width:120px;accent-color:var(--gold)}' +
      '.allb{margin-inline-start:auto;border:0;background:linear-gradient(135deg,#c9a24c,#9c7a2c);color:#fff;border-radius:12px;padding:9px 16px;font-weight:800;font-size:12.5px;cursor:pointer;box-shadow:0 8px 18px rgba(176,141,60,.35)}' +
      '.det{padding:18px 18px 8px;opacity:0;transform:translateY(8px)}.det.in{opacity:1;transform:none;transition:opacity .5s,transform .5s}.eyebrow{font-size:11px;font-weight:800;letter-spacing:.18em;color:var(--gold);text-transform:uppercase}.det h2{margin:4px 0 2px;font-size:18px;color:var(--navy)}.det .sub{color:var(--mut);font-size:12.5px;margin-bottom:10px}.row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px dotted #dbe2ea}.row span{color:var(--mut)}.row b{text-align:end}' +
      '.drw{padding:6px 18px 18px}.drw h3{margin:8px 0 8px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--navy)}.drw svg{width:100%;height:auto;max-height:360px;background:#fff;border-radius:14px;border:1px solid var(--line)}' +
      '.spec{margin-top:16px;padding:18px}' +
      '.ozk-spec{color:#0f172a}.ozk-spec-title{margin:0 0 10px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#002b5c}.ozk-spec-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.ozk-spec-card{display:flex;gap:10px;border:1px solid #dbe3ef;border-radius:14px;background:linear-gradient(160deg,#fff,#f5f8fc);padding:8px 10px}.ozk-spec-img{width:104px;height:128px;object-fit:contain;mix-blend-mode:multiply}.ozk-spec-body{flex:1;min-width:0;font-size:12px}.ozk-spec-brand{font-size:10px;font-weight:800;letter-spacing:.14em;color:#b08d3c}.ozk-spec-name{font-size:13px;font-weight:800;color:#002b5c;margin-bottom:4px}.ozk-spec-row{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dotted #d5dde8;padding:2px 0}.ozk-spec-row span{color:#64748b}.ozk-spec-glass{width:100%;margin-top:10px;border-collapse:collapse;font-size:12px}.ozk-spec-glass th{background:#002b5c;color:#fff;text-align:start;padding:5px 7px}.ozk-spec-glass td{border-bottom:1px solid #e2e8f0;padding:5px 7px}' +
      '.tbl-wrap{overflow-x:auto}footer{margin:16px 0 8px;padding:14px 20px;border-radius:22px;background:rgba(255,255,255,.66);backdrop-filter:blur(20px);display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between;font-size:12.5px;color:var(--mut)}footer b{color:var(--ink)}' +
      '#intro{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:radial-gradient(80vmax 60vmax at 50% 40%,#ffffff,#efe9df);transition:opacity .8s ease,visibility .8s}#intro.gone{opacity:0;visibility:hidden}#intro-b{animation:pulse 1.2s ease-in-out infinite alternate}#intro-b img{height:64px}@keyframes pulse{from{opacity:.55;transform:scale(.97)}to{opacity:1;transform:scale(1)}}' +
      '@media(max-width:640px){.meta{text-align:start}.nav{width:38px;height:38px}.ctrl input[type=range]{width:96px}.allb{margin-inline-start:0}}' +
      '@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}'
    )
  }
  function c3dBody(L) {
    return (
      '<div id="intro"><div id="intro-b"></div></div>' +
      '<div class="wrap"><header><div class="brand" id="brand"></div><div class="meta" id="meta"></div></header>' +
      '<div class="rail" id="chips" aria-label="' + L.positions + '"></div>' +
      '<div class="grid"><div class="card"><div id="view"><div class="nos" id="nos">' + L.noscene + '</div><div id="count"></div>' +
      '<div class="seg"><button data-v="in" class="on">' + L.inside + '</button><button data-v="out">' + L.outside + '</button><button data-v="spin">' + L.spin + '</button></div>' +
      '<button class="nav" id="prev" aria-label="‹">‹</button><button class="nav" id="next" aria-label="›">›</button><div class="hint">' + L.hint + '</div></div>' +
      '<div class="ctrl"><label>' + L.open + ' <input id="open" type="range" min="0" max="100" value="0"></label><label id="tiltbox">' + L.tilt + ' <input id="tilt" type="range" min="0" max="100" value="0"></label>' +
      '<label id="shutbox">' + L.shutDrop + ' <input id="shut" type="range" min="0" max="100" value="0"></label><label id="fsbox">' + L.flyOpen + ' <input id="fs" type="range" min="0" max="100" value="0"></label>' +
      '<button type="button" id="allbtn" class="allb">' + L.all + '</button></div></div>' +
      '<div class="card" id="detcard"><div class="det" id="det"></div><div class="drw" id="drw"></div></div></div>' +
      '<div class="card spec tbl-wrap" id="spec"></div><footer id="foot"></footer></div>'
    )
  }
  // Müşteri 3D sayfasının uygulaması — bu fonksiyon metin olarak dosyaya gömülür (dış değişken kullanmaz)
  function customerApp(D, L, T) {
    function $(s) {
      return document.querySelector(s)
    }
    function esc(t) {
      return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]
      })
    }
    function cl(v) {
      return v < 0 ? 0 : v > 1 ? 1 : v
    }
    function ez(v) {
      v = cl(v)
      return v * v * (3 - 2 * v)
    }
    function eio(v) {
      v = cl(v)
      return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2
    }
    // --- başlık / alt bilgi
    var br = D.vinesso && D.vinLogo ? '<div class="vin"><img src="' + D.vinLogo + '" alt="VINESSO"><i>by</i><b>ÖZKANOĞLU</b></div>' : D.logo ? '<img src="' + D.logo + '" alt="Özkanoğlu">' : '<b class="wm">ÖZKANOĞLU</b>'
    $('#brand').innerHTML = br
    $('#meta').innerHTML = '<h1>' + esc(L.title) + ' <span>#' + esc(D.quoteNo) + '</span></h1><div>' + esc(L.date) + ': <b>' + esc(D.date) + '</b></div><div>' + esc(L.customer) + ': <b>' + esc(D.customer.company || D.customer.name) + '</b>' + (D.customer.country ? ' · ' + esc(D.customer.country) : '') + '</div>'
    $('#foot').innerHTML = '<div><b>' + esc(L.contact) + ':</b> ' + esc(D.contact) + '</div><div><b>' + esc(D.company.name || 'ÖZKANOĞLU') + '</b> · ' + esc(D.company.phone) + ' · ' + esc(D.company.email) + ' · ' + esc(D.company.web) + '</div><div>' + esc(D.company.address) + '</div>'
    if (D.spec) $('#spec').innerHTML = D.spec
    else $('#spec').style.display = 'none'
    $('#intro-b').innerHTML = br
    // --- sahne
    var view = $('#view'),
      R = new T.WebGLRenderer({ antialias: true, alpha: true })
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    R.toneMapping = T.ACESFilmicToneMapping
    R.toneMappingExposure = 1.12
    R.shadowMap.enabled = true
    R.shadowMap.type = T.PCFSoftShadowMap
    view.insertBefore(R.domElement, view.firstChild)
    var S = new T.Scene()
    var cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 256
    var x = cv.getContext('2d')
    var g = x.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#9cc7ec')
    g.addColorStop(0.45, '#eef4f9')
    g.addColorStop(0.5, '#ffffff')
    g.addColorStop(0.58, '#cfc8ba')
    g.addColorStop(1, '#6f6a62')
    x.fillStyle = g
    x.fillRect(0, 0, 512, 256)
    var env = new T.CanvasTexture(cv)
    env.mapping = T.EquirectangularReflectionMapping
    env.colorSpace = T.SRGBColorSpace
    S.environment = env
    S.add(new T.HemisphereLight(0xffffff, 0xb8b0a2, 0.95))
    var dl = new T.DirectionalLight(0xfff6ea, 1.7)
    dl.position.set(3, 6, 4)
    dl.castShadow = true
    dl.shadow.mapSize.set(2048, 2048)
    dl.shadow.radius = 6
    dl.shadow.bias = -0.0004
    S.add(dl)
    var dl2 = new T.DirectionalLight(0xdfe8ff, 0.6)
    dl2.position.set(-4, 2.5, -3)
    S.add(dl2)
    // zemin: yumuşak gölge + hafif halka (ızgara yerine)
    var ground = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.16 }))
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    S.add(ground)
    var gc = document.createElement('canvas')
    gc.width = gc.height = 256
    var gx = gc.getContext('2d')
    var rg = gx.createRadialGradient(128, 128, 10, 128, 128, 128)
    rg.addColorStop(0, 'rgba(60,55,48,0.20)')
    rg.addColorStop(0.55, 'rgba(60,55,48,0.07)')
    rg.addColorStop(1, 'rgba(60,55,48,0)')
    gx.fillStyle = rg
    gx.fillRect(0, 0, 256, 256)
    var blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(gc), transparent: true, depthWrite: false }))
    blob.rotation.x = -Math.PI / 2
    S.add(blob)
    var C = new T.PerspectiveCamera(34, 1, 0.02, 80)
    var O = new T.OrbitControls(C, R.domElement)
    O.enableDamping = true
    O.dampingFactor = 0.08
    O.minDistance = 0.3
    O.maxDistance = 14
    O.maxPolarAngle = Math.PI * 0.53
    var vm = 'in',
      cur = null,
      old = null,
      piv = [],
      shs = [],
      fss = [],
      ctr = new T.Vector3(),
      rad = 1,
      idx = -1
    var st = { open: [0, 0], tilt: [0, 0], shut: [0, 0], fs: [0, 0] } // [hedef, şu an]
    var fade = null,
      fly = null,
      idleAt = performance.now(),
      spinning = false
    var loader = new T.ObjectLoader()
    function size() {
      var w = view.clientWidth,
        h = view.clientHeight
      R.setSize(w, h, false)
      C.aspect = w / h
      C.updateProjectionMatrix()
    }
    var rzT = 0
    window.addEventListener('resize', function () {
      size()
      clearTimeout(rzT)
      rzT = setTimeout(function () {
        if (cur && vm !== 'spin') flyTo(vm, 500)
      }, 150)
    })
    size()
    // --- hareketler (stüdyodaki ile aynı)
    function apply() {
      var Ov = st.open[1],
        tiltV = st.tilt[1]
      piv.forEach(function (o) {
        var u = o.userData.ozk
        var lev = u.lever ? cur.getObjectByProperty('uuid', u.lever) : null
        var lv = u.levye ? cur.getObjectByProperty('uuid', u.levye) : null
        if (u.opening === 'slide' || u.opening === 'liftslide') {
          if (u.slideDir) o.position.x = u.baseX + u.slideDir * u.slideTravelM * (u.opening === 'liftslide' ? cl((Ov - 0.12) / 0.88) : Ov)
          if (lev && u.opening === 'liftslide') lev.rotation.z = cl(Ov / 0.15) * Math.PI
          return
        }
        if (u.opening === 'tilt') {
          o.rotation.x = (u.openDirection === 'outward' ? -1 : 1) * Ov * Math.PI / 9
          return
        }
        var U = u.openDirection === 'outward' ? 1 : -1
        function turn(q) {
          var a = q * Math.PI * 0.44
          o.rotation.y = u.hinge === 'left' ? U * a : -U * a
        }
        if (u.role === 'hokPassive') {
          if (lv) lv.rotation.x = -ez((Ov - 0.6) / 0.12) * Math.PI * 0.55
          o.rotation.x = 0
          turn(ez((Ov - 0.72) / 0.28))
          return
        }
        var q = u.role === 'hokActive' ? ez((Ov - 0.08) / 0.5) : ez((Ov - 0.08) / 0.92)
        if (u.opening === 'tiltturn' && tiltV > 0.001 && Ov < 0.001) {
          o.rotation.y = 0
          o.rotation.x = (u.openDirection === 'outward' ? -1 : 1) * ez((tiltV - 0.08) / 0.92) * Math.PI / 9
          if (lev && !u.door) lev.rotation.z = Math.PI * ez(tiltV / 0.12)
          return
        }
        o.rotation.x = 0
        turn(q)
        if (lev) {
          if (u.door) lev.rotation.z = -(u.right ? -1 : 1) * 0.6 * Math.sin(Math.PI * cl(Ov / 0.2))
          else lev.rotation.z = (u.right ? -1 : 1) * Math.PI / 2 * ez(Ov / 0.1)
        }
      })
      var sh = st.shut[1],
        fv = st.fs[1]
      shs.forEach(function (gp) {
        var u = gp.userData.ozkShut,
          k = Math.round(u.n * sh)
        gp.visible = k > 0
        gp.children.forEach(function (c) {
          if (c.uuid === u.bar) c.position.y = u.top - k * u.step
          else c.visible = Math.round((u.top - c.position.y) / u.step - 0.5) < k
        })
      })
      fss.forEach(function (gp) {
        var u = gp.userData.ozkFs
        if (u.t === 'h') {
          gp.rotation.y = fv * Math.PI * 0.46
          return
        }
        var I = Math.max(0.07, 1 - 0.92 * fv),
          bar = cur.getObjectByProperty('uuid', u.bar)
        if (u.t === 'v') {
          gp.scale.set(1, I, 1)
          if (bar) bar.position.y = u.f + u.ih * (1 - I)
        } else {
          gp.scale.set(I, 1, 1)
          if (bar) bar.position.x = u.f + u.iw * I
        }
      })
    }
    function setOpacity(grp, f) {
      grp.traverse(function (o) {
        if (!o.material) return
        ;(Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
          if (m.userData.b0 === undefined) {
            m.userData.b0 = m.opacity
            m.userData.t0 = m.transparent
          }
          m.transparent = f < 0.999 || m.userData.t0
          m.opacity = m.userData.b0 * f
        })
      })
    }
    // kamera hedefi
    var dims = new T.Vector3(1, 1, 0.1)
    function framing(m) {
      // pencerenin tamamı kadraja sığsın (dikey ve yatay ayrı hesaplanır), etrafında %30 boşluk
      var tv = Math.tan((C.fov * Math.PI) / 360)
      var d = Math.max(dims.y / 2 / tv, dims.x / 2 / (tv * C.aspect)) * 1.32 + dims.z,
        s = m === 'out' ? -1 : 1
      return { pos: new T.Vector3(ctr.x + d * 0.42, ctr.y + d * 0.14, ctr.z + s * d), tgt: ctr.clone() }
    }
    function flyTo(m, ms) {
      var f = framing(m)
      fly = { t0: performance.now(), ms: ms || 1100, p0: C.position.clone(), q0: O.target.clone(), p1: f.pos, q1: f.tgt }
    }
    function view3(m) {
      vm = m
      document.querySelectorAll('.seg button').forEach(function (b) {
        b.classList.toggle('on', b.dataset.v === m)
      })
      spinning = m === 'spin'
      O.autoRotate = spinning
      O.autoRotateSpeed = 1.6
      if (!spinning) flyTo(m, 900)
    }
    // --- poz kartları
    var rail = $('#chips')
    D.positions.forEach(function (P, i) {
      var b = document.createElement('button')
      b.className = 'chip'
      b.innerHTML = '<span class="th">' + (P.svg || '') + '</span><span class="tx"><b>' + esc(P.label) + '</b><small>' + esc(P.w) + ' × ' + esc(P.h) + '</small></span>'
      b.onclick = function () {
        show(i)
      }
      rail.appendChild(b)
    })
    function rows(P) {
      return [
        [L.series, P.series],
        [L.glass, P.glass],
        [L.cin, P.colorIn],
        [L.cout, P.colorOut],
        [L.shutter, P.shutter ? L.yes : ''],
        [L.fly, P.flyscreen ? L.yes : ''],
      ]
        .filter(function (r) {
          return r[1]
        })
        .map(function (r) {
          return '<div class="row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'
        })
        .join('')
    }
    function show(i) {
      if (i === idx || i < 0 || i >= D.positions.length) return
      var dir = i > idx ? 1 : -1
      idx = i
      var P = D.positions[i]
      document.querySelectorAll('.chip').forEach(function (c, k) {
        c.classList.toggle('on', k === i)
        if (k === i && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
      })
      $('#count').textContent = i + 1 + ' / ' + D.positions.length
      var det = $('#det')
      det.classList.remove('in')
      void det.offsetWidth
      det.innerHTML = '<div class="eyebrow">' + esc(P.label) + ' · ' + esc(L.qty) + ' ' + esc(P.qty) + '</div><h2>' + esc(P.title || P.label) + '</h2><div class="sub">' + esc(P.w) + ' × ' + esc(P.h) + ' mm</div>' + rows(P)
      det.classList.add('in')
      $('#drw').innerHTML = P.svg ? '<h3>' + esc(L.drawing) + '</h3>' + P.svg : ''
      $('#tiltbox').style.display = P.tilt ? '' : 'none'
      $('#shutbox').style.display = P.shut3 ? '' : 'none'
      $('#fsbox').style.display = P.fs3 ? '' : 'none'
      ;['open', 'tilt', 'shut', 'fs'].forEach(function (k) {
        st[k] = [0, 0]
        $('#' + k).value = 0
      })
      allTxt()
      // eski poz solar, yenisi hafif kayarak gelir
      if (old) {
        S.remove(old)
        old = null
      }
      if (cur) {
        old = cur
        fade = { t0: performance.now(), out: old, dir: dir }
      }
      cur = null
      piv = []
      shs = []
      fss = []
      $('#nos').style.display = P.scene ? 'none' : 'grid'
      if (!P.scene) return
      cur = loader.parse(P.scene)
      cur.traverse(function (o) {
        var u = o.userData || {}
        if (u.ozk) piv.push(o)
        if (u.ozkShut) shs.push(o)
        if (u.ozkFs) fss.push(o)
        if (o.isMesh) o.castShadow = true
      })
      S.add(cur)
      apply()
      var bx = new T.Box3().setFromObject(cur)
      bx.getCenter(ctr)
      var sz = bx.getSize(new T.Vector3())
      rad = sz.length() / 2 || 1
      dims.copy(sz)
      ground.position.y = bx.min.y
      blob.position.set(ctr.x, bx.min.y + 0.002, ctr.z)
      blob.scale.set(sz.x * 1.9 + 0.6, Math.max(0.8, sz.z * 6 + 0.8), 1)
      cur.userData.baseX = cur.position.x
      cur.userData.slide = dir * Math.max(0.6, sz.x * 0.6)
      setOpacity(cur, 0)
      cur.position.x = cur.userData.baseX + cur.userData.slide
      cur.userData.in0 = performance.now()
      spinning = false
      O.autoRotate = false
      vm = vm === 'spin' ? 'in' : vm
      document.querySelectorAll('.seg button').forEach(function (b) {
        b.classList.toggle('on', b.dataset.v === vm)
      })
      flyTo(vm, idx === 0 && !old ? 1600 : 1100)
    }
    // --- kontroller
    function anyOn() {
      return st.open[0] > 0 || st.shut[0] > 0 || st.fs[0] > 0 || st.tilt[0] > 0
    }
    function allTxt() {
      $('#allbtn').textContent = anyOn() ? L.allOff : L.all
    }
    ;['open', 'tilt', 'shut', 'fs'].forEach(function (k) {
      $('#' + k).addEventListener('input', function () {
        st[k][0] = this.value / 100
        if (k === 'open' && st.open[0] > 0) {
          st.tilt[0] = 0
          $('#tilt').value = 0
        }
        if (k === 'tilt' && st.tilt[0] > 0) {
          st.open[0] = 0
          $('#open').value = 0
        }
        allTxt()
      })
    })
    $('#allbtn').onclick = function () {
      var on = !anyOn()
      st.open[0] = on ? 1 : 0
      st.tilt[0] = 0
      st.shut[0] = on ? 0.55 : 0
      st.fs[0] = on ? 1 : 0
      ;['open', 'tilt', 'shut', 'fs'].forEach(function (k) {
        $('#' + k).value = st[k][0] * 100
      })
      allTxt()
    }
    document.querySelectorAll('.seg button').forEach(function (b) {
      b.onclick = function () {
        view3(b.dataset.v)
      }
    })
    $('#prev').onclick = function () {
      show(idx - 1)
    }
    $('#next').onclick = function () {
      show(idx + 1)
    }
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return
      if (e.key === 'ArrowRight') show(idx + 1)
      if (e.key === 'ArrowLeft') show(idx - 1)
    })
    // telefonda kaydırarak geçiş (3D alanının altındaki kart şeridinde değil, başlık şeridinde)
    var sx = null
    $('#detcard').addEventListener('touchstart', function (e) {
      sx = e.touches[0].clientX
    }, { passive: true })
    $('#detcard').addEventListener('touchend', function (e) {
      if (sx == null) return
      var dx = e.changedTouches[0].clientX - sx
      sx = null
      if (Math.abs(dx) > 60) show(idx + (dx < 0 ? 1 : -1))
    })
    ;['pointerdown', 'wheel', 'touchstart'].forEach(function (ev) {
      R.domElement.addEventListener(ev, function () {
        idleAt = performance.now()
        fly = null
        if (vm !== 'spin') O.autoRotate = false
      }, { passive: true })
    })
    // --- döngü
    function loop(now) {
      requestAnimationFrame(loop)
      var ch = false
      ;['open', 'tilt', 'shut', 'fs'].forEach(function (k) {
        var s = st[k]
        if (Math.abs(s[0] - s[1]) > 8e-4) {
          s[1] += (s[0] - s[1]) * 0.12
          ch = true
        }
      })
      if (ch && cur) apply()
      if (fade) {
        var f = cl((now - fade.t0) / 420)
        setOpacity(fade.out, 1 - eio(f))
        fade.out.position.x += -fade.dir * 0.012
        if (f >= 1) {
          S.remove(fade.out)
          fade.out.traverse(function (o) {
            if (o.geometry) o.geometry.dispose()
          })
          fade = null
          old = null
        }
      }
      if (cur && cur.userData.in0) {
        var k = cl((now - cur.userData.in0 - 160) / 700)
        var e2 = eio(k)
        setOpacity(cur, e2)
        cur.position.x = cur.userData.baseX + cur.userData.slide * (1 - e2)
        if (k >= 1) cur.userData.in0 = 0
      }
      if (fly) {
        var t = cl((now - fly.t0) / fly.ms),
          e = eio(t)
        C.position.lerpVectors(fly.p0, fly.p1, e)
        O.target.lerpVectors(fly.q0, fly.q1, e)
        if (t >= 1) fly = null
      }
      // boşta 9 sn → yavaş tur
      if (!fly && vm !== 'spin') O.autoRotate = now - idleAt > 9000
      O.autoRotateSpeed = vm === 'spin' ? 1.6 : 0.5
      O.update()
      R.render(S, C)
    }
    requestAnimationFrame(loop)
    // açılış
    var intro = $('#intro')
    C.position.set(0, 1.2, 8)
    show(0)
    setTimeout(function () {
      intro.classList.add('gone')
      setTimeout(function () {
        intro.remove()
      }, 900)
    }, 650)
  }

  /*</c3d>*/
  function customerHTML(D) {
    var three = (document.getElementById('ozk3-src') || {}).textContent || ''
    var data = JSON.stringify(D).replace(/<\//g, '<\\/').replace(new RegExp('<' + '!--', 'g'), '<\\u0021--')
    var lg = String(D.lang || 'EN').toUpperCase()
    var L = c3dL(lg)
    var css = c3dCSS()
    var app = '(' + customerApp.toString() + ')(JSON.parse(document.getElementById("ozk-data").textContent),' + JSON.stringify(L) + ',window.OZK3);'
    var body = c3dBody(L)
    return (
      '<!doctype html><html lang="' + lg.toLowerCase() + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      esc(L.title + ' #' + D.quoteNo + ' — ' + (D.vinesso ? 'VINESSO by Özkanoğlu' : 'Özkanoğlu')) +
      '</title><style>' + css + '</style></head><body>' + body +
      '<script type="application/json" id="ozk-data">' + data + '<\/script><script>' + three + '<\/script><script>' + app + '<\/script></body></html>'
    )
  }

  /* ============================================= AI ÖLÇÜ OKUMA (Claude) — 6.2 */
  // Müşteri talebi (PDF / görsel / e-posta metni) → pozlar. Ölçüler iki bağımsız okumayla karşılaştırılır;
  // uyuşmayan / emin olunmayan her ölçü kullanıcı onayı olmadan projeye girmez.
  var AI = { key: 'ozk.ai.key', model: 'claude-opus-5-5' }
  var PJ = { load: null, save: null, project: null, catalog: null, t: 0 }
  function aiClient() {
    if (!window.OZKAnthropic) {
      var src = (document.getElementById('ozkai-src') || {}).textContent || ''
      if (!src) throw new Error('AI modülü bu dosyada yok')
      var sc = document.createElement('script')
      sc.textContent = src
      document.head.appendChild(sc)
    }
    var key = getPref(AI.key, '')
    if (!key) throw new Error('API anahtarı girilmemiş')
    // Anahtar yalnızca bu bilgisayarda saklanır; ERP'ye geçince istekler sunucu üzerinden yapılacak.
    return new window.OZKAnthropic({ apiKey: key, dangerouslyAllowBrowser: true })
  }
  var AI_TYPES = ['fixed', 'tilt_turn', 'turn', 'tilt_only', 'french_double', 'door', 'door_tilt_turn', 'double_door', 'sliding', 'lift_slide', 'mixed', 'unknown']
  var AI_TYPE_TR = {
    fixed: 'Sabit',
    tilt_turn: 'Çift açılım kanat',
    turn: 'Tek açılım kanat',
    tilt_only: 'Vasistas',
    french_double: 'Çift kanat HOK',
    door: 'Kapı',
    door_tilt_turn: 'Balkon kapısı (çift açılım)',
    double_door: 'Çift kanat kapı',
    sliding: 'Sürme',
    lift_slide: 'Hebeschiebe',
    mixed: 'Bölmeli (karma)',
    unknown: 'Belirsiz',
  }
  function nullable(t) {
    return { anyOf: [{ type: t }, { type: 'null' }] }
  }
  var SEC_TYPES = AI_TYPES.filter(function (t) {
    return t !== 'mixed'
  })
  var AI_SCHEMA = {
    type: 'object',
    additionalProperties: false,
    required: ['customer', 'project', 'positions', 'warnings'],
    properties: {
      customer: {
        type: 'object',
        additionalProperties: false,
        required: ['company', 'name', 'country'],
        properties: { company: { type: 'string' }, name: { type: 'string' }, country: { type: 'string' } },
      },
      project: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'profile_system', 'color_inside', 'color_outside', 'glass', 'shutter', 'flyscreen', 'notes'],
        properties: {
          name: { type: 'string' },
          profile_system: { type: 'string' },
          color_inside: { type: 'string' },
          color_outside: { type: 'string' },
          glass: { type: 'string' },
          shutter: { type: 'string' },
          flyscreen: { type: 'string' },
          notes: { type: 'string' },
        },
      },
      positions: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['ref', 'title', 'qty', 'width_mm', 'height_mm', 'original_text', 'unit', 'confidence', 'type', 'sections', 'top_light_height_mm', 'hinge', 'shutter', 'flyscreen', 'color_inside', 'color_outside', 'notes'],
          properties: {
            ref: { type: 'string' },
            title: { type: 'string' },
            qty: { type: 'integer' },
            width_mm: nullable('number'),
            height_mm: nullable('number'),
            original_text: { type: 'string' },
            unit: { type: 'string', enum: ['mm', 'cm', 'm', 'inch', 'unknown'] },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
            type: { type: 'string', enum: AI_TYPES },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['type', 'width_mm'],
                properties: { type: { type: 'string', enum: SEC_TYPES }, width_mm: nullable('number') },
              },
            },
            top_light_height_mm: nullable('number'),
            hinge: { type: 'string', enum: ['left', 'right', 'unknown'] },
            shutter: { type: 'string', enum: ['none', 'monoblock', 'external', 'hidden_lento', 'unknown'] },
            flyscreen: { type: 'string', enum: ['none', 'fixed', 'hinged', 'pleated', 'unknown'] },
            color_inside: { type: 'string' },
            color_outside: { type: 'string' },
            notes: { type: 'string' },
          },
        },
      },
      warnings: { type: 'array', items: { type: 'string' } },
    },
  }
  var AI_SYSTEM =
    'You read customer requests for PVC/aluminium windows and doors (architect drawings, window schedules, hand sketches, photos of notes, e-mails, PDFs) for ÖZKANOĞLU, a window manufacturer, and list every position to be quoted.\n\n' +
    'Dimensions are the critical output: a wrong dimension means a wrongly manufactured window. So:\n' +
    '- Transcribe each width and height exactly as written. Never estimate, round, scale from a drawing or infer a number that is not written. If a dimension is missing or unreadable, set it to null and say so in warnings.\n' +
    '- Convert to millimetres (cm ×10, m ×1000, inch ×25.4) and record the original unit and the exact source text (e.g. "W1 120x140 cm") in original_text.\n' +
    '- European schedules write width × height (B × H, L × H, W × H). If the order is ambiguous, use the drawing proportions or headings to decide, and set confidence to low with a note explaining the doubt.\n' +
    '- If the same item appears with two different sizes, report both in notes and set confidence low.\n' +
    '- confidence: high only when the number is printed clearly and its meaning (width vs height, which item) is unambiguous.\n\n' +
    'Other fields: qty is the number of identical units (default 1). type describes the opening: tilt_turn (Dreh-Kipp / çift açılım), turn (tek açılım), tilt_only (vasistas / Kipp), french_double (two sashes meeting without a mullion, Stulp / HOK), door, door_tilt_turn (balcony door that also tilts), double_door, sliding, lift_slide (Hebeschiebe / HST), fixed, mixed (several sections side by side — list them left to right in sections with their widths when written, null otherwise). top_light_height_mm is the height of a separate fanlight / transom above the main unit when written. hinge is the hinge side seen from inside when stated. Record requested profile system, colours (with RAL / foil names exactly as written), glass, roller shutter and insect screen per position and, when stated for the whole job, in project. Write titles and notes in Turkish. Do not invent customer details.'
  function fileToBlock(f) {
    return new Promise(function (res, rej) {
      var isImg = /^image\//.test(f.type)
      var isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
      var isText = /^text\//.test(f.type) || /\.(txt|eml|csv|md)$/i.test(f.name)
      var rd = new FileReader()
      rd.onerror = function () {
        rej(new Error(f.name + ' okunamadı'))
      }
      if (isText) {
        rd.onload = function () {
          res({ type: 'text', text: 'Dosya: ' + f.name + '\n\n' + rd.result })
        }
        rd.readAsText(f)
        return
      }
      if (!isImg && !isPdf) return rej(new Error(f.name + ': desteklenmeyen dosya (PDF, görsel veya metin seçin)'))
      rd.onload = function () {
        var b64 = String(rd.result).split(',')[1]
        if (isPdf) return res({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64 } })
        // büyük görselleri yazı okunur kalacak şekilde küçült (en uzun kenar 2400 px)
        var im = new Image()
        im.onload = function () {
          var k = Math.min(1, 2400 / Math.max(im.width, im.height))
          if (k >= 1 && f.size < 3.5e6 && /jpeg|png|webp|gif/.test(f.type)) return res({ type: 'image', source: { type: 'base64', media_type: f.type, data: b64 } })
          var c = document.createElement('canvas')
          c.width = Math.round(im.width * k)
          c.height = Math.round(im.height * k)
          var x = c.getContext('2d')
          x.fillStyle = '#fff'
          x.fillRect(0, 0, c.width, c.height)
          x.drawImage(im, 0, 0, c.width, c.height)
          res({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.92).split(',')[1] } })
        }
        im.onerror = function () {
          rej(new Error(f.name + ' görsel açılamadı'))
        }
        im.src = rd.result
      }
      rd.readAsDataURL(f)
    })
  }
  async function aiRead(client, blocks) {
    var stream = client.beta.messages.stream({
      model: AI.model,
      max_tokens: 32000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'high', format: { type: 'json_schema', schema: AI_SCHEMA } },
      system: AI_SYSTEM,
      messages: [
        {
          role: 'user',
          content: blocks.concat([{ type: 'text', text: 'List every window/door position in the material above, following the rules.' }]),
        },
      ],
    })
    var msg = await stream.finalMessage()
    if (msg.stop_reason === 'refusal') throw new Error('Model isteği reddetti' + (msg.stop_details && msg.stop_details.category ? ' (' + msg.stop_details.category + ')' : ''))
    if (msg.stop_reason === 'max_tokens') throw new Error('Yanıt çok uzun kesildi; belgeyi bölerek deneyin')
    var txt = msg.content
      .filter(function (b) {
        return b.type === 'text'
      })
      .map(function (b) {
        return b.text
      })
      .join('')
    return JSON.parse(txt)
  }
  // ---- katalog eşleme
  function norm(t) {
    return String(t || '')
      .toLocaleLowerCase('tr')
      .replace(/[ıi̇]/g, 'i')
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
  }
  function matchSeries(cat, txt, type) {
    var S = cat.series || {}
    var t = norm(txt)
    function has(k) {
      return S[k] ? k : null
    }
    if (type === 'lift_slide') return has('AKDENIZ_HEBESCHIEBE') || null
    if (type === 'sliding') return has('PERGE_SURME') || null
    var best = null
    Object.keys(S).forEach(function (k) {
      var s = S[k]
      if (s.kind && s.kind !== 'casement') return
      var keys = [s.key, s.shortName, s.name].map(norm)
      var nums = (norm(s.shortName || s.name).match(/\d{2,3}/g) || []).filter(function (n) {
        return n.length === 3
      })
      if (t && (keys.some(function (x) {
        return x && t.indexOf(x) >= 0
      }) || nums.some(function (n) {
        return t.indexOf(n) >= 0
      }) || (norm(s.shortName).split(' ')[0].length > 3 && t.indexOf(norm(s.shortName).split(' ')[0]) >= 0)))
        best = best || k
    })
    return best
  }
  var COLOR_WORDS = [
    [/white|beyaz|weiss|weiß|blanc|bianco|9016/, 'WHITE'],
    [/anthra|antras|7016/, 'ANTHRACITE'],
    [/golden ?oak|altin ?mese|golden/, 'GOLDEN_OAK'],
    [/black|siyah|schwarz|noir|nero|9005/, 'BLACK'],
    [/walnut|ceviz|nussbaum/, 'WALNUT'],
    [/winchester/, 'WINCHESTER'],
    [/irish|irlanda/, 'IRISH_OAK'],
    [/dark ?oak|koyu mese/, 'DARK_OAK'],
    [/hazel|findik/, 'HAZELNUT'],
    [/7035|light grey|acik gri/, 'LIGHT_GREY'],
    [/quartz|kuvars/, 'QUARTZ_GREY'],
  ]
  function matchColor(cat, txt) {
    var C = cat.colors || {}
    var t = norm(txt)
    if (!t) return null
    var ral = t.match(/\b(\d{4})\b/)
    var hit = null
    Object.keys(C).forEach(function (k) {
      if (hit) return
      var c = C[k],
        nm2 = norm([c.name, c.nameEN, c.code, k].join(' '))
      if (ral && nm2.indexOf(ral[1]) >= 0) hit = k
    })
    if (hit) return hit
    for (var i = 0; i < COLOR_WORDS.length; i++) if (COLOR_WORDS[i][0].test(t)) {
      var k2 = COLOR_WORDS[i][1]
      if (C[k2]) return k2
      var alt = Object.keys(C).filter(function (k) {
        return k.indexOf(k2) === 0
      })[0]
      if (alt) return alt
    }
    Object.keys(C).forEach(function (k) {
      if (hit) return
      var c = C[k]
      ;[c.name, c.nameEN].forEach(function (n) {
        var w = norm(n).split(' (')[0]
        if (w.length > 3 && t.indexOf(w) >= 0) hit = k
      })
    })
    return hit
  }
  function matchGlass(cat, txt, seriesKey) {
    var G = cat.glasses || {}
    var t = norm(txt)
    var s = (cat.series || {})[seriesKey] || {}
    function first(re) {
      return Object.keys(G).filter(function (k) {
        return !G[k].panel && re.test(norm(G[k].name))
      })[0]
    }
    if (/triple|uclu|3-?fach|dreifach|3 ?cam/.test(t)) return first(/cift sinerji uclu|uclu/) || null
    if (/lamin|vsg|p4a|44\.2|33\.1/.test(t)) return first(/lamine/) || null
    if (/satin|buzlu|frost|milchglas|ornament/.test(t)) return first(/satina|buzlu/) || null
    if ((s.thickness || 70) >= 80 && G.SN4164TP146SN) return 'SN4164TP146SN'
    return G.DC4164SN ? 'DC4164SN' : Object.keys(G)[0]
  }
  var SH_MAP = { monoblock: 'monoblock', external: 'external', hidden_lento: 'hidden_lento' }
  var FS_MAP = { fixed: 'SABIT', hinged: 'MENTESELI', pleated: 'PILELI_DIKEY' }
  function uid(p) {
    return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  }
  function leafFor(type, hinge) {
    var h = hinge === 'left' ? 'left' : 'right'
    var M = {
      fixed: ['fixed', 'tiltturn'],
      tilt_turn: ['sash', 'tiltturn'],
      turn: ['sash', 'turn'],
      tilt_only: ['sash', 'tilt'],
      french_double: ['pair', 'tiltturn'],
      door: ['door', 'turn'],
      door_tilt_turn: ['door', 'tiltturn'],
      double_door: ['doorPair', 'turn'],
      sliding: ['sash', 'slide'],
      lift_slide: ['sash', 'liftslide'],
    }
    var m = M[type] || M.tilt_turn
    return { kind: 'leaf', id: uid('lf'), fill: m[0], opening: m[1], hinge: m[0] === 'pair' || m[0] === 'doorPair' ? 'right' : h, handleMode: 'center', handleHeightMm: 1050 }
  }
  function rootFor(r) {
    var main
    var secs = (r.sections || []).filter(function (x) {
      return x && x.type
    })
    if (secs.length >= 2 && r.type !== 'sliding' && r.type !== 'lift_slide') {
      main = {
        kind: 'split',
        id: uid('sp'),
        dir: 'v',
        children: secs.map(function (x, i) {
          return { size: i < secs.length - 1 && x.width_mm > 0 ? Math.round(x.width_mm) : null, field: leafFor(x.type, x.hinge || r.hinge) }
        }),
      }
    } else main = leafFor(r.type === 'mixed' || r.type === 'unknown' ? 'tilt_turn' : r.type, r.hinge)
    if (r.top_light_height_mm > 0 && r.top_light_height_mm < (r.height_mm || 0) - 300)
      return { kind: 'split', id: uid('sp'), dir: 'h', children: [{ size: Math.round(r.top_light_height_mm), field: leafFor('fixed') }, { size: null, field: main }] }
    return main
  }
  // ---- iki okumayı karşılaştır
  function compareRuns(a, b) {
    var A = (a && a.positions) || [],
      B = (b && b.positions) || []
    return A.map(function (p, i) {
      var q = B[i]
      var issues = []
      if (!b) issues.push('Tek okuma: ölçüyü belgeden kontrol edin')
      if (b && !q) issues.push('İkinci okumada bu poz yok')
      else if (q) {
        if (p.width_mm !== q.width_mm) issues.push('Genişlik iki okumada farklı: ' + p.width_mm + ' / ' + q.width_mm)
        if (p.height_mm !== q.height_mm) issues.push('Yükseklik iki okumada farklı: ' + p.height_mm + ' / ' + q.height_mm)
        if ((p.qty || 1) !== (q.qty || 1)) issues.push('Adet farklı: ' + p.qty + ' / ' + q.qty)
      }
      if (!(p.width_mm > 0) || !(p.height_mm > 0)) issues.push('Ölçü okunamadı')
      if (p.width_mm && (p.width_mm < 250 || p.width_mm > 7000)) issues.push('Genişlik olağan dışı')
      if (p.height_mm && (p.height_mm < 250 || p.height_mm > 4000)) issues.push('Yükseklik olağan dışı')
      if (p.confidence !== 'high') issues.push('Model emin değil (' + p.confidence + ')')
      return { p: p, issues: issues }
    }).concat(
      B.length > A.length
        ? [{ p: null, issues: ['İkinci okuma ' + (B.length - A.length) + ' poz daha buldu — belgeyi kontrol edin'] }]
        : [],
    )
  }
  // ---- arayüz
  function aiModal(html) {
    var m = document.getElementById('ozk-ai')
    if (!m) {
      m = document.createElement('div')
      m.id = 'ozk-ai'
      document.body.appendChild(m)
      m.addEventListener('click', function (e) {
        if (e.target === m) aiClose()
      })
    }
    m.innerHTML = '<div class="ozk-ai-box">' + html + '</div>'
    return m
  }
  function aiClose() {
    var m = document.getElementById('ozk-ai')
    if (m) m.remove()
  }

  // claude.ai'ye yapıştırılacak komut (ücretsiz yöntem)
  function aiPromptText() {
    return (
      AI_SYSTEM +
      '\n\nOutput format: reply with ONLY one JSON object — no explanation, no markdown code fences — that validates against this JSON Schema (every property is required; use null where the schema allows it and empty strings / empty arrays when nothing is stated):\n' +
      JSON.stringify(AI_SCHEMA) +
      '\n\nThe customer request is attached to this message (file and/or pasted text). List every position.'
    )
  }
  function copyText(t) {
    function legacy() {
      var ta = document.createElement('textarea')
      ta.value = t
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      var ok = false
      try {
        ok = document.execCommand('copy')
      } catch (e) {}
      ta.remove()
      return ok
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText)
        return navigator.clipboard.writeText(t).then(
          function () {
            return true
          },
          function () {
            return legacy()
          },
        )
    } catch (e) {}
    return Promise.resolve(legacy())
  }
  // Yapıştırılan cevaptan JSON'u çıkar ve eksik alanları tamamla
  function parseAIText(t) {
    var s0 = String(t).replace(/```(?:json)?/gi, '')
    var i = s0.indexOf('{'),
      j = s0.lastIndexOf('}')
    if (i < 0 || j <= i) throw new Error('JSON bulunamadı')
    var d = JSON.parse(s0.slice(i, j + 1))
    if (!d || !Array.isArray(d.positions)) throw new Error('positions listesi yok')
    function num(v) {
      var n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v
      return typeof n === 'number' && isFinite(n) ? n : null
    }
    d.customer = Object.assign({ company: '', name: '', country: '' }, d.customer || {})
    d.project = Object.assign({ name: '', profile_system: '', color_inside: '', color_outside: '', glass: '', shutter: '', flyscreen: '', notes: '' }, d.project || {})
    d.warnings = Array.isArray(d.warnings) ? d.warnings.map(String) : []
    d.positions = d.positions.map(function (p, k) {
      p = p || {}
      return {
        ref: String(p.ref || 'Poz ' + (k + 1)),
        title: String(p.title || ''),
        qty: Math.max(1, parseInt(p.qty, 10) || 1),
        width_mm: num(p.width_mm),
        height_mm: num(p.height_mm),
        original_text: String(p.original_text || ''),
        unit: String(p.unit || 'unknown'),
        confidence: ['high', 'medium', 'low'].indexOf(p.confidence) >= 0 ? p.confidence : 'low',
        type: AI_TYPES.indexOf(p.type) >= 0 ? p.type : 'unknown',
        sections: Array.isArray(p.sections)
          ? p.sections
              .filter(function (x) {
                return x && SEC_TYPES.indexOf(x.type) >= 0
              })
              .map(function (x) {
                return { type: x.type, width_mm: num(x.width_mm) }
              })
          : [],
        top_light_height_mm: num(p.top_light_height_mm),
        hinge: p.hinge === 'left' || p.hinge === 'right' ? p.hinge : 'unknown',
        shutter: ['none', 'monoblock', 'external', 'hidden_lento'].indexOf(p.shutter) >= 0 ? p.shutter : 'none',
        flyscreen: ['none', 'fixed', 'hinged', 'pleated'].indexOf(p.flyscreen) >= 0 ? p.flyscreen : 'none',
        color_inside: String(p.color_inside || ''),
        color_outside: String(p.color_outside || ''),
        notes: String(p.notes || ''),
      }
    })
    return d
  }
  var APP = null
  /* İzleyici modu (kullanıcı: "biri çizimdeyken başka biri girdiğinde bütün tuşlar pasif olsun … görsellik dışında başka bir şey
     yapabilmek için çizim sahibinden izin alınmalı kesinlikle"). Salt bakışta (ERP.ro: biri çizimde ya da sahiplik kilidi) proje
     yalnız ERP'den gelen son hâlle değişir; düzenleme / geri al / yinele ve katman araçları durur, kısa uyarı + "izin iste" şeridi. */
  function isRO() {
    return !!(ERP.on && ERP.ro)
  }
  function roBlock() {
    if (!isRO()) return false
    var now = Date.now()
    if (now - (roBlock._t || 0) > 2500) {
      roBlock._t = now
      toast('🔒 İzleyicisin — değişiklik için çizim sahibinden izin iste')
      var b = document.getElementById('ozk-lock')
      if (b) autoMini(b)
    }
    return true
  }
  function roMark() {
    var on = isRO()
    if (on !== (document.documentElement.getAttribute('data-ozk-ro') === '1')) {
      if (on) document.documentElement.setAttribute('data-ozk-ro', '1')
      else document.documentElement.removeAttribute('data-ozk-ro')
    }
  }
  // Projeyi geri alınabilir (Ctrl+Z) değiştir: programın kendi düzenleme yolu; yoksa eski yükleme
  function editPJ(fn) {
    if (APP && APP.edit) return APP.edit(function (cur) {
      return fn(cur)
    })
    PJ.load(fn(PJ.project))
  }
  function bindApp(a) {
    var first = !APP
    var ld = a.load
    // katman araçları (toplu değişim, varyant, poz ekleme …) da izleyicide projeyi değiştiremez; başka projeye geçiş serbest
    a.load = function (z) {
      var once = ERP.adoptOnce
      ERP.adoptOnce = 0
      if (!once && isRO()) {
        var cur = APP && APP.getProject()
        if (cur && z && z.id === cur.id) return roBlock()
      }
      return ld(z)
    }
    APP = a
    if (ERP.on) scheduleSave(first)
    // çizim bileşeni çizilirken proje henüz okunamaz (getProject TDZ) → çizimden sonra
    if (ERP.market === 'domestic') setTimeout(domEnsure, 0)
    if (first)
      setTimeout(function () {
        tcmbSync()
      }, 1500)
    // Açılışta yarım kalan projenin içine değil Projeler ekranına gelinsin (kullanıcı isteği): oradan yeni proje ya da devam
    if (first && !bindApp._home) {
      bindApp._home = true
      setTimeout(function () {
        if (!ERP.openReq) clickNav(/^Projeler/)
      }, 250)
    }
    if (!bindApp._raf)
      bindApp._raf = requestAnimationFrame(function () {
        bindApp._raf = 0
        refreshVariantBar()
      })
  }
  async function ensurePJ() {
    if (APP) {
      try {
        PJ.project = APP.getProject()
        PJ.catalog = APP.getCatalog()
        PJ.load = APP.load
        PJ.save = APP.save
        PJ.t = Date.now()
        return
      } catch (e) {}
    }
    if (PJ.catalog && Date.now() - PJ.t < 5000) return
    clickNav(/^Projeler/)
    for (var k = 0; k < 30 && !(PJ.catalog && Date.now() - PJ.t < 3000); k++) await sleep(100)
  }
  // ---- Ücretsiz otomatik sağlayıcı: Google Gemini (AI Studio anahtarı, ücretsiz kota)
  var GKEY = 'ozk.ai.gemini.key',
    GMODEL = 'ozk.ai.gemini.model',
    PROV = 'ozk.ai.provider'
  async function geminiRead(key, model, blocks) {
    var parts = blocks.map(function (b) {
      if (b.type === 'text') return { text: b.text }
      return { inlineData: { mimeType: b.source.media_type, data: b.source.data } }
    })
    parts.push({ text: aiPromptText() })
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key)
    var res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      }),
    })
    var data = await res.json().catch(function () {
      return {}
    })
    if (!res.ok) {
      var m = (data.error && data.error.message) || 'HTTP ' + res.status
      if (res.status === 404) m += ' — model adı geçersiz olabilir; model alanını güncelleyin'
      if (res.status === 429) m += ' — ücretsiz kota doldu, biraz bekleyip tekrar deneyin'
      throw new Error(m)
    }
    var c = data.candidates && data.candidates[0]
    var txt =
      ((c && c.content && c.content.parts) || [])
        .map(function (p) {
          return p.text || ''
        })
        .join('') || ''
    if (!txt) throw new Error('Gemini boş yanıt verdi' + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''))
    return parseAIText(txt)
  }
  function aiOpen() {
    var prov = getPref(PROV, 'gemini')
    var m = aiModal(
      '<div class="ozk-ai-h"><b>✨ AI ile Ölçü Okuma</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p">Müşteri talebini yükleyin (PDF, çizim / fotoğraf, e-posta metni). Yapay zekâ pozları ve ölçüleri çıkarır; iki bağımsız okuma karşılaştırılır. Projeye eklemeden önce her şeyi onaylarsınız.</p>' +
        '<label class="ozk-ai-drop" data-drop><input type="file" multiple accept=".pdf,image/*,.txt,.eml,.csv" hidden><span>📎 Dosya seç veya buraya sürükle</span><em data-files></em></label>' +
        '<textarea data-txt placeholder="veya e-posta / mesaj metnini buraya yapıştırın…"></textarea>' +
        '<div class="ozk-ai-prov">' +
        '<label><input type="radio" name="ozkprov" value="gemini"' + (prov !== 'claude' ? ' checked' : '') + '> <b>Google Gemini</b> — ücretsiz</label>' +
        '<label><input type="radio" name="ozkprov" value="claude"' + (prov === 'claude' ? ' checked' : '') + '> <b>Claude API</b> — ücretli, en hassas</label></div>' +
        '<div class="ozk-ai-key" data-pk="gemini"><label>Gemini API anahtarı <input type="password" data-gkey placeholder="AIza…" value="' + esc(getPref(GKEY, '')) + '"></label>' +
        '<label>Model <input data-gmodel value="' + esc(getPref(GMODEL, 'gemini-flash-latest')) + '"></label>' +
        '<small>Anahtar: aistudio.google.com → “Get API key” (ücretsiz). Not: ücretsiz kullanımda Google gönderilen içeriği ürünlerini geliştirmek için kullanabilir. Anahtar yalnızca bu bilgisayarda saklanır.</small></div>' +
        '<div class="ozk-ai-key" data-pk="claude"><label>Anthropic API anahtarı <input type="password" data-key placeholder="sk-ant-…" value="' + esc(getPref(AI.key, '')) + '"></label><small>console.anthropic.com · Yalnızca bu bilgisayarda saklanır.</small></div>' +
        '<label class="ozk-ai-chk"><input type="checkbox" data-double' + (getPref('ozk.ai.double.' + prov, prov === 'claude' ? '1' : '0') === '1' ? ' checked' : '') + '> Çift okuma: iki ayrı okuma karşılaştırılır (daha güvenli, daha yavaş)</label>' +
        '<div class="ozk-ai-f"><span data-msg></span><button class="ozk-ai-go" data-go>Oku →</button></div>' +
        '<details class="ozk-ai-api"><summary>Anahtarsız yöntem: claude.ai aboneliğiyle (kopyala-yapıştır)</summary>' +
        '<div class="ozk-ai-free"><ol><li><button class="ozk-ai-go" data-copy>📋 Komutu kopyala</button></li>' +
        '<li>claude.ai\'de <b>yeni sohbet</b> aç, müşteri dosyasını ekle, komutu yapıştır, gönder.</li>' +
        '<li>Cevabı aşağıya yapıştır. Ölçüleri karşılaştırmak için aynısını <b>ikinci yeni sohbette</b> tekrar yapıp 2. kutuya yapıştır.</li></ol>' +
        '<textarea data-j1 placeholder="1. cevabı buraya yapıştır"></textarea>' +
        '<textarea data-j2 placeholder="2. cevap (önerilir)"></textarea>' +
        '<div class="ozk-ai-f"><span data-msg2></span><button class="ozk-ai-go" data-paste>Onaya geç →</button></div></div></details>',
    )
    function showProv() {
      var v = (m.querySelector('input[name=ozkprov]:checked') || {}).value || 'gemini'
      m.querySelectorAll('[data-pk]').forEach(function (d) {
        d.style.display = d.getAttribute('data-pk') === v ? '' : 'none'
      })
      return v
    }
    m.querySelectorAll('input[name=ozkprov]').forEach(function (r) {
      r.addEventListener('change', function () {
        var v = showProv()
        setPref(PROV, v)
        m.querySelector('[data-double]').checked = getPref('ozk.ai.double.' + v, v === 'claude' ? '1' : '0') === '1'
      })
    })
    showProv()
    var files = []
    var inp = m.querySelector('input[type=file]'),
      drop = m.querySelector('[data-drop]')
    function showFiles() {
      m.querySelector('[data-files]').textContent = files
        .map(function (f) {
          return f.name
        })
        .join(' · ')
    }
    inp.addEventListener('change', function () {
      files = files.concat(Array.prototype.slice.call(inp.files))
      showFiles()
    })
    drop.addEventListener('dragover', function (e) {
      e.preventDefault()
      drop.classList.add('on')
    })
    drop.addEventListener('dragleave', function () {
      drop.classList.remove('on')
    })
    drop.addEventListener('drop', function (e) {
      e.preventDefault()
      drop.classList.remove('on')
      files = files.concat(Array.prototype.slice.call(e.dataTransfer.files))
      showFiles()
    })
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('[data-copy]').onclick = function () {
      var bt = this
      copyText(aiPromptText()).then(function (ok) {
        bt.textContent = ok ? '✔ Kopyalandı' : 'Kopyalanamadı'
        setTimeout(function () {
          bt.textContent = '📋 Komutu kopyala'
        }, 2000)
      })
    }
    m.querySelector('[data-paste]').onclick = async function () {
      var msg = m.querySelector('[data-msg2]')
      var t1 = m.querySelector('[data-j1]').value.trim(),
        t2 = m.querySelector('[data-j2]').value.trim()
      if (!t1) return (msg.textContent = '1. cevabı yapıştırın')
      try {
        var a1 = parseAIText(t1),
          b2 = t2 ? parseAIText(t2) : null
        msg.textContent = 'Hazırlanıyor…'
        await ensurePJ()
        aiConfirm(a1, compareRuns(a1, b2))
      } catch (e) {
        msg.textContent = 'Cevap okunamadı: ' + (e && e.message ? e.message : e) + ' — cevabın tamamını kopyaladığınızdan emin olun.'
      }
    }
    m.querySelector('[data-go]').onclick = async function () {
      var msg = m.querySelector('[data-msg]')
      var prov2 = showProv()
      var txt = m.querySelector('[data-txt]').value.trim()
      if (!files.length && !txt) return (msg.textContent = 'Dosya veya metin ekleyin')
      var gk = m.querySelector('[data-gkey]').value.trim(),
        gm = m.querySelector('[data-gmodel]').value.trim() || 'gemini-flash-latest',
        ck = m.querySelector('[data-key]').value.trim()
      if (gk) setPref(GKEY, gk)
      setPref(GMODEL, gm)
      if (ck) setPref(AI.key, ck)
      if (prov2 === 'gemini' && !gk) return (msg.textContent = 'Gemini API anahtarı gerekli (aistudio.google.com, ücretsiz)')
      if (prov2 === 'claude' && !ck) return (msg.textContent = 'Anthropic API anahtarı gerekli')
      var btn = this
      var dbl = m.querySelector('[data-double]').checked
      setPref('ozk.ai.double.' + prov2, dbl ? '1' : '0')
      btn.disabled = true
      var t0 = Date.now()
      var tick = setInterval(function () {
        msg.textContent = (prov2 === 'gemini' ? 'Gemini' : 'Claude') + ' okuyor… ' + (dbl ? '(2 bağımsız okuma) ' : '') + Math.round((Date.now() - t0) / 1000) + ' sn'
      }, 500)
      try {
        var blocks = []
        for (var i = 0; i < files.length; i++) blocks.push(await fileToBlock(files[i]))
        if (txt) blocks.push({ type: 'text', text: 'Yapıştırılan metin:\n\n' + txt })
        var runs, client
        var one = function () {
          return prov2 === 'gemini' ? geminiRead(gk, gm, blocks) : aiRead(client || (client = aiClient()), blocks)
        }
        runs = dbl ? await Promise.all([one(), one()]) : [await one(), null]
        clearInterval(tick)
        var prev = files
          .filter(function (f) {
            return /^image\//.test(f.type) || f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
          })
          .map(function (f) {
            return { name: f.name, url: URL.createObjectURL(f), pdf: !/^image\//.test(f.type) }
          })
        if (txt) prev.push({ name: 'Yapıştırılan metin', text: txt })
        await ensurePJ()
        aiConfirm(runs[0], compareRuns(runs[0], runs[1]), prev)
      } catch (e) {
        clearInterval(tick)
        msg.textContent = 'Hata: ' + (e && e.message ? e.message : e)
        btn.disabled = false
      }
    }
  }

  // ---- Tüm projedeki camları tek seferde değiştir
  function glassBulkOpen() {
    var m0 = aiModal('<div class="ozk-ai-h"><b>🪟 Tüm Camları Değiştir</b><button data-x>✕</button></div><p class="ozk-ai-p">Proje bilgileri yükleniyor…</p>')
    m0.querySelector('[data-x]').onclick = aiClose
    var back = APP ? null : currentTab()
    ensurePJ().then(function () {
      if (back) clickTab(back)
      var cat = PJ.catalog || {},
        pr = PJ.project
      if (!pr || !cat.glasses) return (m0.querySelector('.ozk-ai-p').textContent = 'Proje okunamadı, tekrar deneyin.')
      var G = cat.glasses
      var count = {}
      ;(pr.positions || []).forEach(function (p) {
        count[p.glass] = (count[p.glass] || 0) + (Math.max(1, p.qty) || 1)
      })
      var used = Object.keys(count)
        .map(function (k) {
          return '<li>' + esc((G[k] && G[k].name) || k) + ' — <b>' + count[k] + ' adet</b></li>'
        })
        .join('')
      var m = aiModal(
        '<div class="ozk-ai-h"><b>🪟 Tüm Camları Değiştir</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">Projede şu an kullanılan camlar:</p><ul class="ozk-ai-used">' + used + '</ul>' +
          '<label class="ozk-ai-lbl">Yeni cam<select data-g>' + opts(G, null, function (g) { return !g.panel }) + '</select></label>' +
          '<label class="ozk-ai-lbl">Hangi pozlar<select data-from><option value="">Tüm pozlar</option>' +
          Object.keys(count)
            .map(function (k) {
              return '<option value="' + esc(k) + '">Yalnızca şu camı kullananlar: ' + esc((G[k] && G[k].name) || k) + '</option>'
            })
            .join('') +
          '</select></label>' + ppHtml(pr) +
          '<label class="ozk-ai-chk"><input type="checkbox" data-leaf checked> Bölmelere özel seçilmiş camları da değiştir</label>' +
          '<label class="ozk-ai-chk"><input type="checkbox" data-units checked> Birleşik pozların diğer birimlerini de değiştir</label>' +
          '<p class="ozk-ai-p">Panel / kapı dolguları değişmez. İşlem geri alınabilir (Ctrl+Z).</p>' +
          '<div class="ozk-ai-f"><span data-msg></span><button class="ozk-ai-go" data-apply>Seçili pozlara uygula</button></div>',
      )
      m.querySelector('[data-x]').onclick = aiClose
      var pp = ppWire(m)
      m.querySelector('[data-from]').onchange = function () {
        var v = this.value
        pp.set(function (p) {
          return !v || p.glass === v
        })
      }
      m.querySelector('[data-apply]').onclick = async function () {
        if (roBlock()) return
        if (!pp.n()) return toast('Önce en az bir poz seçin')
        var nk = m.querySelector('[data-g]').value,
          from = m.querySelector('[data-from]').value,
          leaf = m.querySelector('[data-leaf]').checked,
          units = m.querySelector('[data-units]').checked
        function ok(k) {
          return k && (!G[k] || !G[k].panel) && (!from || k === from)
        }
        function walk(r) {
          if (!r) return r
          if (r.kind === 'leaf') return r.glass && ok(r.glass) && !r.panelModel ? Object.assign({}, r, { glass: nk }) : r
          if (r.children)
            return Object.assign({}, r, {
              children: r.children.map(function (c) {
                return Object.assign({}, c, { field: walk(c.field) })
              }),
            })
          return r
        }
        var changed = 0
        await ensurePJ()
        var __ap = function (cur) {
        changed = 0
        var positions = (cur.positions || []).map(function (p, i) {
          if (!pp.has(p, i)) return p
          var q = Object.assign({}, p)
          if (ok(p.glass)) {
            if (p.glass !== nk) changed++
            q.glass = nk
          }
          if (leaf) q.root = walk(p.root)
          if (units && Array.isArray(p.coupledUnits))
            q.coupledUnits = p.coupledUnits.map(function (u) {
              var u2 = Object.assign({}, u)
              if (u.glass && ok(u.glass)) u2.glass = nk
              if (leaf) u2.root = walk(u.root)
              return u2
            })
          return q
        })
        return Object.assign({}, cur, { positions: positions })
        }
        __ap(PJ.project)
        editPJ(__ap)
        aiClose()
        toast('Cam değiştirildi: ' + changed + ' poz → ' + ((G[nk] && G[nk].name) || nk))
      }
    })
  }

  // ---- Tüm projenin doğrama rengini tek seferde değiştir (kullanıcı isteği D4). Programın kendi kuralıyla aynı:
  // iç + dış renk yazılır, aksesuar rengi "otomatik" ise renge göre (Beyaz / Gümüş Gri / Koyu Kahve) güncellenir. Fiyat hesabı programda.
  function colorBulkOpen() {
    var m0 = aiModal('<div class="ozk-ai-h"><b>🎨 Tüm Projenin Rengini Değiştir</b><button data-x>✕</button></div><p class="ozk-ai-p">Proje bilgileri yükleniyor…</p>')
    m0.querySelector('[data-x]').onclick = aiClose
    var back = APP ? null : currentTab()
    ensurePJ().then(function () {
      if (back) clickTab(back)
      var cat = PJ.catalog || {},
        pr = PJ.project
      if (!pr || !cat.colors) return (m0.querySelector('.ozk-ai-p').textContent = 'Proje okunamadı, tekrar deneyin.')
      var C = cat.colors
      function nm(k) {
        return (C[k] && C[k].name) || k
      }
      var count = {}
      ;(pr.positions || []).forEach(function (p) {
        var k = (p.color || 'WHITE') + '|' + (p.colorOutside || p.color || 'WHITE')
        count[k] = (count[k] || 0) + (Math.max(1, p.qty) || 1)
      })
      var used = Object.keys(count)
        .map(function (k) {
          var a = k.split('|')
          return '<li>İç ' + esc(nm(a[0])) + ' · Dış ' + esc(nm(a[1])) + ' — <b>' + count[k] + ' adet</b></li>'
        })
        .join('')
      var p0 = (pr.positions || [])[0] || {}
      var m = aiModal(
        '<div class="ozk-ai-h"><b>🎨 Tüm Projenin Rengini Değiştir</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">Projede şu an kullanılan renkler:</p><ul class="ozk-ai-used">' + used + '</ul>' +
          '<label class="ozk-ai-lbl">İç renk<select data-in>' + opts(C, p0.color || 'WHITE') + '</select></label>' +
          '<label class="ozk-ai-lbl">Dış renk<select data-out><option value="">İç renkle aynı</option>' + opts(C, p0.colorOutside && p0.colorOutside !== p0.color ? p0.colorOutside : '') + '</select></label>' +
          '<label class="ozk-ai-lbl">Hangi pozlar<select data-from><option value="">Tüm pozlar</option>' +
          Object.keys(count)
            .map(function (k) {
              var a = k.split('|')
              return '<option value="' + esc(k) + '">Yalnızca: iç ' + esc(nm(a[0])) + ' · dış ' + esc(nm(a[1])) + '</option>'
            })
            .join('') +
          '</select></label>' + ppHtml(pr) +
          '<label class="ozk-ai-chk"><input type="checkbox" data-units checked> Birleşik pozların diğer birimlerini de değiştir</label>' +
          '<label class="ozk-ai-chk"><input type="checkbox" data-extra> Karolaj ve sineklik rengini de dış renk yap</label>' +
          '<label class="ozk-ai-chk"><input type="checkbox" data-shc checked> Panjur rengini de dış renk yap (kutu · lamel · dikme) — farklı renk panjur için Toplu düzenle › Panjur rengi</label>' +
          '<p class="ozk-ai-p">Fiyatlar program tarafından renge göre yeniden hesaplanır. İşlem geri alınabilir (Ctrl+Z).</p>' +
          '<div class="ozk-ai-f"><span data-msg></span><button class="ozk-ai-go" data-apply>Seçili pozlara uygula</button></div>',
      )
      m.querySelector('[data-x]').onclick = aiClose
      var pp = ppWire(m)
      m.querySelector('[data-from]').onchange = function () {
        var v = this.value
        pp.set(function (p) {
          return !v || (p.color || 'WHITE') + '|' + (p.colorOutside || p.color || 'WHITE') === v
        })
      }
      m.querySelector('[data-apply]').onclick = async function () {
        if (roBlock()) return
        if (!pp.n()) return toast('Önce en az bir poz seçin')
        var ci = m.querySelector('[data-in]').value,
          co = m.querySelector('[data-out]').value || ci,
          from = m.querySelector('[data-from]').value,
          units = m.querySelector('[data-units]').checked,
          extra = m.querySelector('[data-extra]').checked,
          shc = m.querySelector('[data-shc]').checked
        var hw = OZKV.hwPreset ? OZKV.hwPreset(ci) : null
        function paint(x) {
          var y = Object.assign({}, x, { color: ci, colorOutside: co })
          // kullanıcı 11.12: renk değişince panjur da (genelde doğramayla aynı renk)
          if (shc && x.shutter && typeof x.shutter === 'object') y.shutter = Object.assign({}, x.shutter, { boxColor: co, slatColor: co, guideColor: co })
          if (extra) {
            if (x.muntin) y.muntin = Object.assign({}, x.muntin, { color: co })
            if (x.flyscreen && typeof x.flyscreen === 'object') y.flyscreen = Object.assign({}, x.flyscreen, { color: co })
          }
          return y
        }
        var changed = 0
        await ensurePJ()
        var __ap = function (cur) {
        changed = 0
        var positions = (cur.positions || []).map(function (p, i) {
          var k = (p.color || 'WHITE') + '|' + (p.colorOutside || p.color || 'WHITE')
          if ((from && k !== from) || !pp.has(p, i)) return p
          if (p.color !== ci || (p.colorOutside || p.color) !== co) changed++
          var q = paint(p)
          if (hw && p.techSpecs && p.techSpecs.hardwareColorAuto) q.techSpecs = Object.assign({}, p.techSpecs, { hardwareColorPreset: hw })
          if (units && Array.isArray(p.coupledUnits))
            q.coupledUnits = p.coupledUnits.map(function (u) {
              if (!(u && (u.color || u.colorOutside))) return u
              var v2 = Object.assign({}, u, { color: ci, colorOutside: co })
              if (shc && u.shutter && typeof u.shutter === 'object') v2.shutter = Object.assign({}, u.shutter, { boxColor: co, slatColor: co, guideColor: co })
              return v2
            })
          return q
        })
        return Object.assign({}, cur, { positions: positions })
        }
        __ap(PJ.project)
        editPJ(__ap)
        aiClose()
        toast('Renk değiştirildi: ' + changed + ' poz → iç ' + nm(ci) + ' · dış ' + nm(co))
      }
    })
  }

  // ---- Tüm projedeki profil serisini tek seferde değiştir (aynı ölçülerle başka sistemden teklif)
  function seriesBulkOpen() {
    var m0 = aiModal('<div class="ozk-ai-h"><b>🧱 Profil Sistemini Değiştir</b><button data-x>✕</button></div><p class="ozk-ai-p">Proje bilgileri yükleniyor…</p>')
    m0.querySelector('[data-x]').onclick = aiClose
    var back = APP ? null : currentTab()
    ensurePJ().then(function () {
      if (back) clickTab(back)
      var cat = PJ.catalog || {},
        pr = PJ.project
      if (!pr || !cat.series) return (m0.querySelector('.ozk-ai-p').textContent = 'Proje okunamadı, tekrar deneyin.')
      var S = cat.series,
        G = cat.glasses || {}
      function swappable(k) {
        var x = S[k]
        return x && x.kind === 'casement' && !x.isAluPanelDoor
      }
      var count = {}
      ;(pr.positions || []).forEach(function (p) {
        count[p.series] = (count[p.series] || 0) + (Math.max(1, p.qty) || 1)
      })
      var used = Object.keys(count)
        .map(function (k) {
          return '<li>' + esc((S[k] && S[k].name) || k) + ' — <b>' + count[k] + ' adet</b>' + (swappable(k) ? '' : ' <small>(değişmez: sürme / panel kapı)</small>') + '</li>'
        })
        .join('')
      var m = aiModal(
        '<div class="ozk-ai-h"><b>🧱 Profil Sistemini Değiştir</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">Aynı çizim ve ölçülerle başka bir profil sisteminden teklif hazırlar. Projede şu an:</p><ul class="ozk-ai-used">' + used + '</ul>' +
          '<label class="ozk-ai-lbl">Yeni profil sistemi<select data-s>' + opts(S, null, function (x) { return x.kind === 'casement' && !x.isAluPanelDoor }) + '</select></label>' +
          '<label class="ozk-ai-lbl">Hangi pozlar<select data-from><option value="">Tüm pencere / kapı pozları</option>' +
          Object.keys(count)
            .filter(swappable)
            .map(function (k) {
              return '<option value="' + esc(k) + '">Yalnızca: ' + esc((S[k] && S[k].name) || k) + '</option>'
            })
            .join('') +
          '</select></label>' + ppHtml(pr, swappable) +
          '<p class="ozk-ai-p">Cam ölçüleri, kanat / kasa ölçüleri ve kesim listesi yeni profile göre kendiliğinden hesaplanır. Cam tipi aynı kalır; yeni serinin cam kanalına sığmayan cam o serinin temel camına geçer.</p>' +
          '<label class="ozk-ai-chk"><input type="checkbox" data-units checked> Birleşik pozların diğer birimlerini de değiştir</label>' +
          '<p class="ozk-ai-p">Sürmeler ve alüminyum panel kapılar değişmez. Kasa tipi yeni seride yoksa standart kasaya döner.</p>' +
          '<div class="ozk-ai-f"><span data-msg></span>' +
          '<button class="ozk-ai-go ghost" data-here>Seçili pozlarda değiştir</button>' +
          '<button class="ozk-ai-go" data-variant title="Mevcut teklif korunur; yeni sistem ayrı bir varyant olur (tüm proje), alttaki çubuktan tek tıkla geçilir">＋ Varyant olarak ekle</button></div>',
      )
      m.querySelector('[data-x]').onclick = aiClose
      var pp = ppWire(m)
      m.querySelector('[data-from]').onchange = function () {
        var v = this.value
        pp.set(function (p) {
          return swappable(p.series) && (!v || p.series === v)
        })
      }
      async function apply(variant) {
        var ns = m.querySelector('[data-s]').value,
          from = m.querySelector('[data-from]').value,
          gm = 'fit',
          units = m.querySelector('[data-units]').checked
        var nsr = S[ns]
        var basic = OZKV.basicGlass ? OZKV.basicGlass(nsr, cat) : 'DC4164SN'
        function okS(k) {
          return swappable(k) && (!from || k === from)
        }
        function fitGlass(gk) {
          if (gm === 'basic') return basic
          var g = G[gk]
          if (!g || g.panel) return gk
          var t = g.thicknessMm || 24
          if ((nsr.maxGlassMm && t > nsr.maxGlassMm) || (nsr.minGlassMm && t < nsr.minGlassMm)) return basic
          return gk
        }
        function walk(r) {
          if (!r) return r
          if (r.kind === 'leaf') return r.glass && !r.panelModel && G[r.glass] && !G[r.glass].panel ? Object.assign({}, r, { glass: fitGlass(r.glass) }) : r
          if (r.children)
            return Object.assign({}, r, {
              children: r.children.map(function (c) {
                return Object.assign({}, c, { field: walk(c.field) })
              }),
            })
          return r
        }
        var changed = 0,
          glassChanged = 0
        await ensurePJ()
        var cur = PJ.project
        if (!variant && !pp.n()) return toast('Önce en az bir poz seçin')
        var positions = (cur.positions || []).map(function (p, i) {
          if (!okS(p.series) || !pp.has(p, i)) return p
          var q = Object.assign({}, p, { series: ns, title: retitle(PJ.catalog || {}, p.title, p.series, ns) })
          if (p.series !== ns) changed++
          var ng = fitGlass(p.glass)
          if (ng !== p.glass) glassChanged++
          q.glass = ng
          q.root = walk(p.root)
          if (units && Array.isArray(p.coupledUnits))
            q.coupledUnits = p.coupledUnits.map(function (u) {
              var u2 = Object.assign({}, u)
              if (!u.series || okS(u.series)) {
                if (u.series) u2.series = ns
                if (u.glass) u2.glass = fitGlass(u.glass)
                u2.root = walk(u.root)
              }
              return u2
            })
          return q
        })
        var short = (nsr.shortName || nsr.name || ns).split(' (')[0]
        if (variant) {
          aiClose()
          return addVariantNew(ns, gm)
        }
        PJ.load(Object.assign({}, cur, { positions: positions }))
        aiClose()
        toast(changed + ' poz → ' + short + (glassChanged ? ' · ' + glassChanged + ' pozda cam uyumlu cama geçti' : '') + (variant ? ' · varyantlar arasında alttaki çubuktan geçebilirsiniz' : ''))
      }
      m.querySelector('[data-here]').onclick = function () {
        apply(false)
      }
      m.querySelector('[data-variant]').onclick = function () {
        apply(true)
      }
    })
  }
  // ---- Toplu işlemlerde poz seçici (kullanıcı 09.12: "uygulanacak pozları tek tek seçebilelim ya da hepsi diye bir seçenek olsun")
  function ppKey(p, i) {
    return p && p.id ? 'id:' + p.id : 'i:' + i
  }
  function ppHtml(pr, okFn) {
    var S = (PJ.catalog && PJ.catalog.series) || {}
    var rows = (pr.positions || [])
      .map(function (p, i) {
        var s = S[p.series],
          sn = s ? String(s.shortName || s.name || p.series).split(' (')[0] : p.series || '',
          can = !okFn || okFn(p.series)
        var info = [p.title && !/^Poz$/i.test(p.title) ? p.title : '', sn, Math.round(p.width || 0) + '×' + Math.round(p.height || 0), (Math.max(1, p.qty) || 1) + ' ad'].filter(Boolean).join(' · ')
        return '<label class="ozk-pp-r' + (can ? '' : ' off') + '"><input type="checkbox" data-pp="' + esc(ppKey(p, i)) + '"' + (can ? ' checked' : ' disabled') + '><b>' + esc(posLabel(p, i)) + '</b><span>' + esc(info) + '</span></label>'
      })
      .join('')
    return '<div class="ozk-pp"><div class="ozk-pp-h"><b>Uygulanacak pozlar</b><label><input type="checkbox" data-pp-all checked> Hepsi</label><small data-pp-n></small></div><div class="ozk-pp-l">' + rows + '</div></div>'
  }
  function ppWire(m) {
    var all = m.querySelector('[data-pp-all]'),
      n = m.querySelector('[data-pp-n]')
    function boxes() {
      return [].slice.call(m.querySelectorAll('[data-pp]:not(:disabled)'))
    }
    function cnt() {
      return boxes().filter(function (x) {
        return x.checked
      }).length
    }
    function upd() {
      var b = boxes().length,
        c = cnt()
      all.checked = b > 0 && c === b
      all.indeterminate = c > 0 && c < b
      n.textContent = c + ' / ' + b + ' poz seçili'
    }
    all.onchange = function () {
      boxes().forEach(function (x) {
        x.checked = all.checked
      })
      upd()
    }
    m.querySelector('.ozk-pp-l').addEventListener('change', upd)
    upd()
    return {
      n: cnt,
      set: function (fn) {
        var ps = (PJ.project && PJ.project.positions) || []
        boxes().forEach(function (x) {
          var k = x.getAttribute('data-pp'),
            i = -1
          ps.some(function (p, j) {
            if (ppKey(p, j) === k) i = j
            return i >= 0
          })
          x.checked = i >= 0 && !!fn(ps[i], i)
        })
        upd()
      },
      has: function (p, i) {
        var k = ppKey(p, i)
        return boxes().some(function (x) {
          return x.checked && x.getAttribute('data-pp') === k
        })
      },
    }
  }
  // Programın otomatik aksesuar rengi kuralı (Beyaz → Beyaz, antrasit / gri / siyah → Gümüş Gri, diğer → Koyu Kahve)
  function hwRule(c) {
    return c === 'WHITE' || c === 'CREAM_WHITE' ? 'Beyaz' : /^(ANTHRACITE|ANTHRACITE_SMOOTH|BLACK|SILVER_GREY|RAL7040|BASALT_GREY|QUARTZ_GREY|ALUX_DB703)$/.test(c) ? 'Gümüş Gri' : 'Koyu Kahve'
  }

  // ---- Aksesuar markası (kullanıcı 09.12: "adopene roto atıyorum teklifte görünmüyor … tek tuşla toptan değişim")
  // Seri varsayılanı: REHAU → İthal Roto, diğerleri → Yerli (Accado). Kanat aksesuarı (leaf.hardware) hangi markadansa teklifte o yazar.
  var HW_X = { KAPI_LOK: 'ROTO_KAPI_KILITLI', AKS91001053: 'AKS91001239' }
  var HW_SKIP = { KAPI_3KANCA_KILIT: 1, BINA_GIRIS_3KANCALI: 1 }
  function hwNorm(nm) {
    return String(nm || '').toLocaleLowerCase('tr').replace(/^(yerli|ithal roto|ithal)\s+/, '').replace(/&/g, 've').replace(/[^a-zçğıöşü0-9]/g, '')
  }
  function hwClass(cat, k) {
    var h = cat && cat.hardware && cat.hardware[k]
    if (!h || HW_SKIP[k] || h.category === 'surme_hst') return null
    var nm = String(h.name || '')
    if (/^yerli/i.test(nm)) return 'yerli'
    if (/^ithal|^İthal/.test(nm) || /^ROTO_/.test(k)) return 'roto'
    return null
  }
  var HW_PAIR = null
  function hwPairs(cat) {
    if (HW_PAIR && HW_PAIR.cat === cat) return HW_PAIR
    var by = { yerli: {}, roto: {} }, P = { cat: cat, yerli: {}, roto: {} }
    Object.keys((cat && cat.hardware) || {}).forEach(function (k) {
      var c = hwClass(cat, k)
      if (c && !by[c][hwNorm(cat.hardware[k].name)]) by[c][hwNorm(cat.hardware[k].name)] = k
    })
    Object.keys(by.yerli).forEach(function (nk) {
      var y = by.yerli[nk], r = by.roto[nk]
      if (r) { P.roto[y] = r; P.yerli[r] = y }
    })
    Object.keys(HW_X).forEach(function (y) { P.roto[y] = HW_X[y]; P.yerli[HW_X[y]] = y })
    HW_PAIR = P
    return P
  }
  // programın varsayılan seçimiyle aynı (kaynak $v), istenen markaya göre
  function hwDefault(leaf, brand) {
    var t = brand === 'roto', o = leaf.opening
    switch (leaf.fill) {
      case 'sash': return t ? (o === 'tilt' ? 'ROTO_VASISTAS' : o === 'turn' ? 'ROTO_TEK_ACILIM' : 'ROTO_CIFT_ACILIM_GUV') : o === 'tilt' ? 'VASISTAS' : o === 'turn' ? 'YERLI_TEK_ACILIM' : 'TEK_CIFT_ACILIM'
      case 'door': return t ? 'ROTO_KAPI_KILITLI' : 'KAPI_LOK'
      case 'pair': return t ? 'ROTO_HOK_CIFT_ACILIM' : 'HOK_SET'
      case 'doorPair': return t ? 'ROTO_HOK_KAPI_KILITLI' : 'HOK_KAPI_SET'
    }
    return null
  }
  var HW_DEF = { ROTO_VASISTAS: 1, ROTO_TEK_ACILIM: 1, ROTO_CIFT_ACILIM_GUV: 1, VASISTAS: 1, YERLI_TEK_ACILIM: 1, TEK_CIFT_ACILIM: 1, ROTO_KAPI_KILITLI: 1, KAPI_LOK: 1, ROTO_HOK_CIFT_ACILIM: 1, HOK_SET: 1, ROTO_HOK_KAPI_KILITLI: 1, HOK_KAPI_SET: 1 }
  function hwTreeMap(node, fn) {
    if (!node || typeof node !== 'object') return node
    if (node.kind === 'leaf') return fn(node)
    if (Array.isArray(node.children))
      return Object.assign({}, node, { children: node.children.map(function (c) { return c && c.field ? Object.assign({}, c, { field: hwTreeMap(c.field, fn) }) : c }) })
    return node
  }
  // bir pozun kanatlarını markaya çevir (sabit, sürme, panel kapı dokunulmaz)
  function hwRebrand(pos, brand, cat) {
    if (!pos || !pos.root) return pos
    var P = hwPairs(cat)
    var root = hwTreeMap(pos.root, function (L) {
      if (L.fill === 'fixed' || L.panelModel || L.opening === 'slide' || L.opening === 'liftslide' || !hwDefault(L, 'roto')) return L
      var cur = L.hardware, nx
      if (brand === 'auto') {
        if (!cur || !HW_DEF[cur]) return L
        nx = Object.assign({}, L); delete nx.hardware; return nx
      }
      if (cur) {
        var c = hwClass(cat, cur)
        if (!c || c === brand) return L
        var to = P[brand][cur]
        if (!to) return L
        return Object.assign({}, L, { hardware: to })
      }
      return Object.assign({}, L, { hardware: hwDefault(L, brand) })
    })
    return JSON.stringify(root) === JSON.stringify(pos.root) ? pos : Object.assign({}, pos, { root: root })
  }
  // Teklif / kartlar: seri varsayılan markası + kanatlara atılan aksesuarın gerçek markası
  var HW_LBL = { roto: 'ROTO (İthal)', yerli: 'ACCADO (Yerli)' }
  // Teklifte "İthal / Yerli" yazmaz (kullanıcı 09.12: "yabancı adam için bunu görmemesi daha iyi"): yalnız teklif yazısı; katalog / Maliyet aynı
  function hwClean(s) {
    return String(s == null ? '' : s).replace(/^\s*(Yerli|İthal)\s+/i, '').replace(/\s*\((İthal|Yerli)\)/gi, '').trim()
  }
  function hwFam(def) {
    var d = String(def || '').toUpperCase()
    return /ROTO/.test(d) && !/ACCADO/.test(d) ? 'roto' : /ACCADO/.test(d) && !/ROTO/.test(d) ? 'yerli' : null
  }
  function hwBrand(def, keys, cat) {
    try {
      var fam = hwFam(def), seen = [], other = false
      ;(keys || []).forEach(function (k) {
        var c = k ? hwClass(cat, k) : null
        if (!c) return
        if (seen.indexOf(c) < 0) seen.push(c)
        if (c !== fam) other = true
      })
      if (!other) return hwClean(def)
      return seen.map(function (c) { return hwClean(HW_LBL[c]) }).join(' + ')
    } catch (e) { return hwClean(def) }
  }
  // Teklif "Aksesuar / Donanım" satırı: kanatlara atılan aksesuarların adı (kullanıcı 09.12: "aksesuarı değiştirdiğimde teklife de
  // işlensin" — satır yalnız marka + kanat yapısını yazıyordu, seçilen aksesuar görünmüyordu). Yalnız yazı; fiyat değişmez.
  function hwNames(leaves, cat) {
    try {
      var seen = []
      ;(leaves || []).forEach(function (l) {
        var k = l && l.hardwareKey
        if (!k || k === 'KAPI_3KANCA_KILIT') return // panel kapı kilidi satırda zaten ayrıca yazıyor
        var h = cat && cat.hardware ? cat.hardware[k] : null
        var nm = h && h.name ? hwClean(h.name) : '' // marka satırın başında zaten yazıyor
        if (nm && seen.indexOf(nm) < 0) seen.push(nm)
      })
      // v13.139 ek barel teklifte aksesuar adının yanında
      if ((leaves || []).some(function (l) { return brN(l, cat) > 0 })) seen.push('Ek Barel (Anahtarlı Silindir)')
      return seen.length ? ' · ' + seen.join(' + ') : ''
    } catch (e) { return '' }
  }
  // proje içinde bu serinin kanatlarına elle atılan aksesuarlar (yoksa seri varsayılanı sayılır)
  function hwBrandSeries(project, cat, sk, def) {
    var keys = [], fam = hwFam(def)
    function scan(node) {
      if (!node || typeof node !== 'object') return
      if (node.kind === 'leaf') {
        if (node.fill === 'fixed' || node.panelModel) return
        if (node.hardware) keys.push(node.hardware)
        else if (fam) keys.push(fam === 'roto' ? 'ROTO_TEK_ACILIM' : 'YERLI_TEK_ACILIM')
        return
      }
      ;(node.children || []).forEach(function (c) { scan(c && c.field) })
    }
    ;((project && project.positions) || []).forEach(function (p) {
      if (p.series === sk) scan(p.root)
      ;(p.coupledUnits || []).forEach(function (u) {
        if (u && (u.series || p.series) === sk && u.root) scan(u.root)
      })
    })
    return hwBrand(def, keys, cat)
  }
  // ---- Toplu düzenle: panjur · panjur rengi (11.12) · sineklik · denizlik · eşik · karolaj · kasa yükseltme · aksesuar rengi (kullanıcı 09.12)
  // Yalnız pozun alanlarını programın kendi panelindeki gibi değiştirir; fiyatı program hesaplar. "Değiştirme" seçili alan dokunulmaz.
  var SH_T = { monoblock: [195, 230, 'subtract', 'Monoblok 195×230'], external: [165, 165, 'subtract', 'Dıştan Alu 165×165'], hidden_lento: [300, 300, 'add', 'Gizli Lento 300×300'] }
  function extrasBulkOpen() {
    var m0 = aiModal('<div class="ozk-ai-h"><b>🧰 Toplu Düzenle</b><button data-x>✕</button></div><p class="ozk-ai-p">Proje bilgileri yükleniyor…</p>')
    m0.querySelector('[data-x]').onclick = aiClose
    var back = APP ? null : currentTab()
    ensurePJ().then(function () {
      if (back) clickTab(back)
      var pr = PJ.project
      if (!pr || !(pr.positions || []).length) return (m0.querySelector('.ozk-ai-p').textContent = 'Projede poz yok.')
      function sel(k, label, list) {
        return (
          '<label class="ozk-ai-lbl ozk-bk-f">' + label + '<select data-k="' + k + '"><option value="">— Değiştirme —</option>' +
          list
            .map(function (o) {
              return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'
            })
            .join('') +
          '</select></label>'
        )
      }
      var m = aiModal(
        '<div class="ozk-ai-h"><b>🧰 Toplu Düzenle</b><button data-x>✕</button></div>' +
          '<div class="ozk-bk-go"><button data-o="glass">🪟 Cam…</button><button data-o="color">🎨 Renk…</button><button data-o="series">🧱 Profil sistemi…</button></div>' +
          '<p class="ozk-ai-p">Seçtiğiniz özellikler işaretli pozların hepsine birden uygulanır; “Değiştirme” kalanlara dokunulmaz.</p>' +
          '<div class="ozk-bk-g">' +
          sel('un', 'Ölçü birimi (çizim + teklif, bütün proje)', [['mm', 'mm'], ['cm', 'cm'], ['in', 'İnç (in)'], ['ft', 'Feet (ft)']]) +
          sel('ng', 'Cam (camsız teklif)', [['off', 'Camsız — cam yok (teklifte None)'], ['on', 'Camlı (cam geri gelsin)']]) +
          sel('sh', 'Panjur', [['off', 'Panjur yok (kaldır)'], ['monoblock', 'Monoblok 195×230'], ['external', 'Dıştan Alu 165×165'], ['hidden_lento', 'Gizli Lento 300×300']]) +
          sel('sc', 'Panjur rengi (kutu · lamel · dikme)', [['win', 'Doğramanın dış rengiyle aynı']].concat(Object.keys((PJ.catalog || {}).colors || {}).map(function (k) {
            return [k, ((PJ.catalog.colors[k] || {}).name || k)]
          }))) +
          sel('fs', 'Sineklik', [['NONE', 'Sineklik yok (kaldır)'], ['SABIT', 'Plise Sürme Sineklik'], ['MENTESELI', 'Menteşeli Sineklik'], ['PILELI_YATAY', 'Pileli Yatay Sineklik'], ['PILELI_DIKEY', 'Pileli Dikey Sineklik']]) +
          sel('fb', 'Denizlik (Fensterbank)', [['on', 'Ekle'], ['off', 'Kaldır']]) +
          sel('th', 'Kapı eşiği (yalnız kapılarda)', [['pvc', '4 Kenar PVC Kasa Eşik'], ['alu20', '20 mm Alüminyum Düşük Eşik']]) +
          sel('mu', 'Cam içi karolaj', [['on', 'Ekle'], ['off', 'Kaldır']]) +
          sel('fx', 'Kasa yükseltme (ek profil)', [['on', 'Ekle'], ['off', 'Kaldır']]) +
          sel('hb', 'Aksesuar markası (açılır kanatlar)', [['roto', 'İthal Roto'], ['yerli', 'Yerli (Accado)'], ['auto', 'Otomatik (seri varsayılanı)']]) +
          sel('hw', 'Aksesuar / kol rengi', [['auto', 'Otomatik (renge göre)'], ['Beyaz', 'Beyaz'], ['Gümüş Gri', 'Gümüş Gri'], ['Koyu Kahve', 'Koyu Kahve']]) +
          '</div>' +
          '<div class="ozk-bk-x" data-mu-x hidden><span>Karolaj:</span> dikey <input type="number" min="0" max="6" value="1" data-mu-c> yatay <input type="number" min="0" max="6" value="2" data-mu-r> kalınlık <select data-mu-w><option value="18">18 mm</option><option value="26" selected>26 mm</option><option value="45">45 mm</option></select></div>' +
          '<div class="ozk-bk-x" data-fx-x hidden><span>Kasa yükseltme:</span> <input type="number" min="10" max="200" value="35" data-fx-s> mm · <label><input type="checkbox" data-fx-b checked> Alt</label><label><input type="checkbox" data-fx-t> Üst</label><label><input type="checkbox" data-fx-l> Sol</label><label><input type="checkbox" data-fx-r> Sağ</label> · <select data-fx-m><option value="">Ölçüden düş</option><option value="add">Ölçüye ekle</option></select></div>' +
          ppHtml(pr) +
          '<label class="ozk-ai-chk"><input type="checkbox" data-units checked> Birleşik pozların diğer birimlerine de uygula</label>' +
          '<p class="ozk-ai-p">Fiyat program tarafından yeniden hesaplanır. İşlem geri alınabilir (Ctrl+Z).</p>' +
          '<div class="ozk-ai-f"><span data-msg></span><button class="ozk-ai-go" data-apply>Seçili pozlara uygula</button></div>',
      )
      m.querySelector('[data-x]').onclick = aiClose
      var pp = ppWire(m)
      m.querySelector('.ozk-bk-go').onclick = function (e) {
        var b = e.target.closest('[data-o]')
        if (!b) return
        var o = b.getAttribute('data-o')
        aiClose()
        if (o === 'glass') glassBulkOpen()
        else if (o === 'color') colorBulkOpen()
        else seriesBulkOpen()
      }
      function v(k) {
        return m.querySelector('[data-k="' + k + '"]').value
      }
      m.querySelector('.ozk-bk-g').addEventListener('change', function () {
        m.querySelector('[data-mu-x]').hidden = v('mu') !== 'on'
        m.querySelector('[data-fx-x]').hidden = v('fx') !== 'on'
      })
      m.querySelector('[data-apply]').onclick = async function () {
        if (roBlock()) return
        var V = { ng: v('ng'), sh: v('sh'), sc: v('sc'), fs: v('fs'), fb: v('fb'), th: v('th'), mu: v('mu'), fx: v('fx'), hw: v('hw'), hb: v('hb') }
        var UN = v('un')
        var anyPos = Object.keys(V).some(function (k) {
          return V[k]
        })
        if (!anyPos && !UN) return toast('Değiştirilecek bir özellik seçin')
        // ölçü birimi pozlara değil ayara yazılır (poz seçimine bakılmaz)
        if (UN) setUnit(UN)
        if (!anyPos) {
          aiClose()
          return toast('Ölçü birimi: ' + (UN === 'in' ? 'İnç' : UN === 'ft' ? 'Feet' : UN))
        }
        if (!pp.n()) return toast('Önce en az bir poz seçin')
        var units = m.querySelector('[data-units]').checked
        function num(sel, d, lo, hi) {
          var x = parseInt(m.querySelector(sel).value, 10)
          return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d
        }
        var MU = { cols: num('[data-mu-c]', 1, 0, 6), rows: num('[data-mu-r]', 2, 0, 6), widthMm: num('[data-mu-w]', 26, 18, 45) }
        var FX = { size: num('[data-fx-s]', 35, 10, 200), bottom: m.querySelector('[data-fx-b]').checked, top: m.querySelector('[data-fx-t]').checked, left: m.querySelector('[data-fx-l]').checked, right: m.querySelector('[data-fx-r]').checked, mode: m.querySelector('[data-fx-m]').value === 'add' ? 'add' : void 0 }
        // own = birleşik birim: yalnız kendi değeri olan alanlar değişir (yoksa ana pozdan alır)
        function patch(x, own) {
          var y = Object.assign({}, x)
          function has(k) {
            return !own || Object.prototype.hasOwnProperty.call(x, k)
          }
          if (V.sh && has('shutter')) {
            var s0 = x.shutter || {}
            if (V.sh === 'off') y.shutter = Object.assign({}, s0, { enabled: false })
            else if (!(s0.enabled && s0.type === V.sh)) {
              var t = SH_T[V.sh]
              y.shutter = Object.assign({}, s0, { enabled: true, type: V.sh, boxHeight: t[0], boxDepth: t[1], mode: t[2] })
            }
          }
          // yalnız panjuru olan pozlarda; kaldırılmış panjura renk yazılmaz
          if (V.sc && has('shutter') && y.shutter && typeof y.shutter === 'object' && y.shutter.enabled) {
            var shc2 = V.sc === 'win' ? x.colorOutside || x.color || 'WHITE' : V.sc
            y.shutter = Object.assign({}, y.shutter, { boxColor: shc2, slatColor: shc2, guideColor: shc2 })
          }
          if (V.fs && has('flyscreen')) y.flyscreen = Object.assign({}, typeof x.flyscreen === 'object' && x.flyscreen ? x.flyscreen : {}, { type: V.fs })
          if (V.fb && has('fensterbank')) y.fensterbank = Object.assign({}, x.fensterbank || {}, { enabled: V.fb === 'on' })
          if (V.th && has('threshold')) y.threshold = V.th
          if (V.mu && has('muntin')) {
            var m0 = typeof x.muntin === 'object' && x.muntin ? x.muntin : {}
            y.muntin = V.mu === 'on' ? Object.assign({}, m0, MU, { enabled: true }) : Object.assign({}, m0, { enabled: false })
            if (x.muntinPanes) y.muntinPanes = undefined
          }
          if (V.fx && has('frameExt')) y.frameExt = V.fx === 'on' ? Object.assign({}, x.frameExt || {}, FX, { enabled: true }) : Object.assign({}, x.frameExt || {}, { enabled: false })
          if (V.hw && has('techSpecs')) {
            var ts = Object.assign({}, x.techSpecs || {})
            if (V.hw === 'auto') {
              ts.hardwareColorAuto = true
              ts.hardwareColorPreset = hwRule(x.color || 'WHITE')
            } else {
              ts.hardwareColorAuto = false
              ts.hardwareColorPreset = V.hw
            }
            y.techSpecs = ts
          }
          if (V.hb && (!own || x.root)) y = hwRebrand(y, V.hb, PJ.catalog || {})
          if (V.ng && !own) {
            if (V.ng === 'off') y.noGlass = true
            else delete y.noGlass
          }
          return y
        }
        var changed = 0
        await ensurePJ()
        var __ap = function (cur) {
          changed = 0
          var positions = (cur.positions || []).map(function (p, i) {
            if (!pp.has(p, i)) return p
            var q = patch(p, false)
            if (units && Array.isArray(p.coupledUnits))
              q.coupledUnits = p.coupledUnits.map(function (u) {
                return u ? patch(u, true) : u
              })
            if (JSON.stringify(q) !== JSON.stringify(p)) changed++
            return q
          })
          return Object.assign({}, cur, { positions: positions })
        }
        __ap(PJ.project)
        editPJ(__ap)
        aiClose()
        toast('Toplu düzenleme: ' + changed + ' poz güncellendi')
      }
    })
  }


  /* ============================================= OIE ERP KÖPRÜSÜ (6.2) =============================================
     PenCAD, OIE içinde (iframe) açıldığında:
       · giriş yapan kişi = çizen (👤 seçimi gizlenir)
       · proje her değişiklikte birkaç saniye sonra ERP'ye otomatik taslak olarak kaydedilir (pcd_projects)
       · Projeler sekmesinde ERP projeleri (kim çizdi, son düzenleyen, durum) listelenir, açılır
       · "Satış oldu" → malzeme ihtiyacı depoya bildirilir, stok kontrolü, eksikler için satın alma talebi
     Tüm veritabanı işlemleri üst pencere (OIE) tarafından, kullanıcının kendi oturumu ve RLS ile yapılır. */
  var ERP = { on: false, pending: {}, seq: 0, lastSig: '', saveT: 0, savedAt: 0, status: '' }
  // v13.172 Vinesso Saha uygulaması: Vinesso tam sayfa açılır (çerçeve yok — yazdır / PDF düzgün çalışsın), ERP köprüsü aynı
  // sayfadaki window.OZK_HOST'tur (OIE saha/host.js: aynı ERP işleyicileri + internetsiz kuyruk). Mesajlar ERP'dekiyle birebir aynı.
  function inErp() {
    if (window.OZK_HOST) return true
    try {
      return window.parent && window.parent !== window
    } catch (e) {
      return false
    }
  }
  // Çerçeve blob: ya da srcdoc ile açılabilir (Android); srcdoc'ta location.origin 'null' olur → belgenin kökeni
  function ERP_ORIGIN() {
    return window.origin && window.origin !== 'null' ? window.origin : location.origin
  }
  function erpCall(type, payload, ms) {
    return new Promise(function (res, rej) {
      if (!ERP.on) return rej(new Error('ERP bağlantısı yok'))
      var id = ++ERP.seq
      ERP.pending[id] = { res: res, rej: rej }
      if (window.OZK_HOST)
        Promise.resolve()
          .then(function () {
            return window.OZK_HOST.call(type, Object.assign({ type: type, reqId: id }, payload || {}))
          })
          .then(
            function (r) {
              erpMsg({ reqId: id, result: r })
            },
            function (e) {
              erpMsg({ reqId: id, error: (e && (e.message || e.details)) || 'Hata' })
            },
          )
      else window.parent.postMessage(Object.assign({ type: type, reqId: id }, payload || {}), ERP_ORIGIN())
      setTimeout(function () {
        if (ERP.pending[id]) {
          delete ERP.pending[id]
          rej(new Error('ERP yanıt vermedi'))
        }
      }, ms || 20000)
    })
  }
  // Projeler'de "Aç" → doğrudan Çizim sekmesi (kullanıcı 11.12)
  function goDraw() {
    setTimeout(function () {
      clickNav(/^Çizim/)
    }, 200)
  }
  function erpOpen(lid, after) {
    ERP.openReq = true
    // ERP → Teklifler → Düzenle: o projeyi çizimde aç (açık proje önce kaydedilir)
    saveNow()
    erpCall('pcd:load', { localId: lid })
      .then(function (pj) {
        if (!pj) return toast('Proje ERP\'de bulunamadı')
        ensurePJ().then(function () {
          ERP.conflict = null
          hideConflict()
          ERP.adoptAt = Date.now()
          ERP.adoptOnce = 1
          PJ.load(pj)
          setTimeout(function () {
            clickNav(/^Çizim/)
          }, 200)
          // v13.135: ERP Teklifler'de "Satışa döndü" seçildi → proje açılır açılmaz Satış oldu penceresi (satış + depo + üretim paketi)
          if (after === 'sold') {
            var t0 = Date.now()
            ;(function wait() {
              var cur = null
              try {
                cur = APP && APP.getProject()
              } catch (e) {}
              if ((!cur || cur.id !== lid) && Date.now() - t0 < 8000) return setTimeout(wait, 200)
              setTimeout(soldFlow, 400)
            })()
            return toast('Teklif satışa döndü — satışı onayla, depo ve üretime gitsin')
          }
          toast('Teklif açıldı — düzenlemeye devam edebilirsin')
        })
      })
      .catch(function (e) {
        toast('Açılamadı: ' + e.message)
      })
  }
  window.addEventListener('message', function (ev) {
    if (ev.origin !== ERP_ORIGIN() || ev.source !== window.parent || window.OZK_HOST) return
    erpMsg(ev.data || {})
  })
  function erpMsg(d) {
    d = d || {}
    if (d.type === 'oie:init') {
      ERP.saha = !!d.saha
      ERP.on = true
      var pre = users().map(function (u) {
        return u.name
      })
      if (d.user && d.user.name) ERP_USER = { id: 'erp_' + (d.user.id || ''), name: d.user.name, phone: d.user.phone || '', email: d.user.email || '', erp: true }
      if (ERP_USER) fixOpenDrawn(pre)
      document.documentElement.setAttribute('data-ozk-erp', '1')
      ERP.market = d.market === 'domestic' ? 'domestic' : 'export'
      document.documentElement.setAttribute('data-ozk-market', ERP.market)
      if (isDom()) domEnsure()
      var ub = document.querySelector('#ozk-theme-ui [data-user]')
      if (ub) ub.style.display = 'none'
      erpBadge()
      scheduleSave(true)
      setTimeout(pendingReqsToast, 2500)
      return
    }
    if (d.type === 'oie:presence') return onPresence(d)
    if (d.type === 'oie:takeover-req') return onTakeoverReq(d)
    if (d.type === 'oie:takeover-rep') return onTakeoverRep(d)
    // F5 sonrası (kullanıcı 09.12: "vinessocad de f5 yaptığım zaman beni erp ana sayfadan başlatıyor"): ERP Vinesso'yu yeniden
    // açar ve son açık projeyi söyler. Yüklü proje zaten oysa yeniden yüklenmez (yerel son hâl kaybolmasın), yalnız çizime geçilir.
    if (d.type === 'oie:resume' && d.localId) {
      ERP.openReq = true
      var rt0 = Date.now()
      ;(function rgo() {
        var cur = null
        try {
          cur = APP && APP.getProject()
        } catch (e) {}
        if (!cur && Date.now() - rt0 < 6000) return setTimeout(rgo, 200)
        if (cur && cur.id === d.localId) {
          clickNav(/^Çizim/)
          toast('Kaldığın yerden devam')
          return
        }
        erpOpen(d.localId)
      })()
      return
    }
    if (d.type === 'oie:open' && d.localId) {
      erpOpen(d.localId, d.sold ? 'sold' : '')
      return
    }
    if (d.reqId && ERP.pending[d.reqId]) {
      var p = ERP.pending[d.reqId]
      delete ERP.pending[d.reqId]
      if (d.error) p.rej(new Error(d.error))
      else p.res(d.result)
    }
  }
  function projectSummary(pr) {
    var c = pr.commercial || {}
    var total = 0
    try {
      if (OZKV.calcTotals && APP) {
        // hesap EUR tabanlıdır; teklifte görünen tutar = genel toplam × teklif para birimi kuru
        var cat0 = APP.getCatalog()
        total = OZKV.calcTotals(pr.positions, cat0, c, APP.getSettings(), pr.priceOverrides || {}).grand * (((cat0 && cat0.exchangeRates) || {})[c.currency || 'EUR'] || 1)
      }
    } catch (e) {}
    return {
      title: pr.projectName || '',
      quote_no: pr.quoteNo || '',
      customer: (pr.customer && (pr.customer.company || pr.customer.name)) || '',
      country: (pr.customer && pr.customer.country) || '',
      currency: c.currency || 'EUR',
      total: Math.round(total * 100) / 100,
      positions: (pr.positions || []).length,
    }
  }
  // Otomatik taslak: değişiklikten 4 sn sonra, sayfa gizlenince / kapanırken hemen
  function scheduleSave(now) {
    if (!ERP.on || !APP) return
    // kısma (throttle): uygulama sık yeniden çizse de kayıt en geç 4 sn içinde yapılır
    if (ERP.saveT && !now) return
    clearTimeout(ERP.saveT)
    ERP.saveT = setTimeout(
      function () {
        ERP.saveT = 0
        saveNow()
      },
      now ? 300 : 1000,
    )
  }
  function curSig(pr, status) {
    return (status || '') + '|' + JSON.stringify(pr)
  }
  function saveNow(status, force) {
    if (!ERP.on || !APP) return Promise.resolve()
    if (ERP.conflict && !force) return Promise.resolve() // başkasının değişikliği bekliyor: kullanıcı karar verene kadar yazma
    if (ERP.ro) return Promise.resolve() // çizimde başkası var: salt bakış, kayıt yok
    var pr
    try {
      pr = APP.getProject()
    } catch (e) {
      return Promise.resolve()
    }
    if (!pr || !pr.id) return Promise.resolve()
    // proje yeni açıldıysa önce ERP'deki hâliyle karşılaştırılsın (2 sn içinde), sonra kaydedilsin
    if (pr.id !== ERP.openId && !force && !status) {
      checkOpened()
      return Promise.resolve()
    }
    var json = JSON.stringify(pr)
    var sig = (status || '') + '|' + json // tam karşılaştırma: tek rakam değişse de kaydedilir
    if (ERP.adoptAt && Date.now() - ERP.adoptAt < 1500) {
      // ERP'den yeni yüklenen hâl (1,5 sn içinde): aynısını geri yazma (son düzenleyen yanlış görünmesin).
      // Süre sınırlı: yüklemeden sonra yapılan gerçek değişiklik her zaman kaydedilir.
      ERP.lastSig = sig
      return Promise.resolve()
    }
    if (sig === ERP.lastSig && !force) return Promise.resolve()
    // kayıtlar sırayla gider: eski veri yenisinin üstüne yazılmasın
    if (ERP.inFlight && !force) {
      ERP.again = true
      return Promise.resolve()
    }
    ERP.inFlight = true
    ERP.lastSig = sig
    ERP.status = 'kaydediliyor'
    erpBadge()
    return erpCall('pcd:save', { localId: pr.id, project: JSON.parse(json), summary: projectSummary(pr), status: status || null, force: !!force })
      .then(function (res) {
        if (res && res.locked) {
          ERP.status = 'ok'
          erpBadge()
          if (!ERP.lock) enterLock(res)
          return
        }
        if (res && res.conflict) {
          ERP.lastSig = ''
          ERP.status = 'çakışma'
          showConflict(res)
          erpBadge()
          return
        }
        ERP.conflict = null
        hideConflict()
        ERP.status = 'ok'
        ERP.savedAt = Date.now()
        erpBadge()
        try {
          window.dispatchEvent(new Event('ozk:erp-saved'))
        } catch (e) {}
      })
      .catch(function (e) {
        ERP.lastSig = ''
        ERP.status = 'hata'
        erpBadge(e.message)
      })
      .then(function () {
        ERP.inFlight = false
        if (ERP.again) {
          ERP.again = false
          saveNow()
        }
      })
  }
  // ERP'deki en son hâli aç (başkasının değişikliği)
  function loadLatest(msg) {
    var pr = APP && APP.getProject()
    if (!pr) return Promise.resolve()
    return erpCall('pcd:load', { localId: pr.id }).then(function (pj) {
      if (!pj) return
      ERP.conflict = null
      ERP.adoptAt = Date.now()
      ERP.adoptOnce = 1
      hideConflict()
      ensurePJ().then(function () {
        PJ.load(pj)
        setTimeout(function () {
          try {
            ERP.lastSig = curSig(APP.getProject())
          } catch (e) {}
        }, 300)
        if (msg) toast(msg)
      })
    })
  }
  // Üst uyarı şeritleri (çizimde biri var / başkası değiştirdi) ekranı kaplamasın: 6 sn sonra küçük hapa döner
  function autoMini(el) {
    if (!el) return
    clearTimeout(el.__miniT)
    el.classList.remove('mini')
    el.__miniT = setTimeout(function () {
      el.classList.add('mini')
    }, 6000)
    if (!el.__miniBound) {
      el.__miniBound = true
      el.addEventListener('click', function (e) {
        if (el.classList.contains('mini')) {
          e.stopPropagation()
          autoMini(el)
        }
      })
    }
  }
  function showConflict(c) {
    ERP.conflict = c
    var b = document.getElementById('ozk-conflict')
    if (!b) {
      b = document.createElement('div')
      b.id = 'ozk-conflict'
      b.className = 'ozk-no-print'
      document.body.appendChild(b)
    }
    b.innerHTML =
      '<b>⚠ ' + esc(c.by) + ' bu projeyi ' + esc(c.at) + '\'de değiştirdi.</b><span>Senin son değişikliklerin henüz kaydedilmedi. Hangisi kalsın?</span>' +
      '<button data-theirs>' + esc(c.by) + '\'nin hâlini aç</button><button data-mine>Benimkini kaydet</button><small>İkisi de Hareketler\'de saklanır.</small>'
    b.querySelector('[data-theirs]').onclick = function () {
      loadLatest(c.by + '\'nin son hâli açıldı')
    }
    b.querySelector('[data-mine]').onclick = function () {
      saveNow(null, true)
    }
    autoMini(b)
  }
  function hideConflict() {
    var b = document.getElementById('ozk-conflict')
    if (b) b.remove()
  }
  // 20 sn'de bir: açık projeyi başkası güncellediyse — benim kaydedilmemiş değişikliğim yoksa kendiliğinden yükle, varsa sor
  setInterval(function () {
    if (!ERP.on || !APP || ERP.conflict || document.hidden) return
    var pr
    try {
      pr = APP.getProject()
    } catch (e) {
      return
    }
    if (!pr || !pr.id) return
    erpCall('pcd:check', { localId: pr.id })
      .then(function (r) {
        var acc = r && r.access
        if (acc && pr.id === ERP.openId) {
          ERP.acc = acc
          if (ERP.lock && acc.canEdit) {
            if (ERP.holder && ERP.holder.uid) gotHandoff(ERP.holder.uid)
            return exitLock('Artık bu çizimi düzenleyebilirsin')
          }
          if (!ERP.lock && acc.canEdit === false) {
            enterLock(acc)
            return toast('Düzenleme iznin bitti — çizim sahibine döndü')
          }
        }
        if (!r || !r.changed) return
        var clean = ERP.ro || curSig(APP.getProject()) === ERP.lastSig
        if (ERP.ro) return loadLatest()
        if (clean) loadLatest(r.by + ' projeyi güncelledi (' + r.at + ') — en son hâl yüklendi')
        else showConflict(r)
      })
      .catch(function () {})
  }, 20000)
  // her 5 sn: değişiklik varsa kaydet (uygulama her değişiklikte bize haber vermediği için)
  setInterval(function () {
    if (ERP.on && APP) saveNow()
  }, 1500)
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) saveNow()
  })
  window.addEventListener('pagehide', function () {
    saveNow()
  })
  function erpBadge(err) {
    var b = document.getElementById('ozk-erp')
    if (!ERP.on) return
    if (!document.body) return document.addEventListener('DOMContentLoaded', function () { erpBadge(err) })
    if (!b) {
      b = document.createElement('div')
      b.id = 'ozk-erp'
      b.className = 'ozk-no-print'
      document.body.appendChild(b)
    }
    var t =
      ERP.status === 'kaydediliyor'
        ? '☁ Kaydediliyor…'
        : ERP.status === 'çakışma'
          ? '⚠ Başkası değiştirdi — seçim bekleniyor'
          : ERP.status === 'hata'
          ? '⚠ ERP\'ye kaydedilemedi' + (err ? ': ' + err : '')
          : ERP.savedAt
            ? '☁ Taslak kaydedildi ' + new Date(ERP.savedAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
            : '☁ ERP'
    b.textContent = t
    b.setAttribute('data-s', ERP.status || '')
    // sürekli görünmesin: "kaydediliyor" hiç gösterilmez, "kaydedildi" 1,8 sn görünüp kaybolur; hata / çakışma kalır
    clearTimeout(ERP.badgeT)
    var stay = false // hiçbiri ekranda kalmaz; çakışmada sağ üstteki küçük uyarı hapı yeter
    if (ERP.status === 'kaydediliyor' && !b.classList.contains('show')) return
    b.classList.add('show')
    if (!stay)
      ERP.badgeT = setTimeout(function () {
        b.classList.remove('show')
      }, 1800)
  }
  // Malzeme ihtiyacı: kesim parçaları (profil + çelik) → stok kodu + renk bazında boy sayısı
  function materialNeeds(pr) {
    var cat = APP.getCatalog(),
      st = APP.getSettings()
    var t = OZKV.calcTotals(pr.positions, cat, pr.commercial || {}, st, pr.priceOverrides || {})
    var g = {}
    ;(t.lines || []).forEach(function (l) {
      var q = Math.max(1, Math.round((l.pos && l.pos.qty) || 1))
      ;(l.pieces || []).forEach(function (pc) {
        if (!pc || !pc.code || !(pc.length > 0)) return
        var k = pc.code + '|' + (pc.colorLabel || '')
        var e = g[k] || (g[k] = { code: pc.code, name: pc.name || pc.code, color: pc.colorLabel || '', unit: 'boy', mm: 0, pieces: 0, kind: pc.category || '' })
        e.mm += pc.length * (pc.qty || 1) * q
        e.pieces += (pc.qty || 1) * q
      })
    })
    return Object.keys(g).map(function (k) {
      var e = g[k]
      return { code: e.code, name: e.name, color: e.color, unit: 'boy', qty: Math.ceil((e.mm * 1.05) / 6000), total_mm: Math.round(e.mm), pieces: e.pieces, kind: e.kind }
    })
  }
  function money(v, cur) {
    try {
      return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: cur || 'EUR', maximumFractionDigits: 2 }).format(+v || 0)
    } catch (e) {
      return (+v || 0).toFixed(2) + ' ' + (cur || '')
    }
  }
  // Satış oldu: önce ERP'ye satış (müşteri kartı + satışı yapanın hanesi + satış efekti), sonra depo / satın alma
  function soldFlow() {
    if (!ERP.on) return toast('Satış bildirimi yalnız OIE ERP içinde çalışır')
    var pr = APP.getProject()
    var sm = projectSummary(pr),
      cu = pr.customer || {}
    var m0 = aiModal('<div class="ozk-ai-h"><b>🏭 Satış oldu</b><button data-x>✕</button></div><p class="ozk-ai-p">Satış ekibi bilgisi alınıyor…</p>')
    m0.querySelector('[data-x]').onclick = aiClose
    erpCall('pcd:team', { localId: pr.id, market: ERP.market || 'export' })
      .then(function (t) {
        var okCur = ['USD', 'EUR', 'TRY'].indexOf(sm.currency) >= 0
        var team = (t && t.team) || []
        var opts = team
          .map(function (u) {
            return '<option value="' + esc(u.id) + '"' + (u.id === t.me.id ? ' selected' : '') + '>' + esc(u.name) + '</option>'
          })
          .join('')
        var html =
          '<div class="ozk-ai-h"><b>🏭 Satış oldu — ERP\'ye kaydet</b><button data-x>✕</button></div>' +
          (t && t.saleId
            ? '<p class="ozk-ai-p">Bu proje ERP\'de zaten satış olarak kayıtlı (' + esc(t.saleId) + '). Yalnız depo kontrolü yenilenecek.</p>'
            : '<p class="ozk-ai-p">Satış ERP\'deki ' + (isDom() ? 'Yurt içi' : 'İhracat') + ' satışlarına yazılır, müşteri kartı yoksa açılır, satış efekti herkeste çalar. Tutar teklifte görünen genel toplamdır.</p>') +
          '<div class="ozk-sale-grid">' +
          '<label>Müşteri<b>' + esc(cu.company || cu.name || '—') + '</b><small>' + esc([cu.name && cu.company ? cu.name : '', cu.country].filter(Boolean).join(' · ')) + '</small></label>' +
          '<label>Tutar<b>' + esc(money(sm.total, sm.currency)) + '</b><small>#' + esc(pr.quoteNo || '') + ' · ' + esc(sm.positions) + ' poz</small></label>' +
          '<label>Satışı yapan<select data-seller' + (t.admin ? '' : ' disabled') + '>' + opts + '</select><small>' + (t.admin ? 'Satış seçilen kişinin hanesine yazılır' : 'Satış senin hanene yazılır') + '</small></label>' +
          '</div>' +
          (!okCur && !(t && t.saleId) ? '<p class="ozk-ai-p" style="color:#b45309">ERP satışları yalnız USD / EUR / TRY ile kaydedilir. Teklif para birimi ' + esc(sm.currency) + ' — ERP\'ye satış yazılmadan yalnız depo kontrolü yapılır.</p>' : '') +
          (!(cu.company || cu.name) ? '<p class="ozk-ai-p" style="color:#b45309">Müşteri adı boş — önce müşteri bilgilerini gir.</p>' : '') +
          '<p class="ozk-ai-p">📦 Satışla birlikte <b>satış paketi</b> gider: depoya aksesuar / kol / menteşe ve tahliye kapakları / panjur / sineklik paketleme listesi, üretime kesim paketi (ölçüler, gereklilikler, optimizasyon). Üretim, müşteri imzalı çizim yüklenince kesime başlar.</p>' +
          (t && t.saleId ? '<label class="ozk-ai-p" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-keep> Müşteri imzası geçerli kalsın (ölçüler / gereklilikler değişmediyse)</label>' : '') +
          '<div class="ozk-ai-f"><span></span><button class="ozk-ai-go" data-go' + (!(cu.company || cu.name) ? ' disabled' : '') + '>' + (t && t.saleId ? 'Depo kontrolü + satış paketini yenile' : '✔ Satışı kaydet, depoya ve üretime gönder') + '</button></div>'
        var m1 = aiModal(html)
        m1.querySelector('[data-x]').onclick = aiClose
        m1.querySelector('[data-go]').onclick = function () {
          var sel = m1.querySelector('[data-seller]'),
            u =
              team.filter(function (x) {
                return sel && x.id === sel.value
              })[0] || t.me
          var sale =
            okCur && !(t && t.saleId)
              ? {
                  amount: sm.total,
                  currency: sm.currency,
                  customer: cu.company || cu.name,
                  country: cu.country || '',
                  customer_address: cu.address || '',
                  contact_name: cu.company ? cu.name || '' : '',
                  contact_email: cu.email || '',
                  contact_phone: cu.phone || '',
                  tax_no: cu.taxNo || cu.vat || '',
                  project_name: ['Vinesso CAD', pr.quoteNo ? '#' + pr.quoteNo : '', pr.projectName || ''].filter(Boolean).join(' '),
                  notes: 'Vinesso CAD projesi · ' + sm.positions + ' poz',
                  seller_id: u.id,
                  seller_name: u.name,
                  seller_email: u.email,
                }
              : null
          var kp = m1.querySelector('[data-keep]')
          soldRun(pr, sale, !!(kp && kp.checked))
        }
      })
      .catch(function (e) {
        m0.querySelector('.ozk-ai-p').textContent = 'Hata: ' + e.message
      })
  }
  function soldRun(pr, sale, keepSign) {
    var needs
    try {
      needs = materialNeeds(pr)
    } catch (e) {
      return toast('Malzeme listesi çıkarılamadı: ' + e.message)
    }
    var m = aiModal('<div class="ozk-ai-h"><b>✔ Satış oldu — depo kontrolü</b><button data-x>✕</button></div><p class="ozk-ai-p">Kaydediliyor, depo stoğu kontrol ediliyor…</p>')
    m.querySelector('[data-x]').onclick = aiClose
    saveNow('quoted')
      .then(function () {
        return erpCall('pcd:sold', { localId: pr.id, needs: needs, sale: sale, market: ERP.market || 'export' })
      })
      .then(function (res) {
        var rows = Array.isArray(res) ? res : (res && res.rows) || []
        var saleLine = res && res.saleId ? (res.created ? '✔ ERP\'ye satış kaydedildi (' + esc(res.saleId) + '), müşteri kartı bağlandı. ' : 'ERP\'deki satış: ' + esc(res.saleId) + '. ') : res && res.saleError ? '<b style="color:#b91c1c">ERP satışı yazılamadı: ' + esc(res.saleError) + '</b> ' : ''
        var short = rows.filter(function (r) {
          return r.shortage > 0
        })
        var html =
          '<div class="ozk-ai-h"><b>✔ Satış kaydedildi — depo durumu</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">' + saleLine + 'Satın Alma & Depo ekibine bildirim gitti. Boy sayısı: kesim uzunluğu + %5 fire, 6 m boy üzerinden tahminidir.</p>' +
          '<div class="ozk-ai-tw"><table class="ozk-ai-t"><thead><tr><th>Stok kodu</th><th>Profil</th><th>Renk</th><th>Gereken</th><th>Depoda</th><th>Eksik</th></tr></thead><tbody>' +
          rows
            .map(function (r) {
              return '<tr class="' + (r.shortage > 0 ? 'bad' : '') + '"><td><code>' + esc(r.code) + '</code></td><td>' + esc(r.product_name || r.name || '') + (r.product_id ? '' : ' <small>(depoda tanımlı değil)</small>') + '</td><td>' + esc(r.color || '') + '</td><td>' + esc(r.needed) + ' ' + esc(r.unit || '') + '</td><td>' + esc(r.available) + '</td><td><b>' + esc(r.shortage) + '</b></td></tr>'
            })
            .join('') +
          '</tbody></table></div>' +
          '<div class="ozk-ho" data-ho><b>📦 Satış paketi</b> hazırlanıyor… (çizimler, aksesuar listesi, kesim optimizasyonu)</div>' +
          '<div class="ozk-ai-f"><span data-msg>' + (short.length ? short.length + ' kalem eksik' : 'Tüm malzeme depoda var') + '</span>' +
          (short.length ? '<button class="ozk-ai-go" data-pr>Eksikler için Satın Alma talebi aç</button>' : '') +
          '</div>'
        var m2 = aiModal(html)
        m2.querySelector('.ozk-ai-box').classList.add('wide')
        m2.querySelector('[data-x]').onclick = aiClose
        handoffRun(pr, keepSign, m2.querySelector('[data-ho]'))
        var b = m2.querySelector('[data-pr]')
        if (b)
          b.onclick = function () {
            b.disabled = true
            erpCall('pcd:purchase', { localId: pr.id })
              .then(function (no) {
                m2.querySelector('[data-msg]').textContent = 'Satın alma talebi açıldı' + (no ? ': ' + no : '')
              })
              .catch(function (e) {
                b.disabled = false
                m2.querySelector('[data-msg]').textContent = 'Hata: ' + e.message
              })
          }
      })
      .catch(function (e) {
        m.querySelector('.ozk-ai-p').textContent = 'Hata: ' + e.message
      })
  }
  /* ---- Satış paketi (v13.65): depo paketleme listesi + üretim kesim paketi + müşteri imzalı çizim ----
     "net imzalı çizim: müşteri ölçüleri, fiyatı, gereklilikleri teyit ediyor; satın alma da üretim de o çizime göre devam ediyor" */
  var OPEN_TR = { turn: 'Açılır', tiltturn: 'Açılır-Vasistas', tilt: 'Vasistas', slide: 'Sürme', liftslide: 'Kaldır-Sür', fold: 'Katlanır', fixed: 'Sabit' }
  function hoNum(v, d) {
    var n = +v
    return isFinite(n) ? Math.round(n * (d || 1)) / (d || 1) : 0
  }
  function hoName(map, k) {
    var o = map && map[k]
    return o ? o.name || o.label || k : k || ''
  }
  // Teklif sayfasındaki poz çizimleri (fiyat yok; yalnız çizim). Sayfa açık değilse bir anlığına açılır.
  async function hoSvgs() {
    function grab() {
      var sheet = document.querySelector('.print-sheet:not(.print-only)'),
        out = []
      if (!sheet) return null
      var list = Array.prototype.slice.call(sheet.children).filter(function (d) {
        return d.classList.contains('space-y-4')
      })[0]
      if (!list) return null
      Array.prototype.slice.call(list.children).forEach(function (card) {
        var sv = card.querySelector('svg'),
          h = sv ? sv.outerHTML : ''
        if (h && h.indexOf('xmlns=') < 0) h = h.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
        out.push(h.length > 400000 ? '' : h)
      })
      return out
    }
    var r = grab()
    if (r) return r
    try {
      if (clickNav(/^(Müşteri )?Teklif/)) {
        await sleep(1200)
        r = grab()
      }
    } catch (e) {}
    return r || []
  }
  var DRAIN_TR = [
    [DRAIN.white, 'Beyaz'],
    [DRAIN.anthracite, 'Antrasit'],
    [DRAIN.brown, 'Koyu Kahve'],
    [DRAIN.black, 'Siyah'],
  ]
  function drainName(col) {
    var d = drainColor(col && col.fill, col && /wood|ahşap|meşe|oak|ceviz|walnut/i.test((col.key || '') + ' ' + (col.name || '') + ' ' + (col.category || '')))
    for (var i = 0; i < DRAIN_TR.length; i++) if (DRAIN_TR[i][0] === d) return DRAIN_TR[i][1]
    return 'Beyaz'
  }
  function slimGroup(g) {
    return {
      cat: g.category || '',
      code: g.code || '',
      name: g.name || '',
      color: g.colorName || '',
      barLength: g.barLength || 6000,
      bars: (g.bars || []).slice(0, 400).map(function (b) {
        return {
          u: hoNum(b.used),
          w: hoNum(b.waste),
          c: (b.cuts || []).slice(0, 80).map(function (c) {
            return [hoNum(c.length), String(c.label || '').slice(0, 80), String(c.angle || ''), c.posIndex == null ? null : c.posIndex]
          }),
        }
      }),
      net: hoNum(g.netMeters, 100),
      gross: hoNum(g.grossMeters, 100),
      eff: hoNum(g.efficiencyPercent, 10),
      offcuts: (g.reusableOffcuts || []).slice(0, 50),
    }
  }
  async function handoffPayload(pr) {
    var cat = APP.getCatalog(),
      st = APP.getSettings()
    var t = OZKV.calcTotals(pr.positions, cat, pr.commercial || {}, st, pr.priceOverrides || {})
    var od = OZKV.orderData(t, cat, st)
    var svgs = await hoSvgs()
    var caps = {},
      drains = {},
      units = 0,
      cIn = {},
      cOut = {},
      ser = {},
      gl = {},
      positions = [],
      picks = []
    function addTo(map, color, n, note) {
      var e = map[color] || (map[color] = { qty: 0, notes: {} })
      e.qty += n
      e.notes[note] = (e.notes[note] || 0) + n
    }
    ;(t.lines || []).forEach(function (l, i) {
      var p = l.pos || {},
        q = Math.max(1, Math.round(p.qty) || 1),
        lab = OZKV.pozLabel(p, i)
      units += q
      var opens = {},
        unitInfo = []
      try {
        OZKV.units(p, cat).units.forEach(function (u) {
          var up = u.unitPos || p,
            g = u.geo || {}
          ;(g.sashes || []).forEach(function (sh) {
            if (!sh.active) return
            var o = (sh.door ? 'Kapı ' : '') + (OPEN_TR[sh.opening] || sh.opening || '') + (sh.hinge === 'left' ? ' (sol)' : sh.hinge === 'right' ? ' (sağ)' : '')
            opens[o] = (opens[o] || 0) + 1
            if (sh.opening === 'turn' || sh.opening === 'tiltturn') addTo(caps, OZKV.hwColor(up.techSpecs || p.techSpecs, up.color || p.color) || 'Beyaz', (sh.door ? 3 : 2) * q, lab)
          })
          if (up.threshold !== 'alu20' && g.W > 300) addTo(drains, drainName(cat.colors[up.colorOutside || up.color]), Math.max(2, Math.round(g.W / 650)) * q, lab)
          if (u.label && u.label !== 'Ana Birim') unitInfo.push(u.label + ' ' + Math.round(g.W_total || g.W || 0) + '×' + Math.round(g.H_total || g.H || 0))
        })
      } catch (e) {}
      var ci = hoName(cat.colors, p.color),
        co = hoName(cat.colors, p.colorOutside || p.color),
        sn = hoName(cat.series, p.series),
        gn = hoName(cat.glasses, p.glass)
      cIn[ci] = 1
      cOut[co] = 1
      ser[sn] = 1
      gl[gn] = 1
      var extra = []
      if (p.shutter && p.shutter.enabled) extra.push('panjur')
      if (p.flyscreen && p.flyscreen.type && p.flyscreen.type !== 'NONE') extra.push('sineklik')
      if (p.threshold === 'alu20') extra.push('alüminyum düşük eşik')
      if (unitInfo.length) extra.push('birleşik: ' + unitInfo.join(', '))
      positions.push({
        poz: lab,
        qty: q,
        width: hoNum(p.width),
        height: hoNum(p.height),
        product: String(p.title || '').slice(0, 80),
        series: sn,
        color: ci === co ? ci : 'İç ' + ci + ' / Dış ' + co,
        colorIn: ci,
        colorOut: co,
        glass: gn,
        opening:
          Object.keys(opens)
            .map(function (k) {
              return (opens[k] > 1 ? opens[k] + '× ' : '') + k
            })
            .join(', ') || 'Sabit',
        description: [p.title, extra.join(' · '), p.note, p.prodNote ? 'Üretim notu: ' + p.prodNote : ''].filter(Boolean).join(' — ').slice(0, 500),
        prodNote: String(p.prodNote || '').slice(0, 500),
        svg: svgs[i] || '',
      })
    })
    // depo: aksesuar (kol / set), menteşe kapağı, tahliye kapağı, panjur, sineklik — renk, marka, sol/sağ, pozlar
    ;(od.hw.hardwareRows || []).forEach(function (r) {
      var h = cat.hardware[r.code] || {}
      picks.push({
        kind: 'aksesuar',
        code: h.code || r.code,
        name: r.name,
        brand: r.brand || '',
        color: r.colorLabel || '',
        qty: r.qty,
        detail: [r.leftCount ? 'Sol ' + r.leftCount : '', r.rightCount ? 'Sağ ' + r.rightCount : '', r.positionsNote].filter(Boolean).join(' · '),
      })
    })
    function capRows(map, kind, name) {
      Object.keys(map).forEach(function (c) {
        var e = map[c]
        picks.push({
          kind: kind,
          code: '',
          name: name,
          color: c,
          qty: e.qty,
          detail: Object.keys(e.notes)
            .map(function (k) {
              return k + ' (' + e.notes[k] + ')'
            })
            .join(', '),
        })
      })
    }
    capRows(caps, 'mentese_kapagi', 'Menteşe kapağı')
    capRows(drains, 'tahliye_kapagi', 'Tahliye kapağı')
    ;(od.hw.shutterRows || []).forEach(function (r) {
      picks.push({
        kind: 'panjur',
        code: '',
        name: r.shutterTypeLabel + ' · ' + r.slatLabel + ' lamel',
        color: 'Kutu ' + r.boxColor + ' / Lamel ' + r.slatColor + ' / Dikme ' + r.guideColor,
        qty: r.qty,
        detail: r.pozLabel + (r.unitLabel && r.unitLabel !== 'Ana Birim' ? ' ' + r.unitLabel : '') + ' · kutu ' + r.boxWmm + '×' + r.boxHmm + '×' + r.boxDmm + ' mm · dikme ' + r.railLenMm + ' mm · ' + r.totalAreaM2 + ' m² · ' + (r.mountNote || ''),
      })
    })
    ;(od.hw.flyscreenRows || []).forEach(function (r) {
      picks.push({
        kind: 'sineklik',
        code: '',
        name: r.typeLabel,
        color: r.colorName,
        qty: r.qty,
        detail: r.pozLabel + (r.unitLabel && r.unitLabel !== 'Ana Birim' ? ' ' + r.unitLabel : '') + ' · dış ' + r.outerW + '×' + r.outerH + ' · tül ' + r.meshW + '×' + r.meshH + ' · kesim yatay ' + r.cutHorizMm + ' / dikey ' + r.cutVertMm + ' mm',
      })
    })
    var cut = od.cut || {},
      groups = []
    ;['pvcGroups', 'steelGroups', 'shutterRailGroups', 'flyscreenGroups'].forEach(function (k) {
      ;(cut[k] || []).forEach(function (g) {
        var x = slimGroup(g)
        x.cat = x.cat || k.replace('Groups', '')
        groups.push(x)
      })
    })
    var lin = []
    try {
      lin = JSON.parse(JSON.stringify((cut.linearExtras || []).slice(0, 60)))
    } catch (e) {}
    var cu = pr.customer || {}
    return {
      customer: cu.company || cu.name || '',
      requirements: {
        quoteNo: pr.quoteNo || '',
        project: pr.projectName || '',
        customer: cu.company || cu.name || '',
        country: cu.country || '',
        totalUnits: units,
        positions: positions.length,
        colorsIn: Object.keys(cIn),
        colorsOut: Object.keys(cOut),
        series: Object.keys(ser),
        glass: Object.keys(gl),
        shutters: (od.hw.shutterRows || []).length,
        flyscreens: (od.hw.flyscreenRows || []).length,
        pvcBars: cut.totalPvcBars || 0,
        steelBars: cut.totalSteelBars || 0,
        pvcNetM: hoNum(cut.totalPvcNetM, 100),
        pvcGrossM: hoNum(cut.totalPvcGrossM, 100),
        beads: (od.hw.beadRows || []).map(function (b) {
          return { code: b.code, name: b.label, color: b.colorName, m: hoNum(b.meters, 100), bars: b.suggestedBars6m }
        }),
      },
      positions: positions,
      cut: { groups: groups, linear: lin },
      picks: picks,
    }
  }
  var KIND_TR = { aksesuar: 'Aksesuar', mentese_kapagi: 'Menteşe kapağı', tahliye_kapagi: 'Tahliye kapağı', panjur: 'Panjur', sineklik: 'Sineklik', ek: 'Ek' }
  function handoffRun(pr, keepSign, box) {
    if (!box) return
    var pl
    handoffPayload(pr)
      .then(function (p) {
        pl = p
        p.keep_customer_sign = !!keepSign
        return erpCall('pcd:handoff', { localId: pr.id, payload: p }, 60000)
      })
      .then(function (r) {
        r = r || {}
        box.innerHTML =
          '<b>📦 Satış paketi v' + esc(r.version) + ' gönderildi</b>' +
          '<ul><li>Depo: <b>' + esc(r.picks) + ' kalem</b> paketleme listesi (Stok Çıkışı › Paketleme) — palete girecek</li>' +
          '<li>Üretim: <b>' + esc(r.order_no || '') + '</b> · ' + esc(r.positions) + ' poz kesim paketi — ' + (r.customer_signed ? '<b style="color:#15803d">müşteri imzalı, kesime hazır</b>' : '<b style="color:#b45309">müşteri imzası bekleniyor</b>') + '</li>' +
          (r.pr_no ? '<li>Satın alma: eksik profiller için talep <b>' + esc(r.pr_no) + '</b></li>' : '') +
          '</ul>' +
          '<div class="ozk-ai-tw"><table class="ozk-ai-t"><thead><tr><th>Tür</th><th>Stok kodu</th><th>Kalem</th><th>Marka</th><th>Renk</th><th>Adet</th><th>Ayrıntı</th></tr></thead><tbody>' +
          pl.picks
            .filter(function (k) {
              return k.qty > 0
            })
            .map(function (k) {
              return '<tr><td>' + esc(KIND_TR[k.kind] || k.kind) + '</td><td><code>' + esc(k.code || '') + '</code></td><td>' + esc(k.name) + '</td><td>' + esc(k.brand || '') + '</td><td>' + esc(k.color || '') + '</td><td><b>' + esc(k.qty) + '</b></td><td><small>' + esc(k.detail || '') + '</small></td></tr>'
            })
            .join('') +
          '</tbody></table></div>' +
          '<div class="ozk-ho-sign"><b>✍ Müşteri imzalı çizim</b> <small>Müşterinin ölçü / fiyat / gereklilikleri onayladığı imzalı çizim (PDF ya da foto). Üretim ve satın alma bu çizime göre devam eder.</small>' +
          '<label class="ozk-ai-go ozk-ho-up">' + (r.customer_signed ? 'Yeni imzalı çizim yükle' : 'İmzalı çizimi yükle') + '<input type="file" accept="application/pdf,image/*" data-sign hidden></label><span data-signmsg></span></div>'
        var inp = box.querySelector('[data-sign]'),
          msg = box.querySelector('[data-signmsg]')
        inp.onchange = function () {
          var f = inp.files && inp.files[0]
          if (!f) return
          if (f.size > 25 * 1024 * 1024) return (msg.textContent = 'Dosya 25 MB\'tan büyük')
          msg.textContent = ' Yükleniyor…'
          erpCall('pcd:sign', { handoffId: r.id, file: f, name: f.name }, 180000)
            .then(function () {
              msg.innerHTML = ' <b style="color:#15803d">✔ Yüklendi — üretim kesime başlayabilir</b>'
            })
            .catch(function (e) {
              msg.textContent = ' Hata: ' + e.message
            })
        }
      })
      .catch(function (e) {
        box.innerHTML = '<b style="color:#b91c1c">📦 Satış paketi gönderilemedi:</b> ' + esc(e.message) + ' <button class="ozk-ai-go" data-retry>Tekrar dene</button>'
        box.querySelector('[data-retry]').onclick = function () {
          box.innerHTML = '<b>📦 Satış paketi</b> yeniden hazırlanıyor…'
          handoffRun(pr, keepSign, box)
        }
      })
  }
  // Projeler sekmesi: ERP projeleri (otomatik taslaklar dahil)
  function ErpPanel(props) {
    var n = props.n,
      R = props.R
    var st = R.useState(null),
      rows = st[0],
      setRows = st[1]
    var qs = R.useState(''),
      q = qs[0],
      setQ = qs[1]
    var er = R.useState(''),
      err = er[0],
      setErr = er[1]
    var rq = R.useState([]),
      reqs = rq[0],
      setReqs = rq[1]
    // v13.98: varsayılan yalnız kendi projelerin; başkasınınkini üstteki kişi seçiciden (düzenleme kuralları aynı: sahiplik/devir)
    var ws = R.useState('mine'),
      who = ws[0],
      setWho = ws[1]
    // v13.214 proje listeleri (kullanıcı 19.12: "wp listeleri gibi … yıldız → favoriler, ünlem → sıcak takip, istersek eklemeye devam")
    var lsS = R.useState({ lists: [], items: [] }),
      ls = lsS[0],
      setLs = lsS[1]
    var selS = R.useState(function () {
        try {
          return localStorage.getItem('ozk.plist') || 'all'
        } catch (e) {
          return 'all'
        }
      }),
      sel = selS[0],
      setSel0 = selS[1]
    function setSel(v) {
      setSel0(v)
      try {
        localStorage.setItem('ozk.plist', v)
      } catch (e) {}
    }
    function loadLists() {
      erpCall('pcd:lists', {})
        .then(function (r) {
          setLs(r && r.lists ? r : { lists: [], items: [] })
        })
        .catch(function () {})
    }
    function load() {
      loadLists()
      erpCall('pcd:list', {})
        .then(function (r) {
          setRows(r || [])
          setErr('')
        })
        .catch(function (e) {
          setErr(e.message)
        })
      erpCall('pcd:editreqs', {})
        .then(function (r) {
          setReqs(r || [])
        })
        .catch(function () {})
    }
    function decide(x, ok, ev) {
      var b = ev && ev.currentTarget
      if (b) b.disabled = true
      grantDecide({ reqId: x.id, localId: x.local_id, from: x.requester, fromName: x.requester_name }, ok)
        .then(load)
        .catch(function () {
          if (b) b.disabled = false
        })
    }
    R.useEffect(function () {
      if (!ERP.on) return
      load()
      var t = setInterval(function () {
        if (!document.hidden) load()
      }, 30000)
      // kayıt olunca liste tazelensin (yeni taslak hemen görünsün)
      var tl = 0
      function onSaved() {
        clearTimeout(tl)
        tl = setTimeout(load, 400)
      }
      window.addEventListener('ozk:erp-saved', onSaved)
      return function () {
        clearTimeout(tl)
        window.removeEventListener('ozk:erp-saved', onSaved)
        clearInterval(t)
      }
    }, [])
    if (!ERP.on) return null
    var SL = { draft: 'Taslak', quoted: 'Teklif verildi', sold: 'Satış', cancelled: 'İptal', archived: 'Arşiv' }
    var ql = q.toLocaleLowerCase('tr')
    var people = []
    ;(rows || []).forEach(function (x) {
      if (!x.mine && x.owner && !people.some(function (p) { return p[0] === x.owner }))
        people.push([x.owner, x.owner_name || '?'])
    })
    people.sort(function (a, b) {
      return a[1].localeCompare(b[1], 'tr')
    })
    var whoOk = who === 'mine' || who === 'all' || people.some(function (p) { return p[0] === who })
    var whoV = whoOk ? who : 'mine'
    var PL = plState(ls, sel)
    var selV = PL.sel
    function tog(l, x, ev, want) {
      if (ev) ev.stopPropagation()
      var on = typeof want === 'boolean' ? want : !PL.has(x, l)
      setLs(function (pv) {
        var rest = (pv.items || []).filter(function (it) {
          return !(it[0] === l.id && it[1] === x.id)
        })
        return { lists: pv.lists, items: on ? rest.concat([[l.id, x.id]]) : rest }
      })
      erpCall('pcd:listtoggle', { list: l.id, id: x.id, on: on }).catch(function (e) {
        toast('Liste: ' + e.message)
        loadLists()
      })
    }
    var list = (rows || []).filter(function (x) {
      if (selV !== 'all') {
        if (!PL.has(x, PL.byId[selV])) return false
      } else if (whoV === 'mine' ? !x.mine : whoV !== 'all' && x.owner !== whoV) return false
      return !ql || [x.title, x.quote_no, x.customer, x.owner_name, x.country].join(' ').toLocaleLowerCase('tr').indexOf(ql) >= 0
    })
    return n.jsxs('div', {
      className: 'rounded-2xl border border-sky-500/30 bg-ink-900/60 p-4 space-y-3',
      children: [
        n.jsxs('div', {
          className: 'flex flex-wrap items-center justify-between gap-2 border-b border-ink-800 pb-2',
          children: [
            n.jsx('span', { className: 'font-bold text-sky-300', children: '☁ ERP Projeleri — otomatik taslaklar dahil (' + (rows ? list.length : '…') + ')' }),
            n.jsxs('div', {
              className: 'flex items-center gap-1.5',
              children: [
                n.jsx('select', {
                  'data-ozk-who': '',
                  value: whoV,
                  title: 'Kimin projeleri — başkasının projesini açabilirsin, değiştirmek için yine sahibinden izin gerekir',
                  onChange: function (ev) {
                    setWho(ev.target.value)
                  },
                  className: 'h-7 max-w-[170px] rounded border border-ink-700 bg-ink-950 px-1.5 text-[11px] text-white',
                  children: [n.jsx('option', { value: 'mine', children: 'Benim projelerim' }, 'mine')]
                    .concat(
                      people.map(function (p) {
                        return n.jsx('option', { value: p[0], children: p[1] }, p[0])
                      }),
                    )
                    .concat([n.jsx('option', { value: 'all', children: 'Herkes' }, 'all')]),
                }),
                n.jsx('input', {
                  value: q,
                  onChange: function (ev) {
                    setQ(ev.target.value)
                  },
                  placeholder: 'Ara: müşteri, çizen, teklif no…',
                  className: 'h-7 w-48 rounded border border-ink-700 bg-ink-950 px-2 text-[11px] text-white',
                }),
                n.jsx('button', { type: 'button', onClick: load, className: 'rounded-lg border border-ink-700 bg-ink-900 px-3 py-1 font-semibold text-ink-200 hover:bg-ink-800', children: '↻' }),
                n.jsx('button', {
                  type: 'button',
                  'data-trash': '',
                  title: 'Sildiğin projeler — geri alınabilir',
                  onClick: function () {
                    trashOpen(load)
                  },
                  className: 'rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-semibold text-ink-200 hover:bg-ink-800',
                  children: '🗑 Silinenler',
                }),
              ],
            }),
          ],
        }),
        n.jsx('div', {
          className: 'ozk-plists flex flex-wrap items-center gap-1.5',
          children: [
            n.jsx(
              'button',
              {
                type: 'button',
                'data-plist': 'all',
                onClick: function () {
                  setSel('all')
                },
                className: 'ozk-pl-chip' + (selV === 'all' ? ' on' : ''),
                children: 'Tümü',
              },
              'all',
            ),
          ]
            .concat(
              PL.lists.map(function (l) {
                var on = String(selV) === String(l.id)
                return n.jsxs(
                  'button',
                  {
                    type: 'button',
                    'data-plist': l.kind === 'custom' ? l.id : l.kind,
                    title: on ? 'Tümüne dön' : l.name + ' listesini göster',
                    onClick: function () {
                      setSel(on ? 'all' : String(l.id))
                    },
                    className: 'ozk-pl-chip' + (on ? ' on' : ''),
                    style: { '--plc': l.color },
                    children: [plIcon(n, l), ' ' + l.name, n.jsx('b', { children: PL.count[l.id] || 0 })],
                  },
                  'l' + l.id,
                )
              }),
            )
            .concat([
              n.jsx(
                'button',
                {
                  type: 'button',
                  'data-plist-new': '',
                  title: 'Yeni liste aç, listelerin adını / rengini değiştir',
                  onClick: function () {
                    plManage(PL.lists, loadLists)
                  },
                  className: 'ozk-pl-chip ozk-pl-add',
                  children: '＋ Liste',
                },
                'add',
              ),
            ]),
        }),
        err ? n.jsx('div', { className: 'text-[11px] text-red-300', children: err }) : null,
        reqs.length
          ? n.jsxs('div', {
              className: 'ozk-reqs rounded-xl border border-amber-500/40 bg-ink-950 p-3 space-y-2',
              children: [
                n.jsx('div', { className: 'font-bold text-amber-300', children: '✎ Düzenleme izni istekleri (' + reqs.length + ')' }),
                reqs.map(function (x) {
                  var d = new Date(x.created_at)
                  return n.jsxs(
                    'div',
                    {
                      'data-req': x.id,
                      className: 'flex flex-wrap items-center justify-between gap-2 border-t border-ink-800 pt-2',
                      children: [
                        n.jsx('div', {
                          className: 'min-w-0 text-[12px] text-ink-200',
                          children:
                            (x.requester_name || 'Bir arkadaşın') + ' — ' + (x.quote_no ? '#' + x.quote_no + ' ' : '') + (x.project_title || 'çizim') +
                            ' · ' + d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
                        }),
                        n.jsxs('div', {
                          className: 'flex shrink-0 gap-1.5',
                          children: [
                            n.jsx('button', {
                              type: 'button',
                              'data-req-no': x.id,
                              onClick: function (ev) {
                                decide(x, false, ev)
                              },
                              className: 'rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-semibold text-ink-200 hover:bg-ink-800',
                              children: 'Reddet',
                            }),
                            n.jsx('button', {
                              type: 'button',
                              'data-req-yes': x.id,
                              onClick: function (ev) {
                                decide(x, true, ev)
                              },
                              className: 'rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-500',
                              children: 'İzin ver (24 saat)',
                            }),
                          ],
                        }),
                      ],
                    },
                    'rq' + x.id,
                  )
                }),
              ],
            })
          : null,
        rows && !list.length
          ? n.jsx('div', {
              className: 'ozk-who-empty text-[11px] text-ink-400',
              children: selV !== 'all' ? 'Bu listede proje yok — projenin satırındaki ⭐ / ❗ / 🏷 ile ekle.' : whoV === 'mine' && people.length ? 'Senin projen yok — başkasının projelerini görmek için üstten kişi seç.' : 'Proje yok.',
            })
          : null,
        n.jsx('div', {
          className: 'space-y-2',
          children: list.map(function (x) {
            var d = new Date(x.updated_at)
            var tags = PL.of(x)
            var mark = tags.filter(function (l) {
              return l.kind !== 'fav'
            })[0]
            return n.jsxs(
              'div',
              {
                'data-prow': x.id,
                className: 'ozk-prow flex items-center justify-between gap-2 rounded-xl border border-ink-800 bg-ink-950 p-3',
                style: mark ? { borderLeft: '4px solid ' + mark.color } : null,
                children: [
                  PL.fav || PL.hot
                    ? n.jsxs('div', {
                        className: 'ozk-pl-marks flex shrink-0 flex-col gap-0.5',
                        children: [
                          PL.fav
                            ? n.jsx('button', {
                                type: 'button',
                                'data-fav': x.id,
                                title: PL.has(x, PL.fav) ? 'Favorilerden çıkar' : 'Favorilere ekle',
                                onClick: function (ev) {
                                  tog(PL.fav, x, ev)
                                },
                                className: 'ozk-pl-mk' + (PL.has(x, PL.fav) ? ' on' : ''),
                                children: '⭐',
                              })
                            : null,
                          PL.hot
                            ? n.jsx('button', {
                                type: 'button',
                                'data-hot': x.id,
                                title: PL.has(x, PL.hot) ? 'Sıcak takipten çıkar' : 'Sıcak takibe ekle',
                                onClick: function (ev) {
                                  tog(PL.hot, x, ev)
                                },
                                className: 'ozk-pl-mk' + (PL.has(x, PL.hot) ? ' on' : ''),
                                children: '❗',
                              })
                            : null,
                        ],
                      })
                    : null,
                  n.jsxs('div', {
                    className: 'min-w-0 flex-1',
                    children: [
                      n.jsx('div', { className: 'truncate font-bold text-white', children: (x.quote_no ? '#' + x.quote_no + ' — ' : '') + (x.title || 'Adsız proje') }),
                      tags.length
                        ? n.jsx('div', {
                            className: 'ozk-pl-tags flex flex-wrap gap-1',
                            children: tags.map(function (l) {
                              return n.jsxs('span', { className: 'ozk-pl-tag', style: { '--plc': l.color }, children: [plIcon(n, l), ' ' + l.name] }, 't' + l.id)
                            }),
                          })
                        : null,
                      n.jsx('div', {
                        className: 'truncate text-[10px] text-ink-400',
                        children: [
                          x.customer,
                          x.country,
                          'Çizen: ' + (x.owner_name || '?'),
                          x.last_editor_name && x.last_editor_name !== x.owner_name ? 'Son: ' + x.last_editor_name : '',
                          d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
                          (x.positions || 0) + ' poz',
                        ]
                          .filter(Boolean)
                          .join(' · '),
                      }),
                    ],
                  }),
                  n.jsxs('div', {
                    className: 'flex shrink-0 items-center gap-1.5',
                    children: [
                      n.jsx('span', { className: 'ozk-erp-st st-' + x.status, children: SL[x.status] || x.status }),
                      x.total ? n.jsx('span', { className: 'font-mono text-[12px] font-bold text-gold-400', children: money(x.total, x.currency) }) : null,
                      PL.lists.length
                        ? n.jsx('button', {
                            type: 'button',
                            'data-ptag': x.id,
                            title: 'Listelere ekle / çıkar (Favoriler, Sıcak takip, kendi listelerin)',
                            onClick: function () {
                              plPick(x, PL, tog, loadLists)
                            },
                            className: 'rounded-lg border border-ink-700 bg-ink-900 px-2 py-1 font-semibold text-ink-200 hover:bg-ink-800',
                            children: '🏷',
                          })
                        : null,
                      n.jsx('button', {
                        type: 'button',
                        onClick: function () {
                          historyOpen(x)
                        },
                        className: 'rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-semibold text-ink-200 hover:bg-ink-800',
                        children: 'Hareketler',
                      }),
                      n.jsx('button', {
                        type: 'button',
                        'data-copy': x.id,
                        title: 'Projeyi kopyala ya da revize teklif aç — kaynak proje aynen kalır',
                        onClick: function () {
                          copyAsk(x, load)
                        },
                        className: 'rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-semibold text-ink-200 hover:bg-ink-800',
                        children: '⧉ Kopyala',
                      }),
                      x.mine && (x.status !== 'sold' || x.saleGone)
                        ? n.jsx('button', {
                            type: 'button',
                            'data-del': x.id,
                            title: 'Projeyi sil (çöp kutusuna gider, geri alınabilir) — yalnız kendi çizdiğin',
                            onClick: function () {
                              delAsk(x, load)
                            },
                            className: 'rounded-lg border border-red-500/40 bg-ink-900 px-2.5 py-1 font-semibold text-red-300 hover:bg-red-500/10',
                            children: '🗑 Sil',
                          })
                        : null,
                      n.jsx('button', {
                        type: 'button',
                        onClick: function () {
                          erpCall('pcd:load', { id: x.id })
                            .then(function (pj) {
                              if (!pj) return toast('Proje bulunamadı')
                              saveNow()
                              ensurePJ().then(function () {
                                ERP.adoptAt = Date.now()
                                ERP.adoptOnce = 1
                                PJ.load(pj)
                                goDraw() // kullanıcı 11.12: "Aç" doğrudan çizimi açsın, "← Çizime dön"e gerek kalmasın
                                toast('#' + (x.quote_no || '') + ' açıldı — çizen: ' + (x.owner_name || '?'))
                              })
                            })
                            .catch(function (e) {
                              toast('Açılamadı: ' + e.message)
                            })
                        },
                        className: 'rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-500',
                        children: 'Aç',
                      }),
                    ],
                  }),
                ],
              },
              x.id,
            )
          }),
        }),
      ],
    })
  }
  /* ---- v13.214 proje listeleri (WhatsApp listeleri gibi): kişiye özel, DB v13_99 (pcd_lists / pcd_list_items, yalnız RPC).
     ⭐ Favoriler + ❗ Sıcak takip hazır gelir; "＋ Liste" ile renkli kendi listeleri (Yakın takip, Olumsuz…). Liste seçilince yalnız o listedekiler
     (kişi seçiciden bağımsız). Bir liste kaldırılınca arşive gider (veri silinmez). */
  var PL_COLORS = ['#22c55e', '#3b82f6', '#a855f7', '#f97316', '#ef4444', '#eab308', '#14b8a6', '#ec4899', '#6b7280', '#0f172a']
  var PL_SUGG = ['Yakın takip', 'Olumsuz', 'Beklemede', 'Fiyat bekleniyor', 'Ölçü bekleniyor', 'Kazanıldı']
  function plState(ls, sel) {
    var lists = (ls && ls.lists) || []
    var byId = {}
    lists.forEach(function (l) {
      byId[l.id] = l
    })
    var memb = {},
      count = {}
    ;((ls && ls.items) || []).forEach(function (it) {
      if (!byId[it[0]]) return
      ;(memb[it[1]] = memb[it[1]] || []).push(it[0])
      count[it[0]] = (count[it[0]] || 0) + 1
    })
    var s = sel !== 'all' && byId[sel] ? String(sel) : 'all'
    return {
      lists: lists,
      byId: byId,
      count: count,
      sel: s,
      fav: lists.filter(function (l) {
        return l.kind === 'fav'
      })[0],
      hot: lists.filter(function (l) {
        return l.kind === 'hot'
      })[0],
      has: function (x, l) {
        return !!l && (memb[x.id] || []).indexOf(l.id) >= 0
      },
      of: function (x) {
        return (memb[x.id] || [])
          .map(function (i) {
            return byId[i]
          })
          .filter(Boolean)
          .sort(function (a, b) {
            return lists.indexOf(a) - lists.indexOf(b)
          })
      },
    }
  }
  function plIcon(n, l) {
    if (l.kind === 'fav') return '⭐'
    if (l.kind === 'hot') return '❗'
    return n.jsx('i', { className: 'ozk-pl-dot', style: { background: l.color } })
  }
  function plIconH(l) {
    return l.kind === 'fav' ? '⭐' : l.kind === 'hot' ? '❗' : '<i class="ozk-pl-dot" style="background:' + esc(l.color) + '"></i>'
  }
  // Satırdaki 🏷: projeyi listelere ekle / çıkar (anında kaydedilir)
  function plPick(x, PL, tog, reload) {
    var m = aiModal(
      '<div class="ozk-ai-h"><b>🏷 Listeler — ' + esc(projName(x)) + '</b><button data-x>✕</button></div>' +
        '<div class="ozk-pl-pick">' +
        PL.lists
          .map(function (l) {
            return (
              '<label class="ozk-pl-row" style="--plc:' + esc(l.color) + '"><input type="checkbox" data-l="' + l.id + '"' + (PL.has(x, l) ? ' checked' : '') + '> ' +
              plIconH(l) + ' <span>' + esc(l.name) + '</span></label>'
            )
          })
          .join('') +
        '</div>' +
        '<div class="ozk-ai-f"><button class="ozk-ai-go ghost" data-new>＋ Yeni liste</button><span></span><button class="ozk-ai-go" data-ok>Tamam</button></div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('[data-ok]').onclick = aiClose
    m.querySelector('[data-new]').onclick = function () {
      aiClose()
      plManage(PL.lists, reload, x)
    }
    m.querySelectorAll('[data-l]').forEach(function (cb) {
      cb.onchange = function () {
        var l = PL.byId[cb.getAttribute('data-l')]
        if (l) tog(l, x, null, !!cb.checked)
      }
    })
  }
  // "＋ Liste": yeni liste + mevcut listelerin adı / rengi + kaldır (arşiv). Yeni liste açılınca x verildiyse o proje de eklenir.
  function plManage(lists, reload, x) {
    var pick = PL_COLORS[(lists.length + 1) % PL_COLORS.length]
    function sw(name, cur) {
      return PL_COLORS.map(function (c) {
        return '<button type="button" class="ozk-pl-sw' + (c === cur ? ' on' : '') + '" data-sw="' + name + '" data-c="' + c + '" style="background:' + c + '" title="' + c + '"></button>'
      }).join('')
    }
    var m = aiModal(
      '<div class="ozk-ai-h"><b>🏷 Proje listeleri</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p">Listeler yalnız sana özel. ⭐ Favoriler ve ❗ Sıcak takip hazır; istediğin kadar renkli liste ekleyebilirsin.</p>' +
        '<div class="ozk-pl-new"><b>Yeni liste</b><div class="ozk-pl-sugg">' +
        PL_SUGG.map(function (s) {
          return '<button type="button" class="ozk-pl-chip" data-sugg="' + esc(s) + '">' + esc(s) + '</button>'
        }).join('') +
        '</div><div class="ozk-pl-line"><input data-nn maxlength="40" placeholder="Liste adı (örn. Olumsuz)"><span class="ozk-pl-sws">' + sw('new', pick) +
        '</span><button class="ozk-ai-go" data-add>Ekle</button></div></div>' +
        '<div class="ozk-pl-old">' +
        lists
          .map(function (l) {
            return (
              '<div class="ozk-pl-line" data-row="' + l.id + '">' + plIconH(l) + '<input data-nm="' + l.id + '" maxlength="40" value="' + esc(l.name) + '">' +
              '<span class="ozk-pl-sws">' + sw(String(l.id), l.color) + '</span>' +
              '<button class="ozk-ai-go ghost" data-save="' + l.id + '">Kaydet</button>' +
              (l.kind === 'custom' ? '<button class="ozk-ai-go ghost" data-arch="' + l.id + '" style="color:#dc2626">Kaldır</button>' : '') +
              '</div>'
            )
          })
          .join('') +
        '</div>' +
        '<div class="ozk-ai-f"><span></span><button class="ozk-ai-go" data-ok>Kapat</button></div>',
    )
    var col = { new: pick }
    lists.forEach(function (l) {
      col[l.id] = l.color
    })
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('[data-ok]').onclick = aiClose
    m.querySelectorAll('[data-sw]').forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-sw')
        col[k] = b.getAttribute('data-c')
        m.querySelectorAll('[data-sw="' + k + '"]').forEach(function (o) {
          o.classList.toggle('on', o === b)
        })
      }
    })
    var nn = m.querySelector('[data-nn]')
    m.querySelectorAll('[data-sugg]').forEach(function (b) {
      b.onclick = function () {
        nn.value = b.getAttribute('data-sugg')
        nn.focus()
      }
    })
    function add() {
      var v = nn.value.trim()
      if (!v) return nn.focus()
      var b = m.querySelector('[data-add]')
      b.disabled = true
      erpCall('pcd:listsave', { id: null, name: v, color: col.new })
        .then(function (id) {
          toast('“' + v + '” listesi açıldı')
          var after = x && id ? erpCall('pcd:listtoggle', { list: id, id: x.id, on: true }).catch(function () {}) : Promise.resolve()
          return after.then(function () {
            aiClose()
            reload && reload()
          })
        })
        .catch(function (e) {
          b.disabled = false
          toast('Liste açılamadı: ' + e.message)
        })
    }
    m.querySelector('[data-add]').onclick = add
    nn.onkeydown = function (ev) {
      if (ev.key === 'Enter') add()
    }
    m.querySelectorAll('[data-save]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-save')
        var v = (m.querySelector('[data-nm="' + id + '"]').value || '').trim()
        if (!v) return
        b.disabled = true
        erpCall('pcd:listsave', { id: id, name: v, color: col[id] })
          .then(function () {
            b.disabled = false
            b.textContent = '✓ Kaydedildi'
            reload && reload()
          })
          .catch(function (e) {
            b.disabled = false
            toast('Kaydedilemedi: ' + e.message)
          })
      }
    })
    m.querySelectorAll('[data-arch]').forEach(function (b) {
      b.onclick = function () {
        if (!confirm('Liste kaldırılsın mı? Projeler silinmez, yalnız bu etiket kalkar.')) return
        b.disabled = true
        erpCall('pcd:listarchive', { id: b.getAttribute('data-arch') })
          .then(function () {
            var r = m.querySelector('[data-row="' + b.getAttribute('data-arch') + '"]')
            if (r) r.remove()
            reload && reload()
          })
          .catch(function (e) {
            b.disabled = false
            toast('Kaldırılamadı: ' + e.message)
          })
      }
    })
    setTimeout(function () {
      nn.focus()
    }, 30)
  }
  /* ---- Proje silme (OIE v13.68 / v13_48): herkes YALNIZ kendi çizdiğini siler; satılmış proje silinmez
     (v13.178 / v13_93: ERP'deki satışı silinmiş 'Satış' projesi silinir — x.saleGone, sunucuda pcd_sale_gone).
     "Sil" = çöp kutusu: veri, sürümler ve hareketler kalır; "🗑 Silinenler"den geri alınır. Yetki sunucuda (pcd_delete_project). */
  function projName(x) {
    return (x.quote_no ? '#' + x.quote_no + ' — ' : '') + (x.title || 'Adsız proje')
  }
  function delAsk(x, done) {
    var m = aiModal(
      '<div class="ozk-ai-h"><b>🗑 Proje silinsin mi?</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p"><b>' + esc(projName(x)) + '</b>' + (x.customer ? ' · ' + esc(x.customer) : '') + ' · ' + (x.positions || 0) + ' poz</p>' +
        (x.saleGone ? '<p class="ozk-ai-p">Bu projenin ERP’deki satışı silinmiş; proje “Satış” olarak kalmıştı.</p>' : '') +
        '<p class="ozk-ai-p">Proje listeden kalkar ve <b>çöp kutusuna</b> gider. Hiçbir veri kaybolmaz: çizim, sürümler ve hareketler saklanır; “🗑 Silinenler”den istediğin zaman geri alırsın.</p>' +
        '<div class="ozk-ai-f"><span></span><button class="ozk-ai-go ghost" data-no>Vazgeç</button><button class="ozk-ai-go" data-yes style="background:#dc2626">Sil</button></div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('[data-no]').onclick = aiClose
    var b = m.querySelector('[data-yes]')
    b.onclick = function () {
      b.disabled = true
      b.textContent = 'Siliniyor…'
      erpCall('pcd:delete', { id: x.id })
        .then(function () {
          aiClose()
          var open = false
          try {
            open = APP && APP.getProject().id === x.local_id
          } catch (e) {}
          toast(projName(x) + ' silindi — 🗑 Silinenler’den geri alabilirsin' + (open ? ' (şu an açık; düzenlersen çöp kutusundaki kopyaya kaydedilir)' : ''))
          done && done()
        })
        .catch(function (e) {
          b.disabled = false
          b.textContent = 'Sil'
          toast('Silinemedi: ' + e.message)
        })
    }
  }
  /* ---- v13.94 Proje kopyala / revize teklif (kullanıcı 06.12: "poz kopyalar gibi projeleri de kopyalayabileyim … json yüklediğimde eski projeyle
     ortak açmasın … ikinciye teklif verildi dediğimde sorsun: teklif revize edildi ya da xxxx revize teklifi olarak yeni bir teklif projesi").
     Kopya / revize = yeni proje kimliği (eskisi olduğu gibi kalır); revOf = kaynak proje → ERP teklifi aynı müşteri kartına düşer. Fiyat / pozlara dokunulmaz. */
  function newPid() {
    return 'prj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7)
  }
  function baseName(s) {
    return String(s || '')
      .replace(/\s*\((Kopya|Copy)\)\s*$/i, '')
      .replace(/\s*[—–-]\s*Revize\s*\d*\s*$/i, '')
      .trim()
  }
  function freshCopy(src, mode) {
    var rows = ERP.on ? erpCall('pcd:list', {}, 8000).catch(function () {
      return []
    }) : Promise.resolve([])
    return rows.then(function (list) {
      list = list || []
      var pr = JSON.parse(JSON.stringify(src))
      pr.id = newPid()
      pr.revOf = src.id || null
      pr.date = new Date().toISOString().slice(0, 10)
      pr.drawnBy = userName()
      var base = baseName(src.projectName) || 'Proje'
      if (mode === 'rev') {
        var same = list.filter(function (r) {
          return String(r.quote_no || '') === String(src.quoteNo || '')
        }).length
        pr.revision = Math.max((Number(src.revision) || 0) + 1, same)
        pr.projectName = base + ' — Revize ' + pr.revision
      } else {
        var mx = parseInt(src.quoteNo, 10) || 0
        list.forEach(function (r) {
          var k = parseInt(r.quote_no, 10)
          if (k > mx && k < 1e7) mx = k
        })
        if (mx) pr.quoteNo = String(mx + 1)
        pr.revision = 0
        pbUnpin(pr)
        pr.projectName = base + ' (Kopya)'
      }
      return pr
    })
  }
  // Yeni (kopya / revize) projeyi aç: açık proje önce kaydedilir; yeni kimlik ERP'ye yeni proje olarak yazılır
  async function openFresh(pr) {
    try {
      await saveNow()
    } catch (e) {}
    await ensurePJ()
    if (!PJ.load) {
      toast('Proje açılamadı — tekrar deneyin')
      return false
    }
    ERP.adoptOnce = 1
    PJ.load(pr)
    for (var k = 0; k < 40; k++) {
      await sleep(75)
      try {
        if (APP.getProject().id === pr.id) return true
      } catch (e) {}
    }
    return false
  }
  // JSON'dan yüklenen proje her zaman YENİ proje (eski projeyle ortak açılmaz); kaynak kimliği revOf'ta kalır
  function importFresh(pr) {
    if (!pr || typeof pr !== 'object') return pr
    if (pr.id) pr.revOf = pr.id
    pr.id = newPid()
    return pr
  }
  function copyAsk(x, done) {
    var m = aiModal(
      '<div class="ozk-ai-h"><b>⧉ Projeyi kopyala</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p"><b>' + esc(projName(x)) + '</b>' + (x.customer ? ' · ' + esc(x.customer) : '') + ' · ' + (x.positions || 0) + ' poz</p>' +
        '<p class="ozk-ai-p">Kaynak proje <b>olduğu gibi kalır</b>; kopya yeni proje olarak açılır (çizen: sen). Teklif verildiğinde aynı müşteri kartına ayrı teklif olarak düşer.</p>' +
        '<div class="ozk-ai-f" style="flex-wrap:wrap;gap:8px"><span></span>' +
        '<button class="ozk-ai-go ghost" data-copy>⧉ Kopya — yeni teklif no</button>' +
        '<button class="ozk-ai-go" data-rev>↻ Revize teklif — #' + esc(x.quote_no || '') + ' Rev.</button></div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    function go(mode, b) {
      b.disabled = true
      b.textContent = 'Açılıyor…'
      erpCall('pcd:load', { id: x.id })
        .then(function (pj) {
          if (!pj) throw new Error('proje bulunamadı')
          return freshCopy(pj, mode)
        })
        .then(function (pr) {
          return openFresh(pr).then(function (ok) {
            aiClose()
            if (!ok) return
            toast((mode === 'rev' ? '#' + pr.quoteNo + ' Rev.' + pr.revision + ' — ' : '#' + pr.quoteNo + ' — ') + pr.projectName + ' açıldı (kaynak proje aynen duruyor)')
            setTimeout(function () {
              clickNav(/^Çizim/)
            }, 200)
            done && done()
          })
        })
        .catch(function (e) {
          b.disabled = false
          toast('Kopyalanamadı: ' + e.message)
        })
    }
    m.querySelector('[data-copy]').onclick = function (ev) {
      go('copy', ev.currentTarget)
    }
    m.querySelector('[data-rev]').onclick = function (ev) {
      go('rev', ev.currentTarget)
    }
  }
  function trashOpen(done) {
    var m = aiModal('<div class="ozk-ai-h"><b>🗑 Silinenler — yalnız senin sildiklerin</b><button data-x>✕</button></div><p class="ozk-ai-p">Yükleniyor…</p>')
    m.querySelector('[data-x]').onclick = aiClose
    erpCall('pcd:deleted', {})
      .then(function (rows) {
        rows = rows || []
        var html =
          '<div class="ozk-ai-h"><b>🗑 Silinenler — yalnız senin sildiklerin (' + rows.length + ')</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">Geri al dersen proje silinmeden önceki durumuyla listeye döner.</p>' +
          '<div class="ozk-ai-tw"><table class="ozk-ai-t"><thead><tr><th>Proje</th><th>Müşteri</th><th>Silindi</th><th></th></tr></thead><tbody>' +
          (rows
            .map(function (r, k) {
              var d = r.deleted_at ? new Date(r.deleted_at) : null
              return (
                '<tr><td><b>' + esc(projName(r)) + '</b><br><small>' + (r.positions || 0) + ' poz' + (r.total ? ' · ' + esc(money(r.total, r.currency)) : '') + '</small></td><td>' + esc([r.customer, r.country].filter(Boolean).join(' · ')) + '</td><td>' +
                (d ? d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '') +
                '</td><td><button class="ozk-ai-go" data-rest="' + k + '">↩ Geri al</button></td></tr>'
              )
            })
            .join('') || '<tr><td colspan=4>Silinen proje yok.</td></tr>') +
          '</tbody></table></div>'
        m.querySelector('.ozk-ai-box').innerHTML = html
        m.querySelector('[data-x]').onclick = aiClose
        m.querySelectorAll('[data-rest]').forEach(function (b) {
          b.onclick = function () {
            var r = rows[+b.getAttribute('data-rest')]
            b.disabled = true
            erpCall('pcd:restore', { id: r.id })
              .then(function () {
                toast(projName(r) + ' geri alındı')
                var tr = b.closest('tr')
                if (tr) tr.remove()
                done && done()
              })
              .catch(function (e) {
                b.disabled = false
                toast('Geri alınamadı: ' + e.message)
              })
          }
        })
      })
      .catch(function (e) {
        var p = m.querySelector('.ozk-ai-p')
        if (p) p.textContent = 'Yüklenemedi: ' + e.message
      })
  }
  // Hareketler: projenin sürümleri ve olayları (ERP hareket kaydı gibi); eski sürüm açılabilir
  function historyOpen(x) {
    var m = aiModal('<div class="ozk-ai-h"><b>Hareketler — ' + esc((x.quote_no ? '#' + x.quote_no + ' ' : '') + (x.title || '')) + '</b><button data-x>✕</button></div><p class="ozk-ai-p">Yükleniyor…</p>')
    m.querySelector('[data-x]').onclick = aiClose
    erpCall('pcd:history', { id: x.id })
      .then(function (h) {
        var KIND = { created: '🆕', status: '🔁', stock_check: '📦', purchase_request: '🛒', note: '📝', restored: '↩' }
        var items = []
        ;(h.revs || []).forEach(function (r, i) {
          items.push({
            t: r.updated_at,
            html:
              '<td>✎</td><td><b>' + esc(r.editor_name || '?') + '</b> düzenledi' + (r.saves > 1 ? ' <small>(' + r.saves + ' kayıt)</small>' : '') + (i === 0 ? ' <span class="ozk-erp-st st-quoted">güncel</span>' : '') +
              '<br><small>' + esc(r.positions || 0) + ' poz' + (r.total ? ' · ' + esc(Math.round(r.total).toLocaleString('tr-TR')) + ' ' + esc(r.currency || '') : '') + '</small></td><td>' + fmtT(r.updated_at) + '</td><td>' +
              (i === 0 ? '' : '<button class="ozk-ai-go" data-rev="' + r.id + '">Bu hâli aç</button>') + '</td>',
          })
        })
        ;(h.events || []).forEach(function (e) {
          items.push({ t: e.created_at, html: '<td>' + (KIND[e.kind] || '•') + '</td><td>' + esc(e.detail || e.kind) + (e.actor_name ? '<br><small>' + esc(e.actor_name) + '</small>' : '') + '</td><td>' + fmtT(e.created_at) + '</td><td></td>' })
        })
        items.sort(function (a, b) {
          return a.t < b.t ? 1 : -1
        })
        var html =
          '<div class="ozk-ai-h"><b>Hareketler — ' + esc((x.quote_no ? '#' + x.quote_no + ' ' : '') + (x.title || '')) + '</b><button data-x>✕</button></div>' +
          '<p class="ozk-ai-p">Her kayıt sürüm olarak saklanır (aynı kişinin 10 dk içindeki kayıtları tek satırda). Eski bir hâli açıp kaydedersen o hâl güncel olur; aradaki sürümler silinmez.</p>' +
          '<div class="ozk-ai-tw"><table class="ozk-ai-t"><thead><tr><th></th><th>Ne oldu</th><th>Ne zaman</th><th></th></tr></thead><tbody>' +
          (items.map(function (i) { return '<tr>' + i.html + '</tr>' }).join('') || '<tr><td colspan=4>Kayıt yok</td></tr>') +
          '</tbody></table></div>'
        var m2 = aiModal(html)
        m2.querySelector('.ozk-ai-box').classList.add('wide')
        m2.querySelector('[data-x]').onclick = aiClose
        m2.querySelectorAll('[data-rev]').forEach(function (b) {
          b.onclick = function () {
            if (!confirm('Bu eski hâl açılacak. Kaydedildiğinde güncel hâl olur; şimdiki hâl Hareketler\'de kalır. Devam?')) return
            b.disabled = true
            erpCall('pcd:revision', { id: x.id, revId: +b.getAttribute('data-rev') })
              .then(function (pj) {
                aiClose()
                saveNow()
                ensurePJ().then(function () {
                  ERP.conflict = null
                  hideConflict()
                  PJ.load(pj) // bilerek kaydedilecek (adopt yok): eski hâl yeni sürüm olur
                  toast('Eski hâl açıldı — kaydedilince güncel olur')
                })
              })
              .catch(function (e) {
                b.disabled = false
                toast('Açılamadı: ' + e.message)
              })
          }
        })
      })
      .catch(function (e) {
        m.querySelector('.ozk-ai-p').textContent = 'Hata: ' + e.message
      })
  }
  function fmtT(t) {
    try {
      return new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
    } catch (e) {
      return ''
    }
  }
  /* ============================================= ÇİZİMDE KİM VAR / DEVRALMA
     Aynı çizimi ikinci açan salt bakar (kaydetmez, çizimdekinin son hâlini görür) ve devralma isteği gönderebilir.
     Çizimdeki kişi onaylarsa onun çizimi kaydedilir, çizim isteyene geçer. */
  ERP.ro = false
  ERP.openId = ''
  ERP.holder = null
  setInterval(checkOpened, 1000)
  function checkOpened() {
    if (!ERP.on || !APP) return
    var pr
    try {
      pr = APP.getProject()
    } catch (e) {
      return
    }
    if (!pr || !pr.id || pr.id === ERP.openId || ERP.opening === pr.id) return
    ERP.opening = pr.id
    ERP.myAt = Date.now()
    erpCall('pcd:opened', { localId: pr.id, title: pr.projectName || '' })
      .then(function (r) {
        ERP.openId = pr.id
        ERP.opening = ''
        ERP.acc = (r && r.access) || null
        if (ERP.acc && ERP.acc.canEdit === false) return enterLock(ERP.acc)
        if (ERP.lock) exitLock()
        var ed = (r && r.editors) || []
        if (ed.length) enterRO(ed[0])
        else {
          if (ERP.ro) exitRO()
          // bu bilgisayardaki kopya eski kalmış olabilir: ERP'de en son başkası kaydettiyse onu yükle (yanlış "başkası değiştirdi" uyarısı çıkmasın)
          if (r && r.newerBy) loadLatest(r.newerBy + '\'nin kaydettiği en son hâl yüklendi')
          else saveNow()
        }
      })
      .catch(function () {
        ERP.openId = pr.id
        ERP.opening = ''
      })
  }
  /* v13.119 (kullanıcı 09.12: "onay verdiğinde çizimden çıkmadan devir karşı tarafa geçmiyor; direkt geçsin, devreden otomatik
     izleyici moduna düşsün"): canlı bilgi gecikmeli geldiği için devreden, devralan henüz "izliyor" görünürken "kimse çizmiyor"
     sanıp yeniden çizici oluyordu; devralan da devredeni (önce açtığı için) çizici sanıp geri izlemeye düşüyordu. Devirden sonra
     20 sn: devreden, devraldığı kişi kanaldaysa izlemede bekler; devralan, devredeni çizici saymaz. */
  var HANDOFF_MS = 20000
  function handPending() {
    return !!(ERP.handedTo && Date.now() < ERP.handedTo.until)
  }
  function handedAway(to) {
    ERP.gotFrom = null
    ERP.handedTo = { uid: to, until: Date.now() + HANDOFF_MS }
    clearTimeout(ERP.handT)
    ERP.handT = setTimeout(function () {
      if (ERP.lastPres) onPresence(ERP.lastPres)
    }, HANDOFF_MS + 300)
  }
  function gotHandoff(from) {
    ERP.handedTo = null
    ERP.gotFrom = { uid: from, until: Date.now() + HANDOFF_MS }
  }
  function onPresence(d) {
    if (!d || d.localId !== ERP.openId || ERP.lock) return
    ERP.lastPres = d
    var eds = (d.others || []).filter(function (x) {
      return !x.ro
    })
    if (!ERP.ro) {
      var gf = ERP.gotFrom && Date.now() < ERP.gotFrom.until ? ERP.gotFrom.uid : ''
      // aynı anda açıldıysa önce açan çizer (az önce bana devredenin eski "çiziyor" bilgisi sayılmaz)
      var first = eds.filter(function (x) {
        return x.uid !== gf && x.at && x.at < (d.at || ERP.myAt || Date.now())
      })[0]
      if (first) enterRO(first)
    } else if (!eds.length && handPending() && (d.others || []).some(function (x) { return x.uid === ERP.handedTo.uid })) {
      // devrettiğim kişi henüz çizici olarak görünmedi: izlemede bekle
      lockBar()
    } else if (!eds.length && !ERP.waiting) {
      exitRO()
      loadLatest((ERP.holder ? ERP.holder.name : 'Diğer kişi') + ' çizimden çıktı — artık sen düzenleyebilirsin')
    } else if (eds.length) {
      ERP.holder = eds[0]
      lockBar()
    }
  }
  function enterRO(h) {
    ERP.ro = true
    ERP.holder = h
    hideConflict()
    erpCall('pcd:ro', { ro: true }).catch(function () {})
    roMark()
    lockBar()
    loadLatest()
  }
  function exitRO() {
    ERP.ro = false
    ERP.waiting = false
    clearTimeout(ERP.waitT)
    erpCall('pcd:ro', { ro: false }).catch(function () {})
    roMark()
    var b = document.getElementById('ozk-lock')
    if (b) b.remove()
  }
  /* Sahiplik kilidi (ERP v13_43): çizimi yalnız sahibi ya da sahibinin en fazla 24 saatliğine devrettiği kişi değiştirir.
     Yönetici dahil başkası salt bakar; "Düzenleme izni iste" sahibine gider, sahip onaylarsa 24 saatlik devir sunucuya yazılır. */
  function enterLock(acc) {
    ERP.lock = acc
    ERP.ro = true
    ERP.holder = { uid: acc.owner, name: acc.ownerName }
    hideConflict()
    erpCall('pcd:ro', { ro: true }).catch(function () {})
    roMark()
    lockBar()
    loadLatest()
  }
  function exitLock(msg) {
    ERP.lock = null
    exitRO()
    if (msg) loadLatest(msg)
  }
  function lockBar(msg) {
    var b = document.getElementById('ozk-lock')
    if (!b) {
      b = document.createElement('div')
      b.id = 'ozk-lock'
      b.className = 'ozk-no-print'
      document.body.appendChild(b)
    }
    var name = (ERP.holder && ERP.holder.name) || 'Başka biri'
    var L = ERP.lock
    var head = L ? '🔒 Bu çizimin sahibi: ' + name + '.' : '🔒 ' + name + ' şu an bu çizimde.'
    var def = L
      ? 'Yalnız o değiştirebilir; sen izliyorsun. Çizimin son hâli kendiliğinden gelir.' + (L.grant ? ' (Şu an ' + (L.grantName || 'bir arkadaşına') + ' devredilmiş, ' + L.grantUntil + '\'e kadar.)' : '')
      : 'Sen salt bakıyorsun; değişikliklerin kaydedilmez, çizimin son hâli kendiliğinden gelir.'
    b.innerHTML =
      '<b>' + esc(head) + '</b><span>' + esc(msg || def) + '</span>' +
      (ERP.waiting ? '' : '<button data-ask>' + (L ? 'Düzenleme izni iste' : 'Devralma isteği gönder') + '</button>')
    var a = b.querySelector('[data-ask]')
    if (a)
      a.onclick = function () {
        if (!ERP.holder) return
        var pr = APP && APP.getProject()
        ERP.waiting = true
        lockBar((L ? 'Düzenleme izni istendi (' + name + ')' : name + '\'ya devralma isteği gönderildi') + ', yanıt bekleniyor…')
        // v13.69: düzenleme izni isteği veritabanına kaydedilir — sahip çevrimdışıysa da kaybolmaz, OIE bildirimiyle görür;
        // onaylayınca bu çizim (20 sn'lik kontrolle) kendiliğinden düzenlenebilir olur
        erpCall('pcd:request', { localId: ERP.openId, to: ERP.holder.uid, toName: name, grant: !!L, title: (pr && (pr.projectName || pr.quoteNo)) || '' })
          .then(function (r) {
            if (!L || !r) return
            if (r.already) {
              ERP.waiting = false
              clearTimeout(ERP.waitT)
              return exitLock('Bu çizimi zaten düzenleyebilirsin')
            }
            if (r.queued) {
              ERP.waiting = false
              clearTimeout(ERP.waitT)
              lockBar('İsteğin ' + name + '\'a bırakıldı. Şu an Vinesso\'da değil; OIE bildirimiyle görecek. Onaylarsa bu çizim kendiliğinden düzenlenebilir olur.')
            }
          })
          .catch(function (e) {
            ERP.waiting = false
            clearTimeout(ERP.waitT)
            lockBar('İstek gönderilemedi: ' + e.message)
          })
        clearTimeout(ERP.waitT)
        ERP.waitT = setTimeout(function () {
          if (!ERP.waiting) return
          ERP.waiting = false
          lockBar(L ? name + ' henüz yanıt vermedi. İsteğin kayıtlı; onaylayınca bildirim gelir ve çizim kendiliğinden düzenlenebilir olur.' : name + ' yanıt vermedi. Biraz sonra yeniden isteyebilirsin.')
        }, 45000)
      }
    autoMini(b)
  }
  // Çizimdeki kişiye gelen istek
  function onTakeoverReq(d) {
    if (d.grant) return onGrantReq(d)
    var pr = APP && APP.getProject()
    if (!pr || pr.id !== d.localId || ERP.ro) {
      erpCall('pcd:reply', { to: d.from, localId: d.localId, approved: true }).catch(function () {}) // zaten çizimde değilim
      return
    }
    var m = aiModal(
      '<div class="ozk-ai-h"><b>🔁 Devralma isteği</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p"><b>' + esc(d.fromName || 'Bir çalışma arkadaşın') + '</b> şu an açık olan bu çizimi (' + esc(pr.projectName || pr.quoteNo || '') + ') devralmak istiyor. Devredersen çizimin hemen kaydedilir ve sen salt bakışa geçersin.</p>' +
        '<div class="ozk-ai-f"><span></span><button class="ozk-ai-go ghost" data-no>Reddet</button><button class="ozk-ai-go" data-yes>Kaydet ve devret</button></div>',
    )
    var answered = false
    function answer(ok) {
      if (answered) return
      answered = true
      aiClose()
      if (!ok) return erpCall('pcd:reply', { to: d.from, localId: d.localId, approved: false }).catch(function () {})
      saveNow(null, true).then(function () {
        handedAway(d.from)
        enterRO({ uid: d.from, name: d.fromName })
        erpCall('pcd:reply', { to: d.from, localId: d.localId, approved: true }).catch(function () {})
        toast('Çizim kaydedildi ve ' + (d.fromName || '') + '\'ya devredildi')
      })
    }
    m.querySelector('[data-x]').onclick = function () {
      answer(false)
    }
    m.querySelector('[data-no]').onclick = function () {
      answer(false)
    }
    m.querySelector('[data-yes]').onclick = function () {
      answer(true)
    }
  }
  // Sahibe gelen düzenleme izni isteği (proje açık olsun olmasın): onaylarsa 24 saatlik devir sunucuya yazılır
  function onGrantReq(d) {
    var pr = APP && APP.getProject()
    var here = pr && pr.id === d.localId && !ERP.ro
    var m = aiModal(
      '<div class="ozk-ai-h"><b>✎ Düzenleme izni isteği</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p"><b>' + esc(d.fromName || 'Bir çalışma arkadaşın') + '</b> senin çizimin <b>' + esc(d.title || (here ? pr.projectName || '' : '')) + '</b> üzerinde değişiklik yapmak istiyor.' +
        ' İzin verirsen 24 saat boyunca o da düzenleyebilir; süre bitince kendiliğinden kapanır.' + (here ? ' Çizimin önce kaydedilir, sen izlemeye geçersin.' : '') + '</p>' +
        (d.reqId ? '<p class="ozk-ai-p" style="opacity:.75">Şimdi karar vermek zorunda değilsin: ✕ ile kapatırsan istek bekler, Projeler ekranından sonra yanıtlarsın.</p>' : '') +
        '<div class="ozk-ai-f"><span></span><button class="ozk-ai-go ghost" data-no>Reddet</button><button class="ozk-ai-go" data-yes>İzin ver (24 saat)</button></div>',
    )
    var answered = false
    function answer(ok) {
      if (answered) return
      answered = true
      aiClose()
      grantDecide({ reqId: d.reqId, localId: d.localId, from: d.from, fromName: d.fromName }, ok).catch(function () {})
    }
    m.querySelector('[data-x]').onclick = function () {
      if (!d.reqId) return answer(false) // eski sürümden gelen canlı istek: kaydı yok, kapatmak = reddet
      answered = true
      aiClose()
      toast('İstek bekliyor — Projeler ekranından yanıtlayabilirsin')
    }
    m.querySelector('[data-no]').onclick = function () {
      answer(false)
    }
    m.querySelector('[data-yes]').onclick = function () {
      answer(true)
    }
  }
  /* Düzenleme izni kararı (v13.69 / v13_49): kayıtlı istekse karar sunucuda (pcd_decide_edit_request → 24 sa devir + bildirim),
     eski canlı istekse doğrudan devir. Çizim şu an bende açıksa önce kaydedilir, ben izlemeye geçerim. */
  function grantDecide(q, ok) {
    var pr = APP && APP.getProject()
    var here = !!(pr && pr.id === q.localId && !ERP.ro)
    function reply(a) {
      erpCall('pcd:reply', { to: q.from, localId: q.localId, approved: a }).catch(function () {})
    }
    if (!ok)
      return (q.reqId ? erpCall('pcd:editdecide', { id: q.reqId, ok: false }) : Promise.resolve())
        .then(function () {
          reply(false)
          toast('İstek reddedildi' + (q.fromName ? ': ' + q.fromName : ''))
        })
        .catch(function (e) {
          toast('Kaydedilemedi: ' + e.message)
          throw e
        })
    return (here ? saveNow(null, true) : Promise.resolve())
      .then(function () {
        return q.reqId ? erpCall('pcd:editdecide', { id: q.reqId, ok: true }) : erpCall('pcd:grant', { localId: q.localId, to: q.from, hours: 24 })
      })
      .then(function () {
        if (here) {
          handedAway(q.from)
          enterRO({ uid: q.from, name: q.fromName })
        }
        reply(true)
        toast('24 saatlik düzenleme izni verildi: ' + (q.fromName || ''))
      })
      .catch(function (e) {
        toast('İzin verilemedi: ' + e.message)
        throw e
      })
  }
  // Vinesso açılınca: bekleyen düzenleme izni isteği varsa haber ver (sahip o an çevrimdışıyken gelmiş olabilir)
  function pendingReqsToast() {
    if (!ERP.on) return
    erpCall('pcd:editreqs', {})
      .then(function (rows) {
        rows = rows || []
        if (rows.length) toast('✎ ' + rows.length + ' düzenleme izni isteği bekliyor — Projeler ekranında yanıtla (' + rows.map(function (x) { return x.requester_name || '?' }).slice(0, 3).join(', ') + ')')
      })
      .catch(function () {})
  }
  // İsteyene gelen yanıt
  function onTakeoverRep(d) {
    if (d.localId !== ERP.openId) return
    ERP.waiting = false
    clearTimeout(ERP.waitT)
    if (d.approved) gotHandoff(d.from)
    if (d.approved && ERP.lock) {
      erpCall('pcd:access', { localId: ERP.openId })
        .then(function (acc) {
          ERP.acc = acc
          if (acc && acc.canEdit) exitLock('Düzenleme izni geldi (' + (d.fromName || '') + (acc.grantUntil ? ', ' + acc.grantUntil + '\'e kadar' : '') + ') — düzenleyebilirsin')
          else lockBar('İzin kaydedilemedi, yeniden iste.')
        })
        .catch(function () {
          lockBar('İzin kontrol edilemedi, yeniden iste.')
        })
    } else if (d.approved) {
      exitRO()
      loadLatest((d.fromName || '') + ' çizimi kaydedip sana devretti — düzenleyebilirsin')
    } else lockBar((d.fromName || '') + ' şu an ' + (ERP.lock ? 'izin vermedi.' : 'devretmedi.'))
  }

  /* ============================================= TELEFON / TABLET DÜZENİ (≤ 820 px)
     Furkan'ın masaüstü düzeni (sol panel + çizim + sağ panel) telefonda yan yana sığmaz: paneller tek tek, tam ekran
     gösterilir; altta sekme çubuğu ile geçilir. Hesap / veri koduna dokunmaz, yalnız yerleşim. */
  var MQ = window.matchMedia ? window.matchMedia('(max-width: 820px)') : { matches: false }
  var MPANE = {}
  function paneLabel(row, el, i, n) {
    var t = (el.innerText || '').slice(0, 200)
    if (row.__kind === 'studio') return i === 0 ? ['☰', 'Pozlar'] : i === n - 1 ? ['⚙', 'Özellikler'] : ['✎', 'Çizim']
    if (row.__kind === 'quote') return el.tagName === 'ASIDE' ? ['⚙', 'Ayarlar'] : ['📄', 'Önizleme']
    return el.tagName === 'ASIDE' ? ['⚙', i === 0 ? 'Panel' : 'Panel ' + (i + 1)] : ['▣', 'İçerik']
  }
  function mobileTick() {
    var on = !!MQ.matches
    var root = document.documentElement
    if (on) root.setAttribute('data-ozk-m', '1')
    else root.removeAttribute('data-ozk-m')
    var bar = document.getElementById('ozk-mbar')
    if (!on) {
      if (bar) bar.remove()
      document.querySelectorAll('.ozk-mrow').forEach(function (r) {
        r.classList.remove('ozk-mrow')
        Array.prototype.forEach.call(r.children, function (c) {
          c.removeAttribute('data-ozk-show')
          c.removeAttribute('data-ozk-pane')
        })
      })
      return
    }
    // teklif önizlemesi ekrana sığsın
    root.style.setProperty('--ozk-mz', String(Math.min(1, Math.max(0.3, (window.innerWidth - 20) / 800))))
    var rows = Array.prototype.filter.call(document.querySelectorAll('#root div'), function (d) {
      if (d.children.length < 2 || d.offsetParent === null) return false
      var a = 0
      Array.prototype.forEach.call(d.children, function (c) {
        if (c.tagName === 'ASIDE') a++
      })
      return a > 0
    })
    var row = rows[0]
    document.querySelectorAll('.ozk-mrow').forEach(function (r) {
      if (r !== row) r.classList.remove('ozk-mrow')
    })
    if (!row) {
      if (bar) bar.style.display = 'none'
      return
    }
    row.classList.add('ozk-mrow')
    // açılır pencere varken alt sekme çubuğu gizlenir (pencerenin düğmelerini kapatmasın)
    var modalOpen = Array.prototype.some.call(document.querySelectorAll('#root .fixed.inset-0'), function (m) {
      return getComputedStyle(m).display !== 'none' && m.getBoundingClientRect().height > 0
    })
    root.classList.toggle('ozk-modal-open', modalOpen)
    row.__kind = row.querySelector('.print-sheet') ? 'quote' : /POZLAR/i.test((row.firstElementChild && row.firstElementChild.innerText) || '') ? 'studio' : 'other'
    var kids = Array.prototype.filter.call(row.children, function (c) {
      return c.tagName === 'ASIDE' || /flex-1/.test(String(c.className))
    })
    var key = row.__kind
    if (MPANE[key] == null || MPANE[key] >= kids.length) {
      // varsayılan: çizim / önizleme (aside olmayan)
      var def = 0
      kids.forEach(function (c, i) {
        if (c.tagName !== 'ASIDE') def = i
      })
      MPANE[key] = def
    }
    // yalnız paneller (aside / flex-1) gizlenir; satıra eklenen açılır pencereler (ör. "Ekle" → Marka & Profil Seçimi) dokunulmaz
    Array.prototype.forEach.call(row.children, function (c) {
      var k = kids.indexOf(c)
      if (k < 0) {
        c.removeAttribute('data-ozk-pane')
        c.removeAttribute('data-ozk-show')
        return
      }
      c.setAttribute('data-ozk-pane', '1')
      if (k === MPANE[key]) c.setAttribute('data-ozk-show', '1')
      else c.removeAttribute('data-ozk-show')
    })
    if (!bar) {
      bar = document.createElement('nav')
      bar.id = 'ozk-mbar'
      bar.className = 'ozk-no-print'
      bar.addEventListener('click', function (e) {
        if (e.target.closest('button[data-tools]')) {
          var ui = document.getElementById('ozk-theme-ui')
          if (ui) ui.classList.toggle('open')
          e.stopPropagation()
          return
        }
        var b = e.target.closest('button[data-i]')
        if (!b) return
        MPANE[bar.getAttribute('data-k')] = +b.getAttribute('data-i')
        mobileTick()
        refit()
      })
      document.body.appendChild(bar)
    }
    bar.style.display = ''
    var sig = key + kids.length + ':' + MPANE[key]
    if (bar.getAttribute('data-sig') !== sig) {
      bar.setAttribute('data-sig', sig)
      bar.setAttribute('data-k', key)
      bar.innerHTML = kids
        .map(function (c, i) {
          var l = paneLabel(row, c, i, kids.length)
          return '<button type="button" data-i="' + i + '"' + (i === MPANE[key] ? ' class="on"' : '') + '><b>' + l[0] + '</b><span>' + l[1] + '</span></button>'
        })
        .join('') + '<button type="button" data-tools><b>☰</b><span>Araçlar</span></button>'
    }
  }
  // panel değişince çizim / 3D yeni boyuta otursun
  function refit() {
    setTimeout(function () {
      window.dispatchEvent(new Event('resize'))
    }, 60)
  }
  // ===== Teklif metni: dil değişince katalogdan gelen Türkçe adlar da çevrilir =====
  // Yalnız teklif sayfasındaki (.print-sheet) yazı değişir; fiyat, ölçü, rakam ve kayıtlı veri değişmez.
  // Sütunlar: TR | EN | DE | FR | NL | IT | RU | AR (| ES | PT — I18N_ESPT'ten). Marka / model adları (Sinerji, Konfor, ACCADO…) çevrilmez.
  var I18N_COLS = { EN: 1, DE: 2, FR: 3, NL: 4, IT: 5, RU: 6, AR: 7, ES: 8, PT: 9 }
  var I18N_TERMS = [
    // --- profiller ---
    ['Kasa Profili', 'Frame Profile', 'Blendrahmenprofil', 'Profilé dormant', 'Kozijnprofiel', 'Profilo telaio', 'Профиль рамы', 'بروفيل الإطار'],
    ['Pervazlı Kasa', 'Renovation Frame', 'Renovierungsrahmen', 'Dormant rénovation', 'Renovatiekozijn', 'Telaio da ristrutturazione', 'Рама с наличником', 'إطار ترميم'],
    ['Pencere Kanat Profili', 'Window Sash Profile', 'Fensterflügelprofil', 'Profilé ouvrant fenêtre', 'Raamvleugelprofiel', 'Profilo anta finestra', 'Профиль створки окна', 'بروفيل ضلفة النافذة'],
    ['Pencere Kanat', 'Window Sash', 'Fensterflügel', 'Ouvrant fenêtre', 'Raamvleugel', 'Anta finestra', 'Створка окна', 'ضلفة النافذة'],
    ['Kapı Kanat Profili', 'Door Sash Profile', 'Türflügelprofil', 'Profilé ouvrant porte', 'Deurvleugelprofiel', 'Profilo anta porta', 'Профиль створки двери', 'بروفيل ضلفة الباب'],
    ['Kanat Profili', 'Sash Profile', 'Flügelprofil', 'Profilé ouvrant', 'Vleugelprofiel', 'Profilo anta', 'Профиль створки', 'بروفيل الضلفة'],
    ['Ortakayıt Profili', 'Mullion Profile', 'Pfostenprofil', 'Profilé meneau', 'Tussenstijlprofiel', 'Profilo montante', 'Профиль импоста', 'بروفيل القائم الأوسط'],
    ['Ortakayıt', 'Mullion', 'Pfosten', 'Meneau', 'Tussenstijl', 'Montante', 'Импост', 'قائم أوسط'],
    ['Orta Kayıt', 'Mullion', 'Pfosten', 'Meneau', 'Tussenstijl', 'Montante', 'Импост', 'قائم أوسط'],
    ['Çift Kanat Ara Profili', 'Double Sash Meeting Profile', 'Stulpprofil', 'Profilé de battement', 'Middenstijlprofiel', 'Profilo di battuta', 'Штульповый профиль', 'بروفيل التقاء الضلفتين'],
    ['Fugalı / Damlalıklı', 'Grooved / Drip', 'Mit Fuge / Tropfkante', 'Rainuré / à larmier', 'Gegroefd / met druiplijst', 'Scanalato / gocciolatoio', 'С пазом / отливом', 'بمجرى / مقطر'],
    ['Profil Sistemi', 'Profile System', 'Profilsystem', 'Système de profilés', 'Profielsysteem', 'Sistema di profili', 'Профильная система', 'نظام البروفيل'],
    ['Profile System', 'Profile System', 'Profilsystem', 'Système de profilés', 'Profielsysteem', 'Sistema di profili', 'Профильная система', 'نظام البروفيل'],
    ['Profili', 'Profile', 'Profil', 'Profilé', 'Profiel', 'Profilo', 'Профиль', 'بروفيل'],
    ['Profil', 'Profile', 'Profil', 'Profilé', 'Profiel', 'Profilo', 'Профиль', 'بروفيل'],
    ['Odacık', 'Chambers', 'Kammern', 'Chambres', 'Kamers', 'Camere', 'камер', 'حجرات'],
    ['Kasa', 'Frame', 'Rahmen', 'Dormant', 'Kozijn', 'Telaio', 'Рама', 'إطار'],
    ['Kanadı', 'Sash', 'Flügel', 'Ouvrant', 'Vleugel', 'Anta', 'Створка', 'ضلفة'],
    ['Kanat', 'Sash', 'Flügel', 'Ouvrant', 'Vleugel', 'Anta', 'Створка', 'ضلفة'],
    ['Pervaz', 'Cover Strip', 'Abdeckleiste', 'Couvre-joint', 'Afdeklijst', 'Coprifilo', 'Наличник', 'حلية تغطية'],
    ['Çıtasız', 'Without Bead', 'Ohne Glasleiste', 'Sans parclose', 'Zonder glaslat', 'Senza fermavetro', 'Без штапика', 'بدون حلية'],
    ['Çıtalar', 'Glazing Beads', 'Glasleisten', 'Parcloses', 'Glaslatten', 'Fermavetri', 'Штапики', 'حليات الزجاج'],
    ['Çıta', 'Glazing Bead', 'Glasleiste', 'Parclose', 'Glaslat', 'Fermavetro', 'Штапик', 'حلية الزجاج'],
    ['Conta', 'Gasket', 'Dichtung', 'Joint', 'Dichting', 'Guarnizione', 'Уплотнитель', 'جوان'],
    ['Takviye', 'Reinforcement', 'Verstärkung', 'Renfort', 'Versterking', 'Rinforzo', 'Армирование', 'تقوية'],
    ['Çelik Galvanizli Sac', 'Galvanised Steel', 'Verzinkter Stahl', 'Acier galvanisé', 'Verzinkt staal', 'Acciaio zincato', 'Оцинкованная сталь', 'صاج فولاذ مجلفن'],
    ['Standart', 'Standard', 'Standard', 'Standard', 'Standaard', 'Standard', 'Стандарт', 'قياسي'],
    ['Ağır', 'Heavy', 'Schwer', 'Renforcé', 'Zwaar', 'Pesante', 'Усиленное', 'ثقيل'],
    // --- açılım / doğrama ---
    ['Tek Kanat Çift Açılım', 'Single Sash Tilt & Turn', 'Einflügelig Dreh-Kipp', 'Oscillo-battant un vantail', 'Enkele vleugel draai-kiep', 'Anta singola anta-ribalta', 'Одностворчатое поворотно-откидное', 'ضلفة واحدة فتح مزدوج'],
    ['Tek Kanat Kapı', 'Single Leaf Door', 'Einflügelige Tür', 'Porte un vantail', 'Enkele deur', 'Porta ad anta singola', 'Одностворчатая дверь', 'باب ضلفة واحدة'],
    ['Çift Kanat', 'Double Sash', 'Zweiflügelig', 'Deux vantaux', 'Dubbele vleugel', 'Doppia anta', 'Двустворчатое', 'ضلفتان'],
    ['Tek Kanat', 'Single Sash', 'Einflügelig', 'Un vantail', 'Enkele vleugel', 'Anta singola', 'Одностворчатое', 'ضلفة واحدة'],
    ['Çift Açılım', 'Tilt & Turn', 'Dreh-Kipp', 'Oscillo-battant', 'Draai-kiep', 'Anta-ribalta', 'Поворотно-откидное', 'فتح مزدوج'],
    ['Tek Açılım', 'Side Hung', 'Dreh', 'Battant', 'Draai', 'Battente', 'Поворотное', 'فتح جانبي'],
    ['İçe Açılır', 'Inward Opening', 'Nach innen öffnend', 'Ouverture intérieure', 'Naar binnen draaiend', 'Apertura interna', 'Открывание внутрь', 'يفتح للداخل'],
    ['Dışa Açılır', 'Outward Opening', 'Nach außen öffnend', 'Ouverture extérieure', 'Naar buiten draaiend', 'Apertura esterna', 'Открывание наружу', 'يفتح للخارج'],
    ['İçe Açılım', 'Inward Opening', 'Nach innen öffnend', 'Ouverture intérieure', 'Naar binnen draaiend', 'Apertura interna', 'Открывание внутрь', 'فتح للداخل'],
    ['Dışa Açılım', 'Outward Opening', 'Nach außen öffnend', 'Ouverture extérieure', 'Naar buiten draaiend', 'Apertura esterna', 'Открывание наружу', 'فتح للخارج'],
    ['Vasistas', 'Bottom Hung', 'Kipp', 'Soufflet', 'Kiepraam', 'Vasistas', 'Откидное', 'فتح علوي'],
    ['Kaldır Sür', 'Lift & Slide', 'Hebe-Schiebe', 'Levant-coulissant', 'Hef-schuif', 'Alzante scorrevole', 'Подъёмно-раздвижная', 'رفع وسحب'],
    ['Kaldırma', 'Lift', 'Hebe', 'Levage', 'Hef', 'Alzante', 'Подъём', 'رفع'],
    ['Sürme', 'Sliding', 'Schiebe', 'Coulissant', 'Schuif', 'Scorrevole', 'Раздвижная', 'سحاب'],
    ['Sabit', 'Fixed', 'Festverglasung', 'Fixe', 'Vast', 'Fisso', 'Глухое', 'ثابت'],
    ['Birleşik Doğrama', 'Coupled Unit', 'Kopplung', 'Ensemble couplé', 'Gekoppeld element', 'Composizione accoppiata', 'Соединённая конструкция', 'وحدة مركبة'],
    ['Kompozit Doğrama', 'Composite Unit', 'Kombi-Element', 'Ensemble composé', 'Samengesteld element', 'Composizione', 'Комбинированная конструкция', 'وحدة مركبة'],
    ['Birleşik Poz', 'Coupled Position', 'Gekoppelte Position', 'Position couplée', 'Gekoppelde positie', 'Posizione accoppiata', 'Соединённая позиция', 'بند مركب'],
    ['Birleştirme', 'Coupling', 'Kopplung', 'Couplage', 'Koppeling', 'Accoppiamento', 'Соединение', 'وصلة'],
    ['Doğrama', 'Joinery', 'Element', 'Menuiserie', 'Kozijn', 'Serramento', 'Конструкция', 'نجارة'],
    ['Birimli', 'Unit', 'Element', 'éléments', 'Delig', 'Elementi', 'Элементная', 'وحدات'],
    ['Birim', 'Units', 'Elemente', 'éléments', 'Elementen', 'Elementi', 'элемента', 'وحدات'],
    ['Bölmeli', 'Section', 'Teilig', 'Sections', 'Vaks', 'Sezioni', 'Секционное', 'أقسام'],
    ['Pencere', 'Window', 'Fenster', 'Fenêtre', 'Raam', 'Finestra', 'Окно', 'نافذة'],
    ['Kapısı', 'Door', 'Tür', 'Porte', 'Deur', 'Porta', 'Дверь', 'باب'],
    ['Kapı', 'Door', 'Tür', 'Porte', 'Deur', 'Porta', 'Дверь', 'باب'],
    ['Balkon', 'Balcony', 'Balkon', 'Balcon', 'Balkon', 'Balcone', 'Балконная', 'شرفة'],
    ['Bitişik', 'Adjacent', 'Angrenzendes', 'Adjacente', 'Aangrenzend', 'Adiacente', 'Смежное', 'مجاور'],
    ['Salon', 'Living Room', 'Wohnzimmer', 'Salon', 'Woonkamer', 'Soggiorno', 'Гостиная', 'صالة'],
    ['Mutfak', 'Kitchen', 'Küche', 'Cuisine', 'Keuken', 'Cucina', 'Кухня', 'مطبخ'],
    ['Banyo', 'Bathroom', 'Bad', 'Salle de bain', 'Badkamer', 'Bagno', 'Ванная', 'حمام'],
    ['Yatak Odası', 'Bedroom', 'Schlafzimmer', 'Chambre', 'Slaapkamer', 'Camera da letto', 'Спальня', 'غرفة نوم'],
    ['Oda', 'Room', 'Zimmer', 'Pièce', 'Kamer', 'Stanza', 'Комната', 'غرفة'],
    ['Giriş', 'Entrance', 'Eingang', 'Entrée', 'Ingang', 'Ingresso', 'Вход', 'مدخل'],
    ['Merdiven', 'Staircase', 'Treppenhaus', 'Escalier', 'Trap', 'Scala', 'Лестница', 'درج'],
    ['Köşe', 'Corner', 'Eck', 'Angle', 'Hoek', 'Angolo', 'Угловое', 'زاوية'],
    ['Erker', 'Bay', 'Erker', 'Oriel', 'Erker', 'Bovindo', 'Эркер', 'شرفة بارزة'],
    // --- eşik / ek profiller ---
    ['Eşik Altı Özel Yükseltme', 'Special Sub-Sill Extension', 'Spezial-Sockelaufstockung', 'Rehausse spéciale sous seuil', 'Speciale onderdorpelverhoging', 'Rialzo speciale sotto soglia', 'Специальный подставочный профиль порога', 'رفع خاص أسفل العتبة'],
    ['Eşik Altı Yükseltme', 'Sub-Sill Extension', 'Sockelaufstockung', 'Rehausse sous seuil', 'Onderdorpelverhoging', 'Rialzo sotto soglia', 'Подставочный профиль порога', 'رفع أسفل العتبة'],
    ['Düşük Eşik', 'Low Threshold', 'Niedrige Schwelle', 'Seuil bas', 'Lage drempel', 'Soglia ribassata', 'Низкий порог', 'عتبة منخفضة'],
    ['Eşik', 'Threshold', 'Schwelle', 'Seuil', 'Drempel', 'Soglia', 'Порог', 'عتبة'],
    ['Yükseltme', 'Extension', 'Aufstockung', 'Rehausse', 'Verhoging', 'Rialzo', 'Расширитель', 'رفع'],
    ['Denizlik', 'Window Sill', 'Fensterbank', 'Appui de fenêtre', 'Vensterbank', 'Davanzale', 'Отлив', 'عتبة نافذة'],
    ['Genleşme', 'Expansion', 'Dehnungs', 'Dilatation', 'Uitzetting', 'Dilatazione', 'Компенсационный', 'تمدد'],
    ['Bağlantı', 'Connection', 'Verbindung', 'Raccord', 'Verbinding', 'Collegamento', 'Соединение', 'وصلة'],
    ['Statik', 'Static', 'Statik', 'Statique', 'Statisch', 'Statico', 'Статический', 'إنشائي'],
    ['Alüminyum', 'Aluminium', 'Aluminium', 'Aluminium', 'Aluminium', 'Alluminio', 'Алюминий', 'ألومنيوم'],
    // --- panjur / sineklik ---
    ['Monoblok Kutu', 'Monoblock Box', 'Aufsatzkasten', 'Coffre monobloc', 'Opzetkast', 'Cassonetto monoblocco', 'Моноблочный короб', 'صندوق مونوبلوك'],
    ['Monoblok Panjur', 'Monoblock Roller Shutter', 'Aufsatzrollladen', 'Volet roulant monobloc', 'Opzetrolluik', 'Avvolgibile monoblocco', 'Моноблочная рольставня', 'شتر مونوبلوك'],
    ['Monoblok', 'Monoblock', 'Aufsatz', 'Monobloc', 'Opzet', 'Monoblocco', 'Моноблок', 'مونوبلوك'],
    ['EPS Köpük Yalıtımlı', 'EPS Foam Insulated', 'EPS-schaumgedämmt', 'Isolé mousse EPS', 'EPS-schuim geïsoleerd', 'Isolato in schiuma EPS', 'С утеплением ППС', 'معزول برغوة EPS'],
    ['Yalıtımlı', 'Insulated', 'Gedämmt', 'Isolé', 'Geïsoleerd', 'Isolato', 'Утеплённый', 'معزول'],
    ['Panjur', 'Roller Shutter', 'Rollladen', 'Volet roulant', 'Rolluik', 'Avvolgibile', 'Рольставня', 'شتر'],
    ['Lento', 'Lintel', 'Sturz', 'Linteau', 'Latei', 'Architrave', 'Перемычка', 'عتبة علوية'],
    ['Kutu', 'Box', 'Kasten', 'Coffre', 'Kast', 'Cassonetto', 'Короб', 'صندوق'],
    ['Lamel', 'Slat', 'Lamelle', 'Lame', 'Lamel', 'Stecca', 'Ламель', 'شريحة'],
    ['Dikme', 'Guide Rail', 'Führungsschiene', 'Coulisse', 'Geleider', 'Guida', 'Направляющая', 'مجرى'],
    ['Motorlu', 'Motorised', 'Motorisiert', 'Motorisé', 'Gemotoriseerd', 'Motorizzato', 'С электроприводом', 'بمحرك'],
    ['Manuel', 'Manual', 'Manuell', 'Manuel', 'Handmatig', 'Manuale', 'Ручной', 'يدوي'],
    ['Jaluzili', 'Louvred', 'Mit Lamellen', 'À lames', 'Met lamellen', 'A lamelle', 'Жалюзийный', 'بشرائح'],
    ['Jaluzi', 'Venetian Blind', 'Jalousie', 'Store vénitien', 'Jaloezie', 'Veneziana', 'Жалюзи', 'ستارة شرائح'],
    ['Plise Sürme Sineklik', 'Pleated Sliding Insect Screen', 'Plissee-Schiebe-Insektenschutz', 'Moustiquaire plissée coulissante', 'Plissé schuifhor', 'Zanzariera plissettata scorrevole', 'Плиссе-москитная сетка (раздвижная)', 'شبك ناموس بليسيه منزلق'],
    ['Pileli Sineklik', 'Pleated Insect Screen', 'Plissee-Insektenschutz', 'Moustiquaire plissée', 'Plissé hor', 'Zanzariera plissettata', 'Плиссе-москитная сетка', 'شبك ناموس بليسيه'],
    ['Sineklik', 'Insect Screen', 'Insektenschutz', 'Moustiquaire', 'Hor', 'Zanzariera', 'Москитная сетка', 'شبك ناموس'],
    ['Plise', 'Pleated', 'Plissee', 'Plissé', 'Plissé', 'Plissettato', 'Плиссе', 'بليسيه'],
    ['İmalat Ölçüsü', 'Manufacturing Size', 'Fertigungsmaß', 'Cote de fabrication', 'Productiemaat', 'Misura di produzione', 'Производственный размер', 'مقاس التصنيع'],
    ['Net Tül', 'Net Mesh', 'Netto-Gewebe', 'Toile nette', 'Netto gaas', 'Rete netta', 'Сетка нетто', 'الشبك الصافي'],
    ['Tül', 'Mesh', 'Gewebe', 'Toile', 'Gaas', 'Rete', 'Сетка', 'شبك'],
    ['Fırça', 'Brush', 'Bürste', 'Brosse', 'Borstel', 'Spazzolino', 'Щётка', 'فرشاة'],
    // --- cam ---
    ['Sıcak Kenar', 'Warm Edge', 'Warme Kante', 'Intercalaire chaud', 'Warme rand', 'Canalina calda', 'Тёплая рамка', 'حافة دافئة'],
    ['Karolaj', 'Georgian Bars', 'Sprossen', 'Petits-bois', 'Roedes', 'Inglesine', 'Раскладка', 'تقسيمات زخرفية'],
    ['Isıcam', 'Insulating Glass', 'Isolierglas', 'Double vitrage', 'Isolatieglas', 'Vetrocamera', 'Стеклопакет', 'زجاج عازل'],
    ['Düzcam', 'Clear Float', 'Floatglas', 'Verre clair', 'Floatglas', 'Vetro float', 'Флоат-стекло', 'زجاج شفاف'],
    ['Buzlu', 'Frosted', 'Satiniert', 'Dépoli', 'Gezandstraald', 'Satinato', 'Матовое', 'مصنفر'],
    ['Lamine', 'Laminated', 'Verbund', 'Feuilleté', 'Gelaagd', 'Stratificato', 'Триплекс', 'مصفح'],
    ['Temperli', 'Tempered', 'Gehärtet', 'Trempé', 'Gehard', 'Temperato', 'Закалённое', 'مقسى'],
    ['Temper', 'Tempered', 'Gehärtet', 'Trempé', 'Gehard', 'Temperato', 'Закалённое', 'مقسى'],
    ['Reflekte', 'Reflective', 'Reflektierend', 'Réfléchissant', 'Reflecterend', 'Riflettente', 'Отражающее', 'عاكس'],
    ['Akustik', 'Acoustic', 'Schallschutz', 'Acoustique', 'Akoestisch', 'Acustico', 'Шумозащитное', 'عازل للصوت'],
    ['Güvenlikli', 'Safety', 'Sicherheits', 'De sécurité', 'Veiligheids', 'Di sicurezza', 'Безопасное', 'أمان'],
    ['Güvenlik', 'Security', 'Sicherheit', 'Sécurité', 'Veiligheid', 'Sicurezza', 'Безопасность', 'أمان'],
    ['Üçlü', 'Triple', 'Dreifach', 'Triple', 'Drievoudig', 'Triplo', 'Тройной', 'ثلاثي'],
    ['İkili', 'Double', 'Zweifach', 'Double', 'Dubbel', 'Doppio', 'Двойной', 'مزدوج'],
    ['Camlar', 'Glazing', 'Verglasung', 'Vitrages', 'Beglazing', 'Vetri', 'Стёкла', 'الزجاج'],
    ['Cam', 'Glass', 'Glas', 'Verre', 'Glas', 'Vetro', 'Стекло', 'زجاج'],
    ['Dolgu', 'Infill', 'Füllung', 'Remplissage', 'Vulling', 'Tamponamento', 'Заполнение', 'حشوة'],
    ['Düz Sandviç Panel', 'Flat Sandwich Panel', 'Glattes Sandwichpaneel', 'Panneau sandwich lisse', 'Vlak sandwichpaneel', 'Pannello sandwich liscio', 'Гладкая сэндвич-панель', 'لوح ساندويتش مستوٍ'],
    ['Sandviç Panel', 'Sandwich Panel', 'Sandwichpaneel', 'Panneau sandwich', 'Sandwichpaneel', 'Pannello sandwich', 'Сэндвич-панель', 'لوح ساندويتش'],
    ['PVC Lambri', 'PVC Cladding', 'PVC-Paneel', 'Lambris PVC', 'PVC-lambrisering', 'Perlinato PVC', 'ПВХ-вагонка', 'تكسية PVC'],
    ['Lambri', 'Cladding', 'Paneel', 'Lambris', 'Lambrisering', 'Perlinato', 'Вагонка', 'تكسية'],
    ['Paneli', 'Panel', 'Paneel', 'Panneau', 'Paneel', 'Pannello', 'Панель', 'لوح'],
    ['Renkli', 'Tinted', 'Getönt', 'Teinté', 'Getint', 'Colorato', 'Тонированное', 'ملون'],
    // --- donanım ---
    ['Kol Yüksekliği (Alttan)', 'Handle Height (from bottom)', 'Griffhöhe (von unten)', 'Hauteur poignée (depuis le bas)', 'Greephoogte (vanaf onder)', 'Altezza maniglia (dal basso)', 'Высота ручки (снизу)', 'ارتفاع المقبض (من الأسفل)'],
    ['Basma Kol', 'Lever Handle', 'Drückergarnitur', 'Béquille', 'Deurkruk', 'Maniglia a leva', 'Нажимная ручка', 'مقبض ضغط'],
    ['Kollu', 'with Handle', 'mit Griff', 'avec poignée', 'met kruk', 'con maniglia', 'с ручкой', 'بمقبض'],
    ['Kol', 'Handle', 'Griff', 'Poignée', 'Kruk', 'Maniglia', 'Ручка', 'مقبض'],
    ['Menteşeli', 'Hinged', 'Mit Bändern', 'À paumelles', 'Met scharnieren', 'Con cerniere', 'На петлях', 'بمفصلات'],
    ['Menteşe', 'Hinge', 'Band', 'Paumelle', 'Scharnier', 'Cerniera', 'Петля', 'مفصلة'],
    ['Kilitli', 'Lockable', 'Abschließbar', 'Verrouillable', 'Afsluitbaar', 'Con serratura', 'С замком', 'بقفل'],
    ['Kilitsiz', 'Without Lock', 'Ohne Schloss', 'Sans serrure', 'Zonder slot', 'Senza serratura', 'Без замка', 'بدون قفل'],
    ['Kilidi', 'Lock', 'Schloss', 'Serrure', 'Slot', 'Serratura', 'Замок', 'قفل'],
    ['Kilit', 'Lock', 'Schloss', 'Serrure', 'Slot', 'Serratura', 'Замок', 'قفل'],
    ['Kilitleme', 'Locking', 'Verriegelung', 'Verrouillage', 'Vergrendeling', 'Chiusura', 'Запирание', 'إقفال'],
    ['Levyeli', 'with Lever Bolt', 'mit Kantriegel', 'à crémone', 'met kantschuif', 'con leva', 'с шпингалетом', 'بمزلاج'],
    ['Levye', 'Lever Bolt', 'Kantriegel', 'Crémone', 'Kantschuif', 'Leva', 'Шпингалет', 'مزلاج'],
    ['İspanyoletli', 'Espagnolette', 'Mit Treibstange', 'À crémone', 'Met espagnolet', 'Con cremonese', 'С кремоном', 'بقفل إسبانيوليت'],
    ['Aksesuarı', 'Accessory', 'Zubehör', 'Accessoire', 'Accessoire', 'Accessorio', 'Аксессуар', 'إكسسوار'],
    ['Aksesuar', 'Accessories', 'Zubehör', 'Accessoires', 'Accessoires', 'Accessori', 'Аксессуары', 'إكسسوارات'],
    ['Donanım', 'Hardware', 'Beschlag', 'Quincaillerie', 'Beslag', 'Ferramenta', 'Фурнитура', 'إكسسوارات'],
    ['Seti', 'Set', 'Set', 'Kit', 'Set', 'Kit', 'Комплект', 'طقم'],
    ['Takım', 'Set', 'Satz', 'Ensemble', 'Set', 'Set', 'Комплект', 'طقم'],
    ['Yerli', 'Domestic', 'Inländisch', 'Local', 'Binnenlands', 'Nazionale', 'Местная', 'محلي'],
    ['İthal', 'Imported', 'Importiert', 'Importé', 'Geïmporteerd', 'Importato', 'Импортная', 'مستورد'],
    ['Basit', 'Basic', 'Einfach', 'Simple', 'Eenvoudig', 'Semplice', 'Простой', 'بسيط'],
    ['Otomatik', 'Automatic', 'Automatisch', 'Automatique', 'Automatisch', 'Automatico', 'Автоматический', 'أوتوماتيكي'],
    ['Pistonlu', 'with Damper', 'Mit Dämpfer', 'Avec amortisseur', 'Met demper', 'Con ammortizzatore', 'С доводчиком', 'بمكبس'],
    ['Gizli', 'Concealed', 'Verdeckt', 'Invisible', 'Verdekt', 'A scomparsa', 'Скрытый', 'مخفي'],
    ['Mikro Havalandırma', 'Micro-ventilation', 'Spaltlüftung', 'Micro-ventilation', 'Microventilatie', 'Microventilazione', 'Микропроветривание', 'تهوية دقيقة'],
    ['Havalandırmalı', 'Ventilated', 'Belüftet', 'Ventilé', 'Geventileerd', 'Ventilato', 'С вентиляцией', 'مهوى'],
    ['Dekoratif', 'Decorative', 'Dekorativ', 'Décoratif', 'Decoratief', 'Decorativo', 'Декоративный', 'زخرفي'],
    ['Sistemi', 'System', 'System', 'Système', 'Systeem', 'Sistema', 'Система', 'نظام'],
    ['Sistem', 'System', 'System', 'Système', 'Systeem', 'Sistema', 'Система', 'نظام'],
    ['Özel', 'Special', 'Spezial', 'Spécial', 'Speciaal', 'Speciale', 'Специальный', 'خاص'],
    ['Opsiyonu', 'Option', 'Option', 'Option', 'Optie', 'Opzione', 'Опция', 'خيار'],
    ['Toplam', 'Total', 'Gesamt', 'Total', 'Totaal', 'Totale', 'Итого', 'الإجمالي'],
    ['Renk', 'Colour', 'Farbe', 'Couleur', 'Kleur', 'Colore', 'Цвет', 'اللون'],
    ['Sağ', 'Right', 'Rechts', 'Droite', 'Rechts', 'Destra', 'Правое', 'يمين'],
    ['Sol', 'Left', 'Links', 'Gauche', 'Links', 'Sinistra', 'Левое', 'يسار'],
    ['Üst', 'Top', 'Oben', 'Haut', 'Boven', 'Sopra', 'Верх', 'أعلى'],
    ['Alt', 'Bottom', 'Unten', 'Bas', 'Onder', 'Sotto', 'Низ', 'أسفل'],
    ['Yatay', 'Horizontal', 'Horizontal', 'Horizontal', 'Horizontaal', 'Orizzontale', 'Горизонтальный', 'أفقي'],
    ['Dikey', 'Vertical', 'Vertikal', 'Vertical', 'Verticaal', 'Verticale', 'Вертикальный', 'عمودي'],
    ['İç', 'Inside', 'Innen', 'Int.', 'Binnen', 'Interno', 'Внутр.', 'داخلي'],
    ['Dış', 'Outside', 'Außen', 'Ext.', 'Buiten', 'Esterno', 'Наруж.', 'خارجي'],
    ['Ve', 'and', 'und', 'et', 'en', 'e', 'и', 'و'],
    ['ve', 'and', 'und', 'et', 'en', 'e', 'и', 'و'],
    ['ile', 'with', 'mit', 'avec', 'met', 'con', 'с', 'مع'],
    // --- renkler ---
    ['Hareli Antrasit', 'Textured Anthracite', 'Anthrazit strukturiert', 'Anthracite texturé', 'Antraciet structuur', 'Antracite goffrato', 'Антрацит структурный', 'أنثراسايت محبب'],
    ['Hareli', 'Textured', 'Strukturiert', 'Texturé', 'Structuur', 'Goffrato', 'Структурный', 'محبب'],
    ['Antrasit', 'Anthracite', 'Anthrazit', 'Anthracite', 'Antraciet', 'Antracite', 'Антрацит', 'أنثراسايت'],
    ['Altın Meşe', 'Golden Oak', 'Goldeiche', 'Chêne doré', 'Goudeiken', 'Rovere dorato', 'Золотой дуб', 'بلوط ذهبي'],
    ['Koyu Kahve', 'Dark Brown', 'Dunkelbraun', 'Brun foncé', 'Donkerbruin', 'Marrone scuro', 'Тёмно-коричневый', 'بني غامق'],
    ['Gri Bej', 'Grey Beige', 'Graubeige', 'Beige gris', 'Grijsbeige', 'Grigio beige', 'Серо-бежевый', 'بيج رمادي'],
    ['Gümüş Gri', 'Silver Grey', 'Silbergrau', 'Gris argent', 'Zilvergrijs', 'Grigio argento', 'Серебристо-серый', 'رمادي فضي'],
    ['Beyaz', 'White', 'Weiß', 'Blanc', 'Wit', 'Bianco', 'Белый', 'أبيض'],
    ['Siyah', 'Black', 'Schwarz', 'Noir', 'Zwart', 'Nero', 'Чёрный', 'أسود'],
    ['Grisi', 'Grey', 'Grau', 'Gris', 'Grijs', 'Grigio', 'Серый', 'رمادي'],
    ['Gri', 'Grey', 'Grau', 'Gris', 'Grijs', 'Grigio', 'Серый', 'رمادي'],
    ['Kahve', 'Brown', 'Braun', 'Brun', 'Bruin', 'Marrone', 'Коричневый', 'بني'],
    ['Krem', 'Cream', 'Creme', 'Crème', 'Crème', 'Crema', 'Кремовый', 'كريمي'],
    ['Yeşil', 'Green', 'Grün', 'Vert', 'Groen', 'Verde', 'Зелёный', 'أخضر'],
    ['Kırmızı', 'Red', 'Rot', 'Rouge', 'Rood', 'Rosso', 'Красный', 'أحمر'],
    ['Mavi', 'Blue', 'Blau', 'Bleu', 'Blauw', 'Blu', 'Синий', 'أزرق'],
    ['Meşesi', 'Oak', 'Eiche', 'Chêne', 'Eiken', 'Rovere', 'Дуб', 'بلوط'],
    ['Meşe', 'Oak', 'Eiche', 'Chêne', 'Eiken', 'Rovere', 'Дуб', 'بلوط'],
    ['Ceviz', 'Walnut', 'Nussbaum', 'Noyer', 'Noten', 'Noce', 'Орех', 'جوز'],
    ['Maun', 'Mahogany', 'Mahagoni', 'Acajou', 'Mahonie', 'Mogano', 'Красное дерево', 'ماهوجني'],
    ['Fındık', 'Hazelnut', 'Haselnuss', 'Noisette', 'Hazelnoot', 'Nocciola', 'Лесной орех', 'بندقي'],
    ['Kiraz', 'Cherry', 'Kirsche', 'Merisier', 'Kers', 'Ciliegio', 'Вишня', 'كرزي'],
    ['Dişbudak', 'Ash', 'Esche', 'Frêne', 'Essen', 'Frassino', 'Ясень', 'دردار'],
    ['Zencefil', 'Ginger', 'Ingwer', 'Gingembre', 'Gember', 'Zenzero', 'Имбирь', 'زنجبيلي'],
    ['Bazalt', 'Basalt', 'Basalt', 'Basalte', 'Basalt', 'Basalto', 'Базальт', 'بازلتي'],
    ['Kuvars', 'Quartz', 'Quarz', 'Quartz', 'Kwarts', 'Quarzo', 'Кварц', 'كوارتز'],
    ['Bakır', 'Copper', 'Kupfer', 'Cuivre', 'Koper', 'Rame', 'Медь', 'نحاسي'],
    ['Platin', 'Platinum', 'Platin', 'Platine', 'Platina', 'Platino', 'Платина', 'بلاتيني'],
    ['Vizon', 'Mink', 'Nerz', 'Vison', 'Nerts', 'Visone', 'Норка', 'منك'],
    ['Arduvaz', 'Slate', 'Schiefer', 'Ardoise', 'Leisteen', 'Ardesia', 'Сланец', 'أردوازي'],
    ['Kristal', 'Crystal', 'Kristall', 'Cristal', 'Kristal', 'Cristallo', 'Кристалл', 'كريستال'],
    ['Metalik', 'Metallic', 'Metallic', 'Métallisé', 'Metallic', 'Metallizzato', 'Металлик', 'معدني'],
    ['Parlak', 'Gloss', 'Glänzend', 'Brillant', 'Glanzend', 'Lucido', 'Глянцевый', 'لامع'],
    ['Mat', 'Matt', 'Matt', 'Mat', 'Mat', 'Opaco', 'Матовый', 'مطفي'],
    ['Ahşap', 'Wood', 'Holz', 'Bois', 'Hout', 'Legno', 'Дерево', 'خشب'],
    ['Doğal', 'Natural', 'Natur', 'Naturel', 'Naturel', 'Naturale', 'Натуральный', 'طبيعي'],
    ['Rustik', 'Rustic', 'Rustikal', 'Rustique', 'Rustiek', 'Rustico', 'Рустик', 'ريفي'],
    ['Antik', 'Antique', 'Antik', 'Antique', 'Antiek', 'Antico', 'Антик', 'عتيق'],
    ['Eskitilmiş', 'Aged', 'Gealtert', 'Vieilli', 'Verouderd', 'Invecchiato', 'Состаренный', 'معتق'],
    ['Yanmış', 'Burnt', 'Gebrannt', 'Brûlé', 'Gebrand', 'Bruciato', 'Обожжённый', 'محروق'],
    ['Akdeniz', 'Mediterranean', 'Mediterran', 'Méditerranéen', 'Mediterraan', 'Mediterraneo', 'Средиземноморский', 'متوسطي'],
    ['Koyu', 'Dark', 'Dunkel', 'Foncé', 'Donker', 'Scuro', 'Тёмный', 'غامق'],
    ['Açık', 'Light', 'Hell', 'Clair', 'Licht', 'Chiaro', 'Светлый', 'فاتح'],
    // --- ülkeler ---
    ['Belçika', 'Belgium', 'Belgien', 'Belgique', 'België', 'Belgio', 'Бельгия', 'بلجيكا'],
    ['Almanya', 'Germany', 'Deutschland', 'Allemagne', 'Duitsland', 'Germania', 'Германия', 'ألمانيا'],
    ['Hollanda', 'Netherlands', 'Niederlande', 'Pays-Bas', 'Nederland', 'Paesi Bassi', 'Нидерланды', 'هولندا'],
    ['Fransa', 'France', 'Frankreich', 'France', 'Frankrijk', 'Francia', 'Франция', 'فرنسا'],
    ['İtalya', 'Italy', 'Italien', 'Italie', 'Italië', 'Italia', 'Италия', 'إيطاليا'],
    ['İspanya', 'Spain', 'Spanien', 'Espagne', 'Spanje', 'Spagna', 'Испания', 'إسبانيا'],
    ['İngiltere', 'United Kingdom', 'Vereinigtes Königreich', 'Royaume-Uni', 'Verenigd Koninkrijk', 'Regno Unito', 'Великобритания', 'المملكة المتحدة'],
    ['İrlanda', 'Ireland', 'Irland', 'Irlande', 'Ierland', 'Irlanda', 'Ирландия', 'أيرلندا'],
    ['Avusturya', 'Austria', 'Österreich', 'Autriche', 'Oostenrijk', 'Austria', 'Австрия', 'النمسا'],
    ['İsviçre', 'Switzerland', 'Schweiz', 'Suisse', 'Zwitserland', 'Svizzera', 'Швейцария', 'سويسرا'],
    ['Lüksemburg', 'Luxembourg', 'Luxemburg', 'Luxembourg', 'Luxemburg', 'Lussemburgo', 'Люксембург', 'لوكسمبورغ'],
    ['Danimarka', 'Denmark', 'Dänemark', 'Danemark', 'Denemarken', 'Danimarca', 'Дания', 'الدنمارك'],
    ['İsveç', 'Sweden', 'Schweden', 'Suède', 'Zweden', 'Svezia', 'Швеция', 'السويد'],
    ['Norveç', 'Norway', 'Norwegen', 'Norvège', 'Noorwegen', 'Norvegia', 'Норвегия', 'النرويج'],
    ['Polonya', 'Poland', 'Polen', 'Pologne', 'Polen', 'Polonia', 'Польша', 'بولندا'],
    ['Romanya', 'Romania', 'Rumänien', 'Roumanie', 'Roemenië', 'Romania', 'Румыния', 'رومانيا'],
    ['Bulgaristan', 'Bulgaria', 'Bulgarien', 'Bulgarie', 'Bulgarije', 'Bulgaria', 'Болгария', 'بلغاريا'],
    ['Yunanistan', 'Greece', 'Griechenland', 'Grèce', 'Griekenland', 'Grecia', 'Греция', 'اليونان'],
    ['Gürcistan', 'Georgia', 'Georgien', 'Géorgie', 'Georgië', 'Georgia', 'Грузия', 'جورجيا'],
    ['Azerbaycan', 'Azerbaijan', 'Aserbaidschan', 'Azerbaïdjan', 'Azerbeidzjan', 'Azerbaigian', 'Азербайджан', 'أذربيجان'],
    ['Rusya', 'Russia', 'Russland', 'Russie', 'Rusland', 'Russia', 'Россия', 'روسيا'],
    ['Ukrayna', 'Ukraine', 'Ukraine', 'Ukraine', 'Oekraïne', 'Ucraina', 'Украина', 'أوكرانيا'],
    ['Kazakistan', 'Kazakhstan', 'Kasachstan', 'Kazakhstan', 'Kazachstan', 'Kazakistan', 'Казахстан', 'كازاخستان'],
    ['Irak', 'Iraq', 'Irak', 'Irak', 'Irak', 'Iraq', 'Ирак', 'العراق'],
    ['Kuveyt', 'Kuwait', 'Kuwait', 'Koweït', 'Koeweit', 'Kuwait', 'Кувейт', 'الكويت'],
    ['Katar', 'Qatar', 'Katar', 'Qatar', 'Qatar', 'Qatar', 'Катар', 'قطر'],
    ['Suudi Arabistan', 'Saudi Arabia', 'Saudi-Arabien', 'Arabie saoudite', 'Saoedi-Arabië', 'Arabia Saudita', 'Саудовская Аравия', 'السعودية'],
    ['Birleşik Arap Emirlikleri', 'United Arab Emirates', 'Vereinigte Arabische Emirate', 'Émirats arabes unis', 'Verenigde Arabische Emiraten', 'Emirati Arabi Uniti', 'ОАЭ', 'الإمارات'],
    ['Lübnan', 'Lebanon', 'Libanon', 'Liban', 'Libanon', 'Libano', 'Ливан', 'لبنان'],
    ['Ürdün', 'Jordan', 'Jordanien', 'Jordanie', 'Jordanië', 'Giordania', 'Иордания', 'الأردن'],
    ['Kıbrıs', 'Cyprus', 'Zypern', 'Chypre', 'Cyprus', 'Cipro', 'Кипр', 'قبرص'],
    ['Amerika', 'USA', 'USA', 'États-Unis', 'VS', 'USA', 'США', 'أمريكا'],
    ['Kanada', 'Canada', 'Kanada', 'Canada', 'Canada', 'Canada', 'Канада', 'كندا'],
    // --- teklifte çevrilmeden kalan kelimeler (B6) ---
    ['Çift Sürme', 'Double Sliding', 'Doppelschiebe', 'Double coulissant', 'Dubbel schuif', 'Doppio scorrevole', 'Двойная раздвижная', 'منزلق مزدوج', 'Corredera doble', 'De correr dupla'],
    ['Çift', 'Double', 'Doppel', 'Double', 'Dubbel', 'Doppio', 'Двойной', 'مزدوج', 'Doble', 'Duplo'],
    ['Hareketli', 'Movable', 'Beweglich', 'Mobile', 'Beweegbaar', 'Mobile', 'Подвижный', 'متحرك', 'Móvil', 'Móvel'],
    ['Orta', 'Centre', 'Mitte', 'Centre', 'Midden', 'Centrale', 'Средний', 'وسط', 'Central', 'Central'],
    ['Ray', 'Track', 'Laufschiene', 'Rail', 'Rail', 'Binario', 'Направляющая', 'سكة', 'Carril', 'Calha'],
    ['Fransız', 'French', 'Französisch', 'Français', 'Frans', 'Francese', 'Французский', 'فرنسي', 'Francés', 'Francês'],
    ['Kaldır-Sür', 'Lift & Slide', 'Hebe-Schiebe', 'Levant-coulissant', 'Hef-schuif', 'Alzante scorrevole', 'Подъёмно-раздвижная', 'رفع وانزلاق', 'Elevable corredera', 'Elevatória de correr'],
    ['Isı Yalıtımlı', 'Thermally Insulated', 'Wärmegedämmt', 'Isolation thermique', 'Thermisch geïsoleerd', 'Isolato termicamente', 'Теплоизолированный', 'معزول حرارياً', 'Con aislamiento térmico', 'Com isolamento térmico'],
    ['Isı', 'Thermal', 'Wärme', 'Thermique', 'Thermisch', 'Termico', 'Тепловой', 'حراري', 'Térmico', 'Térmico'],
    ['Kenet', 'Interlock', 'Verriegelungsprofil', 'Chicane', 'Koppelprofiel', 'Profilo di riscontro', 'Замковый профиль', 'بروفيل تعشيق', 'Perfil de enganche', 'Perfil de encaixe'],
    ['Levha', 'Sheet', 'Platte', 'Plaque', 'Plaat', 'Lastra', 'Лист', 'لوح', 'Placa', 'Placa'],
    ['Yeni Nesil', 'New Generation', 'Neue Generation', 'Nouvelle génération', 'Nieuwe generatie', 'Nuova generazione', 'Новое поколение', 'جيل جديد', 'Nueva generación', 'Nova geração'],
    ['Nokta', 'Point', 'Punkt', 'Points', 'Punts', 'Punti', 'Точечный', 'نقاط', 'Puntos', 'Pontos'],
    ['Görüş', 'Sight Line', 'Ansichtsbreite', 'Ligne de vue', 'Zichtlijn', 'Linea di vista', 'Видимая ширина', 'خط الرؤية', 'Línea de visión', 'Linha de visão'],
    ['Havuz Kol', 'Flush Pull', 'Griffmuschel', 'Poignée cuvette', 'Komgreep', 'Maniglia a incasso', 'Утопленная ручка', 'مقبض غائر', 'Manilla embutida', 'Puxador embutido'],
    ['Havuz', 'Flush', 'Mulde', 'Cuvette', 'Kom', 'Incasso', 'Утопленный', 'غائر', 'Embutido', 'Embutido'],
    ['Hemyüz', 'Flush', 'Flächenbündig', 'Affleurant', 'Vlak', 'Complanare', 'Вровень', 'مستوي', 'Enrasado', 'Nivelado'],
    ['Kancalı Dilli', 'Hook-Bolt', 'Hakenriegel', 'Pêne crochet', 'Haakschoot', 'Scrocco a gancio', 'Крючковый ригель', 'لسان خطافي', 'Pestillo de gancho', 'Lingueta de gancho'],
    ['Cam Çıtası', 'Glazing Bead', 'Glasleiste', 'Parclose', 'Glaslat', 'Fermavetro', 'Штапик', 'حلق الزجاج', 'Junquillo', 'Bite'],
    ['Çıtası', 'Bead', 'Leiste', 'Parclose', 'Lat', 'Fermavetro', 'Штапик', 'حلق', 'Junquillo', 'Bite'],
    ['İnce', 'Slim', 'Schmal', 'Fin', 'Smal', 'Sottile', 'Узкий', 'نحيف', 'Estrecho', 'Estreito'],
    ['Şema', 'Scheme', 'Schema', 'Schéma', 'Schema', 'Schema', 'Схема', 'مخطط', 'Esquema', 'Esquema'],
    ['Alman', 'German', 'Deutsch', 'Allemand', 'Duits', 'Tedesco', 'Немецкий', 'ألماني', 'Alemán', 'Alemão'],
    ['Üstü Vasistas', 'Top Bottom Hung', 'Oberlicht Kipp', 'Imposte à soufflet', 'Bovenlicht kiep', 'Sopraluce a ribalta', 'Фрамуга откидная', 'نافذة علوية قلابة', 'Montante abatible', 'Bandeira basculante'],
    ['Üstü', 'Top', 'Oberlicht', 'Imposte', 'Bovenlicht', 'Sopraluce', 'Верх', 'علوي', 'Superior', 'Superior'],
    ['Dolgusu', 'Infill', 'Füllung', 'Remplissage', 'Vulling', 'Tamponamento', 'Заполнение', 'حشوة', 'Relleno', 'Enchimento'],
    ['Birleşik', 'Coupled', 'Gekoppelt', 'Couplé', 'Gekoppeld', 'Accoppiato', 'Соединённый', 'مقترن', 'Acoplado', 'Acoplado'],
    ['Yan', 'Side', 'Seiten', 'Latéral', 'Zij', 'Laterale', 'Боковой', 'جانبي', 'Lateral', 'Lateral'],
    ['GIZLI', 'CONCEALED', 'VERDECKT', 'INVISIBLE', 'VERBORGEN', 'A SCOMPARSA', 'СКРЫТЫЙ', 'مخفي', 'OCULTO', 'OCULTO'],
    ['Testere', 'Sawtooth', 'Sägezahn', 'Dents de scie', 'Zaagtand', 'Dente di sega', 'Пилообразный', 'منشاري', 'Diente de sierra', 'Dente de serra'],
    ['Boru', 'Tube', 'Rohr', 'Tube', 'Buis', 'Tubo', 'Труба', 'أنبوب', 'Tubo', 'Tubo'],
    ['Alüminyum Panel Kapı', 'Aluminium Panel Door', 'Aluminium-Paneeltür', 'Porte à panneau aluminium', 'Aluminium paneeldeur', 'Porta a pannello in alluminio', 'Алюминиевая панельная дверь', 'باب ألواح ألومنيوم', 'Puerta de panel de aluminio', 'Porta de painel em alumínio'],
    ['Panel Kapı', 'Panel Door', 'Paneeltür', 'Porte à panneau', 'Paneeldeur', 'Porta a pannello', 'Панельная дверь', 'باب ألواح', 'Puerta de panel', 'Porta de painel'],
    ['Kapı Kanat', 'Door Sash', 'Türflügel', 'Ouvrant de porte', 'Deurvleugel', 'Anta porta', 'Створка двери', 'ضلفة الباب', 'Hoja de puerta', 'Folha de porta'],
  ]
  // İspanyolca / Portekizce sütunları: TR → [ES, PT]
  var I18N_ESPT = {
    'Kasa Profili': ['Perfil de marco', 'Perfil de aro'],
    'Pervazlı Kasa': ['Marco de renovación', 'Aro de renovação'],
    'Pencere Kanat Profili': ['Perfil de hoja de ventana', 'Perfil de folha de janela'],
    'Pencere Kanat': ['Hoja de ventana', 'Folha de janela'],
    'Kapı Kanat Profili': ['Perfil de hoja de puerta', 'Perfil de folha de porta'],
    'Kanat Profili': ['Perfil de hoja', 'Perfil de folha'],
    'Ortakayıt Profili': ['Perfil de montante', 'Perfil de montante'],
    'Ortakayıt': ['Montante', 'Montante'],
    'Orta Kayıt': ['Montante', 'Montante'],
    'Çift Kanat Ara Profili': ['Perfil central de doble hoja', 'Perfil central de folha dupla'],
    'Fugalı / Damlalıklı': ['Ranurado / Vierteaguas', 'Ranhurado / Pingadeira'],
    'Profil Sistemi': ['Sistema de perfiles', 'Sistema de perfis'],
    'Profile System': ['Sistema de perfiles', 'Sistema de perfis'],
    'Profili': ['Perfil', 'Perfil'],
    'Profil': ['Perfil', 'Perfil'],
    'Odacık': ['Cámaras', 'Câmaras'],
    'Kasa': ['Marco', 'Aro'],
    'Kanadı': ['Hoja', 'Folha'],
    'Kanat': ['Hoja', 'Folha'],
    'Pervaz': ['Tapajuntas', 'Mata-juntas'],
    'Çıtasız': ['Sin junquillo', 'Sem bite'],
    'Çıtalar': ['Junquillos', 'Bites'],
    'Çıta': ['Junquillo', 'Bite'],
    'Conta': ['Junta', 'Vedante'],
    'Takviye': ['Refuerzo', 'Reforço'],
    'Çelik Galvanizli Sac': ['Acero galvanizado', 'Aço galvanizado'],
    'Standart': ['Estándar', 'Standard'],
    'Ağır': ['Pesado', 'Pesado'],
    'Tek Kanat Çift Açılım': ['Una hoja oscilobatiente', 'Uma folha oscilobatente'],
    'Tek Kanat Kapı': ['Puerta de una hoja', 'Porta de uma folha'],
    'Çift Kanat': ['Doble hoja', 'Folha dupla'],
    'Tek Kanat': ['Una hoja', 'Uma folha'],
    'Çift Açılım': ['Oscilobatiente', 'Oscilobatente'],
    'Tek Açılım': ['Practicable', 'Batente'],
    'İçe Açılır': ['Apertura interior', 'Abertura interior'],
    'Dışa Açılır': ['Apertura exterior', 'Abertura exterior'],
    'İçe Açılım': ['Apertura interior', 'Abertura interior'],
    'Dışa Açılım': ['Apertura exterior', 'Abertura exterior'],
    'Vasistas': ['Abatible', 'Basculante'],
    'Kaldır Sür': ['Elevable corredera', 'Elevatória de correr'],
    'Kaldırma': ['Elevación', 'Elevação'],
    'Sürme': ['Corredera', 'De correr'],
    'Sabit': ['Fijo', 'Fixo'],
    'Birleşik Doğrama': ['Unidad acoplada', 'Unidade acoplada'],
    'Kompozit Doğrama': ['Unidad compuesta', 'Unidade composta'],
    'Birleşik Poz': ['Posición acoplada', 'Posição acoplada'],
    'Birleştirme': ['Acoplamiento', 'Acoplamento'],
    'Doğrama': ['Carpintería', 'Caixilharia'],
    'Birimli': ['Unidad', 'Unidade'],
    'Birim': ['Unidades', 'Unidades'],
    'Bölmeli': ['Sección', 'Secção'],
    'Pencere': ['Ventana', 'Janela'],
    'Kapısı': ['Puerta', 'Porta'],
    'Kapı': ['Puerta', 'Porta'],
    'Balkon': ['Balcón', 'Varanda'],
    'Bitişik': ['Contiguo', 'Adjacente'],
    'Salon': ['Salón', 'Sala'],
    'Mutfak': ['Cocina', 'Cozinha'],
    'Banyo': ['Baño', 'Casa de banho'],
    'Yatak Odası': ['Dormitorio', 'Quarto'],
    'Oda': ['Habitación', 'Divisão'],
    'Giriş': ['Entrada', 'Entrada'],
    'Merdiven': ['Escalera', 'Escada'],
    'Köşe': ['Esquina', 'Canto'],
    'Erker': ['Mirador', 'Bow window'],
    'Eşik Altı Özel Yükseltme': ['Suplemento especial bajo umbral', 'Alteamento especial sob soleira'],
    'Eşik Altı Yükseltme': ['Suplemento bajo umbral', 'Alteamento sob soleira'],
    'Düşük Eşik': ['Umbral bajo', 'Soleira rebaixada'],
    'Eşik': ['Umbral', 'Soleira'],
    'Yükseltme': ['Suplemento', 'Alteamento'],
    'Denizlik': ['Vierteaguas', 'Peitoril'],
    'Genleşme': ['Dilatación', 'Dilatação'],
    'Bağlantı': ['Conexión', 'Ligação'],
    'Statik': ['Estático', 'Estático'],
    'Alüminyum': ['Aluminio', 'Alumínio'],
    'Monoblok Kutu': ['Cajón monobloc', 'Caixa monobloco'],
    'Monoblok Panjur': ['Persiana monobloc', 'Estore monobloco'],
    'Monoblok': ['Monobloc', 'Monobloco'],
    'EPS Köpük Yalıtımlı': ['Aislado con espuma EPS', 'Isolado com espuma EPS'],
    'Yalıtımlı': ['Aislado', 'Isolado'],
    'Panjur': ['Persiana enrollable', 'Estore de enrolar'],
    'Lento': ['Dintel', 'Padieira'],
    'Kutu': ['Cajón', 'Caixa'],
    'Lamel': ['Lama', 'Lâmina'],
    'Dikme': ['Guía', 'Guia'],
    'Motorlu': ['Motorizado', 'Motorizado'],
    'Manuel': ['Manual', 'Manual'],
    'Jaluzili': ['Con lamas', 'Com lâminas'],
    'Jaluzi': ['Veneciana', 'Estore veneziano'],
    'Plise Sürme Sineklik': ['Mosquitera plisada corredera', 'Rede mosquiteira plissada de correr'],
    'Pileli Sineklik': ['Mosquitera plisada', 'Rede mosquiteira plissada'],
    'Sineklik': ['Mosquitera', 'Rede mosquiteira'],
    'Plise': ['Plisada', 'Plissada'],
    'İmalat Ölçüsü': ['Medida de fabricación', 'Medida de fabrico'],
    'Net Tül': ['Malla neta', 'Malha líquida'],
    'Tül': ['Malla', 'Malha'],
    'Fırça': ['Cepillo', 'Escova'],
    'Sıcak Kenar': ['Intercalario warm edge', 'Espaçador warm edge'],
    'Karolaj': ['Cuarterones', 'Quadrículas'],
    'Isıcam': ['Doble acristalamiento', 'Vidro duplo'],
    'Düzcam': ['Vidrio float', 'Vidro float'],
    'Buzlu': ['Mate', 'Fosco'],
    'Lamine': ['Laminado', 'Laminado'],
    'Temperli': ['Templado', 'Temperado'],
    'Temper': ['Templado', 'Temperado'],
    'Reflekte': ['Reflectante', 'Refletor'],
    'Akustik': ['Acústico', 'Acústico'],
    'Güvenlikli': ['De seguridad', 'De segurança'],
    'Güvenlik': ['Seguridad', 'Segurança'],
    'Üçlü': ['Triple', 'Triplo'],
    'İkili': ['Doble', 'Duplo'],
    'Camlar': ['Acristalamiento', 'Envidraçado'],
    'Cam': ['Vidrio', 'Vidro'],
    'Dolgu': ['Relleno', 'Enchimento'],
    'Düz Sandviç Panel': ['Panel sándwich liso', 'Painel sanduíche liso'],
    'Sandviç Panel': ['Panel sándwich', 'Painel sanduíche'],
    'PVC Lambri': ['Revestimiento de PVC', 'Lambrim em PVC'],
    'Lambri': ['Revestimiento', 'Lambrim'],
    'Paneli': ['Panel', 'Painel'],
    'Renkli': ['Tintado', 'Colorido'],
    'Kol Yüksekliği (Alttan)': ['Altura de manilla (desde abajo)', 'Altura do puxador (desde baixo)'],
    'Basma Kol': ['Manilla', 'Puxador de alavanca'],
    'Kollu': ['con manilla', 'com puxador'],
    'Kol': ['Manilla', 'Puxador'],
    'Menteşeli': ['Con bisagras', 'Com dobradiças'],
    'Menteşe': ['Bisagra', 'Dobradiça'],
    'Kilitli': ['Con cerradura', 'Com fechadura'],
    'Kilitsiz': ['Sin cerradura', 'Sem fechadura'],
    'Kilidi': ['Cerradura', 'Fechadura'],
    'Kilit': ['Cerradura', 'Fechadura'],
    'Kilitleme': ['Cierre', 'Fecho'],
    'Levyeli': ['con pasador', 'com ferrolho'],
    'Levye': ['Pasador', 'Ferrolho'],
    'İspanyoletli': ['Españoleta', 'Espanholeta'],
    'Aksesuarı': ['Accesorio', 'Acessório'],
    'Aksesuar': ['Accesorios', 'Acessórios'],
    'Donanım': ['Herrajes', 'Ferragens'],
    'Seti': ['Juego', 'Conjunto'],
    'Takım': ['Juego', 'Conjunto'],
    'Yerli': ['Nacional', 'Nacional'],
    'İthal': ['Importado', 'Importado'],
    'Basit': ['Básico', 'Básico'],
    'Otomatik': ['Automático', 'Automático'],
    'Pistonlu': ['con amortiguador', 'com amortecedor'],
    'Gizli': ['Oculto', 'Oculto'],
    'Mikro Havalandırma': ['Microventilación', 'Microventilação'],
    'Havalandırmalı': ['Ventilado', 'Ventilado'],
    'Dekoratif': ['Decorativo', 'Decorativo'],
    'Sistemi': ['Sistema', 'Sistema'],
    'Sistem': ['Sistema', 'Sistema'],
    'Özel': ['Especial', 'Especial'],
    'Opsiyonu': ['Opción', 'Opção'],
    'Toplam': ['Total', 'Total'],
    'Renk': ['Color', 'Cor'],
    'Sağ': ['Derecha', 'Direita'],
    'Sol': ['Izquierda', 'Esquerda'],
    'Üst': ['Superior', 'Superior'],
    'Alt': ['Inferior', 'Inferior'],
    'Yatay': ['Horizontal', 'Horizontal'],
    'Dikey': ['Vertical', 'Vertical'],
    'İç': ['Interior', 'Interior'],
    'Dış': ['Exterior', 'Exterior'],
    'Ve': ['y', 'e'],
    've': ['y', 'e'],
    'ile': ['con', 'com'],
    'Hareli Antrasit': ['Antracita texturizado', 'Antracite texturado'],
    'Hareli': ['Texturizado', 'Texturado'],
    'Antrasit': ['Antracita', 'Antracite'],
    'Altın Meşe': ['Roble dorado', 'Carvalho dourado'],
    'Gri Bej': ['Beige grisáceo', 'Bege acinzentado'],
    'Koyu Kahve': ['Marrón oscuro', 'Castanho escuro'],
    'Gümüş Gri': ['Gris plata', 'Cinza prata'],
    'Beyaz': ['Blanco', 'Branco'],
    'Siyah': ['Negro', 'Preto'],
    'Grisi': ['Gris', 'Cinza'],
    'Gri': ['Gris', 'Cinza'],
    'Kahve': ['Marrón', 'Castanho'],
    'Krem': ['Crema', 'Creme'],
    'Yeşil': ['Verde', 'Verde'],
    'Kırmızı': ['Rojo', 'Vermelho'],
    'Mavi': ['Azul', 'Azul'],
    'Meşesi': ['Roble', 'Carvalho'],
    'Meşe': ['Roble', 'Carvalho'],
    'Ceviz': ['Nogal', 'Nogueira'],
    'Maun': ['Caoba', 'Mogno'],
    'Fındık': ['Avellana', 'Avelã'],
    'Kiraz': ['Cerezo', 'Cerejeira'],
    'Dişbudak': ['Fresno', 'Freixo'],
    'Zencefil': ['Jengibre', 'Gengibre'],
    'Bazalt': ['Basalto', 'Basalto'],
    'Kuvars': ['Cuarzo', 'Quartzo'],
    'Bakır': ['Cobre', 'Cobre'],
    'Platin': ['Platino', 'Platina'],
    'Vizon': ['Visón', 'Vison'],
    'Arduvaz': ['Pizarra', 'Ardósia'],
    'Kristal': ['Cristal', 'Cristal'],
    'Metalik': ['Metalizado', 'Metalizado'],
    'Parlak': ['Brillo', 'Brilhante'],
    'Mat': ['Mate', 'Mate'],
    'Ahşap': ['Madera', 'Madeira'],
    'Doğal': ['Natural', 'Natural'],
    'Rustik': ['Rústico', 'Rústico'],
    'Antik': ['Antiguo', 'Antigo'],
    'Eskitilmiş': ['Envejecido', 'Envelhecido'],
    'Yanmış': ['Quemado', 'Queimado'],
    'Akdeniz': ['Mediterráneo', 'Mediterrâneo'],
    'Koyu': ['Oscuro', 'Escuro'],
    'Açık': ['Claro', 'Claro'],
    'Belçika': ['Bélgica', 'Bélgica'],
    'Almanya': ['Alemania', 'Alemanha'],
    'Hollanda': ['Países Bajos', 'Países Baixos'],
    'Fransa': ['Francia', 'França'],
    'İtalya': ['Italia', 'Itália'],
    'İspanya': ['España', 'Espanha'],
    'İngiltere': ['Reino Unido', 'Reino Unido'],
    'İrlanda': ['Irlanda', 'Irlanda'],
    'Avusturya': ['Austria', 'Áustria'],
    'İsviçre': ['Suiza', 'Suíça'],
    'Lüksemburg': ['Luxemburgo', 'Luxemburgo'],
    'Danimarka': ['Dinamarca', 'Dinamarca'],
    'İsveç': ['Suecia', 'Suécia'],
    'Norveç': ['Noruega', 'Noruega'],
    'Polonya': ['Polonia', 'Polónia'],
    'Romanya': ['Rumanía', 'Roménia'],
    'Bulgaristan': ['Bulgaria', 'Bulgária'],
    'Yunanistan': ['Grecia', 'Grécia'],
    'Gürcistan': ['Georgia', 'Geórgia'],
    'Azerbaycan': ['Azerbaiyán', 'Azerbaijão'],
    'Rusya': ['Rusia', 'Rússia'],
    'Ukrayna': ['Ucrania', 'Ucrânia'],
    'Kazakistan': ['Kazajistán', 'Cazaquistão'],
    'Irak': ['Irak', 'Iraque'],
    'Kuveyt': ['Kuwait', 'Kuwait'],
    'Katar': ['Catar', 'Catar'],
    'Suudi Arabistan': ['Arabia Saudí', 'Arábia Saudita'],
    'Birleşik Arap Emirlikleri': ['Emiratos Árabes Unidos', 'Emirados Árabes Unidos'],
    'Lübnan': ['Líbano', 'Líbano'],
    'Ürdün': ['Jordania', 'Jordânia'],
    'Kıbrıs': ['Chipre', 'Chipre'],
    'Amerika': ['EE. UU.', 'EUA'],
    'Kanada': ['Canadá', 'Canadá'],
  }
  /* Q1 (kullanıcı 07.12: "dili değiştirdiğimde teklifteki her şey A'dan Z'ye çevrilsin … dışa door yazıyor"):
     katalogda kalan Türkçe kısaltmalar, REHAU'nun Almanca makale adları ve İngilizce renk adları her dile.
     Sütunlar: TR | EN | DE | FR | NL | IT | RU | AR | ES | PT. Bu satırlar I18N_TERMS'ün ÖNÜNE eklenir (aynı anahtarda bunlar geçerli).
     Yalnız teklif yazısı değişir; fiyat / ölçü / kayıt değişmez. */
  var I18N_FIX = [
    ['— pencere kanadı', '— window sash', '— Fensterflügel', '— ouvrant de fenêtre', '— raamvleugel', '— anta finestra', '— створка окна', '— ضلفة نافذة', '— hoja de ventana', '— folha de janela'],
    ['— kapı kanadı', '— door leaf', '— Türflügel', '— vantail de porte', '— deurvleugel', '— anta porta', '— дверное полотно', '— ضلفة باب', '— hoja de puerta', '— folha de porta'],
    ['— sürme kanat', '— sliding sash', '— Schiebeflügel', '— vantail coulissant', '— schuifvleugel', '— anta scorrevole', '— раздвижная створка', '— ضلفة منزلقة', '— hoja corredera', '— folha de correr'],
    ['Ek Barel (Anahtarlı Silindir)', 'Extra Key Cylinder', 'Zusätzlicher Schließzylinder', 'Cylindre à clé supplémentaire', 'Extra cilinderslot', 'Cilindro con chiave aggiuntivo', 'Дополнительный цилиндр с ключом', 'أسطوانة قفل إضافية بمفتاح', 'Cilindro de llave adicional', 'Cilindro de chave adicional'],
    ['Parçalı panjur, kutu sayısı', 'Split roller shutter, number of boxes', 'Geteilter Rollladen, Anzahl Kästen', 'Volet roulant fractionné, nombre de coffres', 'Gedeeld rolluik, aantal kasten', 'Avvolgibile diviso, numero di cassonetti', 'Секционная рольставня, коробов', 'شتر مقسّم، عدد الصناديق', 'Persiana dividida, número de cajones', 'Estore dividido, número de caixas'],
    ['HOK', 'Floating Mullion', 'Stulp', 'battement', 'stolp', 'battuta', 'штульп', 'قائم التقاء', 'encuentro', 'encontro'],
    ['Çift Kanat HOK', 'Double Sash with Floating Mullion,', 'Zweiflügelig mit Stulp', 'Deux vantaux à battement', 'Dubbel stolp', 'Due ante con battuta', 'Двустворчатое штульповое', 'ضلفتان بقائم التقاء', 'Doble hoja con encuentro', 'Duas folhas com encontro'],
    ['Çift Kanat Fransız (HOK)', 'Double Sash with Floating Mullion', 'Zweiflügelig mit Stulp (ohne Pfosten)', 'Deux vantaux à battement (sans meneau)', 'Dubbel stolpraam (zonder middenstijl)', 'Due ante con battuta (senza montante)', 'Двустворчатое штульповое (без импоста)', 'ضلفتان بدون قائم وسطي', 'Doble hoja con encuentro (sin parteluz)', 'Duas folhas com encontro (sem montante)'],
    ['Hebeschiebe Kaldır-Sür', 'Lift & Slide', 'Hebeschiebe', 'Levant-coulissant', 'Hef-schuif', 'Alzante scorrevole', 'Подъёмно-раздвижная', 'رفع وانزلاق', 'Elevable corredera', 'Elevatória de correr'],
    ['Volkswagen', 'Parallel Tilt & Slide (PSK)', 'Parallel-Schiebe-Kipp (PSK)', 'Oscillo-coulissant parallèle (PSK)', 'Parallel-schuif-kiep (PSK)', 'Scorrevole parallelo a ribalta (PSK)', 'Параллельно-сдвижная (PSK)', 'منزلق متوازٍ قلّاب (PSK)', 'Oscilo-paralela (PSK)', 'Oscilo-paralela (PSK)'],
    ['Ks', 'KS', 'KS', 'KS', 'KS', 'KS', 'KS', 'KS', 'KS', 'KS'],
    ['Ps', 'PS', 'PS', 'PS', 'PS', 'PS', 'PS', 'PS', 'PS', 'PS'],
    // --- aksesuar (donanım) adları: kısaltmalar ifade olarak ---
    ['Kilitsiz İç Tek Pnc. Kollu', 'without Lock, Single Inside Window Handle', 'ohne Schloss, einseitiger Fenstergriff innen', 'sans serrure, poignée de fenêtre intérieure seule', 'zonder slot, enkele raamkruk binnen', 'senza serratura, sola maniglia finestra interna', 'без замка, одна оконная ручка внутри', 'بدون قفل، مقبض نافذة داخلي واحد', 'sin cerradura, solo manilla de ventana interior', 'sem fechadura, só puxador de janela interior'],
    ['Çift Knt. Hok Tek Ac. Dilli Klt. Brl. Kapı', 'Double Sash Door with Floating Mullion, Side-Hung, with Latch Lock & Cylinder', 'Zweiflügelige Stulptür, Dreh, mit Fallenschloss & Zylinder', 'Porte deux vantaux à battement, battante, serrure à pêne demi-tour & cylindre', 'Dubbele stolpdeur, draaiend, met dagschoot & cilinder', 'Porta a due ante con battuta, battente, serratura a scrocco & cilindro', 'Двустворчатая штульповая дверь, поворотная, с защёлкой и цилиндром', 'باب ضلفتين بقائم التقاء، فتح جانبي، بقفل لساني وأسطوانة', 'Puerta de dos hojas con encuentro, practicable, cerradura de resbalón y cilindro', 'Porta de duas folhas com encontro, de batente, fechadura de trinco e cilindro'],
    ['Çift Knt. Hok Tek Ac. Pnc. Kapı', 'Double Sash Balcony Door with Floating Mullion, Side-Hung', 'Zweiflügelige Stulp-Balkontür, Dreh', 'Porte-fenêtre deux vantaux à battement, battante', 'Dubbele stolp-balkondeur, draaiend', 'Portafinestra a due ante con battuta, battente', 'Двустворчатая штульповая балконная дверь, поворотная', 'باب شرفة ضلفتين بقائم التقاء، فتح جانبي', 'Balconera de dos hojas con encuentro, practicable', 'Porta de varanda de duas folhas com encontro, de batente'],
    ['Çift Knt. Hok Çift Ac. Pnc. Kapı', 'Double Sash Balcony Door with Floating Mullion, Tilt & Turn', 'Zweiflügelige Stulp-Balkontür, Dreh-Kipp', 'Porte-fenêtre deux vantaux à battement, oscillo-battante', 'Dubbele stolp-balkondeur, draai-kiep', 'Portafinestra a due ante con battuta, anta-ribalta', 'Двустворчатая штульповая балконная дверь, поворотно-откидная', 'باب شرفة ضلفتين بقائم التقاء، فتح مزدوج', 'Balconera de dos hojas con encuentro, oscilobatiente', 'Porta de varanda de duas folhas com encontro, oscilobatente'],
    ['Levye Kollu Yat Kilitleme', 'with Flush Bolt Lever, Horizontal Locking', 'mit Kantriegelhebel, horizontale Verriegelung', 'avec levier de verrou, verrouillage horizontal', 'met kantschuifhendel, horizontale vergrendeling', 'con leva catenaccio, chiusura orizzontale', 'с рычагом шпингалета, горизонтальное запирание', 'بذراع مزلاج، قفل أفقي', 'con palanca de pasador, cierre horizontal', 'com alavanca de ferrolho, fecho horizontal'],
    ['Levye Kollu', 'with Flush Bolt Lever', 'mit Kantriegelhebel', 'avec levier de verrou', 'met kantschuifhendel', 'con leva catenaccio', 'с рычагом шпингалета', 'بذراع مزلاج', 'con palanca de pasador', 'com alavanca de ferrolho'],
    ['Güv. Yat. Klt. Basit Menteşe', 'Security, Horizontal Locking, Basic Hinge', 'Sicherheit, horizontale Verriegelung, einfaches Band', 'sécurité, verrouillage horizontal, paumelle simple', 'veiligheid, horizontale vergrendeling, eenvoudig scharnier', 'sicurezza, chiusura orizzontale, cerniera semplice', 'противовзломная, горизонтальное запирание, простая петля', 'أمان، قفل أفقي، مفصلة بسيطة', 'seguridad, cierre horizontal, bisagra simple', 'segurança, fecho horizontal, dobradiça simples'],
    ['Güv. Yat.Klt. Basit Menteşe', 'Security, Horizontal Locking, Basic Hinge', 'Sicherheit, horizontale Verriegelung, einfaches Band', 'sécurité, verrouillage horizontal, paumelle simple', 'veiligheid, horizontale vergrendeling, eenvoudig scharnier', 'sicurezza, chiusura orizzontale, cerniera semplice', 'противовзломная, горизонтальное запирание, простая петля', 'أمان، قفل أفقي، مفصلة بسيطة', 'seguridad, cierre horizontal, bisagra simple', 'segurança, fecho horizontal, dobradiça simples'],
    ['Güv. Yat. Klt. Ca Menteşe', 'Security, Horizontal Locking, Tilt & Turn Hinge Set', 'Sicherheit, horizontale Verriegelung, Dreh-Kipp-Band', 'sécurité, verrouillage horizontal, paumelle oscillo-battante', 'veiligheid, horizontale vergrendeling, draai-kiepscharnier', 'sicurezza, chiusura orizzontale, cerniera anta-ribalta', 'противовзломная, горизонтальное запирание, поворотно-откидная петля', 'أمان، قفل أفقي، مفصلة فتح مزدوج', 'seguridad, cierre horizontal, bisagra oscilobatiente', 'segurança, fecho horizontal, dobradiça oscilobatente'],
    ['Güv. Yat.Klt. Ca Menteşe', 'Security, Horizontal Locking, Tilt & Turn Hinge Set', 'Sicherheit, horizontale Verriegelung, Dreh-Kipp-Band', 'sécurité, verrouillage horizontal, paumelle oscillo-battante', 'veiligheid, horizontale vergrendeling, draai-kiepscharnier', 'sicurezza, chiusura orizzontale, cerniera anta-ribalta', 'противовзломная, горизонтальное запирание, поворотно-откидная петля', 'أمان، قفل أفقي، مفصلة فتح مزدوج', 'seguridad, cierre horizontal, bisagra oscilobatiente', 'segurança, fecho horizontal, dobradiça oscilobatente'],
    ['Güv. Çift Açılım Menteşe', 'Security, Tilt & Turn Hinge', 'Sicherheit, Dreh-Kipp-Band', 'sécurité, paumelle oscillo-battante', 'veiligheid, draai-kiepscharnier', 'sicurezza, cerniera anta-ribalta', 'противовзломная, поворотно-откидная петля', 'أمان، مفصلة فتح مزدوج', 'seguridad, bisagra oscilobatiente', 'segurança, dobradiça oscilobatente'],
    ['Güv. Basit Menteşe', 'Security, Basic Hinge', 'Sicherheit, einfaches Band', 'sécurité, paumelle simple', 'veiligheid, eenvoudig scharnier', 'sicurezza, cerniera semplice', 'противовзломная, простая петля', 'أمان، مفصلة بسيطة', 'seguridad, bisagra simple', 'segurança, dobradiça simples'],
    ['Güv. Ca Menteşe', 'Security, Tilt & Turn Hinge Set', 'Sicherheit, Dreh-Kipp-Band', 'sécurité, paumelle oscillo-battante', 'veiligheid, draai-kiepscharnier', 'sicurezza, cerniera anta-ribalta', 'противовзломная, поворотно-откидная петля', 'أمان، مفصلة فتح مزدوج', 'seguridad, bisagra oscilobatiente', 'segurança, dobradiça oscilobatente'],
    ['Ca Menteşe', 'Tilt & Turn Hinge Set', 'Dreh-Kipp-Band', 'Paumelle oscillo-battante', 'Draai-kiepscharnier', 'Cerniera anta-ribalta', 'Поворотно-откидная петля', 'مفصلة فتح مزدوج', 'Bisagra oscilobatiente', 'Dobradiça oscilobatente'],
    ['Çift Aç. Menteşe', 'Tilt & Turn Hinge', 'Dreh-Kipp-Band', 'Paumelle oscillo-battante', 'Draai-kiepscharnier', 'Cerniera anta-ribalta', 'Поворотно-откидная петля', 'مفصلة فتح مزدوج', 'Bisagra oscilobatiente', 'Dobradiça oscilobatente'],
    ['Yat. Klt.', 'Horizontal Locking', 'horizontale Verriegelung', 'verrouillage horizontal', 'horizontale vergrendeling', 'chiusura orizzontale', 'горизонтальное запирание', 'قفل أفقي', 'cierre horizontal', 'fecho horizontal'],
    ['Yat.Klt.', 'Horizontal Locking', 'horizontale Verriegelung', 'verrouillage horizontal', 'horizontale vergrendeling', 'chiusura orizzontale', 'горизонтальное запирание', 'قفل أفقي', 'cierre horizontal', 'fecho horizontal'],
    ['Yat Kilitleme', 'Horizontal Locking', 'horizontale Verriegelung', 'verrouillage horizontal', 'horizontale vergrendeling', 'chiusura orizzontale', 'горизонтальное запирание', 'قفل أفقي', 'cierre horizontal', 'fecho horizontal'],
    ['Güv.', 'Security', 'Sicherheit', 'sécurité', 'veiligheid', 'sicurezza', 'противовзломная', 'أمان', 'seguridad', 'segurança'],
    ['Dilli 3 Kancalı Kilitli İspanyoletli Barelli', '3-Hook Latch Lock, Espagnolette & Cylinder', '3-Haken-Fallenschloss, Treibstange & Zylinder', 'Serrure 3 crochets à pêne demi-tour, crémone & cylindre', '3-haaks dagschootslot, espagnolet & cilinder', 'Serratura a scrocco a 3 ganci, cremonese & cilindro', 'Замок с защёлкой и 3 крюками, кремон и цилиндр', 'قفل لساني بثلاث خطافات، إسبانيوليت وأسطوانة', 'Cerradura de resbalón de 3 ganchos, cremona y cilindro', 'Fechadura de trinco de 3 ganchos, cremona e cilindro'],
    ['Dilli Kilitli İspanyoletli Barelli Kapı', 'Door with Latch Lock, Espagnolette & Cylinder', 'Tür mit Fallenschloss, Treibstange & Zylinder', 'Porte avec serrure à pêne demi-tour, crémone & cylindre', 'Deur met dagschootslot, espagnolet & cilinder', 'Porta con serratura a scrocco, cremonese & cilindro', 'Дверь с замком-защёлкой, кремоном и цилиндром', 'باب بقفل لساني وإسبانيوليت وأسطوانة', 'Puerta con cerradura de resbalón, cremona y cilindro', 'Porta com fechadura de trinco, cremona e cilindro'],
    ['Dilli Kilitli İspanyoletli Barelli', 'Latch Lock, Espagnolette & Cylinder', 'Fallenschloss, Treibstange & Zylinder', 'Serrure à pêne demi-tour, crémone & cylindre', 'Dagschootslot, espagnolet & cilinder', 'Serratura a scrocco, cremonese & cilindro', 'Замок-защёлка, кремон и цилиндр', 'قفل لساني، إسبانيوليت وأسطوانة', 'Cerradura de resbalón, cremona y cilindro', 'Fechadura de trinco, cremona e cilindro'],
    ['Dilli Kilitli Barelli Kapı', 'Door with Latch Lock & Cylinder', 'Tür mit Fallenschloss & Zylinder', 'Porte avec serrure à pêne demi-tour & cylindre', 'Deur met dagschootslot & cilinder', 'Porta con serratura a scrocco & cilindro', 'Дверь с замком-защёлкой и цилиндром', 'باب بقفل لساني وأسطوانة', 'Puerta con cerradura de resbalón y cilindro', 'Porta com fechadura de trinco e cilindro'],
    ['Barelli Dış Kapı Kilit', 'Exterior Door Lock with Cylinder', 'Außentürschloss mit Zylinder', 'Serrure de porte extérieure avec cylindre', 'Buitendeurslot met cilinder', 'Serratura porta esterna con cilindro', 'Замок наружной двери с цилиндром', 'قفل باب خارجي بأسطوانة', 'Cerradura de puerta exterior con cilindro', 'Fechadura de porta exterior com cilindro'],
    ['Wc Kilit Aksesuarı', 'WC Lock Hardware', 'WC-Schlossbeschlag', 'Quincaillerie serrure WC', 'Toiletslot-beslag', 'Ferramenta serratura WC', 'Фурнитура замка WC', 'إكسسوار قفل الحمام', 'Herraje de cerradura de WC', 'Ferragem de fechadura de WC'],
    ['Bina Giriş 3 Kancalı Güvenlik Kilidi', 'Building Entrance 3-Hook Security Lock', '3-Haken-Sicherheitsschloss für Hauseingang', 'Serrure de sécurité 3 crochets pour entrée d’immeuble', '3-haaks veiligheidsslot voor gebouwingang', 'Serratura di sicurezza a 3 ganci per ingresso edificio', 'Охранный замок с 3 крюками для входа в здание', 'قفل أمان بثلاث خطافات لمدخل المبنى', 'Cerradura de seguridad de 3 ganchos para entrada de edificio', 'Fechadura de segurança de 3 ganchos para entrada de edifício'],
    ['Pencere & Kapı Güvenlikli', 'Window & Door, Security Version', 'Fenster & Tür, Sicherheitsausführung', 'Fenêtre & porte, version sécurité', 'Raam & deur, veiligheidsuitvoering', 'Finestra e porta, versione sicurezza', 'Окно и дверь, противовзломное исполнение', 'نافذة وباب، نسخة أمان', 'Ventana y puerta, versión de seguridad', 'Janela e porta, versão de segurança'],
    ['Güvenlikli', 'Security', 'Sicherheit', 'Sécurité', 'Veiligheid', 'Sicurezza', 'Противовзломное', 'أمان', 'Seguridad', 'Segurança'],
    ['Pencere Ve Kapı', 'Window and Door', 'Fenster und Tür', 'Fenêtre et porte', 'Raam en deur', 'Finestra e porta', 'Окно и дверь', 'نافذة وباب', 'Ventana y puerta', 'Janela e porta'],
    ['Yarı Otomatik', 'Semi-Automatic', 'Halbautomatisch', 'Semi-automatique', 'Halfautomatisch', 'Semiautomatico', 'Полуавтоматический', 'نصف أوتوماتيكي', 'Semiautomático', 'Semiautomático'],
    ['Tam Otomatik', 'Fully Automatic', 'Vollautomatisch', 'Entièrement automatique', 'Volautomatisch', 'Completamente automatico', 'Полностью автоматический', 'أوتوماتيكي بالكامل', 'Totalmente automático', 'Totalmente automático'],
    ['Gece Havalandırmalı', 'with Night Ventilation', 'mit Nachtlüftung', 'avec ventilation nocturne', 'met nachtventilatie', 'con ventilazione notturna', 'с ночным проветриванием', 'بتهوية ليلية', 'con ventilación nocturna', 'com ventilação noturna'],
    ['Çift Açılım Devirmeli', 'Tilt & Slide', 'Kipp-Schiebe', 'Oscillo-coulissant', 'Kiep-schuif', 'Ribalta-scorrevole', 'Откидно-сдвижная', 'قلب وانزلاق', 'Oscilo-paralela', 'Oscilo-paralela'],
    ['Rehau Orjinal', 'Genuine REHAU', 'REHAU Original', 'REHAU d’origine', 'Origineel REHAU', 'REHAU originale', 'Оригинальная REHAU', 'REHAU أصلي', 'REHAU original', 'REHAU original'],
    ['Wc', 'WC', 'WC', 'WC', 'WC', 'WC', 'WC', 'WC', 'WC', 'WC'],
    ['Kg', 'kg', 'kg', 'kg', 'kg', 'kg', 'kg', 'kg', 'kg', 'kg'],
    ['Dilli', 'Latch', 'Fallen-', 'à pêne demi-tour', 'dagschoot', 'a scrocco', 'с защёлкой', 'لساني', 'de resbalón', 'de trinco'],
    ['Barelli', 'with Cylinder', 'mit Zylinder', 'avec cylindre', 'met cilinder', 'con cilindro', 'с цилиндром', 'بأسطوانة', 'con cilindro', 'com cilindro'],
    ['Kancalı', 'Hook', 'Haken', 'crochets', 'haaks', 'ganci', 'крюков', 'خطافات', 'ganchos', 'ganchos'],
    ['Hok', 'Floating Mullion', 'Stulp', 'à battement', 'stolp', 'con battuta', 'штульповая', 'بقائم التقاء', 'con encuentro', 'com encontro'],
    // --- REHAU Almanca makale adları ---
    ['Altbau-Blendrahmen', 'Renovation Frame', 'Altbau-Blendrahmen', 'Dormant rénovation', 'Renovatiekozijn', 'Telaio da ristrutturazione', 'Рама для реновации', 'إطار ترميم', 'Marco de renovación', 'Aro de renovação'],
    ['Altbaublendrahmen', 'Renovation Frame', 'Altbaublendrahmen', 'Dormant rénovation', 'Renovatiekozijn', 'Telaio da ristrutturazione', 'Рама для реновации', 'إطار ترميم', 'Marco de renovación', 'Aro de renovação'],
    ['Blendrahmen', 'Frame', 'Blendrahmen', 'Dormant', 'Kozijn', 'Telaio', 'Рама', 'إطار', 'Marco', 'Aro'],
    ['Haustürflügel', 'Entrance Door Sash', 'Haustürflügel', 'Ouvrant de porte d’entrée', 'Voordeurvleugel', 'Anta porta d’ingresso', 'Створка входной двери', 'ضلفة باب المدخل', 'Hoja de puerta de entrada', 'Folha de porta de entrada'],
    ['Haustür', 'Entrance Door', 'Haustür', 'Porte d’entrée', 'Voordeur', 'Porta d’ingresso', 'Входная дверь', 'باب المدخل', 'Puerta de entrada', 'Porta de entrada'],
    ['Flügelüberdeckend', 'Sash-Covering', 'flügelüberdeckend', 'recouvrant l’ouvrant', 'vleugeloverdekkend', 'copri-anta', 'перекрывающий створку', 'يغطي الضلفة', 'que cubre la hoja', 'que cobre a folha'],
    ['Flügel', 'Sash', 'Flügel', 'Ouvrant', 'Vleugel', 'Anta', 'Створка', 'ضلفة', 'Hoja', 'Folha'],
    ['Statik-Blindpfosten', 'Structural False Mullion', 'Statik-Blindpfosten', 'Faux meneau structurel', 'Statische blinde stijl', 'Falso montante strutturale', 'Статический ложный импост', 'قائم وهمي إنشائي', 'Falso montante estructural', 'Falso montante estrutural'],
    ['Blindpfosten', 'False Mullion', 'Blindpfosten', 'Faux meneau', 'Blinde stijl', 'Falso montante', 'Ложный импост', 'قائم وهمي', 'Falso montante', 'Falso montante'],
    ['Blindpf.', 'False Mullion', 'Blindpfosten', 'Faux meneau', 'Blinde stijl', 'Falso montante', 'Ложный импост', 'قائم وهمي', 'Falso montante', 'Falso montante'],
    ['Pfosten', 'Mullion', 'Pfosten', 'Meneau', 'Tussenstijl', 'Montante', 'Импост', 'قائم أوسط', 'Montante', 'Montante'],
    ['Stulpprofil', 'Double Sash Meeting Profile', 'Stulpprofil', 'Profilé de battement', 'Middenstijlprofiel', 'Profilo di battuta', 'Штульповый профиль', 'بروفيل التقاء الضلفتين', 'Perfil de encuentro', 'Perfil de encontro'],
    ['Stulpleiste', 'Meeting Strip', 'Stulpleiste', 'Couvre-joint de battement', 'Middenstijllijst', 'Coprifilo di battuta', 'Штульповая планка', 'شريط الالتقاء', 'Tapajuntas de encuentro', 'Mata-junta de encontro'],
    ['Stulp', 'Meeting Stile', 'Stulp', 'Battement', 'Middenstijl', 'Battuta', 'Штульп', 'قائم الالتقاء', 'Encuentro', 'Encontro'],
    ['Mittelschluss', 'Center Interlock', 'Mittelschluss', 'Montant central', 'Middensluiting', 'Montante centrale', 'Средний замыкающий профиль', 'قطاع الإغلاق الأوسط', 'Encuentro central', 'Encontro central'],
    ['Zargenleiste', 'Frame Cover Strip', 'Zargenleiste', 'Couvre-joint de dormant', 'Kozijnafdeklijst', 'Coprifilo telaio', 'Накладка рамы', 'حلية الإطار', 'Tapajuntas del marco', 'Mata-junta do aro'],
    ['Zarge', 'Frame', 'Zarge', 'Dormant', 'Kozijn', 'Telaio', 'Рама', 'إطار', 'Marco', 'Aro'],
    ['Abdeckprofil', 'Cover Profile', 'Abdeckprofil', 'Profilé de recouvrement', 'Afdekprofiel', 'Profilo di copertura', 'Накладной профиль', 'بروفيل تغطية', 'Perfil tapajuntas', 'Perfil de cobertura'],
    ['Anschlagleiste', 'Stop Strip', 'Anschlagleiste', 'Battée', 'Aanslaglat', 'Listello di battuta', 'Упорная планка', 'شريط الإيقاف', 'Listón de tope', 'Batente'],
    ['Sprosse', 'Mullion Bar', 'Sprosse', 'Traverse', 'Roede', 'Traverso', 'Горбылёк', 'عارضة', 'Travesaño', 'Travessa'],
    ['Deckleiste', 'Cover Strip', 'Deckleiste', 'Couvre-joint', 'Afdeklijst', 'Coprifilo', 'Нащельник', 'حلية تغطية', 'Tapajuntas', 'Mata-junta'],
    ['Sohlbank', 'Sill Profile', 'Sohlbank', 'Appui', 'Onderdorpel', 'Davanzale', 'Подоконный профиль', 'عتبة الشباك', 'Vierteaguas', 'Peitoril'],
    ['Fensterbank Denizlik Profili', 'Window Sill Profile', 'Fensterbankprofil', 'Profilé d’appui de fenêtre', 'Vensterbankprofiel', 'Profilo davanzale', 'Профиль подоконника', 'بروفيل عتبة النافذة', 'Perfil de alféizar', 'Perfil de peitoril'],
    ['Fensterbank', 'Window Sill', 'Fensterbank', 'Appui de fenêtre', 'Vensterbank', 'Davanzale', 'Подоконник', 'عتبة النافذة', 'Alféizar', 'Peitoril'],
    ['Dehnstoß Genleşme Profili', 'Expansion Joint Profile', 'Dehnstoßprofil', 'Profilé de joint de dilatation', 'Dilatatieprofiel', 'Profilo giunto di dilatazione', 'Профиль деформационного шва', 'بروفيل فاصل التمدد', 'Perfil de junta de dilatación', 'Perfil de junta de dilatação'],
    ['Dehnstoß Genleşme', 'Expansion Joint', 'Dehnstoß', 'Joint de dilatation', 'Dilatatievoeg', 'Giunto di dilatazione', 'Деформационный шов', 'فاصل تمدد', 'Junta de dilatación', 'Junta de dilatação'],
    ['Dehnstoßlisene', 'Expansion Joint Strip', 'Dehnstoßlisene', 'Couvre-joint de dilatation', 'Dilatatielijst', 'Coprigiunto di dilatazione', 'Планка деформационного шва', 'شريط فاصل التمدد', 'Tapajuntas de dilatación', 'Mata-junta de dilatação'],
    ['Dehnstoß', 'Expansion Joint', 'Dehnstoß', 'Joint de dilatation', 'Dilatatievoeg', 'Giunto di dilatazione', 'Деформационный шов', 'فاصل تمدد', 'Junta de dilatación', 'Junta de dilatação'],
    ['Glasleiste', 'Glazing Bead', 'Glasleiste', 'Parclose', 'Glaslat', 'Fermavetro', 'Штапик', 'حلية الزجاج', 'Junquillo', 'Bite'],
    ['Flächenbündig', 'Flush', 'Flächenbündig', 'Affleurant', 'Vlak', 'Complanare', 'Вровень', 'مستوي', 'Enrasado', 'Nivelado'],
    ['Fläbü', 'Flush', 'Flächenbündig', 'Affleurant', 'Vlak', 'Complanare', 'Вровень', 'مستوي', 'Enrasado', 'Nivelado'],
    ['fläbü', 'Flush', 'flächenbündig', 'affleurant', 'vlak', 'complanare', 'вровень', 'مستوي', 'enrasado', 'nivelado'],
    ['Falzluft', 'Rebate Clearance', 'Falzluft', 'Jeu de feuillure', 'Sponningspeling', 'Gioco di battuta', 'Фальцевый зазор', 'خلوص الكنف', 'Holgura de galce', 'Folga de rebaixo'],
    ['Thermoprofil', 'Thermal Profile', 'Thermoprofil', 'Profilé thermique', 'Thermoprofiel', 'Profilo termico', 'Термопрофиль', 'بروفيل حراري', 'Perfil térmico', 'Perfil térmico'],
    ['Alu-Vorsatzschale', 'Aluminum Cladding', 'Alu-Vorsatzschale', 'Capotage alu', 'Alu-voorzetschaal', 'Rivestimento in alluminio', 'Алюминиевая накладка', 'كسوة ألومنيوم', 'Revestimiento de aluminio', 'Revestimento de alumínio'],
    ['Vorsatzschale', 'Cladding', 'Vorsatzschale', 'Capotage', 'Voorzetschaal', 'Rivestimento', 'Накладка', 'كسوة', 'Revestimiento', 'Revestimento'],
    ['Systempass', 'System Passport', 'Systempass', 'Passeport système', 'Systeempas', 'Passaporto di sistema', 'Системный паспорт', 'جواز النظام', 'Pasaporte de sistema', 'Passaporte do sistema'],
    ['Dornmaß', 'Backset', 'Dornmaß', 'Entraxe', 'Doornmaat', 'Entrata', 'Вылет', 'مسافة المحور', 'Entrada', 'Entrada'],
    ['Euro-Nut', 'Euro Groove', 'Euro-Nut', 'Rainure européenne', 'Euro-groef', 'Cava europea', 'Европаз', 'مجرى يورو', 'Ranura europea', 'Ranhura europeia'],
    ['m.D.', 'with Gasket', 'm.D.', 'avec joint', 'met dichting', 'con guarnizione', 'с уплотнителем', 'مع جوان', 'con junta', 'com vedante'],
    ['Bodenschwelle', 'Floor Threshold', 'Bodenschwelle', 'Seuil au sol', 'Vloerdorpel', 'Soglia a pavimento', 'Напольный порог', 'عتبة أرضية', 'Umbral de suelo', 'Soleira de pavimento'],
    ['Hebeschiebe', 'Lift & Slide', 'Hebeschiebe', 'Levant-coulissant', 'Hef-schuif', 'Alzante scorrevole', 'Подъёмно-раздвижная', 'رفع وانزلاق', 'Elevable corredera', 'Elevatória de correr'],
    ['Altbau', 'Renovation', 'Altbau', 'Rénovation', 'Renovatie', 'Ristrutturazione', 'Реновация', 'ترميم', 'Renovación', 'Renovação'],
    ['Made in Germany', 'Made in Germany', 'Made in Germany', 'Fabriqué en Allemagne', 'Gemaakt in Duitsland', 'Prodotto in Germania', 'Сделано в Германии', 'صنع في ألمانيا', 'Fabricado en Alemania', 'Fabricado na Alemanha'],
    ['Passive House Certified', 'Passive House Certified', 'Passivhaus-zertifiziert', 'Certifié maison passive', 'Passiefhuis-gecertificeerd', 'Certificato casa passiva', 'Сертификат пассивного дома', 'معتمد للمنازل السلبية', 'Certificado Passivhaus', 'Certificado Passivhaus'],
    ['Passive House', 'Passive House', 'Passivhaus', 'Maison passive', 'Passiefhuis', 'Casa passiva', 'Пассивный дом', 'منزل سلبي', 'Casa pasiva', 'Casa passiva'],
    ['Ø500 Testere', 'Ø500 Saw Blade', 'Ø500 Sägeblatt', 'Lame de scie Ø500', 'Zaagblad Ø500', 'Lama Ø500', 'Пильный диск Ø500', 'شفرة منشار Ø500', 'Hoja de sierra Ø500', 'Lâmina de serra Ø500'],
    ['Ultra-İnce', 'Ultra-Slim', 'Ultra-schmal', 'Ultra-fin', 'Ultra-smal', 'Ultra-sottile', 'Ультраузкий', 'فائق النحافة', 'Ultraestrecho', 'Ultraestreito'],
    ['Çıtasız Camlama', 'Beadless Glazing', 'Verglasung ohne Glasleiste', 'Vitrage sans parclose', 'Beglazing zonder glaslat', 'Vetratura senza fermavetro', 'Остекление без штапика', 'تزجيج بدون حلية', 'Acristalamiento sin junquillo', 'Envidraçado sem bite'],
    ['Camlama', 'Glazing', 'Verglasung', 'Vitrage', 'Beglazing', 'Vetratura', 'Остекление', 'تزجيج', 'Acristalamiento', 'Envidraçado'],
    ['Folyo', 'Foil', 'Folie', 'Film', 'Folie', 'Pellicola', 'Плёнка', 'غشاء', 'Lámina', 'Película'],
    ['YALNIZCA', 'ONLY', 'NUR', 'UNIQUEMENT', 'ALLEEN', 'SOLO', 'ТОЛЬКО', 'فقط', 'SOLO', 'APENAS'],
    ['Yalnızca', 'Only', 'Nur', 'Uniquement', 'Alleen', 'Solo', 'Только', 'فقط', 'Solo', 'Apenas'],
    ['Ultra-Slim', 'Ultra-Slim', 'Ultra-schmal', 'Ultra-fin', 'Ultra-smal', 'Ultra-sottile', 'Ультраузкий', 'فائق النحافة', 'Ultraestrecho', 'Ultraestreito'],
    // --- seri / teknik bilgi ---
    ['Kıl Fitil İzolasyonlu', 'Brush-Seal Insulated', 'mit Bürstendichtung isoliertes', 'isolé par joint brosse', 'met borstelafdichting geïsoleerd', 'isolato con guarnizione a spazzolino', 'с щёточным уплотнением', 'معزول بجوان فرشاة', 'aislado con burlete de cepillo', 'isolado com vedante de escova'],
    ['Kıl Fitilli', 'with Brush Seal', 'mit Bürstendichtung', 'avec joint brosse', 'met borstelafdichting', 'con guarnizione a spazzolino', 'со щёточным уплотнителем', 'بجوان فرشاة', 'con burlete de cepillo', 'com vedante de escova'],
    ['Kıl Fitil', 'Brush Seal', 'Bürstendichtung', 'Joint brosse', 'Borstelafdichting', 'Guarnizione a spazzolino', 'Щёточный уплотнитель', 'جوان فرشاة', 'Burlete de cepillo', 'Vedante de escova'],
    ['Contalı Maksimum Sızdırmazlık', 'Gasketed, Maximum Airtightness', 'Mit Dichtung, maximale Dichtheit', 'Avec joints, étanchéité maximale', 'Met dichting, maximale dichtheid', 'Con guarnizioni, tenuta massima', 'С уплотнителем, максимальная герметичность', 'بجوانات، أقصى إحكام', 'Con juntas, estanqueidad máxima', 'Com vedantes, estanquidade máxima'],
    ['Mikro Havalandırmalı', 'Micro-Ventilated', 'mit Mikrolüftung', 'à micro-ventilation', 'met microventilatie', 'con microventilazione', 'с микропроветриванием', 'بتهوية دقيقة', 'con microventilación', 'com microventilação'],
    ['Mikro Havalandırma', 'Micro-Ventilation', 'Mikrolüftung', 'Micro-ventilation', 'Microventilatie', 'Microventilazione', 'Микропроветривание', 'تهوية دقيقة', 'Microventilación', 'Microventilação'],
    ['Mikro', 'Micro', 'Mikro', 'Micro', 'Micro', 'Micro', 'Микро', 'دقيق', 'Micro', 'Micro'],
    ['Isı Bariyerli', 'Thermal Break', 'Thermisch getrennt', 'À rupture thermique', 'Thermisch onderbroken', 'A taglio termico', 'С терморазрывом', 'بعازل حراري', 'Con rotura de puente térmico', 'Com corte térmico'],
    ['Bariyerli', 'with Thermal Break', 'thermisch getrennt', 'à rupture thermique', 'thermisch onderbroken', 'a taglio termico', 'с терморазрывом', 'بعازل حراري', 'con rotura de puente térmico', 'com corte térmico'],
    ['Oval Tasarım', 'Oval Design', 'Ovales Design', 'Design ovale', 'Ovaal ontwerp', 'Design ovale', 'Овальный дизайн', 'تصميم بيضاوي', 'Diseño ovalado', 'Design oval'],
    ['Tasarım', 'Design', 'Design', 'Design', 'Ontwerp', 'Design', 'Дизайн', 'تصميم', 'Diseño', 'Design'],
    ['Yüzey', 'Surface', 'Oberfläche', 'Surface', 'Oppervlak', 'Superficie', 'Поверхность', 'سطح', 'Superficie', 'Superfície'],
    ['Çarpma Conta', 'Stop Gasket', 'Anschlagdichtung', 'Joint de frappe', 'Aanslagdichting', 'Guarnizione di battuta', 'Притворный уплотнитель', 'جوان الإيقاف', 'Junta de tope', 'Vedante de batente'],
    ['Çarpma', 'Stop', 'Anschlag', 'Frappe', 'Aanslag', 'Battuta', 'Притвор', 'إيقاف', 'Tope', 'Batente'],
    ['Bindirme', 'Overlap', 'Überschlag', 'Recouvrement', 'Overslag', 'Sormonto', 'Нахлёст', 'تراكب', 'Solape', 'Sobreposição'],
    ['Aksesuar Ekseni', 'Hardware Axis', 'Beschlagachse', 'Axe de quincaillerie', 'Beslagas', 'Asse ferramenta', 'Ось фурнитуры', 'محور الإكسسوار', 'Eje de herraje', 'Eixo de ferragem'],
    ['Kilit Aralığı', 'Locking Point Spacing', 'Verriegelungsabstand', 'Entraxe de verrouillage', 'Sluitpuntafstand', 'Interasse di chiusura', 'Шаг запирания', 'مسافة نقاط القفل', 'Distancia entre cierres', 'Distância entre fechos'],
    ['Hollanda İhracat Blok Sistemi', 'Dutch Export Block System', 'Niederländisches Export-Blocksystem', 'Système bloc export néerlandais', 'Nederlands export-bloksysteem', 'Sistema a blocco olandese per export', 'Голландская экспортная блочная система', 'نظام الكتلة الهولندي للتصدير', 'Sistema de bloque holandés de exportación', 'Sistema de bloco holandês de exportação'],
    ['Hollanda Blok Kasa', 'Dutch Block Frame', 'Niederländischer Blockrahmen', 'Dormant bloc néerlandais', 'Nederlands blokkozijn', 'Telaio a blocco olandese', 'Голландская блочная рама', 'إطار كتلة هولندي', 'Marco de bloque holandés', 'Aro de bloco holandês'],
    ['İhracat', 'Export', 'Export', 'Export', 'Export', 'Export', 'Экспорт', 'تصدير', 'Exportación', 'Exportação'],
    ['Blok', 'Block', 'Block', 'Bloc', 'Blok', 'Blocco', 'Блок', 'كتلة', 'Bloque', 'Bloco'],
    ['blok kasa', 'block frame', 'Blockrahmen', 'dormant bloc', 'blokkozijn', 'telaio a blocco', 'блочная рама', 'إطار كتلة', 'marco de bloque', 'aro de bloco'],
    ['Pah', 'Chamfer', 'Fase', 'Chanfrein', 'Afschuining', 'Smusso', 'Фаска', 'شطف', 'Chaflán', 'Chanfro'],
    ['Üst Merkezleme', 'Top Centering', 'Obere Zentrierung', 'Centrage supérieur', 'Bovencentrering', 'Centraggio superiore', 'Верхнее центрирование', 'توسيط علوي', 'Centrado superior', 'Centragem superior'],
    ['Merkezleme', 'Centering', 'Zentrierung', 'Centrage', 'Centrering', 'Centraggio', 'Центрирование', 'توسيط', 'Centrado', 'Centragem'],
    ['Kesim', 'Cutting', 'Zuschnitt', 'Débit', 'Zaagmaat', 'Taglio', 'Раскрой', 'القص', 'Corte', 'Corte'],
    ['Kapama Profili', 'Closing Profile', 'Abschlussprofil', 'Profilé de fermeture', 'Afsluitprofiel', 'Profilo di chiusura', 'Закрывающий профиль', 'بروفيل إغلاق', 'Perfil de cierre', 'Perfil de fecho'],
    ['Kapama', 'Closing', 'Abschluss', 'Fermeture', 'Afsluiting', 'Chiusura', 'Закрывающий', 'إغلاق', 'Cierre', 'Fecho'],
    ['Kaplama', 'Cladding', 'Verkleidung', 'Habillage', 'Bekleding', 'Rivestimento', 'Облицовка', 'كسوة', 'Revestimiento', 'Revestimento'],
    ['Bağ Profili', 'Coupling Profile', 'Kopplungsprofil', 'Profilé de couplage', 'Koppelprofiel', 'Profilo di accoppiamento', 'Соединительный профиль', 'بروفيل الوصل', 'Perfil de acoplamiento', 'Perfil de acoplamento'],
    ['Bağ Rayı', 'Coupling Rail', 'Kopplungsschiene', 'Rail de couplage', 'Koppelrail', 'Guida di accoppiamento', 'Соединительная шина', 'سكة الوصل', 'Carril de acoplamiento', 'Calha de acoplamento'],
    ['Bağ', 'Coupling', 'Kopplung', 'Couplage', 'Koppeling', 'Accoppiamento', 'Соединение', 'وصلة', 'Acoplamiento', 'Acoplamento'],
    ['Köşe Dönüş Profili', 'Corner Profile', 'Eckprofil', 'Profilé d’angle', 'Hoekprofiel', 'Profilo angolare', 'Угловой профиль', 'بروفيل زاوية', 'Perfil de esquina', 'Perfil de canto'],
    ['köşe takozlu', 'with corner blocks', 'mit Eckverbindern', 'avec équerres d’angle', 'met hoekverbinders', 'con squadrette angolari', 'с угловыми вставками', 'بزوايا تثبيت', 'con escuadras de esquina', 'com esquadros de canto'],
    ['Damlalık', 'Drip', 'Wetterschenkel', 'Rejet d’eau', 'Waterslag', 'Gocciolatoio', 'Отлив', 'مقطر', 'Vierteaguas', 'Pingadeira'],
    ['Adaptör', 'Adapter', 'Adapter', 'Adaptateur', 'Adapter', 'Adattatore', 'Адаптер', 'محول', 'Adaptador', 'Adaptador'],
    ['Seri', 'Series', 'Serie', 'Série', 'Serie', 'Serie', 'Серия', 'سلسلة', 'Serie', 'Série'],
    ['Ara Profili', 'Intermediate Profile', 'Zwischenprofil', 'Profilé intermédiaire', 'Tussenprofiel', 'Profilo intermedio', 'Промежуточный профиль', 'بروفيل وسطي', 'Perfil intermedio', 'Perfil intermédio'],
    ['Ara Profil', 'Intermediate Profile', 'Zwischenprofil', 'Profilé intermédiaire', 'Tussenprofiel', 'Profilo intermedio', 'Промежуточный профиль', 'بروفيل وسطي', 'Perfil intermedio', 'Perfil intermédio'],
    ['Ara', 'Intermediate', 'Zwischen-', 'Intermédiaire', 'Tussen-', 'Intermedio', 'Промежуточный', 'وسطي', 'Intermedio', 'Intermédio'],
    ['90° Köşe Dönüş Profili', '90° Corner Coupling Profile', '90°-Eckverbindungsprofil', 'Profil d’angle 90°', '90°-hoekkoppelprofiel', 'Profilo angolare 90°', 'Угловой соединительный профиль 90°', 'مقطع ربط زاوية 90°', 'Perfil de unión en esquina 90°', 'Perfil de união de canto 90°'],
    ['Açılı Köşe (Erker) Profili', 'Angled Bay Corner Profile', 'Erker-Eckprofil (Winkel)', 'Profil d’angle oriel (angle variable)', 'Erker-hoekprofiel (schuine hoek)', 'Profilo angolare per bovindo', 'Угловой профиль эркера', 'مقطع زاوية مائلة (شرفة بارزة)', 'Perfil de esquina para mirador (ángulo)', 'Perfil de canto para bow-window (ângulo)'],
    ['3D Ayarlı Kapı Menteşesi', '3D-Adjustable Door Hinges', '3D-verstellbare Türbänder', 'Paumelles de porte réglables 3D', '3D-verstelbare deurscharnieren', 'Cerniere per porta regolabili 3D', 'Дверные петли с 3D-регулировкой', 'مفصلات باب قابلة للضبط ثلاثي الأبعاد', 'Bisagras de puerta regulables en 3D', 'Dobradiças de porta reguláveis 3D'],
    ['Termal Alüminyum Düşük Eşik', 'Thermally Broken Aluminum Low Threshold', 'Thermisch getrennte flache Aluminiumschwelle', 'Seuil bas en aluminium à rupture thermique', 'Thermisch onderbroken lage aluminium dorpel', 'Soglia ribassata in alluminio a taglio termico', 'Низкий алюминиевый порог с терморазрывом', 'عتبة ألومنيوم منخفضة بعازل حراري', 'Umbral bajo de aluminio con rotura de puente térmico', 'Soleira baixa em alumínio com corte térmico'],
    ['Alüminyum Düşük Eşik', 'Aluminum Low Threshold', 'Flache Aluminiumschwelle', 'Seuil bas en aluminium', 'Lage aluminium dorpel', 'Soglia ribassata in alluminio', 'Низкий алюминиевый порог', 'عتبة ألومنيوم منخفضة', 'Umbral bajo de aluminio', 'Soleira baixa em alumínio'],
    ['Alçak Termal Eşik', 'Thermally Broken Low Threshold', 'Thermisch getrennte flache Schwelle', 'Seuil bas à rupture thermique', 'Thermisch onderbroken lage dorpel', 'Soglia ribassata a taglio termico', 'Низкий порог с терморазрывом', 'عتبة منخفضة بعازل حراري', 'Umbral bajo con rotura de puente térmico', 'Soleira baixa com corte térmico'],
    ['Termal', 'Thermal', 'Thermisch', 'Thermique', 'Thermisch', 'Termico', 'Термо', 'حراري', 'Térmico', 'Térmico'],
    ['Alçak', 'Low', 'Niedrig', 'Bas', 'Laag', 'Basso', 'Низкий', 'منخفض', 'Bajo', 'Baixo'],
    ['Sınıf', 'Class', 'Klasse', 'Classe', 'Klasse', 'Classe', 'Класс', 'فئة', 'Clase', 'Classe'],
    ['Class', 'Class', 'Klasse', 'Classe', 'Klasse', 'Classe', 'Класс', 'فئة', 'Clase', 'Classe'],
    ['Korozyon', 'Corrosion', 'Korrosion', 'Corrosion', 'Corrosie', 'Corrosione', 'Коррозия', 'التآكل', 'Corrosión', 'Corrosão'],
    ['6 yön ayar', '6-way adjustment', '6-fach verstellbar', 'réglage 6 directions', '6-voudig verstelbaar', 'regolazione in 6 direzioni', 'регулировка в 6 направлениях', 'ضبط في 6 اتجاهات', 'ajuste en 6 direcciones', 'ajuste em 6 direções'],
    ['Açılım', 'Opening', 'Öffnung', 'Ouverture', 'Opening', 'Apertura', 'Открывание', 'فتح', 'Apertura', 'Abertura'],
    ['dışa açılım', 'outward opening', 'nach außen öffnend', 'ouverture extérieure', 'naar buiten draaiend', 'apertura esterna', 'открывание наружу', 'فتح للخارج', 'apertura exterior', 'abertura exterior'],
    ['Dışa Kapı', 'Outward-Opening Door', 'Nach außen öffnende Tür', 'Porte ouvrant vers l’extérieur', 'Naar buiten draaiende deur', 'Porta con apertura esterna', 'Дверь, открывающаяся наружу', 'باب يفتح للخارج', 'Puerta de apertura exterior', 'Porta de abertura exterior'],
    ['Dışa', 'Outward', 'Nach außen', 'Vers l’extérieur', 'Naar buiten', 'Verso l’esterno', 'Наружу', 'للخارج', 'Hacia fuera', 'Para fora'],
    ['İçe', 'Inward', 'Nach innen', 'Vers l’intérieur', 'Naar binnen', 'Verso l’interno', 'Внутрь', 'للداخل', 'Hacia dentro', 'Para dentro'],
    ['Ana Kapı', 'Main Door', 'Haupttür', 'Porte principale', 'Hoofddeur', 'Porta principale', 'Главная дверь', 'الباب الرئيسي', 'Puerta principal', 'Porta principal'],
    ['Uyumlu', 'Compatible', 'kompatibel', 'compatible', 'compatibel', 'compatibile', 'совместимый', 'متوافق', 'compatible', 'compatível'],
    ['standart boy', 'standard length', 'Standardlänge', 'longueur standard', 'standaardlengte', 'lunghezza standard', 'стандартная длина', 'طول قياسي', 'longitud estándar', 'comprimento padrão'],
    ['boy', 'length', 'Länge', 'longueur', 'lengte', 'lunghezza', 'длина', 'طول', 'longitud', 'comprimento'],
    ['Kemerli', 'Arched', 'Bogen', 'Cintré', 'Boog', 'Ad arco', 'Арочный', 'مقوس', 'En arco', 'Em arco'],
    ['Kemer', 'Arch', 'Bogen', 'Cintre', 'Boog', 'Arco', 'Арка', 'قوس', 'Arco', 'Arco'],
    ['Açılı', 'Angled', 'Schräg', 'Biais', 'Schuin', 'Inclinato', 'Угловой', 'مائل', 'Inclinado', 'Inclinado'],
    ['derinlik', 'depth', 'Tiefe', 'profondeur', 'diepte', 'profondità', 'глубина', 'عمق', 'profundidad', 'profundidade'],
    ['alt sac zorunlu', 'bottom steel reinforcement required', 'unten Stahlarmierung erforderlich', 'renfort acier inférieur obligatoire', 'stalen onderversterking verplicht', 'rinforzo in acciaio inferiore obbligatorio', 'обязательно нижнее стальное армирование', 'تقوية فولاذية سفلية إلزامية', 'refuerzo de acero inferior obligatorio', 'reforço de aço inferior obrigatório'],
    ['tırnak kuralı', 'clip rule', 'Laschenregel', 'règle des pattes', 'lipregel', 'regola delle linguette', 'правило лепестков', 'قاعدة المشابك', 'regla de pestañas', 'regra das patilhas'],
    ['sac serisi', 'steel series', 'Stahl-Serie', 'série acier', 'staalserie', 'serie acciaio', 'серия армирования', 'سلسلة الفولاذ', 'serie de acero', 'série de aço'],
    ['sacsız', 'without steel', 'ohne Stahl', 'sans acier', 'zonder staal', 'senza acciaio', 'без армирования', 'بدون فولاذ', 'sin acero', 'sem aço'],
    ['Saclı', 'With steel', 'Mit Stahl', 'Avec acier', 'Met staal', 'Con acciaio', 'С армированием', 'بالفولاذ', 'Con acero', 'Com aço'],
    ['sac', 'steel', 'Stahl', 'acier', 'staal', 'acciaio', 'армирование', 'فولاذ', 'acero', 'aço'],
    ['kasa', 'frame', 'Rahmen', 'dormant', 'kozijn', 'telaio', 'рама', 'إطار', 'marco', 'aro'],
    ['için', 'for', 'für', 'pour', 'voor', 'per', 'для', 'لـ', 'para', 'para'],
    ['Max', 'Max.', 'Max.', 'Max.', 'Max.', 'Max.', 'Макс.', 'حد أقصى', 'Máx.', 'Máx.'],
    ['max', 'max.', 'max.', 'max.', 'max.', 'max.', 'макс.', 'حد أقصى', 'máx.', 'máx.'],
    ['maks.', 'max.', 'max.', 'max.', 'max.', 'max.', 'макс.', 'حد أقصى', 'máx.', 'máx.'],
    ['Min.', 'Min.', 'Min.', 'Min.', 'Min.', 'Min.', 'Мин.', 'حد أدنى', 'Mín.', 'Mín.'],
    ['min.', 'min.', 'min.', 'min.', 'min.', 'min.', 'мин.', 'حد أدنى', 'mín.', 'mín.'],
    ['Nr.', 'No.', 'Nr.', 'N°', 'Nr.', 'N.', '№', 'رقم', 'N.º', 'N.º'],
    ['Tek Tip', 'Single Type', 'Einheitstyp', 'Type unique', 'Eén type', 'Tipo unico', 'Единый тип', 'نوع واحد', 'Tipo único', 'Tipo único'],
    ['Tip', 'Type', 'Typ', 'Type', 'Type', 'Tipo', 'Тип', 'نوع', 'Tipo', 'Tipo'],
    ['Tek', 'Single', 'Einzel', 'Simple', 'Enkel', 'Singolo', 'Одинарный', 'مفرد', 'Simple', 'Simples'],
    ['Yuvarlak', 'Round', 'Rund', 'Rond', 'Rond', 'Tondo', 'Круглый', 'دائري', 'Redondo', 'Redondo'],
    ['Köşeli', 'Square', 'Eckig', 'Carré', 'Hoekig', 'Squadrato', 'Прямоугольный', 'مربع', 'Cuadrado', 'Quadrado'],
    ['Basamak', 'Step', 'Stufe', 'Marche', 'Trede', 'Gradino', 'Ступень', 'درجة', 'Escalón', 'Degrau'],
    ['Çepeçevre EPDM Conta Baskılı Pistonlu Sürme', 'Sliding with All-Round Compression EPDM Gasket and Damper', 'Schiebesystem mit umlaufender EPDM-Anpressdichtung und Dämpfer', 'Coulissant à joint EPDM périphérique à compression et amortisseur', 'Schuifsysteem met rondom aandrukkende EPDM-dichting en demper', 'Scorrevole con guarnizione EPDM perimetrale a compressione e ammortizzatore', 'Раздвижная система с прижимным уплотнителем EPDM по периметру и доводчиком', 'نظام سحاب بجوان EPDM محيطي مضغوط ومخمد', 'Corredera con junta EPDM perimetral a compresión y amortiguador', 'Correr com vedante EPDM perimetral por compressão e amortecedor'],
    ['Çepeçevre EPDM Conta', 'All-Round EPDM Gasket', 'Umlaufende EPDM-Dichtung', 'Joint EPDM périphérique', 'Rondom EPDM-dichting', 'Guarnizione EPDM perimetrale', 'Уплотнитель EPDM по периметру', 'جوان EPDM محيطي', 'Junta EPDM perimetral', 'Vedante EPDM perimetral'],
    ['Çepeçevre', 'All-Round', 'Umlaufend', 'Périphérique', 'Rondom', 'Perimetrale', 'По периметру', 'محيطي', 'Perimetral', 'Perimetral'],
    ['Baskılı', 'Compression', 'Anpress-', 'à compression', 'aandrukkend', 'a compressione', 'прижимной', 'مضغوط', 'a compresión', 'por compressão'],
    ['Kendinden pervazlı kasa yok — sonradan Ek Pervaz Profili (65×100/130/160) takılabilir', 'No integrated renovation frame — an extension trim profile (65×100/130/160) can be added', 'Kein integrierter Renovierungsrahmen — nachträglich Zusatzprofil (65×100/130/160) montierbar', 'Pas de dormant rénovation intégré — profilé de recouvrement additionnel (65×100/130/160) possible', 'Geen geïntegreerd renovatiekozijn — extra afdekprofiel (65×100/130/160) achteraf mogelijk', 'Nessun telaio da ristrutturazione integrato — profilo coprifilo aggiuntivo (65×100/130/160) applicabile', 'Встроенной рамы для реновации нет — можно установить доп. наличник (65×100/130/160)', 'لا يوجد إطار ترميم مدمج — يمكن تركيب بروفيل تغطية إضافي (65×100/130/160)', 'Sin marco de renovación integrado — se puede añadir un tapajuntas adicional (65×100/130/160)', 'Sem aro de renovação integrado — pode adicionar-se uma mata-junta adicional (65×100/130/160)'],
    ['Pervazlı', 'Renovation Frame', 'Renovierungsrahmen', 'Dormant rénovation', 'Renovatiekozijn', 'Telaio da ristrutturazione', 'Рама с наличником', 'إطار ترميم', 'Marco de renovación', 'Aro de renovação'],
    ['Model', 'Model', 'Modell', 'Modèle', 'Model', 'Modello', 'Модель', 'موديل', 'Modelo', 'Modelo'],
    ['T-PANEL', 'T-PANEL', 'T-PANEL', 'T-PANEL', 'T-PANEL', 'T-PANEL', 'T-PANEL', 'T-PANEL', 'T-PANEL', 'T-PANEL'],
    ['ALU PANEL', 'ALU PANEL', 'ALU-PANEEL', 'PANNEAU ALU', 'ALU-PANEEL', 'PANNELLO ALU', 'АЛЮМИНИЕВАЯ ПАНЕЛЬ', 'لوح ألومنيوم', 'PANEL DE ALUMINIO', 'PAINEL DE ALUMÍNIO'],
    ['Panel', 'Panel', 'Paneel', 'Panneau', 'Paneel', 'Pannello', 'Панель', 'لوح', 'Panel', 'Painel'],
    ['panel', 'panel', 'Paneel', 'panneau', 'paneel', 'pannello', 'панель', 'لوح', 'panel', 'painel'],
    ['ATLANTİK', 'ATLANTIK', 'ATLANTIK', 'ATLANTIK', 'ATLANTIK', 'ATLANTIK', 'ATLANTIK', 'ATLANTIK', 'ATLANTIK', 'ATLANTIK'],
    ['PASİFİK', 'PASIFIK', 'PASIFIK', 'PASIFIK', 'PASIFIK', 'PASIFIK', 'PASIFIK', 'PASIFIK', 'PASIFIK', 'PASIFIK'],
    ['Standard', 'Standard', 'Standard', 'Standard', 'Standaard', 'Standard', 'Стандарт', 'قياسي', 'Estándar', 'Padrão'],
    ['Poz', 'Pos.', 'Pos.', 'Pos.', 'Pos.', 'Pos.', 'Поз.', 'بند', 'Pos.', 'Pos.'],
    ['Ve', 'and', 'und', 'et', 'en', 'e', 'и', 'و', 'y', 'e'],
    // --- kapı / ek ürünler ---
    ['Veranda Kapısı', 'Veranda Door', 'Terrassentür', 'Porte de véranda', 'Terrasdeur', 'Porta veranda', 'Дверь на веранду', 'باب الشرفة', 'Puerta de terraza', 'Porta de varanda'],
    ['Veranda', 'Veranda', 'Terrasse', 'Véranda', 'Veranda', 'Veranda', 'Веранда', 'شرفة', 'Terraza', 'Varanda'],
    ['Eşik Altı Özel Kasa Yükseltme', 'Special Frame Extension under Threshold', 'Spezial-Rahmenaufstockung unter der Schwelle', 'Rehausse de dormant spéciale sous seuil', 'Speciale kozijnverhoging onder dorpel', 'Rialzo telaio speciale sotto soglia', 'Специальный подставочный профиль рамы под порог', 'رفع إطار خاص أسفل العتبة', 'Recrecido de marco especial bajo umbral', 'Elevação de aro especial sob soleira'],
    ['Eşik Altı', 'Under-Threshold', 'Unter der Schwelle', 'Sous seuil', 'Onder dorpel', 'Sotto soglia', 'Под порог', 'أسفل العتبة', 'Bajo umbral', 'Sob soleira'],
    ['Denizlik Altı', 'Under-Sill', 'Unter der Fensterbank', 'Sous appui', 'Onder vensterbank', 'Sotto davanzale', 'Под подоконник', 'أسفل عتبة النافذة', 'Bajo alféizar', 'Sob peitoril'],
    ['Dıştan Takma Alüminyum Panjur', 'Surface-Mounted Aluminum Roller Shutter', 'Vorbau-Aluminiumrollladen', 'Volet roulant aluminium en applique', 'Opbouwrolluik aluminium', 'Avvolgibile in alluminio esterno', 'Накладная алюминиевая рольставня', 'مصراع ألومنيوم خارجي', 'Persiana de aluminio exterior', 'Estore de alumínio exterior'],
    ['Dıştan Takma', 'Surface-Mounted', 'Vorbau-', 'En applique', 'Opbouw-', 'Esterno', 'Накладной', 'خارجي', 'Exterior', 'Exterior'],
    ['Cam İçi Karolaj', 'Internal Georgian Bars (in Glass)', 'Innenliegende Sprossen (im Glas)', 'Croisillons intégrés (dans le vitrage)', 'Inliggende roedes (in glas)', 'Inglesine interne (nel vetro)', 'Внутренняя раскладка (в стеклопакете)', 'تقسيمات داخل الزجاج', 'Barrotillo interior (en el vidrio)', 'Quadrícula interna (no vidro)'],
    ['Cam İçi Karolaj (Grid)', 'Internal Georgian Bars (in Glass)', 'Innenliegende Sprossen (im Glas)', 'Croisillons intégrés (dans le vitrage)', 'Inliggende roedes (in glas)', 'Inglesine interne (nel vetro)', 'Внутренняя раскладка (в стеклопакете)', 'تقسيمات داخل الزجاج', 'Barrotillo interior (en el vidrio)', 'Quadrícula interna (no vidro)'],
    ['Grid', 'Grid', 'Raster', 'Grille', 'Raster', 'Griglia', 'Сетка', 'شبكة', 'Cuadrícula', 'Grelha'],
    ['Ek Pervaz Profili', 'Extension Trim Profile', 'Zusatz-Abdeckprofil', 'Profilé de recouvrement additionnel', 'Extra afdekprofiel', 'Profilo coprifilo aggiuntivo', 'Профиль дополнительного наличника', 'بروفيل تغطية إضافي', 'Perfil tapajuntas adicional', 'Perfil de mata-junta adicional'],
    ['Ek Pervaz', 'Extension Trim', 'Zusatz-Abdeckleiste', 'Recouvrement additionnel', 'Extra afdeklijst', 'Coprifilo aggiuntivo', 'Дополнительный наличник', 'حلية تغطية إضافية', 'Tapajuntas adicional', 'Mata-junta adicional'],
    ['Sıfır Pervaz Profili', 'Zero Trim Profile', 'Null-Abdeckprofil', 'Profilé de recouvrement zéro', 'Nul-afdekprofiel', 'Profilo coprifilo zero', 'Нулевой профиль наличника', 'بروفيل تغطية صفري', 'Perfil tapajuntas cero', 'Perfil de mata-junta zero'],
    ['Geniş', 'Wide', 'Breit', 'Large', 'Breed', 'Largo', 'Широкий', 'عريض', 'Ancho', 'Largo'],
    ['Gömme', 'Recessed', 'Eingelassen', 'Encastré', 'Verzonken', 'Incassato', 'Утопленная', 'غائر', 'Empotrado', 'Embutido'],
    ['Boru Çekme Kolu', 'Tubular Pull Handle', 'Stangengriff', 'Poignée de tirage tubulaire', 'Buisgreep', 'Maniglione tubolare', 'Трубчатая ручка-скоба', 'مقبض سحب أنبوبي', 'Tirador tubular', 'Puxador tubular'],
    ['Çekme Kolu', 'Pull Handle', 'Zuggriff', 'Poignée de tirage', 'Trekgreep', 'Maniglione', 'Ручка-скоба', 'مقبض سحب', 'Tirador', 'Puxador'],
    ['Kaldır-Sür Kolu', 'Lift & Slide Handle', 'Hebeschiebegriff', 'Poignée levant-coulissant', 'Hef-schuifgreep', 'Maniglia alzante scorrevole', 'Ручка подъёмно-раздвижной системы', 'مقبض الرفع والانزلاق', 'Manilla elevable', 'Puxador elevatório'],
    ['Kolu', 'Handle', 'Griff', 'Poignée', 'Kruk', 'Maniglia', 'Ручка', 'مقبض', 'Manilla', 'Puxador'],
    ['Ferforje Eleman', 'Wrought Iron Element', 'Schmiedeeisen-Element', 'Élément en fer forgé', 'Smeedijzeren element', 'Elemento in ferro battuto', 'Кованый элемент', 'عنصر حديد مشغول', 'Elemento de forja', 'Elemento de ferro forjado'],
    ['Ferforje', 'Wrought Iron', 'Schmiedeeisen', 'Fer forgé', 'Smeedijzer', 'Ferro battuto', 'Ковка', 'حديد مشغول', 'Forja', 'Ferro forjado'],
    ['Eleman', 'Element', 'Element', 'Élément', 'Element', 'Elemento', 'Элемент', 'عنصر', 'Elemento', 'Elemento'],
    ['Korten Çelik', 'Corten Steel', 'Cortenstahl', 'Acier Corten', 'Cortenstaal', 'Acciaio Corten', 'Кортеновская сталь', 'فولاذ كورتن', 'Acero corten', 'Aço corten'],
    ['Çelik', 'Steel', 'Stahl', 'Acier', 'Staal', 'Acciaio', 'Сталь', 'فولاذ', 'Acero', 'Aço'],
    ['Çift Yuz', 'Double-Sided', 'Beidseitig', 'Double face', 'Dubbelzijdig', 'Doppia faccia', 'Двустороннее', 'بوجهين', 'Doble cara', 'Dupla face'],
    ['Çift Yüz', 'Double-Sided', 'Beidseitig', 'Double face', 'Dubbelzijdig', 'Doppia faccia', 'Двустороннее', 'بوجهين', 'Doble cara', 'Dupla face'],
    ['Çift Taraf', 'Double-Sided', 'Beidseitig', 'Double face', 'Dubbelzijdig', 'Doppia faccia', 'Двустороннее', 'بوجهين', 'Doble cara', 'Dupla face'],
    ['Satina', 'Satin', 'Satiniert', 'Satiné', 'Gesatineerd', 'Satinato', 'Сатинированное', 'ساتان', 'Satinado', 'Acetinado'],
    ['Lowe', 'Low-E', 'Low-E', 'Low-E', 'Low-E', 'Low-E', 'Low-E', 'Low-E', 'Low-E', 'Low-E'],
    ['Vsg', 'VSG', 'VSG', 'VSG', 'VSG', 'VSG', 'VSG', 'VSG', 'VSG', 'VSG'],
    ['Mm', 'mm', 'mm', 'mm', 'mm', 'mm', 'mm', 'mm', 'mm', 'mm'],
    ['Warm Edge (Sıcak Kenar)', 'Warm Edge Spacer', 'Warme Kante', 'Intercalaire à bord chaud', 'Thermisch verbeterde afstandhouder', 'Canalina a bordo caldo', 'Тёплая дистанционная рамка', 'فاصل حافة دافئة', 'Intercalario térmico', 'Espaçador térmico'],
    ['Warm Edge', 'Warm Edge Spacer', 'Warme Kante', 'Intercalaire à bord chaud', 'Thermisch verbeterde afstandhouder', 'Canalina a bordo caldo', 'Тёплая дистанционная рамка', 'فاصل حافة دافئة', 'Intercalario térmico', 'Espaçador térmico'],
    ['Sıcak Kenar', 'Warm Edge Spacer', 'Warme Kante', 'Intercalaire à bord chaud', 'Thermisch verbeterde afstandhouder', 'Canalina a bordo caldo', 'Тёплая дистанционная рамка', 'فاصل حافة دافئة', 'Intercalario térmico', 'Espaçador térmico'],
    // --- renkler: İngilizce / Almanca adlar ve bileşik adlar ---
    ['Altın Meşe', 'Golden Oak', 'Goldeiche', 'Chêne doré', 'Goudeiken', 'Rovere dorato', 'Золотой дуб', 'بلوط ذهبي', 'Roble dorado', 'Carvalho dourado'],
    ['Golden Oak', 'Golden Oak', 'Goldeiche', 'Chêne doré', 'Goudeiken', 'Rovere dorato', 'Золотой дуб', 'بلوط ذهبي', 'Roble dorado', 'Carvalho dourado'],
    ['Fındık', 'Hazelnut', 'Haselnuss', 'Noisette', 'Hazelnoot', 'Nocciola', 'Лесной орех', 'بندق', 'Avellana', 'Avelã'],
    ['Hazelnut', 'Hazelnut', 'Haselnuss', 'Noisette', 'Hazelnoot', 'Nocciola', 'Лесной орех', 'بندق', 'Avellana', 'Avelã'],
    ['Ceviz', 'Walnut', 'Nussbaum', 'Noyer', 'Notenhout', 'Noce', 'Орех', 'جوز', 'Nogal', 'Nogueira'],
    ['Nussbaum', 'Walnut', 'Nussbaum', 'Noyer', 'Notenhout', 'Noce', 'Орех', 'جوز', 'Nogal', 'Nogueira'],
    ['Düz Antrasit Gri', 'Smooth Anthracite Gray', 'Anthrazitgrau glatt', 'Gris anthracite lisse', 'Antracietgrijs glad', 'Grigio antracite liscio', 'Антрацитово-серый гладкий', 'رمادي أنثراسيت أملس', 'Gris antracita liso', 'Cinza antracite liso'],
    ['Düz', 'Smooth', 'Glatt', 'Lisse', 'Glad', 'Liscio', 'Гладкий', 'أملس', 'Liso', 'Liso'],
    ['Smooth', 'Smooth', 'Glatt', 'Lisse', 'Glad', 'Liscio', 'Гладкий', 'أملس', 'Liso', 'Liso'],
    ['İrlanda Meşesi', 'Irish Oak', 'Irische Eiche', 'Chêne irlandais', 'Iers eiken', 'Rovere irlandese', 'Ирландский дуб', 'بلوط أيرلندي', 'Roble irlandés', 'Carvalho irlandês'],
    ['İrlanda Meşe', 'Irish Oak', 'Irische Eiche', 'Chêne irlandais', 'Iers eiken', 'Rovere irlandese', 'Ирландский дуб', 'بلوط أيرلندي', 'Roble irlandés', 'Carvalho irlandês'],
    ['Irish Oak', 'Irish Oak', 'Irische Eiche', 'Chêne irlandais', 'Iers eiken', 'Rovere irlandese', 'Ирландский дуб', 'بلوط أيرلندي', 'Roble irlandés', 'Carvalho irlandês'],
    ['Sheffield Oak Light', 'Sheffield Oak Light', 'Sheffield Eiche hell', 'Chêne Sheffield clair', 'Sheffield eiken licht', 'Rovere Sheffield chiaro', 'Дуб Шеффилд светлый', 'بلوط شيفيلد فاتح', 'Roble Sheffield claro', 'Carvalho Sheffield claro'],
    ['Black Ulti-Mat', 'Black Ultra-Matte', 'Schwarz ultramatt', 'Noir ultra-mat', 'Zwart ultramat', 'Nero ultra opaco', 'Чёрный ультраматовый', 'أسود فائق المطفي', 'Negro ultramate', 'Preto ultramate'],
    ['Koyu Kiraz', 'Dark Cherry', 'Dunkle Kirsche', 'Cerisier foncé', 'Donkere kers', 'Ciliegio scuro', 'Тёмная вишня', 'كرز داكن', 'Cerezo oscuro', 'Cerejeira escura'],
    ['Kristal Beyaz Dişbudak', 'Crystal White Ash', 'Kristallweiße Esche', 'Frêne blanc cristal', 'Kristalwit essen', 'Frassino bianco cristallo', 'Ясень кристально-белый', 'دردار أبيض كريستالي', 'Fresno blanco cristal', 'Freixo branco cristal'],
    ['Yanmış Ahşap', 'Charred Wood', 'verkohltes Holz', 'bois brûlé', 'verkoold hout', 'legno bruciato', 'обожжённое дерево', 'خشب محروق', 'madera quemada', 'madeira queimada'],
    ['Zencefil Meşe', 'Ginger Oak', 'Ingwer-Eiche', 'Chêne gingembre', 'Gember eiken', 'Rovere zenzero', 'Имбирный дуб', 'بلوط الزنجبيل', 'Roble jengibre', 'Carvalho gengibre'],
    ['Sesam Meşe', 'Sesame Oak', 'Sesam-Eiche', 'Chêne sésame', 'Sesam eiken', 'Rovere sesamo', 'Кунжутный дуб', 'بلوط السمسم', 'Roble sésamo', 'Carvalho sésamo'],
    ['Loire Meşe', 'Loire Oak', 'Loire-Eiche', 'Chêne Loire', 'Loire eiken', 'Rovere Loira', 'Дуб Луара', 'بلوط لوار', 'Roble Loira', 'Carvalho Loire'],
    ['Truffle Meşe', 'Truffle Oak', 'Trüffel-Eiche', 'Chêne truffe', 'Truffel eiken', 'Rovere tartufo', 'Трюфельный дуб', 'بلوط الكمأة', 'Roble trufa', 'Carvalho trufa'],
    ['Gri Amanita Meşe', 'Gray Amanita Oak', 'Graue Amanita-Eiche', 'Chêne amanite gris', 'Grijs amanita eiken', 'Rovere amanita grigio', 'Серый дуб Аманита', 'بلوط أمانيتا رمادي', 'Roble amanita gris', 'Carvalho amanita cinza'],
    ['Süper Mat', 'Super Matte', 'Supermatt', 'Super mat', 'Supermat', 'Super opaco', 'Суперматовый', 'فائق المطفي', 'Supermate', 'Super mate'],
    ['Süper', 'Super', 'Super', 'Super', 'Super', 'Super', 'Супер', 'فائق', 'Súper', 'Super'],
    ['Taç Platin', 'Crown Platinum', 'Kronen-Platin', 'Platine couronne', 'Kroon platina', 'Platino corona', 'Платина «Корона»', 'بلاتين التاج', 'Platino corona', 'Platina coroa'],
    ['Earl Platin', 'Earl Platinum', 'Earl Platin', 'Platine Earl', 'Earl platina', 'Platino Earl', 'Платина Earl', 'بلاتين إيرل', 'Platino Earl', 'Platina Earl'],
    ['Aydansı', 'Moondance', 'Mondtanz', 'Danse de lune', 'Maandans', 'Danza lunare', 'Лунный танец', 'رقصة القمر', 'Danza lunar', 'Dança lunar'],
    ['Altın Flaman', 'Flemish Gold', 'Flämisches Gold', 'Or flamand', 'Vlaams goud', 'Oro fiammingo', 'Фламандское золото', 'ذهب فلمنكي', 'Oro flamenco', 'Ouro flamengo'],
    ['Seylan', 'Ceylon', 'Ceylon', 'Ceylan', 'Ceylon', 'Ceylon', 'Цейлон', 'سيلان', 'Ceilán', 'Ceilão'],
    ['Kül', 'Ash', 'Asche', 'Cendre', 'As', 'Cenere', 'Пепел', 'رماد', 'Ceniza', 'Cinza'],
    ['Gümüş', 'Silver', 'Silber', 'Argent', 'Zilver', 'Argento', 'Серебро', 'فضي', 'Plata', 'Prata'],
    ['Satine', 'Satin', 'Satiniert', 'Satiné', 'Satijn', 'Satinato', 'Сатин', 'ساتان', 'Satinado', 'Acetinado'],
    ['Sesam', 'Sesame', 'Sesam', 'Sésame', 'Sesam', 'Sesamo', 'Кунжут', 'سمسم', 'Sésamo', 'Sésamo']
  ]
  /* Türkçe teklifte de Almanca / İngilizce makale ve renk adları Türkçe görünür (kullanıcı: "tamamen o dilde").
     Anahtar → Türkçe karşılık; yalnız teklif dili TR iken. */
  var I18N_TRMAP = {
    'Altbau-Blendrahmen': 'Pervazlı Kasa',
    Altbaublendrahmen: 'Pervazlı Kasa',
    Blendrahmen: 'Kasa',
    Haustürflügel: 'Giriş Kapısı Kanadı',
    Haustür: 'Giriş Kapısı',
    Flügelüberdeckend: 'kanadı örten',
    Flügel: 'Kanat',
    'Statik-Blindpfosten': 'Statik Kör Ortakayıt',
    Blindpfosten: 'Kör Ortakayıt',
    'Blindpf.': 'Kör Ortakayıt',
    Pfosten: 'Ortakayıt',
    Stulpprofil: 'Çift Kanat Ara Profili',
    Stulpleiste: 'Ara Kapama Çıtası',
    Stulp: 'Ara Profil',
    Mittelschluss: 'Orta Kenet',
    Zargenleiste: 'Kasa Kapama Çıtası',
    Zarge: 'Kasa',
    Abdeckprofil: 'Kapama Profili',
    Anschlagleiste: 'Dayama Çıtası',
    Sprosse: 'Ara Kayıt',
    Deckleiste: 'Kapama Çıtası',
    Sohlbank: 'Denizlik',
    'Fensterbank Denizlik Profili': 'Denizlik Profili',
    Fensterbank: 'Denizlik',
    'Dehnstoß Genleşme Profili': 'Genleşme Profili',
    'Dehnstoß Genleşme': 'Genleşme',
    Dehnstoßlisene: 'Genleşme Kapama Çıtası',
    Dehnstoß: 'Genleşme',
    Glasleiste: 'Çıta',
    Flächenbündig: 'Hemyüz',
    Fläbü: 'Hemyüz',
    fläbü: 'Hemyüz',
    Falzluft: 'Kanat Boşluğu',
    Thermoprofil: 'Termal Profil',
    'Alu-Vorsatzschale': 'Alüminyum Kaplama',
    Vorsatzschale: 'Kaplama',
    Systempass: 'Sistem Belgesi',
    Dornmaß: 'Dorn Ölçüsü',
    'Euro-Nut': 'Euro Kanal',
    'm.D.': 'contalı',
    Bodenschwelle: 'Zemin Eşiği',
    Hebeschiebe: 'Kaldır-Sür',
    Altbau: 'Pervazlı',
    'Made in Germany': 'Alman Üretimi',
    'Passive House Certified': 'Pasif Ev Sertifikalı',
    'Passive House': 'Pasif Ev',
    'Ultra-Slim': 'Ultra-İnce',
    Class: 'Sınıf',
    'Warm Edge (Sıcak Kenar)': 'Sıcak Kenar',
    'Warm Edge': 'Sıcak Kenar',
    'Golden Oak': 'Altın Meşe',
    Hazelnut: 'Fındık',
    Nussbaum: 'Ceviz',
    Smooth: 'Düz',
    'Irish Oak': 'İrlanda Meşesi',
    'Sheffield Oak Light': 'Sheffield Meşe Açık',
    'Black Ulti-Mat': 'Siyah Ultra Mat',
    Grid: 'Izgara',
    Standard: 'Standart'
  }
  I18N_TERMS = I18N_FIX.concat(I18N_TERMS)
  I18N_TERMS.forEach(function (t) {
    var x = t.length < 10 && I18N_ESPT[t[0]]
    if (x) {
      t[8] = x[0]
      t[9] = x[1]
    }
  })
  var I18N_RX = {} // dil → { rx, map }
  function i18nPrep(lang) {
    if (I18N_RX[lang]) return I18N_RX[lang]
    var map = {}
    if (lang === 'TR') {
      Object.keys(I18N_TRMAP).forEach(function (k) {
        map[k] = I18N_TRMAP[k]
        var up = k.toLocaleUpperCase('tr-TR')
        if (!(up in map)) map[up] = I18N_TRMAP[k].toLocaleUpperCase('tr-TR')
        up = k.toUpperCase()
        if (!(up in map)) map[up] = I18N_TRMAP[k].toLocaleUpperCase('tr-TR')
      })
    } else {
      var col = I18N_COLS[lang]
      if (!col) return null
      var loc = lang.toLowerCase()
      I18N_TERMS.forEach(function (t) {
        var v = t[col]
        if (!v) return
        if (!(t[0] in map)) map[t[0]] = v
        var up = t[0].toLocaleUpperCase('tr-TR')
        if (!(up in map)) map[up] = v.toLocaleUpperCase(loc)
        up = t[0].toUpperCase() // Almanca / İngilizce anahtar: HEBESCHIEBE (Türkçe büyütmede İ olurdu)
        if (!(up in map)) map[up] = v.toLocaleUpperCase(loc)
      })
    }
    var keys = Object.keys(map).sort(function (a, b) {
      return b.length - a.length
    })
    var esc = function (s) {
      return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }
    var rx
    try {
      rx = new RegExp('(^|[^\\p{L}])(' + keys.map(esc).join('|') + ')(?=[^\\p{L}]|$)', 'gu')
    } catch (e) {
      return null
    }
    var pcs = { TR: 'ad', EN: 'pcs', DE: 'Stk.', FR: 'pcs', NL: 'st.', IT: 'pz', RU: 'шт.', AR: 'قطعة', ES: 'uds.', PT: 'un.' }[lang]
    // karolaj "1D × 1Y" (dikey × yatay) → dilde
    var vh = { EN: ['vert.', 'horiz.'], DE: ['senkr.', 'waagr.'], FR: ['vert.', 'horiz.'], NL: ['vert.', 'hor.'], IT: ['vert.', 'orizz.'], RU: ['верт.', 'гориз.'], AR: ['عمودي', 'أفقي'], ES: ['vert.', 'horiz.'], PT: ['vert.', 'horiz.'] }[lang]
    I18N_RX[lang] = { rx: rx, map: map, pcs: pcs, vh: vh, lang: lang }
    return I18N_RX[lang]
  }
  function i18nText(s, P) {
    if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s)) return s
    // ürün kodları (AL.86.KASA, AL.86.KANAT.T) çevrilmez
    var keep = []
    var o = s.replace(/\b[A-ZÇĞİÖŞÜ]{2,4}\.\d{2,3}(?:\.[A-ZÇĞİÖŞÜ0-9]+)+/g, function (m) {
      keep.push(m)
      return '\u0001' + (keep.length - 1) + '\u0002'
    })
    o = o.replace(P.rx, function (m, pre, w) {
      return pre + P.map[w]
    })
    o = o.replace(/(\d) ad(?=[^\p{L}]|$)/gu, '$1 ' + P.pcs)
    o = o.replace(/,(\s*(?:[(\/—·]|$))/g, '$1')
    if (P.lang !== 'TR') {
      o = o.replace(/(\d)[’'](?:li|lı|lu|lü)(?=[^\p{L}]|$)/gu, '$1×') // "3’lü conta" → "3× gasket"
      o = o.replace(/(\d) ?(cm|mm)[’']l[iı]k(?=[^\p{L}]|$)/gu, '$1 $2') // "17 cm'lik" → "17 cm"
      if (P.vh)
        o = o.replace(/(\d+)D × (\d+)Y\b/g, function (m, a, b) {
          return a + ' ' + P.vh[0] + ' × ' + b + ' ' + P.vh[1]
        })
    }
    // "Altın Meşe (Golden Oak)" → çeviri sonrası "Golden Oak (Golden Oak)" olmasın
    o = o.replace(/([^()·|—]+?) \(\s*\1\s*\)/gi, '$1')
    // "[Flush / Flächenbündig]" → "[Flush / Flush]" olmasın
    o = o.replace(/([\[(])\s*([^\[\]()\/]+?)\s*\/\s*\2\s*([\])])/g, '$1$2$3')
    if (keep.length)
      o = o.replace(/\u0001(\d+)\u0002/g, function (m, i) {
        return keep[+i]
      })
    return o
  }
  function quoteLang() {
    try {
      var pr = APP && APP.getProject()
      return String((pr && pr.commercial && pr.commercial.language) || 'TR').toUpperCase()
    } catch (e) {
      return 'TR'
    }
  }
  // Firma unvanı, adres, banka ve müşterinin kendi firma adı çevrilmez (resmî adlar)
  var I18N_SKIP = /^\s*ÖZKANOĞLU\s*$|Mah\.|Sok\.|Şubesi|BANKASI|Bankası|IBAN|A\.Ş\.|LTD|ŞTİ/
  var i18nBusy = false
  var I18N_ORIG = typeof WeakMap === 'function' ? new WeakMap() : { get: function () {}, set: function () {}, delete: function () {} }
  /* ===== Kat sınıflandırma (Furkan / kullanıcı: "Giriş, 2. kat, çatı… teklifte de kat kat incelensin; her dilde")
     Poz alanı `floor`: kod (B bodrum, Z giriş/zemin, A asma, 1..n, C çatı, T teras) ya da serbest yazı.
     Yalnız gruplama / başlık; fiyat ve hesap değişmez. */
  var FLOOR_L = {
    // dil: [Bodrum, Giriş(Zemin), Asma, Çatı, Teras, Kat özeti, Kat, Poz, Adet, Katsız]
    TR: ['Bodrum Kat', 'Giriş Kat (Zemin)', 'Asma Kat', 'Çatı Katı', 'Teras', 'Kat özeti', 'Kat', 'Poz', 'Adet', 'Kat belirtilmemiş'],
    EN: ['Basement', 'Ground Floor', 'Mezzanine', 'Attic', 'Terrace', 'Summary by floor', 'Floor', 'Pos.', 'Qty', 'Unassigned'],
    DE: ['Untergeschoss', 'Erdgeschoss', 'Zwischengeschoss', 'Dachgeschoss', 'Terrasse', 'Übersicht nach Geschoss', 'Geschoss', 'Pos.', 'Stück', 'Ohne Geschoss'],
    FR: ['Sous-sol', 'Rez-de-chaussée', 'Mezzanine', 'Combles', 'Terrasse', 'Récapitulatif par étage', 'Étage', 'Pos.', 'Qté', 'Sans étage'],
    NL: ['Kelder', 'Begane grond', 'Tussenverdieping', 'Zolder', 'Terras', 'Overzicht per verdieping', 'Verdieping', 'Pos.', 'Aantal', 'Zonder verdieping'],
    IT: ['Seminterrato', 'Piano terra', 'Soppalco', 'Sottotetto', 'Terrazza', 'Riepilogo per piano', 'Piano', 'Pos.', 'Q.tà', 'Senza piano'],
    RU: ['Подвал', 'Первый этаж', 'Антресоль', 'Мансарда', 'Терраса', 'Сводка по этажам', 'Этаж', 'Поз.', 'Кол-во', 'Без этажа'],
    AR: ['القبو', 'الطابق الأرضي', 'الميزانين', 'العلية', 'التراس', 'ملخص حسب الطابق', 'الطابق', 'بند', 'الكمية', 'بدون طابق'],
    ES: ['Sótano', 'Planta baja', 'Entreplanta', 'Ático', 'Terraza', 'Resumen por planta', 'Planta', 'Pos.', 'Cant.', 'Sin planta'],
    PT: ['Cave', 'Rés-do-chão', 'Mezanino', 'Sótão', 'Terraço', 'Resumo por piso', 'Piso', 'Pos.', 'Qtd.', 'Sem piso'],
  }
  var FLOOR_CODES = ['B', 'Z', 'A', 'C', 'T']
  function floorN(n, lang) {
    switch (lang) {
      case 'EN':
        var s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'
        return n + s + ' Floor'
      case 'DE':
        return n + '. Obergeschoss'
      case 'FR':
        return n === 1 ? '1er étage' : n + 'e étage'
      case 'NL':
        return n + 'e verdieping'
      case 'IT':
        return n + '° piano'
      case 'RU':
        return n + 1 + '-й этаж' // Rusya'da zemin kat 1. kattır
      case 'AR':
        return 'الطابق ' + n
      case 'ES':
        return 'Planta ' + n
      case 'PT':
        return n + '.º andar'
      default:
        return n + '. Kat'
    }
  }
  // Serbest yazıyı mümkünse koda çevir ("2. kat" → 2, "çatı katı" → C)
  function floorParse(t) {
    var s = String(t || '').trim()
    if (!s) return ''
    var l = s.toLocaleLowerCase('tr')
    var m = l.match(/^(\d{1,2})\s*\.?\s*(kat|katı)?$/)
    if (m && +m[1] > 0) return String(+m[1])
    if (/^bodrum/.test(l)) return 'B'
    if (/^(zemin|giriş|giris)/.test(l)) return 'Z'
    if (/^asma/.test(l)) return 'A'
    if (/^çatı|^cati/.test(l)) return 'C'
    if (/^teras/.test(l)) return 'T'
    return s
  }
  function floorName(f, lang) {
    f = floorParse(f)
    if (!f) return ''
    var L = FLOOR_L[lang] || FLOOR_L.EN
    var i = FLOOR_CODES.indexOf(f)
    if (i >= 0) return L[i]
    if (/^\d{1,2}$/.test(f)) return floorN(+f, FLOOR_L[lang] ? lang : 'EN')
    if (lang === 'TR') return f
    var P = i18nPrep(lang)
    return P ? i18nText(f, P) : f
  }
  function floorRank(f) {
    f = floorParse(f)
    if (!f) return 1e4
    if (f === 'B') return -2
    if (f === 'Z') return 0
    if (f === 'A') return 0.5
    if (/^\d{1,2}$/.test(f)) return +f
    if (f === 'C') return 1000
    if (f === 'T') return 1001
    return 2000
  }
  function floorUI(n, w, Vt) {
    try {
      var cur = String((w && w.floor) || '')
      var opts = [['', '— Kat seçilmedi —'], ['B', 'Bodrum Kat'], ['Z', 'Giriş Kat (Zemin)'], ['A', 'Asma Kat']]
      for (var k = 1; k <= 12; k++) opts.push([String(k), k + '. Kat'])
      opts.push(['C', 'Çatı Katı'], ['T', 'Teras'])
      var known = opts.some(function (o) {
        return o[0] === cur
      })
      if (cur && !known) opts.push([cur, cur])
      opts.push(['~', '✎ Diğer (yaz)…'])
      return n.jsxs(
        'div',
        {
          className: 'ozk-floor-row',
          children: [
            n.jsx('label', { className: 'text-[11px] text-ink-400', children: '🏢 Kat' }),
            n.jsx('select', {
              value: cur,
              className: 'h-8 w-full rounded-lg border border-ink-700 bg-ink-900 px-2 text-xs text-white outline-none focus:border-brand-400',
              title: 'Pozun bulunduğu kat — teklifte kat kat gruplanır',
              onChange: function (e) {
                var v = e.target.value
                if (v === '~') {
                  var t = window.prompt('Kat adı (ör. 2. Kat, Çatı Katı, Blok A - Zemin):', known ? '' : cur)
                  if (t == null) return
                  v = floorParse(t)
                }
                Vt({ floor: v || void 0 })
              },
              children: opts.map(function (o) {
                return n.jsx('option', { value: o[0], children: o[1] }, o[0] || '-')
              }),
            }),
          ],
        },
        'ozk-floor',
      )
    } catch (e) {
      return null
    }
  }
  function floorBadge(n, P) {
    try {
      if (!P || !P.floor) return null
      return n.jsx('span', { className: 'ozk-floor-tag', children: floorName(P.floor, 'TR') }, 'ozk-fl')
    } catch (e) {
      return null
    }
  }
  /* N3/N4 (kullanıcı 06.12: "poz isimleri öyle saçma isimler olmasın POZ 1 POZ 2 diye devam etse yeterli … pozlara not da
     yazabilelim üretime verirken de müşteriye sunarken de"). Poz adı boşsa yalnız POZ n (rozet) görünür; otomatik
     "Çift Kanat HOK (SYNEGO 80) #1" adları yüklemede silinir (build.py, Ii). İki not: `note` (müşteriye — teklif, ünite
     çizimi, müşteri 3D) ve `prodNote` (yalnız üretim föyü / iş emri / satış paketi / isteğe bağlı ünite çizimi). Fiyata girmez. */
  function noteUI(n, w, Vt) {
    try {
      var ta = function (k, lab, ph, tip) {
        return n.jsxs(
          'label',
          {
            className: 'ozk-note-f',
            title: tip,
            children: [
              n.jsx('span', { className: 'text-[11px] text-ink-400', children: lab }),
              n.jsx('textarea', {
                rows: 2,
                value: (w && w[k]) || '',
                placeholder: ph,
                className: 'w-full rounded-lg border border-ink-700 bg-ink-950 p-2 text-xs text-white outline-none focus:border-brand-400',
                onChange: function (e) {
                  var o = {}
                  o[k] = k === 'prodNote' ? e.target.value || void 0 : e.target.value
                  Vt(o)
                },
              }),
            ],
          },
          'ozk-n-' + k,
        )
      }
      return n.jsxs(
        'div',
        {
          className: 'ozk-note-row',
          children: [
            ta('note', '📝 Müşteriye not', 'Teklifte ve ünite çiziminde görünür…', 'Müşteriye sunulan teklifte, ünite çiziminde ve müşteri 3D dosyasında bu pozun altında yazar'),
            ta('prodNote', '⚙ Üretim notu', 'Yalnız üretime: kesim, montaj, özel işçilik…', 'Teklifte GÖRÜNMEZ — üretim föyü / iş emri, satış paketi (kesim paketi) ve isteğe bağlı ünite çiziminde yazar'),
          ],
        },
        'ozk-notes',
      )
    } catch (e) {
      return null
    }
  }
  function cardTitle(n, P) {
    var out = []
    var fb = floorBadge(n, P)
    if (fb) out.push(fb)
    if (P && P.title) out.push(P.title)
    else if (P && P.note) out.push(n.jsx('span', { className: 'ozk-card-note', children: '📝 ' + P.note }, 'ozk-cn'))
    if (P && P.prodNote) out.push(n.jsx('span', { className: 'ozk-card-pn', title: 'Üretim notu: ' + P.prodNote, children: ' ⚙' }, 'ozk-cp'))
    return out.length ? out : null
  }
  function floorSort() {
    if (roBlock()) return
    var __ap = function (cur) {
      var ps = (cur.positions || []).map(function (p, i) {
        return { p: p, i: i }
      })
      ps.sort(function (a, b) {
        return floorRank(a.p.floor) - floorRank(b.p.floor) || (floorRank(a.p.floor) === 2000 ? String(a.p.floor).localeCompare(String(b.p.floor), 'tr') : 0) || a.i - b.i
      })
      return Object.assign({}, cur, {
        positions: ps.map(function (x) {
          return x.p
        }),
      })
    }
    var pr = (APP && APP.getProject()) || PJ.project
    if (!pr || !(pr.positions || []).some(function (p) { return p.floor })) {
      toast('Önce pozlara kat seçin (Çizim › Poz Kodu üstündeki 🏢 Kat)')
      return
    }
    editPJ(__ap)
    toast('Pozlar kata göre sıralandı (geri almak için Ctrl+Z)')
  }
  // Teklif: kat değişen her pozun önüne kat başlığı + başta kat özeti (yalnız en az bir pozda kat varsa)
  function floorDecorate(sh, lang) {
    try {
      var pr = APP && APP.getProject()
      var pos = (pr && pr.positions) || []
      var has = pos.some(function (p) {
        return p && p.floor
      })
      var blocks = Array.prototype.slice.call(sh.querySelectorAll('.space-y-4 > .print-avoid-break'))
      var box = blocks[0] && blocks[0].parentElement
      var old = sh.querySelectorAll('[data-ozk-floor]')
      if (!has || !box || blocks.length !== pos.length) {
        for (var i = 0; i < old.length; i++) old[i].remove()
        return
      }
      var L = FLOOR_L[lang] || FLOOR_L.EN
      var nm = function (f) {
        return f ? floorName(f, lang) : L[9]
      }
      var labels = pos.map(function (p, i) {
        var f = floorParse(p.floor)
        return i === 0 || f !== floorParse(pos[i - 1].floor) ? nm(f) : ''
      })
      // kat özeti (ilk görünme sırasıyla)
      var sum = [],
        idx = {}
      pos.forEach(function (p) {
        var f = floorParse(p.floor)
        var q = Math.max(1, parseInt(p.qty, 10) || 1)
        if (!(f in idx)) {
          idx[f] = sum.length
          sum.push({ f: f, n: 0, q: 0, m2: 0 })
        }
        var r = sum[idx[f]]
        r.n++
        r.q += q
        r.m2 += ((+p.width || 0) * (+p.height || 0) * q) / 1e6
      })
      var dec = lang === 'TR' || lang === 'DE' || lang === 'NL' || lang === 'IT' || lang === 'ES' || lang === 'PT' || lang === 'FR' || lang === 'RU' ? ',' : '.'
      var key = lang + '|' + labels.join('¦') + '|' + sum.map(function (r) { return r.f + ':' + r.n + ':' + r.q + ':' + r.m2.toFixed(2) }).join(';')
      var ok = box.getAttribute('data-ozk-fk') === key
      if (ok) {
        // başlıklar yerinde mi?
        for (var j = 0; j < blocks.length && ok; j++) {
          var pv = blocks[j].previousElementSibling
          var isH = pv && pv.hasAttribute('data-ozk-floor')
          if (!!labels[j] !== !!isH) ok = false
        }
        if (ok && !sh.querySelector('.ozk-floor-sum')) ok = false
      }
      if (ok) return
      for (var k = 0; k < old.length; k++) old[k].remove()
      blocks.forEach(function (b, j) {
        if (!labels[j]) return
        var h = document.createElement('div')
        h.setAttribute('data-ozk-floor', '1')
        h.className = 'ozk-floor-h'
        h.textContent = labels[j]
        box.insertBefore(h, b)
      })
      var t = document.createElement('div')
      t.id = 'ozk-floor-sum'
      t.setAttribute('data-ozk-floor', '1')
      t.className = 'ozk-floor-sum print-avoid-break'
      var row = function (c, tag) {
        return '<tr>' + c.map(function (x, i) { return '<' + tag + (i ? ' class="n"' : '') + '>' + esc(x) + '</' + tag + '>' }).join('') + '</tr>'
      }
      var tq = 0,
        tm = 0,
        tn = 0
      t.innerHTML =
        '<div class="ozk-floor-sum-h">' + esc(L[5]) + '</div><table>' +
        row([L[6], L[7], L[8], 'm²'], 'th') +
        sum
          .map(function (r) {
            tq += r.q
            tm += r.m2
            tn += r.n
            return row([nm(r.f), String(r.n), String(r.q), r.m2.toFixed(2).replace('.', dec)], 'td')
          })
          .join('') +
        '<tr class="t"><td>Σ</td><td class="n">' + tn + '</td><td class="n">' + tq + '</td><td class="n">' + tm.toFixed(2).replace('.', dec) + '</td></tr></table>'
      box.parentNode.insertBefore(t, box)
      box.setAttribute('data-ozk-fk', key)
    } catch (e) {}
  }
  var Q_NAME_PRICE = /\s*\(\s*[\d.,]+\s*(?:€|\$|₺|£|₽|EUR|USD|TRY|TL|GBP|CHF|RUB)\s*\)/g
  function i18nApply() {
    if (i18nBusy) return
    var lang = quoteLang()
    var sheets = document.querySelectorAll('.print-sheet')
    if (!sheets.length) return
    i18nBusy = true
    try {
      for (var i = 0; i < sheets.length; i++) {
        var sh = sheets[i]
        qSimplify(sh)
        floorDecorate(sh, lang)
        var want = lang.toLowerCase()
        if (sh.getAttribute('lang') !== want) sh.setAttribute('lang', want) // büyük harf başlıklar dile göre (PROFILE, İ değil)
        var P = i18nPrep(lang)
        var US = qdUS(),
          ENV = enVariant()
        var cust = ''
        try {
          var cu = APP.getProject().customer || {}
          cust = String(cu.company || '').trim()
        } catch (e) {}
        usMerge(sh, US, lang, ENV, P, cust)
        var w = document.createTreeWalker(sh, NodeFilter.SHOW_TEXT, null)
        var nd
        while ((nd = w.nextNode())) {
          // aslı saklanır: dil geri değişince (ör. TR) çevrilmiş yazı kalmasın
          if (nd.__us && nd.nodeValue === nd.__us.out[0]) continue // parçalı yazı birlikte çevrildi (usMerge); tekrar çevrilmez
          var rec = I18N_ORIG.get(nd)
          var s = rec && nd.nodeValue === rec.out ? rec.orig : nd.nodeValue
          if (!s || s.length < 2) continue
          if (nd.parentNode && nd.parentNode.closest && nd.parentNode.closest('[data-ozk-floor],[data-ozk-qc]')) continue // kat başlıkları / kapak zaten teklif dilinde
          // katalogda adının içinde fiyat yazan aksesuarlar ("… PİSTONLU (2.000 €)") müşteri teklifinde fiyatsız görünür
          var s0 = s.indexOf('(') >= 0 ? s.replace(Q_NAME_PRICE, '') : s
          var t
          if (!P || I18N_SKIP.test(s0)) t = s0
          else if (cust && s0.indexOf(cust) >= 0) {
            // müşteri firma adı aynen kalır, gerisi (ülke vb.) çevrilir
            t = s0
              .split(cust)
              .map(function (part) {
                return i18nText(part, P)
              })
              .join(cust)
          } else t = i18nText(s0, P)
          if (US) {
            if (nd.parentNode && nd.parentNode.closest && nd.parentNode.closest('svg')) {
              t = usSvg(usConv(t, lang))
              // "EŞİK ALTI YÜKSELTME (" "135" " mm)": sayı inç oldu, ayrı kalan " mm" düşer
              var pv = nd.previousSibling
              if (/^\s*mm\b/.test(t) && pv && pv.nodeType === 3 && /"\s*$/.test(pv.nodeValue)) t = t.replace(/^\s*mm/, '')
            } else t = usCell(nd, usConv(t, lang), lang)
          }
          if (lang === 'EN') t = enConv(t, ENV)
          if (t !== s) {
            I18N_ORIG.set(nd, { orig: s, out: t })
            if (nd.nodeValue !== t) nd.nodeValue = t
          } else if (rec) {
            I18N_ORIG.delete(nd)
            if (nd.nodeValue !== s) nd.nodeValue = s
          }
        }
      }
    } finally {
      i18nBusy = false
    }
  }
  /* Teklif sadeleştirme (kullanıcı: "yan taraftaki detaylar çok kalabalık, makul oranda sadeleşsin"):
     poz kartında müşteriyi ilgilendirmeyen ikincil satırlar (destek sacı, kol rengi, ağırlık/çevre; ölçü satırları kalır) ve
     cam sipariş listesi gizlenir. Fiyat / hesap değişmez; yan panelde "Teknik ayrıntı: Sade / Tam" ile geri açılır. */
  var QFULL = 'ozk.quote.full'
  function qFull() {
    try {
      return localStorage.getItem(QFULL) === '1'
    } catch (e) {
      return false
    }
  }
  function qSimplify(sh) {
    var rows = sh.querySelectorAll('tr')
    for (var k = 0; k < rows.length; k++) {
      var td = rows[k].firstElementChild
      if (!td || td.tagName !== 'TD') continue
      var c = td.className || ''
      var dims = /\d\s*×\s*\d/.test((td.nextElementSibling && td.nextElementSibling.textContent) || '') // ölçü satırı (net kasa) kalır
      if (!dims && (/\bitalic\b/.test(c) || /font-bold text-slate-700/.test(c))) rows[k].classList.add('ozk-q2')
    }
    var ths = sh.querySelectorAll('thead th:first-child')
    for (var j = 0; j < ths.length; j++) if ((ths[j].textContent || '').trim() === '#' && !ths[j].closest('.ozk-qd')) ths[j].closest('table').classList.add('ozk-q2')
  }
  // Poz görselleri: 'fit' = teklifi sığdır (çizim sütunu geniş, boşluk yok) · 'page' = her sayfaya bir poz (büyük görsel)
  var QLAY = 'ozk.quote.layout'
  function qLayout() {
    try {
      return localStorage.getItem(QLAY) === 'page' ? 'page' : 'fit'
    } catch (e) {
      return 'fit'
    }
  }
  function qRow(id, label, opts, onPick) {
    var t = document.createElement('div')
    t.id = id
    t.className = 'ozk-qdetail'
    t.innerHTML =
      '<span>' + label + '</span>' +
      opts
        .map(function (o) {
          return '<button type="button" data-v="' + o[0] + '">' + o[1] + '</button>'
        })
        .join('')
    t.addEventListener('click', function (e) {
      var b = e.target.closest('button')
      if (!b) return
      onPick(b.getAttribute('data-v'))
      qToggleUi()
    })
    return t
  }
  function curUnit() {
    var u = ((APP && APP.getSettings && APP.getSettings()) || {}).unitSystem
    return u === 'in' || u === 'cm' || u === 'ft' ? u : 'mm'
  }
  function setUnit(u) {
    if (u !== 'mm' && u !== 'cm' && u !== 'in' && u !== 'ft') return false
    if (!APP || !APP.setSettings) return false
    if (curUnit() !== u) APP.setSettings({ unitSystem: u })
    setTimeout(qToggleUi, 60)
    setTimeout(qToggleUi, 300)
    return true
  }
  function qToggleUi() {
    var root = document.documentElement
    var qm = qMode()
    if (root.getAttribute('data-ozk-qfull') !== qm) root.setAttribute('data-ozk-qfull', qm)
    var xsv = qXs() ? '1' : '0'
    if (root.getAttribute('data-ozk-qxs') !== xsv) root.setAttribute('data-ozk-qxs', xsv)
    root.setAttribute('data-ozk-qlay', qLayout())
    // inç modu / İngilizce yazım değişince teklif yazıları yeniden çevrilir
    var usig = curUnit() + enVariant()
    if (qToggleUi._u !== usig) {
      qToggleUi._u = usig
      i18nSchedule()
    }
    var kb = Array.prototype.slice.call(document.querySelectorAll('aside button')).filter(function (b) {
      return /Kompakt/.test(b.textContent || '')
    })[0]
    if (!kb) return
    var host = kb.parentElement
    var t = document.getElementById('ozk-qdetail')
    if (!t) {
      t = qRow('ozk-qdetail', 'Teknik ayrıntı', [['0', 'Sade'], ['1', 'Tam'], ['2', 'Detaylı']], function (v) {
        try {
          localStorage.setItem(QFULL, v)
        } catch (er) {}
      })
      host.parentNode.insertBefore(t, host.nextSibling)
    }
    // v13.191 Ölçü birimi (kullanıcı 16.12: "teklif verirken son aşamada dil değiştirir gibi ölçüleri de değiştirelim"):
    // programın kendi mm / cm / inç ayarı (Çizim'deki düğmelerle aynı); teklif, çizim ve ölçü kutuları birlikte değişir. Fiyat / kayıt mm, değişmez.
    var un = document.getElementById('ozk-qunit')
    if (!un) {
      un = qRow('ozk-qunit', 'Ölçü birimi', [['mm', 'mm'], ['cm', 'cm'], ['in', 'İnç (in)'], ['ft', 'Feet (ft)']], function (v) {
        setUnit(v)
      })
      un.title = 'Teklifteki bütün ölçüler bu birimle yazılır (İnç / Feet: ft², lb, U-factor; Feet: 5\'-3 1/2"). Fiyat değişmez.'
      t.parentNode.insertBefore(un, t)
    }
    var l = document.getElementById('ozk-qlay')
    if (!l) {
      l = qRow('ozk-qlay', 'Poz görseli', [['fit', 'Sığdır'], ['page', 'Her sayfaya 1 poz']], function (v) {
        try {
          localStorage.setItem(QLAY, v)
        } catch (er) {}
      })
      t.parentNode.insertBefore(l, t.nextSibling)
    }
    var xr = document.getElementById('ozk-qxs')
    if (!xr) {
      xr = qRow('ozk-qxs', 'Profil kesiti', [['0', 'Gizle'], ['1', 'Teklifte göster'], ['pd', '🔎 Cross section (A-A / B-B)']], function (v) {
        if (v === 'pd') return pdOpen()
        try {
          localStorage.setItem(QXS, v)
        } catch (er) {}
      })
      l.parentNode.insertBefore(xr, l.nextSibling)
    }
    var er = document.getElementById('ozk-envar')
    if (!er) {
      er = qRow('ozk-envar', 'İngilizce', [['US', '🇺🇸 ABD'], ['GB', '🇬🇧 İngiliz']], function (v) {
        if (roBlock()) return
        editPJ(function (pr) {
          return Object.assign({}, pr, { commercial: Object.assign({}, pr.commercial, { enVariant: v === 'GB' ? 'GB' : 'US' }) })
        })
      })
      xr.parentNode.insertBefore(er, xr.nextSibling)
    }
    var wr = document.getElementById('ozk-qwn')
    if (!wr) {
      wr = qRow('ozk-qwn', 'Garanti dışı notu', [['0', 'Koyma'], ['1', 'Teklife koy']], function (v) {
        if (roBlock()) return
        var on = v === '1'
        if (wnOn() === on) return
        editPJ(function (pr) {
          var c = Object.assign({}, pr.commercial)
          if (on) c.warrantyNote = true
          else delete c.warrantyNote
          return Object.assign({}, pr, { commercial: c })
        })
      })
      wr.title = 'Çizimde uyarı (sistem sınırı vb.) olan pozların altına "Garanti dışıdır" notu + sebebi. Varsayılan: konmaz.'
      xr.parentNode.insertBefore(wr, xr.nextSibling)
    }
    er.style.display = 'none' // v13.102: seçim artık dil düğmelerinde (EN-US / EN-GB)
    // uygulamanın kendi seçili / seçili değil düğme stili (gece/gündüz temasıyla birlikte doğru renk)
    var ON = 'rounded-lg border px-3 py-1 text-[11px] font-semibold border-brand-400 bg-brand-600 text-white on'
    var OFF = 'rounded-lg border px-3 py-1 text-[11px] font-semibold border-ink-800 bg-ink-950 text-ink-400'
    function mark(el, on) {
      if (!el) return
      var c = on ? ON : OFF
      if (el.className !== c) el.className = c
    }
    mark(t.querySelector('[data-v="0"]'), qm === '0')
    mark(t.querySelector('[data-v="1"]'), qm === '1')
    mark(t.querySelector('[data-v="2"]'), qm === '2')
    mark(xr.querySelector('[data-v="0"]'), xsv === '0')
    mark(xr.querySelector('[data-v="1"]'), xsv === '1')
    mark(xr.querySelector('[data-v="pd"]'), false)
    var ev = enVariant()
    mark(er.querySelector('[data-v="US"]'), ev === 'US')
    mark(er.querySelector('[data-v="GB"]'), ev === 'GB')
    var wno = wnOn()
    mark(wr.querySelector('[data-v="0"]'), !wno)
    mark(wr.querySelector('[data-v="1"]'), wno)
    var us = curUnit()
    mark(un.querySelector('[data-v="mm"]'), us === 'mm')
    mark(un.querySelector('[data-v="cm"]'), us === 'cm')
    mark(un.querySelector('[data-v="in"]'), us === 'in')
    mark(un.querySelector('[data-v="ft"]'), us === 'ft')
    var lay = qLayout()
    mark(l.querySelector('[data-v="fit"]'), lay === 'fit')
    mark(l.querySelector('[data-v="page"]'), lay === 'page')
  }
  // "Her sayfaya 1 poz": poz kartı sayfaya sığmazsa bütünüyle sonraki sayfaya atlıyordu (ilk sayfada yalnız başlık kalıyordu).
  // Baskıdan önce kart sayfadan uzunsa yalnız çizimleri küçültülür; yazı / fiyat / tablo aynı kalır. Baskıdan sonra geri alınır.
  var PH = 1062 // A4 dikey, 8 mm kenar boşluğu → yazdırılabilir yükseklik (CSS px)
  // "Her sayfaya 1 poz" kapak sayfası (kullanıcı 04.12: "ilk sayfa boş geçmesin, şirket ve ürün hakkında bilgilendirme koy"):
  // başlık + müşteri satırının altına firma tarihçesi + kullanılan profil sistemleri / camlar. Her poz kendi sayfasında başlar.
  // Metin (kullanıcı 04.12): 1985 kuruluş · 1996'dan beri kapı-pencere · inşaat + müteahhitlik + kapı-pencere · 10+ yıl ihracat ·
  // 26 ülke · tüm dünya (v13.88: "Avrupa & Amerika" yerine; montaj ifadesi yok — ihracatta montaj yapılmıyor). Değer kutuları ve "çalışma sürecimiz" kaldırıldı. Yalnız görünüm: fiyat / ölçü / kayıt değişmez.
  // [başlık, öncü cümle, paragraf, [[sayı, etiket]×4], [faaliyet×3], pazar başlığı, pazarlar]
  var QC_TXT = {
    TR: ['Özkanoğlu Hakkında', '1985’ten bu yana, yapının her aşamasında.',
      '1985 yılında kurulan Özkanoğlu, inşaat ve müteahhitlikteki köklü tecrübesini 1996’dan beri kapı ve pencere sistemlerine taşıyor. Projeyi kendisi de yapan bir firma olarak doğramayı şantiyenin gözüyle üretiyoruz: doğru ölçü, sağlam işçilik, zamanında teslim. On yılı aşkın süredir dünyanın dört bir yanında 26 ülkeye ihracat yapıyoruz.',
      [['1985', 'Kuruluş'], ['1996', 'Kapı & pencere üretimi'], ['10+', 'Yıllık ihracat'], ['26', 'Ülkeye ihracat']],
      ['İnşaat', 'Müteahhitlik', 'Kapı & Pencere'], 'İhracat pazarları', 'Tüm dünya'],
    EN: ['About Özkanoğlu', 'Since 1985, at every stage of the building.',
      'Founded in 1985, Özkanoğlu has carried its deep-rooted experience in construction and contracting into door and window systems since 1996. As a company that builds projects itself, we manufacture joinery with a site perspective: accurate dimensions, solid workmanship, on-time delivery. For more than ten years we have been exporting to 26 countries all over the world.',
      [['1985', 'Founded'], ['1996', 'Doors & windows'], ['10+', 'Years of export'], ['26', 'Export countries']],
      ['Construction', 'Contracting', 'Doors & Windows'], 'Export markets', 'Worldwide'],
    DE: ['Über Özkanoğlu', 'Seit 1985 – in jeder Phase des Bauens.',
      'Die 1985 gegründete Özkanoğlu überträgt ihre langjährige Erfahrung im Bau- und Generalunternehmergeschäft seit 1996 auf Tür- und Fenstersysteme. Weil wir selbst bauen, fertigen wir Fenster und Türen mit dem Blick der Baustelle: exakte Maße, solide Verarbeitung, pünktliche Lieferung. Seit über zehn Jahren exportieren wir in 26 Länder weltweit.',
      [['1985', 'Gründung'], ['1996', 'Türen & Fenster'], ['10+', 'Jahre Export'], ['26', 'Exportländer']],
      ['Bau', 'Generalunternehmung', 'Türen & Fenster'], 'Exportmärkte', 'Weltweit'],
    NL: ['Over Özkanoğlu', 'Sinds 1985, in elke fase van het bouwen.',
      'Özkanoğlu, opgericht in 1985, zet zijn jarenlange ervaring in bouw en aanneming sinds 1996 voort in deur- en raamsystemen. Omdat we zelf bouwen, produceren we kozijnen met de blik van de bouwplaats: exacte maten, degelijk vakmanschap, levering op tijd. Al meer dan tien jaar exporteren we naar 26 landen over de hele wereld.',
      [['1985', 'Opgericht'], ['1996', 'Deuren & ramen'], ['10+', 'Jaar export'], ['26', 'Exportlanden']],
      ['Bouw', 'Aanneming', 'Deuren & ramen'], 'Exportmarkten', 'Wereldwijd'],
    FR: ['À propos d’Özkanoğlu', 'Depuis 1985, à chaque étape de la construction.',
      'Fondée en 1985, Özkanoğlu applique depuis 1996 aux portes et fenêtres sa longue expérience du bâtiment et de l’entreprise générale. Parce que nous construisons nous-mêmes, nous fabriquons nos menuiseries avec le regard du chantier : cotes exactes, fabrication soignée, livraison dans les délais. Depuis plus de dix ans, nous exportons vers 26 pays à travers le monde.',
      [['1985', 'Fondation'], ['1996', 'Portes & fenêtres'], ['10+', 'Ans d’export'], ['26', 'Pays d’export']],
      ['Construction', 'Entreprise générale', 'Portes & fenêtres'], 'Marchés export', 'Monde entier'],
    IT: ['Chi è Özkanoğlu', 'Dal 1985, in ogni fase della costruzione.',
      'Fondata nel 1985, Özkanoğlu porta dal 1996 la sua lunga esperienza nell’edilizia e negli appalti nei sistemi di porte e finestre. Costruendo in prima persona, produciamo i serramenti con l’occhio del cantiere: misure esatte, lavorazione solida, consegna puntuale. Da oltre dieci anni esportiamo in 26 paesi in tutto il mondo.',
      [['1985', 'Fondazione'], ['1996', 'Porte & finestre'], ['10+', 'Anni di export'], ['26', 'Paesi di export']],
      ['Edilizia', 'Appalti', 'Porte & finestre'], 'Mercati export', 'Tutto il mondo'],
    RU: ['О компании Özkanoğlu', 'С 1985 года — на каждом этапе строительства.',
      'Компания Özkanoğlu, основанная в 1985 году, с 1996 года переносит многолетний опыт в строительстве и генподряде на производство дверей и окон. Мы сами строим, поэтому изготавливаем окна и двери глазами стройплощадки: точные размеры, надёжное качество изготовления, поставка в срок. Уже более десяти лет мы экспортируем продукцию в 26 стран по всему миру.',
      [['1985', 'Основание'], ['1996', 'Двери и окна'], ['10+', 'Лет экспорта'], ['26', 'Стран экспорта']],
      ['Строительство', 'Генподряд', 'Двери и окна'], 'Рынки экспорта', 'Весь мир'],
    AR: ['نبذة عن Özkanoğlu', 'منذ عام 1985، في كل مرحلة من مراحل البناء.',
      'تأسست Özkanoğlu عام 1985، ومنذ عام 1996 تنقل خبرتها العريقة في البناء والمقاولات إلى أنظمة الأبواب والنوافذ. ولأننا نبني بأنفسنا، نصنع النوافذ والأبواب بعين موقع العمل: مقاسات دقيقة، وصناعة متقنة، وتسليم في الموعد. ومنذ أكثر من عشر سنوات نصدّر إلى 26 دولة حول العالم.',
      [['1985', 'التأسيس'], ['1996', 'أبواب ونوافذ'], ['10+', 'سنوات من التصدير'], ['26', 'دولة نصدّر إليها']],
      ['البناء', 'المقاولات', 'الأبواب والنوافذ'], 'أسواق التصدير', 'جميع أنحاء العالم'],
    ES: ['Sobre Özkanoğlu', 'Desde 1985, en cada etapa de la obra.',
      'Fundada en 1985, Özkanoğlu traslada desde 1996 su larga experiencia en construcción y contratación a los sistemas de puertas y ventanas. Como empresa que construye, fabricamos la carpintería con la mirada de la obra: medidas exactas, fabricación sólida y entrega puntual. Desde hace más de diez años exportamos a 26 países de todo el mundo.',
      [['1985', 'Fundación'], ['1996', 'Puertas y ventanas'], ['10+', 'Años exportando'], ['26', 'Países de exportación']],
      ['Construcción', 'Contratación', 'Puertas y ventanas'], 'Mercados de exportación', 'Todo el mundo'],
    PT: ['Sobre a Özkanoğlu', 'Desde 1985, em cada fase da obra.',
      'Fundada em 1985, a Özkanoğlu leva desde 1996 a sua longa experiência em construção e empreitadas para os sistemas de portas e janelas. Como empresa que constrói, fabricamos caixilharia com o olhar da obra: medidas exatas, fabrico sólido e entrega dentro do prazo. Há mais de dez anos exportamos para 26 países em todo o mundo.',
      [['1985', 'Fundação'], ['1996', 'Portas e janelas'], ['10+', 'Anos de exportação'], ['26', 'Países de exportação']],
      ['Construção', 'Empreitadas', 'Portas e janelas'], 'Mercados de exportação', 'Todo o mundo'],
  }
  // küçük çizgi simgeler (inşaat · müteahhitlik · kapı-pencere · dünya)
  var QC_ICO = [
    '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M3 21h18"/>',
    '<path d="M9 3h6v3H9z"/><path d="M7 4.5H5V21h14V4.5h-2"/><path d="M8.5 13l2.5 2.5 4.5-5"/>',
    '<rect x="4.5" y="3" width="15" height="18" rx="1"/><path d="M12 3v18M4.5 12h15M9.5 8l-2.5 2.5"/>',
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3.6 3.2 14.4 0 18M12 3c-3.2 3.6-3.2 14.4 0 18"/>',
  ]
  function qcIco(i) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + QC_ICO[i] + '</svg>'
  }
  function qcAboutHTML(lang) {
    var T = QC_TXT[lang] || QC_TXT.EN
    return (
      '<div class="ozk-qc-about"' + (lang === 'AR' ? ' dir="rtl"' : '') + '>' +
      '<h4 class="ozk-spec-title">' + esc(T[0]) + '</h4>' +
      '<p class="ozk-qc-lead">' + esc(T[1]) + '</p>' +
      '<div class="ozk-qc-stats">' +
      T[3].map(function (v) {
        return '<div><b>' + esc(v[0]) + '</b><span>' + esc(v[1]) + '</span></div>'
      }).join('') +
      '</div>' +
      '<p class="ozk-qc-text">' + esc(T[2]) + '</p>' +
      '<div class="ozk-qc-acts">' +
      T[4].map(function (a, i) {
        return '<span>' + qcIco(i) + esc(a) + '</span>'
      }).join('') +
      '<span class="ozk-qc-mk">' + qcIco(3) + '<i>' + esc(T[5]) + '</i>' + esc(T[6]) + '</span>' +
      '</div></div>'
    )
  }
  function placeQCover() {
    var sh = document.querySelector('.print-sheet:not(.print-only)')
    var ex = document.getElementById('ozk-qcover')
    var list = sh && Array.prototype.slice.call(sh.children).filter(function (d) {
      return d.classList.contains('space-y-4')
    })[0]
    if (qLayout() !== 'page' || !sh || !list) {
      if (ex) ex.remove()
      return
    }
    if (!ex) {
      ex = document.createElement('div')
      ex.id = 'ozk-qcover'
      ex.className = 'ozk-qcover'
      ex.setAttribute('data-ozk-qc', '1') // çeviri katmanı dokunmaz: metin zaten teklif dilinde, ürün bölümü asıldan kopyalanır
    }
    var lang = quoteLang()
    if (ex.__lang !== lang) {
      ex.__lang = lang
      ex.__spec = null
      ex.innerHTML = qcAboutHTML(lang) + '<div class="ozk-qc-spec"></div>'
    }
    // ürün bilgisi: teklifin kendi "Kullanılan Profil Sistemleri & Ürün Detayları" bölümü (çevrilmiş hâli) kapağa kopyalanır; asıl bölüm bu görünümde gizlenir
    var src = Array.prototype.slice.call(sh.children).filter(function (d) {
      return d.classList.contains('ozk-spec')
    })[0]
    var html = src ? src.outerHTML : ''
    if (ex.__spec !== html) {
      ex.__spec = html
      ex.querySelector('.ozk-qc-spec').innerHTML = html
    }
    // sıra: başlık · müşteri · (kat özeti) · kapak · pozlar
    if (ex.parentNode !== sh || ex.nextElementSibling !== list) sh.insertBefore(ex, list)
  }
  function qFitPages() {
    qFitUndo()
    if (qLayout() !== 'page') return
    var sh = document.querySelector('.print-sheet')
    if (!sh) return
    var top0 = sh.getBoundingClientRect().top
    var cv = document.getElementById('ozk-qcover')
    var cover = !!cv
    // kapak tek sayfaya sığmazsa (kat özeti, çok seri) baskıda önce faaliyet / pazar satırı, gerekirse paragraf gizlenir (sayılar kalır)
    if (cv) {
      var over0 = function () {
        return cv.getBoundingClientRect().bottom - top0 > PH - 110
      }
      if (over0()) cv.classList.add('ozk-qc-t1')
      if (over0()) cv.classList.add('ozk-qc-t2')
    }
    var cards = sh.querySelectorAll('.print-avoid-break.border-indigo-200')
    for (var i = 0; i < cards.length; i++) {
      var r = cards[i].getBoundingClientRect()
      // kapak varsa her poz yeni sayfanın başında; yoksa ilk poz başlığın altında (baskıda kart ~90 px aşağıda ve ~20 px uzun çıkar → pay)
      var avail = i === 0 && !cover ? PH - (r.top - top0) - 140 : PH - 70
      var pv = cards[i].previousElementSibling
      if (cover && pv && pv.classList.contains('ozk-floor-h')) avail -= pv.getBoundingClientRect().height + 16 // kat başlığı pozla aynı sayfada
      var over = r.height - avail
      if (over <= 0) continue
      var svgs = cards[i].querySelectorAll('svg.ozk-paper')
      for (var j = 0; j < svgs.length; j++) {
        var h = svgs[j].getBoundingClientRect().height
        if (!h) continue
        svgs[j].setAttribute('data-ozk-fit', '1')
        svgs[j].style.setProperty('max-height', Math.max(200, Math.floor(h - over)) + 'px', 'important')
      }
    }
  }
  function qFitUndo() {
    var cv = document.getElementById('ozk-qcover')
    if (cv) cv.classList.remove('ozk-qc-t1', 'ozk-qc-t2')
    var a = document.querySelectorAll('svg[data-ozk-fit]')
    for (var i = 0; i < a.length; i++) {
      a[i].style.removeProperty('max-height')
      a[i].removeAttribute('data-ozk-fit')
    }
  }
  window.addEventListener('beforeprint', function () {
    try {
      placeQCover()
    } catch (e) {}
    try {
      qFitPages()
    } catch (e) {}
  })
  window.addEventListener('afterprint', function () {
    try {
      qFitUndo()
    } catch (e) {}
  })
  setInterval(function () {
    qToggleUi()
    try {
      placeAntetEnd()
    } catch (e) {}
    try {
      placeQCover()
    } catch (e) {}
  }, 800)
  var i18nQ = 0
  function i18nSchedule() {
    if (i18nQ) return
    i18nQ = requestAnimationFrame(function () {
      i18nQ = 0
      i18nApply()
    })
  }
  function i18nStart() {
    if (!window.MutationObserver) return
    new MutationObserver(function (ms) {
      if (i18nBusy) return
      for (var i = 0; i < ms.length; i++) {
        var t = ms[i].target
        var el = t.nodeType === 1 ? t : t.parentElement
        if (el && (el.closest('.print-sheet') || el.querySelector('.print-sheet'))) return i18nSchedule()
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true })
    window.addEventListener('beforeprint', i18nApply)
    i18nSchedule()
  }
  if (document.body) i18nStart()
  else document.addEventListener('DOMContentLoaded', i18nStart)
  setInterval(mobileTick, 600)
  window.addEventListener('resize', mobileTick)
  /* Projeler ekranı sade (kullanıcı: "projeler ekranında bunları görmeyim, çok çirkin duruyor"): üst sekme çubuğu ve sağ alttaki
     araç menüsü gizlenir, yerine "← Çizime dön". Yalnız görünüm; sekmeler DOM'da kalır (gizli düğme .click() ile çalışır). */
  function projTab() {
    var root = document.documentElement
    var nav = document.querySelector('#root header nav')
    var act = nav && nav.querySelector('button.bg-ink-700')
    var on = !!(act && /^\s*Projeler/.test(act.textContent || ''))
    if (on) root.setAttribute('data-ozk-tab', 'projects')
    else if (root.getAttribute('data-ozk-tab') === 'projects') root.removeAttribute('data-ozk-tab')
    if (!nav) return
    var b = document.getElementById('ozk-back')
    if (!b || b.nextSibling !== nav) {
      if (b) b.remove()
      b = document.createElement('button')
      b.id = 'ozk-back'
      b.type = 'button'
      b.textContent = '← Çizime dön'
      b.onclick = function () {
        var n = document.querySelector('#root header nav')
        var t = n && [].find.call(n.querySelectorAll('button'), function (x) {
          return /^\s*Çizim/.test(x.textContent || '')
        })
        if (t) t.click()
        setTimeout(projTab, 50)
      }
      nav.parentElement.insertBefore(b, nav)
    }
  }
  /* v13.112 sol sütun: Hızlı Şablon Ekle paneli açılır/kapanır (kullanıcı 08.12: küçük PC'de pozlar + şablonlar sütunu karışık).
     Seçim localStorage ozk.tpl; seçim yoksa ekran yüksekliği 900 px altındaysa kapalı. Yalnız görünüm. */
  function tplAuto() {
    var v = null
    try { v = localStorage.getItem('ozk.tpl') } catch (e) {}
    if (v !== 'open' && v !== 'closed') v = window.innerHeight < 900 ? 'closed' : 'open'
    document.documentElement.setAttribute('data-ozk-tpl', v)
  }
  function tplToggle() {
    var v = document.documentElement.getAttribute('data-ozk-tpl') === 'closed' ? 'open' : 'closed'
    try { localStorage.setItem('ozk.tpl', v) } catch (e) {}
    document.documentElement.setAttribute('data-ozk-tpl', v)
  }
  tplAuto()
  window.addEventListener('resize', tplAuto)
  setInterval(projTab, 400)
  document.addEventListener('click', function () {
    setTimeout(projTab, 30)
  })
  // telefonda poz listesinde bir poza dokununca çizime geç
  document.addEventListener(
    'click',
    function (e) {
      if (!document.documentElement.hasAttribute('data-ozk-m')) return
      var card = e.target.closest && e.target.closest('aside div.group.cursor-pointer')
      if (!card || e.target.closest('button,input,select')) return
      setTimeout(function () {
        MPANE.studio = 1
        mobileTick()
        refit()
      }, 120)
    },
    true,
  )
  // Sayı kutularına girince içerik seçilsin: "0" silinmeden başa eklenmesin (iskonto, KDV, ölçü…)
  document.addEventListener('focusin', function (e) {
    var t = e.target
    if (t && t.tagName === 'INPUT' && (t.type === 'number' || /^\s*0([.,]0+)?\s*$/.test(t.value || '')) && t.select)
      setTimeout(function () {
        try {
          t.select()
        } catch (er) {}
      }, 0)
  })

  function erpState() {
    var pr = null
    try {
      pr = APP && APP.getProject()
    } catch (e) {}
    return { on: ERP.on, app: !!APP, status: ERP.status, savedAt: ERP.savedAt, user: ERP_USER && ERP_USER.name, pid: pr && pr.id, ro: !!ERP.ro, holder: ERP.holder && ERP.holder.name }
  }
  function erpPanel(n, R) {
    if (!ERP.on) return null
    try {
      return n.jsx(ErpPanel, { n: n, R: R })
    } catch (e) {
      return null
    }
  }
  function soldButton(n) {
    if (!ERP.on) return null
    return n.jsx('button', {
      type: 'button',
      onClick: soldFlow,
      className: 'mt-1 w-full rounded-lg bg-violet-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-violet-500',
      children: '🏭 Satış oldu — depoya bildir (stok kontrol)',
    })
  }

  /* ============================================= VARYANTLAR: pozlar ortak, profil sistemi farklı (6.2) */
  // project.ozkVariants = { active, items: [{ id, label, series, glass, inQuote, map: { posId: {series, glass, units} } }] }
  // Çizilen / silinen her poz tüm varyantlarda geçerlidir; varyant yalnızca seri + cam seçimini tutar.
  function vCat() {
    return (APP && APP.getCatalog()) || PJ.catalog || {}
  }
  function swappableS(cat, k) {
    var x = cat.series && cat.series[k]
    return !!(x && x.kind === 'casement' && !x.isAluPanelDoor)
  }
  function seriesShort(cat, k) {
    var x = cat.series && cat.series[k]
    return x ? (x.shortName || x.name).split(' (')[0] : k
  }
  function dominantSeries(pr) {
    var cnt = {}
    ;(pr.positions || []).forEach(function (p) {
      cnt[p.series] = (cnt[p.series] || 0) + (Math.max(1, p.qty) || 1)
    })
    return Object.keys(cnt).sort(function (x, y) {
      return cnt[y] - cnt[x]
    })[0]
  }
  function fitGlassFor(cat, nsr, gk, mode, basic) {
    var G = cat.glasses || {}
    if (mode === 'basic') return basic
    var g = G[gk]
    if (!g || g.panel) return gk
    var t = g.thicknessMm || 24
    if ((nsr.maxGlassMm && t > nsr.maxGlassMm) || (nsr.minGlassMm && t < nsr.minGlassMm)) return basic
    return gk
  }
  function snapshot(positions) {
    var m = {}
    ;(positions || []).forEach(function (p) {
      m[p.id] = {
        series: p.series,
        glass: p.glass,
        units: (p.coupledUnits || []).map(function (u) {
          return [u.series || null, u.glass || null]
        }),
      }
    })
    return m
  }
  // seri değiştir (tek poz); mode: 'fit' | 'basic' | glassKey
  // Poz adındaki seri adı da değişsin: "Tek Kanat Pencere (ATLANTİK 750)" → "(PASİFİK 888)"
  function retitle(cat, title, from, to) {
    var a = cat.series && cat.series[from],
      b = cat.series && cat.series[to]
    if (!title || !a || !b || from === to) return title
    var t = String(title)
    ;[a.shortName, a.name, from].forEach(function (k) {
      if (!k) return
      var re = new RegExp(String(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
      if (re.test(t)) t = t.replace(re, b.shortName || b.name || to)
    })
    return t
  }
  function convertPos(cat, p, ns, mode) {
    var nsr = cat.series[ns]
    if (!nsr || !swappableS(cat, p.series)) return p
    var basic = OZKV.basicGlass ? OZKV.basicGlass(nsr, cat) : 'DC4164SN'
    var gm = mode === 'basic' || mode === 'fit' ? mode : 'fit'
    var fixedG = mode && mode !== 'basic' && mode !== 'fit' && cat.glasses && cat.glasses[mode] ? mode : null
    var G = cat.glasses || {}
    function fg(k) {
      return fixedG || fitGlassFor(cat, nsr, k, gm, basic)
    }
    function walk(r) {
      if (!r) return r
      if (r.kind === 'leaf') return r.glass && !r.panelModel && G[r.glass] && !G[r.glass].panel ? Object.assign({}, r, { glass: fg(r.glass) }) : r
      if (r.children)
        return Object.assign({}, r, {
          children: r.children.map(function (c) {
            return Object.assign({}, c, { field: walk(c.field) })
          }),
        })
      return r
    }
    var q = Object.assign({}, p, { series: ns, glass: fg(p.glass), root: walk(p.root), title: retitle(cat, p.title, p.series, ns) })
    if (Array.isArray(p.coupledUnits))
      q.coupledUnits = p.coupledUnits.map(function (u) {
        if (u.series && !swappableS(cat, u.series)) return u
        var u2 = Object.assign({}, u, { root: walk(u.root) })
        if (u.series) u2.series = ns
        if (u.glass) u2.glass = fg(u.glass)
        return u2
      })
    return q
  }
  function applyVariant(cat, positions, item) {
    return (positions || []).map(function (p) {
      var m = item.map && item.map[p.id]
      if (m && cat.series[m.series]) {
        var q = Object.assign({}, p, { series: m.series, glass: m.glass || p.glass, title: retitle(cat, p.title, p.series, m.series) })
        if (Array.isArray(p.coupledUnits) && m.units)
          q.coupledUnits = p.coupledUnits.map(function (u, i) {
            var mu = m.units[i]
            return mu ? Object.assign({}, u, mu[0] ? { series: mu[0] } : {}, mu[1] ? { glass: mu[1] } : {}) : u
          })
        return q
      }
      return convertPos(cat, p, item.series, item.glass || 'fit')
    })
  }
  function vState(pr) {
    var v = pr && pr.ozkVariants
    return v && Array.isArray(v.items) && v.items.length ? v : null
  }
  function addVariantNew(ns, glassMode) {
    ensurePJ().then(function () {
      var cur = PJ.project,
        cat = vCat()
      var v = vState(cur)
      v = v ? JSON.parse(JSON.stringify(v)) : null
      if (!v) {
        var ds = dominantSeries(cur)
        v = { active: 0, items: [{ id: 'v' + Date.now().toString(36), label: seriesShort(cat, ds), series: ds, glass: null, inQuote: true, map: {} }] }
      }
      v.items[v.active].map = snapshot(cur.positions)
      var label = seriesShort(cat, ns),
        n2 = 2
      while (
        v.items.some(function (x) {
          return x.label === label
        })
      )
        label = seriesShort(cat, ns) + ' ' + n2++
      var item = { id: 'v' + Date.now().toString(36) + v.items.length, label: label, series: ns, glass: glassMode === 'basic' ? 'basic' : null, inQuote: true, map: {} }
      var positions = applyVariant(cat, cur.positions, item)
      item.map = snapshot(positions)
      v.items.push(item)
      v.active = v.items.length - 1
      PJ.load(Object.assign({}, cur, { positions: positions, ozkVariants: v }))
      toast('Varyant eklendi: ' + label + ' — alttaki şeritten tek tıkla geçin')
    })
  }
  function switchVariant(i) {
    ensurePJ().then(function () {
      var cur = PJ.project,
        cat = vCat(),
        v0 = vState(cur)
      if (!v0 || !v0.items[i] || i === v0.active) return
      var v = JSON.parse(JSON.stringify(v0))
      v.items[v.active].map = snapshot(cur.positions) // bu varyanttaki seri/cam seçimleri saklanır
      var positions = applyVariant(cat, cur.positions, v.items[i])
      v.active = i
      PJ.load(Object.assign({}, cur, { positions: positions, ozkVariants: v }))
    })
  }
  function updateVariants(fn) {
    ensurePJ().then(function () {
      var cur = PJ.project,
        v0 = vState(cur)
      if (!v0) return
      var v = JSON.parse(JSON.stringify(v0))
      var res = fn(v, cur)
      if (res === false) return
      if (v.items.length < 2) {
        var c2 = Object.assign({}, cur)
        delete c2.ozkVariants
        PJ.load(c2)
      } else PJ.load(Object.assign({}, cur, { positions: res && res.positions ? res.positions : cur.positions, ozkVariants: v }))
    })
  }
  function variantTotals(pr) {
    var v = vState(pr)
    if (!v || !OZKV.calcTotals || !APP) return []
    var cat = vCat(),
      st = APP.getSettings(),
      c = pr.commercial || {}
    return v.items.map(function (it, i) {
      try {
        var pos = i === v.active ? pr.positions : applyVariant(cat, pr.positions, it)
        var t = OZKV.calcTotals(pos, cat, c, st, pr.priceOverrides || {})
        return { label: it.label, grand: t.grand, text: OZKV.fmt ? OZKV.fmt(t.grand, c.currency || 'EUR', cat) : String(Math.round(t.grand)), active: i === v.active, inQuote: it.inQuote !== false }
      } catch (e) {
        return { label: it.label, grand: 0, text: '–', active: i === v.active, inQuote: it.inQuote !== false }
      }
    })
  }
  function refreshVariantBar() {
    var bar = document.getElementById('ozk-var')
    if (!bar || !APP) return
    var pr
    try {
      pr = APP.getProject()
    } catch (e) {
      return
    }
    var v = vState(pr)
    if (!v || v.items.length < 2) {
      if (bar.innerHTML) bar.innerHTML = ''
      bar.style.display = 'none'
      bar.removeAttribute('data-k')
      return
    }
    var key = JSON.stringify([v.active, v.items.map(function (x) { return x.label }), pr.positions.length, pr.positions.map(function (p) { return p.series + p.glass + p.qty + p.width + p.height }).join()])
    if (bar.getAttribute('data-k') === key) return
    bar.setAttribute('data-k', key)
    var tot = variantTotals(pr)
    bar.style.display = ''
    bar.innerHTML =
      tot
        .map(function (x, i) {
          return '<button data-var="' + i + '" class="ozk-varb' + (x.active ? ' on' : '') + '" title="Bu profil sistemine geç (pozlar aynı kalır)">' + esc(x.label) + ' <em>' + esc(x.text) + '</em></button>'
        })
        .join('') + '<button data-varm class="ozk-varb ozk-varm" title="Varyantları yönet: teklife ekle / sil">⋯</button>'
  }
  function variantManage() {
    var pr = APP && APP.getProject()
    var tot = variantTotals(pr)
    openPop(
      '<div class="ozk-vm"><b>Varyantlar</b><small>Pozlar tüm varyantlarda ortaktır. İşaretli varyantlar teklife “alternatif sistem fiyatı” olarak eklenir.</small>' +
        tot
          .map(function (x, i) {
            return '<div class="ozk-vm-r' + (x.active ? ' on' : '') + '"><label><input type="checkbox" data-q="' + i + '"' + (x.inQuote ? ' checked' : '') + '> ' + esc(x.label) + '</label><span>' + esc(x.text) + '</span><button data-del="' + i + '" title="Varyantı sil">✕</button></div>'
          })
          .join('') +
        '<button class="ozk-vm-add" data-add>＋ Yeni varyant (profil sistemi)</button></div>',
      function (p) {
        p.classList.add('ozk-pop-tools')
        p.addEventListener('change', function (e) {
          var q = e.target.getAttribute('data-q')
          if (q == null) return
          updateVariants(function (v) {
            v.items[+q].inQuote = e.target.checked
          })
        })
        p.addEventListener('click', function (e) {
          var d = e.target.closest('[data-del]'),
            ad = e.target.closest('[data-add]')
          if (ad) {
            closePop()
            return seriesBulkOpen()
          }
          if (!d) return
          var i = +d.getAttribute('data-del')
          if (!confirm('“' + tot[i].label + '” varyantı silinsin mi? Pozlar silinmez.')) return
          closePop()
          updateVariants(function (v, cur) {
            var wasActive = i === v.active
            v.items[v.active].map = snapshot(cur.positions)
            v.items.splice(i, 1)
            if (v.active >= v.items.length || wasActive) v.active = 0
            else if (i < v.active) v.active--
            return wasActive ? { positions: applyVariant(vCat(), cur.positions, v.items[v.active]) } : null
          })
        })
      },
    )
  }
  // Teklif: alternatif sistem fiyatları
  function altSection(n, project, c) {
    try {
      var tot = variantTotals(project).filter(function (x) {
        return x.inQuote
      })
      if (tot.length < 2) return null
      var TR = String(c.language || 'TR').toUpperCase() === 'TR'
      return n.jsxs('div', {
        className: 'ozk-spec print-avoid-break',
        children: [
          n.jsx('h4', { className: 'ozk-spec-title', children: TR ? 'Alternatif Profil Sistemleri — Aynı Pozlar' : 'Alternative Profile Systems — Same Positions' }),
          n.jsxs('table', {
            className: 'ozk-spec-glass',
            children: [
              n.jsx('thead', { children: n.jsxs('tr', { children: [n.jsx('th', { children: TR ? 'Profil sistemi' : 'Profile system' }), n.jsx('th', { children: TR ? 'Genel toplam' : 'Grand total' })] }) }),
              n.jsx('tbody', {
                children: tot.map(function (x, i) {
                  return n.jsxs(
                    'tr',
                    {
                      children: [
                        n.jsx('td', { children: x.label + (x.active ? (TR ? '  (bu teklif)' : '  (this offer)') : '') }),
                        n.jsx('td', { style: { fontWeight: 700 }, children: x.text }),
                      ],
                    },
                    i,
                  )
                }),
              }),
            ],
          }),
        ],
      })
    } catch (e) {
      return null
    }
  }
  function removeVariant() {
    variantManage()
  }

  // ⚙ Araçlar menüsü (alt çubuğu sade tutmak için)
  function toolsPop() {
    var g = null
    try {
      var pr = APP && APP.getProject()
      g = vState(pr)
    } catch (e) {}
    openPop(
      '<div class="ozk-tools">' +
        '<button data-t="unit">📏 Ünite çizimi (fiyatsız, ölçülü)</button>' +
        '<button data-t="pd">🔎 Poz detay kesiti (A-A / B-B)</button>' +
        '<button data-t="bulk">🧰 Toplu düzenle: camsız · panjur · panjur rengi · sineklik · denizlik · eşik · karolaj (poz seçerek)</button>' +
        '<button data-t="series">🧱 Profil sistemi değiştir / varyant ekle</button>' +
        '<button data-t="glass">🪟 Tüm camları değiştir</button>' +
        '<button data-t="pcolor">🎨 Tüm projenin rengini değiştir</button>' +
        '<button data-t="floor">🏢 Pozları kata göre sırala</button>' +
        (isDom() ? '<button data-t="docs">📄 Çıktılar: ünite çizimi · fiyatsız çizim · birim fiyat · üretim föyü</button>' : '<button data-t="docs">📄 Çıktılar: ünite çizimi · fiyatsız çizim · birim fiyat · proforma</button>') +
        '<button data-t="color">➕ Kataloğa renk ekle</button>' +
        (g ? '<button data-t="delvar">⋯ Varyantları yönet</button>' : '') +
        '</div>',
      function (p) {
        p.classList.add('ozk-pop-tools')
        p.addEventListener('click', function (e) {
          var b = e.target.closest('[data-t]')
          if (!b) return
          var t = b.getAttribute('data-t')
          closePop()
          if (t === 'bulk') extrasBulkOpen()
          else if (t === 'series') seriesBulkOpen()
          else if (t === 'unit') unitOpen()
          else if (t === 'pd') pdOpen()
          else if (t === 'glass') glassBulkOpen()
          else if (t === 'pcolor') colorBulkOpen()
          else if (t === 'floor') floorSort()
          else if (t === 'docs') docsPop()
          else if (t === 'color') colorPop()
          else if (t === 'delvar') variantManage()
        })
      },
    )
  }
  /* ===== 📄 Çıktılar (kullanıcı: "bütün ürün birim fiyatlarını tek tuşla alayım, tikle ya da hepsi" · "fiyatsız çizim" · "proforma fatura")
     Yalnız OKUR: katalog fiyatları ve calcTotals sonuçları olduğu gibi gösterilir; hiçbir fiyat, hesap ya da proje değişmez.
     C3 birim fiyat listesi + C4 proforma kendi sayfasında (#ozk-doc) açılır; C5 fiyatsız çizim teklif sayfasının fiyatsız hâlidir. */
  var DOC = { kind: '', title: '' }
  var DOC_LOC = { TR: 'tr-TR', EN: 'en-GB', DE: 'de-DE', FR: 'fr-FR', NL: 'nl-NL', IT: 'it-IT', RU: 'ru-RU', AR: 'ar', ES: 'es-ES', PT: 'pt-PT' }
  // [başlık, no, tarih, geçerlilik, satıcı, alıcı, açıklama, adet, birim fiyat, toplam, ürün toplamı, ambalaj, palet, nakliye, montaj, ara toplam, iskonto, KDV, genel toplam, teslim, banka, imza, alan/ağırlık, fiyatsız çizim başlığı]
  var DOC_L = {
    TR: ['PROFORMA FATURA', 'Proforma No', 'Tarih', 'Geçerlilik', 'Satıcı', 'Alıcı', 'Açıklama', 'Adet', 'Birim Fiyat', 'Toplam', 'Ürün Toplamı', 'İhracat Ambalajı', 'Paletleme', 'Nakliye / Navlun', 'Montaj', 'Ara Toplam', 'İskonto', 'KDV', 'GENEL TOPLAM', 'Şartlar', 'Banka Bilgileri', 'Yetkili İmza / Kaşe', 'Toplam alan / ağırlık', 'TEKNİK ÇİZİM · ONAY'],
    EN: ['PROFORMA INVOICE', 'Proforma No', 'Date', 'Valid until', 'Seller', 'Buyer', 'Description', 'Qty', 'Unit Price', 'Amount', 'Products Total', 'Export Packaging', 'Palletising', 'Freight', 'Installation', 'Subtotal', 'Discount', 'VAT', 'GRAND TOTAL', 'Terms', 'Bank Details', 'Authorised Signature / Stamp', 'Total area / weight', 'TECHNICAL DRAWING · APPROVAL'],
    DE: ['PROFORMA-RECHNUNG', 'Proforma-Nr.', 'Datum', 'Gültig bis', 'Verkäufer', 'Käufer', 'Beschreibung', 'Menge', 'Einzelpreis', 'Betrag', 'Warenwert', 'Exportverpackung', 'Palettierung', 'Fracht', 'Montage', 'Zwischensumme', 'Rabatt', 'MwSt.', 'GESAMTBETRAG', 'Bedingungen', 'Bankverbindung', 'Unterschrift / Stempel', 'Gesamtfläche / Gewicht', 'TECHNISCHE ZEICHNUNG · FREIGABE'],
    FR: ['FACTURE PRO FORMA', 'N° pro forma', 'Date', "Valable jusqu'au", 'Vendeur', 'Acheteur', 'Désignation', 'Qté', 'Prix unitaire', 'Montant', 'Total produits', 'Emballage export', 'Palettisation', 'Fret', 'Pose', 'Sous-total', 'Remise', 'TVA', 'TOTAL GÉNÉRAL', 'Conditions', 'Coordonnées bancaires', 'Signature / Cachet', 'Surface / poids total', 'PLAN TECHNIQUE · VALIDATION'],
    NL: ['PROFORMAFACTUUR', 'Proforma nr.', 'Datum', 'Geldig tot', 'Verkoper', 'Koper', 'Omschrijving', 'Aantal', 'Eenheidsprijs', 'Bedrag', 'Totaal producten', 'Exportverpakking', 'Palletisering', 'Vracht', 'Montage', 'Subtotaal', 'Korting', 'Btw', 'TOTAAL', 'Voorwaarden', 'Bankgegevens', 'Handtekening / Stempel', 'Totale oppervlakte / gewicht', 'TECHNISCHE TEKENING · GOEDKEURING'],
    IT: ['FATTURA PROFORMA', 'N. proforma', 'Data', 'Valida fino al', 'Venditore', 'Acquirente', 'Descrizione', 'Q.tà', 'Prezzo unitario', 'Importo', 'Totale prodotti', 'Imballo export', 'Pallettizzazione', 'Trasporto', 'Posa', 'Subtotale', 'Sconto', 'IVA', 'TOTALE', 'Condizioni', 'Coordinate bancarie', 'Firma / Timbro', 'Superficie / peso totale', 'DISEGNO TECNICO · APPROVAZIONE'],
    RU: ['ПРОФОРМА-ИНВОЙС', '№ проформы', 'Дата', 'Действительно до', 'Продавец', 'Покупатель', 'Описание', 'Кол-во', 'Цена за ед.', 'Сумма', 'Итого продукция', 'Экспортная упаковка', 'Паллетирование', 'Доставка', 'Монтаж', 'Промежуточный итог', 'Скидка', 'НДС', 'ИТОГО', 'Условия', 'Банковские реквизиты', 'Подпись / Печать', 'Общая площадь / вес', 'ТЕХНИЧЕСКИЙ ЧЕРТЁЖ · СОГЛАСОВАНИЕ'],
    AR: ['فاتورة مبدئية', 'رقم الفاتورة المبدئية', 'التاريخ', 'صالحة حتى', 'البائع', 'المشتري', 'الوصف', 'الكمية', 'سعر الوحدة', 'المبلغ', 'إجمالي المنتجات', 'تغليف التصدير', 'التحميل على المنصات', 'الشحن', 'التركيب', 'المجموع الفرعي', 'الخصم', 'ضريبة القيمة المضافة', 'الإجمالي العام', 'الشروط', 'البيانات المصرفية', 'التوقيع / الختم', 'المساحة / الوزن الإجمالي', 'رسم فني · موافقة'],
    ES: ['FACTURA PROFORMA', 'N.º proforma', 'Fecha', 'Válida hasta', 'Vendedor', 'Comprador', 'Descripción', 'Cant.', 'Precio unitario', 'Importe', 'Total productos', 'Embalaje de exportación', 'Paletizado', 'Flete', 'Instalación', 'Subtotal', 'Descuento', 'IVA', 'TOTAL', 'Condiciones', 'Datos bancarios', 'Firma / Sello', 'Superficie / peso total', 'PLANO TÉCNICO · APROBACIÓN'],
    PT: ['FATURA PROFORMA', 'N.º proforma', 'Data', 'Válida até', 'Vendedor', 'Comprador', 'Descrição', 'Qtd.', 'Preço unitário', 'Valor', 'Total produtos', 'Embalagem de exportação', 'Paletização', 'Frete', 'Instalação', 'Subtotal', 'Desconto', 'IVA', 'TOTAL', 'Condições', 'Dados bancários', 'Assinatura / Carimbo', 'Área / peso total', 'DESENHO TÉCNICO · APROVAÇÃO'],
  }
  var MONEY_RX = /\d[\d.,\s]*\s?(?:€|\$|₺|£|₽|CHF)|(?:€|\$|₺|£|₽)\s?\d/
  function docLang() {
    var l = quoteLang()
    return DOC_L[l] ? l : 'EN'
  }
  function docDate(d, lang) {
    try {
      return d.toLocaleDateString(DOC_LOC[lang] || 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })
    } catch (e) {
      return d.toISOString().slice(0, 10)
    }
  }
  // dosya adı: TEKLİF şablonunun aynısı, baştaki kelime değişir (ÇİZİM-… / PROFORMA-…)
  function docFileName(word) {
    var nm = pdfName('quote') || ''
    var w0 = (PDF_WORD[quoteLang()] || PDF_WORD.EN)[0]
    return nm.indexOf(w0) === 0 ? word + nm.slice(w0.length) : word + (nm ? '-' + nm : '')
  }
  async function ensureQuote() {
    var sel = '.print-sheet:not(.print-only)'
    if (!document.querySelector(sel) || !document.querySelector(sel).offsetParent) {
      clickNav(/^Müşteri/)
      for (var k = 0; k < 40 && !(document.querySelector(sel) && document.querySelector(sel).offsetParent); k++) await sleep(100)
      await sleep(300)
    }
    try {
      i18nApply()
    } catch (e) {}
    return document.querySelector(sel)
  }
  function docClose() {
    var d = document.getElementById('ozk-doc')
    if (d) d.remove()
    var b = document.getElementById('ozk-npbar')
    if (b) b.remove()
    document.documentElement.classList.remove('ozk-docprint', 'ozk-np')
    clearInterval(DOC.timer)
    DOC.kind = ''
  }
  function docPrint() {
    if (DOC.kind === 'draw') npMark()
    try {
      window.print()
    } catch (e) {}
  }
  // #ozk-doc: kendi sayfası (önizleme + yazdır); baskıda yalnız bu sayfa çıkar
  function docOpen(kind, title, html, extraBtn) {
    docClose()
    DOC.kind = kind
    DOC.title = title
    var d = document.createElement('div')
    d.id = 'ozk-doc'
    d.innerHTML =
      '<div class="ozk-doc-bar"><b>' + esc(title) + '</b><span></span>' + (extraBtn || '') + '<button data-dp>🖨 Yazdır / PDF</button><button data-dx>✕ Kapat</button></div>' + html
    document.body.appendChild(d)
    document.documentElement.classList.add('ozk-docprint')
    d.querySelector('[data-dp]').onclick = docPrint
    d.querySelector('[data-dx]').onclick = docClose
    return d
  }
  /* ---- v13.88 Ünite çizimi (kullanıcı 05.12: "hem yurtiçi hem ihracat fiyatsız ünite çizimi alabilelim … çok detay olmadan
     ölçülerin detaylı göründüğü pozların detaylı göründüğü"; örnek: LINEA ROSSA "Ünite çizimi İç", Ölçek 1/50).
     Programın kendi poz çizimi (iç görünüş, cam ölçüleri + ölçü zincirleri açık) tek ortak ölçekle A4 sayfalara dizilir.
     Fiyat yok; hiçbir hesap / proje değişmez. */
  // [başlık, ölçek, sorumlu, sayfa, tarih, saat, proje, müşteri, teklif no, adet, çevre, alan, iç görünüş]
  var UD_L = {
    TR: ['Ünite çizimi', 'Ölçek', 'Sorumlu kişi', 'Sayfa', 'Tarih', 'Saat', 'Proje', 'Müşteri', 'Teklif no', 'Adet', 'Çevre', 'Alan', 'İç görünüş'],
    EN: ['Unit drawing', 'Scale', 'Responsible', 'Page', 'Date', 'Time', 'Project', 'Customer', 'Quote no', 'Qty', 'Perimeter', 'Area', 'Inside view'],
    DE: ['Elementzeichnung', 'Maßstab', 'Verantwortlich', 'Seite', 'Datum', 'Uhrzeit', 'Projekt', 'Kunde', 'Angebot Nr.', 'Menge', 'Umfang', 'Fläche', 'Innenansicht'],
    FR: ['Plan des menuiseries', 'Échelle', 'Responsable', 'Page', 'Date', 'Heure', 'Projet', 'Client', 'Devis n°', 'Qté', 'Périmètre', 'Surface', 'Vue intérieure'],
    NL: ['Elementtekening', 'Schaal', 'Verantwoordelijke', 'Pagina', 'Datum', 'Tijd', 'Project', 'Klant', 'Offerte nr.', 'Aantal', 'Omtrek', 'Oppervlakte', 'Binnenaanzicht'],
    IT: ['Disegno serramenti', 'Scala', 'Responsabile', 'Pagina', 'Data', 'Ora', 'Progetto', 'Cliente', 'Offerta n.', 'Q.tà', 'Perimetro', 'Superficie', 'Vista interna'],
    RU: ['Чертёж изделий', 'Масштаб', 'Ответственный', 'Страница', 'Дата', 'Время', 'Проект', 'Заказчик', 'Предложение №', 'Кол-во', 'Периметр', 'Площадь', 'Вид изнутри'],
    AR: ['رسم الوحدات', 'المقياس', 'المسؤول', 'الصفحة', 'التاريخ', 'الوقت', 'المشروع', 'العميل', 'رقم العرض', 'الكمية', 'المحيط', 'المساحة', 'منظر داخلي'],
    ES: ['Plano de carpintería', 'Escala', 'Responsable', 'Página', 'Fecha', 'Hora', 'Proyecto', 'Cliente', 'Oferta n.º', 'Cant.', 'Perímetro', 'Superficie', 'Vista interior'],
    PT: ['Desenho de caixilharia', 'Escala', 'Responsável', 'Página', 'Data', 'Hora', 'Projeto', 'Cliente', 'Proposta n.º', 'Qtd.', 'Perímetro', 'Área', 'Vista interior'],
  }
  var UD_SCALES = [10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200]
  // A4 dikey, kenar 10 mm; başlık 24 mm → içerik 190 × 253 mm
  var UD_W = 190,
    UD_H = 253,
    UD_GAP = 6,
    UD_TXT = 4.3 // satır yüksekliği (mm)
  /* N2 (kullanıcı 06.12: "fiyatsız ünite çiziminde boyutlandırmayı da ayarlayabilelim pozların ne kadar büyük olacaklarını"):
     üst çubukta Ölçek (Otomatik / 1:10…1:200) + Poz boyutu (Küçük · Otomatik · Büyük · Sayfaya 1) + Üretim notu; seçim hatırlanır. */
  var UD_SIZES = { s: [0.45, 0.3], a: [0.6, 0.42], l: [1, 0.46], f: [1, 0.9] }
  function udOpts(o) {
    var d = { scale: 0, size: 'a', prod: false }
    try {
      Object.assign(d, JSON.parse(localStorage.getItem('ozk.ud') || '{}'))
    } catch (e) {}
    if (o) Object.assign(d, o)
    if (!UD_SIZES[d.size]) d.size = 'a'
    if (UD_SCALES.indexOf(+d.scale) < 0) d.scale = 0
    try {
      localStorage.setItem('ozk.ud', JSON.stringify(d))
    } catch (e) {}
    return d
  }
  // v13.152: ünite çizimi sayfaları (unitOpen ve online link aynı yoldan)
  // inç yazısı mm'den uzun: ortalı etiketin arkasındaki kutu yazıya göre genişler (yalnız büyür, ortası aynı kalır)
  var SI_RECT = []
  function siWiden(tx) {
    var r = tx && tx.previousElementSibling
    if (!r || r.tagName.toLowerCase() !== 'rect' || tx.getAttribute('text-anchor') !== 'middle') return
    var fs = parseFloat(tx.getAttribute('font-size')) || 0,
      w = parseFloat(r.getAttribute('width')) || 0,
      x = parseFloat(r.getAttribute('x')) || 0,
      tx0 = parseFloat(tx.getAttribute('x'))
    if (!fs || !w || isNaN(tx0) || Math.abs(x + w / 2 - tx0) > w * 0.2) return
    var need = String(tx.textContent || '').length * fs * 0.62 + fs * 0.7
    if (need <= w) return
    if (r.__siW == null) {
      r.__siW = [r.getAttribute('x'), r.getAttribute('width')]
      SI_RECT.push(r)
    }
    r.setAttribute('x', String(tx0 - need / 2))
    r.setAttribute('width', String(need))
  }
  // v13.183 belge çizimleri (ünite çizimi, poz detay kesiti): programın kâğıt çiziminde kalan mm yazıları inç (yalnız inç modunda)
  function svgInch(svg) {
    if (!svg || !qdUS()) return
    svg.querySelectorAll('text').forEach(function (el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null),
        ns = [],
        n
      while ((n = w.nextNode())) ns.push(n)
      if (!ns.length) return
      var j = ns.map(function (x) { return x.nodeValue }).join('')
      if (!/\d/.test(j)) return
      var t = siConv(j, true, false)
      if (t === j) return
      ns[0].nodeValue = t
      for (var k = 1; k < ns.length; k++) ns[k].nodeValue = ''
      siWiden(el)
    })
  }
  async function unitBuild(U) {
    var K = window.__ozkKit
    if (!K || !K.Draw) return { err: 'Ünite çizimi bu sürümde açılamadı' }
    var pr = APP.getProject(),
      cat = APP.getCatalog(),
      st = APP.getSettings() || {}
    if (!(pr.positions || []).length) return { err: 'Projede poz yok' }
    var c = pr.commercial || {},
      lang = docLang(),
      L = UD_L[lang] || UD_L.EN,
      P = i18nPrep(lang)
    function tr(x) {
      x = String(x || '')
      x = P && x ? i18nText(x, P) : x
      return x && qdUS() ? usConv(x, lang) : x
    }
    var t = OZKV.calcTotals(pr.positions, cat, c, st, pr.priceOverrides || {})
    var lines = t.lines || []
    // 1) çizimleri programın kendi bileşeniyle (kâğıt, iç görünüş, cam ölçüleri açık) gizli bir alana çiz, ölç
    var host = document.createElement('div')
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:900px;visibility:hidden'
    document.body.appendChild(host)
    var root = K.root(host),
      J = K.jsx
    try {
      root.render(
        J.jsx('div', {
          children: lines.map(function (l, i) {
            return J.jsx(
              'div',
              {
                'data-ud': i,
                style: { width: '600px', height: '500px' },
                children: J.jsx(K.Draw, {
                  pos: l.pos,
                  geo: l.geo,
                  catalog: cat,
                  unit: st.unitSystem || 'mm',
                  variant: 'paper',
                  convention: st.symbolConvention || 'din',
                  outsideView: false,
                  showGlassSizes: true,
                  showOpenings: true,
                }),
              },
              'ud' + i,
            )
          }),
        }),
      )
    } catch (e) {
      host.remove()
      return { err: 'Çizim hazırlanamadı: ' + e.message }
    }
    for (var w = 0; w < 30 && host.querySelectorAll('svg.ozk-paper').length < lines.length; w++) await sleep(100)
    await sleep(150)
    var D = lines.map(function (l, i) {
      var box = host.querySelector('[data-ud="' + i + '"]'),
        sv = box && box.querySelector('svg.ozk-paper'),
        vb = sv ? String(sv.getAttribute('viewBox') || '').split(/\s+/).map(Number) : []
      svgInch(sv)
      var h = sv ? sv.outerHTML : ''
      if (h && h.indexOf('xmlns=') < 0) h = h.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
      return { svg: h, vw: vb[2] || (l.geo && l.geo.W_total) || 1000, vh: vb[3] || (l.geo && l.geo.H_total) || 1000 }
    })
    try {
      root.unmount()
    } catch (e) {}
    host.remove()
    // 2) ortak ölçek: en büyük çizim bile sayfaya yan yana 2, üst üste 2 sığacak en büyük standart ölçek (örnekteki gibi sık dizilim)
    var maxW = 0,
      maxH = 0
    D.forEach(function (d) {
      maxW = Math.max(maxW, d.vw)
      maxH = Math.max(maxH, d.vh)
    })
    var S = UD_SCALES[UD_SCALES.length - 1],
      fz = UD_SIZES[U.size]
    for (var k = 0; k < UD_SCALES.length; k++) {
      if (maxW / UD_SCALES[k] <= UD_W * fz[0] && maxH / UD_SCALES[k] <= UD_H * fz[1]) {
        S = UD_SCALES[k]
        break
      }
    }
    // elle seçilen ölçek: en büyük poz sayfaya (yazısıyla) sığmıyorsa sığan ilk ölçeğe çıkılır, kullanıcıya söylenir
    var Sfit = UD_SCALES[UD_SCALES.length - 1]
    for (var k2 = 0; k2 < UD_SCALES.length; k2++) {
      if (maxW / UD_SCALES[k2] <= UD_W && maxH / UD_SCALES[k2] <= UD_H - 8 * UD_TXT) {
        Sfit = UD_SCALES[k2]
        break
      }
    }
    var bumped = false
    if (U.scale) {
      S = +U.scale
      if (S < Sfit) {
        S = Sfit
        bumped = true
      }
    }
    var loc = DOC_LOC[lang] || 'en-GB'
    function num(v, d) {
      try {
        return (+v || 0).toLocaleString(loc, { maximumFractionDigits: d, minimumFractionDigits: 0 })
      } catch (e) {
        return String(Math.round((+v || 0) * 10) / 10)
      }
    }
    // 3) blok: yazı (poz, adet, seri, renk, kat / not, çevre, alan) + çizim
    var B = lines.map(function (l, i) {
      var p = l.pos || {},
        d = D[i],
        sk = [p.series].concat(
          (p.coupledUnits || []).map(function (u) {
            return u.series || (u.unitPos && u.unitPos.series)
          }),
        ),
        sn = []
      sk.forEach(function (k2) {
        var se = k2 && cat.series && cat.series[k2]
        var nm2 = se ? seriesLabel(se) : ''
        if (nm2 && sn.indexOf(nm2) < 0) sn.push(nm2)
      })
      var ci = cat.colors && cat.colors[p.color],
        co = cat.colors && cat.colors[p.colorOutside || p.color]
      var col = ci ? (co && co.key !== ci.key ? tr(ci.name) + ' / ' + tr(co.name) : tr(ci.name)) : ''
      var qty = Math.max(1, Math.round(p.qty) || 1)
      var per = +l.perimeterM > 0 ? l.perimeterM : (2 * ((l.geo && l.geo.W_total) || 0) + 2 * ((l.geo && l.geo.H_total) || 0)) / 1000
      var area = +l.grossArea > 0 ? l.grossArea : (((l.geo && l.geo.W_total) || 0) * ((l.geo && l.geo.H_total) || 0)) / 1e6
      var rows = [
        '<b>' + esc(posLabel(p, i)) + (p.title ? ', ' + esc(tr(p.title)) : '') + '</b>',
        esc(L[9]) + ': ' + qty,
        sn.length ? esc(sn.join(' + ')) : '',
        col ? esc(col) : '',
        [p.floor ? floorName(p.floor, lang) : '', p.note ? tr(p.note) : ''].filter(Boolean).map(esc).join(' · '),
        U.prod && p.prodNote ? '<span class="ozk-ud-pn">⚙ ' + esc(p.prodNote) + '</span>' : '',
        qdUS() ? esc(L[10]) + ': ' + qdM(per, true, lang) + ' · ' + esc(L[11]) + ': ' + qdA(area, true, lang) : esc(L[10]) + ': ' + num(per, 1) + ' m · ' + esc(L[11]) + ': ' + num(area, 2) + ' m²',
      ].filter(Boolean)
      var dw = d.vw / S,
        dh = d.vh / S
      var bw = Math.min(UD_W, Math.max(dw, 56))
      return { i: i, rows: rows, dw: dw, dh: dh, bw: bw, bh: rows.length * UD_TXT + 2 + dh }
    })
    // 4) sayfalara diz: satır satır (sığdığı kadar yan yana), sığmayan yeni sayfaya
    var pages = [],
      page = null,
      row = null
    B.forEach(function (b) {
      if (!page || (U.size === 'f' && page.rows.length)) {
        page = { rows: [], h: 0 }
        pages.push(page)
        row = null
      }
      if (row && row.w + UD_GAP + b.bw <= UD_W) {
        row.items.push(b)
        row.w += UD_GAP + b.bw
        var nh = Math.max(row.h, b.bh)
        if (page.h - row.h + nh <= UD_H || page.rows.length === 1) {
          page.h += nh - row.h
          row.h = nh
          return
        }
        row.items.pop()
        row.w -= UD_GAP + b.bw
      }
      var need = b.bh + (page.rows.length ? UD_GAP : 0)
      if (page.rows.length && page.h + need > UD_H) {
        page = { rows: [], h: 0 }
        pages.push(page)
        need = b.bh
      }
      row = { items: [b], w: b.bw, h: b.bh }
      page.rows.push(row)
      page.h += need
    })
    var now = new Date(),
      dt = docDate(now, lang),
      tm = (function () {
        try {
          return now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' })
        } catch (e) {
          return now.toTimeString().slice(0, 5)
        }
      })()
    var cu = pr.customer || {}
    var who = fixDrawn(pr.drawnBy)
    var html = pages
      .map(function (pg, pi) {
        return (
          '<div class="ozk-doc-page ozk-ud-page" dir="' + (lang === 'AR' ? 'rtl' : 'ltr') + '" lang="' + lang.toLowerCase() + '">' +
          '<div class="ozk-ud-h"><div><div class="ozk-ud-t">' + esc(L[0]) + ' <span>' + esc(L[12]) + '</span></div>' +
          '<div class="ozk-ud-s">' + esc(L[1]) + ': 1 / ' + S + '</div><div class="ozk-ud-m">' + esc(L[2]) + ': ' + esc(who) + '</div></div>' +
          '<table class="ozk-ud-i"><tr><td>' + esc(L[3]) + ':</td><td>' + (pi + 1) + ' / ' + pages.length + '</td></tr>' +
          '<tr><td>' + esc(L[4]) + ':</td><td>' + esc(dt) + '</td></tr><tr><td>' + esc(L[5]) + ':</td><td>' + esc(tm) + '</td></tr>' +
          '<tr><td>' + esc(L[6]) + ':</td><td><b>' + esc(tr(pr.projectName || '')) + '</b></td></tr>' +
          (cu.company || cu.name ? '<tr><td>' + esc(L[7]) + ':</td><td>' + esc(cu.company || cu.name) + '</td></tr>' : '') +
          (pr.quoteNo ? '<tr><td>' + esc(L[8]) + ':</td><td>#' + esc(pr.quoteNo) + (pr.revision ? ' Rev.' + esc(pr.revision) : '') + '</td></tr>' : '') +
          '</table></div>' +
          pg.rows
            .map(function (r) {
              return (
                '<div class="ozk-ud-row">' +
                r.items
                  .map(function (b) {
                    var d = D[b.i]
                    var sv = d.svg ? d.svg.replace('<svg', '<svg style="width:' + b.dw.toFixed(2) + 'mm;height:' + b.dh.toFixed(2) + 'mm"') : ''
                    return '<div class="ozk-ud-b" style="width:' + b.bw.toFixed(2) + 'mm"><div class="ozk-ud-tx">' + b.rows.join('<br>') + '</div><div class="ozk-ud-d">' + sv + '</div></div>'
                  })
                  .join('') +
                '</div>'
              )
            })
            .join('') +
          '</div>'
        )
      })
      .join('')
    return { html: html, S: S, Sfit: Sfit, bumped: bumped, lang: lang }
  }
  async function unitOpen(o) {
    var U = udOpts(o && typeof o === 'object' && !o.type ? o : null)
    if (!APP) return toast('Önce bir proje açın')
    var R = await unitBuild(U)
    if (R.err) return toast(R.err)
    var S = R.S,
      Sfit = R.Sfit,
      lang = R.lang,
      html = R.html,
      bumped = R.bumped
    var bar =
      '<label class="ozk-ud-ctl">Ölçek <select data-uds><option value="0">Otomatik' + (U.scale ? '' : ' (1/' + S + ')') + '</option>' +
      UD_SCALES.map(function (x) {
        return '<option value="' + x + '"' + (+U.scale === x ? ' selected' : '') + (x < Sfit ? ' disabled' : '') + '>1 / ' + x + '</option>'
      }).join('') +
      '</select></label><label class="ozk-ud-ctl">Poz boyutu <select data-udz>' +
      [['s', 'Küçük — sayfaya çok poz'], ['a', 'Otomatik'], ['l', 'Büyük — sayfaya 2'], ['f', 'Tam sayfa — her poz ayrı sayfada']]
        .map(function (x) {
          return '<option value="' + x[0] + '"' + (U.size === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'
        })
        .join('') +
      '</select></label><label class="ozk-ud-ctl" title="Pozlardaki ⚙ üretim notları çizime yazılsın (müşteriye gidecekse kapalı bırak)"><input type="checkbox" data-udp' + (U.prod ? ' checked' : '') + '> Üretim notu</label>'
    var dEl = docOpen('unit', docFileName(lang === 'TR' ? 'ÜNİTE-ÇİZİMİ' : 'UNIT-DRAWING'), html, bar)
    if (bumped) toast('Seçilen ölçekte en büyük poz sayfaya sığmıyor — 1/' + S + ' kullanıldı')
    var re = function () {
      unitOpen({ scale: +dEl.querySelector('[data-uds]').value || 0, size: dEl.querySelector('[data-udz]').value, prod: dEl.querySelector('[data-udp]').checked })
    }
    ;['[data-uds]', '[data-udz]', '[data-udp]'].forEach(function (q) {
      var e = dEl.querySelector(q)
      if (e) e.onchange = re
    })
  }
  function docsPop() {
    var m = aiModal(
      '<div class="ozk-ai-h"><b>📄 Çıktılar</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p">Fiyatlara dokunulmaz; program ne hesaplıyorsa o yazılır.</p>' +
        '<div class="ozk-docs-pick">' +
        '<button data-k="cat"><b>💶 Birim fiyat listesi</b><span>Katalogdaki profil, cam, aksesuar ve ek ürün fiyatları — tikle ya da hepsi</span></button>' +
        '<button data-k="unit"><b>📏 Ünite çizimi (ölçülü, fiyatsız)</b><span>Her poz ölçü zincirleri ve cam ölçüleriyle, tek ortak ölçekte, A4\'e birden çok poz — fiyat yok</span></button>' +
        '<button data-k="pd"><b>🔎 Poz detay kesiti</b><span>Her poz ayrı sayfada: iç görünüş + A-A dikey / B-B yatay kesit, kasa · kanat · orta kayıt · cam · çıta, ölçü zinciri, aksesuarlar — fiyat yok</span></button>' +
        '<button data-k="draw"><b>📐 Fiyatsız çizim</b><span>Teklifin aynısı, fiyatlar ve ticari özet olmadan (müşteri / imalat onayı)</span></button>' +
        (isDom() ? '' : '<button data-k="pi"><b>🧾 Proforma fatura</b><span>Bu projenin pozları, teklifteki fiyatlarla, teklif dilinde</span></button>') +
        '<button data-k="uf"><b>🏭 Üretim föyü · İş emri</b><span>Kesim listesi, cam net ölçüleri, kaplama, bar optimizasyonu — fabrika Excel\'i olan serilerde Excel\'den; yazdır / xlsx</span></button>' +
        '</div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelector('.ozk-docs-pick').onclick = function (e) {
      var b = e.target.closest('[data-k]')
      if (!b) return
      var k = b.getAttribute('data-k')
      aiClose()
      if (k === 'cat') priceListOpen()
      else if (k === 'unit') unitOpen()
      else if (k === 'pd') pdOpen()
      else if (k === 'draw') noPriceOpen()
      else if (k === 'pi' && !isDom()) proformaOpen()
      else if (k === 'uf' && window.OZKU) window.OZKU.open()
    }
  }
  /* ---- C3 Birim fiyat listesi: katalog fiyatları (EUR tabanlı; seçilen para birimine programın kendi biçimiyle çevrilir) */
  var HW_CAT = { yerli: 'Yerli aksesuar', kilit: 'Kilit', surme_hst: 'Sürme / HST', ithal_roto: 'İthal (Roto)', volkswagen: 'Volkswagen' }
  function priceGroups(cat) {
    var G = []
    var pr = { k: 'pr', name: 'Profiller (m)', subs: [] }
    Object.keys(cat.series || {}).forEach(function (sk) {
      var se = cat.series[sk]
      var items = Object.keys(se.profiles || {}).map(function (pk) {
        var x = se.profiles[pk]
        return { code: x.code || pk, name: x.name || pk, unit: 'm', a: x.white, b: x.colored }
      })
      if (items.length) pr.subs.push({ name: se.name || sk, items: items })
    })
    G.push(pr)
    function byCat(k, name, obj, unit, catName) {
      var g = { k: k, name: name, subs: [] },
        idx = {}
      Object.keys(obj || {}).forEach(function (ik) {
        var x = obj[ik]
        var c = catName(x.category) || 'Diğer'
        if (!idx[c]) g.subs.push((idx[c] = { name: c, items: [] }))
        idx[c].items.push({ code: x.code || ik, name: x.name || ik, unit: x.unit || unit, a: x.price, b: x.colored })
      })
      G.push(g)
    }
    byCat('gl', 'Camlar (m²)', cat.glasses, 'm²', function (c) {
      return c
    })
    byCat('hw', 'Aksesuarlar (set)', cat.hardware, 'set', function (c) {
      return HW_CAT[c] || c
    })
    byCat('ex', 'Ek ürünler', cat.extras, '', function () {
      return 'Ek ürünler (eşik, panjur, karolaj, denizlik…)'
    })
    return G
  }
  function priceListOpen() {
    if (!APP) return toast('Önce bir proje açın')
    var cat = APP.getCatalog()
    var G = priceGroups(cat)
    var curs = Object.keys(cat.exchangeRates || { EUR: 1 })
    var cur0 = (APP.getProject().commercial || {}).currency || 'EUR'
    var tree = G.map(function (g, gi) {
      var n = g.subs.reduce(function (s, x) {
        return s + x.items.length
      }, 0)
      return (
        '<details class="ozk-pl-g"><summary><label><input type="checkbox" data-g="' + gi + '"> <b>' + esc(g.name) + '</b></label> <i>' + n + '</i></summary>' +
        g.subs
          .map(function (s, si) {
            return (
              '<details class="ozk-pl-s"><summary><label><input type="checkbox" data-s="' + gi + '.' + si + '"> ' + esc(s.name) + '</label> <i>' + s.items.length + '</i></summary>' +
              s.items
                .map(function (it, ii) {
                  return '<label class="ozk-pl-i"><input type="checkbox" data-i="' + gi + '.' + si + '.' + ii + '"> ' + esc(it.name) + ' <small>' + esc(it.code) + '</small></label>'
                })
                .join('') +
              '</details>'
            )
          })
          .join('') +
        '</details>'
      )
    })
    var m = aiModal(
      '<div class="ozk-ai-h"><b>💶 Birim fiyat listesi</b><button data-x>✕</button></div>' +
        '<div class="ozk-pl-top"><label class="ozk-ai-chk"><input type="checkbox" data-all> <b>Hepsi</b></label>' +
        '<input data-q placeholder="Ara (ad / kod)…">' +
        '<select data-cur>' +
        curs
          .map(function (c) {
            return '<option' + (c === cur0 ? ' selected' : '') + '>' + esc(c) + '</option>'
          })
          .join('') +
        '</select></div>' +
        '<div class="ozk-pl-tree">' + tree.join('') + '</div>' +
        '<div class="ozk-ai-f"><span data-msg></span><button class="ozk-ai-go" data-csv>⬇ Excel</button><button class="ozk-ai-go" data-go>📄 Listeyi aç</button></div>',
    )
    m.querySelector('[data-x]').onclick = aiClose
    var box = m.querySelector('.ozk-pl-tree')
    function all(sel) {
      return Array.prototype.slice.call(m.querySelectorAll(sel))
    }
    function sync() {
      all('[data-s]').forEach(function (s) {
        var k = s.getAttribute('data-s')
        var it = all('[data-i^="' + k + '."]')
        var on = it.filter(function (x) {
          return x.checked
        }).length
        s.checked = on === it.length && on > 0
        s.indeterminate = on > 0 && on < it.length
      })
      all('[data-g]').forEach(function (g) {
        var k = g.getAttribute('data-g')
        var it = all('[data-i^="' + k + '."]')
        var on = it.filter(function (x) {
          return x.checked
        }).length
        g.checked = on === it.length && on > 0
        g.indeterminate = on > 0 && on < it.length
      })
      var it = all('[data-i]'),
        on = it.filter(function (x) {
          return x.checked
        }).length
      var a = m.querySelector('[data-all]')
      a.checked = on === it.length
      a.indeterminate = on > 0 && on < it.length
      m.querySelector('[data-msg]').textContent = on ? on + ' ürün seçili' : 'Ürün seçin ya da Hepsi'
    }
    m.addEventListener('change', function (e) {
      var t = e.target
      if (t.hasAttribute('data-all'))
        all('[data-i]').forEach(function (x) {
          x.checked = t.checked
        })
      else if (t.hasAttribute('data-g'))
        all('[data-i^="' + t.getAttribute('data-g') + '."]').forEach(function (x) {
          x.checked = t.checked
        })
      else if (t.hasAttribute('data-s'))
        all('[data-i^="' + t.getAttribute('data-s') + '."]').forEach(function (x) {
          x.checked = t.checked
        })
      if (t.type === 'checkbox') sync()
    })
    // özetteki kutuya tıklayınca açılıp kapanmasın
    box.addEventListener('click', function (e) {
      if (e.target.tagName === 'INPUT' && e.target.closest('summary')) e.stopPropagation()
    })
    m.querySelector('[data-q]').oninput = function () {
      var q = this.value.trim().toLocaleLowerCase('tr')
      all('.ozk-pl-i').forEach(function (l) {
        l.style.display = !q || l.textContent.toLocaleLowerCase('tr').indexOf(q) >= 0 ? '' : 'none'
      })
      all('.ozk-pl-s,.ozk-pl-g').forEach(function (d) {
        if (q) d.open = !!d.querySelector('.ozk-pl-i:not([style*="none"])')
      })
    }
    sync()
    function picked() {
      var out = []
      G.forEach(function (g, gi) {
        var subs = []
        g.subs.forEach(function (s, si) {
          var items = s.items.filter(function (it, ii) {
            var x = m.querySelector('[data-i="' + gi + '.' + si + '.' + ii + '"]')
            return x && x.checked
          })
          if (items.length) subs.push({ name: s.name, items: items })
        })
        if (subs.length) out.push({ name: g.name, subs: subs })
      })
      return out
    }
    function go(csv) {
      var P = picked()
      if (!P.length) return (m.querySelector('[data-msg]').textContent = '⚠ Önce ürün seçin (ya da Hepsi)')
      var cur = m.querySelector('[data-cur]').value
      aiClose()
      if (csv) priceCsv(P, cur, cat)
      else priceDoc(P, cur, cat)
    }
    m.querySelector('[data-go]').onclick = function () {
      go(false)
    }
    m.querySelector('[data-csv]').onclick = function () {
      go(true)
    }
  }
  function money2(v, cur, cat) {
    if (v == null || v === '' || isNaN(+v)) return '–'
    return OZKV.fmt ? OZKV.fmt(+v, cur, cat) : (+v).toFixed(2)
  }
  function priceDoc(P, cur, cat) {
    var st = APP.getSettings() || {},
      co = st.company || {}
    var today = new Date()
    var n = 0
    var body = P.map(function (g) {
      return (
        '<h3>' + esc(g.name) + '</h3>' +
        g.subs
          .map(function (s) {
            var two = s.items.some(function (it) {
              return it.b != null
            })
            return (
              '<table class="ozk-doc-t"><thead><tr><th colspan="' + (two ? 5 : 4) + '" class="ozk-doc-sub">' + esc(s.name) + '</th></tr><tr><th>Kod</th><th>Ürün</th><th>Birim</th><th class="r">' + (two ? 'Beyaz / Standart' : 'Birim Fiyat') + '</th>' + (two ? '<th class="r">Renkli</th>' : '') + '</tr></thead><tbody>' +
              s.items
                .map(function (it) {
                  n++
                  return '<tr><td class="c">' + esc(it.code) + '</td><td>' + esc(it.name) + '</td><td>' + esc(it.unit) + '</td><td class="r">' + money2(it.a, cur, cat) + '</td>' + (two ? '<td class="r">' + (it.b != null ? money2(it.b, cur, cat) : '–') + '</td>' : '') + '</tr>'
                })
                .join('') +
              '</tbody></table>'
            )
          })
          .join('')
      )
    }).join('')
    var head =
      '<div class="ozk-doc-page"><div class="ozk-doc-h"><div><b>' + esc(co.name || 'ÖZKANOĞLU') + '</b><small>' + esc(co.legalName || '') + '</small></div><div class="r"><b>BİRİM FİYAT LİSTESİ</b><small>' +
      esc(docDate(today, 'TR')) + ' · ' + esc(cur) + ' · ' + n + ' ürün</small></div></div>' +
      '<p class="ozk-doc-note">Katalog liste fiyatlarıdır (KDV hariç, iskonto / kâr marjı / fire uygulanmamış). Profiller metre, camlar m², aksesuarlar set fiyatıdır.' +
      (cur !== 'EUR' ? ' Kur: 1 EUR = ' + esc(String((cat.exchangeRates || {})[cur] || '')) + ' ' + esc(cur) + (cat.ratesDate ? ' (' + esc(cat.ratesDate) + ')' : '') + '.' : '') +
      '</p>'
    docOpen('cat', 'BİRİM-FİYAT-LİSTESİ-' + today.toISOString().slice(0, 10), head + body + '</div>')
  }
  function priceCsv(P, cur, cat) {
    var rate = +((cat.exchangeRates || {})[cur] || 1)
    function num(v) {
      return v == null || isNaN(+v) ? '' : (Math.round(+v * rate * 100) / 100).toFixed(2).replace('.', ',')
    }
    function q(s) {
      return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'
    }
    var rows = [['Grup', 'Alt grup', 'Kod', 'Ürün', 'Birim', 'Fiyat (' + cur + ')', 'Renkli (' + cur + ')'].map(q).join(';')]
    P.forEach(function (g) {
      g.subs.forEach(function (s) {
        s.items.forEach(function (it) {
          rows.push([q(g.name), q(s.name), q(it.code), q(it.name), q(it.unit), num(it.a), num(it.b)].join(';'))
        })
      })
    })
    var blob = new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    var a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'BIRIM-FIYAT-LISTESI-' + cur + '-' + new Date().toISOString().slice(0, 10) + '.csv'
    document.body.appendChild(a)
    a.click()
    setTimeout(function () {
      URL.revokeObjectURL(a.href)
      a.remove()
    }, 1500)
    toast('⬇ Birim fiyat listesi indirildi (' + (rows.length - 1) + ' ürün, ' + cur + ')')
  }
  /* ---- C5 Fiyatsız çizim: teklif sayfası olduğu gibi; poz fiyat kutuları ve ticari özet / şartlar bloğu gizlenir */
  function npMark() {
    var sh = document.querySelector('.print-sheet:not(.print-only)')
    if (!sh) return 0
    var hid = 0
    // başlık "… TEKLİFİ" yerine teklif dilinde "TEKNİK ÇİZİM · ONAY" (yalnız fiyatsız görünümde; kapatınca eski başlık)
    var ti = sh.firstElementChild && sh.firstElementChild.querySelector('.font-extrabold.uppercase')
    if (ti && DOC.npTitle) ti.setAttribute('data-ozk-npt', DOC.npTitle)
    function hide(el) {
      if (el && !el.hasAttribute('data-ozk-np')) {
        el.setAttribute('data-ozk-np', '1')
        hid++
      }
    }
    Array.prototype.slice.call(sh.children).forEach(function (c) {
      if (c.classList.contains('border-t-2') && c.classList.contains('grid') && MONEY_RX.test(c.textContent || '')) hide(c)
    })
    Array.prototype.slice.call(sh.querySelectorAll('.space-y-4 .mt-2.rounded-lg.border')).forEach(function (b) {
      if (MONEY_RX.test(b.textContent || '')) hide(b)
    })
    // emniyet: görünür kalan her para yazısının satırı da gizlenir
    var w = document.createTreeWalker(sh, NodeFilter.SHOW_TEXT, null),
      nd
    while ((nd = w.nextNode())) {
      if (!MONEY_RX.test(nd.nodeValue || '')) continue
      var el = nd.parentElement
      if (!el || el.closest('[data-ozk-np]')) continue
      hide(el.closest('.flex.justify-between') || el)
    }
    return hid
  }
  async function noPriceOpen() {
    if (!APP) return toast('Önce bir proje açın')
    docClose()
    var sh = await ensureQuote()
    if (!sh) return toast('Teklif sayfası açılamadı')
    var lang = docLang()
    DOC.kind = 'draw'
    DOC.title = docFileName((PDF_WORD[quoteLang()] || PDF_WORD.EN)[2])
    document.documentElement.classList.add('ozk-np')
    DOC.npTitle = DOC_L[lang][23]
    npMark()
    DOC.timer = setInterval(npMark, 800) // teklif yeniden çizilirse fiyatlar geri gelmesin
    var b = document.createElement('div')
    b.id = 'ozk-npbar'
    b.innerHTML = '<b>📐 Fiyatsız çizim</b><span>Teklifin fiyatsız hâli · dil: ' + esc(quoteLang()) + '</span><button data-dp>🖨 Yazdır / PDF</button><button data-dx>✕ Kapat</button>'
    document.body.appendChild(b)
    b.querySelector('[data-dp]').onclick = docPrint
    b.querySelector('[data-dx]').onclick = docClose
    window.scrollTo(0, 0)
  }
  /* ---- C4 Proforma fatura: calcTotals (teklifle aynı hesap) — satır ve toplamlar olduğu gibi */
  async function proformaOpen() {
    if (!APP) return toast('Önce bir proje açın')
    var pr = APP.getProject(),
      cat = APP.getCatalog(),
      st = APP.getSettings() || {}
    if (!(pr.positions || []).length) return toast('Projede poz yok')
    // v13.151: proje bir ERP kartına bağlıysa kartın bilgileri boş alıcı alanlarına gelir
    if (pr.customer && pr.customer.erpId) {
      try {
        await cardSync(pr.id, pr.customer.erpId)
        pr = APP.getProject()
      } catch (e) {}
    }
    var c = pr.commercial || {},
      cur = c.currency || 'EUR',
      cu = pr.customer || {},
      co = st.company || {}
    var lang = docLang(),
      L = DOC_L[lang],
      P = i18nPrep(quoteLang())
    var t = OZKV.calcTotals(pr.positions, cat, c, st, pr.priceOverrides || {})
    // şartlar: teklif sayfasındaki şartlar kutusu (teklif dilinde, zaten çevrilmiş)
    var terms = ''
    var sh = await ensureQuote()
    if (sh) {
      var blk = Array.prototype.slice.call(sh.children).filter(function (x) {
        return x.classList.contains('border-t-2') && x.classList.contains('grid')
      })[0]
      var col = blk && blk.firstElementChild
      var tb = col && col.firstElementChild
      if (tb && !MONEY_RX.test(tb.textContent || '')) {
        var cl = tb.cloneNode(true)
        cl.removeAttribute('class')
        terms = cl.innerHTML
      }
    }
    function tr(s) {
      return P ? i18nText(s, P) : s
    }
    function fm(v) {
      return OZKV.fmt(v, cur, cat)
    }
    var today = new Date(),
      until = new Date(today.getTime() + (+c.validityDays || 30) * 864e5)
    var rows = (t.lines || [])
      .map(function (l, i) {
        var p = l.pos || pr.positions[i] || {}
        var se = (cat.series || {})[p.series] || {}
        var ci = (cat.colors || {})[p.color] || {},
          co2 = (cat.colors || {})[p.colorOutside || p.color] || {}
        var col = ci.name && co2.name && ci.name !== co2.name ? ci.name + ' / ' + co2.name : ci.name || ''
        var d1 = [p.title || '', String(se.name || se.shortName || '').replace(/\s*\(.*$/, '')].filter(Boolean).join(' — ')
        var d2 = [p.width && p.height ? p.width + ' × ' + p.height + ' mm' : '', col].filter(Boolean).join(' · ')
        return (
          '<tr><td class="c">' + esc(posLabel(p, i)) + '</td><td><b>' + esc(tr(d1)) + '</b><small>' + esc(tr(d2)) + '</small></td><td class="r">' + esc(String(p.qty || 1)) + '</td><td class="r">' + fm(l.priceUnit) + '</td><td class="r">' + fm(l.priceLine) + '</td></tr>'
        )
      })
      .join('')
    function row(lbl, v, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(lbl) + '</td><td class="r">' + v + '</td></tr>'
    }
    var tot =
      row(L[10], fm(t.products)) +
      (t.packaging ? row(L[11], fm(t.packaging)) : '') +
      (t.pallet ? row(L[12], fm(t.pallet)) : '') +
      (piSplit(t).customs ? row(piT(lang).customs, fm(piSplit(t).customs)) : '') +
      (piSplit(t).freight ? row(L[13], fm(piSplit(t).freight)) : '') +
      (t.installation ? row(L[14], fm(t.installation)) : '') +
      (t.subtotal !== t.products ? row(L[15], fm(t.subtotal)) : '') +
      (t.discount ? row(L[16] + (c.discountPercent ? ' (%' + c.discountPercent + ')' : ''), '− ' + fm(t.discount)) : '') +
      row(L[17] + ' (%' + (+c.vatPercent || 0) + ')', fm(t.vat)) +
      row(L[18], fm(t.grand), 'g')
    var no = 'PI-' + (pr.quoteNo || today.toISOString().slice(2, 10).replace(/-/g, ''))
    var html =
      '<div class="ozk-doc-page" dir="' + (lang === 'AR' ? 'rtl' : 'ltr') + '" lang="' + lang.toLowerCase() + '">' +
      '<div class="ozk-doc-h"><div><b>' + esc(co.name || 'ÖZKANOĞLU') + '</b><small>' + esc(co.legalName || '') + '</small></div><div class="r"><b>' + esc(L[0]) + '</b><small>' +
      esc(L[1]) + ': <b>' + esc(no) + '</b><br>' + esc(L[2]) + ': ' + esc(docDate(today, lang)) + '<br>' + esc(L[3]) + ': ' + esc(docDate(until, lang)) + '</small></div></div>' +
      '<div class="ozk-doc-parties"><div><i>' + esc(L[4]) + '</i><b>' + esc(co.legalName || co.name || '') + '</b><span>' + esc(co.address || '') + '</span><span>' + esc([co.phone, co.email, co.web].filter(Boolean).join(' · ')) + '</span></div>' +
      '<div><i>' + esc(L[5]) + '</i><b>' + esc(cu.company || cu.name || '') + '</b>' + (cu.company && cu.name ? '<span>' + esc(cu.name) + '</span>' : '') + '<span>' + esc([cu.address, cu.country].filter(Boolean).join(', ')) + '</span><span>' + esc([cu.phone, cu.email].filter(Boolean).join(' · ')) + '</span></div></div>' +
      '<table class="ozk-doc-t ozk-pi"><thead><tr><th>#</th><th>' + esc(L[6]) + '</th><th class="r">' + esc(L[7]) + '</th><th class="r">' + esc(L[8]) + '</th><th class="r">' + esc(L[9]) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="ozk-doc-foot"><div class="ozk-doc-terms">' +
      (c.incoterm && !terms ? '<p><b>Incoterms®:</b> ' + esc(c.incoterm + (c.incotermPlace ? ' — ' + c.incotermPlace : '')) + '</p>' : '') +
      '<p><b>' + esc(L[22]) + ':</b> ' + esc(String(Math.round((t.totalArea || 0) * 100) / 100).replace('.', lang === 'EN' ? '.' : ',')) + ' m² · ' + esc(String(Math.round(t.totalWeightKg || 0))) + ' kg</p>' +
      (terms ? '<div class="ozk-doc-tb">' + terms + '</div>' : '') +
      '<div class="ozk-doc-bank"><b>' + esc(L[20]) + '</b><span>' + esc(co.bankName || '') + '</span><span>' + esc(co.bankAccountName || '') + '</span><span class="m">IBAN (' + esc(cur) + '): ' + esc(co.iban || '') + (co.swift ? ' · SWIFT: ' + esc(co.swift) : '') + '</span></div>' +
      '</div><table class="ozk-doc-tot">' + tot + '</table></div>' +
      '<div class="ozk-doc-sign"><span>' + esc(L[21]) + '</span></div></div>'
    docOpen('pi', docFileName('PROFORMA-' + no), html)
  }
  /* ---- v13.143 Satın alma proforması (kullanıcı 10.12: online linkte "satın almak istiyorum" → onay → imza → proforma; şablon:
     Tarık'ın PROFORMA FATURA Excel'i). Yalnız OKUR: calcTotals olduğu gibi; nakliyenin 100 €'su "Türkiye Gümrük Beyannamesi Ücreti"
     satırına ayrılır (kullanıcı: "gümrükleme tutarını nakliyenin içinden 100 euro olarak düş"), toplam aynı kalır. */
  var PI_CUSTOMS = 100 // € taban (calcTotals EUR tabanında; OZKV.fmt para birimine çevirir)
  function piSplit(t) {
    var f = +(t && t.freight) || 0
    return f >= PI_CUSTOMS ? { freight: f - PI_CUSTOMS, customs: PI_CUSTOMS } : { freight: f, customs: 0 }
  }
  var PI_K = ['customs', 'rep', 'company', 'showroom', 'factory', 'phone', 'mail', 'contact', 'country', 'address', 'product', 'dims', 'origin', 'payment', 'payVal', 'prod', 'prodVal', 'deliv', 'dest', 'gtip', 'bankHdr', 'accName', 'bank', 'bankAddr', 'transfer', 'tech', 'profile', 'color', 'hw', 'glass', 'fly', 'shut', 'rules', 'inc', 'exc', 'approved', 'excItem', 'de', 'tr']
  var PI_TX = {
    TR: ['Türkiye Gümrük Beyannamesi Ücreti', 'Satış Temsilcisi', 'Şirket', 'Showroom Adresi', 'Fabrika Adresi', 'Telefon', 'E-posta', 'İlgili Kişi', 'Ülke', 'Adres', 'Ürün', 'Ölçüler (mm)', 'Ürünlerin Menşei ve Markası', 'Ödeme', '%100 peşin, banka havalesi', 'Üretim Süresi', '7–9 hafta (cam, profil ve aksesuar tedarikine göre değişebilir)', 'Teslimat Şartları', 'Varış Ülkesi', 'GTİP', 'ÖDEME ŞEKLİ', 'Hesap adı', 'Banka', 'Banka adresi', '%100 HAVALE (Gönderimden önce hesabın kapanması şarttır.)', 'TEKNİK ÖZELLİKLER', 'Profil', 'Profil Rengi', 'Aksesuar', 'Cam', 'Sineklik', 'Panjur', 'ŞİRKET KURALLARI', 'FİYATA DAHİL OLANLAR', 'FİYATA DAHİL OLMAYANLAR', 'ONAYLAYAN', 'Varış ülkesindeki vergiler', 'Almanya', 'Türkiye'],
    EN: ['Turkish customs declaration fee', 'Sales representative', 'Company', 'Showroom address', 'Factory address', 'Phone', 'Email', 'Contact person', 'Country', 'Address', 'Product', 'Dimensions (mm)', 'Origin & brand of products', 'Payment', '100% in advance by bank transfer', 'Production time', '7–9 weeks (may vary with glass, profile and hardware supply)', 'Delivery terms', 'Destination country', 'HS code', 'PAYMENT METHOD', 'Account name', 'Bank', 'Bank address', '100% TRANSFER (The full amount must be paid before shipment.)', 'TECHNICAL SPECIFICATIONS', 'Profile', 'Profile color', 'Hardware', 'Glass', 'Insect screen', 'Roller shutter', 'COMPANY TERMS', 'INCLUDED IN THE PRICE', 'NOT INCLUDED IN THE PRICE', 'APPROVED BY', 'Taxes in the destination country', 'Germany', 'Türkiye'],
    DE: ['Türkische Zollanmeldung', 'Vertriebsmitarbeiter', 'Firma', 'Showroom-Adresse', 'Werksadresse', 'Telefon', 'E-Mail', 'Ansprechpartner', 'Land', 'Adresse', 'Produkt', 'Maße (mm)', 'Herkunft & Marke', 'Zahlung', '100 % Vorkasse per Banküberweisung', 'Produktionszeit', '7–9 Wochen (abhängig von Glas-, Profil- und Beschlaglieferung)', 'Lieferbedingungen', 'Bestimmungsland', 'Zolltarifnummer (HS)', 'ZAHLUNGSWEISE', 'Kontoinhaber', 'Bank', 'Bankadresse', '100 % ÜBERWEISUNG (Der Betrag muss vor dem Versand vollständig bezahlt sein.)', 'TECHNISCHE DATEN', 'Profil', 'Profilfarbe', 'Beschlag', 'Glas', 'Insektenschutz', 'Rollladen', 'GESCHÄFTSBEDINGUNGEN', 'IM PREIS ENTHALTEN', 'NICHT IM PREIS ENTHALTEN', 'FREIGEGEBEN VON', 'Steuern im Bestimmungsland', 'Deutschland', 'Türkei'],
    FR: ['Déclaration en douane (Turquie)', 'Commercial', 'Société', 'Adresse du showroom', "Adresse de l'usine", 'Téléphone', 'E-mail', 'Contact', 'Pays', 'Adresse', 'Produit', 'Dimensions (mm)', 'Origine et marque', 'Paiement', '100 % à la commande par virement', 'Délai de fabrication', '7 à 9 semaines (selon l’approvisionnement en vitrage, profilés et quincaillerie)', 'Conditions de livraison', 'Pays de destination', 'Code SH', 'MODE DE PAIEMENT', 'Titulaire du compte', 'Banque', 'Adresse de la banque', 'VIREMENT 100 % (Le montant doit être réglé avant l’expédition.)', 'CARACTÉRISTIQUES TECHNIQUES', 'Profilé', 'Couleur du profilé', 'Quincaillerie', 'Vitrage', 'Moustiquaire', 'Volet roulant', 'CONDITIONS DE LA SOCIÉTÉ', 'INCLUS DANS LE PRIX', 'NON INCLUS DANS LE PRIX', 'APPROUVÉ PAR', 'Taxes du pays de destination', 'Allemagne', 'Turquie'],
    NL: ['Douaneaangifte Turkije', 'Vertegenwoordiger', 'Bedrijf', 'Adres showroom', 'Adres fabriek', 'Telefoon', 'E-mail', 'Contactpersoon', 'Land', 'Adres', 'Product', 'Afmetingen (mm)', 'Herkomst en merk', 'Betaling', '100% vooraf per bankoverschrijving', 'Productietijd', '7–9 weken (afhankelijk van levering van glas, profielen en beslag)', 'Leveringsvoorwaarden', 'Land van bestemming', 'GN-code (HS)', 'BETAALWIJZE', 'Rekeninghouder', 'Bank', 'Adres bank', '100% OVERSCHRIJVING (Het volledige bedrag moet vóór verzending betaald zijn.)', 'TECHNISCHE SPECIFICATIES', 'Profiel', 'Profielkleur', 'Beslag', 'Glas', 'Horren', 'Rolluik', 'BEDRIJFSVOORWAARDEN', 'INBEGREPEN IN DE PRIJS', 'NIET INBEGREPEN IN DE PRIJS', 'GOEDGEKEURD DOOR', 'Belastingen in het land van bestemming', 'Duitsland', 'Turkije'],
    IT: ['Dichiarazione doganale (Turchia)', 'Referente commerciale', 'Azienda', 'Indirizzo showroom', 'Indirizzo stabilimento', 'Telefono', 'E-mail', 'Referente', 'Paese', 'Indirizzo', 'Prodotto', 'Misure (mm)', 'Origine e marca', 'Pagamento', '100% anticipato tramite bonifico', 'Tempi di produzione', '7–9 settimane (in base alla fornitura di vetro, profili e ferramenta)', 'Condizioni di consegna', 'Paese di destinazione', 'Codice HS', 'MODALITÀ DI PAGAMENTO', 'Intestatario', 'Banca', 'Indirizzo banca', 'BONIFICO 100% (L’importo deve essere pagato prima della spedizione.)', 'CARATTERISTICHE TECNICHE', 'Profilo', 'Colore profilo', 'Ferramenta', 'Vetro', 'Zanzariera', 'Tapparella', 'CONDIZIONI AZIENDALI', 'INCLUSO NEL PREZZO', 'NON INCLUSO NEL PREZZO', 'APPROVATO DA', 'Tasse nel paese di destinazione', 'Germania', 'Turchia'],
    RU: ['Таможенная декларация (Турция)', 'Менеджер по продажам', 'Компания', 'Адрес шоурума', 'Адрес завода', 'Телефон', 'Эл. почта', 'Контактное лицо', 'Страна', 'Адрес', 'Изделие', 'Размеры (мм)', 'Происхождение и бренд', 'Оплата', '100% предоплата банковским переводом', 'Срок производства', '7–9 недель (зависит от поставок стекла, профиля и фурнитуры)', 'Условия поставки', 'Страна назначения', 'Код ТН ВЭД (HS)', 'СПОСОБ ОПЛАТЫ', 'Получатель', 'Банк', 'Адрес банка', 'ПЕРЕВОД 100% (Оплата должна быть полностью произведена до отгрузки.)', 'ТЕХНИЧЕСКИЕ ХАРАКТЕРИСТИКИ', 'Профиль', 'Цвет профиля', 'Фурнитура', 'Стекло', 'Москитная сетка', 'Рольставни', 'УСЛОВИЯ КОМПАНИИ', 'ВКЛЮЧЕНО В ЦЕНУ', 'НЕ ВКЛЮЧЕНО В ЦЕНУ', 'УТВЕРДИЛ', 'Налоги в стране назначения', 'Германия', 'Турция'],
    AR: ['رسوم البيان الجمركي (تركيا)', 'مندوب المبيعات', 'الشركة', 'عنوان صالة العرض', 'عنوان المصنع', 'الهاتف', 'البريد الإلكتروني', 'الشخص المسؤول', 'الدولة', 'العنوان', 'المنتج', 'الأبعاد (مم)', 'المنشأ والعلامة التجارية', 'الدفع', '100% مقدماً بتحويل بنكي', 'مدة التصنيع', '7–9 أسابيع (قد تختلف حسب توريد الزجاج والبروفيل والإكسسوارات)', 'شروط التسليم', 'بلد الوصول', 'رمز النظام المنسق (HS)', 'طريقة الدفع', 'اسم الحساب', 'البنك', 'عنوان البنك', 'تحويل 100% (يجب سداد المبلغ بالكامل قبل الشحن.)', 'المواصفات الفنية', 'البروفيل', 'لون البروفيل', 'الإكسسوارات', 'الزجاج', 'شبك الحشرات', 'الشيش الدوار', 'شروط الشركة', 'مشمول في السعر', 'غير مشمول في السعر', 'اعتمد من', 'الضرائب في بلد الوصول', 'ألمانيا', 'تركيا'],
    ES: ['Declaración de aduanas (Turquía)', 'Representante de ventas', 'Empresa', 'Dirección del showroom', 'Dirección de fábrica', 'Teléfono', 'Correo electrónico', 'Persona de contacto', 'País', 'Dirección', 'Producto', 'Medidas (mm)', 'Origen y marca', 'Pago', '100% por adelantado mediante transferencia', 'Plazo de fabricación', '7–9 semanas (según el suministro de vidrio, perfiles y herrajes)', 'Condiciones de entrega', 'País de destino', 'Código HS', 'FORMA DE PAGO', 'Titular', 'Banco', 'Dirección del banco', 'TRANSFERENCIA 100% (El importe debe estar pagado antes del envío.)', 'ESPECIFICACIONES TÉCNICAS', 'Perfil', 'Color del perfil', 'Herrajes', 'Vidrio', 'Mosquitera', 'Persiana', 'CONDICIONES DE LA EMPRESA', 'INCLUIDO EN EL PRECIO', 'NO INCLUIDO EN EL PRECIO', 'APROBADO POR', 'Impuestos en el país de destino', 'Alemania', 'Turquía'],
    PT: ['Declaração aduaneira (Turquia)', 'Representante comercial', 'Empresa', 'Morada do showroom', 'Morada da fábrica', 'Telefone', 'E-mail', 'Pessoa de contacto', 'País', 'Morada', 'Produto', 'Medidas (mm)', 'Origem e marca', 'Pagamento', '100% antecipado por transferência bancária', 'Prazo de produção', '7–9 semanas (conforme o fornecimento de vidro, perfis e ferragens)', 'Condições de entrega', 'País de destino', 'Código SH', 'FORMA DE PAGAMENTO', 'Titular', 'Banco', 'Morada do banco', 'TRANSFERÊNCIA 100% (O valor deve estar pago antes do envio.)', 'ESPECIFICAÇÕES TÉCNICAS', 'Perfil', 'Cor do perfil', 'Ferragens', 'Vidro', 'Rede mosquiteira', 'Estore', 'CONDIÇÕES DA EMPRESA', 'INCLUÍDO NO PREÇO', 'NÃO INCLUÍDO NO PREÇO', 'APROVADO POR', 'Impostos no país de destino', 'Alemanha', 'Turquia'],
  }
  // şirket kuralları (şablondaki 9 madde; 2. madde nakliyeye göre) + fiyata dahil olanlar [gümrük, paketleme, nakliye]
  var PI_RULES = {
    TR: [['Fiyata paketleme ve Türkiye gümrük işlemleri dahildir.', 'Fiyata nakliye dahildir.', 'Fiyata nakliye dahil değildir.', 'Fiyata karşı ülkede ödenecek vergiler dahil değildir.', 'İstenirse Özkanoğlu alıcı için nakliye fiyat araştırması yapabilir.', 'Standart üretim süresi 7–9 haftadır; küresel tedarik zincirinde oluşabilecek durumlara göre değişebilir.', 'Üretim süresi ödemenin yapıldığı gün başlar.', 'Ödeme yapılmadan nakliye yapılmaz. Özkanoğlu, ödeme tamamlanmadan sipariş veya yükleme yapılmasından sorumlu değildir.', 'Alıcı tarafından imzalanmamış veya kaşelenmemiş proformalar resmî nitelik taşımaz.', 'Alıcı, bu proformayı onaylayarak bu kuralları kabul etmiş sayılır.'], ['Türkiye gümrük işlemleri', 'Paketleme', 'Nakliye']],
    EN: [['Packaging and Turkish customs clearance are included in the price.', 'Freight is included in the price.', 'Freight is not included in the price.', 'Taxes and duties payable in the destination country are not included.', 'On request, Özkanoğlu can get freight quotes for the buyer.', 'Standard production time is 7–9 weeks; it may vary with global supply-chain conditions.', 'Production time starts on the day payment is received.', 'Nothing is shipped before payment. Özkanoğlu is not responsible for orders or loading before payment is complete.', 'Proformas not signed or stamped by the buyer have no official validity.', 'By approving this proforma, the buyer accepts these terms.'], ['Turkish customs clearance', 'Packaging', 'Freight']],
    DE: [['Verpackung und türkische Zollabfertigung sind im Preis enthalten.', 'Fracht ist im Preis enthalten.', 'Fracht ist nicht im Preis enthalten.', 'Steuern und Abgaben im Bestimmungsland sind nicht enthalten.', 'Auf Wunsch holt Özkanoğlu Frachtangebote für den Käufer ein.', 'Die Standard-Produktionszeit beträgt 7–9 Wochen; sie kann je nach globaler Lieferkette abweichen.', 'Die Produktionszeit beginnt am Tag des Zahlungseingangs.', 'Ohne Zahlung erfolgt kein Versand. Özkanoğlu haftet nicht für Bestellungen oder Verladungen vor vollständiger Zahlung.', 'Vom Käufer nicht unterschriebene oder gestempelte Proformas sind nicht verbindlich.', 'Mit der Freigabe dieser Proforma akzeptiert der Käufer diese Bedingungen.'], ['Türkische Zollabfertigung', 'Verpackung', 'Fracht']],
    FR: [["L'emballage et le dédouanement en Turquie sont inclus dans le prix.", 'Le transport est inclus dans le prix.', "Le transport n'est pas inclus dans le prix.", 'Les taxes et droits du pays de destination ne sont pas inclus.', "Sur demande, Özkanoğlu peut obtenir des devis de transport pour l'acheteur.", 'Le délai de fabrication standard est de 7 à 9 semaines ; il peut varier selon la chaîne d’approvisionnement mondiale.', 'Le délai de fabrication commence le jour du paiement.', "Aucune expédition sans paiement. Özkanoğlu n'est pas responsable des commandes ou chargements effectués avant le paiement complet.", "Les proformas non signées ou non tamponnées par l'acheteur n'ont aucune valeur officielle.", "En approuvant cette proforma, l'acheteur accepte ces conditions."], ['Dédouanement en Turquie', 'Emballage', 'Transport']],
    NL: [['Verpakking en Turkse douaneafhandeling zijn inbegrepen in de prijs.', 'Vracht is inbegrepen in de prijs.', 'Vracht is niet inbegrepen in de prijs.', 'Belastingen en heffingen in het land van bestemming zijn niet inbegrepen.', 'Op verzoek kan Özkanoğlu vrachtoffertes voor de koper opvragen.', 'De standaard productietijd is 7–9 weken; deze kan variëren door de wereldwijde toeleveringsketen.', 'De productietijd begint op de dag van betaling.', 'Zonder betaling wordt niet verzonden. Özkanoğlu is niet verantwoordelijk voor bestellingen of laden vóór volledige betaling.', "Proforma's die niet door de koper zijn ondertekend of gestempeld, zijn niet officieel geldig.", 'Door deze proforma goed te keuren, aanvaardt de koper deze voorwaarden.'], ['Turkse douaneafhandeling', 'Verpakking', 'Vracht']],
    IT: [["Imballo e sdoganamento in Turchia sono inclusi nel prezzo.", 'Il trasporto è incluso nel prezzo.', 'Il trasporto non è incluso nel prezzo.', 'Tasse e dazi del paese di destinazione non sono inclusi.', "Su richiesta, Özkanoğlu può richiedere preventivi di trasporto per l'acquirente.", 'Il tempo di produzione standard è di 7–9 settimane; può variare in base alla catena di fornitura globale.', 'Il periodo di produzione inizia il giorno del pagamento.', 'Nessuna spedizione senza pagamento. Özkanoğlu non è responsabile di ordini o carichi effettuati prima del pagamento completo.', "Le proforma non firmate o timbrate dall'acquirente non hanno valore ufficiale.", "Approvando questa proforma, l'acquirente accetta queste condizioni."], ['Sdoganamento in Turchia', 'Imballo', 'Trasporto']],
    RU: [['Упаковка и таможенное оформление в Турции включены в цену.', 'Доставка включена в цену.', 'Доставка не включена в цену.', 'Налоги и пошлины страны назначения не включены.', 'По запросу Özkanoğlu может запросить для покупателя стоимость доставки.', 'Стандартный срок производства — 7–9 недель; он может меняться из-за мировой цепочки поставок.', 'Срок производства начинается со дня оплаты.', 'Без оплаты отгрузка не производится. Özkanoğlu не несёт ответственности за заказы или погрузку до полной оплаты.', 'Проформы, не подписанные или не заверенные печатью покупателя, не имеют официальной силы.', 'Утверждая эту проформу, покупатель принимает данные условия.'], ['Таможенное оформление в Турции', 'Упаковка', 'Доставка']],
    AR: [['السعر يشمل التغليف والتخليص الجمركي في تركيا.', 'السعر يشمل الشحن.', 'السعر لا يشمل الشحن.', 'السعر لا يشمل الضرائب والرسوم في بلد الوصول.', 'عند الطلب، يمكن لشركة Özkanoğlu الحصول على عروض أسعار الشحن للمشتري.', 'مدة التصنيع القياسية 7–9 أسابيع، وقد تتغير بحسب ظروف سلاسل التوريد العالمية.', 'تبدأ مدة التصنيع من يوم استلام الدفعة.', 'لا يتم الشحن قبل الدفع. شركة Özkanoğlu غير مسؤولة عن الطلبات أو التحميل قبل اكتمال الدفع.', 'الفواتير المبدئية غير الموقعة أو غير المختومة من المشتري ليست لها صفة رسمية.', 'بموافقة المشتري على هذه الفاتورة المبدئية يُعدّ قابلاً لهذه الشروط.'], ['التخليص الجمركي في تركيا', 'التغليف', 'الشحن']],
    ES: [['El embalaje y el despacho de aduanas en Turquía están incluidos en el precio.', 'El flete está incluido en el precio.', 'El flete no está incluido en el precio.', 'Los impuestos y aranceles del país de destino no están incluidos.', 'A petición, Özkanoğlu puede solicitar cotizaciones de flete para el comprador.', 'El plazo de fabricación estándar es de 7–9 semanas; puede variar según la cadena de suministro global.', 'El plazo de fabricación comienza el día del pago.', 'No se realiza ningún envío sin pago. Özkanoğlu no se responsabiliza de pedidos o cargas realizados antes del pago completo.', 'Las proformas no firmadas o selladas por el comprador no tienen validez oficial.', 'Al aprobar esta proforma, el comprador acepta estas condiciones.'], ['Despacho de aduanas en Turquía', 'Embalaje', 'Flete']],
    PT: [['A embalagem e o desalfandegamento na Turquia estão incluídos no preço.', 'O frete está incluído no preço.', 'O frete não está incluído no preço.', 'Impostos e taxas no país de destino não estão incluídos.', 'A pedido, a Özkanoğlu pode obter cotações de frete para o comprador.', 'O prazo de produção padrão é de 7–9 semanas; pode variar conforme a cadeia de abastecimento global.', 'O prazo de produção começa no dia do pagamento.', 'Não há envio sem pagamento. A Özkanoğlu não se responsabiliza por encomendas ou cargas antes do pagamento completo.', 'Proformas não assinadas ou carimbadas pelo comprador não têm validade oficial.', 'Ao aprovar esta proforma, o comprador aceita estas condições.'], ['Desalfandegamento na Turquia', 'Embalagem', 'Frete']],
  }
  function piT(lang) {
    var a = PI_TX[lang] || PI_TX.EN,
      o = {}
    PI_K.forEach(function (k, i) {
      o[k] = a[i]
    })
    return o
  }
  var PI_TAX = { TR: 'Vergi No', EN: 'Tax ID / VAT', DE: 'USt-IdNr.', FR: 'N° TVA', NL: 'Btw-nummer', IT: 'Partita IVA', RU: 'ИНН / VAT', AR: 'الرقم الضريبي', ES: 'NIF / IVA', PT: 'NIF / IVA' }
  var PI_ADDR = {
    showroom: 'Prof. Dr. Ahmet Taner Kışlalı Mah. Alacaatlı Cad. Anchor İş Merkezi No: 18 B-2 Çankaya / ANKARA / TÜRKİYE',
    factory: 'Buğday Pazarı Mah. Şehit Abdulkadir Acar Sok. No: 8-A Merkez / ÇANKIRI / TÜRKİYE',
    bank: 'Cumhuriyet Mah. Elif Cad. No: 30E, 18100 Çankırı Merkez / ÇANKIRI / TÜRKİYE',
  }
  // Online link kopyasının sonuna eklenen proforma (müşteri sayfası yalnız satın alma onaylanınca gösterir; aksi hâlde sunucu çıkarır)
  function piShareHTML() {
    if (!APP) return ''
    try {
      var pr = APP.getProject(),
        cat = APP.getCatalog(),
        st = APP.getSettings() || {}
      if (!pr || !(pr.positions || []).length) return ''
      var c = pr.commercial || {},
        cur = c.currency || 'EUR',
        cu = pr.customer || {},
        co = st.company || {}
      var lang = docLang(),
        L = DOC_L[lang],
        T = piT(lang),
        R = PI_RULES[lang] || PI_RULES.EN,
        P = i18nPrep(quoteLang())
      var t = OZKV.calcTotals(pr.positions, cat, c, st, pr.priceOverrides || {})
      var sp = piSplit(t)
      function tr(s) {
        s = String(s == null ? '' : s)
        return P && s ? i18nText(s, P) : s
      }
      function fm(v) {
        return OZKV.fmt(v, cur, cat)
      }
      function sname(se) {
        return String(se.shortName || se.name || '').replace(/\s*\(.*$/, '')
      }
      var today = new Date()
      var no = 'PI-' + (pr.quoteNo || today.toISOString().slice(2, 10).replace(/-/g, ''))
      var used = {},
        colors = [],
        glasses = [],
        alu = false,
        pvc = false,
        fly = false,
        shut = false
      function addU(a, v) {
        if (v && a.indexOf(v) < 0) a.push(v)
      }
      var rows = (t.lines || [])
        .map(function (l, i) {
          var p = l.pos || pr.positions[i] || {}
          var se = (cat.series || {})[p.series] || {}
          var ci = (cat.colors || {})[p.color] || {},
            co2 = (cat.colors || {})[p.colorOutside || p.color] || {}
          var col = ci.name && co2.name && ci.name !== co2.name ? ci.name + ' / ' + co2.name : ci.name || ''
          ;[p.series].concat((p.coupledUnits || []).map(function (u) { return u && u.series })).forEach(function (k) {
            if (k) used[k] = 1
          })
          if (se.isAluPanelDoor) alu = true
          else pvc = true
          addU(colors, col)
          var g = (cat.glasses || {})[p.glass]
          addU(glasses, g && g.name)
          if (p.flyscreen && p.flyscreen.type && p.flyscreen.type !== 'NONE') fly = true
          if (p.shutter && (p.shutter.enabled || (p.shutter.type && p.shutter.type !== 'NONE' && p.shutter.enabled !== false))) shut = true
          var d1 = [sname(se), p.title || ''].filter(Boolean).join(' — ')
          return (
            '<tr><td class="c">' + esc(posLabel(p, i)) + '</td><td><b>' + esc(tr(d1)) + '</b>' + (col ? '<small>' + esc(tr(col)) + '</small>' : '') + '</td><td class="c">' +
            esc(p.width && p.height ? p.width + ' × ' + p.height : '') + '</td><td class="r">' + esc(String(p.qty || 1)) + '</td><td class="r">' + fm(l.priceUnit) + '</td><td class="r">' + fm(l.priceLine) + '</td></tr>'
          )
        })
        .join('')
      function row(lbl, v, cls) {
        return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + esc(lbl) + '</td><td class="r">' + v + '</td></tr>'
      }
      var tot =
        row(L[10], fm(t.products)) +
        (t.packaging ? row(L[11], fm(t.packaging)) : '') +
        (t.pallet ? row(L[12], fm(t.pallet)) : '') +
        (sp.customs ? row(T.customs, fm(sp.customs)) : '') +
        (sp.freight ? row(L[13], fm(sp.freight)) : '') +
        (t.installation ? row(L[14], fm(t.installation)) : '') +
        (t.discount ? row(L[15], fm(t.subtotal)) + row(L[16] + (c.discountPercent ? ' (%' + c.discountPercent + ')' : ''), '− ' + fm(t.discount)) : '') +
        (+c.vatPercent ? row(L[17] + ' (%' + (+c.vatPercent || 0) + ')', fm(t.vat)) : '') +
        row(L[18], fm(t.grand), 'g')
      var keys = Object.keys(used)
      var brands = [],
        origin = []
      keys.forEach(function (k) {
        var s = (cat.series || {})[k] || {}
        var b = String(s.brand || '').trim()
        var o = /REHAU/i.test(b) ? T.de : T.tr
        addU(origin, o + (b ? ' — ' + b : ''))
        addU(brands, hwBrandSeries(pr, cat, k, s.hardwareBrand || ''))
      })
      function kv(a) {
        return a
          .filter(function (r) {
            return r[1]
          })
          .map(function (r) {
            return '<tr><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>'
          })
          .join('')
      }
      var hasFr = !!t.freight
      var ruleList = [R[0][0], hasFr ? R[0][1] : R[0][2]].concat(R[0].slice(3))
      var incl = [R[1][0], R[1][1]].concat(hasFr ? [R[1][2]] : [])
      var dash = lang === 'AR' ? 'rtl' : 'ltr'
      var inco = c.incoterm ? c.incoterm + (c.incotermPlace ? ' — ' + c.incotermPlace : '') : ''
      return (
        PI_OPEN + '<section class="oie-pi" data-oie-pi dir="' + dash + '" lang="' + lang.toLowerCase() + '">' +
        '<style>.oie-pi{break-before:page;page-break-before:always;background:#fff;color:#0f172a;font:11px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding:14mm 12mm;margin:24px auto 0;max-width:210mm;box-sizing:border-box;box-shadow:0 1px 4px rgba(15,23,42,.12)}' +
        '.oie-pi h2{margin:0;font-size:18px;letter-spacing:.06em;color:#002b5c}.oie-pi small{display:block;color:#475569}.oie-pi-h{display:flex;justify-content:space-between;gap:12px;border-bottom:2px solid #002b5c;padding-bottom:8px;margin-bottom:10px}.oie-pi-h b{font-size:15px;color:#002b5c}.oie-pi .r{text-align:right}[dir=rtl] .oie-pi .r{text-align:left}.oie-pi .c{text-align:center}' +
        '.oie-pi-p{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}.oie-pi-p>div{border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px}.oie-pi-p i{display:block;font-style:normal;font-weight:700;color:#002b5c;text-transform:uppercase;letter-spacing:.05em;margin-bottom:3px}' +
        '.oie-pi table{border-collapse:collapse;width:100%}.oie-pi-kv th{text-align:start;font-weight:600;color:#475569;padding:1px 8px 1px 0;width:38%;vertical-align:top}.oie-pi-kv td{padding:1px 0;vertical-align:top}' +
        '.oie-pi-t{margin:4px 0 8px}.oie-pi-t th{background:#002b5c;color:#fff;font-weight:600;padding:5px 6px;text-align:start}.oie-pi-t td{border-bottom:1px solid #e2e8f0;padding:4px 6px;vertical-align:top}.oie-pi-t td small{font-size:10px}' +
        '.oie-pi-tot{width:58%!important;margin-inline-start:auto;margin-bottom:10px}.oie-pi-tot td{padding:3px 6px;border-bottom:1px solid #e2e8f0}.oie-pi-tot tr.g td{background:#002b5c;color:#fff;font-weight:800;font-size:13px}' +
        '.oie-pi-g{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}.oie-pi-box{border:1px solid #cbd5e1;border-radius:6px;padding:6px 8px;break-inside:avoid}.oie-pi-box>b{display:block;color:#002b5c;letter-spacing:.05em;margin-bottom:3px}' +
        '.oie-pi-bank .m{font-family:ui-monospace,Consolas,monospace;font-weight:700}.oie-pi-bank em{display:block;font-style:normal;font-weight:700;color:#b45309;margin-top:4px}' +
        '.oie-pi ol{margin:0;padding-inline-start:20px;list-style:decimal}.oie-pi ol li{margin:1px 0;display:list-item}.oie-pi ul{margin:0;padding-inline-start:18px;list-style:disc}.oie-pi ul li{display:list-item}' +
        '.oie-pi-sig{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:12px;break-inside:avoid}.oie-pi-sig>div{border:1px solid #94a3b8;border-radius:6px;padding:6px 8px;min-height:34mm;display:flex;flex-direction:column}.oie-pi-sig i{font-style:normal;font-weight:700;color:#002b5c;letter-spacing:.05em}.oie-pi-sig .oie-sigbox{flex:1;min-height:20mm;display:flex;align-items:center;justify-content:center}.oie-pi-sig .oie-sigbox img{max-height:24mm;max-width:100%}.oie-pi-sig b{border-top:1px dashed #94a3b8;padding-top:3px}' +
        '.oie-pi-ant{display:block;width:100%;height:auto;margin:-4mm 0 8px}.oie-pi-antb{display:block;width:100%;height:auto;margin:14px 0 0;break-inside:avoid}' +
        '@media print{.oie-pi{box-shadow:none;margin:0;padding:0}}@media (max-width:640px){.oie-pi-p,.oie-pi-g,.oie-pi-sig{grid-template-columns:1fr}.oie-pi-tot{width:100%!important}}</style>' +
        // v13.148 antet (kullanıcı 10.12: "proformaya da antet koy"): üstte logo bandı, en altta adresler + logo — teklifteki görsellerle aynı
        (ASSETS.antet_ust ? '<img class="oie-pi-ant" alt="" src="' + ASSETS.antet_ust + '">' : '') +
        '<div class="oie-pi-h"><div><b>' + esc(co.name || 'ÖZKANOĞLU') + '</b><small>' + esc(co.legalName || '') + '</small></div><div class="r"><h2>' + esc(L[0]) + '</h2><small>' + esc(L[1]) + ': <b>' + esc(no) + '</b><br>' + esc(L[2]) + ': ' + esc(docDate(today, lang)) + '</small></div></div>' +
        '<div class="oie-pi-p"><div><i>' + esc(L[4]) + '</i><table class="oie-pi-kv">' +
        kv([
          [T.rep, esc(userName())],
          [T.company, esc(co.legalName || co.name || '')],
          [T.showroom, esc(PI_ADDR.showroom)],
          [T.factory, esc(PI_ADDR.factory)],
          [T.phone, esc(co.phone || '')],
          [T.mail, esc(co.email || '')],
        ]) +
        // v13.148 alıcı bilgileri (kullanıcı 10.12: "proformadaki şirket bilgilerini düzenleyebilelim … eksik yerleri müşteri kendi de girebilsin"):
        // her alan boş da olsa satırı basılır, data-oie-buyer ile işaretlenir → müşteri sayfası / ERP düzenler (vergi no eklendi)
        '</table></div><div><i>' + esc(L[5]) + '</i><table class="oie-pi-kv" data-oie-buyers>' +
        [
          ['company', T.company, cu.company],
          ['contact', T.contact, cu.name],
          ['country', T.country, cu.country],
          ['address', T.address, cu.address],
          ['tax', PI_TAX[lang] || PI_TAX.EN, cu.taxNo || cu.vat || ''],
          ['phone', T.phone, cu.phone],
          ['email', T.mail, cu.email],
        ]
          .map(function (r) {
            return '<tr><th>' + esc(r[1]) + '</th><td data-oie-buyer="' + r[0] + '">' + esc(r[2] || '') + '</td></tr>'
          })
          .join('') +
        '</table></div></div>' +
        '<table class="oie-pi-t"><thead><tr><th class="c">#</th><th>' + esc(T.product) + '</th><th class="c">' + esc(T.dims) + '</th><th class="r">' + esc(L[7]) + '</th><th class="r">' + esc(L[8]) + '</th><th class="r">' + esc(L[9]) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<table class="oie-pi-tot">' + tot + '</table>' +
        '<div class="oie-pi-g"><div class="oie-pi-box"><table class="oie-pi-kv">' +
        kv([
          [T.origin, esc(origin.join(' · '))],
          [T.payment, esc(T.payVal)],
          [L[22], esc(String(Math.round((t.totalArea || 0) * 100) / 100).replace('.', lang === 'EN' ? '.' : ',')) + ' m² · ' + esc(String(Math.round(t.totalWeightKg || 0))) + ' kg'],
          [T.prod, esc(T.prodVal)],
          [T.deliv, esc(inco)],
          [T.dest, esc(cu.country || '')],
          [T.gtip, esc('3925.2000.00.00 (' + (pvc ? 'X' : ' ') + ') PVC · 7610.1000.00.00 (' + (alu ? 'X' : ' ') + ') ALU')],
        ]) +
        '</table></div><div class="oie-pi-box oie-pi-bank" data-oie-bank><b>' + esc(T.bankHdr) + '</b><table class="oie-pi-kv">' +
        kv([
          [T.accName, esc(co.bankAccountName || co.legalName || '')],
          ['IBAN', '<span class="m">' + esc(co.iban || '') + '</span>'],
          ['SWIFT', '<span class="m">' + esc(co.swift || '') + '</span>'],
          [T.bank, esc(co.bankName || '')],
          [T.bankAddr, esc(PI_ADDR.bank)],
        ]) +
        '</table><em>' + esc(T.transfer) + '</em></div></div>' +
        '<div class="oie-pi-g"><div class="oie-pi-box"><b>' + esc(T.tech) + '</b><table class="oie-pi-kv">' +
        kv([
          [T.profile, esc(tr(keys.map(function (k) { var s = (cat.series || {})[k] || {}; return (s.brand ? s.brand + ' ' : '') + sname(s) }).join(' · ')))],
          [T.color, esc(tr(colors.join(' · ')))],
          [T.hw, esc(tr(brands.join(' · ')))],
          [T.glass, esc(tr(glasses.join(' · ')))],
          [T.fly, fly ? '✓' : ''],
          [T.shut, shut ? '✓' : ''],
        ]) +
        '</table></div><div class="oie-pi-box"><b>' + esc(T.inc) + '</b><ul>' + incl.map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') + '</ul><b style="margin-top:6px">' + esc(T.exc) + '</b><ul><li>' + esc(T.excItem) + '</li></ul></div></div>' +
        '<div class="oie-pi-box"><b>' + esc(T.rules) + '</b><ol>' + ruleList.map(function (x) { return '<li>' + esc(x) + '</li>' }).join('') + '</ol></div>' +
        '<div class="oie-pi-sig"><div data-oie-repsig><i>' + esc(T.approved) + ' — ' + esc(L[4]) + '</i><div class="oie-sigbox"></div><b data-oie-repname>' + esc(userName()) + '</b></div>' +
        '<div data-oie-custsig><i>' + esc(T.approved) + ' — ' + esc(L[5]) + '</i><div class="oie-sigbox"></div><b data-oie-custname>' + esc(cu.name || cu.company || '') + '</b></div></div>' +
        (ASSETS.antet_alt ? '<img class="oie-pi-antb" alt="" src="' + ASSETS.antet_alt + '">' : '') +
        '</section>' + PI_CLOSE
      )
    } catch (e) {
      return ''
    }
  }
  function currentTab() {
    var b = Array.prototype.slice.call(document.querySelectorAll('header button')).filter(function (x) {
      return /bg-ink-800|bg-brand|text-white shadow|aria-current/.test(x.className) && /Çizim|Müşteri|Maliyet|Optimizasyon|Şişecam|Katalog|Projeler/.test(x.innerText || '')
    })[0]
    return b ? (b.innerText || '').trim().split('\n')[0] : null
  }
  function clickTab(label) {
    clickNav(new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }
  function opts(obj, sel, filter) {
    return Object.keys(obj || {})
      .filter(function (k) {
        return !filter || filter(obj[k])
      })
      .map(function (k) {
        return '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + esc(obj[k].name || k) + '</option>'
      })
      .join('')
  }
  var HINGE_OPTS = function (v) {
    return ['right', 'left']
      .map(function (h) {
        return '<option value="' + h + '"' + (h === v ? ' selected' : '') + '>' + (h === 'right' ? 'Sağ' : 'Sol') + '</option>'
      })
      .join('')
  }
  function secRow(x) {
    return (
      '<div class="ozk-sec"><select data-st>' +
      SEC_TYPES.filter(function (t) {
        return t !== 'unknown'
      })
        .map(function (t) {
          return '<option value="' + t + '"' + (t === x.type ? ' selected' : '') + '>' + AI_TYPE_TR[t] + '</option>'
        })
        .join('') +
      '</select><input data-sw type="number" placeholder="gen. (oto)" value="' + esc(x.width_mm > 0 ? Math.round(x.width_mm) : '') + '"><select data-sh title="Menteşe">' + HINGE_OPTS(x.hinge || 'right') + '</select></div>'
    )
  }
  function aiConfirm(res, rows, prev) {
    var cat = PJ.catalog || {}
    var pj = res.project || {}
    var ser = matchSeries(cat, pj.profile_system) || (PJ.project && PJ.project.positions && PJ.project.positions[0] && PJ.project.positions[0].series) || 'PASIFIK_888'
    var cin = matchColor(cat, pj.color_inside) || 'WHITE'
    var cout = matchColor(cat, pj.color_outside) || cin
    var gl = matchGlass(cat, pj.glass, ser)
    var html =
      '<div class="ozk-ai-h"><b>✨ AI okuması — onay</b><button data-x>✕</button></div>' +
      ((res.warnings || []).length ? '<div class="ozk-ai-warn">' + res.warnings.map(esc).join('<br>') + '</div>' : '') +
      '<div class="ozk-ai-grid">' +
      '<label>Firma<input data-f="company" value="' + esc(res.customer && res.customer.company) + '"></label>' +
      '<label>Yetkili<input data-f="name" value="' + esc(res.customer && res.customer.name) + '"></label>' +
      '<label>Ülke<input data-f="country" value="' + esc(res.customer && res.customer.country) + '"></label>' +
      '<label>Proje adı<input data-f="pname" value="' + esc(pj.name) + '"></label>' +
      '<label>Profil sistemi <small>' + esc(pj.profile_system) + '</small><select data-f="series">' + opts(cat.series, ser, function (s) { return !s.kind || s.kind === 'casement' }) + '</select></label>' +
      '<label>Cam <small>' + esc(pj.glass) + '</small><select data-f="glass">' + opts(cat.glasses, gl, function (g) { return !g.panel }) + '</select></label>' +
      '<label>İç renk <small>' + esc(pj.color_inside) + '</small><select data-f="cin">' + opts(cat.colors, cin) + '</select></label>' +
      '<label>Dış renk <small>' + esc(pj.color_outside) + '</small><select data-f="cout">' + opts(cat.colors, cout) + '</select></label>' +
      '</div>' +
      (pj.notes ? '<div class="ozk-ai-note">📝 ' + esc(pj.notes) + '</div>' : '') +
      ((prev || []).length
        ? '<details class="ozk-ai-doc" open><summary>📄 Müşteri belgesi (ölçüleri buradan karşılaştırın)</summary><div class="ozk-ai-docs">' +
          prev
            .map(function (d) {
              return d.text
                ? '<pre>' + esc(d.text) + '</pre>'
                : d.pdf
                  ? '<iframe src="' + d.url + '" title="' + esc(d.name) + '"></iframe>'
                  : '<a href="' + d.url + '" target="_blank"><img src="' + d.url + '" alt="' + esc(d.name) + '"></a>'
            })
            .join('') +
          '</div></details>'
        : '') +
      '<div class="ozk-ai-tw"><table class="ozk-ai-t"><thead><tr><th></th><th>Poz</th><th>Açıklama</th><th>Adet</th><th>Genişlik</th><th>Yükseklik</th><th>Açılım / bölmeler</th><th>Panjur</th><th>Sineklik</th><th>Kaynak / Uyarı</th><th>Onay</th></tr></thead><tbody>' +
      rows
        .map(function (r, i) {
          var p = r.p
          if (!p) return '<tr class="bad"><td colspan="11">⚠ ' + esc(r.issues.join(' · ')) + '</td></tr>'
          var bad = r.issues.length > 0
          return (
            '<tr data-i="' + i + '" class="' + (bad ? 'bad' : '') + '"><td><input type="checkbox" data-use checked></td>' +
            '<td>' + esc(p.ref) + '</td><td><input data-c="title" value="' + esc(p.title) + '"></td>' +
            '<td><input data-c="qty" type="number" min="1" value="' + esc(p.qty || 1) + '" style="width:54px"></td>' +
            '<td><input data-c="w" type="number" value="' + esc(p.width_mm == null ? '' : Math.round(p.width_mm)) + '" style="width:74px"></td>' +
            '<td><input data-c="h" type="number" value="' + esc(p.height_mm == null ? '' : Math.round(p.height_mm)) + '" style="width:74px"></td>' +
            '<td class="op"><div class="ozk-op"><select data-c="type">' + AI_TYPES.filter(function (t) { return t !== 'unknown' }).map(function (t) { return '<option value="' + t + '"' + (t === (p.type === 'unknown' ? 'tilt_turn' : p.type) ? ' selected' : '') + '>' + AI_TYPE_TR[t] + '</option>' }).join('') + '</select>' +
            '<select data-c="hinge" title="Menteşe tarafı (içeriden bakış) / HOK\'ta aktif kanat">' + HINGE_OPTS(p.hinge === 'left' ? 'left' : 'right') + '</select></div>' +
            '<div class="ozk-secs" data-secs style="display:' + (p.type === 'mixed' ? 'block' : 'none') + '">' +
            ((p.sections || []).length >= 2 ? p.sections : [{ type: 'fixed', width_mm: null }, { type: 'tilt_turn', width_mm: null }]).map(secRow).join('') +
            '<div class="ozk-secb"><button type="button" data-secadd>+ bölme</button><button type="button" data-secdel>− bölme</button><small>soldan sağa, son bölme oto</small></div></div>' +
            '<input data-c="top" type="number" class="ozk-top" placeholder="üst bölme yük. (yok)" value="' + esc(p.top_light_height_mm > 0 ? Math.round(p.top_light_height_mm) : '') + '"></td>' +
            '<td><select data-c="sh">' + ['none', 'monoblock', 'external', 'hidden_lento'].map(function (t) { return '<option' + (t === p.shutter ? ' selected' : '') + ' value="' + t + '">' + { none: 'Yok', monoblock: 'Monoblok', external: 'Dıştan takma', hidden_lento: 'Gizli lento' }[t] + '</option>' }).join('') + '</select></td>' +
            '<td><select data-c="fs">' + ['none', 'fixed', 'hinged', 'pleated'].map(function (t) { return '<option' + (t === p.flyscreen ? ' selected' : '') + ' value="' + t + '">' + { none: 'Yok', fixed: 'Sabit', hinged: 'Menteşeli', pleated: 'Pileli' }[t] + '</option>' }).join('') + '</select></td>' +
            '<td class="src"><code>' + esc(p.original_text) + '</code>' + (p.notes ? '<br>' + esc(p.notes) : '') + (bad ? '<br><b>' + esc(r.issues.join(' · ')) + '</b>' : '') + '</td>' +
            '<td>' + (bad ? '<label class="chk"><input type="checkbox" data-ok> ölçüyü kontrol ettim</label>' : '✔') + '</td></tr>'
          )
        })
        .join('') +
      '</tbody></table></div>' +
      '<div class="ozk-ai-f"><span data-msg>Kırmızı satırlarda ölçüyü belgeden kontrol edip onaylayın.</span>' +
      '<label class="ozk-ai-chk"><input type="checkbox" data-okall> Tüm ölçüleri kontrol ettim</label>' +
      '<button data-add class="ozk-ai-go ghost">Mevcut projeye ekle</button><button data-new class="ozk-ai-go">Yeni proje olarak aç</button></div>'
    var m = aiModal(html)
    m.querySelector('.ozk-ai-box').classList.add('wide')
    m.querySelector('[data-x]').onclick = aiClose
    var okAll = m.querySelector('[data-okall]')
    if (okAll)
      okAll.onchange = function () {
        m.querySelectorAll('[data-ok]').forEach(function (x) {
          x.checked = okAll.checked
        })
      }
    m.querySelectorAll('tr[data-i]').forEach(function (tr) {
      var ty = tr.querySelector('[data-c="type"]'),
        box = tr.querySelector('[data-secs]')
      ty.onchange = function () {
        box.style.display = ty.value === 'mixed' ? 'block' : 'none'
      }
      tr.querySelector('[data-secadd]').onclick = function () {
        var d = document.createElement('div')
        d.innerHTML = secRow({ type: 'fixed', width_mm: null })
        box.insertBefore(d.firstChild, box.querySelector('.ozk-secb'))
      }
      tr.querySelector('[data-secdel]').onclick = function () {
        var all = box.querySelectorAll('.ozk-sec')
        if (all.length > 2) all[all.length - 1].remove()
      }
    })
    function collect() {
      var f = function (k) {
        return m.querySelector('[data-f="' + k + '"]').value
      }
      var out = [],
        blocked = []
      m.querySelectorAll('tr[data-i]').forEach(function (tr) {
        if (!tr.querySelector('[data-use]').checked) return
        var r = rows[+tr.getAttribute('data-i')]
        var c = function (k) {
          return tr.querySelector('[data-c="' + k + '"]').value
        }
        var ok = tr.querySelector('[data-ok]')
        var w = parseFloat(c('w')),
          h = parseFloat(c('h'))
        if ((ok && !ok.checked) || !(w >= 250) || !(h >= 250)) blocked.push(r.p.ref || r.p.title)
        var type = c('type')
        var secs =
          type === 'mixed'
            ? Array.prototype.slice.call(tr.querySelectorAll('.ozk-sec')).map(function (d) {
                return { type: d.querySelector('[data-st]').value, width_mm: parseFloat(d.querySelector('[data-sw]').value) || null, hinge: d.querySelector('[data-sh]').value }
              })
            : []
        var sumW = secs.slice(0, -1).reduce(function (a2, x) {
          return a2 + (x.width_mm || 0)
        }, 0)
        if (type === 'mixed' && sumW >= w - 200) blocked.push((r.p.ref || r.p.title) + ' (bölme genişlikleri toplamı fazla)')
        var top = parseFloat(c('top')) || null
        var ser = type === 'sliding' ? matchSeries(cat, '', 'sliding') || f('series') : type === 'lift_slide' ? matchSeries(cat, '', 'lift_slide') || f('series') : f('series')
        var cinP = matchColor(cat, r.p.color_inside) || f('cin'),
          coutP = matchColor(cat, r.p.color_outside) || f('cout')
        var sh = c('sh'),
          fs = c('fs')
        out.push({
          id: uid('pos'),
          pozCode: '',
          title: c('title') || r.p.ref || 'Poz',
          qty: Math.max(1, parseInt(c('qty'), 10) || 1),
          width: Math.round(w),
          height: Math.round(h),
          series: ser,
          color: cinP,
          colorOutside: coutP,
          glass: f('glass'),
          root: rootFor(Object.assign({}, r.p, { type: type, height_mm: h, hinge: c('hinge'), sections: secs, top_light_height_mm: top })),
          shutter: sh !== 'none' ? { enabled: true, type: SH_MAP[sh] || 'monoblock' } : { enabled: false },
          flyscreen: { type: FS_MAP[fs] || 'NONE' },
          note: ['AI: ' + (r.p.original_text || ''), r.p.ref ? 'Ref: ' + r.p.ref : '', r.p.notes || ''].filter(Boolean).join(' · '),
        })
      })
      return { positions: out, blocked: blocked, customer: { company: f('company'), name: f('name'), country: f('country') }, pname: f('pname') }
    }
    async function go(mode) {
      var msg = m.querySelector('[data-msg]')
      var d = collect()
      if (d.blocked.length) return (msg.innerHTML = '<b style="color:#ef4444">Onaylanmamış / geçersiz ölçü: ' + esc(d.blocked.join(', ')) + '</b>')
      if (!d.positions.length) return (msg.textContent = 'Eklenecek poz seçilmedi')
      msg.textContent = 'Projeye işleniyor…'
      await ensurePJ()
      if (!PJ.load || !PJ.project) return (msg.textContent = 'Projeler ekranına ulaşılamadı; tekrar deneyin')
      var cur = PJ.project
      if (mode === 'new') {
        if (cur.positions && cur.positions.length && PJ.save) PJ.save(cur) // mevcut proje önce arşive
        var blankCust = {}
        Object.keys(cur.customer || {}).forEach(function (k2) {
          blankCust[k2] = ''
        })
        var qn = /^\d+$/.test(String(cur.quoteNo || '')) ? String(Number(cur.quoteNo) + 1) : ''
        PJ.load({
          quoteNo: qn,
          revision: 1,
          date: new Date().toISOString().slice(0, 10),
          projectName: d.pname || 'AI ile okunan talep',
          drawnBy: userName(),
          customer: Object.assign(blankCust, d.customer),
          commercial: cur.commercial,
          positions: d.positions,
          priceOverrides: {},
        })
      } else {
        PJ.load(Object.assign({}, cur, { positions: (cur.positions || []).concat(d.positions) }))
      }
      aiClose()
      toast(d.positions.length + ' poz projeye eklendi' + (mode === 'new' ? ' (önceki proje tarayıcı arşivine kaydedildi)' : ''))
    }
    m.querySelector('[data-new]').onclick = function () {
      go('new')
    }
    m.querySelector('[data-add]').onclick = function () {
      go('add')
    }
  }

  /* ------------------------------------------------ alt araç çubuğu (dock) */
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }
  function closePop() {
    var p = document.getElementById('ozk-pop')
    if (p) p.remove()
  }
  function openPop(html, onMount) {
    closePop()
    var p = document.createElement('div')
    p.id = 'ozk-pop'
    p.className = 'ozk-no-print ozk-glass'
    p.innerHTML = html
    document.body.appendChild(p)
    if (onMount) onMount(p)
    return p
  }
  // v13.185: en üstteki Araçlar penceresi Esc (ve Saha'da geri tuşu) ile kapanır
  function closeTop() {
    var a = document.getElementById('ozk-ai')
    if (a) return aiClose(), true
    if (document.getElementById('ozk-pop')) return closePop(), true
    if (document.getElementById('ozk-doc')) return docClose(), true
    return false
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    if (closeTop()) e.preventDefault()
  })
  function toast(msg) {
    var t = document.createElement('div')
    t.className = 'ozk-toast ozk-no-print'
    t.textContent = msg
    document.body.appendChild(t)
    setTimeout(function () {
      t.remove()
    }, 2600)
  }

  function userPop() {
    var list = users()
    var act = activeUser().id
    openPop(
      '<h4>Çizen / teklif veren kişi</h4><p class="ozk-mut">Teklifte bu kişinin adı ve telefonu yazar. ERP\'ye geçince giriş yapan kullanıcıdan otomatik gelecek.</p>' +
        list
          .map(function (u, i) {
            return (
              '<div class="ozk-row' + (u.id === act ? ' on' : '') + '" data-i="' + i + '">' +
              '<label><input type="radio" name="ozk-u" ' + (u.id === act ? 'checked' : '') + '></label>' +
              '<input data-f="name" value="' + esc(u.name) + '" placeholder="Ad Soyad">' +
              '<input data-f="phone" value="' + esc(u.phone) + '" placeholder="Telefon">' +
              '<input data-f="email" value="' + esc(u.email) + '" placeholder="E-posta">' +
              '<button data-del title="Sil">✕</button></div>'
            )
          })
          .join('') +
        '<div class="ozk-act"><button data-add>+ Kişi ekle</button><button data-save class="pri">Kaydet</button></div>',
      function (p) {
        p.addEventListener('click', function (e) {
          var row = e.target.closest('.ozk-row')
          if (e.target.matches('[data-add]')) {
            list.push({ id: 'u' + Date.now().toString(36), name: '', phone: '', email: '' })
            saveUsers(collect(p, list))
            userPop()
          } else if (e.target.matches('[data-del]') && row) {
            var l2 = collect(p, list)
            l2.splice(+row.dataset.i, 1)
            if (l2.length) saveUsers(l2)
            userPop()
          } else if (e.target.matches('[data-save]')) {
            var l3 = collect(p, list).filter(function (u) {
              return u.name.trim()
            })
            saveUsers(l3)
            var sel = p.querySelector('input[name=ozk-u]:checked')
            var idx = sel ? +sel.closest('.ozk-row').dataset.i : 0
            setPref(AKEY, (l3[idx] || l3[0]).id)
            closePop()
            refreshDock()
            toast('Çizen kişi: ' + userName())
          }
        })
      },
    )
    function collect(p, base) {
      return Array.prototype.map.call(p.querySelectorAll('.ozk-row'), function (r, i) {
        var o = { id: (base[i] && base[i].id) || 'u' + i }
        r.querySelectorAll('input[data-f]').forEach(function (inp) {
          o[inp.dataset.f] = inp.value.trim()
        })
        return o
      })
    }
  }

  function colorPop() {
    var list = []
    try {
      list = JSON.parse(localStorage.getItem(CKEY) || '[]')
    } catch (e) {}
    openPop(
      '<h4>Renk ekle</h4><p class="ozk-mut">Eklenen renk tüm renk listelerine ve katalog fiyatına (renkli sınıf) girer. Kaydedince sayfa yenilenir, projeniz kaybolmaz.</p>' +
        '<div class="ozk-form"><input id="ozk-cn" placeholder="Renk adı (ör. Antrasit Mat 7016)">' +
        '<input id="ozk-cc" placeholder="Kod (ör. 7016 05)"><input id="ozk-cf" type="color" value="#8a6a4a">' +
        '<label class="ozk-chk"><input id="ozk-cw" type="checkbox"> Ahşap desenli</label></div>' +
        '<div class="ozk-act"><button data-addc class="pri">Ekle ve uygula</button></div>' +
        (list.length
          ? '<h5>Eklediğiniz renkler</h5>' +
            list
              .map(function (c, i) {
                return '<div class="ozk-crow"><span style="background:' + esc(c.fill) + '"></span>' + esc(c.name) + ' <small>' + esc(c.code) + '</small><button data-delc="' + i + '">✕</button></div>'
              })
              .join('')
          : ''),
      function (p) {
        p.addEventListener('click', function (e) {
          if (e.target.matches('[data-addc]')) {
            var name = p.querySelector('#ozk-cn').value.trim()
            if (!name) return toast('Renk adı yazın')
            var fill = p.querySelector('#ozk-cf').value
            list.push({ key: 'USR_' + Date.now().toString(36).toUpperCase(), name: name + ' (Özel)', code: p.querySelector('#ozk-cc').value.trim() || '-', fill: fill, stroke: shade(fill, -0.45), woodgrain: p.querySelector('#ozk-cw').checked })
            localStorage.setItem(CKEY, JSON.stringify(list))
            location.reload()
          } else if (e.target.matches('[data-delc]')) {
            list.splice(+e.target.dataset.delc, 1)
            localStorage.setItem(CKEY, JSON.stringify(list))
            location.reload()
          }
        })
      },
    )
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16)
    var r = (n >> 16) & 255,
      g = (n >> 8) & 255,
      b = n & 255
    var t = f < 0 ? 0 : 255,
      k = Math.abs(f)
    function c(v) {
      return Math.round((t - v) * k + v)
    }
    return '#' + ((1 << 24) + (c(r) << 16) + (c(g) << 8) + c(b)).toString(16).slice(1)
  }

  /* ============================================ 3 m² ÜSTÜ CAM → 6 mm ÖNERİSİ
     Bir pozdaki TEK cam levhası (kanat başına düşen cam; toplam doğrama değil) 3 m²'yi geçip camlardan biri 6 mm'den inceyse: çift camda iç-dış 6 mm, üçlüde üçü de 6 mm.
     Öneri aynı kaplamalı (sinerji / konfor / satina…) ve aynı toplam kalınlıkta (aynı çıtaya oturur) katalog camıdır.
     Fiyat ve hesap koduna dokunmaz; kullanıcı "Uygula" derse yalnız o pozun camı değişir. */
  var G6 = { sig: '', list: [] }
  function glassComp(g) {
    var m = String((g && g.name) || '').match(/^\s*(\d+(?:[.,]\d+)?)(?:\s*lamine)?((?:\s*\+\s*\d+(?:[.,]\d+)?)+)/i)
    if (!m) return null
    var nums = [m[1]].concat(m[2].split('+').slice(1)).map(function (x) {
      return parseFloat(String(x).replace(',', '.'))
    })
    // panes: tek sayılar (0,2,4); 44 / 55 / 66 = lamine (4+4 vb.) → kalın sayılır
    var panes = nums.filter(function (x, i) {
        return i % 2 === 0
      }),
      thick = nums.reduce(function (a, x, i) {
        return a + (i % 2 === 0 && x >= 22 ? (Math.floor(x / 10) + (x % 10)) : x)
      }, 0)
    return { panes: panes, n: panes.length, thick: thick }
  }
  function glassTags(g) {
    var low = String((g && g.name) || '').toLocaleLowerCase('tr')
    return ['sinerji', 'konfor', 'satina', 'buzlu', 'reflekte', 'renkli', 'lamine', 'jaluzi', 'akustik', 'temper', 'çift']
      .filter(function (w) {
        return low.indexOf(w) >= 0
      })
      .join(',')
  }
  function thin(c) {
    return c.panes.some(function (x) {
      return x < 6
    })
  }
  function g6Suggest(cat, key) {
    var G = cat.glasses || {},
      g = G[key]
    if (!g || g.panel) return { none: true }
    var c = glassComp(g)
    if (!c || (c.n !== 2 && c.n !== 3) || !thin(c) || /jaluzi/.test(glassTags(g))) return { none: true }
    var tg = glassTags(g),
      best = null
    Object.keys(G).forEach(function (k) {
      var h = G[k]
      if (!h || h.panel || k === key || !(+h.price > 0)) return
      var d = glassComp(h)
      if (!d || d.n !== c.n || thin(d) || glassTags(h) !== tg) return
      var score = Math.abs(d.thick - c.thick)
      if (!best || score < best.score || (score === best.score && +h.price < +G[best.key].price)) best = { key: k, score: score }
    })
    return best
      ? { key: best.key, name: G[best.key].name, sameThick: best.score === 0 }
      : { missing: (c.n === 3 ? 'üçlü' : 'çift') + ' cam, bütün levhaları 6 mm' + (tg ? ' (' + tg.replace(/,/g, ', ') + ')' : '') }
  }
  function g6Scan() {
    if (!APP || !OZKV.calcTotals) return
    try {
      var pr = APP.getProject(),
        cat = APP.getCatalog(),
        st = APP.getSettings()
      var sig = JSON.stringify([pr.positions, Object.keys(cat.glasses || {}).length])
      if (sig === G6.sig) return
      G6.sig = sig
      var t = OZKV.calcTotals(pr.positions, cat, pr.commercial || {}, st, pr.priceOverrides || {})
      var list = []
      ;(t.lines || []).forEach(function (l, i) {
        var big = {}
        ;(l.glass || []).forEach(function (gl) {
          // cam satırları aynı ölçüye göre gruplu (area = adet × tek levha): kural TEK levhaya (kanat başına) bakar
          var one = gl ? (+gl.area || 0) / Math.max(1, +gl.qty || 1) : 0
          if (gl && !gl.panel && one > 3) big[gl.key] = Math.max(big[gl.key] || 0, one)
        })
        Object.keys(big).forEach(function (k) {
          var sg = g6Suggest(cat, k)
          if (sg.none) return
          list.push({ i: i, label: posLabel(l.pos, i), title: l.pos.title || '', from: k, fromName: (cat.glasses[k] || {}).name || k, area: big[k], to: sg.key, toName: sg.name, same: sg.sameThick, missing: sg.missing })
        })
      })
      G6.list = list
      var b = document.querySelector('#ozk-theme-ui [data-g6]')
      if (b) {
        b.style.display = list.length ? '' : 'none'
        var sp = b.querySelector('span')
        if (sp) sp.textContent = '6 mm cam (' + list.length + ')'
      }
    } catch (e) {}
  }
  setInterval(g6Scan, 2000)
  function g6Apply(items) {
    ensurePJ().then(function () {
      var cur = PJ.project
      var positions = cur.positions.map(function (p, i) {
        var ch = items.filter(function (x) {
          return x.i === i && x.to
        })
        if (!ch.length) return p
        var map = {}
        ch.forEach(function (x) {
          map[x.from] = x.to
        })
        function walk(r) {
          if (!r || typeof r !== 'object') return r
          var o = Array.isArray(r) ? r.map(walk) : Object.assign({}, r)
          if (!Array.isArray(o)) {
            if (o.glass && map[o.glass]) o.glass = map[o.glass]
            for (var k in o) if (o[k] && typeof o[k] === 'object' && k !== 'glass') o[k] = walk(o[k])
          }
          return o
        }
        var np = walk(p)
        if (map[p.glass]) np.glass = map[p.glass]
        return np
      })
      PJ.load(Object.assign({}, cur, { positions: positions }))
      G6.sig = ''
      toast(items.length + ' camda 6 mm\'lik cama geçildi')
    })
  }
  function g6Open() {
    g6Scan()
    var L = G6.list
    var rows = L.map(function (x, k) {
      return (
        '<tr><td><b>' + esc(x.label) + '</b><br><small>' + esc(x.title) + '</small></td><td>' + x.area.toFixed(2).replace('.', ',') + ' m²</td><td>' + esc(x.fromName) + '</td><td>' +
        (x.to ? '<b>' + esc(x.toName) + '</b>' + (x.same ? '<br><small>aynı kalınlık — aynı çıtaya oturur</small>' : '<br><small style="color:#b45309">kalınlık farklı — çıtayı kontrol edin</small>') : '<span style="color:#b45309">Katalogda uygun cam yok: ' + esc(x.missing) + '. Katalog & Fiyat → Cam & Panel\'den ekleyin.</span>') +
        '</td><td>' + (x.to ? '<button class="ozk-ai-go" data-one="' + k + '">Uygula</button>' : '') + '</td></tr>'
      )
    })
    var m = aiModal(
      '<div class="ozk-ai-h"><b>⚠ 3 m² üstü camlar — 6 mm önerisi</b><button data-x>✕</button></div>' +
        '<p class="ozk-ai-p">Kanat başına düşen tek cam 3 m²\'yi geçerse (toplam doğrama değil) çift camda iç ve dış, üçlü camda üç levhanın da 6 mm olması önerilir. Uygula dersen yalnız o pozun camı değişir; fiyat katalogdaki yeni cam fiyatıyla hesaplanır.</p>' +
        '<div class="ozk-ai-tw"><table class="ozk-ai-t"><thead><tr><th>Poz</th><th>En büyük tek cam</th><th>Şu an</th><th>Öneri</th><th></th></tr></thead><tbody>' + (rows.join('') || '<tr><td colspan=5>3 m² üstü ince cam yok.</td></tr>') + '</tbody></table></div>' +
        '<div class="ozk-ai-f"><span></span>' + (L.some(function (x) { return x.to }) ? '<button class="ozk-ai-go" data-all>Hepsine uygula</button>' : '') + '</div>',
    )
    m.querySelector('.ozk-ai-box').classList.add('wide')
    m.querySelector('[data-x]').onclick = aiClose
    m.querySelectorAll('[data-one]').forEach(function (b) {
      b.onclick = function () {
        aiClose()
        g6Apply([L[+b.getAttribute('data-one')]])
      }
    })
    var a = m.querySelector('[data-all]')
    if (a)
      a.onclick = function () {
        aiClose()
        g6Apply(L)
      }
  }

  function refreshDock() {
    var b = document.querySelector('#ozk-theme-ui [data-user] span')
    if (b) b.textContent = userName()
  }

  function buildUI() {
    if (document.getElementById('ozk-theme-ui')) return
    var d = document.createElement('div')
    d.id = 'ozk-theme-ui'
    d.className = 'ozk-no-print'
    d.innerHTML =
      '<button data-fab title="Araçlar: tema, göz koruma, AI ölçü, profil değiştir, toplu işlemler" aria-label="Araçlar">☰</button>' +
      '<button data-cycle title="Tema: tıkla → Gündüz / Gece / Oto (07–19 gündüz)"></button>' +
      '<button data-eye title="Göz koruma — mavi ışığı azaltan sıcak filtre">◉<span>Göz koruma</span></button>' +
      '<i></i><button data-user title="Çizen / teklif veren kişi">👤<span class="ozk-keep">' + esc(userName()) + '</span></button>' +
      '<button data-ai title="AI ölçü okuma — belge / fotoğraftan poz çıkar">✨<span class="ozk-keep">AI Ölçü</span></button>' +
      '<button data-series title="Profil sistemini değiştir — tüm pozlar tek seferde / varyant ekle">🧱<span class="ozk-keep">Profil</span></button>' +
      '<button data-unit title="Ünite çizimi — fiyatsız, ölçülü, tek ölçekte A4 (ihracat + yurt içi)">📏<span class="ozk-keep">Ünite çizimi</span></button>' +
      '<button data-tools title="Toplu işlemler: tüm camlar, renk ekle, varyantlar">⚙<span>Araçlar</span></button>' +
      '<button data-g6 style="display:none" class="ozk-g6" title="3 m² üstü camlar: 6 mm cam önerisi">⚠<span class="ozk-keep">6 mm cam</span></button>' +
      '<span id="ozk-var" style="display:none"></span>'
    d.addEventListener('click', function (ev) {
      var b = ev.target.closest('button')
      if (!b) return
      if (b.hasAttribute('data-fab')) return d.classList.toggle('open')
      if (b.hasAttribute('data-var')) return switchVariant(+b.getAttribute('data-var'))
      if (b.hasAttribute('data-tools')) return toolsPop()
      if (b.hasAttribute('data-unit')) return unitOpen()
      if (b.hasAttribute('data-g6')) return g6Open()
      if (b.hasAttribute('data-series')) return seriesBulkOpen()
      if (b.hasAttribute('data-varm')) return variantManage()
      if (b.hasAttribute('data-cycle')) {
        var order = ['day', 'night', 'auto']
        setPref(TKEY, order[(order.indexOf(getPref(TKEY, 'auto')) + 1) % 3])
      } else if (b.hasAttribute('data-eye')) setPref(EKEY, getPref(EKEY, '1') === '1' ? '0' : '1')
      else if (b.hasAttribute('data-user')) return userPop()
      else if (b.hasAttribute('data-color')) return colorPop()
      else if (b.hasAttribute('data-ai')) return window.OZKV && OZKV.aiOpen ? OZKV.aiOpen() : toast('AI ölçü okuma yükleniyor…')
      else if (b.hasAttribute('data-glass')) return glassBulkOpen()
      else setPref(TKEY, b.getAttribute('data-v'))
      applyTheme()
    })
    document.addEventListener('mousedown', function (e) {
      var p = document.getElementById('ozk-pop')
      if (p && !p.contains(e.target) && !d.contains(e.target)) closePop()
      if (!d.contains(e.target) && !(p && p.contains(e.target)) && !(e.target.closest && e.target.closest('#ozk-mbar [data-tools]'))) d.classList.remove('open')
    })
    document.addEventListener('touchstart', function (e) {
      var p = document.getElementById('ozk-pop')
      if (!d.contains(e.target) && !(p && p.contains(e.target)) && !(e.target.closest && e.target.closest('#ozk-mbar [data-tools]'))) d.classList.remove('open')
    }, { passive: true })
    document.body.appendChild(d)
    var f = document.createElement('div')
    f.id = 'ozk-eye-filter'
    f.className = 'ozk-no-print'
    document.body.appendChild(f)
    applyTheme()
  }

  applyTheme()
  applyAntet()
  if (window.OZK_HOST)
    try {
      window.OZK_HOST.ready(erpMsg)
    } catch (e) {}
  else if (inErp())
    try {
      window.parent.postMessage({ type: 'pcd:ready' }, ERP_ORIGIN())
    } catch (e) {}
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () {
      applyAntet()
    })
  genTextures()
  loadWSrc()
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUI)
  else buildUI()
  setInterval(applyTheme, 5 * 60 * 1000)

  // Teklif poz başlığı: "ADOPEN Perge 232 Çift Sliding" — parantezli ray / mm / odacık ayrıntısı yazılmaz
  function seriesLabel(sr) {
    if (!sr) return ''
    var nm = String(sr.name || sr.shortName || '').replace(/\s*\([^)]*\)/g, '').replace(/\s{2,}/g, ' ').trim()
    var br = String(sr.brand || '').trim()
    return (br && nm.toUpperCase().indexOf(br.toUpperCase()) !== 0 ? br + ' ' : '') + nm
  }
  // Garanti dışı notu: çizimde ENGEL / UYARI (sistem sınırı vb.) olan poz teklife girerse kartın altında küçük not + sebep
  var WN = {
    TR: ['GARANTİ DIŞI', 'Bu poz, çizimde uyarı verilen teknik sınırların dışında hazırlanmıştır; üretici garantisi kapsamında değildir.', 'Sebep'],
    EN: ['NOT COVERED BY WARRANTY', 'This item was drawn outside the technical limits flagged by the system; it is not covered by the manufacturer warranty.', 'Reason'],
    DE: ['KEINE GEWÄHRLEISTUNG', 'Diese Position liegt außerhalb der vom System gemeldeten technischen Grenzen und fällt nicht unter die Herstellergarantie.', 'Grund'],
    NL: ['BUITEN GARANTIE', 'Deze positie valt buiten de door het systeem gemelde technische grenzen en valt niet onder de fabrieksgarantie.', 'Reden'],
    FR: ['HORS GARANTIE', 'Cette position dépasse les limites techniques signalées par le système ; elle n’est pas couverte par la garantie du fabricant.', 'Motif'],
    IT: ['FUORI GARANZIA', 'Questa posizione è fuori dai limiti tecnici segnalati dal sistema; non è coperta dalla garanzia del produttore.', 'Motivo'],
    RU: ['БЕЗ ГАРАНТИИ', 'Эта позиция выходит за технические пределы, отмеченные системой; гарантия производителя на неё не распространяется.', 'Причина'],
    AR: ['خارج الضمان', 'هذا البند خارج الحدود الفنية التي نبّه إليها النظام، ولا يشمله ضمان الشركة المصنّعة.', 'السبب'],
    ES: ['FUERA DE GARANTÍA', 'Esta posición está fuera de los límites técnicos señalados por el sistema; no está cubierta por la garantía del fabricante.', 'Motivo'],
    PT: ['FORA DA GARANTIA', 'Esta posição está fora dos limites técnicos assinalados pelo sistema; não está coberta pela garantia do fabricante.', 'Motivo'],
  }
  /* Garanti dışı sebebi müşteri dilinde (kullanıcı 07.12: çeviriler sade ve anlaşılır). Programın teşhis cümleleri Türkçe;
     bilinenler kalıpla çevrilir, bilinmeyen sebep yabancı dilde yazılmaz (genel cümle yeterli). İnç modunda birimler ABD. */
  var WN_RX = [
    [/^Cam kalınlığı \((\d+) mm\), (.+?) maks\. cam aralığını \((\d+) mm\) aşıyor!?$/, 'gmax'],
    [/^Cam kalınlığı \((\d+) mm\), (.+?) min\. cam aralığının \((\d+) mm\) altında!?$/, 'gmin'],
    [/^Kanat genişliği \((\d+) mm\) seri sınırını aşıyor$/, 'wmax'],
    [/^Kanat genişliği \((\d+) mm\) minimumun altında$/, 'wmin'],
    [/^Kanat yüksekliği \((\d+) mm\) seri sınırını aşıyor$/, 'hmax'],
    [/^Kanat yüksekliği \((\d+) mm\) minimumun altında$/, 'hmin'],
    [/^Cam alanı \(([\d.,]+) m²\) sınırı aşıyor$/, 'area'],
    [/^Vasistas oran uyarısı \((\d+)×(\d+)\)$/, 'tilt'],
    [/^(.+?): Tahmini kanat ağırlığı ~(\d+) kg \(>(\d+) kg\)$/, 'sw'],
    [/^(.+?): Sabit cam ağırlığı ~(\d+) kg \(>(\d+) kg\)$/, 'fw'],
    [/^(.+?): Cam birim ağırlığı \(([\d.,]+) kg\/m²\) > (\d+) kg\/m²$/, 'gw'],
    [/^(.+?) profili kemer bükümünü desteklemiyor$/, 'arch'],
    [/^Cam ölçüsü sıfırın altında$/, 'gneg'],
  ]
  var WN_T = {
    EN: { gmax: 'Glass thickness ($1 mm) is more than the maximum for $2 ($3 mm)', gmin: 'Glass thickness ($1 mm) is less than the minimum for $2 ($3 mm)', wmax: 'Sash width ($1 mm) is over the series limit', wmin: 'Sash width ($1 mm) is under the minimum', hmax: 'Sash height ($1 mm) is over the series limit', hmin: 'Sash height ($1 mm) is under the minimum', area: 'Glass area ($1 m²) is over the limit', tilt: 'Tilt sash proportions ($1 mm × $2 mm)', sw: '$1: estimated sash weight about $2 kg (limit $3 kg)', fw: '$1: fixed glass weight about $2 kg (limit $3 kg)', gw: '$1: glass weight $2 kg/m² (limit $3 kg/m²)', arch: '$1 profile cannot be bent into an arch', gneg: 'Glass size is below zero' },
    DE: { gmax: 'Glasstärke ($1 mm) über dem Maximum von $2 ($3 mm)', gmin: 'Glasstärke ($1 mm) unter dem Minimum von $2 ($3 mm)', wmax: 'Flügelbreite ($1 mm) über der Systemgrenze', wmin: 'Flügelbreite ($1 mm) unter dem Minimum', hmax: 'Flügelhöhe ($1 mm) über der Systemgrenze', hmin: 'Flügelhöhe ($1 mm) unter dem Minimum', area: 'Glasfläche ($1 m²) über der Grenze', tilt: 'Kippflügel-Proportionen ($1 mm × $2 mm)', sw: '$1: Flügelgewicht ca. $2 kg (Grenze $3 kg)', fw: '$1: Festglasgewicht ca. $2 kg (Grenze $3 kg)', gw: '$1: Glasgewicht $2 kg/m² (Grenze $3 kg/m²)', arch: 'Profil $1 kann nicht gebogen werden', gneg: 'Glasmaß unter null' },
    NL: { gmax: 'Glasdikte ($1 mm) boven het maximum van $2 ($3 mm)', gmin: 'Glasdikte ($1 mm) onder het minimum van $2 ($3 mm)', wmax: 'Vleugelbreedte ($1 mm) boven de systeemgrens', wmin: 'Vleugelbreedte ($1 mm) onder het minimum', hmax: 'Vleugelhoogte ($1 mm) boven de systeemgrens', hmin: 'Vleugelhoogte ($1 mm) onder het minimum', area: 'Glasoppervlak ($1 m²) boven de grens', tilt: 'Verhouding kipvleugel ($1 mm × $2 mm)', sw: '$1: vleugelgewicht ca. $2 kg (grens $3 kg)', fw: '$1: gewicht vast glas ca. $2 kg (grens $3 kg)', gw: '$1: glasgewicht $2 kg/m² (grens $3 kg/m²)', arch: 'Profiel $1 kan niet gebogen worden', gneg: 'Glasmaat onder nul' },
    FR: { gmax: 'Épaisseur du vitrage ($1 mm) supérieure au maximum de $2 ($3 mm)', gmin: 'Épaisseur du vitrage ($1 mm) inférieure au minimum de $2 ($3 mm)', wmax: 'Largeur d’ouvrant ($1 mm) au-delà de la limite du système', wmin: 'Largeur d’ouvrant ($1 mm) sous le minimum', hmax: 'Hauteur d’ouvrant ($1 mm) au-delà de la limite du système', hmin: 'Hauteur d’ouvrant ($1 mm) sous le minimum', area: 'Surface de vitrage ($1 m²) au-delà de la limite', tilt: 'Proportions de l’abattant ($1 mm × $2 mm)', sw: '$1 : poids d’ouvrant env. $2 kg (limite $3 kg)', fw: '$1 : poids du vitrage fixe env. $2 kg (limite $3 kg)', gw: '$1 : poids du vitrage $2 kg/m² (limite $3 kg/m²)', arch: 'Le profil $1 ne peut pas être cintré', gneg: 'Dimension de vitrage inférieure à zéro' },
    IT: { gmax: 'Spessore vetro ($1 mm) oltre il massimo di $2 ($3 mm)', gmin: 'Spessore vetro ($1 mm) sotto il minimo di $2 ($3 mm)', wmax: 'Larghezza anta ($1 mm) oltre il limite del sistema', wmin: 'Larghezza anta ($1 mm) sotto il minimo', hmax: 'Altezza anta ($1 mm) oltre il limite del sistema', hmin: 'Altezza anta ($1 mm) sotto il minimo', area: 'Superficie vetro ($1 m²) oltre il limite', tilt: 'Proporzioni anta a vasistas ($1 mm × $2 mm)', sw: '$1: peso anta circa $2 kg (limite $3 kg)', fw: '$1: peso vetro fisso circa $2 kg (limite $3 kg)', gw: '$1: peso vetro $2 kg/m² (limite $3 kg/m²)', arch: 'Il profilo $1 non si può curvare', gneg: 'Misura vetro sotto zero' },
    RU: { gmax: 'Толщина стекла ($1 мм) больше максимума для $2 ($3 мм)', gmin: 'Толщина стекла ($1 мм) меньше минимума для $2 ($3 мм)', wmax: 'Ширина створки ($1 мм) больше предела системы', wmin: 'Ширина створки ($1 мм) меньше минимума', hmax: 'Высота створки ($1 мм) больше предела системы', hmin: 'Высота створки ($1 мм) меньше минимума', area: 'Площадь стекла ($1 м²) больше предела', tilt: 'Пропорции откидной створки ($1 мм × $2 мм)', sw: '$1: вес створки около $2 кг (предел $3 кг)', fw: '$1: вес глухого стекла около $2 кг (предел $3 кг)', gw: '$1: вес стекла $2 кг/м² (предел $3 кг/м²)', arch: 'Профиль $1 нельзя гнуть в арку', gneg: 'Размер стекла меньше нуля' },
    AR: { gmax: 'سماكة الزجاج ($1 مم) أكبر من الحد الأقصى لـ $2 ($3 مم)', gmin: 'سماكة الزجاج ($1 مم) أقل من الحد الأدنى لـ $2 ($3 مم)', wmax: 'عرض الضلفة ($1 مم) أكبر من حد النظام', wmin: 'عرض الضلفة ($1 مم) أقل من الحد الأدنى', hmax: 'ارتفاع الضلفة ($1 مم) أكبر من حد النظام', hmin: 'ارتفاع الضلفة ($1 مم) أقل من الحد الأدنى', area: 'مساحة الزجاج ($1 م²) أكبر من الحد', tilt: 'نسب الضلفة القلابة ($1 مم × $2 مم)', sw: '$1: وزن الضلفة حوالي $2 كغ (الحد $3 كغ)', fw: '$1: وزن الزجاج الثابت حوالي $2 كغ (الحد $3 كغ)', gw: '$1: وزن الزجاج $2 كغ/م² (الحد $3 كغ/م²)', arch: 'لا يمكن ثني المقطع $1 على شكل قوس', gneg: 'مقاس الزجاج أقل من الصفر' },
    ES: { gmax: 'Espesor del vidrio ($1 mm) mayor que el máximo de $2 ($3 mm)', gmin: 'Espesor del vidrio ($1 mm) menor que el mínimo de $2 ($3 mm)', wmax: 'Ancho de hoja ($1 mm) por encima del límite del sistema', wmin: 'Ancho de hoja ($1 mm) por debajo del mínimo', hmax: 'Alto de hoja ($1 mm) por encima del límite del sistema', hmin: 'Alto de hoja ($1 mm) por debajo del mínimo', area: 'Superficie de vidrio ($1 m²) por encima del límite', tilt: 'Proporciones de la hoja abatible ($1 mm × $2 mm)', sw: '$1: peso de la hoja aprox. $2 kg (límite $3 kg)', fw: '$1: peso del vidrio fijo aprox. $2 kg (límite $3 kg)', gw: '$1: peso del vidrio $2 kg/m² (límite $3 kg/m²)', arch: 'El perfil $1 no se puede curvar', gneg: 'Medida de vidrio menor que cero' },
    PT: { gmax: 'Espessura do vidro ($1 mm) acima do máximo de $2 ($3 mm)', gmin: 'Espessura do vidro ($1 mm) abaixo do mínimo de $2 ($3 mm)', wmax: 'Largura da folha ($1 mm) acima do limite do sistema', wmin: 'Largura da folha ($1 mm) abaixo do mínimo', hmax: 'Altura da folha ($1 mm) acima do limite do sistema', hmin: 'Altura da folha ($1 mm) abaixo do mínimo', area: 'Área de vidro ($1 m²) acima do limite', tilt: 'Proporções da folha basculante ($1 mm × $2 mm)', sw: '$1: peso da folha aprox. $2 kg (limite $3 kg)', fw: '$1: peso do vidro fixo aprox. $2 kg (limite $3 kg)', gw: '$1: peso do vidro $2 kg/m² (limite $3 kg/m²)', arch: 'O perfil $1 não pode ser curvado', gneg: 'Medida do vidro abaixo de zero' },
  }
  function wnReason(t, lang) {
    if (lang === 'TR') return t
    var T = WN_T[lang] || WN_T.EN
    for (var i = 0; i < WN_RX.length; i++) {
      var m = WN_RX[i][0].exec(t)
      if (m)
        return T[WN_RX[i][1]].replace(/\$(\d)/g, function (x, k) {
          return m[+k] || ''
        })
    }
    return ''
  }
  // v13.122 (kullanıcı 09.12: "garanti dışıdır yazılarını koyup koymamak opsiyonel olsun, ben istediğim zaman koyulsun"):
  // not yalnız projede "Teklife koy" seçiliyse (commercial.warrantyNote === true) basılır; varsayılan YOK. Fiyat / hesap aynı.
  function wnOn() {
    try {
      var pr = APP && APP.getProject()
      return !!(pr && pr.commercial && pr.commercial.warrantyNote === true)
    } catch (e) {
      return false
    }
  }
  function warrantyAttrs(geo, coupled) {
    try {
      if (!wnOn()) return {}
      var ds = []
      var add = function (g) {
        ;((g && g.diagnostics) || []).forEach(function (d) {
          if (d && (d.severity === 'error' || d.severity === 'warn')) {
            var t = String(d.title || d.reason || '').trim()
            if (t && ds.indexOf(t) < 0) ds.push(t)
          }
        })
      }
      add(geo)
      if (coupled && coupled.units)
        coupled.units.forEach(function (u) {
          add(u.geo)
        })
      if (!ds.length) return {}
      var lg = quoteLang()
      var w = WN[lg] || WN.EN
      ds = ds
        .map(function (t) {
          var x = wnReason(t, lg)
          if (x && qdUS()) x = usConv(x, lg)
          if (x && lg === 'EN') x = enConv(x, enVariant())
          return x
        })
        .filter(Boolean)
      return { 'data-ozk-wn': '⚠ ' + w[0] + ' — ' + w[1] + (ds.length ? '\n' + w[2] + ': ' + ds.join(' · ') : '') }
    } catch (e) {
      return {}
    }
  }
  // Cam fiyatları +%7 (kullanıcı isteği 12.2026) — panel / dolgu hariç tüm camlar; fiyat EUR tabanlı, tüm para birimlerine yansır.
  // Tek seferlik: her cam "ozkHk" işareti alır, katalog "ozkGlassHike" işareti alır; işaretli olana bir daha dokunulmaz.
  var GLASS_HIKE = 1.07
  function glassIsPanel(g) {
    return !g || g.panel || g.category === 'Panel / Dolgu'
  }
  function hikedPrice(p) {
    return Math.round((+p || 0) * GLASS_HIKE * 100) / 100
  }
  // INOVA aksesuar seti 1000 € sabit (kullanıcı 09.12: "inovanın aksesuar fiyatını 1000 olarak fixle herkeste euro bazında"):
  // varsayılan + her kayıtlı katalog her yüklemede 1000 € (EUR taban; diğer kurlar bundan çevrilir). Eski 2000 €.
  var INOVA_HW = 'REHAU_INOVA_PISTONLU',
    INOVA_EUR = 1000
  // Mikro havalandırma yazısı sistemden kalktı (kullanıcı 10.12): kayıtlı katalogdaki seri conta açıklamasından da silinir (yalnız yazı).
  var MV_RX = /\s*\(\s*4\s*mm\s+Mikro\s+Havaland[ıi]rmal[ıi]\s*\)/i
  function mvFix(cat) {
    try {
      var sr = cat && cat.series, out = null
      if (!sr) return cat
      Object.keys(sr).forEach(function (k) {
        var x = sr[k]
        if (x && typeof x.sealSystem === 'string' && MV_RX.test(x.sealSystem)) {
          out = out || Object.assign({}, sr)
          out[k] = Object.assign({}, x, { sealSystem: x.sealSystem.replace(MV_RX, '') })
        }
      })
      return out ? Object.assign({}, cat, { series: out }) : cat
    } catch (e) {
      return cat
    }
  }
  // Ses yalıtımı (kullanıcı 10.12: Şişecam GlassTool 66.2A+12+4+12+44.2A = 50 dB, bizde 47): bu düzeltmeden önce kaydedilmiş GlassTool
  // camlarında (ozkRw damgası yok, elle Şişecam değeri yazılmamış) dizilim üçlü, 2+ lamine, en az biri akustik (.2A / .4A) ise Rw bir kez +3
  // (en çok 52; hesap aracındaki yeni formülle aynı). Yalnız Rw yazısı; fiyat, Ug, kalınlık aynı.
  function rwNeeds(g) {
    if (!g || !/^SISECAM_/.test(String(g.key || '')) || g.ozkRw || !(+g.rwDb > 0)) return false
    var seg = String(g.sisecamSpec || '').split(' · ')[0].replace(/^Şişecam\s*/, '').split('+')
    if (seg.length < 5) return false
    var lam = seg.filter(function (x) {
      return /^\s*\d+\.\d/.test(x)
    })
    return lam.length >= 2 && lam.some(function (x) {
      return /^\s*\d+\.\dA/.test(x)
    })
  }
  function rwFix(cat) {
    try {
      var G = cat && cat.glasses, out = null
      if (!G) return cat
      Object.keys(G).forEach(function (k) {
        var g = G[k]
        if (!rwNeeds(g)) return
        var rw = Math.min(52, Math.round(+g.rwDb) + 3)
        out = out || Object.assign({}, G)
        out[k] = Object.assign({}, g, {
          rwDb: rw,
          ozkRw: 2,
          sisecamSpec: String(g.sisecamSpec || '').replace(/Rw \d+ dB/, 'Rw ' + rw + ' dB'),
        })
      })
      return out ? Object.assign({}, cat, { glasses: out }) : cat
    } catch (e) {
      return cat
    }
  }
  // v13.190 ARTEVO Uf (kullanıcı 16.12: "artevonun değerlerini doğru hesaplaman lazım uf ve ug ve uw olarak" → "uf 0,81"):
  // REHAU ARTEVO profil Uf 0,97 → 0,81 W/m²K (varsayılan + kayıtlı katalog, her yüklemede). Fiyat değil, yalnız Uw hesabı (EN ISO 10077: Ag·Ug + Af·Uf + Lg·Ψg).
  var ARTEVO_UF = 0.81
  function ufFix(cat, defs) {
    try {
      if (defs && defs.series && defs.series.REHAU_ARTEVO) defs.series.REHAU_ARTEVO.uf = ARTEVO_UF
      var sr = cat && cat.series && cat.series.REHAU_ARTEVO
      if (!sr || sr.uf === ARTEVO_UF) return cat
      var se = Object.assign({}, cat.series)
      se.REHAU_ARTEVO = Object.assign({}, sr, { uf: ARTEVO_UF })
      return Object.assign({}, cat, { series: se })
    } catch (e) {
      return cat
    }
  }
  function inovaFix(cat, defs) {
    cat = ufFix(rwFix(mvFix(cat)), defs)
    try {
      if (defs && defs.hardware && defs.hardware[INOVA_HW]) defs.hardware[INOVA_HW].price = INOVA_EUR
      var h = cat && cat.hardware && cat.hardware[INOVA_HW]
      if (!h || h.price === INOVA_EUR) return cat
      var hw = Object.assign({}, cat.hardware)
      hw[INOVA_HW] = Object.assign({}, h, { price: INOVA_EUR })
      return Object.assign({}, cat, { hardware: hw })
    } catch (e) {
      return cat
    }
  }
  /* ---- v13.135 fiyat defteri (kullanıcı 10.12: "inova sürme için fiyatlar bu şekilde olsun … fiyat güncellemesi yaptırdığımda daha önceki
     verilen tekliflerin fiyatlarıyla da oynuyorsun … güncelle fiyatı sonraki vereceğimiz tekliflerde devam etsin"). Katalog fiyatı yeni değere
     geçer; değişiklik tarihinden ÖNCE açılmış ve o seriyi kullanan projelere eski birim fiyat proje fiyat düzeltmesi (priceOverrides) olarak
     bir kez çakılır (elle yazılmış düzeltmeye dokunulmaz) → eski teklifin tutarı değişmez. Yeni proje / "Kopya — yeni teklif no" yeni fiyatla. */
  var PB = [
    {
      v: 1, from: '2026-12-10', series: 'REHAU_INOVA',
      // ABT ile aynı (INOVA 3000×2300 renkli: kasa 25, kanat 25, ortakayıt 35 €/m); beyaz = renkli / 1,2 (katalog oranı)
      set: { frame: [20.83, 25], winSash: [20.83, 25], doorSash: [20.83, 25], mullion: [29.17, 35] },
      old: {
        'profile|334508/09|white': 23.5, 'profile|334508/09|colored': 28.2,
        'profile|334511/12|white': 24.2, 'profile|334511/12|colored': 29.04,
        'profile|334513/14|white': 25.8, 'profile|334513/14|colored': 30.96,
      },
    },
    {
      // v13.138 basit sürme seti 2 kanatlık fiyattan HAREKETLİ KANAT BAŞINA fiyata (yarı); adet = hareketli kanat (2) → tutar aynı.
      // Birim değişikliği (fiyat değil): kayıtlı katalog ve projelerdeki elle yazılmış birim fiyat da yarıya iner (tarih fark etmez).
      v: 2, unit: 0.5,
      hw: {
        SURME_PERGE_SET: [46.36, 'Yerli Sürme Kanat Aksesuar Seti'],
        ROTO_SURME_CIFT_KOL: [61.74, 'İthal Roto Sürme Kanat Aksesuarı (SLINOVA)'],
        ROTO_SURME_4_SET: [123.48, 'İthal Roto Sürme 4 Kanat — Orta Kanat Aksesuarı (SLINOVA)'],
      },
    },
    {
      // v13.139 ek barel (kullanıcı 10.12: "her profile barel ekleyebilelim … barel fiyatı 35 euro, diğer para birimlerine otomatik")
      v: 3,
      add: { BAREL_EK: { key: 'BAREL_EK', code: 'BAREL', name: 'Ek Barel (Anahtarlı Silindir)', price: 35, category: 'barel' } },
    },
    {
      // v13.184 fiyat listesi (kullanıcı 15.12, YURT DIŞI SATIŞ PDF'leri: ADOPEN, REHAU ARTEVO, EURO 70 KASA 64, S 717): ED70 = Euro 70 kasa 64,
      // 3 fiyat: beyaz / renkli (1. grup) / 2. grup; açılı + kemerli liste fiyatı (eskiden beyaz × 1,45 / 2,25, renkli × 1,2).
      // Pervazlı kasa (listede yok) 2. grup = renkli × kasa oranı. Eski projelere `old` (+ 2. grup anahtarı eski renkli) çakılır.
      v: 4, from: '2026-12-16',
      ser: {"REHAU_ED70": {"set": {"frame": [16.09, 18.91, 24.94], "winSash": [17.84, 21.13, 28.15], "doorSash": [22.77, 25.88, 34.71], "doorSashOut": [24.58, 25.68, 34.41], "mullion": [17.24, 20.23, 26.84], "hok": [24.17, 27.53, 36.62], "renovationFrame40": [23.7, 28.44, 37.51], "renovationFrame60": [23.7, 28.44, 37.51]}, "shape": {"angledFrame": 23.6, "angledFrameC": 26.92, "angledFrameC2": 34.31, "angledSash": 23.6, "angledSashC": 26.92, "angledSashC2": 34.31, "angledMullion": 23.6, "angledMullionC": 26.92, "angledMullionC2": 34.31, "angledHok": 23.6, "angledHokC": 26.92, "angledHokC2": 34.31, "angledDoorSash": 30.85, "angledDoorSashC": 33.16, "angledDoorSashC2": 42.92, "archedAll": 34.56, "archedAllC": 40.71, "archedAllC2": 53.58}, "old": {"profile|1550880|white": 15.8, "profile|1550880|colored": 18.96, "profile|1550880|colored2": 18.96, "profile|1550880|white|angled": 22.91, "profile|1550880|colored|angled": 27.49, "profile|1550880|colored2|angled": 27.49, "profile|1550880|white|arched": 35.55, "profile|1550880|colored|arched": 42.66, "profile|1550880|colored2|arched": 42.66, "profile|1550650|white": 16.5, "profile|1550650|colored": 19.8, "profile|1550650|colored2": 19.8, "profile|1550650|white|angled": 23.93, "profile|1550650|colored|angled": 28.72, "profile|1550650|colored2|angled": 28.72, "profile|1550650|white|arched": 37.13, "profile|1550650|colored|arched": 44.56, "profile|1550650|colored2|arched": 44.56, "profile|1550870|white": 22.8, "profile|1550870|colored": 27.36, "profile|1550870|colored2": 27.36, "profile|1550870|white|angled": 33.06, "profile|1550870|colored|angled": 39.67, "profile|1550870|colored2|angled": 39.67, "profile|1550870|white|arched": 51.3, "profile|1550870|colored|arched": 61.56, "profile|1550870|colored2|arched": 61.56, "profile|1550615|white": 25.5, "profile|1550615|colored": 30.6, "profile|1550615|colored2": 30.6, "profile|1550615|white|angled": 36.98, "profile|1550615|colored|angled": 44.38, "profile|1550615|colored2|angled": 44.38, "profile|1550615|white|arched": 57.38, "profile|1550615|colored|arched": 68.86, "profile|1550615|colored2|arched": 68.86, "profile|1550610|white": 19.4, "profile|1550610|colored": 23.28, "profile|1550610|colored2": 23.28, "profile|1550610|white|angled": 28.13, "profile|1550610|colored|angled": 33.76, "profile|1550610|colored2|angled": 33.76, "profile|1550610|white|arched": 43.65, "profile|1550610|colored|arched": 52.38, "profile|1550610|colored2|arched": 52.38, "profile|1550085|white": 21.5, "profile|1550085|colored": 25.8, "profile|1550085|colored2": 25.8, "profile|1550085|white|angled": 31.18, "profile|1550085|colored|angled": 37.42, "profile|1550085|colored2|angled": 37.42, "profile|1550085|white|arched": 48.38, "profile|1550085|colored|arched": 58.06, "profile|1550085|colored2|arched": 58.06, "profile|1550999|colored2": 28.44, "profile|1550999|white|angled": 34.37, "profile|1550999|colored|angled": 41.24, "profile|1550999|colored2|angled": 41.24, "profile|1550999|white|arched": 53.33, "profile|1550999|colored|arched": 64.0, "profile|1550999|colored2|arched": 64.0, "profile|1550995|colored2": 28.44, "profile|1550995|white|angled": 34.37, "profile|1550995|colored|angled": 41.24, "profile|1550995|colored2|angled": 41.24, "profile|1550995|white|arched": 53.33, "profile|1550995|colored|arched": 64.0, "profile|1550995|colored2|arched": 64.0}}, "REHAU_ARTEVO": {"set": {"frame": [28.97, 34.76, 42.94], "flushSash": [35.54, 42.02, 52.37], "winSash": [35.54, 42.02, 52.37], "doorSash": [47.2, 53.02, 66.34], "doorSashOut": [47.2, 53.02, 66.34], "mullion": [36.78, 44.2, 55.19], "hok": [33.51, 37.46, 45.89], "renovationFrame40": [43.46, 52.15, 64.42], "renovationFrame60": [43.46, 52.15, 64.42]}, "shape": {"angledFrame": 42.81, "angledFrameC": 49.95, "angledFrameC2": 60.64, "angledSash": 42.81, "angledSashC": 49.95, "angledSashC2": 60.64, "angledMullion": 42.81, "angledMullionC": 49.95, "angledMullionC2": 60.64, "angledDoorSash": 57.42, "angledDoorSashC": 63.74, "angledDoorSashC2": 78.22, "archedAll": 67.89, "archedAllC": 81.09, "archedAllC2": 100.88, "angledHok": 42.41, "angledHokC": 49.48, "angledHokC2": 60.07, "angledRenovationFrame": 64.21, "angledRenovationFrameC": 74.92, "angledRenovationFrameC2": 90.95}, "old": {"profile|1555625|colored2": 34.76, "profile|1555625|colored|angled": 51.37, "profile|1555625|colored2|angled": 51.37, "profile|1555625|colored|arched": 81.47, "profile|1555625|colored2|arched": 81.47, "profile|1555235|colored": 42.65, "profile|1555235|colored2": 42.65, "profile|1555235|colored|angled": 51.37, "profile|1555235|colored2|angled": 51.37, "profile|1555235|colored|arched": 81.47, "profile|1555235|colored2|arched": 81.47, "profile|1555215|colored": 42.65, "profile|1555215|colored2": 42.65, "profile|1555215|colored|angled": 51.37, "profile|1555215|colored2|angled": 51.37, "profile|1555215|colored|arched": 81.47, "profile|1555215|colored2|arched": 81.47, "profile|1555245|colored": 56.64, "profile|1555245|colored2": 56.64, "profile|1555245|colored|angled": 68.9, "profile|1555245|colored2|angled": 68.9, "profile|1555245|colored|arched": 81.47, "profile|1555245|colored2|arched": 81.47, "profile|1555265|colored": 56.64, "profile|1555265|colored2": 56.64, "profile|1555265|colored|angled": 68.9, "profile|1555265|colored2|angled": 68.9, "profile|1555265|colored|arched": 81.47, "profile|1555265|colored2|arched": 81.47, "profile|1555565|colored": 44.14, "profile|1555565|colored2": 44.14, "profile|1555565|colored|angled": 51.37, "profile|1555565|colored2|angled": 51.37, "profile|1555565|colored|arched": 81.47, "profile|1555565|colored2|arched": 81.47, "profile|1555435|colored": 40.21, "profile|1555435|colored2": 40.21, "profile|1555435|colored|angled": 50.89, "profile|1555435|colored2|angled": 50.89, "profile|1555435|colored|arched": 81.47, "profile|1555435|colored2|arched": 81.47, "profile|1555695|colored2": 52.15, "profile|1555695|colored|angled": 77.05, "profile|1555695|colored2|angled": 77.05, "profile|1555695|colored|arched": 81.47, "profile|1555695|colored2|arched": 81.47, "profile|1555665|colored2": 52.15, "profile|1555665|colored|angled": 77.05, "profile|1555665|colored2|angled": 77.05, "profile|1555665|colored|arched": 81.47, "profile|1555665|colored2|arched": 81.47}}, "ATLANTIK_750": {"set": {"renovationFrame40": [13.93, 17.6], "renovationFrame60": [13.93, 17.6], "winSash": [12.67, 15.27], "doorSash": [15.02, 18.34], "doorSashOut": [15.02, 18.34], "mullion": [12.29, 14.95], "hok": [11.9, 14.18], "frame": [11.31, 13.57]}, "shape": {"angledFrame": 18.16, "angledFrameC": 20.91, "angledSash": 18.16, "angledSashC": 20.91, "angledMullion": 18.16, "angledMullionC": 20.91, "angledHok": 18.16, "angledHokC": 20.91, "angledDoorSash": 21.37, "angledDoorSashC": 25.01, "archedAll": 24.49, "archedAllC": 29.57}, "old": {"profile|P.A.750.1200.600.0.BC.01|white": 16.4, "profile|P.A.750.1200.600.0.BC.01|colored": 19.68, "profile|P.A.750.1200.600.0.BC.01|white|angled": 23.78, "profile|P.A.750.1200.600.0.BC.01|colored|angled": 28.54, "profile|P.A.750.1200.600.0.BC.01|white|arched": 36.9, "profile|P.A.750.1200.600.0.BC.01|colored|arched": 44.28, "profile|P.A.750.1260.600.0.BC.01|white": 16.95, "profile|P.A.750.1260.600.0.BC.01|colored": 20.34, "profile|P.A.750.1260.600.0.BC.01|white|angled": 24.58, "profile|P.A.750.1260.600.0.BC.01|colored|angled": 29.5, "profile|P.A.750.1260.600.0.BC.01|white|arched": 38.14, "profile|P.A.750.1260.600.0.BC.01|colored|arched": 45.77, "profile|P.A.75002200.600.0.B|colored": 15.5, "profile|P.A.75002200.600.0.B|white|angled": 18.37, "profile|P.A.75002200.600.0.B|colored|angled": 22.04, "profile|P.A.75002200.600.0.B|white|arched": 28.51, "profile|P.A.75002200.600.0.B|colored|arched": 34.21, "profile|P.A.75002100.600.0.B|white|angled": 21.78, "profile|P.A.75002100.600.0.B|colored|angled": 26.14, "profile|P.A.75002100.600.0.B|white|arched": 33.8, "profile|P.A.75002100.600.0.B|colored|arched": 40.56, "profile|P.A.75002150.600.0.B|white": 16.9, "profile|P.A.75002150.600.0.B|colored": 20.6, "profile|P.A.75002150.600.0.B|white|angled": 24.51, "profile|P.A.75002150.600.0.B|colored|angled": 29.41, "profile|P.A.75002150.600.0.B|white|arched": 38.03, "profile|P.A.75002150.600.0.B|colored|arched": 45.64, "profile|P.A.75003000.600.0.B|colored": 15.05, "profile|P.A.75003000.600.0.B|white|angled": 17.82, "profile|P.A.75003000.600.0.B|colored|angled": 21.38, "profile|P.A.75003000.600.0.B|white|arched": 27.65, "profile|P.A.75003000.600.0.B|colored|arched": 33.18, "profile|P.A.75003101.600.0.B|white|angled": 17.26, "profile|P.A.75003101.600.0.B|colored|angled": 20.71, "profile|P.A.75003101.600.0.B|white|arched": 26.78, "profile|P.A.75003101.600.0.B|colored|arched": 32.14, "profile|P.A.75001000.600.0.B|white|angled": 16.4, "profile|P.A.75001000.600.0.B|colored|angled": 19.68, "profile|P.A.75001000.600.0.B|white|arched": 25.45, "profile|P.A.75001000.600.0.B|colored|arched": 30.54}}},
      hwp: { AKS91001009: [14.99, 15.86], AKS91011011: [15.86, 17.61] },
      gl: { SN4164TP146SN: [101, 96.13] },
      ext: { FRAME_EXT_35X70: [[5.61, 6.87], [5.87, 7.21]] },
      trims: { TRIM_65X100: [16.66, 19.99], TRIM_75X145: [16.66, 19.99], TRIM_65X160: [16.66, 19.99], TRIM_60X130: [16.66, 19.99] },
      addSeries: 'REHAU_S717',
    },
    {
      // v13.185 alüminyum eşik yalnız kapı kanadının altında (Furkan 15.12: "yandaki sabite alüminyum eşik dönmesin"): yan sabit /
      // pencere bölmesinin altı normal kasa. Geometri değişikliği → bu tarihten önceki projelerin karışık (kapı + sabit) eşikli pozları
      // eski hâlinde ("bütün alt") çakılır: pos.thresholdSpan = 'full' (pbPin 'thr|…' işareti; "Kopya — yeni teklif no" kaldırır).
      v: 5, from: '2026-12-16', thr: true,
    },
    {
      // v13.186 2. grup renk listesiz serilerde (kullanıcı 15.12: "diğer modellerde 2. grup renk fiyat farkı ne kadar ise hesapla … uygula"):
      // listede 2. grup fiyatı olan ED70 (+%33) / ARTEVO (+%24) / S 717 (+%23) ortalaması → 2. grup renkte renkli fiyat × 1,27 (profil, açılı,
      // kemerli; Maliyet'te "Renkli 2. grup"). Bu tarihten önceki projeler eski hâliyle (renkli) çakılır: priceOverrides 'g2x|<seri>' = 1.
      v: 6, from: '2026-12-16', g2r: 1.27,
      g2s: ['REHAU_SYNEGO', 'REHAU_SYNEGO_COMPACT', 'REHAU_SYNEGO_NL', 'REHAU_SYNEGO_HST', 'REHAU_SYNEGO_SLIDE', 'REHAU_INOVA', 'REHAU_SLINOVA', 'REHAU_SLINOVA_X', 'REHAU_BRILLANT', 'REHAU_ED70_KRISTAL'],
      // v13.189 (kullanıcı 16.12: "adopende 2. grup renk yok, beyaz ve renkli var sadece, hemen geri al"): ADOPEN serileri listeden çıktı → 2. grup renkte renkli fiyat
    },
    {
      // v13.190 yeni cam (kullanıcı 16.12: "6+24+6 temp lowe cam da eklemen lazım, fiyatını glass tool'dan bizim hesaplama şekli ile hesapla"):
      // GlassTool'un kendi hesabı (RE + %7 cam zammı): 6 Temp. Low-E 80/64 (#2) + 24 Argon + 6 Temperli, sıcak kenar → 108,90 €/m²
      // (çift cam 47,28 + Temp. Low-E 12,5 + 2 × 6 mm kalınlık 9,2 + 2 × temper 8,5 + 24 mm boşluk 2,1 + sıcak kenar 4,5 = 101,78 × 1,07).
      // Ug / g / LT / Rw / ağırlık GlassTool performans hesabından. Yalnız ekleme: kayıtlı katalogda yoksa eklenir, eski projeler değişmez.
      v: 7,
      addGl: {
        TP6246SN: { key: 'TP6246SN', name: '6+24+6 Isıcam Sinerji Temperli', price: 108.9, category: 'Isıcam Sinerji (Low-E)', ug: 1.2, thicknessMm: 36, weightKgPerM2: 30, solarFactor: 60, lightTransmittance: 78, lrExt: 12, shadingCoeff: 0.69, rwDb: 34, ozkRw: 2, sisecamSpec: '6T(#2) + 24 Ar + 6T · LT %78 · g %60 · Rw 34 dB', frosted: false, ozkStyle: 'lowe', ozkComp: '6+24+6', ozkIgu: true, ozkTriple: false, ozkHk: 1 },
      },
    },
    {
      // v13.194 (kullanıcı 16.12: "bağ profili sana attığım exceldeki gibi olsun … bütün doğramalarda kanat başına tutar atacak şekilde,
      // exceldeki fiyatları baz alarak, slinova falan fark etmeksizin"): (1) birleşik pozun bağ profili 14,50 / 17,80 €/m yerine serinin liste
      // H-bağ fiyatı (CPL / cpl()); (2) İthal Roto basit sürme kanat aksesuarı listedeki gibi kanat başına 123,48 € (v13.138'de 61,74'e
      // inmişti; yerli 46,36 ve 4 kanat orta kanat seti 123,48 zaten kanat başına liste fiyatı). Bu tarihten önceki projelere eski fiyat çakılır.
      v: 8, from: '2026-12-17',
      hwSet: { ROTO_SURME_CIFT_KOL: [61.74, 123.48] },
      cplOld: { white: 14.5, colored: 17.8 },
    },
    {
      // v13.205 sineklik kapı kanadı 50 → 60 € (FS_PC). Bu tarihten önceki projelere eski 50 € çakılır (üç sineklik türü, |door anahtarı).
      v: 9, from: '2026-12-17',
      fsDoorOld: 50,
    },
    {
      // v13.212 cam menfez deliği (kullanıcı 19.12: "menfez fiyatı delik başı 10 € yap"): katalog kalemi (EUR taban → diğer para
      // birimleri otomatik), fiyat hw|MENFEZ_DELIK = pozdaki menfez sayısı. Yalnız ekleme: menfezsiz projeler değişmez.
      v: 10,
      add: { MENFEZ_DELIK: { key: 'MENFEZ_DELIK', code: 'MENFEZ', name: 'Cam Menfez Deliği', price: 10, category: 'menfez' } },
    },
  ]
  var PB_VER = PB[PB.length - 1].v
  function pbSetSeries(sr, set, shape) {
    var pf = Object.assign({}, sr.profiles)
    Object.keys(set).forEach(function (r) {
      if (!pf[r]) return
      var o = { white: set[r][0], colored: set[r][1] }
      if (set[r].length > 2) o.colored2 = set[r][2]
      pf[r] = Object.assign({}, pf[r], o)
    })
    var out = Object.assign({}, sr, { profiles: pf })
    if (shape) out.shapePricing = Object.assign({}, sr.shapePricing || {}, shape)
    return out
  }
  /* ---- v13.184 2. grup renk (kullanıcı 15.12: "2. grup renkler beyaz, hareli antrasit, antrasit, siyah, ceviz ve fındık dışındaki diğer
     renkler oluyor … ona göre fiyatlandır"). Kuralda adı geçen renkler (REHAU kartelasındaki aynı renkler dahil) 1. grup; geri kalan renkli
     renkler 2. grup. Profilin 2. grup fiyatı (colored2) varsa 2. grup renkte o kullanılır (anahtar profile|kod|colored2), yoksa renkli fiyat. */
  var G1 = { WHITE: 1, ANTHRACITE: 1, ANTHRACITE_SMOOTH: 1, BLACK: 1, DARK_OAK: 1, HAZELNUT: 1, RH_2053L: 1, RH_1862L: 1, RH_022071000001: 1, RH_1981L: 1, RH_1980L: 1, RH_2050L: 1 }
  function colG2(c) {
    if (!c || c.tier !== 'colored') return false
    if (c.priceGroup === 1 || c.priceGroup === 2) return c.priceGroup === 2
    return !G1[c.key]
  }
  function isG2(h, m) {
    return colG2(h) || colG2(m)
  }
  // v13.186: listede 2. grup fiyatı olmayan seride 2. grup oranı (eski projede 'g2x|<seri>' çakılıysa 0 → renkli fiyat, eskisi gibi)
  function g2r(sk, ov) {
    var b = PB[5]
    if (!b || b.v !== 6 || b.g2s.indexOf(sk) < 0) return 0
    if (ov && ov['g2x|' + sk]) return 0
    return b.g2r
  }
  // açılı / kemerli: programın anahtar sırası (pervazlı kasa → angledRenovationFrame ?? angledFrame; kapı kanadı → angledDoorSash ?? angledSash)
  function shK(te) {
    var r = te && te.role
    if (r === 'frame') return te.isRenovation ? ['angledRenovationFrame', 'angledFrame'] : ['angledFrame']
    if (r === 'doorSash') return ['angledDoorSash', 'angledSash']
    if (r === 'winSash') return ['angledSash']
    if (r === 'mullion') return ['angledMullion']
    if (r === 'hok') return ['angledHok']
    return []
  }
  // renkli şekil fiyatı: listede (…C / …C2) varsa o, yoksa programın beyaz × 1,2'si (fb)
  function shC(B, keys, fb, t2, r2) {
    var x = function (c) { return t2 && r2 ? Math.round(c * r2 * 100) / 100 : c }
    if (!B) return x(fb)
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i]
      if (B[k] == null) continue
      var c = B[k + 'C'] != null ? B[k + 'C'] : fb
      return t2 && B[k + 'C2'] != null ? B[k + 'C2'] : x(c)
    }
    return x(fb)
  }
  // seriye özel ek profil fiyatı (liste): kasa yükseltme (ölçüye göre 20 / 40-45 mm) ve ek pervaz; yoksa katalogdaki ortak fiyat
  var XP = {
    REHAU_ED70: { ext: [[30, 5.86, 7.36, 8.0], [1e9, 8.44, 11.0, 11.95]], TRIM_65X100: [11.72, 17.25, 24.67], TRIM_75X145: [16.66, 24.07, 32.48], TRIM_65X160: [15.71, 23.13, 31.38] },
    REHAU_ARTEVO: { ext: [[32, 11.53, 14.12, 18.37], [1e9, 16.35, 21.14, 27.48]], TRIM_65X100: [13.4, 19.72, 24.17], TRIM_75X145: [19.04, 27.51, 31.82], TRIM_65X160: [17.96, 26.43, 30.74] },
    ATLANTIK_750: { TRIM_60X130: [9.44, 14.42] },
    REHAU_S717: { TRIM_65X100: [11.72, 17.25, 21.15], TRIM_75X145: [16.66, 24.07, 27.84], TRIM_65X160: [15.71, 23.13, 26.9] },
  }
  function xpr(kind, sk, f, g2, size) {
    var t = XP[sk]
    if (!t) return null
    var row = null
    if (kind === 'ext') {
      var L = t.ext
      if (!L) return null
      var z = +size || 35
      for (var i = 0; i < L.length; i++) if (z <= L[i][0]) { row = L[i].slice(1); break }
    } else row = t[kind]
    if (!row) return null
    if (f !== 'colored') return { p: row[0], t: 'white' }
    if (g2 && row[2] != null) return { p: row[2], t: 'colored2' }
    return { p: row[1], t: 'colored' }
  }
  // v13.194 birleşik pozun bağ profili (H-bağ) seriye göre liste fiyatı [beyaz, renkli, 2. grup] (YURT DIŞI SATIŞ PDF'leri):
  // ED70 (Euro 70 kasa 64) 3,01 / 3,01 / 3,51 · ARTEVO 5,59 / 3,89 / 3,89 · S 717 3,41 · ADOPEN (bağ profili ince) 1,47 / 1,47.
  // Listede olmayan REHAU serileri katalogdaki REHAU bağ profili (70 mm: Nr.1 BT70, 80 mm+: SYNEGO/ARTEVO 3/80). Eski projelerde
  // 'extra|COUPLER_PROFILE|…' eski fiyatla çakılıdır (fiyat defteri v8) → Mi() o değeri kullanır.
  var CPL = { REHAU_ED70: [3.01, 3.01, 3.51], REHAU_ARTEVO: [5.59, 3.89, 3.89], REHAU_S717: [3.41, 3.41, 3.41] }
  function cpl(cat, pos) {
    try {
      var base = cat && cat.extras && cat.extras.COUPLER_PROFILE
      if (!base || !pos) return null
      var sk = pos.series, sr = cat.series && cat.series[sk], row = CPL[sk]
      if (!row && sr) {
        var br = String(sr.brand || '').toUpperCase()
        if (br.indexOf('ADOPEN') >= 0) row = [1.47, 1.47]
        else if (br.indexOf('REHAU') >= 0) {
          var x = cat.extras[(+sr.thickness || 0) <= 70 ? 'REHAU_CONNECT_70' : 'REHAU_CONNECT_SYNEGO']
          if (x) row = [x.price, x.colored != null ? x.colored : x.price]
        }
      }
      if (!row) return null
      var C = cat.colors || {}, g2 = row[2] != null && isG2(C[pos.color], C[pos.colorOutside || pos.color])
      return Object.assign({}, base, { price: row[0], colored: g2 ? row[2] : row[1] })
    } catch (e) {
      return null
    }
  }
  // v13.196 birleşik pozda birleşim türü (kullanıcı 16.12: "90 derece köşe dönüşü … bağ profili gibi atıyoruz onu da"):
  // coupledUnits[i].joint = 'c90' (90° köşe dönüş) | 'cang' (açılı köşe / erker); yoksa H-bağ (eskisi gibi, cpl).
  // Fiyat [beyaz, renkli, 2. grup] €/m — YURT DIŞI SATIŞ PDF'leri: ADOPEN 90° 8,73 / 12,17 · açılı 12,12 / 19,56;
  // ED70 (kasa 64) 26,39 / 32,75 / 45,70 · 31,24 / 39,50 / 55,82; ARTEVO 71,28 / 87,32 / 112,75 · 106,48 / 128,06 / 166,49;
  // S 717 90° 2,20 (açılı köşe yok). Listede olmayan REHAU serisi katalogdaki REHAU köşe profili (70 mm: 90° BT70,
  // 80 mm+: 90°/80; açılı: 135°/86), 2. grup ×1,27 (g2r). Seçim yapılmamış birleşik pozda hiçbir şey değişmez.
  var JNT = {
    REHAU_ED70: { c90: [26.39, 32.75, 45.7], cang: [31.24, 39.5, 55.82] },
    REHAU_ARTEVO: { c90: [71.28, 87.32, 112.75], cang: [106.48, 128.06, 166.49] },
    REHAU_S717: { c90: [2.2, 2.2, 2.2] }
  }
  var JNT_N = { c90: '90° Köşe Dönüş Profili', cang: 'Açılı Köşe (Erker) Profili' }
  function jntRow(cat, sk, kind) {
    var t = JNT[sk]
    if (t) return t[kind] || null
    var sr = cat && cat.series && cat.series[sk]
    if (!sr) return null
    var br = String(sr.brand || '').toUpperCase()
    if (br.indexOf('ADOPEN') >= 0) return kind === 'c90' ? [8.73, 12.17] : [12.12, 19.56]
    if (br.indexOf('REHAU') >= 0) {
      var x = cat.extras && cat.extras[kind === 'cang' ? 'REHAU_CORNER135_86' : (+sr.thickness || 0) <= 70 ? 'REHAU_CORNER90_70' : 'REHAU_CORNER90_SYNEGO']
      if (x) return [x.price, x.colored != null ? x.colored : x.price]
    }
    return null
  }
  function jntKinds(cat, pos) {
    var sk = pos && pos.series
    return ['c90', 'cang'].filter(function (k) {
      return !!jntRow(cat, sk, k)
    })
  }
  function jntSide(u) {
    return !!u && !u.detached && u.placement !== 'top' && u.placement !== 'bottom'
  }
  function jnt(cat, pos, u, ov) {
    try {
      if (!jntSide(u)) return null
      var kind = u && u.joint
      if (kind !== 'c90' && kind !== 'cang') return null
      var row = jntRow(cat, pos && pos.series, kind)
      if (!row) return null
      var C = cat.colors || {}, g2 = isG2(C[pos.color], C[pos.colorOutside || pos.color]), col = row[1]
      if (g2) {
        if (row[2] != null) col = row[2]
        else {
          var f = g2r(pos.series, ov)
          if (f) col = Math.round(row[1] * f * 100) / 100
        }
      }
      var key = kind === 'c90' ? 'CORNER90' : 'CORNERANG'
      return { kind: kind, key: key, code: kind === 'c90' ? 'KOSE90' : 'KOSEACI', name: JNT_N[kind], price: row[0], colored: col }
    } catch (e) {
      return null
    }
  }
  // sağ panel › birleşik birim › birleştirme profili satırının üstünde: H-bağ / 90° köşe / Açılı köşe
  function jointUi(n, u, patch) {
    try {
      var A = window.OZKV && window.OZKV.ae, pos = A && A.list && A.list[A.idx], cat = (APP && APP.getCatalog && APP.getCatalog()) || PJ.catalog || null
      if (u && (u.placement === 'top' || u.placement === 'bottom')) return null
      var ks = cat ? jntKinds(cat, pos) : ['c90', 'cang']
      if (!ks.length) return null
      var cur = u && (u.joint === 'c90' || u.joint === 'cang') ? u.joint : ''
      var opts = [['', 'H-bağ'], ['c90', '90° köşe']].concat(ks.indexOf('cang') >= 0 ? [['cang', 'Açılı köşe']] : [])
      if (ks.indexOf('c90') < 0) opts = opts.filter(function (o) { return o[0] !== 'c90' })
      var row = n.jsxs('div', {
        className: 'flex items-center justify-between gap-1 text-[10.5px]',
        'data-ozk-joint': '1',
        children: [
          n.jsx('span', { className: 'text-ink-300', children: 'Birleşim:' }),
          n.jsx('div', {
            className: 'flex flex-wrap justify-end gap-1',
            children: opts.map(function (o) {
              var on = cur === o[0]
              return n.jsx('button', {
                type: 'button',
                'data-ozk-jk': o[0] || 'h',
                title: o[0] ? 'Birleşim profili: ' + JNT_N[o[0]] + ' (seriye göre liste fiyatı, metre)' : 'Düz H-bağ profili',
                onClick: function () {
                  patch({ joint: o[0] || undefined })
                },
                className: 'rounded px-1.5 py-0.5 text-[9.5px] font-bold ' + (on ? 'bg-amber-500 text-ink-950' : 'bg-ink-900 text-ink-300 hover:bg-ink-800'),
                children: o[1]
              }, o[0] || 'h')
            })
          })
        ]
      })
      if (!cur) return row
      var btn = function (key, val, label, on, title) {
        return n.jsx('button', {
          type: 'button',
          'data-ozk-jx': key + ':' + val,
          title: title || '',
          onClick: function () {
            var o = {}
            o[key] = val
            patch(o)
          },
          className: 'rounded px-1.5 py-0.5 text-[9.5px] font-bold ' + (on ? 'bg-amber-500 text-ink-950' : 'bg-ink-900 text-ink-300 hover:bg-ink-800'),
          children: label
        }, key + val)
      }
      var out = u.jointDir !== 'in'
      var sub = [n.jsx('span', { className: 'text-ink-300', children: 'Köşe:' }),
        btn('jointDir', undefined, 'Dış köşe', out, 'Bina köşesi: birimler dışa çıkıntı yapar (3D iç tarafa kıvrılır)'),
        btn('jointDir', 'in', 'İç köşe', !out, 'İçe giren köşe')]
      if (cur === 'cang') {
        var a = Number(u.jointAng) || 135
        sub.push(n.jsx('span', { className: 'ml-1 text-ink-300', children: 'Açı:' }))
        ;[120, 135, 150].forEach(function (v) {
          sub.push(btn('jointAng', v === 135 ? undefined : v, v + '°', a === v, 'İki doğrama arasındaki iç açı'))
        })
      }
      return n.jsxs('div', {
        className: 'space-y-1',
        children: [row, n.jsx('div', { className: 'flex flex-wrap items-center justify-end gap-1 text-[10.5px]', 'data-ozk-joint2': '1', children: sub })]
      })
    } catch (e) {
      return null
    }
  }
  // 3D: köşe dönüşlü yan birim köşe profilinin ekseninde döner (90° = L, açılı = erker); birim içe (+z, iç taraf) kıvrılır
  function jntAng(u) {
    if (!jntSide(u)) return 0
    if (u.joint === 'c90') return 90
    if (u.joint === 'cang') {
      var a = Number(u.jointAng) || 135
      if (a < 91 || a > 179) a = 135
      return 180 - a
    }
    return 0
  }
  // 2D: köşe dönüşlü bağda katlama çizgisi (kesik) + açı rozeti (90° / 135°…); çizim açılımlı (düz) kalır
  function jnt2D(n, pos, q, x, y, w, h, X, C, ct) {
    try {
      if (!q || q.couplerOrientation !== 'vertical') return null
      var u = ((pos && pos.coupledUnits) || [])[q.unitIndex - 1], a = jntAng(u)
      if (!a) return null
      var lab = u.joint === 'c90' ? '90°' : (180 - a) + '°', inn = u.jointDir === 'in'
      var col = C ? '#b91c1c' : '#f97316', cx = x + w / 2, sw = Math.max(1, X || 1)
      var r = Math.max(70, Math.min(115, h * 0.075)), cy = y + h / 2
      var fs = r * 0.5, tf = ct ? ct(cx, cy) : void 0
      var k = r * 0.3
      return n.jsxs('g', {
        'data-ozk-j2d': u.joint,
        children: [
          n.jsx('line', { x1: cx, y1: y, x2: cx, y2: y + h, stroke: col, strokeWidth: sw * 1.3, strokeDasharray: sw * 10 + ' ' + sw * 4 + ' ' + sw * 2 + ' ' + sw * 4 }),
          n.jsxs('g', {
            transform: tf,
            children: [
              n.jsx('circle', { cx: cx, cy: cy, r: r, fill: C ? '#ffffff' : '#1c1917', stroke: col, strokeWidth: sw * 1.6 }),
              // küçük L / açı simgesi (köşenin plandan görünüşü)
              n.jsx('path', {
                d: u.joint === 'c90'
                  ? 'M ' + (cx - k) + ' ' + (cy - r * 0.62) + ' L ' + (cx - k) + ' ' + (cy - r * 0.62 + k) + ' L ' + (cx + k) + ' ' + (cy - r * 0.62 + k)
                  : 'M ' + (cx - k) + ' ' + (cy - r * 0.62 + k) + ' L ' + cx + ' ' + (cy - r * 0.62) + ' L ' + (cx + k) + ' ' + (cy - r * 0.62 + k),
                fill: 'none', stroke: col, strokeWidth: sw * 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
                transform: inn ? 'rotate(180 ' + cx + ' ' + (cy - r * 0.62 + k / 2) + ')' : void 0
              }),
              n.jsx('text', { x: cx, y: cy + fs * 0.75, textAnchor: 'middle', fontSize: fs, fontWeight: 800, fill: col, fontFamily: 'ui-sans-serif,system-ui,sans-serif', children: lab })
            ]
          })
        ]
      }, 'j2d-' + q.unitIndex)
    } catch (e) {
      return null
    }
  }
  function jnt3D(j, E, pos, se, U) {
    try {
      var cu = (pos && pos.coupledUnits) || [], Grp = null, cplObj = {}
      j.children.forEach(function (o) {
        var q = o.__ozq || o.__ozc
        if (!q) return
        if (o.__ozq) { Grp = Grp || o.constructor; o.__ozx0 = q.offsetX; o.__ozx1 = q.offsetX + q.geo.W_total }
        else { cplObj[q.unitIndex] = o; o.__ozx0 = q.couplerOffsetX; o.__ozx1 = q.couplerOffsetX + q.couplerWidthRectMm }
      })
      if (!Grp) return
      var js = (E.units || []).filter(function (q) {
        return q.unitIndex > 0 && q.couplerOrientation === 'vertical' && jntAng(cu[q.unitIndex - 1]) > 0
      })
      if (!js.length) return
      js.sort(function (a, b) {
        return Math.abs(b.couplerOffsetX - E.totalW / 2) - Math.abs(a.couplerOffsetX - E.totalW / 2)
      })
      js.forEach(function (q) {
        var c0 = q.couplerOffsetX, c1 = c0 + q.couplerWidthRectMm, right = q.offsetX >= c0
        var uu = cu[q.unitIndex - 1], ang = jntAng(uu) * Math.PI / 180 * (uu.jointDir === 'in' ? -1 : 1), th = right ? -ang : ang
        var px = ((c0 + c1) / 2) * U - se / 2
        var pv = new Grp()
        pv.position.set(px, 0, 0)
        pv.__ozx0 = right ? c0 : -1e9
        pv.__ozx1 = right ? 1e9 : c1
        var g = cplObj[q.unitIndex]
        j.children.slice().forEach(function (o) {
          if (o === pv || o === g || o.__ozx0 == null) return
          if (!(right ? o.__ozx0 >= c1 - 1 : o.__ozx1 <= c0 + 1)) return
          j.remove(o)
          o.position.x -= px
          pv.add(o)
        })
        if (g && g.parent === j) {
          j.remove(g)
          g.position.x -= px
          g.rotation.y = -th / 2
          pv.add(g)
        }
        pv.rotation.y = th
        j.add(pv)
      })
    } catch (e) {}
  }
  // S 717 basit sürme (REHAU): geometri / kesinti / sınırlar SLINOVA'dan (basit sürme, iki ray); fiyat listeden; orta kayıt + kenet kanada dahil (0)
  function s717(sl) {
    if (!sl || !sl.profiles) return null
    var c = JSON.parse(JSON.stringify(sl))
    c.key = 'REHAU_S717'
    c.name = 'S 717 Sürme (Basit Sürme)'
    c.shortName = 'S 717'
    c.priceNote = 'REHAU S 717 yurt dışı satış listesi (15.12.2026). Teknik ölçüler SLINOVA basit sürmeden alındı.'
    c.profileClass = ''
    c.technicalMeta = {}
    c.sealSystem = 'Çift fırça'
    var P = c.profiles
    P.frame = Object.assign({}, P.frame, { code: 'S717-KASA', name: 'REHAU S 717 Sürme Kasa (alüminyum ray dahil)', white: 26.82, colored: 33.54, colored2: 41.0 })
    if (P.renovationFrame40) P.renovationFrame40 = Object.assign({}, P.renovationFrame40, { code: 'S717-KASA-P', name: 'REHAU S 717 Pervazlı Sürme Kasa', white: 26.82, colored: 33.54, colored2: 41.0 })
    P.winSash = Object.assign({}, P.winSash, { code: 'S717-KANAT', name: 'REHAU S 717 Sürme Kanat (kanat kapama dahil)', white: 28.1, colored: 38.98, colored2: 48.3 })
    P.doorSash = Object.assign({}, P.winSash)
    P.mullion = Object.assign({}, P.mullion, { code: 'S717-OK', name: 'REHAU S 717 Orta Kenet (kanada dahil)', white: 0, colored: 0, colored2: 0 })
    P.hok = Object.assign({}, P.hok, { code: 'S717-HOK', name: 'REHAU S 717 Kenet (kanada dahil)', white: 0, colored: 0, colored2: 0 })
    return c
  }
  function pbCatalog(cat, defs) {
    try {
      PB.forEach(function (b) {
        var d = b.series && defs && defs.series && defs.series[b.series]
        if (d && d.profiles) defs.series[b.series] = pbSetSeries(d, b.set)
        if (b.hw && defs && defs.hardware)
          Object.keys(b.hw).forEach(function (k) {
            var h = defs.hardware[k]
            if (h) { h.price = b.hw[k][0]; h.name = b.hw[k][1] }
          })
        if (b.add && defs && defs.hardware)
          Object.keys(b.add).forEach(function (k) {
            if (!defs.hardware[k]) defs.hardware[k] = Object.assign({}, b.add[k])
          })
        if (b.v === 4 && defs) pb4Apply(defs, true)
        if (b.hwSet && defs && defs.hardware)
          Object.keys(b.hwSet).forEach(function (k) {
            var h = defs.hardware[k]
            if (h) h.price = b.hwSet[k][1]
          })
        if (b.addGl && defs && defs.glasses)
          Object.keys(b.addGl).forEach(function (k) {
            if (!defs.glasses[k]) defs.glasses[k] = Object.assign({}, b.addGl[k])
          })
      })
      // varsayılandan kopyalanan yeni katalog zaten yeni birimde doğar → bir daha çevrilmez
      if (defs && typeof defs === 'object') defs.ozkPB = PB_VER
      var have = (cat && +cat.ozkPB) || 0
      if (!cat || !cat.series || have >= PB_VER) return cat
      var ser = Object.assign({}, cat.series), hwo = cat.hardware ? Object.assign({}, cat.hardware) : null, gla = null
      PB.forEach(function (b) {
        if (b.v <= have) return
        if (b.series && ser[b.series] && ser[b.series].profiles) ser[b.series] = pbSetSeries(ser[b.series], b.set)
        if (b.hw && hwo)
          Object.keys(b.hw).forEach(function (k) {
            var h = hwo[k]
            // yeni birim fiyatındaysa (varsayılandan doğmuş) dokunma; değilse (eski 2 kanat fiyatı / elle yazılmış) aynı oranda
            if (h && h.price !== b.hw[k][0]) hwo[k] = Object.assign({}, h, { price: Math.round(h.price * b.unit * 100) / 100, name: b.hw[k][1] })
            else if (h) hwo[k] = Object.assign({}, h, { name: b.hw[k][1] })
          })
        // v13.194 liste fiyatı: kayıtlı katalogda eski fiyattaysa yeni fiyat (elle değiştirilmiş fiyata dokunulmaz)
        if (b.hwSet && hwo)
          Object.keys(b.hwSet).forEach(function (k) {
            var h = hwo[k]
            if (h && h.price === b.hwSet[k][0]) hwo[k] = Object.assign({}, h, { price: b.hwSet[k][1] })
          })
        // yeni kalem: kayıtlı katalogda yoksa eklenir (varsa — elle değiştirilmiş fiyat — dokunulmaz)
        if (b.add && hwo)
          Object.keys(b.add).forEach(function (k) {
            if (!hwo[k]) hwo[k] = Object.assign({}, b.add[k])
          })        // yeni cam: kayıtlı katalogda yoksa eklenir (fiyat zaten cam zammı dahil → ozkHk)
        if (b.addGl && cat.glasses)
          Object.keys(b.addGl).forEach(function (k) {
            if (!(gla || cat.glasses)[k]) { gla = gla || Object.assign({}, cat.glasses); gla[k] = Object.assign({}, b.addGl[k]) }
          })
      })
      var out = Object.assign({}, cat, { series: ser, ozkPB: PB_VER })
      if (hwo) out.hardware = hwo
      if (gla) out.glasses = gla
      if (have < 4) {
        if (out.glasses) out.glasses = Object.assign({}, out.glasses)
        if (out.extras) out.extras = Object.assign({}, out.extras)
        if (out.hardware) out.hardware = Object.assign({}, out.hardware)
        pb4Apply(out, false)
      }
      return out
    } catch (e) {
      return cat
    }
  }
  // v13.184 liste fiyatları kataloğa: varsayılanlar (dflt) her yüklemede; kayıtlı katalog bir kez (seri fiyatları yazılır, aksesuar / cam /
  // kasa yükseltme yalnız eski varsayılan değerindeyse — elle değiştirilmiş fiyata dokunulmaz)
  function pb4Apply(c, dflt) {
    var b = PB[3]
    if (!b || b.v !== 4 || !c || !c.series) return
    Object.keys(b.ser).forEach(function (k) {
      var sr = c.series[k]
      if (sr && sr.profiles) c.series[k] = pbSetSeries(sr, b.ser[k].set, b.ser[k].shape)
    })
    if (!c.series.REHAU_S717 && c.series.REHAU_SLINOVA) {
      var nw = s717(c.series.REHAU_SLINOVA)
      if (nw) c.series.REHAU_S717 = nw
    }
    if (c.hardware)
      Object.keys(b.hwp).forEach(function (k) {
        var h = c.hardware[k]
        if (h && (dflt || h.price === b.hwp[k][0])) c.hardware[k] = Object.assign({}, h, { price: b.hwp[k][1] })
      })
    if (c.glasses)
      Object.keys(b.gl).forEach(function (k) {
        var g = c.glasses[k], o = b.gl[k][0], n = b.gl[k][1]
        if (!g) return
        if (g.ozkHk) {
          if (dflt || g.price === hikedPrice(o)) c.glasses[k] = Object.assign({}, g, { price: hikedPrice(n) })
        } else if (dflt || g.price === o) c.glasses[k] = Object.assign({}, g, { price: n })
      })
    if (c.extras)
      Object.keys(b.ext).forEach(function (k) {
        var x = c.extras[k], o = b.ext[k][0], n = b.ext[k][1]
        if (x && (dflt || (x.price === o[0] && x.colored === o[1]))) c.extras[k] = Object.assign({}, x, { price: n[0], colored: n[1] })
      })
  }
  function pbDate(d) {
    d = String(d || '').trim()
    var m = d.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/)
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2)
    return d.slice(0, 10)
  }
  // projeyi yüklerken: fiyat değişikliğinden önceki projeye eski birim fiyatları çak (bir kez; proje.priceBook damgası)
  function pbPin(pr) {
    try {
      if (!pr || typeof pr !== 'object' || !Array.isArray(pr.positions)) return pr
      var have = +pr.priceBook || 0
      if (have >= PB_VER) return pr
      var d = pbDate(pr.date), js = null, ov = null, pin = null
      PB.forEach(function (b) {
        if (b.v <= have) return
        if (b.hw) {
          // birim değişikliği: projede bu setlere elle yazılmış birim fiyat varsa aynı oranda (tutar değişmesin)
          var po = pr.priceOverrides && typeof pr.priceOverrides === 'object' ? pr.priceOverrides : null
          Object.keys(b.hw).forEach(function (k) {
            var key = 'hw|' + k
            if (po && typeof po[key] === 'number') {
              ov = ov || Object.assign({}, po)
              ov[key] = Math.round(po[key] * b.unit * 1000) / 1000
            }
          })
          return
        }
        if (b.v === 4) {
          if (d && d >= b.from) return
          if (js === null) js = JSON.stringify(pr.positions)
          ov = ov || Object.assign({}, pr.priceOverrides && typeof pr.priceOverrides === 'object' ? pr.priceOverrides : {})
          pin = pin || Object.assign({}, pr.pbPin || {})
          var put = function (k, v) {
            if (Object.prototype.hasOwnProperty.call(ov, k)) return
            // 2. grup anahtarı eskiden renkli fiyattı: projede renkliye elle yazılmış fiyat varsa o
            if (k.indexOf('|colored2') > 0) {
              var ck = k.replace('|colored2', '|colored')
              if (typeof ov[ck] === 'number') v = ov[ck]
            }
            ov[k] = v
            pin[k] = v
          }
          var T3 = ['white', 'colored', 'colored2']
          Object.keys(b.ser).forEach(function (k) {
            if (js.indexOf('"' + k + '"') < 0) return
            var o = b.ser[k].old
            Object.keys(o).sort(function (x, y) { return (x.indexOf('colored2') > 0) - (y.indexOf('colored2') > 0) }).forEach(function (q) { put(q, o[q]) })
          })
          Object.keys(b.hwp).forEach(function (k) { put('hw|' + k, b.hwp[k][0]) })
          Object.keys(b.gl).forEach(function (k) {
            if (js.indexOf('"' + k + '"') < 0) return
            var g = hikedPrice(b.gl[k][0])
            put('glass|' + k, g)
            put('glass|' + k + '|arched', Math.round(g * 1.65 * 100) / 100)
            put('glass|' + k + '|angled', Math.round(g * 1.35 * 100) / 100)
          })
          if (/"frameExt":\{[^}]*"enabled":true/.test(js))
            Object.keys(b.ext).forEach(function (k) {
              var o = b.ext[k][0]
              T3.forEach(function (t, i) { put('extra|' + k + '|' + t, o[i ? 1 : 0]) })
            })
          if (/"perimeterTrim":\{[^}]*"enabled":true/.test(js))
            Object.keys(b.trims).forEach(function (k) {
              var o = b.trims[k]
              T3.forEach(function (t, i) { put('extra|' + k + '|' + t, o[i ? 1 : 0]) })
            })
          return
        }
        if (b.g2s) {
          if (d && d >= b.from) return
          if (js === null) js = JSON.stringify(pr.positions)
          b.g2s.forEach(function (k) {
            if (js.indexOf('"' + k + '"') < 0) return
            ov = ov || Object.assign({}, pr.priceOverrides && typeof pr.priceOverrides === 'object' ? pr.priceOverrides : {})
            pin = pin || Object.assign({}, pr.pbPin || {})
            if (!Object.prototype.hasOwnProperty.call(ov, 'g2x|' + k)) { ov['g2x|' + k] = 1; pin['g2x|' + k] = 1 }
          })
          return
        }
        if (b.hwSet) {
          if (d && d >= b.from) return
          if (js === null) js = JSON.stringify(pr.positions)
          ov = ov || Object.assign({}, pr.priceOverrides && typeof pr.priceOverrides === 'object' ? pr.priceOverrides : {})
          pin = pin || Object.assign({}, pr.pbPin || {})
          var put8 = function (k, v) {
            if (Object.prototype.hasOwnProperty.call(ov, k)) return
            ov[k] = v
            pin[k] = v
          }
          Object.keys(b.hwSet).forEach(function (k) { put8('hw|' + k, b.hwSet[k][0]) })
          if (/"coupledUnits":\[\{/.test(js)) {
            put8('extra|COUPLER_PROFILE|white', b.cplOld.white)
            put8('extra|COUPLER_PROFILE|colored', b.cplOld.colored)
          }
          return
        }
        if (b.fsDoorOld) {
          if (d && d >= b.from) return
          if (js === null) js = JSON.stringify(pr.positions)
          if (js.indexOf('"flyscreen') < 0) return
          ov = ov || Object.assign({}, pr.priceOverrides && typeof pr.priceOverrides === 'object' ? pr.priceOverrides : {})
          pin = pin || Object.assign({}, pr.pbPin || {})
          ;['SABIT', 'MENTESELI', 'PILELI'].forEach(function (t) {
            var k = 'extra|FLYSCREEN_' + t + '|door'
            if (!Object.prototype.hasOwnProperty.call(ov, k)) { ov[k] = b.fsDoorOld; pin[k] = b.fsDoorOld }
          })
          return
        }
        if (b.thr) {
          if (d && d >= b.from) return
          pin = pin || Object.assign({}, pr.pbPin || {})
          var pos2 = pr.positions.map(function (p) {
            if (!p || typeof p !== 'object') return p
            var q = p, mark = function (u, key) {
              if (u && u.threshold === 'alu20' && u.thresholdSpan !== 'full' && thrMixed(u.root)) { pin[key] = 1; return Object.assign({}, u, { thresholdSpan: 'full' }) }
              return u
            }
            q = mark(p, 'thr|' + p.id)
            if (Array.isArray(p.coupledUnits) && p.coupledUnits.length) {
              var cu = p.coupledUnits.map(function (u, i) { return mark(u, 'thr|' + p.id + '|' + i) })
              if (cu.some(function (u, i) { return u !== p.coupledUnits[i] })) q = Object.assign({}, q, { coupledUnits: cu })
            }
            return q
          })
          pr = Object.assign({}, pr, { positions: pos2 })
          return
        }
        if (!b.series || (d && d >= b.from)) return
        if (js === null) js = JSON.stringify(pr.positions)
        if (js.indexOf('"' + b.series + '"') < 0) return
        ov = ov || Object.assign({}, pr.priceOverrides && typeof pr.priceOverrides === 'object' ? pr.priceOverrides : {})
        pin = pin || Object.assign({}, pr.pbPin || {})
        Object.keys(b.old).forEach(function (k) {
          if (!Object.prototype.hasOwnProperty.call(ov, k)) {
            ov[k] = b.old[k]
            pin[k] = b.old[k]
          }
        })
      })
      var o = Object.assign({}, pr, { priceBook: PB_VER })
      if (ov) o.priceOverrides = ov
      if (pin) o.pbPin = pin
      return o
    } catch (e) {
      return pr
    }
  }
  // "Kopya — yeni teklif no" = yeni teklif → çakılı eski fiyatlar kalkar (elle değiştirilmişse kalır); revize teklif eski fiyatla devam eder
  function pbUnpin(pr) {
    if (!pr || !pr.pbPin) return pr
    var ov = Object.assign({}, pr.priceOverrides || {})
    Object.keys(pr.pbPin).forEach(function (k) {
      if (k.indexOf('thr|') === 0) {
        // v13.185: eski projede "bütün alt" çakılmış eşik → yeni teklifte yalnız kapı altı
        var a = k.split('|'), p = (pr.positions || []).find(function (x) { return x && x.id === a[1] })
        if (!p) return
        var u = a.length > 2 ? (p.coupledUnits || [])[+a[2]] : p
        if (u && u.thresholdSpan === 'full') delete u.thresholdSpan
        return
      }
      if (ov[k] === pr.pbPin[k]) delete ov[k]
    })
    pr.priceOverrides = ov
    delete pr.pbPin
    pr.priceBook = PB_VER
    return pr
  }
  function glassHike(cat, defs) {
    cat = pbCatalog(inovaFix(cat, defs), defs)
    try {
      if (defs && defs.glasses)
        Object.keys(defs.glasses).forEach(function (k) {
          var g = defs.glasses[k]
          if (!glassIsPanel(g) && !g.ozkHk) {
            g.price = hikedPrice(g.price)
            g.ozkHk = 1
          }
        })
      if (!cat || !cat.glasses || cat.ozkGlassHike) return flyUnit(cat)
      var gl = {}
      Object.keys(cat.glasses).forEach(function (k) {
        var g = cat.glasses[k]
        gl[k] = glassIsPanel(g) || g.ozkHk ? g : Object.assign({}, g, { price: hikedPrice(g.price), ozkHk: 1 })
      })
      return flyUnit(Object.assign({}, cat, { glasses: gl, ozkGlassHike: 1 }))
    } catch (e) {
      return cat
    }
  }
  // ---- Sineklik yalnız hareketli kanada (kullanıcı 09.12: "sinekliği sadece açılan kanat için atması lazım";
  // "bütün hoklara seçenek olarak sorsun, 1500'ün üstü hoklara otomatik çift atsın"; "sürmede sineklik sadece hareketli kanada") ----
  // Programın geometrisinden parçalar: açılır pencere/kapıda her açılır bölme (leaf rect: sash / door), HOK (pair / doorPair)
  // tek parça ya da sağa-sola iki parça (flyscreen.hok: 'single' | 'double' | yok = otomatik, bölme > 1500 mm → çift),
  // sürmede yalnız hareketli kanat (sashes slide / liftslide). Hiç açılır bölme yoksa eski hâl (bütün kasa).
  // Fiyat = toplam alan (m²) × €/m²; kesim listesi ve üretim CSV'si parça parça. Çizim (2D / 3D) şimdilik bütün kasa.
  var FS_HOK_MIN = 1500
  function fsPieces(pos, g) {
    var out = []
    var mode = (pos && pos.flyscreen && pos.flyscreen.hok) || 'auto'
    var r = function (v) { return Math.round(+v || 0) }
    var slideK = g.kind && g.kind !== 'casement' && g.kind !== 'alu' && g.kind !== 'cavity'
    if (slideK) {
      var ss = (g.sashes || []).filter(function (s) { return s && s.rect })
      ;ss.forEach(function (s) {
        // v13.138 basit sürmede "Sabit kanat" (ozFixed) hareketli sayılmaz → sineklik yalnız hareketli kanada
        if ((s.opening === 'slide' || s.opening === 'liftslide') && !s.ozFixed) out.push({ w: r(s.rect.w), h: r(s.rect.h), k: 'slide', x: r(s.rect.x), y: r(s.rect.y), s: fsSlideSide(s, ss) })
      })
      // v13.124 (kullanıcı 09.12: "Perge'de iki kanat da sürgülü açıldığı için sineklik yükseltmesiyle iki kanadı kapatacak şekilde
      //   ayarlıyoruz; aynı şekilde plise ve duble"): bütün kanatlar hareketliyse sineklik bütün kasayı kapatır — tek parça ya da
      //   duble (iki yarım, ortada buluşur; HOK ile aynı seçim, 1500 mm üstü otomatik duble). Alan = bütün kasa.
      var sp0 = g.flyscreenSpec || {}
      if (out.length >= 2 && out.length === ss.length && sp0.outerW && sp0.outerH) {
        var W = r(sp0.outerW), H = r(sp0.outerH)
        if (mode === 'double' || (mode !== 'single' && W > FS_HOK_MIN)) {
          var hw = Math.round(W / 2)
          return [{ w: hw, h: H, k: 'slideAll2', x: 0, y: 0 }, { w: W - hw, h: H, k: 'slideAll2', x: hw, y: 0 }]
        }
        return [{ w: W, h: H, k: 'slideAll', x: 0, y: 0 }]
      }
      return out
    }
    ;(g.leaves || []).forEach(function (l) {
      if (!l || !l.rect) return
      var w = r(l.rect.w), h = r(l.rect.h), x = r(l.rect.x), y = r(l.rect.y)
      var dr = l.fill === 'door' || l.fill === 'doorPair' ? 1 : 0
      if (l.fill === 'sash' || l.fill === 'door') out.push({ w: w, h: h, k: 'sash', x: x, y: y, d: dr, s: fsHingeSide(l, g) })
      else if (l.fill === 'pair' || l.fill === 'doorPair') {
        var dbl = mode === 'double' || (mode !== 'single' && w > FS_HOK_MIN)
        if (dbl) {
          var a = Math.round(w / 2)
          out.push({ w: a, h: h, k: 'hok2', x: x, y: y, d: dr }, { w: w - a, h: h, k: 'hok2', x: x + a, y: y, d: dr })
        } else out.push({ w: w, h: h, k: 'hok', x: x, y: y, d: dr })
      }
    })
    return out
  }
  // v13.162 plise sineklik hangi tarafa toplanır (kullanıcı 12.12: "sürmelerde sineklik sabit cama doğru açılır, normal kanatlarda
  //   da menteşeye doğru açılır, plise orada toplanır"): 'L' / 'R' (çizim koordinatı). Açılır kanat: menteşe tarafı (sash.hinge);
  //   sürme: kanadın kayma yönü (slideDir → komşu sabite doğru), yön yoksa en yakın öbür kanada doğru. Yalnız çizim; fiyat aynı.
  function fsHingeSide(l, g) {
    var sh = (g.sashes || []).filter(function (s) { return s && s.leafId === l.id })[0]
    return sh && sh.hinge === 'right' ? 'R' : 'L'
  }
  function fsSlideSide(s, all) {
    if (s.slideDir < 0) return 'L'
    if (s.slideDir > 0) return 'R'
    var cx = s.rect.x + s.rect.w / 2, best = null, bd = Infinity
    ;(all || []).forEach(function (o) {
      if (o === s || !o.rect) return
      var d = Math.abs(o.rect.x + o.rect.w / 2 - cx)
      if (d < bd) { bd = d; best = o }
    })
    return best && best.rect.x + best.rect.w / 2 > cx ? 'R' : 'L'
  }
  // v13.125 2D / 3D çizimde sineklik parça parça (kullanıcı 09.12: "2D ve 3D çizimde de sinekliği düzelt"):
  // çizim koordinatında (kasa sol üst = 0,0; mm) parça dikdörtgenleri. Bütün kasa (açılır kanat yok) eski çizimle aynı.
  function fsRects(g) {
    try {
      var sp = g && g.flyscreenSpec, W = +g.W || 0, H = +g.H || 0
      var ps = (sp && sp.parts) || []
      if (!ps.length || ps.some(function (q) { return q.k === 'all' || q.x == null || q.y == null })) return [{ x: 0, y: 0, w: W, h: H }]
      var R = ps.map(function (q) {
        if (q.k === 'slideAll') return { x: 0, y: 0, w: W, h: H }
        if (q.k === 'slideAll2') { var a = Math.round(W / 2); return q.x ? { x: a, y: 0, w: W - a, h: H, k2: 1 } : { x: 0, y: 0, w: a, h: H, k2: 1 } }
        return { x: q.x, y: q.y, w: q.w, h: q.h, k2: q.k === 'hok2' ? 1 : 0, mir: q.k !== 'hok2' && q.s === 'R' ? 1 : 0 }
      })
      // v13.130 duble sineklik (kullanıcı 09.12: "ortada dikmesi olmayan tek parça bir sineklik ve fotoselli kapı gibi açılan iki
      //   kanatlı sürmeli plise"): yan yana iki yarım = tek çerçeve; sol yarım sola, sağ yarım (aynalı) sağa toplanır, ortada buluşur.
      R.forEach(function (r) {
        if (!r.k2 || r.mir) return
        var m = R.filter(function (o) { return o !== r && o.k2 && !o.dbl && Math.abs(o.y - r.y) < 2 && Math.abs(o.h - r.h) < 2 && Math.abs(o.x - (r.x + r.w)) < 2 })[0]
        if (m) { r.dbl = 1; r.fw = r.w + m.w; m.dbl = 1; m.mir = 1 }
      })
      return R
    } catch (e) { return [{ x: 0, y: 0, w: +g.W || 0, h: +g.H || 0 }] }
  }
  // v13.130 sineklik fiyatı adet (kullanıcı 09.12: "m2 olarak değil adet olarak … pencerelerde kanat başına 40 euro, kapılarda 50,
  //   sürmelerde 60; duble olduğunda da yine çarpı iki"): her parça bir adet; tür pencere / kapı / sürme. Fiyat €, katalog kuralıyla
  //   (Maliyet'te kalem kalem düzenlenebilir, anahtar extra|FLYSCREEN_x|win/door/slide).
  // v13.205 (kullanıcı 16.12: "zarar ettirme aga düzelt"): kapı kanadı 50 → 60 € (plise kapı alışı sürmeyle aynı 47,55 / 52,30; renkli
  //   kapıda 50 € zarardı). Eski projelere fiyat defteri v9 ile 50 € çakılır (verilmiş teklif oynamaz).
  var FS_PC = { win: [40, 'pencere kanadı'], door: [60, 'kapı kanadı'], slide: [60, 'sürme kanat'] }
  function fsPcs(sp) {
    var ps = (sp && sp.parts && sp.parts.length) ? sp.parts : [{ w: sp && sp.outerW, h: sp && sp.outerH, k: 'all' }]
    var by = {}, out = []
    ps.forEach(function (q) {
      var t = /^slide/.test(q.k) ? 'slide' : q.d ? 'door' : 'win'
      if (!by[t]) { by[t] = { k: t, n: 0, p: FS_PC[t][0], t: FS_PC[t][1], parts: [] }; out.push(by[t]) }
      by[t].n++
      by[t].parts.push(q)
    })
    out.forEach(function (r) { r.dim = fsGroup({ parts: r.parts }, function (q) { return q.w + ' × ' + q.h }) })
    return out
  }
  // sineklik sipariş listesi: aynı ölçüdeki parçalar tek satır (adet × poz adedi)
  function fsRowParts(sp) {
    var ps = (sp && sp.parts) || []
    if (!ps.length) return [{ n: 1, w: sp.outerW, h: sp.outerH, mw: sp.meshClearW, mh: sp.meshClearH }]
    var m = [], ix = {}
    ps.forEach(function (q) { var t = q.w + 'x' + q.h; if (ix[t] == null) { ix[t] = m.length; m.push({ n: 0, w: q.w, h: q.h, mw: q.mw, mh: q.mh }) } m[ix[t]].n++ })
    return m
  }
  // ---- v13.139 Ek barel (kullanıcı 10.12: "her profile barel ekleyebilelim sürmeden tut da basit sürmeye hbsb ye kadar ve kapı profili
  // kullanılan bütün doğramalara kadar, zaten barelli olan aksesuarlarla oynama ama aksesuar yerinde ek olarak barel ekle seçeneğimiz olsun";
  // "barel fiyatı 35 euro"): kanat düğümünde `barrel: 1` → geometri kanadına ozBarrel → fiyat hw|BAREL_EK (katalog, EUR taban),
  // depo listesi ve teklif. Kanadın aksesuarı zaten barelliyse sayılmaz.
  var BR_KEY = 'BAREL_EK', BR_RX = /barel|brl\.|silindir|cylinder/i
  function brHas(h) {
    return !!(h && BR_RX.test(h.name || ''))
  }
  function brAttach(pos, g) {
    try {
      if (!g || !g.leaves || !pos || !pos.root) return g
      var ids = {}
      ;(function walk(n) {
        if (!n) return
        if (n.kind === 'split' && n.children)
          n.children.forEach(function (c) {
            walk(c && c.field ? c.field : c)
          })
        else if (n.barrel) ids[n.id] = 1
      })(pos.root)
      g.leaves.forEach(function (l) {
        if (ids[l.id] && l.hardwareKey) l.ozBarrel = 1
      })
    } catch (e) {}
    return g
  }
  function brN(l, cat) {
    if (!l || !l.ozBarrel || !l.hardwareKey) return 0
    return brHas(cat && cat.hardware && cat.hardware[l.hardwareKey]) ? 0 : l.ozBarrel
  }
  // aksesuar seçicinin altında tik: "＋ Barel ekle" (aksesuar zaten barelliyse gösterilmez)
  function brUi(n, node, hw, set, cat) {
    try {
      if (!node || !hw || brHas(hw)) return null
      var b = cat && cat.hardware && cat.hardware[BR_KEY]
      if (!b) return null
      return n.jsxs('label', {
        className: 'flex cursor-pointer items-center gap-1.5 rounded border border-ink-800 bg-ink-900 px-2 py-1 text-[10.5px] text-ink-200',
        title: 'Bu kanada ek anahtarlı barel (silindir) — fiyata ve depo listesine eklenir',
        children: [
          n.jsx('input', { type: 'checkbox', 'data-ozk-barrel': '1', checked: !!node.barrel, onChange: function (e) { set({ barrel: e.target.checked ? 1 : void 0 }) } }),
          '＋ Barel ekle (anahtarlı silindir)',
          n.jsx('span', { className: 'ml-auto font-mono font-bold text-gold-300', children: (+b.price || 0).toFixed(2) + ' €' }),
        ],
      })
    } catch (e) {
      return null
    }
  }
  // ---- Kanat içi orta kayıt (kullanıcı 13.12: "kanat içi orta kayıt atma"): kanat düğümünde sashBars {v, h} (eşit aralık).
  // Kanadın camı bölünür (cam ölçüleri programın sabit orta kayıt düşümüyle: eksen ± mullionAxisToFixedGlass), kayıt
  // programın orta kayıt listesine (geo.mullions, depth 9, ozSash) girer → fiyat / kesim / optimizasyon / 2D / 3D aynı yoldan.
  // sashBars olmayan pozda geometri birebir aynı.
  function sbIds(pos) {
    var ids = {}, n = 0
    ;(function walk(x) {
      if (!x) return
      if (x.kind === 'split' && x.children)
        x.children.forEach(function (c) { walk(c && c.field ? c.field : c) })
      else if (x.sashBars && ((+x.sashBars.v || 0) > 0 || (+x.sashBars.h || 0) > 0)) {
        ids[x.id] = { v: Math.max(0, Math.min(3, +x.sashBars.v || 0)), h: Math.max(0, Math.min(3, +x.sashBars.h || 0)) }
        // v13.210 isteğe bağlı yer: hy = yatay kayıt eksenleri, poz dış üst kenarından mm (ABT'den aktarılan kapılar: 1300).
        // Yoksa ya da adet tutmuyorsa eskisi gibi eşit aralık.
        var hy = x.sashBars.hy
        if (Array.isArray(hy) && hy.length === ids[x.id].h && hy.every(function (q) { return isFinite(+q) && +q > 0 }))
          ids[x.id].hy = hy.map(Number).sort(function (a, b) { return a - b })
        n++
      }
    })(pos && pos.root)
    return n ? ids : null
  }
  function sbAttach(pos, g, cat) {
    try {
      if (!g || !g.panes || !g.sashes || !g.mullions) return g
      var ids = sbIds(pos)
      if (!ids) return g
      var se = cat && cat.series && cat.series[pos.series]
      var ax = +((se && se.deductions && se.deductions.mullionAxisToFixedGlass) || 47)
      var mf = +((se && se.faces && se.faces.mullion) || 80)
      var out = []
      g.panes.forEach(function (p) {
        var b = ids[p.leafId], S = b && p.sashIndex !== void 0 && g.sashes[p.sashIndex]
        if (!S || p.panelModel || p.panelKind || !p.rect) return out.push(p)
        var R = p.rect, xs = [], ys = [], i
        for (i = 1; i <= b.v; i++) xs.push(R.x + (R.w * i) / (b.v + 1))
        if (b.hy) ys = b.hy.filter(function (q) { return q > R.y + 100 && q < R.y + R.h - 100 })
        if (!b.hy || ys.length !== b.h) { ys = []; for (i = 1; i <= b.h; i++) ys.push(R.y + (R.h * i) / (b.h + 1)) }
        var cx = [R.x].concat(xs, [R.x + R.w]), cy = [R.y].concat(ys, [R.y + R.h])
        var sub = []
        for (var r = 0; r < cy.length - 1; r++)
          for (var c = 0; c < cx.length - 1; c++) {
            var x0 = c === 0 ? cx[c] : cx[c] + ax, x1 = c === cx.length - 2 ? cx[c + 1] : cx[c + 1] - ax
            var y0 = r === 0 ? cy[r] : cy[r] + ax, y1 = r === cy.length - 2 ? cy[r + 1] : cy[r + 1] - ax
            sub.push(Object.assign({}, p, { rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, w: Math.round(x1 - x0), h: Math.round(y1 - y0), ozSub: r + '.' + c }))
          }
        if (sub.some(function (q) { return q.w < 100 || q.h < 100 })) {
          ;(g.warnings || (g.warnings = [])).push('Kanat içi orta kayıt: kanat bu bölme sayısı için çok küçük (cam < 100 mm) — bölünmedi.')
          return out.push(p)
        }
        var face = +S.face || 60, SR = S.rect, k = p.leafId + '-' + p.sashIndex
        xs.forEach(function (x, j) {
          var f = SR.y + face, t = SR.y + SR.h - face
          g.mullions.push({ id: 'sb-' + k + '-v' + j, dir: 'v', axis: x, from: f, to: t, cutLength: Math.round(t - f), depth: 9, ozSash: 1 })
        })
        ys.forEach(function (y, j) {
          var f = SR.x + face, t = SR.x + SR.w - face
          g.mullions.push({ id: 'sb-' + k + '-h' + j, dir: 'h', axis: y, from: f, to: t, cutLength: Math.round(t - f - xs.length * mf), depth: 9, ozSash: 1 })
        })
        out.push.apply(out, sub)
      })
      g.panes = out
    } catch (e) {}
    return g
  }
  // kanat panelinde (aksesuarın altında): Kanat içi orta kayıt — dikey / yatay adet (0–3, eşit aralık)
  function sbUi(n, node, set) {
    try {
      if (!node || node.kind === 'split' || node.fill === 'fixed') return null
      var b = node.sashBars || {}
      function sel(k, lbl) {
        return n.jsxs('label', {
          className: 'flex items-center gap-1',
          children: [lbl, n.jsx('select', {
            'data-ozk-sb': k, value: String(+b[k] || 0),
            className: 'h-6 rounded border border-ink-700 bg-ink-900 px-1 text-[10.5px] text-white',
            onChange: function (e) {
              var nb = { v: +b.v || 0, h: +b.h || 0 }
              nb[k] = +e.target.value || 0
              // elle verilmiş yatay kayıt yeri (hy) yalnız yatay adet değişince düşer
              if (b.hy != null && k !== 'h') nb.hy = b.hy
              set({ sashBars: nb.v || nb.h ? nb : void 0 })
            },
            children: [0, 1, 2, 3].map(function (v) { return n.jsx('option', { value: String(v), children: v ? String(v) : '—' }, v) }),
          })],
        })
      }
      return n.jsxs('div', {
        className: 'flex flex-wrap items-center gap-2 rounded border border-ink-800 bg-ink-900 px-2 py-1 text-[10.5px] text-ink-200',
        title: 'Kanadın camını bölen orta kayıt (programın orta kayıt profiliyle fiyatlanır; cam ölçüleri bölünür). Eşit aralıklı.',
        'data-ozk-sbui': '1',
        children: [n.jsx('span', { className: 'font-semibold', children: 'Kanat içi orta kayıt' }), sel('v', 'Dikey'), sel('h', 'Yatay')],
      }, 'ozk-sbui')
    } catch (e) {
      return null
    }
  }
  // ---- v13.185 alüminyum eşik yalnız kapı kanadının altında (k1 yaması: kapılı bölmede kapısız alt bölmenin alt kenarı 'frame').
  // Eşik açıklıkları = alt kenarı 'threshold' olan yaprakların x aralıkları. Bütün alt eşikse (eski / çakılı / yalnız kapı) null → çizim,
  // kesim ve fiyat birebir eskisi.
  function thrBottoms(nd, out) {
    if (!nd) return out
    if (nd.kind === 'split') {
      if (nd.dir === 'v') nd.children.forEach(function (c) { thrBottoms(c.field, out) })
      else if (nd.children.length) thrBottoms(nd.children[nd.children.length - 1].field, out)
    } else out.push(nd)
    return out
  }
  function thrMixed(root) {
    var b = thrBottoms(root, [])
    var d = b.filter(function (x) { return x.fill === 'door' || x.fill === 'doorPair' }).length
    return d > 0 && d < b.length
  }
  function thrSpans(g) {
    if (!g || !g.threshold || !Array.isArray(g.leaves)) return null
    var r = []
    g.leaves.forEach(function (L) { if (L && L.edges && L.edges.b === 'threshold' && L.rect) r.push([L.rect.x, L.rect.x + L.rect.w]) })
    if (!r.length) return null
    r.sort(function (a, b) { return a[0] - b[0] })
    var m = [r[0].slice()]
    for (var i = 1; i < r.length; i++) {
      var l = m[m.length - 1]
      if (r[i][0] <= l[1] + 1) l[1] = Math.max(l[1], r[i][1])
      else m.push(r[i].slice())
    }
    return m
  }
  function thrSeg(g) {
    try {
      var W = g && g.W, sp = thrSpans(g)
      if (!sp || !(W > 0) || g.shapeCategory !== 'rect') return null
      if (sp.length === 1 && sp[0][0] <= 1 && sp[0][1] >= W - 1) return null
      var out = [], x = 0
      sp.forEach(function (s) {
        if (s[0] > x + 1) out.push({ a: x / W, b: s[0] / W, t: false })
        out.push({ a: Math.max(0, s[0]) / W, b: Math.min(W, s[1]) / W, t: true })
        x = s[1]
      })
      if (x < W - 1) out.push({ a: x / W, b: 1, t: false })
      return out
    } catch (e) {
      return null
    }
  }
  // eşik fiyat boyu (mm, kesinti öncesi): bütün altsa W
  function thrLen(g) {
    var s = thrSeg(g)
    if (!s) return g.W
    return Math.round(s.reduce(function (a, q) { return a + (q.t ? (q.b - q.a) * g.W : 0) }, 0))
  }
  // eşiksiz alt açıklıklar (mm) → kesim listesinde "Kasa alt (sabit bölme altı)"
  function thrGaps(g) {
    var s = thrSeg(g)
    if (!s) return []
    return s.filter(function (q) { return !q.t }).map(function (q) { return Math.round((q.b - q.a) * g.W) })
  }
  // 2D: alt kenar parça parça (eşik / kasa)
  function thrDraw(n, seg, x0, y0, W, H, F, fill, stroke, sw) {
    var ch = []
    seg.forEach(function (q, i) {
      var a = x0 + q.a * W, b = x0 + q.b * W
      if (q.t) ch.push(n.jsx('rect', { x: a, y: y0 + H - 20, width: b - a, height: 20, fill: '#94a3b8', stroke: '#334155', strokeWidth: sw }, 't' + i))
      else {
        var ia = q.a <= 0 ? a + F : a, ib = q.b >= 1 ? b - F : b
        ch.push(n.jsx('polygon', { points: a + ',' + (y0 + H) + ' ' + b + ',' + (y0 + H) + ' ' + ib + ',' + (y0 + H - F) + ' ' + ia + ',' + (y0 + H - F), fill: fill, stroke: stroke, strokeWidth: sw }, 'f' + i))
      }
    })
    return n.jsx('g', { 'data-ozk-thr': 'part', children: ch })
  }
  function thrSide(seg, right, F) {
    var q = right ? seg[seg.length - 1] : seg[0]
    return q && q.t ? 20 : F
  }
  // 3D: programın kasası (eşikli) + eşik / kasa alt parçaları
  function thr3D(rl, eo, Mesh, Box, Mat, Z, D, B, z, ne, o, l) {
    var seg = Z && Z.threshold ? thrSeg(Z) : null
    if (!seg) return rl(D, B, z, ne, o, l, Z && Z.threshold)
    var g = rl(D, B, z, ne, o, l, !0)
    try {
      g.remove(g.children[g.children.length - 1])
      var m = Math.min(z, D / 3, B / 3)
      seg.forEach(function (q) {
        var w = (q.b - q.a) * D
        if (!(w > 0)) return
        if (q.t) {
          var t = new Mesh(new Box(w, 0.02, ne * 1.05), new Mat({ color: 11582149, metalness: 0.72, roughness: 0.28 }))
          t.position.set(q.a * D + w / 2, 0.01, 0); t.castShadow = !0; g.add(t)
        } else {
          var f = eo(w, m, ne, o, l)
          f.position.set(q.a * D + w / 2, m / 2, 0); g.add(f)
        }
      })
    } catch (e) {}
    return g
  }
  // Kapı Eşik Tipi altında: eşik genişliği (yalnız kapı + sabit / pencere karışık altta)
  function thrUi(n, ke, set) {
    try {
      if (!ke || ke.threshold !== 'alu20' || !thrMixed(ke.root)) return null
      return n.jsxs('label', {
        className: 'mt-1.5 block text-[10.5px] text-indigo-200', 'data-ozk-thrui': '1',
        children: ['Eşik genişliği', n.jsxs('select', {
          value: ke.thresholdSpan === 'full' ? 'full' : 'door',
          onChange: function (e) { set({ thresholdSpan: e.target.value === 'full' ? 'full' : void 0 }) },
          className: 'mt-1 h-7 w-full rounded-lg border border-ink-700 bg-ink-900 px-2 text-[11px] text-white',
          children: [n.jsx('option', { value: 'door', children: 'Yalnız kapı kanadının altında (yan sabit normal kasa)' }), n.jsx('option', { value: 'full', children: 'Bütün alt (sabit bölme dahil)' })],
        })],
      }, 'ozk-thrui')
    } catch (e) {
      return null
    }
  }
  function fsAttach(pos, g) {
    try {
      var sp = g && g.flyscreenSpec
      if (!sp || !sp.enabled) return g
      var ps = fsPieces(pos, g)
      var face = sp.frameFaceMm || 40
      if (!ps.length) ps = [{ w: sp.outerW, h: sp.outerH, k: 'all' }]
      sp.parts = ps.map(function (q) { return { w: q.w, h: q.h, k: q.k, x: q.x, y: q.y, d: q.d || 0, s: q.s || 'L', mw: Math.max(0, q.w - 2 * face), mh: Math.max(0, q.h - 2 * face) } })
      sp.areaM2 = Math.round(sp.parts.reduce(function (a, q) { return a + q.w * q.h }, 0) / 1e4) / 100
      sp.hokDouble = ps.some(function (q) { return q.k === 'hok2' })
    } catch (e) {}
    return g
  }
  // ---- Karolaj cam cam (kullanıcı 09.12: "karolaj atarken her cama ayrı ayrı atabilelim") ----
  // Pozun karolajı (pos.muntin: açık/kapalı, dikey × yatay, kalınlık, renk) bütün camlara gider; pos.muntinPanes[camKey]
  // = { enabled, cols, rows } o camı ayrı ayarlar (kalınlık / renk pozdan). camKey = bölme (leaf) id + o bölmedeki sıra
  // (çift kanatta 1, 2). Geometrideki her cama p.pk + p.mu (geçerli karolaj) yazılır; çizim, 3D, fiyat (metre) ve cam
  // listesi bunu okur. muntinPanes yoksa her şey eskisiyle birebir aynı.
  function muAttach(pos, g) {
    try {
      if (!g || !g.panes) return g
      var base = (pos && pos.muntin) || {}, ov = (pos && pos.muntinPanes) || {}, cnt = {}
      var bc = Math.max(0, +base.cols || 0), br = Math.max(0, +base.rows || 0)
      g.panes.forEach(function (p) {
        var lid = p.leafId || 'u'
        cnt[lid] = (cnt[lid] || 0) + 1
        p.pk = lid + '.' + cnt[lid]
        var o = ov[p.pk]
        p.mu = o && typeof o === 'object'
          ? { enabled: !!o.enabled, cols: Math.max(0, Math.min(6, o.cols != null ? +o.cols || 0 : bc)), rows: Math.max(0, Math.min(6, o.rows != null ? +o.rows || 0 : br)), own: 1 }
          : { enabled: !!base.enabled, cols: bc, rows: br }
        var vv = pos && pos.vents && pos.vents[p.pk]
        if (vtOk(vv)) p.vent = vv
      })
    } catch (e) {}
    return g
  }
  function muHas(pos) { return !!(pos && pos.muntinPanes && Object.keys(pos.muntinPanes).length) }
  function muGlass(g, p, cat) { return !(p.panelModel || (cat && cat.glasses && cat.glasses[p.glassKey] && cat.glasses[p.glassKey].panel)) }
  function muWhere(g, p) {
    var W = +g.W || 1, H = +g.H || 1, cx = (p.rect.x + p.rect.w / 2) / W, cy = (p.rect.y + p.rect.h / 2) / H
    var hx = cx < 0.36 ? 'sol' : cx > 0.64 ? 'sağ' : 'orta', vy = cy < 0.36 ? 'üst' : cy > 0.64 ? 'alt' : ''
    return (hx === 'orta' && !vy) ? 'orta' : [hx === 'orta' && vy ? '' : hx, vy].filter(Boolean).join(' ')
  }
  function muList(g, cat) {
    var n = 0
    return (g && g.panes || []).filter(function (p) { return p.rect && muGlass(g, p, cat) })
      .slice().sort(function (a, b) {
        if (a.rect.y + a.rect.h <= b.rect.y + 2) return -1
        if (b.rect.y + b.rect.h <= a.rect.y + 2) return 1
        return a.rect.x - b.rect.x })
      .map(function (p) { n++; return { p: p, n: n } })
  }
  // fiyat satırı: cam cam ayar varsa etiket; yoksa null (eski etiket)
  function muLabel(pos, g) {
    if (!muHas(pos)) return null
    var m = {}, k = []
    muList(g).forEach(function (x) { if (x.p.mu && x.p.mu.enabled && (x.p.mu.cols || x.p.mu.rows)) { var t = x.p.mu.cols + 'D × ' + x.p.mu.rows + 'Y'; if (!m[t]) { m[t] = 0; k.push(t) } m[t]++ } })
    return 'Cam İçi Karolaj (' + k.map(function (t) { return m[t] + ' cam ' + t }).join(', ') + ' · ' + ((pos.muntin && pos.muntin.widthMm) || 26) + 'mm)'
  }
  // teklif / üretim yazısı
  function muText(pos, g) {
    var mu = (pos && pos.muntin) || {}
    if (!muHas(pos)) return null
    var parts = []
    muList(g).forEach(function (x) { if (x.p.mu && x.p.mu.enabled && (x.p.mu.cols || x.p.mu.rows)) parts.push('Cam ' + x.n + ': ' + x.p.mu.cols + 'D×' + x.p.mu.rows + 'Y') })
    var cn = ''
    try { cn = OZKV.colorName ? OZKV.colorName(mu.color) || '' : '' } catch (e) {}
    return parts.length ? ' · Karolaj (' + parts.join(', ') + ', ' + (mu.widthMm || 26) + 'mm' + cn + ')' : ''
  }
  // cam siparişi notu (cam başına)
  function muNote(pos, p, cat, old) {
    if (!muHas(pos) || !p || !p.mu) return old
    if (!p.mu.enabled || !(p.mu.cols || p.mu.rows)) return ''
    var mu = pos.muntin || {}, c = cat && cat.colors && cat.colors[mu.color]
    return 'Karolaj ' + p.mu.cols + '×' + p.mu.rows + ' (' + (mu.widthMm || 26) + 'mm ' + ((c && c.name) || mu.color || '') + ')'
  }
  // panel: cam cam karolaj listesi
  function muUi(n, pos, geo, set) {
    try {
      var L = muList(geo)
      if (!L.length) return null
      var base = (pos && pos.muntin) || {}, ov = Object.assign({}, (pos && pos.muntinPanes) || {})
      var put = function (k, v) {
        var o = Object.assign({}, ov)
        if (v == null) delete o[k]; else o[k] = v
        set({ muntinPanes: Object.keys(o).length ? o : undefined })
      }
      var cls = 'h-7 rounded border border-ink-700 bg-ink-950 px-1 text-[11px] text-white'
      var rows = L.map(function (x) {
        var p = x.p, o = ov[p.pk], mode = !o ? 'same' : o.enabled ? 'on' : 'off'
        var c = o && o.cols != null ? o.cols : (+base.cols || 1), r = o && o.rows != null ? o.rows : (+base.rows || 1)
        var num = function (key, val) {
          return n.jsx('input', { type: 'number', min: 0, max: 6, value: val, title: key === 'cols' ? 'Dikey çubuk' : 'Yatay çubuk', 'aria-label': key === 'cols' ? 'Dikey çubuk' : 'Yatay çubuk', className: cls + ' w-11 text-center font-mono',
            onChange: function (e) { var v = Math.max(0, Math.min(6, parseInt(e.target.value, 10) || 0)); var z = { enabled: true, cols: c, rows: r }; z[key] = v; put(p.pk, z) } })
        }
        return n.jsxs('div', { className: 'flex flex-wrap items-center gap-1.5 border-t border-ink-800/70 pt-1.5', 'data-ozk-mu': p.pk, children: [
          n.jsxs('span', { className: 'min-w-[96px] text-[11px] text-ink-200', children: [n.jsx('b', { children: 'Cam ' + x.n }), ' ', n.jsx('span', { className: 'text-ink-400', children: (muWhere(geo, p) ? muWhere(geo, p) + ' · ' : '') + Math.round(p.w) + '×' + Math.round(p.h) })] }),
          n.jsxs('select', { value: mode, className: cls, 'aria-label': 'Cam ' + x.n + ' karolaj',
            onChange: function (e) { var v = e.target.value; put(p.pk, v === 'same' ? null : v === 'off' ? { enabled: false } : { enabled: true, cols: c, rows: r }) },
            children: [n.jsx('option', { value: 'same', children: base.enabled ? 'Pozla aynı (' + (+base.cols || 0) + 'D×' + (+base.rows || 0) + 'Y)' : 'Pozla aynı (yok)' }), n.jsx('option', { value: 'on', children: 'Bu camda karolaj' }), n.jsx('option', { value: 'off', children: 'Bu camda yok' })] }),
          mode === 'on' ? n.jsxs('span', { className: 'flex items-center gap-1 text-[10px] text-ink-400', children: [num('cols', c), 'D ×', num('rows', r), 'Y'] }) : null,
        ] }, p.pk)
      })
      var head = n.jsxs('div', { className: 'flex items-center justify-between pt-1', children: [
        n.jsx('span', { className: 'text-[11px] font-bold text-ink-300', children: 'Cam cam karolaj' }),
        Object.keys(ov).length ? n.jsx('button', { type: 'button', className: 'rounded bg-ink-800 px-2 py-0.5 text-[10px] text-ink-200 hover:bg-ink-700', onClick: function () { set({ muntinPanes: undefined }) }, children: 'Hepsi pozla aynı' }) : null,
      ] }, 'h')
      var kids = [head].concat(rows)
      if (!base.enabled && Object.keys(ov).some(function (k) { return ov[k] && ov[k].enabled })) {
        kids.push(n.jsxs('label', { className: 'flex items-center gap-1.5 pt-1 text-[10.5px] text-ink-400', children: ['Kalınlık',
          n.jsxs('select', { value: base.widthMm || 26, className: cls, onChange: function (e) { set({ muntin: Object.assign({}, base, { widthMm: parseInt(e.target.value, 10) || 26 }) }) },
            children: [n.jsx('option', { value: 18, children: '18 mm' }), n.jsx('option', { value: 26, children: '26 mm' }), n.jsx('option', { value: 45, children: '45 mm' })] })] }, 'w'))
      }
      kids.push(n.jsx('div', { className: 'text-[10px] text-ink-500', children: 'Cam numaraları çizimde soldan sağa, üstten alta. Kalınlık ve renk pozun karolaj ayarından.' }, 'i'))
      return n.jsx('div', { className: 'space-y-1 border-t border-ink-800 pt-2', 'data-ozk-mu-list': '1', children: kids })
    } catch (e) { return null }
  }
  // ---- Cam menfez deliği (kullanıcı 19.12: "camlar için menfez deliği açma özelliği koy, konumunu biz girebilelim, menfezin camın
  // sağından solundan üstünden kaç cm düşüleceğini … cam seçme yerinin altına koy"): pos.vents[camKey] = { d: çap mm, xr: 'L'|'R'|'C',
  // x: mm, yr: 'T'|'B'|'C', y: mm } (x / y = cam kenarından delik MERKEZİNE). camKey karolajla aynı (muAttach p.pk); geometride
  // p.vent. Fiyat: delik başı 10 € (v13.212, katalog MENFEZ_DELIK, hw|MENFEZ_DELIK). vents yoksa her şey birebir aynı.
  var VT_T = { TR: 'Cam menfez deliği', EN: 'Vent hole in glass', DE: 'Lüfterbohrung im Glas', NL: 'Ventilatiegat in glas', FR: "Trou d'aérateur dans le vitrage", IT: 'Foro per aeratore nel vetro', RU: 'Отверстие под вентилятор в стекле', AR: 'فتحة تهوية في الزجاج', ES: 'Orificio para aireador en el vidrio', PT: 'Furo para arejador no vidro' }
  var VT_GL = { TR: 'menfez', EN: 'vent hole', DE: 'Lüfterbohrung', NL: 'ventilatiegat', FR: 'trou d’aérateur', IT: 'foro aeratore', RU: 'отверстие вент.', AR: 'فتحة تهوية', ES: 'orificio aireador', PT: 'furo arejador' }
  function vtOk(v) { return !!(v && typeof v === 'object' && +v.d > 0) }
  function vtHas(pos) { var o = pos && pos.vents; return !!(o && typeof o === 'object' && Object.keys(o).some(function (k) { return vtOk(o[k]) })) }
  // cam kenarından delik merkezine (mm) → cam ortasına göre kayma
  function vtOff(v, w, h) {
    var x = +v.x || 0, y = +v.y || 0
    return {
      dx: v.xr === 'R' ? w / 2 - x : v.xr === 'C' ? 0 : x - w / 2,
      dy: v.yr === 'B' ? h / 2 - y : v.yr === 'C' ? 0 : y - h / 2,
    }
  }
  function vtCm(mm) { return String(Math.round((+mm || 0) / 10 * 10) / 10).replace('.', ',') }
  // cam siparişi (mm) her zaman metrik; teklif yazısı inç / feet modunda ABD birimi
  function vtLen(mm, metric) { return !metric && qdUS() ? qdIn(mm) : vtCm(mm) + ' cm' }
  function vtPos(v, metric) {
    var a = v.xr === 'C' ? 'yatayda ortada' : (v.xr === 'R' ? 'sağdan ' : 'soldan ') + vtLen(v.x, metric)
    var b = v.yr === 'C' ? 'dikeyde ortada' : (v.yr === 'B' ? 'alttan ' : 'üstten ') + vtLen(v.y, metric)
    return a + ', ' + b
  }
  function vtD(v, metric) { return 'Ø' + (!metric && qdUS() ? qdIn(v.d) : Math.round(+v.d) + ' mm') }
  // panel dolgu (sandviç / lambri / alu) camı değil → menfez sayılmaz (fiyattaki koşulla aynı)
  function vtPanel(p, cat) {
    try {
      cat = cat || (APP && APP.getCatalog && APP.getCatalog())
      return !!(p && (p.panelKind || p.panelModel || (cat && cat.glasses && cat.glasses[p.glassKey] && cat.glasses[p.glassKey].panel)))
    } catch (e) { return !!(p && p.panelKind) }
  }
  // cam siparişi satırında grup anahtarı: cam cam karolaj / menfez varsa aynı ölçülü camlar ayrı satır
  function paneTag(pos, L) {
    var t = ''
    if (muHas(pos) && L && L.mu) t += '|mu' + (L.mu.enabled ? L.mu.cols + 'x' + L.mu.rows : '0')
    if (L && vtOk(L.vent)) t += '|vt' + [L.vent.d, L.vent.xr, L.vent.x, L.vent.yr, L.vent.y].join(',')
    return t
  }
  // cam siparişi notu (karolaj notunun sonuna)
  function vtNote(pos, L, cat, old) {
    if (!L || !vtOk(L.vent)) return old
    var v = L.vent, g = cat && cat.glasses && cat.glasses[L.key]
    if ((g && g.panel) || L.isPanel) return old
    var tmp = /temp/i.test(String((g && g.name) || L.name || '') + ' ' + String((g && g.key) || L.key || ''))
    var t = 'Menfez deliği ' + vtD(v, 1) + ' (delik merkezi: ' + vtPos(v, 1) + ')' + (tmp ? ' — temperden ÖNCE delinir' : '')
    return old ? old + ' · ' + t : t
  }
  // teklif cam satırı
  function vtText(pos, geo, lang) {
    try {
      if (!vtHas(pos) || !geo || !geo.panes) return null
      var m = {}, k = []
      var cat = APP && APP.getCatalog && APP.getCatalog()
      geo.panes.forEach(function (p) {
        if (!vtOk(p.vent) || vtPanel(p, cat)) return
        var t = vtD(p.vent)
        if (!m[t]) { m[t] = 0; k.push(t) }
        m[t]++
      })
      if (!k.length) return null
      var L = String(lang || 'TR').toUpperCase()
      return ' · ' + (VT_T[L] || VT_T.EN) + ' ' + k.map(function (t) { return (m[t] > 1 ? m[t] + ' × ' : '') + t }).join(', ')
    } catch (e) { return null }
  }
  // detaylı teklif cam listesi: camın adının yanına
  function vtGl(pn, lang) {
    if (!pn || !vtOk(pn.vent) || vtPanel(pn)) return ''
    var L = String(lang || 'TR').toUpperCase()
    return ' · ' + (VT_GL[L] || VT_GL.EN) + ' ' + vtD(pn.vent)
  }
  // 2D: camın üstünde menfez (cam ölçüsü ile çizim alanı arasındaki fark iki yana eşit sayılır)
  function vtSvg(n, ge, X, paper) {
    try {
      if (!ge || !vtOk(ge.vent) || !ge.rect) return null
      var v = ge.vent, w = +ge.w || ge.rect.w, h = +ge.h || ge.rect.h, o = vtOff(v, w, h)
      var cx = ge.rect.x + ge.rect.w / 2 + o.dx, cy = ge.rect.y + ge.rect.h / 2 + o.dy, r = Math.max(8, +v.d / 2)
      var st = paper ? '#334155' : '#cbd5e1', sw = Math.max(0.6, X * 0.8)
      var kids = [
        n.jsx('circle', { cx: cx, cy: cy, r: r, fill: paper ? '#f8fafc' : '#e2e8f0', fillOpacity: 0.85, stroke: st, strokeWidth: sw }, 'a'),
        n.jsx('circle', { cx: cx, cy: cy, r: r * 0.7, fill: 'none', stroke: st, strokeWidth: sw * 0.7 }, 'b'),
        n.jsx('circle', { cx: cx, cy: cy, r: r * 0.4, fill: 'none', stroke: st, strokeWidth: sw * 0.7 }, 'c'),
        n.jsx('circle', { cx: cx, cy: cy, r: Math.max(2, r * 0.1), fill: st }, 'd'),
      ]
      return n.jsx('g', { className: 'pointer-events-none', 'data-ozk-vent': ge.pk || '1', children: kids }, 'ozk-vent')
    } catch (e) { return null }
  }
  // panel: cam seçiminin altında, cam başına menfez
  function vtUi(n, pos, geo, set) {
    try {
      if (!pos || pos.noGlass) return null
      var cat0 = APP && APP.getCatalog && APP.getCatalog()
      var L = muList(geo, cat0).filter(function (x) { return !vtPanel(x.p, cat0) })
      if (!L.length) return null
      var ov = Object.assign({}, (pos && pos.vents) || {})
      Object.keys(ov).forEach(function (k) { if (!vtOk(ov[k])) delete ov[k] })
      var us = qdUS(), unit = us ? 'in' : 'cm', f = us ? 25.4 : 10
      var put = function (k, v) {
        var o = Object.assign({}, ov)
        if (v == null) delete o[k]; else o[k] = v
        set({ vents: Object.keys(o).length ? o : undefined })
      }
      var cls = 'h-7 rounded border border-ink-700 bg-ink-950 px-1 text-[11px] text-white'
      var show = function (mm) { var s = Math.round((+mm || 0) / f * 100) / 100; return String(s).replace('.', ',') }
      var read = function (t) { var s = parseFloat(String(t || '').replace(',', '.')); return isFinite(s) && s >= 0 ? Math.round(s * f * 10) / 10 : null }
      var numIn = function (k, v, key, label, title) {
        var cur = v[key]
        return n.jsx('input', {
          type: 'text', inputMode: 'decimal', defaultValue: key === 'd' ? String(Math.round(+cur)) : show(cur), title: title, 'aria-label': label,
          className: cls + ' w-14 text-center font-mono', 'data-ozk-vent-in': key,
          onBlur: function (e) {
            var mm = key === 'd' ? (function () { var s = parseFloat(String(e.target.value).replace(',', '.')); return isFinite(s) && s > 0 ? Math.round(s) : null })() : read(e.target.value)
            if (mm == null || mm === +cur) { e.target.value = key === 'd' ? String(Math.round(+cur)) : show(cur); return }
            var z = Object.assign({}, v); z[key] = mm; put(k, z)
          },
          onKeyDown: function (e) { if (e.key === 'Enter') e.target.blur() },
        }, k + key + cur)
      }
      var warn = function (p, v) {
        var w = +p.w, h = +p.h, r = +v.d / 2, o = vtOff(v, w, h)
        var ex = w / 2 - Math.abs(o.dx) - r, ey = h / 2 - Math.abs(o.dy) - r
        if (ex < 0 || ey < 0) return 'Delik camın dışına taşıyor'
        if (Math.min(ex, ey) < 50) return 'Delik kenarı cam kenarına ' + Math.round(Math.min(ex, ey)) + ' mm — çıta altında kalabilir, kontrol et'
        return ''
      }
      var rows = L.map(function (x) {
        var p = x.p, v = ov[p.pk]
        var nm = n.jsxs('span', { className: 'min-w-[96px] text-[11px] text-ink-200', children: [n.jsx('b', { children: 'Cam ' + x.n }), ' ', n.jsx('span', { className: 'text-ink-400', children: (muWhere(geo, p) ? muWhere(geo, p) + ' · ' : '') + Math.round(p.w) + '×' + Math.round(p.h) })] })
        if (!v) {
          return n.jsxs('div', { className: 'flex flex-wrap items-center gap-1.5 border-t border-ink-800/70 pt-1.5', 'data-ozk-vent-row': p.pk, children: [nm,
            n.jsx('button', { type: 'button', className: 'rounded bg-ink-800 px-2 py-0.5 text-[10.5px] text-ink-100 hover:bg-ink-700', 'data-ozk-vent-add': p.pk,
              onClick: function () { put(p.pk, { d: 120, xr: 'L', x: Math.round(p.w / 2), yr: 'T', y: Math.min(250, Math.round(p.h / 2)) }) }, children: '＋ Menfez deliği' })] }, p.pk)
        }
        var wtx = warn(p, v), oo = vtOff(v, +p.w, +p.h)
        var vx = Object.assign({}, v, { xr: 'L', yr: 'T', x: Math.round((+p.w / 2 + oo.dx) * 10) / 10, y: Math.round((+p.h / 2 + oo.dy) * 10) / 10 })
        return n.jsxs('div', { className: 'space-y-1 border-t border-ink-800/70 pt-1.5', 'data-ozk-vent-row': p.pk, children: [
          n.jsxs('div', { className: 'flex flex-wrap items-center gap-1.5', children: [nm,
            n.jsxs('span', { className: 'flex items-center gap-1 text-[10.5px] text-ink-300', children: ['Ø', numIn(p.pk, vx, 'd', 'Menfez çapı (mm)', 'Delik çapı (mm)'), 'mm'] }),
            [120, 160].map(function (d) {
              return n.jsx('button', { type: 'button', className: 'rounded px-1.5 py-0.5 text-[10px] ' + (+v.d === d ? 'bg-brand-500/30 text-white' : 'bg-ink-800 text-ink-300 hover:bg-ink-700'),
                onClick: function () { put(p.pk, Object.assign({}, vx, { d: d })) }, children: d }, 'd' + d)
            }),
            n.jsx('button', { type: 'button', className: 'ms-auto rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-200 hover:bg-rose-500/30', title: 'Menfezi kaldır', 'data-ozk-vent-del': p.pk,
              onClick: function () { put(p.pk, null) }, children: '✕' }),
          ] }),
          n.jsxs('div', { className: 'flex flex-wrap items-center gap-1.5 text-[10.5px] text-ink-300', children: [
            'Soldan', n.jsxs('span', { className: 'flex items-center gap-1', children: [numIn(p.pk, vx, 'x', 'Soldan (' + unit + ')', 'Camın sol kenarından delik merkezine'), unit] }),
            'Üstten', n.jsxs('span', { className: 'flex items-center gap-1', children: [numIn(p.pk, vx, 'y', 'Üstten (' + unit + ')', 'Camın üst kenarından delik merkezine'), unit] }),
            n.jsx('button', { type: 'button', className: 'rounded px-1.5 py-0.5 text-[10px] ' + (Math.abs(+vx.x - p.w / 2) < 0.6 ? 'bg-brand-500/30 text-white' : 'bg-ink-800 text-ink-200 hover:bg-ink-700'), title: 'Deliği camın dikey ekseninde ortala (soldan = cam genişliğinin yarısı)', 'data-ozk-vent-mid': p.pk,
              onClick: function () { put(p.pk, Object.assign({}, vx, { x: Math.round(p.w / 2 * 10) / 10 })) }, children: '⇔ Ortala' }),
          ] }),
          wtx ? n.jsx('div', { className: 'text-[10px] text-amber-300', children: '⚠ ' + wtx }) : null,
        ] }, p.pk)
      })
      var head = n.jsxs('div', { className: 'flex items-center justify-between pt-1', children: [
        n.jsx('span', { className: 'text-[11px] font-bold text-ink-300', children: 'Menfez deliği (cam)' }),
        Object.keys(ov).length ? n.jsx('span', { className: 'text-[10px] text-ink-500', children: Object.keys(ov).length + ' menfez · delik başı 10 €' }) : null,
      ] }, 'h')
      var kids = [head].concat(rows)
      kids.push(n.jsx('div', { className: 'text-[10px] text-ink-500', children: 'Soldan / üstten: camın kenarından delik MERKEZİNE (' + unit + '). Çapı elle de yazabilirsin. Cam numaraları soldan sağa, üstten alta. Temperli camda delik temperden önce açılır (cam siparişine yazılır).' }, 'i'))
      return n.jsx('div', { className: 'mt-1.5 space-y-1 rounded-lg border border-ink-800 bg-ink-950/60 px-2 py-1.5', 'data-ozk-vent-list': '1', children: kids }, 'ozk-vent-ui')
    } catch (e) { return null }
  }
  function fsGroup(sp, key) {
    var m = [], ix = {}
    ;(sp.parts || []).forEach(function (q) {
      var t = key(q)
      if (ix[t] == null) { ix[t] = m.length; m.push({ t: t, n: 0 }) }
      m[ix[t]].n++
    })
    return m.map(function (x) { return (x.n > 1 ? x.n + ' × ' : '') + x.t }).join(' + ')
  }
  function fsDim(sp) {
    if (!sp || !sp.parts) return sp ? sp.outerW + ' × ' + sp.outerH : ''
    return fsGroup(sp, function (q) { return q.w + ' × ' + q.h })
  }
  function fsMesh(sp) {
    if (!sp || !sp.parts) return sp ? sp.meshClearW + ' × ' + sp.meshClearH : ''
    return fsGroup(sp, function (q) { return q.mw + ' × ' + q.mh })
  }
  function fsCut(sp) {
    if (!sp || !sp.parts) return sp ? '2×' + sp.cutHorizMm + ' + 2×' + sp.cutVertMm : ''
    return fsGroup(sp, function (q) { return '(2×' + q.w + ' + 2×' + q.h + ')' })
  }
  function fsArea(sp) {
    return sp && sp.areaM2 != null ? sp.areaM2 : Math.round(((sp && sp.outerW) || 0) * ((sp && sp.outerH) || 0) / 1e4) / 100
  }
  // Kesim listesi: her parçaya 2 yatay + 2 dikey (aynı ölçüler birleşir)
  function fsCutPush(arr, sp) {
    var ps = (sp && sp.parts) || [{ w: sp.cutHorizMm, h: sp.cutVertMm }]
    var add = function (len, lbl) {
      for (var i = 0; i < arr.length; i++) {
        var x = arr[i]
        if (x.role === 'flyscreen' && x.ozkFs && x.length === len && x.label === lbl) { x.qty += 2; return }
      }
      arr.push({ category: 'flyscreen', role: 'flyscreen', code: 'ALU.SNK.3040', name: 'Sineklik Alüminyum Kasa (30×40 mm)', length: len, qty: 2, angle: '45/45', label: lbl, ozkFs: 1 })
    }
    ps.forEach(function (q) { add(q.w, 'Sineklik yatay (üst/alt)') })
    ps.forEach(function (q) { add(q.h, 'Sineklik dikey (yan)') })
    return arr.length
  }
  // Üretim CSV satırı: [dış ölçü, net tül, yatay kesim, dikey kesim]
  function fsCsv(sp, qty) {
    var q = Math.max(1, +qty || 1)
    if (!sp.parts) return [sp.outerW + ' × ' + sp.outerH, sp.meshClearW + ' × ' + sp.meshClearH, 2 * q + ' adet × ' + sp.cutHorizMm + ' mm', 2 * q + ' adet × ' + sp.cutVertMm + ' mm']
    return [fsDim(sp), fsMesh(sp),
      sp.parts.map(function (p) { return 2 * q + ' adet × ' + p.w + ' mm' }).join(' + '),
      sp.parts.map(function (p) { return 2 * q + ' adet × ' + p.h + ' mm' }).join(' + ')]
  }
  // Sineklik panelinde: parça özeti + HOK seçeneği (yalnız HOK'lu pozda)
  // camsız tiki (pozun cam seçiminin altında; ana poz + bitişik birimler birlikte)
  function ngUi(n, pos, set) {
    try {
      var on = !!(pos && pos.noGlass)
      return n.jsxs('label', {
        className: 'mt-1.5 flex cursor-pointer items-start gap-2 rounded-lg border px-2 py-1.5 text-[11px] ' + (on ? 'border-amber-500/60 bg-amber-500/10 text-amber-100' : 'border-ink-800 bg-ink-950/60 text-ink-300'),
        children: [
          n.jsx('input', { type: 'checkbox', checked: on, className: 'mt-0.5', onChange: function (e) { set(!!e.target.checked) } }),
          n.jsxs('span', { children: [n.jsx('b', { children: 'Camsız (cam yok)' }), on ? ' — cam fiyata, ağırlığa ve cam listelerine girmez; teklifte cam yerine “None” yazar. Seçili cam yalnız çıta kalınlığı için.' : ' — camsız teklif için işaretleyin'] }),
        ],
      }, 'ozk-ng')
    } catch (e) {
      return null
    }
  }
  function fsUi(n, pos, geo, set) {
    try {
      var fs = (pos && pos.flyscreen) || {}
      if (!fs.type || fs.type === 'NONE') return null
      var hasHok = (geo.leaves || []).some(function (l) { return l && (l.fill === 'pair' || l.fill === 'doorPair') })
      var sp = geo.flyscreenSpec || {}
      var ps = sp.parts || []
      var all = ps.length === 1 && ps[0].k === 'all'
      var slAll = ps.some(function (q) { return q.k === 'slideAll' || q.k === 'slideAll2' })
      var kids = [
        n.jsx('div', { className: 'text-[10.5px] text-sky-200', children: all
          ? 'Açılır kanat yok — sineklik bütün kasaya: ' + fsDim(sp) + ' mm'
          : slAll
            ? 'İki kanat da sürgülü — sineklik (yükseltmeli) iki kanadı da kapatır: ' + (ps.length > 1 ? 'duble (ortadan açılır) ' : 'tek parça ') + fsDim(sp) + ' mm'
            : 'Yalnız hareketli kanat: ' + ps.length + ' adet · ' + fsDim(sp) + ' mm' }, 'a'),
        n.jsx('div', { className: 'text-[10.5px] font-semibold text-sky-100', children: 'Fiyat: ' + fsPcs(sp).map(function (r) { return r.n + ' × ' + r.p + ' € (' + r.t + ')' }).join(' + ') }, 'p'),
      ]
      if (hasHok || slAll) {
        var big = slAll ? ps.length > 1 && !fs.hok : (geo.leaves || []).some(function (l) { return l && (l.fill === 'pair' || l.fill === 'doorPair') && l.rect && l.rect.w > FS_HOK_MIN })
        if (slAll && !fs.hok) big = (sp.outerW || 0) > FS_HOK_MIN
        kids.push(n.jsxs('label', { className: 'flex items-center gap-2 text-[11px] text-sky-100', children: [
          n.jsx('span', { className: 'whitespace-nowrap font-semibold', children: slAll ? 'Sürme sineklik' : 'HOK sineklik' }),
          n.jsxs('select', { value: fs.hok || 'auto', className: 'h-7 flex-1 rounded-lg border border-ink-700 bg-ink-900 px-1 text-[11px] text-white',
            onChange: function (e) { var f = Object.assign({}, fs); if (e.target.value === 'auto') delete f.hok; else f.hok = e.target.value; set({ flyscreen: f }) },
            children: [
              n.jsx('option', { value: 'auto', children: 'Otomatik (' + FS_HOK_MIN + ' mm üstü ' + (slAll ? 'duble' : 'çift') + ') — şu an ' + (big ? (slAll ? 'duble' : 'çift') : 'tek') }, 'a'),
              n.jsx('option', { value: 'single', children: 'Tek parça' }, 's'),
              n.jsx('option', { value: 'double', children: 'Duble — ortadan açılır, iki yana toplanır' }, 'd'),
            ] }),
        ] }, 'h'))
      }
      return n.jsxs('div', { className: 'space-y-1 rounded-lg border border-sky-500/25 bg-sky-950/20 p-2', children: kids })
    } catch (e) {
      return null
    }
  }
  // v13.123 sineklik fiyatı m² (kullanıcı 09.12): kayıtlı katalogdaki sineklik kalemlerinin birimi yalnız yazı olarak m² olur; fiyat aynı kalır.
  function flyUnit(cat) {
    try {
      var ex = cat && cat.extras
      if (!ex) return cat
      var ch = null
      ;['FLYSCREEN_SABIT', 'FLYSCREEN_MENTESELI', 'FLYSCREEN_PILELI'].forEach(function (k) {
        if (ex[k] && ex[k].unit !== 'm²') {
          ch = ch || Object.assign({}, ex)
          ch[k] = Object.assign({}, ex[k], { unit: 'm²' })
        }
      })
      return ch ? Object.assign({}, cat, { extras: ch }) : cat
    } catch (e) {
      return cat
    }
  }
  // Kurlar TCMB'den (kullanıcı isteği): 12 saatte bir, OIE sunucusundaki /api/tcmb üzerinden (döviz satış, EUR tabanlı).
  // Yalnız katalogda olan para birimleri güncellenir; TCMB'ye ulaşılamazsa eski kur kalır (30 dk sonra yeniden dener).
  var TCMB_EVERY = 12 * 3600e3,
    TCMB_TRY = 'ozk.tcmb.try'
  function tcmbUrl() {
    try {
      if (/^https?:/.test(document.baseURI)) return new URL('/api/tcmb', document.baseURI).toString()
    } catch (e) {}
    return 'https://oie.ozkanoglu.com.tr/api/tcmb'
  }
  function tcmbSync(force) {
    try {
      if (!APP || !APP.setCatalog || !APP.getCatalog || typeof fetch !== 'function') return
      var cat = APP.getCatalog() || {}
      if (!force && Date.now() - (+cat.ozkRatesAt || 0) < TCMB_EVERY) return
      if (!force && Date.now() - (+getPref(TCMB_TRY, '0') || 0) < 30 * 60e3) return
      setPref(TCMB_TRY, String(Date.now()))
      fetch(tcmbUrl(), { cache: 'no-store' })
        .then(function (r) {
          return r.ok ? r.json() : null
        })
        .then(function (d) {
          if (!d || !d.rates || !(d.rates.TRY > 0)) return
          APP.setCatalog(function (c) {
            var er = Object.assign({}, c.exchangeRates || {})
            Object.keys(er).forEach(function (k) {
              if (k !== 'EUR' && d.rates[k] > 0) er[k] = d.rates[k]
            })
            return Object.assign({}, c, { exchangeRates: er, ratesDate: d.date || c.ratesDate, ozkRatesAt: Date.now(), ozkRatesSrc: 'TCMB' })
          })
        })
        .catch(function () {})
    } catch (e) {}
  }
  setTimeout(function () {
    tcmbSync()
  }, 2500)
  setInterval(function () {
    tcmbSync()
  }, 30 * 60e3)
  // Kanat aksesuarı → açılım tipi (çizim, 3D, başlık aksesuarla uyumlu olsun). Aksesuar fiyatı değişmez (seçilen aksesuar aynen kalır).
  function hwOpening(h) {
    if (!h) return null
    if (h.category === 'surme_hst') return null
    if (h.category === 'volkswagen') return 'tiltturn'
    var main = String(h.name || '').split(' — ')[0]
    if (/vasistas/i.test(main)) return 'tilt'
    if (/kilitli|barelli|brl\.|wc kilit|bina giriş/i.test(main)) return 'turn'
    if (/tek\s*(açılım|ac\.|aç\.)|tek pnc/i.test(main)) return 'turn'
    if (/çift\s*(açılım|ac\.|aç\.)/i.test(main)) return 'tiltturn'
    return null
  }
  // Kanat aksesuarı → kanat tipi (kullanıcı 04.12: "çift kapı HOK dediğimde ne konulacağı belli, onu otomatik koysun"):
  // HOK + kilitli/barelli → çift kanat kapı (HOK) · HOK → çift kanat HOK pencere · HOK'suz kapı kilidi → tek kanat kapı ·
  // pencere aksesuarı (tek/çift açılım, vasistas, Volkswagen) HOK'ta seçilirse → tek kanat. Sürme / HST aksesuarı yapıya dokunmaz.
  // Seçilen aksesuar aynen kalır; fiyat Furkan'ın hesabıyla, yapının kendisinden çıkar (Kanat Tipi düğmesine basmakla aynı).
  function hwFill(h, cur) {
    if (!h || h.category === 'surme_hst') return null
    var nm = String(h.name || ''),
      main = nm.split(' — ')[0]
    var hok = /\bhok\b/i.test(nm)
    var lock = /dilli|kilitli|barelli|brl\.|bina giriş|kancalı|wc kilit|dış kapı/i.test(main)
    if (hok) return lock || cur === 'door' || cur === 'doorPair' ? 'doorPair' : 'pair' // kapı kanadında HOK pencere aksesuarı → HOK balkon kapısı
    if (lock) return cur === 'door' || cur === 'doorPair' || cur === 'sash' || cur === 'pair' ? 'door' : null
    if (cur === 'pair') return 'sash'
    if (cur === 'doorPair') return 'door'
    return null
  }
  function hwPatch(leaf, key) {
    var out = { hardware: key }
    try {
      var cat = APP && APP.getCatalog()
      var h = key && cat && cat.hardware ? cat.hardware[key] : null
      var cur = leaf && leaf.fill
      if (cur === 'fixed' || !h) return out
      var fill = hwFill(h, cur)
      if (fill && fill !== cur) out.fill = fill
      var f = fill || cur
      var op = hwOpening(h)
      if (f === 'door' || f === 'doorPair') op = op === 'tilt' ? null : op || (fill && fill !== cur ? 'turn' : null) // kapı vasistas olmaz
      if (op && leaf.opening !== op) out.opening = op
    } catch (e) {}
    return out
  }
  // v13.194 dışa açılır pencere (kullanıcı 16.12: "dış açılım pencere yaptığımda çift açılım olarak göstermesin, çift açılım aksesuarı ve
  // fiyatı da atmasın … normal pencere aksesuarı atılıyor, rehau ise rehau ado ise ado ama keyfi adoya roto rehauya accado atabiliriz"):
  // "Dışa Açılır"a basınca pencere kanadı (sash / pair) çift açılımdaysa tek açılım olur; kanada elle seçilmiş çift açılım aksesuarı varsa
  // aynı markanın tek açılım karşılığı (HOK'ta HOK tek açılım) konur; aksesuar seçilmemişse program serinin markasına göre tek açılımı
  // kendisi atar (REHAU → Roto, ADOPEN → yerli). Sonradan elle başka aksesuar / açılım seçilebilir; içe açılıra dönüş bir şey değiştirmez.
  function outPatch(leaf, ser) {
    var out = { openDirection: 'outward' }
    try {
      if (!leaf || (leaf.fill !== 'sash' && leaf.fill !== 'pair')) return out
      var cat = APP && APP.getCatalog()
      var hw = (cat && cat.hardware) || {}
      var h = leaf.hardware ? hw[leaf.hardware] : null
      if (leaf.fill === 'sash' && leaf.opening !== 'turn' && leaf.opening !== 'tilt') out.opening = 'turn'
      var rehau = String((ser && ser.brand) || '').toUpperCase().indexOf('REHAU') >= 0
      if (!h) {
        // HOK'ta programın varsayılanı HOK çift açılım levyeli → serinin markasında HOK tek açılım
        if (leaf.fill === 'pair' && hw[rehau ? 'AKS91001231' : 'AKS91001039']) out.hardware = rehau ? 'AKS91001231' : 'AKS91001039'
        return out
      }
      var ithal = h.category === 'ithal_roto' || /^(i̇|İ)thal|roto|rehau/i.test(String(h.name || ''))
      var main = String(h.name || '').split(' — ')[0]
      if (leaf.fill === 'pair') {
        if (/çift\s*(ac\.|aç\.|açılım)/i.test(main) && !/kilitli|barelli/i.test(main)) {
          var k1 = ithal ? 'AKS91001231' : 'AKS91001039'
          if (hw[k1]) out.hardware = k1
        }
        return out
      }
      if (hwOpening(h) === 'tiltturn' && h.category !== 'volkswagen') {
        var k2 = ithal ? 'ROTO_TEK_ACILIM' : 'YERLI_TEK_ACILIM'
        if (hw[k2]) out.hardware = k2
      }
    } catch (e) {}
    return out
  }
  function isPsk(sash, geo) {
    try {
      var lf = (geo && geo.leaves ? geo.leaves : []).filter(function (l) {
        return l.id === sash.leafId
      })[0]
      var cat = APP && APP.getCatalog()
      var h = lf && lf.hardwareKey && cat && cat.hardware ? cat.hardware[lf.hardwareKey] : null
      return !!(h && h.category === 'volkswagen')
    } catch (e) {
      return false
    }
  }
  // 3D Volkswagen: ilk %25'te kanat hafif devrilip odaya doğru paralel çıkar, kalanında menteşe tarafına (2D oku yönünde) kayar
  function psk3d(j, O) {
    try {
      var a = Math.min(1, O / 0.25)
      var b = Math.max(0, (O - 0.25) / 0.75)
      var dir = j.pskDir || (j.hinge === 'left' ? -1 : 1)
      j.pivot.rotation.y = 0
      j.pivot.rotation.x = a * (Math.PI / 90)
      j.pivot.position.set(j.baseX + dir * (j.pskW || 0.6) * 0.85 * b, j.baseY, j.baseZ + a * 0.07)
    } catch (e) {}
  }
  // Karolaj rengi (3D ve teklif): katalog rengi; bilinmiyorsa eski davranış (doğrama rengi)
  function muntinHex(pos, fb) {
    try {
      var c = pos && pos.muntin && pos.muntin.color
      var cat = APP && APP.getCatalog()
      var o = c && cat && cat.colors ? cat.colors[c] : null
      return (o && o.fill) || fb
    } catch (e) {
      return fb
    }
  }
  function colorName(key) {
    try {
      var cat = APP && APP.getCatalog()
      var o = key && cat && cat.colors ? cat.colors[key] : null
      return o ? ', ' + (o.name || key) : key ? ', ' + key : ''
    } catch (e) {
      return ''
    }
  }
  // Paralel sürme oku: alt bölümde, kol tarafından menteşe tarafına doğru
  // Volkswagen kanat yanındaki sabit bölmenin önüne kayar: kasanın sağ yarısındaysa sola, sol yarısındaysa sağa
  function pskDir(sash, geo) {
    try {
      var L = (geo && geo.leaves) || []
      var x0 = Infinity,
        x1 = -Infinity
      L.forEach(function (l) {
        if (!l.rect) return
        x0 = Math.min(x0, l.rect.x)
        x1 = Math.max(x1, l.rect.x + l.rect.w)
      })
      if (L.length > 1 && sash.rect && x1 > x0) {
        var c = sash.rect.x + sash.rect.w / 2
        if (Math.abs(c - (x0 + x1) / 2) > 1) return c > (x0 + x1) / 2 ? -1 : 1
      }
    } catch (e) {}
    return sash.hinge === 'left' ? -1 : 1
  }
  function pskArrow(sash, x, y, w, h, geo) {
    var toLeft = geo ? pskDir(sash, geo) < 0 : sash.hinge === 'left'
    var yy = y + h * 0.8
    return toLeft ? 'M ' + (x + w * 0.72) + ' ' + yy + ' L ' + (x + w * 0.28) + ' ' + yy : 'M ' + (x + w * 0.28) + ' ' + yy + ' L ' + (x + w * 0.72) + ' ' + yy
  }
  // İnç yazımı: değer tam bir kesirse (1/64'e kadar) "39 3/8" gibi; değilse kutuda 4 ondalık (etikette null → eski 1/8 yuvarlama)
  function inchText(mm, labelOnly) {
    var v = (+mm || 0) / 25.4
    var dens = [1, 2, 4, 8, 16, 32, 64]
    for (var k = 0; k < dens.length; k++) {
      var d = dens[k],
        n = Math.round(v * d)
      if (Math.abs(v * d - n) < 2e-4) {
        var w = Math.floor(n / d),
          r = n - w * d
        if (!r) return String(w)
        return (w ? w + ' ' : '') + r + '/' + d
      }
    }
    return labelOnly ? null : String(Math.round(v * 1e4) / 1e4)
  }
  // Kopyalanan poz: "(Kopya)" / "-K" eki yerine sıradaki numara (P-03 → listedeki en büyük P-xx + 1); kod boşsa sıra no otomatik
  function copyNames(pos, list) {
    try {
      pos.title = String(pos.title || '').replace(/\s*\(Kopya\)$/, '')
      var code = String(pos.pozCode || '').replace(/-K$/, '').trim()
      if (!code) {
        pos.pozCode = ''
        return
      }
      var m = code.match(/^(.*?)(\d+)$/)
      var used = (list || []).map(function (p) {
        return String((p && p.pozCode) || '').trim()
      })
      if (m) {
        var pre = m[1],
          w = m[2].length,
          mx = 0
        used.forEach(function (c) {
          if (c.indexOf(pre) === 0) {
            var r = c.slice(pre.length)
            if (/^\d+$/.test(r)) mx = Math.max(mx, parseInt(r, 10))
          }
        })
        var nx = String(mx + 1)
        while (nx.length < w) nx = '0' + nx
        pos.pozCode = pre + nx
      } else {
        var k = 2
        while (used.indexOf(code + '-' + k) >= 0) k++
        pos.pozCode = code + '-' + k
      }
    } catch (e) {}
  }
  // 3D basit sürme: aynı bölmedeki iki sürme kanadından biri sabit raydaysa (slideDir 0) ama kolu varsa (active) ikisi de ortaya kayar
  function slidePair(list, i, U) {
    var s = list && list[i]
    if (!s || s.opening !== 'slide') return null
    var sib = list.filter(function (x) {
      return x.leafId === s.leafId && x.opening === 'slide'
    })
    if (sib.length !== 2) return null
    var fx = sib.filter(function (x) {
        return x.slideDir === 0
      })[0],
      mv = sib.filter(function (x) {
        return x.slideDir && x.slideDir !== 0
      })[0]
    if (!fx || !mv || !fx.active || !(mv.slideTravelMm > 0)) return null
    var half = (mv.slideTravelMm / 2) * U
    if (s === fx) return { slideDir: fx.rect.x < mv.rect.x ? 1 : -1, slideTravelM: half }
    if (s === mv) return { slideTravelM: half }
    return null
  }
  /* ===== v13.98 Detaylı teklif (kullanıcı 07.12, Polonya Eko-Okna örneği: "bizim teklifler de en az bu kadar detaylı olsun ve
     detaylar ayrı ayrı verilsin") + inç modunda ABD birimleri (in, lb, ft², ft, NFRC U-factor Btu/h·ft²·°F = W/m²K × 0,1761,
     SHGC = g, VT = Tv) + profil kesiti (cross section) + alternatif poz (pos.alternatives; toplamlara GİRMEZ, ayrı fiyat).
     Yalnız görünüm: fiyat hesabı (Furkan'ın mantığı) aynen; satırların kendi hesap sonucu (line) okunur. */
  var QD = {
    TR: { det: 'Ürün ayrıntıları', cin: 'İç renk', cout: 'Dış renk', size: 'Dış ölçü (G × Y)', open: 'Kanatlar / açılım', fixed: 'Sabit bölme', acc: 'Aksesuar ve donanım', qty: 'Adet', perf: 'Performans değerleri', uw: 'Isı geçirgenliği (Uw)', ug: 'Ug', g: 'g', tv: 'Işık geçirgenliği', wt: 'Ağırlık', per: 'Çevre', area: 'Alan', unit: 'birim', tot: 'toplam', gl: 'Cam listesi', comp: 'Cam yapısı', gsize: 'Cam ölçüsü', msg: 'Bilgiler', rw: 'Ses yalıtımı Rw (C;Ctr)', big: 'Bu camın alanı 3 m²’nin üzerinde: 6 mm (temperli) cam önerilir', sumT: 'Isı geçirgenlik ve ağırlık özeti', pos: 'Poz', avg: 'Ortalama Uw', totW: 'Toplam ağırlık', totP: 'Toplam çevre', totA: 'Toplam alan', conf: 'Müşteri onayı', confTxt: 'Ölçüleri, renkleri, açılım yönlerini, camları ve aksesuarları kontrol ettim; bu teklifi onaylıyorum.', sign: 'İmza / Kaşe', date: 'Tarih', name: 'Ad Soyad', xs: 'Profil kesiti', alt: 'Alternatifler', orig: 'Orijinal', altN: 'Alternatif', pick: 'Müşteri hangi seçeneği isterse o fiyat geçerlidir; ana toplam orijinal seçeneğe göredir.', diff: 'Fark', uprice: 'Birim fiyat', lprice: 'Toplam', ops: { tiltturn: 'Çift açılım', turn: 'Açılır', tilt: 'Vasistas', slide: 'Sürme', liftslide: 'Kaldır-sür', door: 'Kapı kanadı' }, l: 'sol', r: 'sağ' },
    EN: { det: 'Product details', cin: 'Inside color', cout: 'Outside color', size: 'Outer size (W × H)', open: 'Sashes / opening', fixed: 'Fixed pane', acc: 'Hardware & accessories', qty: 'Qty', perf: 'Performance', uw: 'Thermal transmittance (Uw)', ug: 'Ug', g: 'g', tv: 'Light transmittance', wt: 'Weight', per: 'Perimeter', area: 'Area', unit: 'each', tot: 'total', gl: 'Glass list', comp: 'Glass build-up', gsize: 'Glass size', msg: 'Notes', rw: 'Sound insulation Rw (C;Ctr)', big: 'This glass is larger than 3 m²: 6 mm (tempered) glass is recommended', sumT: 'Thermal & weight summary', pos: 'Item', avg: 'Average Uw', totW: 'Total weight', totP: 'Total perimeter', totA: 'Total area', conf: 'Customer approval', confTxt: 'I have checked the sizes, colors, opening directions, glass and hardware, and I approve this quote.', sign: 'Signature / stamp', date: 'Date', name: 'Name', xs: 'Profile cross section', alt: 'Alternatives', orig: 'Original', altN: 'Alternative', pick: 'The price of the option the customer chooses applies; the main total is based on the original option.', diff: 'Difference', uprice: 'Unit price', lprice: 'Total', ops: { tiltturn: 'Tilt & turn', turn: 'Side-hung', tilt: 'Tilt', slide: 'Sliding', liftslide: 'Lift & slide', door: 'Door leaf' }, l: 'left', r: 'right' },
    DE: { det: 'Produktdetails', cin: 'Farbe innen', cout: 'Farbe außen', size: 'Außenmaß (B × H)', open: 'Flügel / Öffnung', fixed: 'Festverglasung', acc: 'Beschlag & Zubehör', qty: 'Menge', perf: 'Leistungswerte', uw: 'Wärmedurchgang (Uw)', ug: 'Ug', g: 'g', tv: 'Lichtdurchlässigkeit', wt: 'Gewicht', per: 'Umrandung', area: 'Fläche', unit: 'Stück', tot: 'gesamt', gl: 'Glasliste', comp: 'Glasaufbau', gsize: 'Glasmaß', msg: 'Hinweise', rw: 'Schalldämmung Rw (C;Ctr)', big: 'Glasfläche über 3 m²: 6 mm (ESG) wird empfohlen', sumT: 'Zusammenfassung Wärmekoeffizient & Gewicht', pos: 'Pos.', avg: 'Mittlerer Uw', totW: 'Gesamtgewicht', totP: 'Umlaufende Meter', totA: 'Gesamtfläche', conf: 'Bestätigung des Kunden', confTxt: 'Ich habe Maße, Farben, Öffnungsrichtungen, Verglasung und Zubehör geprüft und bestätige dieses Angebot.', sign: 'Unterschrift / Stempel', date: 'Datum', name: 'Name', xs: 'Profilschnitt', alt: 'Alternativen', orig: 'Original', altN: 'Alternative', pick: 'Es gilt der Preis der vom Kunden gewählten Option; die Gesamtsumme basiert auf der Originaloption.', diff: 'Differenz', uprice: 'Stückpreis', lprice: 'Gesamt', ops: { tiltturn: 'Dreh-Kipp', turn: 'Dreh', tilt: 'Kipp', slide: 'Schiebe', liftslide: 'Hebe-Schiebe', door: 'Türflügel' }, l: 'links', r: 'rechts' },
    NL: { det: 'Productdetails', cin: 'Kleur binnen', cout: 'Kleur buiten', size: 'Buitenmaat (B × H)', open: 'Vleugels / opening', fixed: 'Vast glas', acc: 'Beslag & toebehoren', qty: 'Aantal', perf: 'Prestaties', uw: 'Warmtedoorgang (Uw)', ug: 'Ug', g: 'g', tv: 'Lichttoetreding', wt: 'Gewicht', per: 'Omtrek', area: 'Oppervlakte', unit: 'stuk', tot: 'totaal', gl: 'Glaslijst', comp: 'Glasopbouw', gsize: 'Glasmaat', msg: 'Opmerkingen', rw: 'Geluidsisolatie Rw (C;Ctr)', big: 'Glas groter dan 3 m²: 6 mm (gehard) glas aanbevolen', sumT: 'Overzicht warmtedoorgang & gewicht', pos: 'Pos.', avg: 'Gemiddelde Uw', totW: 'Totaal gewicht', totP: 'Totale omtrek', totA: 'Totale oppervlakte', conf: 'Akkoord klant', confTxt: 'Ik heb maten, kleuren, draairichtingen, beglazing en beslag gecontroleerd en ga akkoord met deze offerte.', sign: 'Handtekening / stempel', date: 'Datum', name: 'Naam', xs: 'Profieldoorsnede', alt: 'Alternatieven', orig: 'Origineel', altN: 'Alternatief', pick: 'De prijs van de door de klant gekozen optie geldt; het totaal is gebaseerd op de originele optie.', diff: 'Verschil', uprice: 'Stukprijs', lprice: 'Totaal', ops: { tiltturn: 'Draai-kiep', turn: 'Draai', tilt: 'Kiep', slide: 'Schuif', liftslide: 'Hef-schuif', door: 'Deurvleugel' }, l: 'links', r: 'rechts' },
    FR: { det: 'Détails du produit', cin: 'Couleur intérieure', cout: 'Couleur extérieure', size: 'Dimensions hors tout (L × H)', open: 'Ouvrants / ouverture', fixed: 'Partie fixe', acc: 'Quincaillerie & accessoires', qty: 'Qté', perf: 'Performances', uw: 'Transmission thermique (Uw)', ug: 'Ug', g: 'g', tv: 'Transmission lumineuse', wt: 'Poids', per: 'Périmètre', area: 'Surface', unit: 'unité', tot: 'total', gl: 'Liste des vitrages', comp: 'Composition', gsize: 'Dimension vitrage', msg: 'Remarques', rw: 'Isolation acoustique Rw (C;Ctr)', big: 'Vitrage de plus de 3 m² : verre trempé 6 mm recommandé', sumT: 'Récapitulatif thermique & poids', pos: 'Pos.', avg: 'Uw moyen', totW: 'Poids total', totP: 'Périmètre total', totA: 'Surface totale', conf: 'Accord du client', confTxt: 'J’ai vérifié les dimensions, couleurs, sens d’ouverture, vitrages et accessoires, et j’accepte ce devis.', sign: 'Signature / cachet', date: 'Date', name: 'Nom', xs: 'Coupe du profilé', alt: 'Alternatives', orig: 'Original', altN: 'Alternative', pick: 'Le prix de l’option choisie par le client s’applique ; le total est basé sur l’option originale.', diff: 'Écart', uprice: 'Prix unitaire', lprice: 'Total', ops: { tiltturn: 'Oscillo-battant', turn: 'Battant', tilt: 'Soufflet', slide: 'Coulissant', liftslide: 'Levant-coulissant', door: 'Vantail de porte' }, l: 'gauche', r: 'droite' },
    IT: { det: 'Dettagli prodotto', cin: 'Colore interno', cout: 'Colore esterno', size: 'Misura esterna (L × H)', open: 'Ante / apertura', fixed: 'Parte fissa', acc: 'Ferramenta e accessori', qty: 'Q.tà', perf: 'Prestazioni', uw: 'Trasmittanza termica (Uw)', ug: 'Ug', g: 'g', tv: 'Trasmissione luminosa', wt: 'Peso', per: 'Perimetro', area: 'Superficie', unit: 'cad.', tot: 'totale', gl: 'Elenco vetri', comp: 'Composizione', gsize: 'Misura vetro', msg: 'Note', rw: 'Isolamento acustico Rw (C;Ctr)', big: 'Vetro oltre 3 m²: consigliato vetro temperato 6 mm', sumT: 'Riepilogo trasmittanza e peso', pos: 'Pos.', avg: 'Uw medio', totW: 'Peso totale', totP: 'Perimetro totale', totA: 'Superficie totale', conf: 'Accettazione del cliente', confTxt: 'Ho verificato misure, colori, sensi di apertura, vetri e accessori e accetto questa offerta.', sign: 'Firma / timbro', date: 'Data', name: 'Nome', xs: 'Sezione del profilo', alt: 'Alternative', orig: 'Originale', altN: 'Alternativa', pick: 'Vale il prezzo dell’opzione scelta dal cliente; il totale si basa sull’opzione originale.', diff: 'Differenza', uprice: 'Prezzo unitario', lprice: 'Totale', ops: { tiltturn: 'Anta-ribalta', turn: 'Anta', tilt: 'Vasistas', slide: 'Scorrevole', liftslide: 'Alzante scorrevole', door: 'Anta porta' }, l: 'sinistra', r: 'destra' },
    RU: { det: 'Детали изделия', cin: 'Цвет внутри', cout: 'Цвет снаружи', size: 'Габарит (Ш × В)', open: 'Створки / открывание', fixed: 'Глухая часть', acc: 'Фурнитура и аксессуары', qty: 'Кол-во', perf: 'Характеристики', uw: 'Теплопередача (Uw)', ug: 'Ug', g: 'g', tv: 'Светопропускание', wt: 'Вес', per: 'Периметр', area: 'Площадь', unit: 'шт.', tot: 'всего', gl: 'Список стекол', comp: 'Формула стеклопакета', gsize: 'Размер стекла', msg: 'Примечания', rw: 'Звукоизоляция Rw (C;Ctr)', big: 'Стекло более 3 м²: рекомендуется закалённое стекло 6 мм', sumT: 'Сводка теплопередачи и веса', pos: 'Поз.', avg: 'Средний Uw', totW: 'Общий вес', totP: 'Общий периметр', totA: 'Общая площадь', conf: 'Подтверждение заказчика', confTxt: 'Я проверил размеры, цвета, направления открывания, стекла и фурнитуру и подтверждаю это предложение.', sign: 'Подпись / печать', date: 'Дата', name: 'Ф.И.О.', xs: 'Сечение профиля', alt: 'Альтернативы', orig: 'Оригинал', altN: 'Альтернатива', pick: 'Действует цена варианта, выбранного заказчиком; итог рассчитан по оригинальному варианту.', diff: 'Разница', uprice: 'Цена за шт.', lprice: 'Сумма', ops: { tiltturn: 'Поворотно-откидная', turn: 'Поворотная', tilt: 'Откидная', slide: 'Раздвижная', liftslide: 'Подъёмно-раздвижная', door: 'Дверная створка' }, l: 'левая', r: 'правая' },
    AR: { det: 'تفاصيل المنتج', cin: 'اللون الداخلي', cout: 'اللون الخارجي', size: 'المقاس الخارجي (ع × ط)', open: 'الدرف / الفتح', fixed: 'جزء ثابت', acc: 'الإكسسوارات والملحقات', qty: 'الكمية', perf: 'قيم الأداء', uw: 'معامل انتقال الحرارة (Uw)', ug: 'Ug', g: 'g', tv: 'نفاذية الضوء', wt: 'الوزن', per: 'المحيط', area: 'المساحة', unit: 'للوحدة', tot: 'الإجمالي', gl: 'قائمة الزجاج', comp: 'تركيب الزجاج', gsize: 'مقاس الزجاج', msg: 'ملاحظات', rw: 'العزل الصوتي Rw (C;Ctr)', big: 'مساحة الزجاج أكبر من 3 م²: يُنصح بزجاج مقسّى 6 مم', sumT: 'ملخص العزل الحراري والوزن', pos: 'البند', avg: 'متوسط Uw', totW: 'الوزن الإجمالي', totP: 'المحيط الإجمالي', totA: 'المساحة الإجمالية', conf: 'موافقة العميل', confTxt: 'راجعت المقاسات والألوان واتجاهات الفتح والزجاج والإكسسوارات وأوافق على هذا العرض.', sign: 'التوقيع / الختم', date: 'التاريخ', name: 'الاسم', xs: 'مقطع البروفيل', alt: 'البدائل', orig: 'الأصلي', altN: 'بديل', pick: 'يُطبّق سعر الخيار الذي يختاره العميل؛ الإجمالي محسوب على الخيار الأصلي.', diff: 'الفرق', uprice: 'سعر الوحدة', lprice: 'الإجمالي', ops: { tiltturn: 'قلاب ومفصلي', turn: 'مفصلي', tilt: 'قلاب', slide: 'سحاب', liftslide: 'رفع وسحب', door: 'درفة باب' }, l: 'يسار', r: 'يمين' },
    ES: { det: 'Detalles del producto', cin: 'Color interior', cout: 'Color exterior', size: 'Medida exterior (An × Al)', open: 'Hojas / apertura', fixed: 'Fijo', acc: 'Herrajes y accesorios', qty: 'Cant.', perf: 'Prestaciones', uw: 'Transmitancia térmica (Uw)', ug: 'Ug', g: 'g', tv: 'Transmisión luminosa', wt: 'Peso', per: 'Perímetro', area: 'Superficie', unit: 'unidad', tot: 'total', gl: 'Lista de vidrios', comp: 'Composición', gsize: 'Medida del vidrio', msg: 'Notas', rw: 'Aislamiento acústico Rw (C;Ctr)', big: 'Vidrio de más de 3 m²: se recomienda vidrio templado de 6 mm', sumT: 'Resumen térmico y de peso', pos: 'Pos.', avg: 'Uw medio', totW: 'Peso total', totP: 'Perímetro total', totA: 'Superficie total', conf: 'Aprobación del cliente', confTxt: 'He comprobado medidas, colores, sentidos de apertura, vidrios y herrajes, y apruebo esta oferta.', sign: 'Firma / sello', date: 'Fecha', name: 'Nombre', xs: 'Sección del perfil', alt: 'Alternativas', orig: 'Original', altN: 'Alternativa', pick: 'Se aplica el precio de la opción que elija el cliente; el total se basa en la opción original.', diff: 'Diferencia', uprice: 'Precio unitario', lprice: 'Total', ops: { tiltturn: 'Oscilobatiente', turn: 'Practicable', tilt: 'Abatible', slide: 'Corredera', liftslide: 'Elevable corredera', door: 'Hoja de puerta' }, l: 'izquierda', r: 'derecha' },
    PT: { det: 'Detalhes do produto', cin: 'Cor interior', cout: 'Cor exterior', size: 'Medida exterior (L × A)', open: 'Folhas / abertura', fixed: 'Fixo', acc: 'Ferragens e acessórios', qty: 'Qtd.', perf: 'Desempenho', uw: 'Transmissão térmica (Uw)', ug: 'Ug', g: 'g', tv: 'Transmissão luminosa', wt: 'Peso', per: 'Perímetro', area: 'Área', unit: 'unid.', tot: 'total', gl: 'Lista de vidros', comp: 'Composição', gsize: 'Medida do vidro', msg: 'Notas', rw: 'Isolamento acústico Rw (C;Ctr)', big: 'Vidro com mais de 3 m²: recomenda-se vidro temperado de 6 mm', sumT: 'Resumo térmico e de peso', pos: 'Pos.', avg: 'Uw médio', totW: 'Peso total', totP: 'Perímetro total', totA: 'Área total', conf: 'Aprovação do cliente', confTxt: 'Verifiquei medidas, cores, sentidos de abertura, vidros e ferragens, e aprovo esta proposta.', sign: 'Assinatura / carimbo', date: 'Data', name: 'Nome', xs: 'Corte do perfil', alt: 'Alternativas', orig: 'Original', altN: 'Alternativa', pick: 'Aplica-se o preço da opção escolhida pelo cliente; o total baseia-se na opção original.', diff: 'Diferença', uprice: 'Preço unitário', lprice: 'Total', ops: { tiltturn: 'Oscilobatente', turn: 'Batente', tilt: 'Basculante', slide: 'Correr', liftslide: 'Elevar e correr', door: 'Folha de porta' }, l: 'esquerda', r: 'direita' },
  }
  // Kapı eşiği satırı (Detaylı teklif › Ürün ayrıntıları): {a} = eşik yüksekliği, {b} = eşik altı yükseltme
  var QD_THR = {
    TR: ['Eşik', 'Alüminyum düşük eşik, ısı bariyerli ({a})', 'eşik altı yükseltme profili {b}'],
    EN: ['Threshold', 'Low aluminum threshold, thermally broken ({a})', 'sub-threshold extension profile {b}'],
    DE: ['Schwelle', 'Alu-Bodenschwelle, thermisch getrennt ({a})', 'Schwellen-Aufstockprofil {b}'],
    NL: ['Dorpel', 'Lage aluminium dorpel, thermisch onderbroken ({a})', 'ophoogprofiel onder de dorpel {b}'],
    FR: ['Seuil', 'Seuil bas en aluminium à rupture thermique ({a})', 'profil de rehausse sous seuil {b}'],
    IT: ['Soglia', 'Soglia ribassata in alluminio a taglio termico ({a})', 'profilo di rialzo sotto soglia {b}'],
    RU: ['Порог', 'Низкий алюминиевый порог с терморазрывом ({a})', 'подпороговый профиль-подставка {b}'],
    AR: ['العتبة', 'عتبة ألومنيوم منخفضة بعازل حراري ({a})', 'بروفيل رفع أسفل العتبة {b}'],
    ES: ['Umbral', 'Umbral bajo de aluminio con rotura de puente térmico ({a})', 'perfil de recrecido bajo el umbral {b}'],
    PT: ['Soleira', 'Soleira baixa em alumínio com corte térmico ({a})', 'perfil de elevação sob a soleira {b}'],
  }
  function qdThr(p, lang, us) {
    if (!p || p.threshold !== 'alu20') return null
    var X = QD_THR[lang] || QD_THR.EN
    var mm = function (v) { return us ? qdIn(v) : v + ' mm' }
    var v = X[1].replace('{a}', mm(20))
    var ex = p.thresholdExt
    if (ex && ex.enabled && +ex.heightDeductMm > 0) v += ' + ' + X[2].replace('{b}', mm(+ex.heightDeductMm))
    return [X[0], v]
  }
  // 3D ayarlı kapı menteşesi (kullanıcı 08.12: "müşteriye verdiğim teklifte 3D menteşenin varlığı görünsün"): 3D görünümde
  // kapı kanadına çizilen menteşe (hinge3D: kapı + açılır/çift açılım kanadı, kanat başına 3) teklifte de yazar. Alüminyum panel
  // kapı hariç (onun menteşe markası kendi satırında). Yalnız yazı; fiyat ve hesap değişmez.
  var QD_HNG = {
    TR: ['Menteşe', '3D ayarlı kapı menteşesi, {n} adet'],
    EN: ['Hinges', '3D-adjustable door hinges, {n} pcs'],
    DE: ['Bänder', '3D-verstellbare Türbänder, {n} Stk.'],
    NL: ['Scharnieren', '3D-verstelbare deurscharnieren, {n} st.'],
    FR: ['Paumelles', 'Paumelles de porte réglables 3D, {n} pcs'],
    IT: ['Cerniere', 'Cerniere per porta regolabili 3D, {n} pz'],
    RU: ['Петли', 'Дверные петли с 3D-регулировкой, {n} шт.'],
    AR: ['المفصلات', 'مفصلات باب قابلة للضبط ثلاثي الأبعاد، {n} قطعة'],
    ES: ['Bisagras', 'Bisagras de puerta regulables en 3D, {n} uds.'],
    PT: ['Dobradiças', 'Dobradiças de porta reguláveis 3D, {n} unid.'],
  }
  function hingeN(p, geo) {
    try {
      if (!p || !geo) return 0
      var cat = APP && APP.getCatalog ? APP.getCatalog() : null
      var se = cat && cat.series && cat.series[p.series]
      if ((se && se.isAluPanelDoor) || p.series === 'ALU_PANEL_86') return 0
      // kullanıcı 08.12: "dilli kilitli barelli ve kapı HOK'u olan aksesuar atılan her tür doğramaya" — kanat tipi kapı olmasa da
      // kanadın aksesuarı kapı aksesuarıysa (dilli / kilitli / barelli / HOK kapı) menteşe yazar
      var n = 0
      ;(geo.sashes || []).forEach(function (s) {
        if (!s) return
        if (s.door && (s.opening === 'turn' || s.opening === 'tiltturn')) return (n += 3)
        if (sashDoorHw(s, geo)) n += 3
      })
      return n
    } catch (e) {
      return 0
    }
  }
  function doorHw(nm) {
    // hwFill'in kapı kilidi tanımıyla aynı (ana ad; "Yat. Klt." = pencerede yatay kilitleme, kapı değil) + HOK kapı aksesuarları
    nm = String(nm || '')
    var main = nm.split(' — ')[0]
    return /dilli|kilitli|barelli|brl\.|bina giriş|kancalı|wc kilit|dış kapı/i.test(main) || (/\bhok\b/i.test(nm) && /kap[ıi]/i.test(nm))
  }
  // kanadın aksesuarı kapı aksesuarı mı (açılır / çift açılım kanat; sürme ve sabit hariç) — teklif + 3D menteşe aynı kuralı kullanır
  function sashDoorHw(s, geo) {
    try {
      if (!s || (s.opening !== 'turn' && s.opening !== 'tiltturn')) return false
      var lf = (geo && geo.leaves ? geo.leaves : []).filter(function (l) {
        return l.id === s.leafId
      })[0]
      var cat = APP && APP.getCatalog()
      var h = lf && lf.hardwareKey && cat && cat.hardware ? cat.hardware[lf.hardwareKey] : null
      return !!(h && h.category !== 'surme_hst' && doorHw(h.name))
    } catch (e) {
      return false
    }
  }
  function qdHinge(p, geo, lang) {
    var n = hingeN(p, geo)
    if (!n) return null
    var X = QD_HNG[lang] || QD_HNG.EN
    return [X[0], X[1].replace('{n}', n)]
  }
  // v13.119 statik takviyeli orta kayıt teklifte yazar (Detaylı › Ürün ayrıntıları); fiyat zaten poz fiyatında
  var QD_SMT = {
    TR: ['Orta kayıt', 'Statik takviyeli orta kayıt, {n} adet'],
    EN: ['Mullion', 'Mullion with static reinforcement, {n} pcs'],
    DE: ['Pfosten', 'Pfosten mit statischer Verstärkung, {n} Stk.'],
    NL: ['Middenstijl', 'Middenstijl met statische versterking, {n} st.'],
    FR: ['Meneau', 'Meneau avec renfort statique, {n} pcs'],
    IT: ['Montante', 'Montante con rinforzo statico, {n} pz'],
    RU: ['Импост', 'Импост со статическим усилением, {n} шт.'],
    AR: ['القائم الأوسط', 'قائم أوسط بتقوية إنشائية، {n} قطعة'],
    ES: ['Montante', 'Montante con refuerzo estático, {n} uds.'],
    PT: ['Montante', 'Montante com reforço estático, {n} unid.'],
  }
  function mtCount(geo) {
    return ((geo && geo.mullions) || []).filter(function (m) {
      return m && MT_EXTRA[m.mt]
    }).length
  }
  function qdStatic(geo, lang) {
    var k = mtCount(geo)
    if (!k) return null
    var X = QD_SMT[lang] || QD_SMT.EN
    return [X[0], X[1].replace('{n}', k)]
  }
  // v13.196 teklif: köşe dönüş / açılı köşe birleşimi (her dilde I18N_FIX; kompakt kartta JN_L etiketi)
  function jntList(p) {
    var o = []
    ;((p && p.coupledUnits) || []).forEach(function (u) {
      if (jntSide(u) && (u.joint === 'c90' || u.joint === 'cang')) o.push(JNT_N[u.joint])
    })
    return o
  }
  function jntFeat(p) {
    var l = jntList(p)
    if (!l.length) return null
    var c = {}
    l.forEach(function (x) { c[x] = (c[x] || 0) + 1 })
    return Object.keys(c).map(function (k) { return c[k] > 1 ? c[k] + ' × ' + k : k }).join(' · ')
  }
  var JN_L = { TR: 'Birleşim', EN: 'Coupling', DE: 'Kopplung', FR: 'Jonction', NL: 'Koppeling', IT: 'Giunzione', RU: 'Соединение', AR: 'الوصلة', ES: 'Unión', PT: 'União' }
  function hingeFeat(geo, p) {
    return hingeN(p, geo) ? '3D Ayarlı Kapı Menteşesi' : null
  }
  // Kompakt poz kartı: alüminyum eşik satırı (kullanıcı 07.12: "alüminyum eşik varsa mutlaka yazmalı"); fiyattaki bayrakla aynı (geo.threshold = kapı + alu20)
  function qThrLine(n, E, c) {
    try {
      if (!E || !E.geo) return null
      var lang = String((c && c.language) || 'TR').toUpperCase()
      var t = E.geo.threshold ? qdThr(E.pos, lang, qdUS()) : null
      var h = qdHinge(E.pos, E.geo, lang)
      var row = function (x) {
        return n.jsxs('div', { children: [n.jsxs('span', { className: 'text-slate-400', children: [x[0], ': '] }), x[1]] })
      }
      // seçilen aksesuar (kullanıcı 09.12: aksesuarı değiştirince teklife de işlensin)
      var an = hwNames(E.geo.leaves, APP && APP.getCatalog()).replace(/^ · /, '')
      var a = an ? [(QD[lang] || QD.EN).acc, an] : null
      var jf = jntFeat(E.pos), j = jf ? [JN_L[lang] || JN_L.EN, jf] : null
      var rs = [t, h, j, a].filter(Boolean)
      if (!rs.length) return null
      return rs.length === 1 ? row(rs[0]) : n.jsxs('div', { children: rs.map(row) })
    } catch (e) {
      return null
    }
  }
  // ---- Parçalı panjur (kullanıcı 07.12: "yataydaki her bölüm için ayrı bir panjur … tek parça panjur kutusu atmasın") ----
  // Bölmeler = kasayı tam boy kesen dikey kayıtlar (geo.mullions, dir 'v', depth 0). Fiyat m² ile aynı (toplam genişlik aynı);
  // çizim, 3D, dikme kesimi (her parçaya 2), panjur satırları parça parça. shutter.split yoksa hiçbir şey değişmez.
  function shCuts(pos, geo) {
    try {
      if (!pos || !pos.shutter || !pos.shutter.enabled || !geo) return null
      var H = geo.H || 0, el = geo.extLeft || 0, Wt = geo.W_total || 0
      var ax = (geo.mullions || []).filter(function (m) { return m && m.dir === 'v' && !m.depth && m.from <= 1 && m.to >= H - 1 })
        .map(function (m) { return Math.round(el + m.axis) }).sort(function (a, b) { return a - b })
      var out = [], last = 0
      ax.forEach(function (x) { if (x - last >= 150 && Wt - x >= 150) { out.push(x); last = x } })
      return out.length ? out : null
    } catch (e) {
      return null
    }
  }
  function shParts(pos, geo, force) {
    if (!pos || !pos.shutter || !(pos.shutter.split || force)) return null
    var c = shCuts(pos, geo)
    if (!c) return null
    var xs = [0].concat(c, [geo.W_total]), w = []
    for (var i = 1; i < xs.length; i++) w.push(Math.round(xs[i] - xs[i - 1]))
    return { cuts: c, widths: w, n: w.length }
  }
  function shG(geo) {
    return geo && geo.shutterSplit ? shParts({ shutter: { enabled: true, split: true } }, geo) : null
  }
  // Kutu yazısı en geniş parçanın ortasına (parça arasına denk gelmesin)
  function shMid(W, inFrame) {
    var p = shG(W)
    if (!p) return inFrame ? W.W / 2 : W.W_total / 2
    var xs = [0].concat(p.cuts, [W.W_total]), bi = 0
    p.widths.forEach(function (w, i) { if (w > p.widths[bi]) bi = i })
    var m = (xs[bi] + xs[bi + 1]) / 2
    return inFrame ? m - (W.extLeft || 0) : m
  }
  function shN(pos, geo) {
    var p = shParts(pos, geo)
    return p ? p.n : 1
  }
  function shLabel(pos, geo) {
    var p = shParts(pos, geo)
    return p ? ' · Parçalı panjur, kutu sayısı: ' + p.n + ' (' + p.widths.map(function (w) { return w + ' mm' }).join(' + ') + ')' : ''
  }
  // Üretim panjur satırları: parça başına bir satır (toplam m² aynı; yandaki taşma yalnız dış parçalarda)
  function shPush(arr, pos, geo, row) {
    var p = shParts(pos, geo)
    if (!p || !row.boxWmm) return arr.push(row)
    var oh = geo.shutterWallSideOverhang || 0, hh = row.unitAreaM2 * 1e6 / row.boxWmm
    p.widths.forEach(function (w, i) {
      var bw = w + (i === 0 ? oh : 0) + (i === p.n - 1 ? oh : 0), a = bw * hh / 1e6
      arr.push(Object.assign({}, row, { unitLabel: (row.unitLabel || '') + ' · Panjur ' + (i + 1) + '/' + p.n, boxWmm: bw, unitAreaM2: a, totalAreaM2: a * (row.qty || 1), splitPart: i + 1, splitOf: p.n }))
    })
    return arr.length
  }
  // Panjur panelinde seçenek
  function shSplitUi(n, pos, geo, set) {
    try {
      var sh = pos.shutter || {}, p = shParts(pos, geo, true)
      return n.jsxs('label', {
        className: 'flex cursor-pointer items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-950/20 p-2 text-[11px]',
        children: [
          n.jsx('input', { type: 'checkbox', checked: !!sh.split, disabled: !p && !sh.split, onChange: function (e) { var s = Object.assign({}, sh); if (e.target.checked) s.split = true; else delete s.split; set({ shutter: s }) }, className: 'mt-0.5 h-4 w-4 rounded accent-rose-500' }),
          n.jsxs('span', { children: [
            n.jsx('b', { className: 'text-rose-200', children: 'Parçalı panjur (her dikey bölmeye ayrı kutu)' }),
            n.jsx('span', { className: 'block text-[10px] text-ink-400', children: p ? p.n + ' kutu: ' + p.widths.join(' + ') + ' mm · fiyat aynı (m²)' : 'Bu pozda kasayı tam boy kesen dikey kayıt yok — tek kutu' }),
          ] }),
        ],
      })
    } catch (e) {
      return null
    }
  }
  // 2D: kasa üstündeki (ayrı) kutuda parça araları — mutlak koordinat (x0 = birimin sol kenarı)
  function shSvgBox(n, W, x0, y0, X, C, Ve) {
    try {
      var p = shG(W)
      if (!p || !(W.shutterH > 0)) return null
      var g = Math.max(18, X * 6), bg = C ? '#ffffff' : '#0b1120', st = (Ve && Ve.stroke) || '#334155'
      return n.jsx('g', { children: p.cuts.map(function (c, i) {
        var x = x0 + c
        return n.jsxs('g', { children: [
          n.jsx('rect', { x: x - g / 2, y: y0 - 1, width: g, height: W.shutterH + 2, fill: bg }),
          n.jsx('line', { x1: x - g / 2, y1: y0, x2: x - g / 2, y2: y0 + W.shutterH, stroke: st, strokeWidth: X * 1.3 }),
          n.jsx('line', { x1: x + g / 2, y1: y0, x2: x + g / 2, y2: y0 + W.shutterH, stroke: st, strokeWidth: X * 1.3 }),
        ] }, 'shb' + i)
      }) })
    } catch (e) {
      return null
    }
  }
  // 2D: kasa içinde — ortadaki dikmeler (her parçaya ayrı dikme) + doğrama üstü kutuda parça araları (kasa koordinatı)
  function shSvgIn(n, W, o) {
    try {
      var p = shG(W)
      if (!p) return null
      var X = o.X, gw = W.shutterGuideWidth || 53, el = W.extLeft || 0, g = Math.max(18, X * 6), bg = o.C ? '#ffffff' : '#0b1120'
      var Pe = o.Pe || {}, Ve = o.Ve || {}
      return n.jsx('g', { children: p.cuts.map(function (c, i) {
        var x = c - el, kids = []
        if (o.at && W.shutterH > 0) {
          kids.push(n.jsx('rect', { x: x - g / 2, y: -1, width: g, height: W.shutterH + 2, fill: bg }, 'g'))
          kids.push(n.jsx('line', { x1: x - g / 2, y1: 0, x2: x - g / 2, y2: W.shutterH, stroke: Ve.stroke, strokeWidth: X * 1.3 }, 'l1'))
          kids.push(n.jsx('line', { x1: x + g / 2, y1: 0, x2: x + g / 2, y2: W.shutterH, stroke: Ve.stroke, strokeWidth: X * 1.3 }, 'l2'))
        }
        kids.push(n.jsx('rect', { x: x - gw, y: o.ft, width: gw * 2, height: o.ke, fill: Pe.fill, fillOpacity: o.c ? 0.92 : 0.24, stroke: Pe.stroke, strokeWidth: X * 0.85 }, 'r'))
        kids.push(n.jsx('line', { x1: x, y1: o.ft, x2: x, y2: o.ft + o.ke, stroke: Pe.stroke, strokeWidth: X * 0.85 }, 'm'))
        return n.jsx('g', { children: kids }, 'shi' + i)
      }) })
    } catch (e) {
      return null
    }
  }
  // 3D: parça araları (kutu kapakları) + ortadaki dikmeler
  function sh3d(geo, fe, U, T) {
    try {
      var p = shG(geo)
      if (!p) return
      var cap = new T.Pn({ color: 0x334155, roughness: 0.8, metalness: 0.1 })
      p.cuts.forEach(function (c) {
        var x = c * U
        var b = new T.Wt(new T.on(0.008, T.Ge + 0.004, T.be + 0.004), cap)
        b.position.set(x, T.At + T.Ge / 2, T.wt)
        fe.add(b)
        var r = new T.Wt(new T.on(T.Ie * 2, T.ft, T.st), T.qe)
        r.position.set(x, T.ft / 2, T.ke)
        fe.add(r)
      })
    } catch (e) {}
  }
  // ABD birimleri (inç modu): NFRC adları
  var QD_US = { uw: 'U-factor (NFRC)', ug: 'Center-of-glass U-factor', g: 'SHGC', tv: 'VT (visible transmittance)', avg: 'Average U-factor' }
  function qdL(lang, us) {
    var L = QD[String(lang || 'TR').toUpperCase()] || QD.EN
    if (!us) return L
    var o = Object.assign({}, L)
    if (/^EN/.test(String(lang).toUpperCase()) || !QD[String(lang).toUpperCase()]) Object.assign(o, QD_US)
    // diğer dillerde kendi adları (Uw, Ug, g, Tv) kalır; yalnız birim ABD
    return o
  }
  function qdUS() {
    try {
      var u = ((APP && APP.getSettings()) || {}).unitSystem
      return u === 'in' || u === 'ft' // v13.206 feet de ABD birimi (ölçüler ft-in, alan ft², ağırlık lb, U-factor)
    } catch (e) {
      return false
    }
  }
  function qdFT() {
    try {
      return ((APP && APP.getSettings()) || {}).unitSystem === 'ft'
    } catch (e) {
      return false
    }
  }
  // v13.206 feet yazımı (ABD mimari): 5'-3 1/2"  ·  4'-0"  ·  12 inçten küçükse yalnız inç 7 5/8"
  // kesir: değer tam bir kesirse (1/64'e kadar) o, değilse 1/16 yuvarlama; noQ: sondaki " yok (giriş kutusu)
  function ftText(mm, noQ) {
    var raw = +mm || 0,
      v = Math.abs(raw) / 25.4,
      d = 16,
      n = Math.round(v * 16),
      dens = [1, 2, 4, 8, 16, 32, 64]
    for (var k = 0; k < dens.length; k++) {
      var nn = Math.round(v * dens[k])
      if (Math.abs(v * dens[k] - nn) < 2e-4) {
        d = dens[k]
        n = nn
        break
      }
    }
    var ft = Math.floor(n / (12 * d)),
      rem = n - ft * 12 * d,
      wi = Math.floor(rem / d),
      r = rem - wi * d,
      dd = d
    while (r && r % 2 === 0) {
      r /= 2
      dd /= 2
    }
    var inch = (wi || !r || ft ? String(wi) : '') + (r ? (wi || ft ? ' ' : '') + r + '/' + dd : '') // 4'-0 3/8"
    var q = noQ ? '' : '"'
    return (raw < 0 && n ? '-' : '') + (ft ? ft + "'-" + inch + q : inch + q)
  }
  // feet girişi → mm: 5'-3 1/2"  5' 3  5ft 3in  63 1/2"  (inç)  ·  5 6 = 5 ft 6 in  ·  5.25 / 5 1/4 = feet  ·  1600 mm
  function ftParse(s) {
    s = String(s == null ? '' : s).trim().toLowerCase().replace(/[’′‘`´]/g, "'").replace(/[”″“]|''/g, '"').replace(/,/g, '.').replace(/\s+/g, ' ')
    if (!s) return ''
    var m = s.match(/^(-?\d+(?:\.\d+)?)\s*mm$/)
    if (m) return +m[1]
    if ((m = s.match(/^(\d+(?:\.\d+)?)\s*cm$/))) return +m[1] * 10
    var IN = /^(\d+(?:\.\d+)?)?[\s-]*(?:(\d+)\s*\/\s*(\d+))?\s*(?:"|in|inch|inç)?$/
    function inch(t) {
      t = String(t || '').trim()
      if (!t) return 0
      var x = t.match(IN)
      if (!x || !(x[1] || x[2])) return NaN
      if (x[2] && !+x[3]) return NaN
      return (+x[1] || 0) + (x[2] ? +x[2] / +x[3] : 0)
    }
    var v
    if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot)\s*-?\s*(.*)$/))) v = +m[1] * 12 + inch(m[2])
    else if (/("|in|inch|inç)$/.test(s)) v = inch(s)
    else if ((m = s.match(/^(\d+)\s(\d+(?:\.\d+)?)(?:\s(\d+)\s*\/\s*(\d+))?$/))) v = +m[1] * 12 + +m[2] + (m[3] && +m[4] ? +m[3] / +m[4] : 0)
    else if ((m = s.match(/^(\d+(?:\.\d+)?)?\s*(?:(\d+)\s*\/\s*(\d+))?$/)) && (m[1] || m[2]) && !(m[2] && !+m[3])) v = ((+m[1] || 0) + (m[2] ? +m[2] / +m[3] : 0)) * 12
    else return NaN
    return isFinite(v) ? v * 25.4 : NaN
  }
  // birim kısa adı (kutu yanı, tablo başlığı)
  function usUL() {
    return qdFT() ? 'ft' : 'in'
  }
  function qdDec(lang) {
    return /^(EN|AR)/.test(String(lang || 'TR').toUpperCase()) ? '.' : ','
  }
  function qdN(v, d, lang) {
    v = +v || 0
    return v.toFixed(d).replace('.', qdDec(lang))
  }
  // inç: 1/16 hassasiyetle kesirli (ABD yazımı 70 7/8")
  function qdIn(mm) {
    if (qdFT()) return ftText(mm)
    var n = Math.round(((+mm || 0) / 25.4) * 16),
      w = Math.floor(n / 16),
      r = n - w * 16,
      d = 16
    if (!r) return w + '"'
    while (r % 2 === 0) {
      r /= 2
      d /= 2
    }
    return (w ? w + ' ' : '') + r + '/' + d + '"'
  }
  function qdWH(w, h, us) {
    return us ? qdIn(w) + ' × ' + qdIn(h) : Math.round(w) + ' × ' + Math.round(h) + ' mm'
  }
  function qdU(u, us, lang) {
    return us ? qdN(u * 0.1761, 2, lang) + ' Btu/h·ft²·°F' : qdN(u, 2, lang) + ' W/m²K'
  }
  function qdKg(kg, us, lang) {
    return us ? qdN(kg * 2.20462, 1, lang) + ' lb' : qdN(kg, 1, lang) + ' kg'
  }
  function qdM(m, us, lang) {
    return us ? qdN(m * 3.28084, 1, lang) + ' ft' : qdN(m, 1, lang) + ' m'
  }
  function qdA(a, us, lang) {
    return us ? qdN(a * 10.7639, 2, lang) + ' ft²' : qdN(a, 2, lang) + ' m²'
  }
  function qdPct(p, us, lang) {
    if (p == null || p === '') return '–'
    return us ? qdN(p / 100, 2, lang) : '%' + p
  }
  // Teklifte ayrıntı düzeyi: 0 sade · 1 tam · 2 detaylı (varsayılan, kullanıcı 07.12)
  function qMode() {
    try {
      var v = localStorage.getItem(QFULL)
      return v === '0' || v === '1' ? v : '2'
    } catch (e) {
      return '2'
    }
  }
  // Kesit (cross section) teklifte: kullanıcı isterse (varsayılan kapalı)
  var QXS = 'ozk.quote.xs'
  function qXs() {
    try {
      return localStorage.getItem(QXS) === '1'
    } catch (e) {
      return false
    }
  }
  function qdSeriesOf(line, cat) {
    var keys = [line.pos.series]
    ;(line.pos.coupledUnits || []).forEach(function (u) {
      var k = u.series || (u.unitPos && u.unitPos.series)
      if (k && keys.indexOf(k) < 0) keys.push(k)
    })
    return keys
      .map(function (k) {
        return cat.series && cat.series[k]
      })
      .filter(Boolean)
  }
  function qdColor(cat, key) {
    var c = (cat.colors && cat.colors[key]) || null
    return c ? c.name : key || '–'
  }
  function qdSashes(geo, T) {
    var m = {},
      order = []
    ;(geo.sashes || []).forEach(function (s) {
      var k = s.door && s.opening !== 'liftslide' && s.opening !== 'slide' ? 'door' : s.opening || 'turn'
      var lbl = s.ozFixed ? T.fixed : (T.ops[k] || T.ops.turn) + (s.hinge === 'left' || s.hinge === 'right' ? ' (' + (s.hinge === 'left' ? T.l : T.r) + ')' : '')
      if (!m[lbl]) {
        m[lbl] = 0
        order.push(lbl)
      }
      m[lbl]++
    })
    var out = order.map(function (k) {
      return m[k] + ' × ' + k
    })
    var fixed = Math.max(0, (geo.panes || []).length - (geo.sashes || []).length)
    if (fixed) out.push(fixed + ' × ' + T.fixed)
    return out.join(' · ') || '–'
  }
  function qdAcc(line, us, lang) {
    return (line.cost || [])
      .filter(function (x) {
        return x && (x.group === 'hardware' || x.group === 'extra')
      })
      .map(function (x) {
        var u = String(x.unit || '')
        var q = /^adet$/i.test(u) ? String(Math.round(+x.quantity || 0)) : /^mt$/i.test(u) ? qdM(+x.quantity || 0, us, lang) : /m²/.test(u) ? qdA(+x.quantity || 0, us, lang) : qdN(+x.quantity || 0, 2, lang) + ' ' + u
        return [x.group === 'hardware' ? hwClean(String(x.label || '').replace(Q_NAME_PRICE, '')) : String(x.label || '').replace(Q_NAME_PRICE, ''), q]
      })
  }
  function qdCell(n, k, v, cls) {
    return n.jsxs('tr', { className: cls || '', children: [n.jsx('th', { children: k }), n.jsx('td', { children: v })] }, k)
  }
  // Poz kartı: ayrıntı tablosu (renkler ayrı ayrı, ölçü, kanatlar, aksesuar + adet, performans, cam listesi, bilgiler) + kesit
  function qDetail(n, E, L, cat, c, fmt) {
    try {
      var lang = String(c.language || 'TR').toUpperCase(),
        us = qdUS(),
        T = qdL(lang, us),
        p = E.pos,
        geo = E.geo,
        q = Math.max(1, +p.qty || 1)
      var ng = !!p.noGlass
      var g0 = ng ? {} : (cat.glasses && cat.glasses[p.glass]) || {}
      var acc = qdAcc(E, us, lang)
      var ub = E.uwBreakdown || {}
      var rows = [
        qdCell(n, T.cin, qdColor(cat, p.color)),
        qdCell(n, T.cout, qdColor(cat, p.colorOutside || p.color)),
        qdCell(n, T.size, qdWH(geo.W_total, geo.H_total, us)),
        qdCell(n, T.open, qdSashes(geo, T)),
      ]
      var thr = qdThr(p, lang, us)
      if (thr) rows.push(qdCell(n, thr[0], thr[1]))
      var hng = qdHinge(p, geo, lang)
      if (hng) rows.push(qdCell(n, hng[0], hng[1]))
      var smt = qdStatic(geo, lang)
      if (smt) rows.push(qdCell(n, smt[0], smt[1]))
      var jf = jntFeat(p)
      if (jf) rows.push(qdCell(n, JN_L[lang] || JN_L.EN, jf))
      if (ng) rows.push(qdCell(n, T.comp, ngRow(p, geo, lang)))
      var perf = [
        [T.uw, ng ? '–' : qdU(E.uw != null ? E.uw : ub.uwRounded, us, lang)],
        [T.ug, g0.ug != null ? qdU(g0.ug, us, lang) : '–'],
        [T.g, qdPct(g0.solarFactor, us, lang)],
        [T.tv, qdPct(g0.lightTransmittance, us, lang)],
        [T.wt, qdKg(E.unitWeightKg, us, lang) + (q > 1 ? ' · ' + T.tot + ' ' + qdKg(E.unitWeightKg * q, us, lang) : '')],
        [T.per, qdM(E.perimeterM, us, lang)],
        [T.area, qdA(E.grossArea, us, lang) + (q > 1 ? ' · ' + T.tot + ' ' + qdA(E.grossArea * q, us, lang) : '')],
      ]
      var gl = (E.glass || []).length ? E.glass : []
      var big = false
      var gRows = []
      var idx = 0
      ;(geo.panes || []).forEach(function (pn) {
        idx++
        if (ng && !pn.panelKind && !((cat.glasses && cat.glasses[pn.glassKey]) || {}).panel) return
        var gg = (cat.glasses && cat.glasses[pn.glassKey]) || g0
        var a = Math.max(0, (pn.w * pn.h) / 1e6)
        if (a > 3 && !pn.panelKind) big = true
        var nm = pn.panelKind ? (pn.panelKind === 'alu' ? 'Alu panel' : 'PVC panel') + (pn.panelModel ? ' ' + pn.panelModel : '') : gName(gg, lang) + vtGl(pn, lang)
        gRows.push(
          n.jsxs(
            'tr',
            {
              children: [
                n.jsx('td', { className: 'ozk-qd-n', children: L + 1 + '.' + String(idx).padStart(2, '0') }),
                n.jsx('td', { children: nm }),
                n.jsx('td', { children: pn.panelKind ? '–' : gg.ug != null ? qdN(us ? gg.ug * 0.1761 : gg.ug, 2, lang) : '–' }),
                n.jsx('td', { children: pn.panelKind ? '–' : gg.rwDb ? gg.rwDb + ' dB' : '–' }),
                n.jsx('td', { children: pn.panelKind ? '–' : qdPct(gg.solarFactor, us, lang) }),
                n.jsx('td', { children: pn.panelKind ? '–' : qdPct(gg.lightTransmittance, us, lang) }),
                n.jsx('td', { className: 'ozk-qd-r', children: qdWH(pn.w, pn.h, us) }),
                n.jsx('td', { className: 'ozk-qd-r', children: qdA(a, us, lang) }),
              ],
            },
            'g' + idx,
          ),
        )
      })
      var msgs = []
      if (g0.rwDb) msgs.push(T.rw + ': ' + g0.rwDb + ' (-3;-7) dB')
      if (big) msgs.push(T.big)
      var detail = n.jsxs('div', {
        className: 'ozk-qd',
        children: [
          n.jsxs('div', {
            className: 'ozk-qd-grid',
            children: [
              n.jsxs('table', { className: 'ozk-qd-t', children: [n.jsx('caption', { children: T.det }), n.jsx('tbody', { children: rows })] }),
              n.jsxs('table', {
                className: 'ozk-qd-t ozk-qd-perf',
                children: [
                  n.jsx('caption', { children: T.perf }),
                  n.jsx('tbody', {
                    children: perf.map(function (r) {
                      return qdCell(n, r[0], r[1])
                    }),
                  }),
                ],
              }),
            ],
          }),
          acc.length
            ? n.jsxs('table', {
                className: 'ozk-qd-t ozk-qd-acc',
                children: [
                  n.jsx('caption', { children: T.acc }),
                  n.jsx('tbody', {
                    children: acc.map(function (a, i) {
                      return n.jsxs('tr', { children: [n.jsx('td', { children: a[0] }), n.jsx('td', { className: 'ozk-qd-r', children: a[1] })] }, 'a' + i)
                    }),
                  }),
                ],
              })
            : null,
          gRows.length
            ? n.jsxs('table', {
                className: 'ozk-qd-t ozk-qd-gl',
                children: [
                  n.jsx('caption', { children: T.gl }),
                  n.jsx('thead', {
                    children: n.jsxs('tr', {
                      children: ['#', T.comp, us && /^EN/.test(lang) ? 'U' : 'Ug', 'Rw', us && /^EN/.test(lang) ? 'SHGC' : 'g', us && /^EN/.test(lang) ? 'VT' : 'Tv', T.gsize, T.area].map(function (h, i) {
                        return n.jsx('th', { className: i >= 6 ? 'ozk-qd-r' : '', children: h }, 'h' + i)
                      }),
                    }),
                  }),
                  n.jsx('tbody', { children: gRows }),
                ],
              })
            : null,
          msgs.length
            ? n.jsxs('div', {
                className: 'ozk-qd-msg',
                children: [
                  n.jsx('b', { children: T.msg }),
                  n.jsx('ul', {
                    children: msgs.map(function (m, i) {
                      return n.jsx('li', { children: m }, 'm' + i)
                    }),
                  }),
                ],
              })
            : null,
        ],
      })
      var xs = qdSeriesOf(E, cat)
        .map(function (s) {
          var img = ASSETS['prof_' + s.key]
          return img
            ? n.jsxs('figure', { children: [n.jsx('img', { src: img, alt: s.name }), n.jsx('figcaption', { children: (s.brand ? s.brand + ' ' : '') + s.name + (s.thickness ? ' · ' + (us ? qdIn(s.thickness) : s.thickness + ' mm') : '') })] }, s.key)
            : null
        })
        .filter(Boolean)
      return n.jsxs(n.Fragment, {
        children: [
          detail,
          xs.length ? n.jsxs('div', { className: 'ozk-qxs', children: [n.jsx('div', { className: 'ozk-qxs-h', children: T.xs }), n.jsx('div', { className: 'ozk-qxs-row', children: xs })] }) : null,
        ],
      })
    } catch (err) {
      return null
    }
  }
  // Teklif sonu özeti: Uw (ABD: U-factor) tablosu + ortalama, toplam ağırlık / çevre / alan, müşteri onayı
  function qSummary(n, project, cat, c, totals) {
    try {
      var lines = (totals && totals.lines) || []
      if (!lines.length) return null
      var lang = String(c.language || 'TR').toUpperCase(),
        us = qdUS(),
        T = qdL(lang, us)
      var sA = 0,
        sAu = 0,
        sUA = 0,
        sW = 0,
        sP = 0,
        sQ = 0
      var rows = lines.map(function (l, i) {
        var q = Math.max(1, +l.pos.qty || 1),
          a = +l.grossArea || 0,
          u = +(l.uw != null ? l.uw : (l.uwBreakdown || {}).uwRounded) || 0
        var ngl = !!l.pos.noGlass
        sA += a * q
        if (!ngl) sAu += a * q
        if (!ngl) sUA += a * q * u
        sW += (+l.unitWeightKg || 0) * q
        sP += (+l.perimeterM || 0) * q
        sQ += q
        var uu = us ? u * 0.1761 : u
        var aa = us ? a * 10.7639 : a
        return n.jsxs(
          'tr',
          {
            children: [
              n.jsx('td', { children: posLabel ? posLabel(l.pos, i) : 'POZ ' + (i + 1) }),
              n.jsx('td', { className: 'ozk-qd-r', children: String(q) }),
              n.jsx('td', { className: 'ozk-qd-r', children: ngl ? '–' : qdN(uu, 2, lang) }),
              n.jsx('td', { className: 'ozk-qd-r', children: qdN(aa, 2, lang) }),
              n.jsx('td', { className: 'ozk-qd-r', children: qdN(aa * q, 2, lang) }),
              n.jsx('td', { className: 'ozk-qd-r', children: ngl ? '–' : qdN(q * uu * aa, 2, lang) }),
            ],
          },
          'r' + i,
        )
      })
      var avg = sAu > 0 ? sUA / sAu : 0
      var uU = us ? 'Btu/h·ft²·°F' : 'W/m²K',
        aU = us ? 'ft²' : 'm²'
      return n.jsxs('div', {
        className: 'ozk-qsum print-avoid-break',
        children: [
          n.jsx('h4', { children: T.sumT }),
          n.jsxs('table', {
            className: 'ozk-qd-t ozk-qsum-t',
            children: [
              n.jsx('thead', {
                children: n.jsxs('tr', {
                  children: [T.pos, T.qty, (us ? 'U' : 'Uw') + ' [' + uU + ']', T.area + ' [' + aU + ']', T.totA + ' [' + aU + ']', T.qty + ' × ' + (us ? 'U' : 'Uw') + ' × ' + T.area].map(function (h, i) {
                    return n.jsx('th', { className: i ? 'ozk-qd-r' : '', children: h }, 'h' + i)
                  }),
                }),
              }),
              n.jsx('tbody', { children: rows }),
              n.jsx('tfoot', {
                children: n.jsxs('tr', {
                  children: [
                    n.jsx('td', { children: 'Σ' }),
                    n.jsx('td', { className: 'ozk-qd-r', children: String(sQ) }),
                    n.jsx('td', { className: 'ozk-qd-r', children: T.avg + ': ' + (sAu > 0 ? qdU(avg, us, lang) : '–') }),
                    n.jsx('td', {}),
                    n.jsx('td', { className: 'ozk-qd-r', children: qdN(us ? sA * 10.7639 : sA, 2, lang) }),
                    n.jsx('td', { className: 'ozk-qd-r', children: qdN(us ? sUA * 0.1761 * 10.7639 : sUA, 2, lang) }),
                  ],
                }),
              }),
            ],
          }),
          n.jsxs('div', {
            className: 'ozk-qsum-k',
            children: [
              n.jsxs('div', { children: [n.jsx('span', { children: T.totW }), n.jsx('b', { children: qdKg(sW, us, lang) })] }),
              n.jsxs('div', { children: [n.jsx('span', { children: T.totP }), n.jsx('b', { children: qdM(sP, us, lang) })] }),
              n.jsxs('div', { children: [n.jsx('span', { children: T.totA }), n.jsx('b', { children: qdA(sA, us, lang) })] }),
              n.jsxs('div', { children: [n.jsx('span', { children: T.avg }), n.jsx('b', { children: sAu > 0 ? qdU(avg, us, lang) : '–' })] }),
            ],
          }),
        ],
      })
    } catch (err) {
      return null
    }
  }
  /* ---- Alternatif poz (kullanıcı 07.12: "bir poz için farklı 2-3 çizim … müşteri alternatifi seçerse 3 euro orijinali seçerse 4").
     Alternatifler pozun içinde (pos.alternatives[]) saklanır; proje toplamı / ERP / proforma yalnız ana çizimi görür. Ana çizim
     ile alternatif "⇄ Bunu çiz" ile yer değiştirir (pozun kimliği, kodu ve katı aynı kalır). Fiyat programın kendi hesabı. */
  var ALT_SKIP = { id: 1, alternatives: 1, pozCode: 1, floor: 1 }
  function altLetter(i) {
    return String.fromCharCode(65 + i)
  }
  function altClone(p) {
    var o = JSON.parse(JSON.stringify(p))
    delete o.alternatives
    return o
  }
  function altSwap(pos, k) {
    var alts = (pos.alternatives || []).slice()
    var alt = alts[k]
    if (!alt) return pos
    var main = altClone(pos)
    main.id = alt.id
    var next = {}
    Object.keys(alt).forEach(function (key) {
      if (!ALT_SKIP[key]) next[key] = alt[key]
    })
    next.id = pos.id
    next.pozCode = pos.pozCode
    next.floor = pos.floor
    delete main.pozCode
    delete main.floor
    alts[k] = main
    next.alternatives = alts
    return next
  }
  function altUI(n, w, Vt) {
    try {
      if (!w) return null
      var alts = w.alternatives || []
      var ro = isRO()
      function edit(fn) {
        if (roBlock()) return
        editPJ(function (pr) {
          return Object.assign({}, pr, {
            positions: pr.positions.map(function (p) {
              return p.id === w.id ? fn(p) : p
            }),
          })
        })
      }
      var cur = w.altLabel || 'A'
      return n.jsxs('div', {
        className: 'ozk-alt-ui',
        children: [
          n.jsxs('div', {
            className: 'ozk-alt-h',
            children: [
              n.jsx('b', { children: '🔀 Alternatif çizimler' }),
              n.jsx('span', { children: alts.length ? 'Şu an çizilen: ' + cur + (cur === 'A' ? ' (orijinal)' : '') : 'Teklifte ayrı fiyatla gösterilir, toplama girmez' }),
            ],
          }),
          alts.map(function (a, k) {
            return n.jsxs(
              'div',
              {
                className: 'ozk-alt-row',
                children: [
                  n.jsx('b', { children: (a.altLabel || altLetter(k + 1)) + ((a.altLabel || '') === 'A' ? ' · orijinal' : '') }),
                  n.jsx('span', { children: [a.width + '×' + a.height, a.series, a.glass].filter(Boolean).join(' · ') }),
                  n.jsx('button', {
                    type: 'button',
                    disabled: ro,
                    title: 'Bu alternatifi çizim alanına al (şu anki çizim alternatiflere geçer)',
                    onClick: function () {
                      edit(function (p) {
                        return altSwap(p, k)
                      })
                    },
                    children: '⇄ Bunu çiz',
                  }),
                  n.jsx('button', {
                    type: 'button',
                    disabled: ro,
                    title: 'Alternatifi kaldır',
                    onClick: function () {
                      if (!confirm('Alternatif ' + (a.altLabel || '') + ' kaldırılsın mı? (Ana çizim değişmez)')) return
                      edit(function (p) {
                        var x = Object.assign({}, p, { alternatives: (p.alternatives || []).filter(function (_, j) { return j !== k }) })
                        if (!x.alternatives.length) {
                          delete x.alternatives
                          delete x.altLabel
                        }
                        return x
                      })
                    },
                    children: '🗑',
                  }),
                ],
              },
              a.id || k,
            )
          }),
          n.jsx('button', {
            type: 'button',
            className: 'ozk-alt-add',
            disabled: ro || alts.length >= 5,
            onClick: function () {
              edit(function (p) {
                var all = ['A'].concat(
                  (p.alternatives || []).map(function (x) {
                    return x.altLabel
                  }),
                )
                if (p.altLabel) all.push(p.altLabel)
                var lt = 'B'
                for (var i = 1; i < 26; i++)
                  if (all.indexOf(altLetter(i)) < 0) {
                    lt = altLetter(i)
                    break
                  }
                var c = altClone(p)
                c.id = 'alt-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
                c.altLabel = lt
                delete c.pozCode
                delete c.floor
                var x = Object.assign({}, p, { altLabel: p.altLabel || 'A', alternatives: (p.alternatives || []).concat([c]) })
                return x
              })
              toast('Alternatif eklendi — "⇄ Bunu çiz" ile çizim alanına alıp değiştir')
            },
            children: '＋ Alternatif ekle (bu çizimin kopyası)',
          }),
        ],
      })
    } catch (e) {
      return null
    }
  }
  // Teklif kartında alternatifler: küçük çizim + özellik + ayrı birim / toplam fiyat (programın kendi hesabı)
  function qAlt(n, E, L, cat, c, fmt) {
    try {
      var p = E.pos
      var alts = p.alternatives || []
      if (!alts.length || !APP) return null
      var st = APP.getSettings() || {},
        pr = APP.getProject() || {}
      var lang = String(c.language || 'TR').toUpperCase(),
        us = qdUS(),
        T = qdL(lang, us),
        K = window.__ozkKit
      var q = Math.max(1, +p.qty || 1)
      function seriesName(k) {
        var s = cat.series && cat.series[k]
        return s ? (window.OZKV && OZKV.seriesLabel ? OZKV.seriesLabel(s) : (s.brand || '') + ' ' + s.name) : k
      }
      function card(line, lbl, isMain) {
        var pp = line.pos,
          g = (cat.glasses && cat.glasses[pp.glass]) || {}
        var dif = isMain ? null : line.priceUnit - E.priceUnit
        return n.jsxs(
          'div',
          {
            className: 'ozk-qalt-c' + (isMain ? ' is-main' : ''),
            children: [
              n.jsx('div', { className: 'ozk-qalt-l', children: lbl }),
              K && K.Draw
                ? n.jsx('div', {
                    className: 'ozk-qalt-d',
                    children: n.jsx(K.Draw, { pos: pp, geo: line.geo, catalog: cat, unit: st.unitSystem || 'mm', variant: 'paper', convention: st.symbolConvention || 'din', outsideView: false, showGlassSizes: false }),
                  })
                : null,
              n.jsxs('div', {
                className: 'ozk-qalt-i',
                children: [
                  n.jsx('div', { children: seriesName(pp.series) }),
                  n.jsx('div', { children: pp.noGlass ? ngTxt(lang) : gName(g, lang) || '' }),
                  n.jsx('div', { children: qdColor(cat, pp.color) + ((pp.colorOutside || pp.color) !== pp.color ? ' / ' + qdColor(cat, pp.colorOutside) : '') }),
                  n.jsx('div', { children: qdWH(line.geo.W_total, line.geo.H_total, us) + (pp.noGlass ? '' : ' · ' + T.uw.replace(/\s*\(.*\)/, '') + ' ' + qdU(line.uw, us, lang)) }),
                  pp.note ? n.jsx('div', { className: 'ozk-qalt-note', children: pp.note }) : null,
                ],
              }),
              n.jsxs('div', {
                className: 'ozk-qalt-p',
                children: [
                  n.jsxs('div', { children: [n.jsx('span', { children: T.uprice }), n.jsx('b', { children: fmt(line.priceUnit) })] }),
                  n.jsxs('div', { children: [n.jsx('span', { children: T.lprice + ' (' + q + ')' }), n.jsx('b', { children: fmt(line.priceUnit * q) })] }),
                  dif != null && Math.abs(dif) > 0.004 ? n.jsxs('div', { className: dif < 0 ? 'neg' : 'pos', children: [n.jsx('span', { children: T.diff }), n.jsx('b', { children: (dif > 0 ? '+' : '−') + fmt(Math.abs(dif)) })] }) : null,
                ],
              }),
            ],
          },
          lbl,
        )
      }
      var lines = alts.map(function (a) {
        var x = Object.assign({}, a, { qty: q, id: a.id || p.id + '-alt' })
        return OZKV.calcTotals([x], cat, c, st, pr.priceOverrides || {}).lines[0]
      })
      return n.jsxs('div', {
        className: 'ozk-qalt',
        children: [
          n.jsxs('div', { className: 'ozk-qalt-h', children: [n.jsx('b', { children: T.alt }), n.jsx('span', { children: T.pick })] }),
          n.jsx('div', {
            className: 'ozk-qalt-g',
            children: [card(E, (p.altLabel || 'A') + ' · ' + T.orig, true)].concat(
              lines.map(function (l, i) {
                return l ? card(l, (alts[i].altLabel || altLetter(i + 1)) + ' · ' + T.altN, false) : null
              }),
            ),
          }),
        ],
      })
    } catch (e) {
      return null
    }
  }
  /* ---- Inç modunda teklifteki programın kendi yazıları (net kasa ölçüsü, Uw satırı, çelik, panjur, sineklik, cam listesi …)
     ABD birimine çevrilir. Yalnız ekranda / baskıda yazı; hesap ve kayıt aynı. Fiyat (€ $ ₺) satırlarına dokunulmaz. */
  function usNum(s) {
    s = String(s)
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(',', '.')
    return parseFloat(s)
  }
  function usConv(t, lang) {
    if (!t || !/\d/.test(t)) return t
    var D = qdDec(lang)
    function f(v, d) {
      return (+v).toFixed(d).replace('.', D)
    }
    var NUM = '(\\d+(?:[.,]\\d+)*)'
    t = t.replace(/\b(Uw|Ug|Uf|Up|Usb)\s*=\s*(\d+(?:[.,]\d+)?)(\s*W\/m²K)?/g, function (m, k, v, u) {
      // NFRC adları yalnız İngilizcede; diğer dillerde simge aynı (Uw, Ug…), birim ABD
      var nm = !/^EN/.test(String(lang || 'EN').toUpperCase()) ? k : k === 'Uw' ? 'U-factor' : k === 'Ug' ? 'COG U' : k === 'Uf' ? 'Frame U' : k === 'Up' ? 'Panel U' : 'Box U'
      return nm + '=' + f(usNum(v) * 0.1761, 2) + (u ? ' Btu/h·ft²·°F' : '')
    })
    t = t.replace(new RegExp(NUM + '\\s*W\\/m²K', 'g'), function (m, v) {
      return f(usNum(v) * 0.1761, 2) + ' Btu/h·ft²·°F'
    })
    t = t.replace(/Ψg\s*=\s*(\d+(?:[.,]\d+)?)/g, function (m, v) {
      return 'Ψg=' + f(parseFloat(String(v).replace(',', '.')) * 0.5778, 3) + ' Btu/h·ft·°F'
    })
    // cam kapasitesi gibi liste: "22, 24, 32-34, 42 mm" → her biri inç
    t = t.replace(/((?:\d+(?:-\d+)?,\s*)+\d+(?:-\d+)?)\s*mm\b/g, function (m, list) {
      return list.replace(/\d+/g, function (v) { return qdIn(+v) })
    })
    // sineklik kasa profili "30×40 Alu" (mm)
    t = t.replace(/\b(\d{2})\s*[×x]\s*(\d{2})(\s+Alu)/g, function (m, a, b, r) {
      return qdIn(+a) + ' × ' + qdIn(+b) + r
    })
    t = t.replace(/\bUg\s*\(W\/m²K\)/g, /^EN/.test(String(lang || 'EN').toUpperCase()) ? 'COG U (Btu/h·ft²·°F)' : 'Ug (Btu/h·ft²·°F)').replace(/\(W\/m²K\)/g, '(Btu/h·ft²·°F)')
    t = t.replace(new RegExp(NUM + '\\s*[×x]\\s*' + NUM + '\\s*mm\\b', 'g'), function (m, a, b) {
      return qdIn(usNum(a)) + ' × ' + qdIn(usNum(b))
    })
    t = t.replace(new RegExp('(-?)' + NUM + '\\s*mm\\b', 'g'), function (m, s, a) {
      return s + qdIn(usNum(a))
    })
    t = t.replace(/\b(\d{3,5}) ?× ?(\d{3,5})\b/g, function (m, a, b) {
      return qdIn(+a) + ' × ' + qdIn(+b)
    })
    t = t.replace(new RegExp(NUM + '\\s*kg\\b', 'g'), function (m, v) {
      return f(usNum(v) * 2.20462, 1) + ' lb'
    })
    t = t.replace(new RegExp(NUM + '\\s*m²', 'g'), function (m, v) {
      return f(usNum(v) * 10.7639, 2) + ' ft²'
    })
    t = t.replace(new RegExp(NUM + '\\s?m(?=[\\s,·)]|$)', 'g'), function (m, v) {
      return f(usNum(v) * 3.28084, 1) + ' ft'
    })
    t = t.replace(/\bg\s*=\s*%\s*(\d+)/g, function (m, v) {
      return (/^EN/.test(String(lang || 'EN').toUpperCase()) ? 'SHGC = ' : 'g = ') + (v / 100).toFixed(2).replace('.', D)
    })
    t = t.replace(/\b(?:LT|Tv)\s*=\s*%\s*(\d+)/g, function (m, v) {
      return (/^EN/.test(String(lang || 'EN').toUpperCase()) ? 'VT = ' : 'Tv = ') + (v / 100).toFixed(2).replace('.', D)
    })
    t = t.replace(/\(mm\)/g, qdFT() ? '(ft-in)' : '(in)')
    t = t.replace(/"\s*mm\b/g, '"') // parçalı çizim yazısında sayı çevrildi, birim ayrı kaldıysa
    return t
  }
  // tablo hücresi (programın "Kullanılan camlar" tablosu): Ug sütununda yalın sayı → U-factor, g / ışık geçirgenliği %54 → 0.54
  function usCell(nd, t, lang) {
    try {
      var td = nd.parentNode && nd.parentNode.closest && nd.parentNode.closest('td')
      if (!td) return t
      var tb = td.closest('table')
      if (!tb || tb.closest('.ozk-qd,.ozk-qsum,.ozk-qalt')) return t
      var hr = tb.tHead && tb.tHead.rows[0] ? tb.tHead.rows[0] : tb.rows[0]
      var hc = hr && hr.cells[td.cellIndex]
      if (!hc || hc === td) return t
      var h = hc.textContent || ''
      var D = qdDec(lang)
      if (/^\s*\d+(?:[.,]\d+)?\s*$/.test(t) && /W\/m²K|Btu/.test(h)) return (parseFloat(t.replace(',', '.')) * 0.1761).toFixed(2).replace('.', D)
      var m = /^\s*%\s?(\d+(?:[.,]\d+)?)\s*$|^\s*(\d+(?:[.,]\d+)?)\s?%\s*$/.exec(t)
      if (m && /(^|\s)g\b|SHGC|\bVT\b|ışık|light|licht|lumi|luce|luz|свет|الضوء|transm/i.test(h))
        return (parseFloat((m[1] || m[2]).replace(',', '.')) / 100).toFixed(2).replace('.', D)
    } catch (e) {}
    return t
  }
  // çizimdeki ölçü yazıları (programın kendi çizimi bazı ölçüleri inç modunda da mm yazıyor): yalın sayı, h=650, P:195 → inç
  function usSvg(t) {
    if (/^\s*\d{2,5}\s*$/.test(t)) return t.replace(/\d+/, function (v) { return qdIn(+v) })
    return t
      .replace(/\bh=(\d{2,5})\b/g, function (m, v) { return 'h=' + qdIn(+v) })
      .replace(/\b([A-Z]):(\d{2,5})\b/g, function (m, k, v) { return k + ':' + qdIn(+v) })
  }
  // React yazıları parça parça basar ("1800", " × ", "1475", " mm"): yan yana yazı düğümleri birlikte çevrilir; aslı saklanır
  function usMerge(sh, on, lang, ENV, P, cust) {
    var els = sh.querySelectorAll('*')
    for (var i = 0; i < els.length; i++) {
      var el = els[i]
      var ns = el.childNodes
      if (ns.length < 2 || (el.closest && el.closest('svg,[data-ozk-floor],[data-ozk-qc]'))) continue
      var runs = [],
        run = []
      for (var k = 0; k < ns.length; k++) {
        if (ns[k].nodeType === 3) run.push(ns[k])
        else {
          if (run.length > 1) runs.push(run)
          run = []
        }
      }
      if (run.length > 1) runs.push(run)
      for (var r = 0; r < runs.length; r++) {
        var nodes = runs[r]
        var st = nodes[0].__us
        // kaynak (çevrilmemiş) yazı: bizim yazdığımız düğümde saklı aslı, React'ın yeniden yazdığında yenisi, i18n'de aslı
        var src = nodes.map(function (x, j) {
          if (st && x.nodeValue === st.out[j]) return st.src[j]
          var rec = I18N_ORIG.get(x)
          return rec && x.nodeValue === rec.out ? rec.orig : x.nodeValue
        })
        nodes[0].__us = null
        var joined = src.join('')
        var conv = null
        if (on && /\d/.test(joined) && !(cust && joined.indexOf(cust) >= 0)) {
          var s0 = joined.indexOf('(') >= 0 ? joined.replace(Q_NAME_PRICE, '') : joined
          var tr = !P || I18N_SKIP.test(s0) ? s0 : i18nText(s0, P)
          conv = usConv(tr, lang)
          if (lang === 'EN') conv = enConv(conv, ENV)
          if (conv === tr) conv = null
        }
        if (conv == null) {
          // birlikte çevrilecek bir şey yok: önceki birleştirme geri alınır, düğümler tek tek çevrilir
          if (st)
            for (var j = 0; j < nodes.length; j++) {
              I18N_ORIG.delete(nodes[j])
              if (nodes[j].nodeValue !== src[j]) nodes[j].nodeValue = src[j]
            }
          continue
        }
        var out = [conv].concat(src.slice(1).map(function () { return '' }))
        for (var q = 0; q < nodes.length; q++) {
          I18N_ORIG.delete(nodes[q])
          if (nodes[q].nodeValue !== out[q]) nodes[q].nodeValue = out[q]
        }
        nodes[0].__us = { src: src, out: out }
      }
    }
  }
  /* ---- O5 İngilizce: varsayılan ABD İngilizcesi; teklif panelinde "🇬🇧 UK" seçilirse İngiliz yazımı (commercial.enVariant = 'GB') */
  var EN_US2GB = [
    [/\bcolor(s?)\b/g, 'colour$1'], [/\bColor(s?)\b/g, 'Colour$1'], [/\baluminum\b/g, 'aluminium'], [/\bAluminum\b/g, 'Aluminium'],
    [/\bcenter\b/g, 'centre'], [/\bCenter\b/g, 'Centre'], [/\bgray\b/g, 'grey'], [/\bGray\b/g, 'Grey'], [/\bmeter(s?)\b/g, 'metre$1'],
    [/\bMeter(s?)\b/g, 'Metre$1'], [/\bfavorite\b/g, 'favourite'], [/\b([Gg])alvanized\b/g, '$1alvanised'],
  ]
  var EN_GB2US = [
    [/\bcolour(s?)\b/g, 'color$1'], [/\bColour(s?)\b/g, 'Color$1'], [/\baluminium\b/g, 'aluminum'], [/\bAluminium\b/g, 'Aluminum'],
    [/\bcentre\b/g, 'center'], [/\bCentre\b/g, 'Center'], [/\bgrey\b/g, 'gray'], [/\bGrey\b/g, 'Gray'], [/\bmetre(s?)\b/g, 'meter$1'],
    [/\bMetre(s?)\b/g, 'Meter$1'], [/\bfavourite\b/g, 'favorite'], [/\b([Gg])alvanised\b/g, '$1alvanized'], [/\b([Ii])nsulated glass unit\b/g, '$1nsulated glass'], [/\bcheque\b/g, 'check'], [/\bTotalling\b/g, 'Totaling'], [/\btotalling\b/g, 'totaling'],
    [/\bfly ?screen(s?)\b/gi, 'insect screen$1'], [/\bAmount due\b/g, 'Amount due'],
    // v13.140 sade ABD İngilizcesi (kullanıcı 10.12: "usa ingilizcesine geçtiğimizde gb ingilizcesi gibi ağır bir ingilizce kullanma")
    [/\bOuter Frame\b/g, 'Frame'], [/\bNet Frame Size\b/g, 'Frame size (net)'], [/\bTotal Outer Size\b/g, 'overall size'],
    [/\bAdd-on \/ Shutter \/ Sill Profile\b/g, 'Extras'], [/\bGlazing \/ Infill\b/g, 'Glass'], [/\bGlazing Used\b/g, 'Glass'],
    [/\bSash Profile\b/g, 'Sash'], [/\bHardware \/ Handle Colou?r\b/g, 'Handle'], [/\bThermal Transmittance \(Uw\)/g, 'U-value (Uw)'],
    [/\bThermal transmittance \(Uw\)/g, 'U-value (Uw)'], [/\bUnit Weight \/ Perimeter\b/g, 'Weight / perimeter / area'],
    [/\bSteel Reinforcement\b/g, 'Steel reinforcement'], [/ · Inward Opening\b/g, ' · Opens inward'], [/ · Outward Opening\b/g, ' · Opens outward'], [/\bInward Opening Door Sash\b/g, 'Inward-opening door sash'], [/\bOutward Opening Door Sash\b/g, 'Outward-opening door sash'],
    [/\bInternal Georgian Bars \(in Glass\)/g, 'Grilles between the glass'], [/\bGeorgian Bars\b/g, 'Grilles'],
    [/\bHandle Height \(from bottom\)/g, 'Handle height'], [/\bMicro-ventilation\b/g, 'Micro vent'],
    [/\bWindow Sill Profile\b/g, 'Window sill'], [/\bSpecial Sub-Sill Extension\b/g, 'Sill extension'],
    [/\bSpecial Frame Extension under Threshold\b/g, 'Frame extension under threshold'],
    [/\b(\d+) Section Composite Unit\b/g, '$1-section unit'], [/\b(\d+) Unit Coupled Unit\b/g, '$1 units combined'], [/\bCoupled Position\b/g, 'Combined unit'], [/\bSingle Leaf Door\b/g, 'Single door'],
    [/\bTilt & Turn Window & Door, Security Version\b/g, 'Tilt & turn hardware, security grade'],
    [/\bDoor with Latch Lock, Espagnolette & Cylinder\b/g, 'Door lock with latch, multipoint locking & key cylinder'],
    [/\bPalletizing Cost\b/g, 'Pallets'], [/\bExport Packaging & Crate\b/g, 'Export crating'], [/\bFreight \/ Transport\b/g, 'Shipping'],
    [/Destination import duties and local VAT are borne by the buyer\./g, 'Import duties and local taxes at destination are paid by the buyer.'],
    [/Installation and scaffolding are excluded \(supply-only contract\)\./g, 'Installation and scaffolding are not included (supply only).'],
    [/Remaining 50% balance must be settled prior to dispatch\./g, 'The remaining 50% is due before shipment.'],
    [/Production lead time is (\S+) weeks following 50% advance payment and signed drawing approval\./g, 'Production takes $1 weeks after the 50% deposit and the signed drawing approval.'],
    [/\bBuyer country VAT\b/g, "Local taxes (buyer's country)"], [/\bDrawn By\b/g, 'Prepared by'],
    [/\bWINDOW & DOOR SYSTEMS QUOTATION\b/g, 'WINDOW & DOOR QUOTE'],
  ]
  // v13.140 teklif satırında " · " ile başlayan parçalar alt satıra (kullanıcı 10.12: sarı noktalar — Sıcak Kenar, aksesuar seti,
  // Sol kanat havuz kol, Mikro havalandırma). Yalnız görünüm.
  /* Kod / iç bilgi (kullanıcı 10.12: "teklifte müşteriye görünmesin ama biz görelim ne olduğunu, hepsi için geçerli"):
     profil / çıta / sac kodları, kasa kalınlığı, görüş derinliği ekranda soluk yazıyla görünür; PDF / baskı ve online linkte YOK
     (@media print gizler, shareHTML .ozk-int'i siler). */
  var QI_K = 0
  function qInt(n, ch) {
    try {
      return n.jsx('span', { className: 'ozk-int', title: 'Yalnız bizde görünür — müşteri teklifinde (PDF / online link) yok', children: ch }, 'ozi' + QI_K++)
    } catch (e) {
      return ''
    }
  }
  function qBr(n, a) {
    try {
      var out = [], k = 0
      for (var i = 0; i < a.length; i++) {
        var x = a[i]
        if (typeof x === 'string' && x.length > 3 && x.slice(0, 3) === ' · ') {
          out.push(n.jsx('br', {}, 'ozb' + k++))
          out.push(x.slice(3))
        } else out.push(x)
      }
      return out
    } catch (e) {
      return a
    }
  }
  // "Teknik Notlar & Sineklik / Panjur Detayı" başlığı yalnız kullanılan malzemeyi söyler (notlarda panjur hiç yok; sineklik varsa yazılır)
  var NOTES_H = {
    TR: ['Teknik Notlar', 'Teknik Notlar & Sineklik Detayı'],
    EN: ['Technical Notes', 'Technical Notes & Insect Screen'],
    DE: ['Technische Hinweise', 'Technische Hinweise & Insektenschutz'],
    NL: ['Technische opmerkingen', 'Technische opmerkingen & Hor'],
    FR: ['Notes techniques', 'Notes techniques & Moustiquaire'],
    IT: ['Note tecniche', 'Note tecniche & Zanzariera'],
    RU: ['Технические примечания', 'Технические примечания и москитная сетка'],
    AR: ['ملاحظات فنية', 'ملاحظات فنية وتفاصيل الناموسية'],
    ES: ['Notas técnicas', 'Notas técnicas y mosquitera'],
    PT: ['Notas técnicas', 'Notas técnicas e rede mosquiteira'],
  }
  function notesHdr(def, lang, fly) {
    var r = NOTES_H[String(lang || '').toUpperCase()]
    return r ? r[fly ? 1 : 0] : def
  }
  function enVariant() {
    try {
      var pr = APP && APP.getProject()
      return (pr && pr.commercial && pr.commercial.enVariant) === 'GB' ? 'GB' : 'US'
    } catch (e) {
      return 'US'
    }
  }
  function enConv(t, v) {
    if (!t || !/[A-Za-z]/.test(t)) return t
    var L = v === 'GB' ? EN_US2GB : EN_GB2US
    for (var i = 0; i < L.length; i++) t = t.replace(L[i][0], L[i][1])
    return t
  }
  /* ---- O2 Kesit çıktısı (cross section): projedeki her serinin profil kesiti büyük + seri bilgileri + hangi pozlarda kullanıldığı.
     Fiyat yok; teklifle birlikte ya da ayrı müşteriye verilebilir. */
  /* ---- R3 Poz detay kesiti (kullanıcı 07.12: "kesitlerin görseli zaten var bana pozun detay kesiti lazım bassandaki gibi"):
     her poz ayrı A4 sayfa: iç görünüş + üzerinde A-A / B-B kesit çizgileri, A-A dikey ve B-B yatay kesit (detay ölçeğinde,
     aradaki düz cam kırık çizgiyle kısaltılır), ölçü zinciri, açıklama + aksesuar listesi. Ölçüler pozun kendi geometrisinden
     (kasa / kanat / orta kayıt yüzeyleri serinin değerleri, cam kalınlığı katalogdan); profil iç odacıkları temsilidir.
     Fiyat / proje / kayıt hiçbir şekilde değişmez. */
  // [başlık, dikey kesit, yatay kesit, kasa, kanat, orta kayıt, cam, çıta, conta, çelik takviye, eşik, panjur kutusu, DIŞ, İÇ, sistem, profil derinliği, görünüş (iç), detay ölçeği, not, yüzey genişlikleri, HOK]
  var PD_L = {
    TR: ['Poz detay kesiti', 'Dikey kesit', 'Yatay kesit', 'Kasa', 'Kanat', 'Orta kayıt', 'Cam', 'Çıta', 'Conta', 'Çelik takviye', 'Eşik', 'Panjur kutusu', 'DIŞ', 'İÇ', 'Sistem', 'Profil derinliği', 'Görünüş (iç)', 'Detay ölçeği', 'Şematik kesit: ölçüler bu pozdan alınmıştır, profil iç odacıkları temsilidir.', 'Profil yüzeyleri', 'Hareketli orta kayıt'],
    EN: ['Section details', 'Vertical section', 'Horizontal section', 'Frame', 'Sash', 'Mullion / transom', 'Glazing', 'Glazing bead', 'Gasket', 'Steel reinforcement', 'Threshold', 'Roller shutter box', 'OUTSIDE', 'INSIDE', 'System', 'Profile depth', 'Elevation (inside)', 'Detail scale', 'Schematic section: dimensions are taken from this item; internal profile chambers are representative.', 'Profile face widths', 'Floating mullion'],
    DE: ['Schnittdetails', 'Vertikalschnitt', 'Horizontalschnitt', 'Blendrahmen', 'Flügel', 'Pfosten / Kämpfer', 'Verglasung', 'Glasleiste', 'Dichtung', 'Stahlarmierung', 'Schwelle', 'Rollladenkasten', 'AUSSEN', 'INNEN', 'System', 'Bautiefe', 'Ansicht (innen)', 'Detailmaßstab', 'Schematischer Schnitt: Maße aus dieser Position, Profilkammern schematisch.', 'Ansichtsbreiten', 'Stulp'],
    FR: ['Détails de coupe', 'Coupe verticale', 'Coupe horizontale', 'Dormant', 'Ouvrant', 'Meneau / traverse', 'Vitrage', 'Parclose', 'Joint', 'Renfort acier', 'Seuil', 'Coffre de volet roulant', 'EXTÉRIEUR', 'INTÉRIEUR', 'Système', 'Profondeur', 'Élévation (intérieur)', 'Échelle des détails', 'Coupe schématique : cotes issues de cette position, chambres des profilés représentatives.', 'Largeurs vues', 'Battement'],
    NL: ['Doorsnededetails', 'Verticale doorsnede', 'Horizontale doorsnede', 'Kozijn', 'Vleugel', 'Middenstijl / tussendorpel', 'Beglazing', 'Glaslat', 'Dichting', 'Staalversterking', 'Dorpel', 'Rolluikkast', 'BUITEN', 'BINNEN', 'Systeem', 'Bouwdiepte', 'Aanzicht (binnen)', 'Detailschaal', 'Schematische doorsnede: maten uit deze positie, profielkamers indicatief.', 'Zichtbreedtes', 'Losse middenstijl'],
    IT: ['Dettagli di sezione', 'Sezione verticale', 'Sezione orizzontale', 'Telaio', 'Anta', 'Montante / traverso', 'Vetro', 'Fermavetro', 'Guarnizione', 'Rinforzo in acciaio', 'Soglia', 'Cassonetto', 'ESTERNO', 'INTERNO', 'Sistema', 'Profondità', 'Prospetto (interno)', 'Scala dettagli', 'Sezione schematica: misure da questa posizione, camere dei profili indicative.', 'Larghezze in vista', 'Montante mobile'],
    RU: ['Узлы и сечения', 'Вертикальное сечение', 'Горизонтальное сечение', 'Рама', 'Створка', 'Импост', 'Стеклопакет', 'Штапик', 'Уплотнитель', 'Стальное армирование', 'Порог', 'Короб рольставни', 'СНАРУЖИ', 'ВНУТРИ', 'Система', 'Монтажная глубина', 'Вид изнутри', 'Масштаб узлов', 'Схематичное сечение: размеры взяты из этой позиции, камеры профиля условны.', 'Ширины профилей', 'Штульп'],
    AR: ['تفاصيل المقاطع', 'مقطع رأسي', 'مقطع أفقي', 'الإطار', 'الضلفة', 'القائم الأوسط', 'الزجاج', 'خرزة الزجاج', 'الجوان', 'تقوية فولاذية', 'العتبة', 'صندوق الشتر', 'خارج', 'داخل', 'النظام', 'عمق المقطع', 'الواجهة (من الداخل)', 'مقياس التفاصيل', 'مقطع تخطيطي: الأبعاد مأخوذة من هذا البند، وحجرات المقطع تمثيلية.', 'عروض المقاطع', 'قائم متحرك'],
    ES: ['Detalles de sección', 'Sección vertical', 'Sección horizontal', 'Marco', 'Hoja', 'Montante / travesaño', 'Acristalamiento', 'Junquillo', 'Junta', 'Refuerzo de acero', 'Umbral', 'Cajón de persiana', 'EXTERIOR', 'INTERIOR', 'Sistema', 'Profundidad', 'Alzado (interior)', 'Escala de detalle', 'Sección esquemática: medidas tomadas de esta posición; cámaras del perfil representativas.', 'Anchos vistos', 'Montante móvil'],
    PT: ['Detalhes de corte', 'Corte vertical', 'Corte horizontal', 'Aro', 'Folha', 'Montante / travessa', 'Envidraçado', 'Bite', 'Vedante', 'Reforço de aço', 'Soleira', 'Caixa de estore', 'EXTERIOR', 'INTERIOR', 'Sistema', 'Profundidade', 'Alçado (interior)', 'Escala de pormenor', 'Corte esquemático: medidas desta posição; câmaras do perfil representativas.', 'Larguras vistas', 'Montante móvel'],
  }
  function pdAlu(s) {
    return /(^|[^a-z])(alu|alü|al\.)/i.test(String((s && (s.key + ' ' + s.name + ' ' + (s.material || ''))) || ''))
  }
  // cam katmanları (mm): "4+16+4+16+4", "44+12+4" (44 = 4+4 lamine) → [cam, boşluk, cam, …]; toplam katalog kalınlığına uydurulur
  function pdLayers(g) {
    var t = +(g && g.thicknessMm) || 24
    var m = String((g && g.name) || '').match(/\d+(?:[.,]\d+)?(?:\s*\+\s*\d+(?:[.,]\d+)?)+/)
    var L = m
      ? m[0].split('+').map(function (x) {
          x = x.trim()
          return /^(\d)\1$/.test(x) ? 2 * +x[0] : +x.replace(',', '.')
        })
      : [4, Math.max(6, t - 8), 4]
    var sum = L.reduce(function (a, b) { return a + b }, 0)
    if (sum > 0 && Math.abs(sum - t) > 3) L = L.map(function (x) { return (x * t) / sum })
    return L
  }
  // ---- v2 (kullanıcı 08.12: "crossection muhabbetini yapamamışsın, iyice araştır öğren ona göre çıkar") — Logikal / BASSAN
  // düzeni: görünüş + AYNI ölçekte, görünüşle hizalı tam boy A-A (sağda) ve B-B (altta) kesit. Profiller gerçek mm ile çok
  // odacıklı kesit olarak çizilir (duvar, odacık, çelik takviye / ısı yalıtım bariyeri, conta, çıta, cam katmanları + ara
  // çıta, eşik, panjur kutusu), yanında serinin profil kodları, ölçü zincirleri (kasa · kanat · cam · toplam) ve derinlik.
  // Vektör (SVG): PDF'te yakınlaştırınca profil ayrıntısı görünür. Ölçüler pozun geometrisinden ve serinin
  // düşüm değerlerinden; profil iç odacıkları temsilidir. Fiyat / proje / kayıt hiçbir şekilde değişmez.
  var PD_K = [5, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50, 60, 75, 100]
  var PD_COL = { wall: '#2b3238', alu: '#5d6873', cham: '#ffffff', steel: '#9aa4ad', gask: '#000000', glass: '#a9d6f0', spacer: '#7b8794', seal: '#111111', panel: '#c9d1d9', box: '#2b3238', eps: '#f3f4f6' }
  // cam derinliği: profil derinliği içinde dışa yakın (dış dudak ≥ 8 mm, iç çıta ≥ 8 mm)
  function pdGpos(d0, d1, gt) {
    var sp = d1 - d0,
      off = Math.min(Math.max(sp * 0.17, 8), sp - gt - 8)
    if (off < 3) off = Math.max(1, (sp - gt) / 2)
    return [d0 + off, d0 + off + gt]
  }
  // kesit modeli: ax 'v' = A-A (x = c'de dikey kesit, boyunca y), 'h' = B-B (y = c'de yatay kesit, boyunca x)
  // a = kesit boyunca (pozun mm koordinatı), v = derinlik (0 = kasanın dış yüzü, th = iç yüzü)
  function pdModel(pos, geo, cat, ax, c) {
    var s = (cat.series && cat.series[pos.series]) || {}
    var Fc = s.faces || {},
      PR = s.profiles || {}
    var Ff = +Fc.frame || 60,
      Fm = +Fc.mullion || 80
    var th = +s.thickness || 70,
      sth = +s.sashThickness || th
    var slide = /slide/.test(String(s.kind || geo.kind || ''))
    var alu = pdAlu(s)
    var R0 = ax === 'v' ? 'y' : 'x',
      R1 = ax === 'v' ? 'h' : 'w',
      P0 = ax === 'v' ? 'x' : 'y',
      P1 = ax === 'v' ? 'w' : 'h'
    var ES = ax === 'v' ? 't' : 'l',
      EE = ax === 'v' ? 'b' : 'r'
    function on(r) {
      return r && r[P0] <= c && r[P0] + r[P1] >= c
    }
    var lv = (geo.leaves || []).filter(function (l) { return on(l.rect) }).sort(function (a, b) { return a.rect[R0] - b.rect[R0] })
    if (!lv.length) return null
    var A0 = lv[0].rect[R0],
      A1 = lv[lv.length - 1].rect[R0] + lv[lv.length - 1].rect[R1]
    var S = [],
      BODY = [],
      GL = [],
      LB = [],
      TK = []
    var GK = 3,
      BITE = 12
    function R(k, a0, a1, v0, v1) {
      var t
      if (a1 < a0) { t = a0; a0 = a1; a1 = t }
      if (v1 < v0) { t = v0; v0 = v1; v1 = t }
      if (a1 - a0 > 0.05 && v1 - v0 > 0.05) S.push({ k: k, r: [a0, a1, v0, v1] })
    }
    function RU(k, e, d, u0, u1, v0, v1) {
      R(k, e + d * u0, e + d * u1, v0, v1)
    }
    function body(e, d, u0, u1, v0, v1, t) {
      var a0 = e + d * u0,
        a1 = e + d * u1
      if (a1 < a0) { var x = a0; a0 = a1; a1 = x }
      if (a1 - a0 > 6 && v1 - v0 > 6) BODY.push({ a0: a0, a1: a1, v0: v0, v1: v1, t: t })
    }
    // kanat derinliği: açılırda kanat kasadan içe 8 mm taşar (dış yüzü kasanın dış dudağına conta ile oturur);
    // sürmede kanatlar ayrı raylarda (dış / iç)
    var sv0 = Math.max(6.5, th + 8 - sth),
      sv1 = sv0 + sth,
      vL = sv0 - 3.5
    var sw = slide ? Math.min(sth, th * 0.44) : sth
    var sh = (geo.sashes || [])
      .filter(function (x) { return on(x.rect) })
      .sort(function (a, b) { return a.rect[R0] - b.rect[R0] })
    sh.forEach(function (x, k) {
      if (!slide) x._d = [sv0, sv1]
      else {
        var inner = sh.length < 2 ? true : k % 2 === 0
        x._d = inner ? [th - 4 - sw, th - 4] : [4, 4 + sw]
      }
    })
    var fixD = slide ? [4, 4 + sw] : [0, th]
    // camlar (kesitteki)
    var G = (geo.panes || [])
      .filter(function (p) { return on(p.rect) })
      .map(function (p) {
        var a0 = p.rect[R0],
          a1 = a0 + p.rect[R1],
          m = (a0 + a1) / 2
        var hs = null
        if (p.inSash)
          sh.forEach(function (x) {
            if (!hs && x.rect[R0] <= m && x.rect[R0] + x.rect[R1] >= m) hs = x
          })
        var d = hs ? hs._d : fixD
        var gg = (cat.glasses && cat.glasses[p.glassKey || pos.glass]) || {}
        var gt = p.panelKind ? 24 : +gg.thicknessMm || 24
        var gp = pdGpos(d[0], d[1], gt)
        var o = { a0: a0, a1: a1, g0: gp[0], g1: gp[1], panel: !!p.panelKind, lay: p.panelKind ? [gt] : pdLayers(gg), sash: hs, g: gg }
        GL.push(o)
        return o
      })
    // bir kenarın (kasa / orta kayıt yüzü, yön d) leaf içindeki ilk komşusu: kanat kenarı ya da sabit cam kenarı
    function near(b, d) {
      var best = null
      sh.forEach(function (x) {
        var e = d > 0 ? x.rect[R0] : x.rect[R0] + x.rect[R1]
        var dist = (e - b) * d
        if (dist >= -1 && dist < 140 && (!best || dist < best.dist)) best = { t: 'sash', e: e, dist: dist, x: x }
      })
      G.forEach(function (g) {
        if (g.sash) return
        var e = d > 0 ? g.a0 : g.a1
        var dist = (e - b) * d
        if (dist >= -1 && dist < 140 && (!best || dist < best.dist - 0.5)) best = { t: 'glass', e: e, dist: dist, g: g }
      })
      return best
    }
    // kasa / orta kayıt yüzü: b = profilin dış kenarı (kasa) ya da ekseni (orta kayıt), d = içe doğru
    function side(b, d, isFrame, code) {
      var n = near(b, d)
      var face = isFrame ? Ff : Fm / 2
      if (n && n.t === 'sash') {
        var fs = n.dist
        if (!slide) {
          var uB = fs + 8,
            lipE = Math.max(face, fs + 24)
          RU('wall', b, d, 0, uB, vL, th)
          RU('wall', b, d, 0, lipE, 0, vL)
          RU('gask', b, d, fs + 15, fs + 20, vL, vL + GK)
          body(b, d, isFrame ? 0 : 0, uB, 0, th)
        } else {
          var uC = Math.max(fs - 10, 14),
            fe = fs + 18
          RU('wall', b, d, 0, uC, 0, th)
          RU('wall', b, d, 0, fe, 0, 2.6)
          RU('wall', b, d, 0, fe, th - 2.6, th)
          if (sh.length > 1) RU('wall', b, d, 0, fe, th / 2 - 1.4, th / 2 + 1.4)
          ;[
            [4, 4 + sw],
            [th - 4 - sw, th - 4],
          ].forEach(function (tr) {
            RU('gask', b, d, fe - 4, fe, tr[0] - 1.6, tr[0])
            RU('gask', b, d, fe - 4, fe, tr[1], tr[1] + 1.6)
            if (ax === 'v' && d < 0) RU('wall', b, d, uC, uC + 6, (tr[0] + tr[1]) / 2 - 1.6, (tr[0] + tr[1]) / 2 + 1.6)
          })
          body(b, d, 0, uC, 0, th)
        }
        return
      }
      if (n && n.t === 'glass') {
        var g = n.g,
          gE = n.dist,
          _c = d > 0 ? (g.c0 = 1) : (g.c1 = 1),
          uB2 = Math.max(gE - 2, 10),
          sl = gE + BITE
        RU('wall', b, d, 0, uB2, 0, th)
        RU('wall', b, d, uB2 - 1, sl, 0, g.g0 - GK)
        RU('wall', b, d, gE - 0.5, sl, g.g1 + GK, th)
        RU('gask', b, d, sl - 5, sl - 0.6, g.g0 - GK, g.g0)
        RU('gask', b, d, sl - 5, sl - 0.6, g.g1, g.g1 + GK)
        body(b, d, 0, uB2, 0, th)
        if (th - g.g1 - GK > 7) body(b, d, gE - 0.5, sl, g.g1 + GK, th, 'bead')
        return
      }
      RU('wall', b, d, 0, face, 0, th)
      body(b, d, 0, face, 0, th)
    }
    function lab(a, text, where) {
      if (text) LB.push({ a: a, t: String(text), w: where })
    }
    var code = function (k) {
      return (PR[k] && PR[k].code) || ''
    }
    // dış kasa / eşik
    var e0 = (lv[0].edges || {})[ES],
      e1 = (lv[lv.length - 1].edges || {})[EE]
    if (e0 === 'frame' || !e0) {
      side(A0, 1, true)
      lab(A0 + Ff / 2, code('frame'), 'o')
    }
    if (e1 === 'threshold') {
      // alüminyum eşik (20 mm, ısı bariyerli) + dış su yalağı
      R('alu', A1 - 20, A1, 0, th)
      R('alu', A1 - 26, A1 - 20, 0, 4)
      BODY.push({ a0: A1 - 20, a1: A1, v0: 0, v1: th, t: 'thr' })
      var tc = String((s.technicalMeta && s.technicalMeta.thresholdCode) || '').split(/[ (/]/)[0]
      lab(A1 - 10, tc, 'o')
      // eşik altı kasa yükseltme profili
      var tx = +geo.thresholdExtH || 0
      if (tx > 0 && ax === 'v') {
        R('wall', A1, A1 + tx, 0, th)
        BODY.push({ a0: A1, a1: A1 + tx, v0: 0, v1: th })
        var EXT = A1 + tx
      }
    } else if (e1 === 'frame' || !e1) {
      side(A1, -1, true)
      lab(A1 - Ff / 2, code('frame'), 'o')
    }
    // bölmeler arası orta kayıt (iki yüzü)
    for (var i = 1; i < lv.length; i++) {
      var b = lv[i].rect[R0]
      var et = (lv[i].edges || {})[ES]
      if (et === 'mullion' || et === 'transom' || !et) {
        side(b, -1, false)
        side(b, 1, false)
        lab(b, code('mullion'), 'o')
        TK.push({ a: b, l: 1 })
      }
    }
    // kanat kenarı (dış kenardan cama), açılırda kasanın iç yüzüne binen dudak
    function sashEdge(e, d, g, d0, d1, cd, fixed) {
      var gE = g ? (d > 0 ? g.a0 - e : e - g.a1) : (+((s.faces || {}).sash) || 62) - BITE
      var sl = gE + BITE
      var lip = slide || fixed ? 0 : 12
      if (!slide && !fixed && d1 > th + 1.5) {
        RU('wall', e, d, 0, lip + 2, th + 1, d1)
        RU('gask', e, d, 2, 7, th - 1.8, th + 1)
      }
      RU('wall', e, d, lip, Math.max(gE - 2, lip + 6), d0, d1)
      if (g) {
        RU('wall', e, d, gE - 3, sl, d0, g.g0 - GK)
        RU('wall', e, d, gE - 0.5, sl, g.g1 + GK, d1)
        RU('gask', e, d, sl - 5, sl - 0.6, g.g0 - GK, g.g0)
        RU('gask', e, d, sl - 5, sl - 0.6, g.g1, g.g1 + GK)
        if (d1 - g.g1 - GK > 7) body(e, d, gE - 0.5, sl, g.g1 + GK, d1, 'bead')
      }
      body(e, d, lip, Math.max(gE - 2, lip + 6), d0, d1)
      lab(e + (d * (lip + Math.max(gE - 2, lip + 6))) / 2, cd, 'i')
      TK.push({ a: e, l: 0 })
    }
    sh.forEach(function (x) {
      var a0 = x.rect[R0],
        a1 = a0 + x.rect[R1]
      var gIn = G.filter(function (g) { return g.sash === x })
      var cd = code(x.door ? (x.openDirection === 'out' && PR.doorSashOut ? 'doorSashOut' : 'doorSash') : 'winSash') || code('winSash')
      sashEdge(a0, 1, gIn[0], x._d[0], x._d[1], cd)
      sashEdge(a1, -1, gIn[gIn.length - 1], x._d[0], x._d[1], cd)
    })
    // kasa / orta kayda oturmayan sabit cam kenarı (sürmede sabit bölme): sabit kanat profili
    var stg = +((s.deductions || {}).sashToGlass) || 61
    G.forEach(function (g) {
      if (g.sash) return
      if (!g.c0) sashEdge(g.a0 - stg, 1, g, fixD[0], slide ? fixD[1] : th, code('winSash'), true)
      if (!g.c1) sashEdge(g.a1 + stg, -1, g, fixD[0], slide ? fixD[1] : th, code('winSash'), true)
    })
    // hareketli orta kayıt (HOK) — yalnız yatay kesitte
    if (ax === 'h')
      (geo.hoks || []).forEach(function (hk) {
        if (hk.y1 <= c && hk.y2 >= c && hk.x > A0 && hk.x < A1) {
          var d = sh.length ? sh[0]._d : [sv0, sv1]
          R('wall', hk.x - 18, hk.x + 18, d[0] - 4, d[0] + (d[1] - d[0]) * 0.62)
          R('gask', hk.x - 2.5, hk.x + 2.5, d[0] + (d[1] - d[0]) * 0.62, d[0] + (d[1] - d[0]) * 0.62 + GK)
          BODY.push({ a0: hk.x - 18, a1: hk.x + 18, v0: d[0] - 4, v1: d[0] + (d[1] - d[0]) * 0.62 })
          lab(hk.x, code('hok'), 'i')
        }
      })
    // panjur kutusu (dikey kesit, üstte) / dikmeler (yatay kesit, iki yanda dışta)
    var shOn = pos.shutter && pos.shutter.enabled && +geo.shutterH > 0
    var BOX = null
    if (shOn && ax === 'v') {
      var D = Math.max(+geo.shutterDepth || 0, th + 60)
      BOX = { a0: A0 - geo.shutterH, a1: A0, v0: th - D, v1: th }
    }
    var GD = []
    if (shOn && ax === 'h') {
      var gw = +geo.shutterGuideWidth || 45,
        gd = +geo.shutterGuideDepth || 22
      GD.push([A0, A0 + gw, -gd, 0], [A1 - gw, A1, -gd, 0])
      GD.forEach(function (q) {
        R('alu', q[0], q[1], q[2], q[3])
        BODY.push({ a0: q[0], a1: q[1], v0: q[2], v1: q[3], t: 'guide' })
      })
    }
    // denizlik (dikey kesit, kasanın altında dışa taşar)
    var SILL = null
    if (ax === 'v' && +geo.fensterbankH > 0 && e1 !== 'threshold') {
      var fb = +geo.fensterbankH
      SILL = { a0: A1, a1: A1 + fb, v0: -Math.max(35, th * 0.45), v1: th * 0.3 }
      R('wall', SILL.a0, SILL.a1, SILL.v0, SILL.v1)
      BODY.push({ a0: SILL.a0, a1: SILL.a1, v0: SILL.v0, v1: SILL.v1, t: 'sill' })
    }
    // ölçü noktaları: kasa dışı, kanat dışı, cam kenarı
    TK.push({ a: A0, l: 0 }, { a: A1, l: 0 }, { a: A0, l: 1 }, { a: A1, l: 1 })
    G.forEach(function (g) {
      TK.push({ a: g.a0, l: 0 }, { a: g.a1, l: 0 })
    })
    // aynı derinlikteki bitişik gövdeler tek profil (orta kayıtın iki yüzü)
    BODY.sort(function (x, y) { return x.a0 - y.a0 })
    for (var bi = BODY.length - 1; bi > 0; bi--) {
      var x1 = BODY[bi - 1],
        x2 = BODY[bi]
      if (!x1.t && !x2.t && x1.v0 === x2.v0 && x1.v1 === x2.v1 && x2.a0 <= x1.a1 + 0.5) {
        x1.a1 = Math.max(x1.a1, x2.a1)
        BODY.splice(bi, 1)
      }
    }
    var vs = S.map(function (x) { return x.r[2] }).concat([0, BOX ? BOX.v0 : 0]),
      ve = S.map(function (x) { return x.r[3] }).concat([th, BOX ? BOX.v1 : th])
    return {
      S: S, BODY: BODY, G: G, LB: LB, TK: TK, BOX: BOX, SILL: SILL, A0: A0, A1: A1, th: th, d1: slide ? th : sv1, s: s, alu: alu,
      chambers: Math.max(3, Math.min(8, +s.chambers || 5)),
      vMin: Math.min.apply(null, vs), vMax: Math.max.apply(null, ve),
      aMin: BOX ? BOX.a0 : A0, aMax: SILL ? SILL.a1 : EXT || A1, EXT: EXT,
    }
  }
  // kesit çizimi: pozun mm koordinatında (ölçek dışarıdan). ax 'v': x = derinlik (DIŞ solda), y = boyunca; 'h': x = boyunca, y = derinlik (DIŞ üstte)
  function pdDraw(M, ax, k, us, L, id) {
    var o = []
    function N(v) {
      return Math.round(v * 100) / 100
    }
    function P(a, v) {
      return ax === 'v' ? [v, a] : [a, v]
    }
    function rect(r, attr) {
      var p = P(r[0], r[2]),
        q = P(r[1], r[3])
      return '<rect x="' + N(Math.min(p[0], q[0])) + '" y="' + N(Math.min(p[1], q[1])) + '" width="' + N(Math.abs(q[0] - p[0])) + '" height="' + N(Math.abs(q[1] - p[1])) + '" ' + attr + '/>'
    }
    function line(a0, v0, a1, v1, attr) {
      var p = P(a0, v0),
        q = P(a1, v1)
      return '<line x1="' + N(p[0]) + '" y1="' + N(p[1]) + '" x2="' + N(q[0]) + '" y2="' + N(q[1]) + '" ' + attr + '/>'
    }
    function text(a, v, t, fs, anchor, rot, attr) {
      var p = P(a, v)
      return '<text x="' + N(p[0]) + '" y="' + N(p[1]) + '" font-size="' + N(fs * k) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + (rot ? ' transform="rotate(-90 ' + N(p[0]) + ' ' + N(p[1]) + ')"' : '') + (attr ? ' ' + attr : '') + '>' + esc(t) + '</text>'
    }
    function dim(mm) {
      return us ? qdIn(mm) : String(Math.round(mm * 10) / 10).replace('.', ',')
    }
    var hw = 'stroke="#111" stroke-width="' + N(0.1 * k) + '"'
    o.push(
      '<defs><pattern id="' + id + 'h" width="' + N(1.6 * k * 0.25) + '" height="' + N(1.6 * k * 0.25) + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="' + N(1.6 * k * 0.25) + '" stroke="#4b5563" stroke-width="' + N(0.05 * k) + '"/></pattern>' +
        '<pattern id="' + id + 'e" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="0.45" fill="#9ca3af"/></pattern></defs>',
    )
    // panjur kutusu: kabuk + EPS + sarılmış perde (kesikli) + perdenin dikmeye inişi
    if (M.BOX) {
      var B = M.BOX
      o.push(rect([B.a0, B.a1, B.v0, B.v1], 'fill="' + PD_COL.box + '"'))
      o.push(rect([B.a0 + 2.5, B.a1 - 2.5, B.v0 + 2.5, B.v1 - 2.5], 'fill="#fff"'))
      o.push(rect([B.a0 + 2.5, B.a1 - 2.5, B.v1 - 22, B.v1 - 2.5], 'fill="url(#' + id + 'e)" stroke="#9ca3af" stroke-width="' + N(0.06 * k) + '"'))
      var rr = Math.min(B.a1 - B.a0, B.v1 - B.v0 - 22) * 0.36
      var ca = (B.a0 + B.a1) / 2 - 4,
        cv = B.v0 + (B.v1 - 22 - B.v0) / 2
      var cc = P(ca, cv)
      o.push('<circle cx="' + N(cc[0]) + '" cy="' + N(cc[1]) + '" r="' + N(rr) + '" fill="none" stroke="#475569" stroke-width="' + N(0.12 * k) + '" stroke-dasharray="' + N(0.8 * k) + ' ' + N(0.5 * k) + '"/>')
      o.push('<circle cx="' + N(cc[0]) + '" cy="' + N(cc[1]) + '" r="' + N(rr * 0.25) + '" fill="#cbd5e1" stroke="#475569" stroke-width="' + N(0.08 * k) + '"/>')
      o.push(line(ca, cv - rr, B.a1, cv - rr, 'stroke="#475569" stroke-width="' + N(0.12 * k) + '"'))
    }
    // camlar: katman katman; ara boşlukta kenar contası (siyah) + ara çıta (gri)
    M.G.forEach(function (gl) {
      if (gl.panel) {
        o.push(rect([gl.a0, gl.a1, gl.g0, gl.g1], 'fill="' + PD_COL.panel + '" stroke="#475569" stroke-width="' + N(0.06 * k) + '"'))
        o.push(rect([gl.a0, gl.a1, gl.g0, gl.g1], 'fill="url(#' + id + 'h)"'))
        return
      }
      var v = gl.g0
      gl.lay.forEach(function (t, li) {
        if (li % 2 === 0) o.push(rect([gl.a0, gl.a1, v, v + t], 'fill="' + PD_COL.glass + '" stroke="#1f5e86" stroke-width="' + N(0.05 * k) + '"'))
        else {
          o.push(rect([gl.a0, gl.a0 + 4, v, v + t], 'fill="' + PD_COL.seal + '"'))
          o.push(rect([gl.a0 + 4, gl.a0 + 12, v, v + t], 'fill="' + PD_COL.spacer + '"'))
          o.push(rect([gl.a1 - 4, gl.a1, v, v + t], 'fill="' + PD_COL.seal + '"'))
          o.push(rect([gl.a1 - 12, gl.a1 - 4, v, v + t], 'fill="' + PD_COL.spacer + '"'))
        }
        v += t
      })
    })
    // profil duvarları (birleşik siluet)
    M.S.forEach(function (x) {
      if (x.k === 'wall') o.push(rect(x.r, 'fill="' + (M.alu ? PD_COL.alu : PD_COL.wall) + '"'))
      else if (x.k === 'alu') o.push(rect(x.r, 'fill="' + PD_COL.alu + '"'))
    })
    // odacıklar (beyaz), çelik takviye (PVC) / ısı bariyeri (alüminyum, eşik)
    M.BODY.forEach(function (b) {
      var t = b.t
      var al = M.alu || t === 'thr' || t === 'guide'
      var w = al ? 1.6 : 2.6,
        web = al ? 1.4 : 1.5
      var a0 = b.a0 + w,
        a1 = b.a1 - w,
        v0 = b.v0 + w,
        v1 = b.v1 - w
      if (a1 - a0 < 2 || v1 - v0 < 2) return
      if (t === 'bead' || t === 'guide' || t === 'sill') {
        o.push(rect([a0, a1, v0, v1], 'fill="' + PD_COL.cham + '"'))
        return
      }
      if (al) {
        // iki alüminyum kabuk + ortada poliamid ısı bariyeri (taralı)
        var m0 = b.v0 + (b.v1 - b.v0) * 0.4,
          m1 = b.v0 + (b.v1 - b.v0) * 0.6
        if (m0 - web > v0 + 1) o.push(rect([a0, a1, v0, m0 - web / 2], 'fill="' + PD_COL.cham + '"'))
        if (v1 > m1 + web + 1) o.push(rect([a0, a1, m1 + web / 2, v1], 'fill="' + PD_COL.cham + '"'))
        o.push(rect([a0 + (a1 - a0) * 0.18, a1 - (a1 - a0) * 0.18, m0 - web / 2, m1 + web / 2], 'fill="#fff" stroke="#111" stroke-width="' + N(0.05 * k) + '"'))
        o.push(rect([a0 + (a1 - a0) * 0.18, a1 - (a1 - a0) * 0.18, m0 - web / 2, m1 + web / 2], 'fill="url(#' + id + 'h)"'))
        return
      }
      var n = Math.max(2, Math.min(M.chambers, Math.round((v1 - v0) / 11)))
      var step = (v1 - v0 + web) / n
      var big = -1,
        bigW = 0
      for (var j = 0; j < n; j++) {
        var c0 = v0 + j * step,
          c1 = c0 + step - web
        if (c1 - c0 > bigW && j > 0 && j < n - 1) {
          bigW = c1 - c0
          big = j
        }
      }
      if (big < 0) big = Math.floor(n / 2)
      // ana odacık iki komşusuyla birleşir (çelik takviye yuvası)
      var cells = []
      for (var j2 = 0; j2 < n; j2++) cells.push([v0 + j2 * step, v0 + j2 * step + step - web])
      if (n >= 4 && a1 - a0 > 18) {
        var m = cells.splice(big, 2)
        cells.splice(big, 0, [m[0][0], m[m.length - 1][1]])
      }
      cells.forEach(function (cl, ci) {
        o.push(rect([a0, a1, cl[0], cl[1]], 'fill="' + PD_COL.cham + '"'))
        if (ci === big && n >= 4 && a1 - a0 > 18) {
          // çelik takviye: U / kutu profil (1,5 mm), taralı
          var sa0 = a0 + 1.2,
            sa1 = a1 - 1.2,
            s0 = cl[0] + 1.2,
            s1 = cl[1] - 1.2
          o.push(rect([sa0, sa1, s0, s1], 'fill="' + PD_COL.steel + '" stroke="#111" stroke-width="' + N(0.04 * k) + '"'))
          o.push(rect([sa0 + 1.5, sa1 - 1.5, s0 + 1.5, s1], 'fill="#fff"'))
        }
      })
    })
    // contalar
    M.S.forEach(function (x) {
      if (x.k === 'gask') o.push(rect(x.r, 'fill="' + PD_COL.gask + '" rx="' + N(0.6) + '"'))
    })
    // ---- açıklamalar (kâğıt ölçüsüyle sabit yazı boyu)
    var fsz = 1.5
    var vMin = M.vMin,
      vMax = M.vMax
    // profil kodları: kasa / orta kayıt / eşik dış tarafta, kanat / HOK iç tarafta
    var placed = []
    M.LB.forEach(function (l) {
      var hw2 = l.t.length * 1.25 * 0.32 * k
      var lane = 0,
        skip = false
      placed.forEach(function (q) {
        if (q.w !== l.w || Math.abs(q.a - l.a) > q.h + hw2 + 0.8 * k) return
        if (q.t === l.t) skip = true
        else if (q.lane === lane) lane++
      })
      if (skip) return
      placed.push({ a: l.a, h: hw2, w: l.w, t: l.t, lane: lane })
      var off = lane * 1.7 * k
      if (ax === 'v') {
        if (l.w === 'o') o.push(text(l.a, vMin - 0.8 * k - off, l.t, 1.25, 'middle', true, 'font-weight="700"'))
        else o.push(text(l.a, vMax + 1.9 * k + off, l.t, 1.25, 'middle', true, 'font-weight="700"'))
      } else {
        if (l.w === 'o') o.push(text(l.a, vMin - 0.9 * k - off, l.t, 1.25, 'middle', false, 'font-weight="700"'))
        else o.push(text(l.a, vMax + 2.2 * k + off, l.t, 1.25, 'middle', false, 'font-weight="700"'))
      }
    })
    var inLane = 0
    placed.forEach(function (q) {
      if (q.w === 'i' && q.lane > inLane) inLane = q.lane
    })
    // cam bileşimi (en uzun camın ortasında, dış tarafta): "4 / 16 / 4 mm"
    var lg = null
    M.G.forEach(function (g) {
      if (!g.panel && (!lg || g.a1 - g.a0 > lg.a1 - lg.a0)) lg = g
    })
    if (lg && (lg.a1 - lg.a0) / k > 18) {
      var lt = lg.lay
        .map(function (x) { return us ? qdIn(x) : String(Math.round(x * 10) / 10).replace('.', ',') })
        .join(' / ') + (us ? '' : ' mm')
      var am = (lg.a0 + lg.a1) / 2
      o.push(line(am, lg.g0, am, vMin - 0.4 * k, 'stroke="#475569" stroke-width="' + N(0.07 * k) + '"'))
      o.push(text(am + (ax === 'v' ? 0 : 0), vMin - 0.8 * k, lt, 1.3, ax === 'v' ? 'middle' : 'middle', ax === 'v', ''))
    }
    // ölçü zincirleri: 0 = ayrıntı (kasa / kanat / cam kenarı), 1 = bölmeler (orta kayıt ekseni), 2 = toplam
    function chain(ticks, lane) {
      ticks = ticks
        .slice()
        .sort(function (a, b) { return a - b })
        .filter(function (a, i, arr) { return i === 0 || a - arr[i - 1] > 0.4 })
      if (ticks.length < 2) return
      var off = vMax + (4.4 + 4.4 * lane + 1.7 * inLane) * k
      var tl = 0.9 * k
      o.push(line(ticks[0], off, ticks[ticks.length - 1], off, 'stroke="#111" stroke-width="' + N(0.08 * k) + '"'))
      ticks.forEach(function (a) {
        o.push(line(a, off - tl, a, off + tl, 'stroke="#111" stroke-width="' + N(0.08 * k) + '"'))
        var p = P(a, off)
        // eğik ölçü çizgisi işareti
        o.push('<line x1="' + N(p[0] - 0.45 * k) + '" y1="' + N(p[1] + 0.45 * k) + '" x2="' + N(p[0] + 0.45 * k) + '" y2="' + N(p[1] - 0.45 * k) + '" stroke="#111" stroke-width="' + N(0.14 * k) + '"/>')
      })
      var flip = 0
      for (var i = 1; i < ticks.length; i++) {
        var len = ticks[i] - ticks[i - 1],
          mid = (ticks[i] + ticks[i - 1]) / 2
        var tw = String(dim(len)).length * fsz * 0.55 * k
        var fit = len > tw + 0.6 * k
        var vv = off - 0.5 * k
        if (!fit) {
          flip = 1 - flip
          vv = flip ? off + 1.9 * k : off - 0.5 * k
          mid = ticks[i] + (i === ticks.length - 1 ? tw * 0.6 : 0) - (i === 1 ? tw * 0.6 : 0) + (i > 1 && i < ticks.length - 1 ? -len / 2 : 0)
        }
        o.push(text(mid, vv, dim(len), fsz, 'middle', ax === 'v', ''))
      }
    }
    var T0 = M.TK.filter(function (t) { return t.l === 0 }).map(function (t) { return t.a })
    var T1 = M.TK.filter(function (t) { return t.l === 1 }).map(function (t) { return t.a })
    chain(T0, 0)
    if (T1.length > 2) chain(T1, 1)
    var tot = [M.A0, M.A1]
    if (M.BOX) tot.push(M.BOX.a0)
    if (M.SILL) tot.push(M.SILL.a1)
    if (M.EXT) tot.push(M.EXT)
    chain(tot, T1.length > 2 ? 2 : 1)
    // derinlik: kasa derinliği + kanadın içe taşması
    var dt = [0, M.th]
    if (M.d1 > M.th + 0.5) dt.push(M.d1)
    var dA = ax === 'v' ? M.aMax + 3.2 * k : M.A0 - 3.4 * k
    o.push(line(dA, dt[0], dA, dt[dt.length - 1], 'stroke="#111" stroke-width="' + N(0.08 * k) + '"'))
    dt.forEach(function (v, i) {
      o.push(line(dA - 0.9 * k, v, dA + 0.9 * k, v, 'stroke="#111" stroke-width="' + N(0.08 * k) + '"'))
      if (i) {
        var vm = (v + dt[i - 1]) / 2
        o.push(text(ax === 'v' ? dA + 2.1 * k : dA - 0.6 * k, vm, dim(v - dt[i - 1]), fsz, 'middle', ax === 'h', ''))
      }
    })
    // DIŞ / İÇ
    if (ax === 'v') {
      o.push(text(M.aMin - 2.2 * k, vMin, L[12], 1.6, 'start', false, 'font-weight="700" fill="#0369a1"'))
      o.push(text(M.aMin - 2.2 * k, vMax, L[13], 1.6, 'end', false, 'font-weight="700" fill="#0369a1"'))
    } else {
      o.push(text(M.A1 + 2.2 * k, vMin + 1.2 * k, L[12], 1.6, 'start', false, 'font-weight="700" fill="#0369a1"'))
      o.push(text(M.A1 + 2.2 * k, vMax, L[13], 1.6, 'start', false, 'font-weight="700" fill="#0369a1"'))
    }
    return o.join('')
  }
  async function pdOpen() {
    if (!APP) return toast('Önce bir proje açın')
    var K = window.__ozkKit
    if (!K || !K.Draw) return toast('Cross section bu sürümde açılamadı')
    var pr = APP.getProject(),
      cat = APP.getCatalog(),
      st = APP.getSettings() || {}
    if (!(pr.positions || []).length) return toast('Projede poz yok')
    var c = pr.commercial || {},
      lang = docLang(),
      L = PD_L[lang] || PD_L.EN,
      U = UD_L[lang] || UD_L.EN,
      us = qdUS(),
      T = qdL(lang, us),
      P = i18nPrep(lang)
    function tr(x) {
      x = String(x || '')
      x = P && x ? i18nText(x, P) : x
      return x && qdUS() ? usConv(x, lang) : x
    }
    var t = OZKV.calcTotals(pr.positions, cat, c, st, pr.priceOverrides || {})
    var lines = t.lines || []
    // 1) görünüş: programın kendi çizimi (kâğıt); kesitler bu çizimin kasa koordinatına hizalanır
    var host = document.createElement('div')
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:900px;visibility:hidden'
    document.body.appendChild(host)
    var root = K.root(host),
      J = K.jsx
    try {
      root.render(
        J.jsx('div', {
          children: lines.map(function (l, i) {
            return J.jsx('div', { 'data-pd': i, style: { width: '600px', height: '500px' }, children: J.jsx(K.Draw, { pos: l.pos, geo: l.geo, catalog: cat, unit: st.unitSystem || 'mm', variant: 'paper', convention: st.symbolConvention || 'din', outsideView: false, showGlassSizes: false, showOpenings: true }) }, 'pd' + i)
          }),
        }),
      )
    } catch (e) {
      host.remove()
      return toast('Çizim hazırlanamadı: ' + e.message)
    }
    for (var w = 0; w < 30 && host.querySelectorAll('svg.ozk-paper').length < lines.length; w++) await sleep(100)
    await sleep(150)
    var EL = lines.map(function (l, i) {
      var box = host.querySelector('[data-pd="' + i + '"]'),
        sv = box && box.querySelector('svg.ozk-paper')
      if (!sv) return null
      svgInch(sv)
      var vb = String(sv.getAttribute('viewBox') || '').split(/\s+/).map(Number)
      try {
        var bb = sv.getBBox()
        if (bb && bb.width > 50 && bb.height > 50) vb = [bb.x - 25, bb.y - 25, bb.width + 50, bb.height + 50]
      } catch (e) {}
      var tg = sv.querySelector('g[transform^="translate("]'),
        m = tg && /translate\(\s*([-\d.]+)[ ,]+([-\d.]+)/.exec(tg.getAttribute('transform'))
      return { inner: sv.innerHTML, cls: sv.getAttribute('class') || 'ozk-paper', vb: vb.length === 4 ? vb : [0, 0, 1000, 1000], ox: m ? +m[1] : null, oy: m ? +m[2] : null }
    })
    try {
      root.unmount()
    } catch (e) {}
    host.remove()
    var now = new Date(),
      dt = docDate(now, lang),
      cu = pr.customer || {}
    var pages = lines.map(function (l, i) {
      var p = l.pos || {},
        geo = l.geo || {},
        s = (cat.series && cat.series[p.series]) || {},
        q = Math.max(1, Math.round(p.qty) || 1)
      // birleşik pozda ünitelerin bölmeleri kendi koordinatında üst üste gelir → kesit yalnız ana ünitede (ilk çakışmaya kadar)
      var lv = []
      ;(geo.leaves || []).some(function (x) {
        var hit = lv.some(function (y) {
          var a = x.rect,
            b = y.rect
          return a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1
        })
        if (!hit) lv.push(x)
        return hit
      })
      if (lv.length < (geo.leaves || []).length) {
        var ids = lv.map(function (x) { return x.id })
        var keep = function (x) { return x.leafId == null || ids.indexOf(x.leafId) >= 0 }
        geo = Object.assign({}, geo, { leaves: lv, sashes: (geo.sashes || []).filter(keep), panes: (geo.panes || []).filter(keep), hoks: (geo.hoks || []).filter(keep), mullions: [] })
      }
      // kesit yeri: en büyük kanadın ortası (yoksa en büyük bölmenin ortası; HOK'lu bölmede çeyrek)
      var bs = null
      ;(geo.sashes || []).forEach(function (x) {
        if (x.rect && (!bs || x.rect.w * x.rect.h > bs.w * bs.h)) bs = x.rect
      })
      var pick = null
      lv.forEach(function (x) {
        var sa = x.fill === 'sash' || x.fill === 'door'
        var sc = x.rect.w * x.rect.h * (sa ? 4 : 1)
        if (!pick || sc > pick.sc) pick = { l: x, sc: sc }
      })
      var Mv = null,
        Mh = null,
        cx = 0,
        cy = 0
      if (pick) {
        var hasHok = (geo.hoks || []).some(function (h) { return h.leafId === pick.l.id })
        cx = bs ? bs.x + bs.w * 0.5 : pick.l.rect.x + pick.l.rect.w * (hasHok ? 0.27 : 0.5)
        cy = bs ? bs.y + bs.h * 0.5 : pick.l.rect.y + pick.l.rect.h * 0.5
        try {
          Mv = pdModel(p, geo, cat, 'v', cx)
          Mh = pdModel(p, geo, cat, 'h', cy)
        } catch (e) {
          Mv = Mh = null
        }
      }
      var E = EL[i]
      var acc = qdAcc(l, us, lang)
      // cam listesi: aynı cam + aynı ölçü birlikte (adet, bileşim, kalınlık, m², ölçü)
      var gl = {}
      ;(l.geo.panes || []).forEach(function (pn) {
        if (pn.panelKind) return
        if (p.noGlass && !((cat.glasses && cat.glasses[pn.glassKey]) || {}).panel) return
        var gk = pn.glassKey || p.glass,
          gg = (cat.glasses && cat.glasses[gk]) || {}
        var key = gk + '|' + Math.round(pn.w) + 'x' + Math.round(pn.h)
        if (!gl[key]) gl[key] = { n: 0, g: gg, w: pn.w, h: pn.h }
        gl[key].n++
      })
      var glr = Object.keys(gl).map(function (kk) {
        var x = gl[kk]
        return [x.n + '×', gName(x.g, lang), x.g.thicknessMm ? (us ? qdIn(x.g.thicknessMm) : x.g.thicknessMm + ' mm') : '', qdA((x.w * x.h) / 1e6, us, lang), qdWH(x.w, x.h, us)]
      })
      // 2) sayfa düzeni (mm): 190 × 277; başlık 22, alttaki listeler iki sütun
      var nList = acc.length + glr.length
      var listH = Math.min(96, 9 + 3.5 * Math.ceil(acc.length / 2) + 3.6 * glr.length + (glr.length ? 4 : 0))
      var DW = 190,
        DH = 277 - 24 - listH - 6
      var vw = E ? E.vb[2] : 1000,
        vh = E ? E.vb[3] : 1000
      var spanA = Mv ? Mv.vMax - Mv.vMin : 0,
        spanB = Mh ? Mh.vMax - Mh.vMin : 0
      var nB = Mh ? (Mh.TK.filter(function (x) { return x.l === 1 }).length > 2 ? 3 : 2) : 0,
        nA = Mv ? (Mv.TK.filter(function (x) { return x.l === 1 }).length > 2 ? 3 : 2) : 0
      var k = PD_K[PD_K.length - 1]
      for (var ki = 0; ki < PD_K.length; ki++) {
        var kk = PD_K[ki]
        var aw = Mv ? 9 + spanA / kk + 5.4 + 4.4 * nA + 2 : 0,
          bh = Mh ? 4 + spanB / kk + 5.4 + 4.4 * nB + 1 : 0
        if (vw / kk + aw <= DW - 6 && vh / kk + bh + 6 <= DH - 10) {
          k = kk
          break
        }
      }
      var o = [],
        id = 'pd' + i + Math.random().toString(36).slice(2, 6)
      var FX = E && E.ox != null ? (E.ox - E.vb[0]) / k : 0,
        FY = E && E.oy != null ? (E.oy - E.vb[1]) / k : 0
      if (E) {
        // kesit çizgileri görünüşün kasa koordinatına: A (dikey) ve B (yatay), uçlarda bakış okları
        var u = 0.22 * k,
          fs = 3.2 * k,
          Wt = geo.W || geo.W_total,
          Hf = Math.max.apply(null, lv.map(function (x) { return x.rect.y + x.rect.h })),
          top = -(+geo.shutterH || 0) - 4 * k,
          bot = Hf + 2.5 * k
        // B oku ölçü zincirinin üstüne binmesin: görünüşün (ölçüler dahil) dışına
        var bL = -4 * k, bR = Wt + 4 * k
        if (E.vb && E.ox != null) {
          bL = Math.min(bL, E.vb[0] - E.ox - 1.2 * k)
          bR = Math.max(bR, E.vb[0] + E.vb[2] - E.ox + 1.2 * k)
        }
        var dash = 'stroke-dasharray="' + 6 * u + ' ' + 2.5 * u + ' ' + u + ' ' + 2.5 * u + '"'
        var arr = function (x, y, dx, dy) {
          var l2 = 3.2 * k,
            h = 0.9 * k
          var ex = x + dx * l2,
            ey = y + dy * l2
          return '<line x1="' + x + '" y1="' + y + '" x2="' + ex + '" y2="' + ey + '" stroke="#111" stroke-width="' + u + '"/><path d="M' + ex + ' ' + ey + ' L' + (ex - dx * h * 1.6 - dy * h * 0.6) + ' ' + (ey - dy * h * 1.6 - dx * h * 0.6) + ' L' + (ex - dx * h * 1.6 + dy * h * 0.6) + ' ' + (ey - dy * h * 1.6 + dx * h * 0.6) + 'Z" fill="#111"/>'
        }
        var mk = pick && E.ox != null
          ? '<g transform="translate(' + E.ox + ',' + E.oy + ')" font-family="Arial,sans-serif" font-weight="700" fill="#111">' +
            (Mv ? '<line x1="' + cx + '" y1="' + top + '" x2="' + cx + '" y2="' + bot + '" stroke="#111" stroke-width="' + u + '" ' + dash + '/>' + arr(cx, top, 1, 0) + arr(cx, bot, 1, 0) + '<text x="' + (cx - 0.6 * k) + '" y="' + (top - 0.8 * k) + '" font-size="' + fs + '" text-anchor="end">A</text><text x="' + (cx - 0.6 * k) + '" y="' + (bot + fs * 0.4) + '" font-size="' + fs + '" text-anchor="end">A</text>' : '') +
            (Mh ? '<line x1="' + bL + '" y1="' + cy + '" x2="' + bR + '" y2="' + cy + '" stroke="#111" stroke-width="' + u + '" ' + dash + '/>' + arr(bL, cy, 0, 1) + arr(bR, cy, 0, 1) + '<text x="' + (bL - 0.6 * k) + '" y="' + (cy - 0.6 * k) + '" font-size="' + fs + '" text-anchor="end">B</text><text x="' + (bR + 0.6 * k) + '" y="' + (cy - 0.6 * k) + '" font-size="' + fs + '">B</text>' : '') +
            '</g>'
          : ''
        o.push('<svg class="' + esc(E.cls) + '" x="0" y="0" width="' + (vw / k).toFixed(2) + '" height="' + (vh / k).toFixed(2) + '" viewBox="' + E.vb.join(' ') + '" overflow="visible">' + E.inner + mk + '</svg>')
      }
      var Hd = vh / k
      // A-A: görünüşün sağında, kasa yüksekliğine hizalı
      if (Mv) {
        var AX = vw / k + 9
        o.push('<g transform="translate(' + (AX - Mv.vMin / k).toFixed(3) + ',' + FY.toFixed(3) + ') scale(' + 1 / k + ')" font-family="Arial,sans-serif" fill="#111">' + pdDraw(Mv, 'v', k, us, L, id + 'a') + '</g>')
        var aTop = FY + Mv.aMin / k
        o.push('<text x="' + (AX + spanA / k / 2).toFixed(2) + '" y="' + (aTop - 5.5).toFixed(2) + '" font-size="3.2" font-weight="700" text-anchor="middle" font-family="Arial,sans-serif">A-A</text>')
      }
      // B-B: görünüşün altında, kasa genişliğine hizalı
      if (Mh) {
        var BY = Hd + 10
        o.push('<g transform="translate(' + FX.toFixed(3) + ',' + (BY - Mh.vMin / k).toFixed(3) + ') scale(' + 1 / k + ')" font-family="Arial,sans-serif" fill="#111">' + pdDraw(Mh, 'h', k, us, L, id + 'b') + '</g>')
        o.push('<text x="' + Math.max(0, FX - 4).toFixed(2) + '" y="' + (BY - 5.2).toFixed(2) + '" font-size="3.2" font-weight="700" font-family="Arial,sans-serif">B-B</text>')
      }
      var SH = (Mh ? Hd + 10 + spanB / k + 5.4 + 4.4 * nB + 1 : Hd) + 10
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" class="ozk-pd2-svg" viewBox="0 0 ' + DW + ' ' + SH.toFixed(2) + '" style="width:' + DW + 'mm;height:' + SH.toFixed(2) + 'mm;display:block;overflow:visible"><g transform="translate(6,10)">' + o.join('') + '</g></svg>'
      var mm = function (v) { return us ? qdIn(v) : Math.round(v) + ' mm' }
      var cin = tr(qdColor(cat, p.color)),
        cout = tr(qdColor(cat, p.colorOutside || p.color))
      var thr = qdThr(p, lang, us)
      var head =
        '<div class="ozk-pd2-h"><div class="ozk-pd2-l">' +
        '<div><b>' + esc(posLabel(p, i)) + '</b>' + (p.title ? ' · ' + esc(tr(p.title)) : '') + ', ' + esc(U[9]) + ': ' + q + '</div>' +
        '<div>' + esc(T.cin) + ': ' + esc(cin) + (cout && cout !== cin ? ' · ' + esc(T.cout) + ': ' + esc(cout) : '') + '</div>' +
        '<div>' + esc(U[6]) + ': ' + esc(tr(pr.projectName || '')) + '</div>' +
        '<div>' + esc(L[14]) + ': ' + esc(seriesLabel(s)) + (s.thickness ? ' · ' + esc(L[15]) + ' ' + mm(s.thickness) : '') + '</div>' +
        '<div>' + esc(T.size) + ': ' + esc(qdWH(l.geo.W_total, l.geo.H_total, us)) + ' · ' + esc(tr(qdSashes(l.geo, T))) + (thr ? ' · ' + esc(thr[1]) : '') + '</div>' +
        '</div><table class="ozk-ud-i">' +
        '<tr><td>' + esc(L[0]) + ':</td><td><b>' + esc(L[17]) + ' 1:' + String(k).replace('.', ',') + '</b></td></tr>' +
        '<tr><td>' + esc(U[3]) + ':</td><td>' + (i + 1) + ' / ' + lines.length + '</td></tr>' +
        '<tr><td>' + esc(U[4]) + ':</td><td>' + esc(dt) + '</td></tr>' +
        (cu.company || cu.name ? '<tr><td>' + esc(U[7]) + ':</td><td>' + esc(cu.company || cu.name) + '</td></tr>' : '') +
        (pr.quoteNo ? '<tr><td>' + esc(U[8]) + ':</td><td>#' + esc(pr.quoteNo) + (pr.revision ? ' Rev.' + esc(pr.revision) : '') + '</td></tr>' : '') +
        '</table></div>'
      var lists =
        '<div class="ozk-pd2-lists">' +
        (acc.length ? '<div class="ozk-pd2-acc">' + acc.map(function (a) { return '<div><span>' + esc(a[1]) + (/^\d+$/.test(a[1]) ? '×' : '') + '</span>' + esc(tr(a[0])) + '</div>' }).join('') + '</div>' : '') +
        (glr.length ? '<div class="ozk-pd2-gl">' + glr.map(function (g) { return '<div><span>' + esc(g[0]) + '</span>' + esc(g[1]) + ' <i>' + esc(g[2]) + ' · ' + esc(g[3]) + ' · ' + esc(g[4]) + '</i></div>' }).join('') + '</div>' : '') +
        '<div class="ozk-pd-note">' + esc(L[18]) + '</div></div>'
      return '<div class="ozk-doc-page ozk-ud-page ozk-pd-page ozk-pd2" dir="' + (lang === 'AR' ? 'rtl' : 'ltr') + '" lang="' + lang.toLowerCase() + '">' + head + '<div class="ozk-pd2-d" dir="ltr">' + svg + '</div>' + lists + '</div>'
    })
    docOpen('pd', docFileName(lang === 'TR' ? 'KESİT' : 'CROSS-SECTION'), pages.join(''))
  }
  function xsOpen() {
    if (!APP) return toast('Önce bir proje açın')
    var pr = APP.getProject(),
      cat = APP.getCatalog()
    var lang = docLang(),
      us = qdUS(),
      T = qdL(lang, us),
      QTL = qt(lang)
    var P = i18nPrep(lang)
    function tr(x) {
      x = String(x || '')
      return P && x ? i18nText(x, P) : x
    }
    var used = {}
    ;(pr.positions || []).forEach(function (p, i) {
      ;[p.series].concat((p.coupledUnits || []).map(function (u) { return u.series || (u.unitPos && u.unitPos.series) })).forEach(function (k) {
        if (!k) return
        ;(used[k] = used[k] || []).push(posLabel ? posLabel(p, i) : 'POZ ' + (i + 1))
      })
    })
    var keys = Object.keys(used)
    if (!keys.length) return toast('Projede poz yok')
    var cu = pr.customer || {}
    var html =
      '<div class="ozk-xs-doc"><div class="ozk-xs-top"><h2>' + esc(T.xs) + '</h2><div>' + esc([cu.company, cu.contactName].filter(Boolean).join(' — ')) + (pr.quoteNo ? ' · #' + esc(pr.quoteNo) : '') + '</div></div>' +
      keys
        .map(function (k) {
          var s = (cat.series && cat.series[k]) || { name: k }
          var img = ASSETS['prof_' + k]
          var rows = [
            [QTL.depth, s.thickness ? (us ? qdIn(s.thickness) : s.thickness + ' mm') : ''],
            [QTL.ch, s.chambers || ''],
            ['Uf', s.uf ? qdU(s.uf, us, lang) : ''],
            [QTL.gr, s.glassRange ? (us ? usConv(String(s.glassRange), lang) : s.glassRange) : ''],
            [QTL.cls, s.profileClass || ''],
            [QTL.hw, hwBrandSeries(pr, cat, k, s.hardwareBrand || '')],
            [T.pos, used[k].join(', ')],
          ].filter(function (r) {
            return r[1] !== '' && r[1] != null
          })
          return (
            '<section class="ozk-xs-s"><h3>' + esc((s.brand ? s.brand + ' ' : '') + s.name) + '</h3><div class="ozk-xs-b">' +
            (img ? '<img src="' + img + '" alt="">' : '<div class="ozk-xs-no">—</div>') +
            '<table>' + rows.map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(tr(String(r[1]))) + '</td></tr>' }).join('') + '</table></div></section>'
          )
        })
        .join('') +
      '</div>'
    docOpen('xs', T.xs, html)
  }
  /* ---- v13.182 Ekran inç katmanı (kullanıcı 15.12: "inch çevirdiğimde bütün her şey metrikten çıkıp inch olarak güncellensin ve
     benim girdi vereceğim her yer aynı şekilde"). Birim İnç iken Çizim Stüdyosu'nda (çizim, sol/sağ paneller, açılır pencereler)
     mm yazıları inç (1/16 kesir), m² → ft², kg → lb; mm giriş kutularının yerine inç kutusu gelir (yazılan inç mm'ye çevrilip
     asıl kutuya yazılır, asıl kutunun kendi kaydetme işi çalışır). Yalnız ekran: hesap / kayıt / fiyat mm. Maliyet, Optimizasyon,
     cam / profil siparişi, katalog (fabrika listeleri) mm kalır. Birim mm / cm iken hiçbir şey yapmaz. */
  function inchBox(mm) {
    if (qdFT()) return ftText(mm, true)
    var x = inchText(mm, true)
    return x != null ? x : qdIn(mm).replace(/"$/, '')
  }
  function siParse(s) {
    if (qdFT()) return ftParse(s)
    s = String(s == null ? '' : s).trim()
    if (!s) return ''
    var m = s.match(/^(-?\d+(?:[.,]\d+)?)\s*mm$/i)
    if (m) return +m[1].replace(',', '.')
    s = s.replace(/["”″]|in(ch)?$/gi, ' ').replace(',', '.').trim()
    m = s.match(/^(\d+(?:\.\d+)?)?[\s-]*(?:(\d+)\s*\/\s*(\d+))?$/)
    if (!m || !(m[1] || m[2])) return NaN
    var v = (+m[1] || 0) + (m[2] && +m[3] ? +m[2] / +m[3] : 0)
    return v * 25.4
  }
  var SI_ORIG = new WeakMap(),
    SI_SET = new Set(),
    SI_PX = [],
    siBusy = false,
    siTm = 0
  var SI_SKIP = 'script,style,textarea,select,option,input,.print-sheet,[data-ozk-noin],.ozk-dimedit,header,[contenteditable="true"]'
  function siStudio() {
    if (document.documentElement.hasAttribute('data-ozk-saha')) return false
    var nav = document.querySelector('#root header nav')
    var act = nav && nav.querySelector('button.bg-ink-700')
    return !!(act && /Çizim/.test(act.textContent || ''))
  }
  function siConv(t, svg, num) {
    if (!t) return t
    if (!/\d/.test(t)) return /\(mm\)|^\s*Özel mm\s*$/.test(t) ? t.replace(/\(mm\)/g, '(' + usUL() + ')').replace(/Özel mm/, 'Özel ' + usUL()) : t
    if (/^\s*=\s*[\d.,]+\s*mm\s*$/.test(t)) return t // ölçü kutusunun mm karşılığı (bilerek mm)
    var o = t
    // "Panjur: -195", "Fensterbank: -30" (bilgi kutusu; birim yazmıyor)
    o = o.replace(/\b(Panjur|Fensterbank|Denizlik|Eşik Altı|Yükseltme|Pervaz):\s*([+-]?)\s*(\d{1,4})(?![\d.,]|\s*(?:mm|"|″))/g, function (m, k, s, v) {
      return k + ': ' + s + qdIn(+v)
    })
    // aralık: "200–12000 mm"
    o = o.replace(/(\d+(?:[.,]\d+)?)\s*([–-])\s*(\d+(?:[.,]\d+)?)\s*mm\b/g, function (m, a, d, b) {
      return qdIn(usNum(a)) + ' ' + d + ' ' + qdIn(usNum(b))
    })
    // "700 + 1100 mm" (parçalı panjur kutuları), "(-195)" / "(+195)" düğmeleri, "4cm"
    // "2×1100 + 2×1440 mm" (sineklik 45° profil kesimi): adetler kalır, ölçüler inç
    if (/^[\s\d×+()\-;,·]*\d×\d[\s\d×+()\-;,·]*mm\s*$/.test(o))
      o = o.replace(/(\d+)×(\d+)/g, function (z, a, b) { return a + '×' + qdIn(+b) }).replace(/\s*mm\s*$/, '')
    o = o.replace(/(\d+(?:\s+\+\s+\d+)+)\s*mm\b/g, function (m, l) {
      return l.replace(/\d+/g, function (v) { return qdIn(+v) })
    })
    o = o.replace(/\(([+\-−])\s?(\d{2,4})\)/g, function (m, sg, v) { return '(' + sg + qdIn(+v) + ')' })
    o = o.replace(/(\d+(?:[.,]\d+)?)\s*cm\b/g, function (m, v) { return qdIn(usNum(v) * 10) })
    o = usConv(o, 'TR')
    if (svg || num) {
      if (/^\s*\d{2,5}\s*$/.test(o)) o = o.replace(/\d+/, function (v) { return qdIn(+v) })
      if (svg)
        o = o
          .replace(/\b(\d{2,5})\s*[×x]\s*(\d{2,5})\b/g, function (m, a, b) { return qdIn(+a) + ' × ' + qdIn(+b) })
          .replace(/\bh=(\d{2,5})\b/g, function (m, v) { return 'h=' + qdIn(+v) })
          .replace(/\b([A-Z]):(\d{2,5})\b/g, function (m, k, v) { return k + ':' + qdIn(+v) })
    }
    return o
  }
  function siTexts(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null)
    var list = [],
      nd
    while ((nd = w.nextNode())) list.push(nd)
    for (var i = 0; i < list.length; i++) {
      nd = list[i]
      var pv = nd.previousSibling
      if (pv && pv.nodeType === 3) continue // bir önceki düğümle birlikte işlendi
      var el = nd.parentNode
      if (!el || el.nodeType !== 1 || el.closest(SI_SKIP)) continue
      var grp = [nd]
      for (var x = nd.nextSibling; x && x.nodeType === 3; x = x.nextSibling) grp.push(x)
      var src = grp.map(function (g) {
        var r = SI_ORIG.get(g)
        return r && g.nodeValue === r.out ? r.orig : g.nodeValue
      })
      var joined = src.join('')
      // inç kutusunun yanındaki birim yazısı ("mm" → "in")
      var pxPrev = function (z) {
        return z && z.nodeType === 1 && z.classList.contains('ozk-si-px')
      }
      var conv =
        pxPrev(nd.previousSibling) || (!nd.previousSibling && pxPrev(el.previousSibling))
          ? joined.replace(/^(\s*)mm\b/, '$1' + usUL())
          : siConv(joined, !!el.closest('svg'), !!el.closest('[data-ozk-sinum]'))
      if (conv === joined) {
        grp.forEach(function (g, j) {
          if (SI_ORIG.has(g)) {
            SI_ORIG.delete(g)
            SI_SET.delete(g)
            if (g.nodeValue !== src[j]) g.nodeValue = src[j]
          }
        })
        continue
      }
      grp.forEach(function (g, j) {
        var out = j ? '' : conv
        SI_ORIG.set(g, { orig: src[j], out: out })
        SI_SET.add(g)
        if (g.nodeValue !== out) g.nodeValue = out
      })
      if (el.tagName && el.tagName.toLowerCase() === 'text') siWiden(el)
    }
  }
  function siRestore() {
    SI_SET.forEach(function (g) {
      var r = SI_ORIG.get(g)
      if (r && g.isConnected && g.nodeValue === r.out) g.nodeValue = r.orig
      SI_ORIG.delete(g)
    })
    SI_SET.clear()
    SI_RECT.forEach(function (r) {
      if (r.__siW && r.isConnected) {
        r.setAttribute('x', r.__siW[0])
        r.setAttribute('width', r.__siW[1])
      }
      r.__siW = null
    })
    SI_RECT = []
    SI_PX.forEach(function (px) {
      if (px.__si) {
        px.__si.removeAttribute('data-ozk-si')
        px.__si.__siPx = null
      }
      px.remove()
    })
    SI_PX = []
    document.querySelectorAll('[data-ozk-sinum]').forEach(function (b) { b.removeAttribute('data-ozk-sinum') })
  }
  // mm giriş kutusu mu: yer tutucuda / etiketinde / yanında "mm" yazanlar ve orta kayıt bölme kutuları ("Oto")
  function siIsMm(el) {
    if (el.type !== 'number' && el.type !== 'text') return false
    if (el.hasAttribute('data-ozk-vent-in')) return false // menfez: çap mm, konum kendi inç kutusu
    if (el.closest(SI_SKIP.replace('input,', '')) || el.classList.contains('ozk-si-px')) return false
    var ph = el.getAttribute('placeholder') || ''
    if (/^Örn:/.test(ph)) return false // Genişlik / Yükseklik kutusu programın kendi inç kutusu
    if (/\bmm\b/i.test(ph) || ph === 'Oto') return true
    var nx = el.nextSibling
    if (nx && nx !== el.__siPx) {
      var tx = nx.nodeType === 3 ? nx.nodeValue : nx.nodeType === 1 ? nx.textContent : ''
      if (/^\s*mm\b/.test(String(tx))) return true
    }
    if (el.__siPx && el.__siPx.nextSibling) {
      var n2 = el.__siPx.nextSibling,
        t2 = n2.nodeType === 3 ? n2.nodeValue : n2.textContent
      if (/^\s*(mm|in|ft)\b/.test(String(t2))) return true
    }
    var lab = function (e) {
      var p = e && e.previousElementSibling
      return p ? String(p.textContent || '') : ''
    }
    var re = /\(mm\)|\bmm\s*\)?\s*:?\s*$/i
    if (re.test(lab(el)) || (el.closest('label') && re.test(String(el.closest('label').textContent || '').split('\n')[0]))) return true
    var par = el.parentElement
    if (par && par.querySelectorAll('input').length === 1 && re.test(lab(par))) return true
    return false
  }
  function siShow(px) {
    var el = px.__si,
      v = el.value
    if (v === '' || v == null) return ''
    var mm = parseFloat(v)
    if (!isFinite(mm)) return v
    if (px.__typed != null && Math.abs(px.__typedMm - mm) <= 0.51) return px.__typed
    return inchBox(mm)
  }
  function siPh(ph) {
    if (!ph) return ''
    if (/^\s*\d{2,5}\s*$/.test(ph)) return qdIn(+ph)
    return ph.replace(/\bmm\b/g, usUL())
  }
  function siSetVal(el, v) {
    var d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
    if (d && d.set) d.set.call(el, v)
    else el.value = v
  }
  function siCommit(px, enter) {
    var el = px.__si
    if (!el || !el.isConnected) return
    var s = px.value.trim()
    if (!enter && s === siShow(px)) return
    var mm = siParse(s)
    if (mm !== '' && !isFinite(mm)) {
      px.value = siShow(px)
      try { toast(qdFT() ? 'Feet olarak yazın (ör. 5\'-3 1/2" · 5\' 3 · 63 1/2" · 5.25)' : 'İnç olarak yazın (ör. 39 3/8 ya da 39.375)', 'info') } catch (e) {}
      return
    }
    var str = mm === '' ? '' : String(Math.round(mm))
    px.__typed = mm === '' ? null : s
    px.__typedMm = mm === '' ? null : Math.round(mm)
    siSetVal(el, str)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    if (enter) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }))
    if (el.isConnected && (!enter || el.value === str)) el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    siSync()
  }
  function siPx(el) {
    var px = el.__siPx
    if (px && px.isConnected) {
      if (px.previousSibling !== el && el.parentNode) el.parentNode.insertBefore(px, el.nextSibling)
      return px
    }
    px = document.createElement('input')
    px.type = 'text'
    px.setAttribute('inputmode', 'decimal')
    px.setAttribute('autocomplete', 'off')
    px.__si = el
    el.__siPx = px
    el.setAttribute('data-ozk-si', '1')
    px.addEventListener('focus', function () {
      px.__f = true
      setTimeout(function () { try { px.select() } catch (e) {} }, 0)
    })
    px.addEventListener('blur', function () {
      px.__f = false
      siCommit(px, false)
    })
    px.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault()
        siCommit(px, true)
      } else if (e.key === 'Escape') {
        px.value = siShow(px)
        px.blur()
      }
      e.stopPropagation()
    })
    el.parentNode.insertBefore(px, el.nextSibling)
    SI_PX.push(px)
    return px
  }
  function siSync() {
    SI_PX = SI_PX.filter(function (px) {
      var el = px.__si
      if (!el || !el.isConnected) {
        px.remove()
        return false
      }
      var cls = (el.getAttribute('class') || '') + ' ozk-si-px'
      if (px.getAttribute('class') !== cls) px.setAttribute('class', cls)
      if (px.title !== (el.title || '')) px.title = el.title || ''
      var ph = siPh(el.getAttribute('placeholder') || '')
      if (px.placeholder !== ph) px.placeholder = ph
      px.disabled = !!el.disabled
      px.readOnly = !!el.readOnly
      if (!px.__f) {
        var v = siShow(px)
        if (px.value !== v) px.value = v
      }
      return true
    })
  }
  function siInputs(root) {
    var ins = root.querySelectorAll('input')
    for (var i = 0; i < ins.length; i++) {
      var el = ins[i]
      if (el.__siPx && el.__siPx.isConnected) {
        siPx(el)
        continue
      }
      if (!siIsMm(el)) continue
      siPx(el)
      // yanındaki "mm" yazısı → "in"; hazır ölçü düğmeleri (35 / 45 / 65, 450 / 900 / 1050) inç yazar
      var par = el.parentElement
      if (par)
        par.querySelectorAll('button').forEach(function (b) {
          if (/^\s*\d{2,4}\s*$/.test(b.textContent || '')) b.setAttribute('data-ozk-sinum', '1')
        })
    }
  }
  function siRun() {
    siTm = 0
    if (siBusy) return
    siBusy = true
    try {
      var on = qdUS() && siStudio()
      var root = document.documentElement
      if (!on) {
        if (root.hasAttribute('data-ozk-inch')) {
          root.removeAttribute('data-ozk-inch')
          siRestore()
        }
        return
      }
      if (!root.hasAttribute('data-ozk-inch')) root.setAttribute('data-ozk-inch', '1')
      var roots = [document.getElementById('root'), document.getElementById('ozk-ai')]
      roots.forEach(function (r) {
        if (!r) return
        siInputs(r)
      })
      siSync()
      roots.forEach(function (r) {
        if (r) siTexts(r)
      })
    } catch (e) {
      try { console.warn('inç katmanı', e) } catch (e2) {}
    } finally {
      siBusy = false
    }
  }
  function siSchedule() {
    if (!siTm) siTm = setTimeout(siRun, 90)
  }
  function siStart() {
    if (!window.MutationObserver) return
    new MutationObserver(function () {
      if (!siBusy) siSchedule()
    }).observe(document.body, { subtree: true, childList: true, characterData: true })
    setInterval(function () {
      if (SI_PX.length) siSync()
      siSchedule()
    }, 700)
    var st = document.createElement('style')
    st.id = 'ozk-si-css'
    st.textContent = 'html[data-ozk-inch] input[data-ozk-si]{display:none!important}'
    ;(document.head || document.documentElement).appendChild(st)
    siSchedule()
  }
  if (document.body) siStart()
  else document.addEventListener('DOMContentLoaded', siStart)
  window.OZKV = {
    ovShow: ovShow,
    ovIn: ovIn,
    ovSet: ovSet,
    ovShowK: ovShowK,
    ovEur: ovEur,
    ovPh: ovPh,
    isInch: qdUS,
    inchBox: inchBox,
    inchParse: siParse,
    isFeet: qdFT,
    unitLabel: usUL,
    ftText: ftText,
    app: function () {
      return APP
    },
    erpOpen: erpOpen,
    erpCall: erpCall,
    hostMsg: erpMsg,
    saveNow: saveNow,
    docOpen: docOpen,
    fillCust: fillCust,
    matchCard: matchCard,
    extrasBulkOpen: extrasBulkOpen,
    goDraw: goDraw,
    colorBulkOpen: colorBulkOpen,
    shareHTML: shareHTML,
    shareDedupe: shareDedupe,
    tplToggle: tplToggle,
    roBlock: roBlock,
    slidePair: slidePair,
    isRO: isRO,
    seriesLabel: seriesLabel,
    copyNames: copyNames,
    inchText: inchText,
    hwPatch: hwPatch,
    outPatch: outPatch,
    isPsk: isPsk,
    psk3d: psk3d,
    muntinHex: muntinHex,
    colorName: colorName,
    floorUI: floorUI,
    floorBadge: floorBadge,
    noteUI: noteUI,
    cardTitle: cardTitle,
    pskDir: pskDir,
    pskArrow: pskArrow,
    tcmbSync: tcmbSync,
    glassHike: glassHike,
    GLASS_HIKE: GLASS_HIKE,
    warrantyAttrs: warrantyAttrs,
    fsAttach: fsAttach,
    hwBrand: hwBrand,
    hwNames: hwNames,
    pbPin: pbPin,
    qBr: qBr,
    qInt: qInt,
    notesHdr: notesHdr,
    pbVer: PB_VER,
    isG2: isG2,
    g2r: g2r,
    cpl: cpl,
    jnt: jnt,
    jntFeat: jntFeat,
    jointUi: jointUi,
    jnt3D: jnt3D,
    jnt2D: jnt2D,
    colG2: colG2,
    shK: shK,
    shC: shC,
    xpr: xpr,
    brAttach: brAttach,
    sbAttach: sbAttach,
    sbUi: sbUi,
    closeTop: closeTop,
    thrSeg: thrSeg, thrLen: thrLen, thrGaps: thrGaps, thrDraw: thrDraw, thrSide: thrSide, thr3D: thr3D, thrUi: thrUi, thrMixed: thrMixed,
    brN: brN,
    brUi: brUi,
    hwRebrand: hwRebrand,
    muAttach: muAttach,
    vtUi: vtUi,
    vtSvg: vtSvg,
    vtNote: vtNote,
    vtText: vtText,
    paneTag: paneTag,
    muLabel: muLabel,
    muText: muText,
    muNote: muNote,
    muUi: muUi,
    fsRects: fsRects,
    fsPcs: fsPcs,
    ngUi: ngUi,
    fsRowParts: fsRowParts,
    fsDim: fsDim,
    fsMesh: fsMesh,
    fsCut: fsCut,
    fsArea: fsArea,
    fsCutPush: fsCutPush,
    fsCsv: fsCsv,
    fsUi: fsUi,
    version: '6.2',
    rehauColors: rehauColors,
    extraColors: extraColors,
    extraGlasses: extraGlasses,
    users: users,
    saveUsers: saveUsers,
    activeUser: activeUser,
    userName: userName,
    fixDrawn: fixDrawn,
    drawnByLabel: drawnByLabel,
    vinessoLockup: vinessoLockup,
    NEW_ADDRESS: NEW_ADDRESS,
    toast: toast,
    openPop: openPop,
    closePop: closePop,
    esc: esc,
    defs: defs,
    glassFill: glassFill,
    paneFx: paneFx,
    ring: ring,
    bar: bar,
    gName: gName,
    noGlassTxt: ngTxt,
    noGlassRow: ngRow,
    classify: classify,
    mat3D: mat3D,
    glass3D: glass3D,
    fix3D: fix3D,
    applyTheme: applyTheme,
    montajUI: montajUI,
    extraCost: extraCost,
    instCost: instCost,
    hiddenCost: hiddenCost,
    hiddenGross: hiddenGross,
    quoteView: quoteView,
    unitOpen: unitOpen,
    targetDisc: targetDisc,
    isDom: isDom,
    montajLine: montajLine,
    terms: terms,
    specSection: specSection,
    qDetail: qDetail,
    qThrLine: qThrLine,
    hingeFeat: hingeFeat,
    sashDoorHw: sashDoorHw,
    splitAt: splitAt,
    mlAdd: mlAdd,
    mlEqual: mlEqual,
    mlSeg: mlSeg,
    mlDel: mlDel,
    mlCtx: mlCtx,
    mlParent: mlParent,
    mlPlan: mlPlan,
    setMt: setMt,
    markNew: markNew,
    setHok: setHok,
    mtProf: mtProf,
    mtOk: mtOk,
    mtSel: mtSel,
    mtOpts: mtOpts,
    mtCount: mtCount,
    shParts: shParts,
    shN: shN,
    shMid: shMid,
    shLabel: shLabel,
    shPush: shPush,
    shSplitUi: shSplitUi,
    shSvgBox: shSvgBox,
    shSvgIn: shSvgIn,
    sh3d: sh3d,
    qSummary: qSummary,
    qAlt: qAlt,
    altUI: altUI,
    altSwap: altSwap,
    xsOpen: xsOpen,
    pdOpen: pdOpen,
    usConv: usConv,
    enConv: enConv,
    // denetim (test) için: teklif ekranındaki çeviri zinciri (çizim/fiyat etkisi yok)
    i18nT: function (s, lang, env) {
      var P = i18nPrep(lang)
      var t = s.indexOf('(') >= 0 ? s.replace(Q_NAME_PRICE, '') : s
      if (P && !I18N_SKIP.test(t)) t = i18nText(t, P)
      if (lang === 'EN') t = enConv(t, env || 'US')
      return t
    },
    applyAntet: applyAntet,
    issuedPanel: issuedPanel,
    ws: ws,
    glassLayers: glassLayers,
    lever3D: lever3D,
    anim3D: anim3D,
    tagFs: tagFs,
    // projeyi programdan değiştir (araçlar ve testler için): fn(proje) → yeni proje
    editProject: function (fn) {
      return ensurePJ().then(function () {
        PJ.load(fn(JSON.parse(JSON.stringify(PJ.project))))
      })
    },
    g6Suggest: g6Suggest,
    gtSave: gtSave,
    rwFix: rwFix,
    g6Open: g6Open,
    isLambri: isLambri,
    isFill: isFill,
    isSandw: isSandw,
    camPatch: camPatch,
    lambriBtn: lambriBtn,
    pdfName: pdfName,
    arCountry: arCountry,
    arPdf: arPdf,
    arSave: arSave,
    _reg: REG,
    exportCustomer3D: exportCustomer3D,
    bindApp: bindApp,
    importFresh: importFresh,
    erpState: erpState,
    sashHw: sashHw,
    handoffPayload: function (pr) {
      return handoffPayload(pr)
    },
    frameHw: frameHw,
    aiOpen: aiOpen,
    _tilt: TILT,
    useFav: useFav,
    favColors: favColors,
    swatchBg: swatchBg,
    starMini: starMini,
    toggleFav: toggleFav,
    issuedList: issuedList,
  }
})()
