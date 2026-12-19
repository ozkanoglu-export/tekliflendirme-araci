#!/usr/bin/env python3
"""
Özkanoğlu PenCAD — görsel/ek özellik katmanı derleyicisi
--------------------------------------------------------
Girdi : v6/kaynak/ozkanoglu_pencad_60.html  (Furkan / Antigravity derlemesi — el sürülmez)
Çıktı : release/Vinesso-CAD-6.2.html

• Yamalar sabit metin değil DESEN ile bulunur: Antigravity yeniden derleyip
  değişken adlarını değiştirse de doğru yer bulunur.
• Her desen tam beklenen sayıda eşleşmek zorunda; eşleşmezse derleme durur.
• Her yama "window.OZKV yoksa orijinal davranış" şeklindedir.
• Hesap / fiyat / analiz / kayıt mantığı değiştirilmez.
Kullanım:  python3 v6/build.py
"""
import os
import base64
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'v6' / 'kaynak' / 'ozkanoglu_pencad_60.html'
GOR = ROOT / 'v6' / 'gorsel'
OUT = ROOT / 'release' / 'Vinesso-CAD-6.2.html'
ID = r'[\w$]+'

html = SRC.read_text(encoding='utf-8')
MOD_OPEN = '<script type="module" crossorigin>'
i0 = html.index(MOD_OPEN) + len(MOD_OPEN)
j0 = html.index('</script>', i0)
js = html[i0:j0]


def find1(pattern, name):
    ms = list(re.finditer(pattern, js))
    if len(ms) != 1:
        sys.exit(f'DESEN BULUNAMADI ({len(ms)} kez): {name}\n  desen: {pattern[:140]}')
    return ms[0]


def sub(pattern, repl, name, expected=1):
    global js
    ms = list(re.finditer(pattern, js))
    if len(ms) != expected:
        sys.exit(f'YAMA EŞLEŞMEDİ ({len(ms)} kez, beklenen {expected}): {name}\n  desen: {pattern[:140]}')
    js = re.sub(pattern, repl, js)
    print(f'  ✓ {name}')


def lang_var_before(pos):
    """Teklif bileşeninde dil değişkeni: X=DICT[c.language]??DICT.TR"""
    best = None
    for m in re.finditer(rf'({ID})=({ID})\[({ID})\.language\]\?\?\2\.TR', js[:pos]):
        best = m
    if not best:
        sys.exit('Dil değişkeni bulunamadı')
    return best.group(3)


# ------------------------------------------------------------ çizim bileşeni
m = find1(rf'const ({ID})=je\.useId\(\)\.replace\(/:/g,""\),({ID})=({ID})==="paper",({ID})=\(({ID})\.coupledUnits\?\.length\?\?0\)>0,({ID})=\4\?{ID}\(\5,({ID})\):null,({ID})=\6\?\6\.units:\[', 'çizim bileşeni başlığı')
R, P, POS, CAT, UNITS = m.group(1), m.group(2), m.group(5), m.group(7), m.group(8)
LAYV, HASCU = m.group(6), m.group(4)  # çizim: birleşik yerleşim değişkeni (E) / birleşik mi (w)
JSX = find1(rf'({ID})\.jsxs\("defs",\{{children:\[{ID}\.jsxs\("linearGradient",\{{id:`glass-\$\{{{re.escape(R)}\}}`', 'jsx').group(1)
mp = find1(rf'fill:({ID}),stroke:({ID})\.stroke,strokeWidth:({ID})\*\.7\}}\),!({ID})\?\.panel&&({ID})\.rect\.w>80&&', 'cam dikdörtgeni')
MT, BE, O, PT, GE = mp.group(1), mp.group(2), mp.group(3), mp.group(4), mp.group(5)
CT = find1(rf'class ({ID}) extends {ID}\{{constructor\(e,t,r,o,l,c,h,m,f\)\{{super\(e,t,r,o,l,c,h,m,f\),this\.isCanvasTexture=!0', 'CanvasTexture').group(1)
print(f'  · değişkenler: R={R} P={P} pos={POS} cat={CAT} units={UNITS} jsx={JSX} O={O} CanvasTexture={CT}')

E = re.escape
OZ = 'window.OZKV'

sub(rf'(SILVER_GREY:\{{[^{{}}]*\}})\}},series:\{{ATLANTIK_750:',
    rf'\1,...({OZ}?OZKV.extraColors():{{}})}},series:{{ATLANTIK_750:',
    'REHAU kartelası + kullanıcı renkleri kataloğa eklenir')

sub(rf'children:\[{E(JSX)}\.jsxs\("defs",\{{children:\[{E(JSX)}\.jsxs\("linearGradient",\{{id:`glass-\$\{{{E(R)}\}}`',
    f'children:[{JSX}.jsxs("defs",{{children:[...({OZ}?OZKV.defs({JSX},{R},{P},{CAT},{POS},{UNITS}):[]),{JSX}.jsxs("linearGradient",{{id:`glass-${{{R}}}`',
    'çizim SVG tanımları (cam / profil / doku)')

sub(rf'{E(MT)}={E(PT)}\?\.panel\?{E(BE)}\.fill:{E(PT)}\?\.frosted\?`url\(#frosted-\$\{{{E(R)}\}}\)`:`url\(#glass-\$\{{{E(R)}\}}\)`',
    f'{MT}={PT}?.panel?{BE}.fill:({OZ}&&OZKV.glassFill({PT},{R},{P}))||({PT}?.frosted?`url(#frosted-${{{R}}})`:`url(#glass-${{{R}}})`)',
    'cam dolgusu cam türüne göre')

sub(rf'fill:{E(MT)},stroke:{E(BE)}\.stroke,strokeWidth:{E(O)}\*\.7\}}\),!{E(PT)}\?\.panel&&{E(GE)}\.rect\.w>80&&',
    f'fill:{MT},stroke:{BE}.stroke,strokeWidth:{O}*.7}}),{OZ}?OZKV.paneFx({JSX},{GE}.rect,{PT},{P},{O},{R}):null,!{PT}?.panel&&!{OZ}&&{GE}.rect.w>80&&',
    'cam efektleri (yansıma, ara çıta, lamine kenarı)')

mf = find1(rf'({ID})=\(({ID}),({ID}),({ID}),({ID}),({ID}),({ID}),({ID}),({ID})=!1\)=>\{{const ({ID})=Math\.min\(\6,\4/3,\5/3\)', 'kasa halkası fonksiyonu')
FE = mf.group(1)
args = [mf.group(k) for k in range(2, 10)]
a_def = ','.join(args[:-1]) + f',{args[-1]}=!1'
a_call = ','.join(args)
sub(E(mf.group(0)),
    f'{FE}=({a_def})=>{OZ}?OZKV.ring({JSX},{R},{P},{O},{FE}0,{a_call}):{FE}0({a_call}),{FE}0=({a_def})=>{{const {mf.group(10)}=Math.min({args[4]},{args[2]}/3,{args[3]}/3)',
    'kasa / kanat gerçekçi profil')

sub(rf'({ID})\.mullions\.map\(({ID})=>(?=\2\.dir==="v"\?{E(JSX)}\.jsx\("rect",\{{x:\2\.axis-({ID})/2,y:\2\.from,width:\3,height:\2\.to-\2\.from,fill:({ID})\.fill,stroke:\4\.stroke,strokeWidth:({ID})\}})',
    rf'\1.mullions.map(\2=>{OZ}?OZKV.bar({JSX},{R},{P},\5,\2,\3,\4):',
    'ortakayıt gerçekçi profil')

sub(rf'className:`select-none \$\{{({ID})\}}`,role:"img"',
    rf'className:`select-none ${{{P}?"ozk-paper":"ozk-canvas"}} ${{\1}}`,role:"img"',
    'çizim SVG sınıfı (gündüz modu için)')


# ------------------------------------------------------------ sandviç paneller: PVC ve alüminyum, 24 / 42 mm
sub(r'(PNL04101S:\{[^{}]*\})\}', rf'\1,...({OZ}?OZKV.extraGlasses():{{}})}}', 'sandviç paneller kataloğa eklenir (PVC / alüminyum, 24 / 42 mm)')

# ------------------------------------------------------------ teklif: cam adları
for pat, name in [
    (rf'children:\[({ID})\.name," \[Ug="', 'teklif: cam adı (detaylı kart)'),
    (rf'`\$\{{({ID})\.name\}} \[Ug=\$\{{', 'teklif: cam adı (dolgu tablosu)'),
    (rf'"82 mm 4-Cam Alu Panel \(RC2\)":({ID})\.name', 'teklif: cam adı (kompakt kart)'),
]:
    mm = find1(pat, name)
    lv = lang_var_before(mm.start())
    v = mm.group(1)
    rep = mm.group(0).replace(f'{v}.name', f'({OZ}?OZKV.gName({v},{lv}.language):{v}.name)', 1)
    sub(E(mm.group(0)), rep.replace('\\', '\\\\'), name)

# ------------------------------------------------------------ teklif: kişi, adres, Vinesso
sub(r'"ABT CAD"', f'({OZ}?OZKV.userName():"Özkanoğlu")', 'ABT CAD varsayılanı → giriş yapan kişi', expected=3)
sub(rf'({ID})\.drawnBy\|\|"Özkanoğlu CAD"', rf'({OZ}?OZKV.fixDrawn(\1.drawnBy):(\1.drawnBy||"Özkanoğlu CAD"))', 'proje formu: çizen kişi', expected=2)
# yeni çizim penceresi: "Çizen" açık olan (başkasının) projeden değil, GİRİŞ YAPAN kişiden gelir (kullanıcı: "herkesin kendi adı yazsın")
_nd = find1(rf'const ({ID})=({ID})==="new"\|\|\2==="welcome".{{0,900}}?useState\(\({E(OZ)}\?OZKV\.fixDrawn\(({ID})\.drawnBy\)', 'yeni çizim: çizen alanı')
sub(E(f'useState(({OZ}?OZKV.fixDrawn({_nd.group(3)}.drawnBy)'), f'useState(({OZ}?({_nd.group(1)}?OZKV.userName():OZKV.fixDrawn({_nd.group(3)}.drawnBy))', 'yeni çizim: çizen = giriş yapan kişi')
# pencere her açılışta alanları sıfırlayan useEffect de "yeni"de açık projenin çizenini (ör. Furkan) geri yazıyordu → yeni/hoş geldin'de giriş yapan kişi
_ne = find1(rf'const ({ID})=({ID})==="new"\|\|\2==="welcome";({ID})\(\1\?({ID})\(\):({ID})\.quoteNo\),({ID})\(\1\?"":\5\.projectName\),({ID})\(\({E(OZ)}\?OZKV\.fixDrawn\(\5\.drawnBy\)', 'yeni çizim: açılışta çizen sıfırlama')
sub(E(_ne.group(0)), _ne.group(0)[:-len(f'({OZ}?OZKV.fixDrawn({_ne.group(5)}.drawnBy)')] + f'({OZ}?({_ne.group(1)}?OZKV.userName():OZKV.fixDrawn({_ne.group(5)}.drawnBy))', 'yeni çizim: açılışta çizen = giriş yapan kişi')
sub(rf'({ID})\.trim\(\)\|\|"Özkanoğlu CAD"', rf'\1.trim()||({OZ}?OZKV.userName():"Özkanoğlu CAD")', 'yeni proje: çizen kişi')
sub(r'address:"Yapraklı Bulvarı Şht\. A\.Kadir Acar Sok\. No: 8 / ÇANKIRI — TÜRKİYE"',
    'address:"Fatih Mah. Şht. A.Kadir Acar Sok. No: 8/A Merkez / ÇANKIRI — TÜRKİYE"', 'firma adresi güncellendi')
sub(rf'children:\[({ID})\.drawnBy,": "\]\}}\),({ID})\.jsx\("strong",\{{children:({ID})\.drawnBy\}}\)',
    rf'children:[\1.drawnBy,": "]}}),\2.jsx("strong",{{children:{OZ}?OZKV.drawnByLabel(\3.drawnBy):\3.drawnBy}})',
    'teklif: çizen / teklif veren (ad soyad · telefon)')
mv = find1(rf'children:(\[({ID})\.jsx\("img",\{{src:({ID})\.VINESSO,alt:"VINESSO",className:"h-\[17px\] w-auto object-contain"\}}\),\2\.jsx\("span",\{{className:"h-3\.5 w-px bg-slate-300"\}}\),\2\.jsx\("span",\{{className:"[^"]*",children:{ID}\.language==="TR"\?"Yurt Dışı İhracat Markamız":"International Export Brand"\}}\)\])', 'Vinesso rozeti')
sub(E(mv.group(0)), f'children:{OZ}?[OZKV.vinessoLockup({mv.group(2)},{mv.group(3)}.VINESSO,{mv.group(3)}.OZKANOGLU_MARK)]:{mv.group(1)}'.replace('\\','\\\\'),
    'teklif: Vinesso imzası "by ÖZKANOĞLU" ("ihracat markamız" kaldırıldı)')


# ------------------------------------------------------------ program adı: VİNESSO CAD (yalnız görünen yazılar; dosya biçimi/kimlikler aynı)
sub(r'children:"ÖZKANOĞLU"\}\),(\w+)\.jsx\("span",\{className:"([^"]*)",children:"PenCAD 6\.0"\}\)',
    r'children:"VİNESSO"}),\1.jsx("span",{className:"\2",children:"CAD 6.2"})', 'ad: üst başlık VİNESSO CAD 6.2')
sub(r'"Klavye Kısayolları — PenCAD 6\.0"', '"Klavye Kısayolları — Vinesso CAD 6.2"', 'ad: kısayollar başlığı')
sub(r'geçerli bir Özkanoğlu PenCAD \(', 'geçerli bir Vinesso CAD (', 'ad: proje dosyası uyarısı')
sub(r'— PenCAD 6\.0 İhracat Projesi', '— Vinesso CAD İhracat Projesi', 'ad: örnek proje adı')

# ------------------------------------------------------------ teklif: montaj, dahil/hariç, profil bölümü
# Toplam fonksiyonu: montaj yalnızca tikliyse eklenir; tiksizken toplamlar 6.0 ile birebir aynı
mt = find1(rf'const ({ID})=({ID})\(({ID})\+({ID})\+({ID})\+({ID})\),({ID})=\2\(\1\*Math\.min\(100,Math\.max\(0,({ID})\.discountPercent\)\)/100\)', 'toplam fonksiyonu')
TV = mt.group(8)
# toplam fonksiyonunun katalog parametresi (kur): function X(poz,katalog,ticari,ayar,özel){const l=poz.map(L=>kl(L,katalog,…))
_tf = None
for _m in re.finditer(rf'function {ID}\(({ID}),({ID}),({ID}),({ID}),({ID})\)\{{const {ID}=\1\.map\(({ID})=>{ID}\(\6,\2,\3,\4,\5\)\)', js[:mt.start()]):
    _tf = _m
if not _tf or _tf.group(3) != TV:
    sys.exit('toplam fonksiyonu başlığı bulunamadı')
TCAT = _tf.group(2)
# v13.85 yurt içi masrafları (ölçü alma, yol, montaj, söküm, nakliye…): commercial.domCosts boşsa 0 → toplamlar birebir aynı
sub(E(mt.group(0)), (f'const __oI={OZ}&&OZKV.instCost?OZKV.instCost({TV},{TCAT}):0,__oX={OZ}&&OZKV.extraCost?OZKV.extraCost({TV},{TCAT}):0,__oH={OZ}&&OZKV.hiddenCost?OZKV.hiddenCost({TV},{TCAT}):0,__oG={OZ}&&OZKV.hiddenGross?OZKV.hiddenGross({TV},{TCAT}):0,{mt.group(1)}={mt.group(2)}({mt.group(3)}+{mt.group(4)}+{mt.group(5)}+{mt.group(6)}+__oI+__oX+__oG),'
                     f'{mt.group(7)}={mt.group(2)}(({OZ}?{mt.group(3)}+__oG:{mt.group(1)})*Math.min(100,Math.max(0,{TV}.discountPercent))/100)').replace('\\', '\\\\'),
    'toplam: montaj bedeli + iskonto yalnız ürün tutarına (ambalaj/palet/nakliye/montaj iskontosuz)')
# Hedef fiyattan iskonto oranı: oran artık ürün tutarı üzerinden hesaplanır
sub(rf'(function {ID}\(({ID}),({ID}),({ID})\)\{{const ({ID})=\2/\(1\+Math\.max\(0,\4\.vatPercent\)/100\);if\(\3\.subtotal<=0\)return 0;const ({ID})=\(\3\.subtotal-\5\)/)\3\.subtotal\*100;',
    rf'\1({OZ}?\3.products:\3.subtotal)*100;', 'hedef fiyat: iskonto oranı ürün tutarına göre')
# v13.88 hedef fiyat: satırsız (gömülü) yurt içi masrafı iskontodan sonra tam kaldığı için oran ham ürün tutarına göre (OZKV.targetDisc)
sub(rf'const ({ID})=\(({ID})\.subtotal-({ID})\)/\({E(OZ)}\?\2\.products:\2\.subtotal\)\*100;',
    rf'const \1={OZ}&&OZKV.targetDisc?OZKV.targetDisc(\2,\3):(\2.subtotal-\3)/({OZ}?\2.products:\2.subtotal)*100;', 'hedef fiyat: gömülü masraf')
sub(rf'(packaging:{ID},pallet:{ID},freight:{ID},)(subtotal:)', r'\1installation:__oI,domExtra:__oX,domHidden:__oH,domHiddenGross:__oG,\2', 'toplam: montaj + yurt içi masraf alanı')
sub(rf'(grossProfit:{ID}-{ID}-{ID}-{ID}-{ID}-{ID})\}}', r'\1-__oI-__oX-__oH}', 'toplam: brüt kâr montaj + yurt içi masraf düşümü')

# Poz başlığı "Sistem / Seri": yalnız marka + seri adı (parantezli ray / mm / odacık ayrıntısı müşteri teklifinde kalabalık — kullanıcı isteği)
sub(rf'({ID})=({ID})\?({ID})\.map\(({ID})=>`\$\{{\4\.brand\}} \$\{{\4\.name\}}`\)\.join\(" \+ "\):`\$\{{({ID})\.brand\}} \$\{{\5\.name\}} \(\$\{{\5\.thickness\}} mm\$\{{\5\.chambers\?`, \$\{{\5\.chambers\}} \$\{{({ID})\.chambers\}}`:""\}}\)`',
    lambda m: (f'{m.group(1)}={m.group(2)}?{m.group(3)}.map({m.group(4)}=>{OZ}?OZKV.seriesLabel({m.group(4)}):`${{{m.group(4)}.brand}} ${{{m.group(4)}.name}}`).join(" + "):'
               f'{OZ}?OZKV.seriesLabel({m.group(5)}):`${{{m.group(5)}.brand}} ${{{m.group(5)}.name}} (${{{m.group(5)}.thickness}} mm${{{m.group(5)}.chambers?`, ${{{m.group(5)}.chambers}} ${{{m.group(6)}.chambers}}`:""}})`'),
    'teklif: poz başlığında yalnız seri adı')

# Garanti dışı notu (kullanıcı isteği): çizimde ENGEL / UYARI veren poz teklife girerse kartın altında küçük not + sebep.
# Fiyat / tutar değişmez; yalnız kart kutusuna data-ozk-wn özniteliği eklenir (CSS ::after ile basılır).
mw = find1(rf'const ({ID})=({ID})\.coupledUnits&&\2\.coupledUnits\.length>0\?{ID}\(\2,{ID}\):null,', 'teklif kartı: birleşik birimler')
mg = find1(rf',{ID}=({ID})\.sashes\.filter\(({ID})=>\2\.active&&\2\.handleMode==="custom_bottom"\)', 'teklif kartı: geometri')
sub(r'return n\.jsxs\("div",\{className:"print-avoid-break overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-sm",children:\[',
    f'return n.jsxs("div",{{className:"print-avoid-break overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-sm",...({OZ}?OZKV.warrantyAttrs({mg.group(1)},{mw.group(1)}):{{}}),children:[',
    'teklif kartı: garanti dışı notu')

# Sineklik (kullanıcı 09.12): fiyat m² ("sinekliği m2 olarak hesapla … 200x140 … m2'si 35'ten neredeyse 98") ve yalnız hareketli
# kanada ("sadece açılan kanat için"; HOK 1500 mm üstü otomatik çift, seçenekli; sürmede yalnız hareketli kanat).
# Parçalar programın geometrisinden OZKV.fsAttach ile flyscreenSpec.parts / areaM2'ye yazılır; fiyat = areaM2 × €/m².
# Kesim listesi + üretim CSV'si + teklif notu + panel parça parça. Çizim (2D / 3D) aşağıda parça parça.
sub(E('function lo(i,e){'), 'function lo(i,e){const __g=lo0(i,e);return window.OZKV&&OZKV.fsAttach?OZKV.fsAttach(i,__g):__g}function lo0(i,e){', 'sineklik: geometriye parçalar')
# v13.130 (kullanıcı 09.12): sineklik fiyatı ADET — pencere kanadı 40 €, kapı kanadı 50 €, sürme kanat 60 €; duble = 2 adet.
# Türe göre ayrı satır (anahtar extra|FLYSCREEN_x|win/door/slide, Maliyet'te düzenlenebilir).
sub(E('Y.push({group:"extra",subGroup:"Sineklik",priceKey:tt,baseUnitPrice:Te,label:`${Re.name} (${l.flyscreenSpec.outerW}×${l.flyscreenSpec.outerH} mm)`,code:fe,quantity:l.flyscreenSpec.perimeterM,unit:"Mt",unitPrice:Ae,total:l.flyscreenSpec.perimeterM*Ae})'),
    'for(const __r of (window.OZKV&&OZKV.fsPcs?OZKV.fsPcs(l.flyscreenSpec):[{k:"win",n:1,p:40,t:"pencere kanadı",dim:l.flyscreenSpec.outerW+" × "+l.flyscreenSpec.outerH}])){const __pk=tt+"|"+__r.k,__u=Mi(__pk,__r.p,o);Y.push({group:"extra",subGroup:"Sineklik",priceKey:__pk,baseUnitPrice:__r.p,label:`${Re.name} — ${__r.t} (${__r.dim} mm)`,code:fe,quantity:__r.n,unit:"Adet",unitPrice:__u,total:__r.n*__u})}',
    'sineklik: adet fiyat (pencere 40 / kapı 50 / sürme 60 €)')
for _k in ('SABIT', 'MENTESELI', 'PILELI'):
    sub(rf'(FLYSCREEN_{_k}:\{{key:"FLYSCREEN_{_k}",name:"[^"]*",unit:)"Mt"', r'\1"m²"', f'sineklik katalog birimi m² ({_k})')
sub(E('if(l.flyscreenSpec.enabled){const fe=l.flyscreenSpec;p.push({category:"flyscreen",role:"flyscreen",code:"ALU.SNK.3040",name:"Sineklik Alüminyum Kasa (30×40 mm)",length:fe.cutHorizMm,qty:2,angle:"45/45",label:"Sineklik yatay (üst/alt)"}),p.push({category:"flyscreen",role:"flyscreen",code:"ALU.SNK.3040",name:"Sineklik Alüminyum Kasa (30×40 mm)",length:fe.cutVertMm,qty:2,angle:"45/45",label:"Sineklik dikey (yan)"})}'),
    'if(l.flyscreenSpec.enabled){const fe=l.flyscreenSpec;window.OZKV&&OZKV.fsCutPush?OZKV.fsCutPush(p,fe):(p.push({category:"flyscreen",role:"flyscreen",code:"ALU.SNK.3040",name:"Sineklik Alüminyum Kasa (30×40 mm)",length:fe.cutHorizMm,qty:2,angle:"45/45",label:"Sineklik yatay (üst/alt)"}),p.push({category:"flyscreen",role:"flyscreen",code:"ALU.SNK.3040",name:"Sineklik Alüminyum Kasa (30×40 mm)",length:fe.cutVertMm,qty:2,angle:"45/45",label:"Sineklik dikey (yan)"}))}',
    'sineklik kesim: parça başına')
sub(E('`${E.outerW} × ${E.outerH}`,`${E.meshClearW} × ${E.meshClearH}`,`${2*R.pos.qty} adet × ${E.cutHorizMm} mm`,`${2*R.pos.qty} adet × ${E.cutVertMm} mm`'),
    '...(window.OZKV&&OZKV.fsCsv?OZKV.fsCsv(E,R.pos.qty):[`${E.outerW} × ${E.outerH}`,`${E.meshClearW} × ${E.meshClearH}`,`${2*R.pos.qty} adet × ${E.cutHorizMm} mm`,`${2*R.pos.qty} adet × ${E.cutVertMm} mm`])',
    'sineklik üretim CSV: parça parça')
sub(E('n.jsxs("strong",{children:[re.spec.outerW," × ",re.spec.outerH," mm"]})," (Net Tül: ",re.spec.meshClearW," × ",re.spec.meshClearH," mm)"'),
    'n.jsxs("strong",{children:[window.OZKV&&OZKV.fsDim?OZKV.fsDim(re.spec):re.spec.outerW+" × "+re.spec.outerH," mm"]})," (Net Tül: ",window.OZKV&&OZKV.fsMesh?OZKV.fsMesh(re.spec):re.spec.meshClearW+" × "+re.spec.meshClearH," mm)"',
    'teklif notu: sineklik parça ölçüleri')
sub(E('n.jsxs("strong",{className:"text-white",children:[qe.flyscreenSpec.outerW," × ",qe.flyscreenSpec.outerH," mm"]})'),
    'n.jsxs("strong",{className:"text-white",children:[window.OZKV&&OZKV.fsDim?OZKV.fsDim(qe.flyscreenSpec):qe.flyscreenSpec.outerW+" × "+qe.flyscreenSpec.outerH," mm"]})', 'panel: sineklik dış ölçü')
sub(E('n.jsxs("strong",{className:"text-emerald-300",children:[qe.flyscreenSpec.meshClearW," × ",qe.flyscreenSpec.meshClearH," mm"]})'),
    'n.jsxs("strong",{className:"text-emerald-300",children:[window.OZKV&&OZKV.fsMesh?OZKV.fsMesh(qe.flyscreenSpec):qe.flyscreenSpec.meshClearW+" × "+qe.flyscreenSpec.meshClearH," mm"]})', 'panel: sineklik tül')
sub(E('n.jsxs("strong",{className:"text-amber-300",children:["2×",qe.flyscreenSpec.cutHorizMm," + 2×",qe.flyscreenSpec.cutVertMm," mm"]})'),
    'n.jsxs("strong",{className:"text-amber-300",children:[window.OZKV&&OZKV.fsCut?OZKV.fsCut(qe.flyscreenSpec):"2×"+qe.flyscreenSpec.cutHorizMm+" + 2×"+qe.flyscreenSpec.cutVertMm," mm"]})', 'panel: sineklik kesim')
sub(E('n.jsx("option",{value:"PILELI_DIKEY",children:"Pileli Dikey Sineklik"})]}),qe.flyscreenSpec.enabled&&'),
    'n.jsx("option",{value:"PILELI_DIKEY",children:"Pileli Dikey Sineklik"})]}),window.OZKV&&OZKV.fsUi?OZKV.fsUi(n,ke,qe,It):null,qe.flyscreenSpec.enabled&&', 'panel: HOK sineklik seçeneği')
sub(E('flyscreen:{type:o,color:i.flyscreen?.color||r,frameDepthMm:Number(i.flyscreen?.frameDepthMm)||30,frameFaceMm:Number(i.flyscreen?.frameFaceMm)||40}'),
    'flyscreen:{type:o,color:i.flyscreen?.color||r,frameDepthMm:Number(i.flyscreen?.frameDepthMm)||30,frameFaceMm:Number(i.flyscreen?.frameFaceMm)||40,...(i.flyscreen?.hok==="single"||i.flyscreen?.hok==="double"?{hok:i.flyscreen.hok}:{})}',
    'sineklik: HOK seçimi korunur')

# Sineklik çizimi (kullanıcı 09.12: "2D ve 3D çizimde de sinekliği düzelt"): 2D ve 3D sineklik programın kendi çizimiyle,
# yalnız parça başına (OZKV.fsRects: hareketli kanat / HOK yarımları / sürme hareketli kanat / Perge bütün-duble) çizilir.
# Parça yoksa (eski davranış) bütün kasa. Sineklik sipariş listesi de parça parça (aynı ölçüler tek satır).
_s2 = '(c||Je>.01)&&W.flyscreenSpec.enabled&&(()=>{const at=W.flyscreenSpec.type,'
_i2 = js.find(_s2); _j2 = js.find('})(),Me.shutter?.enabled&&', _i2)
assert _i2 > 0 and _j2 > _i2
_b2 = js[_i2 + len('(c||Je>.01)&&W.flyscreenSpec.enabled&&(()=>{'):_j2]
sub(E(js[_i2:_j2] + '})(),Me.shutter?.enabled&&'),
    '(c||Je>.01)&&W.flyscreenSpec.enabled&&(window.OZKV&&OZKV.fsRects?OZKV.fsRects(W):[{x:0,y:0,w:W.W,h:W.H}]).map((__r,__i)=>n.jsxs("g",{transform:__r.mir?`translate(${__r.x+__r.w},${__r.y}) scale(-1,1)`:`translate(${__r.x},${__r.y})`,children:[__r.dbl?n.jsx("clipPath",{id:`fsc-${R}-${__i}`,children:n.jsx("rect",{x:-400,y:-400,width:__r.w+400-Math.min(40,__r.w/12)/2-X,height:__r.h+800})}):null,n.jsx("g",{clipPath:__r.dbl?`url(#fsc-${R}-${__i})`:void 0,children:((W)=>{' + _b2 + '})({...W,W:__r.w,H:__r.h})}),__r.fw?n.jsxs("g",{className:"pointer-events-none",opacity:c?.94:.62,children:[n.jsx("rect",{x:0,y:0,width:__r.fw,height:__r.h,fill:"none",stroke:Ke.fill,strokeWidth:Math.min(40,__r.w/12),strokeOpacity:.85}),n.jsx("rect",{x:0,y:0,width:__r.fw,height:__r.h,fill:"none",stroke:Ke.stroke,strokeWidth:X})]}):null]},"fsp"+__i)),Me.shutter?.enabled&&',
    '2D: sineklik parça parça')
_s3 = ',Z.flyscreenSpec.enabled){const ce=Z.flyscreenSpec.type,'
_i3 = js.find(_s3); _j3 = js.find('}if(fe.add(Pe),K.shutter?.enabled', _i3)
assert _i3 > 0 and _j3 > _i3
_b3 = js[_i3 + len(',Z.flyscreenSpec.enabled){'):_j3]
sub(E(js[_i3:_j3] + '}if(fe.add(Pe),K.shutter?.enabled'),
    ',Z.flyscreenSpec.enabled){const __P=Pe;for(const __r of (window.OZKV&&OZKV.fsRects?OZKV.fsRects(Z):[{x:0,y:0,w:Z.W,h:Z.H}])){const D=__r.w*U,B=__r.h*U,Pe=new mi;Pe.position.set((__r.mir?__r.x+__r.w:__r.x)*U,(Z.H-__r.y-__r.h)*U,0);if(__r.mir)Pe.scale.x=-1;__P.add(Pe);{' + _b3 + ';if(__r.dbl&&ce!=="MENTESELI"&&Pe.children[0])Pe.children[0].visible=!1;if(__r.fw&&ce!=="MENTESELI"){const __f=rl(__r.fw*U,B,Ie,Le,gt,gt,!1);__f.position.set(0,0,st);Pe.add(__f)}}}}if(fe.add(Pe),K.shutter?.enabled',
    '3D: sineklik parça parça')
sub(E('if(g.flyscreenSpec?.enabled){const w=g.flyscreenSpec;l.push({pozLabel:v,unitLabel:C,qty:y,typeLabel:bl(w.type),colorName:w.colorName,outerW:w.outerW,outerH:w.outerH,meshW:w.meshClearW,meshH:w.meshClearH,cutHorizMm:w.cutHorizMm,cutVertMm:w.cutVertMm})}'),
    'if(g.flyscreenSpec?.enabled){const w=g.flyscreenSpec;(window.OZKV&&OZKV.fsRowParts?OZKV.fsRowParts(w):[{n:1,w:w.outerW,h:w.outerH,mw:w.meshClearW,mh:w.meshClearH}]).forEach(z=>l.push({pozLabel:v,unitLabel:C,qty:y*z.n,typeLabel:bl(w.type),colorName:w.colorName,outerW:z.w,outerH:z.h,meshW:z.mw,meshH:z.mh,cutHorizMm:z.w,cutVertMm:z.h}))}',
    'sineklik sipariş listesi: parça parça')

# Aksesuar markası teklifte (kullanıcı 09.12: "adopene roto atıyorum teklifte görünmüyor"): Donanım satırı seri varsayılanı yerine
# kanatlara atılan aksesuarın markasını yazar (OZKV.hwBrand; varsayılanla aynı aileyse yazı birebir aynı).
sub(E('Array.from(new Set(Y.map(re=>re.hardwareBrand))).join(" + ")," — ",Sl(_,A)'),
    '(window.OZKV&&OZKV.hwBrand?OZKV.hwBrand(Array.from(new Set(Y.map(re=>re.hardwareBrand))).join(" + "),A.leaves.map(re=>re.hardwareKey),t):Array.from(new Set(Y.map(re=>re.hardwareBrand))).join(" + "))," — ",Sl(_,A)', 'teklif: aksesuar markası kanattan')
sub(E('," — ",Sl(_,A)," · ",j.isAluPanelDoor'),
    '," — ",Sl(_,A),(window.OZKV&&OZKV.hwNames?OZKV.hwNames(A.leaves,t):"")," · ",j.isAluPanelDoor', 'teklif: seçilen aksesuar adı')

# v13.135 fiyat defteri: proje normalleştirilirken (her yükleme yolu: açılış, Projeler, ERP, JSON, kayıtlı liste) fiyat değişikliğinden
# önceki projeye eski birim fiyat çakılır (OZKV.pbPin) → verilmiş tekliflerin tutarı katalog fiyatı değişse de oynamaz.
sub(E('function Xa(i,e){const t=S0("default");'),
    'function Xa(i,e){i=window.OZKV&&OZKV.pbPin?OZKV.pbPin(i):i;const t=S0("default");', 'fiyat defteri: eski projeye eski fiyat')
# yeni proje fiyat defterinin güncel sürümüyle doğar (kayıtta priceBook kalır → birim çevirisi bir daha uygulanmaz)
sub(E('function S0(i="default"){const e=new Date()'),
    'function S0(i="default"){const _r=S0_(i);if(_r&&window.OZKV&&OZKV.pbVer)_r.priceBook=OZKV.pbVer;return _r}function S0_(i="default"){const e=new Date()', 'fiyat defteri: yeni proje damgalı')

# v13.138 basit sürme (Perge / SLINOVA / SLINOVA X): aksesuar seti HAREKETLİ KANAT BAŞINA (kullanıcı 10.12: "perge çift sürme için şuanki
# aksesuar fiyatı 2 kanat için olan fiyat, yarıya düşür, hareketli kanat başı bir aksesuar … sabit kanat yapma seçeneğimiz de olsun").
# Set fiyatı katalogda yarıya iner (OZKV.pbCatalog), adet = hareketli kanat sayısı (2) → mevcut teklif tutarı AYNI; "Sabit kanat"
# (slideLeftHandle "fixed") seçilince sol (4 kanatta sol orta) kanat sabit, kolsuz, kaymaz → 1 set.
sub(E('p=e.slideLeftHandle??"flush_pull",b=(t.brand||"").toUpperCase().includes("REHAU"),k=(e.root.kind==="leaf"&&e.root.hardware?e.root.hardware:null)??(b?c?"ROTO_SURME_4_SET":"ROTO_SURME_CIFT_KOL":"SURME_PERGE_SET");if(i.leaves.push({id:l,fill:"sash",rect:{x:0,y:0,w:r,h:o},edges:{l:"frame",t:"frame",r:"frame",b:"frame"},hardwareKey:k,handleMode:v'),
    '_ozF=e.slideLeftHandle==="fixed",p=_ozF?"none":e.slideLeftHandle??"flush_pull",b=(t.brand||"").toUpperCase().includes("REHAU"),k=(e.root.kind==="leaf"&&e.root.hardware?e.root.hardware:null)??(b?c?"ROTO_SURME_4_SET":"ROTO_SURME_CIFT_KOL":"SURME_PERGE_SET");if(i.leaves.push({id:l,fill:"sash",rect:{x:0,y:0,w:r,h:o},edges:{l:"frame",t:"frame",r:"frame",b:"frame"},hardwareKey:k,hwQty:_ozF?1:2,ozFixedSash:_ozF,handleMode:v',
    'basit sürme: hareketli kanat başına set + sabit kanat')
sub(E('slideDir:-1,slideTrack:1,slideTravelMm:j}),i.panes.push({leafId:l,rect:{x:E.x'),
    'slideDir:_ozF?0:-1,slideTrack:1,slideTravelMm:_ozF?0:j}),i.panes.push({leafId:l,rect:{x:E.x', 'basit sürme 4 kanat: sol orta sabit')
sub(E('[["flush_pull","Havuz Kol"],["none","Kolsuz"],["lever","Standart"]].map'),
    '[["flush_pull","Havuz Kol"],["none","Kolsuz"],["lever","Standart"],...(Qe.kind==="slide2"?[["fixed","Sabit kanat"]]:[])].map', 'basit sürme: Sabit kanat seçeneği')
sub(E('return r+(i.slideScheme==="4_panel"?`${m} 4 Kanat Sürme (Sabit + 2 Orta Hareketli + Sabit)`:`${m} Çift Kanat Sürme`)'),
    'return r+(i.slideScheme==="4_panel"?(i.slideLeftHandle==="fixed"?`${m} 4 Kanat Sürme (Sabit + Sabit + Hareketli + Sabit)`:`${m} 4 Kanat Sürme (Sabit + 2 Orta Hareketli + Sabit)`):i.slideLeftHandle==="fixed"?`${m} Sürme (Sabit + Hareketli)`:`${m} Çift Kanat Sürme`)', 'basit sürme: sabit kanatlı poz adı')

# Cam fiyatları +%7 (kullanıcı isteği, 12.2026): tüm camlar (panel / dolgu hariç), tüm para birimleri (fiyat EUR tabanlı,
# diğer kurlar bundan çevrilir). Tek seferlik: varsayılanlar + kayıtlı katalog bir kez artar (katalogda ozkGlassHike işareti),
# sonradan eklenen / elle değiştirilen fiyatlara bir daha dokunulmaz. GlassTool'un önerdiği cam fiyatı da +%7.
mck = find1(rf'({ID})="ozkanoglu_pencad60_catalog"', 'katalog anahtarı')
mcat = find1(rf'function ({ID})\(\)\{{try\{{const ({ID})=localStorage\.getItem\(({E(mck.group(1))})\);if\(!\2\)return ({ID});', 'katalog yükleme')
CATF, CATD = mcat.group(1), mcat.group(4)
sub(E(f'function {CATF}(){{try{{const {mcat.group(2)}=localStorage.getItem({mcat.group(3)});'),
    f'function {CATF}(){{const __c={CATF}0();return {OZ}?OZKV.glassHike(__c,{CATD}):__c}}function {CATF}0(){{try{{const {mcat.group(2)}=localStorage.getItem({mcat.group(3)});',
    'katalog: cam fiyatları +%7 (tek seferlik)')
mimp = find1(rf'function ({ID})\(({ID}),({ID})\)\{{if\(!\2\|\|typeof \2!="object"\)return \3;const {ID}=\{{\.\.\.{E(CATD)}\.series', 'katalog içe aktarma')
IMPF = mimp.group(1)
sub(E(f'function {IMPF}({mimp.group(2)},{mimp.group(3)}){{if(!'),
    f'function {IMPF}(a,b){{const __r={IMPF}0(a,b);return {OZ}&&__r!==b?OZKV.glassHike(__r,{CATD}):__r}}function {IMPF}0({mimp.group(2)},{mimp.group(3)}){{if(!',
    'katalog içe aktarma: eski dosyadaki camlar da +%7 (işaretsizse)')
sub(r'(r\+=4\.5:[\w$]+\.spacer==="stainless"&&\(r\+=2\.5\),Math\.round\(r)\*100\)/100\}',
    rf'\1*({OZ}?OZKV.GLASS_HIKE:1)*100)/100}}', 'GlassTool önerilen cam fiyatı +%7')
# Aksesuar değişince kanadın açılım tipi de eşlensin (kullanıcı: "Çift açılımdan tek açılıma geçince çizim değişmiyor"):
# Tek Açılım → yalnız açılır, Vasistas → yalnız devirmeli, Çift Açılım → çift açılım, Volkswagen → devir + paralel sürme işareti.
sub(E('onChange:xe=>we({hardware:xe.target.value||void 0})'),
    f'onChange:xe=>we({OZ}?OZKV.hwPatch(Tt,xe.target.value||void 0):{{hardware:xe.target.value||void 0}})',
    'kanat aksesuarı → açılım tipi')
# Çizim ekranındaki ikinci aksesuar seçici (seçili kanat paneli) de aynı eşlemeyi yapsın — Volkswagen seçilince görünüm değişmiyordu
sub(E('Tn(We=>We.kind==="leaf"?{...We,hardware:xe}:We)'),
    f'Tn(We=>We.kind==="leaf"?{{...We,...({OZ}?OZKV.hwPatch(We,xe):{{hardware:xe}})}}:We)',
    'seçili kanat aksesuarı → açılım tipi')
sub(E('k&&(ge.opening==="turn"||ge.opening==="tiltturn")&&n.jsx("path",{d:pe,'),
    f'k&&(ge.opening==="turn"||ge.opening==="tiltturn")&&!({OZ}&&OZKV.isPsk(ge,W))&&n.jsx("path",{{d:pe,',
    'Volkswagen kanatta açılır (yan) işareti yok')
sub(E('k&&ge.opening==="slide"&&n.jsx("path",{d:we?'),
    f'k&&{OZ}&&OZKV.isPsk(ge,W)&&n.jsx("path",{{d:OZKV.pskArrow(ge,vt,Pt,Mt,Vt,W),fill:"none",stroke:It,strokeWidth:X*1.6,markerEnd:`url(#arr-${{R}})`}}),k&&ge.opening==="slide"&&n.jsx("path",{{d:we?',
    'Volkswagen kanatta paralel sürme oku')
# İnç girişi (kullanıcı isteği: "ne yazılıyorsa o ölçü olsun, mm karşılığı küsürlü olabilir"): inç değeri tam mm'ye yuvarlanmaz
# (0,0001 mm hassasiyet), kutuda yazılan kesir aynen görünür (39 3/8), ok tuşları da yuvarlamaz. Metrik girişte değişiklik yok.
sub(E('return!Number.isFinite(f)||!Number.isFinite(y)?null:Math.round((f+y)*Ad)}'),
    f'return!Number.isFinite(f)||!Number.isFinite(y)?null:{OZ}?Math.round((f+y)*Ad*1e4)/1e4:Math.round((f+y)*Ad)}}', 'inç girişi: kesirli inç yuvarlanmaz')
sub(E('return Math.round(m==="m"?h*1e3:m==="cm"?h*10:m==="mm"?h:e==="cm"?h*10:e==="in"?h*Ad:h)}'),
    f'return {OZ}&&!m&&e==="in"?Math.round(h*Ad*1e4)/1e4:Math.round(m==="m"?h*1e3:m==="cm"?h*10:m==="mm"?h:e==="cm"?h*10:e==="in"?h*Ad:h)}}', 'inç girişi: ondalıklı inç yuvarlanmaz')
sub(E('if(e==="in"){const t=Math.round(i/Ad*100)/100;return String(t)}'),
    f'if(e==="in"){{if({OZ})return OZKV.inchBox?OZKV.inchBox(i):OZKV.inchText(i,!1);const t=Math.round(i/Ad*100)/100;return String(t)}}', 'inç kutusu: yazılan kesir aynen, değilse 1/16 kesir')
# v13.182: inç kutusu 1/16 kesir gösterdiği için dokunup çıkınca (yazı değişmediyse) ölçü yeniden yazılmaz (1800 mm 1800 kalır)
sub(E('T=()=>{y(!1);const w=Ax(h,e);'), f'T=()=>{{y(!1);if(e==="in"&&{OZ}&&h===ws(i,e)){{x(!1);return}}const w=Ax(h,e);', 'inç kutusu: değişmeden çıkınca ölçü aynı')
sub(E('function gl(i){const e=Math.round(i/Ad*8)'),
    f'function gl(i){{if({OZ}&&OZKV.isFeet&&OZKV.isFeet())return OZKV.ftText(i);const __x={OZ}?OZKV.inchText(i,!0):null;if(__x)return __x+\'"\';const e=Math.round(i/Ad*8)', 'inç etiketi: tam kesir (1/64e kadar)')
sub(E('L=Math.round(Math.min(l,Math.max(o,i+(w.key==="ArrowUp"?E:-E))))'),
    f'L=e==="in"&&{OZ}?Math.round(Math.min(l,Math.max(o,i+(w.key==="ArrowUp"?E:-E)))*1e4)/1e4:Math.round(Math.min(l,Math.max(o,i+(w.key==="ArrowUp"?E:-E))))', 'inç: ok tuşu yuvarlamaz')
sub(E('g=e==="in"?`= ${Math.round(i)} mm`'), f'g=e==="in"?`= ${{{OZ}?Math.round(i*100)/100:Math.round(i)}} mm`', 'inç: mm karşılığı küsürlü')
# Orta kayıt ölçü kutusu (kullanıcı: "bozuk"): her tuşta 150'ye sıkıştırıyordu ("1200" yazarken "1" → 150 → "1502").
# Artık yazarken serbest; kutudan çıkınca ya da Enter'da uygulanır (alt sınır 150 mm aynı).
sub(E('n.jsx("input",{type:"number",min:200,placeholder:"Oto",value:P.size??"",onChange:ve=>{const xe=ve.target.value===""?null:Math.max(150,parseInt(ve.target.value,10)||0);Tn(We=>jx(We,ge.split.id,Q,xe))},'),
    'n.jsx("input",{type:"number",min:200,placeholder:"Oto",defaultValue:P.size??"",onKeyDown:ve=>{ve.key==="Enter"&&ve.target.blur()},onBlur:ve=>{if('+OZ+'&&OZKV.isRO()){ve.target.value=P.size??"";return}const xe=ve.target.value===""?null:Math.max(150,parseInt(ve.target.value,10)||0);xe!==(P.size??null)&&Tn(We=>jx(We,ge.split.id,Q,xe))},',
    'orta kayıt ölçü kutusu: yazarken sıkıştırma yok')
sub(E('className:"h-6 w-full rounded border border-ink-700 bg-ink-900 px-1.5 font-mono text-[11px] text-white"}),P.size!==null&&n.jsx("button",{onClick:()=>Tn(ve=>jx(ve,ge.split.id,Q,null))'),
    'className:"h-6 w-full rounded border border-ink-700 bg-ink-900 px-1.5 font-mono text-[11px] text-white"},"sz"+(P.size??"o")),P.size!==null&&n.jsx("button",{onClick:()=>Tn(ve=>jx(ve,ge.split.id,Q,null))',
    'orta kayıt ölçü kutusu: dışarıdan değişince yenilenir')
# Orta kayıt istenen ölçüye (kullanıcı 08.12): dikey (soldan) + yatay (üstten / alttan) ayrı kutu + Ekle; eşit 2/3 bölme düğmeleri kalır
sub(E('n.jsxs("div",{className:"flex items-center gap-1.5",children:[n.jsx("input",{type:"number",min:200,placeholder:"1. Bölme mm (Boş=Eşit)",value:Je,onChange:P=>Fe(P.target.value),className:"h-7 flex-1 rounded border border-ink-700 bg-ink-900 px-2 font-mono text-[11px] text-white outline-none focus:border-brand-400"}),n.jsxs("button",{onClick:()=>yt("v",2),title:"Dikey 2 Bölme",className:"flex h-7 items-center gap-0.5 rounded border border-ink-700 bg-ink-900 px-1.5 text-[10px] text-white hover:bg-ink-800",children:[n.jsx(mm,{size:11}),"2"]}),n.jsxs("button",{onClick:()=>yt("v",3),title:"Dikey 3 Bölme",className:"flex h-7 items-center gap-0.5 rounded border border-ink-700 bg-ink-900 px-1.5 text-[10px] text-white hover:bg-ink-800",children:[n.jsx(mm,{size:11}),"3"]}),n.jsxs("button",{onClick:()=>yt("h",2),title:"Yatay 2 Bölme",className:"flex h-7 items-center gap-0.5 rounded border border-ink-700 bg-ink-900 px-1.5 text-[10px] text-white hover:bg-ink-800",children:[n.jsx(ov,{size:11}),"2"]}),ke.root.kind==="split"&&n.jsx("button",{onClick:Rt,title:"Birleştir",className:"flex h-7 items-center rounded border border-rose-800/60 bg-rose-950/50 px-1.5 text-rose-300 hover:bg-rose-900/50",children:n.jsx(Zy,{size:12})})]}),'), '((__go,__eq,__ap)=>n.jsxs("div",{className:"space-y-1.5",children:[n.jsxs("div",{className:"flex items-center gap-1",children:[n.jsx("span",{className:"w-11 shrink-0 text-[10px] font-semibold text-ink-300",children:"Tür"}),n.jsx("select",{"data-ozk-mt":"1",defaultValue:"fixed",title:"Orta kayıt türü: Ekle / 2 / 3 bu türle atar; Uygula seçili bölmenin kaydını bu türe çevirir",className:"h-7 min-w-0 flex-1 rounded border border-ink-700 bg-ink-900 px-1 text-[10px] text-white",children:(window.OZKV&&OZKV.mtOpts?OZKV.mtOpts(ke):[["fixed","Sabit orta kayıt"]]).map(__o=>n.jsx("option",{value:__o[0],disabled:!!__o[2],children:__o[1]},__o[0]))}),n.jsx("button",{onClick:__ap,title:"Seçili bölmenin bağlı olduğu orta kaydı bu türe çevir (Hareketli: bölme çift kanat + HOK olur)",className:"flex h-7 items-center rounded border border-ink-700 bg-ink-900 px-2 text-[10px] font-semibold text-white hover:bg-ink-800",children:"Uygula"})]}),n.jsxs("div",{"data-ozk-mrow":"v",className:"flex items-center gap-1",children:[n.jsx("span",{className:"w-11 shrink-0 text-[10px] font-semibold text-ink-300",children:"Dikey"}),n.jsx("input",{type:"number",min:150,placeholder:"Kasa solundan mm",title:"Kasanın sol dış kenarından orta kayıt eksenine (mm). Kayıt seçili bölmeye atılır.",onKeyDown:__e=>{__e.key==="Enter"&&__go("v")(__e)},className:"ozk-mm-in h-7 min-w-0 flex-1 rounded border border-ink-700 bg-ink-900 px-2 font-mono text-[11px] text-white outline-none focus:border-brand-400"}),n.jsx("button",{onClick:__go("v"),title:"Bu ölçüye dikey orta kayıt at",className:"flex h-7 items-center rounded border border-brand-500/60 bg-brand-600 px-2 text-[10px] font-bold text-white hover:bg-brand-500",children:"Ekle"}),n.jsxs("button",{onClick:__eq("v",2),title:"Dikey 2 eşit bölme",className:"flex h-7 items-center gap-0.5 rounded border border-ink-700 bg-ink-900 px-1.5 text-[10px] text-white hover:bg-ink-800",children:[n.jsx(mm,{size:11}),"2"]}),n.jsxs("button",{onClick:__eq("v",3),title:"Dikey 3 eşit bölme",className:"flex h-7 items-center gap-0.5 rounded border border-ink-700 bg-ink-900 px-1.5 text-[10px] text-white hover:bg-ink-800",children:[n.jsx(mm,{size:11}),"3"]})]}),n.jsxs("div",{"data-ozk-mrow":"h",className:"flex items-center gap-1",children:[n.jsx("span",{className:"w-11 shrink-0 text-[10px] font-semibold text-ink-300",children:"Yatay"}),n.jsx("input",{type:"number",min:150,placeholder:"Kasadan mm",title:"Kasanın üst / alt dış kenarından orta kayıt eksenine (mm). Kayıt seçili bölmeye atılır.",onKeyDown:__e=>{__e.key==="Enter"&&__go("h")(__e)},className:"ozk-mm-in h-7 min-w-0 flex-1 rounded border border-ink-700 bg-ink-900 px-2 font-mono text-[11px] text-white outline-none focus:border-brand-400"}),n.jsxs("select",{defaultValue:"t",title:"Ölçü kasanın neresinden",className:"h-7 rounded border border-ink-700 bg-ink-900 px-1 text-[10px] text-white",children:[n.jsx("option",{value:"t",children:"Üstten"}),n.jsx("option",{value:"b",children:"Alttan"})]}),n.jsx("button",{onClick:__go("h"),title:"Bu ölçüye yatay orta kayıt at",className:"flex h-7 items-center rounded border border-brand-500/60 bg-brand-600 px-2 text-[10px] font-bold text-white hover:bg-brand-500",children:"Ekle"}),n.jsxs("button",{onClick:__eq("h",2),title:"Yatay 2 eşit bölme",className:"flex h-7 items-center gap-0.5 rounded border border-ink-700 bg-ink-900 px-1.5 text-[10px] text-white hover:bg-ink-800",children:[n.jsx(ov,{size:11}),"2"]}),n.jsxs("button",{onClick:__eq("h",3),title:"Yatay 3 eşit bölme",className:"flex h-7 items-center gap-0.5 rounded border border-ink-700 bg-ink-900 px-1.5 text-[10px] text-white hover:bg-ink-800",children:[n.jsx(ov,{size:11}),"3"]}),ke.root.kind==="split"&&n.jsx("button",{onClick:Rt,title:"Birleştir",className:"flex h-7 items-center rounded border border-rose-800/60 bg-rose-950/50 px-1.5 text-rose-300 hover:bg-rose-900/50",children:n.jsx(Zy,{size:12})})]})]}))(__d=>__e=>{const __r=__e.currentTarget.closest("[data-ozk-mrow]"),__i=__r&&__r.querySelector("input"),__s=__r&&__r.querySelector("select"),__v=parseInt(__i&&__i.value,10),__O=window.OZKV;if(!Tt||__O&&__O.isRO&&__O.isRO())return;const __mt=__O&&__O.mtSel?__O.mtSel():"fixed";if(__mt==="hok"){if(__d!=="v"){C("Hareketli orta kayıt (HOK) yalnız dikey olur","info");return}Tn(We=>__O.setHok(We,Tt.id));C("Seçili bölme çift kanat oldu; hareketli orta kayıt (HOK) kanatların ortasında","success");__i&&(__i.value="");return}if(!(__v>=150)){C("Orta kayıt ölçüsünü yazın (en az 150 mm)","info");__i&&__i.focus();return}if(__O&&__O.mtOk&&!__O.mtOk(ke,__mt)){C("Statik takviye profili yalnız REHAU serilerinde tanımlı","info");return}const __p=__O&&__O.mlPlan?__O.mlPlan(ke,Tt.id,__d,__v,!!(__s&&__s.value==="b")):{ok:!0,size:__v,fromEnd:!!(__s&&__s.value==="b")};if(!__p.ok){C(__p.msg,"info");__i&&__i.focus();return}Tn(We=>__O&&__O.splitAt?__O.splitAt(We,Tt.id,__d,__p.size,__p.fromEnd,__mt):Qv(We,Tt.id,__d,2,__p.size));__i.value=""},(__d,__k)=>()=>{const __O=window.OZKV;if(!Tt||__O&&__O.isRO&&__O.isRO())return;let __mt=__O&&__O.mtSel?__O.mtSel():"fixed";if(__mt==="hok")__mt="fixed";if(__O&&__O.mtOk&&!__O.mtOk(ke,__mt)){C("Statik takviye profili yalnız REHAU serilerinde tanımlı","info");return}Tn(We=>__O&&__O.markNew?__O.markNew(We,Qv(We,Tt.id,__d,__k,null),__mt):Qv(We,Tt.id,__d,__k,null))},()=>{const __O=window.OZKV;if(!Tt||!__O||__O.isRO&&__O.isRO())return;const __mt=__O.mtSel();if(__mt==="hok"){Tn(We=>__O.setHok(We,Tt.id));C("Seçili bölme çift kanat oldu; hareketli orta kayıt (HOK) kanatların ortasında","success");return}if(ke.root.kind!=="split"){C("Bu bölmenin bağlı olduğu bir orta kayıt yok","info");return}if(!__O.mtOk(ke,__mt)){C("Statik takviye profili yalnız REHAU serilerinde tanımlı","info");return}Tn(We=>__O.setMt(We,Tt.id,__mt));C(__mt==="fixed"?"Kayıt sabit orta kayda çevrildi":"Kayıt statik takviyeli oldu (fiyata eklendi)","success")}),', 'orta kayıt: dikey / yatay istenen ölçüye')
# v13.119 orta kayıt türü (kullanıcı 09.12: "hareketli orta kayıt mı sabit mi statik mi"): bölme düğümündeki `mt`
# (static1 / static2) geometrideki kayda taşınır; fiyatta kayıt boyunca REHAU Statik Takviye Profili (katalog metre fiyatı)
# ayrı kalem olarak eklenir. `mt` yoksa nesne ve hesap birebir aynı.
sub(E('cutLength:Math.round(Ue-Ee-ue(X)-ue(et)),depth:c})'), 'cutLength:Math.round(Ue-Ee-ue(X)-ue(et)),depth:c,...(i.mt?{mt:i.mt}:{})})', 'orta kayıt türü: geometride')
sub(E('label:fe.dir==="v"?"Dikey ortakayıt":"Yatay kayıt"},Re,!1,"Orta Kayıt")}'),
    'label:fe.dir==="v"?"Dikey ortakayıt":"Yatay kayıt"},Re,!1,"Orta Kayıt");const __st=fe.mt&&window.OZKV&&OZKV.mtProf?OZKV.mtProf(fe.mt,e,c):null;__st&&C({category:"pvc",role:"static",code:__st.code,name:__st.name,length:fe.cutLength,qty:1,angle:"90/90",label:(fe.dir==="v"?"Dikey":"Yatay")+" kayıt statik takviye"},__st,!1,"Orta Kayıt")}', 'orta kayıt türü: statik takviye fiyatı')
sub(E('for(const fe of R.values())I[fe.role]+=fe.meters,'), 'for(const fe of R.values())I[fe.role]=(I[fe.role]||0)+fe.meters,', 'orta kayıt türü: metre tablosu')
# Kopyala-yapıştır / çoğalt (kullanıcı isteği): yeni poz listenin SONUNA eklenir, "(Kopya)"/"-K" yerine sıradaki poz numarasını alır
# (P-03 → en büyük P-xx + 1; kod boşsa sıra numarası otomatik). Sıra sonradan sürükle-bırak ile değiştirilir.
sub(E('const te=V(O,!0),$=b.positions.length===0?0:Math.min(b.positions.length,z+1);Se(X=>{const et=[...X.positions];return et.splice($,0,te),{...X,positions:et}})'),
    f'const te=V(O,!0),$={OZ}?b.positions.length:b.positions.length===0?0:Math.min(b.positions.length,z+1);Se(X=>{{const et=[...X.positions];{OZ}&&OZKV.copyNames(te,et);return et.splice({OZ}?et.length:$,0,te),{{...X,positions:et}}}})',
    'yapıştır: sona + sıradaki numara')
sub(E('const $=V(te,!0),X=Math.min(b.positions.length,z+1);Se(et=>{const ue=[...et.positions];return ue.splice(X,0,$),{...et,positions:ue}})'),
    f'const $=V(te,!0),X={OZ}?b.positions.length:Math.min(b.positions.length,z+1);Se(et=>{{const ue=[...et.positions];{OZ}&&OZKV.copyNames($,ue);return ue.splice({OZ}?ue.length:X,0,$),{{...et,positions:ue}}}})',
    'çoğalt: sona + sıradaki numara')
# İzleyici modu (kullanıcı: "biri çizimdeyken başka biri girdiğinde bütün tuşlar pasif olsun … izin alınmalı kesinlikle"):
# başkasının çiziminde (salt bakış / sahiplik kilidi) projeyi değiştiren TEK yol olan geçmiş yazıcısı (düzenle, geri al, yinele) durur.
# Kanat/panjur/sineklik kaydırıcıları, 2D/3D, yakınlaştırma, poz seçimi bileşen içi görünüm durumu olduğu için çalışmaya devam eder.
mhist = find1(rf'({ID})=({ID})\.useCallback\(({ID})=>\{{({ID})\(({ID})=>\(\{{past:\[\.\.\.\5\.past\.slice\(-25\),\5\.present\],present:\3\(\5\.present\),future:\[\]\}}\)\)\}},\[\]\)', 'proje geçmiş yazıcısı')
HP = mhist.group(4)
sub(E(mhist.group(0)), (f'{mhist.group(1)}={mhist.group(2)}.useCallback({mhist.group(3)}=>{{if({OZ}&&OZKV.roBlock())return;{HP}({mhist.group(5)}=>({{past:[...{mhist.group(5)}.past.slice(-25),{mhist.group(5)}.present],present:{mhist.group(3)}({mhist.group(5)}.present),future:[]}}))}},[])').replace('\\', '\\\\'), 'izleyici: düzenleme kapalı')
sub(rf'({ID})=({ID})\.useCallback\(\(\)=>\{{let ({ID})=!1;{E(HP)}\(({ID})=>\{{if\(\4\.(past|future)\.length===0\)return \4;',
    lambda m: f'{m.group(1)}={m.group(2)}.useCallback(()=>{{if({OZ}&&OZKV.roBlock())return;let {m.group(3)}=!1;{HP}({m.group(4)}=>{{if({m.group(4)}.{m.group(5)}.length===0)return {m.group(4)};', 'izleyici: geri al / yinele kapalı', expected=2)

# 3D basit sürme (D6, kullanıcı: "iki kanat hareketliyse 2 kanat hareket etsin"): 2'li sürmede sol kanadın kolu varsa (hareketli)
# iki kanat birlikte ortaya kayar (her biri yarı yol) — yalnız 3D görünüm; 2D çizim / fiyat aynı.
sub(rf'leverPivot:({ID})\}};({ID})\(pi,({ID})\.current\),({ID})\.current\.push\(pi\)',
    lambda m: f'leverPivot:{m.group(1)},...({OZ}&&OZKV.slidePair?OZKV.slidePair(Z.sashes,Le,U):{{}}),...({OZ}&&OZKV.isPsk(ce,Z)?{{psk:1,pskW:Ie,pskDir:OZKV.pskDir(ce,Z)}}:{{}}),...({OZ}&&OZKV.sashDoorHw&&OZKV.sashDoorHw(ce,Z)?{{dhw:1}}:{{}})}};{m.group(2)}(pi,{m.group(3)}.current),{m.group(4)}.current.push(pi)', '3D: iki kanat hareketli sürme + Volkswagen')

# Teklif dili: İspanyolca + Portekizce (kullanıcı isteği B6) — sözlük v6/i18n_espt.py, dil listelerine eklenir
import json as _json, importlib.util as _ilu
_sp = _ilu.spec_from_file_location('i18n_espt', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'i18n_espt.py'))
_im = _ilu.module_from_spec(_sp); _sp.loader.exec_module(_im)
def _jsobj(d):
    return '{' + ','.join(f'{k}:{_json.dumps(v, ensure_ascii=False)}' for k, v in d.items()) + '}'
sub(E('"التركيب والسقالات غير مشمولة (عقد توريد فقط)."]}}'),
    lambda m: '"التركيب والسقالات غير مشمولة (عقد توريد فقط)."]},ES:' + _jsobj(_im.ES) + ',PT:' + _jsobj(_im.PT) + '}', 'teklif sözlüğü: ES + PT')
sub(E('{code:"AR",flag:"🇸🇦",label:"العربية",rtl:!0}]'), '{code:"AR",flag:"🇸🇦",label:"العربية",rtl:!0},{code:"ES",flag:"🇪🇸",label:"Español"},{code:"PT",flag:"🇵🇹",label:"Português"}]', 'dil listesi (bayraklı): ES + PT')
# Teklif dili: İngilizce iki düğme (EN-US varsayılan / EN-GB) — commercial.enVariant; başlık 10 dil (kullanıcı 07.12: "hâlâ GB")
sub(E('"Teklif Dili (8 Dil — TR / EN / DE / NL / FR / IT / RU / AR)"'), '"Teklif Dili (10 Dil · İngilizce: ABD / İngiliz)"', 'teklif dili başlığı 10 dil')
sub(E('children:Bv.map(E=>n.jsxs("button",{onClick:()=>b({language:E.code}),className:`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-bold transition ${c.language===E.code?'),
    'children:Bv.flatMap(E=>E.code==="EN"?[{...E,flag:"🇺🇸",v:"US"},{...E,flag:"🇬🇧",v:"GB"}]:[E]).map(E=>n.jsxs("button",{onClick:()=>b(E.v?{language:"EN",enVariant:E.v}:{language:E.code}),className:`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-bold transition ${c.language===E.code&&(!E.v||(c.enVariant==="GB"?"GB":"US")===E.v)?',
    'teklif dili: EN-US / EN-GB düğmeleri')
sub(E('children:[n.jsx("span",{children:E.flag})," ",E.code]},E.code))'), 'children:[n.jsx("span",{children:E.flag})," ",E.v?"EN-"+E.v:E.code]},E.code+(E.v||"")))', 'teklif dili: EN-US / EN-GB yazısı')
sub(E('{code:"AR",label:"العربية (AR)"}]'), '{code:"AR",label:"العربية (AR)"},{code:"ES",label:"Español (ES)"},{code:"PT",label:"Português (PT)"}]', 'dil listesi: ES + PT')

# Kat sınıflandırma (E1): poz alanı `floor` kayıtta korunur, çizim panelinde "🏢 Kat" seçimi, listede kat etiketi
sub(E('pozCode:typeof i.pozCode=="string"?i.pozCode:"",'),
    'pozCode:typeof i.pozCode=="string"?i.pozCode:"",floor:typeof i.floor=="string"&&i.floor?i.floor:void 0,', 'kat: kayıtta korunur')
sub(E('Ee==="main"&&n.jsxs(n.Fragment,{children:[n.jsxs("div",{className:"grid grid-cols-[84px_1fr_92px] gap-1.5",children:[n.jsxs("div",{children:[n.jsx("label",{className:"mb-1 block text-[11px] text-ink-400",children:"Poz Kodu"}),n.jsx("input",{type:"text",value:w.pozCode??"",onChange:P=>Vt({pozCode:'),
    'Ee==="main"&&n.jsxs(n.Fragment,{children:[' + OZ + '&&OZKV.floorUI?OZKV.floorUI(n,w,Vt):null,n.jsxs("div",{className:"grid grid-cols-[84px_1fr_92px] gap-1.5",children:[n.jsxs("div",{children:[n.jsx("label",{className:"mb-1 block text-[11px] text-ink-400",children:"Poz Kodu"}),n.jsx("input",{type:"text",value:w.pozCode??"",onChange:P=>Vt({pozCode:', 'kat: çizim paneli seçimi')
sub(E('n.jsx("div",{className:"mt-1 truncate text-xs font-semibold text-white",children:P.title})'),
    'n.jsx("div",{className:"mt-1 truncate text-xs font-semibold text-white",children:' + OZ + '&&OZKV.cardTitle?OZKV.cardTitle(n,P):P.title})', 'kat: poz listesinde etiket + ad / not (N3/N4)')
# N3 poz adları (kullanıcı 06.12: "poz isimleri öyle saçma isimler olmasın aga POZ 1 POZ 2 diye devam etse yeterli"):
# yeni pozda otomatik ad yok (rozet POZ n yeter); yüklemede eski otomatik adlar ("Çift Kanat HOK (SYNEGO 80) #1", "Poz",
# "… #3 (Kopya)") boşalır, elle yazılan adlar aynen kalır. Fiyat / ölçü / yapı değişmez (yalnız ad).
sub(E('title:i.title||"Poz",'),
    lambda _m: 'title:(t=>{const s=String(t??"").trim();return!s||/^poz(\\s*\\d+)?$/i.test(s)||/^(\\(Kopya\\)\\s*)+$/.test(s)||/#\\d+(\\s*\\(Kopya\\))*$/.test(s)?"":t})(i.title),', 'poz adı: otomatik ad temizlenir')
sub(r'((?:ut|y)\.title=)`[^`]*#\$\{(?:We|r)\}`', lambda m: m.group(1) + '""', 'poz adı: şablon adları boş', expected=15)
sub(r'title:`Tek Kanat Pencere \(\$\{(?:Ye|l)\.shortName\}\) #\$\{(?:We|r)\}`', 'title:""', 'poz adı: tek kanat şablon adı boş', expected=2)
sub(E('C(`${ut.title} eklendi${'), 'C(`${ut.title||"POZ "+We} eklendi${', 'poz adı: eklendi bildirimi')
sub(E('value:w.title,onChange:P=>Vt({title:P.target.value}),'), 'value:w.title,placeholder:`${Hn(w,e)} (boş bırakılabilir)`,onChange:P=>Vt({title:P.target.value}),', 'poz adı: yer tutucu')
# N4 poz notları: `note` (müşteriye) zaten vardı; `prodNote` (üretim) kayıtta korunur, ana panelde iki not kutusu
sub(E('note:i.note||"",'), 'note:i.note||"",prodNote:typeof i.prodNote=="string"&&i.prodNote?i.prodNote:void 0,', 'not: üretim notu kayıtta korunur')
sub(E('OZKV.floorUI(n,w,Vt):null,'), 'OZKV.floorUI(n,w,Vt):null,' + OZ + '&&OZKV.noteUI?OZKV.noteUI(n,w,Vt):null,' + OZ + '&&OZKV.altUI?OZKV.altUI(n,w,Vt):null,', 'not: ana panelde müşteri + üretim notu + alternatif çizimler')
# v13.98 O4 poz adedi elle yazılır (kullanıcı 07.12: "poz adetleri manuel olarak yazıyla artırılabilsin"); −/+ aynen kalır
sub(E('n.jsx("span",{className:"min-w-[22px] px-1 text-center font-bold text-gold-300",title:"Poz Adedi",children:P.qty})'),
    'n.jsx("input",{type:"number",min:1,step:1,inputMode:"numeric",value:P.qty,title:"Poz Adedi — yazarak da değiştirebilirsin",onFocus:Ye=>Ye.target.select(),onKeyDown:Ye=>Ye.stopPropagation(),onChange:Ye=>{const v=parseInt(Ye.target.value,10);v>0&&v<1e5&&r(Q,X=>({...X,qty:v}))},className:"ozk-qty-in w-[42px] min-w-[22px] bg-transparent px-1 text-center font-bold text-gold-300 outline-none"})',
    'poz listesi: adet yazılabilir')
# v13.112 (kullanıcı 08.12: "adetleri manuel girdiğimiz yeri ufalt, poz numaralarını kapatmış; küçük PC'de soldaki pozlar + şablonlar
# sütunu çok karışık, entegre et"): Hızlı Şablon Ekle paneli açılır/kapanır (başlığa tıkla; küçük ekranda kapalı başlar, seçim
# hatırlanır — OZKV.tplToggle). Yalnız görünüm; şablon düğmeleri aynı fonksiyonu çağırır.
sub(E('n.jsxs("div",{className:"border-t border-ink-800 bg-ink-950/90 p-2.5",children:[n.jsxs("div",{className:"mb-1.5 flex items-center justify-between gap-1",children:[n.jsx("span",{className:"text-[10px] font-bold uppercase tracking-wider text-ink-400",children:"Hızlı Şablon Ekle"})'),
    'n.jsxs("div",{className:"ozk-tpl border-t border-ink-800 bg-ink-950/90 p-2.5",children:[n.jsxs("div",{className:"ozk-tpl-h mb-1.5 flex items-center justify-between gap-1",role:"button",tabIndex:0,title:"Şablonları aç / kapat",onClick:()=>' + OZ + '&&OZKV.tplToggle&&OZKV.tplToggle(),onKeyDown:Ye=>{(Ye.key==="Enter"||Ye.key===" ")&&(Ye.preventDefault(),' + OZ + '&&OZKV.tplToggle&&OZKV.tplToggle())},children:[n.jsx("span",{className:"text-[10px] font-bold uppercase tracking-wider text-ink-400",children:"Hızlı Şablon Ekle"})',
    'sol sütun: şablon paneli aç/kapa')
sub(E('placeholder:"Poz özel notu...",'), 'placeholder:"Müşteriye not (teklifte görünür)...",', 'not: eski not kutusu adı')
# Karolaj rengi ayrı (B5, kullanıcı: "karolaj rengi seçilsin, teklifte ve 3D'de görünsün"): sineklik rengi yalnız sinekliği değiştirir,
# karolajın kendi renk seçimi var; 3D çubuklar karolaj renginde, teklif satırında renk adı. Fiyat renge bağlı değil (değişmez).
sub(E('children:"Sineklik / Karolaj Rengi"}),n.jsx("select",{value:ke.flyscreen.color,onChange:P=>It({flyscreen:{...ke.flyscreen,color:P.target.value},muntin:{...ke.muntin,color:P.target.value}}),'),
    'children:' + OZ + '?"Sineklik Rengi":"Sineklik / Karolaj Rengi"}),n.jsx("select",{value:ke.flyscreen.color,onChange:P=>It(' + OZ + '?{flyscreen:{...ke.flyscreen,color:P.target.value}}:{flyscreen:{...ke.flyscreen,color:P.target.value},muntin:{...ke.muntin,color:P.target.value}}),',
    'karolaj: sineklik rengi ayrı')
sub(E('ke.muntin.enabled&&n.jsxs("div",{className:"grid grid-cols-3 gap-2 border-t border-ink-800 pt-2",children:['),
    'ke.muntin.enabled&&n.jsxs("div",{className:"grid grid-cols-3 gap-2 border-t border-ink-800 pt-2",children:[' + OZ + '?n.jsxs("div",{style:{gridColumn:"1 / -1"},children:[n.jsx("label",{className:"block text-[10px] text-ink-400",children:"Karolaj Rengi"}),n.jsx("select",{value:ke.muntin.color,onChange:P=>It({muntin:{...ke.muntin,color:P.target.value}}),className:"h-7 w-full rounded border border-ink-700 bg-ink-950 px-1.5 text-[11px] text-white",children:n.jsx(Ls,{colors:x.colors})})]},"ozk-mc"):null,',
    'karolaj: kendi renk seçimi')
sub(rf'(K\.muntin\?\.enabled&&![^{{]{{0,40}}\)\{{const {ID}=new Pn\(\{{color:xr\()Je\.fill(\),roughness:\.4\}}\))',
    lambda m: m.group(1) + '(' + OZ + '&&OZKV.muntinHex?OZKV.muntinHex(K,Je.fill):Je.fill)' + m.group(2), '3D: karolaj kendi renginde', expected=2)
sub(E('_.muntin.enabled&&` · Karolaj (${_.muntin.cols}D×${_.muntin.rows}Y, ${_.muntin.widthMm}mm)`'),
    '_.muntin.enabled&&` · Karolaj (${_.muntin.cols}D×${_.muntin.rows}Y, ${_.muntin.widthMm}mm${' + OZ + '&&OZKV.colorName?OZKV.colorName(_.muntin.color):""})`', 'teklif: karolaj rengi')
# GlassTool camı eksiksiz kaydedilsin (kullanıcı: "adı, rengi, fiyatı düzgün girilmeden kaydetmesin; diğer camlar gibi olsun"):
# "Sadece Kataloğa Ekle" ve "Kaydet & Aktif Poza Uygula" önce tamamlama penceresini açar; cam onaydan sonra kaydedilir.
mgt = find1(r'const l=([\w$]+)\[o\.productId\]\?\?\1\.CLEAR;.{0,400}?\(([\w$]+)\[o\.pvbType\]\?\?\2\.std_076\)', 'GlassTool ürün + PVB tabloları')
GT_IR, GT_MR = mgt.group(1), mgt.group(2)
sub(E('J=()=>{const Y=ud(x||A.autoName,k,A);l(Y),h(`"${Y.name}" Şişecam kombinasyonu kataloğa kaydedildi`,"ok")},he=()=>{const Y=ud(x||A.autoName,k,A);c(Y,w?y.spacer:void 0)}'),
    (f'J=()=>{{const Y0=ud(x||A.autoName,k,A),__f=Y=>{{l(Y),h(`"${{Y.name}}" Şişecam kombinasyonu kataloğa kaydedildi`,"ok")}};{OZ}&&OZKV.gtSave?OZKV.gtSave(Y0,{{config:y,perf:A,catalog:i,typed:x,products:{GT_IR},pvb:{GT_MR}}},__f):__f(Y0)}},'
     f'he=()=>{{const Y0=ud(x||A.autoName,k,A),__f=Y=>c(Y,w?y.spacer:void 0);{OZ}&&OZKV.gtSave?OZKV.gtSave(Y0,{{config:y,perf:A,catalog:i,typed:x,products:{GT_IR},pvb:{GT_MR}}},__f):__f(Y0)}}'),
    'GlassTool camı: kayıttan önce ad / kategori / görünüm / fiyat zorunlu')

# Teklif bileşeni değişkenleri
mq = find1(rf'\(\{{project:({ID}),totals:({ID}),catalog:({ID}),settings:({ID}),onUpdateProject:({ID}),notify:({ID})\}}\)=>\{{const ({ID})=\1\.commercial,({ID})=({ID})\[\7\.language\]\?\?\9\.TR', 'teklif bileşeni')
QP, QE, QC, QCOM, QH = mq.group(1), mq.group(2), mq.group(3), mq.group(7), mq.group(8)
mf2 = find1(rf'({ID})\.jsx\("input",\{{type:"checkbox",checked:{E(QCOM)}\.includeFreight,onChange:\(?({ID})\)?=>({ID})\(\{{includeFreight:', 'nakliye kutusu')
QJ, QB = mf2.group(1), mf2.group(3)
QG = find1(rf'children:({ID})\({E(QE)}\.freight\)\}}\)\]\}}\),{E(QCOM)}\.includeFreight&&', 'para biçimi').group(1)
print(f'  teklif: project={QP} totals={QE} catalog={QC} comm={QCOM} dict={QH} jsx={QJ} upd={QB} fmt={QG}')
# v13.88 yurt içi satırsız masraf: teklif sayfası (ve verilen teklif kaydı) poz fiyatlarını gömülü masrafla orantılı görür;
# hesap aynı (gömülü yoksa OZKV.quoteView aynı nesneyi döner → ihracat birebir aynı)
sub(E(mq.group(0)), (mq.group(0).replace('=>{const ', f'=>{{{QE}={OZ}&&OZKV.quoteView?OZKV.quoteView({QE},{QP}.commercial):{QE};const ', 1)).replace('\\', '\\\\'),
    'teklif: satırsız yurt içi masraf poz fiyatlarına')
# yurt içinde Incoterm / Teslim yeri kullanılmaz (teklifte teslim şekli maddesi yok) → panelde gizlenir (ozk-inco + html.ozk-isdom)
sub(r'children:"Ticari Şartlar"\}\),(\w+)\.jsxs\("div",\{className:"grid grid-cols-2 gap-2",children:\[(\w+)\.jsxs\("div",\{children:\[\2\.jsx\("label",\{className:"mb-0\.5 block text-\[10\.5px\] text-ink-400",children:"Incoterm"\}\)',
    lambda m: m.group(0).replace('className:"grid grid-cols-2 gap-2"', 'className:"ozk-inco grid grid-cols-2 gap-2"', 1), 'panel: incoterm satırı işareti')
# Teslim yeri (kullanıcı 05.12: "teslim yeri boş kalsın biz girelim onu"): yeni proje önceki projenin teslim yerini almaz; örnek proje boş
sub(r'(ue=\{\.\.\.t\.commercial,currency:I,language:se,includeVinesso:he,\.\.\.h\?\{wastePercent:0)(\}:\{\}\})',
    r'\1,incotermPlace:""\2', 'yeni proje: teslim yeri boş')
sub(r'incoterm:"DAP",incotermPlace:"Antwerp"', 'incoterm:"DAP",incotermPlace:""', 'örnek proje: teslim yeri boş')
sub(r'incoterm:"CIF",incotermPlace:"Trieste Limanı"', 'incoterm:"CIF",incotermPlace:""', 'örnek proje 2: teslim yeri boş')
sub(r'incoterm:"FOB",incotermPlace:"Mersin Port"', 'incoterm:"FOB",incotermPlace:""', 'örnek proje 3: teslim yeri boş')
# v13.94 JSON'dan yüklenen proje her zaman YENİ proje (kullanıcı 06.12: "json yüklediğimde eski projeyle ortak açmasın"): yeni kimlik, kaynak revOf'ta
sub(r'(({ID})=P1\(\$,t,o\);)se\(\2\)'.replace('{ID}', ID).replace('P1', r'[\w$]+'),
    lambda m: f'{m.group(1)}{OZ}&&OZKV.importFresh&&OZKV.importFresh({m.group(2)}.project);se({m.group(2)})', 'JSON yükleme: yeni proje kimliği')

sub(r'children:"Nakliye, Palet & Ambalaj Seçenekleri"\}\)',
    f'children:{OZ}&&OZKV.isDom&&OZKV.isDom()?"Yurt içi teklif & masraflar":"Nakliye, Palet, Ambalaj & Montaj"}}),{OZ}?OZKV.montajUI({QJ},{QCOM},{QB},{QG},{QE},{{project:{QP},catalog:{QC},settings:{mq.group(4)}}}):null', 'panel: montaj + antet')
sub(rf'(\{{children:\[{E(QH)}\.freight,":"\]\}}\),{E(QJ)}\.jsx\("strong",\{{children:{E(QG)}\({E(QE)}\.freight\)\}}\)\]\}}\))',
    rf'\1,{OZ}?OZKV.montajLine({QJ},{QCOM},{QE},{QG},{QCOM}.language):null', 'özet: montaj satırı')
# v13.85 Maliyet sekmesi özeti: montaj + yurt içi masrafları da görünsün (Net Toplam'ın kalemleri eksik kalmasın)
sub(rf'(({ID})\.freight>0&&({ID})\.jsxs\("div",\{{className:"flex justify-between",children:\[\3\.jsx\("span",\{{children:"Nakliye:"\}}\),\3\.jsx\("strong",\{{children:({ID})\(\2\.freight\)\}}\)\]\}}\))',
    rf'\1,{OZ}&&(\2.installation||0)+(\2.domExtra||0)>0?\3.jsxs("div",{{className:"flex justify-between",children:[\3.jsx("span",{{children:"Montaj / yurt içi masraf:"}}),\3.jsx("strong",{{children:\4((\2.installation||0)+(\2.domExtra||0))}})]}}):null,{OZ}&&(\2.domHidden||0)>0?\3.jsxs("div",{{className:"flex justify-between",children:[\3.jsx("span",{{children:"Satırsız masraf (poz fiyatlarına gömülü):"}}),\3.jsx("strong",{{children:\4(\2.domHiddenGross||\2.domHidden)}})]}}):null', 'maliyet özeti: montaj + yurt içi masraf satırı')
sub(rf'{E(QH)}\.termsList\.map\(', f'({OZ}?OZKV.terms({QH}.termsList,{QCOM},{QH}):{QH}.termsList).map(', 'şartlar: dahil / dahil değil')
# v13.87 yurt içi teklif: başlık "Teklif Şartları", ihracat teslim şekli (incoterm) maddesi yok
sub(rf'(className:"mb-1 text-\[10px\] font-bold uppercase tracking-wider text-\[#002b5c\]",children:){E(QH)}\.terms\}}\)',
    rf'\1{QCOM}.market==="domestic"?"TEKLİF ŞARTLARI":{QH}.terms}})', 'şartlar başlığı: yurt içi')
sub(rf'({E(QJ)}\.jsx\("li",\{{children:{E(QJ)}\.jsxs\("strong",\{{className:"text-slate-800",children:\[{E(QH)}\.delivery,": ",{E(QCOM)}\.incoterm,)',
    rf'{QCOM}.market==="domestic"?null:\1', 'teslim şekli maddesi: yurt içinde yok')
sub(rf'({E(QJ)}\.jsxs\("div",\{{className:"print-avoid-break grid grid-cols-1 gap-5 border-t-2 border-\[#002b5c\] pt-4 md:grid-cols-\[1fr_260px\]")',
    rf'{OZ}&&OZKV.qSummary?OZKV.qSummary({QJ},{QP},{QC},{QCOM},{QE}):null,{OZ}?OZKV.specSection({QJ},{QP},{QC},{QCOM},{QE}):null,\1', 'özet (Uw / ağırlık / onay) + profil sistemleri & cam özeti')
# v13.98 O1 detaylı teklif (Eko-Okna gibi): Avrupa detaylı kartın sağ sütununa ayrıntı tablosu + kesit, kartın altına alternatifler
sub(E('[re.w," × ",re.h]})]},ne)})})]})]})]})]},_.id)},w=(E,L)=>'),
    lambda _m: f'[re.w," × ",re.h]}})]}},ne)}})}})]}})]}})]}}),{OZ}&&OZKV.qDetail?OZKV.qDetail({QJ},E,L,{QC},{QCOM},{QG}):null,{OZ}&&OZKV.qAlt?OZKV.qAlt({QJ},E,L,{QC},{QCOM},{QG}):null]}},_.id)}},w=(E,L)=>',
    'teklif kartı: ayrıntı + kesit + alternatifler')
sub(E('e.lines.map((E,L)=>c.quoteCardStyle==="eu_detail"?C(E,L):w(E,L))'),
    lambda _m: f'e.lines.map((E,L)=>c.quoteCardStyle==="eu_detail"?C(E,L):{QJ}.jsxs({QJ}.Fragment,{{children:[w(E,L),{OZ}&&OZKV.qAlt?OZKV.qAlt({QJ},E,L,{QC},{QCOM},{QG}):null]}},E.pos.id))',
    'kompakt kart: alternatifler')


# ------------------------------------------------------------ projeler: verilen teklifler
mp2 = find1(rf'\(\{{project:({ID}),savedProjects:({ID}),catalog:({ID}),settings:({ID}),grandTotal:({ID}),onLoadProject:({ID}),onImportBundle:{ID},onSaveProject:({ID}),onDeleteSaved:{ID},onStartNewProject:{ID},onEditProjectSetup:{ID},notify:({ID})\}}\)=>\{{const\[{ID},{ID}\]=({ID})\.useState\(""\)', 'projeler bileşeni')
PJ_LOAD, PJ_SAVE, PJ_NOTIFY, PJ_REACT, PJ_PROJ, PJ_CAT = mp2.group(6), mp2.group(7), mp2.group(8), mp2.group(9), mp2.group(1), mp2.group(3)
sub(rf'({ID})\.jsxs\("div",\{{className:"rounded-2xl border border-ink-800 bg-ink-900/60 p-4 space-y-3",children:\[\1\.jsxs\("div",\{{className:"flex items-center justify-between border-b border-ink-800 pb-2",children:\[\1\.jsxs\("span",\{{className:"flex items-center gap-2 font-bold text-brand-300",children:\[\1\.jsx\({ID},\{{size:15\}}\)," Tarayıcı Arşivi \("',
    lambda m: f'{OZ}?OZKV.issuedPanel({m.group(1)},{PJ_REACT},{{load:{PJ_LOAD},notify:{PJ_NOTIFY},save:{PJ_SAVE},project:{PJ_PROJ},catalog:{PJ_CAT}}}):null,' + m.group(0), 'projeler: verilen teklifler paneli')


# ------------------------------------------------------------ favoriler
RX = PJ_REACT
sub(rf'return\{{popular:({ID}),standard:({ID}),other:({ID})\}}\}}', rf'return {OZ}?OZKV.favColors({{popular:\1,standard:\2,other:\3}}):{{popular:\1,standard:\2,other:\3}}}}', 'renk grupları: favoriler en üstte')
sub(rf'const\{{popular:({ID}),standard:({ID})\}}=({ID})\(({ID})\),', rf'const __ozf={OZ}?OZKV.useFav({RX}):0,{{popular:\1,standard:\2}}=\3(\4),', 'hızlı renkler: favori güncellemesi')
sub(rf'(className:"truncate text-\[10px\] font-semibold leading-tight",children:({ID})\}}\))\]\}},({ID})\.key\)',
    rf'\1,{OZ}?OZKV.starMini(n,"colors",\3.key):null]}},\3.key)', 'hızlı renkler: minik yıldız')
# hızlı renk düğmeleri (kullanıcı 04.12 "çok kullanılan renkleri daha baskın, desenleri ceviz gibi göster"): gerçek kartela dokusu + büyük örnek
sub(rf'v=({ID})\.woodgrain\?`repeating-linear-gradient\(90deg, \$\{{\1\.fill\}} 0px, \$\{{\1\.fill\}} 4px, \$\{{\1\.stroke\}}55 5px, \$\{{\1\.fill\}} 7px\)`:\1\.fill;',
    rf'v=({OZ}?OZKV.swatchBg(\1):null)||(\1.woodgrain?`repeating-linear-gradient(90deg, ${{\1.fill}} 0px, ${{\1.fill}} 4px, ${{\1.stroke}}55 5px, ${{\1.fill}} 7px)`:\1.fill);', 'hızlı renkler: gerçek doku')
sub(r'className:"h-3\.5 w-3\.5 shrink-0 rounded-sm border shadow-inner",style:\{background:v,', 'className:"ozk-qsw h-3.5 w-3.5 shrink-0 rounded-sm border shadow-inner",style:{background:v,', 'hızlı renkler: büyük örnek')
FAV_TARGETS = [
    (rf'({ID})\.(jsxs?)\("select",\{{value:({ID})\.colorOutside\|\|\3\.color,', 'colors', 'renk seçimi (dış)', 1),
    (rf'({ID})\.(jsxs?)\("select",\{{value:({ID})\.(?:color|colorOutside),', 'colors', 'renk seçimleri', 3),
    (rf'({ID})\.(jsxs?)\("select",\{{value:({ID})\.(?:shutter\.(?:slatColor|guideColor|boxColor)|flyscreen\.color),', 'colors', 'panjur / sineklik renkleri', 4),
    (rf'({ID})\.(jsxs?)\("select",\{{value:({ID})\.glass,', 'glasses', 'cam seçimleri', 2),
    (rf'({ID})\.(jsxs?)\("select",\{{value:({ID})\.series,', 'series', 'profil serisi seçimleri', 2),
    (rf'({ID})\.(jsxs?)\("select",\{{value:({ID})\.hardware\|\|"",', 'hardware', 'donanım seçimi', 1),
]
for pat, kind, name, cnt in FAV_TARGETS:
    sub(pat, lambda m, kind=kind: f'({OZ}?OZKV.ws:(R,j,k,t,p,y)=>j.{m.group(2)}(t,p,y))({RX},{m.group(1)},"{kind}","select",' + m.group(0).split('("select",', 1)[1],
        f'favori: {name}', expected=cnt)


# ------------------------------------------------------------ alüminyum eşik: pencerelere de (sürme hariç), açıkça seçilince
# Eski projelerde pencerede kalmış "alu20" değerleri etkilenmesin diye ayrı işaret: ozkWinThr (yalnızca kullanıcı seçince yazılır)
sub(rf'({ID})=({ID})\.kind==="casement"&&({ID})\.threshold==="alu20"&&({ID})\(\3\.root\)',
    rf'\1=\2.kind==="casement"&&\3.threshold==="alu20"&&(\4(\3.root)||!!({OZ}&&\3.ozkWinThr))', 'eşik: pencerelerde de uygulanır (işaretliyse)')
sub(r'threshold:([\w$]+)\.threshold==="alu20"\?"alu20":"pvc",',
    rf'threshold:\1.threshold==="alu20"?"alu20":"pvc",...(\1.ozkWinThr?{{ozkWinThr:!0}}:{{}}),', 'eşik: pencere işareti kayıtta korunur')
mpt = find1(rf'({ID})=({ID})&&({ID})\.threshold==="alu20"&&({ID})\(\3\.root\),({ID})=({ID})\.techSpecs,({ID})=({ID})=>\{{', 'eşik paneli değişkenleri')
KE, VL, VT = mpt.group(3), mpt.group(4), mpt.group(7)
sub(E(mpt.group(0)), (f'{mpt.group(1)}={mpt.group(2)}&&{KE}.threshold==="alu20"&&({VL}({KE}.root)||!!({OZ}&&{KE}.ozkWinThr)),{mpt.group(5)}={mpt.group(6)}.techSpecs,{VT}={mpt.group(8)}=>{{').replace('\\', '\\\\'), 'eşik: alt yükseltme seçeneği pencerelerde de')
sub(rf'value:{E(KE)}\.threshold,onChange:({ID})=>\{{const ({ID})=\1\.target\.value;({ID})\(\{{threshold:\2\}}\)',
    lambda m: (f'value:{OZ}&&{KE}.threshold==="alu20"&&!{VL}({KE}.root)&&!{KE}.ozkWinThr?"pvc":{KE}.threshold,onChange:{m.group(1)}=>{{const {m.group(2)}={m.group(1)}.target.value;'
               f'{m.group(3)}({{threshold:{m.group(2)}}}),{OZ}&&!{VL}({KE}.root)&&{VT}({{ozkWinThr:{m.group(2)}==="alu20"}})'), 'eşik: seçim pencerelere de işler')
sub(r'"Kapı Eşik Tipi "', '"Eşik Tipi (kapı + pencere) "', 'eşik: etiket')


# ------------------------------------------------------------ toplu profil değişimi: serinin temel camı fonksiyonu dışarı açılır
mbg = find1(rf'function ({ID})\(({ID}),({ID})\)\{{const ({ID})=\3\?\?({ID});if\(!\2\|\|\2\.isAluPanelDoor\)return"DC4164SN";', 'serinin temel camı')
sub(E(mbg.group(0)), (f'window.OZKV&&(OZKV.basicGlass=function(s,c){{return {mbg.group(1)}(s,c)}});' + mbg.group(0)).replace('\\', '\\\\'), 'temel cam fonksiyonu katmana açıldı')


# Toplu renk değişimi (D4): aksesuar rengi otomatikse programın kendi kuralı (renk → Beyaz / Gümüş Gri / Koyu Kahve) katmana açılır
mhw = find1(rf'function ({ID})\(({ID})\)\{{return \2==="WHITE"\|\|\2==="CREAM_WHITE"\?"Beyaz":', 'aksesuar renk kuralı')
sub(E(mhw.group(0)), (f'window.OZKV&&(OZKV.hwPreset=function(c){{return {mhw.group(1)}(c)}});' + mhw.group(0)).replace('\\', '\\\\'), 'aksesuar renk kuralı katmana açıldı')

# ------------------------------------------------------------ ana bileşen bağlantısı (sekme değiştirmeden proje okuma / yükleme)
mapp = find1(rf'project:({ID}),savedProjects:{ID},catalog:({ID}),settings:({ID}),grandTotal:{ID}\.grand,onLoadProject:({ID})=>\{{({ID})\(({ID})\(\4,\2\)\),({ID})\(0\),({ID})\("studio"\)\}},onImportBundle:{ID},onSaveProject:({ID})', 'ana bileşen proje bağlantısı')
A_P, A_C, A_S, A_SET, A_XA, A_SEL, A_SAVE = mapp.group(1), mapp.group(2), mapp.group(3), mapp.group(5), mapp.group(6), mapp.group(7), mapp.group(9)
mcs = find1(rf'\[{E(A_C)},({ID})\]={ID}\.useState\(\(\)=>{E(CATF)}\(\)\)', 'katalog durum ayarlayıcı')
A_CSET = mcs.group(1)
# v13.191 ayar ayarlayıcı (teklif panelinde / Toplu düzenle'de ölçü birimi: mm · cm · inç)
mss = find1(rf'\[{E(A_S)},({ID})\]={ID}\.useState\(\(\)=>{ID}\(\)\)', 'ayar durum ayarlayıcı')
A_SSET = mss.group(1)
sub(rf'const ({ID})=\(\)=>\{{const\[({ID}),({ID})\]=({ID})\.useState\("studio"\)',
    lambda m: (f'const {m.group(1)}=()=>{{{OZ}&&OZKV.bindApp&&OZKV.bindApp({{getProject:()=>{A_P},getCatalog:()=>{A_C},getSettings:()=>{A_S},'
               f'load:__z=>{{{A_SET}({A_XA}(__z,{A_C})),{A_SEL}(0)}},save:__z=>{A_SAVE}(__z),setCatalog:__z=>{A_CSET}(__z),setSettings:__z=>{A_SSET}(__t=>({{...__t,...__z}})),edit:__f=>{mhist.group(1)}(__f)}});'
               f'const[{m.group(2)},{m.group(3)}]={m.group(4)}.useState("studio")'), 'ana bileşen bağlandı')

# v13.88 Ünite çizimi (fiyatsız, ölçülü): poz çizim bileşeni + React kökü katmana açılır (yalnız okunur; uygulama aynı)
mroot = find1(rf'({ID})\.createRoot\(document\.getElementById\("root"\)\)\.render\(({ID})\.jsx\(', 'react kökü')
mgr = find1(rf'const ({ID})=\(\{{pos:{ID},geo:{ID},catalog:{ID},unit:{ID},variant:{ID}="canvas"', 'poz çizim bileşeni')
sub(E(mroot.group(0)), (f'window.__ozkKit={{root:__e=>{mroot.group(1)}.createRoot(__e),jsx:{mroot.group(2)},Draw:{mgr.group(1)}}};' + mroot.group(0)).replace('\\', '\\\\'),
    'ünite çizimi: çizim bileşeni katmana')

# ------------------------------------------------------------ 3D

# ------------------------------------------------------------ 3D: gerçekçi kol, katmanlı cam, HOK levye, vasistas
mj = find1(rf'function ({ID})\(({ID})\)\{{const\{{kind:({ID}),sideSign:({ID}),hx:({ID}),hy:({ID}),sw:{ID},sh:{ID},sf:{ID},sashDepth:({ID}),handleOnRight:({ID}),isDoor:({ID}),isActive:{ID},isHS:({ID}),barLenM:{ID},hwMat:({ID})\}}=\2,({ID})=new ({ID});if\(\3==="none"\)return\{{group:\12\}};const ({ID})=\4\*\(\7\*\.48\);', '3D kol fonksiyonu')
J_T, J_r, J_o, J_k, J_t, J_y, J_x, J_f, J_b, J_G = mj.group(12), mj.group(5), mj.group(6), mj.group(14), mj.group(4), mj.group(9), mj.group(10), mj.group(8), mj.group(11), mj.group(13)
mcy = re.search(rf'new ({ID})\(new ({ID})\(\.014,\.014,{ID},16\),{ID}\)', js)
msp = re.search(rf'new {ID}\(new ({ID})\(\.028,18,14\),{ID}\)', js)
mbx = re.search(rf'new {ID}\(new ({ID})\(\.018,\.02,\.034\),{ID}\)', js)
if not (mcy and msp and mbx):
    sys.exit('3D yapıcılar bulunamadı')
C3 = f'{{G:{J_G},M:{mcy.group(1)},B:{mbx.group(1)},C:{mcy.group(2)},S:{msp.group(1)}}}'
print('  3D yapıcılar:', C3)
sub(rf'const ({ID})={E(J_y)}&&!{E(J_x)},({ID})=\1\?\.165:{E(J_x)}\?\.145:\.075,',
    lambda m: f'if({OZ}&&OZKV.lever3D){{const __h=OZKV.lever3D({C3},{J_T},{{r:{J_r},y:{J_o},k:{J_k},t:{J_t},door:{J_y}&&!{J_x},hs:{J_x},right:{J_f},mat:{J_b}}});if(__h)return __h}}' + m.group(0), '3D: gerçekçi kollar')

mk = find1(rf'({ID})\.position\.set\(({ID}),({ID}),({ID})\),({ID})\.add\(({ID})\(({ID}),({ID}),({ID}),({ID}),({ID}),({ID}),!1\)\);const ({ID})=({ID})\.panes\.find', '3D kanat grubu')
KE, IE, ST, GT, AT = mk.group(5), mk.group(7), mk.group(8), mk.group(9), mk.group(10)
mhw = re.search(rf'barLenM:{ID},hwMat:({ID})\}}\)', js[mk.end():])
UT = mhw.group(1)
sub(rf'const ({ID})=\{{pivot:({ID}),opening:({ID})\.opening,',
    lambda m: f'const {m.group(1)}={{__ozk:{{sash:{m.group(3)},inner:{KE},w:{IE},h:{ST},face:{GT},depth:{AT},hw:{UT},C:{C3}}},pivot:{m.group(2)},opening:{m.group(3)}.opening,', '3D: kanat bilgisi (levye için)')
sub(rf'const ({ID})=\(({ID}),({ID})\)=>\{{if\(\2\.opening==="slide"\|\|\2\.opening==="liftslide"\)',
    lambda m: f'const {m.group(1)}=({m.group(2)},{m.group(3)})=>{OZ}&&OZKV.anim3D?OZKV.anim3D({m.group(2)},{m.group(3)},__ozL0):__ozL0({m.group(2)},{m.group(3)}),__ozL0=({m.group(2)},{m.group(3)})=>{{if({m.group(2)}.opening==="slide"||{m.group(2)}.opening==="liftslide")', '3D: kol / HOK levye / vasistas animasyonu')
mgl = find1(rf'({ID})=({ID})\?\.panelModel\?({ID})\(\2\.panelModel\):({ID})\?\.panel\?({ID}):({ID}),({ID})=new ({ID})\(new ({ID})\(({ID}),({ID}),({ID})\),\1\);if\(\7\.position\.set', '3D kanat camı')
sub(rf'({E(mgl.group(7))})\.receiveShadow=!!({E(mgl.group(2))})\?\.panelModel,({ID})\.add\(\1\),',
    rf'\1.receiveShadow=!!\2?.panelModel,\3.add(\1),{OZ}&&OZKV.glassLayers(\1,{mgl.group(4)},\2),', '3D: kanat camı katmanları')
sub(rf'const ({ID})=new ({ID})\(new ({ID})\(({ID}),({ID}),({ID})\),({ID})\);if\(\1\.position\.set\(([^;]*?)\),({ID})\.add\(\1\),({ID})\.muntin\?\.enabled&&!({ID})\?\.panel&&!({ID})\.panelModel',
    lambda m: m.group(0).replace(f'{m.group(9)}.add({m.group(1)}),', f'{m.group(9)}.add({m.group(1)}),{OZ}&&OZKV.glassLayers({m.group(1)},{m.group(11)},{m.group(12)}),', 1), '3D: sabit cam katmanları')
# Karolaj cam cam (kullanıcı 09.12: "karolaj atarken her cama ayrı ayrı atabilelim"): pos.muntinPanes[camKey] kayıtta korunur;
# geometride her cama p.pk + p.mu (OZKV.muAttach); 2D / 3D çizim, fiyat (metre), cam siparişi notu ve teklif yazısı cam başına.
# muntinPanes yoksa hepsi eskisiyle birebir aynı (fiyat AYNI).
sub(E('color:i.muntin?.color||r},note:'), 'color:i.muntin?.color||r},...(i.muntinPanes&&typeof i.muntinPanes=="object"&&Object.keys(i.muntinPanes).length?{muntinPanes:i.muntinPanes}:{}),note:', 'karolaj: cam cam ayar kayıtta korunur')
sub(E('function lo(i,e){const __g=lo0(i,e);return window.OZKV&&OZKV.fsAttach?OZKV.fsAttach(i,__g):__g}'),
    'function lo(i,e){let __g=lo0(i,e);if(window.OZKV&&OZKV.muAttach)__g=OZKV.muAttach(i,__g);return window.OZKV&&OZKV.fsAttach?OZKV.fsAttach(i,__g):__g}', 'karolaj: geometride cam başına')
sub(E('if(i.muntin?.enabled&&q.GRID_MUNTIN){const fe=Math.max(0,i.muntin.cols||0),Re=Math.max(0,i.muntin.rows||0),tt=l.panes.reduce((Te,Ae)=>Ae.panelModel||e.glasses[Ae.glassKey]?.panel?Te:Te+(fe*(Ae.h/1e3)+Re*(Ae.w/1e3)),0);'),
    'if((i.muntin?.enabled||l.panes.some(__p=>__p.mu&&__p.mu.enabled))&&q.GRID_MUNTIN){const fe=Math.max(0,i.muntin.cols||0),Re=Math.max(0,i.muntin.rows||0),tt=l.panes.reduce((Te,Ae)=>Ae.panelModel||e.glasses[Ae.glassKey]?.panel?Te:Te+(Ae.mu?(Ae.mu.enabled?Ae.mu.cols*(Ae.h/1e3)+Ae.mu.rows*(Ae.w/1e3):0):fe*(Ae.h/1e3)+Re*(Ae.w/1e3)),0);',
    'karolaj fiyatı: cam başına')
sub(E('label:`Cam İçi Karolaj (${fe}D × ${Re}Y · ${i.muntin.widthMm}mm)`'), 'label:(window.OZKV&&OZKV.muLabel?OZKV.muLabel(i,l):null)||`Cam İçi Karolaj (${fe}D × ${Re}Y · ${i.muntin.widthMm}mm)`', 'karolaj fiyat etiketi')
sub(E('Vt=Me.muntin?.enabled?Math.max(0,Me.muntin.cols):0,qt=Me.muntin?.enabled?Math.max(0,Me.muntin.rows):0,'),
    'Vt=(ge.mu?ge.mu.enabled:Me.muntin?.enabled)?Math.max(0,ge.mu?ge.mu.cols:Me.muntin.cols):0,qt=(ge.mu?ge.mu.enabled:Me.muntin?.enabled)?Math.max(0,ge.mu?ge.mu.rows:Me.muntin.rows):0,', '2D: karolaj cam başına')
sub(E('Me.muntin?.enabled&&!Pt?.panel&&n.jsxs("g",{stroke:dt.fill'), '(ge.mu?ge.mu.enabled:Me.muntin?.enabled)&&!Pt?.panel&&n.jsxs("g",{stroke:dt.fill', '2D: karolaj cam başına (çiz)')
for _a, _end, _pv in (('K.muntin?.enabled&&!Le?.panel&&!ce.panelModel){const wt=', '}});if(Z.sashes.forEach', 'ce'),
                      ('K.muntin?.enabled&&!Tt?.panel&&!cn?.panelModel){const An=', '}const Vt=ce.handleSide', 'cn')):
    _i = js.find(_a); _j = js.find(_end, _i)
    assert _i > 0 and _j > _i and js.count(_a) == 1, _a
    _blk = js[_i:_j]
    _new = _blk.replace(_a, f'({_pv}.mu?{_pv}.mu.enabled:K.muntin?.enabled)&&' + _a.split('&&', 1)[1].replace('{const ', '{const __m=' + _pv + '.mu?{...K.muntin,...' + _pv + '.mu}:K.muntin,', 1), 1)
    _new = _new.replace('K.muntin.cols', '__m.cols').replace('K.muntin.rows', '__m.rows').replace('K.muntin.widthMm', '__m.widthMm')
    sub(E(_blk), _new, '3D: karolaj cam başına (' + _pv + ')')
sub(E('muntinNote:w,'), 'muntinNote:window.OZKV&&OZKV.muNote?OZKV.muNote(T,L,e,w):w,', 'cam siparişi: karolaj notu cam başına')
sub(E('_.muntin.enabled&&` · Karolaj (${_.muntin.cols}D×${_.muntin.rows}Y, ${_.muntin.widthMm}mm${window.OZKV&&OZKV.colorName?OZKV.colorName(_.muntin.color):""})`]})'),
    '((window.OZKV&&OZKV.muText?OZKV.muText(_,A):null)??(_.muntin.enabled&&` · Karolaj (${_.muntin.cols}D×${_.muntin.rows}Y, ${_.muntin.widthMm}mm${window.OZKV&&OZKV.colorName?OZKV.colorName(_.muntin.color):""})`))]})', 'teklif: karolaj cam başına')
sub(E('n.jsx("option",{value:45,children:"45 mm"})]})]})]})]})]}),Ee==="colors"'),
    'n.jsx("option",{value:45,children:"45 mm"})]})]})]}),window.OZKV&&OZKV.muUi?OZKV.muUi(n,ke,qe,It):null]})]}),Ee==="colors"', 'panel: cam cam karolaj')

mg = find1(rf'({ID})=({ID})\.colors\[({ID})\.color\]\?\?\2\.colors\.WHITE,({ID})=\2\.colors\[\3\.colorOutside\|\|\3\.color\]\?\?\1,({ID})=new ({ID})\((\{{color:8246268,transparent:!0,opacity:\.34,roughness:\.08,metalness:\.1,reflectivity:\.9,side:{ID}\}})\)', '3D cam malzemesi')
cat3, pos3, glassObj = mg.group(2), mg.group(3), mg.group(7)
sub(E(f'{mg.group(5)}=new {mg.group(6)}({glassObj})'),
    f'{mg.group(5)}=new {mg.group(6)}({OZ}?OZKV.glass3D({cat3}.glasses[{pos3}.glass],{glassObj}):{glassObj})',
    '3D: cam malzemesi cam türüne göre')

sub(rf'({ID})=new ({ID})\(\{{color:({ID})\(({ID})\.fill\),roughness:\4\.matte\?\.84:\4\.woodgrain\?\.58:\.36,metalness:\4\.matte\?\.02:\.0([68])\}}\)',
    rf'\1=({OZ}?OZKV.mat3D:(m=>m))(new \2({{color:\3(\4.fill),roughness:\4.matte?.84:\4.woodgrain?.58:.36,metalness:\4.matte?.02:.0\5}}),\4,{CT})',
    '3D: iç / dış profil gerçek folyo dokusu', expected=2)

ms = find1(rf'const ({ID})=new {ID};\1\.background=new {ID}\(856602\),({ID})\.current=\1', '3D sahne')
POS3D = find1(rf'=\(\{{pos:({ID}),catalog:{ID},sashOpenPercent:', '3D bileşeni').group(1)
SCENE_REF = ms.group(2)
sub(rf'({ID})\.add\(({ID})\)\}}\),({ID})\.current&&\(\3\.current\.target\.set\(0,({ID})/2,0\),\3\.current\.update\(\)\)\}}',
    rf'\1.add(\2)}}),\3.current&&(\3.current.target.set(0,\4/2,0),\3.current.update()),{OZ}&&OZKV.fix3D(\1,{CT},{SCENE_REF}.current,{POS3D})}}',
    '3D: ortam ışığı + doku yönü + tema arka planı')


# ------------------------------------------------------------ aksesuar: menteşe kapakları + tahliye kapakları (aksesuar rengi)
OUTV = find1(rf'outsideView:({ID})=!1', 'dış görünüm değişkeni').group(1)
msf = find1(rf'({ID})\(({ID}),({ID}),({ID}),({ID}),({ID})\.face,({ID})\.fill,({ID})\.stroke,!1\)', '2D kanat çerçevesi')
hw_all = [m for m in re.finditer(rf'({ID})=({ID})\(({ID})\(({ID})\.techSpecs,\4\.color\)\),', js[:msf.start()])]
if not hw_all:
    sys.exit('2D aksesuar rengi bulunamadı')
HW2D = hw_all[-1].group(1)
GEO2D = [mm for mm in re.finditer(rf'({ID})\.panes\.map\(\(({ID}),({ID})\)=>\2\.sashIndex===void 0', js[:msf.start()])][-1].group(1)
sub(E(msf.group(0)), (msf.group(0) + f',{OZ}?OZKV.sashHw({JSX},{msf.group(6)},{HW2D},{OUTV},{O},{P},{GEO2D}):null').replace('\\', '\\\\'), '2D: menteşe kapakları (aksesuar rengi) + kapı menteşesi')
sub(rf':({ID})\(0,0,({ID})\.W,\2\.H,({ID}),({ID})\.fill,\4\.stroke,\2\.threshold\)',
    lambda m: f':({OZ}?OZKV.frameHw({JSX},{m.group(1)}(0,0,{m.group(2)}.W,{m.group(2)}.H,{m.group(3)},{m.group(4)}.fill,{m.group(4)}.stroke,{m.group(2)}.threshold),{m.group(2)},{HW2D},{OUTV},{O},{P},{m.group(3)},{m.group(4)}.fill):{m.group(1)}(0,0,{m.group(2)}.W,{m.group(2)}.H,{m.group(3)},{m.group(4)}.fill,{m.group(4)}.stroke,{m.group(2)}.threshold))',
    '2D: tahliye delik kapakları (aksesuar rengi)')
mpe = find1(rf'const ({ID})=new ({ID});\1\.position\.set\(({ID}),({ID}),0\);const ({ID})=({ID})\(({ID})\.W,\7\.H,\7\.shape\)', '3D birim grubu')
pre = js[:mpe.start()]
mBD = [m for m in re.finditer(rf'({ID})=({ID})\.H\*({ID}),({ID})=\2\.W\*\3', pre)][-1]
mZf = [m for m in re.finditer(rf'({ID})=\(({ID})\.faces\.frame\|\|58\)\*({ID})', pre)][-1]
mNe = [m for m in re.finditer(rf'({ID})=\(({ID})\.thickness\|\|70\)\*({ID})', pre)][-1]
mUt = [m for m in re.finditer(rf'({ID})=({ID})\(({ID})\(({ID})\.techSpecs,\4\.color\)\),({ID})=new ({ID})\(\{{color:\1', pre)][-1]
mXo = [m for m in re.finditer(rf'({ID})=({ID})\.colors\[({ID})\.colorOutside\|\|\3\.color\]\?\?({ID}),', pre)][-1]
sub(E(mpe.group(0)), (f'const {mpe.group(1)}=new {mpe.group(2)};{mpe.group(1)}.position.set({mpe.group(3)},{mpe.group(4)},0);'
                      f'{mpe.group(1)}.userData.ozkF={{w:{mBD.group(4)},h:{mBD.group(1)},face:{mZf.group(1)},depth:{mNe.group(1)},thr:!!{mpe.group(7)}.threshold,hw:{mUt.group(5)},col:{mXo.group(1)}.fill,wood:!!{mXo.group(1)}.woodgrain,M:{C3}}};'
                      f'const {mpe.group(5)}={mpe.group(6)}({mpe.group(7)}.W,{mpe.group(7)}.H,{mpe.group(7)}.shape)').replace('\\', '\\\\'), '3D: birim bilgisi (tahliye kapakları için)')

# ------------------------------------------------------------ müşteri 3D: panjur perdesi + sineklik hareketi işaretlenir
# Panjur: dışa aktarırken perde tam inik kurulur (OZKV.forceShutter) ve lamellere işaret konur; müşteri dosyası lamelleri gösterip gizleyerek indirir.
sub(rf'({ID})=Math\.min\(1,Math\.max\(0,({ID})/100\)\);({ID})\.units\.forEach',
    rf'\1={OZ}&&OZKV.forceShutter?1:Math.min(1,Math.max(0,\2/100));\3.units.forEach', '3D: dışa aktarımda panjur perdesi tam inik')
sub(rf'(const ({ID})=new {ID}\(new {ID}\(({ID}),\.036,\.016\),{ID}\);\2\.position\.set\({ID}/2,({ID})-({ID})\*({ID}),{ID}\),({ID})\.add\(\2\)),({ID})\.add\(\7\)',
    rf'\1,{OZ}&&(\7.userData.ozkShut={{top:\4,step:\6,n:\5,bar:\2.uuid}}),\8.add(\7)', '3D: panjur perdesi işareti')
sub(rf'(fsFace:{ID}\}};)({ID})\(({ID}),({ID})\.current\),({ID})\.current\.push\(\3\)',
    rf'\1\2(\3,\4.current),\5.current.push(\3),{OZ}&&OZKV.tagFs&&OZKV.tagFs(\3)', '3D: sineklik işareti', 3)

# ------------------------------------------------------------ bölme dolgusu: Cam / PVC Panel yanına Lambri
_mlb = find1(rf'({ID})\.jsx\("button",\{{type:"button",onClick:\(\)=>({ID})\(\{{panelModel:void 0\}}\),className:`rounded px-2 py-0\.5 text-\[10px\] font-bold \$\{{({ID})\?"bg-ink-900 text-ink-400 hover:text-white":"bg-brand-600 text-white"\}}`,children:"Cam"\}}\),\1\.jsx\("button",\{{type:"button",onClick:\(\)=>\2\(\{{panelModel:({ID})\.panelModel\|\|"T-1355"\}}\),className:`([^`]*)`,children:"PVC Panel \(450€/m²\)"\}}\)', 'dolgu seçimi')
_n, _we, _P, _T, _cls = _mlb.group(1), _mlb.group(2), _mlb.group(3), _mlb.group(4), _mlb.group(5)
sub(E(_mlb.group(0)),
    (f'{_n}.jsx("button",{{type:"button",onClick:()=>{_we}({OZ}?OZKV.camPatch({_T}):{{panelModel:void 0}}),className:`rounded px-2 py-0.5 text-[10px] font-bold ${{{_P}||{OZ}&&(OZKV.isFill?OZKV.isFill({_T}):OZKV.isLambri({_T}))?"bg-ink-900 text-ink-400 hover:text-white":"bg-brand-600 text-white"}}`,children:"Cam"}}),'
     f'{_n}.jsx("button",{{type:"button",onClick:()=>{_we}({{panelModel:{_T}.panelModel||"T-1355"}}),className:`{_cls}`,children:"PVC Panel (450€/m²)"}}),'
     f'{OZ}?OZKV.lambriBtn({_n},{_T},{_we},{_P}):null').replace('\\', '\\\\'), 'dolgu: Lambri seçeneği')

# ------------------------------------------------------------ iskonto kutusu: 0 iken boş görünür (yazınca başa "0" eklenmesin)
sub(rf'value:({ID})\.discountPercent,onChange:', rf'value:{OZ}&&!\1.discountPercent?"":\1.discountPercent,placeholder:"0",onChange:', 'iskonto: 0 iken boş kutu')

# ------------------------------------------------------------ varyant fiyatları: toplam hesap ve para biçimi katmana açılır
mn1 = find1(rf'function ({ID})\(({ID}),({ID}),({ID}),({ID}),({ID})\)\{{const ({ID})=\2\.map\(\(?({ID})\)?=>({ID})\(\8,\3,\4,\5,\6\)\);', 'toplam hesap fonksiyonu')
sub(E(mn1.group(0)), (f'window.OZKV&&(OZKV.calcTotals=function(a,b,c,d,f){{return {mn1.group(1)}(a,b,c,d,f)}});' + mn1.group(0)).replace('\\', '\\\\'), 'toplam hesap katmana açıldı')
# ------------------------------------------------------------ satış paketi (OIE v13.65): sipariş verisi (aksesuar / kesim / cam), poz adı, birimler, aksesuar rengi katmana açılır — yalnız OKUR
_hw = find1(rf'function ({ID})\(({ID}),({ID})\)\{{const ({ID})=new Map,({ID})=new Map,({ID})=\[\],({ID})=\[\];\2\.lines\.forEach', 'sipariş: aksesuar listesi').group(1)
_cut = find1(rf'function ({ID})\(({ID}),({ID}),({ID})\)\{{const ({ID})=({ID})\(\2\.lines,\3,\4\.cut,"all"\)', 'sipariş: kesim listesi').group(1)
_gl = find1(rf'function ({ID})\(({ID}),({ID})\)\{{const ({ID})=\[\],({ID})=\[\];let ({ID})=1;\2\.lines\.forEach', 'sipariş: cam listesi').group(1)
_pl = find1(rf'function ({ID})\(({ID}),({ID})\)\{{const ({ID})=\2\.pozCode\?\.trim\(\);return \4\|\|`POZ ', 'poz adı').group(1)
_un = find1(rf'function ({ID})\(({ID}),({ID})\)\{{const ({ID})=({ID})\(\2,\3\),({ID})=\2\.coupledUnits\?\?\[\]', 'birimler').group(1)
_hc = find1(rf'function ({ID})\(({ID}),({ID})\)\{{return \2\.hardwareColorAuto\?', 'aksesuar rengi').group(1)
sub(E(mn1.group(0)), (f'window.OZKV&&(OZKV.orderData=function(t,c,s){{return{{hw:{_hw}(t,c),cut:{_cut}(t,c,s),glass:{_gl}(t,c)}}}},OZKV.pozLabel=function(p,i){{return {_pl}(p,i)}},OZKV.units=function(p,c){{return {_un}(p,c)}},OZKV.hwColor=function(t,c){{return {_hc}(t,c)}});' + mn1.group(0)).replace('\\', '\\\\'), 'satış paketi verisi katmana açıldı')
mfs = find1(rf'function ({ID})\(({ID}),({ID}),({ID}),({ID})=2\)\{{const ({ID})=\4\.exchangeRates\[\3\]\?\?1', 'para biçimi fonksiyonu')
sub(E(mfs.group(0)), (f'window.OZKV&&(OZKV.fmt=function(a,b,c){{return {mfs.group(1)}(a,b,c)}});' + mfs.group(0)).replace('\\', '\\\\'), 'para biçimi katmana açıldı')

# ------------------------------------------------------------ üretim föyü (fabrika Excel'leri): optimizasyon parçaları + cam net ölçüleri
# Yalnız kesim optimizasyonu (U2) ve cam sipariş listesi (zE) okur; fiyat / maliyet / teklif hesabı bunları kullanmaz.
# OZKV.xlPieces / xlPanes null dönerse (Excel'i olmayan seri / şema) Vinesso'nun kendi parçaları aynen kullanılır.
_u2 = find1(rf'function ({ID})\(({ID}),({ID}),({ID}),({ID})="all"\)\{{const ({ID})=new Map;\2\.forEach\(\(({ID}),({ID})\)=>\{{', 'optimizasyon parça toplayıcı')
_u2s = _u2.start()
_u2e = js.index('return l.sort(', _u2s)
_seg = js[_u2s:_u2e]
_c, _e = _u2.group(7), _u2.group(3)
_seg2, _n1 = re.subn(rf'for\(const ({ID}) of {re.escape(_c)}\.pieces\)', lambda m: f'for(const {m.group(1)} of ({OZ}&&OZKV.xlPieces&&OZKV.xlPieces({_c},{_e})||{_c}.pieces))', _seg)
_seg2, _n2 = re.subn(rf'(seriesKey:({ID})\.seriesKey\?\?{re.escape(_c)}\.pos\.series,items:\[\])', lambda m: f'{m.group(1)},xbar:{m.group(2)}.barLength', _seg2)
_seg2, _n3 = re.subn(rf'(({ID})=({ID})\.profileBarOverrides\?\.\[({ID})\.code\])\|\|({ID}),', lambda m: f'{m.group(1)}||{m.group(4)}.xbar||{m.group(5)},', _seg2)
if (_n1, _n2, _n3) != (1, 1, 1):
    sys.exit(f'DESEN BULUNAMADI: optimizasyon Excel kancası {(_n1, _n2, _n3)}')
js = js[:_u2s] + _seg2 + js[_u2e:]
print('  ✓ optimizasyon: fabrika Excel parçaları + boy')
_ze = find1(rf'function ({ID})\(({ID}),({ID})\)\{{const ({ID})=\[\],({ID})=\[\];let ({ID})=1;\2\.lines\.forEach', 'cam sipariş listesi (Excel)')
_zs = _ze.start()
_zend = js.index('summaryByGlass', _zs)
_zseg = js[_zs:_zend]
_mu = re.search(rf'const ({ID})=({ID})\.unitPos,({ID})=\2\.geo,', _zseg)
if not _mu:
    sys.exit('DESEN BULUNAMADI: cam listesi birim')
_T, _k = _mu.group(1), _mu.group(3)
_zseg2, _n4 = re.subn(rf'for\(const ({ID}) of {re.escape(_k)}\.panes\)', lambda m: f'for(const {m.group(1)} of ({OZ}&&OZKV.xlPanes&&OZKV.xlPanes({_T},{_k},{_ze.group(3)})||{_k}.panes))', _zseg)
if _n4 != 1:
    sys.exit(f'DESEN BULUNAMADI: cam listesi Excel kancası {_n4}')
js = js[:_zs] + _zseg2 + js[_zend:]
print('  ✓ cam listesi: fabrika Excel net ölçüleri')

# ------------------------------------------------------------ sürme şemaları (ozk-sema.js) — Şema A / C orijinal kodla aynen kalır
# Yeni şemalar (b_mid, b_side, c_side, k2, k3, k4, f4, a_top, a_kc) Zv / qv'nin başında OZKV.slideX ile çizilir;
# slideX yalnız seri o şemayı destekliyorsa true döner, aksi halde orijinal kod hiç değişmeden çalışır.
_sl_head = rf'function ({ID})\(({ID}),({ID}),({ID})\)\{{const\{{W:{ID},H:{ID}\}}=\2,{ID}=\3\.root\.id,{ID}=\3\.slideScheme==="4_panel",{ID}=\3\.activeSide!=="left",\{{handleMode:{ID},handleHeightMm:{ID}\}}=({ID})\(\3,1050\)'
for _kind, _tail in (('ts', rf',{ID}=\3\.slideLeftHandle\?\?"flush_pull"'), ('hs', rf',{ID}=\(\4\.brand\|\|""\)')):
    _m = find1(_sl_head + _tail, f'sürme geometrisi ({_kind})')
    _fn, _a, _b, _c, _k0 = _m.group(1), _m.group(2), _m.group(3), _m.group(4), _m.group(5)
    _old = f'function {_fn}({_a},{_b},{_c}){{const{{'
    if js.count(_old) != 1:
        sys.exit(f'DESEN BULUNAMADI: sürme geometrisi başı {_fn}')
    js = js.replace(_old, f'function {_fn}({_a},{_b},{_c}){{if({OZ}&&OZKV.slideX&&OZKV.slideX({_a},{_b},{_c},"{_kind}",{_k0}))return;const{{')
    print(f'  ✓ sürme şemaları: {_kind} geometrisi ({_fn})')
    if _kind == 'ts':
        # INOVA Şema C (sabit + 2 sürme + sabit): her hareketli kanat için bir aksesuar seti → 2 set
        # (kullanıcı 07.12: "inova da şema C de tek aksesuar fiyatı atıyor, her kanat için bir aksesuar atması lazım").
        # 770 C (THERMO_SLIDE_4_SET = çift kanat seti) ve Şema A değişmez.
        _f0 = js.index(f'function {_fn}({_a},{_b},{_c}){{')
        _fseg = js[_f0:_f0 + 3000]
        _cv = re.search(rf'({ID})={re.escape(_b)}\.slideScheme==="4_panel"', _fseg).group(1)
        _iv = re.search(rf'({ID})={re.escape(_c)}\.key==="REHAU_INOVA"', _fseg).group(1)
        _hk = re.search(rf'hardwareKey:({ID}),handleMode:', _fseg)
        if not _hk:
            sys.exit('DESEN BULUNAMADI: INOVA Şema C donanım')
        _sv = re.search(rf'({ID})={re.escape(_c)}\.key==="REHAU_SYNEGO_SLIDE"', _fseg).group(1)
        _p = _f0 + _hk.start()
        # SYNEGO Slide Şema C de 2 set (kullanıcı 07.12: "hepsinde her kanat için set olsun"); 770 C zaten çift kanat seti (THERMO_SLIDE_4_SET) → değişmez
        js = js[:_p] + f'hwQty:({_iv}||{_sv})&&{_cv}?2:1,' + js[_p:]
        print('  ✓ INOVA / SYNEGO Slide Şema C: 2 hareketli kanat → 2 aksesuar seti')
        # Double INOVA: ortada kayıt (HOK profili) yok, iki kanat ortada birleşir (kullanıcı 07.12)
        _fseg = js[_f0:_f0 + 4000]
        _hp = re.search(rf'(?<![\w$])({ID})\.hoks\.push\(\{{leafId:', _fseg)
        if not _hp or _fseg.count('.hoks.push(') != 1:
            sys.exit('DESEN BULUNAMADI: INOVA Şema C orta kayıt')
        _p = _f0 + _hp.start()
        js = js[:_p] + f'{_iv}||' + js[_p:]
        print('  ✓ Double INOVA (Şema C): ortada kayıt yok')
    if _kind == 'hs':
        # HST / 880 Şema C (2 sabit + 2 hareketli): her hareketli kanat için bir set (kullanıcı 07.12)
        _f0 = js.index(f'function {_fn}({_a},{_b},{_c}){{')
        _fseg = js[_f0:_f0 + 3000]
        _cv = re.search(rf'({ID})={re.escape(_b)}\.slideScheme==="4_panel"', _fseg).group(1)
        _hk = re.search(rf'hardwareKey:({ID}),handleMode:', _fseg)
        if not _hk:
            sys.exit('DESEN BULUNAMADI: HST Şema C donanım')
        _p = _f0 + _hk.start()
        js = js[:_p] + f'hwQty:{_cv}?2:1,' + js[_p:]
        print('  ✓ HST / 880 Şema C: 2 hareketli kanat → 2 aksesuar seti')

sub(E('y=e.slideLeftHandle??"flush_pull",v=(t.brand'),
    'y=e.slideLeftHandle&&e.slideLeftHandle!=="fixed"?e.slideLeftHandle:"flush_pull",v=(t.brand', 'thermo sürme: sabit kanat seçimi basit sürmeye özel')
sub(E('handleStyle:p,slideDir:_ozF?0:-1'), 'ozFixed:_ozF,handleStyle:p,slideDir:_ozF?0:-1', 'basit sürme 4 kanat: sabit kanat işareti')
sub(E('handleSide:"left",handleStyle:p,slideDir:0,slideTrack:0'), 'handleSide:"left",ozFixed:_ozF,handleStyle:p,slideDir:0,slideTrack:0', 'basit sürme: sabit kanat işareti')
sub(E('k&&ge.opening==="slide"&&n.jsx("path",{d:we?'), 'k&&ge.opening==="slide"&&!ge.ozFixed&&n.jsx("path",{d:we?', '2D: sabit sürme kanadında ok yok')
_mt = find1(rf'if\(({ID})\.kind==="slide2"\)\{{const ({ID})=({ID})\|\|"Sürme";return ({ID})\+\(({ID})\.slideScheme==="4_panel"\?', 'poz açıklaması (sürme)')
js = js[:_mt.start()] + f'{{const _oz={OZ}&&OZKV.slideTitle&&OZKV.slideTitle({_mt.group(5)},{_mt.group(1)},{_mt.group(3)});if(_oz)return {_mt.group(4)}+_oz}}' + js[_mt.start():]
print('  ✓ sürme şemaları: poz açıklaması (yalnız yeni şemalar)')

_su = find1(rf'({ID})\.jsxs\("div",\{{className:"grid grid-cols-2 gap-1\.5",children:\[\1\.jsx\("button",\{{onClick:\(\)=>({ID})\(\{{slideScheme:"2_panel"\}}\)', 'sağ panel şema düğmeleri')
_sue = js.index('children:"4 Kanat (Sabit+2 Orta+Sabit)"})]})', _su.start()) + len('children:"4 Kanat (Sabit+2 Orta+Sabit)"})]})')
_sseg = js[_su.start():_sue]
_ke = re.search(rf'\(({ID})\.slideScheme\?\?"2_panel"\)==="2_panel"', _sseg).group(1)
_qe = re.search(rf'children:({ID})\.kind==="slide2"\?', _sseg).group(1)
js = js[:_su.start()] + f'({OZ}&&OZKV.schemeUI&&OZKV.schemeUI({_su.group(1)},{_ke},{_qe},{_su.group(2)}))||' + _sseg + js[_sue:]
print('  ✓ sürme şemaları: sağ panel seçici (A ve C üstte, diğerleri altta)')

_pg = find1(rf'children:({ID})\.map\(({ID})=>\{{const ({ID})=\2\.icon;return ({ID})\.jsxs\("button",\{{type:"button",onClick:\(\)=>({ID})\(\2\.id\)', 'yeni poz ızgarası')
js = js[:_pg.start()] + (f'children:({OZ}&&OZKV.presetRows?OZKV.presetRows({_pg.group(1)}):{_pg.group(1)}).map({_pg.group(2)}=>{{if({_pg.group(2)}.__h)return {_pg.group(4)}.jsx("div",{{className:"ozk-preset-h",children:{_pg.group(2)}.__h}},"h-"+{_pg.group(2)}.__h);const {_pg.group(3)}={_pg.group(2)}.icon;return {_pg.group(4)}.jsxs("button",{{type:"button",onClick:()=>{_pg.group(5)}({_pg.group(2)}.id)') + js[_pg.end():]
print('  ✓ yeni poz ızgarası: ana başlıklar (Pencereler / Kapılar / Sürme Sistemler)')

_t1 = find1(rf'({ID})=\(\{{presetId:({ID}),catalog:{ID},lastSeriesByKind:{ID},onSelectSeries:({ID}),onClose:{ID}\}}\)=>', 'seri seçici')
_t1e = js.index('Vazgeç (Esc)', _t1.start())
_tseg = js[_t1.start():_t1e]
_tj = re.search(rf'({ID})\.jsxs\("button",\{{type:"button",onClick:\(\)=>{re.escape(_t1.group(3))}\(', _tseg).group(1)
_cnt = 0
for _br in ('rehau', 'adopen', 'other'):
    _tseg, _n = re.subn(rf'({ID})\.map\(({ID})=>({ID})\(\2,"{_br}"\)\)',
                        lambda m: f'{m.group(1)}.map({m.group(2)}=>{OZ}&&OZKV.seriesCard?OZKV.seriesCard({_tj},{m.group(3)}({m.group(2)},"{_br}"),{m.group(2)},{_t1.group(2)},{_t1.group(3)}):{m.group(3)}({m.group(2)},"{_br}"))', _tseg)
    _cnt += _n
if _cnt != 3:
    sys.exit(f'DESEN BULUNAMADI: seri seçici kartları ({_cnt})')
js = js[:_t1.start()] + _tseg + js[_t1e:]
print('  ✓ seri seçici: sürme serilerinin altında şema düğmeleri (ADOPEN / REHAU)')

_wt = find1(rf'({ID})\.isAluPanelDoor\|\|({ID})\(({ID})=>\(\{{\.\.\.\3,\[\1\.kind\]:\1\.key\}}\)\),({ID})\(({ID})\)', 'yeni poz oluşturma (şema)')
js = js[:_wt.start()] + f'{OZ}&&OZKV.takeScheme&&OZKV.takeScheme({_wt.group(5)}),' + js[_wt.start():]
print('  ✓ yeni poz: seçilen şema pozda')

# "Ekle": son seçilen profille devam + yanında ⇄ profil değiştir (kullanıcı 07.12) — oluşturma fonksiyonu aynı
_wtd = find1(rf'({ID})=\(({ID}),({ID})\)=>\{{const ({ID})=({ID})\?\.color\|\|({ID})\?\.color\|\|"WHITE"', 'yeni poz fonksiyonu (ad)')
_wtn, _wtp = _wtd.group(1), _wtd.group(2)
_ts = f'{OZ}&&OZKV.takeScheme&&OZKV.takeScheme({_wt.group(5)}),'
if js.count(_ts) != 1:
    sys.exit('DESEN BULUNAMADI: takeScheme eklemesi')
if not 0 < js.index(_ts) - _wtd.start() < 20000:
    sys.exit('DESEN: yeni poz fonksiyonu beklenenden farklı')
js = js.replace(_ts, _ts + f'{OZ}&&OZKV.noteAdd&&OZKV.noteAdd({_wtp},{_wt.group(5)}),', 1)
_nt = find1(rf',({ID})=({ID})=>\{{if\(\2==="alu_panel_door"\)\{{{re.escape(_wtn)}\("alu_panel_door","ALU_PANEL_86"\);return\}}({ID})\(\2\)\}}', 'poz ekle (seçici açma)')
_ntn = _nt.group(1)
def _ekle(m):
    t = m.group(3) or '"Yeni Poz Ekle (REHAU / ADOPEN seçimi)"'
    return (f'{m.group(1)}.jsxs("button",{{onClick:()=>({OZ}&&OZKV.quickAdd&&OZKV.quickAdd({_wtn}))||{_ntn}("single"),'
            f'title:{OZ}&&OZKV.quickAddTitle?OZKV.quickAddTitle():{t},className:"{m.group(4)}",children:[{m.group(5)}," Ekle"]}}),'
            f'{OZ}&&OZKV.addSwitch?OZKV.addSwitch({m.group(1)},()=>{_ntn}("single")):null')
sub(rf'({ID})\.jsxs\("button",\{{onClick:\(\)=>{re.escape(_ntn)}\("single"\),(title:("[^"]*"),)?className:"([^"]*)",children:\[({ID}\.jsx\({ID},\{{size:\d+\}}\))," Ekle"\]\}}\)',
    _ekle, 'Ekle düğmeleri (son profil + ⇄)', expected=2)
print('  ✓ Ekle: son seçilen profille doğrudan poz, yanında ⇄ profil değiştir')
# v13.172 Vinesso Saha (telefon / tablet ekranı, ozk-saha.js): çizim bileşeninin KENDİ işlevleri saha ekranına verilir —
# poz oluştur (aynı şablonlar), poz güncelle, seri değiştir (aynı cam / kasa kuralları), renk (aynı aksesuar rengi kuralı),
# ölçü. Saha ekranı fiyat hesaplamaz, düzenleme yolu masaüstüyle aynıdır (geri al dahil).
_sb = find1(rf'value:({ID})\.series,onChange:({ID})=>({ID})\(\2\.target\.value\),className:"h-9 w-full rounded-lg border border-ink-700 bg-ink-900 px-2 text-xs text-white"', 'saha: seri değiştir')
_sc = find1(rf'onPickBoth:({ID})=>({ID})\(\1,!0\),compact:!0', 'saha: renk değiştir')
_sp = find1(rf'label:"Genişlik \(W\)",valueMm:({ID})\.width,unit:({ID})\.unitSystem,onChangeMm:({ID})=>({ID})\(\{{width:\3\}}\)', 'saha: ölçü')
_sa = find1(rf'=\(\{{positions:({ID}),activeIdx:({ID}),setActiveIdx:({ID}),onUpdatePosition:({ID}),onAddPosition:({ID}),onDeletePosition:({ID}),onMovePosition:({ID}),onCopyPosition:{ID},onCutPosition:{ID},onPastePosition:{ID},onDuplicatePosition:({ID}),', 'saha: çizim bileşeni')
_sr = find1(rf',{re.escape(_sp.group(4))}=({ID})=>\{{if\(({ID})===0\)', 'saha: birim')
_sbind = (f'{OZ}&&OZKV.aeBind&&OZKV.aeBind({{idx:{_sa.group(2)},list:{_sa.group(1)},setIdx:{_sa.group(3)},upd:{_sa.group(4)},add:{_sa.group(5)},'
          f'del:{_sa.group(6)},move:{_sa.group(7)},dup:{_sa.group(8)},create:{_wtn},pick:{_ntn},'
          f'series:__k=>{_sb.group(3)}(__k),color:(__k,__b)=>{_sc.group(2)}(__k,__b),patch:__k=>{_sp.group(4)}(__k),unit:()=>{_sr.group(2)}}});')
sub(rf'({re.escape(_nt.group(0)[1:])};)(if\(!{ID}\|\|!{ID}\)return {ID}\.current=\(\)=>\{{\}})', lambda m: m.group(1) + _sbind + m.group(2), 'saha: çizim işlevleri saha ekranına')
# Sağ panel "Profil Serisi" değişikliği de son seçilen profil olur (kullanıcı 07.12: "bütün profillerde aynı olması lazım")
sub(rf'value:({ID})\.series,onChange:({ID})=>({ID})\(\2\.target\.value\),className:"h-9 w-full rounded-lg border border-ink-700 bg-ink-900 px-2 text-xs text-white"',
    lambda m: (f'value:{m.group(1)}.series,onChange:{m.group(2)}=>{{{m.group(3)}({m.group(2)}.target.value);'
               f'{OZ}&&OZKV.noteSeries&&OZKV.noteSeries({m.group(1)},{m.group(2)}.target.value)}},'
               'className:"h-9 w-full rounded-lg border border-ink-700 bg-ink-900 px-2 text-xs text-white"'),
    'Profil Serisi seçimi → son profil')
# "Kaydet · Sonraki poz" (kullanıcı 13.12): çizim üst satırında "+ Alta"nın sağında; soldaki Ekle ile aynı yol (ozk-sema.js nextPose)
sub(rf'(({ID})\.jsxs\("button",\{{onClick:\(\)=>({ID})\(({ID}),"bottom"\),title:"Seçilen üniteyi alta yatay birleştirme ile ekle \(Tüm sistemler\)",className:"[^"]*",children:\[\2\.jsx\({ID},\{{size:10\}}\)," \+ Alta"\]\}}\))',
    lambda m: m.group(1) + f',{OZ}&&OZKV.nextBtn?OZKV.nextBtn({m.group(2)}):null', 'Kaydet · Sonraki poz düğmesi')
# Çizimdeki toplam genişlik / yükseklik yazısı tıklanınca ölçü kutusu (ozk-sema.js dimEdit). Yalnız çizim ekranında
# (variant canvas), teklif / ünite çizimi (paper) aynen; data-ozk-dim = (birleşik ise c) + w/h + gösterilen toplam mm.
_gr = find1(rf'=\(\{{pos:({ID}),geo:{ID},catalog:{ID},unit:{ID},variant:{ID}="canvas"', 'çizim bileşeni (pos)')
_grp = _gr.group(1)
def _dim(k, tot):
    _rt = f'({LAYV}&&{LAYV}.real{k.upper()}!=null?{LAYV}.real{k.upper()}:{tot})'  # bağsız birimde çizim kutusu ≠ gerçek ölçü
    return (f'...(!__C?{{"data-ozk-dim":({_grp}.coupledUnits?.length?"c":"")+"{k}:"+Math.round({_rt}),"data-ozk-pid":{_grp}.id,'
            f'title:"Ölçüyü değiştirmek için tıkla"}}:{{}}),')
def _dw(m):
    return m.group(0).replace('{x:', '{' + _dim('w', m.group(3)).replace('__C', m.group(6)) + 'x:')
sub(rf'({ID})\.jsx\("rect",\{{x:({ID})\+({ID})/2-({ID})\*3\.3,y:({ID})-\4\*\.75,width:\4\*6\.6,height:\4\*1\.4,rx:6,fill:({ID})\?"#ffffff":"#0a0d12",stroke:({ID}),strokeWidth:({ID})\*\.7\}}\),\1\.jsx\("text",\{{x:\2\+\3/2,',
    lambda m: _dw(m), 'toplam genişlik yazısı (rect + text)')
def _dh(m):
    return m.group(0).replace('{x:', '{' + _dim('h', m.group(6)).replace('__C', m.group(5)) + 'x:')
sub(rf'({ID})\.jsx\("rect",\{{x:({ID})-({ID})\*3\.3,y:({ID})-\3\*\.75,width:\3\*6\.6,height:\3\*1\.4,rx:6,fill:({ID})\?"#ffffff":"#0a0d12",stroke:{ID},strokeWidth:{ID}\*\.7\}}\),\1\.jsx\("text",\{{x:\2,y:\4\+\3\*\.32,textAnchor:"middle",fill:{ID},fontSize:\3,fontWeight:"800",fontFamily:"JetBrains Mono, monospace",children:{ID}\(({ID}),{ID}\)\}}\)',
    lambda m: _dh(m), 'toplam yükseklik yazısı (rect + text)')
print('  ✓ çizim: Kaydet · Sonraki poz + toplam ölçü yazısına tıkla → ölçü kutusu')
# v13.194 bağ profili seriye göre liste fiyatı (ozk-visual.js cpl; eski projelerde fiyat defteri v8 eski fiyatı çakar)
# v13.194 dışa açılır pencere: çift açılım → tek açılım + tek açılım aksesuarı (ozk-visual.js outPatch)
sub(E('onClick:()=>we({openDirection:"outward"}),className:`rounded-lg border py-1 text-[10.5px] font-semibold transition ${Tt.openDirection==="outward"?'),
    lambda m: 'onClick:()=>we(window.OZKV&&OZKV.outPatch?OZKV.outPatch(Tt,Qe):{openDirection:"outward"}),className:`rounded-lg border py-1 text-[10.5px] font-semibold transition ${Tt.openDirection==="outward"?',
    'dışa açılır pencere: tek açılım + aksesuar')
sub(E('const se=e.extras.COUPLER_PROFILE,'), lambda m: 'const se=(window.OZKV&&OZKV.cpl?OZKV.cpl(e,i):null)||e.extras.COUPLER_PROFILE,', 'birleşik: bağ profili seriye göre fiyat')
# v13.196 birleşim türü: 90° köşe dönüş / açılı köşe (coupledUnits[k].joint; ozk-visual.js jnt) — seçimsiz pozda aynı
sub(E('ne=re?"Yatay Birleştirme Profili":"Dikey Birleştirme Profili",G=l.tier==="colored"?se.colored??se.price:se.price,z=`extra|COUPLER_PROFILE|${l.tier}`'),
    lambda m: '__j=(window.OZKV&&OZKV.jnt?OZKV.jnt(e,i,(i.coupledUnits||[])[q.unitIndex-1],o):null),ne=__j?__j.name:(re?"Yatay Birleştirme Profili":"Dikey Birleştirme Profili"),G=__j?(l.tier==="colored"?__j.colored:__j.price):(l.tier==="colored"?se.colored??se.price:se.price),z=__j?`extra|${__j.key}|${l.tier}`:`extra|COUPLER_PROFILE|${l.tier}`',
    'birleşik: köşe dönüş fiyatı')
sub(E('code:"COUPLER_PROFILE",quantity:Z'), lambda m: 'code:__j?__j.key:"COUPLER_PROFILE",quantity:Z', 'birleşik: köşe dönüş kodu')
sub(E('code:`BIRL.${q.couplerBeforeMm}`,name:`${ne} (${q.couplerBeforeMm} mm)`'), lambda m: 'code:__j?__j.code:`BIRL.${q.couplerBeforeMm}`,name:`${ne} (${q.couplerBeforeMm} mm)`', 'birleşik: köşe dönüş kesim kodu')
sub(E('n.jsxs("div",{className:"space-y-1 text-[10.5px]",children:[n.jsxs("div",{className:"flex items-center justify-between",children:[n.jsx("span",{className:"text-ink-300",children:Q?"Yatay Birleştirme Profili:":"Dikey Birleştirme Profili (BT70/80):"})'),
    lambda m: 'n.jsxs("div",{className:"space-y-1 text-[10.5px]",children:[window.OZKV&&OZKV.jointUi?OZKV.jointUi(n,ft,__p=>qt(rt-1,__p)):null,n.jsxs("div",{className:"flex items-center justify-between",children:[n.jsx("span",{className:"text-ink-300",children:Q?"Yatay Birleştirme Profili:":"Dikey Birleştirme Profili (BT70/80):"})',
    'birleşik: birleşim türü seçimi')
# v13.194 (kullanıcı 16.12, kemerli B2 + sürme ekran görüntüsü: "bu yerlere elle tıklayıp giremiyorum"): birleşik pozda sağdaki birim
# yükseklik zinciri (B2 260 · Ana 1070) ve alttaki birim genişlik zinciri tıklanınca o birimin ölçüsü yazılır (ozk-sema.js cuEdit).
# data-ozk-cu = w/h : birim sırası (0 = ana birim) : gösterilen ölçü. "Ana" satırında birden çok yan yana birim varsa tıklanmaz.
_CUA = '...(!C&&__U>=0?{"data-ozk-cu":"__K:"+__U+":"+Math.round(__V),"data-ozk-pid":' + _grp + '.id,title:"__T"}:{}),'  # C = kâğıt (teklif / ünite çizimi)
sub(E('.forEach(be=>D.push({y1:Z+be.offsetY,y2:Z+be.offsetY+be.geo.H_total,h:be.geo.H_total,lbl:`B${be.unitIndex+1}`}))'),
    lambda m: '.forEach(be=>D.push({y1:Z+be.offsetY,y2:Z+be.offsetY+be.geo.H_total,h:be.geo.H_total,lbl:`B${be.unitIndex+1}`,ui:be.unitIndex}))',
    'birleşik: üst / alt birim yükseklik zinciri (birim sırası)', expected=2)
sub(E('D.push({y1:Z+be,y2:Z+Ve,h:Math.round(Ve-be),lbl:"Ana"})'),
    lambda m: 'D.push({y1:Z+be,y2:Z+Ve,h:Math.round(Ve-be),lbl:"Ana",ui:Me.length===1?0:-1})', 'birleşik: ana birim yükseklik (birim sırası)')
sub(E('n.jsx("text",{x:B+14,y:lt,textAnchor:"middle",fill:te,fontSize:ue*.92,fontWeight:"700",fontFamily:"JetBrains Mono, monospace",transform:`rotate(-90 ${B+14} ${lt})`,children:be.h})'),
    lambda m: 'n.jsx("text",{' + _CUA.replace('__K', 'h').replace('__U', 'be.ui').replace('__V', 'be.h').replace('__T', 'Birim yüksekliğini değiştirmek için tıkla') +
    'x:B+14,y:lt,textAnchor:"middle",fill:te,fontSize:ue*.92,fontWeight:"700",fontFamily:"JetBrains Mono, monospace",transform:`rotate(-90 ${B+14} ${lt})`,children:be.h})',
    'birleşik: birim yüksekliğine tıkla → ölçü')
sub(E('n.jsx("text",{x:(me+Ge)/2,y:Ae+ue*1.1,textAnchor:"middle",fill:te,fontSize:ue,fontWeight:"700",fontFamily:"JetBrains Mono, monospace",children:B.geo.W_total})'),
    lambda m: 'n.jsx("text",{' + _CUA.replace('__K', 'w').replace('__U', 'B.unitIndex').replace('__V', 'B.geo.W_total').replace('__T', 'Birim genişliğini değiştirmek için tıkla') +
    'x:(me+Ge)/2,y:Ae+ue*1.1,textAnchor:"middle",fill:te,fontSize:ue,fontWeight:"700",fontFamily:"JetBrains Mono, monospace",children:B.geo.W_total})',
    'birleşik: birim genişliğine tıkla → ölçü')
# Orta kayıt araç çubuğu (kullanıcı 14.12, ABT örneği): "Birimler: … ⧉ Çoğalt" satırında Dikey / Yatay kayıt +, Eşitle (Ctrl+Q),
# Kaydı kaldır (ozk-sema.js mlBar → ozk-visual.js mlAdd / mlEqual / mlDel). Bağlam: seçili bölme, birim (poz ya da birleşik
# birim), programın ağaç güncelleme işlevi (geri al dahil), bildirim; yalnız açılır (casement) serilerde.
_ml = find1(rf'({ID})=({ID})\?\.kind==="leaf"\?\2:null,({ID})=\1\?({ID})\(({ID})\.root,\1\.id\):null,({ID})=({ID})\.series\[\5\.series\]\?\?Object\.values\(\7\.series\)\[0\],({ID})=\6\.kind==="casement"', 'orta kayıt: seçili bölme / birim / seri')
_mlu = find1(rf',({ID})=({ID})=>\{{if\(({ID})===0\)({ID})\(({ID}),({ID})=>\(\{{\.\.\.\6,root:\2\(\6\.root\)\}}\)\);', 'orta kayıt: ağaç güncelle')
_mlt = find1(rf'(?<![\w$.])({ID})\("Orta kayıt ölçüsünü yazın \(en az 150 mm\)","info"\)', 'orta kayıt: bildirim')
sub(rf'(({ID})\.jsxs\("button",\{{onClick:{ID},title:"Seçili Birimi Yanına Çoğalt",className:"[^"]*",children:\[\2\.jsx\({ID},\{{size:10\}}\)," Çoğalt"\]\}}\))',
    lambda m: m.group(1) + (f',{OZ}&&OZKV.mlBar?OZKV.mlBar({m.group(2)},{{pos:{_ml.group(5)},sel:{_ml.group(1)},upd:{_mlu.group(1)},'
                            f'toast:{_mlt.group(1)},casement:{_ml.group(8)}}}):null'), 'orta kayıt araç çubuğu (Çoğalt yanında)')
# Bölme ölçü zinciri tıklanır (yalnız çizim ekranı; teklif / ünite çizimi (paper) aynen): alt zincirde (dikey kayıtlar) her
# parçaya data-ozk-seg = "v:başlangıç:bitiş" (kasa dış kenarından mm); yatay kayıtlar için çizimin soluna aynı biçimde zincir.
_gp = find1(rf'=\(\{{pos:({ID}),geo:({ID}),catalog:{ID},unit:{ID},variant:({ID})="canvas",convention:{ID}="din",outsideView:({ID})=!1,flipV:({ID})=!1,.{{0,400}}?const ({ID})=je\.useId\(\)\.replace\(/:/g,""\),({ID})=\3==="paper"', 'çizim bileşeni (paper bayrağı)')
_gpC = _gp.group(7)
sub(rf'(({ID})\.slice\(0,-1\)\.map\(\(({ID}),({ID})\)=>\{{const ({ID})=\2\[\4\+1\],({ID})=Math\.round\(\5-\3\),.{{0,900}}?)(n\.jsx\("text",\{{)(x:\({ID}\+{ID}\)/2,y:{ID}\+{ID}\*1\.1,textAnchor:"middle",fill:{ID},fontSize:{ID},fontWeight:"700",fontFamily:"JetBrains Mono, monospace",children:\6\}}\)\]\}},`hseg-\$\{{\4\}}`\))',
    lambda m: m.group(1) + m.group(7) + (f'...(!{_gpC}&&{OZ}&&OZKV.segAttr?OZKV.segAttr("v",{m.group(3)},{m.group(5)},{_grp},{m.group(2)}.length):{{}}),') + m.group(8),
    'bölme ölçü zinciri tıklanır (dikey kayıtlar)')
_gz = find1(rf'({ID})=({ID})\+({ID})\.extLeft,({ID})=\3\.shutterBoxOverlapFrame\?0:\3\.shutterH,({ID})=({ID})\+\4\+\3\.extTop;', 'çizim: kasa sol / üst')
_gq = find1(rf',({ID})=Math\.max\(150,Math\.round\(({ID})\*\.1\)\)\+({ID})\+({ID})\+({ID}),({ID})=Math\.max\(({ID})\?310:185', 'çizim: sol pay')
_gt = find1(rf',({ID})=({ID})\?"#0f172a":"#e2e8f0",({ID})=Math\.max\(2,Math\.round\(Math\.max\(({ID}),({ID})\)/550\)\),({ID})=Math\.max\(28,Math\.round\(Math\.max\(\4,\5\)/36\)\),({ID})=Math\.max\(21,Math\.round\(\6\*\.74\)\)', 'çizim: kalem / yazı')
_gte = find1(rf',({ID})=({ID})\?"#0055a5":"#60a5fa",', 'çizim: ölçü rengi')
_gw = find1(rf'({ID})=\(({ID})\.coupledUnits\?\.length\?\?0\)>0,({ID})=\1\?ls\(', 'çizim: birleşik mi')
_gU = find1(rf'({ID})=({ID})\[0\]\.geo,({ID})=Math\.max\(0,\.\.\.\2\.map', 'çizim: birim geometrisi')
sub(rf'(,\(\(\)=>\{{const ({ID})=({ID})\+({ID})\+\(({ID})\?128:65\);return)',
    lambda m: (f',!{_gpC}&&!{_gw.group(1)}&&{OZ}&&OZKV.hChain?OZKV.hChain(n,{{geo:{_gU.group(1)},pos:{_grp},x:{_gq.group(1)}-{_gq.group(3)}-{_gq.group(4)}-{_gq.group(5)},'
               f'fx:{_gz.group(1)},y:{_gz.group(5)},col:{_gte.group(1)},sw:{_gt.group(3)},fs:{_gt.group(7)},mk:`url(#arrSub-${{{_gp.group(6)}}})`,'
               f'flip:{_gp.group(5)}?{m.group(3)}*2+{m.group(4)}:0}}):null') + m.group(1),
    'yatay kayıt ölçü zinciri (çizimin solunda, tıklanır)')
print('  ✓ orta kayıt araç çubuğu + bölme ölçüsüne tıkla')
# Üst / alt birim satırdan darsa "Ortala" sorusu (kullanıcı 14.12: "üsttekini ortalasın … bana sorsun ben tıkladığımda ortalasın"):
# "Birimler:" satırında chip; tıklanınca birimin alignX'i "center" (sağ paneldeki Soldan / Ortala / Sağdan ile aynı alan).
_qt = find1(rf',({ID})=\(({ID}),({ID})\)=>\{{({ID})\(({ID}),({ID})=>\{{const ({ID})=\[\.\.\.\6\.coupledUnits\?\?\[\]\];return \7\[\2\]\?\(\7\[\2\]=\{{\.\.\.\7\[\2\],\.\.\.\3\}}', 'birleşik birim güncelle (qt)')
_b1 = find1(rf'children:\["B1: ",({ID})\.series\[({ID})\.series\]\?\.brand', 'Birimler: B1 (poz / katalog)')
sub(rf'(({ID})\.jsxs\("button",\{{onClick:{ID},title:"Seçili Birimi Yanına Çoğalt",className:"[^"]*",children:\[\2\.jsx\({ID},\{{size:10\}}\)," Çoğalt"\]\}}\))',
    lambda m: m.group(1) + (f',{OZ}&&OZKV.alignAsk?OZKV.alignAsk({m.group(2)},{{pos:{_b1.group(2)},lay:()=>ls({_b1.group(2)},{_b1.group(1)}),'
                            f'cu:{_qt.group(1)},toast:{_mlt.group(1)}}}):null'), 'üst / alt birim: Ortala sorusu')
print('  ✓ üst / alt birim Ortala sorusu')
def _subL0(old, new, name):
    sub(re.escape(old), lambda m: new, name)
# ---- v13.179 bağsız (ayrı) birim (kullanıcı 14.12: "bağ profilini istediğim zaman kaldırabileyim … üstünde bağlantısız … poz 1+1B diye
# fiyatlasın … ne kadar topal poz varsa o kadar artsın"): birleşik birimde detached:1 → bağ profili yok (fiyat + kesim), ölçüler gerçek
# (aradaki bağ payı 0), çizimde yalnız görsel boşluk (OZKV.detLay; toplam ölçü yazısı gerçek değer), poz kodu "POZ 1+nB" (OZKV.detSfx).
_subL0('couplerBeforeMm:Math.max(0,Math.round(w.couplerWidthMm??10))', 'couplerBeforeMm:w.detached?0:Math.max(0,Math.round(w.couplerWidthMm??10))', 'bağsız birim: bağ profili yok')
_subL0('function Hn(i,e){const t=i.pozCode?.trim();return t||`POZ ${e+1}`}',
     'function Hn(i,e){const t=i.pozCode?.trim();return(t||`POZ ${e+1}`)+(window.OZKV&&OZKV.detSfx?OZKV.detSfx(i):"")}', 'bağsız birim: poz kodu +nB')
_E6 = LAYV
sub(rf'({_E6})=({HASCU})\?ls\(({POS}),({CAT})\):null', lambda q: f'{q.group(1)}={q.group(2)}?({OZ}&&OZKV.detLay?OZKV.detLay(ls({q.group(3)},{q.group(4)}),{q.group(3)}):ls({q.group(3)},{q.group(4)})):null', 'bağsız birim: çizimde boşluk')
sub(rf'children:({ID})\(({ID}),({ID})\)\}}\)\]\}}\)\}}\)\(\),({ID})&&n\.jsx\("g",\{{children:\(\(\)=>\{{const ({ID})=({ID})\+\2\+({ID})\+52',
    lambda q: q.group(0).replace(f'children:{q.group(1)}({q.group(2)},', f'children:{q.group(1)}({_E6}&&{_E6}.realW!=null?{_E6}.realW:{q.group(2)},', 1), 'bağsız birim: toplam genişlik yazısı gerçek')
sub(rf'children:({ID})\(({ID}),({ID})\)\}}\)\]\}}\)\]\}}\)\}}\)\(\)\]\}}\)\}};',
    lambda q: q.group(0).replace(f'children:{q.group(1)}({q.group(2)},', f'children:{q.group(1)}({_E6}&&{_E6}.realH!=null?{_E6}.realH:{q.group(2)},', 1), 'bağsız birim: toplam yükseklik yazısı gerçek')
sub(rf'({ID})\.coupledUnits\?\.length\?\?0\)>0&&n\.jsxs\("span",\{{className:"ml-1 text-amber-300",children:\["· ",\1\.coupledUnits\.length\+1,"B"\]\}}\)',
    lambda q: (f'{q.group(1)}.coupledUnits||[]).filter(z=>!z.detached).length>0&&n.jsxs("span",{{className:"ml-1 text-amber-300",'
               f'children:["· ",{q.group(1)}.coupledUnits.filter(z=>!z.detached).length+1,"B"]}})'), 'bağsız birim: poz listesi rozeti')
sub(rf'n\.jsx\("button",\{{onClick:\(\)=>({ID})\(({ID})-1,\{{couplerWidthMm:0\}}\),title:"Bağ profilsiz bitişik \(0 mm\)",className:`rounded px-1\.5 py-0\.5 font-mono text-\[9\.5px\] font-bold \$\{{\(({ID})\.couplerWidthMm',
    lambda q: (f'n.jsx("button",{{type:"button","data-ozk-detach":"1",onClick:()=>{q.group(1)}({q.group(2)}-1,{{detached:{q.group(3)}.detached?0:1}}),'
               f'title:"Bağ profilini kaldır: birim ayrı poz olur (POZ 1+1B), bağ profili fiyata ve kesime girmez, çizimde ayrı görünür. Tekrar tıkla: bağla",'
               f'className:"rounded px-1.5 py-0.5 text-[9.5px] font-bold "+({q.group(3)}.detached?"bg-rose-500 text-white":"bg-ink-900 text-rose-300 hover:bg-ink-800"),'
               f'children:{q.group(3)}.detached?"🔗 Bağla":"✂ Bağsız (ayrı poz)"}}),') + q.group(0),
    'bağsız birim: sağ panel düğmesi')
print('  ✓ bağsız (ayrı) birim')
# 3D'de de bağsız birim ayrı (kullanıcı 14.12): 3D bileşeni de aynı görsel boşluklu yerleşimi kullanır (müşteri 3D'si bu sahneden alınır);
# alttaki "Birleşik Poz (W × H mm)" yazısı gerçek ölçü.
_subL0('E=je.useMemo(()=>ls(i,e),[i,e])', 'E=je.useMemo(()=>{const __l=ls(i,e);return window.OZKV&&OZKV.detLay?OZKV.detLay(__l,i):__l},[i,e])', 'bağsız birim: 3D yerleşim')
# v13.203 köşe dönüş 3D: yan birim köşe profili ekseninde döner (OZKV.jnt3D)
_subL0('gt.castShadow=!0,j.add(gt)', 'gt.castShadow=!0,gt.__ozc=q,j.add(gt)', 'köşe dönüş 3D: bağ işareti')
_subL0('j.add(fe)}),f.current&&(f.current.target.set(0,J/2,0)', 'fe.__ozq=q,j.add(fe)}),window.OZKV&&OZKV.jnt3D&&OZKV.jnt3D(j,E,i,se,U),f.current&&(f.current.target.set(0,J/2,0)', 'köşe dönüş 3D: birimi döndür')
# v13.204 köşe dönüş 2D: bağ kutusunda katlama çizgisi + açı rozeti (OZKV.jnt2D; çizim, teklif, ünite çizimi aynı bileşen)
_subL0('L.map(Ae=>Kt(Ae))]}),w?n.jsx("g",{children:(()=>{',
       'L.map(Ae=>Kt(Ae)),w&&window.OZKV&&OZKV.jnt2D?L.map(Ae=>OZKV.jnt2D(n,i,Ae,q+Ae.couplerOffsetX,Z+Ae.couplerOffsetY,Ae.couplerWidthRectMm,Ae.couplerHeightRectMm,X,C,ct)):null]}),w?n.jsx("g",{children:(()=>{',
       'köşe dönüş 2D: açı rozeti')
_subL0('Birimli Birleşik Poz (${E.totalW} × ${E.totalH} mm)`', 'Birimli Birleşik Poz (${E.realW??E.totalW} × ${E.realH??E.totalH} mm)`', 'bağsız birim: 3D ölçü yazısı gerçek')
# v13.181 üst / alt / yan birim 100 mm'ye kadar (kullanıcı 14.12: "neden istediğim yükseklik olan 130'u giremiyorum" — kemer B2 430×130):
# ölçü kutusu ve geometri her birimi en az 200 mm sayıyordu. Birleşik birim (E1 çıktısı __cu) için alt sınır 100; ana poz aynen 200.
_subL0('return{...i,id:e.id,title:e.label,width:e.width,height:e.height,', 'return{...i,__cu:1,id:e.id,title:e.label,width:e.width,height:e.height,', 'birleşik birim işareti')
_subL0('n.jsx(e1,{label:"Genişlik (W)",valueMm:ke.width,', 'n.jsx(e1,{label:"Genişlik (W)",minMm:ft?100:200,valueMm:ke.width,', 'birleşik birim: genişlik kutusu 100')
_subL0('n.jsx(e1,{label:"Yükseklik (H)",valueMm:ke.height,', 'n.jsx(e1,{label:"Yükseklik (H)",minMm:ft?100:200,valueMm:ke.height,', 'birleşik birim: yükseklik kutusu 100')
print('  ✓ birleşik birim 100 mm')

# Alüminyum eşik her teklif modunda (Sade/Tam/Detaylı) poz özelliklerinde yazsın (kullanıcı 07.12: "alüminyum eşik varsa mutlaka yazmalı")
# Koşul fiyattakiyle aynı geometri bayrağı (A.threshold) → yalnız eşik fiyatlanan pozlarda yazar; fiyat değişmez.
sub(rf'(({ID})\.thresholdExtH>0&&({ID})\.push\(`Eşik Altı Özel Yükseltme \(-\$\{{\2\.thresholdExtH\}}mm\)`\))',
    lambda m: f'{m.group(2)}.threshold&&{m.group(3)}.push("20 mm Alüminyum Düşük Eşik"),{m.group(1)}',
    'Teklif özelliği: alüminyum eşik')
# ADOPEN Perge basit sürme: otomatik 4+12+4 Isıcam Sinerji (kullanıcı 07.12: "ADOPEN basit sürmede otomatik olarak onu atsın").
# Yalnız yeni poz / seri değişiminde varsayılan cam; mevcut pozların camı ve fiyat hesabı değişmez, kullanıcı sonra istediği camı seçer.
sub(rf'(function ({ID})\(({ID}),({ID})\)\{{const ({ID})=\4\?\?({ID});if\(!\3\|\|\3\.isAluPanelDoor\)return"DC4164SN";)',
    lambda m: m.group(1) + f'if({m.group(3)}.key==="PERGE_SURME"&&{m.group(5)}.glasses.DC4124SN)return"DC4124SN";',
    'Perge varsayılan cam (seri temel camı)')
sub(rf'(const ({ID})=\(({ID}),({ID})\)=>\{{if\(!\4\|\|\4\.isAluPanelDoor\)return \3;)(const {ID}=({ID})\.glasses\[\3\])',
    lambda m: m.group(1) + f'if({m.group(4)}.key==="PERGE_SURME"&&{m.group(6)}.glasses.DC4124SN)return"DC4124SN";' + m.group(5),
    'Perge varsayılan cam (yeni poz)')
def _perge_bt(m):
    P, X, HT, KE, EN, YE = m.group(3), m.group(5), m.group(6), m.group(7), m.group(8), m.group(9)
    return (m.group(1) + f'{P}==="PERGE_SURME"&&{KE}.series!=={P}&&!{YE}&&{X}.glasses.DC4124SN&&'
            f'({HT}="DC4124SN",{EN}="ADOPEN basit sürme → 4+12+4 Isıcam Sinerji temel seçildi (İsterseniz değiştirebilirsiniz)");')
sub(rf'((?<![\w$])({ID})=({ID})=>\{{const ({ID})=({ID})\.series\[\3\],.{{0,1500}}?let ({ID})=({ID})\.glass,({ID})="";if\({ID}&&!({ID})\)\{{.{{0,900}}?İkili Cam\$\{{{ID}\}} temel seçildi \(İsterseniz değiştirebilirsiniz\)`\}}\}})',
    _perge_bt, 'Perge varsayılan cam (seri değişimi)')
sub(r'(([\w$]+)\.isAluPanelDoor\?"82 mm 4-Cam Alu Panel \(RC2\)":\(window\.OZKV\?OZKV\.gName\([^)]*\):[\w$]+\.name\)\]\}\),)',
    lambda m: m.group(1) + f'{OZ}&&OZKV.qThrLine?OZKV.qThrLine({QJ},E,{QCOM}):null,',
    'kompakt kart: alüminyum eşik satırı')

# 3D ayarlı kapı menteşesi Sade/Tam poz özelliklerinde (kullanıcı 08.12); kapı kanadı yoksa / alu panel kapıda yazmaz, fiyat değişmez
sub(rf'if\(({ID})\.fensterbank\.enabled&&({ID})\.push\(`Fensterbank Denizlik Profili \(\$\{{\1\.fensterbank\.profileWidthMm\}}mm / -\$\{{({ID})\.fensterbankH\}}mm\)`\)',
    lambda m: f'{OZ}&&OZKV.hingeFeat&&(_h=>_h&&{m.group(2)}.push(_h))(OZKV.hingeFeat({m.group(3)},{m.group(1)}));' + m.group(0),
    'Teklif özelliği: 3D ayarlı kapı menteşesi')
sub(rf'if\(({ID})\.fensterbank\.enabled&&({ID})\.push\(`Fensterbank Denizlik Profili \(\$\{{\1\.fensterbank\.profileWidthMm\}}mm / -\$\{{({ID})\.fensterbankH\}}mm\)`\)',
    lambda m: f'{OZ}&&OZKV.jntFeat&&(_h=>_h&&{m.group(2)}.push(_h))(OZKV.jntFeat({m.group(1)}));' + m.group(0),
    'Teklif özelliği: köşe dönüş profili')

# ---- Parçalı panjur (kullanıcı 07.12): shutter.split → her tam boy dikey bölmeye ayrı kutu. Fiyat m² aynı; split yoksa hiçbir şey değişmez ----
sub(rf'(guideColor:({ID})\.guideColor\|\|{ID})(\}},frameExt:\{{enabled:!!{ID}\.frameExt\?\.enabled)',
    lambda m: m.group(1) + f',...({m.group(2)}.split?{{split:!0}}:{{}})' + m.group(3),
    'panjur: split alanı korunur')
sub(rf'(({ID})=\{{)(W_total:({ID}),H_total:{ID},W:{ID},H:{ID},shutterH:)',
    lambda m: m.group(1) + '...(i.shutter?.enabled&&i.shutter.split?{shutterSplit:!0}:{}),' + m.group(3),
    'panjur: geometri bayrağı (shutterSplit)')

# ---- Kasa yükseltme: Ölçüden düş / Ölçüye ekle (kullanıcı 14.12: "panjurdaki gibi ölçüden düş ve ölçüye ekle") ----
# frameExt.mode === 'add' → yazılan ölçü doğramanın kendisi, yükseltme dışına eklenir (toplam büyür). mode yoksa eskisi gibi düşer — kayıt/fiyat birebir aynı.
sub(rf'(frameExt:\{{enabled:!!({ID})\.frameExt\?\.enabled,size:Number\(\2\.frameExt\?\.size\)\|\|35,top:!!\2\.frameExt\?\.top,bottom:[^,{{}}]*,left:!!\2\.frameExt\?\.left,right:!!\2\.frameExt\?\.right)\}}',
    lambda m: m.group(1) + f',...({m.group(2)}.frameExt?.mode==="add"?{{mode:"add"}}:{{}})}}', 'kasa yükseltme: mode alanı korunur')
_fx = find1(rf'const ({ID})=({ID})\.frameExt,({ID})=\1\?\.enabled\?Math\.max\(10,Math\.round\(\1\.size\|\|35\)\):0,({ID})=\1\?\.enabled&&\1\.top\?\3:0,({ID})=\1\?\.enabled&&\1\.bottom\?\3:0,({ID})=\1\?\.enabled&&\1\.left\?\3:0,({ID})=\1\?\.enabled&&\1\.right\?\3:0,', 'kasa yükseltme: geometri')
_k, _i, _g, _R, _C, _w, _E = _fx.groups()
_fxa = _fx.end()
# yükseklik değişkenleri (l = toplam, p = panjur hariç) bu bloktan önce tanımlı
_mH = [m for m in re.finditer(rf'let ({ID})=Math\.max\(200,Math\.round\({E(_i)}\.height\|\|1400\)\)', js[:_fxa])][-1]
_mP = [m for m in re.finditer(rf'let ({ID})=!1,({ID})=0,({ID})=({ID});', js[:_fxa])][-1]
_Lv, _Pv = _mH.group(1), _mP.group(3)
_mW = [m for m in re.finditer(rf'({ID})=Math\.max\(200,Math\.round\({E(_i)}\.width\|\|1e3\)\)', js[:_fxa])][-1]
_Ov = _mW.group(1)
js = js[:_fxa] + f'__ozFx={_k}?.enabled&&{_k}.mode==="add"&&({_Lv}+={_R}+{_C},{_Pv}+={_R}+{_C},!0),' + js[_fxa:]
print('  ✓ kasa yükseltme: ölçüye ekle → toplam büyür')
sub(rf'({ID})=Math\.max\(200,{E(_Ov)}-{E(_w)}-{E(_E)}\),', lambda m: f'{m.group(1)}=Math.max(200,__ozFx?{_Ov}:{_Ov}-{_w}-{_E}),', 'kasa yükseltme: genişlik (ekle modunda düşülmez)')
sub(rf'\({E(_Ov)}-{E(_w)}-{E(_E)}<250\|\|', f'((__ozFx?{_Ov}:{_Ov}-{_w}-{_E})<250||', 'kasa yükseltme: uyarı')
sub(rf'W_total:{E(_Ov)},H_total:{E(_Lv)},', f'W_total:__ozFx?{_Ov}+{_w}+{_E}:{_Ov},H_total:{_Lv},', 'kasa yükseltme: toplam genişlik')
# panel: Ölçüden düş / Ölçüye ekle düğmeleri + başlık yazısı
_fxu = find1(rf'({ID})\.jsx\("span",\{{className:"font-mono text-\[10px\] text-amber-300",children:"Totalden Düşer"\}}\)\]\}}\),({ID})\.frameExt\.enabled&&\1\.jsxs\("div",\{{className:"space-y-2 border-t border-amber-500/20 pt-2",children:\[', 'kasa yükseltme paneli')
_nj, _ke = _fxu.group(1), _fxu.group(2)
_It = find1(rf'onChange:({ID})=>({ID})\(\{{frameExt:\{{\.\.\.{E(_ke)}\.frameExt,enabled:\1\.target\.checked\}}\}}\)', 'kasa yükseltme güncelleyici').group(2)
_btn = lambda md, act, lbl: (f'{_nj}.jsx("button",{{onClick:()=>{_It}({{frameExt:{{...{_ke}.frameExt,mode:{md}}}}}),className:`rounded-lg border py-1 ${{{act}?"border-amber-400 bg-amber-500/20 text-amber-100":"border-ink-800 bg-ink-950 text-ink-400"}}`,children:{lbl}}})')
js = js.replace(_fxu.group(0),
    f'{_nj}.jsx("span",{{className:"font-mono text-[10px] text-amber-300",children:{_ke}.frameExt.mode==="add"?"Ölçüye Eklenir":"Totalden Düşer"}})]}}),{_ke}.frameExt.enabled&&{_nj}.jsxs("div",{{className:"space-y-2 border-t border-amber-500/20 pt-2",children:['
    f'{_nj}.jsxs("div",{{className:"grid grid-cols-2 gap-1 text-[11px]",children:[{_btn("void 0", _ke + '.frameExt.mode!=="add"', "`Ölçüden Düş (-${" + _ke + ".frameExt.size})`")},{_btn('"add"', _ke + '.frameExt.mode==="add"', "`Ölçüye Ekle (+${" + _ke + ".frameExt.size})`")}]}}),', 1)
print('  ✓ kasa yükseltme: Ölçüden Düş / Ölçüye Ekle düğmeleri')
sub(rf'children:\["Yükseltme: -",({ID})\.frameExt\.size,"mm"\]', lambda m: f'children:["Yükseltme: ",{m.group(1)}.frameExt.mode==="add"?"+":"-",{m.group(1)}.frameExt.size,"mm"]', 'kasa yükseltme: özet işareti')
sub(rf'(if\(({ID})\.shutter\?\.enabled\)\{{const ({ID})=({ID})\[\2\.shutter\.type\]\?\?\4\.monoblock,{ID}=({ID})\[\3\.extraKey\].{{0,700}}?label:`\$\{{\3\.label\}}\$\{{{ID}\}})( \(\$\{{({ID})\.shutterH\}}×)',
    lambda m: m.group(1) + '${window.OZKV&&OZKV.shLabel?OZKV.shLabel(' + m.group(2) + ',' + m.group(7) + '):""}' + m.group(6),
    'panjur fiyat satırı: parçalı etiketi (miktar aynı)')
sub(rf'(if\(({ID})\.shutter\?\.enabled\)\{{const {ID}=({ID})\.shutterGuideDepth===75\?"PNJ\.DKM\.5375".{{0,500}}?category:"shutter_rail".{{0,200}}?)qty:2,',
    lambda m: m.group(1) + f'qty:2*(window.OZKV&&OZKV.shN?OZKV.shN({m.group(2)},{m.group(3)}):1),',
    'panjur dikmesi: her parçaya 2')
sub(rf'(if\(({ID})\.shutter\.enabled\)\{{const ({ID})={ID}\[\2\.shutter\.type\].{{0,900}}?{ID}\.push\(`\$\{{\3\.label\}}\$\{{(?:\$|{ID})\}})( \(\$\{{({ID})\.shutterH\}}×)',
    lambda m: m.group(1) + '${window.OZKV&&OZKV.shLabel?OZKV.shLabel(' + m.group(2) + ',' + m.group(5) + '):""}' + m.group(4),
    'teklif özelliği: parçalı panjur')
sub(rf'((({ID})\.shutter\?\.enabled&&{ID}\.push\(`Panjur: \$\{{{ID}\[\3\.shutter\.type\]\?\.label\?\?\3\.shutter\.type\}} \(\$\{{({ID})\.shutterH\}}mm\)))`',
    lambda m: m.group(1) + '${window.OZKV&&OZKV.shLabel?OZKV.shLabel(' + m.group(3) + ',' + m.group(4) + '):""}`',
    'üretim yazısı: parçalı panjur')
sub(rf'(if\(({ID})\.shutter\?\.enabled\)\{{const {ID}=({ID})\[\2\.shutter\.type\]\?\?\3\.monoblock,{ID}=({ID})\[\2\.shutter\.slatType\?\?"39N"\],{ID}=({ID})\.W_total.{{0,1300}}?)({ID})\.push\((\{{pozLabel:{ID},unitLabel:.{{0,1000}}?mountNote:{ID}\}})\)',
    lambda m: m.group(1) + f'(window.OZKV&&OZKV.shPush?OZKV.shPush({m.group(6)},{m.group(2)},{m.group(5)},{m.group(7)}):{m.group(6)}.push({m.group(7)}))',
    'panjur satırları: parça başına')
sub(rf'(onChange:({ID})=>({ID})\(\{{shutter:\{{\.\.\.({ID})\.shutter,enabled:\2\.target\.checked\}}\}}\).{{0,600}}?"Dikme 53×",({ID})\.shutterGuideDepth,"mm"\]\}}\)\]\}}\),\4\.shutter\.enabled&&({ID})\.jsxs\("div",\{{className:"[^"]*",children:\[)',
    lambda m: m.group(1) + f'window.OZKV&&OZKV.shSplitUi?OZKV.shSplitUi({m.group(6)},{m.group(4)},{m.group(5)},{m.group(3)}):null,',
    'panjur paneli: parçalı seçeneği')
sub(rf'((({ID})\.shutterH>0&&\3\.shutterType&&!\3\.shutterBoxOverlapFrame&&({ID})\.jsxs\("g",\{{children:\[\3\.shutterExternalMount==="on_wall"&&\4\.jsx\("rect",\{{x:({ID})-({ID})-18,y:({ID})-14,.{{0,200}}?fill:({ID})\?"#f1f5f9":"#1e293b".{{0,200}}?strokeWidth:({ID})\*\.8\}}\).{{0,300}}?:({ID})\.fill,fillOpacity:.{{0,2000}}?\$\{{\3\.shutterDepth\}}mm\)`\}}\)))(\]\}}\),\3\.extTop>0&&)',
    lambda m: m.group(1) + f',window.OZKV&&OZKV.shSvgBox?OZKV.shSvgBox({m.group(4)},{m.group(3)},{m.group(5)},{m.group(7)},{m.group(9)},{m.group(8)},{m.group(10)}):null' + m.group(11),
    '2D: ayrı panjur kutusunda parça araları')
sub(rf'(\.jsx\("text",\{{x:({ID})\+)({ID})\.W_total/2(,y:({ID})\+\3\.shutterH/2\+{ID}\*\.35,.{{0,500}}?transform:{ID}\(\2\+)\3\.W_total/2(,\5\+\3\.shutterH/2\),children:\3\.shutterExternalMount==="on_wall"\?`DIŞTAN TAKMA · DUVARA)',
    lambda m: m.group(1) + f'(window.OZKV&&OZKV.shMid?OZKV.shMid({m.group(3)},0):{m.group(3)}.W_total/2)' + m.group(4) + f'(window.OZKV&&OZKV.shMid?OZKV.shMid({m.group(3)},0):{m.group(3)}.W_total/2)' + m.group(6),
    '2D: ayrı kutu yazısı en geniş parçada')
sub(rf'(\.jsxs\("text",\{{x:)({ID})\.W/2(,y:\2\.shutterH/2\+{ID}\*\.35,.{{0,400}}?transform:{ID}\()\2\.W/2(,\2\.shutterH/2\),children:\["DIŞTAN TAKMA · DOĞRAMA ÜSTÜ \(")',
    lambda m: m.group(1) + f'(window.OZKV&&OZKV.shMid?OZKV.shMid({m.group(2)},1):{m.group(2)}.W/2)' + m.group(3) + f'(window.OZKV&&OZKV.shMid?OZKV.shMid({m.group(2)},1):{m.group(2)}.W/2)' + m.group(4),
    '2D: doğrama üstü kutu yazısı en geniş parçada')
sub(rf'(({ID})\.shutter\?\.enabled&&\(\(\)=>\{{const ({ID})=!!({ID})\.shutterBoxOverlapFrame,{ID}={ID}\.shutterExternalMount==="on_wall",({ID})=\3\?\4\.shutterH:0,({ID})=Math\.max\(10,\4\.H-\5\).{{0,200}}?return ({ID})\.jsxs\("g",\{{className:"pointer-events-none",children:\[.{{0,2600}}?fill:({ID})\.fill,fillOpacity:({ID})\?\.92:\.24,stroke:{ID}\.stroke,strokeWidth:({ID})\*\.85.{{0,400}}?fill:`url\(#slats-\$\{{{ID}\}}\)`,stroke:{ID}\.stroke,strokeWidth:{ID}\*1\.1\}}\))(\])',
    lambda m: m.group(1) + f',window.OZKV&&OZKV.shSvgIn?OZKV.shSvgIn({m.group(7)},{m.group(4)},{{ft:{m.group(5)},ke:{m.group(6)},at:{m.group(3)},X:{m.group(10)},c:{m.group(9)},C:typeof C!=="undefined"?C:!1,Pe:{m.group(8)},Ve:typeof Ve!=="undefined"?Ve:null}}):null' + m.group(11),
    '2D: kasa içinde ortadaki panjur dikmeleri')
sub(rf'(({ID})\.position\.set\(({ID}),({ID})/2,({ID})\),({ID})\.add\(\2\))(,({ID})>\.01\)\{{const {ID}=\4\*\8)',
    lambda m: m.group(1) + f',window.OZKV&&OZKV.sh3d&&OZKV.sh3d(Z,{m.group(6)},U,{{Wt,on,Pn,qe,At,Ge,wt,be,Ie,ft:{m.group(4)},st,ke:{m.group(5)}}})' + m.group(7),
    '3D: parçalı panjur')

# Donanım seti adedi: leaf.hwQty (yalnız yeni sürme şemalarında = hareketli kanat sayısı; yoksa 1 → orijinal fiyat aynen)
sub(rf'({ID})\.hardwareKey&&({ID})\.set\(\1\.hardwareKey,\(\2\.get\(\1\.hardwareKey\)\?\?0\)\+1\)',
    lambda m: f'{m.group(1)}.hardwareKey&&{m.group(2)}.set({m.group(1)}.hardwareKey,({m.group(2)}.get({m.group(1)}.hardwareKey)??0)+({m.group(1)}.hwQty||1))',
    'donanım fiyatı: kanat başına set (hwQty)')
_pk = find1(rf'for\(const ({ID}) of ({ID})\.leaves\)\{{if\(!\1\.hardwareKey\)continue;', 'depo listesi donanım döngüsü')
_pke = js.index('}', js.index('pozMap.set(', _pk.end()))
_pseg = js[_pk.end():_pke]
_pq = re.search(rf'({ID})\.qty\+=({ID}),', _pseg)
if not _pq:
    sys.exit('DESEN BULUNAMADI: depo listesi donanım adedi')
_E, _y = _pk.group(1), _pq.group(2)
_pseg2, _n5 = re.subn(rf'(?<![\w$]){re.escape(_y)}(?![\w$])(?=[,):])', f'{_y}*({_E}.hwQty||1)', _pseg[_pq.start():])
js = js[:_pk.end()] + _pseg[:_pq.start()] + _pseg2 + js[_pke:]
print(f'  ✓ depo listesi: kanat başına set ({_n5} yer)')

# v13.139 Ek barel (kullanıcı 10.12): kanat düğümünde barrel → geometri kanadına ozBarrel (OZKV.brAttach) → fiyat hw|BAREL_EK
# (katalog 35 €, EUR taban → diğer para birimleri otomatik), depo listesi; aksesuarı zaten barelliyse sayılmaz (OZKV.brN).
sub(E('return window.OZKV&&OZKV.fsAttach?OZKV.fsAttach(i,__g):__g}function lo0('),
    'return window.OZKV&&OZKV.fsAttach?(OZKV.brAttach?OZKV.brAttach(i,OZKV.fsAttach(i,__g)):OZKV.fsAttach(i,__g)):__g}function lo0(', 'barel: geometriye işaret')
sub(E('for(const Te of l.leaves)Te.hardwareKey&&tt.set(Te.hardwareKey,(tt.get(Te.hardwareKey)??0)+(Te.hwQty||1));'),
    'for(const Te of l.leaves)Te.hardwareKey&&tt.set(Te.hardwareKey,(tt.get(Te.hardwareKey)??0)+(Te.hwQty||1));for(const Te of l.leaves){const __b=window.OZKV&&OZKV.brN?OZKV.brN(Te,e):0;__b&&e.hardware.BAREL_EK&&tt.set("BAREL_EK",(tt.get("BAREL_EK")??0)+__b)}', 'barel: fiyat (hw|BAREL_EK)')
sub(E('O.pozMap.set(v,(O.pozMap.get(v)??0)+y*(E.hwQty||1))}const w=e.colors[k.color]?.name??k.color;'),
    'O.pozMap.set(v,(O.pozMap.get(v)??0)+y*(E.hwQty||1))}for(const E of g.leaves){const __b=window.OZKV&&OZKV.brN?OZKV.brN(E,e):0,L=__b&&e.hardware.BAREL_EK;if(!L)continue;const j=`BAREL_EK|${x}`;let O=t.get(j);O||(O={code:"BAREL_EK",name:L.name,brand:"",colorLabel:x,qty:0,leftCount:0,rightCount:0,positionsNote:"",pozMap:new Map},t.set(j,O)),O.qty+=y*__b,O.pozMap.set(v,(O.pozMap.get(v)??0)+y*__b)}const w=e.colors[k.color]?.name??k.color;', 'barel: depo listesi')
sub(E('},xe)})]})]})})()]})]}),Ee==="addons"'),
    '},xe)})]}),window.OZKV&&OZKV.brUi?OZKV.brUi(n,Tt,Q,we,x):null]})})()]})]}),Ee==="addons"', 'barel: aksesuar altında "Barel ekle"')

# Kanat içi orta kayıt (kullanıcı 13.12): kanat düğümünde sashBars → cam bölünür + kayıt programın orta kayıt listesine (OZKV.sbAttach);
# fiyat / kesim / optimizasyon / 2D / 3D programın orta kayıt yolundan. Panel: aksesuarın altında Dikey / Yatay adet.
sub(E('let __g=lo0(i,e);if(window.OZKV&&OZKV.muAttach)__g=OZKV.muAttach(i,__g);'),
    'let __g=lo0(i,e);if(window.OZKV&&OZKV.sbAttach)__g=OZKV.sbAttach(i,__g,e);if(window.OZKV&&OZKV.muAttach)__g=OZKV.muAttach(i,__g);', 'kanat içi orta kayıt: geometri')
sub(E('window.OZKV&&OZKV.brUi?OZKV.brUi(n,Tt,Q,we,x):null]'),
    'window.OZKV&&OZKV.brUi?OZKV.brUi(n,Tt,Q,we,x):null,window.OZKV&&OZKV.sbUi?OZKV.sbUi(n,Tt,we):null]', 'kanat içi orta kayıt: panel')

# ---- v13.140 teklif düzeltmeleri (kullanıcı 10.12, görsel 28): Dış Kasa / Kanat Profili'nde profil kodu, kasa kalınlığı ("75 mm") ve
# görüş/derinlik notu ("117 mm (72+Z59) …") yok — bütün seriler; sürme kanatta "İçe Açılır" yazmaz; Cam / Donanım / Kol Rengi satırlarında
# " · " ile başlayan parçalar alt satıra (OZKV.qBr); notlar başlığı yalnız kullanılan malzeme (panjur yok, sineklik varsa). Yalnız yazı.
QI = '(window.OZKV&&OZKV.qInt||((n,c)=>""))'  # kod / iç bilgi: yalnız bizde görünür
def subL(old, new, name):
    sub(E(old), lambda m: new, name)
subL('${ne.brand} ${ne.shortName}: ${ne.profiles.frame.code} (${ne.thickness}mm)`', '${ne.brand} ${ne.shortName}: ${ne.profiles.frame.name}`', 'teklif: kasa kodu yok (çok seri)')
subL('`${re.code}, ${re.name}, ${j.thickness} mm${A.pervazFlangeMm>0?', '[(window.OZKV&&OZKV.qInt||((n,c)=>\"\"))(n,`${re.code} · `),`${re.name}${A.pervazFlangeMm>0?', 'teklif: kasa kodu + kalınlık yalnız bizde')
subL('${j.technicalMeta?.sightlineMm?` · ${j.technicalMeta.sightlineMm}`:""}`})()', '`,(window.OZKV&&OZKV.qInt||((n,c)=>""))(n,` · ${j.thickness} mm${j.technicalMeta?.sightlineMm?` · ${j.technicalMeta.sightlineMm}`:""}`)]})()', 'teklif: kalınlık/görüş notu yalnız bizde')
subL('return`${ne.code}, ${ne.name}${re.isFlushSash?" [Hemyüz / Flächenbündig]":""}${G?" · Dışa Açılır":" · İçe Açılır"}`',
     'return['+QI+'(n,`${ne.code} · `),`${ne.name}${re.isFlushSash?" [Hemyüz / Flächenbündig]":""}${A.sashes.every(z=>z.opening==="slide"||z.opening==="liftslide")?"":G?" · Dışa Açılır":" · İçe Açılır"}`]', 'teklif: kanat kodu yalnız bizde, sürmede açılım yönü yok')
QB = '(window.OZKV&&OZKV.qBr||((x,a)=>a))(n,['
subL('n.jsxs(n.Fragment,{children:[(window.OZKV?OZKV.gName(se,c.language):se.name)," [Ug=",pt(se.ug,2),"] (",se.thicknessMm??24,"mm) · ",he.label,',
     'n.jsxs(n.Fragment,{children:' + QB + '(window.OZKV?OZKV.gName(se,c.language):se.name)," [Ug=",pt(se.ug,2),"] (",se.thicknessMm??24,"mm)"," · "+he.label,', 'teklif: cam satırı alt satır (baş)')
subL('OZKV.colorName(_.muntin.color):""})`))]})})]}),A.sashes.length>0', 'OZKV.colorName(_.muntin.color):""})`))])})})]}),A.sashes.length>0', 'teklif: cam satırı alt satır (son)')
subL('n.jsxs("td",{className:"px-2 py-1 font-semibold",children:[(window.OZKV&&OZKV.hwBrand?', 'n.jsxs("td",{className:"px-2 py-1 font-semibold",children:' + QB + '(window.OZKV&&OZKV.hwBrand?', 'teklif: donanım alt satır (baş)')
subL('&&" · 3 Kancalı Dilli Kilitli Sistem"]})]})', '&&" · 3 Kancalı Dilli Kilitli Sistem"])})]})', 'teklif: donanım alt satır (son)')
subL('n.jsxs(n.Fragment,{children:[n.jsx("strong",{children:re?`İç: Kaldır-Sür Kolu', 'n.jsxs(n.Fragment,{children:' + QB + 'n.jsx("strong",{children:re?`İç: Kaldır-Sür Kolu', 'teklif: kol rengi alt satır (baş)')
subL('` · ${h.microVent}: ${J.microVentilation?h.yes:h.no}`]})})()})', '` · ${h.microVent}: ${J.microVentilation?h.yes:h.no}`])})})()})', 'teklif: kol rengi alt satır (son)')
subL('children:h.notesHeader})', 'children:window.OZKV&&OZKV.notesHdr?OZKV.notesHdr(h.notesHeader,c.language,(E.unitFlyscreens&&E.unitFlyscreens.length>0)||A.flyscreenSpec.enabled):h.notesHeader})', 'teklif: notlar başlığı yalnız kullanılan')
# Ses yalıtımı Şişecam GlassTool'a göre (kullanıcı 10.12: "6.6+12+4+12+4.4 Şişecam'da 50 dB, bizde 47 … daha iyi entegre et, o değeri
# düzelt"): üçlü camda 2+ lamine plaka ve en az biri akustik PVB ise ikinci lamine ayrı yaprakta ayrıca sönümler → +3 dB (66.2A+12+4+12+44.2A
# 47 → 50 = Şişecam). Çift / tek cam ve akustiksiz üçlüler AYNI. Yeni cama ozkRw:2 damgası (eski kayıtlı camlar OZKV.rwFix ile bir kez +3).
subL('let ae=0,oe=0,le=!1;for(const Ee of t)if(Ee.isLaminated){oe+=1;const Ue=Mr[Ee.pvbType]??Mr.std_076;Ue.acoustic&&(le=!0),ae=Math.max(ae,Ue.rwBonusDb)}const Y=oe>=2?ae+2.5:ae,',
     'let ae=0,oe=0,le=!1;for(const Ee of t)if(Ee.isLaminated){oe+=1;const Ue=Mr[Ee.pvbType]??Mr.std_076;Ue.acoustic&&(le=!0),ae=Math.max(ae,Ue.rwBonusDb)}const Y=(oe>=2?ae+2.5:ae)+(e===3&&oe>=2&&le?3:0),',
     'cam: üçlü akustik lamine Rw Şişecam ile aynı')
subL('shadingCoeff:t.shadingCoeff,rwDb:t.rwDb,sisecamSpec:', 'shadingCoeff:t.shadingCoeff,rwDb:t.rwDb,ozkRw:2,sisecamSpec:', 'cam: yeni GlassTool camı Rw damgası')
# Low-E zaten Sinerji (kullanıcı 10.12: "lowe yazan yerdeki sinerji yazılarını kaldır")
subL('name:"Şişecam Low-E Cam (Isıcam Sinerji)",shortName:"Low-E (Sinerji)"', 'name:"Şişecam Low-E Cam",shortName:"Low-E"', 'cam: Low-E adında Sinerji yok')
# Sabit doğramada (kanatsız) kol / aksesuar yok → teklifte Aksesuar / Donanım ve Kol Rengi satırı çıkmaz; Mikro havalandırma
# yazısı sistemden kaldırıldı (kullanıcı 10.12: "doğramada kol yok ama kol rengi yazıyor … mikro havalandırma komple kaldır"). Fiyata girmiyordu.
subL('n.jsxs("tr",{className:"border-b border-slate-100 bg-indigo-50/40",children:[n.jsx("td",{className:"border-e border-indigo-100 px-2 py-1 font-bold text-[#002b5c]",children:h.hardware})', 'A.sashes.length>0&&n.jsxs("tr",{className:"border-b border-slate-100 bg-indigo-50/40",children:[n.jsx("td",{className:"border-e border-indigo-100 px-2 py-1 font-bold text-[#002b5c]",children:h.hardware})', 'teklif: sabitte donanım satırı yok')
subL('n.jsxs("tr",{className:"border-b border-slate-100",children:[n.jsx("td",{className:"border-e border-indigo-100 px-2 py-0.5 italic text-slate-500",children:h.handleColor})', 'A.sashes.length>0&&n.jsxs("tr",{className:"border-b border-slate-100",children:[n.jsx("td",{className:"border-e border-indigo-100 px-2 py-0.5 italic text-slate-500",children:h.handleColor})', 'teklif: sabitte kol rengi satırı yok')
subL(',!j.isAluPanelDoor&&` · ${h.microVent}: ${J.microVentilation?h.yes:h.no}`]', ']', 'teklif: mikro havalandırma yok')
subL('sealSystem:"İç-Dış 2’li TPE Conta (4 mm Mikro Havalandırmalı)"', 'sealSystem:"İç-Dış 2’li TPE Conta"', 'seri: contada mikro havalandırma yazısı yok')
# Alt alta (kullanıcı 10.12: "tek düze yan yana olmayacak alt alta olsun"): Ek Profil / Panjur / Denizlik ve Destek Sacı satırlarında da ' · ' parçalar alt satıra.
subL('children:oe.join(" · ")})]})', 'children:(window.OZKV&&OZKV.qBr||((x,a)=>a))(n,oe.map((x,i)=>i?" · "+x:x))})]})', 'teklif: ek profil satırı alt alta')
subL('`${Se.label} (${pt(E.steelMeters)} m · ${pt(E.steelWeightKg,1)} kg)${j.technicalMeta?.steelSpec?` · ${j.technicalMeta.steelSpec}`:""}`', '[`${Se.label} (${pt(E.steelMeters)} m · ${pt(E.steelWeightKg,1)} kg)`,j.technicalMeta?.steelSpec?(window.OZKV&&OZKV.qInt||((n,c)=>""))(n,[n.jsx("br",{},"ozsb"),j.technicalMeta.steelSpec]):""]', 'teklif: destek sacı satırı alt alta')
subL('Z&&` · Çıta: ${Z.label} (${Z.code})`', 'Z&&` · Çıta: ${Z.label}`,Z&&(window.OZKV&&OZKV.qInt||((n,c)=>""))(n,` (${Z.code})`)', 'teklif: çıta kodu yalnız bizde')

# ------------------------------------------------------------ tema CSS
CANVAS_TO_PAPER = {
    '#94a3b8': '#475569', '#38bdf8': '#0284c7', '#7dd3fc': '#0369a1', '#334155': '#94a3b8', '#fbbf24': '#b45309',
    '#0a0d12': '#ffffff', '#f87171': '#b91c1c', '#60a5fa': '#0055a5', '#e2e8f0': '#0f172a', '#1e293b': '#f1f5f9',
    '#475569': '#94a3b8', '#cbd5e1': '#334155', '#c7d2fe': '#312e81', '#fcd34d': '#b45309', '#93c5fd': '#002b5c',
    '#fde68a': '#92400e', '#0c4a6e': '#e0f2fe', '#064e3b': '#f0fdf4', '#6ee7b7': '#047857', '#fca5a5': '#991b1b',
    '#78350f': '#fef3c7', '#14532d': '#dcfce7', '#4ade80': '#16a34a', '#312e81': '#e0e7ff', '#818cf8': '#4f46e5',
    '#f59e0b': '#b45309',
}
rules = []
for c, p in CANVAS_TO_PAPER.items():
    rules.append(f"html[data-ozk-theme='day'] svg.ozk-canvas [fill='{c}']{{fill:{p}}}")
    rules.append(f"html[data-ozk-theme='day'] svg.ozk-canvas [stroke='{c}']{{stroke:{p}}}")
rules.append("html[data-ozk-theme='day'] svg.ozk-canvas [stroke='#f8fafc']{stroke:#0f172a}")
rules.append("html[data-ozk-theme='day'] svg.ozk-canvas text[fill='#f8fafc']{fill:#0f172a}")
rules.append("html[data-ozk-theme='day'] svg.ozk-canvas rect[fill='#0f172a']{fill:#ffffff}")
theme_css = (GOR / 'ozk-theme.css').read_text(encoding='utf-8').replace('__OZK_CANVAS_DAY__', '\n'.join(rules))


# Yazdırma: Chrome sayfa genişliğini (A4 ≈ 720 px) ekran kırılımlarının altında sayınca teklif kartları alt alta dizilip
# uzuyor ve "bölünmesin" kuralıyla bir sonraki sayfaya atlıyordu (ilk sayfa boş kalıyordu). Ekrandaki md/lg düzeni
# yazdırmada da aynen uygulanır (yalnız yerleşim; hiçbir yazı / sayı değişmez).
def _media_block(src, bp):
    m = re.search(r'@media\s*\(min-width:\s*' + bp + r'px\)\{', src)
    if not m:
        sys.exit(f'Kırılım bulunamadı: {bp}px')
    i, depth = m.end(), 1
    while depth:
        c = src[i]
        depth += c == '{'
        depth -= c == '}'
        i += 1
    return src[m.end():i - 1]


_pr = []
for _bp in ('640', '768', '1024'):
    for sel, body in re.findall(r'([^{}]+)\{([^{}]*)\}', _media_block(html, _bp)):
        _pr.append(','.join('html body ' + x.strip() for x in sel.split(',')) + '{' + body + '}')
theme_css += '\n@media print{' + ''.join(_pr) + '}\n'
print(f'  ✓ yazdırma: ekran düzeni sabitlendi ({len(_pr)} kural)')

# ---- v13.149 palet maliyeti kaldırıldı (kullanıcı 11.12: "palet maliyetini kaldır, ambalaj sandık kalsın, ikisi de aynı şey"):
# hesapta palet tutarı ambalaja eklenir (b += T, T = 0) → genel toplam kuruşu kuruşuna AYNI; palet satırı hiçbir yerde çıkmaz.
# Eski projelerde includePallet / palletOverride saklı kalır (tutar ambalajın içinde); panelde tek "Ambalaj / Sandık" kutusu.
sub(rf'(let ({ID})=0;({ID})&&({ID})\.includePackaging&&\(\2=\4\.packagingOverride!==null\?Math\.max\(0,\4\.packagingOverride\):{ID}\({ID}\*{ID}\.packagingPerM2\)\);let ({ID})=0;\3&&\4\.includePallet&&\(.*?\)\)\);)(let {ID}=0;\3&&\4\.includeFreight)',
    lambda m: m.group(1) + m.group(2) + '+=' + m.group(5) + ';' + m.group(5) + '=0;' + m.group(6), 'hesap: palet tutarı ambalaja (toplam aynı)')
_pm = find1(r'n\.jsxs\("div",\{className:"rounded-lg border border-ink-800 bg-ink-900/80 p-2 space-y-1\.5",children:\[n\.jsxs\("label",\{className:"flex cursor-pointer items-center justify-between",children:\[n\.jsxs\("span",\{className:"flex items-center gap-1\.5 font-semibold text-white",children:\[n\.jsx\("input",\{type:"checkbox",checked:(' + ID + r')\.includePallet,.*?children:"Palet Maliyeti".*?\}\)\]\}\)\]\}\),(?=n\.jsxs\("div",\{className:"rounded-lg border border-ink-800 bg-ink-900/80 p-2 space-y-1\.5",children:\[n\.jsxs\("label",\{className:"flex cursor-pointer items-center justify-between",children:\[n\.jsxs\("span",\{className:"flex items-center gap-1\.5 font-semibold text-white",children:\[n\.jsx\("input",\{type:"checkbox",checked:' + ID + r'\.includePackaging)', 'panel: palet kutusu')
js = js[:_pm.start()] + js[_pm.end():]
print('  ✓ panel: palet kutusu kaldırıldı')
_pk = find1(r'n\.jsx\("input",\{type:"checkbox",checked:(' + ID + r')\.includePackaging,onChange:(' + ID + r')=>(' + ID + r')\(\{includePackaging:\2\.target\.checked\}\)', 'panel: ambalaj tiki')
_c, _e, _b = _pk.group(1), _pk.group(2), _pk.group(3)
_tt = find1(r'children:"Ambalaj / Sandık"\}\)\]\}\),n\.jsx\("span",\{className:"[^"]*",children:' + ID + r'\((' + ID + r')\.packaging\)', 'panel: toplam değişkeni').group(1)
js = js[:_pk.start()] + f'n.jsx("input",{{type:"checkbox",checked:!!({_c}.includePackaging||{_c}.includePallet),onChange:{_e}=>{_b}({{includePackaging:{_e}.target.checked,includePallet:{_e}.target.checked}})' + js[_pk.end():]
print('  ✓ panel: ambalaj tiki = ambalaj + (eski) palet')
subL(f'{_c}.includePackaging&&n.jsxs("div",{{className:"flex items-center gap-1",children:[n.jsx("input",{{type:"number",min:0,placeholder:"Otomatik (15€/m²)",value:{_c}.packagingOverride??"",onChange:{_e}=>{_b}({{packagingOverride:{_e}.target.value===""?null:Math.max(0,parseFloat({_e}.target.value)||0)}}),',
     f'({_c}.includePackaging||{_c}.includePallet)&&n.jsxs("div",{{className:"flex items-center gap-1",children:[n.jsx("input",{{type:"number",min:0,placeholder:"Otomatik (m² + palet)",value:{_c}.packagingOverride===null&&({_c}.palletOverride??null)===null?"":{_tt}.packaging,onChange:{_e}=>{_b}({_e}.target.value===""?{{packagingOverride:null,palletOverride:null}}:{{includePackaging:!0,includePallet:!0,packagingOverride:Math.max(0,parseFloat({_e}.target.value)||0),palletOverride:0}}),',
     'panel: ambalaj tutarı = toplam (yazılınca palet 0)')
subL(f'{_c}.packagingOverride!==null&&n.jsx("button",{{onClick:()=>{_b}({{packagingOverride:null}})',
     f'({_c}.packagingOverride!==null||({_c}.palletOverride??null)!==null)&&n.jsx("button",{{onClick:()=>{_b}({{packagingOverride:null,palletOverride:null}})',
     'panel: ambalaj otomatiğe dön (palet de)')
# ---- v13.213 navlun / ambalaj tutarı projenin para biriminde (kullanıcı 19.12: "navlunu ve paletleri girerken hep euro olarak giriyorum,
# projenin para birimi ne ise o olsun öyle gireyim"): kutu teklifin para biriminde gösterir/alır (OZKV.ovShow / ovIn, günün kuru);
# kayıt eskisi gibi EUR tabanlı → hesap ve eski projelerin tutarı AYNI.
subL(f'placeholder:"Otomatik (1000€/30m²)",value:{_c}.freightOverride??"",onChange:{_e}=>{_b}({{freightOverride:{_e}.target.value===""?null:Math.max(0,parseFloat({_e}.target.value)||0)}})',
     f'placeholder:OZKV.ovPh({_c},"Otomatik (1000€/30m²)"),value:OZKV.ovShow({_c}.freightOverride,{_c}),onChange:{_e}=>{_b}({{freightOverride:OZKV.ovIn({_e}.target.value,{_c})}})',
     'panel: navlun tutarı teklif para biriminde')
subL(f'placeholder:"Otomatik (m² + palet)",value:{_c}.packagingOverride===null&&({_c}.palletOverride??null)===null?"":{_tt}.packaging,onChange:{_e}=>{_b}({_e}.target.value===""?{{packagingOverride:null,palletOverride:null}}:{{includePackaging:!0,includePallet:!0,packagingOverride:Math.max(0,parseFloat({_e}.target.value)||0),palletOverride:0}}),',
     f'placeholder:OZKV.ovPh({_c},"Otomatik (m² + palet)"),value:{_c}.packagingOverride===null&&({_c}.palletOverride??null)===null?"":OZKV.ovShow({_tt}.packaging,{_c}),onChange:{_e}=>{_b}({_e}.target.value===""?{{packagingOverride:null,palletOverride:null}}:{{includePackaging:!0,includePallet:!0,packagingOverride:OZKV.ovIn({_e}.target.value,{_c}),palletOverride:0}}),',
     'panel: ambalaj tutarı teklif para biriminde')

# ---- v13.218 (genel kontrol 19.12): navlun / ambalaj yazılan tutar kendi para biriminde kalır (kur güncellenince 1000 USD → 1004,12 olmasın);
# hesap yazılan tutarı hesabın kuruyla EUR'ya çevirir (OZKV.ovEur). EUR projede ve elle tutar yazılmamışsa her şey birebir aynı.
subL(f'value:OZKV.ovShow({_c}.freightOverride,{_c}),onChange:{_e}=>{_b}({{freightOverride:OZKV.ovIn({_e}.target.value,{_c})}})',
     f'value:OZKV.ovShowK("freight",{_c}.freightOverride,{_c}),onChange:{_e}=>{_b}(OZKV.ovSet("freight",{_e}.target.value,{_c}))', 'navlun: yazılan tutar para biriminde sabit')
subL(f'OZKV.ovShow({_tt}.packaging,{_c}),onChange:{_e}=>{_b}({_e}.target.value===""?{{packagingOverride:null,palletOverride:null}}:{{includePackaging:!0,includePallet:!0,packagingOverride:OZKV.ovIn({_e}.target.value,{_c}),palletOverride:0}}),',
     f'OZKV.ovShowK("pack",{_tt}.packaging,{_c}),onChange:{_e}=>{_b}({_e}.target.value===""?{{packagingOverride:null,palletOverride:null}}:{{includePackaging:!0,includePallet:!0,...OZKV.ovSet("pack",{_e}.target.value,{_c}),palletOverride:0}}),', 'ambalaj: yazılan tutar para biriminde sabit')
subL('t.freightOverride!==null?k=Math.max(0,t.freightOverride)', 't.freightOverride!==null?k=Math.max(0,window.OZKV&&OZKV.ovEur?OZKV.ovEur(t,"freight",e):t.freightOverride)', 'hesap: navlun yazılan tutardan')
subL('b=t.packagingOverride!==null?Math.max(0,t.packagingOverride)', 'b=t.packagingOverride!==null?Math.max(0,window.OZKV&&OZKV.ovEur?OZKV.ovEur(t,"pack",e):t.packagingOverride)', 'hesap: ambalaj yazılan tutardan')
# ---- v13.218 (genel kontrol 19.12): birleşik birimin menfezi kendi birimininki (E1 ana birimin vents'ini kopyalıyordu: B2'de ana
# birimin menfezi görünüyor, Çoğalt'ta iki kez fiyatlanıyor, B2'ye konan menfez görünmüyordu).
subL('muntin:e.muntin?{...e.muntin}:i.muntin,thresholdExt:', 'muntin:e.muntin?{...e.muntin}:i.muntin,vents:e.vents,thresholdExt:', 'menfez: birleşik birimde kendi menfezi')

# ---- v13.149 Projeler (yerel kayıtlı) "Aç" → doğrudan Çizim sekmesi (kullanıcı 11.12: "üstte tekrar çizime gir diyor, gerek yok")
sub(rf'(onClick:\(\)=>\{{({ID})\(({ID})\),({ID})\(`#\$\{{\3\.quoteNo\}} açıldı`,"ok"\))\}}', lambda m: m.group(1) + ',window.OZKV&&OZKV.goDraw&&OZKV.goDraw()}', 'Projeler: Aç → çizim')

# ---- v13.156 camsız teklif (kullanıcı 12.12: "camsız teklif vermek gibi bir durumumuz da var öyle olduğunda camı her yerden çıkarsın
# teklifteki cam yerine de none yazsın yeter"): pos.noGlass → cam fiyata / ağırlığa / cam listesine / camcı siparişine girmez, teklifte
# cam yerine "None" (10 dil, OZKV.noGlassTxt), Uw "—". Cam kalınlığı çıta için yerinde kalır; panel / lambri / PVC panel dolgular aynen.
# noGlass yoksa her şey birebir aynı (verify2).
subL('prodNote:typeof i.prodNote=="string"&&i.prodNote?i.prodNote:void 0,', 'prodNote:typeof i.prodNote=="string"&&i.prodNote?i.prodNote:void 0,...(i.noGlass?{noGlass:!0}:{}),', 'camsız: kayıtta korunur')
# v13.192 (16.12): proje açılırken (normalleştirme) elle sürme bölmesi (slideSashW), üst sabit yüksekliği (slideTopMm) ve
# alternatif çizimler (alternatives) siliniyordu → açılan projede sürme ortadan bölünüyor, fiyat değişiyordu (EYYÜP ER 2300,21 → 2311,10).
# Artık kayıtta ne varsa kalır; bu alanları olmayan pozlarda nesne birebir aynı.
subL('...(i.noGlass?{noGlass:!0}:{}),techSpecs:', '...(i.noGlass?{noGlass:!0}:{}),...(Number(i.slideSashW)>0?{slideSashW:Number(i.slideSashW)}:{}),...(Number(i.slideTopMm)>0?{slideTopMm:Number(i.slideTopMm)}:{}),...(Array.isArray(i.alternatives)&&i.alternatives.length?{alternatives:i.alternatives}:{}),techSpecs:', 'açılışta sürme bölmesi / üst sabit / alternatifler korunur')
subL('const tt=e.glasses[fe.glassKey]??e.glasses[i.glass]??Object.values(e.glasses)[0],Te=`${tt.key}|${fe.w}|${fe.h}`;Se+=',
     'const tt=e.glasses[fe.glassKey]??e.glasses[i.glass]??Object.values(e.glasses)[0],Te=`${tt.key}|${fe.w}|${fe.h}`;if(i.noGlass&&!tt.panel)continue;Se+=', 'camsız: cam fiyat / ağırlık / liste yok')
subL('if(E){const W="ALU_FIXED_42MM"', 'if(E){if(i.noGlass)continue;const W="ALU_FIXED_42MM"', 'camsız: alu kapı yan sabit cam listesi yok')
subL('Re=l.panes.filter(tt=>tt.panelKind!=="alu")', 'Re=i.noGlass?[]:l.panes.filter(tt=>tt.panelKind!=="alu")', 'camsız: alu kapı yan sabit cam fiyatı yok')
subL('const _=e.glasses[L.glassKey]??e.glasses[T.glass]??Object.values(e.glasses)[0],A=_.thicknessMm??24,j=ca(A,g)',
     'const _=e.glasses[L.glassKey]??e.glasses[T.glass]??Object.values(e.glasses)[0];if((m.noGlass||T.noGlass)&&!_.panel)continue;const A=_.thicknessMm??24,j=ca(A,g)', 'camsız: camcı sipariş listesi yok')
subL('" · Yan Sabit: 42 mm Üçlü Cam [Ug=0,60]"]}):n.jsxs(n.Fragment,{children:(window.OZKV&&OZKV.qBr',
     '" · Yan Sabit: 42 mm Üçlü Cam [Ug=0,60]"]}):_.noGlass&&!se.panel?(window.OZKV&&OZKV.noGlassRow?OZKV.noGlassRow(_,A,c.language):"None"):n.jsxs(n.Fragment,{children:(window.OZKV&&OZKV.qBr', 'camsız: teklif cam satırı None')
subL('children:["Uw = ",pt(E.uwBreakdown.uwRounded,2)," W/m²K",n.jsxs("span",{className:"ms-2 text-[8.5px] font-normal text-slate-600",children:["(Ag=",pt(E.uwBreakdown.Ag),"m², Af=",pt(E.uwBreakdown.Af),"m², Lg=",pt(E.uwBreakdown.Lg),"m, Ψg=",E.uwBreakdown.psiG.toFixed(3),")"]})]',
     'children:_.noGlass?"Uw = —":["Uw = ",pt(E.uwBreakdown.uwRounded,2)," W/m²K",n.jsxs("span",{className:"ms-2 text-[8.5px] font-normal text-slate-600",children:["(Ag=",pt(E.uwBreakdown.Ag),"m², Af=",pt(E.uwBreakdown.Af),"m², Lg=",pt(E.uwBreakdown.Lg),"m, Ψg=",E.uwBreakdown.psiG.toFixed(3),")"]})]', 'camsız: teklif Uw —')
subL('j.isAluPanelDoor?"Yan Sabit Cam — 42 mm Üçlü Isıcam [Ug=0,60]":`${(window.OZKV?OZKV.gName(G,c.language):G.name)} [Ug=${pt(G.ug,2)}]`',
     '_.noGlass&&!G.panel?(window.OZKV&&OZKV.noGlassTxt?OZKV.noGlassTxt(c.language):"None"):j.isAluPanelDoor?"Yan Sabit Cam — 42 mm Üçlü Isıcam [Ug=0,60]":`${(window.OZKV?OZKV.gName(G,c.language):G.name)} [Ug=${pt(G.ug,2)}]`', 'camsız: teklif dolgu tablosu None')
subL('j.isAluPanelDoor?"82 mm 4-Cam Alu Panel (RC2)":(window.OZKV?OZKV.gName(se,c.language):se.name)',
     'j.isAluPanelDoor?"82 mm 4-Cam Alu Panel (RC2)":_.noGlass&&!se.panel?(window.OZKV&&OZKV.noGlassTxt?OZKV.noGlassTxt(c.language):"None"):(window.OZKV?OZKV.gName(se,c.language):se.name)', 'camsız: kompakt kart cam None')
subL('n.jsxs("strong",{className:"font-mono",children:["Uw = ",pt(E.uw,2)," W/m²K"]})', 'n.jsxs("strong",{className:"font-mono",children:_.noGlass?["Uw = —"]:["Uw = ",pt(E.uw,2)," W/m²K"]})', 'camsız: kompakt kart Uw —')
subL('(()=>{const P=x.glasses[ke.glass],Q=Qe.isAluPanelDoor?null:ca(P?.thicknessMm??24,Qe)',
     'window.OZKV&&OZKV.ngUi?OZKV.ngUi(n,w,v=>r(e,Q=>{const z={...Q};v?z.noGlass=!0:delete z.noGlass;return z})):null,(()=>{const P=x.glasses[ke.glass],Q=Qe.isAluPanelDoor?null:ca(P?.thicknessMm??24,Qe)', 'camsız: panelde tik')
# ---- v13.211 cam menfez deliği (kullanıcı 19.12: "camlar için menfez deliği açma özelliği koy, konumunu biz girebilelim, menfezin
# camın sağından solundan üstünden kaç cm düşüleceğini … cam seçme yerinin altına koy"): pos.vents[camKey] kayıtta korunur
# (bitişik birimler zaten {...v} ile korunur), geometride p.vent (OZKV.muAttach), panelde cam başına (OZKV.vtUi, cam seçiminin
# altında), 2D çizimde camın üstünde menfez, cam siparişinde not (+ temperliyse "temperden önce delinir"), teklif cam satırı
# ve detaylı cam listesi. Fiyat v13.212: delik başı 10 €. vents yoksa her şey birebir aynı.
subL('...(i.muntinPanes&&typeof i.muntinPanes=="object"&&Object.keys(i.muntinPanes).length?{muntinPanes:i.muntinPanes}:{}),note:',
     '...(i.muntinPanes&&typeof i.muntinPanes=="object"&&Object.keys(i.muntinPanes).length?{muntinPanes:i.muntinPanes}:{}),...(i.vents&&typeof i.vents=="object"&&Object.keys(i.vents).length?{vents:i.vents}:{}),note:', 'menfez: kayıtta korunur')
subL('window.OZKV&&OZKV.ngUi?OZKV.ngUi(n,w,v=>r(e,Q=>{const z={...Q};v?z.noGlass=!0:delete z.noGlass;return z})):null,',
     'window.OZKV&&OZKV.ngUi?OZKV.ngUi(n,w,v=>r(e,Q=>{const z={...Q};v?z.noGlass=!0:delete z.noGlass;return z})):null,window.OZKV&&OZKV.vtUi?OZKV.vtUi(n,ke,qe,It):null,', 'menfez: panelde cam seçiminin altında')
subL('`mr-${rn}`)})]})]},Qe)},rt=(ge,Qe)=>{if(!T)return null',
     '`mr-${rn}`)})]}),!Pt?.panel&&window.OZKV&&OZKV.vtSvg?OZKV.vtSvg(n,ge,X,C):null]},Qe)},rt=(ge,Qe)=>{if(!T)return null', 'menfez: 2D çizim')
subL('I=`${_.key}|${L.w}|${L.h}`,U=E.get(I);U?U.qty+=1:E.set(I,{key:_.key,name:_.name,w:L.w,h:L.h,qty:1,thk:A,wtM2:_.weightKgPerM2??20,isPanel:!!_.panel,bead:O})',
     'I=`${_.key}|${L.w}|${L.h}`+(window.OZKV&&OZKV.paneTag?OZKV.paneTag(T,L):""),U=E.get(I);U?U.qty+=1:E.set(I,{key:_.key,name:_.name,w:L.w,h:L.h,qty:1,thk:A,wtM2:_.weightKgPerM2??20,isPanel:!!_.panel,bead:O,...(L.mu?{mu:L.mu}:{}),...(L.vent?{vent:L.vent}:{})})', 'menfez: cam siparişi satırı cam başına')
subL('muntinNote:window.OZKV&&OZKV.muNote?OZKV.muNote(T,L,e,w):w,',
     'muntinNote:(window.OZKV&&OZKV.vtNote?(z=>OZKV.vtNote(T,L,e,z)):(z=>z))(window.OZKV&&OZKV.muNote?OZKV.muNote(T,L,e,w):w),', 'menfez: cam siparişi notu')
subL('((window.OZKV&&OZKV.muText?OZKV.muText(_,A):null)??(_.muntin.enabled&&` · Karolaj (${_.muntin.cols}D×${_.muntin.rows}Y, ${_.muntin.widthMm}mm${window.OZKV&&OZKV.colorName?OZKV.colorName(_.muntin.color):""})`))]',
     '((window.OZKV&&OZKV.muText?OZKV.muText(_,A):null)??(_.muntin.enabled&&` · Karolaj (${_.muntin.cols}D×${_.muntin.rows}Y, ${_.muntin.widthMm}mm${window.OZKV&&OZKV.colorName?OZKV.colorName(_.muntin.color):""})`)),window.OZKV&&OZKV.vtText?OZKV.vtText(_,A,c.language):null]', 'menfez: teklif cam satırı')
# v13.212 (kullanıcı 19.12: "menfez fiyatı delik başı 10 € yap"): hw|MENFEZ_DELIK = pozdaki menfez sayısı (camsız pozda yok); katalog
# kalemi fiyat defteri v10 ile eklenir (EUR taban). Menfezsiz pozda hiçbir şey eklenmez.
subL('for(const Te of l.leaves){const __b=window.OZKV&&OZKV.brN?OZKV.brN(Te,e):0;__b&&e.hardware.BAREL_EK&&tt.set("BAREL_EK",(tt.get("BAREL_EK")??0)+__b)}',
     'for(const Te of l.leaves){const __b=window.OZKV&&OZKV.brN?OZKV.brN(Te,e):0;__b&&e.hardware.BAREL_EK&&tt.set("BAREL_EK",(tt.get("BAREL_EK")??0)+__b)}if(!i.noGlass&&e.hardware.MENFEZ_DELIK){const __v=l.panes.filter(__p=>__p.vent&&+__p.vent.d>0&&!__p.panelKind&&!e.glasses[__p.glassKey]?.panel).length;__v&&tt.set("MENFEZ_DELIK",(tt.get("MENFEZ_DELIK")??0)+__v)}', 'menfez: fiyat delik başı (hw|MENFEZ_DELIK)')

# ------------------------------------------------------------ dokular + kartela
rehau = json.loads((GOR / 'rehau_kartela.json').read_text(encoding='utf-8'))


def data_url(p, mime):
    return f'data:{mime};base64,' + base64.b64encode(p.read_bytes()).decode()


tex = {}
for p in sorted((GOR / 'dokular').glob('p*.jpg')):
    tex[p.stem] = data_url(p, 'image/jpeg')
assets = {}
for p in sorted((GOR / 'varliklar').glob('*')) if (GOR / 'varliklar').exists() else []:
    mime = {'png': 'image/png', 'jpg': 'image/jpeg', 'svg': 'image/svg+xml', 'webp': 'image/webp'}.get(p.suffix[1:])
    if mime:
        assets[p.stem] = data_url(p, mime)

ozkv = (GOR / 'ozk-visual.js').read_text(encoding='utf-8')
ozkv = ozkv.replace('__OZK_TEX__', json.dumps(tex)).replace('__OZK_REHAU__', json.dumps(rehau, ensure_ascii=False)).replace('__OZK_ASSETS__', json.dumps(assets))

# v13.181 birleşik birim geometrisi 100 mm'ye kadar (lo; kasa yükseltme yamasından SONRA, son hâline uygulanır)
for _o, _n, _c in (
    ('o=Math.max(200,Math.round(i.width||1e3));let l=Math.max(200,Math.round(i.height||1400));', 'o=Math.max(i.__cu?100:200,Math.round(i.width||1e3));let l=Math.max(i.__cu?100:200,Math.round(i.height||1400));', 1),
    ('j=Math.max(200,__ozFx?o:o-w-E),O=Math.max(200,p-R-C-L-A);', 'j=Math.max(i.__cu?100:200,__ozFx?o:o-w-E),O=Math.max(i.__cu?100:200,p-R-C-L-A);', 1),
    ('((__ozFx?o:o-w-E)<250||p-R-C-L-A<250)', '((__ozFx?o:o-w-E)<(i.__cu?Math.min(250,o):250)||p-R-C-L-A<(i.__cu?Math.min(250,p):250))', 1)):
    if js.count(_o) != _c:
        sys.exit(f'birleşik birim 100 mm: {_o[:40]} bulunamadı ({js.count(_o)})')
    js = js.replace(_o, _n)
print('  ✓ birleşik birim geometrisi 100 mm')

# v13.184 fiyat listesi + 2. grup renk (kullanıcı 15.12): renkli tier'de (f==="colored") renk 2. gruptaysa ve profilin 2. grup fiyatı
# (colored2) varsa o kullanılır, anahtar profile|kod|colored2. Açılı / kemerli renkli fiyat listede (shapePricing …C / …C2) varsa o, yoksa
# programın × 1,2'si. Kasa yükseltme + ek pervaz seriye özel liste fiyatı (OZKV.xpr), yoksa katalogdaki. Veri yoksa hesap birebir aynı.
for _o, _n in (
    ('f=h.tier==="colored"||m.tier==="colored"?"colored":"white",y=c.deductions',
     f'f=h.tier==="colored"||m.tier==="colored"?"colored":"white",__g2=f==="colored"&&{OZ}&&OZKV.isG2?OZKV.isG2(h,m):!1,y=c.deductions'),
    ('const Me=Te.profile,W=f==="colored"?"Renkli":"Beyaz",B=c.shapePricing;let D=Me[f],me=`profile|${Me.code}|${f}`,Ge="";',
     f'const Me=Te.profile,__r2=__g2&&Me.colored2==null&&{OZ}&&OZKV.g2r?OZKV.g2r(c.key,o):0,__t2=__g2&&(Me.colored2!=null||__r2>0),__tk=__t2?"colored2":f,W=f==="colored"?__t2?"Renkli 2. grup":"Renkli":"Beyaz",B=c.shapePricing;let D=__t2?Me.colored2!=null?Me.colored2:Mn((Me.colored??Me.white)*__r2):Me[f],me=`profile|${{Me.code}}|${{__tk}}`,Ge="";'),
    ('D=f==="colored"?Mn(Ve*1.2):Ve,me=`profile|${Me.code}|${f}|arched`',
     f'D=f==="colored"?({OZ}&&OZKV.shC?OZKV.shC(B,["archedAll"],Mn(Ve*1.2),__t2,__r2):Mn(Ve*1.2)):Ve,me=`profile|${{Me.code}}|${{__tk}}|arched`'),
    ('D=f==="colored"?Mn(lt*1.2):lt,me=`profile|${Me.code}|${f}|angled`',
     f'D=f==="colored"?({OZ}&&OZKV.shC?OZKV.shC(B,OZKV.shK(Te),Mn(lt*1.2),__t2,__r2):Mn(lt*1.2)):lt,me=`profile|${{Me.code}}|${{__tk}}|angled`'),
    ('const tt=f==="colored"?q.FRAME_EXT_35X70.colored??q.FRAME_EXT_35X70.price:q.FRAME_EXT_35X70.price,Te=`extra|FRAME_EXT_35X70|${f}`',
     f'const __xe={OZ}&&OZKV.xpr?OZKV.xpr("ext",c.key,f,__g2,i.frameExt.size):null,tt=__xe?__xe.p:f==="colored"?q.FRAME_EXT_35X70.colored??q.FRAME_EXT_35X70.price:q.FRAME_EXT_35X70.price,Te=`extra|FRAME_EXT_35X70|${{__xe?__xe.t:f}}`'),
    ('const Me=q[fe.key],W=f==="colored"?Me?.colored??fe.colored:Me?.price??fe.price,B=`extra|${fe.key}|${f}`',
     f'const Me=q[fe.key],__xt={OZ}&&OZKV.xpr?OZKV.xpr(fe.key,c.key,f,__g2):null,W=__xt?__xt.p:f==="colored"?Me?.colored??fe.colored:Me?.price??fe.price,B=`extra|${{fe.key}}|${{__xt?__xt.t:f}}`'),
):
    if js.count(_o) != 1:
        sys.exit(f'2. grup / liste fiyatı: {_o[:50]} ({js.count(_o)})')
    js = js.replace(_o, _n)
print('  ✓ 2. grup renk + liste fiyatı (profil, açılı/kemerli, kasa yükseltme, ek pervaz)')

# v13.184 sayı kutuları (kullanıcı 15.12: "kol konumu, kasa yükseltme gibi sayı yazma kutularına yazarken sistem patlıyor 100 sabit
# kalıyor, silemiyorum"): programın kutuları her tuşta değeri en küçüğe / varsayılana zorluyordu (Math.max(100, … || 1050)) → silince
# 1050, "1" yazınca 100. Bütün type=number kutuları __ozNum ile sarılır: kutu odaktayken yazılan yazı aynen görünür (değer yine her
# tuşta işlenir, canlı önizleme aynı), kutudan çıkınca gerçek (sınırlanmış) değer görünür. value'su olmayan (defaultValue) kutular
# ve odakta olmayan kutuya dışarıdan yazılan değer (inç katmanı) aynen geçer. Hesap / kayıt değişmez.
_nnum = js.count('n.jsx("input",{type:"number"')
if _nnum < 50:
    sys.exit(f'sayı kutuları: {_nnum} bulundu')
js = js.replace('n.jsx("input",{type:"number"', 'n.jsx(__ozNum,{type:"number"')
_rx = 'var n=Sy(),je=x0();'
if js.count(_rx) != 1:
    sys.exit('sayı kutuları: React değişkeni bulunamadı')
js = js.replace(_rx, _rx + 'function __ozNum(p){const[__d,__sd]=je.useState(null);if(!("value"in p))return n.jsx("input",p);'
                'const{onChange:__oc,onBlur:__ob,onFocus:__of,value:__v,...__q}=p;'
                'return n.jsx("input",{...__q,value:__d!==null?__d:__v??"",'
                'onFocus:e=>{__sd(null);__of&&__of(e)},'
                'onChange:e=>{document.activeElement===e.target?__sd(e.target.value):__d!==null&&__sd(null);__oc&&__oc(e)},'
                'onBlur:e=>{__sd(null);__ob&&__ob(e)}})}')
print(f'  ✓ sayı kutuları yazarken serbest ({_nnum})')

# ---- v13.185 alüminyum eşik yalnız kapı kanadının altında (Furkan 15.12: "alüminyum eşik atıldığında komple tüm alt parçaya dönüyor,
# sadece kapının açılan kısmına dönsün, yandaki sabite alüminyum eşik dönmesin"): kapılı bölmede kapısız alt bölmenin alt kenarı 'frame'
# (sabit cam ölçüsü aynı: frameToFixedGlass; yan pencere kanadı kasaya göre). Eşik fiyatı yalnız kapı açıklığı, sabit altı "Kasa alt"
# kesim + kasa metresi; 2D / 3D parça parça. pos.thresholdSpan === 'full' → eski hâl (eski projeler OZKV.pbPin v5 ile çakılır).
subL('$=q?{...t,l:G===0?t.l:"mullion",r:G===i.children.length-1?t.r:"mullion"}:',
     '$=q?{...t,l:G===0?t.l:"mullion",r:G===i.children.length-1?t.r:"mullion",...(t.b==="threshold"&&o.thresholdSpan!=="full"&&(!o.shape||!o.shape.type||o.shape.type==="rect")&&vl(i)&&!vl(ne.field)?{b:"frame"}:{})}:', 'eşik: yalnız kapı altı (geometri)')
sub(E('Fe(0,0,W.W,W.H,D,be.fill,be.stroke,W.threshold)'), lambda m: 'Fe(0,0,W.W,W.H,D,be.fill,be.stroke,W.threshold&&window.OZKV&&OZKV.thrSeg&&OZKV.thrSeg(W)||W.threshold)', 'eşik: 2D parça (çağrı)', 2)
subL('const Ve=Math.min(D,W/3,B/3),lt=be?20:Ve;', 'const Ve=Math.min(D,W/3,B/3),lt=Array.isArray(be)?OZKV.thrSide(be,!1,Ve):be?20:Ve,__rt=Array.isArray(be)?OZKV.thrSide(be,!0,Ve):lt;', 'eşik: 2D yan kenarlar')
subL('${Ae+W},${Me+B} ${Ae+W-Ve},${Me+B-lt}', '${Ae+W},${Me+B} ${Ae+W-Ve},${Me+B-__rt}', 'eşik: 2D sağ kenar')
subL('be?n.jsxs("g",{children:[n.jsx("rect",{x:Ae,y:Me+B-20,width:W,height:20,', 'Array.isArray(be)?OZKV.thrDraw(n,be,Ae,Me,W,B,Ve,me,Ge,X):be?n.jsxs("g",{children:[n.jsx("rect",{x:Ae,y:Me+B-20,width:W,height:20,', 'eşik: 2D parça çizim')
subL('rl(D,B,z,ne,Fe,ot,Z.threshold)', '(window.OZKV&&OZKV.thr3D?OZKV.thr3D(rl,eo,Wt,on,Pn,Z,D,B,z,ne,Fe,ot):rl(D,B,z,ne,Fe,ot,Z.threshold))', 'eşik: 3D parça')
subL('const fe=(l.W-y.thresholdLengthDeduct)/1e3', 'const fe=((window.OZKV&&OZKV.thrLen?OZKV.thrLen(l):l.W)-y.thresholdLengthDeduct)/1e3', 'eşik: fiyat yalnız kapı açıklığı')
subL('label:l.threshold?"Kasa üst":"Kasa üst/alt"},k,g,g?"Pervazlı Kasa":"Kasa"),',
     'label:l.threshold?"Kasa üst":"Kasa üst/alt"},k,g,g?"Pervazlı Kasa":"Kasa"),l.threshold&&window.OZKV&&OZKV.thrGaps&&OZKV.thrGaps(l).forEach(__s=>C({category:"pvc",role:"frame",code:k.code,name:k.name,length:Math.round(__s+v/2),qty:1,angle:"45/90",label:"Kasa alt (sabit bölme altı)"},k,g,g?"Pervazlı Kasa":"Kasa")),', 'eşik: sabit altı kasa kesimi')
subL('n.jsx("option",{value:"alu20",children:"20 mm Alüminyum Düşük Eşik"})]})]}),Pt?', 'n.jsx("option",{value:"alu20",children:"20 mm Alüminyum Düşük Eşik"})]}),window.OZKV&&OZKV.thrUi?OZKV.thrUi(n,ke,It):null]}),Pt?', 'eşik: genişlik seçimi')
subL('slideHandleHeightMm:e.slideHandleHeightMm??i.slideHandleHeightMm,threshold:e.threshold,coupledUnits:[]', 'slideHandleHeightMm:e.slideHandleHeightMm??i.slideHandleHeightMm,threshold:e.threshold,...(e.thresholdSpan==="full"?{thresholdSpan:"full"}:{}),coupledUnits:[]', 'eşik: birleşik birim')
subL('...(i.ozkWinThr?{ozkWinThr:!0}:{}),', '...(i.ozkWinThr?{ozkWinThr:!0}:{}),...(i.thresholdSpan==="full"?{thresholdSpan:"full"}:{}),', 'eşik: kayıtta korunur')
# Kanat içi orta kayıt Orta Kayıt panelinde de (Furkan 15.12: "orta kayıtların yanına ekleseydin keşke")
subL('children:n.jsx(Zy,{size:12})})]})]}))(__d=>', 'children:n.jsx(Zy,{size:12})})]}),window.OZKV&&OZKV.sbUi?OZKV.sbUi(n,Tt,we):null]}))(__d=>', 'kanat içi orta kayıt: Orta Kayıt panelinde de')


# ---- v13.185 denetim düzeltmeleri (kullanıcı 15.12: "hepsini düzelt")
# 1) Geri Al tek basışta: aynı işin peş peşe güncellemeleri (yazarken her tuş, bir değişikliğin ardından gelen yan güncellemeler)
#    700 ms içinde tek geçmiş adımı; değişiklik yoksa (aynı proje) geçmişe yazılmaz.
subL('p(te=>({past:[...te.past.slice(-25),te.present],present:z(te.present),future:[]}))',
     'p(te=>{const __nx=z(te.present);if(__nx===te.present)return te;let __eq=!1;try{__eq=JSON.stringify(__nx)===JSON.stringify(te.present)}catch{}if(__eq)return{...te,present:__nx};const __now=Date.now(),__co=te.__t&&__now-te.__t<250&&te.past.length;return __co?{...te,present:__nx,future:[],__t:__now}:{past:[...te.past.slice(-25),te.present],present:__nx,future:[],__t:__now}})',
     'geri al: tek basış (peş peşe güncellemeler tek adım)')
# 3) 3D görünümde "Toplam Poz" bilgi kutusu 3D görünüş düğmelerinin üstüne biniyordu → 3D'de sol alta
subL('className:"pointer-events-none absolute left-3 top-3 z-20 flex max-w-[360px] flex-col gap-1.5"',
     'style:O==="3d"?{top:"auto",bottom:"44px"}:void 0,className:"pointer-events-none absolute left-3 top-3 z-20 flex max-w-[360px] flex-col gap-1.5"', '3D: bilgi kutusu düğmelerin üstünde değil')
# 8) 2D+3D (dar / dikey alan) 3D kırpılıyordu: kamera uzaklığı yalnız yüksekliğe göreydi → genişlik de sığsın (en-boy oranı)
subL('se=new br(36,I/U,.05,50);se.position.set(2.3,1.5,3.3),', 'se=new br(36,I/U,.05,50);se.position.set(2.3,1.5,3.3),se.position.multiplyScalar(Math.max(1,1.3/(I/U))),', '3D: açılışta dar alana sığar')
subL('se.aspect=Z/re,se.updateProjectionMatrix(),J.setS', '(()=>{const __o=se.aspect;se.aspect=Z/re;const __k=Math.max(1,1.3/se.aspect)/Math.max(1,1.3/(__o||1.3));if(Math.abs(__k-1)>.01&&f.current){const __t=f.current.target;se.position.sub(__t).multiplyScalar(__k).add(__t)}})(),se.updateProjectionMatrix(),J.setS', '3D: alan daralınca kamera geri çekilir')
subL('se=Math.max(2.1,Math.max(E.totalW,E.totalH)*.00165);if(w(!1)', 'se=Math.max(2.1,Math.max(E.totalW,E.totalH)*.00165)*Math.max(1,1.3/(O.aspect||1.3));if(w(!1)', '3D: görünüş düğmeleri dar alana sığar')
# 7) Maliyet'te "-0,00 €": yuvarlanınca sıfır olan eksi tutar artık "0,00"
subL('c=(i*o).toLocaleString(Sv[e]??"tr-TR",{minimumFractionDigits:r,maximumFractionDigits:r})',
     'c=(Math.abs(i*o)<.5*Math.pow(10,-r)?0:i*o).toLocaleString(Sv[e]??"tr-TR",{minimumFractionDigits:r,maximumFractionDigits:r})', 'para: -0,00 yok')


# ---- v13.206 Feet (kullanıcı 16.12: "inch var ama feet yok, tamamen diğer ölçü birimleri gibi birebir entegre feet koy"):
# birim "ft" = ABD birimi (inç gibi: alan ft², ağırlık lb, U-factor, SHGC/VT); uzunluklar ft-in (5'-3 1/2", 12 inçten küçükse 7 5/8").
# Programın her inç denetimi feet'i de kapsar; giriş kutusu feet okur (OZKV.inchParse → ftParse). Hesap / kayıt / fiyat mm.
subL('function Ax(i,e){const t=i.trim()', 'function Ax(i,e){if(e==="ft"&&window.OZKV&&OZKV.inchParse){const __f=OZKV.inchParse(i);return __f===""||!Number.isFinite(__f)||__f<=0?null:Math.round(__f*1e4)/1e4}const t=i.trim()', 'feet: giriş kutusu feet okur')
subL('R=e==="in"?"in":e,C=e==="in"?"Örn: 39 3/8"', 'R=e==="ft"?"ft":e==="in"?"in":e,C=e==="ft"?"Örn: 5\'-3 1/2\\"":e==="in"?"Örn: 39 3/8"', 'feet: kutu birimi + örnek')
sub(E('["mm","cm","in"].map(P=>'), lambda m: '["mm","cm","in","ft"].map(P=>', 'feet: birim düğmesi', 2)
sub(E('children:P==="in"?"İnç":P},P))'), lambda m: 'children:P==="in"?"İnç":P==="ft"?"ft":P},P))', 'feet: birim düğmesi yazısı', 2)
_n = len(re.findall(r'([\w$.]+)==="in"(?!\?"İnç")', js))
js = re.sub(r'([\w$.]+)==="in"(?!\?"İnç")', r'(\1==="in"||\1==="ft")', js)
print(f'  ✓ feet: inç denetimleri feet de kapsar ({_n})')
if _n < 15: sys.exit('feet: inç denetimi sayısı beklenenden az')

# ------------------------------------------------------------ birleştir
out = html[:i0] + js + html[j0:]
out = re.sub(r'<title>[^<]*</title>', '<title>Vinesso CAD 6.2</title>', out, count=1)
viewer_js = (GOR / 'vendor' / 'ozk3.min.js').read_text(encoding='utf-8')
if '</script' in viewer_js.lower() or '<!--' in viewer_js:
    sys.exit('görüntüleyici paketinde </script var')
if '<!--' in ozkv or '</script' in ozkv.lower():
    sys.exit('ozk-visual.js içinde <!-- veya </script var')
xl_js = (GOR / 'ozk-xl.js').read_text(encoding='utf-8')
uretim_js = (GOR / 'ozk-uretim.js').read_text(encoding='utf-8')
excel_model = (ROOT / 'v6' / 'excel' / 'model.json').read_text(encoding='utf-8')
if uretim_js.count('var M = __OZK_EXCEL__') != 1:
    sys.exit('ozk-uretim.js: Excel modeli yeri bulunamadı')
uretim_js = uretim_js.replace('var M = __OZK_EXCEL__', 'var M = ' + excel_model.replace('</', '<\\/'))
sema_js = (GOR / 'ozk-sema.js').read_text(encoding='utf-8')
saha_js = (GOR / 'ozk-saha.js').read_text(encoding='utf-8')  # v13.172 Vinesso Saha (telefon / tablet)
saha_css = (GOR / 'ozk-saha.css').read_text(encoding='utf-8')
for _nm, _t in (('ozk-xl.js', xl_js), ('ozk-uretim.js', uretim_js), ('ozk-sema.js', sema_js), ('ozk-saha.js', saha_js), ('ozk-saha.css', saha_css)):
    if '</script' in _t.lower() or '<!--' in _t:
        sys.exit(f'{_nm} içinde </script veya <!-- var')
ai_js = (GOR / 'vendor' / 'ozkai.min.js').read_text(encoding='utf-8')
if '</script' in ai_js.lower() or '<!--' in ai_js:
    sys.exit('AI paketinde </script veya <!-- var')
inject = f'<style id="ozk-theme">\n{theme_css}\n</style>\n<style id="ozk-saha-css">\n{saha_css}\n</style>\n<script type="text/plain" id="ozk3-src">{viewer_js}</script>\n<script type="text/plain" id="ozkai-src">{ai_js}</script>\n<script>\n{ozkv}\n</script>\n<script>\n{xl_js}\n{uretim_js}\n{sema_js}\n{saha_js}\n</script>\n'
k = out.index(MOD_OPEN)
out = out[:k] + inject + out[k:]
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(out, encoding='utf-8')
print(f'\n→ {OUT.relative_to(ROOT)}  ({len(out) / 1024 / 1024:.2f} MB)')

# v13.152 online teklif linki 3D sayfası: müşteri 3D uygulaması (ozk-visual.js /*<c3d>*/ … /*</c3d>*/) + açılış betiği → release/teklif3d.js
# (OIE'de assets/teklif3d/ altına kopyalanır; sayfa CSP 'self' ile yalnız bu dosyayı ve ozk3.min.js'yi çalıştırır)
_c3d_a, _c3d_b = ozkv.find('/*<c3d>*/'), ozkv.find('/*</c3d>*/')
if _c3d_a < 0 or _c3d_b < _c3d_a:
    sys.exit('ozk-visual.js: c3d bölümü bulunamadı')
C3D_BOOT = r'''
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
'''
c3d_js = '/* Vinesso CAD · müşteri 3D (online teklif linki) — otomatik üretilir: v6/build.py */\n' + ozkv[_c3d_a:_c3d_b] + C3D_BOOT
(OUT.parent / 'teklif3d.js').write_text(c3d_js, encoding='utf-8')
print(f'→ release/teklif3d.js  ({len(c3d_js) / 1024:.0f} KB)')
