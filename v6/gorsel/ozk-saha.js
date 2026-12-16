/* v13.172 Vinesso Saha — telefon / tablet ekranı (kullanıcı 12.12: "has bir app gibi … tablette ve telefonda düzgün çalışacak …
   ekranda sürekli 2d 3d göstermesin; ölçüler, renk, açılım yönü, aksesuarlar, adetler minimal bir görselde").
   Saha ekranı FİYAT HESAPLAMAZ ve kendi poz kuralı yoktur: poz oluşturma, seri / renk / ölçü değiştirme çizim bileşeninin kendi
   işlevleriyle (OZKV.aeBind — build.py) yapılır; kanat ayarları programın sağ panelindeki gibi kanadın kendi alanlarına yazılır;
   fiyatlar programın toplam hesabından (OZKV.calcTotals) okunur. Masaüstü ekranı aynen durur ("Çizimi aç" / "Masaüstü görünüm"). */
;(function () {
  'use strict'
  var OZ = window.OZKV
  if (!OZ) return
  var D = document,
    H = D.documentElement
  var AE = null
  var S = { on: false, tab: 'pozlar', sel: -1, peek: '', detail: false, sheet: null, rows: null, rowsAt: 0, all: false, q: '', pid: '', want: null, newFrom: -1, status: null }
  var PREF = 'ozk.saha'
  var CUR = { EUR: '€', USD: '$', TRY: '₺', GBP: '£', CHF: 'CHF', RUB: '₽' }

  function pref() {
    try {
      return localStorage.getItem(PREF) || ''
    } catch (e) {
      return ''
    }
  }
  function setPref(v) {
    try {
      localStorage.setItem(PREF, v)
    } catch (e) {}
  }
  function app() {
    return OZ.app && OZ.app()
  }
  function proj() {
    try {
      return app().getProject()
    } catch (e) {
      return null
    }
  }
  function cat() {
    try {
      return app().getCatalog() || {}
    } catch (e) {
      return {}
    }
  }
  function sett() {
    try {
      return app().getSettings() || {}
    } catch (e) {
      return {}
    }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }
  function toast(m) {
    try {
      OZ.toast(m)
    } catch (e) {}
  }
  function erp() {
    try {
      return OZ.erpState ? OZ.erpState() : {}
    } catch (e) {
      return {}
    }
  }
  function host() {
    return window.OZK_HOST || null
  }
  function ro() {
    try {
      return OZ.isRO && OZ.isRO()
    } catch (e) {
      return false
    }
  }
  function roStop() {
    if (!ro()) return false
    try {
      OZ.roBlock && OZ.roBlock()
    } catch (e) {}
    return true
  }

  /* ------------------------------------------------------------------ fiyat (yalnız okunur) */
  function totals() {
    var pr = proj()
    if (!pr || !OZ.calcTotals) return null
    try {
      var c = cat()
      return OZ.calcTotals(pr.positions || [], c, pr.commercial || {}, sett(), pr.priceOverrides || {})
    } catch (e) {
      return null
    }
  }
  function rate() {
    var pr = proj() || {},
      cur = (pr.commercial && pr.commercial.currency) || 'EUR'
    var r = +((cat().exchangeRates || {})[cur] || 0)
    return { cur: cur, r: r > 0 ? r : 1 }
  }
  function money(v) {
    var k = rate()
    var n = (Number(v) || 0) * k.r
    var s = n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    return s + ' ' + (CUR[k.cur] || k.cur)
  }

  /* ------------------------------------------------------------------ poz bilgileri */
  function seriesOf(p) {
    var s = (cat().series || {})[p && p.series]
    return s || null
  }
  function sName(s) {
    if (!s) return ''
    return String(s.shortName || s.name || s.key).split(' (')[0]
  }
  function colorOf(k) {
    return (cat().colors || {})[k] || null
  }
  function cName(k) {
    var c = colorOf(k)
    return c ? String(c.name || k).replace(/\s*\(RAL[^)]*\)/i, '') : k || ''
  }
  function swatch(k) {
    var c = colorOf(k)
    var bg = null
    try {
      bg = c && OZ.swatchBg ? OZ.swatchBg(c) : null
    } catch (e) {}
    return '<i class="sh-sw" style="background:' + esc(bg || (c && c.fill) || '#ddd') + '"></i>'
  }
  function leaves(node, out, path) {
    out = out || []
    if (!node) return out
    if (node.kind === 'leaf') out.push(node)
    else
      (node.children || []).forEach(function (ch) {
        leaves(ch.field, out)
      })
    return out
  }
  function mapLeaf(node, id, fn) {
    if (!node) return node
    if (node.kind === 'leaf') return node.id === id ? fn(node) : node
    return Object.assign({}, node, {
      children: (node.children || []).map(function (ch) {
        return Object.assign({}, ch, { field: mapLeaf(ch.field, id, fn) })
      }),
    })
  }
  var FILL = { fixed: 'Sabit', sash: 'Kanat', pair: 'Çift kanat (HOK)', door: 'Kapı', doorPair: 'Çift kapı' }
  var OPEN = { tiltturn: 'Çift açılım', turn: 'Tek açılım', tilt: 'Vasistas', slide: 'Sürme', liftslide: 'Kaldır-sür' }
  function leafText(l) {
    if (!l) return ''
    if (l.fill === 'fixed') return 'Sabit'
    var t = FILL[l.fill] || 'Kanat'
    var o = OPEN[l.opening] || ''
    if (o && l.fill !== 'fixed') t += ' · ' + o
    if (l.opening !== 'slide' && l.opening !== 'liftslide' && l.opening !== 'tilt' && l.hinge) t += ' · menteşe ' + (l.hinge === 'left' ? 'solda' : 'sağda')
    return t
  }
  function hwName(k) {
    var h = k && (cat().hardware || {})[k]
    return h ? String(h.name || k).replace(/^(Yerli|İthal)\s+/i, '') : ''
  }

  /* ------------------------------------------------------------------ küçük şema (programın geometrisinden) */
  function schema(line, big, selLeaf) {
    var g = line && line.geo
    if (!g || !g.leaves || !g.leaves.length) return '<div class="sh-noschema">—</div>'
    var W = 0,
      Hh = 0
    g.leaves.forEach(function (l) {
      W = Math.max(W, l.rect.x + l.rect.w)
      Hh = Math.max(Hh, l.rect.y + l.rect.h)
    })
    W = Math.max(W, g.W || 0)
    Hh = Math.max(Hh, g.H || 0)
    var pos = line.pos || {}
    var out = colorOf(pos.colorOutside || pos.color) || {}
    var inn = colorOf(pos.color) || {}
    var fr = inn.fill || '#f8fafc'
    var st = '#334155'
    var f = Math.max(W, Hh) / 100 // çizgi kalınlığı ölçeği
    var din = (sett().symbolConvention || 'din') === 'din'
    var sv = ['<svg class="sh-svg" viewBox="' + -f * 2 + ' ' + -f * 2 + ' ' + (W + f * 4) + ' ' + (Hh + f * 4) + '" preserveAspectRatio="xMidYMid meet">']
    sv.push('<rect x="0" y="0" width="' + W + '" height="' + Hh + '" fill="' + esc(fr) + '" stroke="' + st + '" stroke-width="' + f * 0.9 + '" rx="' + f * 0.6 + '"/>')
    var tree = {}
    leaves(pos.root).forEach(function (l) {
      tree[l.id] = l
    })
    g.leaves.forEach(function (l, i) {
      var r = l.rect,
        inset = f * 2.2
      var on = selLeaf && selLeaf === l.id
      sv.push(
        '<rect data-leaf="' + esc(l.id) + '" x="' + (r.x + inset) + '" y="' + (r.y + inset) + '" width="' + Math.max(1, r.w - inset * 2) + '" height="' + Math.max(1, r.h - inset * 2) +
          '" fill="' + (l.fill === 'fixed' || !tree[l.id] ? '#cfe6f7' : '#d8ecfa') + '" stroke="' + (on ? '#f59e0b' : '#64748b') + '" stroke-width="' + (on ? f * 1.4 : f * 0.5) + '"/>',
      )
      if (l.fill === 'fixed' && big) sv.push('<text x="' + (r.x + r.w / 2) + '" y="' + (r.y + r.h / 2) + '" font-size="' + f * 5 + '" text-anchor="middle" dominant-baseline="middle" fill="#64748b">F</text>')
    })
    ;(g.sashes || []).forEach(function (s) {
      var r = s.rect
      var x0 = r.x,
        y0 = r.y,
        x1 = r.x + r.w,
        y1 = r.y + r.h,
        cx = (x0 + x1) / 2,
        cy = (y0 + y1) / 2
      var col = '#0f172a',
        w = f * 0.55
      sv.push('<rect x="' + x0 + '" y="' + y0 + '" width="' + r.w + '" height="' + r.h + '" fill="none" stroke="' + esc(out.fill && big ? '#334155' : '#475569') + '" stroke-width="' + f * 0.8 + '"/>')
      if (s.opening === 'slide' || s.opening === 'liftslide') {
        var dir = s.hinge === 'left' ? -1 : 1
        var ax = cx - (dir * r.w) / 4,
          bx = cx + (dir * r.w) / 4
        sv.push('<path d="M' + ax + ' ' + cy + 'L' + bx + ' ' + cy + 'M' + (bx - dir * f * 4) + ' ' + (cy - f * 3) + 'L' + bx + ' ' + cy + 'L' + (bx - dir * f * 4) + ' ' + (cy + f * 3) + '" fill="none" stroke="#0369a1" stroke-width="' + f * 0.9 + '"/>')
        return
      }
      var hingeRight = s.hinge !== 'left'
      // DIN: üçgenin ucu menteşe tarafını gösterir; diğer gösterimde kol tarafını
      var tipRight = din ? hingeRight : !hingeRight
      var tx = tipRight ? x1 : x0,
        bx2 = tipRight ? x0 : x1
      if (s.opening === 'turn' || s.opening === 'tiltturn') sv.push('<path d="M' + bx2 + ' ' + y0 + 'L' + tx + ' ' + cy + 'L' + bx2 + ' ' + y1 + '" fill="none" stroke="' + col + '" stroke-width="' + w + '"/>')
      if (s.opening === 'tilt' || s.opening === 'tiltturn') sv.push('<path d="M' + x0 + ' ' + y1 + 'L' + cx + ' ' + y0 + 'L' + x1 + ' ' + y1 + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-dasharray="' + (s.opening === 'tiltturn' ? f * 2 + ' ' + f * 1.4 : '0') + '"/>')
      // kol
      var hx = hingeRight ? x0 + f * 2.4 : x1 - f * 2.4
      sv.push('<rect x="' + (hx - f * 0.8) + '" y="' + (cy - f * 3) + '" width="' + f * 1.6 + '" height="' + f * 6 + '" rx="' + f * 0.6 + '" fill="#94a3b8"/>')
    })
    if (big) {
      sv.push('<text x="' + W / 2 + '" y="' + (Hh + f * 1.6) + '" font-size="' + f * 3.6 + '" text-anchor="middle" dominant-baseline="hanging" fill="#475569"></text>')
    }
    sv.push('</svg>')
    return sv.join('')
  }

  /* ------------------------------------------------------------------ çizim işlevleri (build.py → aeBind) */
  var bindRaf = 0
  OZ.aeBind = function (o) {
    AE = o
    OZ.ae = o
    try {
      OZ.onAe && OZ.onAe(o)
    } catch (e) {}
    if (!S.on || bindRaf) return
    bindRaf = requestAnimationFrame(function () {
      bindRaf = 0
      onProjectChange()
    })
  }
  function waitIdx(i, cb, n) {
    n = n || 0
    if (AE && AE.idx === i) return cb()
    if (n > 60) return toast('Poz seçilemedi — tekrar dene')
    setTimeout(function () {
      waitIdx(i, cb, n + 1)
    }, 50)
  }
  function withPos(i, cb) {
    if (!AE) return toast('Çizim hazırlanıyor…')
    if (AE.idx !== i) AE.setIdx(i)
    waitIdx(i, function () {
      try {
        if (AE.unit && AE.unit() !== 0) return toast('Birleşik birimde — çizimde düzenle')
      } catch (e) {}
      cb()
    })
  }
  function upd(i, fn) {
    if (roStop()) return
    if (!AE) return toast('Çizim hazırlanıyor…')
    AE.upd(i, fn)
  }
  function nav(re) {
    var b = [].slice.call(D.querySelectorAll('#root header nav button')).filter(function (x) {
      return re.test((x.innerText || '').replace(/\s+/g, ' ').trim())
    })[0]
    if (b) b.click()
    return !!b
  }

  /* ------------------------------------------------------------------ açma / kapama */
  function wanted() {
    var p = pref()
    if (p === 'off') return false
    if (p === 'on') return true
    if (H.getAttribute('data-ozk-saha-app') === '1') return true
    var coarse = false
    try {
      coarse = window.matchMedia('(pointer: coarse)').matches
    } catch (e) {}
    return coarse && Math.min(window.innerWidth, window.screen ? window.screen.width : 9999) <= 900
  }
  function setOn(v) {
    if (S.on === v) return
    S.on = v
    if (v) {
      H.setAttribute('data-ozk-saha', '1')
      build()
      goDraw()
      render()
    } else {
      H.removeAttribute('data-ozk-saha')
      H.removeAttribute('data-ozk-saha-peek')
      var r = D.getElementById('ozk-saha')
      if (r) r.remove()
      var pk = D.getElementById('ozk-saha-back')
      if (pk) pk.remove()
      var fl = D.getElementById('ozk-saha-fab')
      if (!fl && (window.innerWidth <= 1100 || H.getAttribute('data-ozk-saha-app') === '1')) fab()
    }
  }
  function fab() {
    if (D.getElementById('ozk-saha-fab')) return
    var b = D.createElement('button')
    b.id = 'ozk-saha-fab'
    b.className = 'ozk-no-print'
    b.type = 'button'
    b.textContent = '📱 Saha görünümü'
    b.onclick = function () {
      setPref('on')
      b.remove()
      setOn(true)
    }
    D.body.appendChild(b)
  }
  function goDraw() {
    setTimeout(function () {
      nav(/^Çizim/)
    }, 60)
  }
  function peek(kind, re) {
    S.peek = kind
    H.setAttribute('data-ozk-saha-peek', kind)
    if (re) nav(re)
    var b = D.getElementById('ozk-saha-back')
    if (!b) {
      b = D.createElement('button')
      b.id = 'ozk-saha-back'
      b.type = 'button'
      b.className = 'ozk-no-print'
      b.onclick = unpeek
      D.body.appendChild(b)
    }
    b.innerHTML = '<b>◀</b> Saha'
  }
  function unpeek() {
    S.peek = ''
    H.removeAttribute('data-ozk-saha-peek')
    var b = D.getElementById('ozk-saha-back')
    if (b) b.remove()
    goDraw()
    render()
  }

  /* ------------------------------------------------------------------ iskelet */
  var ROOT = null
  function build() {
    if (D.getElementById('ozk-saha')) return
    ROOT = D.createElement('div')
    ROOT.id = 'ozk-saha'
    ROOT.className = 'ozk-no-print'
    ROOT.innerHTML =
      '<header class="sh-top"><div class="sh-brand"><b>VİNESSO</b><span>SAHA</span></div><div class="sh-ptitle" data-ptitle></div><button class="sh-st" data-st type="button"></button>' +
      '<button class="sh-ico" data-undo title="Geri al">↶</button><button class="sh-ico" data-menu title="Menü">⋯</button></header>' +
      '<main class="sh-main" data-main></main>' +
      '<nav class="sh-tabs">' +
      tabBtn('projeler', 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'Projeler') +
      tabBtn('pozlar', 'M4 4h16v16H4z M12 4v16 M4 12h16', 'Pozlar') +
      tabBtn('teklif', 'M7 3h7l4 4v14H7z M14 3v4h4 M10 12h5 M10 16h5', 'Teklif') +
      tabBtn('musteri', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c1-4 4.5-6 8-6s7 2 8 6', 'Müşteri') +
      '</nav><div class="sh-sheet-wrap" data-sheetw hidden><div class="sh-sheet" data-sheet></div></div>'
    D.body.appendChild(ROOT)
    ROOT.addEventListener('click', onClick)
    ROOT.addEventListener('input', onInput)
    ROOT.addEventListener('change', onChange)
  }
  function tabBtn(k, ic, t) {
    return '<button data-tab="' + k + '"><svg viewBox="0 0 24 24"><path d="' + ic + '"/></svg><span>' + t + '</span></button>'
  }
  var renderRaf = 0
  function render() {
    if (!S.on) return
    if (!ROOT || !D.body.contains(ROOT)) build()
    ROOT = D.getElementById('ozk-saha')
    var pr = proj()
    var t = totals()
    // üst çubuk
    var pt = ROOT.querySelector('[data-ptitle]')
    if (pr) {
      var cu = pr.customer || {}
      pt.innerHTML = '<b>' + esc(cu.company || cu.name || pr.projectName || 'Yeni proje') + '</b><small>' + esc((pr.quoteNo ? '#' + pr.quoteNo + ' · ' : '') + (pr.positions || []).length + ' poz' + (t ? ' · ' + money(t.grand) : '')) + '</small>'
    } else pt.innerHTML = '<b>Vinesso Saha</b>'
    stBadge()
    ;[].forEach.call(ROOT.querySelectorAll('[data-tab]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === S.tab)
    })
    var m = ROOT.querySelector('[data-main]')
    var keep = m.scrollTop
    var html = S.tab === 'projeler' ? vProjects(pr, t) : S.tab === 'teklif' ? vQuote(pr, t) : S.tab === 'musteri' ? vCustomer(pr) : vPositions(pr, t)
    // yazı yazılan kutu yeniden çizilmesin (imleç kaybolmasın)
    var ae = D.activeElement
    if (ae && m.contains(ae) && ae.matches('input,textarea,select') && m.getAttribute('data-k') === S.tab + '|' + (S.detail ? S.sel : '')) return
    m.innerHTML = html
    m.setAttribute('data-k', S.tab + '|' + (S.detail ? S.sel : ''))
    m.scrollTop = keep
    H.classList.toggle('sh-detail', !!S.detail)
  }
  function stBadge() {
    var el = ROOT && ROOT.querySelector('[data-st]')
    if (!el) return
    var h = host(),
      e = erp(),
      st = S.status
    var txt = '',
      cls = ''
    if (h && st) {
      if (!st.online) (txt = 'Çevrimdışı'), (cls = 'off')
      else if (st.pending) (txt = 'Gönderiliyor'), (cls = 'wait')
      else (txt = 'Kaydedildi'), (cls = 'ok')
      if (st.pending) txt += ' · ' + st.pending
      if (st.conflicts) (txt += ' · ⚠ ' + st.conflicts), (cls = 'bad')
    } else if (e.on) {
      txt = e.status === 'kaydediliyor' ? 'Kaydediliyor…' : e.status === 'çakışma' ? '⚠ Çakışma' : e.status === 'hata' ? 'Kaydedilemedi' : 'ERP'
      cls = e.status === 'çakışma' || e.status === 'hata' ? 'bad' : 'ok'
    } else (txt = 'Bu cihazda'), (cls = 'loc')
    el.className = 'sh-st ' + cls
    el.textContent = txt
  }
  window.addEventListener('ozk:host-status', function (ev) {
    S.status = (ev && ev.detail) || null
    stBadge()
  })

  /* ------------------------------------------------------------------ Pozlar */
  function vPositions(pr, t) {
    if (!pr) return '<div class="sh-empty">Proje yükleniyor…</div>'
    var ps = pr.positions || []
    var lines = (t && t.lines) || []
    if (S.sel >= ps.length) S.sel = ps.length - 1
    var list =
      '<div class="sh-list">' +
      '<div class="sh-sum"><div><small>Toplam</small><b>' + (t ? money(t.grand) : '—') + '</b></div><div><small>Poz / adet</small><b>' + ps.length + ' / ' + (t ? t.totalUnits || 0 : 0) + '</b></div>' +
      '<button class="sh-btn pri" data-add>＋ Poz ekle</button></div>' +
      (ps.length
        ? ps
            .map(function (p, i) {
              return card(p, i, lines[i])
            })
            .join('')
        : '<div class="sh-empty"><b>Projede poz yok</b><p>“＋ Poz ekle” ile pencere, kapı ya da sürme ekleyin.</p></div>') +
      '</div>'
    var det = S.sel >= 0 && ps[S.sel] ? detail(ps[S.sel], S.sel, lines[S.sel]) : '<div class="sh-empty sh-dempty">Soldan bir poz seçin</div>'
    return '<div class="sh-pos' + (S.detail ? ' open' : '') + '">' + list + '<section class="sh-det">' + det + '</section></div>'
  }
  function card(p, i, line) {
    var s = seriesOf(p)
    var lv = leaves(p.root)
    var acc = []
    lv.forEach(function (l) {
      if (l.hardware) acc.push(hwName(l.hardware))
    })
    return (
      '<button class="sh-card' + (i === S.sel ? ' on' : '') + '" data-pos="' + i + '">' +
      '<div class="sh-mini">' + schema(line, false) + '</div>' +
      '<div class="sh-info"><div class="sh-l1"><b>' + esc(p.pozCode || 'POZ ' + (i + 1)) + '</b><span>' + esc(sName(s)) + '</span></div>' +
      '<div class="sh-dim">' + (inch() ? esc(dimV(totW(p, line)) + ' × ' + dimV(totH(p, line))) : Math.round(totW(p, line)) + ' × ' + Math.round(totH(p, line)) + ' <small>mm</small>') + '</div>' +
      '<div class="sh-l3">' + swatch(p.color) + swatch(p.colorOutside || p.color) + '<span>' + esc(cName(p.color) + (p.colorOutside && p.colorOutside !== p.color ? ' / ' + cName(p.colorOutside) : '')) + '</span></div>' +
      '<div class="sh-l4">' + esc(lv.map(leafText).join(' | ')) + (acc.length ? ' · ' + esc(acc.join(', ')) : '') + '</div></div>' +
      '<div class="sh-price"><span class="sh-qty">× ' + (p.qty || 1) + '</span><b>' + (line ? money(line.priceLine) : '') + '</b></div></button>'
    )
  }
  function row(k, label, val, extra) {
    return '<button class="sh-row" data-edit="' + k + '"' + (extra || '') + '><span>' + label + '</span><b>' + val + '</b><i>›</i></button>'
  }
  function detail(p, i, line) {
    var s = seriesOf(p)
    var lv = leaves(p.root)
    var g = cat().glasses || {}
    var sl = S.leaf && lv.some(function (l) { return l.id === S.leaf }) ? S.leaf : ''
    var h =
      '<div class="sh-dhead"><button class="sh-back" data-back>‹ Pozlar</button><b>' + esc(p.pozCode || 'POZ ' + (i + 1)) + '</b>' +
      '<span class="sh-dprice">' + (line ? money(line.priceUnit) + ' <small>birim</small>' : '') + '</span></div>' +
      '<div class="sh-big" data-bigschema>' + schema(line, true, sl) + '<div class="sh-bigdim"><b>' + esc(dimV(totW(p, line))) + '</b> × <b>' + esc(dimV(totH(p, line))) + '</b>' + (inch() ? '' : ' mm') + (p.coupledUnits && p.coupledUnits.length ? ' <small>(toplam · B1 ' + esc(dimV(p.width)) + ' × ' + esc(dimV(p.height)) + ')</small>' : '') + '</div></div>' +
      '<p class="sh-hint">Kanadı değiştirmek için şemada üstüne dokun.</p>' +
      '<div class="sh-grp">' +
      row('size', p.coupledUnits && p.coupledUnits.length ? 'Ölçü (B1)' : 'Ölçü', esc(dimWH(p))) +
      '<div class="sh-row sh-qtyrow"><span>Adet</span><div class="sh-step"><button data-qty="-1">−</button><input type="number" inputmode="numeric" min="1" data-qtyin value="' + (p.qty || 1) + '"><button data-qty="1">＋</button></div></div>' +
      row('series', 'Profil', esc((s ? s.brand + ' ' : '') + sName(s))) +
      row('color', 'Renk', '<span class="sh-cl">' + swatch(p.color) + swatch(p.colorOutside || p.color) + '<em>' + esc(cName(p.color) + (p.colorOutside && p.colorOutside !== p.color ? ' / ' + cName(p.colorOutside) : '')) + '</em></span>') +
      row('glass', 'Cam', esc(p.noGlass ? 'Camsız' : (g[p.glass] && g[p.glass].name) || p.glass || '')) +
      '</div><div class="sh-grp"><div class="sh-gh">Kanatlar · açılım · aksesuar</div>' +
      lv
        .map(function (l, k) {
          return row('leaf:' + l.id, 'Bölme ' + (k + 1), esc(leafText(l)) + (l.hardware ? '<small>' + esc(hwName(l.hardware)) + '</small>' : ''), l.id === sl ? ' data-on="1"' : '')
        })
        .join('') +
      ((p.coupledUnits || []).length ? '<div class="sh-note">+ ' + p.coupledUnits.length + ' birleşik birim — “Çizimde aç” ile düzenlenir</div>' : '') +
      '</div><div class="sh-grp">' +
      row('extras', 'Ekler', esc(extrasText(p))) +
      '<label class="sh-row sh-note-in"><span>Müşteriye not</span><textarea rows="2" data-note placeholder="Teklifte pozun altında yazar">' + esc(p.note || '') + '</textarea></label>' +
      '</div><div class="sh-acts"><button class="sh-btn" data-draw>✏️ Çizimde aç</button><button class="sh-btn" data-dup>⧉ Çoğalt</button><button class="sh-btn bad" data-del>🗑 Sil</button></div>' +
      '<div class="sh-foot"><span>Satır toplamı</span><b>' + (line ? money(line.priceLine) : '—') + '</b></div>'
    return h
  }
  function extrasText(p) {
    var a = []
    if (p.shutter && p.shutter.enabled) a.push('Panjur')
    if (p.flyscreen && p.flyscreen.type && p.flyscreen.type !== 'NONE') a.push('Sineklik')
    if (p.fensterbank && p.fensterbank.enabled) a.push('Denizlik')
    if (p.threshold === 'alu20') a.push('Alu eşik')
    return a.length ? a.join(', ') : 'Yok'
  }

  /* ------------------------------------------------------------------ Projeler */
  function vProjects(pr, t) {
    var e = erp(),
      h = ''
    if (pr) {
      var cu = pr.customer || {}
      h +=
        '<div class="sh-cur"><small>Açık proje</small><b>' + esc(cu.company || cu.name || pr.projectName || 'Yeni proje') + '</b>' +
        '<span>' + esc((pr.quoteNo ? 'Teklif #' + pr.quoteNo + ' · ' : '') + (pr.positions || []).length + ' poz · ' + (t ? money(t.grand) : '')) + '</span>' +
        '<button class="sh-btn pri" data-tab="pozlar">Pozlara git ›</button></div>'
    }
    h += '<div class="sh-acts"><button class="sh-btn pri" data-newproj>＋ Yeni proje</button><button class="sh-btn" data-allproj>Tüm projeler (gelişmiş)</button></div>'
    if (!e.on) return h + '<div class="sh-note">Bu cihazda çalışıyorsun. ERP projeleri ERP ya da Vinesso Saha uygulamasıyla açılınca burada listelenir.</div>'
    if (!S.rows || Date.now() - S.rowsAt > 60e3) loadRows()
    var rows = (S.rows || []).filter(function (r) {
      return S.all || r.mine
    })
    var q = S.q.trim().toLocaleLowerCase('tr')
    if (q)
      rows = rows.filter(function (r) {
        return (String(r.quote_no || '') + ' ' + (r.title || '') + ' ' + (r.customer || '')).toLocaleLowerCase('tr').indexOf(q) >= 0
      })
    h +=
      '<div class="sh-filt"><input type="search" data-q placeholder="Ara: müşteri, teklif no…" value="' + esc(S.q) + '">' +
      '<div class="sh-seg"><button data-mine="0" class="' + (S.all ? '' : 'on') + '">Benim</button><button data-mine="1" class="' + (S.all ? 'on' : '') + '">Herkes</button></div></div>'
    if (!S.rows) return h + '<div class="sh-empty">Projeler yükleniyor…</div>'
    if (!rows.length) return h + '<div class="sh-empty">Proje yok.</div>'
    var ST = { draft: 'Taslak', quoted: 'Teklif verildi', sold: 'Satıldı', cancelled: 'İptal', archived: 'Silindi' }
    return (
      h +
      '<div class="sh-plist">' +
      rows
        .slice(0, 200)
        .map(function (r) {
          var cur = pr && pr.id === r.local_id
          var tot = Number(r.total) || 0
          return (
            '<button class="sh-prow' + (cur ? ' on' : '') + (r._local ? ' loc' : '') + '" data-open="' + esc(r.local_id) + '"><div><b>' + esc(r.customer || r.title || 'Proje') + '</b>' +
            '<small>' + esc((r.quote_no ? '#' + r.quote_no + ' · ' : '') + (r.positions || 0) + ' poz' + (S.all && r.owner_name ? ' · ' + r.owner_name : '') + (r._local ? ' · gönderilmeyi bekliyor' : '')) + '</small></div>' +
            '<div class="sh-pr"><b>' + tot.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) + ' ' + esc(CUR[r.currency] || r.currency || '') + '</b><span class="sh-chip ' + esc(r.status || '') + '">' + esc(ST[r.status] || r.status || '') + '</span></div></button>'
          )
        })
        .join('') +
      '</div>'
    )
  }
  var rowsBusy = false
  function loadRows() {
    if (rowsBusy || !OZ.erpCall) return
    rowsBusy = true
    OZ.erpCall('pcd:list', {}, 15000)
      .then(function (r) {
        S.rows = r || []
        S.rowsAt = Date.now()
      })
      .catch(function (e) {
        S.rows = S.rows || []
        S.rowsAt = Date.now()
        toast('Projeler alınamadı: ' + e.message)
      })
      .then(function () {
        rowsBusy = false
        if (S.tab === 'projeler') render()
      })
  }

  /* ------------------------------------------------------------------ Teklif */
  function vQuote(pr, t) {
    if (!pr) return '<div class="sh-empty">Proje yok</div>'
    var c = pr.commercial || {}
    var dom = H.getAttribute('data-ozk-market') === 'domestic'
    var curs = dom ? ['TRY', 'EUR', 'USD'] : ['EUR', 'USD', 'TRY', 'GBP']
    var h = '<div class="sh-qtot"><small>Genel toplam</small><b>' + (t ? money(t.grand) : '—') + '</b>'
    if (t) {
      h += '<div class="sh-qrows">'
      if (t.discount > 0) h += '<div><span>İskonto</span><b>− ' + money(t.discount) + '</b></div>'
      h += '<div><span>' + (t.vat > 0 ? 'KDV hariç' : 'Net') + '</span><b>' + money(t.net) + '</b></div>'
      if (t.vat > 0) h += '<div><span>KDV %' + esc(c.vatPercent || 0) + '</span><b>' + money(t.vat) + '</b></div>'
      h += '<div><span>Toplam alan</span><b>' + (Number(t.totalArea) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' m²</b></div></div>'
    }
    h += '</div>'
    h +=
      '<div class="sh-grp"><div class="sh-row"><span>Para birimi</span><div class="sh-seg">' +
      curs
        .map(function (k) {
          return '<button data-cur="' + k + '" class="' + (c.currency === k ? 'on' : '') + '">' + k + '</button>'
        })
        .join('') +
      '</div></div>' +
      '<label class="sh-row"><span>İskonto %</span><input type="number" inputmode="decimal" min="0" max="90" step="0.5" data-com="discountPercent" value="' + esc(c.discountPercent || 0) + '"></label>' +
      (dom || c.vatPercent ? '<label class="sh-row"><span>KDV %</span><input type="number" inputmode="decimal" min="0" max="50" step="1" data-com="vatPercent" value="' + esc(c.vatPercent || 0) + '"></label>' : '') +
      '<label class="sh-row"><span>Geçerlilik (gün)</span><input type="number" inputmode="numeric" min="1" max="365" data-com="validityDays" value="' + esc(c.validityDays || 30) + '"></label>' +
      '</div>' +
      '<div class="sh-acts col"><button class="sh-btn pri big" data-qshow>📄 Teklifi göster · PDF</button>' +
      '<button class="sh-btn ok big" data-issued>✔ Teklif verildi</button>' +
      (dom ? '<button class="sh-btn" data-qshow="1">Masraflar · şartlar (gelişmiş)</button>' : '') +
      '</div><p class="sh-hint">Teklif sayfası ve PDF masaüstüyle aynıdır. “Teklif verildi” teklifi o anki fiyatlarla kayda alır.</p>'
    return h
  }

  /* ------------------------------------------------------------------ Müşteri */
  function vCustomer(pr) {
    if (!pr) return '<div class="sh-empty">Proje yok</div>'
    var c = pr.customer || {}
    function f(k, l, t, ph) {
      return '<label class="sh-field"><span>' + l + '</span><input data-cu="' + k + '" type="' + (t || 'text') + '" value="' + esc(c[k] || '') + '" placeholder="' + esc(ph || '') + '"' + (t === 'tel' ? ' inputmode="tel"' : t === 'email' ? ' inputmode="email"' : '') + '></label>'
    }
    return (
      '<div class="sh-grp form">' +
      f('company', 'Firma / müşteri', 'text', 'Firma adı ya da ad soyad') +
      f('name', 'Yetkili', 'text', 'Ad soyad') +
      f('phone', 'Telefon', 'tel', '05xx …') +
      f('email', 'E-posta', 'email', '') +
      '<label class="sh-field"><span>Adres</span><textarea rows="2" data-cu="address">' + esc(c.address || '') + '</textarea></label>' +
      f('country', 'Ülke / şehir', 'text', '') +
      '</div><div class="sh-grp form"><label class="sh-field"><span>Proje adı</span><input data-pj="projectName" value="' + esc(pr.projectName || '') + '"></label>' +
      '<div class="sh-field ro"><span>Teklif no</span><b>' + esc(pr.quoteNo || '—') + (pr.revision ? ' · Rev. ' + esc(pr.revision) : '') + '</b></div>' +
      '<div class="sh-field ro"><span>Çizen</span><b>' + esc(pr.drawnBy || erp().user || '') + '</b></div></div>'
    )
  }

  /* ------------------------------------------------------------------ alt pencereler (sheet) */
  function sheet(html, cls) {
    var w = ROOT.querySelector('[data-sheetw]'),
      s = ROOT.querySelector('[data-sheet]')
    s.className = 'sh-sheet ' + (cls || '')
    s.innerHTML = '<div class="sh-grab"></div>' + html
    w.hidden = false
    S.sheet = cls || 'x'
    return s
  }
  function closeSheet() {
    var w = ROOT && ROOT.querySelector('[data-sheetw]')
    if (w) w.hidden = true
    S.sheet = null
    S.np = null
  }
  // inç modu (v13.183): proje birimi İnç ise ölçüler 1/16 kesirli inç yazılır, klavye inç alır (kayıt mm)
  function inch() {
    return !!(OZ.isInch && OZ.isInch())
  }
  function dimV(mm) {
    return inch() && OZ.inchBox ? OZ.inchBox(mm) + '"' : String(Math.round(mm))
  }
  // v13.185: birleşik pozda (bitişik birim) kartta / büyük şemada toplam ölçü (programın geometrisi W_total × H_total)
  function totW(p, line) {
    var g = line && line.geo
    return p && p.coupledUnits && p.coupledUnits.length && g && g.W_total ? g.W_total : p.width
  }
  function totH(p, line) {
    var g = line && line.geo
    return p && p.coupledUnits && p.coupledUnits.length && g && g.H_total ? g.H_total : p.height
  }
  function dimWH(p) {
    return inch() ? dimV(p.width) + ' × ' + dimV(p.height) : Math.round(p.width) + ' × ' + Math.round(p.height) + ' mm'
  }
  // büyük rakam klavyesi (ölçü)
  function numpad(p, i, after) {
    var I = inch()
    S.np = { i: i, k: 'w', w: I ? OZ.inchBox(p.width) : String(Math.round(p.width)), h: I ? OZ.inchBox(p.height) : String(Math.round(p.height)), fresh: true, after: after, inch: I, w0: p.width, h0: p.height }
    var s = sheet('', 'np')
    drawNp()
    return s
  }
  function drawNp() {
    var n = S.np
    if (!n) return
    var s = ROOT.querySelector('[data-sheet]')
    var ft = n.inch && OZ.isFeet && OZ.isFeet()
    var keys = ft
      ? ['7', '8', '9', '4', '5', '6', '1', '2', '3', "'", '0', '"', '␣', '/', '.', '-', 'C', '⌫']
      : n.inch ? ['7', '8', '9', '4', '5', '6', '1', '2', '3', '␣', '0', '/', 'C', '.', '⌫'] : ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'C', '0', '⌫']
    s.innerHTML =
      '<div class="sh-grab"></div><div class="sh-sh"><b>Ölçü (' + (ft ? 'ft · örn. 5\'-3 1/2"' : n.inch ? 'in · örn. 39 3/8' : 'mm') + ')</b><button data-x>✕</button></div>' +
      '<div class="sh-npd"><button data-npk="w" class="' + (n.k === 'w' ? 'on' : '') + '"><small>Genişlik</small><b>' + esc(n.w || '0') + '</b></button><span>×</span>' +
      '<button data-npk="h" class="' + (n.k === 'h' ? 'on' : '') + '"><small>Yükseklik</small><b>' + esc(n.h || '0') + '</b></button></div>' +
      '<div class="sh-npg">' +
      keys
        .map(function (k) {
          return '<button data-np="' + k + '">' + k + '</button>'
        })
        .join('') +
      '</div><div class="sh-acts"><button class="sh-btn" data-npnext>' + (n.k === 'w' ? 'Yükseklik ›' : '‹ Genişlik') + '</button><button class="sh-btn pri big" data-npok>Tamam</button></div>'
  }
  function npKey(k) {
    var n = S.np
    if (!n) return
    var v = n[n.k]
    if (k === 'C') v = ''
    else if (k === '⌫') v = v.slice(0, -1)
    else if (n.inch) {
      if (n.fresh) v = ''
      if (v.length < 14) v = (v + (k === '␣' ? ' ' : k)).replace(/^0+(?=\d)/, '').replace(/^\s+/, '')
    } else {
      if (n.fresh) v = ''
      if (v.length < 5) v = (v + k).replace(/^0+/, '')
    }
    n.fresh = false
    n[n.k] = v
    drawNp()
  }
  function npOk() {
    var n = S.np
    var w = parseInt(n.w, 10),
      h = parseInt(n.h, 10)
    if (n.inch) {
      // değiştirilmeyen ölçü olduğu gibi kalır (kesir yuvarlaması ölçüyü oynatmaz)
      w = n.w === OZ.inchBox(n.w0) ? n.w0 : Math.round(OZ.inchParse(n.w))
      h = n.h === OZ.inchBox(n.h0) ? n.h0 : Math.round(OZ.inchParse(n.h))
      if (!(w >= 200 && w <= 12000 && h >= 200 && h <= 6000)) return toast('Ölçü ' + dimV(200) + ' – ' + dimV(12000) + ' × ' + dimV(200) + ' – ' + dimV(6000) + ' arası olmalı')
    }
    if (!(w >= 200 && w <= 12000 && h >= 200 && h <= 6000)) return toast('Ölçü 200–12000 × 200–6000 mm arası olmalı')
    var i = n.i,
      after = n.after
    closeSheet()
    withPos(i, function () {
      AE.patch({ width: w, height: h })
      if (after) setTimeout(after, 120)
    })
  }

  // Seri seçici (aynı türdeki seriler)
  function seriesSheet(kind, cur, onPick, title) {
    var all = Object.keys(cat().series || {})
      .map(function (k) {
        return cat().series[k]
      })
      .filter(function (s) {
        return s && !s.isAluPanelDoor && (!kind || s.kind === kind)
      })
    var grp = { REHAU: [], ADOPEN: [], Diğer: [] }
    all.forEach(function (s) {
      var b = String(s.brand || '').toUpperCase()
      ;(b.indexOf('REHAU') >= 0 ? grp.REHAU : b.indexOf('ADOPEN') >= 0 ? grp.ADOPEN : grp['Diğer']).push(s)
    })
    var h = '<div class="sh-sh"><b>' + esc(title || 'Profil sistemi') + '</b><button data-x>✕</button></div><div class="sh-scroll">'
    Object.keys(grp).forEach(function (g) {
      if (!grp[g].length) return
      h += '<div class="sh-gh">' + g + '</div>'
      grp[g].forEach(function (s) {
        h +=
          '<button class="sh-opt' + (s.key === cur ? ' on' : '') + '" data-pick="' + esc(s.key) + '"><b>' + esc(sName(s)) + '</b><small>' +
          esc([s.thickness ? s.thickness + ' mm' : '', s.chambers ? s.chambers + ' odacık' : '', s.uf ? 'Uf ' + s.uf : ''].filter(Boolean).join(' · ')) + '</small></button>'
      })
    })
    h += '</div>'
    var el = sheet(h, 'list')
    S.onPick = onPick
    return el
  }
  // Renk seçici
  var POP = ['WHITE', 'ANTHRACITE', 'GOLDEN_OAK', 'WALNUT', 'BLACK', 'CREAM', 'MAHOGANY', 'TROMPET', 'HAZELNUT', 'SILVER_GREY']
  function colorSheet(p, i) {
    var cs = cat().colors || {}
    var keys = Object.keys(cs)
    var top = POP.filter(function (k) {
      return cs[k]
    })
    var rest = keys.filter(function (k) {
      return top.indexOf(k) < 0
    })
    S.cside = S.cside || 'both'
    var h =
      '<div class="sh-sh"><b>Renk</b><button data-x>✕</button></div>' +
      '<div class="sh-seg wide"><button data-cside="both" class="' + (S.cside === 'both' ? 'on' : '') + '">İç + dış aynı</button><button data-cside="in" class="' + (S.cside === 'in' ? 'on' : '') + '">Yalnız iç</button><button data-cside="out" class="' + (S.cside === 'out' ? 'on' : '') + '">Yalnız dış</button></div>' +
      '<input type="search" class="sh-search" data-cq placeholder="Renk ara (meşe, antrasit, RAL…)">' +
      '<div class="sh-scroll"><div class="sh-gh">Sık kullanılanlar</div><div class="sh-cgrid">' + top.map(cbtn).join('') + '</div><div class="sh-gh">Tüm renkler</div><div class="sh-cgrid" data-call>' + rest.map(cbtn).join('') + '</div></div>'
    function cbtn(k) {
      var on = k === (S.cside === 'out' ? p.colorOutside || p.color : p.color)
      return '<button class="sh-cbtn' + (on ? ' on' : '') + '" data-col="' + esc(k) + '" data-cn="' + esc(String((cs[k] || {}).name || k).toLocaleLowerCase('tr')) + '">' + swatch(k) + '<span>' + esc(cName(k)) + '</span></button>'
    }
    sheet(h, 'list')
    S.cpos = i
  }
  function glassSheet(p, i) {
    var gs = cat().glasses || {}
    var s = seriesOf(p) || {}
    var mn = s.minGlassMm || 0,
      mx = s.maxGlassMm || 99
    var by = {}
    Object.keys(gs).forEach(function (k) {
      var g = gs[k]
      if (!g || g.panel) return
      var t = g.thicknessMm || 0
      if (t && (t < mn || t > mx)) return
      var c = g.category || 'Diğer'
      ;(by[c] = by[c] || []).push(g)
    })
    var h = '<div class="sh-sh"><b>Cam</b><button data-x>✕</button></div><input type="search" class="sh-search" data-gq placeholder="Cam ara (sinerji, üçlü, 44, buzlu…)"><div class="sh-scroll">'
    h += '<button class="sh-opt' + (p.noGlass ? ' on' : '') + '" data-ng="1"><b>Camsız (cam yok)</b><small>Teklifte cam yerine “Camsız / None”</small></button>'
    Object.keys(by).forEach(function (c) {
      h += '<div class="sh-gh">' + esc(c) + '</div>'
      by[c].forEach(function (g) {
        h += '<button class="sh-opt' + (!p.noGlass && g.key === p.glass ? ' on' : '') + '" data-glass="' + esc(g.key) + '" data-gn="' + esc((g.name + ' ' + c).toLocaleLowerCase('tr')) + '"><b>' + esc(g.name) + '</b><small>' + esc((g.thicknessMm ? g.thicknessMm + ' mm' : '') + (g.ug ? ' · Ug ' + g.ug : '')) + '</small></button>'
      })
    })
    sheet(h + '</div>', 'list')
    S.gpos = i
  }
  // Kanat ayarı: tip · açılım · menteşe · aksesuar (programın sağ panelindeki alanların aynısı)
  function leafSheet(p, i, id) {
    var l = leaves(p.root).filter(function (x) {
      return x.id === id
    })[0]
    if (!l) return
    S.leaf = id
    S.lpos = i
    var s = seriesOf(p) || {}
    var slide = l.opening === 'slide' || l.opening === 'liftslide' || /slide/.test(s.kind || '')
    function seg(k, opts, cur) {
      return (
        '<div class="sh-seg wide">' +
        opts
          .map(function (o) {
            return '<button data-lf="' + k + '" data-v="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '">' + o[1] + '</button>'
          })
          .join('') +
        '</div>'
      )
    }
    var h = '<div class="sh-sh"><b>Bölme ayarı</b><button data-x>✕</button></div><div class="sh-scroll">'
    if (!slide) {
      h += '<div class="sh-gh">Kanat tipi</div>' + seg('fill', [['fixed', 'Sabit'], ['sash', 'Tek kanat'], ['pair', 'Çift HOK'], ['door', 'Tek kapı'], ['doorPair', 'Çift kapı']], l.fill)
      if (l.fill !== 'fixed') {
        h += '<div class="sh-gh">Açılım</div>' + seg('opening', l.fill === 'door' || l.fill === 'doorPair' ? [['turn', 'Tek açılım'], ['tiltturn', 'Çift açılım']] : [['tiltturn', 'Çift açılım'], ['turn', 'Tek açılım'], ['tilt', 'Vasistas']], l.opening)
        if (l.opening !== 'tilt') h += '<div class="sh-gh">Menteşe (içeriden bakış)</div>' + seg('hinge', [['left', '◧ Solda'], ['right', 'Sağda ◨']], l.hinge || 'right')
      }
    }
    if (l.fill !== 'fixed' && !s.isAluPanelDoor) {
      var hw = cat().hardware || {}
      var G = slide ? [['surme_hst', 'Sürme, Inova & HST']] : [['yerli', 'Yerli (ADOPEN / Accado)'], ['ithal_roto', 'İthal ROTO'], ['kilit', 'Kilitli kapı & 3 kancalı'], ['volkswagen', 'Volkswagen']]
      h += '<div class="sh-gh">Aksesuar</div><button class="sh-opt' + (!l.hardware ? ' on' : '') + '" data-hw=""><b>Otomatik</b><small>Seri varsayılanı</small></button>'
      G.forEach(function (gg) {
        var list = Object.keys(hw)
          .map(function (k) {
            return hw[k]
          })
          .filter(function (x) {
            return x && x.category === gg[0]
          })
        if (!list.length) return
        h += '<div class="sh-gh sub">' + esc(gg[1]) + '</div>'
        list.forEach(function (x) {
          h += '<button class="sh-opt' + (l.hardware === x.key ? ' on' : '') + '" data-hw="' + esc(x.key) + '"><b>' + esc(hwName(x.key)) + '</b></button>'
        })
      })
    }
    h += '</div>'
    sheet(h, 'list')
    render()
  }
  function leafSet(k, v) {
    var i = S.lpos,
      id = S.leaf
    if (i == null || !id) return
    upd(i, function (p) {
      return Object.assign({}, p, {
        root: mapLeaf(p.root, id, function (l) {
          if (k === 'hw') {
            var pt = OZ.hwPatch ? OZ.hwPatch(l, v || undefined) : { hardware: v || undefined }
            return Object.assign({}, l, pt)
          }
          var o = {}
          o[k] = v
          return Object.assign({}, l, o)
        }),
      })
    })
    setTimeout(function () {
      var p = (proj() || {}).positions || []
      if (p[i] && S.sheet) leafSheet(p[i], i, id)
    }, 80)
  }

  /* ------------------------------------------------------------------ poz ekleme sihirbazı */
  var TYPES = [
    ['single', 'Tek kanat pencere', 'casement', 'M4 4h16v16H4z M4 4l16 8-16 8'],
    ['hok', 'Çift kanat (HOK)', 'casement', 'M3 4h18v16H3z M12 4v16 M3 4l9 8-9 8 M21 4l-9 8 9 8'],
    ['triple', '3 bölmeli pencere', 'casement', 'M2 5h20v14H2z M8.7 5v14 M15.3 5v14 M2 5l6.7 7-6.7 7'],
    ['transom', 'Üstü vasistas', 'casement', 'M5 2h14v20H5z M5 9h14 M5 9l7-7 7 7'],
    ['door', 'Balkon / giriş kapısı', 'casement', 'M6 2h12v20H6z M6 2l12 10L6 22'],
    ['pvc_panel_door', 'PVC panel kapı', 'casement', 'M6 2h12v20H6z M8 5h8v6H8z M8 13h8v6H8z'],
    ['slide', 'Basit sürme', 'slide2', 'M2 5h20v14H2z M12 5v14 M5 12h5 M8 10l2 2-2 2'],
    ['thermoslide', 'Yalıtımlı sürme', 'thermoslide', 'M2 5h20v14H2z M12 5v14 M14 12h5 M17 10l2 2-2 2'],
    ['hs', 'Kaldır-sür (HST)', 'liftslide', 'M2 5h20v14H2z M12 5v14 M14 12h5 M17 10l2 2-2 2 M14 16h5'],
    ['alu_panel_door', 'Alüminyum panel kapı', '', 'M6 2h12v20H6z M9 5h6v14H9z'],
  ]
  function addSheet() {
    if (roStop()) return
    var la = null
    try {
      la = JSON.parse(localStorage.getItem('ozk.lastAdd') || 'null')
    } catch (e) {}
    var h = '<div class="sh-sh"><b>Yeni poz</b><button data-x>✕</button></div><div class="sh-scroll">'
    if (la && la.series && (cat().series || {})[la.series]) {
      var s = cat().series[la.series]
      h += '<button class="sh-opt hl" data-quick="1"><b>⚡ Son profille devam: ' + esc(sName(s)) + '</b><small>' + esc(s.brand || '') + ' · tek kanat pencere</small></button>'
    }
    h += '<div class="sh-tgrid">'
    TYPES.forEach(function (t) {
      h += '<button class="sh-type" data-type="' + t[0] + '"><svg viewBox="0 0 24 24"><path d="' + t[3] + '"/></svg><span>' + esc(t[1]) + '</span></button>'
    })
    h += '</div></div>'
    sheet(h, 'list')
  }
  function addType(type) {
    var t = TYPES.filter(function (x) {
      return x[0] === type
    })[0]
    if (!t) return
    if (type === 'alu_panel_door') return createPos(type, 'ALU_PANEL_86')
    var la = null
    try {
      la = JSON.parse(localStorage.getItem('ozk.lastAdd') || 'null')
    } catch (e) {}
    var cur = la && la.series
    seriesSheet(t[2], cur, function (key) {
      createPos(type, key)
    }, t[1] + ' · profil')
  }
  function createPos(type, key) {
    if (!AE || !AE.create) {
      goDraw()
      return setTimeout(function () {
        AE && AE.create ? createPos(type, key) : toast('Çizim hazırlanıyor — tekrar dene')
      }, 500)
    }
    closeSheet()
    var n0 = ((proj() || {}).positions || []).length
    S.newFrom = n0
    AE.create(type, key)
    var t0 = Date.now()
    ;(function wait() {
      var ps = (proj() || {}).positions || []
      if (ps.length <= n0 && Date.now() - t0 < 3000) return setTimeout(wait, 60)
      var i = ps.length - 1
      if (ps.length <= n0) return
      S.sel = i
      S.detail = true
      S.leaf = ''
      render()
      numpad(ps[i], i)
    })()
  }

  /* ------------------------------------------------------------------ olaylar */
  function onClick(e) {
    var b = e.target.closest('button,[data-leaf]')
    if (!b || !ROOT.contains(b)) {
      if (e.target.matches && e.target.matches('[data-sheetw]')) closeSheet()
      return
    }
    var pr = proj()
    var ps = (pr && pr.positions) || []
    var a = function (k) {
      return b.getAttribute(k)
    }
    if (a('data-x') != null) return closeSheet()
    if (a('data-tab') != null) {
      S.tab = a('data-tab')
      closeSheet()
      if (S.tab === 'pozlar') goDraw()
      if (S.tab === 'projeler') S.rowsAt = 0
      return render()
    }
    if (a('data-st') != null) return syncSheet()
    if (a('data-sync') != null) {
      var hh = host()
      if (hh) hh.flush().then(function () { syncSheet() })
      return
    }
    if (a('data-rs') != null) {
      var h2 = host()
      if (h2) h2.resolve(a('data-rs'), a('data-how')).then(function () { syncSheet(); S.rowsAt = 0 })
      return
    }
    if (a('data-undo') != null) return key('z')
    if (a('data-menu') != null) return menu()
    if (a('data-add') != null) return addSheet()
    if (a('data-quick') != null) {
      var la = JSON.parse(localStorage.getItem('ozk.lastAdd') || 'null') || {}
      return createPos(la.preset || 'single', la.series)
    }
    if (a('data-type') != null) return addType(a('data-type'))
    if (a('data-pick') != null) {
      var fn = S.onPick
      S.onPick = null
      closeSheet()
      return fn && fn(a('data-pick'))
    }
    if (a('data-pos') != null) {
      S.sel = +a('data-pos')
      S.detail = true
      S.leaf = ''
      if (AE && AE.idx !== S.sel) AE.setIdx(S.sel)
      return render()
    }
    if (a('data-back') != null) {
      S.detail = false
      return render()
    }
    var i = S.sel,
      p = ps[i]
    if (a('data-leaf') != null && p) return leafSheet(p, i, a('data-leaf'))
    if (a('data-edit') != null && p) {
      var k = a('data-edit')
      if (roStop()) return
      if (k === 'size') return numpad(p, i)
      if (k === 'series') {
        var s = seriesOf(p) || {}
        return seriesSheet(s.kind, p.series, function (key) {
          withPos(i, function () {
            AE.series(key)
            try {
              OZ.noteSeries && OZ.noteSeries(p, key)
            } catch (er) {}
          })
        })
      }
      if (k === 'color') return colorSheet(p, i)
      if (k === 'glass') return glassSheet(p, i)
      if (k === 'extras') return extras(i)
      if (k.indexOf('leaf:') === 0) return leafSheet(p, i, k.slice(5))
    }
    if (a('data-qty') != null && p) {
      var q = Math.max(1, (p.qty || 1) + +a('data-qty'))
      return upd(i, function (x) {
        return Object.assign({}, x, { qty: q })
      })
    }
    if (a('data-np') != null) return npKey(a('data-np'))
    if (a('data-npk') != null) {
      S.np.k = a('data-npk')
      S.np.fresh = true
      return drawNp()
    }
    if (a('data-npnext') != null) {
      S.np.k = S.np.k === 'w' ? 'h' : 'w'
      S.np.fresh = true
      return drawNp()
    }
    if (a('data-npok') != null) return npOk()
    if (a('data-cside') != null) {
      S.cside = a('data-cside')
      return colorSheet(ps[S.cpos], S.cpos)
    }
    if (a('data-col') != null) {
      var ck = a('data-col'),
        ci = S.cpos,
        side = S.cside || 'both'
      closeSheet()
      if (roStop()) return
      return withPos(ci, function () {
        if (side === 'out') AE.patch({ colorOutside: ck })
        else AE.color(ck, side === 'both')
      })
    }
    if (a('data-glass') != null || a('data-ng') != null) {
      var gi = S.gpos,
        gk = a('data-glass')
      closeSheet()
      return upd(gi, function (x) {
        var o = Object.assign({}, x)
        if (gk) {
          o.glass = gk
          delete o.noGlass
        } else o.noGlass = true
        return o
      })
    }
    if (a('data-lf') != null) return leafSet(a('data-lf'), a('data-v'))
    if (a('data-hw') != null) return leafSet('hw', a('data-hw'))
    if (a('data-dup') != null && p) {
      if (roStop()) return
      return AE && AE.dup && AE.dup(i)
    }
    if (a('data-del') != null && p) {
      if (roStop()) return
      if (!confirm((p.pozCode || 'POZ ' + (i + 1)) + ' silinsin mi?')) return
      S.detail = false
      S.sel = Math.max(0, i - 1)
      return AE && AE.del && AE.del(i)
    }
    if (a('data-draw') != null && p) {
      if (AE) AE.setIdx(i)
      return peek('draw', /^Çizim/)
    }
    if (a('data-newproj') != null) return newProject()
    if (a('data-allproj') != null) return peek('proj', /^Projeler/)
    if (a('data-mine') != null) {
      S.all = a('data-mine') === '1'
      return render()
    }
    if (a('data-open') != null) return openProject(a('data-open'))
    if (a('data-cur') != null) {
      var cu = a('data-cur')
      if (!nav(new RegExp('^' + cu + '$'))) commercial({ currency: cu })
      return setTimeout(render, 150)
    }
    if (a('data-qshow') != null) return peek('quote', /^Müşteri Teklifi/)
    if (a('data-issued') != null) return issued()
  }
  function onInput(e) {
    var t = e.target
    if (t.matches('[data-q]')) {
      S.q = t.value
      clearTimeout(onInput._t)
      onInput._t = setTimeout(function () {
        var m = ROOT.querySelector('.sh-plist')
        var keep = t.selectionStart
        render()
        var n = ROOT.querySelector('[data-q]')
        if (n && n !== t) {
          n.focus()
          try {
            n.setSelectionRange(keep, keep)
          } catch (er) {}
        }
      }, 250)
      return
    }
    if (t.matches('[data-cq]') || t.matches('[data-gq]')) {
      var q = t.value.trim().toLocaleLowerCase('tr')
      ;[].forEach.call(ROOT.querySelectorAll(t.matches('[data-cq]') ? '[data-cn]' : '[data-gn]'), function (b) {
        var nm = b.getAttribute('data-cn') || b.getAttribute('data-gn') || ''
        b.hidden = !!q && nm.indexOf(q) < 0
      })
    }
  }
  function onChange(e) {
    var t = e.target
    var pr = proj()
    if (!pr) return
    if (t.matches('[data-qtyin]')) {
      var q = Math.max(1, parseInt(t.value, 10) || 1)
      return upd(S.sel, function (x) {
        return Object.assign({}, x, { qty: q })
      })
    }
    if (t.matches('[data-note]')) {
      var v = t.value
      return upd(S.sel, function (x) {
        return Object.assign({}, x, { note: v })
      })
    }
    if (t.matches('[data-com]')) {
      var o = {}
      o[t.getAttribute('data-com')] = Math.max(0, Number(String(t.value).replace(',', '.')) || 0)
      return commercial(o)
    }
    if (t.matches('[data-cu]')) {
      var k = t.getAttribute('data-cu'),
        val = t.value
      return editProject(function (cur) {
        var c = Object.assign({}, cur.customer || {})
        c[k] = val
        return Object.assign({}, cur, { customer: c })
      })
    }
    if (t.matches('[data-pj]')) {
      var pk = t.getAttribute('data-pj'),
        pv = t.value
      return editProject(function (cur) {
        var o = Object.assign({}, cur)
        o[pk] = pv
        return o
      })
    }
  }
  function editProject(fn) {
    if (roStop()) return
    var a = app()
    if (!a) return
    if (a.edit) a.edit(fn)
    else a.load(fn(a.getProject()))
    setTimeout(render, 60)
  }
  function commercial(o) {
    editProject(function (cur) {
      return Object.assign({}, cur, { commercial: Object.assign({}, cur.commercial || {}, o) })
    })
  }
  function key(k, shift) {
    try {
      var ev = new KeyboardEvent('keydown', { key: k, code: 'Key' + k.toUpperCase(), ctrlKey: true, shiftKey: !!shift, bubbles: true })
      ;(D.body || D).dispatchEvent(ev)
    } catch (e) {}
    setTimeout(render, 80)
  }
  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000)
    return m < 1 ? 'az önce' : m < 60 ? m + ' dk önce' : m < 1440 ? Math.round(m / 60) + ' sa önce' : Math.round(m / 1440) + ' gün önce'
  }
  function syncSheet() {
    var h = host()
    if (!h) {
      var e = erp()
      return sheet('<div class="sh-sh"><b>Kayıt durumu</b><button data-x>✕</button></div><div class="sh-note">' + esc(e.on ? 'ERP: ' + (e.status || 'bağlı') + (e.savedAt ? ' · ' + e.savedAt : '') : 'Bu cihazda çalışıyorsun (ERP bağlantısı yok). Proje bu tarayıcıda saklanır.') + '</div>', 'list')
    }
    h.pending().then(function (p) {
      var st = p.status || {}
      var hd = st.online ? (st.pending ? st.pending + ' kayıt gönderilmeyi bekliyor' : 'Her şey ERP\'ye gönderildi') : 'İnternet yok — değişiklikler bu cihazda saklanıyor, bağlantı gelince kendiliğinden gönderilir'
      var x = '<div class="sh-sh"><b>Kayıt durumu</b><button data-x>✕</button></div><div class="sh-scroll"><div class="sh-note">' + esc(hd) + (st.last ? '<br><small>Son eşitleme: ' + esc(ago(st.last)) + '</small>' : '') + '</div>'
      p.projects.forEach(function (r) {
        x += '<div class="sh-opt"><b>' + esc(r.title + (r.quote_no ? ' · #' + r.quote_no : '')) + '</b><small>' + esc(ago(r.at)) + (r.err ? ' · ' + r.err : '') + '</small>'
        if (r.conflict) x += '<small class="sh-warn">⚠ ' + esc((r.conflict.by || 'Başka biri') + ' araya kayıt yapmış (' + (r.conflict.at || '') + ')') + '</small><div class="sh-acts"><button class="sh-btn" data-rs="' + esc(r.lid) + '" data-how="theirs">Onunkini aç</button><button class="sh-btn pri" data-rs="' + esc(r.lid) + '" data-how="mine">Benimkini kaydet</button></div>'
        else if (r.locked) x += '<small class="sh-warn">⚠ Bu çizim ' + esc(r.locked.owner || 'başkası') + '\'na ait, kaydedilemedi</small><div class="sh-acts"><button class="sh-btn" data-rs="' + esc(r.lid) + '" data-how="theirs">Vazgeç</button><button class="sh-btn pri" data-rs="' + esc(r.lid) + '" data-how="copy">Yeni proje olarak kaydet</button></div>'
        x += '</div>'
      })
      p.quotes.forEach(function (q) {
        x += '<div class="sh-opt"><b>📄 ' + esc(q.title) + '</b><small>Teklif · ' + esc(ago(q.at)) + ' · ERP Teklifler\'e işlenecek</small></div>'
      })
      x += '</div><div class="sh-acts"><button class="sh-btn pri big" data-sync' + (st.online ? '' : ' disabled') + '>⟳ Şimdi gönder</button></div>'
      sheet(x, 'list')
    })
  }
  function menu() {
    var h =
      '<div class="sh-sh"><b>Menü</b><button data-x>✕</button></div><div class="sh-scroll">' +
      '<button class="sh-opt" data-m="redo"><b>↷ Yinele</b></button>' +
      '<button class="sh-opt" data-m="draw"><b>✏️ Çizim ekranı</b><small>Orta kayıt, karolaj, panjur ayrıntısı, birleşik birim…</small></button>' +
      '<button class="sh-opt" data-m="bulk"><b>🧰 Toplu düzenle</b><small>Tüm projede panjur, sineklik, renk, cam…</small></button>' +
      '<button class="sh-opt" data-m="unit"><b>📏 Ünite çizimi (fiyatsız)</b></button>' +
      '<button class="sh-opt" data-m="desk"><b>🖥 Masaüstü görünüm</b><small>Saha ekranını kapatır (sağ alttaki düğmeyle geri açılır)</small></button>' +
      (host() && host().both ? '<button class="sh-opt" data-m="market"><b>⇄ Birim değiştir</b><small>Şu an: ' + (host().market === 'domestic' ? 'Yurt içi' : 'İhracat') + '</small></button>' : '') +
      (host() ? '<button class="sh-opt" data-m="out"><b>⎋ Çıkış yap</b></button><div class="sh-note">Vinesso Saha ' + esc(host().version) + '</div>' : '') +
      '</div>'
    var s = sheet(h, 'list')
    s.onclick = function (e) {
      var b = e.target.closest('[data-m]')
      if (!b) return
      var m = b.getAttribute('data-m')
      closeSheet()
      s.onclick = null
      if (m === 'redo') key('y')
      if (m === 'draw') peek('draw', /^Çizim/)
      if (m === 'bulk') OZ.extrasBulkOpen && OZ.extrasBulkOpen()
      if (m === 'unit') OZ.unitOpen && OZ.unitOpen()
      if (m === 'market') host().switchMarket()
      if (m === 'out') host().logout()
      if (m === 'desk') {
        setPref('off')
        setOn(false)
      }
    }
  }
  function extras(i) {
    if (!OZ.extrasBulkOpen) return
    OZ.extrasBulkOpen()
    // yalnız bu poz işaretli gelsin
    var t0 = Date.now()
    ;(function wait() {
      var bx = D.querySelectorAll('#ozk-ai [data-pp]')
      if (!bx.length) return Date.now() - t0 < 4000 && setTimeout(wait, 80)
      ;[].forEach.call(bx, function (x, k) {
        if (x.disabled) return
        if (x.checked !== (k === i)) {
          x.checked = k === i
          x.dispatchEvent(new Event('change', { bubbles: true }))
        }
      })
    })()
  }
  function newProject() {
    peek('proj', /^Projeler/)
    setTimeout(function () {
      var b = [].slice.call(D.querySelectorAll('#root button')).filter(function (x) {
        return /Yeni Proje Başlat/.test(x.textContent || '')
      })[0]
      if (b) b.click()
      else toast('Projeler ekranı açılamadı')
    }, 250)
  }
  function openProject(lid) {
    var pr = proj()
    if (pr && pr.id === lid) {
      S.tab = 'pozlar'
      goDraw()
      return render()
    }
    toast('Proje açılıyor…')
    S.want = lid
    OZ.erpOpen && OZ.erpOpen(lid)
  }
  function issued() {
    peek('quote', /^Müşteri Teklifi/)
    setTimeout(function () {
      var b = [].slice.call(D.querySelectorAll('#root button')).filter(function (x) {
        return /Teklif Verildi/.test(x.textContent || '')
      })[0]
      if (b) b.click()
      else toast('Teklif ekranında “✔ Teklif Verildi” düğmesine bas')
    }, 600)
  }

  /* ------------------------------------------------------------------ proje değişince */
  function onProjectChange() {
    var pr = proj()
    var id = pr && pr.id
    if (id && id !== S.pid) {
      var first = !S.pid
      S.pid = id
      S.sel = (pr.positions || []).length ? 0 : -1
      S.detail = false
      if (!first || S.want === id) {
        S.tab = 'pozlar'
        if (S.peek) unpeek()
      }
      S.want = null
    }
    if (S.sheet && S.sheet !== 'np' && S.sheet !== 'list') closeSheet()
    render()
  }
  // program sekmesi değişti (ör. "Yeni Proje" penceresi kapandı) → saha yeniden çizilsin
  setInterval(function () {
    if (!S.on) {
      if (wanted() && app()) setOn(true)
      return
    }
    var pr = proj()
    if (pr && pr.id !== S.pid) onProjectChange()
    // saha açıkken program Çizim sekmesinde kalır (poz işlevleri çizim bileşeninde); ERP açılışta Projeler'e geçirebilir
    if (!S.peek) {
      var act = D.querySelector('#root header nav button.bg-ink-700')
      if (act && !/^\s*Çizim/.test(act.textContent || '')) nav(/^Çizim/)
    }
    stBadge()
  }, 700)
  window.addEventListener('resize', function () {
    if (!S.on && wanted() && app()) setOn(true)
    if (S.on) render()
  })
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && S.on && S.sheet) closeSheet()
  })
  // Android geri tuşu: önce alt pencere, sonra bakılan ekran (çizim / teklif), sonra poz ayrıntısı, sonra Pozlar sekmesi
  function back() {
    if (!S.on) return false
    if (OZ.closeTop && OZ.closeTop()) return true
    if (S.sheet) return closeSheet(), true
    if (S.peek) return unpeek(), true
    if (S.detail && window.innerWidth < 900) return (S.detail = false), render(), true
    if (S.tab !== 'pozlar') return (S.tab = 'pozlar'), render(), true
    return false
  }
  OZ.saha = {
    back: back,
    on: function (v) {
      setPref(v ? 'on' : 'off')
      setOn(!!v)
    },
    state: function () {
      return { on: S.on, tab: S.tab, sel: S.sel, peek: S.peek, bound: !!AE }
    },
    render: render,
  }
})()
