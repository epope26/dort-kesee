/* Dört Kese: alttan açılan pencereler. Onaylama, bakiye düzeltme, süzgeç, sınırlar, dökümler, ayarlar ve yedek. */
(() => {
  'use strict';
  const { core: C, art: A, kit } = window.DK;
  const { esc, ui, DO, DEF, store, now, once, vals, m, signed, pic, ic, item, flip, dayRow, cta, picks, badge, catOf, groupOf, rows, entryRow, soonRow, net, show, shut, pick, commit, recordOps, ask, toast, accountOps, ruleOps, inClaude, standalone, sum } = kit;
  const amountOf = (v) => C.parseAmount(v) || 0;
  const line = (a, b, note = '', cls = '') => `<p class="${cls}"><span>${a}${note ? `<small>${note}</small>` : ''}</span><b>${b}</b></p>`;
  const blank = (t, s = '') => `<div class="blank">${A.emptyPurse}<b>${t}</b>${s}</div>`;

  /* ---------- düzenli kaydın bir günü: onayla, atla ---------- */
  const WAS = { out: ['Ödendi mi?', 'Ödendi, yaz', 'Ödeme günü', 'Hangi hesaptan?'], in: ['Geldi mi?', 'Geldi, yaz', 'Geldiği gün', 'Hangi hesaba?'], inv: ['Yatırdın mı?', 'Yatırdım, yaz', 'Günü', 'Hangi hesaptan?'], mv: ['Aktardın mı?', 'Aktardım, yaz', 'Günü', 'Hangi hesaptan?'] };
  const onCard = (r, id) => r.y === 'in' && !r.once && C.kindOf(now().data, id) === 'credit'; // yatan para kart borcundan düşer; çoğu zaman yanlış hesap seçilmiştir
  const from = (r) => (now().data.accounts[r.s] ? r.s : C.CASH);
  DEF.occ = {
    head: (p) => { const r = now().data.rule[p.id]; return r ? C.titleOf(now().data, C.RULE_KIND[r.y], r) : 'Kayıt'; },
    body(p) {
      const { data, day } = now(), r = data.rule[p.id], { d } = p, first = r && C.nextOf(r);
      if (!first) return [['yok', '<p class="note">Bu kayıt işlenmiş ya da silinmiş.</p>']];
      const S = WAS[r.y], acc = data.accounts[d.s], late = first.date <= day, wait = C.ahead(r, day).length;
      return [
        ['top', `<p class="note">${esc(r.once ? (r.nb ? 'Geri ödeme' : 'Tek seferlik') : kit.freqText(r))}${r.once ? '' : `${r.c ? `, ${C.leftCount(r)} kez kaldı` : ''}`}. ${late ? `Günü: ${esc(kit.fullDay(first.date))}` : `Sıradaki ${esc(kit.fullDay(first.date))}, ${C.inDays(day, first.date)}`}.${wait > 1 ? ` Bekleyen ${wait} ödeme var; bu en eskisi.` : ''}</p>`],
        ['a', kit.cash('a', late ? S[0] : 'Tutar', d.a, { ph: 'Tutarı yaz' })],
        ['same', r.a && !r.once && amountOf(d.a) && amountOf(d.a) !== r.a ? `<div class="swrow"><span>Bundan sonra da bu tutar olsun<small>şu an ${m(r.a)}</small></span>${kit.toggle('id="f-keep" data-f="keep"', d.keep, 'Bundan sonra da bu tutar olsun')}</div>` : ''],
        ['more', `<div class="list">${dayRow('d', pic('cal', 'grey'), S[2], d.d)}${item('acc', acc ? badge(acc) : pic('bank', 'blue'), acc ? C.accName(data, acc.id) : 'Seçilmedi', S[3].replace('?', ''))}${r.h ? `<div class="li">${badge(data.accounts[r.h])}<span class="tx"><b>${esc(C.accName(data, r.h))}</b><small>Girdiği hesap</small></span></div>` : ''}</div>`],
        ['lead', r.once ? '' : d.s !== from(r) ? `<div class="swrow"><span>Bundan sonra da bu hesap olsun<small>şu an ${esc(kit.name(r.s))}</small></span>${kit.toggle('id="f-lead" data-f="lead"', d.lead, 'Bundan sonra da bu hesap olsun')}</div>` : onCard(r, d.s) ? `<p class="note">${esc(kit.name(d.s))} bir kredi kartı: yatan para kart borcundan düşer. Para bankaya yatıyorsa yukarıdan banka hesabını seç.</p>` : ''],
        ['end', `${cta('skip', r.once ? 'Vazgeçildi, sil' : 'Bu sefer atla', 'line')}${cta('rule', A.icon('pen') + 'Düzenle', 'line')}`, 'ctas'],
      ];
    },
    foot: (p) => { const r = now().data.rule[p.id]; return r && C.nextOf(r) ? cta('ok', C.nextOf(r).date <= now().day ? WAS[r.y][1] : 'Şimdiden yaz', 'go', !amountOf(p.d.a) || !C.isDay(p.d.d)) : ''; },
    on: {
      acc: (p) => { kit.pickAcc(WAS[now().data.rule[p.id].y][3], p.d.s, (id) => { const r = now().data.rule[p.id]; p.d.s = id; if (onCard(r, r.s) && !onCard(r, id)) p.d.lead = true; kit.draw('d-sheet'); }); return false; },
      ok: (p) => {
        const r = now().data.rule[p.id], o = r && C.nextOf(r), a = amountOf(p.d.a);
        if (!o || !a || !C.isDay(p.d.d)) return false;
        const { y, id, rec } = C.recordOf({ ...o, amount: a }, Date.now());
        Object.assign(rec, { d: p.d.d, s: p.d.s });
        if (p.d.d !== o.on && y === 'income' && !r.once) rec.o = o.on; // erken ya da geç yatan maaş kendi ayına sayılsın
        commit([...recordOps(y, id, rec), ruleOps(p.id, r.once ? null : { done: o.on, ...(p.d.keep ? { a } : {}), ...(p.d.lead ? { s: p.d.s } : {}) })], `${C.titleOf(now().data, y, rec)} yazıldı: ${m(a)}`, true);
        shut('d-sheet');
        return false;
      },
      skip: (p) => { const r = now().data.rule[p.id], o = r && C.nextOf(r); if (!o) return false; commit([ruleOps(p.id, r.once ? null : { done: o.on })], r.once ? 'Silindi' : `${kit.dayMonth(o.date)} atlandı`, true); shut('d-sheet'); return false; },
      rule: (p) => { shut('d-sheet'); DO.rule({ dataset: { v: p.id } }); return false; },
    },
  };

  /* ---------- bakiye düzeltme ---------- */
  DEF.fix = {
    head: (p) => { const a = now().data.accounts[p.id]; return a.k === 'credit' ? 'Borcu düzelt' : a.k === 'invest' ? 'Bugünkü değeri yaz' : C.known(a) ? 'Bakiyeyi düzelt' : 'Bakiyesini yaz'; },
    body(p) {
      const { data } = now(), a = data.accounts[p.id], v = vals()[p.id] * (a.k === 'credit' ? -1 : 1), t = amountOf(p.d.a) * (p.d.neg ? -1 : 1), diff = t - v, sure = C.known(a);
      return [
        ['top', `<p class="note">${esc(C.accName(data, p.id))}${sure ? `, şu an ${m(v)} görünüyor` : ''}</p>`],
        ['a', kit.cash('a', a.k === 'credit' ? 'Bankadaki güncel borcun' : a.k === 'invest' ? 'Bugün ne kadar ediyor?' : 'Gerçekte ne kadar var?', p.d.a, { ph: sure ? C.plain(Math.abs(v)) : '0' })],
        ['neg', a.k === 'bank' ? `<div class="swrow"><span>Hesap ekside</span>${kit.toggle('id="f-neg" data-f="neg"', p.d.neg, 'Hesap ekside')}</div>` : ''],
        ['say', p.d.a !== '' && sure && diff ? `<p class="note">Aradaki ${m(Math.abs(diff))} ${a.k === 'invest' ? (diff > 0 ? 'kazanç' : 'kayıp') : 'fark'} bugünün tarihiyle işlenir. Harcama ya da gelir sayılmaz, eski kayıtların değişmez.</p>` : !sure ? '<p class="note">Bugüne kadar yazdıkların bu tutarın içinde sayılır; bundan sonrakiler üstüne işler.</p>' : ''],
      ];
    },
    foot: (p) => cta('save', 'Kaydet', '', p.d.a === ''),
    on: {
      save: (p) => {
        if (p.d.a === '') return false;
        const { data, day } = now(), a = data.accounts[p.id], t = amountOf(p.d.a) * (p.d.neg ? -1 : 1);
        commit([accountOps(p.id, C.known(a) ? { j: C.adjusted(data, a, t, day), v: null } : { k: a.k, n: a.n || '', b: C.baseFor(data, a, t, day), bd: day })], 'Bakiye güncellendi', true);
        shut('d-sheet');
        kit.redraw();
        return false;
      },
    },
  };

  /* ---------- dökümler ---------- */
  const SPARE = { money: ['Elindeki para', 'Banka ve nakit; yemek kartı sayılmaz'], early: ['Gelecek ayın erken yatan geliri'], coming: ['Ay sonuna kadar gelecek'], debt: ['Kart borcu', 'Sonraki aylara kalan taksitler hariç'], dues: ['Bekleyen düzenli ödemeler'], planned: ['İleri tarihli yazdıkların'], reserve: ['Bütçe sınırlarından kalan'], habit: ['Olağan harcaman'], cushion: ['Kenarda kalsın dediğin'], income: ['Gelir'], sold: ['Bozdurduğun yatırım ve birikim'], spent: ['Harcama'], invested: ['Yatırdığın ve biriktirdiğin'] };
  DEF.spare = {
    head: () => 'Yatırıma ne kalır?',
    body() {
      const s = kit.spare(), minus = s.amount < 0, bank = s.wallet && !s.wallet.tracked;
      const note = { money: bank ? 'Banka bakiyeni yazmadın; yalnız bu ay girip çıkan sayıldı' : SPARE.money[1], habit: s.usual ? `Son ${s.usual.days} günün ortalaması, günde ${m(s.usual.perDay)}` : '' };
      return [
        ['top', s.ready ? `<p class="big-t ${minus ? 'dn' : 'up'}" style="font-size:38px">${m(s.amount)}</p><p class="note">${minus ? 'Bu ay sonuna kadar eksik kalan' : `${kit.dayMonth(s.end)} gününe kadar olan her şey düşüldükten sonra kalan`}</p>` : '<p class="note">Hesaplayabilmem için bankadaki paranı ya da gelirini yazman gerekiyor.</p>'],
        ['sum', `<div class="card sums">${s.lines.map((l) => line(SPARE[l.id][0], signed(l.amount), note[l.id] ?? SPARE[l.id][1])).join('')}${line(minus ? 'Eksik kalan' : 'Yatırıma ayırabileceğin', m(Math.abs(s.amount)), '', 'tot')}</div>`],
        ['why', s.by ? '' : '<p class="note">Bütçe sınırı koymadın, ortalama çıkaracak kadar da kayıt yok; bundan sonra harcayacakların düşülmedi. Sınır koyarsan hesap daha gerçekçi olur.</p>'],
        ['tip', '<p class="note">Bu bir hesap, yatırım tavsiyesi değil: yalnızca buraya yazdığın sayılardan çıkar.</p>'],
      ];
    },
    foot: () => (kit.spare().ready ? cta('put', A.icon('grow') + 'Yatırım yaz', 'go') : cta('acc', 'Bankadaki paramı yaz')) + cta('set', 'Sınırları ayarla', 'text'),
    on: {
      put: () => { shut('d-sheet'); const inv = now().data.wallet.filter((a) => a.k === 'invest'); if (!inv.length) DO.newacc({ dataset: { v: 'invest' } }); else kit.startEntry('mv', { dataset: {} }, inv.length === 1 ? { h: inv[0].id } : {}, inv.length === 1 ? 'amount' : null); return false; },
      acc: () => { shut('d-sheet'); const a = now().data.wallet.find((x) => x.k === 'bank'); if (a) DO.fix({ dataset: { v: a.id } }); else DO.newacc({ dataset: { v: 'bank' } }); return false; },
      set: () => { shut('d-sheet'); DO.budgetset(); return false; },
    },
  };
  DEF.dayinfo = {
    head: (p) => kit.fullDay(p.id),
    body(p) {
      const { data } = now(), all = once('line-all', (d, t) => C.timeline(d, t)), i = all.findIndex((x) => x.d === p.id), at = all[i], was = all[i - 1], list = data.list.filter((r) => r.date === p.id);
      const fixes = data.wallet.filter((a) => a.j?.[p.id]), shares = data.rows.filter((r) => r.k > 1 && r.date === p.id && C.kindOf(data, r.e.s) !== 'credit');
      return [
        ['top', at ? `<p class="note">Günün sonunda net varlık</p><p class="big-t">${m(at.total)}</p>${was ? `<p style="margin-top:8px">${net(at.total - was.total)}</p>` : ''}` : ''],
        ['list', list.length ? `<h3 class="over">O GÜN YAZILANLAR</h3>${rows(list, (r) => entryRow(r, { pre: 'gun' }))}` : ''],
        ['inst', shares.length ? `<h3 class="over">TAKSİTLER</h3>${rows(shares, (r) => entryRow(r, { pre: 'gt' }))}` : ''],
        ['fix', fixes.length ? `<h3 class="over">DÜZELTMELER</h3><div class="list">${fixes.map((a) => `<div class="li">${badge(a)}<span class="tx"><b>${esc(C.accName(data, a.id))}</b><small>bakiye düzeltmesi</small></span><span class="v">${signed(a.j[p.id])}</span></div>`).join('')}</div>` : ''],
        ['yok', list.length || fixes.length || shares.length ? '' : '<p class="note">Bu gün için ayrıca yazılmış bir hareket yok; değişim yeni eklenen bir hesaptan ya da krediden geliyor.</p>'],
      ];
    },
  };
  /* İstatistikte bir grubun, kategorinin ya da günün kayıtları. */
  DEF.list = {
    head: (p) => p.d.title,
    body(p) {
      const list = kit.statRows(p.d.id, p.d.from, p.d.to), total = sum(list.map((r) => r.amount)), by = new Map(), group = p.d.id && ui.s.by === 'grup' && ui.s.y !== 'income';
      for (const r of list) by.set(r.e.ct, (by.get(r.e.ct) || 0) + r.amount);
      const cats = [...by].sort((a, b) => b[1] - a[1]), span = p.d.from ? '' : `${kit.statSpan().title}, `;
      return [
        ['top', `<p class="big-t ${ui.s.y === 'income' ? 'up' : 'dn'}">${m(total)}</p><p class="note">${esc(span)}${list.length} kayıt</p>`],
        ['cats', group && cats.length > 1 ? `<div class="list">${cats.map(([ct, a]) => `<div class="li">${ic(catOf(ct).i, groupOf(ct).c, 's')}<span class="tx"><b>${esc(catOf(ct).n)}</b>${kit.meter(a / cats[0][1], groupOf(ct).c)}</span><span class="v">${m(a, true)}</span></div>`).join('')}</div>` : ''],
        ['rows', rows(list.slice(0, p.more || 60), (r) => entryRow(r, { pre: 'l', date: true })) + (list.length > (p.more || 60) ? cta('more', `Kalan ${list.length - (p.more || 60)} kaydı göster`, 'soft') : '')],
      ];
    },
    on: { more: (p) => { p.more = (p.more || 60) + 200; } },
  };

  /* ---------- düzenliler ---------- */
  const SIDE = { out: { t: 'Düzenli harcamalar', add: 'Düzenli harcama ekle', none: 'Düzenli harcaman yok', hint: 'Abonelik, kira, fatura gibi her ay yinelenenleri ekle; günü gelince sana sorulsun.' }, in: { t: 'Düzenli gelirler', add: 'Düzenli gelir ekle', none: 'Düzenli gelirin yok', hint: 'Maaşını ve gününü yaz; ne zaman geleceğini takvimde ve tahminde gör.' }, mv: { t: 'Düzenli virmanlar', add: 'Düzenli virman ekle', none: 'Düzenli virmanın yok', hint: 'Her ay birikime ya da yatırıma geçen parayı buradan kur.' } };
  DEF.regular = {
    head: (p) => SIDE[p.d.y].t,
    body(p) {
      const { data, day } = now(), { y } = p.d, mine = data.rules.filter((r) => (y === 'mv' ? r.y === 'mv' || r.y === 'inv' : r.y === y)), live = mine.filter((r) => !r.once && !r.z && C.nextOf(r)).map((r) => ({ r, o: C.nextOf(r) })).sort((a, b) => (a.o.date < b.o.date ? -1 : 1));
      const once1 = mine.filter((r) => r.once && C.nextOf(r)).sort((a, b) => (a.d < b.d ? -1 : 1)), off = mine.filter((r) => !r.once && (r.z || !C.nextOf(r))), S = SIDE[y];
      const li = (r, sub, v) => `<button type="button" class="li" id="ru-${esc(r.id)}" data-do="rule" data-v="${esc(r.id)}">${kit.faceOf(C.RULE_KIND[r.y], r)}<span class="tx"><b>${esc(C.titleOf(data, C.RULE_KIND[r.y], r))}</b><small>${sub}</small></span><span class="v ${y === 'in' ? 'up' : ''}">${v}</span>${A.icon('next')}</button>`;
      const price = (r) => (r.a ? m(r.a) : 'sorulur'), year = sum(live.map(({ r }) => C.perYear(r)));
      return [
        ['top', live.length ? `<p class="big-t ${y === 'in' ? 'up' : y === 'out' ? 'dn' : ''}">${m(sum(live.map(({ r }) => C.perMonth(r))), true)}</p><p class="note">ayda ortalama, yılda ${m(year, true)}</p>` : blank(S.none, S.hint)],
        ['live', live.length ? `<div class="list">${live.map(({ r, o }) => li(r, `${esc(kit.freqText(r))}, sıradaki ${esc(kit.dayMonth(o.date))}${kit.yearOf(o.date)}<br>${esc(kit.name(r.s))}${r.h ? ` → ${esc(kit.name(r.h))}` : ''}${r.c ? `, ${C.leftCount(r)} kez kaldı` : ''}${r.u ? ', kendiliğinden yazılır' : ''}`, price(r))).join('')}</div>` : ''],
        ['once', once1.length ? `<h3 class="over">TEK SEFERLİK BEKLEYENLER</h3>${rows(once1.map((rule) => ({ ...C.nextOf(rule), y: rule.y })), (o) => soonRow(o, { pre: 'rb', date: true, ask: o.date <= day }))}` : ''],
        ['off', off.length ? `<h3 class="over">DURAN VE BİTENLER</h3><div class="list">${off.map((r) => li(r, r.z ? 'Durduruldu' : 'Bitti', price(r))).join('')}</div>` : ''],
      ];
    },
    foot: (p) => cta('add', A.icon('plus') + SIDE[p.d.y].add),
    on: { add: (p) => { shut('d-sheet'); DO.newrule({ dataset: { v: p.d.y } }); return false; } },
  };

  /* ---------- süzgeçler ---------- */
  const accOpts = () => { const { data } = now(); return [['', 'Hepsi'], ...data.wallet.map((a) => [a.id, C.accName(data, a.id)])]; };
  const groupOpts = (side) => { const { data } = now(); return [['', 'Hepsi'], ...data.cats.groups.filter((g) => side === 'all' || (g.id === 'gelir') === (side === 'in')).map((g) => [g.id, g.n])]; };
  const labeled = (t, html) => `<span class="label">${t}</span>${html}`;
  DEF.filter = {
    head: () => 'Süz',
    body: ({ d }) => [
      ['y', labeled('Tür', picks('y', [['', 'Hepsi'], ['spend', 'Harcama'], ['income', 'Gelir'], ['move', 'Virman'], ['invest', 'Yatırım']], d.y || ''))], ['acc', labeled('Hesap', picks('acc', accOpts(), d.acc || '', 'slide'))],
      ['g', d.y === 'move' || d.y === 'invest' || d.y === 'income' ? '' : labeled('Grup', picks('g', groupOpts('out'), d.g || '', 'slide'))],
      ['when', `<div class="two">${kit.date('from', 'Şu günden', d.from)}${kit.date('to', 'Şu güne', d.to)}</div>`],
      ['reg', `<div class="list">${flip('reg', pic('again', 'plum'), 'Yalnız düzenliler', '', d.reg)}${flip('inst', pic('credit', 'grey'), 'Yalnız taksitliler', '', d.inst)}</div>`],
    ],
    foot: () => cta('ok', 'Göster') + cta('none', 'Süzgeci kaldır', 'text'),
    on: {
      y: (p, b) => { p.d.y = b.dataset.v; if (p.d.y && p.d.y !== 'spend') p.d.g = ''; }, acc: (p, b) => { p.d.acc = b.dataset.v; }, g: (p, b) => { p.d.g = b.dataset.v; },
      ok: (p) => { ui.keep = Object.fromEntries(Object.entries(p.d).filter(([, v]) => v)); ui.shown = 60; shut('d-sheet'); kit.render(); return false; },
      none: () => { ui.keep = {}; shut('d-sheet'); kit.render(); return false; },
    },
  };
  DEF.sfilter = {
    head: () => 'Süz',
    body: ({ d }) => [
      ['acc', labeled('Hesap', picks('acc', accOpts(), d.acc || ''))], ['g', ui.s.y === 'income' ? '' : labeled('Grup', picks('g', groupOpts('out'), d.g || ''))],
      ['reg', `<div class="list">${flip('reg', pic('again', 'plum'), 'Yalnız düzenliler', '', d.reg)}${ui.s.y === 'income' ? '' : flip('inst', pic('credit', 'grey'), 'Yalnız taksitliler', '', d.inst)}</div>`],
    ],
    foot: () => cta('ok', 'Göster') + cta('none', 'Süzgeci kaldır', 'text'),
    on: { acc: DEF.filter.on.acc, g: DEF.filter.on.g, ok: (p) => { ui.s.keep = Object.fromEntries(Object.entries(p.d).filter(([, v]) => v)); ui.s.at = null; shut('d-sheet'); kit.render(); return false; }, none: () => { ui.s.keep = {}; shut('d-sheet'); kit.render(); return false; } },
  };
  /* Ay seçme: yıl yıl gezilir. */
  DEF.month = {
    stay: false, head: () => 'Ay seç',
    body: (p) => [['y', `<div style="display:flex;align-items:center;justify-content:space-between"><button type="button" class="round sunk" data-act="year" data-v="-1" id="my-0" aria-label="Önceki yıl">${A.icon('back')}</button><b style="font-size:20px">${p.d.y}</b><button type="button" class="round sunk" data-act="year" data-v="1" id="my-1" aria-label="Sonraki yıl">${A.icon('next')}</button></div>`],
      ['m', `<div class="months">${C.MONTHS.map((n, i) => { const k = `${p.d.y}-${String(i + 1).padStart(2, '0')}`; return `<button type="button" id="mm-${k}" data-act="pick" data-v="${k}" ${k === p.at ? 'aria-current="date"' : ''}><b>${n}</b></button>`; }).join('')}</div>`]],
    on: { year: (p, b) => { p.d.y += +b.dataset.v; }, pick: (p, b) => { shut('d-sheet'); p.done(b.dataset.v); return false; } },
  };

  /* ---------- bütçe ---------- */
  const limitOps = (key, data, typed) => { const was = C.limitsAt(data, key).limits, set = {}; for (const [g, v] of Object.entries(typed)) if ((was[g] ?? null) !== v) set[g] = v == null ? -1 : v; return set; };
  DEF.budgetset = {
    head: () => 'Bütçe ayarları', fixes: true, draft: () => 'Bütçe ayarları',
    body(p) {
      const { data } = now(), { d } = p, gs = data.cats.groups.filter((g) => g.id !== 'gelir'), total = sum(gs.map((g) => amountOf(d['l_' + g.id])));
      return [
        ['start', `<label class="field"><span class="label">Bütçe ayın kaçında başlasın?</span><select id="f-start" data-f="start">${Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${+d.start === i + 1 ? 'selected' : ''}>Ayın ${kit.ofMonth(i + 1)}</option>`).join('')}</select></label><p class="note" style="margin:8px 4px 0">Maaş gününü seçersen bütçen maaştan maaşa hesaplanır.</p>`],
        ['cushion', `${kit.cash('cushion', 'Kenarda kalsın', d.cushion)}<p class="note" style="margin:8px 4px 0">Yatırıma ne kalır hesabında dokunulmayan pay.</p>`],
        ['lim', `<h3 class="over">AYLIK SINIRLAR</h3><div class="list">${gs.map((g) => `<label class="li lim">${ic(g.i, g.c, 's')}<span class="tx"><b>${esc(g.n)}</b></span><input data-f="l_${esc(g.id)}" id="f-l_${esc(g.id)}" inputmode="decimal" autocomplete="off" maxlength="16" placeholder="sınır yok" value="${esc(d['l_' + g.id] || '')}" aria-label="${esc(g.n)} sınırı"></label>`).join('')}</div>`],
        ['sum', `<p class="note">${total ? `Sınırların toplamı ${m(total)}. ` : ''}Buraya yazdıkların ${C.monthTitle(p.key)} ayından başlar, sen değiştirene kadar sonraki aylarda da geçerlidir.</p>`],
      ];
    },
    foot: () => cta('save', 'Kaydet'),
    on: {
      save: (p) => {
        const { data } = now(), { d } = p, typed = Object.fromEntries(data.cats.groups.filter((g) => g.id !== 'gelir').map((g) => [g.id, d['l_' + g.id] ? amountOf(d['l_' + g.id]) : null])), limits = limitOps(p.key, data, typed), cushion = amountOf(d.cushion), ops = [];
        if (Object.keys(limits).length || cushion !== C.limitsAt(data, p.key).cushion) ops.push(['m-' + p.key, { ...(Object.keys(limits).length ? { limits } : {}), cushion }]);
        if (+d.start !== data.prefs.startDay) ops.push(['prefs', { startDay: +d.start }]);
        if (ops.length) commit(ops, 'Bütçe ayarların kaydedildi', true);
        ui.b.key = null;
        shut('d-sheet');
        kit.render();
        return false;
      },
    },
  };
  DEF.group = {
    head: (p) => now().data.cats.group[p.id]?.n || 'Grup', draft: (p) => `${now().data.cats.group[p.id]?.n || 'Grup'} sınırı`,
    body(p) {
      const { data, day } = now(), g = data.cats.group[p.id], b = kit.budget(p.key), x = b.groups.find((q) => q.id === p.id) || { limit: null, fixed: 0, spent: 0, cats: [] }, limit = p.d.a === '' ? null : amountOf(p.d.a);
      if (!g) return [['yok', '<p class="note">Bu grup silinmiş.</p>']];
      const list = data.rows.filter((r) => r.y === 'spend' && !r.e.nb && catOf(r.e.ct).g === p.id && r.date >= b.start && r.date <= b.end), left = limit == null ? 0 : limit - x.spent, most = Math.max(1, ...x.cats.map((c) => Math.max(c.fixed, c.spent)));
      return [
        ['top', `<p class="note">${esc(C.spanText(b.start, b.end))} arasında harcanan</p><p class="big-t dn">${m(x.spent)}</p>${limit != null ? `<div style="margin-top:12px">${kit.meter(limit ? x.spent / limit : 1, left < 0 ? 'var(--down)' : g.c)}</div><p class="note" style="margin-top:7px">${m(limit)} sınırdan ${left < 0 ? `<b class="dn">${m(-left)} aşıldı</b>` : `<b>${m(left)}</b> kaldı${b.state === 'now' && left > 0 ? `, günde ${m(Math.floor(left / (C.daysBetween(day, b.end) + 1)), true)}` : ''}`}</p>` : ''}`],
        ['a', kit.cash('a', 'Aylık sınır', p.d.a, { ph: 'sınır yok' })],
        ['cats', x.cats.length ? `<div class="list">${x.cats.map((c) => `<div class="li">${ic(catOf(c.id).i, g.c, 's')}<span class="tx"><b>${esc(catOf(c.id).n)}</b>${c.fixed ? `<small>${m(c.fixed, true)} düzenli ya da kesin</small>` : ''}${kit.meter(Math.max(c.spent, c.fixed) / most, g.c)}</span><span class="v">${m(c.spent, true)}</span></div>`).join('')}</div>` : ''],
        ['rows', list.length ? `<h3 class="over">KAYITLAR</h3>${rows(list, (r) => entryRow(r, { pre: 'gr', date: true }))}` : ''],
        ['end', g.own ? cta('own', A.icon('pen') + 'Grubu düzenle', 'line') : '', 'ctas'],
      ];
    },
    foot: (p) => cta('save', 'Sınırı kaydet', '', (p.d.a === '' ? null : amountOf(p.d.a)) === (C.limitsAt(now().data, p.key).limits[p.id] ?? null)),
    on: {
      save: (p) => { commit([['m-' + p.key, { limits: limitOps(p.key, now().data, { [p.id]: p.d.a === '' ? null : amountOf(p.d.a) }) }]], p.d.a === '' ? 'Sınır kaldırıldı' : 'Sınır kaydedildi', true); shut('d-sheet'); return false; },
      own: (p) => { kit.openGroup(p.id); return false; },
    },
  };
  DEF.incomes = {
    head: (p) => catOf(p.id).n,
    body(p) {
      const { data } = now(), b = kit.budget(p.key), list = data.rows.filter((r) => r.y === 'income' && !r.e.r && r.e.ct === p.id && (r.e.o || r.date) >= b.start && (r.e.o || r.date) <= b.end), wait = data.rules.filter((r) => r.once && r.y === 'in' && r.ct === p.id && C.nextOf(r)).map((r) => ({ ...C.nextOf(r), y: 'in' }));
      return [['top', `<p class="big-t up">${m(sum(list.map((r) => r.amount)))}</p><p class="note">${esc(C.spanText(b.start, b.end))}</p>`], ['rows', rows(list, (r) => entryRow(r, { pre: 'ig', date: true }))], ['wait', wait.length ? `<h3 class="over">BEKLENEN</h3>${rows(wait, (o) => soonRow(o, { pre: 'iw', date: true }))}` : '']];
    },
  };
  DEF.bflow = { head: () => 'Paran nereye gidiyor', body: () => [['f', kit.flowSheet()]] };
  DEF.addon = {
    head: (p) => kit.fullDay(p.id),
    body: () => [['list', `<div class="list">${item('go', ic('out', '#a8323f'), 'Harcama', 'Bu güne bir harcama yaz', '', 'data-v="out"')}${item('go', ic('in', '#1f6b4a'), 'Gelir', 'Bu güne bir gelir yaz', '', 'data-v="in"')}${item('go', ic('swap', kit.MOVE_C), 'Virman', 'Hesapların arasında aktar', '', 'data-v="mv"')}</div>`]],
    on: { go: (p, b) => { shut('d-sheet'); kit.startEntry(b.dataset.v, { dataset: {} }, { d: p.id }); return false; } },
  };

  /* ---------- ayarlar ---------- */
  const WHERE = {
    opening: 'Defterin açılıyor.', cloud: 'Claude hesabının sana özel bölümünde saklanıyor. Aynı hesapla açtığın her cihazda aynı defteri görürsün.',
    waiting: 'Claude hesabında saklanıyor; son yazdıkların gönderilmeyi bekliyor.', late: 'Hesabına henüz ulaşılamadı; yazdıkların bu cihazda bekliyor.', device: 'Şimdilik yalnızca bu cihazda.',
    stuck: 'Bir bölümü hesabına yazılamadı, bu cihazda duruyor.', local: standalone ? 'Yalnızca bu telefonda, bu uygulamanın içinde saklanıyor; hiçbir yere gönderilmiyor. Uygulamayı ana ekrandan silersen kayıtların da silinebilir; ara sıra yedek al.' : 'Yalnızca bu cihazın tarayıcısında saklanıyor, hiçbir yere gönderilmiyor. Tarayıcı verisini silersen kayıtlar da silinir; düzenli yedek al.', volatile: 'Bu tarayıcı kayıt tutamıyor.',
  };
  const TINTS = [['krem', 'Krem', '#7a5d2b'], ['patlican', 'Patlıcan', '#6b2560'], ['zumrut', 'Zümrüt', '#0f6154'], ['gece', 'Lacivert', '#2a4a86']];
  kit.tintOf = (prefs) => (TINTS.some(([id]) => id === prefs.tint) ? prefs.tint : 'krem');
  const countText = kit.countText = (n) => [`${n.spend} harcama`, `${n.income} gelir`, `${n.invest} yatırım`, `${n.move} virman`, `${n.accounts} hesap ve kart`, `${n.rules} düzenli kayıt`].join(', ');
  const counts = kit.counts = () => { const { data } = now(); return { spend: data.spend.length, income: data.income.length, invest: data.invest.length, move: data.move.length, accounts: Object.keys(store.docs.wallet?.x || {}).length, rules: data.rules.length }; };
  DEF.settings = {
    stay: false, head: () => 'Ayarlar',
    body() {
      const { data } = now(), { prefs } = data, closed = Object.values(data.accounts).filter((a) => a.z), own = kit.ownCats(), groups = data.cats.groups.filter((g) => g.own), per = (y) => data.rules.filter((r) => !r.once && !r.z && (y === 'mv' ? r.y === 'mv' || r.y === 'inv' : r.y === y) && C.nextOf(r)).length;
      return [
        ['where', `<div class="card">${kit.savedLine()}<p class="note" style="margin-top:6px">${WHERE[store.status]} İçinde ${countText(counts())} var.${store.at ? ` Son kayıt saati ${new Date(store.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}.` : ''} Sürüm ${kit.version}.</p></div>`],
        ['home', standalone ? '' : `<div class="list">${item('home', pic('phone', 'gold'), 'Ana ekrana ekle', 'Tek dokunuşla uygulama gibi açılsın')}</div>`],
        ['look', `<h3 class="over">GÖRÜNÜM</h3><div class="card" style="margin:0"><div class="seg" role="group" aria-label="Gündüz ya da gece">${[['light', 'Gündüz', 'sun'], ['dark', 'Gece', 'moon'], ['', 'Otomatik', 'half']].map(([v, n, i]) => `<button type="button" id="mode-${v || 'auto'}" data-act="mode" data-v="${v}" ${kit.press((prefs.mode || '') === v)}>${A.icon(i)}${n}</button>`).join('')}</div><p class="note" style="margin:10px 2px 16px">${prefs.mode ? 'Sol üstteki düğme de gündüz ile gece arasında geçirir.' : 'Telefonun gündüz ya da gece ayarına uyar.'}</p><div class="swatches" role="group" aria-label="Renk takımı">${TINTS.map(([id, n, c]) => `<button type="button" id="tint-${id}" data-act="tint" data-v="${id}" style="background:${c}" aria-label="${n}" ${kit.press(kit.tintOf(prefs) === id)}>${kit.tintOf(prefs) === id ? A.icon('check') : ''}</button>`).join('')}</div></div>`],
        ['reg', `<h3 class="over">DÜZENLİ KAYITLAR</h3><div class="list">${item('regular', pic('again', 'plum'), 'Düzenli harcamalar', `${per('out')} kayıt`, '', 'data-v="out"')}${item('regular', pic('cash', 'green'), 'Düzenli gelirler', `${per('in')} kayıt`, '', 'data-v="in"')}${item('regular', pic('swap', 'gold'), 'Düzenli virman ve yatırımlar', `${per('mv')} kayıt`, '', 'data-v="mv"')}</div>`],
        ['opts', `<h3 class="over">TERCİHLER</h3><div class="list">${item('cur', pic('cash', 'gold'), 'Para birimi', esc(C.CURRENCIES.find(([c]) => c === prefs.currency)[1]))}${item('budget', pic('cal', 'blue'), 'Bütçe ayı ve sınırlar', `Ayın ${kit.ofMonth(prefs.startDay)} günü başlar`)}</div>`],
        ['cats', `<h3 class="over">KENDİ KATEGORİLERİN</h3><div class="list">${groups.map((g) => item('group', ic(g.i, g.c), g.n, 'grup', '', `data-v="${esc(g.id)}"`)).join('')}${own.map((c) => item('cat', ic(c.i, groupOf(c.id).c), c.n, esc(groupOf(c.id).n), '', `data-v="${esc(c.id)}"`)).join('')}<button type="button" class="li add" data-act="newcat" id="set-cat">${A.icon('plus')}Kategori ekle</button></div>`],
        ['closed', closed.length ? `<h3 class="over">KAPATILAN HESAPLAR</h3><div class="list">${closed.map((a) => `<div class="li">${badge(a)}<span class="tx"><b>${esc(C.accName(data, a.id))}</b><small>${esc(C.kindName(a))}</small></span><button type="button" class="cta small soft" data-act="reopen" data-v="${esc(a.id)}">Yeniden aç</button></div>`).join('')}</div>` : ''],
        ['files', `<h3 class="over">YEDEK VE DIŞA AKTARMA</h3><div class="list">${item('file', pic('box', 'plum'), 'Yedek al', 'Bütün kayıtların tek dosyada', '', 'data-v="json"')}<label class="li">${pic('undo', 'blue')}<span class="tx"><b>Yedekten yükle</b><small>Daha önce aldığın dosyayı seç</small></span>${A.icon('next')}<input type="file" class="cover" id="f-import" accept=".json,application/json" data-import aria-label="Yedekten yükle"></label>${inClaude ? '' : item('bring', pic('copy', 'gold'), "Claude'daki kayıtları getir", 'Kopyala, buraya yapıştır')}${item('file', pic('list', 'green'), 'Tablo olarak indir', 'Excel ile açılan CSV dosyası', '', 'data-v="csv"')}${item('file', pic('cal', 'red'), 'Takvime ekle', 'Ödeme ve maaş günleri, bir gün önce hatırlatmalı', '', 'data-v="ics"')}</div>`],
        ['wipe', cta('wipe', A.icon('bin') + 'Bütün kayıtları sil', 'line red')],
      ];
    },
    on: {
      mode: (p, b) => { store.patch(['prefs', { mode: b.dataset.v || null }]); },
      tint: (p, b) => { store.patch(['prefs', { tint: b.dataset.v }]); },
      regular: (p, b) => { DO.regular(b); return false; },
      cur: () => { pick('Para birimi', C.CURRENCIES.map(([c, n, s]) => [c, n, s]), (v) => { store.patch(['prefs', { currency: v }]); }, now().data.prefs.currency, 'Yalnız simge değişir; yazdığın tutarlar başka paraya çevrilmez.'); return false; },
      budget: () => { DO.budgetset(); return false; },
      group: (p, b) => { kit.openGroup(b.dataset.v); return false; }, cat: (p, b) => { DO.editcat(b); return false; },
      newcat: () => { kit.newCat('out', () => kit.redraw()); return false; },
      reopen: (p, b) => { commit([accountOps(b.dataset.v, { z: null })], 'Hesap yeniden açıldı', true); },
      file: (p, b) => { exportFile(b.dataset.v); return false; },
      home: () => { DO.home(); return false; }, bring: () => { DO.bring(); return false; },
      wipe: () => { wipeAll(); return false; },
    },
  };
  async function saveFile(filename, text, type) {
    if (inClaude) {
      const d = await window.claude.use('downloads').catch(() => null);
      if (!d) throw { code: 'unavailable' };
      await d.save({ filename, data: text });
      return;
    }
    const file = new File([text], filename, { type });
    if (standalone && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const FILES = {
    json: { type: 'application/json', make: () => kit.backupText(), ok: 'Yedek hazırlandı. Dosyayı güvenli bir yerde sakla.' },
    csv: { type: 'text/csv', make: () => C.toCsv(now().data), ok: 'Tablo hazırlandı.' },
    ics: { type: 'text/calendar', make: () => C.toIcs(now().data, now().day, new Date().toISOString().replace(/[-:]|\.\d+/g, '')), ok: 'Takvim dosyası hazırlandı. Dosyayı açıp takvimine eklemeyi onayla.' },
  };
  const exportFile = kit.exportFile = async (kind) => {
    const f = FILES[kind], text = f.make();
    try {
      await saveFile(`dort-kese-${C.today()}.${kind}`, text, f.type);
      toast(f.ok);
      if (kind === 'json') kit.backedUp();
    } catch (e) {
      if (e?.code === 'declined' || e?.name === 'AbortError') { toast('Dosya kaydedilmedi.'); return; }
      const sorry = 'Bu ekranda dosya indirilemiyor.';
      if (kind === 'ics') { toast(`${sorry} Sayfayı tarayıcıda açıp yeniden dene.`); return; }
      try { await navigator.clipboard.writeText(text); toast(`${sorry} İçerik panoya kopyalandı; bir nota yapıştırıp sakla.`); } catch { toast(`${sorry} Sayfayı tarayıcıda açıp yeniden dene.`); }
    }
  };
  async function importFile(input) {
    const file = input.files[0];
    if (!file) return;
    const text = await file.text().catch(() => '');
    input.value = '';
    if (await kit.take(text) === null) toast('Bu dosya bir Dört Kese yedeği değil.');
  }
  document.addEventListener('change', (ev) => { if (ev.target.dataset?.import != null) importFile(ev.target); });
  async function wipeAll() {
    const text = countText(counts());
    if (!await ask('Bütün kayıtlar silinsin mi?', `${text[0].toLocaleUpperCase('tr') + text.slice(1)}, hedeflerin ve ayarların silinecek. Geri alınamaz. Önce yedek almanı öneririm.`, 'Hepsini sil', true)) return;
    store.wipe();
    for (const k of ['taslak', 'yarim']) kit.remember(k, null);
    Object.assign(ui, { q: '', keep: {}, finding: false, acc: null });
    ui.s.keep = {};
    shut('d-sheet');
    location.hash = '#hareketler';
    toast('Bütün kayıtlar silindi');
  }

  /* ---------- açılışlar ---------- */
  const sheet = (name, d, more) => show('d-sheet', name, d, more);
  const planKey = () => (ui.tab === 'butce' && ui.b.seg === 'butce' ? kit.budgetKey() : kit.period());
  Object.assign(DO, {
    occ: (b) => { const r = now().data.rule[b.dataset.v], o = r && C.nextOf(r); if (o) sheet('occ', { a: C.plain(o.amount || null), d: o.date <= now().day ? o.date : now().day, s: from(r), keep: false, lead: false }, { id: r.id }); else if (r) DO.rule(b); },
    fix: (b) => sheet('fix', { a: '', neg: vals()[b.dataset.v] < 0 && now().data.accounts[b.dataset.v]?.k === 'bank' }, { id: b.dataset.v }),
    spare: () => sheet('spare', {}),
    dayinfo: (b) => sheet('dayinfo', {}, { id: b.dataset.v }),
    regular: (b) => sheet('regular', { y: b.dataset.v }),
    filter: () => sheet('filter', { ...ui.keep }),
    sfilter: () => sheet('sfilter', { ...ui.s.keep }),
    line: () => pick('Hangi çizgi?', Object.entries(kit.LINES).filter(([id]) => id === 'total' || kit.worth()[id]).map(([id, n]) => [id, n, m(kit.worth()[id])]), (v) => { Object.assign(ui.v, { line: v, stack: false }); kit.remember('renkli', false); kit.render(); }, ui.v.line),
    spickmonth: () => { const at = (ui.s.key || now().day).slice(0, 7); sheet('month', { y: +at.slice(0, 4) }, { at, done: (k) => { ui.s.key = k + '-01'; ui.s.at = null; kit.render(); } }); },
    addon: (b) => sheet('addon', {}, { id: b.dataset.v }),
    budgetset: () => { const key = planKey(), { data } = now(), { limits, cushion } = C.limitsAt(data, key); sheet('budgetset', { start: data.prefs.startDay, cushion: C.plain(cushion || null), ...Object.fromEntries(Object.entries(limits).map(([g, v]) => ['l_' + g, C.plain(v)])) }, { key }); },
    group: (b) => { const key = planKey(), v = C.limitsAt(now().data, key).limits[b.dataset.v]; sheet('group', { a: v == null ? '' : C.plain(v) }, { id: b.dataset.v, key }); },
    incomes: (b) => sheet('incomes', {}, { id: b.dataset.v, key: planKey() }),
    bflow: () => sheet('bflow', {}),
    settings: () => sheet('settings', {}),
  });
})();
