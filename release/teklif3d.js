/* Vinesso CAD · müşteri 3D (online teklif linki) — otomatik üretilir: v6/build.py */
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

  
;(function () {
  var W = document.getElementById('oie3dWait')
  function fail() { if (W) W.textContent = W.getAttribute('data-err') || '3D' }
  function okImg(u) {
    u = String(u || '')
    var b = u.indexOf(';base64,')
    return b > 0 && /^data:image\/(png|jpeg|webp|gif|svg\+xml)$/.test(u.slice(0, b)) && !/[^A-Za-z0-9+\/=]/.test(u.slice(b + 8)) ? u : ''
  }
  function cl(h) {
    return String(h || '')
      .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
      .replace(/<(script|iframe|object|embed|base|meta|link|foreignObject)\b[^>]*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
  }
  function run(txt) {
    var E = JSON.parse(txt), du = E.du || []
    var D = JSON.parse(JSON.stringify(E.d).replace(/oie-du\/(\d{1,5})\//g, function (m, n) { return okImg(du[+n]) }))
    D.spec = cl(D.spec)
    ;(D.positions || []).forEach(function (p) { p.svg = cl(p.svg) })
    D.logo = okImg(D.logo)
    D.vinLogo = okImg(D.vinLogo)
    D.customer = D.customer || {}
    D.company = D.company || {}
    var L = c3dL(D.lang)
    var st = document.createElement('style')
    st.textContent = c3dCSS()
    document.head.appendChild(st)
    if (W) W.remove()
    document.body.insertAdjacentHTML('beforeend', c3dBody(L))
    customerApp(D, L, window.OZK3)
  }
  var el = document.getElementById('ozk-data')
  if (el) { try { run(el.textContent) } catch (e) { fail() } return }
  if (!window.OZK3 || !window.DecompressionStream) return fail()
  var q = location.search.indexOf('p=1') >= 0 ? '&p=1' : ''
  fetch(location.pathname + '?g=3dd' + q, { credentials: 'omit' })
    .then(function (r) { if (!r.ok || !r.body) throw 0; return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text() })
    .then(run)
    .catch(fail)
})();
