# Dört Kese

Telefonda tek kişinin kullanması için yazılmış Türkçe para defteri: hesaplar ve kartlar, harcama ve gelir, düzenli ödemeler, bütçe, hedefler, yatırım. Bankaya bağlanmaz, piyasa fiyatı çekmez, bildirim göndermez; yalnız yazılanları bilir.

Uygulama: <https://epope26.github.io/dort-kesee/>

Kayıtlar adım adım ya da **Söyle** düğmesiyle tek cümlede yazılır: "Dün market 450 lira, nakit". Cümle telefonun içinde kurallarla çözülür (`say.js`); uygulama mikrofonu dinlemez, sesi yazıya telefonun kendi klavyesi çevirir.

Ay sonunda **ay özeti** çıkar: harcamalar yeme içme, market, giyim, kozmetik, tatil, seyahat gibi dallara ayrılır, dalın içinde yer yer gösterilir ve önceki ayla karşılaştırılır. İstatistik'ten her an bakılabilir.

## Ana ekrana ekleme

- **iPhone:** sayfayı Safari'de aç, Paylaş'a dokun, "Ana Ekrana Ekle"yi seç, "Ekle"ye dokun.
- **Android:** sayfayı Chrome'da aç, "Ana ekrana yükle"ye dokun.

Simgeden açılınca kendi penceresinde, bağlantısız da çalışır. Uygulama telefonda saklanan dosyalardan açılır, ağı beklemez; yeni sürüm arkada iner.

## Kayıtlar nerede durur

Yalnız o cihazda, ana ekrandaki uygulamanın ya da tarayıcının kendi belleğinde. Hiçbir sunucuya gönderilmez, cihazlar arasında eşitlenmez. Ayarlar'dan yedek alınır ve geri yüklenir. Bu depoda kimsenin kaydı yoktur.

Kayıtlar başka bir kopyadan taşınırken sıkıştırılıp bağlantının `#` bölümüne konur (`carry.js`, `home.js`). Tarayıcı bu bölümü sunucuya göndermez; içinde kayıtlar olduğu için böyle bir bağlantı yine de paylaşılmamalıdır.

Ekrandaki getiri, enflasyon ve gidişat oranları kullanıcının yazdığı varsayımlardır; tahmin ya da yatırım tavsiyesi değildir.

## Logolar

Bankaların, yemek kartlarının, aboneliklerin ve mağazaların işaretleri yazılan addan bulunur (`logos.js`) ve kullanıcı kendi hesabını tanısın diye gösterilir. Adlar ve logolar sahiplerinindir; bu uygulamanın o kuruluşlarla bir ilgisi yoktur. Hepsi uygulamanın içindedir, dışarıdan bir şey yüklenmez.

İki tür işaret vardır:

- **Resmî simgeler:** kuruluşların mağaza sayfalarındaki uygulama simgeleri ile kendi sitelerindeki simgeler. Küçültülüp tek resimde toplandı: `icons/logolar.webp`. Bu resim gelmezse simgenin yerinde adın ilk harfi görünür.
- **Çizimler:** açık simge takımlarından alınıp küçültülen, bazılarının rengi değiştirilen çizimler; `logos.js` içindedir. Multinet kartındaki işaret resmî simgenin ölçülerine göre yeniden çizildi. Dondurmacı külahı bu uygulama için çizildi, bir işletmenin logosu değildir.

Çizimlerin kaynakları:

- [Simple Icons](https://github.com/simple-icons/simple-icons) ve [SVG Logos](https://github.com/gilbarbara/logos), CC0 1.0
- [Arcticons](https://github.com/Arcticons-Team/Arcticons), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); ondan uyarlanan çizimler aynı lisansla paylaşılır
- [selfh.st/icons](https://github.com/selfhst/icons), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- [theSVG](https://github.com/glincker/thesvg), [Custom Brand Icons](https://github.com/elax46/custom-brand-icons) ve npm'deki `gurmepos` paketinin banka görselleri, MIT

Bunlar markalar üzerinde hak vermez, yalnızca çizimlerin lisansıdır; metinleri `icons/LISANSLAR.txt` içindedir. Logosu bulunmayan adlar kategorilerinin simgesiyle görünür.

## Çalıştırma

Derleme ve bağımlılık yok; klasörü bir web sunucusuyla açmak yeter:

    python3 -m http.server 8080

Bir dosya değişince `sw.js` içindeki `CACHE` ile `app.js` içindeki `kit.version` sayısı birlikte artırılır.

Yazı tipi [Inter](https://rsms.me/inter/), SIL Open Font License 1.1 (`fonts/LICENSE.txt`). Marka logoları dışındaki çizimler bu uygulama için yapıldı.
