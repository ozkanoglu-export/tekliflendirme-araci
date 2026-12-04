# Fabrika kesim Excel'leri → Vinesso üretim föyü

Bu serilerde kesim listesi, cam net ölçüleri ve bar optimizasyonu fabrika Excel'inden hesaplanır (kullanıcı kararı 04.12.2026):
ADOPEN 770 Thermo Slide · ADOPEN 880 Hebeschiebe (HBSB) · REHAU SYNEGO HST (Siegenia) · REHAU SYNEGO SLIDE (Roto) · REHAU INOVA.
Diğer bütün doğramalar Vinesso'nun kendi hesabıyla kalır. Fiyat / teklif hesabı bu dosyaları KULLANMAZ.

- `kaynak/` — kullanıcının verdiği Excel'ler. 770'te `Şema A Normal O.K!L27` kullanıcı isteğiyle `=I4-125` (eskisi `=I4-84`).
- `model.py` — hücreleri (değer + formül) bağımlılık zinciriyle çıkarır → `model.json` (build.py gömer).
  SYNEGO SLIDE "ROTO - A mit KC" sayfasındaki kopuk `#REF!` başvuruları `AUSWAHL!$J$33` (kaynak payı) ile onarılır.
- Hesap motoru `v6/gorsel/ozk-xl.js`, okuyucu + iş emri `v6/gorsel/ozk-uretim.js`.
- Excel değişirse: `cd v6/excel && python3 model.py` → `python3 v6/build.py`.

Doğrulama: motor her sayfada LibreOffice ile karşılaştırıldı (16.201 hücre; farklar yalnız bilinçli düzeltmeler);
Vinesso'dan indirilen "Fabrika Excel'i" dosyaları LibreOffice'te yeniden hesaplanınca 0 fark.
