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
