/* Özkanoğlu — Sürme şemaları (OZKS)
 * Fabrika Excel'lerindeki bütün sürme şemaları Türkçe adlarla Vinesso'ya eklenir (kullanıcı kararı 04.12).
 * Şema A (2_panel) ve Şema C (4_panel) Furkan'ın orijinal çizim/fiyat koduyla AYNEN kalır; bu dosya onlara dokunmaz.
 * Yeni şemalar (b_mid, b_side, c_side, k2, k3, k4, f4, a_top, a_kc) kendi geometrisini çizer; fiyat, Vinesso'nun
 * genel hesabıyla (kasa, kanat, orta kayıt, cam, aksesuar seti) geometriden çıkar.
 * Menü: yeni poz ekleme ızgarası ana başlıklarla (Pencereler / Kapılar / Sürme Sistemler), seri seçicide sürme
 * serilerinin altında şema düğmeleri (ADOPEN / REHAU sütunlarında). DAKOK şemaları sonraya (kullanıcı: "aklında kalsın"). */
; (function () {
  'use strict'
  var OZ = window.OZKV || (window.OZKV = {})

  // ---------------------------------------------------------------- şema düzenleri
  // p: soldan sağa bölmeler (O = sabit, X = sürme), w: göreli genişlik, mir: sağ/sol aynalanabilir (activeSide)
  var LAY = {
    b_mid: { p: 'OXO', n: 3 },
    b_side: { p: 'OOX', n: 3, mir: true },
    c_side: { p: 'XOX', w: [1, 2, 1], n: 4 },
    k3: { p: 'XOX', n: 3 },
    k4: { p: 'XOOX', n: 4 },
    k2: { p: 'XX', n: 2 },
    f4: { p: 'XXXX', n: 4 },
    a_top: { p: 'OX', n: 2, mir: true, top: true },
    a_kc: { same: '2_panel' },
  }
  // seri başına şemalar: [şema, harf/ad, açıklama, fabrika sayfası]
  var A = '1 sabit + 1 sürme (2 bölme)', C = 'Sabit + 2 sürme + sabit · ortadan açılır (4 bölme)'
  var SCH = {
    THERMO_SLIDE_770: [
      ['2_panel', 'Şema A', A, 'Şema A Normal'],
      ['4_panel', 'Şema C', C, 'Şema C Çift Kanat'],
      ['a_top', 'Şema A Üst Sabitli', 'Altta sabit + sürme, üstte sabit cam', '', 'Kesim listesi Vinesso standardı (fabrika Excel formülü kontrol bekliyor)'],
      ['b_mid', 'Şema B Orta', 'Ortası sürme, yanlar sabit (3 bölme)', 'Şema B Orta Hareketli'],
      ['b_side', 'Şema B Yan', 'Bir yanı sürme, 2 sabit (3 bölme)', 'Şema B Tek Hareketli 2 Sabit'],
      ['c_side', 'Şema C Yanlar', 'Yanlar sürme, ortası geniş sabit', 'Şema C Yanlar Çift Kanat'],
    ],
    AKDENIZ_HEBESCHIEBE: [
      ['2_panel', 'Şema A', A, 'Şema A1-A2'],
      ['4_panel', 'Şema C', C, 'Şema D1 (2 sabit 2 hareketli)'],
      ['k2', 'Şema B', '2 kanat da sürme (2 bölme)', 'Şema B1-B2 Çift Kanat Hareketli'],
      ['b_mid', 'Şema C1', 'Ortası sürme, yanlar sabit (3 bölme)', 'Şema C1 (2 sabit 1 hareketli)'],
    ],
    REHAU_SYNEGO_HST: [
      ['2_panel', 'Şema A', A, 'SI - A'],
      ['4_panel', 'Şema C', C, 'SI - C'],
      ['b_side', 'Şema A3', 'Bir yanı sürme, 2 sabit (3 bölme)', 'SI - A 3-teilig'],
      ['b_mid', 'Şema GA', 'Ortası sürme, yanlar sabit (3 bölme)', 'SI - GA'],
      ['k3', 'Şema K3', 'Yanlar sürme, ortası sabit (3 bölme)', 'SI - K 3-teilig'],
      ['k4', 'Şema K', 'Yanlar sürme, ortada 2 sabit (4 bölme)', 'SI - K'],
      ['k2', 'Şema D', '2 kanat da sürme (2 bölme)', 'SI - D'],
      ['f4', 'Şema F', '4 kanat da sürme (4 bölme)', 'SI - F'],
    ],
    REHAU_SYNEGO_SLIDE: [
      ['2_panel', 'Şema A', A, 'ROTO - A'],
      ['4_panel', 'Şema C', C, ''],
      ['a_kc', 'Şema A Kaleido Cover', 'Şema A, dış yüzü alüminyum görünümlü kapak (KC)', 'ROTO - A mit KC'],
    ],
    REHAU_INOVA: [
      ['2_panel', 'Şema A', A, '2 BÖLMELİ'],
      ['4_panel', 'Şema C (Double INOVA)', 'Sabit + 2 sürme + sabit · ortada kayıt yok, kanatlar ortada birleşir (4 bölme)', ''],
      ['c_side', '3 Bölmeli', 'Yanlar sürme, ortası geniş sabit', '3 BÖLMELİ'],
    ],
  }
  var SLIDE2 = [['2_panel', '2 Kanat', 'Çift sürme'], ['4_panel', '4 Kanat', 'Sabit + 2 orta + sabit']]
  var MINW = { b_mid: 3600, b_side: 3600, c_side: 3600, k3: 3600, k4: 4000, f4: 4000, k2: 2400, a_top: 2400, a_kc: 2400, '4_panel': 3600 }

  function list(series) { return SCH[series] || null }
  function find(series, id) {
    var l = SCH[series]
    if (!l) return null
    for (var i = 0; i < l.length; i++) if (l[i][0] === id) return l[i]
    return null
  }
  // yeni (orijinalde olmayan) şema mı, bu seri destekliyor mu
  function isNew(pos, seriesKey) {
    var id = pos && pos.slideScheme
    return !!(id && LAY[id] && find(seriesKey || pos.series, id))
  }
  function panels(pos, lay) {
    var p = lay.p
    if (lay.mir && pos.activeSide === 'left') p = p.split('').reverse().join('')
    return p
  }
  function pict(p) { return p.split('').map(function (c) { return c === 'X' ? '⇆' : '▢' }).join(' ') }

  // ---------------------------------------------------------------- geometri (Zv / qv başında çağrılır)
  // i: geo, e: poz, t: seri, kind: 'ts' (yalıtımlı sürme) | 'hs' (kaldır-sür), k0: orijinal kol konumu yardımcısı
  function slideX(i, e, t, kind, k0) {
    if (slideW2(i, e, t, kind, k0)) return true
    if (!isNew(e, t.key)) return false
    var lay = LAY[e.slideScheme]
    if (lay.same) return false // ör. Kaleido Cover: çizim Şema A ile aynı → orijinal kod çizer
    var W = i.W, H = i.H, l = e.root.id
    var hm = k0(e, 1050), m = hm.handleMode, f = hm.handleHeightMm
    var REH = (t.brand || '').toUpperCase().indexOf('REHAU') >= 0
    var INO = t.key === 'REHAU_INOVA', SLD = t.key === 'REHAU_SYNEGO_SLIDE'
    var hs = kind === 'hs'
    var yS = e.slideLeftHandle && e.slideLeftHandle !== 'fixed' ? e.slideLeftHandle : 'flush_pull'
    var P = panels(e, lay), N = P.length
    var wts = lay.w || P.split('').map(function () { return 1 })
    var sumW = wts.reduce(function (a, b) { return a + b }, 0)
    var nS = P.split('').filter(function (c) { return c === 'X' }).length

    // uyarılar (orijinal sınırlar)
    if (!hs) {
      var Tm = (t.limits && t.limits.sashMaxHeight) || 2500, Wm = INO ? (N > 2 ? 6000 : 3000) : SLD ? 6000 : 6000
      if (W > Wm) i.warnings.push(t.brand + ' ' + t.shortName + ' maksimum genişlik ' + Wm + ' mm (Girilen: ' + W + ' mm)')
      if (H > Tm) i.warnings.push(t.brand + ' ' + t.shortName + ' maksimum yükseklik ' + Tm + ' mm (Girilen: ' + H + ' mm)')
    }
    var R = (e.root.kind === 'leaf' && e.root.hardware ? e.root.hardware : null) ||
      (hs ? (REH ? 'ROTO_HST_160KG' : 'HEBESCHIEBE_160KG')
        : INO ? 'REHAU_INOVA_PISTONLU' : REH ? 'REHAU_SYNEGO_SLIDE_SET' : 'THERMO_SLIDE_SET')
    // Donanım: her hareketli kanat için bir set (kullanıcı 04.12: "kaç adet aksesuar arttığımız kanat var ise o kadar fiyat").
    // hwQty fiyat ve depo listesinde set adedi olarak sayılır (build.py yaması); orijinal şemalarda hwQty yok → 1 (değişmez).
    i.leaves.push({ id: l, fill: 'sash', rect: { x: 0, y: 0, w: W, h: H }, edges: { l: 'frame', t: 'frame', r: 'frame', b: 'frame' }, hardwareKey: R, hwQty: Math.max(1, nS), handleMode: m, handleHeightMm: f })

    // üst sabit (Şema A Üst Sabitli): üstte yatay orta kayıt + sabit cam, altta sürme bölümü
    var y0 = 0, Hh = H
    if (lay.top && !hs) {
      var top = Math.max(250, Math.min(Math.round(Number(e.slideTopMm) || 400), Math.round(H / 2)))
      i.mullions.push({ id: l + '-tt', dir: 'h', axis: top, from: 0, to: W, cutLength: Math.round(W - 96), depth: 0 })
      var tw = Math.round(W - 96), th = Math.max(80, Math.round(top - 80))
      i.panes.push({ leafId: l, rect: { x: (W - tw) / 2, y: (top - th) / 2, w: tw, h: th }, w: tw, h: th, glassKey: e.glass, inSash: false })
      y0 = top; Hh = H - top
    }

    // bölme sınırları
    var xs = [0], acc = 0
    for (var k = 0; k < N; k++) { acc += wts[k]; xs.push(W * acc / sumW) }
    var big = N >= 3
    // sabit + sürme ölçüleri (orijinal Zv / qv sabitleri)
    var C = hs
      ? { mc: Math.round(Hh - 115), sy: 57, sh: Hh - 115, ins: big ? 12 : 20, fw: 94, fh: Hh - 130, tr: big ? 44 : 48, trMin: 80 }
      : INO
        ? { mc: Math.round(Hh - 74), sy: 37.5, sh: Hh - 75, ins: 0, fw: 85.5, fh: Hh - 90, tr: 36, trMin: 60 }
        : { mc: Math.round(Hh - 96), sy: 47, sh: Hh - 94, ins: big ? 7 : 11, fw: 96, fh: Hh - 126, tr: 36, trMin: 60 }
    var face = hs ? (t.faces.sash != null ? t.faces.sash : 119) : (t.faces.sash != null ? t.faces.sash : 78)
    var sid = 0

    // orta kayıt / stulp (HOK)
    for (var b = 1; b < N; b++) {
      var a1 = P[b - 1], a2 = P[b], x = xs[b]
      if (a1 === 'X' && a2 === 'X') {
        i.hoks.push({ leafId: l, x: x, y1: y0 + C.sy, y2: y0 + C.sy + C.sh, cutLength: Math.round(C.sh - 40) })
      } else {
        var ax = x
        if (INO) ax = a1 === 'O' ? x - 14.5 : x + 14.5
        i.mullions.push({ id: l + '-sm' + b, dir: 'v', axis: ax, from: y0, to: H, cutLength: C.mc, depth: 0 })
      }
    }
    // bölmeler
    var lever = false
    for (var j = 0; j < N; j++) {
      var x0 = xs[j], x1 = xs[j + 1], pw = x1 - x0
      if (P[j] === 'O') {
        var fw = Math.round(pw - C.fw), fh = Math.round(C.fh)
        i.panes.push({ leafId: l, rect: { x: x0 + (pw - fw) / 2, y: y0 + (Hh - fh) / 2, w: fw, h: fh }, w: fw, h: fh, glassKey: e.glass, inSash: false })
        continue
      }
      // sürme kanat: komşu sabite doğru kayar
      var L = j > 0 ? P[j - 1] : '', Rn = j < N - 1 ? P[j + 1] : ''
      var dir
      if (L === 'O') dir = -1
      else if (Rn === 'O') dir = 1
      else dir = (j % 2 === 0) ? 1 : -1
      var track = (L === 'X' || Rn === 'X') ? ((j % 2 === 0) ? 2 : 1) : 1
      var rect
      if (INO) {
        var ew = pw + 6
        rect = j === 0 ? { x: 37.5, y: y0 + C.sy, w: ew, h: C.sh }
          : j === N - 1 ? { x: W - 37.5 - ew, y: y0 + C.sy, w: ew, h: C.sh }
            : { x: x0 - 3, y: y0 + C.sy, w: ew, h: C.sh }
      } else {
        rect = { x: x0 + C.ins, y: y0 + C.sy, w: pw - C.ins * 2, h: C.sh }
      }
      var gw, gh
      if (hs) { gw = REH ? rect.w - face * 2 + 24 : rect.w - 198; gh = REH ? rect.h - face * 2 + 24 : rect.h - 198 }
      else if (INO) { gw = pw - 166; gh = Hh - 247 }
      else if (SLD) { gw = rect.w - face * 2 + 20; gh = rect.h - face * 2 + 20 }
      else { gw = rect.w - 156; gh = rect.h - 156 }
      gw = Math.round(gw); gh = Math.round(gh)
      var hinge = dir < 0 ? 'right' : 'left'
      var main = !lever && hinge === 'right'
      if (main) lever = true
      var travel = Math.max(C.trMin, Math.round(pw - C.tr))
      var si = i.sashes.length
      if (hs) {
        i.sashes.push({ leafId: l, rect: rect, door: true, role: 'doorSash', opening: 'liftslide', hinge: hinge, active: true, weld: false, face: face, handleMode: m, handleHeightMm: f, handleSide: hinge, handleStyle: 'lever', insideHandleType: 'lever', outsideHandleType: 'flush_pull', exteriorHandleStyle: 'flush_pull', slideDir: dir, slideTrack: track, slideTravelMm: travel })
      } else {
        var style = hinge === 'right' ? 'lever' : yS
        i.sashes.push({ leafId: l, rect: rect, door: false, role: 'winSash', opening: 'slide', hinge: hinge, active: hinge === 'right' ? true : yS !== 'none', weld: true, face: face, handleMode: m, handleHeightMm: f, handleSide: hinge, handleStyle: style, slideDir: dir, slideTrack: track, slideTravelMm: travel })
      }
      sid++
      i.panes.push({ leafId: l, rect: { x: rect.x + (rect.w - gw) / 2, y: rect.y + (rect.h - gh) / 2, w: gw, h: gh }, w: gw, h: gh, glassKey: e.glass, inSash: true, sashIndex: si })
    }
    return true
  }

  // ---------------------------------------------------------------- Şema A (1 sabit + 1 sürme): sürme bölmesi elle (v13.162)
  // Kullanıcı 12.12: "ortalı bölmüyor; sürme kanadını istediğim genişlikte yapabileyim". pos.slideSashW = sürme bölmesinin
  // ölçüsü (mm, çizimdeki ölçü: sürme tarafındaki kasa dış kenarından orta kayıt eksenine). Boşsa orijinal Zv / qv çizer
  // (fiyat birebir aynı). Formüller orijinal Zv / qv'nin aynısı; yalnız r/2 yerine sürme (S) ve sabit (F) yarıları.
  var SW_MIN = 400
  function slideW2(i, e, t, kind, k0) {
    var sc = e.slideScheme || '2_panel'
    if (sc !== '2_panel' && sc !== 'a_kc') return false
    var V = Number(e.slideSashW)
    if (!(V > 0)) return false
    var r = i.W, o = i.H, l = e.root.id, h = e.activeSide !== 'left'
    var hm = k0(e, 1050), m = hm.handleMode, f = hm.handleHeightMm
    var REH = (t.brand || '').toUpperCase().indexOf('REHAU') >= 0
    var hs = kind === 'hs', x = !hs && t.key === 'REHAU_INOVA', p = !hs && t.key === 'REHAU_SYNEGO_SLIDE'
    var S = x ? V - 14.5 : V
    if (S < SW_MIN || S > r - SW_MIN) {
      i.warnings.push('Sürme bölmesi ' + Math.round(V) + ' mm sığmıyor (en az ' + SW_MIN + ' mm sabit + ' + SW_MIN + ' mm sürme); en yakın ölçü alındı')
      S = Math.max(SW_MIN, Math.min(r - SW_MIN, S))
    }
    var F = r - S, tr = Math.min(S, F)
    var hw = e.root.kind === 'leaf' && e.root.hardware ? e.root.hardware : null
    var edges = { l: 'frame', t: 'frame', r: 'frame', b: 'frame' }
    if (hs) {
      var v = t.faces.sash != null ? t.faces.sash : 119
      i.leaves.push({ id: l, fill: 'sash', rect: { x: 0, y: 0, w: r, h: o }, edges: edges, hwQty: 1, hardwareKey: hw || (REH ? 'ROTO_HST_160KG' : 'HEBESCHIEBE_160KG'), handleMode: m, handleHeightMm: f })
      i.mullions.push({ id: l + '-m', dir: 'v', axis: h ? F : S, from: 0, to: o, cutLength: Math.round(o - 115), depth: 0 })
      var b = S - 40, T = o - 115, k = h ? { x: F + 20, y: 57, w: b, h: T } : { x: 20, y: 57, w: b, h: T }
      var g = Math.max(80, Math.round(tr - 48)), R = Math.round(F - 94), C = Math.round(o - 130), w = h ? (F - R) / 2 : S + (F - R) / 2
      i.panes.push({ leafId: l, rect: { x: w, y: (o - C) / 2, w: R, h: C }, w: R, h: C, glassKey: e.glass, inSash: false })
      var E = i.sashes.length
      i.sashes.push({ leafId: l, rect: k, door: true, role: 'doorSash', opening: 'liftslide', hinge: h ? 'right' : 'left', active: true, weld: false, face: v, handleMode: m, handleHeightMm: f, handleSide: h ? 'right' : 'left', handleStyle: 'lever', insideHandleType: 'lever', outsideHandleType: 'flush_pull', exteriorHandleStyle: 'flush_pull', slideDir: h ? -1 : 1, slideTrack: 1, slideTravelMm: g })
      var L = Math.round(REH ? b - v * 2 + 24 : S - 238), _ = Math.round(REH ? T - v * 2 + 24 : o - 274)
      i.panes.push({ leafId: l, rect: { x: k.x + (k.w - L) / 2, y: k.y + (k.h - _) / 2, w: L, h: _ }, w: L, h: _, glassKey: e.glass, inSash: true, sashIndex: E })
      return true
    }
    var y = e.slideLeftHandle && e.slideLeftHandle !== 'fixed' ? e.slideLeftHandle : 'flush_pull'
    var bf = t.faces.sash != null ? t.faces.sash : 78
    var Tm = (t.limits && t.limits.sashMaxHeight) || 2500, Wm = x ? 3000 : p ? 4500 : 6000
    if (r > Wm) i.warnings.push(t.brand + ' ' + t.shortName + ' maksimum genişlik ' + Wm + ' mm (Girilen: ' + r + ' mm)')
    if (o > Tm) i.warnings.push(t.brand + ' ' + t.shortName + ' maksimum yükseklik ' + Tm + ' mm (Girilen: ' + o + ' mm)')
    var HK = hw || (x ? 'REHAU_INOVA_PISTONLU' : REH ? 'REHAU_SYNEGO_SLIDE_SET' : 'THERMO_SLIDE_SET')
    i.leaves.push({ id: l, fill: 'sash', rect: { x: 0, y: 0, w: r, h: o }, edges: edges, hwQty: 1, hardwareKey: HK, handleMode: m, handleHeightMm: f })
    var Cx = x ? (h ? F - 14.5 : S + 14.5) : (h ? F : S), wc = Math.round(x ? o - 74 : o - 96)
    i.mullions.push({ id: l + '-tm1', dir: 'v', axis: Cx, from: 0, to: o, cutLength: wc, depth: 0 })
    var Ew = x ? S + 6 : S - 22, Lh = x ? o - 75 : o - 94, yy = x ? 37.5 : 47
    var A = x ? (h ? { x: r - 37.5 - Ew, y: yy, w: Ew, h: Lh } : { x: 37.5, y: yy, w: Ew, h: Lh }) : (h ? { x: F + 11, y: yy, w: Ew, h: Lh } : { x: 11, y: yy, w: Ew, h: Lh })
    var jt = Math.max(80, Math.round(tr - 36)), O = Math.round(x ? F - 85.5 : F - 96), I = Math.round(x ? o - 90 : o - 126), U = h ? (Cx - O) / 2 : Cx + (r - Cx - O) / 2
    i.panes.push({ leafId: l, rect: { x: U, y: (o - I) / 2, w: O, h: I }, w: O, h: I, glassKey: e.glass, inSash: false })
    var se = i.sashes.length
    i.sashes.push({ leafId: l, rect: A, door: false, role: 'winSash', opening: 'slide', hinge: h ? 'right' : 'left', active: h ? true : y !== 'none', weld: true, face: bf, handleMode: m, handleHeightMm: f, handleSide: h ? 'right' : 'left', handleStyle: h ? 'lever' : y, slideDir: h ? -1 : 1, slideTrack: 1, slideTravelMm: jt })
    var J = Math.round(x ? S - 166 : p ? Ew - bf * 2 + 20 : Ew - 156), he = Math.round(x ? o - 247 : p ? Lh - bf * 2 + 20 : Lh - 156)
    i.panes.push({ leafId: l, rect: { x: A.x + (A.w - J) / 2, y: A.y + (A.h - he) / 2, w: J, h: he }, w: J, h: he, glassKey: e.glass, inSash: true, sashIndex: se })
    return true
  }
  // orijinal Şema A'da sürme bölmesinin çizimdeki ölçüsü (INOVA orta kayıt 14,5 mm kayık)
  function slideW2Def(pos, seriesKey) {
    var r = Math.max(200, Math.round(pos.width || 1000))
    return seriesKey === 'REHAU_INOVA' ? r / 2 + 14.5 : r / 2
  }

  // ---------------------------------------------------------------- poz açıklaması (teklif metni) — yalnız yeni şemalar
  function slideTitle(pos, geo, brandName) {
    if (!isNew(pos, pos.series)) return ''
    var id = pos.slideScheme, lay = LAY[id]
    var ts = geo.kind === 'thermoslide', hs = geo.kind === 'liftslide'
    if (!ts && !hs) return ''
    var m = brandName || (hs ? 'Hebeschiebe' : 'Yalıtımlı Sürme')
    var hv = pos.series === 'THERMO_SLIDE_770' ? ' · 4mm Havalandırma' : ''
    if (lay.same) return m + ' 2 Bölmeli (1 Sabit + 1 Yalıtımlı Sürme' + hv + ') · Kaleido Cover'
    var mv = hs ? 'Kaldır-Sür' : 'Yalıtımlı Sürme'
    var P = panels(pos, lay)
    var parts = P.split('').map(function (c) { return c === 'X' ? mv : 'Sabit' })
    var s = m + ' ' + P.length + ' Bölmeli (' + parts.join(' + ') + hv + ')'
    if (lay.top) s += ' + Üst Sabit'
    return s
  }

  // ---------------------------------------------------------------- sağ panel: şema seçici (A ve C üstte, diğerleri altta)
  var BTN = 'rounded-lg border py-1.5 text-[11px] font-semibold '
  var ON = 'border-brand-400 bg-brand-600 text-white', OFF = 'border-ink-800 bg-ink-900 text-ink-300'
  function schemeUI(n, ke, Qe, It) {
    var l = list(Qe && Qe.key)
    if (!l) return null
    var cur = ke.slideScheme || '2_panel'
    if (!find(Qe.key, cur)) cur = '2_panel'
    var pick = function (id) {
      var ch = { slideScheme: id }
      if (MINW[id] && ke.width < MINW[id]) ch.width = MINW[id]
      It(ch)
    }
    var main = l.filter(function (s) { return s[0] === '2_panel' || s[0] === '4_panel' })
    var other = l.filter(function (s) { return s[0] !== '2_panel' && s[0] !== '4_panel' })
    var top = n.jsx('div', {
      className: 'grid grid-cols-2 gap-1.5',
      children: main.map(function (s) {
        return n.jsxs('button', {
          type: 'button', onClick: function () { pick(s[0]) }, title: s[2],
          className: BTN + (cur === s[0] ? ON : OFF),
          children: [s[1], n.jsx('span', { className: 'ozk-sch-sub', children: s[0] === '2_panel' ? '▢ ⇆' : '▢ ⇆ ⇆ ▢' })],
        }, s[0])
      }),
    })
    var kids = [top]
    if (other.length) {
      kids.push(n.jsxs('div', {
        className: 'ozk-sch-more',
        children: [
          n.jsx('div', { className: 'ozk-sch-h', children: 'Diğer şemalar' }),
          other.map(function (s) {
            var lay = LAY[s[0]]
            return n.jsxs('button', {
              type: 'button', onClick: function () { pick(s[0]) },
              className: 'ozk-sch-row' + (cur === s[0] ? ' on' : ''),
              children: [
                n.jsx('b', { children: s[1] }),
                n.jsx('span', { className: 'ozk-sch-pic', children: lay.same ? '▢ ⇆' : pict(lay.p) + (lay.top ? ' ⤒' : '') }),
                n.jsx('small', { children: s[2] }),
              ],
            }, s[0])
          }),
        ],
      }, 'more'))
    }
    var lay = LAY[cur]
    if (cur === '2_panel' || cur === 'a_kc') {
      // v13.162: sürme bölmesi elle (boş = fabrika ölçüsü)
      var sw = Number(ke.slideSashW) > 0 ? Math.round(Number(ke.slideSashW) * 10) / 10 : ''
      var def = slideW2Def(ke, Qe.key)
      var commit = function (ev) {
        var v = Number(String(ev.target.value).replace(',', '.'))
        var cur2 = Number(ke.slideSashW) > 0 ? Number(ke.slideSashW) : 0
        if (!(v > 0)) { if (cur2) It({ slideSashW: null }); return }
        if (Math.abs(v - cur2) > 0.01) It({ slideSashW: v })
      }
      kids.push(n.jsxs('div', {
        className: 'ozk-sch-inp ozk-sw2', children: [
          n.jsx('span', { children: 'Sürme bölmesi (mm) · boş = standart' }),
          n.jsx('input', {
            type: 'number', min: SW_MIN, step: 1, defaultValue: sw, placeholder: String(Math.round(def)),
            onBlur: commit, onKeyDown: function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); commit(ev) } },
          }, 'sw-' + sw + '-' + ke.width),
          n.jsxs('div', {
            className: 'grid grid-cols-2 gap-1.5', children: [
              n.jsx('button', { type: 'button', onClick: function () { It({ slideSashW: Math.max(200, Math.round(ke.width || 1000)) / 2 }) }, className: 'rounded-lg border py-1 text-[11px] border-ink-800 bg-ink-900 text-ink-300', title: 'Orta kayıt tam ortada: iki bölme eşit', children: 'Ortadan böl' }),
              n.jsx('button', { type: 'button', onClick: function () { It({ slideSashW: null }) }, className: 'rounded-lg border py-1 text-[11px] border-ink-800 bg-ink-900 text-ink-300', title: 'Fabrika ölçüsü', children: 'Standart' }),
            ],
          }),
        ],
      }, 'sw2'))
    }
    if (lay && lay.mir) {
      kids.push(n.jsxs('div', {
        className: 'grid grid-cols-2 gap-1.5', children: [
          n.jsx('button', { type: 'button', onClick: function () { It({ activeSide: 'right' }) }, className: 'rounded-lg border py-1 text-[11px] ' + ((ke.activeSide || 'right') === 'right' ? 'border-gold-400 bg-gold-500/20 text-gold-300' : 'border-ink-800 bg-ink-900 text-ink-400'), children: 'Sürme sağda' }),
          n.jsx('button', { type: 'button', onClick: function () { It({ activeSide: 'left' }) }, className: 'rounded-lg border py-1 text-[11px] ' + (ke.activeSide === 'left' ? 'border-gold-400 bg-gold-500/20 text-gold-300' : 'border-ink-800 bg-ink-900 text-ink-400'), children: 'Sürme solda' }),
        ],
      }, 'mir'))
    }
    if (lay && lay.top) {
      kids.push(n.jsxs('label', {
        className: 'ozk-sch-inp', children: [
          n.jsx('span', { children: 'Üst sabit yüksekliği (mm)' }),
          n.jsx('input', { type: 'number', min: 250, step: 10, value: Math.round(Number(ke.slideTopMm) || 400), onChange: function (ev) { var v = Number(ev.target.value); if (v > 0) It({ slideTopMm: v }) } }),
        ],
      }, 'top'))
    }
    var s = find(Qe.key, cur)
    if (s) {
      var note = s[2] + (s[3] ? ' · Fabrika: ' + s[3] : '')
      if (s[4]) note += ' · ' + s[4]
      if (lay && lay.same) note += ' · Kaleido Cover kapak fiyatı teklife ayrıca eklenmeli'
      kids.push(n.jsx('div', { className: 'ozk-sch-note', children: note }, 'note'))
    }
    return n.jsx('div', { className: 'space-y-1.5', children: kids })
  }

  // ---------------------------------------------------------------- seri seçici: kartın altında şema düğmeleri
  var pend = null
  function seriesCard(n, card, p, presetId, onPick) {
    var l = SCH[p.key] || (p.kind === 'slide2' ? SLIDE2 : null)
    if (!l) return card
    return n.jsxs('div', {
      className: 'ozk-sch-card',
      children: [card, n.jsx('div', {
        className: 'ozk-sch-chips',
        children: l.map(function (s) {
          var lay = LAY[s[0]]
          var main = s[0] === '2_panel' || s[0] === '4_panel'
          return n.jsx('button', {
            type: 'button', title: s[2],
            className: 'ozk-sch-chip' + (main ? ' main' : ''),
            onClick: function () { pend = { series: p.key, scheme: s[0] }; onPick(presetId, p.key) },
            children: s[1] + (lay && !lay.same ? ' · ' + pict(lay.p) : s[0] === '4_panel' ? ' · ▢ ⇆ ⇆ ▢' : s[0] === '2_panel' ? ' · ▢ ⇆' : ''),
          }, s[0])
        }),
      })],
    }, p.key)
  }
  // yeni poz oluşturulurken seçilen şema
  function takeScheme(ut) {
    var q = pend
    pend = null
    if (!q || !ut || q.series !== ut.series) return
    ut.slideScheme = q.scheme
    if (MINW[q.scheme] && ut.width < MINW[q.scheme]) ut.width = MINW[q.scheme]
    var s = find(ut.series, q.scheme)
    if (s && q.scheme !== '2_panel' && ut.title) ut.title = ut.title.replace(/ #(\d+)$/, ' · ' + s[1] + ' #$1')
  }

  // ---------------------------------------------------------------- yeni poz ızgarası: ana / ara başlıklar
  var GROUPS = [
    ['Pencereler', ['single', 'hok', 'triple', 'transom']],
    ['Kapılar', ['door', 'pvc_panel_door', 'alu_panel_door', 'coupled_door_win']],
    ['Sürme Sistemler', ['slide', 'thermoslide', 'hs']],
  ]
  function presetRows(O2) {
    var out = [], used = {}
    GROUPS.forEach(function (g) {
      var items = O2.filter(function (o) { return g[1].indexOf(o.id) >= 0 })
      if (!items.length) return
      out.push({ __h: g[0] })
      items.forEach(function (o) { used[o.id] = 1; out.push(o) })
    })
    var rest = O2.filter(function (o) { return !used[o.id] })
    if (rest.length) { out.push({ __h: 'Diğer' }); out = out.concat(rest) }
    return out
  }

  // ---------------------------------------------------------------- "Ekle": son seçilen profille devam (kullanıcı 07.12)
  // Seri seçicide seçilen profil hatırlanır (localStorage ozk.lastAdd); "Ekle" artık seçiciyi açmadan aynı profilden
  // yeni poz ekler. Yanındaki küçük ⇄ düğmesi seçiciyi açar, yeni seçim hatırlanır. Pencere/kapı şablonundan
  // (HOK, kapı…) seçilen profil "Ekle"de tek kanat pencere olarak devam eder; sürme serisinde aynı sürme tipi.
  // Fiyat ve çizim, seçicide aynı seriye tıklamakla birebir aynıdır (aynı oluşturma fonksiyonu çağrılır).
  var LK = 'ozk.lastAdd'
  var CASE = { single: 1, hok: 1, triple: 1, transom: 1, door: 1, pvc_panel_door: 1, coupled_door_win: 1 }
  function lastAdd() {
    try {
      var o = JSON.parse(localStorage.getItem(LK) || 'null')
      if (!o || !o.series || !o.preset) return null
      var app = OZ.app && OZ.app(), cat = app && app.getCatalog && app.getCatalog()
      var se = cat && cat.series && cat.series[o.series]
      if (cat && cat.series && !se) return null
      o.name = se ? String(se.shortName || se.name || o.series).split(' (')[0] : o.series
      o.brand = se ? String(se.brand || '') : ''
      return o
    } catch (e) {
      return null
    }
  }
  function noteAdd(preset, ut) {
    if (!ut || !ut.series || preset === 'alu_panel_door' || ut.series === 'ALU_PANEL_86') return
    try {
      localStorage.setItem(LK, JSON.stringify({ preset: CASE[preset] ? 'single' : preset, series: ut.series, scheme: CASE[preset] ? '' : ut.slideScheme || '' }))
    } catch (e) {}
  }
  // Sağ paneldeki "Profil Serisi" değişikliği de son seçilen profil sayılır (kullanıcı 07.12: "bütün profillerde aynı
  // olması lazım"). Açılır seri → tek kanat; sürme serisi → kendi sürme tipi (şema yeni seride varsa korunur).
  var KIND = { slide2: 'slide', thermoslide: 'thermoslide', liftslide: 'hs' }
  function noteSeries(pos, key) {
    try {
      var app = OZ.app && OZ.app(), cat = app && app.getCatalog && app.getCatalog()
      var se = cat && cat.series && cat.series[key]
      if (!se || se.isAluPanelDoor || key === 'ALU_PANEL_86') return
      var pr = KIND[se.kind] || (se.kind === 'casement' ? 'single' : '')
      if (!pr) return
      var sc = pr !== 'single' && pos && pos.slideScheme && find(key, pos.slideScheme) ? pos.slideScheme : ''
      localStorage.setItem(LK, JSON.stringify({ preset: pr, series: key, scheme: sc }))
    } catch (e) {}
  }
  function quickAdd(create) {
    if (OZ.isRO && OZ.isRO()) return false
    var o = lastAdd()
    if (!o || typeof create !== 'function') return false
    if (o.scheme) pend = { series: o.series, scheme: o.scheme }
    create(o.preset, o.series)
    return true
  }
  function quickAddTitle() {
    var o = lastAdd()
    return o ? 'Yeni poz: ' + (o.brand ? o.brand + ' ' : '') + o.name + (o.scheme && o.scheme !== '2_panel' ? ' · ' + ((find(o.series, o.scheme) || [])[1] || '') : '') + ' (son seçilen profil) — profili değiştirmek için ⇄' : 'Yeni Poz Ekle (REHAU / ADOPEN seçimi)'
  }
  function addSwitch(n, open) {
    var o = lastAdd()
    if (!o) return null
    return n.jsx('button', {
      type: 'button', onClick: open, 'data-ozk-addswitch': '1',
      title: 'Profili değiştir — şu an: ' + (o.brand ? o.brand + ' ' : '') + o.name,
      className: 'ozk-addswitch flex h-7 items-center gap-0.5 rounded-md border border-brand-500/50 bg-brand-600/15 px-1.5 text-[10px] font-semibold text-brand-200 hover:bg-brand-600/30',
      children: ['⇄ ', n.jsx('span', { className: 'ozk-addswitch-n', children: o.name })],
    }, 'ozk-addswitch')
  }

  // ---------------------------------------------------------------- "Kaydet · Sonraki poz" + ölçü yazısına tıkla (kullanıcı 13.12)
  // Çizimin üst satırında ("Birimler: … + Alta" yanında) düğme: proje kaydedilir, soldaki Ekle ile aynı yoldan
  // (son seçilen profil; yoksa profil seçici) yeni poz açılır. Çizimdeki toplam genişlik / yükseklik yazısına
  // tıklanınca yerinde ölçü kutusu açılır; değer sağ paneldeki Genişlik / Yükseklik kutusuyla aynı işlevle yazılır.
  function nextPose() {
    var A = OZ.ae
    if (!A) return OZ.toast && OZ.toast('Çizim hazırlanıyor…')
    if (OZ.isRO && OZ.isRO()) return OZ.roBlock && OZ.roBlock()
    try {
      OZ.saveNow && OZ.saveNow()
    } catch (e) {}
    if (!quickAdd(A.create)) A.pick('single')
  }
  function nextBtn(n) {
    var o = lastAdd()
    return n.jsx('button', {
      type: 'button', onClick: nextPose, 'data-ozk-next': '1',
      title: 'Kaydet ve sonraki poza geç — ' + (o ? 'yeni poz: ' + (o.brand ? o.brand + ' ' : '') + o.name + ' (son seçilen profil)' : 'profil seçilir'),
      className: 'ozk-next ml-1 flex items-center gap-1 rounded-md border border-amber-400/60 bg-amber-500/25 px-2 py-0.5 font-bold text-amber-100 hover:bg-amber-500/40',
      children: '✓ Kaydet · Sonraki poz ›',
    }, 'ozk-next')
  }
  function parseLen(s, u) {
    if (u === 'in' && OZ.isFeet && OZ.isFeet() && OZ.inchParse) return +OZ.inchParse(s) // v13.206 feet: 5'-3 1/2"
    s = String(s || '').replace(/["”″]|in(ch)?$/gi, ' ').replace(',', '.').trim()
    if (!s) return NaN
    var v = NaN, m
    if (u === 'in') {
      if ((m = s.match(/^(\d+(?:\.\d+)?)?[\s-]*(?:(\d+)\s*\/\s*(\d+))?$/)) && (m[1] || m[2])) v = (+m[1] || 0) + (m[2] ? +m[2] / +m[3] : 0)
      return v * 25.4
    }
    v = +s.replace(/\s*(mm|cm)$/i, '')
    return u === 'cm' ? v * 10 : v
  }
  function usSym() {
    return OZ.isFeet && OZ.isFeet() ? 'ft' : '″'
  }
  var dimBox = null
  function dimClose() {
    if (dimBox) dimBox.remove()
    dimBox = null
  }
  function dimEdit(el) {
    var A = OZ.ae
    if (!A) return OZ.toast && OZ.toast('Çizim hazırlanıyor…')
    if (OZ.isRO && OZ.isRO()) return OZ.roBlock && OZ.roBlock()
    var d = String(el.getAttribute('data-ozk-dim') || '').match(/^(c?)([wh]):([\d.]+)$/)
    if (!d) return
    // v13.194 birleşik pozda da toplam ölçü yazılır (kullanıcı 16.12): fark ana birime eklenir (diğer birimler aynı kalır)
    var pos = A.list && A.list[A.idx]
    if (!pos || pos.id !== el.getAttribute('data-ozk-pid')) return OZ.toast && OZ.toast('Önce bu pozu seç')
    var key = d[2] === 'w' ? 'width' : 'height', shown = +d[3]
    var g = el.parentNode, tx = g && g.querySelector && g.querySelector('text[data-ozk-dim]')
    var lbl = String((tx || el).textContent || '').trim()
    var u = /cm$/.test(lbl) ? 'cm' : /mm$/.test(lbl) ? 'mm' : 'in'
    dimClose()
    var r = el.getBoundingClientRect()
    var box = (dimBox = document.createElement('div'))
    box.className = 'ozk-dimedit'
    box.style.cssText = 'position:fixed;z-index:2147483000;left:' + Math.max(4, r.left + r.width / 2 - 78) + 'px;top:' + Math.max(4, r.top + r.height / 2 - 20) + 'px'
    box.innerHTML = '<input inputmode="decimal" autocomplete="off" aria-label="' + (key === 'width' ? 'Genişlik' : 'Yükseklik') + '"><span>' + (u === 'in' ? usSym() : u) + '</span>'
    document.body.appendChild(box)
    var inp = box.querySelector('input')
    inp.value = u === 'in' ? lbl.replace(/["”″]\s*$/g, '').replace(/["”″]/g, '').trim() : lbl.replace(/\s*(mm|cm)$/, '')
    var v0 = inp.value
    var done = false
    function apply() {
      if (done) return
      done = true
      if (inp.value.trim() === v0.trim()) return dimClose() // değiştirilmedi (inç kesri yuvarlaması ölçüyü oynatmasın)
      var mm = parseLen(inp.value, u)
      dimClose()
      if (!isFinite(mm) || mm <= 0) return
      // gösterilen toplam = saklanan ölçü + (panjur kutusu / kasa yükseltmesi "ölçüye ekle" ise onlar): fark korunur
      var nv = Math.round(((+pos[key] || 0) + (mm - shown)) * 10) / 10
      if (Math.abs(mm - shown) < 0.05) return
      if (nv < 200) return OZ.toast && OZ.toast('Ölçü çok küçük (en az 200 mm)')
      var p = {}
      p[key] = nv
      // birleşik pozda seçili birim üst / yan birim olabilir: ölçü her zaman ana birime (pozun kendisine) yazılır
      if (A.upd && (pos.coupledUnits || []).length) A.upd(A.idx, function (x) { return Object.assign({}, x, p) })
      else A.patch(p)
    }
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); apply() }
      else if (e.key === 'Tab') { e.preventDefault(); dimTab(el, e.shiftKey, apply) }
      else if (e.key === 'Escape') { done = true; dimClose() }
      e.stopPropagation()
    })
    inp.addEventListener('blur', apply)
    setTimeout(function () {
      inp.focus()
      inp.select()
    }, 0)
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest && ev.target.closest('[data-ozk-dim]')
    if (!t) return
    ev.stopPropagation()
    ev.preventDefault()
    dimEdit(t)
  }, true)
  // v13.194 çizimdeki ölçü kutusunda Tab = kaydet + sıradaki ölçü (kullanıcı 16.12: "buralara da tab basınca diğer ölçü girme yerine atsın"):
  // sıra toplam genişlik → toplam yükseklik → birim ölçüleri (çizimdeki sırayla); Shift+Tab geri. Ölçü değişince çizim yeniden çizildiği
  // için sıradaki yazı anahtarıyla (tür + yön + birim) yeniden bulunur.
  function dimKey(e) {
    if (e.hasAttribute('data-ozk-dim')) return 'd' + String(e.getAttribute('data-ozk-dim')).replace(/^c/, '').charAt(0)
    return 'u' + String(e.getAttribute('data-ozk-cu') || '').split(':').slice(0, 2).join(':')
  }
  function dimList(pid) {
    var seen = {}, d = [], u = []
    Array.prototype.forEach.call(document.querySelectorAll('[data-ozk-dim],[data-ozk-cu]'), function (e) {
      if (e.getAttribute('data-ozk-pid') !== pid) return
      var r = e.getBoundingClientRect()
      if (!(r.width > 0)) return
      var k = dimKey(e)
      if (seen[k]) return
      seen[k] = 1
      ;(k.charAt(0) === 'd' ? d : u).push({ k: k, el: e })
    })
    d.sort(function (a, b) { return a.k < b.k ? 1 : -1 }) // dw, dh
    return d.concat(u)
  }
  function dimTab(el, back, apply) {
    var pid = el.getAttribute('data-ozk-pid'), L = dimList(pid), k = dimKey(el)
    var i = L.findIndex(function (x) { return x.k === k })
    var nk = L.length > 1 && i >= 0 ? L[(i + (back ? L.length - 1 : 1)) % L.length].k : null
    apply()
    if (!nk) return
    setTimeout(function () {
      var t = dimList(pid).filter(function (x) { return x.k === nk })[0]
      if (t) (t.k.charAt(0) === 'd' ? dimEdit : cuEdit)(t.el)
    }, 140)
  }
  // v13.194 birleşik pozda birim ölçüsü (sağdaki B2 / Ana yükseklik zinciri, alttaki birim genişlikleri) tıklanınca o birimin
  // ölçüsü yazılır (kullanıcı 16.12). Gösterilen = birimin toplam ölçüsü (panjur kutusu / "ölçüye ekle" yükseltme dahil) → fark korunur.
  function cuEdit(el) {
    var A = OZ.ae
    if (!A) return OZ.toast && OZ.toast('Çizim hazırlanıyor…')
    if (OZ.isRO && OZ.isRO()) return OZ.roBlock && OZ.roBlock()
    var d = String(el.getAttribute('data-ozk-cu') || '').match(/^([wh]):(\d+):([\d.]+)$/)
    if (!d) return
    var pos = A.list && A.list[A.idx]
    if (!pos || pos.id !== el.getAttribute('data-ozk-pid')) return OZ.toast && OZ.toast('Önce bu pozu seç')
    var key = d[1] === 'w' ? 'width' : 'height', ui = +d[2], shown = +d[3]
    var cus = pos.coupledUnits || [], unit = ui === 0 ? pos : cus[ui - 1]
    if (!unit) return
    var u = document.documentElement.hasAttribute('data-ozk-inch') ? 'in' : 'mm'
    var lbl = String(el.textContent || '').trim()
    dimClose()
    var r = el.getBoundingClientRect()
    var box = (dimBox = document.createElement('div'))
    box.className = 'ozk-dimedit'
    box.style.cssText = 'position:fixed;z-index:2147483000;left:' + Math.max(4, r.left + r.width / 2 - 78) + 'px;top:' + Math.max(4, r.top + r.height / 2 - 20) + 'px'
    box.innerHTML = '<input inputmode="decimal" autocomplete="off" aria-label="' + (ui ? 'B' + (ui + 1) : 'Ana birim') + ' ' + (key === 'width' ? 'genişlik' : 'yükseklik') + '"><span>' + (u === 'in' ? usSym() : 'mm') + '</span>'
    document.body.appendChild(box)
    var inp = box.querySelector('input')
    inp.value = u === 'in' ? lbl.replace(/["”″]/g, '').trim() : String(Math.round(shown))
    var v0 = inp.value, done = false
    function apply() {
      if (done) return
      done = true
      if (inp.value.trim() === v0.trim()) return dimClose()
      var mm = parseLen(inp.value, u)
      dimClose()
      if (!isFinite(mm) || mm <= 0 || Math.abs(mm - shown) < 0.05) return
      var nv = Math.round(((+unit[key] || 0) + (mm - shown)) * 10) / 10
      var min = ui ? 100 : 200
      if (nv < min) return OZ.toast && OZ.toast('Ölçü çok küçük (en az ' + min + ' mm)')
      var o = {}
      o[key] = nv
      if (!A.upd) return OZ.toast && OZ.toast('Çizim hazırlanıyor…')
      // poza (ana birim) ya da birleşik birime yazılır; seçili birim hangisi olursa olsun
      A.upd(A.idx, function (x) {
        if (ui === 0) return Object.assign({}, x, o)
        var nc = (x.coupledUnits || []).slice()
        if (!nc[ui - 1]) return x
        nc[ui - 1] = Object.assign({}, nc[ui - 1], o)
        return Object.assign({}, x, { coupledUnits: nc })
      })
    }
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); apply() }
      else if (e.key === 'Tab') { e.preventDefault(); dimTab(el, e.shiftKey, apply) }
      else if (e.key === 'Escape') { done = true; dimClose() }
      e.stopPropagation()
    })
    inp.addEventListener('blur', apply)
    setTimeout(function () {
      inp.focus()
      inp.select()
    }, 0)
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest && ev.target.closest('[data-ozk-cu]')
    if (!t) return
    ev.stopPropagation()
    ev.preventDefault()
    cuEdit(t)
  }, true)
  if (!document.getElementById('ozk-dimedit-css')) {
    var st = document.createElement('style')
    st.id = 'ozk-dimedit-css'
    st.textContent = '[data-ozk-dim],[data-ozk-cu]{cursor:text}[data-ozk-dim]:hover,[data-ozk-cu]:hover{filter:brightness(1.35)}[data-ozk-cu]{text-decoration:underline dotted}' +
      '.ozk-dimedit{display:flex;align-items:center;gap:4px;padding:4px 8px;border-radius:10px;background:#0f1520;border:2px solid #f0c462;box-shadow:0 6px 24px rgba(0,0,0,.45)}' +
      '.ozk-dimedit input{width:110px;height:30px;border:0;outline:0;background:transparent;color:#fff;font:700 16px "JetBrains Mono",monospace;text-align:right}' +
      '.ozk-dimedit span{color:#f0c462;font:700 13px "JetBrains Mono",monospace}' +
      '@media print{.ozk-dimedit{display:none}[data-ozk-dim]{cursor:auto;filter:none}}'
    ;(document.head || document.documentElement).appendChild(st)
  }

  // Poz değişince (Ekle, Kaydet · Sonraki poz, soldan poz seçimi, seçiciden yeni poz) imleç Genişlik kutusuna gelir;
  // Genişlik'te Enter → Yükseklik (kullanıcı 13.12: "direkt ölçü girme kutusuna atsın, tıkır tıkır girmeye devam edeyim").
  function dimInput(lbl) {
    var els = document.querySelectorAll('#root label')
    for (var i = 0; i < els.length; i++) {
      var e = els[i]
      if (String(e.textContent || '').trim() !== lbl) continue
      var box = e.parentElement
      for (var k = 0; k < 3 && box; k++, box = box.parentElement) {
        var inp = box.querySelector('input:not([type=checkbox]):not([type=radio])')
        if (inp && inp.offsetParent) return inp
      }
    }
    return null
  }
  var aeLast = null, focusT = 0
  function focusW(n) {
    clearTimeout(focusT)
    focusT = setTimeout(function () {
      if (document.documentElement.hasAttribute('data-ozk-saha') || document.querySelector('[role=dialog], .fixed.inset-0')) {
        if ((n || 0) < 20) focusW((n || 0) + 1) // profil seçici açıksa kapanınca
        return
      }
      var a = document.activeElement
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#root')) return
      var w = dimInput('Genişlik (W)')
      if (!w) return
      try {
        w.focus({ preventScroll: false })
        w.select()
      } catch (e) {}
    }, 250)
  }
  OZ.onAe = function (o) {
    var k = (o && o.list && o.list[o.idx] && o.list[o.idx].id) || ''
    if (aeLast !== null && k && k !== aeLast) focusW()
    aeLast = k
  }
  document.addEventListener('keydown', function (e) {
    if (!e.target || e.target.tagName !== 'INPUT') return
    // Tab da Enter gibi (kullanıcı 16.12: "ölçü girdikten sonra tab'a bastığımızda enter işlevi gibi bir sonraki ölçüye atsın,
    // en ölçüsünden boy ölçüsüne"): Genişlik'te Tab → kutunun kendi Enter'ı (ölçü işlenir) + imleç Yükseklik'e. Shift+Tab olağan.
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (e.target !== dimInput('Genişlik (W)') || !dimInput('Yükseklik (H)')) return
      e.preventDefault()
      e.stopPropagation()
      e.target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }))
      return
    }
    if (e.key !== 'Enter') return
    var w = dimInput('Genişlik (W)')
    if (e.target !== w) return
    var h = dimInput('Yükseklik (H)')
    if (!h) return
    setTimeout(function () {
      try {
        h.focus()
        h.select()
      } catch (er) {}
    }, 30)
  }, true)

  // ---------------------------------------------------------------- Orta kayıt araç çubuğu (kullanıcı 14.12, ABT örneği)
  // "Birimler: … ⧉ Çoğalt" satırında: ｜ Dikey kayıt + · — Yatay kayıt + · ⇔ Eşitle (Ctrl+Q) · ✕ Kaydı kaldır.
  // Hesap ozk-visual.js mlAdd / mlEqual / mlSeg / mlDel (programın bölme ağacı); değişiklik programın kendi güncelleme
  // işleviyle (geri al dahil) yazılır. b = { pos, sel (seçili bölme), upd (ağaç güncelle), toast, casement }.
  var ML = null
  function mlRun(fn) {
    var b = ML
    if (!b || !b.pos) return
    if (OZ.isRO && OZ.isRO()) return OZ.roBlock && OZ.roBlock()
    if (!b.casement) return b.toast && b.toast('Sürme sistemlerde orta kayıt şemadan gelir', 'info')
    var r = fn(b)
    if (!r) return
    if (r.err) return b.toast && b.toast(r.err, 'info')
    b.upd(function () {
      return r.root
    })
    r.msg && b.toast && b.toast(r.msg, 'success')
  }
  function mlAddK(dir) {
    return function (e) {
      var whole = !!(e && e.shiftKey)
      mlRun(function (b) {
        var mt = OZ.mtSel ? OZ.mtSel() : 'fixed'
        return OZ.mlAdd(b.pos, b.sel && b.sel.id, dir, whole, mt === 'hok' ? 'fixed' : mt)
      })
    }
  }
  function mlEq() {
    mlRun(function (b) {
      return OZ.mlEqual(b.pos)
    })
  }
  function mlDelK() {
    mlRun(function (b) {
      return OZ.mlDel(b.pos, b.sel && b.sel.id)
    })
  }
  function mlBar(n, b) {
    ML = b
    if (!b || !b.casement || !OZ.mlAdd) return null
    var cls = 'ozk-mlb flex items-center gap-0.5 rounded border px-1.5 py-0.5 font-semibold '
    var gold = cls + 'border-amber-400/50 bg-amber-500/15 text-amber-100 hover:bg-amber-500/30'
    var hasP = !!(b.sel && b.pos && OZ.mlParent && OZ.mlParent(b.pos.root, b.sel.id))
    var cnt = 0
    ;(function walk(x) {
      if (x && x.kind === 'split' && x.children) {
        cnt += x.children.length - 1
        x.children.forEach(function (c) { walk(c.field) })
      }
    })(b.pos && b.pos.root)
    return n.jsxs('span', {
      'data-ozk-mlbar': '1',
      className: 'ozk-mlbar ml-1 flex flex-wrap items-center gap-1',
      children: [
        n.jsx('button', { type: 'button', onClick: mlAddK('v'), 'data-ozk-ml': 'v', className: gold,
          title: 'Dikey orta kayıt at: seçili bölme eşit ikiye bölünür; bölme zaten dikey kayıtlarla bölünmüşse kayıt sayısı bir artar ve hepsi eşit aralıklı olur. Shift + tık: bütün kasaya.',
          children: '｜ Dikey kayıt +' }, 'v'),
        n.jsx('button', { type: 'button', onClick: mlAddK('h'), 'data-ozk-ml': 'h', className: gold,
          title: 'Yatay orta kayıt at: seçili bölme eşit ikiye bölünür; bölme zaten yatay kayıtlarla bölünmüşse kayıt sayısı bir artar ve hepsi eşit aralıklı olur. Shift + tık: bütün kasaya.',
          children: '— Yatay kayıt +' }, 'h'),
        n.jsx('button', { type: 'button', onClick: mlEq, 'data-ozk-ml': 'eq', disabled: !cnt,
          className: cls + 'border-ink-800 bg-ink-900 text-ink-200 hover:bg-ink-800 hover:text-white disabled:opacity-30',
          title: 'Bütün orta kayıtları kasa içinde eşit aralıklı yap (Ctrl+Q). Bölme ölçüsünü değiştirmek için çizimin altındaki / solundaki ölçüye tıkla.',
          children: '⇔ Eşitle · Ctrl+Q' }, 'eq'),
        n.jsx('button', { type: 'button', onClick: mlDelK, 'data-ozk-ml': 'del', disabled: !hasP,
          className: cls + 'border-rose-800/60 bg-rose-950/40 text-rose-200 hover:bg-rose-900/50 disabled:opacity-30',
          title: 'Seçili bölmenin sağındaki / altındaki orta kaydı kaldır (son bölmede solundaki / üstündeki); iki bölme birleşir',
          children: '✕ Kaydı kaldır' }, 'del'),
      ],
    }, 'ozk-mlbar')
  }
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || String(e.key || '').toLowerCase() !== 'q') return
    var t = e.target
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return
    var bar = document.querySelector('[data-ozk-mlbar]')
    if (!bar || !bar.offsetParent || !ML) return // yalnız çizim ekranında
    e.preventDefault()
    e.stopPropagation()
    mlEq()
  }, true)
  // Çizimdeki bölme ölçüsüne (data-ozk-seg = yön:başlangıç:bitiş mm, kasa dış kenarından) tıkla → yerinde kutu
  function segEdit(el) {
    var b = ML
    if (!b || !b.pos) return OZ.toast && OZ.toast('Çizim hazırlanıyor…')
    if (OZ.isRO && OZ.isRO()) return OZ.roBlock && OZ.roBlock()
    var d = String(el.getAttribute('data-ozk-seg') || '').match(/^([vh]):([\d.]+):([\d.]+)$/)
    if (!d) return
    if (b.pos.id !== el.getAttribute('data-ozk-pid')) return OZ.toast && OZ.toast('Önce bu pozu seç')
    var dir = d[1], a = +d[2], z = +d[3]
    var u = OZ.isInch && OZ.isInch() ? 'in' : 'mm' // v13.182: inç modunda bölme ölçüsü inç yazılır
    dimClose()
    var r = el.getBoundingClientRect()
    var box = (dimBox = document.createElement('div'))
    box.className = 'ozk-dimedit'
    box.style.cssText = 'position:fixed;z-index:2147483000;left:' + Math.max(4, r.left + r.width / 2 - 78) + 'px;top:' + Math.max(4, r.top + r.height / 2 - 20) + 'px'
    box.innerHTML = '<input inputmode="decimal" autocomplete="off" aria-label="Bölme ölçüsü"><span>' + (u === 'in' ? usSym() : 'mm') + '</span>'
    document.body.appendChild(box)
    var inp = box.querySelector('input')
    inp.value = u === 'in' && OZ.inchBox ? OZ.inchBox(z - a) : String(Math.round(z - a))
    var v0 = inp.value
    var done = false
    function apply() {
      if (done) return
      done = true
      if (inp.value.trim() === v0) return dimClose() // değiştirilmedi (inç kesri yuvarlaması ölçüyü oynatmasın)
      var mm = parseLen(inp.value, u)
      dimClose()
      if (!isFinite(mm) || mm <= 0 || Math.abs(mm - (z - a)) < 0.05) return
      mlRun(function (bb) {
        return OZ.mlSeg(bb.pos, dir, a, z, mm)
      })
    }
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); apply() }
      else if (e.key === 'Escape') { done = true; dimClose() }
      e.stopPropagation()
    })
    inp.addEventListener('blur', apply)
    setTimeout(function () {
      inp.focus()
      inp.select()
    }, 0)
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest && ev.target.closest('[data-ozk-seg]')
    if (!t) return
    ev.stopPropagation()
    ev.preventDefault()
    segEdit(t)
  }, true)
  if (!document.getElementById('ozk-mlbar-css')) {
    var st2 = document.createElement('style')
    st2.id = 'ozk-mlbar-css'
    st2.textContent = '[data-ozk-seg]{cursor:text}[data-ozk-seg]:hover{filter:brightness(1.35)}rect[data-ozk-seg]{fill:transparent}' +
      '@media print{[data-ozk-seg]{cursor:auto;filter:none}}'
    ;(document.head || document.documentElement).appendChild(st2)
  }

  // alt zincirdeki (dikey kayıtlar) parça yazısına tıklama işareti; yalnız en az bir kayıt varken
  function segAttr(dir, a, b, pos, n) {
    if (!pos || !(n > 2)) return {}
    return { 'data-ozk-seg': dir + ':' + Math.round(a * 10) / 10 + ':' + Math.round(b * 10) / 10, 'data-ozk-pid': pos.id, title: 'Bölme ölçüsünü değiştirmek için tıkla (komşu bölme farkı alır, toplam aynı kalır)' }
  }
  // yatay kayıtların ölçü zinciri: çizimin solunda, alt zincirle aynı biçimde (programın çizimi yatay kayıt ölçüsü yazmıyor)
  function hChain(n, o) {
    try {
      var g = o && o.geo
      if (!g || !(g.H > 0)) return null
      var ax = [0]
      ;(g.mullions || [])
        .filter(function (m) { return m.dir === 'h' })
        .map(function (m) { return m.axis })
        .sort(function (a, b) { return a - b })
        .forEach(function (x) {
          if (Math.abs(x - ax[ax.length - 1]) > 0.6) ax.push(x)
        })
      if (Math.abs(g.H - ax[ax.length - 1]) > 0.6) ax.push(g.H)
      if (ax.length < 3) return null
      var X = o.x - 46, sw = o.sw || 2, fs = o.fs || 21
      var Y = function (v) {
        var y = o.y + v
        return o.flip ? o.flip - y : y
      }
      var out = []
      for (var i = 0; i < ax.length - 1; i++) {
        var a = ax[i], b = ax[i + 1], y1 = Y(a), y2 = Y(b), mid = (y1 + y2) / 2
        out.push(
          n.jsxs('g', {
            children: [
              n.jsx('line', { x1: X - 12, y1: y1, x2: o.fx - 6, y2: y1, stroke: o.col, strokeWidth: sw * 0.6 }),
              n.jsx('line', { x1: X - 12, y1: y2, x2: o.fx - 6, y2: y2, stroke: o.col, strokeWidth: sw * 0.6 }),
              n.jsx('line', { x1: X, y1: y1, x2: X, y2: y2, stroke: o.col, strokeWidth: sw, markerStart: o.mk, markerEnd: o.mk }),
              n.jsx('text', Object.assign({ x: X - fs * 0.45, y: mid, textAnchor: 'middle', fill: o.col, fontSize: fs, fontWeight: '700', fontFamily: 'JetBrains Mono, monospace', transform: 'rotate(-90 ' + (X - fs * 0.45) + ' ' + mid + ')', children: Math.round(b - a) }, segAttr('h', a, b, o.pos, ax.length))),
            ],
          }, 'ozk-hseg-' + i)
        )
      }
      return n.jsx('g', { 'data-ozk-hchain': '1', children: out }, 'ozk-hchain')
    } catch (e) {
      return null
    }
  }
  // ---------------------------------------------------------------- Üst / alt birim dar → "Ortala" sorusu (kullanıcı 14.12)
  // Satırdan dar olan ve soldan hizalı (varsayılan) üst / alt birim için "Birimler:" satırında chip; tıklanınca alignX = center
  // (sağ paneldeki "Soldan · Ortala · Sağdan" ile aynı alan). Kendiliğinden hiçbir şey değişmez; "✕" o birim için sorulmaz.
  var AA_NO = {}
  try { AA_NO = JSON.parse(sessionStorage.getItem('ozk.alignNo') || '{}') || {} } catch (e) {}
  function alignAsk(n, b) {
    try {
      if (!b || !b.pos || !(b.pos.coupledUnits || []).length || !b.lay) return null
      var L = b.lay()
      if (!L || !L.units) return null
      var asks = []
      L.units.forEach(function (u) {
        if (u.placement !== 'top' && u.placement !== 'bottom') return
        var cu = b.pos.coupledUnits[u.unitIndex - 1]
        if (!cu || (cu.alignX || 'left') !== 'left') return
        var gap = L.totalW - u.geo.W_total
        if (!(gap >= 10)) return
        if (AA_NO[b.pos.id + ':' + cu.id]) return
        asks.push({ i: u.unitIndex - 1, id: cu.id, k: 'B' + (u.unitIndex + 1), w: Math.round(u.geo.W_total), tw: Math.round(L.totalW), top: u.placement === 'top' })
      })
      if (!asks.length) return null
      return n.jsx('span', {
        'data-ozk-alignask': '1',
        className: 'ml-1 flex flex-wrap items-center gap-1',
        children: asks.map(function (a) {
          return n.jsxs('span', {
            className: 'flex items-center gap-0.5 rounded border border-sky-400/50 bg-sky-500/15 px-1 py-0.5 font-semibold text-sky-100',
            children: [
              n.jsx('button', {
                type: 'button', 'data-ozk-align': a.k,
                className: 'rounded px-1 hover:bg-sky-500/30',
                title: a.k + ' (' + (a.top ? 'üst' : 'alt') + ' birim, ' + a.w + ' mm) ' + a.tw + ' mm genişlikte soldan duruyor. Tıkla: ortaya al (her iki yanda ' + Math.round((a.tw - a.w) / 2) + ' mm).',
                onClick: function () {
                  if (OZ.isRO && OZ.isRO()) return OZ.roBlock && OZ.roBlock()
                  b.cu(a.i, { alignX: 'center', offsetXCustomMm: 0 })
                  b.toast && b.toast(a.k + ' ortalandı', 'success')
                },
                children: '⇔ ' + a.k + ' ortala?',
              }),
              n.jsx('button', {
                type: 'button', 'data-ozk-alignno': a.k,
                className: 'rounded px-1 text-sky-300/80 hover:bg-sky-500/30 hover:text-white',
                title: 'Soldan kalsın (bu birim için bir daha sorma)',
                onClick: function (ev) {
                  AA_NO[b.pos.id + ':' + a.id] = 1
                  var chip = ev && ev.currentTarget && ev.currentTarget.parentElement
                  if (chip) chip.style.display = 'none'
                  try { sessionStorage.setItem('ozk.alignNo', JSON.stringify(AA_NO)) } catch (e) {}
                  b.toast && b.toast(a.k + ' soldan kalıyor', 'info')
                },
                children: '✕',
              }),
            ],
          }, a.k)
        }),
      }, 'ozk-alignask')
    } catch (e) {
      return null
    }
  }
  OZ.alignAsk = alignAsk

  // ---------------------------------------------------------------- Bağsız (ayrı) birim (kullanıcı 14.12)
  // Birleşik birimde detached → bağ profili yok (ls'de bağ payı 0: fiyat / kesim / ölçü gerçek). Poz kodu "POZ 1+nB" (n = bağsız
  // birim sayısı). Çizimde yalnız görsel boşluk: bağsız birimin bağlandığı kenara boşluk açılır, toplam ölçü yazısı gerçek değer (real*).
  OZ.detSfx = function (p) {
    var k = 0
    ;(p && p.coupledUnits || []).forEach(function (u) { if (u && u.detached) k++ })
    return k ? '+' + k + 'B' : ''
  }
  OZ.detLay = function (L, p) {
    try {
      if (!L || !L.units || !(p && p.coupledUnits || []).some(function (u) { return u && u.detached })) return L
      var G = Math.max(60, Math.round(Math.max(L.totalW, L.totalH) * 0.05))
      var us = L.units.map(function (u) { return Object.assign({}, u) })
      var det = function (u) { var c = u.unitIndex > 0 && p.coupledUnits[u.unitIndex - 1]; return !!(c && c.detached) }
      var addW = 0, addH = 0
      L.units.forEach(function (d) {
        if (!det(d)) return
        if (d.placement === 'top' || d.placement === 'bottom') {
          var cut = d.placement === 'top' ? d.offsetY + d.geo.H_total - 0.5 : d.offsetY - 0.5
          us.forEach(function (u, i) {
            if (L.units[i].offsetY >= cut) { u.offsetY += G; u.couplerOffsetY = (u.couplerOffsetY || 0) + G }
          })
          addH += G
        } else if (d.placement === 'right') {
          us.forEach(function (u, i) {
            var o = L.units[i]
            if ((o.placement === 'main' || o.placement === 'right') && o.offsetX >= d.offsetX - 0.5) { u.offsetX += G; u.couplerOffsetX = (u.couplerOffsetX || 0) + G }
          })
          addW += G
        }
      })
      return Object.assign({}, L, { units: us, totalW: L.totalW + addW, totalH: L.totalH + addH, realW: L.totalW, realH: L.totalH })
    } catch (e) {
      return L
    }
  }
  OZ.segAttr = segAttr
  OZ.hChain = hChain
  OZ.mlBar = mlBar
  OZ.nextPose = nextPose
  OZ.nextBtn = nextBtn
  OZ.noteAdd = noteAdd
  OZ.noteSeries = noteSeries
  OZ.quickAdd = quickAdd
  OZ.quickAddTitle = quickAddTitle
  OZ.addSwitch = addSwitch
  OZ.slideX = slideX
  OZ.slideTitle = slideTitle
  OZ.schemeUI = schemeUI
  OZ.seriesCard = seriesCard
  OZ.takeScheme = takeScheme
  OZ.presetRows = presetRows
  window.OZKS = { LAY: LAY, SCH: SCH, find: find, isNew: isNew, panels: panels }
})()
