/* Dört Kese: gruplar, kategoriler ve bilinen adlar. Saf veri ile arama; ekrana dokunmaz.
   Kullanıcının kendi grup ve kategorileri `cats` belgesindedir: { g:{ kimlik:{ n ad, c renk, i simge, o sıra } }, x:{ kimlik:{ n, g grup, i simge, t } } } */
(function (root) {
  'use strict';

  /* [kimlik, ad, renk, simge]; renkler üzerinde beyaz simge okunur. */
  const GROUPS = [
    ['abone', 'Abonelikler', '#7a4fd0', 'again'], ['ev', 'Konut', '#96650f', 'home'], ['market', 'Market', '#12836c', 'cart'],
    ['yemek', 'Yeme içme', '#bf4a2a', 'meal'], ['ulasim', 'Ulaşım', '#1f5fae', 'car'], ['saglik', 'Sağlık', '#bd2f5b', 'heart'],
    ['alis', 'Alışveriş', '#a63f94', 'bag'], ['eglence', 'Eğlence ve kültür', '#a8560c', 'ticket'], ['seyahat', 'Seyahat', '#22799a', 'plane'],
    ['egitim', 'Eğitim', '#4a63c7', 'cap'], ['meslek', 'Meslek', '#3f5a6b', 'case'], ['aile', 'Aile', '#557d24', 'baby'],
    ['banka', 'Banka ve vergi', '#8f2f2f', 'bank'], ['diger', 'Diğer', '#5c6b75', 'box'], ['gelir', 'Gelir', '#1d7a41', 'cash'],
  ];
  /* grup: [kimlik, ad, simge]; aynı grubun içinde en olağandan başlar. */
  const CATS = {
    ev: [['kira', 'Kira', 'home'], ['elektrik', 'Elektrik', 'bolt'], ['gaz', 'Doğal gaz', 'flame'], ['su', 'Su', 'drop'], ['internet', 'İnternet', 'wifi'], ['aidat', 'Aidat', 'doc'],
      ['fatura', 'Diğer fatura', 'doc'], ['konutkredi', 'Konut kredisi', 'bank'], ['dask', 'Konut sigortası', 'shield'], ['tadilat', 'Tamir ve tadilat', 'tool'], ['esya', 'Ev eşyası', 'sofa'], ['temizlik', 'Temizlik', 'spray']],
    market: [['market', 'Market', 'cart'], ['manav', 'Manav ve pazar', 'apple'], ['bakim', 'Kişisel bakım', 'spark']],
    yemek: [['restoran', 'Restoran', 'meal'], ['kafe', 'Kafe', 'cup'], ['paket', 'Paket servis', 'scooter'], ['yemekhane', 'İş yemeği', 'tray']],
    ulasim: [['yakit', 'Yakıt', 'fuel'], ['toplu', 'Toplu taşıma', 'bus'], ['taksi', 'Taksi', 'car'], ['otopark', 'Otopark ve HGS', 'park'], ['aracbakim', 'Araç bakımı', 'tool'],
      ['kasko', 'Araç sigortası', 'shield'], ['aracredi', 'Taşıt kredisi', 'car'], ['mtv', 'MTV ve muayene', 'doc']],
    abone: [['telefon', 'Telefon hattı', 'phone'], ['yayin', 'Dizi, film, video', 'play'], ['muzik', 'Müzik', 'note'], ['uygulama', 'Uygulama ve bulut', 'cloud'], ['yapayzeka', 'Yapay zekâ', 'spark'], ['uyelik', 'Üyelik', 'star']],
    saglik: [['doktor', 'Muayene', 'steth'], ['eczane', 'Eczane', 'pill'], ['dis', 'Diş', 'tooth'], ['gozluk', 'Gözlük ve lens', 'glasses'], ['sagliksig', 'Sağlık sigortası', 'shield']],
    alis: [['giyim', 'Giyim', 'shirt'], ['elektronik', 'Elektronik', 'laptop'], ['netalis', 'İnternet alışverişi', 'bag'], ['hediye', 'Hediye', 'gift'], ['kozmetik', 'Kozmetik', 'spray']],
    eglence: [['sinema', 'Sinema ve konser', 'ticket'], ['kitap', 'Kitap', 'book'], ['spor', 'Spor', 'gym'], ['oyun', 'Oyun', 'game'], ['hobi', 'Hobi', 'brush'], ['sans', 'Şans oyunu', 'dice']],
    seyahat: [['ucak', 'Uçak bileti', 'plane'], ['otel', 'Konaklama', 'bed'], ['otobus', 'Otobüs ve tren', 'bus'], ['tur', 'Tur ve gezi', 'map']],
    egitim: [['okul', 'Okul ücreti', 'cap'], ['kurs', 'Kurs', 'board'], ['kirtasiye', 'Kırtasiye', 'pen'], ['sinav', 'Sınav ücreti', 'doc'], ['yurt', 'Yurt', 'bed']],
    meslek: [['oda', 'Oda aidatı', 'star'], ['kongre', 'Kongre', 'mic'], ['yayinm', 'Mesleki yayın', 'book'], ['malzeme', 'Malzeme', 'box'], ['mesleksig', 'Meslek sigortası', 'shield']],
    aile: [['cocuk', 'Çocuk', 'baby'], ['evcil', 'Evcil hayvan', 'paw'], ['harclik', 'Harçlık', 'cash'], ['bakici', 'Bakıcı', 'heart']],
    banka: [['kartucret', 'Kart aidatı', 'credit'], ['faiz', 'Faiz ve gecikme', 'percent'], ['havale', 'Havale ücreti', 'swap'], ['ihtiyac', 'İhtiyaç kredisi', 'bank'], ['ogrenim', 'Öğrenim kredisi', 'cap'], ['vergi', 'Vergi', 'bank'], ['ceza', 'Ceza', 'warn'], ['sgk', 'SGK ve Bağ-Kur', 'shield'], ['borc', 'Kişiye borç', 'people']],
    diger: [['bagis', 'Bağış', 'heart'], ['diger', 'Diğer', 'box']],
    gelir: [['maas', 'Maaş', 'cash'], ['prim', 'Prim ve ikramiye', 'star'], ['nobet', 'Nöbet ve ek ödeme', 'clock'], ['ekis', 'Ek iş', 'case'], ['serbest', 'Serbest çalışma', 'laptop'], ['yemekk', 'Yemek kartı', 'meal'],
      ['kirag', 'Kira geliri', 'home'], ['faizg', 'Faiz ve kâr payı', 'percent'], ['yatirimg', 'Yatırım geliri', 'grow'], ['satis', 'Eşya satışı', 'tag'], ['iade', 'İade', 'undo'], ['geri', 'Geri ödeme', 'people'],
      ['hediyeg', 'Hediye', 'gift'], ['burs', 'Burs ve yardım', 'cap'], ['emekli', 'Emekli maaşı', 'cash'], ['digerg', 'Diğer gelir', 'box']],
  };
  /* Yazmaya başlayınca önerilen adlar: [ad, kategori]. Logolar logos.js'te; logosu olmayanda kategorinin simgesi görünür. */
  const BRANDS = [
    ['YouTube Premium', 'yayin'], ['Netflix', 'yayin'], ['Amazon Prime', 'uyelik'], ['Disney+', 'yayin'], ['Exxen', 'yayin'], ['TOD', 'yayin'], ['Gain', 'yayin'], ['HBO Max', 'yayin'], ['MUBI', 'yayin'], ['Tabii', 'yayin'], ['Prime Video', 'yayin'], ['Apple TV+', 'yayin'], ['Paramount+', 'yayin'], ['Crunchyroll', 'yayin'], ['Twitch', 'yayin'],
    ['Spotify', 'muzik'], ['Apple Music', 'muzik'], ['YouTube Music', 'muzik'], ['Fizy', 'muzik'], ['Deezer', 'muzik'], ['Tidal', 'muzik'],
    ['Apple', 'uygulama'], ['iCloud', 'uygulama'], ['Google One', 'uygulama'], ['Microsoft 365', 'uygulama'], ['Adobe', 'uygulama'], ['Canva', 'uygulama'], ['Dropbox', 'uygulama'],
    ['Google', 'uygulama'], ['Microsoft', 'uygulama'], ['GitHub', 'uygulama'], ['Notion', 'uygulama'], ['Zoom', 'uygulama'], ['Slack', 'uygulama'], ['Figma', 'uygulama'], ['DeepL', 'uygulama'], ['Grammarly', 'uygulama'], ['LinkedIn Premium', 'uygulama'], ['Telegram Premium', 'uygulama'], ['Discord Nitro', 'uygulama'], ['X Premium', 'uygulama'], ['NordVPN', 'uygulama'], ['ExpressVPN', 'uygulama'], ['1Password', 'uygulama'], ['Bitwarden', 'uygulama'], ['Todoist', 'uygulama'], ['Evernote', 'uygulama'], ['TradingView', 'uygulama'], ['Patreon', 'uyelik'], ['Substack', 'uyelik'], ['Tinder', 'uyelik'],
    ['Claude', 'yapayzeka'], ['ChatGPT', 'yapayzeka'], ['Gemini', 'yapayzeka'], ['Perplexity', 'yapayzeka'], ['Cursor', 'yapayzeka'],
    ['Vodafone', 'telefon'], ['Turkcell', 'telefon'], ['Türk Telekom', 'telefon'], ['Superonline', 'internet'], ['TurkNet', 'internet'], ['D-Smart', 'yayin'], ['Digiturk', 'yayin'], ['TV+', 'yayin'], ['beIN CONNECT', 'yayin'], ['Tivibu', 'yayin'], ['puhutv', 'yayin'],
    ['Migros', 'market'], ['BİM', 'market'], ['A101', 'market'], ['ŞOK', 'market'], ['CarrefourSA', 'market'], ['File', 'market'], ['Metro Market', 'market'], ['Getir', 'market'], ['Macrocenter', 'market'], ['Tarım Kredi', 'market'], ['Bizim Toptan', 'market'], ['Özdilek', 'market'],
    ['Yemeksepeti', 'paket'], ['Trendyol Yemek', 'paket'], ['Trendyol Go', 'paket'], ['Tıkla Gelsin', 'paket'], ['Getir Yemek', 'paket'], ['Uber Eats', 'paket'],
    ['Starbucks', 'kafe'], ['Kahve Dünyası', 'kafe'], ['Espressolab', 'kafe'], ['Simit Sarayı', 'kafe'], ['Mado', 'kafe'], ["Gloria Jean's", 'kafe'], ['Caffè Nero', 'kafe'], ['Coffy', 'kafe'],
    ["McDonald's", 'restoran'], ['Burger King', 'restoran'], ["Domino's", 'restoran'], ['Köfteci Yusuf', 'restoran'], ['Popeyes', 'restoran'], ['KFC', 'restoran'],
    ['Trendyol', 'netalis'], ['Hepsiburada', 'netalis'], ['Amazon', 'netalis'], ['n11', 'netalis'], ['PttAVM', 'netalis'], ['Temu', 'netalis'], ['AliExpress', 'netalis'], ['Sahibinden', 'netalis'],
    ['LC Waikiki', 'giyim'], ['Zara', 'giyim'], ['H&M', 'giyim'], ['DeFacto', 'giyim'], ['Mavi', 'giyim'], ['Koton', 'giyim'], ['Boyner', 'giyim'], ['Penti', 'giyim'], ['FLO', 'giyim'], ['Beymen', 'giyim'], ['Vakko', 'giyim'], ['İpekyol', 'giyim'], ['Decathlon', 'spor'], ['Nike', 'giyim'], ['Adidas', 'giyim'], ['Puma', 'giyim'],
    ['MediaMarkt', 'elektronik'], ['Teknosa', 'elektronik'], ['Vatan Bilgisayar', 'elektronik'], ['Samsung', 'elektronik'], ['Xiaomi', 'elektronik'], ['IKEA', 'esya'], ['Karaca', 'esya'], ['Madame Coco', 'esya'], ['Evidea', 'esya'], ['Vivense', 'esya'], ['Bellona', 'esya'], ['İstikbal', 'esya'], ['Arçelik', 'elektronik'], ['Beko', 'elektronik'], ['Vestel', 'elektronik'], ['Koçtaş', 'tadilat'], ['Bauhaus', 'tadilat'], ['English Home', 'esya'],
    ['Watsons', 'kozmetik'], ['Gratis', 'kozmetik'], ['Rossmann', 'kozmetik'], ['Sephora', 'kozmetik'], ['EVE Shop', 'kozmetik'], ['Çiçeksepeti', 'hediye'], ['ebebek', 'cocuk'], ['Toyzz Shop', 'cocuk'], ['Petlebi', 'evcil'], ['Temizmama', 'evcil'], ['Kolaymama', 'evcil'],
    ['Shell', 'yakit'], ['Opet', 'yakit'], ['Petrol Ofisi', 'yakit'], ['BP', 'yakit'], ['TotalEnergies', 'yakit'], ['Aytemiz', 'yakit'], ['ZES', 'yakit'], ['Trugo', 'yakit'], ['Eşarj', 'yakit'],
    ['İstanbulkart', 'toplu'], ['İzmirim Kart', 'toplu'], ['Başkentkart', 'toplu'], ['Metro İstanbul', 'toplu'], ['Havaist', 'toplu'], ['BiTaksi', 'taksi'], ['Uber', 'taksi'], ['Martı', 'toplu'], ['HGS', 'otopark'], ['İSPARK', 'otopark'],
    ['Türk Hava Yolları', 'ucak'], ['Pegasus', 'ucak'], ['AJet', 'ucak'], ['SunExpress', 'ucak'], ['Enuygun', 'ucak'], ['Obilet', 'otobus'], ['TCDD', 'otobus'], ['Kamil Koç', 'otobus'], ['Pamukkale Turizm', 'otobus'], ['Metro Turizm', 'otobus'], ['Booking', 'otel'], ['Airbnb', 'otel'], ['Hilton', 'otel'], ['Marriott', 'otel'], ['Tripadvisor', 'tur'], ['Etstur', 'tur'], ['Jolly', 'tur'], ['Tatilsepeti', 'tur'], ['Setur', 'tur'], ['Tatilbudur', 'tur'], ['Avis', 'tur'], ['Garenta', 'tur'], ['Enterprise', 'tur'], ['Yolcu360', 'tur'], ['TikTak', 'tur'],
    ['D&R', 'kitap'], ['Kitapyurdu', 'kitap'], ['İdefix', 'kitap'], ['BKM Kitap', 'kitap'], ['Nadir Kitap', 'kitap'], ['Storytel', 'kitap'], ['Audible', 'kitap'], ['Biletix', 'sinema'], ['Passo', 'sinema'], ['Biletinial', 'sinema'], ['Cineverse', 'sinema'], ['Steam', 'oyun'], ['PlayStation Plus', 'oyun'], ['Xbox Game Pass', 'oyun'], ['Epic Games', 'oyun'], ['Nintendo', 'oyun'], ['Roblox', 'oyun'], ['Riot Games', 'oyun'],
    ['MACFit', 'spor'], ['Strava', 'spor'], ['Multinet', 'yemekk'], ['Pluxee', 'yemekk'], ['Edenred', 'yemekk'], ['Setcard', 'yemekk'], ['Metropol', 'yemekk'], ['TokenFlex', 'yemekk'],
    ['İGDAŞ', 'gaz'], ['İSKİ', 'su'], ['İZSU', 'su'], ['Enerjisa', 'elektrik'], ['CK Enerji', 'elektrik'], ['Gediz Elektrik', 'elektrik'], ['Aydem', 'elektrik'], ['Aksa Doğalgaz', 'gaz'], ['İzmirgaz', 'gaz'],
    ['Udemy', 'kurs'], ['Coursera', 'kurs'], ['Duolingo', 'kurs'], ['Skillshare', 'kurs'], ['UpToDate', 'yayinm'], ['Milli Piyango', 'sans'], ['Kızılay', 'bagis'],
  ];
  /* Hesap açarken önerilen adlar: [ad, kart rengi]. */
  const BANKS = [['Ziraat Bankası', 2], ['İş Bankası', 3], ['Garanti BBVA', 1], ['Akbank', 2], ['Yapı Kredi', 3], ['Halkbank', 9], ['VakıfBank', 4], ['QNB', 6], ['DenizBank', 3], ['TEB', 1], ['Enpara', 0], ['Kuveyt Türk', 1], ['Türkiye Finans', 9], ['Albaraka', 5], ['ING', 4], ['Papara', 8], ['Şekerbank', 9], ['Fibabanka', 3], ['HSBC', 2], ['Ziraat Katılım', 2], ['Odeabank', 4], ['Tosla', 2], ['Param', 8], ['Vakıf Katılım', 3], ['Emlak Katılım', 5], ['Anadolubank', 3], ['Burgan Bank', 0], ['N Kolay', 3], ['Hayat Finans', 9], ['getirfinans', 8], ['Paycell', 3], ['ininal', 0]];
  const MEALS = [['Multinet', 8], ['Pluxee', 9], ['Edenred', 2], ['Setcard', 4], ['Metropol', 3], ['TokenFlex', 1]];

  /* Aramada büyük küçük harf ve Türkçe işaretler fark etmesin: 'İCloud', 'icloud' ve 'Icloud' aynıdır. */
  const FOLD = { ı: 'i', ş: 's', ç: 'c', ğ: 'g', ü: 'u', ö: 'o', â: 'a', î: 'i', û: 'u', é: 'e' };
  const fold = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/[ışçğüöâîûé]/g, (c) => FOLD[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+&]+/g, ' ').trim();
  const brandKeys = BRANDS.map(([n]) => fold(n));
  /* Adın kendisi ya da başı bilinen bir adsa onu verir: 'YouTube' -> YouTube Premium. */
  function brandOf(name) {
    const k = fold(name);
    if (k.length < 2) return null;
    let i = brandKeys.indexOf(k);
    if (i < 0) i = brandKeys.findIndex((b) => k.startsWith(b + ' '));
    if (i < 0 && k.length > 3) i = brandKeys.findIndex((b) => b.startsWith(k + ' '));
    return i < 0 ? null : { n: BRANDS[i][0], ct: BRANDS[i][1] };
  }

  /* Hazır olanlarla kullanıcının ekledikleri tek tabloda: groups, cats (sıralı) ve kimlikten bulmak için group, cat. */
  function table(doc) {
    const t = { groups: [], cats: [], group: {}, cat: {} };
    const addG = (g) => { t.group[g.id] = g; t.groups.push(g); };
    const addC = (c) => { t.cat[c.id] = c; t.cats.push(c); };
    for (const [id, n, c, i] of GROUPS) addG({ id, n, c, i });
    for (const [id, v] of Object.entries(doc?.g || {}).sort((a, b) => (a[1]?.o || 0) - (b[1]?.o || 0))) if (v && v.n && !t.group[id]) addG({ id, n: v.n, c: /^#[0-9a-f]{6}$/i.test(v.c) ? v.c : '#5c6b75', i: v.i || 'box', own: true });
    for (const [g, list] of Object.entries(CATS)) for (const [id, n, i] of list) addC({ id, n, i, g });
    for (const [id, v] of Object.entries(doc?.x || {}).sort((a, b) => (a[1]?.t || 0) - (b[1]?.t || 0))) if (v && v.n && !t.cat[id]) addC({ id, n: v.n, i: v.i || 'box', g: t.group[v.g] ? v.g : 'diger', own: true });
    return t;
  }

  /* Önceki sürümün kategori yazıları ve bir markayla karışabilen günlük sözler. */
  const OLD = {
    yakit: 'yakit', ulasim: 'toplu', saglik: 'doktor', fatura: 'fatura', ev: 'esya', kahve: 'kafe', eglence: 'sinema', bakim: 'bakim', gezi: 'tur', konser: 'sinema', sinema: 'sinema', tamir: 'tadilat', dugun: 'hediye', abonelik: 'uyelik',
    metro: 'toplu', metrobus: 'toplu', otobus: 'toplu', dolmus: 'toplu', minibus: 'toplu', vapur: 'toplu', tramvay: 'toplu', marmaray: 'toplu',
    'ek gelir': 'ekis', 'kira geliri': 'kirag', satis: 'satis', prim: 'prim', nobet: 'nobet', telif: 'serbest', 'yemek karti': 'yemekk',
  };
  const ready = table(null), byName = { out: {}, in: {} };
  for (const c of ready.cats) byName[c.g === 'gelir' ? 'in' : 'out'][fold(c.n)] = c.id;
  const BY_PURSE = { needs: 'fatura', wants: 'netalis', culture: 'kitap', extra: 'diger' };
  /* Yazıdan kategori: kategori adı, günlük söz ya da bilinen ad; bulunamazsa null. */
  function guess(text, side = 'out') {
    const k = fold(text), b = brandOf(text), ok = (id) => id && (ready.cat[id].g === 'gelir') === (side === 'in');
    if (!k) return null;
    return byName[side][k] || (ok(OLD[k]) && OLD[k]) || (b && ok(b.ct) && b.ct) || null;
  }
  const fromOld = (label, name, purse) => (/^(abonelik|fatura)$/.test(fold(label)) && guess(name)) || guess(label) || guess(name) || BY_PURSE[purse] || 'diger';
  const fromOldIncome = (name) => guess(name, 'in') || (fold(name).includes('maas') ? 'maas' : 'digerg');

  const api = { GROUPS, CATS, BRANDS, BANKS, MEALS, fold, brandOf, table, guess, fromOld, fromOldIncome };
  (root.DK ??= {}).cats = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
