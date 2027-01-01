/* Dört Kese: hedef, kredi ve seyahat ekleme, düzeltme ve ayrıntıları; gidişattaki tek seferlik olaylar. */
(() => {
  'use strict';
  const { core: C, art: A, kit } = window.DK;
  const { esc, tidy, newId, DO, DEF, store, now, vals, m, signed, pic, ic, item, flip, dayRow, cta, picks, badge, go, pop, show, shut, commit, ruleOps, typeKey, rawOf, amountParts, amountKey, okParts, today, scenes, sceneAct, photoOps, LOAN, loanName } = kit;
  const text = kit.text, cash = kit.cash, amountOf = (v) => C.parseAmount(v) || 0;
  const h2 = (t, note) => ['top', `<h2 class="big-t">${t}</h2>${note ? `<p class="note">${note}</p>` : ''}`];
  const forward = (steps) => (p) => { const s = steps(p.d); return go(p, s[s.indexOf(p.step) + 1]); };
  const barOf = (steps) => (p) => { const s = steps(p.d), i = s.indexOf(p.step); return i < 0 ? null : (i + 1) / s.length - (i === s.length - 1 ? 0.01 : 0); };
  const finish = () => { shut('d-flow'); return false; };

  /* ---------- hedef ---------- */
  const IDEAS = [['Acil durum parası', 'semsiye'], ['Ev', 'ev'], ['Araba', 'araba'], ['Tatil', 'deniz'], ['İş yeri açmak', 'isyeri'], ['Eğitim', 'dag'], ['Düğün', 'sehir'], ['Emeklilik', 'fidan']];
  const GOAL = () => ['name', 'amount', 'how', 'look'], onward = forward(GOAL);
  const goalDraft = (g) => ({ n: g?.n || '', raw: rawOf(g?.a), how: g ? (g.h ? 'acc' : 'hand') : '', h: g?.h || '', b: C.plain(g?.b || null), by: g?.by || '', v: g?.v || 'fidan', photo: '' });
  function howBlock(p) {
    const { d } = p, { data } = now(), v = vals(), list = data.wallet.filter((a) => ['save', 'invest', 'bank'].includes(a.k)).sort((a, b) => ['save', 'invest', 'bank'].indexOf(a.k) - ['save', 'invest', 'bank'].indexOf(b.k));
    return [
      ['hand', `<button type="button" class="choice" id="how-hand" data-act="hand" ${kit.press(d.how === 'hand')}>${pic('pen', 'plum')}<span>Elle ekleyeceğim<small>Kenara koydukça hedefe yazarsın</small></span></button>`],
      ['start', d.how === 'hand' ? cash('b', 'Şu ana kadar biriken', d.b) : ''],
      ['accs', list.length ? `<h3 class="grp" style="margin-top:4px">${A.icon('eye')}Ya da bir hesabın bakiyesini izle</h3>${list.map((a) => `<button type="button" class="acc" id="acc-${esc(a.id)}" data-act="acc" data-v="${esc(a.id)}" ${kit.press(d.how === 'acc' && d.h === a.id)}>${badge(a, 'l')}<span class="tx"><b>${esc(C.accName(data, a.id))}</b><small>${esc(C.kindName(a))}</small></span>${C.known(a) ? `<span class="v ${v[a.id] > 0 ? 'up' : ''}">${m(v[a.id], true)}</span>` : ''}</button>`).join('')}` : ''],
    ];
  }
  const goalTrouble = ({ d }) => (!amountOf(d.raw) ? 'Hedef tutarını yaz' : d.how === 'acc' && !d.h ? 'İzlenecek hesabı seç' : '');
  DEF.goal = {
    head: () => 'Hedef', look: (p) => (p.step === 'amount' ? 'amt' : ''), bar: barOf(GOAL), ...kit.flowBase, bad: goalTrouble, draft: ({ d }) => `Hedef: ${tidy(d.n) || 'adsız'}`,
    body(p) {
      const { d } = p, look = [['by', `<div class="list">${dayRow('by', pic('cal', 'grey'), 'Hedef günü', d.by, 'İsteğe bağlı')}</div>`], ['pic', `<span class="label">Resim</span>${scenes(d)}`]];
      if (p.step === 'name') return [h2('Ne için biriktiriyorsun?'), ['n', text('n', 'Ad', d.n, { ph: 'örn. Yaz tatili' })], ['ideas', picks('idea', IDEAS.map(([n]) => [n, n]), d.n)]];
      if (p.step === 'amount') return amountParts(d, 'Ne kadar lazım?');
      if (p.step === 'how') return [h2('Birikimini nasıl izleyelim?'), ...howBlock(p)];
      if (p.step === 'look') return [h2('Ne zamana kadar?', 'Gün seçersen ayda ne ayırman gerektiğini hesaplarım.'), ...look];
      if (p.step === 'done') { const g = now().data.goals.find((x) => x.id === p.id), s = g && C.goalState(now().data, g, today()); return okParts('Hedefin eklendi', s?.monthly ? `Gününe yetişmesi için ayda ${m(s.monthly, true)} ayırman gerekiyor.` : '', g ? kit.goalCard(g, true) : ''); }
      return [h2('Hedefi düzenle'), ['n', text('n', 'Ad', d.n)], ['a', cash('raw', 'Hedef tutarı', C.plain(amountOf(d.raw) || null))], ...look, ...howBlock(p)];
    },
    foot(p) {
      if (p.step === 'done') return cta('finish', 'Bitti', 'go');
      const bad = p.step === 'edit' || p.step === 'look' ? goalTrouble(p) : '';
      if (p.step === 'edit') return cta('save', bad || 'Kaydet', '', Boolean(bad));
      if (p.step === 'look') return cta('save', bad || 'Hedefi ekle', 'go', Boolean(bad));
      return cta('next', 'Devam', '', p.step === 'name' ? !tidy(p.d.n) : p.step === 'amount' ? !amountOf(p.d.raw) : !p.d.how);
    },
    on: {
      idea: (p, b) => { p.d.n = b.dataset.v; p.d.v = IDEAS.find(([n]) => n === p.d.n)?.[1] || p.d.v; return onward(p); },
      key: (p, b) => { p.d.raw = typeKey(p.d.raw, b.dataset.v); },
      hand: (p) => { Object.assign(p.d, { how: 'hand', h: '' }); },
      acc: (p, b) => { Object.assign(p.d, { how: 'acc', h: b.dataset.v }); if (p.step === 'how') return onward(p); },
      next: onward, scene: sceneAct, finish,
      save: (p) => {
        if (goalTrouble(p)) return false;
        const { d } = p, old = p.id && now().data.goals.find((g) => g.id === p.id), id = p.id || newId(), [ops, v] = photoOps(d, old?.v);
        const rec = { n: tidy(d.n), a: amountOf(d.raw), by: C.isDay(d.by) ? d.by : null, h: d.how === 'acc' ? d.h : null, b: d.how === 'acc' ? null : amountOf(d.b), v, t: old?.t || Date.now() };
        commit([...ops, ['goals', { x: { [id]: rec } }]], old ? 'Hedef güncellendi' : 'Hedef eklendi', true);
        if (old) return finish();
        Object.assign(p, { id, step: 'done', hist: [] });
        return go(p);
      },
    },
    key: (p, ev) => { if (p.step === 'amount') amountKey(p, ev, 'raw', onward); },
  };
  const goalOf = (p) => now().data.goals.find((g) => g.id === p.id);
  DEF.aim = {
    head: (p) => goalOf(p)?.n || 'Hedef',
    body(p) {
      const g = goalOf(p);
      if (!g) return [['yok', '<p class="note">Bu hedef silinmiş.</p>']];
      const list = Object.entries(g.in || {}).sort((a, b) => (a[1].d < b[1].d ? 1 : -1)), { data } = now();
      return [
        ['card', kit.goalCard(g, true)],
        ['add', g.h ? `<div class="list">${item('acc', badge(data.accounts[g.h]) || pic('bank', 'blue'), C.accName(data, g.h) || 'Hesap', 'İzlenen hesap')}</div>` : `<div class="two">${cash('add', 'Ne kadar?', p.d.add)}${kit.date('ad', 'Ne zaman?', p.d.ad)}</div><div class="ctas" style="margin-top:10px">${cta('put', A.icon('plus') + 'Hedefe ekle', '', !amountOf(p.d.add) || !C.isDay(p.d.ad))}${cta('take', A.icon('minus') + 'Hedeften çıkar', 'line', !amountOf(p.d.add) || !C.isDay(p.d.ad))}</div><p class="note" style="margin:10px 4px 0">Bu yalnız hedefin sayacıdır; hesaplarının bakiyesi değişmez.</p>`],
        ['list', !g.h && (list.length || g.b) ? `<div class="list">${list.map(([id, x]) => `<div class="li"><span class="tx"><b class="${x.a < 0 ? 'dn' : 'up'}">${signed(x.a)}</b><small>${kit.dayHead(x.d)}</small></span><button type="button" class="round" data-act="undo" data-v="${esc(id)}" aria-label="Bu eklemeyi sil">${A.icon('bin')}</button></div>`).join('')}${g.b ? `<div class="li"><span class="tx"><b>${m(g.b)}</b><small>Başlarken biriken</small></span></div>` : ''}</div>` : ''],
        ['end', cta('edit', A.icon('pen') + 'Düzenle', 'line') + cta('end', g.z ? A.icon('go') + 'Yeniden aç' : A.icon('flag') + 'Bitti say', 'line') + cta('del', A.icon('bin') + 'Sil', 'line red'), 'ctas'],
      ];
    },
    on: {
      acc: (p) => { const g = goalOf(p); shut('d-sheet'); location.hash = '#hesap-' + g.h; return false; },
      put: (p) => move(p, 1), take: (p) => move(p, -1),
      undo: (p, b) => { commit([['goals', { x: { [p.id]: { in: { [b.dataset.v]: null } } } }]], 'Ekleme silindi', true); },
      edit: (p) => { const g = goalOf(p); shut('d-sheet'); show('d-flow', 'goal', goalDraft(g), { step: 'edit', id: g.id }); return false; },
      end: (p) => { const g = goalOf(p); commit([['goals', { x: { [p.id]: { z: g.z ? null : 1 } } }]], g.z ? 'Hedef yeniden açıldı' : 'Hedef bitenlere taşındı', true); shut('d-sheet'); return false; },
      del: (p) => { const g = goalOf(p); commit([['goals', { x: { [p.id]: null } }], ...(g.v?.startsWith('pic-') ? [[g.v, null]] : [])], 'Hedef silindi', true); shut('d-sheet'); return false; },
    },
  };
  function move(p, way) {
    const a = amountOf(p.d.add) * way;
    if (!a || !C.isDay(p.d.ad)) return false;
    commit([['goals', { x: { [p.id]: { in: { [newId()]: { d: p.d.ad, a } } } } }]], `${m(Math.abs(a))} ${way > 0 ? 'hedefe eklendi' : 'hedeften çıkarıldı'}`, true);
    p.d.add = '';
  }

  /* ---------- kredi ---------- */
  const LSTEPS = () => ['kind', 'how', 'amount', 'info'], lnext = forward(LSTEPS);
  const NOTE = { konut: 'Ev alırken çektiğin kredi', arac: 'Araba ya da motosiklet kredisi', ogrenim: 'KYK ya da eğitim kredisi', ihtiyac: 'Bankadan çektiğin nakit kredi', kisi: 'Bir yakınına olan borcun', diger: 'Taksitle ödediğin başka bir borç' };
  const nextDay = (d) => (C.isDay(d) ? d : '');
  const times = (v) => { const n = parseInt(v, 10); return n >= 1 && n <= 600 ? n : 0; }; // kalan taksit: hep tam sayı
  function infoParts(p) {
    const { d } = p, { data } = now(), acc = data.accounts[d.s];
    const n = times(d.c), rate = amountOf(d.m) && n ? C.rateOf(amountOf(d.raw), amountOf(d.m), n) : 0, all = amountOf(d.m) * n;
    return [
      ['n', text('n', 'Ad', d.n, { ph: LOAN[d.k][0] })],
      ...(p.step === 'edit' ? [['left', cash('raw', 'Kalan borç', C.plain(amountOf(d.raw) || null))]] : []),
      ['a', cash('a', 'Çektiğin toplam (isteğe bağlı)', d.a)],
      ['auto', d.auto ? `<div class="two">${cash('m', 'Aylık taksit', d.m)}${text('c', 'Kaç taksit kaldı?', d.c, { mode: 'numeric', max: 3, ph: 'örn. 24' })}</div>` : ''],
      ['sum', d.auto && all ? `<p class="note">${all < amountOf(d.raw) ? 'Kalan taksitlerin toplamı kalan borçtan az görünüyor; sayıları bir kontrol et.' : `Kalan taksitlerin toplamı ${m(all)}; bunun ${m(all - amountOf(d.raw))} kadarı faiz${rate ? `, aylık yaklaşık %${(rate * 100).toFixed(2).replace('.', ',')}` : ''}.`}</p>` : ''],
      ['when', d.auto ? `<div class="list">${dayRow('next', pic('cal', 'grey'), 'Sıradaki taksit günü', d.next)}${item('acc', acc ? badge(acc) : pic('bank', 'blue'), acc ? C.accName(data, acc.id) : 'Seçilmedi', 'Taksitin çıktığı hesap')}</div>` : ''],
      ['nw', `<div class="list">${flip('nw', pic('purse', 'plum'), 'Varlığımdan düş', 'Kalan borç net varlığından çıkarılır', d.nw)}</div>`],
    ];
  }
  function loanTrouble({ d }) {
    if (!amountOf(d.raw)) return 'Kalan borcu yaz';
    if (!d.auto) return '';
    return !amountOf(d.m) ? 'Aylık taksiti yaz' : !times(d.c) ? 'Kalan taksit sayısını yaz' : !C.isDay(d.next) ? 'Sıradaki taksit gününü seç' : !now().data.accounts[d.s] ? 'Taksitin çıktığı hesabı seç' : '';
  }
  DEF.loan = {
    head: () => 'Kredi', look: (p) => (p.step === 'amount' ? 'amt' : ''), bar: barOf(LSTEPS), ...kit.flowBase, bad: loanTrouble, draft: ({ d }) => `Kredi: ${tidy(d.n) || LOAN[d.k][0]}`,
    body(p) {
      const { d } = p;
      if (p.step === 'kind') return [h2('Ne tür bir kredi?'), ['list', `<div class="list">${Object.entries(LOAN).map(([k, [n, i, c]]) => item('kind', ic(i, c), n, NOTE[k], '', `data-v="${k}"`)).join('')}</div>`]];
      if (p.step === 'how') return [h2('Nasıl izleyelim?'), ['list', [['1', 'again', 'Otomatik', 'Taksit günü gelince sana sorarım; onaylayınca kalan borç kendiliğinden azalır.', 'Önerilen'], ['', 'pen', 'Elle', 'Kalan borcu istediğin zaman kendin güncellersin.', '']].map(([v, i, n, s, tag]) => `<button type="button" class="choice" id="how-${v || 0}" data-act="auto" data-v="${v}">${pic(i, 'plum')}<span>${n}<small>${s}</small></span>${tag ? `<span class="tag">${tag}</span>` : ''}</button>`).join('')]];
      if (p.step === 'amount') return amountParts(d, 'Kalan borcun ne kadar?', '<p class="note">Banka uygulamandaki kalan anapara. Bilmiyorsan kalan taksitlerin toplamını yazabilirsin.</p>');
      if (p.step === 'info') return [h2('Kredi detayları'), ...infoParts(p)];
      if (p.step === 'done') { const l = now().data.loans.find((x) => x.id === p.id); return okParts('Kredin eklendi', d.auto ? `İlk taksit ${kit.dayMonth(d.next)} günü sorulacak.` : '', l ? `<div class="list">${kit.loanItem(l, true)}</div>` : ''); }
      return [h2('Krediyi düzenle'), ['how', picks('auto', [['1', 'Otomatik'], ['', 'Elle']], d.auto ? '1' : '')], ...infoParts(p)];
    },
    foot(p) {
      if (p.step === 'done') return cta('finish', 'Bitti', 'go');
      if (p.step === 'amount') return cta('next', 'Devam', '', !amountOf(p.d.raw));
      if (p.step !== 'info' && p.step !== 'edit') return '';
      const bad = loanTrouble(p);
      return cta('save', bad || (p.step === 'edit' ? 'Kaydet' : 'Krediyi ekle'), p.step === 'edit' ? '' : 'go', Boolean(bad));
    },
    on: {
      kind: (p, b) => { p.d.k = b.dataset.v; return lnext(p); },
      auto: (p, b) => { p.d.auto = Boolean(b.dataset.v); if (p.step === 'how') return lnext(p); },
      key: (p, b) => { p.d.raw = typeKey(p.d.raw, b.dataset.v); },
      next: lnext, finish,
      acc: (p) => { kit.pickAcc('Taksit hangi hesaptan çıkıyor?', p.d.s, (id) => { p.d.s = id; kit.draw('d-flow'); }); return false; },
      save: (p) => { if (loanTrouble(p)) return false; const id = p.id || newId(); commit(loanOps(p, id), p.id ? 'Kredi güncellendi' : 'Kredi eklendi', true); if (p.id) return finish(); Object.assign(p, { id, step: 'done', hist: [] }); return go(p); },
    },
    key: (p, ev) => { if (p.step === 'amount') amountKey(p, ev, 'raw', lnext); },
  };
  /* Otomatik izlenen kredinin taksitleri düzenli bir harcamadır; onaylananlar kalan borçtan düşer. */
  function loanOps(p, id) {
    const { d } = p, { data, day } = now(), old = p.id && data.loans.find((l) => l.id === p.id), t = old?.t || Date.now(), left = amountOf(d.raw), rec = { k: d.k, n: tidy(d.n), a: amountOf(d.a) || null, nw: d.nw ? 1 : 0, t };
    if (!d.auto) return [['loans', { x: { [id]: { ...rec, m: null, c: null, r: null, h: null, b: left, bd: day } } }], ...(old?.r ? [ruleOps(old.r, null)] : [])];
    const rid = old?.r && data.rule[old.r] ? old.r : 'l' + newId(), paid = old?.r ? data.spend.filter((e) => e.r === old.r && e.d <= day).length : 0, c = times(d.c);
    const rule = { y: 'out', n: rec.n || LOAN[d.k][0], a: amountOf(d.m), f: 'm', d: d.next, done: null, c, u: data.rule[rid]?.u || 0, w: data.rule[rid]?.w || 0, s: d.s, ct: LOAN[d.k][3], nt: '', t };
    if (old && data.rule[rid]) Object.assign(rule, C.reschedule(data.rule[rid], { d: d.next, f: 'm' }, c, day));
    const base = !old ? { b: left, bd: day, c } : left !== p.was.left || c !== p.was.c || !old.r ? { c: c + paid, h: { ...Object.fromEntries(Object.keys(old.h || {}).map((k) => [k, null])), [day]: left } } : {};
    return [['loans', { x: { [id]: { ...rec, m: rule.a, r: rid, ...base } } }], ruleOps(rid, rule)];
  }
  const loanOf = (p) => now().data.loans.find((l) => l.id === p.id);
  DEF.debt = {
    head: (p) => (loanOf(p) ? loanName(loanOf(p)) : 'Kredi'),
    body(p) {
      const l = loanOf(p), { data, day } = now();
      if (!l) return [['yok', '<p class="note">Bu kredi silinmiş.</p>']];
      const s = C.loanState(data, l, day), next = s.rule && C.nextOf(s.rule), line = (a, b, note) => `<p><span>${a}${note ? `<small>${note}</small>` : ''}</span><b>${b}</b></p>`, paid = data.spend.filter((e) => l.r && e.r === l.r);
      return [
        ['top', `<p class="note">Kalan borç</p><p class="big-t dn">${m(s.left)}</p><div style="margin-top:12px">${kit.meter(s.done, kit.loanKind(l)[2])}</div><p class="note" style="margin-top:7px">%${Math.round(s.done * 100)} ödendi${l.a ? `, toplam ${m(l.a, true)}` : ''}</p>`],
        ['sum', s.rest ? `<div class="card sums">${line('Aylık taksit', m(l.m))}${line('Kalan taksit', String(s.rest))}${s.end ? line('Son taksit', `${kit.dayMonth(s.end)} ${s.end.slice(0, 4)}`) : ''}${line('Kalan taksitlerin toplamı', m(l.m * s.rest), s.cost ? `${m(s.cost)} kadarı faiz${s.rate ? `, aylık yaklaşık %${(s.rate * 100).toFixed(2).replace('.', ',')}` : ''}` : '')}</div>` : ''],
        ['next', next ? `<h3 class="over">SIRADAKİ TAKSİT</h3>${kit.rows([{ y: 'out', rule: s.rule, k: next.k, on: next.on, date: next.date, amount: next.amount }], (o) => kit.soonRow(o, { pre: 'kr', date: true }))}` : ''],
        ['fix', `<div class="two" style="align-items:end">${cash('left', 'Bankadaki güncel borç', p.d.left, { ph: C.plain(s.left) })}${cta('fix', 'Güncelle', 'soft', !amountOf(p.d.left))}</div>`],
        ['paid', paid.length ? `<h3 class="over">ÖDENENLER</h3>${kit.rows(paid.slice(0, 12), (e) => kit.entryRow({ y: 'spend', e, date: e.d }, { pre: 'kr', date: true }))}` : ''],
        ['end', cta('edit', A.icon('pen') + 'Düzenle', 'line') + cta('end', A.icon('flag') + 'Bitti say', 'line') + cta('del', A.icon('bin') + 'Sil', 'line red'), 'ctas'],
      ];
    },
    on: {
      fix: (p) => { const a = amountOf(p.d.left); if (!a) return false; commit([['loans', { x: { [p.id]: loanOf(p).r ? { h: { [today()]: a } } : { b: a, bd: today() } } }]], 'Kalan borç güncellendi', true); p.d.left = ''; },
      edit: (p) => { const l = loanOf(p), { data, day } = now(), s = C.loanState(data, l, day), d = { k: LOAN[l.k] ? l.k : 'diger', n: l.n || '', auto: Boolean(s.rule), raw: rawOf(s.left), a: C.plain(l.a || null), m: C.plain(l.m || null), c: s.rest ? String(s.rest) : '', next: nextDay(s.rule && C.nextOf(s.rule)?.date), s: s.rule?.s || '', nw: l.nw !== 0 }; shut('d-sheet'); show('d-flow', 'loan', d, { step: 'edit', id: l.id, was: { left: s.left, c: s.rest } }); return false; },
      end: (p) => { const l = loanOf(p); commit([['loans', { x: { [p.id]: { z: 1 } } }], ...(l.r && now().data.rule[l.r] ? [ruleOps(l.r, null)] : [])], 'Kredi kapandı', true); shut('d-sheet'); return false; },
      del: (p) => { const l = loanOf(p); kit.ask('Kredi silinsin mi?', 'Bekleyen taksitleri de silinir. Deftere yazılmış ödemeler kalır.', 'Sil', true).then((yes) => { if (yes) { commit([['loans', { x: { [p.id]: null } }], ...(l.r && now().data.rule[l.r] ? [ruleOps(l.r, null)] : [])], 'Kredi silindi', true); shut('d-sheet'); } }); return false; },
    },
  };

  /* ---------- seyahat ---------- */
  kit.blankTrip = (t) => ({ n: t?.n || '', f: t?.f || today(), e: t?.e || C.addDays(today(), 3), b: C.plain(t?.b || null), v: t?.v || 'dag', photo: '' });
  const tripTrouble = ({ d }) => (!tidy(d.n) ? 'Seyahatin adını yaz' : !C.isDay(d.f) || !C.isDay(d.e) ? 'Günleri seç' : d.e < d.f ? 'Dönüş, gidişten önce olamaz' : '');
  DEF.trip = {
    head: () => 'Seyahat', ...kit.flowBase, bad: tripTrouble, draft: ({ d }) => `Seyahat: ${tidy(d.n) || 'adsız'}`,
    body: (p) => [
      h2(p.id ? 'Seyahati düzenle' : 'Nereye gidiyorsun?', p.id ? '' : 'Harcama yazarken bu seyahati seçersin; toplamını İstatistik sekmesinde görürsün.'),
      ['n', text('n', 'Ad', p.d.n, { ph: 'örn. Kapadokya' })],
      ['when', `<div class="list">${dayRow('f', pic('plane', 'blue'), 'Gidiş', p.d.f)}${dayRow('e', pic('home', 'gold'), 'Dönüş', p.d.e)}</div>`],
      ['b', cash('b', 'Bütçen (isteğe bağlı)', p.d.b)], ['pic', `<span class="label">Resim</span>${scenes(p.d)}`],
    ],
    foot: (p) => { const bad = tripTrouble(p); return cta('save', bad || (p.id ? 'Kaydet' : 'Seyahati ekle'), p.id ? '' : 'go', Boolean(bad)); },
    on: {
      scene: sceneAct,
      save: (p) => {
        if (tripTrouble(p)) return false;
        const { d } = p, old = p.id && now().data.trip[p.id], id = p.id || newId(), [ops, v] = photoOps(d, old?.v);
        commit([...ops, ['trips', { x: { [id]: { n: tidy(d.n), f: d.f, e: d.e, b: amountOf(d.b) || null, v, t: old?.t || Date.now() } } }]], old ? 'Seyahat güncellendi' : 'Seyahat eklendi', true);
        return p.up ? pop(id) : finish();
      },
    },
    change: (p, f) => { if (f === 'f' && C.isDay(p.d.f) && p.d.e < p.d.f) { p.d.e = p.d.f; const el = document.getElementById('f-e'); if (el) { el.value = p.d.e; el.parentElement.querySelector('small').textContent = kit.dayHead(p.d.e); } } },
  };
  DEF.journey = {
    head: (p) => now().data.trip[p.id]?.n || 'Seyahat',
    body(p) {
      const { data, day } = now(), t = data.trip[p.id];
      if (!t) return [['yok', '<p class="note">Bu seyahat silinmiş.</p>']];
      const s = C.tripState(data, t, day), by = new Map();
      for (const r of s.rows) by.set(r.e.ct, (by.get(r.e.ct) || 0) + r.amount);
      const cats = [...by].sort((a, b) => b[1] - a[1]);
      return [
        ['top', kit.tripCard(t, true)],
        ['sum', `<div class="box2"><div class="box"><small>Günlük ortalama</small><b>${m(s.perDay, true)}</b></div><div class="box"><small>${s.days} gün</small><b>${esc(C.spanText(t.f, t.e))}</b></div></div>`],
        ['cats', cats.length ? `<div class="list">${cats.map(([ct, a]) => `<div class="li">${ic(kit.catOf(ct).i, kit.groupOf(ct).c)}<span class="tx"><b>${esc(kit.catOf(ct).n)}</b>${kit.meter(a / s.total, kit.groupOf(ct).c)}</span><span class="v">${m(a, true)}</span></div>`).join('')}</div>` : '<p class="note">Henüz harcama yok. Harcama yazarken son adımda Seyahat satırından bunu seç.</p>'],
        ['rows', s.rows.length ? `<h3 class="over">HARCAMALAR</h3>${kit.rows(s.rows, (r) => kit.entryRow(r, { pre: 'sy', date: true, trip: false }))}` : ''],
        ['end', cta('edit', A.icon('pen') + 'Düzenle', 'line') + cta('del', A.icon('bin') + 'Sil', 'line red'), 'ctas'],
      ];
    },
    on: {
      edit: (p) => { const t = now().data.trip[p.id]; shut('d-sheet'); show('d-flow', 'trip', kit.blankTrip(t), { step: 'form', id: t.id }); return false; },
      del: (p) => { const t = now().data.trip[p.id]; commit([['trips', { x: { [p.id]: null } }], ...(t.v?.startsWith('pic-') ? [[t.v, null]] : [])], 'Seyahat silindi, harcamaları duruyor', true); shut('d-sheet'); return false; },
    },
  };

  /* ---------- gidişat: olay ve resim ---------- */
  DEF.event = {
    head: (p) => (p.id ? 'Olayı düzenle' : 'Tek seferlik olay'), bad: ({ d }) => (!amountOf(d.a) ? 'Tutarı yaz' : !C.isDay(d.d) ? 'Tarihi seç' : ''), draft: ({ d }) => `Olay: ${tidy(d.n) || 'adsız'}`,
    body: (p) => [
      ['y', picks('side', [['out', 'Gider'], ['in', 'Gelir']], p.d.y)], ['n', text('n', 'Ad', p.d.n, { ph: p.d.y === 'out' ? 'örn. Ev peşinatı' : 'örn. Araba satışı' })],
      ['a', `<div class="two">${cash('a', 'Tutar', p.d.a)}${kit.date('d', 'Ne zaman?', p.d.d)}</div>`], ['note', '<p class="note">Yalnız gidişat hesabına girer; defterine ve bakiyelerine yazılmaz. Bugünkü değil, o günkü tutarı yaz.</p>'],
    ],
    foot: (p) => cta('save', p.id ? 'Kaydet' : 'Olayı ekle', '', !amountOf(p.d.a) || !C.isDay(p.d.d)) + (p.id ? cta('del', 'Sil', 'text red') : ''),
    on: {
      side: (p, b) => { p.d.y = b.dataset.v; },
      save: (p) => { const a = amountOf(p.d.a); if (!a || !C.isDay(p.d.d)) return false; commit([['calc', { ev: { [p.id || newId()]: { n: tidy(p.d.n), a: p.d.y === 'out' ? -a : a, d: p.d.d, t: p.t || Date.now() } } }]], p.id ? 'Olay güncellendi' : 'Olay eklendi', true); shut('d-sheet'); return false; },
      del: (p) => { commit([['calc', { ev: { [p.id]: null } }]], 'Olay silindi', true); shut('d-sheet'); return false; },
    },
  };
  DEF.hpic = {
    head: () => 'Resmi değiştir', body: (p) => [['pic', scenes(p.d)]], foot: () => cta('save', 'Tamam'),
    on: { scene: sceneAct, save: (p) => { const old = store.docs.calc?.v, [ops, v] = photoOps(p.d, old); commit([...ops, ['calc', { v }]], '', true); shut('d-sheet'); return false; } },
  };

  Object.assign(DO, {
    newgoal: () => show('d-flow', 'goal', goalDraft(), { step: 'name' }),
    goal: (b) => show('d-sheet', 'aim', { add: '', ad: today() }, { id: b.dataset.v }),
    newloan: () => show('d-flow', 'loan', { k: 'konut', n: '', auto: true, raw: '', a: '', m: '', c: '', next: '', s: '', nw: true }, { step: 'kind' }),
    loan: (b) => show('d-sheet', 'debt', { left: '' }, { id: b.dataset.v }),
    newtrip: () => show('d-flow', 'trip', kit.blankTrip(), { step: 'form' }),
    trip: (b) => show('d-sheet', 'journey', {}, { id: b.dataset.v }),
    event: (b) => { const e = store.docs.calc?.ev?.[b.dataset.v]; show('d-sheet', 'event', e ? { y: e.a < 0 ? 'out' : 'in', n: e.n || '', a: C.plain(Math.abs(e.a)), d: e.d } : { y: 'out', n: '', a: '', d: C.addMonths(today(), 12) }, { id: e ? b.dataset.v : '', t: e?.t }); },
    hpic: () => show('d-sheet', 'hpic', { v: store.docs.calc?.v || 'deniz', photo: '' }),
  });
})();
