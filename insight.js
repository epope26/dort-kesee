/* Dört Kese: İstatistik sekmesi. Bir hafta, ay, yıl ya da bütün zaman için harcama ve gelir; sütunlar, gruplar, seyahatler. */
(() => {
  'use strict';
  const { core: C, art: A, charts: G, kit } = window.DK;
  const { esc, ui, DO, SCRUB, VIEW, now, once, m, signed, seg, round, catOf, groupOf, ic, entryRow, rows, wide } = kit;
  const monday = (d) => C.addDays(d, -C.weekday(d));
  /* Seçili aralık: [ilk gün, son gün, şerit başlığı, kısa ad]. */
  function spanAt(d, span) {
    if (span === 'hafta') { const a = monday(d), b = C.addDays(a, 6); return [a, b, C.spanText(a, b)]; }
    if (span === 'ay') { const a = d.slice(0, 7) + '-01'; return [a, C.addDays(C.addMonths(a, 1), -1), kit.mini(d.slice(0, 7))]; }
    if (span === 'yil') return [d.slice(0, 4) + '-01-01', d.slice(0, 4) + '-12-31', d.slice(0, 4)];
    const list = now().data.rows, first = list.length ? list.at(-1).date : now().day;
    return [first < now().day ? first : now().day, now().day, 'Tüm zamanlar'];
  }
  const step = (d, span, n) => (span === 'hafta' ? C.addDays(monday(d), 7 * n) : span === 'ay' ? C.addMonths(d.slice(0, 7) + '-01', n) : C.addMonths(d.slice(0, 4) + '-01-01', 12 * n));
  const anchor = () => ui.s.key || now().day;
  /* Süzgeç: hesap, grup, yalnız düzenliler, yalnız taksitliler. */
  const keepOf = (f) => (Object.values(f).some(Boolean) ? (r) => (!f.acc || (r.e.s || C.CASH) === f.acc) && (!f.g || catOf(r.e.ct).g === f.g) && (!f.reg || r.e.r) && (!f.inst || r.n > 1) : null);
  const stat = (y, a, b) => once(`stat${y}${a}${b}${JSON.stringify(ui.s.keep)}`, (d, day) => C.stats(d, y, a, b, day, keepOf(ui.s.keep)));
  const SAY = { hafta: ['Bu hafta', 'geçen haftaya'], ay: ['Bu ay', 'geçen aya'], yil: ['Bu yıl', 'geçen yıla'] };

  function versus(cur, a, b) {
    const { day } = now(), { span, y } = ui.s;
    if (span === 'tum' || a > day) return '';
    const live = b >= day, [pa, pb, name] = spanAt(step(a, span, -1), span), end = live ? C.addDays(pa, C.daysBetween(a, day)) : pb, old = stat(y, pa, end < pb ? end : pb).total;
    if (!old && (!cur || !now().data.rows.some((r) => r.date <= pb))) return ''; // önceki aralıkta defter yoktu: karşılaştırılacak bir şey yok
    const diff = cur - old, up = diff > 0, good = y === 'income' ? up : !up, same = live && end < pb;
    const whom = live ? `${SAY[span][1]} göre${same && span !== 'hafta' ? `, aynı ${C.daysBetween(a, day) + 1} günde` : same ? `, aynı günlere kadar` : ''}` : `${name} ile karşılaştırınca`;
    return `<div class="versus"><span class="${diff ? (good ? 'up' : 'dn') : ''}">${A.icon(up ? 'uparr' : 'dnarr')}</span><span><b class="${diff ? (good ? 'up' : 'dn') : ''}">${diff ? signed(diff, true) : 'Aynı'}${old && diff ? ` (${up ? '+' : '−'}%${Math.abs(Math.round((diff / old) * 100))})` : ''}</b><small>${esc(whom)}</small></span></div>`;
  }
  /* Sütunlar: haftada ve ayda günler, yılda aylar, bütün zamanda aylar ya da yıllar. */
  function columns(s, a, b) {
    const { span } = ui.s, by = s.byDay, list = [];
    if (span === 'hafta' || span === 'ay') for (let d = a; d <= b; d = C.addDays(d, 1)) { const n = +d.slice(8); list.push({ v: by[d] || 0, l: span === 'hafta' ? C.shortDay(d) : n === 1 || n % 5 === 0 ? n : '', n: kit.fullDay(d), from: d, to: d }); }
    else {
      const months = {}, years = {};
      for (const [d, v] of Object.entries(by)) { months[d.slice(0, 7)] = (months[d.slice(0, 7)] || 0) + v; years[d.slice(0, 4)] = (years[d.slice(0, 4)] || 0) + v; }
      const n = (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7) + 1;
      if (span === 'yil' || n <= 24) for (let i = 0; i < n; i++) { const k = C.shiftKey(a.slice(0, 7), i), short = C.monthName(k).slice(0, 3); list.push({ v: months[k] || 0, l: n <= 12 ? short : i % 3 === 0 ? short : '', n: C.monthTitle(k), from: k + '-01', to: C.addDays(C.addMonths(k + '-01', 1), -1) }); }
      else for (let y = +a.slice(0, 4); y <= +b.slice(0, 4); y++) list.push({ v: years[y] || 0, l: y, n: String(y), from: `${y}-01-01`, to: `${y}-12-31` });
    }
    return list;
  }
  function card(s, a, b) {
    const { day } = now(), { span, y, at } = ui.s, w = wide() - 32, cols = columns(s, a, b), sel = cols[at], filters = Object.values(ui.s.keep).filter(Boolean).length;
    const title = span === 'tum' ? `${esc(kit.sinceDay(a))} beri` : a <= day && b >= day ? SAY[span][0] : span === 'ay' ? C.monthTitle(a.slice(0, 7)) : span === 'yil' ? a.slice(0, 4) : C.spanText(a, b);
    SCRUB.stat = (i) => { ui.s.at = i; kit.render(); };
    const tip = sel ? [Math.max(64, Math.min(w - 64, ((at + 0.5) / cols.length) * w)), `${esc(sel.n)}<b>${m(sel.v)}</b>`] : null;
    const head = `<div style="display:flex;gap:8px;align-items:center"><div style="flex:1">${seg('sy', [['spend', 'Harcama'], ['income', 'Gelir']], y, 'side')}</div>${span === 'ay' ? `<button type="button" class="cta small soft" id="s-year" data-do="spickmonth" style="padding-inline:14px;background:var(--sunk);color:var(--ink)">${a.slice(0, 4)}</button>` : ''}<span class="badge" style="position:relative">${round('sfilter', 'filter', `Süz${filters ? `, ${filters} süzgeç açık` : ''}`, 'sunk')}${filters ? `<i>${filters}</i>` : ''}</span>${ui.s.key || filters ? round('sreset', 'reset', 'Bugüne dön, süzgeci kaldır', 'sunk') : ''}</div>`;
    const cls = y === 'income' ? 'up' : 'dn', few = cols.length <= 7;
    const none = `<div class="blank" style="padding:30px 0 8px;--c:var(--${y === 'income' ? 'in' : 'out'})">${A.emptyPurse}<b>${a > day ? (y === 'income' ? 'Bu aralıkta henüz gelir yok' : 'Bu aralıkta henüz harcama yok') : y === 'income' ? 'Gelir yazılmamış' : 'Harcama yazılmamış'}</b>${filters ? 'Süzgeci kaldırınca diğer kayıtlar görünür.' : ''}</div>`;
    return `<div class="card" style="--c:var(--${y === 'income' ? 'up' : 'down'})">${head}<div class="trio"><div><p class="big ${cls}">${m(s.total, true)}</p><small>${title}</small></div><div><b class="${cls}">${m(s.perDay, true)}</b><small>ortalama / gün</small></div></div>${versus(s.total, a, b)}${s.total ? `<div class="${sel ? 'has' : ''}" style="padding-top:26px">${G.bars(cols.map((c, i) => ({ ...c, at: i === at })), 'stat', tip).replace('class="bars"', `class="bars${few ? ' few' : ''}"`)}</div>${sel?.v ? `<button type="button" class="cta soft" id="s-day" data-do="sday" style="margin-top:14px;min-height:46px;font-size:15px">${esc(sel.n)}: kayıtları gör</button>` : ''}` : none}</div>`;
  }
  /* Kutucuklar ve aynı bilginin listesi. */
  function breakdown(s) {
    const { by, y } = ui.s, d = now().data, pct = (v) => { const p = Math.round((v / s.total) * 100); return p ? `%${p}` : "%1'den az"; };
    const switcher = `<div style="margin:18px 0 14px">${seg('sby', [['yok', '<span class="sr">Gruplama yok</span>', 'none'], ['grup', 'Gruba göre'], ['kat', 'Kategoriye göre']], by, 'paperseg by')}</div>`;
    if (!s.total) return switcher + '<p class="note mid" style="padding:18px 0">Henüz veri yok</p>';
    const all = [{ id: '', n: y === 'income' ? 'Gelirler' : 'Harcamalar', c: y === 'income' ? '#2f8a58' : '#b23a40', i: y === 'income' ? 'cash' : 'bag', v: s.total, t: m(s.total, true) }];
    const items = by === 'yok' ? all : by === 'grup' && y !== 'income' ? s.groups.map((x) => { const g = d.cats.group[x.id]; return { id: g.id, n: esc(g.n), c: g.c, i: g.i, v: x.amount, t: m(x.amount, true) }; }) : s.cats.map((x, i) => { const c = catOf(x.id), g = groupOf(x.id); return { id: x.id, n: esc(c.n), c: y === 'income' ? ['#1d7a41', '#2b57a8', '#7a5210', '#6b2560', '#0e7568', '#5a43ac'][i % 6] : g.c, i: c.i, v: x.amount, t: m(x.amount, true) }; });
    const map = G.treemap(items, wide(), items.length > 3 ? 280 : items.length > 1 ? 210 : 150, by === 'yok' ? '' : 'sgroup');
    if (by === 'yok') { const top = s.rows.slice().sort((a, b) => b.amount - a.amount).slice(0, 10); return `${switcher}${map}<div class="titled"><h2>En büyükler</h2></div>${rows(top, (r) => entryRow(r, { pre: 'e', date: true }))}`; }
    return `${switcher}${map}<div class="list" style="margin-top:14px">${items.map((x) => `<button type="button" class="li" id="s-${esc(x.id)}" data-do="sgroup" data-v="${esc(x.id)}">${ic(x.i, x.c)}<span class="tx"><b>${x.n}</b>${kit.meter(x.v / items[0].v, x.c)}</span><span class="v" style="text-align:right">${x.t}<br><small class="note">${pct(x.v)}</small></span>${A.icon('next')}</button>`).join('')}</div>`;
  }
  /* flat: seyahatin kendi sayfasındaki, dokunulmayan hali. */
  kit.tripCard = (t, flat) => {
    const { data, day } = now(), s = C.tripState(data, t, day);
    return `${flat ? '<div class="goal short">' : `<button type="button" class="goal short" id="trip-${esc(t.id)}" data-do="trip" data-v="${esc(t.id)}">`}${kit.picture(t.v, 'dag')}<div><h2>${esc(t.n || 'Seyahat')}</h2><small>${esc(C.spanText(t.f, t.e))} ${t.e.slice(0, 4)}${s.state === 'now' ? ', sürüyor' : s.state === 'future' ? `, ${C.inDays(day, t.f)}` : ''}</small></div><div><p class="g-s">${m(s.total, true)}</p>${t.b ? `<div class="g-b"><span class="meter"><i style="width:${Math.min(100, s.used * 100).toFixed(1)}%"></i></span><span>%${Math.round(s.used * 100)}</span></div><small>${s.used > 1 ? `bütçe ${m(s.total - t.b, true)} aşıldı` : `${m(t.b, true)} bütçeden ${m(t.b - s.total, true)} kaldı`}</small>` : `<small>günde ortalama ${m(s.perDay, true)}</small>`}</div></${flat ? 'div' : 'button'}>`;
  };
  function trips() {
    const { data } = now();
    return `<div class="titled"><h2>Seyahatler</h2></div>${data.trips.map((t) => kit.tripCard(t)).join('')}${data.trips.length ? '' : '<p class="note" style="margin:0 4px">Bir gezide yaptığın harcamaları bir araya topla: harcamayı yazarken seyahati seçmen yeter.</p>'}<button type="button" class="dashed" id="trip-new" data-do="newtrip">+ Seyahat ekle</button>`;
  }
  VIEW.istatistik = () => {
    const { span, y } = ui.s, d = anchor(), [a, b, title] = spanAt(d, span), s = stat(y, a, b), all = span === 'tum';
    return [all ? ['strip', '<div class="in"><span></span><b role="heading" aria-level="1">Tüm zamanlar</b><span></span></div>', 'strip'] : kit.strip('sgo', spanAt(step(d, span, -1), span)[2], title, spanAt(step(d, span, 1), span)[2], span === 'hafta'),
      ['top', `<div class="in">${seg('sspan', [['hafta', '7 gün'], ['ay', '1 ay'], ['yil', '1 yıl'], ['tum', 'Tümü']], span)}</div>`, 'head'],
      ['card', `<div class="in">${card(s, a, b)}</div>`], ['by', `<div class="in">${breakdown(s)}</div>`], ['trips', `<div class="in">${trips()}</div>`]];
  };
  /* Bir grubun, kategorinin ya da sütunun kayıtları. */
  kit.statRows = (id, from, to) => {
    const { y, span, by } = ui.s, [a, b] = spanAt(anchor(), span), s = stat(y, from || a, to || b);
    return s.rows.filter((r) => !id || (by === 'grup' && y !== 'income' ? catOf(r.e.ct).g === id : r.e.ct === id));
  };
  kit.statSpan = () => { const [a, b, title] = spanAt(anchor(), ui.s.span); return { a, b, title }; };

  const redo = (change) => { Object.assign(ui.s, { at: null }, change); kit.render(); };
  Object.assign(DO, {
    sspan: (b) => redo({ span: b.dataset.v, key: null }),
    sgo: (b) => redo({ key: step(anchor(), ui.s.span, +b.dataset.v) }),
    sy: (b) => redo({ y: b.dataset.v }),
    sby: (b) => redo({ by: b.dataset.v }),
    sreset: () => redo({ key: null, keep: {} }),
    sday: () => { const [a, b] = spanAt(anchor(), ui.s.span), c = columns(stat(ui.s.y, a, b), a, b)[ui.s.at]; if (c) kit.show('d-sheet', 'list', { from: c.from, to: c.to, title: c.n }); },
    sgroup: (b) => { const id = b.dataset.v, d = now().data; kit.show('d-sheet', 'list', { id, title: ui.s.by === 'grup' && ui.s.y !== 'income' ? d.cats.group[id].n : catOf(id).n }); },
  });
})();
