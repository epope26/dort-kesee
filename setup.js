/* Dört Kese: hesap ekleme ve düzeltme, kategori ve grup ekleme, resim seçme. */
(() => {
  'use strict';
  const { core: C, cats: K, logos: L, art: A, kit } = window.DK;
  const { esc, tidy, newId, DO, DEF, now, vals, m, pic, item, flip, cta, picks, tone, go, pop, show, shut, pick, commit, accountOps, typeKey, amountParts, amountKey, okParts, bigTile, today, ruleOps } = kit;

  /* ---------- hesap ---------- */
  const KIND = [
    ['bank', 'Banka hesabı', 'Maaşının yattığı, günlük kullandığın para', 'bank', 'blue'], ['credit', 'Kredi kartı', 'Borcu, limiti ve son ödeme günüyle', 'credit', 'red'], ['meal', 'Yemek kartı', 'Multinet, Pluxee, Edenred gibi', 'meal', 'gold'],
    ['cash', 'Nakit', 'Cüzdanındaki ya da evdeki para', 'cash', 'green'], ['save', 'Birikim hesabı', 'Kenara koyduğun para', 'purse', 'plum'], ['invest', 'Yatırım', 'Fon, altın, döviz, hisse, BES', 'trend', 'green'],
  ];
  const ASK = { bank: 'Hangi banka?', credit: 'Hangi bankanın kartı?', meal: 'Hangi yemek kartı?', cash: 'Adı ne olsun?', save: 'Birikiminin adı ne?', invest: 'Neye yatırdın?' };
  const SUM = { credit: 'Şu anki borcun ne kadar?', invest: 'Bugünkü değeri ne kadar?' };
  const COLOR = { bank: 3, credit: 0, meal: 4, cash: 5, save: 1, invest: 9 }, COLORS = ['Mor', 'Çam yeşili', 'Kırmızı', 'Mavi', 'Bal', 'Gri', 'Gül', 'Siyah', 'Menekşe', 'Yeşil'];
  kit.blankAcc = (more) => ({ k: 'bank', n: '', g: 'fon', raw: '', neg: false, lim: '', cut: '', due: '', pay: '', old: false, la: '', lm: '', c: null, q: null, nb: 0, ...more });
  const STEPS = (d) => ['kind', 'name', 'amount', ...(d.k === 'credit' ? ['card'] : []), 'look'];
  const domOf = (v) => { const n = parseInt(v, 10); return n >= 1 && n <= 31 ? n : 0; };
  const countOf = (v) => { const n = parseInt(v, 10); return n >= 1 && n <= 60 ? n : 0; };
  /* Taslağın kart olarak görünüşü. */
  /* Rengi seçilmemiş yeni hesap, öbürlerinde kullanılmayan bir renkle başlar. */
  const freeColor = (k) => { const used = now().data.wallet.map((a) => a.c ?? COLOR[a.k]); return [COLOR[k], ...COLORS.keys()].find((c) => !used.includes(c)) ?? COLOR[k]; };
  const face = (p) => { const { d } = p; return { id: p.id || 'yeni', k: d.k, n: tidy(d.n) || (d.k === 'invest' ? C.KIND_NAME[d.g] : C.ACCOUNTS[d.k]), g: d.g, b: d.k === 'credit' || d.k === 'invest' || d.raw !== '' || p.id ? 0 : null, c: d.c ?? (p.id ? COLOR[d.k] : freeColor(d.k)), q: d.q ?? undefined, nb: d.nb ? 1 : null, lim: C.parseAmount(d.lim) || null }; };
  const typedSum = (d) => (d.neg ? -1 : 1) * (C.parseAmount(d.raw) || 0);
  function preview(p) {
    const a = face(p), old = p.id && now().data.accounts[p.id], v = old ? vals()[p.id] : typedSum(p.d) * (p.d.k === 'credit' ? -1 : 1);
    return kit.tileBox(old ? { ...a, b: old.b } : a, v, { big: true });
  }
  /* Bankalar ve yemek kartları logolarıyla; dokunmak adı yazmaya yeter. */
  const brands = (list, at) => `<div class="cats" role="group" aria-label="Hazır adlar">${list.map(([n]) => `<button type="button" id="o-bank-${esc(n)}" data-act="bank" data-v="${esc(n)}" ${kit.press(n === at)}>${L.box(L.markOf(n, true), 'ic')}${esc(n)}</button>`).join('')}</div>`;
  function nameParts(p) {
    const { d } = p, q = K.fold(d.n), names = d.k === 'meal' ? K.MEALS : d.k === 'bank' || d.k === 'credit' || d.k === 'save' ? K.BANKS : [], list = names.filter(([n]) => !q || K.fold(n).startsWith(q) || K.fold(n).includes(' ' + q));
    return [
      ...(d.k === 'invest' ? [['g', `<span class="label">Türü</span>${picks('gkind', C.KINDS, d.g)}`]] : []),
      ['n', kit.text('n', 'Ad', d.n, { max: 40, ph: { bank: 'örn. Maaş hesabım', credit: 'örn. Ziraat Bankası', meal: 'örn. Multinet', cash: 'örn. Cüzdan', save: 'örn. Kenara koyduğum', invest: 'örn. Çeyrek altın' }[d.k] })],
      ['sug', list.length && !(list.length === 1 && K.fold(list[0][0]) === q) ? brands(list, d.n) : ''],
    ];
  }
  function cardParts(p) {
    const { d } = p, { data } = now(), pay = data.accounts[d.pay], debt = C.parseAmount(d.raw) || 0;
    return [
      ['lim', kit.cash('lim', 'Kart limiti', d.lim)],
      ['days', `<div class="two">${kit.text('cut', 'Hesap kesim günü', d.cut, { mode: 'numeric', max: 2, ph: 'örn. 25' })}${kit.text('due', 'Son ödeme günü', d.due, { mode: 'numeric', max: 2, ph: 'örn. 5' })}</div><p class="note" style="margin:8px 4px 0">Ayın kaçı olduğunu yaz. Ekstren ve ödeme hatırlatman bunlara göre çıkar.</p>`],
      ['pay', `<div class="list">${item('pay', pay ? kit.badge(pay) : pic('bank', 'blue'), pay ? C.accName(data, pay.id) : 'Seçilmedi', 'Ekstrenin ödendiği hesap')}</div>`],
      ['old', debt || p.id ? `<div class="list">${flip('old', pic('clock', 'gold'), 'Eski taksitlerim var', d.old ? '' : 'Borcun içinde sonraki aylara kalanlar', d.old)}${d.old ? `<div class="sub"><div class="two">${kit.cash('la', 'Kalan taksitler', d.la)}${kit.text('lm', 'Kaç ay sürecek?', d.lm, { mode: 'numeric', max: 2, ph: 'örn. 4' })}</div><p class="note">Buraya yazdığın tutar bu ayın ekstresine girmez, sonraki aylara bölünür. Borcunun içinde olmalı.</p></div>` : ''}</div>` : ''],
    ];
  }
  function lookParts(p) {
    const a = face(p), c = a.c, q = a.q ?? c % A.PATTERNS, brand = kit.lookOf({ ...a, nb: null });
    return [
      ['own', brand ? `<div class="seg paperseg" role="group" aria-label="Kartın görünümü">${[['', a.k === 'meal' ? 'Kartın tasarımı' : 'Banka tasarımı'], ['1', 'Kendi rengim']].map(([v, n]) => `<button type="button" id="own-${v || 0}" data-act="own" data-v="${v}" ${kit.press(Boolean(v) === Boolean(p.d.nb))}>${n}</button>`).join('')}</div>` : ''],
      ...(brand && !p.d.nb ? [] : [
      ['col', `<span class="label">Renk</span><div class="swatches" role="group" aria-label="Renk">${COLORS.map((n, i) => `<button type="button" class="c${i}" id="sw-${i}" data-act="col" data-v="${i}" aria-label="${n}" ${kit.press(i === c)}>${i === c ? A.icon('check') : ''}</button>`).join('')}</div>`],
      ['pat', `<span class="label">Desen</span><div class="pats" role="group" aria-label="Desen">${Array.from({ length: A.PATTERNS }, (_, i) => `<button type="button" class="c${c}" id="pt-${i}" data-act="pat" data-v="${i}" aria-label="Desen ${i + 1}" ${kit.press(i === q)}>${A.pattern(i)}</button>`).join('')}</div>`]]),
    ];
  }
  function accTrouble(p) {
    const { d } = p;
    if (d.k !== 'credit' || !['card', 'edit'].includes(p.step)) return '';
    if (d.cut !== '' && !domOf(d.cut)) return 'Kesim günü 1 ile 31 arasında olmalı';
    if (d.due !== '' && !domOf(d.due)) return 'Son ödeme günü 1 ile 31 arasında olmalı';
    if (d.old) {
      const a = C.parseAmount(d.la) || 0, max = p.id ? Math.max(0, -vals()[p.id]) : typedSum(d);
      if (!a || !countOf(d.lm)) return 'Kalan taksit tutarını ve ay sayısını yaz';
      if (a > max) return 'Kalan taksitler borcundan büyük olamaz';
    }
    return '';
  }
  function accRec(p) {
    const { d } = p, a = face(p), credit = d.k === 'credit', day = today(), la = d.old ? C.parseAmount(d.la) || 0 : 0;
    return {
      k: d.k, n: tidy(d.n), c: a.c, q: a.q ?? null, nb: a.nb, ...(d.k === 'invest' ? { g: d.g } : {}),
      ...(credit ? { lim: a.lim, cut: domOf(d.cut) || null, due: domOf(d.due) || null, pay: d.pay || null, ...(!p.id || d.la !== p.was?.la || d.lm !== p.was?.lm || d.old !== p.was?.old ? { later: la ? { a: la, m: countOf(d.lm), d: day } : null } : {}) } : {}),
    };
  }
  /* Banka hesabı yazılmadan önce kredi kartına bağlanmış düzenli gelirler: yeni hesaba alınması önerilir. */
  const strays = (id) => { const { data } = now(); return data.accounts[id]?.k === 'bank' ? data.rules.filter((r) => r.y === 'in' && !r.once && C.kindOf(data, r.s) === 'credit') : []; };
  const strayCard = (r) => { const { data } = now(); return `<div class="card" style="margin-top:14px"><p class="note">${esc(C.titleOf(data, 'income', r))} şu an ${esc(C.accName(data, r.s))} kredi kartına yazılıyor.</p><button type="button" class="cta soft" id="st-${esc(r.id)}" data-act="steer" data-v="${esc(r.id)}" style="margin-top:12px">Bundan sonra bu hesaba yazılsın</button></div>`; };
  const HEAD = (d) => ({ kind: 'Nasıl bir hesap?', name: ASK[d.k], amount: SUM[d.k] || 'Şu an ne kadar var?', card: 'Kart ayrıntıları', look: 'Nasıl görünsün?', edit: 'Hesabı düzenle' });
  DEF.account = {
    head: (p) => HEAD(p.d)[p.step] || 'Hesap',
    look: (p) => (p.step === 'amount' ? 'amt' : ''),
    bar: (p) => { const s = STEPS(p.d), i = s.indexOf(p.step); return i < 0 ? null : (i + 1) / s.length - (i === s.length - 1 ? 0.01 : 0); },
    ...kit.flowBase, bad: accTrouble, draft: ({ d, id }) => (id || tidy(d.n) || d.raw ? `Hesap: ${tidy(d.n) || C.ACCOUNTS[d.k]}` : ''),
    body(p) {
      const { d } = p, title = ['top', `<h2 class="big-t">${HEAD(d)[p.step]}</h2>${p.step === 'card' ? '<p class="note">İsteğe bağlı; sonra da ekleyebilirsin.</p>' : ''}`];
      if (p.step === 'kind') return [title, ['list', `<div class="list">${KIND.map(([k, n, s, i, h]) => item('kind', pic(i, h), n, esc(s), '', `data-v="${k}"`)).join('')}</div>`]];
      if (p.step === 'name') return [title, ...nameParts(p)];
      if (p.step === 'amount') return amountParts(d, (d.neg ? 'Hesap ne kadar ekside?' : HEAD(d).amount), { bank: cta('neg', d.neg ? 'Hesabım ekside değil' : 'Hesabım ekside', 'text small') + cta('unknown', 'Şimdilik bilmiyorum', 'text small'), credit: cta('zero', 'Borcum yok', 'text small'), invest: cta('zero', 'Henüz boş', 'text small'), cash: '' }[d.k] ?? cta('unknown', 'Şimdilik bilmiyorum', 'text small'));
      if (p.step === 'card') return [title, ...cardParts(p)];
      if (p.step === 'done') return okParts('Hesabın eklendi', d.k === 'credit' && !domOf(d.due) ? 'Son ödeme gününü yazarsan ödemeni hatırlatırım.' : '', bigTile(p.id) + strays(p.id).map(strayCard).join(''));
      if (p.step === 'look') return [title, ['prev', preview(p)], ...lookParts(p)];
      const a = now().data.accounts[p.id], used = busy(p.id);
      return [title, ['prev', preview(p)], ...nameParts(p), ...(d.k === 'credit' ? cardParts(p) : []), ...lookParts(p),
        ['end', cta('fix', A.icon('pen') + (d.k === 'credit' ? 'Borcu düzelt' : d.k === 'invest' ? 'Değeri güncelle' : 'Bakiyeyi düzelt'), 'line') + (p.id === C.CASH ? (a?.b != null ? cta('untrack', 'Nakdi takip etme', 'line red') : '') : used ? cta('close', A.icon('box') + 'Hesabı kapat', 'line red') : cta('del', A.icon('bin') + 'Sil', 'line red')), 'ctas']];
    },
    foot(p) {
      const { d } = p, bad = accTrouble(p);
      if (p.step === 'kind') return '';
      if (p.step === 'done') return cta('finish', 'Bitti', 'go');
      if (p.step === 'look') return cta('save', 'Hesabı ekle', 'go');
      if (p.step === 'edit') return cta('save', bad || 'Kaydet', '', Boolean(bad));
      return cta('next', bad || 'Devam', '', Boolean(bad) || (p.step === 'amount' && d.raw === ''));
    },
    on: {
      kind: (p, b) => { p.d.k = b.dataset.v; return go(p, 'name'); },
      gkind: (p, b) => { p.d.g = b.dataset.v; },
      bank: (p, b) => { p.d.n = b.dataset.v; const x = [...K.BANKS, ...K.MEALS].find(([n]) => n === p.d.n); if (x && !p.col) p.d.c = x[1]; if (p.step === 'name') return forward(p); },
      key: (p, b) => { p.d.raw = typeKey(p.d.raw, b.dataset.v); },
      neg: (p) => { p.d.neg = !p.d.neg; },
      zero: (p) => { p.d.raw = '0'; return forward(p); },
      unknown: (p) => { p.d.raw = ''; p.d.neg = false; return forward(p); },
      next: forward,
      pay: (p) => {
        const { data } = now(), v = vals();
        pick('Ekstreyi hangi hesaptan ödüyorsun?', [['', 'Seçme', 'Ödeme yaparken seçerim'], ...data.wallet.filter((a) => a.k === 'bank' || a.k === 'save' || a.id === C.CASH).map((a) => [a.id, C.accName(data, a.id), C.known(a) ? m(v[a.id], true) : '', kit.badge(a)])], (id) => { p.d.pay = id; kit.draw('d-flow'); }, p.d.pay, 'Seçersen bakiye tahmininde kart ödemen bu hesaptan düşer. Ödemeyi yine sen yaparsın.');
        return false;
      },
      col: (p, b) => { p.d.c = +b.dataset.v; p.col = true; },
      pat: (p, b) => { p.d.q = +b.dataset.v; },
      own: (p, b) => { p.d.nb = b.dataset.v ? 1 : 0; },
      save: saveAcc,
      steer: (p, b) => commit([ruleOps(b.dataset.v, { s: p.id })], 'Gelirin hesabı değişti', true),
      finish: () => { shut('d-flow'); return false; },
      fix: (p) => { DO.fix({ dataset: { v: p.id } }); return false; },
      untrack: (p) => { commit([accountOps(p.id, { b: null, bd: null, j: null, v: null })], 'Nakit bakiyesi artık izlenmiyor', true); shut('d-flow'); return false; },
      close: (p) => { kit.ask('Hesap kapatılsın mı?', 'Listelerden kalkar; geçmiş kayıtları ve istatistiklerin durur. Ayarlardan yeniden açabilirsin.', 'Kapat', true).then((yes) => { if (yes) { commit([accountOps(p.id, { z: today() })], 'Hesap kapatıldı', true); leave(p.id); } }); return false; },
      del: (p) => { commit([accountOps(p.id, null)], 'Hesap silindi', true); leave(p.id); return false; },
    },
    change(p, f) { if (f === 'n' && !p.col) { const x = [...K.BANKS, ...K.MEALS].find(([n]) => K.fold(n) === K.fold(p.d.n)); if (x) p.d.c = x[1]; } },
    key: (p, ev) => { if (p.step === 'amount') amountKey(p, ev, 'raw', forward); },
  };
  function forward(p) { const s = STEPS(p.d); if (accTrouble(p)) return false; return go(p, s[s.indexOf(p.step) + 1]); }
  const busy = (id) => { const { data } = now(); return C.touching(data, id).length > 0 || data.rules.some((r) => r.s === id || r.h === id) || data.wallet.some((a) => a.pay === id) || data.goals.some((g) => g.h === id); };
  const leave = (id) => { shut('d-flow'); if (kit.ui.acc === id) location.hash = '#varliklar'; };
  function saveAcc(p) {
    if (accTrouble(p)) return false;
    const { data, day } = now(), { d } = p, rec = accRec(p);
    if (p.id) { commit([accountOps(p.id, rec)], 'Hesap güncellendi', true); shut('d-flow'); return false; }
    /* Nakit her zaman var olan hesaptır; henüz takip edilmiyorsa yeni bir tane açılmaz, onun bakiyesi yazılır. */
    const cash = data.accounts[C.CASH], id = d.k === 'cash' && cash.b == null ? C.CASH : newId();
    Object.assign(rec, d.raw === '' && !['credit', 'invest'].includes(d.k) ? { b: null } : { b: C.baseFor(data, { id, k: d.k }, typedSum(d), day), bd: day }, { o: data.wallet.reduce((t, a) => Math.max(t, a.o || 0), 0) + 1 });
    commit([accountOps(id, rec)], 'Hesap eklendi', true);
    if (p.up) return pop(id);
    Object.assign(p, { id, step: 'done', hist: [] });
    return go(p);
  }
  Object.assign(DO, {
    newacc: (b) => { const k = b.dataset?.v; show('d-flow', 'account', kit.blankAcc(k ? { k } : {}), k ? { step: 'name', hist: ['kind'] } : { step: 'kind' }); },
    editacc: (b) => {
      const { data, day } = now(), a = data.accounts[b.dataset.v];
      if (!a) return;
      const rest = a.later ? C.shares({ d: C.addMonths(a.later.d, 1), a: a.later.a, i: a.later.m }).filter((x) => x.date > day) : [];
      const d = kit.blankAcc({ k: a.k, n: a.n || '', g: a.g || 'diger', lim: C.plain(a.lim || null), cut: String(a.cut || ''), due: String(a.due || ''), pay: data.accounts[a.pay] && !data.accounts[a.pay].z ? a.pay : '', old: rest.length > 0, la: C.plain(rest.reduce((t, x) => t + x.amount, 0) || null), lm: String(rest.length || ''), c: +tone(a).slice(1), q: a.q ?? null, nb: a.nb ? 1 : 0 });
      show('d-flow', 'account', d, { step: 'edit', id: a.id, col: a.c != null, was: { la: d.la, lm: d.lm, old: d.old } });
    },
  });

  /* ---------- kategori ve grup ---------- */
  const icons = (at) => `<div class="icons" role="group" aria-label="Simge">${A.PICKS.map((i) => `<button type="button" id="ico-${i}" data-act="icon" data-v="${i}" aria-label="${i}" ${kit.press(i === at)}>${A.icon(i)}</button>`).join('')}</div>`;
  const ownCats = () => now().data.cats.cats.filter((c) => c.own);
  DEF.cat = {
    head: (p) => (p.id ? 'Kategoriyi düzenle' : 'Yeni kategori'),
    body(p) {
      const { d } = p, { data } = now();
      return [['n', kit.text('n', 'Ad', d.n, { max: 40, ph: 'örn. Bahçe' })], ['g', p.side === 'in' ? '' : `<span class="label">Grubu</span>${picks('grp', [...data.cats.groups.filter((g) => g.id !== 'gelir').map((g) => [g.id, g.n]), ['+', '+ Yeni grup']], d.g)}`], ['i', `<span class="label">Simge</span>${icons(d.i)}`]];
    },
    foot: (p) => cta('save', p.id ? 'Kaydet' : 'Kategoriyi ekle', '', !tidy(p.d.n)) + (p.id ? cta('del', 'Sil', 'text red') : ''),
    on: {
      grp: (p, b) => { if (b.dataset.v !== '+') { p.d.g = b.dataset.v; return; } const keep = p; openGroup('', (id) => openCat({ ...keep.d, g: id }, keep)); return false; },
      icon: (p, b) => { p.d.i = b.dataset.v; },
      save: (p) => {
        const id = p.id || 'k' + newId(), { done } = p;
        if (!tidy(p.d.n)) return false;
        commit([['cats', { x: { [id]: { n: tidy(p.d.n), g: p.side === 'in' ? 'gelir' : p.d.g, i: p.d.i, t: p.t || Date.now() } } }]], p.id ? 'Kategori güncellendi' : `${tidy(p.d.n)} eklendi`, true);
        shut('d-pick');
        done?.(id);
        return false;
      },
      del: (p) => { kit.ask('Kategori silinsin mi?', 'Bu kategorideki kayıtlar silinmez, Diğer altında görünür.', 'Sil', true).then((yes) => { if (yes) { commit([['cats', { x: { [p.id]: null } }]], 'Kategori silindi', true); shut('d-pick'); } }); return false; },
    },
  };
  const openCat = (d, more) => { const { side, done, id, t } = more; show('d-pick', 'cat', d, { side, done, id, t }); };
  kit.newCat = (side, done) => openCat({ n: '', g: 'diger', i: 'tag' }, { side, done });
  const HUES = [...new Set(K.GROUPS.map((g) => g[2]))];
  DEF.newgroup = {
    head: (p) => (p.id ? 'Grubu düzenle' : 'Yeni grup'),
    body: (p) => [['n', kit.text('n', 'Ad', p.d.n, { max: 30, ph: 'örn. Yazlık' })], ['c', `<span class="label">Renk</span><div class="swatches" role="group" aria-label="Renk">${HUES.map((c, i) => `<button type="button" id="hue-${i}" data-act="hue" data-v="${c}" style="background:${c}" aria-label="Renk ${i + 1}" ${kit.press(c === p.d.c)}>${c === p.d.c ? A.icon('check') : ''}</button>`).join('')}</div>`], ['i', `<span class="label">Simge</span>${icons(p.d.i)}`]],
    foot: (p) => cta('save', p.id ? 'Kaydet' : 'Grubu ekle', '', !tidy(p.d.n)) + (p.id ? cta('del', 'Sil', 'text red') : ''),
    on: {
      hue: (p, b) => { p.d.c = b.dataset.v; },
      icon: (p, b) => { p.d.i = b.dataset.v; },
      save: (p) => {
        const id = p.id || 'g' + newId(), { done } = p;
        if (!tidy(p.d.n)) return false;
        commit([['cats', { g: { [id]: { n: tidy(p.d.n), c: p.d.c, i: p.d.i, o: p.o || Date.now() } } }]], p.id ? 'Grup güncellendi' : `${tidy(p.d.n)} grubu eklendi`, true);
        shut('d-pick');
        done?.(id);
        return false;
      },
      del: (p) => { kit.ask('Grup silinsin mi?', 'İçindeki kendi kategorilerin Diğer grubuna geçer; kayıtların silinmez.', 'Sil', true).then((yes) => { if (yes) { commit([['cats', { g: { [p.id]: null } }]], 'Grup silindi', true); shut('d-pick'); } }); return false; },
    },
  };
  const openGroup = (id, done) => { const g = id && now().data.cats.group[id], raw = id && kit.store.docs.cats?.g?.[id]; show('d-pick', 'newgroup', g ? { n: g.n, c: g.c, i: g.i } : { n: '', c: HUES[10], i: 'case' }, { id: g ? id : '', o: raw?.o, done }); };
  Object.assign(DO, {
    newgroup: (b) => openGroup(b?.dataset?.v || ''),
    newcat: (b) => kit.newCat(b.dataset.v === 'in' ? 'in' : 'out'),
    editcat: (b) => { const c = now().data.cats.cat[b.dataset.v], raw = kit.store.docs.cats?.x?.[b.dataset.v]; if (c?.own) openCat({ n: c.n, g: c.g, i: c.i }, { side: c.g === 'gelir' ? 'in' : 'out', id: c.id, t: raw?.t }); },
  });

  /* ---------- resim: hazır manzara ya da kendi fotoğrafın ---------- */
  /* Fotoğraf küçültülür ve öyle saklanır; belge sınırını aşmayan ilk boy kullanılır. */
  async function shrink(file) {
    const src = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
    const img = new Image();
    img.src = src;
    await img.decode();
    for (const [max, q] of [[1000, 0.8], [860, 0.7], [700, 0.6], [520, 0.5]]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const v = c.toDataURL('image/jpeg', q);
      if (v.length < 190000 && C.PICTURE.test(v)) return v;
    }
    return null;
  }
  /* d.v seçili manzara ya da kayıtlı resim, d.photo henüz kaydedilmemiş fotoğraf. */
  const scenes = (d) => {
    const own = d.photo || (d.v?.startsWith('pic-') ? kit.store.docs[d.v]?.v : '');
    return `<div class="scenes" role="group" aria-label="Resim">${A.SCENE_LIST.map(([id, n]) => `<button type="button" id="sc-${id}" data-act="scene" data-v="${id}" aria-label="${n}" ${kit.press(!own && d.v === id)}>${A.scene(id)}</button>`).join('')}<label class="shot" ${own ? 'aria-current="true"' : ''}>${own ? `<img class="scene" src="${own}" alt="Kendi fotoğrafın">` : `<span>${A.icon('image')}<br>Fotoğraf</span>`}<input type="file" accept="image/*" id="f-photo" data-photo></label></div>`;
  };
  const sceneAct = (p, b) => { p.d.v = b.dataset.v; p.d.photo = ''; };
  document.addEventListener('change', async (ev) => {
    const el = ev.target, dlg = el.closest?.('dialog')?.id, p = kit.live[dlg], file = el.files?.[0];
    if (el.dataset?.photo == null || !p || !file) return;
    const v = await shrink(file).catch(() => null);
    if (!v) return kit.toast('Bu fotoğraf açılamadı, başka birini dene');
    p.d.photo = v;
    kit.draw(dlg);
    p.on?.();
  });
  /* Kaydederken: yeni fotoğraf kendi belgesine yazılır, kullanılmayan eskisi silinir. [işlemler, saklanacak ad] */
  function photoOps(d, old) {
    const id = d.photo ? 'pic-' + newId() : d.v, ops = d.photo ? [[id, { v: d.photo }]] : [];
    if (old?.startsWith('pic-') && old !== id) ops.push([old, null]);
    return [ops, id];
  }
  Object.assign(kit, { scenes, sceneAct, photoOps, ownCats, openGroup, ACC_KIND: KIND });
})();
