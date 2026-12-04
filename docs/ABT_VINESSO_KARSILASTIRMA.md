# ABT ↔ Vinesso karşılaştırması

Başlangıç: 04.12.2026. Durum: 1. tur (tek örnek teklif).

## Kaynak
- ABT örneği: Drive › "Birim Fiyatlar - Rehau Pencereler Kadir Bey - Almanya.pdf" (Teklif 1901, 19.11.2026, Çizim Yapan: ABT).
- Vinesso: aynı iki poz bire bir kuruldu:
  - Poz 1-A: 1140×1370 tek kanat çift açılım + gizli kutu panjur 300×300.
  - Poz 2-A: 820×720 tek kanat çift açılım, 2 adet, satina üçlü cam.
  - Ortak: REHAU SYNEGO 80, antrasit, Roto güvenlikli donanım.
- ABT'nin model kütüphanesi (şekil / poz listesi) elimizde YOK. Tam liste için ABT model ekranlarının ekran görüntüleri ya da farklı tipte ABT PDF'leri gerekiyor.

## Kalem kalem (aynı girdi)
| Kalem | ABT | Vinesso | Fark |
|---|---|---|---|
| Kasa 72 MD (stok kodu ABT 72SN153000500000.302 / Vinesso 1537625) | 11,26 mt × 24,29 = 273,51 € | 11,25 mt × 24,29 = 273,31 € | 0,01 mt (kaynak payı yuvarlaması) |
| Kanat Z59 | 10,34 mt × 24,76 = 256,02 € | 10,34 mt × 24,76 = 256,02 € | yok |
| Cam SN4164TP146SN | 1,10 m² × 101,00 | 1,10 m² × 108,07 | m² aynı; fiyat +%7 (C1 cam zammı, bilerek) |
| Cam CF4164164ST (satina) | 0,64 m² × 106,13 | 0,64 m² × 113,56 | m² aynı; +%7 |
| Donanım AKS91001217 (Roto çift açılım güvenlikli) | 3 × 70,56 = 211,68 € | 3 × 70,56 = 211,68 € | yok |
| Gizli kutu panjur | 1,56 m² × 140 = 218,40 € | 1,5618 m² × 140 = 218,65 € | ABT m²'yi 2 haneye yuvarlayıp çarpıyor |
| Silikon / PU köpük / sıva tamiratı | 0 € satırlar | yok | yalnız liste farkı |
| **Mal toplamı** | **1.138,63 €** | **1.151,74 €** | Cam zammı hariç fark 0,05 € |
| Ambalaj | 22,40 €/m² × 2,74 m² = 61,38 € | 46,27 € (+ palet, navlun ayrı) | Hesap yöntemi farklı |
| Poz birim fiyatı | 640,33 / 249,15 | 647,95 / 251,90 | Yalnız cam zammı |
| Uw | 0,67 / 0,81 | 0,74 / 0,85 | Vinesso EN ISO 10077 (Ψg 0,040 sıcak kenar); ABT formülü belirsiz |

**Sonuç:** Fiyat motoru ABT ile aynı mantıkta. Profil metrajı, cam m²'si, donanım adedi ve panjur m²'si birebir tutuyor. Farkların tamamı cam zammından, yuvarlamadan ya da ambalaj formülünden geliyor.

## Vinesso'da eksik / farklı olanlar (bu örnekten)
1. Panjur lameli: ABT "Alusel SL-41 Delikli"; Vinesso'da yalnız 39 N / 39 NP / 55 N / 55 NP var.
2. Panjur m² yuvarlaması ABT'de 2 hane.
3. Ambalaj ABT'de pencere m²'si × 22,40 €.
4. ABT 0 € sarf satırları (silikon, köpük, sıva) listeye yazıyor.
5. Uw yöntemi farklı.

## ABT'nin hatası (Vinesso'da yok)
- Teknik detay metni sabit şablon: "SYNEGO MD 70 mm, 5 odacık, Uw 1,3, Ug 1,1, çift cam, iç/dış siyah". Teklifteki pozlar ise 80 mm, üçlü cam (Ug 0,5) ve antrasit.
- Vinesso bu bilgiyi seçilen seri, cam ve renkten üretir.

## Sıradaki
- ABT model kütüphanesi: her ABT modeli → Vinesso şablonu / seri / şema eşlemesi.
- Her eşleme için "aynı girdi → aynı kalemler" testi.
- Fiyat kuralına dokunulmaz. Yuvarlama / ambalaj farkları yalnız kullanıcı onayıyla seçenek olarak eklenir.
