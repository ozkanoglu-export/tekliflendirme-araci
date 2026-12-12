# Vinesso Saha · Android

Telefon / tablet için Vinesso CAD uygulaması (v13.172). Uygulama `https://oie.ozkanoglu.com.tr/saha/` adresini tam ekran açar;
giriş, yetki, çizim motoru ve fiyat hesabı ERP ile **aynıdır** (uygulama fiyat hesaplamaz). İnternetsiz çalışma sayfanın
kendisinde (service worker + IndexedDB, `ozkanoglu-oie/saha/`). Yerel köprü `SahaNative` yalnız: yazdır / PDF (Android yazdırma
ekranı), dosyayı İndirilenler › Vinesso'ya kaydet. Dış bağlantılar (WhatsApp, e-posta, online teklif linki) telefonun kendi
uygulamasında açılır. Güncelleme: açılışta `/android/saha.json` okunur, yeni `versionCode` varsa sorar.

## Derleme
```
ANDROID_HOME=<sdk> ./gradlew assembleDebug      # deneme (debug imzalı)
./gradlew assembleRelease                        # kalıcı sürüm (keystore.properties varsa imzalı)
```
`keystore.properties` (storeFile, storePassword, keyAlias, keyPassword) ve `.jks` **yalnız imzalayan bilgisayarda** durur,
repoya girmez (`.gitignore`). OIE uygulamasının anahtarı da kullanılabilir.

## Yayın
APK → `ozkanoglu-oie/android/VinessoSaha.apk`, sürüm → `ozkanoglu-oie/android/saha.json`
(`{"versionName","versionCode","apk":"/android/VinessoSaha.apk","notes"}`); indirme sayfası `/android/saha.html`.
Her yeni sürümde `app/build.gradle.kts` içindeki `versionCode` artırılır.

**Not:** 1.0.0 (versionCode 1) bulutta debug anahtarıyla imzalandı (deneme). Kalıcı anahtarla imzalanan ilk sürüme geçerken
Android imza farkı yüzünden bir kez kaldırıp kurmak gerekir — önce uygulamada bekleyen kayıt kalmadığına bakın
(üst çubuk "Kaydedildi").
