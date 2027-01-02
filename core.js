/* Dört Kese: hesap çekirdeği.
   Saf fonksiyonlar; ekrana, ağa, saate dokunmaz. Tarayıcıda DK.core, Node'da require ile gelir.

   Birimler: para hep kuruş (tam sayı), gün hep 'YYYY-AA-GG' yazısı, dönem hep 'YYYY-AA'.

   Belgeler (store.js bunları saklar). Çoğu { x:{ kimlik: kayıt } } biçimindedir:
     prefs       { currency, startDay bütçe ayının ilk günü, tint renk takımı, mode görünüm (light ya da dark; yoksa cihaza uyar), setup 'off' ise başlangıç listesi, home 'off' ise ana ekrana ekleme satırı gizli }
     cats        kullanıcının grup ve kategorileri (cats.js)
     wallet      hesap     { k tür, n ad, b başlangıç (kartta borç; null: takip edilmiyor), bd yazıldığı gün, j düzeltmeler { gün: değere etkisi }, c renk, q desen, nb 1 ise bankanın kendi kart görünümü yerine bu renk, o sıra,
                             lim limit, cut hesap kesim günü, due son ödeme günü, pay ekstrenin ödendiği hesap, later:{a tutar, m ay, d gün}, g yatırım türü, z kapatıldığı gün }
     rules       düzenli   { y yön (out/in/inv/mv), n ad, a tutar (0: her seferinde sorulur), f sıklık, d ilk gün, done son işlenen gün, c kaç ödeme, u kendiliğinden,
                             w hafta sonu (-1/0/1), s hesap, h hedef hesap, k yatırım türü, ct kategori, z durdu, t }
                           once:1 olan tek seferliktir ("sonra ödenecek"); nb bütçeye girmez, nt not, tr seyahat
     goals       hedef     { n ad, a tutar, by gün, h izlenen hesap, b başlarken biriken, in:{ kimlik:{d, a} } eklenenler, v resim, z bitti, t }
     loans       kredi     { k tür, n ad, a toplam, b kalan anapara, bd yazıldığı gün, m taksit, c kalan taksit, r düzenli ödemesi, h elle yazılan kalanlar { gün: tutar }, nw varlıktan düşülür, z, t }
     trips       seyahat   { n ad, f ilk gün, e son gün, b bütçe, v resim, t }
     calc        gidişat   { pay gelir, use harcama, rate getiri, infl enflasyon, years, real, v resim, ev:{ kimlik:{ n, a (gider eksi), d gün } } }
     pic-…       kullanıcının seçtiği resim { v }
     m-YYYY-AA   sınırlar  { limits:{ grup: tutar }, cushion kenarda kalsın }; yazıldığı aydan sonraki aylarda da geçerli, -1 kaldırıldı
     e-YYYY-AA   harcama   { d gün, a tutar, ct kategori, n ad, nt not, i taksit sayısı, s hesap, r kural, tr seyahat, bk geri ödenecek kısım, fr bakiyeye dokunmaz, nb bütçeye girmez, t yazılma anı }
     g-YYYY      gelir     { d, a, ct, n, nt, s, r, tr, o asıl günü (hafta sonu yüzünden kaydıysa), bk, fr, nb, t }
     i-YYYY      yatırım   { d, a, k tür, n, s hangi hesaptan, h hangi yatırıma, r, t }
     t-YYYY      virman    { d, a, s nereden, h nereye, n, r, t }
   Önceki sürümün kayıtları (p kese, l kategori yazısı, hesapta v değer) okunurken bu biçime çevrilir. */
(function (root) {
  'use strict';

  const K = root.DK?.cats || require('./cats.js');
  const KINDS = [
    ['fon', 'Yatırım fonu'], ['altin', 'Altın'], ['doviz', 'Döviz'], ['hisse', 'Hisse'], ['mevduat', 'Mevduat'], ['bes', 'BES'], ['kripto', 'Kripto'], ['diger', 'Yatırım'],
  ];
  const KIND_NAME = Object.fromEntries(KINDS);
  /* Hesap türleri; sıra, listelerde gösterilme sırasıdır. */
  const ACCOUNTS = { credit: 'Kredi kartı', bank: 'Banka hesabı', cash: 'Nakit', meal: 'Yemek kartı', save: 'Birikim hesabı', invest: 'Yatırım' };
  const ACC_ORDER = Object.keys(ACCOUNTS);
  /* Varlıkların bölümleri: günlük para, birikim, yatırım, kart borcu. */
  const CLASS = { bank: 'daily', cash: 'daily', meal: 'daily', save: 'save', invest: 'invest', credit: 'debt' };
  const CASH = 'cash'; // cüzdandaki nakit her zaman vardır
  const FREQ = [['m', 'Her ay'], ['y', 'Her yıl'], ['w', 'Her hafta'], ['q', '3 ayda bir'], ['h', '6 ayda bir']];
  const FREQ_NAME = Object.fromEntries(FREQ);
  const STEP = { w: 0, m: 1, q: 3, h: 6, y: 12 }; // ay olarak adım; hafta ayrıca ele alınır
  const PER_YEAR = { w: 52, m: 12, q: 4, h: 2, y: 1 };
  /* Hareket türü -> belge öneki ve bir belgenin kapsadığı sürenin yazı uzunluğu (7: ay, 4: yıl). */
  const DOCS = { spend: ['e-', 7], income: ['g-', 4], invest: ['i-', 4], move: ['t-', 4] };
  const RULE_KIND = { out: 'spend', in: 'income', inv: 'invest', mv: 'move' };
  const CURRENCIES = [['TRY', 'Türk lirası', '₺'], ['EUR', 'Euro', '€'], ['USD', 'Dolar', '$'], ['GBP', 'Sterlin', '£'], ['CHF', 'Frank', 'CHF']];
  const SIGN = Object.fromEntries(CURRENCIES.map(([c, , s]) => [c, s]));
  const DEFAULTS = { currency: 'TRY', startDay: 1 };

  /* ---------- gün ve dönem ----------
     Aritmetik UTC gün numarasıyla yapılır; yaz saati ya da saat dilimi bir günü kaydıramaz. */
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const pad = (n) => String(n).padStart(2, '0');
  const toNum = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const fromNum = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  const isDay = (s) => typeof s === 'string' && DAY.test(s) && fromNum(toNum(s)) === s;
  const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (s, n) => fromNum(toNum(s) + n);
  const daysBetween = (a, b) => toNum(b) - toNum(a);
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const weekday = (s) => (toNum(s) + 3) % 7; // pazartesi 0
  function addMonths(s, n) {
    const m = +s.slice(5, 7) - 1 + n;
    const y = +s.slice(0, 4) + Math.floor(m / 12);
    const mm = ((m % 12) + 12) % 12 + 1;
    return `${y}-${pad(mm)}-${pad(Math.min(+s.slice(8, 10), daysIn(y, mm)))}`; // 31 Ocak + 1 ay = 28/29 Şubat
  }
  const shiftKey = (key, n) => addMonths(key + '-01', n).slice(0, 7);
  /* Ayın `dom` günü; ay daha kısaysa son günü. lastOn: o gün ya da öncesi, nextOn: o gün ya da sonrası. */
  const domIn = (month, dom) => `${month}-${pad(Math.min(dom, daysIn(+month.slice(0, 4), +month.slice(5, 7))))}`;
  const lastOn = (dom, day) => { const d = domIn(day.slice(0, 7), dom); return d <= day ? d : domIn(shiftKey(day.slice(0, 7), -1), dom); };
  const nextOn = (dom, day) => { const d = domIn(day.slice(0, 7), dom); return d >= day ? d : domIn(shiftKey(day.slice(0, 7), 1), dom); };
  /* Ay 15'inde başlıyorsa 'YYYY-12' dönemi 15 Aralık - 14 Ocak arasıdır. */
  const periodOf = (day, startDay) => (+day.slice(8, 10) >= startDay ? day.slice(0, 7) : shiftKey(day.slice(0, 7), -1));
  function range(key, startDay) {
    const start = `${key}-${pad(startDay)}`;
    return [start, addDays(addMonths(start, 1), -1)];
  }
  const monthName = (key) => MONTHS[+key.slice(5, 7) - 1];
  const monthTitle = (key) => `${monthName(key)} ${key.slice(0, 4)}`;
  const shortDay = (s) => `${+s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1].slice(0, 3)}`;
  const longDay = (s) => `${+s.slice(8, 10)} ${MONTHS[+s.slice(5, 7) - 1]} ${WEEKDAYS[weekday(s)]}`;
  function spanText(a, b) {
    if (a === b) return shortDay(a);
    return a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8, 10)}–${shortDay(b)}` : `${shortDay(a)} – ${shortDay(b)}`;
  }
  function inDays(from, to) {
    const n = daysBetween(from, to);
    return n === 0 ? 'bugün' : n === 1 ? 'yarın' : n > 1 ? `${n} gün sonra` : n === -1 ? 'dün' : `${-n} gün önce`;
  }

  /* ---------- para ---------- */
  const MAX = 99999999999; // 999.999.999,99
  /* '1.234,56', '1234,5', '12.50', '1.250' ve '1,234.56' yazımlarını kuruşa çevirir; sayı yoksa null. */
  function parseAmount(text) {
    const s = String(text ?? '').replace(/[^\d.,]/g, '');
    if (!/\d/.test(s)) return null;
    const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
    let cut = -1;
    if (comma > -1 && dot > -1) cut = Math.max(comma, dot);
    else if (comma > -1) cut = s.indexOf(',') === comma ? comma : -1;
    else if (dot > -1 && s.indexOf('.') === dot && s.length - dot - 1 !== 3) cut = dot;
    const whole = (cut < 0 ? s : s.slice(0, cut)).replace(/\D/g, '') || '0';
    const frac = cut < 0 ? '' : s.slice(cut + 1).replace(/\D/g, '');
    const k = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
    return k > MAX ? MAX : k;
  }
  const group3 = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  /* [işaret, tam kısım, kuruş]; whole: kuruş atılır. 10'un altındaki tutarda kuruş yine görünür, yoksa '0' sanılır. */
  function split(k, whole = false) {
    const v = Math.abs(Math.round(k)), n = Math.trunc(v / 100), r = v % 100, cents = r && !(whole && v >= 1000) ? ',' + pad(r) : '';
    return [k < 0 && (n || cents) ? '−' : '', group3(n), cents];
  }
  /* 1.234,56 ₺ */
  const money = (k, currency = 'TRY', whole = false) => `${split(k, whole).join('')}\u00a0${SIGN[currency] || currency}`;
  /* Dar yerler için: 1.600, 50 bin, 1,2 mn */
  function compact(k) {
    const v = Math.abs(k) / 100, f = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
    return (k < 0 ? '−' : '') + (v >= 999500 ? f(v / 1e6) + ' mn' : v >= 9999.5 ? Math.round(v / 1000) + ' bin' : group3(Math.round(v)));
  }
  /* Giriş kutusuna yazılacak biçim: 1234550 -> '12.345,50' */
  function plain(k) {
    if (k == null) return '';
    const rest = Math.abs(k) % 100;
    return (k < 0 ? '−' : '') + group3(Math.trunc(Math.abs(k) / 100)) + (rest ? ',' + pad(rest) : '');
  }

  /* ---------- taksit ----------
     Kuruş artığı ilk taksitlere dağıtılır; parçaların toplamı her zaman tutarın kendisidir. */
  function shares(e) {
    const n = e.i > 1 ? e.i : 1;
    if (n === 1) return [{ e, date: e.d, amount: e.a, k: 1, n }];
    const base = Math.floor(e.a / n), rest = e.a - base * n;
    return Array.from({ length: n }, (_, k) => ({ e, date: addMonths(e.d, k), amount: base + (k < rest ? 1 : 0), k: k + 1, n }));
  }

  /* ---------- tekrar eden gelir ve ödemeler ---------- */
  const shiftDay = (d, w) => { const n = weekday(d); return !w || n < 5 ? d : addDays(d, w < 0 ? 4 - n : 7 - n); }; // hafta sonuysa önceki cuma ya da sonraki pazartesi
  const nominal = (r, k) => (r.f === 'w' ? addDays(r.d, 7 * k) : addMonths(r.d, STEP[r.f] * k)); // hep ilk günden sayılır: 31 -> 28 -> 31
  /* `to` gününe kadar (dahil) henüz işlenmemiş ödemeler, eskiden yeniye. */
  function ahead(rule, to, max = 1000) {
    const out = [];
    if (rule.z) return out;
    for (let k = 0; k < max && !(rule.c && k >= rule.c); k++) {
      const on = nominal(rule, k), date = shiftDay(on, rule.w);
      if (date > to) break;
      if (!rule.done || on > rule.done) out.push({ rule, k, on, date, amount: rule.a || 0 });
    }
    return out;
  }
  function nextOf(rule) {
    if (rule.z) return null;
    for (let k = 0; k < 5000 && !(rule.c && k >= rule.c); k++) {
      const on = nominal(rule, k);
      if (!rule.done || on > rule.done) return { rule, k, on, date: shiftDay(on, rule.w), amount: rule.a || 0 };
    }
    return null;
  }
  /* O güne kadarki son ödeme günü: geçmişi geriye dönük yazmamak için `done` alanına konur. Hiç yoksa null. */
  function lastBy(rule, day) {
    let last = null;
    for (let k = 0; k < 5000; k++) { const on = nominal(rule, k); if (on > day) break; last = on; }
    return last;
  }
  /* Düzeltilen düzenlinin takvimi. d: yazılan sıradaki gün, left: kalan ödeme sayısı (0: süresiz).
     Gün ve sıklık değişmediyse işlenenler ve bekleyenler olduğu gibi kalır. Geçmiş bir gün yalnız düzeni belirler, geriye dönük
     ödeme doğurmaz; günü gelmiş bekleyen bir ödeme birkaç gün ileri alındıysa beklemeye devam eder. */
  function reschedule(old, { d, f }, left, day) {
    const at = nextOf({ ...old, z: null }), kept = at && d === at.date;
    if (kept && f === old.f) return { d: old.d, done: old.done || null, c: left ? at.k + left : null };
    const from = kept ? at.on : d, waits = old.once || (at && at.date <= day && from >= (at.on < at.date ? at.on : at.date)); // hafta sonu kayması günün kendisini değiştirmez
    const done = from < day && !waits ? lastBy({ d: from, f }, addDays(day, -1)) : null;
    return { d: from, done, c: left ? (nextOf({ d: from, f, done })?.k ?? 0) + left : null };
  }
  const leftCount = (rule) => (rule.c ? Math.max(0, rule.c - (nextOf(rule)?.k ?? rule.c)) : null);
  const perMonth = (rule) => (rule.once ? 0 : Math.round(((rule.a || 0) * PER_YEAR[rule.f]) / 12));
  const perYear = (rule) => (rule.once ? 0 : (rule.a || 0) * PER_YEAR[rule.f]);
  /* Bir ödemeyi deftere geçirecek kayıt. Kimlik kurala ve güne bağlıdır: iki cihaz aynı anda yazsa da tek kayıt olur. */
  const occId = (o) => `r_${o.rule.id}_${o.on.replace(/-/g, '')}`;
  function recordOf(o, t = 0) {
    const r = o.rule, base = { d: o.date, a: o.amount, s: r.s || CASH, n: r.n || '', ...(r.once ? {} : { r: r.id }), t };
    const more = { ct: r.ct, nt: r.nt || '', ...(r.nb ? { nb: 1 } : {}), ...(r.tr ? { tr: r.tr } : {}) };
    if (r.y === 'in') return { y: 'income', id: occId(o), rec: { ...base, ...more, ...(o.on !== o.date ? { o: o.on } : {}) } };
    if (r.y === 'inv') return { y: 'invest', id: occId(o), rec: { ...base, k: r.k || 'diger', ...(r.h ? { h: r.h } : {}) } };
    if (r.y === 'mv') return { y: 'move', id: occId(o), rec: { ...base, h: r.h || CASH } };
    return { y: 'spend', id: occId(o), rec: { ...base, ...more, i: 1 } };
  }

  /* ---------- belgelerden okuma ---------- */
  const isAmount = (a) => Number.isInteger(a) && a > 0;
  const docOf = (y, day) => DOCS[y][0] + day.slice(0, DOCS[y][1]);
  const newest = (a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.t || 0) - (a.t || 0));
  const each = (doc) => Object.entries(doc?.x || {}).filter(([, v]) => v && typeof v === 'object');
  /* Gerçekten harcanan ya da kazanılan kısım: geri ödenecek para düşülür. */
  const net = (e) => Math.max(0, e.a - (e.bk || 0));

  /* Önceki sürümün alanları: p kese, l kategori yazısı, n not (düzenlide ad). */
  function modern(y, e) {
    if (e.ct || y === 'invest' || y === 'move') return e;
    const { p, l, w, ...rest } = e;
    if (y === 'income') return { ...rest, ct: K.fromOldIncome(l), n: l || '', nt: e.n || '' };
    return { ...rest, ct: K.fromOld(l, e.r ? e.n : '', p), n: (e.r && e.n) || l || '', nt: e.r ? '' : e.n || '' };
  }
  function modernRule(r) {
    if (r.ct || r.y === 'inv' || r.y === 'mv') return r;
    const { p, l, ...rest } = r;
    return { ...rest, ct: r.y === 'in' ? K.fromOldIncome(r.n) : K.fromOld(l, r.n, p) };
  }

  /* list: her kayıt bir kez, yeniden eskiye. rows: taksitler kendi aylarına dağılmış, geri ödenecek kısım düşülmüş satırlar. */
  function read(docs) {
    const prefs = { ...DEFAULTS, ...(docs.prefs || {}) };
    if (!(Number.isInteger(prefs.startDay) && prefs.startDay >= 1 && prefs.startDay <= 28)) prefs.startDay = 1;
    const data = { prefs, cats: K.table(docs.cats), plans: {}, accounts: {}, wallet: [], rules: [], rule: {}, goals: [], loans: [], trips: [], trip: {}, spend: [], income: [], invest: [], move: [], list: [], rows: [] };

    data.accounts[CASH] = { id: CASH, k: 'cash', n: 'Nakit', b: null, o: 0 };
    for (const [id, a] of each(docs.wallet)) if (ACCOUNTS[a.k]) data.accounts[id] = { ...data.accounts[id], ...a, id };
    data.wallet = Object.values(data.accounts).filter((a) => !a.z).sort((a, b) => ACC_ORDER.indexOf(a.k) - ACC_ORDER.indexOf(b.k) || (a.o || 0) - (b.o || 0));
    for (const [id, r] of each(docs.rules)) if (isDay(r.d) && r.f in STEP && RULE_KIND[r.y]) data.rules.push({ ...modernRule(r), id });
    data.rules.sort((a, b) => (a.t || 0) - (b.t || 0));
    for (const r of data.rules) data.rule[r.id] = r;
    for (const [id, g] of each(docs.goals)) if (isAmount(g.a)) data.goals.push({ ...g, id });
    for (const [id, l] of each(docs.loans)) if (Number.isInteger(l.b) && l.b >= 0 && isDay(l.bd)) data.loans.push({ ...l, id });
    for (const [id, t] of each(docs.trips)) if (isDay(t.f) && isDay(t.e) && t.f <= t.e) { data.trips.push({ ...t, id }); data.trip[id] = data.trips.at(-1); }
    data.goals.sort((a, b) => (a.t || 0) - (b.t || 0));
    data.loans.sort((a, b) => (a.t || 0) - (b.t || 0));
    data.trips.sort((a, b) => (a.f < b.f ? 1 : -1));

    const kind = Object.fromEntries(Object.entries(DOCS).map(([y, [pre]]) => [pre, y]));
    for (const [id, doc] of Object.entries(docs)) {
      if (!doc) continue;
      if (id.startsWith('m-')) data.plans[id.slice(2)] = doc;
      const y = kind[id.slice(0, 2)];
      if (y) for (const [k, x] of each(doc)) if (isAmount(x.a) && isDay(x.d)) data[y].push({ ...modern(y, x), id: k });
    }
    for (const y of Object.keys(DOCS)) {
      data[y].sort(newest);
      for (const e of data[y]) {
        if (y === 'spend' && !data.cats.cat[e.ct]) e.ct = 'diger';
        if (y === 'income' && !data.cats.cat[e.ct]) e.ct = 'digerg';
        data.list.push({ y, e, date: e.d });
        const a = y === 'spend' || y === 'income' ? net(e) : e.a;
        if (a > 0) for (const s of shares({ ...e, a, i: y === 'spend' ? e.i : 1 })) data.rows.push({ y, e, date: s.date, amount: s.amount, k: s.k, n: s.n });
      }
    }
    for (const r of data.rules) if (r.ct && !data.cats.cat[r.ct]) r.ct = r.y === 'in' ? 'digerg' : 'diger';
    data.list.sort((a, b) => newest(a.e, b.e));
    data.rows.sort((a, b) => newest({ d: a.date, t: a.e.t }, { d: b.date, t: b.e.t }));

    /* Önceki sürümde yatırımın bugünkü değeri tek sayıydı; farkı, değerin yazıldığı güne düzeltme olarak işlenir. */
    for (const a of Object.values(data.accounts)) {
      if (a.k !== 'invest' || !Number.isInteger(a.v)) continue;
      const gain = a.v - (a.b || 0), first = isDay(a.bd) ? a.bd : [...data.invest, ...data.move].filter((e) => e.h === a.id || e.s === a.id).map((e) => e.d).sort()[0] || NODAY;
      a.j = { ...a.j, [first]: (a.j?.[first] || 0) + gain };
      delete a.v;
    }
    return data;
  }
  const NODAY = '0000-00-00'; // günü bilinmeyen düzeltme: baştan beri varmış gibi sayılır

  /* Sınırlar bir kez yazılır, değiştirilene kadar sonraki aylarda da geçerlidir. -1: sınır kaldırıldı. */
  function limitsAt(data, key) {
    const out = { limits: {}, cushion: 0 };
    for (const k of Object.keys(data.plans).filter((x) => x <= key).sort()) {
      const p = data.plans[k];
      for (const [g, v] of Object.entries(p.limits || {})) if (Number.isInteger(v) && data.cats.group[g]) { if (v < 0) delete out.limits[g]; else out.limits[g] = v; }
      if (Number.isInteger(p.cushion)) out.cushion = p.cushion;
    }
    return out;
  }

  /* ---------- hesaplar ---------- */
  const kindOf = (data, id) => data.accounts[id]?.k || 'cash';
  const isMoney = (k) => k === 'bank' || k === 'cash';
  /* Bakiyesi bilinen hesap. Banka, nakit, birikim ve yemek kartında bakiye yazılmamış olabilir. */
  const known = (a) => a.k === 'credit' || a.k === 'invest' || a.b != null;
  const baseOf = (a) => (a.k === 'credit' ? -(a.b || 0) : a.b || 0);

  /* Her hareketin hesapların değerine etkisi, eskiden yeniye: { d gün, id hesap, v tutar }. Kart borcu eksi değerdir.
     Kredi kartında taksitli alışverişin tamamı alındığı gün borca yazılır; diğer hesaplarda her taksit kendi gününde çıkar. */
  function effects(data) {
    if (data.fx) return data.fx;
    const out = [], add = (d, id, v) => out.push({ d, id: id || CASH, v });
    for (const e of data.spend) {
      if (e.fr) continue;
      if (kindOf(data, e.s || CASH) === 'credit') out.push({ d: e.d, id: e.s, v: -e.a, e }); else for (const r of shares(e)) add(r.date, e.s, -r.amount);
    }
    for (const e of data.income) if (!e.fr) add(e.d, e.s, e.a);
    for (const e of data.invest) { add(e.d, e.s, -e.a); if (e.h) add(e.d, e.h, e.a); }
    for (const e of data.move) { add(e.d, e.s, -e.a); add(e.d, e.h, e.a); }
    for (const a of Object.values(data.accounts)) for (const [d, v] of Object.entries(a.j || {})) if (Number.isInteger(v) && v) add(d, a.id, v);
    return (data.fx = out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)));
  }
  /* `day` gününe kadar işlenenlerin hesap başına toplamı; from-to verilirse yalnız o aralık. */
  function positions(data, day, from, to) {
    const pos = {};
    for (const f of effects(data)) {
      if (f.d > day) break;
      if (!from || (f.d >= from && f.d <= to)) pos[f.id] = (pos[f.id] || 0) + f.v;
    }
    return pos;
  }
  /* Hesapların o günkü değeri; kart borcu eksi. */
  function values(data, day) {
    const pos = positions(data, day);
    return Object.fromEntries(Object.values(data.accounts).map((a) => [a.id, baseOf(a) + (pos[a.id] || 0)]));
  }
  /* "Şu an bu kadar" denince saklanacak başlangıç: o ana dek yazılan hareketler çıkarılır, sonradan yazılanlar üstüne işler. */
  const baseFor = (data, acc, typed, day) => { const p = positions(data, day)[acc.id] || 0; return acc.k === 'credit' ? typed + p : typed - p; };
  /* Sonradan yazılan güncel bakiye: başlangıç değil, o güne bir düzeltme olur; geçmiş değişmez. typed kartta borçtur. */
  function adjusted(data, acc, typed, day) {
    const now = values(data, day)[acc.id] || 0, goal = acc.k === 'credit' ? -typed : typed, at = (acc.j?.[day] || 0) + goal - now;
    return { ...acc.j, [day]: at || null };
  }

  /* Kredi kartının durumu.
     debt toplam borç | later `end` gününden sonraki taksitler | due sıradaki son ödeme | owed o gün ödenecek
     closed: ekstre kesildi mi (kesilmediyse owed şu ana kadar yazılandır) | late: son ödeme günü geçti */
  function cardState(data, acc, day, end = '9999-12-31') {
    const parts = [];
    let debt = acc.b || 0, base = acc.b || 0;
    const plus = (list) => { for (const p of list) { debt += p.amount; parts.push(p); } };
    for (const e of data.spend) if (e.s === acc.id && e.d <= day && !e.fr) plus(shares(e));
    for (const e of data.invest) if (e.s === acc.id && e.d <= day) plus([{ date: e.d, amount: e.a }]);
    for (const e of data.move) if (e.d <= day) { if (e.s === acc.id) plus([{ date: e.d, amount: e.a }]); if (e.h === acc.id) debt -= e.a; }
    for (const e of data.income) if (e.s === acc.id && e.d <= day && !e.fr) debt -= e.a;
    for (const [d, v] of Object.entries(acc.j || {})) if (Number.isInteger(v) && d <= day) { if (v < 0) plus([{ date: d, amount: -v }]); else debt -= v; }
    if (acc.later?.a > 0 && acc.later.m > 0 && isDay(acc.later.d)) { // yazılan borcun içindeki eski taksitler, gelecek aydan başlayarak
      for (const p of shares({ d: addMonths(acc.later.d, 1), a: acc.later.a, i: acc.later.m })) { parts.push(p); base -= p.amount; }
    }
    const cycle = (cut) => ({ cut, due: nextOn(acc.due, addDays(cut, 1)) });
    if (acc.due && acc.cut) { // yazılan borç, yazıldığı günden sonraki ilk son ödeme gününe aittir
      const bd = isDay(acc.bd) ? acc.bd : day, c = cycle(lastOn(acc.cut, bd));
      parts.push({ date: c.due >= bd ? c.cut : bd, amount: base });
    }
    const after = (d) => parts.reduce((t, p) => t + (p.date > d ? p.amount : 0), 0);
    const open = (d) => Math.max(0, debt - after(d)); // o güne kadar işlenmiş ve ödenmemiş borç
    const later = Math.min(Math.max(0, after(end)), Math.max(0, debt));
    const out = { debt, later, parts, due: null, cut: null, owed: 0, closed: false, late: false, room: acc.lim ? acc.lim - Math.max(0, debt) : null };
    if (acc.cut && acc.due) {
      const c = cycle(lastOn(acc.cut, day)), owed = open(c.cut);
      if (owed > 0) Object.assign(out, c, { owed, closed: true, late: c.due < day });
      else { const n = cycle(nextOn(acc.cut, addDays(day, 1))); Object.assign(out, n, { owed: open(n.cut) }); }
    } else if (acc.due) {
      out.due = nextOn(acc.due, day);
      out.owed = open(out.due);
    } else if (acc.cut) out.cut = nextOn(acc.cut, day);
    return out;
  }

  /* Kartın `to` gününe kadar ödenecek bütün ekstreleri: { due, amount }. Bugünkü borca, süren taksitlere ve
     bugünden sonra karta işleyeceklere bakar. next: [{ date, amount }], karta para girişi eksi. */
  function bills(data, acc, day, to, next = []) {
    const c = cardState(data, acc, day), out = [];
    if (!c.due) return out;
    const parts = [...c.parts, ...next], cutDay = acc.cut || acc.due;
    let open = c.debt - c.parts.reduce((t, p) => t + p.amount, 0); // bugüne dek ödenenler, eksi
    for (let cut = c.cut || c.due, due = c.due; due <= to; cut = nextOn(cutDay, addDays(cut, 1)), due = acc.cut ? nextOn(acc.due, addDays(cut, 1)) : cut) {
      const amount = open + parts.reduce((t, p) => t + (p.date <= (p.amount < 0 ? due : cut) ? p.amount : 0), 0); // kesimden sonra yapılan ödeme de o ekstreye sayılır
      if (amount > 0) { out.push({ due, amount }); open -= amount; }
    }
    return out;
  }

  /* Cüzdanın tamamı. Bakiyesi yazılmamış banka ve nakit için yalnız bu bütçe ayında girip çıkan sayılır (loose).
     money günlük para (yemek kartı hariç) | saved birikim | worth yatırımların bugünkü değeri, cost bugüne dek konan */
  function walletOf(data, day) {
    const [start, end] = range(periodOf(day, data.prefs.startDay), data.prefs.startDay);
    const val = values(data, day), flow = positions(data, day, start, end);
    const w = { money: 0, tracked: false, loose: [], debt: 0, later: 0, cards: 0, meal: 0, meals: 0, saved: 0, worth: 0, list: [] };
    for (const acc of data.wallet) {
      const v = val[acc.id];
      if (acc.k === 'credit') {
        const c = cardState(data, acc, day, end);
        w.debt += c.debt; w.later += c.later; w.cards += 1;
        w.list.push({ acc, known: true, amount: c.debt, ...c });
      } else if (acc.k === 'invest') {
        const gain = Object.entries(acc.j || {}).reduce((t, [d, x]) => t + (d <= day ? x || 0 : 0), 0);
        w.worth += v;
        w.list.push({ acc, known: true, amount: v, cost: v - gain, gain });
      } else {
        const sure = known(acc), amount = sure ? v : flow[acc.id] || 0;
        if (acc.k === 'meal') { w.meals += 1; if (sure) w.meal += amount; } else if (acc.k === 'save') { if (sure) w.saved += amount; } else {
          w.money += amount;
          if (sure) w.tracked = true; else if (flow[acc.id]) w.loose.push(acc);
        }
        w.list.push({ acc, known: sure, amount, flow: flow[acc.id] || 0 });
      }
    }
    return w;
  }

  /* ---------- krediler ----------
     Aylık faiz sorulmaz: kalan anapara b, taksit m ve kalan taksit sayısı c'den bulunur. */
  function rateOf(b, m, c) {
    if (!(b > 0 && m > 0 && c > 0) || m * c <= b) return 0;
    const worth = (i) => (m * (1 - Math.pow(1 + i, -c))) / i;
    let lo = 1e-9, hi = 1;
    while (worth(hi) > b && hi < 1e6) hi *= 2;
    for (let n = 0; n < 90; n++) { const mid = (lo + hi) / 2; if (worth(mid) > b) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  const leftAfter = (b, i, m, n) => Math.max(0, Math.round(i ? b * Math.pow(1 + i, n) - (m * (Math.pow(1 + i, n) - 1)) / i : b - m * n));
  /* left kalan anapara | paid buradan ödenen taksit | rest kalan taksit | end son taksit günü | cost kalan taksitlerin içindeki faiz */
  function loanState(data, loan, day) {
    const own = Object.entries(loan.h || {}).filter(([d, v]) => d <= day && Number.isInteger(v)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const [from, b] = own.at(-1) || [loan.bd, loan.b], rule = data.rule[loan.r] || null;
    const paid = loan.r ? data.spend.filter((e) => e.r === loan.r && e.d <= day && (e.d > from || !own.length)).length : 0;
    const count = loan.c ? Math.max(0, loan.c - (own.length ? data.spend.filter((e) => e.r === loan.r && e.d <= from).length : 0)) : 0;
    const rate = count && loan.m ? rateOf(b, loan.m, count) : 0, rest = Math.max(0, count - paid);
    const left = loan.r && count ? (rest ? leftAfter(b, rate, loan.m, paid) : 0) : b;
    let end = null;
    if (rule && rest) { const next = nextOf(rule); if (next) end = nominal(rule, next.k + rest - 1); }
    const total = Math.max(loan.a || 0, left);
    return { left, paid, rest, rate, rule, end, total, done: total ? 1 - left / total : 1, cost: rest ? Math.max(0, loan.m * rest - left) : 0 };
  }

  /* ---------- toplam varlık ve geçmişi ---------- */
  const inWorth = (data) => data.loans.filter((l) => !l.z && l.nw !== 0);
  function worth(data, day) {
    const val = values(data, day), out = { total: 0, daily: 0, save: 0, invest: 0, debt: 0, loan: 0, acc: {} };
    for (const a of data.wallet) if (known(a)) { const v = val[a.id]; out.acc[a.id] = v; out[CLASS[a.k]] += v; out.total += v; }
    for (const l of inWorth(data)) { const v = loanState(data, l, day).left; out.loan -= v; out.total -= v; }
    return out;
  }
  /* İlk bilinen günden `day` gününe kadar her günün toplamı ve bölümleri. from verilirse o günden başlar.
     Sonradan eklenen hesap geriye doğru aynı değerle sayılır; kapatılan hesap kapandığı güne kadar. */
  function timeline(data, day, from) {
    const accs = Object.values(data.accounts).filter((a) => known(a) && (!a.z || isDay(a.z))), ids = new Set(accs.map((a) => a.id)), loans = inWorth(data);
    const fx = effects(data).filter((f) => ids.has(f.id)), val = Object.fromEntries(accs.map((a) => [a.id, baseOf(a)]));
    let i = 0;
    while (i < fx.length && !isDay(fx[i].d)) { val[fx[i].id] += fx[i].v; i += 1; }
    const first = [...accs.map((a) => a.bd), fx[i]?.d, ...loans.map((l) => l.bd)].filter((d) => isDay(d) && d <= day).sort()[0];
    if (!first) return [];
    const days = [], start = from && from > first ? from : first;
    for (let d = start; d <= day; d = addDays(d, 1)) {
      const p = { d, total: 0, daily: 0, save: 0, invest: 0, debt: 0, loan: 0, acc: {}, moved: false };
      while (i < fx.length && fx[i].d <= d) { val[fx[i].id] += fx[i].v; if (fx[i].d === d) p.moved = true; i += 1; }
      for (const a of accs) if (!a.z || d < a.z) { const v = val[a.id]; p.acc[a.id] = v; p[CLASS[a.k]] += v; p.total += v; }
      for (const l of loans) { const v = loanState(data, l, d).left; p.loan -= v; p.total -= v; }
      days.push(p);
    }
    return days;
  }

  /* Süren taksitler: son taksidi henüz gelmemiş alışverişler. acc verilirse yalnız o hesabınkiler. */
  function instalments(data, day, acc) {
    return data.spend.filter((e) => e.i > 1 && (!acc || e.s === acc)).map((e) => {
      const rest = shares(e).filter((r) => r.date > day);
      return { e, rest, left: rest.reduce((t, r) => t + r.amount, 0) };
    }).filter((x) => x.rest.length);
  }
  /* Bir hesaba dokunan bütün hareketler, yeniden eskiye. sign: hesaba göre yön. */
  const touching = (data, id) => data.list.filter((r) => (r.e.s || CASH) === id || r.e.h === id).map((r) => ({ ...r, sign: r.y === 'income' || (r.e.h === id && (r.e.s || CASH) !== id) ? 1 : -1 }));

  /* ---------- önümüzdekiler ----------
     Günü gelmiş ama işlenmemiş olanlar da listededir (late). Kart ekstreleri de son ödeme günüyle katılır. */
  function upcoming(data, day, to) {
    const out = [];
    for (const rule of data.rules) for (const o of ahead(rule, to)) out.push({ ...o, y: rule.y, late: o.date < day });
    for (const acc of data.wallet) {
      if (acc.k !== 'credit' || !acc.due) continue;
      const c = cardState(data, acc, day);
      if (c.owed > 0 && c.due <= to) out.push({ y: 'card', acc, date: c.due, amount: c.owed, closed: c.closed, late: c.late });
    }
    const side = { spend: 'out', income: 'in', invest: 'inv', move: 'mv' };
    for (const r of data.list) if (r.e.d > day && r.e.d <= to) out.push({ y: side[r.y], e: r.e, date: r.e.d, amount: r.e.a, late: false }); // ileri tarihle yazılmış olanlar
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount));
  }
  /* Günü gelmiş düzenliler: kendiliğinden yazılacaklar ve onaylanacaklar. */
  function dueNow(data, day) {
    const all = data.rules.flatMap((r) => ahead(r, day)), auto = (o) => o.rule.u && o.amount > 0;
    return { auto: all.filter(auto), ask: all.filter((o) => !auto(o)).sort((a, b) => (a.date < b.date ? -1 : 1)) };
  }

  /* Son 28 günün düzenli, taksitli ve yemek kartlı harcamalar dışındaki günlük ortalaması. En az 14 gün ve 5 kayıt ister. */
  function habit(data, day) {
    const from = addDays(day, -28);
    let first = null, sum = 0, n = 0;
    for (const e of data.spend) {
      if (e.r || e.i > 1 || e.fr || e.d >= day || kindOf(data, e.s) === 'meal') continue;
      if (!first || e.d < first) first = e.d;
      if (e.d >= from) { sum += net(e); n += 1; }
    }
    const days = first ? Math.min(28, daysBetween(first, day)) : 0;
    return days >= 14 && n >= 5 ? { perDay: Math.round(sum / days), days } : null;
  }

  /* ---------- bütçe ----------
     Bir bütçe ayının gelir kaynakları ve grupları. plan: olması beklenen, got/spent: olan.
     Bir grubun planı, konan sınır ile o ay kesin olanların (düzenliler, taksitler, ileri tarihliler) büyüğüdür. */
  const stateOf = (start, end, day) => (day < start ? 'future' : day > end ? 'past' : 'now');
  const nameOfCat = (data, ct) => data.cats.cat[ct]?.n || 'Diğer';
  const groupOf = (data, ct) => data.cats.cat[ct]?.g || 'diger';
  const waiting = (data, start, end) => data.rules.flatMap((r) => ahead(r, addDays(end, 3)).filter((o) => o.on >= start && o.on <= end));
  function budget(data, key, day) {
    const [start, end] = range(key, data.prefs.startDay), { limits, cushion } = limitsAt(data, key);
    const groups = new Map(), incomes = new Map();
    const group = (id) => groups.get(id) || groups.set(id, { id, limit: limits[id] ?? null, fixed: 0, spent: 0, cats: new Map() }).get(id);
    const put = (ct, fixed, spent) => {
      const g = group(groupOf(data, ct)), c = g.cats.get(ct) || g.cats.set(ct, { id: ct, fixed: 0, spent: 0 }).get(ct);
      for (const x of [g, c]) { x.fixed += fixed; x.spent += spent; }
    };
    const source = (rule, ct, n) => { const id = rule ? rule.id : 'c-' + ct; return incomes.get(id) || incomes.set(id, { id, rule: rule || null, ct, n, plan: 0, got: 0 }).get(id); };
    for (const r of data.rows) {
      const on = r.e.o || r.date;
      if (on < start || on > end || r.e.nb) continue;
      const done = r.date <= day;
      if (r.y === 'income') {
        const rule = data.rule[r.e.r], s = source(rule, r.e.ct, rule ? rule.n : nameOfCat(data, r.e.ct));
        s.plan += r.amount;
        if (done) s.got += r.amount;
      } else if (r.y === 'spend') put(r.e.ct, r.e.r || r.n > 1 || !done ? r.amount : 0, done ? r.amount : 0);
    }
    for (const o of waiting(data, start, end)) {
      if (o.rule.nb) continue;
      if (o.rule.y === 'in') source(o.rule.once ? null : o.rule, o.rule.ct, o.rule.once ? nameOfCat(data, o.rule.ct) : o.rule.n).plan += o.amount;
      else if (o.rule.y === 'out') put(o.rule.ct, o.amount, 0);
    }
    for (const id of Object.keys(limits)) group(id);
    const list = [...groups.values()];
    for (const g of list) { g.plan = Math.max(g.limit ?? 0, g.fixed); g.cats = [...g.cats.values()].sort((a, b) => Math.max(b.fixed, b.spent) - Math.max(a.fixed, a.spent)); }
    const sum = (l, f) => l.reduce((t, x) => t + x[f], 0), inc = [...incomes.values()].sort((a, b) => b.plan - a.plan);
    const side = (income, spend) => ({ income, spend, save: income - spend });
    return { key, start, end, state: stateOf(start, end, day), limits, cushion, groups: list, incomes: inc, plan: side(sum(inc, 'plan'), sum(list, 'plan')), real: side(sum(inc, 'got'), sum(list, 'spent')) };
  }

  /* ---------- yatırıma ne kalır ----------
     İçinde bulunulan bütçe ayında, elde duran paradan hesaplanır:
       banka ve nakit + ay sonuna kadar gelecek − kart borcu (sonraki aylara kalan taksitler hariç)
       − bekleyen düzenli ödemeler − ileri tarihli harcamalar − harcamaya ayrılan − kenarda kalsın
     Harcamaya ayrılan: grup sınırlarından kalan; sınır yoksa son haftaların ortalaması (habit).
     Biten ayda artan = gelir − harcanan − yatırılan. Gelecek ay, düzenli kayıtlardan tahmindir. Yemek kartı sayılmaz. */
  function spare(data, key, day) {
    const [start, end] = range(key, data.prefs.startDay), state = stateOf(start, end, day), { limits, cushion } = limitsAt(data, key);
    const kind = (id) => kindOf(data, id || CASH), spentBy = {}, dueBy = {};
    let income = 0, spent = 0, invested = 0, sold = 0, comingRows = 0, plannedRows = 0, today = 0;
    for (const r of data.rows) {
      const e = r.e, on = e.o || r.date, k = kind(e.s), later = r.date > day;
      if (on < start || on > end) continue;
      if (r.y === 'spend') spentBy[groupOf(data, e.ct)] = (spentBy[groupOf(data, e.ct)] || 0) + r.amount;
      if (e.fr || k === 'meal') continue;
      if (r.y === 'income') { income += r.amount; if (later) comingRows += r.amount; }
      else if (r.y === 'invest') { invested += r.amount; if (later) plannedRows += r.amount; }
      else if (r.y === 'move') {
        const from = k === 'invest' || k === 'save' ? 0 : r.amount, to = ['invest', 'save', 'meal'].includes(kind(e.h)) ? 0 : r.amount;
        if (!from && to) sold += to;
        if (from && !to) invested += kind(e.h) === 'meal' ? 0 : from;
        if (from && kind(e.h) === 'meal') spent += from;
        if (later) plannedRows += from - to;
      } else {
        spent += r.amount;
        if (r.date === day && !e.r && r.n === 1) today += r.amount;
        if (later && !(k === 'credit' && e.d <= day)) plannedRows += r.amount; // karttaki taksit zaten borcun içinde
      }
    }
    let coming = 0, dues = 0, early = 0;
    if (state !== 'past') for (const o of waiting(data, start, end)) {
      const r = o.rule, k = kind(r.s), to = kind(r.h);
      if (r.y === 'out') dueBy[groupOf(data, r.ct)] = (dueBy[groupOf(data, r.ct)] || 0) + o.amount;
      if (k === 'meal') continue;
      if (r.y === 'in') coming += o.amount;
      else if (r.y !== 'mv') dues += o.amount;
      else if (k !== 'credit' && to !== 'credit' && isMoney(k) !== isMoney(to)) { if (isMoney(k)) dues += o.amount; else coming += o.amount; }
    }
    /* Bakiyesi bilinen hesaba erken yatmış gelecek ayın maaşı bu ayın parası sayılmaz. */
    if (state === 'now') for (const e of data.income) if (e.o > end && e.d <= day && !e.fr && kind(e.s) !== 'meal' && data.accounts[e.s || CASH]?.b != null) early += e.a;
    const daysLeft = state === 'now' ? daysBetween(day, end) + 1 : daysBetween(start, end) + 1, hasLimits = Object.values(limits).some((v) => v > 0);
    const usual = state === 'past' || hasLimits ? null : habit(data, day), by = hasLimits ? 'limit' : usual ? 'habit' : null;
    let reserve = 0;
    if (by === 'limit') for (const [g, v] of Object.entries(limits)) reserve += Math.max(0, v - (spentBy[g] || 0) - (dueBy[g] || 0));
    if (by === 'habit') reserve = Math.max(0, usual.perDay * daysLeft - today);
    const w = state === 'now' ? walletOf(data, day) : null, lines = [], line = (id, amount) => { if (amount) lines.push({ id, amount }); };
    if (state === 'now') {
      lines.push({ id: 'money', amount: w.money });
      line('early', -early); line('coming', coming + comingRows); line('debt', -(w.debt - w.later)); line('dues', -dues); line('planned', -plannedRows);
      line(by === 'habit' ? 'habit' : 'reserve', -reserve); line('cushion', -cushion);
    } else if (state === 'future') {
      line('coming', coming + income); line('dues', -dues); line('planned', -(spent + invested - sold)); line(by === 'habit' ? 'habit' : 'reserve', -reserve);
    } else { line('income', income); line('sold', sold); line('spent', -spent); line('invested', -invested); }
    /* Hesabın anlamlı olması için gelir ya da eldeki para bilinmeli. */
    const ready = state === 'past' ? income > 0 : Boolean(income || coming || w?.tracked);
    return { key, start, end, state, daysLeft, lines, amount: lines.reduce((t, l) => t + l.amount, 0), ready, by, usual, cushion, wallet: w };
  }

  /* ---------- istatistik ----------
     [from, to] aralığında olanlar; ileri tarihliler sayılmaz. keep: süzgeç. */
  function stats(data, y, from, to, day, keep) {
    const end = to < day ? to : day, out = { total: 0, count: 0, days: from > day ? 0 : daysBetween(from, end) + 1, byDay: {}, cats: new Map(), groups: new Map(), rows: [] };
    const add = (map, id, v) => map.set(id, (map.get(id) || 0) + v);
    for (const r of data.rows) {
      if (r.y !== y || r.date < from || r.date > end || r.e.nb || (keep && !keep(r))) continue;
      out.total += r.amount;
      out.count += 1;
      out.byDay[r.date] = (out.byDay[r.date] || 0) + r.amount;
      add(out.cats, r.e.ct, r.amount);
      add(out.groups, groupOf(data, r.e.ct), r.amount);
      out.rows.push(r);
    }
    const sorted = (map) => [...map].map(([id, amount]) => ({ id, amount })).sort((a, b) => b.amount - a.amount);
    return Object.assign(out, { cats: sorted(out.cats), groups: sorted(out.groups), perDay: out.days ? Math.round(out.total / out.days) : 0 });
  }

  /* ---------- ay özeti ----------
     Takvim ayının harcaması dallarına (gruplara), dalın içinde de yerlere ayrılmış hali. Aynı adla yazılanlar tek yerdir.
     was: önceki ay; süren ayda onun aynı sayıdaki günü. Defter önceki ayın ilk haftasından sonra başladıysa boştur, yarım ay yanıltır.
     often (en sık), big (en büyük) ve peak (en çok harcanan gün) düzenlilere ve eski alışverişlerin taksitlerine bakmaz; yoksa her ay kira çıkardı.
     cash: biten ayda girenden çıkan; gelir yazılmadıysa boştur. */
  function recap(data, key, day) {
    const [start, end] = range(key, 1), [from, last] = range(shiftKey(key, -1), 1), s = stats(data, 'spend', start, end, day), open = day < end;
    const same = addDays(from, daysBetween(start, day)), until = open && same < last ? same : last, whole = stats(data, 'spend', from, last, day), old = until < last ? stats(data, 'spend', from, until, day) : whole;
    const fair = (data.list.at(-1)?.date || day) <= addDays(from, 6) && whole.count > 2, was = Object.fromEntries(old.groups.map((g) => [g.id, g.amount]));
    const groups = new Map(), names = new Map(), days = {}, big = (a, b) => b.amount - a.amount;
    const put = (map, id, r, more) => { let x = map.get(id); if (!x) map.set(id, (x = { id, amount: 0, count: 0, ...more })); x.amount += r.amount; x.count += 1; return x; };
    for (const r of s.rows) {
      const g = groupOf(data, r.e.ct), n = titleOf(data, 'spend', r.e), b = K.brandOf(n), k = K.fold(b?.sure ? b.n : n) || n, x = put(groups, g, r, { was: fair ? was[g] || 0 : null, cats: new Map(), names: new Map() }); // 'Naturel' ile 'Natural Dondurma Evi' aynı yerdir
      put(x.cats, r.e.ct, r);
      const at = put(x.names, k, r, { n: b?.sure ? b.n : n, ct: r.e.ct, rows: [] });
      at.rows.push(r);
      if (r.e.r || r.k > 1) continue;
      if (r.e.n) put(names, k, r, { n: at.n, ct: r.e.ct });
      days[r.date] = (days[r.date] || 0) + r.amount;
    }
    const free = s.rows.filter((r) => !r.e.r && !(r.k > 1)), enough = free.length > 2, often = [...names.values()].sort((a, b) => b.count - a.count || big(a, b))[0], peak = Object.entries(days).map(([d, amount]) => ({ d, amount })).sort(big);
    return {
      key, start, end, open, until, total: s.total, count: s.count, days: s.days, perDay: s.perDay, was: fair ? old.total : null,
      groups: [...groups.values()].sort(big).map((g) => ({ ...g, cats: [...g.cats.values()].sort(big), names: [...g.names.values()].sort(big) })),
      often: enough && often?.count > 1 ? often : null, big: enough ? free.reduce((a, r) => (r.amount > a.amount ? r : a)) : null, peak: enough && peak.length > 1 ? peak[0] : null, rest: s.count - free.length,
      cash: open ? null : flowOf(data, start, end, s.total),
    };
  }
  /* Ayın hesabı: toplam harcamadan yola çıkar ki özetin başındaki sayıyla tutsun; yemek kartından ve bakiyeye dokunmadan yazılanlar geri eklenir. */
  function flowOf(data, start, end, total) {
    const out = { income: 0, back: 0, sold: 0, spent: -total, meal: 0, free: 0, load: 0, invested: 0 }, kind = (id) => kindOf(data, id || CASH), kept = (k) => k === 'invest' || k === 'save';
    for (const { y, e, date, amount } of data.rows) {
      if (date < start || date > end) continue;
      const k = kind(e.s), to = kind(e.h);
      if (y === 'spend') { if (e.nb) out.back -= e.fr || k === 'meal' ? 0 : amount; else if (k === 'meal') out.meal += amount; else if (e.fr) out.free += amount; } else if (e.fr || k === 'meal') continue;
      else if (y === 'income') out[e.nb ? 'back' : 'income'] += amount;
      else if (y === 'invest') out.invested -= amount;
      else if (kept(k)) out.sold += kept(to) || to === 'meal' ? 0 : amount;
      else if (kept(to)) out.invested -= amount;
      else if (to === 'meal') out.load -= amount;
    }
    return out.income ? { ...out, left: Object.values(out).reduce((t, v) => t + v, 0) } : null;
  }

  /* ---------- hesapların tahmini ----------
     [from, to] aralığında her günün sonunda hesapların değeri. Bugüne kadar olan gün gerçek, sonrası bekleyen kayıtlardan.
     Günü geçmiş ve onaylanmamışlar yarın olacakmış gibi sayılır. pay seçilmiş kartın ekstreleri son ödeme gününde o hesaptan düşer. */
  function forecast(data, from, to, day) {
    const accs = data.wallet, start = values(data, day), soon = addDays(day, 1), more = [];
    for (const a of accs) if (!known(a)) start[a.id] = 0;
    const add = (d, id, v) => { if (data.accounts[id || CASH]) more.push({ d: d > day ? d : soon, id: id || CASH, v }); };
    for (const f of effects(data)) if (f.d > day && f.d <= to) more.push(f);
    for (const rule of data.rules) for (const o of ahead(rule, to)) {
      if (!o.amount) continue;
      add(o.date, rule.s, rule.y === 'in' ? o.amount : -o.amount);
      if ((rule.y === 'inv' || rule.y === 'mv') && rule.h) add(o.date, rule.h, o.amount);
    }
    for (const a of accs) {
      if (a.k !== 'credit' || !a.pay || !data.accounts[a.pay]) continue;
      const next = more.filter((x) => x.id === a.id && !x.e).map((x) => ({ date: x.d, amount: -x.v }));
      for (const e of data.spend) if (e.s === a.id && e.d > day && !e.fr) next.push(...shares(e)); // ileri tarihli alışverişin ekstrelere bölünüşü
      for (const b of bills(data, a, day, to, next)) { add(b.due, a.pay, -b.amount); add(b.due, a.id, b.amount); }
    }
    more.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    const days = [], show = (d, acc, real) => days.push({ d, acc, real });
    if (from <= day) for (const p of timeline(data, to < day ? to : day, from)) show(p.d, p.acc, true);
    if (to > day) {
      const val = Object.fromEntries(accs.map((a) => [a.id, start[a.id]]));
      let i = 0;
      for (let d = from > soon ? from : soon; d <= to; d = addDays(d, 1)) {
        while (i < more.length && more[i].d <= d) { if (more[i].id in val) val[more[i].id] += more[i].v; i += 1; }
        show(d, { ...val }, false);
      }
    }
    return { now: start, days };
  }

  /* ---------- hedef, seyahat, gidişat ---------- */
  function goalState(data, goal, day) {
    const acc = goal.h ? data.accounts[goal.h] : null;
    const saved = acc ? Math.max(0, values(data, day)[acc.id] || 0) : (goal.b || 0) + Object.values(goal.in || {}).reduce((t, x) => t + (x?.a || 0), 0);
    const left = Math.max(0, goal.a - saved);
    /* Hedef günü yazıldıysa, o güne kadar kalan aylara bölünmüş pay. */
    const months = isDay(goal.by) && goal.by > day ? Math.max(1, Math.ceil(daysBetween(day, goal.by) / 30.44)) : 0;
    return { saved, left, done: Math.min(1, saved / goal.a), months, monthly: months && left ? Math.ceil(left / months) : 0, acc };
  }
  function tripState(data, trip, day) {
    const rows = data.rows.filter((r) => r.y === 'spend' && r.e.tr === trip.id), total = rows.reduce((t, r) => t + r.amount, 0), days = daysBetween(trip.f, trip.e) + 1;
    return { rows, total, days, perDay: Math.round(total / days), state: stateOf(trip.f, trip.e, day), used: trip.b ? total / trip.b : null };
  }
  /* start toplam varlık, pot bunun getiri işleyen kısmı (birikim ve yatırım), save aylık eklenen; oranlar yıllık yüzde.
     Getiri her ay yıllık oranın on ikide biri olarak işler. real: tutarlar enflasyondan arındırılıp bugünün parasıyla yazılır.
     events: { m kaçıncı ay, a tutar }. Dönen diziler ay ay; 0. eleman bugündür. */
  function project({ start, pot, save, rate, infl, years, real, events = [] }) {
    const months = years * 12, at = {};
    for (const e of events) if (e.m >= 1 && e.m <= months) at[e.m] = (at[e.m] || 0) + e.a;
    const real1 = (v, m) => (real ? v / Math.pow(1 + infl / 100, m / 12) : v);
    const run = (r) => {
      const i = r / 1200, out = [start];
      let p = pot;
      for (let m = 1; m <= months; m++) {
        p = (p > 0 ? p * (1 + i) : p) + save + (at[m] || 0);
        out.push(real1(p + start - pot, m));
      }
      return out;
    };
    const main = run(rate), end = main[months], paid = real1(start + save * months + Object.values(at).reduce((t, v) => t + v, 0), months);
    return { main, high: run(rate + 2), low: run(rate - 2), flat: run(0), end, paid, gain: end - paid };
  }

  /* ---------- adlar ---------- */
  const ownName = (data, id) => { const a = data.accounts[id]; return !a ? '' : a.n || (a.k === 'invest' ? KIND_NAME[a.g] : 0) || ACCOUNTS[a.k]; };
  const kindName = (a) => (a.k === 'invest' ? KIND_NAME[a.g] || 'Yatırım' : ACCOUNTS[a.k]);
  /* Aynı adda birden çok hesap varsa hangisi olduğu yazılır: İş Bankası kartı, İş Bankası hesabı. */
  function accName(data, id) {
    const a = data.accounts[id];
    if (!a) return '';
    const tail = { credit: ' kartı', bank: ' hesabı', save: ' birikimi', meal: ' yemek kartı', cash: ' nakit', invest: ' ' + (KIND_NAME[a.g] || 'Yatırım').toLocaleLowerCase('tr') }[a.k];
    return ownName(data, id) + (a.n && Object.values(data.accounts).some((b) => b.id !== id && !b.z && b.n === a.n) ? tail : '');
  }
  /* Kart ödemesinin adı; adında zaten "kart" geçiyorsa ikinci kez yazılmaz. */
  function payName(data, id) {
    const n = ownName(data, id);
    return `${n}${n.toLocaleLowerCase('tr').includes('kart') ? '' : ' kart'} ödemesi`;
  }
  function titleOf(data, y, e) {
    if (e.n) return e.n;
    if (y === 'invest') return e.h && data.accounts[e.h] ? accName(data, e.h) : KIND_NAME[e.k] || 'Yatırım';
    if (y === 'move') {
      const from = kindOf(data, e.s), to = kindOf(data, e.h);
      if (to === 'credit') return payName(data, e.h);
      if (from === 'invest') return `${accName(data, e.s)} bozduruldu`;
      if (to === 'meal') return `${accName(data, e.h)} yüklemesi`;
      if (to === 'cash') return 'Nakit çekildi';
      return `${accName(data, e.h)} için aktarım`;
    }
    return nameOfCat(data, e.ct);
  }

  /* ---------- öneriler ---------- */
  /* Ad yazarken öneriler. Boşken son kullanılan adlar; yazınca önce kendi adların, sonra kategoriler, sonra bilinen adlar. */
  function hints(data, side, text, limit = 8) {
    const y = side === 'in' ? 'income' : 'spend', q = K.fold(text), seen = new Map(), out = [];
    const own = [...data[y].slice(0, 600), ...data.rules.filter((r) => RULE_KIND[r.y] === y && !r.once)];
    for (const e of own) { const k = K.fold(e.n); if (k) { const s = seen.get(k) || seen.set(k, { n: e.n, ct: e.ct, own: true, use: 0, t: 0 }).get(k); s.use += 1; s.t = Math.max(s.t, e.t || 0); } }
    const mine = [...seen.entries()].sort((a, b) => b[1].t - a[1].t), first = (k) => k.startsWith(q), word = (k) => k.includes(' ' + q);
    if (!q) return mine.slice(0, limit).map(([, v]) => v);
    const add = (list) => { for (const x of list) if (out.length < limit && !out.some((o) => K.fold(o.n) === K.fold(x.n))) out.push(x); };
    const cats = data.cats.cats.filter((c) => (c.g === 'gelir') === (side === 'in')).map((c) => ({ n: c.n, ct: c.id, cat: true }));
    const brands = K.BRANDS.filter(([, ct]) => (data.cats.cat[ct].g === 'gelir') === (side === 'in')).map(([n, ct]) => ({ n, ct, brand: true }));
    for (const hit of [first, word]) { add(mine.filter(([k]) => hit(k)).map(([, v]) => v)); add(cats.filter((c) => hit(K.fold(c.n)))); add(brands.filter((b) => hit(K.fold(b.n)) || K.also(b.n).some(hit))); }
    return out;
  }
  /* Kategoriler: en çok kullandıkların önde, kalanlar grup sırasıyla. */
  function catsFor(data, side) {
    const y = side === 'in' ? 'income' : 'spend', use = {};
    for (const e of data[y].slice(0, 400)) use[e.ct] = (use[e.ct] || 0) + 1;
    const rank = Object.fromEntries(data.cats.groups.map((g, i) => [g.id, i])), list = data.cats.cats.filter((c) => (c.g === 'gelir') === (side === 'in'));
    const top = list.filter((c) => use[c.id]).sort((a, b) => use[b.id] - use[a.id]).slice(0, 6);
    return [...top, ...list.filter((c) => !top.includes(c)).sort((a, b) => rank[a.g] - rank[b.g])];
  }

  /* ---------- dışa ve içe aktarma ---------- */
  const cell = (v) => {
    const s = String(v ?? '');
    const safe = /^[=+\-@\t]/.test(s) ? "'" + s : s; // tablo programı yazıyı formül sanmasın
    return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  function toCsv(data) {
    const num = (k) => (k / 100).toFixed(2).replace('.', ',');
    const name = { spend: 'Harcama', income: 'Gelir', invest: 'Yatırım', move: 'Virman' };
    const head = ['Tür', 'Tarih', 'Ad', 'Grup', 'Kategori', 'Hangi hesaptan', 'Hangi hesaba', 'Not', 'Tutar', 'Taksit', 'Düzenli', 'Geri ödenecek', 'Seyahat'];
    const lines = data.list.map(({ y, e }) => {
      const from = y === 'income' ? '' : accName(data, e.s || CASH), to = y === 'income' ? accName(data, e.s || CASH) : e.h ? accName(data, e.h) : '';
      const c = y === 'spend' || y === 'income' ? data.cats.cat[e.ct] : null;
      return [name[y], e.d, titleOf(data, y, e), c ? data.cats.group[c.g].n : '', c ? c.n : y === 'invest' ? KIND_NAME[e.k] : '', from, to, e.nt, num(e.a), e.i > 1 ? e.i : '', e.r ? 'Evet' : '', e.bk ? num(e.bk) : '', data.trip[e.tr]?.n || ''];
    });
    return '\ufeff' + [head, ...lines].map((l) => l.map(cell).join(';')).join('\r\n') + '\r\n';
  }

  /* Telefon takvimi için dosya: bekleyen gelir ve ödemeler ile kart son ödeme günleri, bir gün önce 10.00'da hatırlatmalı. */
  function toIcs(data, day, stamp) {
    const flat = (s) => s.replace(/-/g, ''), text = (s) => String(s).replace(/[\\;,]/g, '\\$&').replace(/\s+/g, ' ');
    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dort Kese//TR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Dört Kese'];
    const event = (uid, date, title, rule) => out.push('BEGIN:VEVENT', `UID:${uid}@dort-kese`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${flat(date)}`, `DTEND;VALUE=DATE:${flat(addDays(date, 1))}`, ...(rule ? ['RRULE:' + rule] : []),
      `SUMMARY:${text(title)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(title)}`, 'TRIGGER:-PT14H', 'END:VALARM', 'END:VEVENT');
    /* 29-31'i olmayan aylarda ayın son gününe düşsün. */
    const monthly = (dom, step) => `FREQ=MONTHLY${step > 1 ? `;INTERVAL=${step}` : ''};` + (dom < 29 ? `BYMONTHDAY=${dom}` : `BYMONTHDAY=${Array.from({ length: dom - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`);
    const cur = data.prefs.currency;
    for (const r of data.rules) {
      const next = nextOf(r);
      if (!next) continue;
      const title = `${r.n || nameOfCat(data, r.ct)}${r.a ? ' ' + money(r.a, cur) : ''}${r.y === 'in' && !r.once ? ' yatacak' : ''}`, left = leftCount(r);
      if (r.once) event(r.id, next.date, title);
      else if (r.w) { // hafta sonu kayan günler tek kuralla yazılamaz: bir yıllık günler tek tek
        for (const o of ahead(r, addMonths(next.date, 12))) event(occId(o), o.date, title);
      } else event(r.id, next.date, title, (r.f === 'w' ? 'FREQ=WEEKLY' : monthly(+r.d.slice(8), STEP[r.f])) + (left ? `;COUNT=${left}` : ''));
    }
    for (const a of data.wallet) if (a.k === 'credit' && a.due) event('kart-' + a.id, nextOn(a.due, day), `${payName(data, a.id)}, son gün`, monthly(a.due, 1));
    out.push('END:VCALENDAR');
    /* Satırlar 75 baytı aşmasın diye bölünür. */
    const size = (c) => (c.codePointAt(0) < 0x80 ? 1 : c.codePointAt(0) < 0x800 ? 2 : c.codePointAt(0) < 0x10000 ? 3 : 4);
    return out.map((l) => { let row = '', n = 0; for (const c of l) { if (n + size(c) > 74) { row += '\r\n '; n = 1; } row += c; n += size(c); } return row; }).join('\r\n') + '\r\n';
  }

  /* ---------- yedekten okuma: yalnız tanınan alanlar, sınırları denetlenerek alınır ---------- */
  const text = (n) => (v) => (typeof v === 'string' ? v.slice(0, n) : undefined);
  const amount = (v) => (Number.isInteger(v) && v >= 0 && v <= MAX ? v : undefined);
  const positive = (v) => (isAmount(v) && v <= MAX ? v : undefined);
  const signed = (v) => (Number.isSafeInteger(v) ? v : undefined); // fark ve düzeltmeler MAX'ı aşabilir
  const whole = (a, b) => (v) => (Number.isInteger(v) && v >= a && v <= b ? v : undefined);
  const dayOk = (v) => (isDay(v) ? v : undefined);
  const flag = (v) => (v ? 1 : undefined);
  const bit = (v) => (v == null ? undefined : v ? 1 : 0); // yazılmamışsa yazılmamış kalır
  const num = (v) => (Number.isFinite(v) ? v : undefined);
  const oneOf = (list) => (v) => (list.includes(v) ? v : undefined);
  const idOk = (k) => typeof k === 'string' && /^[\w-]{1,80}$/.test(k) && k !== '__proto__';
  const ref = (v) => (idOk(v) ? v : undefined);
  const icon = (v) => (typeof v === 'string' && /^[a-z]{2,12}$/.test(v) ? v : undefined);
  const PICTURE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
  const map = (key, value) => (v) => { const out = {}; if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const r = key(k) ? value(x) : undefined; if (r !== undefined) out[k] = r; } return Object.keys(out).length ? out : undefined; };
  /* Alan tablosuna göre süzer; need alanlarından biri uygun değilse kaydı almaz. */
  const shape = (fields, need = []) => (v) => {
    if (!v || typeof v !== 'object') return undefined;
    const out = {};
    for (const [k, f] of Object.entries(fields)) { const x = f(v[k]); if (x !== undefined) out[k] = x; }
    return need.every((k) => out[k] !== undefined) ? out : undefined;
  };
  const dayKey = (k) => /^\d{4}-\d\d-\d\d$/.test(k), kinds = oneOf(KINDS.map(([k]) => k)), side = oneOf([-1, 0, 1]);
  const SHAPES = {
    prefs: shape({ currency: oneOf(CURRENCIES.map(([c]) => c)), startDay: whole(1, 28), setup: oneOf(['off']), home: oneOf(['off']), tint: icon, mode: oneOf(['light', 'dark']) }),
    calc: shape({ pay: amount, use: amount, rate: num, infl: num, years: oneOf([10, 20, 30]), real: bit, v: ref, ev: map(idOk, shape({ n: text(60), a: signed, d: dayOk, t: num }, ['a', 'd'])) }),
    cats: shape({ g: map(idOk, shape({ n: text(30), c: (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : undefined), i: icon, o: num }, ['n'])), x: map(idOk, shape({ n: text(40), g: ref, i: icon, t: num }, ['n'])) }),
    wallet: shape({ k: oneOf(ACC_ORDER), n: text(40), b: signed, bd: dayOk, j: map(dayKey, signed), c: whole(0, 19), q: whole(0, 19), nb: flag, o: num, lim: positive, cut: whole(1, 31), due: whole(1, 31), pay: ref,
      later: shape({ a: positive, m: whole(1, 60), d: dayOk }, ['a', 'm', 'd']), g: kinds, v: signed, z: (v) => dayOk(v) || flag(v) }, ['k']),
    rules: shape({ y: oneOf(Object.keys(RULE_KIND)), n: text(60), a: amount, f: oneOf(Object.keys(STEP)), d: dayOk, done: dayOk, c: whole(1, 4999), u: bit, w: side, s: ref, h: ref, k: kinds, ct: ref, p: ref, l: text(40), z: flag, once: flag, nb: flag, nt: text(200), tr: ref, t: num }, ['y', 'f', 'd', 'a']),
    goals: shape({ n: text(60), a: positive, by: dayOk, h: ref, b: amount, in: map(idOk, shape({ d: dayOk, a: signed }, ['d', 'a'])), v: ref, z: flag, t: num }, ['a']),
    loans: shape({ k: ref, n: text(60), a: amount, b: amount, bd: dayOk, m: amount, c: whole(1, 600), r: ref, h: map(dayKey, amount), nw: bit, z: flag, t: num }, ['b', 'bd']),
    trips: shape({ n: text(60), f: dayOk, e: dayOk, b: amount, v: ref, t: num }, ['f', 'e']),
    plan: shape({ limits: map(idOk, (v) => (v === -1 ? v : amount(v))), cushion: amount, goal: amount }), // goal: önceki sürümden kalan kayıt
    spend: shape({ d: dayOk, a: positive, ct: ref, n: text(200), nt: text(200), i: whole(1, 60), s: ref, r: ref, tr: ref, bk: amount, fr: flag, nb: flag, t: num, p: ref, l: text(40), w: side }, ['d', 'a']),
    income: shape({ d: dayOk, a: positive, ct: ref, n: text(200), nt: text(200), s: ref, r: ref, tr: ref, o: dayOk, bk: amount, fr: flag, nb: flag, t: num, l: text(60) }, ['d', 'a']),
    invest: shape({ d: dayOk, a: positive, k: kinds, n: text(200), s: ref, h: ref, r: ref, t: num }, ['d', 'a']),
    move: shape({ d: dayOk, a: positive, n: text(200), s: ref, h: ref, r: ref, t: num }, ['d', 'a']),
  };
  /* Yedek dosyasını denetler. Uygun değilse null döner. */
  function fromBackup(json) {
    let raw;
    try { raw = JSON.parse(json); } catch { return null; }
    if (!raw || raw.app !== 'dort-kese' || typeof raw.docs !== 'object' || !raw.docs) return null;
    const docs = {}, count = { spend: 0, income: 0, invest: 0, move: 0, accounts: 0, rules: 0 }, size = (id) => Object.keys(docs[id]?.x || {}).length;
    const kind = Object.fromEntries(Object.entries(DOCS).map(([y, [pre, len]]) => [pre, [y, len]]));
    for (const [id, doc] of Object.entries(raw.docs)) {
      if (!doc || typeof doc !== 'object') continue;
      const [y, len] = kind[id.slice(0, 2)] || [];
      if (['prefs', 'calc', 'cats'].includes(id)) docs[id] = SHAPES[id](doc);
      else if (['wallet', 'rules', 'goals', 'loans', 'trips'].includes(id)) docs[id] = { x: map(idOk, SHAPES[id])(doc.x) || {} };
      else if (/^pic-[\w-]{1,60}$/.test(id)) { if (typeof doc.v === 'string' && doc.v.length < 250000 && PICTURE.test(doc.v)) docs[id] = { v: doc.v }; }
      else if (/^m-\d{4}-(0[1-9]|1[0-2])$/.test(id)) docs[id] = SHAPES.plan(doc);
      else if (y && (len === 7 ? /^\d{4}-(0[1-9]|1[0-2])$/ : /^\d{4}$/).test(id.slice(2))) {
        docs[id] = { x: map(idOk, (v) => { const r = SHAPES[y](v); return r && r.d.startsWith(id.slice(2)) ? r : undefined; })(doc.x) || {} };
        count[y] += size(id);
      }
    }
    count.accounts = size('wallet');
    count.rules = size('rules');
    return { docs, count };
  }

  const api = {
    KINDS, KIND_NAME, ACCOUNTS, CLASS, CASH, FREQ, FREQ_NAME, DOCS, RULE_KIND, CURRENCIES, SIGN, DEFAULTS, MONTHS, WEEKDAYS, MAX, PICTURE,
    toNum, fromNum, isDay, today, addDays, addMonths, daysBetween, daysIn, weekday, shiftKey, lastOn, nextOn, domIn, periodOf, range, monthName, monthTitle, shortDay, longDay, spanText, inDays,
    parseAmount, split, money, compact, plain, net, shares, shiftDay, ahead, nextOf, lastBy, reschedule, leftCount, perMonth, perYear, occId, recordOf, docOf, read, limitsAt,
    kindOf, isMoney, known, effects, positions, values, baseFor, adjusted, cardState, walletOf, rateOf, loanState, worth, timeline, instalments, touching, upcoming, dueNow, habit,
    budget, spare, stats, recap, forecast, goalState, tripState, project, ownName, kindName, accName, payName, titleOf, nameOfCat, groupOf, hints, catsFor, toCsv, toIcs, fromBackup,
  };
  (root.DK ??= {}).core = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
