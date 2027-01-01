/* Dört Kese: adım adım kayıt. Harcama, gelir, virman ve düzenli kayıtlar; düzeltme de aynı ekranlarla yapılır. */
(() => {
  'use strict';
  const { core: C, cats: K, logos: L, art: A, kit } = window.DK;
  const { esc, tidy, newId, ui, DO, DEF, now, once, vals, m, pic, ic, item, flip, dayRow, stepper, cta, picks, badge, live, go, push, stepBack, shut, show, pick, commit, recordOps, ruleOps } = kit;

  const today = () => now().day;
  const nameCat = (ct) => (ct ? C.nameOfCat(now().data, ct) : '');
  const sum = (d) => C.parseAmount(d.raw) || 0;

  /* ---------- tutar yazma ----------
     Kendi tuş takımımız: telefonun klavyesi açılıp ekranı kaplamaz. raw '1234,5' gibi düz yazıdır. */
  const typeKey = (raw, k) => {
    if (k === 'del') return raw.slice(0, -1);
    if (k === ',') return raw.includes(',') ? raw : (raw || '0') + ',';
    if (/,\d\d$/.test(raw) || (!raw.includes(',') && raw.length >= 9)) return raw;
    return (raw === '0' ? '' : raw) + k;
  };
  const showRaw = (raw) => { const [a, b] = raw.split(','); return a.replace(/\B(?=(\d{3})+$)/g, '.') + (b === undefined ? '' : ',' + b); };
  const rawOf = (k) => (k ? C.plain(k).replace(/[.−]/g, '') : '');
  const PAD = `<div class="pad" role="group" aria-label="Tuş takımı">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'].map((k) => `<button type="button" id="key-${k === ',' ? 'c' : k}" data-act="key" data-v="${k}" ${k === ',' || k === 'del' ? 'class="bare"' : ''} aria-label="${k === 'del' ? 'Sil' : k === ',' ? 'Virgül' : k}">${k === 'del' ? A.icon('del') : k}</button>`).join('')}</div>`;
  const amountParts = (d, title, tips = '', f = 'raw') => [
    ['top', `<h2 class="big-t mid">${title}</h2>`],
    ['num', `<div class="amount"><b class="${C.parseAmount(d[f]) ? '' : 'nil'}" style="--len:${Math.max(4, showRaw(d[f] || '0').length + 2)}" aria-live="polite">${showRaw(d[f] || '0')}<i></i>${kit.sign()}</b></div>`],
    ['tips', tips ? `<div class="mid tips">${tips}</div>` : ''],
    ['pad', PAD],
  ];
  /* Bilgisayar klavyesi de çalışır. */
  function amountKey(p, ev, f, next) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.tagName === 'INPUT') return;
    const k = /^\d$/.test(ev.key) ? ev.key : { ',': ',', '.': ',', Backspace: 'del' }[ev.key];
    if (k) { ev.preventDefault(); p.d[f] = typeKey(p.d[f] || '', k); kit.draw('d-flow'); } else if (ev.key === 'Enter' && !ev.target.closest?.('button')) { ev.preventDefault(); if (C.parseAmount(p.d[f])) next(p); }
  }

  /* ---------- hesap seçme: liste ya da kart destesi ---------- */
  const SETS = [['Hesaplar', 'bank', ['bank', 'cash', 'meal', 'save']], ['Kredi kartları', 'credit', ['credit']], ['Yatırımlar', 'trend', ['invest']]];
  function accParts(title, { at = '', not = '' } = {}) {
    const { data } = now(), v = vals(), list = data.wallet.filter((a) => a.id !== not);
    const row = (a) => `<button type="button" class="acc" id="acc-${esc(a.id)}" data-act="acc" data-v="${esc(a.id)}" ${kit.press(a.id === at)}>${badge(a, 'l')}<span class="tx"><b>${esc(C.accName(data, a.id))}</b><small>${esc(C.kindName(a))}${C.known(a) ? '' : ', bakiye yazılmadı'}</small></span>${C.known(a) ? `<span class="v ${v[a.id] > 0 ? 'up' : ''}">${m(v[a.id], true)}</span>` : ''}</button>`;
    const tile = (a) => kit.tileBox(a, v[a.id], { big: true, attrs: `id="acc-${esc(a.id)}" data-act="acc" data-v="${esc(a.id)}" ${kit.press(a.id === at)}` });
    return [
      ['top', `<h2 class="big-t">${title}</h2>`],
      ['how', `<div class="seg mini paperseg deckseg" role="group" aria-label="Görünüm"><button type="button" data-act="deck" data-v="1" id="deck-1" aria-label="Kartlar" ${kit.press(ui.deck)}>${A.icon('deck')}</button><button type="button" data-act="deck" data-v="" id="deck-0" aria-label="Liste" ${kit.press(!ui.deck)}>${A.icon('list')}</button></div>`],
      ['list', SETS.map(([n, i, kinds]) => { const on = list.filter((a) => kinds.includes(a.k)); return on.length ? `<h3 class="grp">${A.icon(i)}${n}</h3>${ui.deck ? `<div class="deck">${on.map(tile).join('')}</div>` : on.map(row).join('')}` : ''; }).join('')],
    ];
  }
  const deckAct = (p, b) => { ui.deck = Boolean(b.dataset.v); kit.remember('deste', ui.deck); };
  ui.deck = Boolean(kit.recall('deste'));

  /* Başka bir pencerenin üstünde tek hesap seçtirir. */
  kit.pickAcc = (title, at, done, not = '') => {
    const { data } = now(), v = vals();
    pick(title, data.wallet.filter((a) => a.id !== not).map((a) => [a.id, C.accName(data, a.id), `${esc(C.kindName(a))}${C.known(a) ? `, ${m(v[a.id], true)}` : ''}`, badge(a)]), done, at);
  };

  /* ---------- kayıt taslağı ----------
     y yön: out harcama, in gelir, mv virman. p.edit düzeltilen kayıt, p.rule düzeltilen düzenli kayıt. */
  const SAY = {
    out: { acc: 'Hangi hesaptan?', detail: 'Harcama detayları', add: 'Harcamayı ekle', edit: 'Harcama', rule: 'Düzenli harcama', back: 'Biri bana geri ödeyecek', backs: 'Hesabı sen ödediysen payını düş', due: 'geri gelecek', part: 'Geri gelecek kısmı yaz', whenback: 'Ne zaman gelir?', late: 'Sonra ödenecek', lates: 'Günü gelince onayına düşer', split: 'Taksitle öde', day: 'Ödeme günü' },
    in: { acc: 'Hangi hesaba?', detail: 'Gelir detayları', add: 'Geliri ekle', edit: 'Gelir', rule: 'Düzenli gelir', back: 'Bir kısmını geri vereceğim', backs: 'Sana ait olmayan payı düş', due: 'geri verilecek', part: 'Geri verilecek kısmı yaz', whenback: 'Ne zaman verilecek?', late: 'Sonra alınacak', lates: 'Günü gelince onayına düşer', split: 'Taksitle al', day: 'Yatacağı gün' },
    mv: { acc: 'Nereden aktarıyorsun?', to: 'Hangi hesaba?', add: 'Virmanı ekle', edit: 'Virman', rule: 'Düzenli virman', day: 'Aktarım günü' },
  };
  const blank = (y, more) => ({ y, s: '', h: '', raw: '', n: '', ct: '', cq: '', d: today(), nt: '', tr: '', back: false, bk: '', bd: '', late: false, fr: false, split: false, i: 3, reg: false, f: 'm', c: 0, u: false, w: 0, ...more });
  const side = (d) => (d.y === 'in' ? 'in' : 'out');
  const isInvest = (id) => C.kindOf(now().data, id) === 'invest';
  /* Yatırım hesabına para koymak yatırım kaydıdır; yatırımdan yatırıma geçiş virmandır. */
  const kind = (d) => (d.y === 'out' ? 'spend' : d.y === 'in' ? 'income' : isInvest(d.h) && !isInvest(d.s) ? 'invest' : 'move');
  const catId = (d) => d.ct || K.guess(d.n, side(d)) || (d.y === 'in' ? 'digerg' : 'diger');

  function recOf(d, t, old) {
    const y = kind(d), a = sum(d), n = tidy(d.n), keep = old ? Object.fromEntries(['r', 'o', 'nb'].filter((k) => old[k] != null).map((k) => [k, old[k]])) : {};
    if (y === 'move') return { d: d.d, a, s: d.s, h: d.h, n, ...keep, t };
    if (y === 'invest') return { d: d.d, a, k: now().data.accounts[d.h]?.g || 'diger', s: d.s, h: d.h, n, ...keep, t };
    const bk = d.back ? Math.min(C.parseAmount(d.bk) || 0, a) : 0;
    return { d: d.d, a, ct: catId(d), n, nt: tidy(d.nt), s: d.s, ...(y === 'spend' ? { i: d.split ? d.i : 1 } : {}), ...(d.tr ? { tr: d.tr } : {}), ...(bk ? { bk } : {}), ...(d.fr ? { fr: 1 } : {}), ...keep, t };
  }
  function ruleRec(d, t, more) {
    const y = d.y === 'mv' ? (kind(d) === 'invest' ? 'inv' : 'mv') : d.y;
    return { y, n: tidy(d.n), a: sum(d), f: d.f, d: d.d, s: d.s, c: d.c || null, u: d.u ? 1 : 0, w: d.w || 0, ...(d.y === 'mv' ? { h: d.h } : { ct: catId(d), nt: tidy(d.nt), ...(d.tr ? { tr: d.tr } : {}) }), ...(y === 'inv' ? { k: now().data.accounts[d.h]?.g || 'diger' } : {}), t, ...more };
  }
  /* Kaydedilecek işlemler. first: deftere hemen yazılan kayıt, next: sıradaki gün. */
  function plan(d, id, t) {
    const y = kind(d), day = today(), a = sum(d);
    if (d.late) { const r = ruleRec(d, t, { f: 'm', c: 1, u: 0, w: 0, once: 1 }); return { ops: [ruleOps(id, r)], rule: { ...r, id } }; }
    if (d.reg || (d.y === 'in' && d.split)) {
      const parts = d.reg ? null : C.shares({ d: d.d, a, i: d.i }), r = ruleRec(d, t, parts ? { f: 'm', a: parts.at(-1).amount, c: d.i, u: 0, w: 0 } : {});
      const done = C.lastBy(r, day), ops = [], rec = { ...recOf({ ...d, split: false }, t), a: parts ? parts[0].amount : a, r: id }, rid = C.occId({ rule: { id }, on: d.d });
      if (done) { r.done = done; ops.push(...recordOps(y, rid, rec)); }
      return { ops: [...ops, ruleOps(id, r)], rule: { ...r, id }, first: done ? { y, e: { ...rec, id: rid }, date: d.d } : null, skipped: done ? C.ahead({ ...r, id, done: null }, day).length - 1 : 0 };
    }
    const rec = recOf(d, t), back = rec.bk && d.bd ? [ruleOps('b_' + id, backRule(d, id, rec, t))] : [];
    return { ops: [...recordOps(y, id, rec), ...back], first: { y, e: { ...rec, id }, date: d.d } };
  }
  /* Geri gelecek ya da geri verilecek para, günü gelince onaya düşen tek seferlik bir kayıttır; bütçeye girmez. */
  function backRule(d, id, rec, t) {
    const { data } = now(), k = C.kindOf(data, d.s), acc = d.y === 'out' && k !== 'bank' && k !== 'cash' ? data.wallet.find((a) => a.k === 'bank')?.id || C.CASH : d.s;
    return { y: d.y === 'out' ? 'in' : 'out', n: rec.n || nameCat(rec.ct), a: rec.bk, f: 'm', d: d.bd, c: 1, u: 0, w: 0, once: 1, nb: 1, s: acc, ct: d.y === 'out' ? 'geri' : 'borc', nt: '', t };
  }

  /* Yeni kaydın listede nasıl görüneceği: satırı ve yanına yazılacaklar. ok: eksiği yok. */
  function preview(d, ok) {
    const day = C.isDay(d.d) ? d.d : today(), row = (ok && plan(d, 'yeni', 0).first) || { y: kind(d), e: { ...recOf({ ...d, d: day }, 0), id: 'yeni' }, date: day };
    if (d.reg) row.e = { ...row.e, r: 'yeni' };
    return { row, more: [d.late && C.isDay(d.d) ? C.shortDay(d.d) : '', d.reg ? C.FREQ_NAME[d.f].toLocaleLowerCase('tr') : '', d.y === 'in' && d.split ? `${d.i} taksit` : ''].filter(Boolean) };
  }
  const dayWord = (d) => (d.late ? SAY[d.y].day : d.reg ? 'İlk ' + SAY[d.y].day.toLocaleLowerCase('tr') : 'Tarih');

  /* ---------- son adımın parçaları ---------- */
  const next = (r) => C.nextOf(r)?.date;
  const freqLine = (d) => {
    const r = { d: d.d, f: d.f, c: d.c, w: +d.w }, done = C.isDay(d.d) ? C.lastBy(r, today()) : null, on = C.isDay(d.d) ? next({ ...r, done }) : null, gap = done ? C.ahead(r, today()).length - 1 : 0;
    return `${esc(kit.freqText({ ...r, d: C.isDay(d.d) ? d.d : today() }))}${d.c ? `, ${d.c} kez` : ''}. ${on ? `Sıradaki ${esc(kit.dayMonth(on))}${kit.yearOf(on)}.` : 'Sıradaki yok.'}${gap > 0 ? ` Aradaki ${gap} ödeme yazılmaz; gerekiyorsa tek tek ekle.` : ''}`;
  };
  /* Düzeltirken geçmiş bir gün seçilirse ne olacağını söyler. */
  function ruleLine({ d, rule: { old } }) {
    const on = C.isDay(d.d) && d.d < today() ? next({ ...C.reschedule(old, d, d.c, today()), f: d.f, w: +d.w }) : d.d;
    return on === d.d ? '' : `Geçmiş bir gün seçtin: düzen bu güne göre kurulur, geçmişe ödeme yazılmaz. ${on ? `Sıradaki ${esc(kit.dayMonth(on))}${kit.yearOf(on)}.` : 'Sıradaki yok.'}`;
  }
  function regBlock(p) {
    const { d } = p, S = SAY[d.y], out = d.y !== 'in', on = d.reg;
    const sub = `<div class="sub">${picks('freq', C.FREQ, d.f)}<div class="swrow"><span>Kaç kez?<small>${d.c ? (p.rule ? 'kalan ödeme sayısı' : 'sonra kendiliğinden biter') : 'sen bitirene kadar sürer'}</small></span>${stepper('count', d.c ? `${d.c} kez` : 'Süresiz', 'Kaç kez', d.c > 0, d.c < 360)}</div>
      <div><span class="label">Hafta sonuna denk gelirse</span>${picks('wend', [[0, 'Aynı gün'], [-1, 'Önceki cuma'], [1, 'Sonraki pazartesi']], d.w)}</div>
      <div class="swrow"><span>Onay istemeden yaz<small>${d.u ? 'günü gelince kendiliğinden yazılır' : 'günü gelince sana sorulur'}</small></span>${kit.toggle('id="f-u" data-f="u"', d.u, 'Onay istemeden yaz')}</div>
      <p class="note">${p.rule ? ruleLine(p) : freqLine(d)}</p></div>`;
    return `<div class="list">${p.rule ? `<div class="li">${pic('again', out ? 'plum' : 'green')}<span class="tx"><b>Ne sıklıkta?</b><small>${esc(kit.freqText({ d: C.isDay(d.d) ? d.d : today(), f: d.f }))}</small></span></div>` : flip('reg', pic('again', out ? 'plum' : 'green'), S.rule, on ? '' : 'Abonelik, kira, maaş gibi yinelenenler', on)}${on ? sub : ''}</div>`;
  }
  /* Bakiye yazıldıktan sonra girilen daha eski tarihli kayıt, o bakiyenin içinde zaten olabilir: kullanıcıya sorulur. */
  function stale(p) {
    const { d } = p, a = now().data.accounts[d.s], at = a && C.known(a) ? [a.bd, ...Object.keys(a.j || {})].filter(C.isDay).sort().at(-1) : '';
    if (!at || !C.isDay(d.d) || d.d >= at || d.fr || p.edit) return '';
    return a.k === 'credit' ? `Bu kartın borcunu ${kit.onDay(at)} yazdın. ${d.y === 'in' ? 'Bu iade' : 'Bu harcama'} o borca zaten dahilse aç.` : `Bu hesabın bakiyesini ${kit.onDay(at)} yazdın. ${d.y === 'in' ? 'Bu gelir o bakiyeye zaten dahilse' : 'Bu harcama o bakiyeden zaten düşmüşse'} aç.`;
  }
  function optBlock(p) {
    const { d } = p, S = SAY[d.y], a = sum(d), rows = [], old = p.edit;
    const bk = C.parseAmount(d.bk) || 0;
    rows.push(flip('back', pic('people', 'blue'), S.back, d.back ? '' : S.backs, d.back) + (d.back ? `<div class="sub"><div class="two">${kit.cash('bk', 'Ne kadarı?', d.bk)}${kit.date('bd', S.whenback, d.bd)}</div>${a > 1 ? picks('half', [[Math.round(a / 2), 'Yarısı'], [a, 'Tamamı']], bk) : ''}</div>` : ''));
    if (!old) rows.push(flip('late', pic('clock', 'gold'), S.late, S.lates, d.late));
    rows.push(flip('fr', pic('none', 'red'), 'Bakiyeyi etkileme', stale(p) || 'Kayıt tutulur, hesabın değişmez', d.fr));
    if (d.y === 'out' || !old) {
      const parts = a && d.split ? C.shares({ d: C.isDay(d.d) ? d.d : today(), a, i: d.i }) : [];
      rows.push(flip('split', pic('credit', 'grey'), S.split, d.split ? '' : 'Tutarı aylara böl', d.split) + (d.split ? `<div class="sub"><div class="swrow"><span>Kaç taksit?${parts.length ? `<small>${d.i} × ${m(parts.at(-1).amount)}, sonuncusu ${C.shortDay(parts.at(-1).date)} ${parts.at(-1).date.slice(0, 4)}</small>` : ''}</span>${stepper('inst', d.i, 'Taksit sayısı', d.i > 2, d.i < 60)}</div></div>` : ''));
    }
    return `<h3 class="over">SEÇENEKLER</h3><div class="list">${rows.join('')}</div>`;
  }
  function moreBlock(p) {
    const { d } = p, { data } = now(), mv = d.y === 'mv';
    const day = p.rule ? 'Sıradaki gün' : dayWord(d);
    const memo = mv ? 'n' : 'nt', label = mv ? 'Ad' : 'Not', has = tidy(d[memo]);
    return `<h3 class="over">AYRINTILAR</h3><div class="list">${dayRow('d', pic('cal', 'grey'), day, d.d)}${mv ? '' : item('trip', pic('plane', 'blue'), 'Seyahat', esc(data.trip[d.tr]?.n || 'Yok'))}${p.memo || has ? `<div class="li">${pic('memo', 'gold')}<label class="tx memo"><b>${label}</b><input id="f-${memo}" data-f="${memo}" value="${esc(d[memo])}" maxlength="120" autocomplete="off" placeholder="${mv ? 'Ev kirası payı, altın hesabı…' : 'Bir şey yaz'}"></label></div>` : item('memo', pic('memo', 'gold'), label, mv ? 'İsteğe bağlı' : 'Not ekle')}</div>`;
  }
  /* Düzeltmede ad, tutar ve hesap da buradan değişir. */
  function coreBlock(p) {
    const { d } = p, { data } = now(), acc = (id) => (id ? C.accName(data, id) : 'Seç'), a = sum(d), mv = d.y === 'mv', c = mv ? null : kit.catOf(catId(d));
    return `<div class="list">${mv ? '' : item('goto', kit.face(d.n, c.id), tidy(d.n) || c.n, tidy(d.n) ? esc(c.n) : 'Ad ve kategori', '', 'data-v="detail"')}${item('goto', pic('cash', 'green'), a ? C.money(a, kit.cur()) : 'Her seferinde sorulur', 'Tutar', '', 'data-v="amount"')}${item('goto', badge(data.accounts[d.s]) || pic('bank', 'grey'), acc(d.s), d.y === 'in' ? 'Yattığı hesap' : 'Çıktığı hesap', '', 'data-v="acc"')}${mv ? item('goto', badge(data.accounts[d.h]) || pic('bank', 'grey'), acc(d.h), 'Girdiği hesap', '', 'data-v="to"') : ''}</div>`;
  }
  /* Kaydedilince hesapların alacağı değer: bu kaydın etkisi eklenir, düzeltilen kaydın eskisi çıkarılır. */
  const kinds = () => once('kinds', (d) => Object.fromEntries(Object.values(d.accounts).map((a) => [a.id, { id: a.id, k: a.k }])));
  const effect = (y, e, at) => C.positions({ accounts: kinds(), spend: [], income: [], invest: [], move: [], [y]: [e] }, at);
  function turnLine(p, id, first) {
    const { data, day } = now(), a = data.accounts[id], { d } = p, at = d.d > day ? d.d : day, plus = d.y === 'in' || (d.y === 'mv' && id === d.h);
    if (!a) return '';
    const was = vals()[id], by = first ? (effect(first.y, first.e, at)[id] || 0) - (p.edit ? effect(p.edit.y, p.edit.old, at)[id] || 0 : 0) : 0;
    const text = !C.known(a) ? 'bakiye yazılmadı' : !first ? (d.late || d.reg ? `${m(was)}, günü gelince değişir` : m(was)) : by ? `<s>${m(was)}</s> → ${m(was + by)}` : d.fr ? 'bakiye değişmez' : m(was);
    return `<div class="foot-a">${badge(a)}<span class="tx"><b>${esc(C.accName(data, id))}</b><small>${text}</small></span><b class="${plus ? 'up' : 'dn'}">${plus ? '+' : '−'}${m(first ? first.e.a : sum(d))}</b></div>`;
  }
  function trouble(p) {
    const { d } = p, a = sum(d), bk = C.parseAmount(d.bk) || 0;
    if (!a && !p.rule) return 'Tutarı yaz';
    if (!d.s || (d.y === 'mv' && !d.h)) return 'Hesabı seç';
    if (d.y === 'mv' && d.s === d.h) return 'İki ayrı hesap seç';
    if (!C.isDay(d.d)) return 'Tarihi seç';
    if (d.back && !bk) return SAY[d.y].part;
    if (d.back && bk > a) return 'Geri ödenecek kısım tutarı geçemez';
    if (d.back && !p.edit && !C.isDay(d.bd)) return 'Geri ödeme gününü seç';
    return '';
  }

  /* ---------- akış ---------- */
  const STEPS = { out: ['acc', 'amount', 'detail', 'extra'], in: ['acc', 'amount', 'detail', 'extra'], mv: ['acc', 'to', 'amount', 'extra'] };
  const isEdit = (p) => p.edit || p.rule;
  /* Yeni kayıtta sıradaki adıma, düzeltmede özet sayfasına döner. */
  const onward = (p) => { p.open = false; if (isEdit(p)) return stepBack(p); const list = STEPS[p.d.y]; return go(p, list[list.indexOf(p.step) + 1]); };
  /* Hesap seçilince düzeltmede özete, yeni kayıtta sıradaki adıma geçer. preset: hesap dışında her şey belliyse gidilecek adım. */
  function choose(p, id) {
    const { d } = p, to = p.step === 'to';
    d[to ? 'h' : 's'] = id;
    if (d.s === d.h) d[to ? 's' : 'h'] = '';
    if (isEdit(p)) { p.step = p.hist.pop(); return; }
    const list = STEPS[d.y];
    (p.hist ??= []).push(p.step);
    p.step = (d.h || d.y !== 'mv') && p.preset ? p.preset : list[list.indexOf(p.step) + 1];
    p.preset = null;
  }
  /* Ad boşken iki öneri: altındaki kategoriler görünür kalır. Yazdıkça uzar. */
  const hintsFor = (p) => {
    const list = C.hints(now().data, side(p.d), p.d.n, tidy(p.d.n) ? 30 : 2), [h] = list;
    return list.length === 1 && h.ct === p.d.ct && K.fold(h.n) === K.fold(p.d.n) ? [] : list; // yazılanın aynısı kaldıysa liste alttaki alanı kapatmasın
  };
  function setName(p, n, ct) { Object.assign(p.d, { n, ct, cq: nameCat(ct) }); }

  function detailParts(p) {
    const { d } = p, { data } = now(), S = SAY[d.y], sd = side(d), hints = p.open ? hintsFor(p) : [], all = C.catsFor(data, sd), q = K.fold(d.cq), chosen = d.ct && data.cats.cat[d.ct], mark = L.markOf(tidy(d.n));
    const typedCat = p.catq && q, list = (typedCat ? all.filter((c) => K.fold(c.n).includes(q) || K.fold(data.cats.group[c.g].n).includes(q)) : all).filter((c) => c !== chosen), group = (c) => data.cats.group[c.g];
    const cell = (c, on) => `<button type="button" id="ct-${esc(c.id)}" data-act="ct" data-v="${esc(c.id)}" ${kit.press(on)}>${ic(c.i, group(c).c, '', on ? `<s>${A.icon('check')}</s>` : '')}${esc(c.n)}</button>`;
    return [
      ['top', `<h2 class="big-t">${S.detail}</h2>`],
      ['n', `<label class="field"><span class="label">Ad</span><input id="f-n" data-f="n" value="${esc(d.n)}" maxlength="60" autocomplete="off" autocapitalize="sentences" placeholder="${d.y === 'in' ? 'örn. Maaş' : 'örn. Market'}" role="combobox" aria-expanded="${hints.length > 0}" aria-controls="drop"></label>`],
      ['nl', mark ? L.box(mark, 'ic s') : '', 'nlogo'],
      ['drop', hints.length ? `<div class="drop" id="drop" role="listbox" aria-label="Öneriler">${hints.map((h, i) => { const c = data.cats.cat[h.ct] || data.cats.cat.diger; return `<button type="button" role="option" aria-selected="false" data-act="hint" data-v="${i}">${h.cat ? ic(c.i, group(c).c, 's') : kit.face(h.n, c.id, 's')}<span>${esc(h.n)}</span>${h.cat ? '<small>KATEGORİ</small>' : ''}</button>`; }).join('')}</div>` : '', 'dropbox'],
      ['cat', `<label class="field"><span class="label">Kategori</span><input id="f-cq" data-f="cq" value="${esc(d.cq)}" maxlength="40" autocomplete="off" placeholder="${d.y === 'in' ? 'örn. Ek iş' : 'örn. Restoran'}"></label>`],
      ['grid', `<div class="cats"><button type="button" class="new" id="ct-new" data-act="newcat">${`<span class="ic" aria-hidden="true">${A.icon('plus')}</span>`}Ekle</button>${chosen ? cell(chosen, true) : ''}${list.map((c) => cell(c, false)).join('')}</div>`],
    ];
  }

  /* Kart ödemesinde ekstre ve borcun tamamı, diğerlerinde hesabın tamamı tek dokunuşla yazılır. */
  function amountTips(p) {
    const { d } = p, { data, day } = now(), out = [], add = (k, t) => { if (k > 0 && !out.some(([v]) => v === k)) out.push([k, `${t} ${m(k)}`]); };
    if (d.y === 'mv' && C.kindOf(data, d.h) === 'credit') { const c = C.cardState(data, data.accounts[d.h], day); add(c.owed, c.closed ? 'Ekstre' : 'Bu dönem'); add(c.debt, 'Borcun tamamı'); } else if (d.y === 'mv' && C.known(data.accounts[d.s] || {}) && C.kindOf(data, d.s) !== 'credit') add(vals()[d.s], 'Tamamı');
    return (out.length ? picks('tip', out, sum(d)) : '') + (p.rule || d.reg ? cta('noamount', 'Tutar her seferinde sorulsun', 'text small') : '');
  }

  DEF.entry = {
    head: (p) => SAY[p.d.y].edit,
    look: (p) => ({ amount: 'amt', acc: 'bare', to: 'bare' }[p.step] || ''),
    bar: (p) => { if (isEdit(p) || p.step === 'done') return null; const s = STEPS[p.d.y]; return (s.indexOf(p.step) + 1) / s.length - (p.step === 'extra' ? 0.01 : 0); },
    canBack: kit.flowBase.canBack, back: kit.flowBase.back, bad: trouble,
    draft: (p) => { const a = sum(p.d), n = tidy(p.d.n); return a || n || isEdit(p) ? `${SAY[p.d.y].edit}: ${[a ? m(a) : '', n || (p.d.y === 'mv' ? '' : nameCat(p.d.ct))].filter(Boolean).join(', ') || 'düzeltme'}` : ''; },
    body(p) {
      const { d } = p, S = SAY[d.y];
      if (p.step === 'acc') return accParts(S.acc, { at: d.s });
      if (p.step === 'to') return accParts(S.to, { at: d.h, not: d.s });
      if (p.step === 'amount') return amountParts(d, 'Tutar ne kadar?', amountTips(p));
      if (p.step === 'detail') return detailParts(p);
      if (p.step === 'done') return doneParts(p);
      const look = isEdit(p) ? null : preview(d, !trouble(p)), plain = d.y !== 'mv' && !p.rule;
      return [
        ['top', isEdit(p) ? `<h2 class="big-t">${p.rule ? S.rule : S.edit}</h2>` : `<h2 class="big-t mid">İsteğe bağlı</h2><p class="note mid">Ek bilgi ekle ya da olduğu gibi kaydet</p>`],
        ['prev', look ? kit.rows([look.row], (r) => kit.entryRow(r, { flat: true, more: look.more })) : ''],
        ['core', isEdit(p) ? coreBlock(p) : ''],
        ['opt', plain ? optBlock(p) : ''],
        ['more', moreBlock(p)],
        ['reg', p.edit || p.rule?.old.once ? '' : `<h3 class="over">${p.rule ? 'TEKRAR' : 'GELİŞMİŞ SEÇENEKLER'}</h3>${regBlock(p)}`],
        ['end', isEdit(p) ? `${p.edit?.old.r && now().data.rule[p.edit.old.r] ? cta('torule', A.icon('again') + 'Düzenli kaydını aç', 'line') : ''}${p.rule ? cta('stop', p.rule.old.z ? A.icon('go') + 'Yeniden başlat' : A.icon('pause') + 'Durdur', 'line') : ''}${cta('del', A.icon('bin') + 'Sil', 'line red')}` : '', 'ctas'],
      ];
    },
    foot(p) {
      const { d } = p, S = SAY[d.y];
      if (p.step === 'acc' || p.step === 'to') return cta('newacc', A.icon('plus') + 'Başka bir hesap ekle');
      if (p.step === 'amount') return cta('next', isEdit(p) ? 'Tamam' : 'Devam', '', !sum(d));
      if (p.step === 'detail') return cta('next', isEdit(p) ? 'Tamam' : 'Devam');
      if (p.step === 'done') return cta('finish', 'Bitti', 'go') + cta('again', 'Bir tane daha ekle', 'text');
      const bad = trouble(p), t = bad ? null : plan(d, p.edit?.id || 'yeni', 0), first = p.rule ? null : t?.first;
      return (p.rule ? '' : (d.y === 'mv' ? turnLine(p, d.s, first) + turnLine(p, d.h, first) : turnLine(p, d.s, first))) + cta('save', bad || (isEdit(p) ? 'Kaydet' : S.add), d.y === 'out' && isEdit(p) ? '' : 'go', Boolean(bad));
    },
    on: {
      deck: deckAct,
      acc: (p, b) => { choose(p, b.dataset.v); return go(p); },
      newacc: () => push('account', kit.blankAcc(), { step: 'kind' }),
      key: (p, b) => { p.d.raw = typeKey(p.d.raw, b.dataset.v); },
      tip: (p, b) => { p.d.raw = rawOf(+b.dataset.v); },
      noamount: (p) => { p.d.raw = ''; return onward(p); },
      next: onward,
      hint: (p, b) => { const h = hintsFor(p)[+b.dataset.v]; setName(p, h.cat ? '' : h.n, h.ct); if (h.cat) p.d.n = h.n; p.own = false; p.open = false; p.catq = false; document.activeElement?.blur?.(); },
      ct: (p, b) => { p.d.ct = b.dataset.v; p.d.cq = nameCat(p.d.ct); p.own = true; p.catq = false; },
      newcat: (p) => { kit.newCat(side(p.d), (id) => { p.d.ct = id; p.d.cq = nameCat(id); p.own = true; p.catq = false; kit.draw('d-flow'); }); return false; },
      goto: (p, b) => { go(p, b.dataset.v); },
      trip: (p) => {
        const { data } = now(), list = [['', 'Yok'], ...data.trips.map((t) => [t.id, t.n, esc(C.spanText(t.f, t.e))]), ['+', 'Yeni seyahat ekle']];
        pick('Seyahat', list, (v) => { if (v === '+') push('trip', kit.blankTrip(), { step: 'form' }); else { p.d.tr = v; kit.draw('d-flow'); } }, p.d.tr);
        return false;
      },
      memo: (p) => { p.memo = true; kit.draw('d-flow'); document.getElementById(p.d.y === 'mv' ? 'f-n' : 'f-nt')?.focus(); return false; },
      half: (p, b) => { p.d.bk = C.plain(+b.dataset.v); },
      inst: (p, b) => { p.d.i = Math.max(2, Math.min(60, p.d.i + +b.dataset.v)); },
      freq: (p, b) => { p.d.f = b.dataset.v; },
      count: (p, b) => { const n = p.d.c + +b.dataset.v; p.d.c = n === 1 && b.dataset.v === '-1' && !p.rule ? 0 : n === 1 && !p.rule ? 2 : Math.max(0, n); },
      wend: (p, b) => { p.d.w = +b.dataset.v; },
      save, del, stop,
      torule: (p) => { kit.left('d-flow', p); DO.rule({ dataset: { v: p.edit.old.r } }); return false; },
      finish: () => { shut('d-flow'); return false; },
      again: (p) => { const { y, s } = p.d; show('d-flow', 'entry', blank(y, { s, d: p.d.d > today() ? today() : p.d.d }), { step: 'amount', hist: ['acc'] }); return false; },
    },
    change(p, f) {
      const { d } = p, { data } = now();
      if (f === 'n') {
        p.open = true;
        if (!p.own) { const k = K.fold(d.n), mine = k && C.hints(data, side(d), d.n, 1).find((h) => h.own && K.fold(h.n) === k), ct = mine ? mine.ct : K.guess(d.n, side(d)); d.ct = ct || ''; d.cq = nameCat(ct); }
      }
      if (f === 'cq') { p.catq = true; const c = C.catsFor(data, side(d)).find((x) => K.fold(x.n) === K.fold(d.cq)); d.ct = c?.id || ''; p.own = Boolean(d.ct); }
      if (['late', 'reg', 'split', 'back', 'fr'].includes(f) && d[f]) {
        const off = { late: ['reg', 'split', 'back', 'fr'], reg: ['late', 'split', 'back', 'fr'], split: d.y === 'in' ? ['late', 'reg', 'back', 'fr'] : ['late', 'reg'], back: ['late', 'reg', ...(d.y === 'in' ? ['split'] : [])], fr: ['late', 'reg', ...(d.y === 'in' ? ['split'] : [])] }[f];
        for (const k of off) if (d[k]) { d[k] = false; if (k === 'late') d.d = p.was || today(); }
        if (f === 'back' && !d.bd) d.bd = C.addDays(today(), 7);
      }
      if (f === 'late') { if (d.late) { p.was = d.d; if (d.d <= today()) d.d = C.addMonths(today(), 1); } else d.d = p.was || today(); }
    },
    focusin: (p, f) => { if (f === 'n' && !p.open) { p.open = true; kit.draw('d-flow', 'n'); } if (f === 'cq' && p.open) { p.open = false; kit.draw('d-flow', 'cat'); } },
    focusout(p, f) {
      if (f === 'n' && p.open) { p.open = false; kit.draw('d-flow', 'n'); }
      if (f === 'cq' && p.catq && !p.d.ct) { p.d.cq = ''; p.catq = false; kit.draw('d-flow'); }
    },
    key: (p, ev) => {
      if (p.step === 'amount') amountKey(p, ev, 'raw', (q) => DEF.entry.on.next(q));
      if (ev.key === 'Escape' && p.open) { ev.preventDefault(); p.open = false; kit.draw('d-flow', 'n'); }
    },
    resume: (p, id) => { if (p.step === 'extra') p.d.tr = id; else choose(p, id); },
  };
  /* Öneri listesi açıkken başka yere dokununca kapanır; listeye dokununca yazı kutusu odağını kaybetmez. */
  document.addEventListener('mousedown', (ev) => { if (ev.target.closest?.('.drop')) ev.preventDefault(); });
  document.addEventListener('pointerdown', (ev) => { const p = live['d-flow']; if (p?.open && !ev.target.closest('.drop') && ev.target.id !== 'f-n') { p.open = false; kit.draw('d-flow', 'n'); } });

  /* ---------- kaydetme ---------- */
  function save(p) {
    if (trouble(p)) return false;
    const { d } = p, t = Date.now();
    if (p.rule) return saveRule(p, t);
    if (p.edit) return saveEdit(p, t);
    const x = plan(d, newId(), t), before = vals();
    commit(x.ops, ADDED[kind(d)], true);
    p.done = doneOf(d, x, t);
    p.hist = [];
    p.step = 'done';
    go(p);
    for (const id of p.done.accs) tally(id, before[id]);
    return false;
  }
  const ADDED = { spend: 'Harcama eklendi', income: 'Gelir eklendi', move: 'Virman eklendi', invest: 'Yatırım eklendi' };
  /* Son sayfada yazılacaklar: ne eklendi, sırada ne var, hangi hesaplar değişti. x: plan() sonucu. */
  function doneOf(d, x, t) {
    const { data } = now(), y = kind(d), a = m(sum(d)), on = x.rule && next(x.rule), when = on ? `${kit.dayMonth(on)}${kit.yearOf(on)}` : '';
    return {
      text: d.late ? `${a} için hatırlatma kuruldu` : d.reg ? `${SAY[d.y].rule} kaydedildi` : d.split && d.y === 'in' ? `${a} ${d.i} taksitle alınacak` : { spend: `${a} harcaman eklendi`, income: `${a} gelirin eklendi`, move: `${a} aktarıldı`, invest: `${a} yatırımına eklendi` }[y],
      note: d.late ? `${when} günü onayına düşecek.` : x.rule ? (when ? `Sıradaki: ${when}.` : '') : d.back ? `${m(C.parseAmount(d.bk))} ${SAY[d.y].due}, günü gelince sorulacak.` : '',
      row: x.first || { y, e: { ...recOf(d, t), id: 'yeni', ...(d.reg ? { r: x.rule.id } : {}) }, date: d.d }, accs: x.first ? [d.s, d.h].filter((id) => id && data.accounts[id]) : [],
    };
  }
  /* Son sayfada bakiye eski değerinden yenisine sayarak gelir. Kutuda baştan beri yeni değer yazılıdır; canlandırma yarıda kalsa da o kalır. */
  function tally(id, from) {
    const box = document.querySelector(`#d-flow-body [data-tile="${CSS.escape(id)}"]`), el = box?.querySelector('.t-s>span'), bar = box?.querySelector('.t-b i'), a = now().data.accounts[id], to = vals()[id];
    if (!el || ui.hide || kit.calm() || from === to) return;
    const dir = a.k === 'credit' ? -1 : 1, last = el.innerHTML, put = (v) => { el.innerHTML = kit.amt(Math.round(v) * dir); if (bar) bar.style.width = `${Math.max(0, Math.min(100, ((v * dir) / a.lim) * 100))}%`; };
    const T = 750, WAIT = 1300, t0 = performance.now();
    put(from);
    el.classList.add('num');
    const end = () => { put(to); el.innerHTML = last; el.classList.remove('num'); }, late = setTimeout(end, WAIT + T + 300);
    requestAnimationFrame(function step(t) {
      if (!el.isConnected) return;
      const k = Math.min(1, Math.max(0, (t - t0 - WAIT) / T));
      if (k === 1) { clearTimeout(late); end(); return; }
      if (k) put(from + (to - from) * (1 - (1 - k) ** 3));
      requestAnimationFrame(step);
    });
  }
  /* Her akışın son sayfası: onay işareti, ne yapıldığı ve sonucu. Kayıt satırı ayrı durur ki hesaba ulaşınca yalnız o değişsin. */
  const okParts = (text, note, inner) => [['ok', `<div class="okmark">${A.icon('check')}</div><h2 class="big-t mid">${esc(text)}</h2>${note ? `<p class="note mid" style="margin-top:6px">${esc(note)}</p>` : ''}`], ['res', inner, 'done'], ['kept', kit.savedLine('mid')]];
  const bigTile = (id) => { const a = now().data.accounts[id]; return a ? `<div data-tile="${esc(id)}">${kit.tileBox(a, vals()[id], { big: true })}</div>` : ''; };
  const doneParts = ({ done: { row, text, note, accs } }) => okParts(text, note, kit.rows([row], (r) => kit.entryRow(r, { flat: true })) + accs.map(bigTile).join(''));
  /* Bağlı geri ödeme kaydı: varsa düzeltilir, yeni eklendiyse kurulur, kaldırıldıysa silinir. */
  function linkOps(id, d, rec, old, t) {
    const r = now().data.rule['b_' + id];
    if (rec?.bk && r) return [ruleOps('b_' + id, { a: rec.bk, ...(C.isDay(d.bd) ? { d: d.bd } : {}) })];
    if (rec?.bk && !old.bk && C.isDay(d.bd)) return [ruleOps('b_' + id, backRule(d, id, rec, t))];
    return r ? [ruleOps('b_' + id, null)] : [];
  }
  function saveEdit(p, t) {
    const { y, id, old } = p.edit, rec = recOf(p.d, old.t || t, old);
    commit([...recordOps(kind(p.d), id, rec, { ...old, id }, y), ...linkOps(id, p.d, rec, old, t)], 'Değişiklik kaydedildi', true);
    shut('d-flow');
    return false;
  }
  function saveRule(p, t) {
    const { id, old } = p.rule, { d } = p, rec = { ...ruleRec(d, old.t || t), ...C.reschedule(old, d, d.c, today()) };
    if (old.once) Object.assign(rec, { once: 1, c: 1, f: 'm', w: 0, u: 0 });
    if (old.nb) rec.nb = 1;
    if (old.z) rec.z = old.z;
    commit([ruleOps(id, kit.over(old, rec))], 'Düzenli kayıt güncellendi', true);
    shut('d-flow');
    return false;
  }
  function del(p) {
    if (p.rule) {
      const { id, old } = p.rule, loan = now().data.loans.find((l) => l.r === id);
      kit.ask('Düzenli kayıt silinsin mi?', `Bundan sonraki ödemeler gelmez. Daha önce deftere yazılanlar kalır.${loan ? ' Bağlı olduğu kredi taksitleri artık izlemez.' : ''}`, 'Sil', true).then((yes) => { if (yes) { commit([ruleOps(id, null), ...(loan ? [['loans', { x: { [loan.id]: { r: null, b: C.loanState(now().data, loan, today()).left, bd: today() } } }]] : [])], `${C.titleOf(now().data, C.RULE_KIND[old.y], old)} silindi`, true); shut('d-flow'); } });
      return false;
    }
    const { y, id, old } = p.edit;
    commit([[C.docOf(y, old.d), { x: { [id]: null } }], ...linkOps(id, p.d, null, old)], 'Kayıt silindi', true);
    shut('d-flow');
    return false;
  }
  /* Durdurulan kaydın günleri işlemez; yeniden başlayınca aradaki günler sorulmaz. */
  function stop(p) {
    const { id, old } = p.rule, on = !old.z;
    commit([ruleOps(id, on ? { z: 1 } : { z: null, done: C.lastBy(old, C.addDays(today(), -1)) || old.done || null })], on ? 'Durduruldu; istediğin zaman yeniden başlatabilirsin' : 'Yeniden başladı', true);
    shut('d-flow');
    return false;
  }

  /* ---------- açılışlar ---------- */
  /* b: hesabı belli olan düğme; more: önceden bilinen alanlar; preset: hesap seçilince atlanacak adım. */
  const start = (y, b, more, preset = null) => {
    const id = b.dataset?.v, acc = id && now().data.accounts[id] ? id : '';
    show('d-flow', 'entry', blank(y, { ...(acc ? { s: acc } : {}), ...more }), { step: acc ? STEPS[y][1] : 'acc', hist: acc ? ['acc'] : [], preset });
  };
  kit.startEntry = start;
  const draftOf = (y, e) => ({ ...blank(y === 'spend' ? 'out' : y === 'income' ? 'in' : 'mv'), s: e.s || C.CASH, h: e.h || '', raw: rawOf(e.a), n: e.n || '', ct: e.ct || '', cq: nameCat(e.ct), d: e.d, nt: e.nt || '', tr: now().data.trip[e.tr] ? e.tr : '', fr: Boolean(e.fr), split: e.i > 1, i: e.i > 1 ? e.i : 3, back: e.bk > 0, bk: C.plain(e.bk || null) });
  Object.assign(DO, {
    spend: (b) => start('out', b),
    income: (b) => start('in', b),
    move: (b) => start('mv', b),
    newrule: (b) => start(b.dataset.v === 'in' ? 'in' : b.dataset.v === 'mv' ? 'mv' : 'out', { dataset: {} }, { reg: true }),
    /* Hesap sayfasından: para yükle, para çek. */
    movein: (b) => show('d-flow', 'entry', blank('mv', { h: b.dataset.v }), { step: 'acc', hist: [], preset: 'amount' }),
    moveout: (b) => start('mv', b),
    paycard: (b) => {
      const { data, day } = now(), a = data.accounts[b.dataset.v], c = C.cardState(data, a, day), from = data.accounts[a.pay] && !data.accounts[a.pay].z ? a.pay : '';
      show('d-flow', 'entry', blank('mv', { h: a.id, s: from, raw: rawOf(c.owed || Math.max(0, c.debt)) }), from ? { step: 'amount', hist: ['acc'] } : { step: 'acc', hist: [], preset: 'amount' });
    },
    edit: (b) => {
      const { y, v } = b.dataset, e = now().data[y].find((x) => x.id === v);
      if (!e) return;
      const d = draftOf(y, e), link = now().data.rule['b_' + v];
      if (link) d.bd = C.nextOf(link)?.date || '';
      show('d-flow', 'entry', d, { step: 'extra', edit: { y, id: v, old: e } });
    },
    rule: (b) => {
      const r = now().data.rule[b.dataset.v];
      if (!r) return;
      const y = C.RULE_KIND[r.y], n = C.nextOf({ ...r, z: null });
      show('d-flow', 'entry', { ...draftOf(y, { ...r, d: n?.date || today() }), reg: true, f: r.f, c: (r.c && C.leftCount({ ...r, z: null })) || 0, u: Boolean(r.u), w: r.w || 0 }, { step: 'extra', rule: { id: r.id, old: r } });
    },
  });
  Object.assign(kit, { typeKey, showRaw, rawOf, PAD, amountParts, amountKey, accParts, deckAct, okParts, bigTile, today, entry: { blank, plan, kind, preview, dayWord, doneOf, doneParts, tally, ADDED } });
})();
