/* Dört Kese: İstatistik sekmesi. Bir hafta, ay, yıl ya da bütün zaman için harcama ve gelir; sütunlar, gruplar, seyahatler. */
(() => {
  'use strict';
  const { core: C, art: A, charts: G, kit } = window.DK;
  const { esc, ui, DO, DEF, SCRUB, VIEW, now, once, m, signed, seg, round, catOf, groupOf, ic, pic, face, entryRow, rows, wide } = kit;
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
    const same = live && end < pb;
    return gap(cur, old, live ? `${SAY[span][1]} göre${same && span !== 'hafta' ? `, aynı ${C.daysBetween(a, day) + 1} günde` : same ? `, aynı günlere kadar` : ''}` : `${name} ile karşılaştırınca`, y === 'income');
  }
  /* Öncekine göre fark: renk iyiyi ve kötüyü, ok yönü gösterir. */
  function gap(cur, old, whom, income) {
    const diff = cur - old, up = diff > 0, good = income ? up : !up;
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
    const head = `<div class="pickrow"><div>${seg('sy', [['spend', 'Harcama'], ['income', 'Gelir']], y, 'side slim')}</div>${span === 'ay' ? `<button type="button" class="yearbtn" id="s-year" data-do="spickmonth" aria-label="${a.slice(0, 4)}, ay seç">${a.slice(0, 4)}</button>` : ''}<span class="badge" style="position:relative">${round('sfilter', 'filter', `Süz${filters ? `, ${filters} süzgeç açık` : ''}`, 'sunk small')}${filters ? `<i>${filters}</i>` : ''}</span>${ui.s.key || filters ? round('sreset', 'reset', 'Bugüne dön, süzgeci kaldır', 'sunk small') : ''}</div>`;
    const cls = y === 'income' ? 'up' : 'dn', few = cols.length <= 7;
    const none = `<div class="blank" style="padding:30px 0 8px;--c:var(--${y === 'income' ? 'in' : 'out'})">${A.emptyPurse}<b>${a > day ? (y === 'income' ? 'Bu aralıkta henüz gelir yok' : 'Bu aralıkta henüz harcama yok') : y === 'income' ? 'Gelir yazılmamış' : 'Harcama yazılmamış'}</b>${filters ? 'Süzgeci kaldırınca diğer kayıtlar görünür.' : ''}</div>`;
    return `<div class="card" style="--c:var(--${y === 'income' ? 'up' : 'down'})">${head}<div class="trio"><div><p class="big ${cls}">${m(s.total, true)}</p><small>${title}</small></div><div><b class="${cls}">${m(s.perDay, true)}</b><small>ortalama / gün</small></div></div>${versus(s.total, a, b)}${s.total ? `<div class="${sel ? 'has' : ''}" style="padding-top:26px">${G.bars(cols.map((c, i) => ({ ...c, at: i === at })), 'stat', tip).replace('class="bars"', `class="bars${few ? ' few' : ''}"`)}</div>${sel?.v ? `<button type="button" class="cta soft" id="s-day" data-do="sday" style="margin-top:14px;min-height:46px;font-size:15px">${esc(sel.n)}: kayıtları gör</button>` : ''}` : none}</div>`;
  }
  const share = (v, all) => { const p = Math.round((v / all) * 100); return p ? `%${p}` : "%1'den az"; };
  /* Kutucuklar ve aynı bilginin listesi. */
  function breakdown(s) {
    const { by, y } = ui.s, d = now().data, pct = (v) => share(v, s.total);
    const switcher = `<div style="margin:18px 0 14px">${seg('sby', [['yok', '<span class="sr">Gruplama yok</span>', 'none'], ['grup', 'Gruba göre'], ['kat', 'Kategoriye göre']], by, 'paperseg slim by')}</div>`;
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
      ['top', `<div class="in">${seg('sspan', [['hafta', '7 gün'], ['ay', '1 ay'], ['yil', '1 yıl'], ['tum', 'Tümü']], span, 'slim')}</div>`, 'head'],
      ['card', `<div class="in">${card(s, a, b)}</div>`], ['recap', span === 'ay' && y === 'spend' && recapOf(a.slice(0, 7)).count ? `<div class="in"><div class="rest recap"><button type="button" id="r-recap" data-do="recap" data-v="${a.slice(0, 7)}">${pic('pie', 'gold')}<span class="tx"><b>${C.monthName(a)} özeti</b><small>Dal dal, yer yer nereye gitti</small></span><span class="pill">Aç</span></button></div></div>` : ''], ['by', `<div class="in">${breakdown(s)}</div>`], ['trips', `<div class="in">${trips()}</div>`]];
  };
  /* Bir grubun, kategorinin ya da sütunun kayıtları. */
  kit.statRows = (id, from, to) => {
    const { y, span, by } = ui.s, [a, b] = spanAt(anchor(), span), s = stat(y, from || a, to || b);
    return s.rows.filter((r) => !id || (by === 'grup' && y !== 'income' ? catOf(r.e.ct).g === id : r.e.ct === id));
  };
  kit.statSpan = () => { const [a, b, title] = spanAt(anchor(), ui.s.span); return { a, b, title }; };

  /* ---------- ay özeti ----------
     Harcama dallara ayrılır; dala dokununca yerler, birden çok kez gidilen yere dokununca kayıtlar açılır. */
  const recapOf = (key) => once('ozet' + key, (d, day) => C.recap(d, key, day)), thisMonth = () => now().day.slice(0, 7), plural = (n) => `${n} kayıt`;
  /* Ay adı ekiyle: Kasım'dan, Ekim'den, Aralık'tan. Özete ay bittikten sonra bakılır; 'geçen ay' o zaman özetin kendi ayı sanılır. */
  const before = (key, end) => { const n = C.monthName(C.shiftKey(key, -1)), thin = /[eiöü][^aıoueiöü]*$/.test(n), d = /[çfhkpsşt]$/.test(n) ? 't' : 'd'; return `${n}'${end.replace('D', d).replace('A', thin ? 'e' : 'a')}`; };
  const than = (g, key) => (g.was == null ? '' : !g.was ? `, ${before(key, 'DA')} yoktu` : g.amount === g.was ? `, ${before(key, 'lA')} aynı` : `, ${before(key, 'DAn')} ${m(Math.abs(g.amount - g.was), true)} ${g.amount > g.was ? 'fazla' : 'az'}`);
  const entry = (r, text) => `<button type="button" class="bit one" id="bk-${esc(r.e.id)}-${r.k || 0}" data-do="edit" data-y="spend" data-v="${esc(r.e.id)}">${text}</button>`;
  function inside(g, p) {
    const n = p.more ? g.names.length : 8, when = (r) => `${C.shortDay(r.date)}${r.n > 1 ? `, ${r.k}/${r.n} taksit` : ''}`;
    return `<div class="inside">${g.cats.length > 1 ? `<p class="note">${g.cats.map((c) => `<span>${esc(catOf(c.id).n)} <b>${m(c.amount, true)}</b></span>`).join(' ')}</p>` : ''}${g.names.slice(0, n).map((x, i) => {
      const [r] = x.rows, on = p.at === x.id, text = (sub) => `${face(x.n, x.ct, 's')}<span class="tx"><b>${esc(x.n)}</b><small>${sub}</small></span><span class="v">${m(x.amount, true)}</span>`;
      return x.count === 1 ? entry(r, text(when(r))) : `<button type="button" class="bit" id="bn-${i}" data-act="place" data-v="${esc(x.id)}" aria-expanded="${on}">${text(`${x.count} kez`)}</button>${on ? x.rows.map((e) => entry(e, `<span class="tx"><small>${when(e)}</small></span><span class="v">${m(e.amount, true)}</span>`)).join('') : ''}`;
    }).join('')}${g.names.length > n ? `<button type="button" class="bit all" id="bn-all" data-act="all">Kalan ${g.names.length - n} yeri göster</button>` : ''}</div>`;
  }
  const FLOW = { income: ['Gelir'], back: ['Geri alınan ve verilen borçlar'], sold: ['Bozdurduğun yatırım ve birikim'], spent: ['Harcama'], meal: ['Yemek kartından ödenen', 'Cebinden çıkmadı'], free: ['Bakiyeden düşülmeyenler', 'Öyle işaretlediklerin'], load: ['Yemek kartına yüklediğin'], invested: ['Yatırdığın ve biriktirdiğin'] };
  DEF.recap = {
    head: (p) => `${C.monthName(p.key)} özeti`,
    body(p) {
      const { data } = now(), s = recapOf(p.key), G = (id) => data.cats.group[id], first = (data.rows.at(-1)?.date || now().day).slice(0, 7), go = (n, on, ico, label) => (on ? `<button type="button" class="round sunk small" id="c-go${n}" data-act="go" data-v="${n}" aria-label="${label}">${A.icon(ico)}</button>` : '<span></span>');
      const none = data.cats.groups.filter((g) => g.id !== 'gelir' && g.id !== 'diger' && !s.groups.some((x) => x.id === g.id)), grown = s.was != null && !s.open && s.groups.filter((g) => g.amount > g.was).sort((a, b) => b.amount - b.was - a.amount + a.was)[0];
      const line = (pict, b, small, v) => `<div class="li">${pict}<span class="tx"><b>${esc(b)}</b><small>${small}</small></span><span class="v">${v}</span></div>`, bigE = s.big?.e, bigN = bigE && C.titleOf(data, 'spend', bigE);
      const stars = [s.often && line(face(s.often.n, s.often.ct), s.often.n, `En sık, ${s.often.count} kez`, m(s.often.amount, true)), bigE && line(face(bigN, bigE.ct), bigN, `En büyük, ${kit.dayMonth(s.big.date)}`, m(s.big.amount, true)),
        s.peak && line(pic('cal', 'blue'), kit.fullDay(s.peak.d), 'En çok harcadığın gün', m(s.peak.amount, true)), grown && s.was && line(ic(G(grown.id).i, G(grown.id).c), G(grown.id).n, `${before(p.key, 'A')} göre en çok artan`, signed(grown.amount - grown.was, true))].filter(Boolean);
      const sums = (a, b, note, cls = '') => `<p class="${cls}"><span>${a}${note ? `<small>${note}</small>` : ''}</span><b>${b}</b></p>`;
      return [
        ['nav', `<div class="monthnav">${go(-1, p.key > first, 'back', 'Önceki ay')}<span>${C.spanText(s.start, s.end)}${kit.yearOf(s.end)}${s.open ? ', sürüyor' : ''}</span>${go(1, p.key < thisMonth(), 'next', 'Sonraki ay')}</div>`],
        ['top', s.count ? `<p class="big-t dn">${m(s.total)}</p><p class="note">${plural(s.count)}, günde ortalama ${m(s.perDay, true)}</p>` : `<div class="blank">${A.emptyPurse}<b>${s.open ? 'Bu ay henüz harcama yok' : 'Bu aya harcama yazılmamış'}</b></div>`],
        ['gap', s.count && s.was ? gap(s.total, s.was, s.open ? `geçen ayın ilk ${s.days} gününe göre` : `${C.monthTitle(C.shiftKey(p.key, -1))} ile karşılaştırınca`) : ''],
        ['split', s.groups.length > 1 ? `<div class="split thin" role="img" aria-label="${esc(s.groups.map((g) => `${G(g.id).n} ${share(g.amount, s.total)}`).join(', '))}">${s.groups.map((g) => `<i style="flex:${g.amount} 1 0;background:${G(g.id).c}"></i>`).join('')}</div>` : ''],
        ['list', s.count ? `<div class="list">${s.groups.map((g) => { const x = G(g.id), on = p.open === g.id; return `<div class="branch"><button type="button" class="li" id="br-${esc(g.id)}" data-act="branch" data-v="${esc(g.id)}" aria-expanded="${on}">${ic(x.i, x.c)}<span class="tx"><b>${esc(x.n)}</b>${kit.meter(g.amount / s.groups[0].amount, x.c)}<small>${plural(g.count)}${s.open ? '' : than(g, p.key)}</small></span><span class="v">${m(g.amount, true)}<small>${share(g.amount, s.total)}</small></span>${A.icon('down')}</button>${on ? inside(g, p) : ''}</div>`; }).join('')}</div>${none.length ? `<p class="note" style="margin:10px 4px 0">${s.open ? 'Bu ay henüz harcama yok' : 'Harcama yazılmayan dallar'}: ${none.map((g) => esc(g.n)).join(', ')}.</p>` : ''}` : ''],
        ['stars', stars.length ? `<h3 class="over">ÖNE ÇIKANLAR</h3><div class="list">${stars.join('')}</div>${s.rest ? '<p class="note" style="margin:10px 4px 0">En sık, en büyük ve gün seçilirken kira, abonelik gibi düzenliler ve eski taksitler sayılmadı.</p>' : ''}` : ''],
        ['cash', s.cash ? `<h3 class="over">AYIN HESABI</h3><div class="card sums">${Object.entries(FLOW).filter(([id]) => s.cash[id]).map(([id, [t, note]]) => sums(t, signed(s.cash[id]), note)).join('')}${sums(s.cash.left < 0 ? 'Eksik kalan' : 'Aydan kalan', m(Math.abs(s.cash.left)), '', 'tot')}</div>` : s.open && s.count ? '<p class="note">Ay bitince gelirin, yatırımın ve aydan kalan da burada toplanır.</p>' : ''],
      ];
    },
    on: {
      go: (p, b) => { Object.assign(p, { key: C.shiftKey(p.key, +b.dataset.v), open: '', at: '', more: false }); kit.draw('d-sheet'); kit.top('d-sheet'); return false; },
      branch: (p, b) => { Object.assign(p, { open: p.open === b.dataset.v ? '' : b.dataset.v, at: '', more: false }); },
      place: (p, b) => { p.at = p.at === b.dataset.v ? '' : b.dataset.v; },
      all: (p) => { p.more = true; },
    },
  };
  /* Hareketler'deki satır: ayın son gününde ve yeni ayın ilk on gününde, bakılana ya da kaldırılana kadar. */
  kit.recapDue = () => {
    const { day } = now(), key = C.addDays(day, 1).slice(8) === '01' ? thisMonth() : +day.slice(8) <= 10 ? C.shiftKey(thisMonth(), -1) : '';
    return key && kit.recall('ozet') !== key && ui.recap !== key && recapOf(key).count > 2 ? key : '';
  };
  const seen = (key) => { ui.recap = key; kit.remember('ozet', key); kit.render(); };

  const redo = (change) => { Object.assign(ui.s, { at: null }, change); kit.render(); };
  Object.assign(DO, {
    sspan: (b) => redo({ span: b.dataset.v, key: null }),
    sgo: (b) => redo({ key: step(anchor(), ui.s.span, +b.dataset.v) }),
    sy: (b) => redo({ y: b.dataset.v }),
    sby: (b) => redo({ by: b.dataset.v }),
    sreset: () => redo({ key: null, keep: {} }),
    recap: (b) => kit.show('d-sheet', 'recap', {}, { key: b.dataset.v }),
    ozet: () => { const key = kit.recapDue(); if (key) { kit.show('d-sheet', 'recap', {}, { key }); seen(key); } },
    ozetoff: () => { const key = kit.recapDue(); if (key) { seen(key); kit.toast("Satır kaldırıldı; özet İstatistik'te duruyor"); } },
    sday: () => { const [a, b] = spanAt(anchor(), ui.s.span), c = columns(stat(ui.s.y, a, b), a, b)[ui.s.at]; if (c) kit.show('d-sheet', 'list', { from: c.from, to: c.to, title: c.n }); },
    sgroup: (b) => { const id = b.dataset.v, d = now().data; kit.show('d-sheet', 'list', { id, title: ui.s.by === 'grup' && ui.s.y !== 'income' ? d.cats.group[id].n : catOf(id).n }); },
  });
})();
