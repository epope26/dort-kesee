/* Dört Kese: gruplar, kategoriler ve bilinen adlar. Saf veri ile arama; ekrana dokunmaz.
   Kullanıcının kendi grup ve kategorileri `cats` belgesindedir: { g:{ kimlik:{ n ad, c renk, i simge, o sıra } }, x:{ kimlik:{ n, g grup, i simge, t } } } */
(function (root) {
  'use strict';

  /* [kimlik, ad, renk, simge]; renkler üzerinde beyaz simge okunur. */
  const GROUPS = [
    ['abone', 'Abonelikler', '#7a4fd0', 'again'], ['ev', 'Konut', '#96650f', 'home'], ['market', 'Market', '#12836c', 'cart'],
    ['yemek', 'Yeme içme', '#bf4a2a', 'meal'], ['ulasim', 'Ulaşım', '#1f5fae', 'car'], ['saglik', 'Sağlık', '#bd2f5b', 'heart'],
    ['alis', 'Alışveriş', '#a63f94', 'bag'], ['giyim', 'Giyim', '#6a3d8b', 'shirt'], ['kozmetik', 'Kozmetik ve bakım', '#d6247f', 'lips'],
    ['eglence', 'Eğlence ve kültür', '#a8560c', 'ticket'], ['tatil', 'Tatil', '#1b3d9e', 'palm'], ['seyahat', 'Seyahat', '#22799a', 'plane'],
    ['egitim', 'Eğitim', '#4a63c7', 'cap'], ['meslek', 'Meslek', '#3f5a6b', 'case'], ['aile', 'Aile', '#557d24', 'baby'],
    ['banka', 'Banka ve vergi', '#8f2f2f', 'bank'], ['diger', 'Diğer', '#5c6b75', 'box'], ['gelir', 'Gelir', '#1d7a41', 'cash'],
  ];
  /* grup: [kimlik, ad, simge]; aynı grubun içinde en olağandan başlar. */
  const CATS = {
    ev: [['kira', 'Kira', 'home'], ['elektrik', 'Elektrik', 'bolt'], ['gaz', 'Doğal gaz', 'flame'], ['su', 'Su', 'drop'], ['internet', 'İnternet', 'wifi'], ['aidat', 'Aidat', 'doc'],
      ['fatura', 'Diğer fatura', 'doc'], ['konutkredi', 'Konut kredisi', 'bank'], ['dask', 'Konut sigortası', 'shield'], ['tadilat', 'Tamir ve tadilat', 'tool'], ['esya', 'Ev eşyası', 'sofa'], ['temizlik', 'Temizlik', 'spray']],
    market: [['market', 'Market', 'cart'], ['manav', 'Manav ve pazar', 'apple']],
    yemek: [['restoran', 'Restoran', 'meal'], ['kafe', 'Kafe', 'cup'], ['pastane', 'Pastane ve dondurma', 'cone'], ['paket', 'Paket servis', 'scooter'], ['yemekhane', 'İş yemeği', 'tray']],
    ulasim: [['yakit', 'Yakıt', 'fuel'], ['toplu', 'Toplu taşıma', 'bus'], ['taksi', 'Taksi', 'car'], ['otopark', 'Otopark ve HGS', 'park'], ['aracbakim', 'Araç bakımı', 'tool'],
      ['kasko', 'Araç sigortası', 'shield'], ['aracredi', 'Taşıt kredisi', 'car'], ['mtv', 'MTV ve muayene', 'doc']],
    abone: [['telefon', 'Telefon hattı', 'phone'], ['yayin', 'Dizi, film, video', 'play'], ['muzik', 'Müzik', 'note'], ['uygulama', 'Uygulama ve bulut', 'cloud'], ['yapayzeka', 'Yapay zekâ', 'spark'], ['uyelik', 'Üyelik', 'star']],
    saglik: [['doktor', 'Muayene', 'steth'], ['eczane', 'Eczane', 'pill'], ['dis', 'Diş', 'tooth'], ['gozluk', 'Gözlük ve lens', 'glasses'], ['sagliksig', 'Sağlık sigortası', 'shield']],
    alis: [['elektronik', 'Elektronik', 'laptop'], ['netalis', 'İnternet alışverişi', 'bag'], ['hediye', 'Hediye', 'gift']],
    giyim: [['giyim', 'Giyim', 'shirt'], ['ayakkabi', 'Ayakkabı ve çanta', 'shoe']],
    kozmetik: [['kozmetik', 'Kozmetik', 'lips'], ['bakim', 'Kişisel bakım', 'spark']],
    eglence: [['sinema', 'Sinema ve konser', 'ticket'], ['kitap', 'Kitap', 'book'], ['spor', 'Spor', 'gym'], ['oyun', 'Oyun', 'game'], ['hobi', 'Hobi', 'brush'], ['sans', 'Şans oyunu', 'dice']],
    tatil: [['tatil', 'Tatil', 'palm'], ['otel', 'Konaklama', 'bed'], ['tur', 'Tur ve gezi', 'map']],
    seyahat: [['seyahat', 'Seyahat', 'globe'], ['ucak', 'Uçak bileti', 'plane'], ['otobus', 'Otobüs ve tren', 'bus'], ['arackira', 'Araç kiralama', 'car'], ['vize', 'Vize ve pasaport', 'doc']],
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
    ['Starbucks', 'kafe'], ['Kahve Dünyası', 'kafe'], ['Espressolab', 'kafe'], ['Simit Sarayı', 'kafe'], ["Gloria Jean's", 'kafe'], ['Caffè Nero', 'kafe'], ['Coffy', 'kafe'],
    ['Mado', 'pastane'], ['Özsüt', 'pastane'], ['Karaköy Güllüoğlu', 'pastane'], ['Bolulu Hasan Usta', 'pastane'], ['Natural Dondurma Evi', 'pastane'], ['Liva Pastanesi', 'pastane'], ['Pelit Pastanesi', 'pastane'], ['Krispy Kreme', 'pastane'],
    ["McDonald's", 'restoran'], ['Burger King', 'restoran'], ["Domino's", 'restoran'], ['Köfteci Yusuf', 'restoran'], ['Popeyes', 'restoran'], ['KFC', 'restoran'],
    ['Trendyol', 'netalis'], ['Hepsiburada', 'netalis'], ['Amazon', 'netalis'], ['n11', 'netalis'], ['PttAVM', 'netalis'], ['Temu', 'netalis'], ['AliExpress', 'netalis'], ['Sahibinden', 'netalis'],
    ['LC Waikiki', 'giyim'], ['Zara', 'giyim'], ['H&M', 'giyim'], ['DeFacto', 'giyim'], ['Mavi', 'giyim'], ['Koton', 'giyim'], ['Boyner', 'giyim'], ['Penti', 'giyim'], ['FLO', 'ayakkabi'], ['Beymen', 'giyim'], ['Vakko', 'giyim'], ['İpekyol', 'giyim'], ['Decathlon', 'spor'], ['Nike', 'giyim'], ['Adidas', 'giyim'], ['Puma', 'giyim'],
    ['MediaMarkt', 'elektronik'], ['Teknosa', 'elektronik'], ['Vatan Bilgisayar', 'elektronik'], ['Samsung', 'elektronik'], ['Xiaomi', 'elektronik'], ['IKEA', 'esya'], ['Karaca', 'esya'], ['Madame Coco', 'esya'], ['Evidea', 'esya'], ['Vivense', 'esya'], ['Bellona', 'esya'], ['İstikbal', 'esya'], ['Arçelik', 'elektronik'], ['Beko', 'elektronik'], ['Vestel', 'elektronik'], ['Koçtaş', 'tadilat'], ['Bauhaus', 'tadilat'], ['English Home', 'esya'],
    ['Watsons', 'kozmetik'], ['Gratis', 'kozmetik'], ['Rossmann', 'kozmetik'], ['Sephora', 'kozmetik'], ['EVE Shop', 'kozmetik'], ['Çiçeksepeti', 'hediye'], ['ebebek', 'cocuk'], ['Toyzz Shop', 'cocuk'], ['Petlebi', 'evcil'], ['Temizmama', 'evcil'], ['Kolaymama', 'evcil'],
    ['Shell', 'yakit'], ['Opet', 'yakit'], ['Petrol Ofisi', 'yakit'], ['BP', 'yakit'], ['TotalEnergies', 'yakit'], ['Aytemiz', 'yakit'], ['ZES', 'yakit'], ['Trugo', 'yakit'], ['Eşarj', 'yakit'],
    ['İstanbulkart', 'toplu'], ['İzmirim Kart', 'toplu'], ['Başkentkart', 'toplu'], ['Metro İstanbul', 'toplu'], ['Havaist', 'toplu'], ['BiTaksi', 'taksi'], ['Uber', 'taksi'], ['Martı', 'toplu'], ['HGS', 'otopark'], ['İSPARK', 'otopark'],
    ['Türk Hava Yolları', 'ucak'], ['Pegasus', 'ucak'], ['AJet', 'ucak'], ['SunExpress', 'ucak'], ['Enuygun', 'ucak'], ['Obilet', 'otobus'], ['TCDD', 'otobus'], ['Kamil Koç', 'otobus'], ['Pamukkale Turizm', 'otobus'], ['Metro Turizm', 'otobus'], ['Booking', 'otel'], ['Airbnb', 'otel'], ['Hilton', 'otel'], ['Marriott', 'otel'], ['Tripadvisor', 'tur'], ['Etstur', 'tur'], ['Jolly', 'tur'], ['Tatilsepeti', 'tur'], ['Setur', 'tur'], ['Tatilbudur', 'tur'], ['Avis', 'arackira'], ['Garenta', 'arackira'], ['Enterprise', 'arackira'], ['Yolcu360', 'arackira'], ['TikTak', 'arackira'],
    ['D&R', 'kitap'], ['Kitapyurdu', 'kitap'], ['İdefix', 'kitap'], ['BKM Kitap', 'kitap'], ['Nadir Kitap', 'kitap'], ['Storytel', 'kitap'], ['Audible', 'kitap'], ['Biletix', 'sinema'], ['Passo', 'sinema'], ['Biletinial', 'sinema'], ['Cineverse', 'sinema'], ['Steam', 'oyun'], ['PlayStation Plus', 'oyun'], ['Xbox Game Pass', 'oyun'], ['Epic Games', 'oyun'], ['Nintendo', 'oyun'], ['Roblox', 'oyun'], ['Riot Games', 'oyun'],
    ['MACFit', 'spor'], ['Strava', 'spor'], ['Multinet', 'yemekk'], ['Pluxee', 'yemekk'], ['Edenred', 'yemekk'], ['Setcard', 'yemekk'], ['Metropol', 'yemekk'], ['TokenFlex', 'yemekk'],
    ['İGDAŞ', 'gaz'], ['İSKİ', 'su'], ['İZSU', 'su'], ['Enerjisa', 'elektrik'], ['CK Enerji', 'elektrik'], ['Gediz Elektrik', 'elektrik'], ['Aydem', 'elektrik'], ['Aksa Doğalgaz', 'gaz'], ['İzmirgaz', 'gaz'],
    ['Udemy', 'kurs'], ['Coursera', 'kurs'], ['Duolingo', 'kurs'], ['Skillshare', 'kurs'], ['UpToDate', 'yayinm'], ['Milli Piyango', 'sans'], ['Kızılay', 'bagis'],
  ];
  /* Aynı yerin başka söylenişi ya da yazılışı. Başında = olan günlük bir sözdür, yalnız adın tamamı buysa o yer sayılır: 'naturel' dondurmacıdır, 'naturel zeytinyağı' değildir. */
  const ALSO = {
    'Natural Dondurma Evi': 'naturel dondurma evi,natural dondurma,naturel dondurma,natural dondurmacı,naturel dondurmacı,=natural,=naturel', 'Krispy Kreme': 'crispy cream,krispi krem',
    "McDonald's": 'mcdonalds,mc donalds', "Domino's": 'dominos', "Gloria Jean's": 'gloria jeans', 'Burger King': 'burgerking', Yemeksepeti: 'yemek sepeti', Hepsiburada: 'hepsi burada', Çiçeksepeti: 'çiçek sepeti', Kitapyurdu: 'kitap yurdu',
    CarrefourSA: 'carrefour', MediaMarkt: 'media markt', 'LC Waikiki': 'lcw', 'Türk Hava Yolları': 'thy,türk havayolları',
  };
  /* Hesap açarken önerilen adlar: [ad, kart rengi]. */
  const BANKS = [['Ziraat Bankası', 2], ['İş Bankası', 3], ['Garanti BBVA', 1], ['Akbank', 2], ['Yapı Kredi', 3], ['Halkbank', 9], ['VakıfBank', 4], ['QNB', 6], ['DenizBank', 3], ['TEB', 1], ['Enpara', 0], ['Kuveyt Türk', 1], ['Türkiye Finans', 9], ['Albaraka', 5], ['ING', 4], ['Papara', 8], ['Şekerbank', 9], ['Fibabanka', 3], ['HSBC', 2], ['Ziraat Katılım', 2], ['Odeabank', 4], ['Tosla', 2], ['Param', 8], ['Vakıf Katılım', 3], ['Emlak Katılım', 5], ['Anadolubank', 3], ['Burgan Bank', 0], ['N Kolay', 3], ['Hayat Finans', 9], ['getirfinans', 8], ['Paycell', 3], ['ininal', 0]];
  const MEALS = [['Multinet', 8], ['Pluxee', 9], ['Edenred', 2], ['Setcard', 4], ['Metropol', 3], ['TokenFlex', 1]];

  /* Aramada büyük küçük harf ve Türkçe işaretler fark etmesin: 'İCloud', 'icloud' ve 'Icloud' aynıdır. */
  const FOLD = { ı: 'i', ş: 's', ç: 'c', ğ: 'g', ü: 'u', ö: 'o', â: 'a', î: 'i', û: 'u', é: 'e' };
  const fold = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/[ışçğüöâîûé]/g, (c) => FOLD[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+&]+/g, ' ').trim();
  const also = (n) => (ALSO[n] || '').split(',').filter(Boolean).map(fold), brandAt = new Map(), faceOf = BRANDS.map((b) => [fold(b[0]), b, true]); // true: adın kendisi
  for (const [k, b] of faceOf) brandAt.set(k, [b]);
  for (const b of BRANDS) for (const w of (ALSO[b[0]] || '').split(',').filter(Boolean)) { brandAt.set(fold(w), [b, w[0] === '=']); if (w[0] !== '=') faceOf.push([fold(w), b]); }
  /* Adın kendisi ya da başı bilinen bir adsa onu verir: 'YouTube' -> YouTube Premium. sure: yazılan o yerin adının tamamı; common: ama aynı zamanda günlük bir söz. */
  function brandOf(name) {
    const k = fold(name);
    if (k.length < 2) return null;
    const [whole, common] = brandAt.get(k) || [], b = whole || (faceOf.find(([f]) => k.startsWith(f + ' ')) || (k.length > 3 && faceOf.find(([f, , own]) => own && f.startsWith(k + ' '))) || [])[1];
    return b ? { n: b[0], ct: b[1], sure: Boolean(whole), common: Boolean(common) } : null;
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
  /* Günlük sözler: kategori -> o kategoriye götüren sözler. Ekli yazılışları da tanınır: 'marketten', 'faturasını'. */
  const WORDS = {
    kira: 'ev sahibi,ev kirası,daire kirası,dükkan kirası,ofis kirası', elektrik: 'elektrik faturası', gaz: 'doğalgaz,gaz,doğalgaz faturası,doğal gaz faturası,gaz faturası,tüpgaz', su: 'su faturası', internet: 'internet faturası,wifi,modem,fiber',
    aidat: 'site aidatı,apartman aidatı,bina aidatı', fatura: 'faturalar', konutkredi: 'ev kredisi,mortgage', dask: 'ev sigortası,deprem sigortası',
    tadilat: 'tadilat,tamirat,tamirci,usta,tesisatçı,elektrikçi,boyacı,badana,marangoz,çilingir,kombi,klima,nalbur,hırdavat,camcı', temizlik: 'temizlikçi,deterjan,kuru temizleme,halı yıkama',
    esya: 'mobilya,mobilyacı,züccaciye,yatak odası,yemek odası,oturma odası,çocuk odası,halı,perde,koltuk,yatak,masa,sandalye,dolap,nevresim,yorgan,yastık,tencere,tabak,bardak,lamba,avize',
    market: 'bakkal,süpermarket,baharatçı,kahvaltılık,mutfak alışverişi,ekmek,süt,yumurta,peynir,et,tavuk,balık,kasap,şarküteri,kuruyemiş,tekel,sigara,gıda,çikolata,damacana', manav: 'manav,pazar,semt pazarı,pazar alışverişi,sebze,meyve,domates,patates,soğan,salatalık,elma,muz,portakal,karpuz,üzüm',
    bakim: 'berber,kuaför,saç,saç kesimi,tıraş,manikür,pedikür,epilasyon,cilt bakımı,masaj,hamam,şampuan,diş macunu',
    restoran: 'yemek,yeme içme,yeme içmeler,öğle yemeği,akşam yemeği,kahvaltı,lokanta,döner,dürüm,kebap,kebapçı,pide,lahmacun,pizza,burger,hamburger,köfte,köfteci,çorba,çorbacı,tost,suşi,meyhane,balıkçı,balık ekmek,kokoreç,çiğ köfte,tantuni,mantı,ızgara,büfe,hesap,içki,bira,rakı',
    kafe: 'kahve,türk kahvesi,çay,cafe,kafeterya,simit,simitçi,poğaça,börek,börekçi,fırın,kahvehane',
    pastane: 'pastane,pastaneci,pasta,doğum günü pastası,kurabiye,tatlı,tatlıcı,dondurma,dondurmacı,baklava,baklavacı,künefe,waffle,sütlaç,lokum,güllüoğlu', paket: 'eve yemek,yemek siparişi', yemekhane: 'yemekhane,kantin',
    yakit: 'benzin,benzinlik,benzin istasyonu,mazot,motorin,dizel,lpg,akaryakıt,şarj,araç şarjı', toplu: 'akbil,feribot,izban,teleferik', taksi: 'taksici', otopark: 'otopark,park ücreti,park yeri,ogs,köprü,köprü geçişi,otoyol,otoban,geçiş ücreti,vale',
    aracbakim: 'araba,araç,lastik,oto yıkama,araba yıkama,araç yıkama,yağ değişimi,oto tamir,araba tamiri,akü,oto sanayi,araç servisi,araba servisi', kasko: 'kasko,trafik sigortası,araba sigortası,oto sigorta', aracredi: 'araba kredisi,araç kredisi', mtv: 'mtv,araç muayenesi,araba muayenesi,egzoz muayenesi',
    telefon: 'telefon faturası,cep telefonu faturası,telefon paketi,kontör,hat', uygulama: 'bulut,yazılım,alan adı,hosting,domain',
    doktor: 'doktor,hastane,poliklinik,tahlil,kan tahlili,röntgen,ultrason,emar,fizik tedavi,psikolog,psikiyatrist,diyetisyen,ameliyat,aşı', eczane: 'ilaç,vitamin,takviye,ağrı kesici,reçete', dis: 'dişçi,diş dolgusu,diş teli,implant,kanal tedavisi,diş temizliği,diş çekimi,ortodonti',
    gozluk: 'gözlük,gözlükçü,güneş gözlüğü,lens,optik', sagliksig: 'tamamlayıcı sağlık,özel sağlık sigortası,sağlık sigorta',
    giyim: 'forma,kıyafet,elbise,butik,pantolon,gömlek,tişört,mont,ceket,kazak,etek,çorap,iç çamaşırı,takım elbise,kravat,terzi,şapka,kol saati,mayo,bikini,pijama,eşofman', ayakkabi: 'ayakkabı,ayakkabıcı,spor ayakkabı,çanta,sırt çantası,okul çantası,terlik,sandalet,çizme,valiz,bavul',
    elektronik: 'telefon kılıfı,kılıf,cep telefonu,iphone,akıllı saat,bilgisayar,laptop,tablet,kulaklık,şarj aleti,kablo,televizyon,buzdolabı,çamaşır makinesi,bulaşık makinesi,süpürge,kamera,yazıcı,monitör,klavye,hoparlör', netalis: 'kargo,internet siparişi',
    hediye: 'hediyelik,hediyelik eşya,doğum günü hediyesi,doğum günü,anneler günü,babalar günü,sevgililer günü,düğün,nikah,sünnet,takı,kuyumcu,çeyrek,çiçek,çiçekçi', kozmetik: 'makyaj,makyaj malzemesi,parfüm,krem,güneş kremi,ruj,oje,rimel,maskara,fondöten,deodorant,kolonya',
    sinema: 'tiyatro,konser bileti,maç,maç bileti,sinema bileti,müze,sergi,festival,opera,lunapark,bowling', kitap: 'dergi,gazete,roman,kitapçı,kitap fuarı', spor: 'spor salonu,gym,fitness,halı saha,yüzme,pilates,yoga,tenis,futbol,basketbol', oyun: 'playstation', hobi: 'puzzle,kamp,müzik aleti,gitar', sans: 'piyango,iddaa,loto,misli,nesine,bilyoner,kazı kazan',
    seyahat: 'yolculuk,yol masrafı', ucak: 'uçak', otobus: 'otobüs bileti,tren,tren bileti,hızlı tren,yht', arackira: 'araba kiralama,oto kiralama,kiralık araba,kiralık araç,rent a car', vize: 'vize,pasaport,pasaport harcı,çıkış harcı',
    tatil: 'tatil köyü,balayı,plaj,şezlong', otel: 'otel,pansiyon,tatil evi,bungalov,hostel', tur: 'turu,tekne turu,günübirlik tur',
    okul: 'okul,okul taksiti,okul servisi,kreş,anaokulu,üniversite,harç,dershane', kurs: 'ders,özel ders,eğitim,seminer,sertifika,sürücü kursu,ehliyet', kirtasiye: 'defter,kalem,fotokopi,kırtasiyeci,kartuş,toner', sinav: 'sınav', yurt: 'yurt ücreti',
    oda: 'odası,odası aidatı,tabip odası,meslek odası,mühendis odası,baro,birlik aidatı', kongre: 'sempozyum,konferans,çalıştay,fuar', yayinm: 'makale,mesleki kitap', malzeme: 'sarf malzemesi,demirbaş,ekipman', mesleksig: 'mesleki sorumluluk,sorumluluk sigortası',
    cocuk: 'bebek,bebek bezi,çocuk bezi,bebek maması,mama,oyuncak', evcil: 'petshop,pet shop,kedi,köpek,kedi aşısı,köpek aşısı,kedi maması,köpek maması,kedi kumu,veteriner,kuş yemi,akvaryum', bakici: 'dadı',
    kartucret: 'kredi kartı aidatı,kart ücreti,hesap işletim ücreti', faiz: 'faiz,gecikme faizi,gecikme zammı', havale: 'eft ücreti,transfer ücreti,işlem ücreti,komisyon', ihtiyac: 'kredi,kredi taksiti,kredi ödemesi,banka kredisi,tüketici kredisi', ogrenim: 'kyk,kyk kredisi',
    vergi: 'vergi dairesi,gelir vergisi,kdv,stopaj,emlak vergisi,damga vergisi,muhasebeci,muhasebe,noter', ceza: 'trafik cezası,park cezası', sgk: 'sgk,bağkur,sigorta primi,sgk primi', borc: 'borç', bagis: 'sadaka,zekat,fitre,kurban,yardım',
  };
  const WORDS_IN = {
    maas: 'aylık,avans', prim: 'ikramiye,bonus,teşvik', nobet: 'nöbet parası,ek ödeme,döner sermaye,ek ders,ek ders ücreti,mesai,fazla mesai', ekis: 'freelance', serbest: 'danışmanlık,proje', yemekk: 'yemek parası,yemek ücreti', kirag: 'kira,kiracı', faizg: 'faiz,kar payı,faiz geliri', yatirimg: 'temettü', satis: 'satış,ikinci el',
    iade: 'iptal,vergi iadesi,para iadesi', geri: 'geri,borç,alacak', hediyeg: 'harçlık,takı,bayram harçlığı', burs: 'burs,yardım,destek', emekli: 'emeklilik maaşı',
  };
  const ready = table(null), byName = { out: {}, in: {} };
  for (const c of ready.cats) byName[c.g === 'gelir' ? 'in' : 'out'][fold(c.n)] = c.id;
  const BY_PURSE = { needs: 'fatura', wants: 'netalis', culture: 'kitap', extra: 'diger' };
  /* Yazıdan kategori: kategori adı, günlük söz ya da bilinen ad; bulunamazsa null. */
  function exact(text, side = 'out') {
    const k = fold(text), b = brandOf(text), ok = (id) => id && (ready.cat[id].g === 'gelir') === (side === 'in');
    if (!k) return null;
    return byName[side][k] || (ok(OLD[k]) && OLD[k]) || (b && ok(b.ct) && b.ct) || null;
  }
  const fromOld = (label, name, purse) => (/^(abonelik|fatura)$/.test(fold(label)) && exact(name)) || exact(label) || exact(name) || BY_PURSE[purse] || 'diger';
  const fromOldIncome = (name) => exact(name, 'in') || (fold(name).includes('maas') ? 'maas' : 'digerg');

  const said = { out: new Map(), in: new Map() };
  for (const [side, table] of [['out', WORDS], ['in', WORDS_IN]]) for (const [id, list] of Object.entries(table)) for (const w of list.split(',')) said[side].set(fold(w), id);
  const named = (k, side) => byName[side][k] || said[side].get(k) || (OLD[k] && (ready.cat[OLD[k]].g === 'gelir') === (side === 'in') && OLD[k]) || null;
  /* Ekler: çoğul, iyelik, hâl. Yalnızca geriye bilinen bir söz kalıyorsa ayrılır; 'ekmeğe' -> ekmek, 'kitabı' -> kitap. */
  const TAIL = /^(?:l[ae]r)?(?:[iu]m(?:[iu]z)?|m|s?[iu])?[ny]?(?:[dt][ae]n?|l[ae]|[aeiu]|[iu]n)?$/, HARD = { g: 'k', b: 'p', d: 't' };
  /* Ekli sanılabilecek ayrı sözler: 'takım' takı değil, 'Bursa' burs değildir. */
  const WHOLE = /^(?:takim|hatt?a|sacma|taksim|kombine|tabaka|baron|kafein|bursa|prime|roman[iy]|rakim|hadi|hatim|hatun)/;
  /* Ünlü uyumu: 'maç' sözü 'unu' ekini almaz, öyleyse 'macunu' maç değildir. 'festivali' gibi uymayanlar ODD'da. */
  const ODD = /(?:festival|iptal|saat|seyahat|petrol|alkol|rol|ithal|terminal)$/, HIGH = { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }, VOWEL = /[aıoueiöü]/g;
  const flat = (s) => String(s).toLocaleLowerCase('tr').normalize('NFC').replace(/[âîû]/g, (c) => FOLD[c]), SIGNED = /[ışçğüö]/;
  const faces = new Map(), YIELD = { ç: 'c', k: 'ğ', p: 'b', t: 'd' }, dotted = (s) => s.slice(0, -1).replace(/^ı/, 'i');
  for (const w of [...ready.cats.map((c) => c.n), ...BRANDS.map(([n]) => n), ...[WORDS, WORDS_IN].flatMap((t) => Object.values(t).flatMap((l) => l.split(',')))]) if (!faces.has(fold(w))) faces.set(fold(w), flat(w));
  /* Türkçe işaretsiz yazılmış yazıda ('faturasi') harflerin hangisi olduğu bilinmez; o zaman yalnız a ile e ayırt edilir. */
  function fits(stem, tail, root, signed) {
    const last = stem.match(VOWEL)?.at(-1), next = tail.match(VOWEL)?.[0], face = faces.get(root);
    if (signed && face && (dotted(face) !== dotted(stem) || ![face.at(-1), YIELD[face.at(-1)]].includes(stem.at(-1)))) return false; // 'dışında' diş, 'şunu' su değildir
    if (!last || !next || ODD.test(fold(stem))) return true;
    const low = !'ae'.includes(next), want = low ? HIGH[last] : 'aıou'.includes(last) ? 'a' : 'e';
    return next === want || (!signed && (low ? fold(next) === fold(want) : 'iou'.includes(last)));
  }
  /* k sadeleşmiş söz, word yazıldığı gibisi, signed yazının Türkçe harfleri olup olmadığı. */
  function rootOf(k, find, word = '', signed = SIGNED.test(flat(word))) {
    if (find(k)) return { k, cut: k.length };
    const w = flat(word), ok = (cut, root) => w.length !== k.length || fits(w.slice(0, cut), w.slice(cut), root, signed);
    if (WHOLE.test(k)) return null;
    for (let cut = k.length - 1; cut > 1; cut -= 1) {
      if (cut === 2 && !/^su[ydl]/.test(k)) return null; // iki harfliden yalnız su: 'suyu', 'sudan'; Suna bir addır
      const a = k.slice(0, cut), b = HARD[a.at(-1)] && a.slice(0, -1) + HARD[a.at(-1)];
      if (!TAIL.test(k.slice(cut))) continue;
      if (find(a) && ok(cut, a)) return { k: a, cut, face: faces.get(a) };
      if (b && find(b) && ok(cut, b)) return { k: b, cut, hard: true, face: faces.get(b) };
    }
    return null;
  }
  /* Adın kendisi bilinmiyorsa içindeki sözlere bakılır: önce uzun olanlar, aynı boyda sondakiler. Türkçede asıl ad sondadır: 'kedi maması', 'telefon kılıfı'. */
  function guess(text, side = 'out') {
    const sure = exact(text, side), w = fold(text).split(' ').filter(Boolean), face = flat(text), as = face.split(/[^\p{L}0-9+&]+/u).filter(Boolean), known = as.length === w.length;
    if (sure) return sure;
    for (let i = 0; i < w.length - 1; i += 1) { const own = w[i].length > 4 && rootOf(w[i], (k) => named(k, side), known ? as[i] : '', SIGNED.test(face)); if (own && /^n?[iu]n$/.test(w[i].slice(own.cut))) { w[i] = own.k; as[i] = own.face || own.k; } } // 'arabanın muayenesi' -> araba muayenesi
    for (let n = Math.min(3, w.length); n; n -= 1) for (let i = w.length - n; i >= 0; i -= 1) {
      const hit = rootOf(w.slice(i, i + n).join(' '), (k) => named(k, side), known ? as.slice(i, i + n).join(' ') : '', SIGNED.test(face));
      if (hit) return named(hit.k, side);
    }
    return null;
  }

  const api = { GROUPS, CATS, BRANDS, BANKS, MEALS, WORDS, WORDS_IN, SIGNED, fold, flat, fits, brandOf, also, table, guess, named, rootOf, fromOld, fromOldIncome };
  (root.DK ??= {}).cats = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
