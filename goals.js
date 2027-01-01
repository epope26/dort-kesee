/* Dört Kese: Hedefler sekmesi. Birikim hedefleri, krediler ve uzun vadeli gidişat. */
(() => {
  'use strict';
  const { core: C, art: A, charts: G, kit } = window.DK;
  const { esc, ui, DO, SCRUB, VIEW, sum, now, once, m, signed, seg, toggle, round, ic, store, wide, swap, sign } = kit;

  /* Resim: hazır manzaralardan biri ya da kullanıcının yüklediği fotoğraf. */
  kit.picture = (v, other) => { const own = typeof v === 'string' && v.startsWith('pic-') ? store.docs[v]?.v : null; return own && C.PICTURE.test(own) ? `<img class="scene" src="${own}" alt="">` : A.scene(own || !v || v.startsWith('pic-') ? other : v); };

  /* ---------- hedefler ---------- */
  /* flat: ayrıntısı hep açık, dokunulmayan kart (hedefin kendi sayfasında). */
  function goalCard(g, flat) {
    const { data, day } = now(), s = C.goalState(data, g, day), p = Math.floor(s.done * 100), more = [], tag = flat ? 'div' : 'button';
    if (flat || ui.h.more) {
      if (s.left) more.push(`${m(s.left, true)} kaldı`);
      if (g.by) more.push(`Hedef günü ${esc(kit.dayMonth(g.by))} ${g.by.slice(0, 4)}${s.monthly ? `, ayda ${m(s.monthly, true)} gerekiyor` : ''}`);
      more.push(s.acc ? `${esc(C.accName(data, g.h))} bakiyesini izliyor` : 'Elle eklediklerinle ilerliyor');
    }
    return `<${tag} class="goal" ${flat ? '' : `type="button" id="goal-${esc(g.id)}" data-do="goal" data-v="${esc(g.id)}"`}>${kit.picture(g.v, 'fidan')}<div><h2>${esc(g.n)}</h2><small>Hedef: ${m(g.a, true)}</small></div><div><p class="g-s">${m(s.saved, true)}</p><small>${s.done >= 1 ? 'biriktirildi, hedefe ulaştın' : 'biriktirildi'}</small><div class="g-b"><span class="meter"><i style="width:${Math.max(s.saved ? 2 : 0, s.done * 100).toFixed(1)}%"></i></span><span>%${p}</span></div>${more.length ? `<div class="g-m">${more.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}</div></${tag}>`;
  }
  kit.goalCard = goalCard;
  function goals() {
    const list = now().data.goals.filter((g) => !g.z), old = now().data.goals.filter((g) => g.z);
    if (!list.length && !old.length) return `<div class="in center"><span class="bigmark">${A.icon('target')}</span><h2>Ne için biriktiriyorsun?</h2><p class="note">Bir ev, bir iş yeri, bir tatil: tutarını yaz, ne kadar kaldığını ve ayda ne ayırman gerektiğini gör.</p><button type="button" class="cta" id="goal-first" data-do="newgoal">${A.icon('plus')}Hedef ekle</button></div>`;
    return `<div class="in">${list.map((g) => goalCard(g)).join('')}<button type="button" class="pluscircle" id="goal-new" data-do="newgoal" aria-label="Hedef ekle">${A.icon('plus')}</button>${old.length ? `<div class="titled"><h2>Bitenler</h2></div><div class="list">${old.map((g) => `<button type="button" class="li" id="goal-${esc(g.id)}" data-do="goal" data-v="${esc(g.id)}">${ic('check', 'var(--up)')}<span class="tx"><b>${esc(g.n)}</b><small>${m(g.a, true)}</small></span>${A.icon('next')}</button>`).join('')}</div>` : ''}</div>`;
  }

  /* ---------- krediler ---------- */
  const LOAN = { konut: ['Konut kredisi', 'home', '#96650f', 'konutkredi'], arac: ['Taşıt kredisi', 'car', '#1f5fae', 'aracredi'], ogrenim: ['Öğrenim kredisi', 'cap', '#4a63c7', 'ogrenim'], ihtiyac: ['İhtiyaç kredisi', 'credit', '#8f2f2f', 'ihtiyac'], kisi: ['Kişiye borç', 'people', '#a8560c', 'borc'], diger: ['Başka bir kredi', 'bank', '#5c6b75', 'ihtiyac'] };
  const kindOf = (l) => LOAN[l.k] || LOAN.diger;
  const loanName = (l) => l.n || kindOf(l)[0];
  kit.loanItem = (l, flat) => {
    const { data, day } = now(), s = C.loanState(data, l, day), [, i, c] = kindOf(l), p = Math.round(s.done * 100);
    const note = [s.rest ? `${s.rest} taksit kaldı` : '', s.end ? `son taksit ${C.monthTitle(s.end.slice(0, 7))}` : ''].filter(Boolean).join(', ');
    const tag = flat ? 'div' : 'button';
    return `<${tag} class="li" ${flat ? '' : `type="button" id="loan-${esc(l.id)}" data-do="loan" data-v="${esc(l.id)}"`}>${ic(i, c)}<span class="tx"><b>${esc(loanName(l))}</b><small>${note || (s.left ? `%${p} ödendi` : 'bitti')}</small>${kit.meter(s.done, c)}</span><span class="v">${m(s.left, true)}</span>${flat ? '' : A.icon('next')}</${tag}>`;
  };
  function loans() {
    const { data, day } = now(), list = data.loans.filter((l) => !l.z);
    if (!list.length) return `<div class="in center"><span class="bigmark">${A.icon('bank')}</span><h2>Devam eden bir kredin var mı?</h2><p class="note">Kalan borcunu ve ne zaman biteceğini buradan izle.</p><button type="button" class="cta" id="loan-first" data-do="newloan" style="background:linear-gradient(145deg,#a85a38,#7c3320)">${A.icon('plus')}Kredi ekle</button></div>`;
    const st = list.map((l) => C.loanState(data, l, day)), left = sum(st.map((s) => s.left)), month = sum(list.map((l, i) => (st[i].rest ? l.m || 0 : 0))), last = st.map((s) => s.end).filter(Boolean).sort().at(-1);
    return `<div class="in"><div class="card"><small class="over">KALAN BORÇ</small><p class="big-t dn">${m(left, true)}</p><div class="box2" style="margin-top:12px"><div class="box"><small>Aylık taksit</small><b>${m(month, true)}</b></div><div class="box"><small>Hepsi biter</small><b>${last ? C.monthTitle(last.slice(0, 7)) : 'belli değil'}</b></div></div></div><div class="list">${list.map((l) => kit.loanItem(l)).join('')}<button type="button" class="li add" id="loan-new" data-do="newloan">${A.icon('plus')}Kredi ekle</button></div><p class="note" style="margin:12px 4px">Kalan anapara, taksit ve kalan taksit sayısından bulunan faizle hesaplanır. Bankanın yazdığı tutardan farklıysa krediyi açıp düzeltebilirsin.</p></div>`;
  }

  /* ---------- gidişat ---------- */
  /* Bütçeden varsayılanlar: aylık düzenli gelir; düzenli harcamalar ile günlük harcama ortalaması. Yemek kartı ikisine de girmez. */
  function fromBudget() {
    return once('calc', (data, day) => {
      const meal = (r) => C.kindOf(data, r.s) === 'meal', per = (y) => sum(data.rules.filter((r) => r.y === y && !r.once && !r.z && !meal(r) && C.nextOf(r)).map(C.perMonth));
      const from = C.addMonths(day.slice(0, 7) + '-01', -3), to = C.addDays(day.slice(0, 7) + '-01', -1), h = C.habit(data, day);
      const pay = per('in') || Math.round(C.stats(data, 'income', from, to, day).total / 3), limits = C.limitsAt(data, kit.period()).limits;
      return { pay, use: per('out') + (h ? Math.round(h.perDay * 30.4) : sum(Object.values(limits))), how: h ? 'habit' : Object.keys(limits).length ? 'limits' : per('out') ? 'rules' : '' };
    });
  }
  const calcOf = () => { const c = store.docs.calc || {}, b = fromBudget(); return { pay: c.pay ?? b.pay, use: c.use ?? b.use, rate: c.rate ?? 7, infl: c.infl ?? 2, years: c.years ?? 20, real: c.real ?? 1, v: c.v, ev: Object.entries(c.ev || {}).map(([id, e]) => ({ ...e, id })).sort((x, y) => (x.d < y.d ? -1 : 1)), own: c.pay != null || c.use != null, b }; };
  const shown = (id, c) => (id === 'pay' || id === 'use' ? C.plain(c[id]) : String(c[id]).replace('.', ','));
  const monthsTo = (d) => { const { day } = now(); return (+d.slice(0, 4) - +day.slice(0, 4)) * 12 + +d.slice(5, 7) - +day.slice(5, 7); };
  function run(c, extra = 0) {
    const w = kit.worth(), pot = Math.max(0, w.save + w.invest);
    return { pot, ...C.project({ start: w.total, pot, save: c.pay - c.use + extra, rate: c.rate, infl: c.infl, years: c.years, real: Boolean(c.real), events: c.ev.map((e) => ({ m: monthsTo(e.d), a: e.a })) }) };
  }
  kit.project = () => { const c = calcOf(); return { c, r: run(c) }; };
  function outlook() {
    const { day } = now(), c = calcOf(), r = run(c), w = wide(), h = 250, months = c.years * 12, save = c.pay - c.use, extra = Math.round(Math.max(0, save) * 0.2 / 100) * 100;
    const labels = Array.from({ length: 5 }, (_, i) => (i ? `${(c.years / 4) * i} yıl`.replace('.', ',') : 'Bugün')), g = G.growth(r, w, h, labels);
    SCRUB.gidis = (i) => { ui.h.at = i; drawTip(); };
    const tipAt = (i) => {
      const when = C.addMonths(day.slice(0, 7) + '-01', i), x = g.X(i), y = g.Y(r.main[i]), left = Math.max(4, Math.min(w - 240, x - 180)), more = r.main[i] - r.main[0];
      return `<div class="cross" style="left:${x - 1}px;bottom:26px"><i style="top:${y}px"></i></div><div class="bubble" style="left:${left}px;top:${Math.min(y + 18, h - 90)}px"><small class="note">${C.monthTitle(when.slice(0, 7))}</small><b>${m(r.main[i], true)}</b><span class="net ${more >= 0 ? 'up' : 'dn'}" style="justify-self:start">bugünden ${signed(more, true)}</span><p><span>Aralık</span><b>${m(r.low[i], true)} – ${m(r.high[i], true)}</b></p><p><span>Getirisiz</span><b>${m(r.flat[i], true)}</b></p></div>`;
    };
    const drawTip = () => swap('gidis-tip', ui.h.at == null ? '' : tipAt(Math.min(months, ui.h.at)));
    kit.after = drawTip;
    const input = (id, icon, label, v, hint) => `<label for="calc-${id}"><span>${A.icon(icon)}${label}</span><input id="calc-${id}" data-v2="${id}" inputmode="decimal" autocomplete="off" value="${esc(v)}" placeholder="${esc(hint)}" ${id === 'rate' || id === 'infl' ? 'data-raw' : ''}></label>`;
    return [
      ['years', `<div class="in mid" style="margin:2px 0 12px">${seg('hyears', [['10', '10 yıl'], ['20', '20 yıl'], ['30', '30 yıl']], String(c.years), 'mini paperseg')}</div>`],
      ['wealth', `<div class="in"><div class="goal short${c.v ? '' : ' flat'}">${c.v ? kit.picture(c.v, 'deniz') : ''}${round('hpic', 'image', 'Resmi değiştir', 'corner')}<div><small class="over">ÖNGÖRÜLEN VARLIK</small><p class="huge" style="--len:${Math.max(9, m(r.end, true).length + 1)}">${m(r.end, true)}</p><small>${c.years} yıl sonra${c.real ? ', bugünün parasıyla' : ''}</small></div><div><div class="three-n"><span>${A.icon('cash')}Koyduğun<b>${m(r.paid, true)}</b></span><span>${A.icon('trend')}Getirisi<b>${m(r.gain, true)}</b></span><span>${A.icon('shield')}Net varlık<b>${m(r.end, true)}</b></span></div></div></div></div>`],
      ['growth', `<div class="in"><div class="card flush"><h3 class="over" style="padding:0 16px 4px">VARLIĞIN GELİŞİMİ</h3><div class="scrub" data-scrub="gidis" data-n="${months + 1}" data-fit="line" tabindex="0" role="group" aria-label="${c.years} yıllık gidişat. Bir ayı görmek için parmağını gezdir ya da ok tuşlarını kullan.">${g.html}<span class="endtag" style="top:${Math.max(0, g.Y(r.end) - 43)}px;right:6px">${m(r.end, true)}</span><div id="gidis-tip"></div></div><div class="keys"><span><i></i>Gidişat</span><span><i class="band"></i>Aralık ±2 puan</span><span><i class="flat"></i>Getirisiz</span></div></div></div>`],
      ['calc', `<div class="in"><div class="card upper"><div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><h3 class="over" style="flex:1">VARSAYIMLAR</h3><button type="button" class="cta small soft" id="calc-reset" data-do="calcreset" ${c.own ? '' : 'disabled'} style="font-size:14px;padding:6px 14px">${A.icon('reset')}Bütçeden al</button></div><div class="in4">${input('pay', 'grow', `Net gelir (${sign()}/ay)`, shown('pay', c), '0')}${input('use', 'bag', `Harcama (${sign()}/ay)`, shown('use', c), '0')}${input('rate', 'trend', 'Getiri (%/yıl)', shown('rate', c), '7')}${input('infl', 'percent', 'Enflasyon (%/yıl)', shown('infl', c), '2')}</div></div></div>`],
      ['calc2', `<div class="in"><div class="card lower"><div class="linebox"><span>Aylık birikim</span><b class="${save < 0 ? 'dn' : 'up'}">${m(save)}</b></div><p class="note">${c.own ? 'Gelir ve harcamayı sen yazdın.' : { habit: 'Gelir ve harcama, düzenli kayıtlarından ve son 28 günün ortalamasından geldi.', limits: 'Gelir düzenli kayıtlarından, harcama bütçe sınırlarından geldi.', rules: 'Gelir ve harcama düzenli kayıtlarından geldi.', '': 'Henüz yeterli kayıt yok; gelirini ve harcamanı elle yazabilirsin.' }[c.b.how]} Getiri günlük parana değil, yalnız birikim ve yatırımlarına (${m(r.pot, true)}) ve her ay eklediğine işler. Getiri ve enflasyon birer varsayımdır, sözü verilmiş değildir.</p><div class="swline">${toggle('id="calc-real" data-set="real"', c.real, 'Bugünün parasıyla göster')}<span>Bugünün parasıyla<small class="note">${c.real ? 'Enflasyon düşülmüş tutarlar' : 'Gelecekteki tutarlar, enflasyon düşülmedi'}</small></span></div></div></div>`],
      ['tip', extra ? `<div class="in"><div class="card" style="display:flex;align-items:center;gap:14px">${ic('bulb', 'var(--acc)')}<p style="flex:1;line-height:1.45">Ayda <b>${m(extra, true)}</b> daha biriktirirsen, ${c.years} yıl sonraki varlığın <b>${m(run(c, extra).end, true)}</b> olur.</p></div></div>` : ''],
      ['events', `<div class="in"><div class="titled"><h2>Tek seferlik olaylar</h2></div>${c.ev.length ? `<div class="list">${c.ev.map((e) => `<button type="button" class="li" id="ev-${esc(e.id)}" data-do="event" data-v="${esc(e.id)}">${ic(e.a < 0 ? 'out' : 'in', e.a < 0 ? '#a8323f' : '#1f6b4a')}<span class="tx"><b>${esc(e.n || (e.a < 0 ? 'Gider' : 'Gelir'))}</b><small>${C.monthTitle(e.d.slice(0, 7))}${monthsTo(e.d) < 1 ? ', geçti' : monthsTo(e.d) > months ? ', bu aralığın dışında' : ''}</small></span><span class="v ${e.a < 0 ? 'dn' : 'up'}">${signed(e.a, true)}</span>${A.icon('next')}</button>`).join('')}</div>` : '<p class="note" style="margin:0 4px">Ev almak, miras, iş yeri açmak gibi bir kez olacak büyük gelir ve giderleri ekle.</p>'}<button type="button" class="dashed" id="ev-new" data-do="event">+ Olay ekle</button></div>`],
    ];
  }

  VIEW.hedefler = () => {
    const at = ui.h.seg, title = { hedefler: 'Hedefler', krediler: 'Krediler', gidis: 'Gidişat' }[at];
    kit.after = null;
    const top = ['top', `<div class="in"><h1>${title}</h1><div style="margin-top:14px">${seg('hseg', [['hedefler', 'Hedefler', 'target'], ['krediler', 'Krediler', 'bank'], ['gidis', 'Gidişat', 'trend']], at, 'paperseg')}</div>${at === 'hedefler' && now().data.goals.length ? `<div class="tools" style="margin:6px 0 4px"><span class="note" style="font-weight:650">Ayrıntı</span>${toggle('id="h-more" data-set="more"', ui.h.more, 'Hedeflerin ayrıntısını göster')}</div>` : '<div style="height:14px"></div>'}</div>`, 'plain'];
    return [top, ...(at === 'gidis' ? outlook() : [[at, at === 'krediler' ? loans() : goals()]])];
  };

  /* Varsayım kutusuna yazılınca hesap hemen değişir; kutunun kendisi yeniden çizilmez. */
  let saving = 0;
  const pending = {};
  const flush = () => { clearTimeout(saving); if (Object.keys(pending).length) { const p = { ...pending }; for (const k of Object.keys(pending)) delete pending[k]; store.patch(['calc', p]); } };
  kit.pageInput = (el) => {
    const id = el.dataset.v2, v = id === 'rate' || id === 'infl' ? parseFloat(el.value.replace(',', '.')) : C.parseAmount(el.value);
    pending[id] = id === 'rate' || id === 'infl' ? (Number.isFinite(v) ? Math.max(-50, Math.min(200, v)) : null) : v;
    clearTimeout(saving);
    saving = setTimeout(() => { kit.keepPart = 'calc'; flush(); kit.keepPart = null; }, 350);
  };
  kit.pageSet = (el) => {
    if (el.dataset.set === 'more') { ui.h.more = el.checked; kit.render(); }
    if (el.dataset.set === 'real') store.patch(['calc', { real: el.checked ? 1 : 0 }]);
  };
  /* Kutudan çıkınca sonuç yazılır. Kutular yerinde kalır; yoksa dokunulan sıradaki kutu elin altından kaybolurdu. */
  document.addEventListener('focusout', (ev) => {
    const el = ev.target;
    if (!el.dataset?.v2) return;
    kit.keepPart = 'calc';
    flush();
    kit.render();
    kit.keepPart = null;
    el.value = shown(el.dataset.v2, calcOf());
  });
  Object.assign(DO, {
    hseg: (b) => { ui.h.seg = b.dataset.v; ui.h.at = null; kit.render(); kit.come(); },
    hyears: (b) => { ui.h.at = null; store.patch(['calc', { years: +b.dataset.v }]); },
    calcreset: () => { kit.commit([['calc', { pay: null, use: null }]], 'Gelir ve harcama bütçenden alındı'); },
  });
  Object.assign(kit, { LOAN, loanKind: kindOf, loanName, calcOf, monthsTo });
})();
