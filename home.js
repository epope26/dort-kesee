/* Dört Kese: ana ekrana kurulum, kayıtları Claude'daki sürümden taşıma, yedekten yükleme ve yedek hatırlatması.
   Ana ekrandaki uygulama Safari'yle bellek paylaşmaz; kayıtlar oraya iki yolla gelir:
     1. Kurulum sayfasının adresinde (#k=…) dururlar, simge o adresle açılır. Bu yüzden iPhone'da sayfaya manifest eklenmez; o, simgeye kendi adresini verirdi.
     2. Gelmezlerse uygulama ilk açılışta panodan yapıştırmayı önerir; kod, kuruluma geçerken panoya da konmuştur. */
(() => {
  'use strict';
  const { core: C, art: A, carry, kit } = window.DK;
  const { $, DO, DEF, live, store, now, inClaude, standalone, place, recall, remember, show, shut, cta, pic, commit, toast, ask, over } = kit;
  const SITE = inClaude ? 'https://epope26.github.io/dort-kesee/' : location.origin + location.pathname;
  const DAY = 864e5, phone = place.ios || place.android, hashCode = () => (location.hash.startsWith('#k=') ? location.hash : '');
  const how = (list) => `<ol class="how">${list.map(([i, t, s]) => `<li><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><i>${A.icon(i)}</i></li>`).join('')}</ol>`;
  /* Ana ekranın küçük resmi: simge orada böyle duracak. */
  const screen = (before = 5) => `<div class="screen" aria-hidden="true">${'<i></i>'.repeat(before)}<span><img src="icons/icon.svg" alt=""><b>Dört Kese</b></span>${'<i></i>'.repeat(2)}</div>`;
  const brief = (n) => [[n.accounts, 'hesap ve kart'], [n.rules, 'düzenli kayıt'], [n.spend, 'harcama'], [n.income, 'gelir'], [n.invest, 'yatırım'], [n.move, 'virman']].filter(([k]) => k).map(([k, t]) => `${k} ${t}`).join(', ');
  /* Ayarlardan başka hiçbir şey yazılmamış defter. */
  const bare = () => !Object.entries(store.docs).some(([id, d]) => !['prefs', 'calc'].includes(id) && Object.values(d).some((v) => v && (typeof v !== 'object' || Object.keys(v).length)));
  kit.backupText = () => JSON.stringify({ app: 'dort-kese', v: 3, at: new Date().toISOString(), docs: store.docs });

  /* Eski yol düğmeye dokunulan anda çalışmalı; ikisi birden denenir, biri yeter. */
  async function copy(text, dlg) {
    const modern = navigator.clipboard?.writeText?.(text).then(() => true, () => false), box = document.createElement('textarea'), at = document.activeElement;
    let old = false;
    Object.assign(box, { value: text, readOnly: true, className: 'unseen' });
    $(dlg).append(box);
    try { box.focus({ preventScroll: true }); box.setSelectionRange(0, text.length); old = document.execCommand('copy'); } catch { /* tarayıcı izin vermedi */ }
    box.remove();
    at?.focus?.({ preventScroll: true });
    return old || Boolean(await modern);
  }
  const copyAct = (text, dlg) => (p) => { copy(text(), dlg).then((ok) => { p.copied = ok; if (!ok) toast('Kopyalanamadı. Bu ekran panoya yazmaya izin vermiyor.'); kit.redraw(); }); return false; };
  const copyBtn = (p, label, cls) => cta('copy', p.copied ? A.icon('check') + 'Kopyalandı' : A.icon('copy') + label, cls);

  /* ---------- kayıtları deftere alma: yedek dosyası, bağlantı ya da yapıştırılan kod ----------
     Dönüş: true yazıldı, false vazgeçildi, null okunamadı.
     Kayıt listelerinde yalnız gelenlere dokunulur; ayar belgeleri bütünüyle gelendeki haline döner. */
  kit.take = async (given) => {
    const back = C.fromBackup(await carry.unpack(given)), empty = bare();
    if (!back) return null;
    if (!empty && !await ask('Yedek yüklensin mi?', `Yedekte ${kit.countText(back.count)} var. Aynı kayıtlar yedekteki haline döner, diğer kayıtların olduğu gibi kalır.`, 'Yükle')) return false;
    const list = (old, map) => Object.fromEntries(Object.entries(map).map(([k, r]) => [k, over(old?.[k], r)]));
    store.patch(...Object.entries(back.docs).filter(([, doc]) => doc).map(([id, doc]) => { const old = store.docs[id]; return [id, doc.x || doc.g ? { ...(doc.x ? { x: list(old?.x, doc.x) } : {}), ...(doc.g ? { g: list(old?.g, doc.g) } : {}) } : over(old, doc)]; }));
    if (!inClaude) { remember('yedeksor', Date.now() + 30 * DAY); navigator.storage?.persist?.().catch(() => {}); }
    if (live['d-sheet']?.name === 'bring' || empty) shut('d-sheet');
    if (empty && !inClaude) show('d-flow', 'hello', {}, { n: back.count }); else toast(`Yüklendi: ${kit.countText(back.count)}.`);
    return true;
  };
  DEF.hello = {
    stay: false, head: () => 'Kayıtların geldi', look: () => 'bare end hello',
    body: ({ n }) => kit.okParts('Kayıtların geldi', `${brief(n) || 'Ayarların'} ${standalone ? 'artık bu uygulamada' : 'artık burada'}.`, `<div class="tiles">${kit.shownAccs().slice(0, 4).map((a) => kit.tileBox(a, kit.vals()[a.id])).join('')}</div><p class="note mid">Bundan sonra buraya yaz. Claude'daki defter ayrıdır, oraya yazdıkların buraya geçmez.</p>`),
    foot: () => cta('start', 'Başla'),
    on: { start: () => { shut('d-flow'); return false; } },
  };

  /* ---------- Claude'daki sürüm: kuruluma geçiş ----------
     Taşınacak kod pencere açıkken, defter değiştikçe yeniden hazırlanır. */
  const made = { docs: null, code: '' };
  function code() {
    const { docs } = store;
    if (made.docs !== docs) {
      Object.assign(made, { docs, code: '' });
      carry.pack(kit.backupText()).then((c) => { if (made.docs === docs) { made.code = c; kit.redraw(); } });
    }
    return made.code;
  }
  const fits = () => code().length <= carry.LONGEST;
  const link = () => SITE + (!bare() && fits() ? '#k=' + code() : ''), parcel = () => (fits() ? link() : code());
  DEF.home = {
    stay: false, head: () => 'Ana ekrana ekle',
    body() {
      const has = !bare(), short = fits(), first = ['globe', '"Kuruluma geç"e dokun', !has ? 'Uygulamanın kendi sayfası açılır.' : short ? 'Kayıtların da bağlantıyla birlikte gider.' : 'Kayıtların da panoya kopyalanır.'];
      return [
        ['pic', screen(1)],
        ['say', '<p class="note mid">Uygulamanın artık kendi adresi var. Oradan ekleyince kendi simgesiyle açılır, internetsiz de çalışır.</p>'],
        ['steps', how(phone ? [first, [place.ios ? 'share' : 'addbox', place.ios ? 'Paylaş, sonra "Ana Ekrana Ekle"' : 'Ana ekrana ekle', 'Açılan sayfa adım adım gösterir.'], ['phone', 'Simgesine dokun', !has ? 'Bundan sonra hep oradan açarsın.' : short ? 'Kayıtların ilk açılışta gelir.' : 'İlk açılışta "Yapıştır"a dokun, kayıtların gelir.']]
          : [['phone', "Telefonunda Claude'u aç", "Dört Kese'yi orada açıp bu pencereye gel."], first, ['addbox', 'Ana ekrana ekle', 'Açılan sayfa adım adım gösterir.']])],
        ['more', has ? '<p class="note">Kurduktan sonra oraya yaz: iki defter ayrıdır, buraya yazdıkların oraya geçmez. Bağlantının içinde kayıtların var, kimseyle paylaşma.</p>' : ''],
      ];
    },
    foot: (p) => (!phone ? '' : (code() ? `<a class="cta" id="c-go" href="${link()}" target="_blank" rel="noopener" data-act="go">${A.icon('phone')}Kuruluma geç</a>` : cta('go', 'Hazırlanıyor', '', true)) + (bare() ? '' : copyBtn(p, 'Kayıtlarımı kopyala', 'text'))),
    on: {
      /* Bağlantı kendiliğinden açılır; kod, adresle gitmezse diye panoya da konur. */
      go: () => { if (!bare()) { copy(parcel(), 'd-sheet'); remember('gitti', Date.now()); setTimeout(() => kit.render(), 600); } return false; },
      copy: copyAct(parcel, 'd-sheet'),
    },
  };

  /* ---------- kendi adresinde: kurulum sayfası ---------- */
  const safariLink = () => 'x-safari-' + location.href; // belgelenmemiş ama iOS 17'den beri çalışan adres biçimi; olmazsa pusula düğmesi var
  function guideSteps() {
    const { ios, android, inApp, safari } = place;
    if (inApp) return [['globe', `${ios ? "Safari'de" : "Chrome'da"} aç`, ios ? "Aşağıdaki düğmeye dokun. Açılmazsa bağlantıyı kopyalayıp Safari'ye yapıştır." : "Bağlantıyı kopyalayıp Chrome'a yapıştır."], ios ? ['share', 'Paylaş, sonra "Ana Ekrana Ekle"', "Safari'de bu sayfa yine adım adım gösterir."] : ['addbox', 'Ana ekrana ekle', "Chrome'da bu sayfa yine adım adım gösterir."]];
    if (ios) return [['share', 'Paylaş düğmesine dokun', safari ? 'Görünmüyorsa adresin yanındaki üç noktaya dokun, orada.' : 'Adres çubuğunun yanındadır.'], ['addbox', '"Ana Ekrana Ekle"yi seç', 'Listede yoksa aşağı kaydır.'], ['check', 'Sağ üstteki "Ekle"ye dokun', '"Web uygulaması olarak aç" çıkarsa açık kalsın.']];
    if (kit.install) return [['addbox', 'Aşağıdaki düğmeye dokun', 'Çıkan soruda "Yükle"yi seç.']];
    if (android) return [['dots', 'Üç noktaya dokun', "Chrome'da sağ üsttedir."], ['addbox', '"Ana ekrana ekle"yi seç', '"Uygulamayı yükle" diye de yazabilir.'], ['check', '"Yükle"ye ya da "Ekle"ye dokun', '']];
    return [['copy', 'Bağlantıyı kopyala', 'Aşağıdaki düğmeye dokunman yeter.'], ['phone', 'Telefonunda aç', "iPhone'da Safari'de, Android'de Chrome'da."], ['addbox', 'Ana ekrana ekle', 'Sayfa orada adım adım gösterir.']];
  }
  DEF.guide = {
    stay: false, head: () => 'Ana ekrana ekle', look: () => 'bare guide',
    body: (p) => [
      ['pic', screen()],
      ['t', '<h2 class="big-t mid">Ana ekranına ekle</h2>'],
      ['got', p.n && brief(p.n) ? `<div class="got">${A.icon('check')}<span class="tx"><b>Kayıtların ${place.ios ? 'hazır, ilk açılışta yüklenir' : 'burada'}</b><small>${brief(p.n)}</small></span></div>` : ''],
      ['steps', how(guideSteps())],
      ['else', place.ios && !place.inApp ? `<p class="note">Listede "Ana Ekrana Ekle" yoksa sayfa başka bir uygulamanın içinde açılmış olabilir: <a class="lnk" id="g-safari" href="${kit.esc(safariLink())}">Safari'de aç</a> ya da pusula düğmesine dokun.</p>` : ''],
    ],
    foot: (p) => (kit.install ? cta('install', A.icon('phone') + 'Ana ekrana yükle') : place.inApp && place.ios ? `<a class="cta" id="c-safari" href="${kit.esc(safariLink())}">${A.icon('globe')}Safari'de aç</a>` : '')
      + (place.inApp || !phone ? copyBtn(p, 'Bağlantıyı kopyala', kit.install || place.ios ? 'text' : '') : p.big ? copyBtn(p, 'Kayıtlarımı kopyala', '') : '')
      + cta('stay', 'Şimdilik tarayıcıda kullan', 'text'),
    on: {
      stay: () => { shut('d-flow'); return false; },
      copy: (p) => copyAct(() => p.big || (hashCode() ? location.href : SITE), 'd-flow')(p),
      install: async () => { const e = kit.install; kit.install = null; await e?.prompt?.(); kit.redraw(); return false; },
    },
    /* Kapatınca adres eski haline döner; bağlantıyla gelen kayıtlar bu tarayıcıda da açılır. */
    closed(p) {
      remember('tarayici', 1);
      if (hashCode()) history.replaceState(null, '', p.was && !p.was.startsWith('#k=') ? p.was : '#hareketler');
      if (p.text) bringIn(p.mark, p.text);
      kit.render();
    },
  };
  const markOf = (hash) => hash.length + hash.slice(-24), bringIn = (mark, text) => { remember('geldi', mark); return kit.take(text); };
  /* iPhone'da simge, sayfanın o anki adresiyle açılır; tarayıcıda yazılmış kayıtlar da bu yüzden adrese konur. */
  async function guide(more = {}) {
    const p = { was: location.hash, ...more };
    if (!p.n && !bare()) {
      p.n = kit.counts();
      if (place.ios) { const c = await carry.pack(kit.backupText()); if (c.length <= carry.LONGEST) history.replaceState(null, '', '#k=' + c); else p.big = c; }
    }
    show('d-flow', 'guide', {}, p);
  }
  addEventListener('appinstalled', () => { kit.install = null; remember('tarayici', 1); if (live['d-flow']?.name === 'guide') shut('d-flow'); toast('Ana ekranına eklendi, simgesinden açabilirsin'); });

  /* ---------- ana ekrandaki uygulamada: kayıtları yapıştırarak getirme ---------- */
  DEF.bring = {
    stay: false, head: () => 'Kayıtlarını getir',
    body: (p) => [
      ['bad', p.bad ? `<p class="saved warn">${A.icon('warn')}<span>${p.bad}</span></p>` : '<p class="note" style="margin-top:-4px">Claude\'daki Dört Kese\'ye yazdıkların buraya gelsin.</p>'],
      ['steps', how([['copy', 'Kayıtların panoda olsun', `Kurulumu Claude'dan açtıysan oradalar. Değilse oradaki Dört Kese'de "Ana ekranına ekle"yi aç, "Kayıtlarımı kopyala"ya dokun.`], ['paste', '"Yapıştır"a dokun', 'Telefon bir daha sorarsa yine "Yapıştır"ı seç.']])],
      ['box', p.bad ? kit.text('code', 'Ya da buraya basılı tutup yapıştır', p.d.code, { max: 2000000, ph: 'Kod ya da bağlantı' }) : ''],
      ['file', `<div class="list"><label class="li">${pic('box', 'plum')}<span class="tx"><b>Yedek dosyasından yükle</b><small>Daha önce aldığın dosyayı seç</small></span>${A.icon('next')}<input type="file" class="cover" id="b-file" accept=".json,application/json" data-import aria-label="Yedek dosyasından yükle"></label></div>`],
    ],
    foot: (p) => cta('paste', A.icon('paste') + 'Yapıştır') + (p.first ? cta('fresh', 'Yeni deftere başla', 'text') : ''),
    change: (p, f) => { if (f === 'code' && p.d.code.length > 20) carry.unpack(p.d.code).then((t) => { if (live['d-sheet'] === p && C.fromBackup(t)) kit.take(t); }); },
    on: {
      async paste(p) {
        const text = await (navigator.clipboard?.readText?.() ?? Promise.reject()).catch(() => null);
        if (live['d-sheet'] !== p) return false;
        if (text === null) p.bad = 'Bu ekran panoyu okuyamadı.'; else if (await kit.take(text) === null) p.bad = 'Panoda Dört Kese kaydı yok.'; else return false;
        kit.draw('d-sheet');
        return false;
      },
      fresh: () => { remember('yeni', 1); shut('d-sheet'); kit.render(); return false; },
    },
  };

  /* ---------- ilk ekrandaki satır: kurulum, kayıtları getirme ya da yedek ---------- */
  const row = (id, [icon, tone], title, small, pill) => `<div class="in"><div class="rest home"><button type="button" id="r-${id}" data-do="${id}">${pic(icon, tone)}<span class="tx"><b>${title}</b><small>${small}</small></span><span class="pill">${pill}</span></button><button type="button" class="round small" id="r-${id}off" data-do="${id}off" aria-label="Bu satırı kaldır">${A.icon('close')}</button></div></div>`;
  kit.homeRow = () => {
    if (kit.opening()) return '';
    const empty = bare(), last = recall('yedek');
    if (!inClaude && standalone && empty && !recall('yeni')) return row('bring', ['box', 'gold'], 'Kayıtlarını getir', "Claude'a yazdıkların gelsin", 'Getir');
    const due = kit.recapDue();
    if (due) return row('ozet', ['pie', 'gold'], `${C.monthName(due)} özetin hazır`, 'Harcamaların dallara ayrıldı', 'Bak');
    if (!standalone && now().data.prefs.home !== 'off') return inClaude && recall('gitti') ? row('home', ['phone', 'gold'], 'Uygulaman kuruldu mu?', 'Artık oraya yaz, burası ayrı', 'Kur') : row('home', ['phone', 'gold'], 'Ana ekranına ekle', 'Tek dokunuşla açılsın', 'Nasıl?');
    if (!inClaude && !empty && Date.now() > (recall('yedeksor') ?? Infinity)) return row('backup', ['box', 'plum'], 'Kayıtlarını yedekle', last ? `Son yedek ${kit.dayMonth(C.today(new Date(last)))}` : 'Yalnız bu telefondalar', 'Yedek al');
    return '';
  };
  kit.backedUp = () => { remember('yedek', Date.now()); remember('yedeksor', Date.now() + 30 * DAY); kit.render(); };
  Object.assign(DO, {
    home: () => (inClaude ? show('d-sheet', 'home') : guide()),
    homeoff: () => commit([['prefs', { home: 'off' }]], "Satır kaldırıldı; Ayarlar'da duruyor"),
    bring: () => show('d-sheet', 'bring', { code: '' }),
    bringoff: () => { remember('yeni', 1); kit.render(); toast("Satır kaldırıldı; Ayarlar'da duruyor"); },
    backup: () => kit.exportFile('json'),
    backupoff: () => { remember('yedeksor', Date.now() + 7 * DAY); kit.render(); toast('Bir hafta sonra yeniden hatırlatılır'); },
  });

  /* ---------- açılış ----------
     Simge her açılışta aynı #k= adresiyle gelir; alınmış kayıtlar bir daha yazılmaz. */
  kit.arrive = async () => {
    const hash = hashCode(), busy = Object.keys(live).length;
    if (inClaude) {
      if (phone && !standalone && !busy && !recall('kur7')) { remember('kur7', 1); if (recall('kur7')) DO.home(); } // bellek kapalıysa her açılışta önüne gelmesin
      return;
    }
    if (!bare() && recall('yedeksor') === null) remember('yedeksor', Date.now() + 7 * DAY);
    const mark = hash && markOf(hash), fresh = hash && recall('geldi') !== mark, back = hash && (place.ios && !standalone || fresh) ? C.fromBackup(await carry.unpack(hash)) : null;
    if (place.ios && !standalone) { if (hash || !recall('tarayici')) guide(back ? { n: back.count, ...(fresh ? { text: hash, mark } : {}) } : {}); return; }
    if (hash) history.replaceState(null, '', '#hareketler');
    if (back) await bringIn(mark, hash);
    if (standalone && bare() && !recall('yeni')) show('d-sheet', 'bring', { code: '' }, { first: true, ...(fresh && !back ? { bad: 'Bağlantıdaki kayıtlar eksik geldi.' } : {}) });
    else if (!standalone && place.android && !recall('tarayici')) guide(back ? { n: back.count } : {});
  };
})();
