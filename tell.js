/* Dört Kese: söyleyerek ekleme ekranı. Cümleyi say.js kayda çevirir; burada gösterilir, eksiği tamamlatılır, kaydedilir.
   Uygulama mikrofonu dinlemez: sesi yazıya telefonun kendi klavyesi çevirir, cümle de telefonun içinde çözülür. */
(() => {
  'use strict';
  const { core: C, cats: K, say: S, art: A, kit } = window.DK;
  const { $, esc, tidy, newId, DO, DEF, now, vals, m, pic, ic, item, dayRow, cta, badge, catOf, groupOf, go, push, shut, show, pick, commit, entry: E } = kit;

  const sideOf = (r) => (r.y === 'in' ? 'in' : 'out');
  const same = (a, b) => K.fold(a) === K.fold(b);
  /* base: cümleden anlaşılan yön ve ad. Kişi kaydı gelirden harcamaya ya da tersine çevirdiyse cümle o yönle yeniden okunur. */
  function read(p) {
    const { data, day } = now(), list = S.parse(data, day, p.d.t), base = list.map(({ y, n }) => ({ y, n })), sides = list.map((r, i) => (r.y !== 'mv' && mine(p.fix?.[i], r) && p.fix[i].side) || '');
    return (sides.some(Boolean) ? S.parse(data, day, p.d.t, sides) : list).map((r, i) => ({ ...r, base: base[i] }));
  }
  const mine = (f, base) => Boolean(f) && f.y === base.y && same(f.n, base.n);
  /* Cümledeki kayıtlar, ekranda değiştirilenleriyle birlikte. Değişiklik, cümledeki karşılığı aynı kaldıkça geçerlidir: sonradan yazılan söz onu geçer. */
  function recs(p) {
    const { data, day } = now();
    return read(p).map((r, i) => {
      const f = p.fix?.[i], x = { ...r, said: { ...r.said } };
      if (!mine(f, r.base)) return x;
      for (const k of ['s', 'h', 'd', 'ct']) if (f[k] && f[k][0] === r[k] && (k === 'd' || k === 'ct' || data.accounts[f[k][1]])) { x[k] = f[k][1]; x.said[k] = true; }
      if (x.y !== 'mv' && !x.f && x.i === 1) x.late = x.d > day;
      return { ...x, ask: S.lack(x, day) };
    });
  }
  function fix(p, i, k, v) {
    const r = read(p)[i], f = (p.fix ??= {})[i];
    if (!r) return;
    if (!mine(f, r.base)) p.fix[i] = { ...r.base };
    if (k === 'side') Object.assign(p.fix[i], { side: v === r.base.y ? '' : v, s: null, ct: null }); else p.fix[i][k] = [r[k], v]; // yön değişince hesap ve kategori yeniden seçilir
  }
  /* Ayrıntısı açık olan kayıt: dokunulan, yoksa ilk eksiği olan. */
  const at = (p, list) => (list[p.at] ? p.at : Math.max(0, list.findIndex((r) => r.ask)));
  const draftOf = (r) => E.blank(r.y, { s: r.s, h: r.h, raw: kit.rawOf(r.a), n: r.n, ct: r.ct, cq: r.ct ? C.nameOfCat(now().data, r.ct) : '', d: r.d, late: r.late, split: r.i > 1, i: r.i > 1 ? r.i : 3, reg: Boolean(r.f), f: r.f || 'm' });

  /* ---------- parçalar ---------- */
  const NEED = { tutar: 'Tutarı yaz', 'döviz': 'Tutarı yaz', hesap: 'Hesabı seç', hedef: 'Girdiği hesabı seç', 'gün': 'Günü seç', taksit: 'Taksit sayısını yaz', bakiye: 'Bakiyeyi ayrı yaz' };
  const ADD = { out: 'Harcamayı ekle', in: 'Geliri ekle', mv: 'Aktarımı ekle' };
  /* Örnekler kişinin kendi hesap adlarıyla yazılır. */
  function examples() {
    const { data } = now(), name = (k) => data.wallet.find((a) => a.k === k && a.n && !a.z)?.n, card = name('credit'), meal = name('meal');
    return [
      ['out', 'red', `Dün market 450 lira, ${card ? `${card} kartıyla` : 'nakit'}`, 'harcama'],
      ['list', 'gold', 'Kahve 120, simit 40, hepsi nakit', 'iki kayıt birden'],
      ...(meal ? [['meal', 'green', `Öğle yemeği 280, ${meal}`, 'yemek kartıyla']] : []),
      ['credit', 'blue', 'Ayakkabı 3.000, 3 taksit', 'taksitli'],
      ['again', 'plum', 'YouTube 80 lira, her ay', 'düzenli harcama'],
      ['swap', 'grey', 'Bankadan 1.000 çektim', 'hesaplar arası'],
    ];
  }
  const sentence = (p) => `<label class="sayin" data-t="${esc(p.d.t)}"><span class="sr">Cümlen</span><textarea id="f-t" data-f="t" maxlength="400" rows="1" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="Dün market 450 lira, nakit">${esc(p.d.t)}</textarea></label><button type="button" class="round small wipe" id="c-wipe" data-act="wipe" aria-label="Yazıyı sil">${A.icon('close')}</button><p class="note tip">${A.icon('mic')}<span>Klavyedeki mikrofona dokunup söyleyebilirsin; kayıt aşağıda belirir.</span></p>`;

  const debt = (r) => (r.s ? C.kindOf(now().data, r.s) === 'credit' : r.state === 'borç');
  function row(r, i, many, on) {
    const { day } = now(), last = r.ask === 'bakiye', d = { ...draftOf(r), s: r.s || '?', ...(last ? { y: 'mv', n: debt(r) ? 'Güncel borç' : 'Güncel bakiye' } : r.y === 'mv' && !r.h ? { n: r.g ? 'Yatırım' : 'Aktarım' } : {}) }, look = E.preview(d, !r.ask);
    const more = [...(r.d !== day && !r.late && C.isDay(r.d) ? [kit.dayName(r.d)] : []), ...look.more, ...(r.s ? [] : ['hesap?']), ...(r.y === 'mv' && !r.h ? [r.g ? 'hangi hesaba?' : 'nereye?'] : []), ...(r.i ? [] : ['kaç taksit?'])];
    look.row.e.id = 'say' + i;
    return kit.entryRow(look.row, { pre: 'y', flat: !many, act: many ? `data-act="sel" data-v="${i}" ${kit.press(on)}` : '', more, pill: r.a ? '' : 'tutar?' });
  }
  /* Kaydı engelleyen eksik, ya da bilmesi gereken bir şey. */
  function about(r) {
    const { data, day } = now(), d = draftOf(r), name = (id) => esc(C.accName(data, id));
    if (r.ask === 'bakiye' && r.s) return `Bu bir harcama değil, hesabın son durumu. ${name(r.s)} için ${debt(r) ? 'güncel borç' : 'bakiye'} olarak yazılsın mı?`;
    if (r.no && ['hesap', 'hedef', 'bakiye'].includes(r.ask)) return `“${esc(r.no)}” adında bir hesabın yok. Aşağıdan birini seç ya da yeni hesap ekle.`;
    if (r.ask) return { bakiye: 'Bu bir harcama değil, bir hesabın son durumu. Hangi hesap olduğunu aşağıdan seç.', tutar: 'Kaç lira olduğunu da yaz ya da söyle.', 'döviz': `Tutar başka bir para biriminde. Karşılığını ${esc(kit.sign())} olarak da yaz.`, hesap: 'Hangi hesap olduğunu aşağıdan seç.', hedef: r.g ? 'Bu bir yatırım. Hangi yatırım hesabına girdiğini aşağıdan seç.' : 'Paranın girdiği hesabı aşağıdan seç.', 'gün': 'Ne zaman olduğunu aşağıdan seç.', taksit: 'Kaç taksit olduğunu da yaz: “6 taksit” gibi.' }[r.ask];
    if (r.f) return `${r.y === 'in' ? 'Düzenli gelir' : r.y === 'mv' ? 'Düzenli virman' : 'Düzenli harcama'}: ${esc(kit.freqText({ d: r.d, f: r.f }).replace(/^Her/, 'her'))}. Günü gelince sana sorulur.`;
    if (r.late) return 'Günü gelince onayına düşer.';
    if (r.i > 1) { const parts = C.shares({ d: r.d, a: r.a, i: r.i }); return `${r.i} taksit, her biri ${m(parts.at(-1).amount)}. Sonuncusu ${esc(C.shortDay(parts.at(-1).date))} ${parts.at(-1).date.slice(0, 4)}.`; }
    return d.y === 'mv' && E.kind(d) === 'invest' ? 'Yatırım olarak yazılır.' : day < r.d ? 'İleri bir tarih.' : '';
  }
  /* Aynı ad zaten düzenliyse iki kez yazılmasın. */
  function twin(r, many) {
    if (r.y === 'mv' || r.f || !r.n) return '';
    const { data, day } = now(), y = C.RULE_KIND[r.y], wait = kit.asks().find((o) => C.RULE_KIND[o.rule.y] === y && same(C.titleOf(data, y, o.rule), r.n));
    if (wait && !many) return `<div class="list">${item('due', kit.face(r.n, wait.rule.ct), 'Onay bekleyen kaydın var', `${esc(C.titleOf(data, y, wait.rule))}, ${esc(kit.dayName(wait.date))}${wait.amount ? `, ${m(wait.amount)}` : ''}. Onu onaylaman yeterli.`, '', `data-v="${esc(wait.rule.id)}"`)}</div>`;
    const was = data[y].find((e) => e.r && data.rule[e.r] && e.d <= day && C.daysBetween(e.d, day) < 20 && same(e.n, r.n));
    if (wait) return `<p class="note hint">${A.icon('again')}<span>Bu adla onay bekleyen bir kaydın var; onu onaylaman yeterli.</span></p>`;
    return was ? `<p class="note hint">${A.icon('again')}<span>Düzenli ${y === 'income' ? 'gelirin' : 'harcaman'} olarak ${esc(kit.onDay(was.d))} zaten yazılmış: ${m(was.a)}.</span></p>` : '';
  }
  function details(r) {
    const { data } = now(), mv = r.y === 'mv', acc = (k, title, miss) => { const a = data.accounts[r[k]]; return item(k, a ? badge(a) : pic('bank', 'grey'), a ? C.accName(data, r[k]) : 'Hesap seç', a && !r.said[k] ? miss : r.said[k] === 'prev' ? 'Önceki kayıtla aynı hesap' : title); };
    if (r.ask === 'bakiye') return `<div class="list">${acc('s', 'Durumu yazılacak hesap', 'Durumu yazılacak hesap')}</div>`;
    const c = mv ? null : catOf(r.ct || (r.y === 'in' ? 'digerg' : 'diger')), list = mv ? [acc('s', 'Çıktığı hesap', 'Söylemedin; buradan çıkacak'), acc('h', 'Girdiği hesap', 'Söylemedin; buraya girecek')]
      : [item('side', r.y === 'in' ? pic('in', 'green') : pic('out', 'red'), r.y === 'in' ? 'Gelir' : 'Harcama', 'Kayıt türü'), acc('s', r.y === 'in' ? 'Yattığı hesap' : 'Çıktığı hesap', r.y === 'in' ? 'Hesap söylemedin; buna eklenecek' : 'Hesap söylemedin; bundan düşülecek'), item('ct', ic(c.i, groupOf(c.id).c), c.n, 'Kategori')];
    return `<div class="list">${list.join('')}${dayRow('d', pic('cal', 'grey'), E.dayWord(draftOf(r)), r.d)}</div>`;
  }

  /* ---------- ekran ---------- */
  DEF.say = {
    head: () => 'Söyle ya da yaz',
    canBack: kit.flowBase.canBack, back: kit.flowBase.back,
    draft: (p) => tidy(p.d.t),
    body(p) {
      if (p.step === 'done') return p.done.row ? E.doneParts(p) : kit.okParts(p.done.text, '', kit.rows(p.done.rows, (r) => kit.entryRow(r, { flat: true, date: r.date !== now().day })) + (p.done.accs.length === 1 ? kit.bigTile(p.done.accs[0]) : p.done.accs.length ? `<div class="tiles">${p.done.accs.map((id) => `<div data-tile="${esc(id)}">${kit.tileBox(now().data.accounts[id], vals()[id])}</div>`).join('')}</div>` : ''));
      const list = recs(p), i = at(p, list), r = list[i], many = list.length > 1, text = r ? about(r) : '';
      p.d.d = r?.d || ''; // tarih satırı seçili kaydındır
      return [
        ['top', '<h2 class="big-t">Söyle ya da yaz</h2>'],
        ['t', sentence(p)],
        ['eg', r ? '' : `<h3 class="over">ÖRNEKLER</h3><div class="list eg">${examples().map(([icon, hue, t, s]) => `<div class="li">${pic(icon, hue)}<span class="tx"><b>${esc(t)}</b><small>${s}</small></span></div>`).join('')}</div>`],
        ['prev', r ? `<h3 class="over">${many ? `${list.length} KAYIT` : 'KAYIT'}</h3><div class="picking">${kit.rows(list.map((x, k) => [x, k]), ([x, k]) => row(x, k, many, k === i))}</div>` : ''],
        ['why', text ? `<p class="note hint${r.ask ? ' must' : ''}">${A.icon(r.ask ? 'pen' : r.f ? 'again' : r.late || r.d > now().day ? 'clock' : r.y === 'mv' ? 'grow' : 'credit')}<span>${text}</span></p>` : ''],
        ['twin', r ? twin(r, many) : ''],
        ['more', r ? `${many ? `<h3 class="over">${esc((r.n || C.titleOf(now().data, E.kind(draftOf(r)), { ...r, s: r.s || '?' }) || 'Seçili kayıt').toLocaleUpperCase('tr'))}</h3>` : ''}${details(r)}` : ''],
      ];
    },
    foot(p) {
      if (p.step === 'done') return cta('finish', 'Bitti', 'go') + cta('again', 'Bir tane daha ekle', 'text');
      const list = recs(p), bad = list.findIndex((r) => r.ask), r = list[bad], many = list.length > 1, need = r && (!many && r.ask === 'bakiye' ? NEED.hesap : NEED[r.ask]);
      if (!many && r?.ask === 'bakiye' && r.s) return cta('state', debt(r) ? 'Borcu güncelle' : 'Bakiyeyi güncelle', 'go');
      return cta('save', !list.length ? 'Kaydı ekle' : r ? `${many ? `${bad + 1}. kayıt: ` : ''}${need}` : many ? `${list.length} kaydı ekle` : ADD[list[0].y], 'go', !list.length || bad >= 0) + (list.length === 1 && !r ? cta('full', 'Bütün ayrıntıları aç', 'text') : '');
    },
    on: {
      wipe: (p) => { Object.assign(p, { fix: null, at: null }); p.d.t = ''; kit.draw('d-flow'); $('f-t').focus(); return false; },
      sel: (p, b) => { p.at = +b.dataset.v; },
      side: (p) => {
        const i = at(p, recs(p));
        pick('Kayıt türü', [['out', 'Harcama', 'Hesaptan çıkan para', pic('out', 'red')], ['in', 'Gelir', 'Hesaba giren para', pic('in', 'green')]], (id) => { fix(p, i, 'side', id); kit.draw('d-flow'); }, recs(p)[i].y);
        return false;
      },
      s: (p) => account(p, 's'),
      h: (p) => account(p, 'h'),
      ct: (p) => {
        const { data } = now(), list = recs(p), i = at(p, list), side = sideOf(list[i]), done = (id) => { fix(p, i, 'ct', id); kit.draw('d-flow'); };
        pick('Kategori', [...C.catsFor(data, side).map((c) => [c.id, c.n, esc(groupOf(c.id).n), ic(c.i, groupOf(c.id).c)]), ['+', 'Yeni kategori ekle', '', pic('plus', 'gold')]], (id) => { if (id === '+') kit.newCat(side, done); else done(id); }, list[i].ct);
        return false;
      },
      due: (p, b) => { Object.assign(p.d, { t: '' }); shut('d-flow'); DO.occ(b); return false; },
      state: (p) => { const [r] = recs(p); shut('d-flow'); show('d-sheet', 'fix', { a: r.a ? C.plain(r.a) : '', neg: false }, { id: r.s }); return false; },
      /* Cümleden çıkan kayıt, adım adım eklemenin son sayfasında açılır; geri giderek her alanı değiştirilebilir. */
      full: (p) => { const [r] = recs(p); show('d-flow', 'entry', draftOf(r), { from: '', step: 'extra', hist: r.y === 'mv' ? ['acc', 'to', 'amount'] : ['acc', 'amount', 'detail'] }); return false; },
      save,
      finish: () => { shut('d-flow'); return false; },
      again: () => { DO.say(); return false; },
    },
    change(p, f, el) {
      if (f === 't') { el.parentElement.dataset.t = el.value; if (!tidy(el.value)) Object.assign(p, { fix: null, at: null }); }
      if (f === 'd' && C.isDay(p.d.d)) fix(p, at(p, recs(p)), 'd', p.d.d);
    },
    key: (p, ev) => { if (ev.key === 'Enter' && ev.target.id === 'f-t' && !ev.shiftKey) { ev.preventDefault(); ev.target.blur(); } },
    resume: (p, id) => { if (p.want) fix(p, p.want[0], p.want[1], id); p.want = null; },
  };
  function account(p, k) {
    const { data } = now(), v = vals(), list = recs(p), i = at(p, list), r = list[i], other = r.y === 'mv' ? r[k === 's' ? 'h' : 's'] : '';
    const title = r.ask === 'bakiye' ? 'Hangi hesap?' : r.y === 'mv' ? (k === 's' ? 'Nereden çıktı?' : 'Nereye girdi?') : r.y === 'in' ? 'Hangi hesaba?' : 'Hangi hesaptan?';
    pick(title, [...data.wallet.filter((a) => a.id !== other).map((a) => [a.id, C.accName(data, a.id), `${esc(C.kindName(a))}${C.known(a) ? `, ${m(v[a.id], true)}` : ''}`, badge(a)]), ['+', 'Başka bir hesap ekle', '', pic('plus', 'gold')]], (id) => {
      if (id === '+') { p.want = [i, k]; push('account', kit.blankAcc({ n: r.no || '', ...(r.g && k === 'h' ? { k: 'invest', g: r.g } : {}) }), { step: 'kind' }); } else { fix(p, i, k, id); kit.draw('d-flow'); }
    }, r[k]);
    return false;
  }
  function save(p) {
    const list = recs(p), t = Date.now(), before = vals();
    if (!list.length || list.some((r) => r.ask)) return false;
    const all = list.map((r, i) => { const d = draftOf(r); return { d, x: E.plan(d, newId(), t + i), t: t + i }; }); // sonraki kayıt listede üstte dursun
    commit(all.flatMap(({ x }) => x.ops), all.length > 1 ? `${all.length} kayıt eklendi` : E.ADDED[E.kind(all[0].d)], true);
    const done = all.map(({ d, x, t: at1 }) => E.doneOf(d, x, at1));
    p.done = all.length > 1 ? { text: `${all.length} kayıt eklendi`, rows: done.map((o) => o.row), accs: [...new Set(done.flatMap((o) => o.accs))] } : done[0];
    Object.assign(p, { hist: [], step: 'done' });
    go(p);
    for (const id of p.done.accs) E.tally(id, before[id]);
    return false;
  }

  /* Klavye ancak dokunuşun içinde istenirse açılır; o yüzden kutuya hemen geçilir. */
  DO.say = () => { show('d-flow', 'say', { t: '' }); $('f-t').focus({ preventScroll: true }); };
})();
