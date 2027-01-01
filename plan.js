/* Dört Kese: Bütçe sekmesi. Takvim (gün gün olan ve beklenen), Bütçe (planlı ve gerçek), Tahmin (hesapların gidişi).
   Takvim ve Tahmin takvim ayıyla, Bütçe ise ayarlardaki başlangıç gününe göre kurulan bütçe ayıyla çalışır. */
(() => {
  'use strict';
  const { core: C, art: A, charts: G, kit } = window.DK;
  const { esc, ui, DO, SCRUB, VIEW, sum, now, once, m, signed, short, seg, toggle, round, badge, catOf, groupOf, ic, faceOf, YOF, entryRow, soonRow, rows, net, wide } = kit;

  /* Ay şeridi: önceki, bu, sonraki. */
  const mini = (key) => `${C.monthName(key).slice(0, 3)} ${key.slice(0, 4)}`;
  const strip = (act, prev, title, next, long) => ['strip', `<div class="in"><button type="button" id="${act}-prev" data-do="${act}" data-v="-1" aria-label="Önceki: ${esc(prev)}"><span>${esc(prev)}</span>${A.icon('back')}</button><b role="heading" aria-level="1">${esc(title)}</b><button type="button" id="${act}-next" data-do="${act}" data-v="1" aria-label="Sonraki: ${esc(next)}"><span>${esc(next)}</span>${A.icon('next')}</button></div>`, 'strip' + (long ? ' long' : '')];
  const here = () => (ui.b.seg === 'butce' ? kit.period() : now().day.slice(0, 7)); // içinde bulunulan ay
  const key = () => ui.b.key || here();
  const monthEnds = (k) => [k + '-01', C.addDays(C.addMonths(k + '-01', 1), -1)];
  kit.overLimit = () => once('over', () => kit.budget(kit.period()).groups.filter((g) => g.limit != null && g.spent > g.limit).length);

  /* ---------- takvim ---------- */
  /* Bir ayın bütün satırları. real: olmuş; diğerleri beklenen (düzenli, ertelenmiş, ileri tarihli, kart ekstresi). */
  const monthItems = (k) => once('items' + k + ui.b.reg, (data, day) => {
    const [from, to] = monthEnds(k), out = [];
    for (const r of data.rows) if (r.date >= from && r.date <= to && (ui.b.reg || r.date <= day)) out.push({ y: r.y, date: r.date, amount: r.amount, real: r.date <= day, nb: r.e.nb, r });
    if (ui.b.reg && to >= day) for (const o of C.upcoming(data, day, to)) if ((o.rule || o.y === 'card') && o.date >= from) out.push({ y: o.y === 'card' ? 'move' : YOF[o.y], date: o.date, amount: o.amount, real: false, nb: o.rule?.nb, o });
    return out;
  });
  const total = (list, y, real) => sum(list.filter((x) => x.y === y && !x.nb && (real == null || x.real === real)).map((x) => x.amount));
  const itemFace = (x, cls) => (x.o?.y === 'card' ? ic('credit', kit.MOVE_C, cls) : faceOf(x.y, x.r ? x.r.e : x.o.rule, cls));
  const itemRow = (x, opt) => (x.r ? entryRow(x.r, opt) : soonRow(x.o, { ...opt, plain: true, ask: x.o.rule && x.date <= now().day }));
  function grid(k, list) {
    const { day } = now(), [from, to] = monthEnds(k), days = C.daysBetween(from, to) + 1, by = {};
    for (const x of list) (by[x.date] ??= []).push(x);
    const pads = '<span></span>'.repeat(C.weekday(from));
    return `<div class="week" aria-hidden="true">${['P', 'S', 'Ç', 'P', 'C', 'C', 'P'].map((d) => `<span>${d}</span>`).join('')}</div><div class="month">${pads}${Array.from({ length: days }, (_, i) => {
      const d = C.addDays(from, i), on = by[d] || [], plus = total(on, 'income'), minus = total(on, 'spend'), n = plus - minus, moved = !plus && !minus && on.length;
      const look = plus || minus ? (n >= 0 ? 'i' : 'o') : on.length ? 'm' : 'z', shown = on.slice().sort((a, b) => b.amount - a.amount).slice(0, 2), sel = ui.b.day === d;
      const amount = moved ? sum(on.map((x) => x.amount)) : n;
      return `<button type="button" id="d-${d}" data-do="bday" data-v="${d}" class="${look}${d === day ? ' today' : ''}" aria-pressed="${sel}" aria-label="${esc(kit.dayMonth(d))}${on.length ? `, ${on.length} kayıt${amount ? ', ' + (moved ? m(amount) : signed(amount)) : ''}` : ''}">${i + 1}${on.length ? `<span class="m-i">${shown.map((x) => itemFace(x)).join('')}</span><small>${moved ? short(amount) : (n > 0 && !ui.hide ? '+' : '') + short(n)}</small>` : ''}</button>`;
    }).join('')}</div>`;
  }
  function dayBox(list) {
    const d = ui.b.day, on = list.filter((x) => x.date === d), n = total(on, 'income') - total(on, 'spend');
    return `<div class="dayline" id="b-day" style="margin-top:18px"><b>${esc(kit.dayMonth(d))} ${d.slice(0, 4)} ${C.WEEKDAYS[C.weekday(d)]}</b>${on.length ? net(n) : ''}</div><ul class="rows"><li><button type="button" class="row plus" id="b-add" data-do="addon" data-v="${d}"><span class="ic" style="--c:var(--tag);color:var(--muted)">${A.icon('plus')}</span><span class="tx"><b>Harcama veya gelir ekle</b></span></button></li>${on.map((x) => itemRow(x, { pre: 'c' })).join('')}</ul>`;
  }
  /* Düzenli harcama ve gelirlerin bir aya düşen tutarı. */
  function pills() {
    const d = now().data, live = d.rules.filter((r) => !r.once && !r.z && C.nextOf(r)), per = (y) => sum(live.filter((r) => r.y === y).map(C.perMonth));
    const inc = live.filter((r) => r.y === 'in'), n = inc.length === 1 ? C.titleOf(d, 'income', inc[0]) : 'Düzenli gelirler';
    return `<div class="pills"><button type="button" class="out" id="p-out" data-do="regular" data-v="out"><span>${A.icon('again')}</span><span>Düzenli harcamalar<b>${m(per('out'), true)}</b></span></button><button type="button" class="in-" id="p-in" data-do="regular" data-v="in"><span>${A.icon('cash')}</span><span>${esc(n)}<b>+${m(per('in'), true)}</b></span></button><button type="button" class="mv-" id="p-mv" data-do="regular" data-v="mv" aria-label="Düzenli virman ve yatırımlar">${A.icon('swap')}</button></div>`;
  }
  function calendar() {
    const { day } = now(), k = key(), tools = `<div class="in"><div class="tools">${round('btoday', 'reset', 'Bu aya dön', 'glass small')}<span style="display:flex;align-items:center;gap:7px">${A.icon('again')}${toggle('id="b-reg" data-set="reg"', ui.b.reg, 'Düzenli ve beklenen kayıtları göster')}</span>${seg('byear', [['ay', 'Ay'], ['yil', 'Yıl']], ui.b.year ? 'yil' : 'ay', 'mini')}</div></div>`;
    if (ui.b.year) return [tools, yearCard(k)];
    const list = monthItems(k), state = k < day.slice(0, 7) ? 'past' : k > day.slice(0, 7) ? 'future' : 'now';
    const out = total(list, 'spend'), into = total(list, 'income'), left = total(list, 'spend', false), come = total(list, 'income', false), most = Math.max(out, into), free = Math.max(0, into - out), due = Math.min(come, free);
    /* Çubukta gerçekleşen dolu, beklenen açık renktedir. */
    const part = (v, c, cls = '') => (v > 0 ? `<i class="${cls}" style="width:${((v / most) * 100).toFixed(1)}%;background:var(--${c})"></i>` : '');
    const side = (label, v, cls, x) => `<div><small class="over ${cls}">${label}</small><b class="${cls}">${m(v, true)}</b>${x ? `<small class="note">${x}</small>` : ''}</div>`;
    const head = `<div class="pair">${side({ past: 'HARCANAN', now: 'BU AYKİ HARCAMA', future: 'YAKLAŞAN' }[state], out, 'dn', state === 'now' && left ? `${m(left, true)} yaklaşan` : '')}${side({ past: 'GELEN', now: 'BU AYKİ GELİR', future: 'BEKLENEN GELİR' }[state], into, 'up', state === 'now' && come ? `${m(come, true)} bekleniyor` : '')}</div><div class="split fat" role="img" aria-label="${into ? `Harcama, gelirin yüzde ${Math.round((out / into) * 100)} kadarı` : 'Bu ayda gelir yok'}">${most ? part(out - left, 'down') + part(left, 'down', 'soon') + part(free - due, 'up') + part(due, 'up', 'soon') : ''}</div>`;
    const plan = list.filter((x) => !x.real || (x.o && x.date <= day)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount));
    return [tools, `<div class="in"><div class="card">${head}${grid(k, list)}${ui.b.day?.startsWith(k) ? dayBox(list) : ''}${pills()}${plan.length ? `<h3 class="over" style="margin:22px 0 10px">BU AY PLANLANANLAR</h3>${rows(plan, (x) => itemRow(x, { pre: 'p', date: true }))}` : state === 'past' ? '' : '<p class="note" style="margin-top:14px">Bu ay için beklenen kayıt yok. Düzenli harcama ve gelirlerini ekleyince günleriyle burada görünür.</p>'}</div></div>`];
  }
  function yearCard(k) {
    const y = k.slice(0, 4), { day } = now(), months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`).map((id) => { const list = monthItems(id); return { id, out: total(list, 'spend'), into: total(list, 'income') }; });
    const out = sum(months.map((x) => x.out)), into = sum(months.map((x) => x.into));
    return `<div class="in"><div class="card"><div class="pair"><div><small class="over">${y} HARCAMA</small><b class="dn">${m(out, true)}</b></div><div><small class="over">${y} GELİR</small><b class="up">${m(into, true)}</b></div></div><p class="note">Gelecek ayların tutarları, düzenli kayıtlarından beklenenlerdir.</p><div class="months">${months.map((x) => `<button type="button" id="y-${x.id}" data-do="bpick" data-v="${x.id}" ${x.id === day.slice(0, 7) ? 'aria-current="date"' : ''}><b>${C.monthName(x.id)}</b>${x.out || x.into ? `<small class="dn">${ui.hide ? '•••' : '−' + C.compact(x.out)}</small><small class="up">${ui.hide ? '•••' : '+' + C.compact(x.into)}</small>` : '<small class="note">kayıt yok</small>'}</button>`).join('')}</div></div></div>`;
  }

  /* ---------- bütçe ---------- */
  const BASE = ['abone', 'ev', 'market', 'yemek', 'diger']; // hiç kayıt yokken de görünen gruplar
  const SAVE = '#1f6b4a';
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const share = (a, b) => { const p = pct(a, b); return p > 999 ? '999+' : p; }; // yazıya sığsın
  const val = (g) => (ui.b.real ? g.spent : g.plan);
  function groupList(b) {
    const have = new Set(b.groups.map((g) => g.id)), d = now().data, own = d.cats.groups.filter((g) => g.own).map((g) => g.id);
    return [...b.groups, ...[...BASE, ...own].filter((id) => !have.has(id)).map((id) => ({ id, limit: null, fixed: 0, spent: 0, plan: 0, cats: [] }))].sort((x, y) => val(y) - val(x) || BASE.indexOf(x.id) - BASE.indexOf(y.id));
  }
  /* Gelirden gruplara, gruplardan kategorilere. Harcama gelirden çoksa aradaki fark ayrı bir kaynak olarak görünür. */
  function flowOf(b, w, tall) {
    const d = now().data, s = ui.b.real ? b.real : b.plan, over = Math.max(0, s.spend - s.income), free = Math.max(0, s.income - s.spend), cols = [[], [], [], []], links = [];
    const inc = b.incomes.map((x) => ({ ...x, v: ui.b.real ? x.got : x.plan })).filter((x) => x.v > 0), big = inc.slice(0, 4), rest = sum(inc.slice(4).map((x) => x.v));
    for (const x of big) cols[0].push({ id: 'i' + x.id, v: x.v, c: '#2f8a58', i: catOf(x.ct).i, t: m(x.v, true), n: x.n });
    if (rest) cols[0].push({ id: 'i-rest', v: rest, c: '#2f8a58', i: 'cash', t: m(rest, true), n: 'Diğer gelirler' });
    if (over) cols[0].push({ id: 'i-over', v: over, c: '#b23428', i: 'warn', t: 'Eksik ' + m(over, true), n: 'Gelirin yetmediği kısım' });
    const all = s.income + over;
    if (!all) return null;
    cols[1].push({ id: 'all', v: all, c: SAVE, i: 'cash', t: m(all, true), n: 'Toplam' });
    for (const x of cols[0]) links.push({ a: x.id, b: 'all', v: x.v, c: x.c });
    for (const g of groupList(b).filter((x) => val(x) > 0)) {
      const { n, c, i } = d.cats.group[g.id], v = val(g), cats = g.cats.map((x) => ({ id: x.id, v: ui.b.real ? x.spent : x.fixed })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v), left = v - sum(cats.map((x) => x.v));
      cols[2].push({ id: 'g' + g.id, v, c, i, t: m(v, true), n });
      links.push({ a: 'all', b: 'g' + g.id, v, c });
      const put = (id, x, icon, name) => { cols[3].push({ id, v: x, c, i: icon, t: m(x, true), n: name, sub: true }); links.push({ a: 'g' + g.id, b: id, v: x, c }); };
      for (const x of cats.slice(0, 3)) put('c' + x.id, x.v, catOf(x.id).i, catOf(x.id).n);
      const more = sum(cats.slice(3).map((x) => x.v)) + Math.max(0, left);
      if (more) put('r' + g.id, more, i, left > 0 ? `${n}: sınırdan kalan` : `${n}: diğer`);
    }
    if (free) { cols[2].push({ id: 'free', v: free, c: '#43a56b', i: 'jar', t: 'Serbest ' + m(free, true), short: m(free, true), n: 'Serbest kalan' }); cols[3].push({ id: 'free2', v: free, c: '#43a56b', i: 'jar', t: '', n: '' }); links.push({ a: 'all', b: 'free', v: free, c: '#43a56b' }, { a: 'free', b: 'free2', v: free, c: '#43a56b' }); }
    const most = Math.max(...cols.map((c) => c.length)), h = Math.max(tall ? 420 : 230, Math.min(tall ? 900 : 440, most * 25 + 20));
    return { html: G.flow(cols, links, w, h), cols };
  }
  function budgetSeg() {
    const { data } = now(), k = key(), b = kit.budget(k), real = ui.b.real, s = real ? b.real : b.plan, list = groupList(b), save = Math.max(0, s.save), over = Math.max(0, -s.save), base = s.income || s.spend;
    const g = (id) => data.cats.group[id], parts = [...list.filter((x) => val(x) > 0).map((x) => ({ v: val(x), c: g(x.id).c, i: g(x.id).i })), ...(save ? [{ v: save, c: SAVE, i: 'jar' }] : [])];
    const center = !base ? '<b>0</b><span>henüz kayıt yok</span>' : s.income ? (over ? `<b class="dn">${share(over, s.income)}<small>%</small></b><span>gelirin üstünde</span>` : `<b class="up">${pct(save, s.income)}<small>%</small></b><span>birikim</span>`) : `<b class="dn">${ui.hide ? '•••' : C.compact(s.spend)}</b><span>${real ? 'harcandı' : 'planlandı'}</span>`;
    const tools = `<div class="in"><div class="tools" style="justify-content:center;position:relative"><button type="button" class="cta small" id="b-range" data-do="budgetset" style="background:rgba(255,255,255,.17);font-size:14px;font-weight:650">${C.shortDay(b.start)} → ${C.shortDay(b.end)}${A.icon('down')}</button>${round('btoday', 'reset', 'Bu bütçe ayına dön', 'glass small')}<span style="position:absolute;right:0">${round('budgetset', 'gear', 'Bütçe ayarları', 'glass')}</span></div></div>`;
    const card = `<div class="in"><div class="card"><div class="mid">${seg('breal', [['0', 'Planlı', 'pie'], ['1', 'Gerçek', 'bars']], real ? '1' : '0', 'mini')}</div>${G.donut(parts, center)}<div class="box2"><div class="box"><small>Harcamalar${s.income ? ` (%${share(s.spend, s.income)})` : ''}</small><b class="dn">${m(s.spend, true)}</b></div><div class="box"><small>${over ? 'Eksik' : 'Birikim'}${s.income ? ` (%${share(over || save, s.income)})` : ''}</small><b class="${over ? 'dn' : 'up'}">${m(over || save, true)}</b></div></div><div class="split" style="margin-top:12px">${base ? `<i style="width:${Math.min(100, (s.spend / Math.max(s.income, s.spend)) * 100).toFixed(1)}%;background:#a8323f"></i><i style="flex:1;background:${SAVE}"></i>` : ''}</div></div></div>`;
    const inc = `<div class="in"><div class="titled"><h2>Gelirler</h2><span>${m(s.income, true)}</span></div><div class="list">${b.incomes.map((x) => { const got = x.got ? `${m(x.got, true)} geldi` : 'henüz gelmedi', r = x.rule; return `<button type="button" class="li" id="in-${esc(x.id)}" data-do="${r ? 'rule' : 'incomes'}" data-v="${esc(r ? r.id : x.ct)}">${ic(catOf(x.ct).i, groupOf(x.ct).c)}<span class="tx"><b>${esc(x.n || catOf(x.ct).n)}</b><small>${real ? got : r ? kit.freqText(r) : 'Tek seferlik'}</small></span><span class="v up">${m(real ? x.got : x.plan, true)}</span>${A.icon('next')}</button>`; }).join('')}<button type="button" class="li add up" id="in-add" data-do="newrule" data-v="in">${A.icon('plus')}Düzenli gelir ekle</button></div></div>`;
    const grp = `<div class="in"><div class="titled"><h2>Gruba göre harcamalar</h2><span>${m(s.spend, true)}</span></div><div class="list">${list.map((x) => {
      const v = val(x), has = x.limit != null, bad = has && x.spent > x.limit;
      const note = has ? (real ? `${m(x.limit, true)} sınırdan ${bad ? `<span class="dn" style="font-weight:700">${m(x.spent - x.limit, true)} aşıldı</span>` : `${m(x.limit - x.spent, true)} kaldı`}` : `sınır ${m(x.limit, true)}${x.fixed ? `, ${m(x.fixed, true)} kesin` : ''}`) : x.fixed && !real ? 'düzenli ve kesinleşenler' : '';
      return `<button type="button" class="li" id="g-${esc(x.id)}" data-do="group" data-v="${esc(x.id)}">${ic(g(x.id).i, g(x.id).c)}<span class="tx"><b>${esc(g(x.id).n)}</b>${note ? `<small>${note}</small>` : ''}${kit.meter(real && has ? (x.limit ? x.spent / x.limit : x.spent ? 1 : 0) : base ? v / base : 0, bad ? 'var(--down)' : g(x.id).c)}</span><span class="v">${m(v, true)}</span>${A.icon('next')}</button>`;
    }).join('')}<button type="button" class="li ${over ? '' : 'hot'}" id="g-save" data-do="spare">${ic(over ? 'warn' : 'jar', over ? '#a8323f' : SAVE)}<span class="tx"><b>${over ? 'Eksik kalan' : 'Birikim'}</b><small>${over ? 'harcama gelirden çok' : s.income ? `${m(save, true)} dağıtılmadı` : 'gelir yazılınca hesaplanır'}</small>${kit.meter(base ? (over || save) / base : 0, over ? 'var(--down)' : 'var(--up)')}</span><span class="v ${over ? 'dn' : 'up'}">${m(over || save, true)}</span>${A.icon('next')}</button><button type="button" class="li add" id="g-add" data-do="newgroup">${A.icon('plus')}Grup ekle</button></div></div>`;
    const f = flowOf(b, wide() - 32);
    return [tools, card, inc, grp, f ? `<div class="in"><div class="card" style="margin-top:28px"><div style="display:flex;align-items:center;gap:8px"><h2 style="flex:1">Paran nereye gidiyor</h2>${round('bflow', 'full', 'Büyüt', 'sunk')}</div>${f.html}</div></div>` : ''];
  }
  kit.flowSheet = () => {
    const f = flowOf(kit.budget(key()), wide(), true);
    return f ? f.html + `<div class="sums" style="margin-top:18px">${[['Gelir', f.cols[0]], ['Gruplar', f.cols[2]], ['Kategoriler', f.cols[3].filter((x) => x.n)]].map(([t, list]) => `<h3 class="over" style="margin:16px 0 4px">${t.toLocaleUpperCase('tr')}</h3>${list.map((x) => `<p><span>${esc(x.n)}</span><b>${m(x.v, true)}</b></p>`).join('')}`).join('')}</div>` : '';
  };

  /* ---------- tahmin ---------- */
  const isOff = (a) => ui.b.off[a.id] ?? (a.k === 'invest' || a.k === 'save');
  function ahead(k) {
    return once('ahead' + k, (data, day) => {
      const [from, to] = monthEnds(k), f = C.forecast(data, C.addDays(from, -1), to, day);
      return { days: f.days, from, to };
    });
  }
  function forecastSeg() {
    const { data, day } = now(), k = key(), f = ahead(k), accs = kit.shownAccs(), on = accs.filter((a) => !isOff(a)), tot = (p) => sum(on.map((a) => p.acc[a.id] || 0));
    const head = `<div class="in"><h2 style="margin:18px 2px 14px;font-size:20px">${C.monthTitle(k)} ayında hesapların</h2></div>`;
    const days = f.days.filter((p) => p.d >= f.from);
    if (!days.length || !accs.length) return [head, `<div class="in"><div class="card"><div class="blank">${A.emptyPurse}<b>Bu ay için bilgi yok</b>${accs.length ? 'Defterin bu aydan sonra başlıyor.' : 'Bir hesap ya da kart ekleyince burada ay boyunca nasıl değişeceğini görürsün.'}</div></div></div>`];
    const open = f.days[0].d < f.from ? f.days[0] : days[0], end = days.at(-1), at = days[ui.b.at] || null, A0 = at || open, one = (p, label, cls) => `<div class="${cls}"><small class="note">${esc(label)}</small><b class="${tot(p) < 0 ? 'dn' : 'up'}">${m(tot(p), true)}</b></div>`;
    const diff = tot(end) - tot(open), chips = accs.map((a) => `<button type="button" id="f-${esc(a.id)}" data-do="bacc" data-v="${esc(a.id)}" aria-pressed="${!isOff(a)}">${badge(a)}<span>${esc(C.accName(data, a.id))}</span></button>`).join('');
    SCRUB.tahmin = (i) => { ui.b.at = i; kit.render(); };
    const bars = days.map((p, i) => { const v = on.map((a) => p.acc[a.id] || 0); return { up: sum(v.filter((x) => x > 0)), down: -sum(v.filter((x) => x < 0)), real: p.real, at: i === ui.b.at }; });
    const labels = days.map((p) => (+p.d.slice(8) === 1 || +p.d.slice(8) % 5 === 0 ? +p.d.slice(8) : ''));
    const most = Math.max(1, ...on.map((a) => Math.abs((at || end).acc[a.id] || 0)));
    const box = `<div class="lines" style="margin-top:14px">${on.map((a) => { const v = (at || end).acc[a.id] || 0; return `<p>${badge(a)}<span>${esc(C.accName(data, a.id))}</span>${kit.meter(Math.abs(v) / most, v < 0 ? 'var(--down)' : 'var(--up)')}<b class="${v < 0 ? 'dn' : ''} num">${m(v, true)}</b></p>`; }).join('')}<small>${esc(kit.fullDay((at || end).d).toLocaleUpperCase('tr'))}</small></div>`;
    /* Uyarı: seçili hesapların toplamı ya da tek bir banka hesabı eksiye düşüyorsa. */
    const warn = [], first = (get) => { const i = days.findIndex((p) => !p.real && get(p) < 0); return i < 0 ? null : days[i]; }, bad = first(tot);
    if (bad && on.length > 1) {
      const back = days.find((p) => p.d > bad.d && tot(p) >= 0);
      warn.push(tot(open) < 0 ? `Seçili hesapların toplamı ${tot(end) < 0 ? 'ay boyunca ekside' : `ekside başlıyor, ${kit.onDay(back?.d || end.d)} artıya geçiyor`} (${m(tot(bad), true)})` : `Toplam bakiye ${kit.onDay(bad.d)} eksiye düşüyor (${m(tot(bad), true)})`);
    }
    for (const a of on) if (['bank', 'cash', 'meal'].includes(a.k) && C.known(a)) { const p = first((q) => q.acc[a.id] || 0); if (p) warn.push(`${C.accName(data, a.id)} ${kit.onDay(p.d)} eksiye düşüyor (${m(p.acc[a.id], true)})`); }
    const blank = on.filter((a) => !C.known(a)), cards = on.filter((a) => a.k === 'credit' && !a.pay);
    const soft = [...(blank.length ? [`${blank.map((a) => C.accName(data, a.id)).join(', ')}: bakiye yazılmadığı için sıfırdan başlıyor.`] : []), ...(cards.length ? [`${cards.map((a) => C.accName(data, a.id)).join(', ')}: ekstrenin hangi hesaptan ödeneceği seçilmediği için ödemesi tahminde yok.`] : [])];
    const next = k >= day.slice(0, 7) ? monthItems(k).filter((x) => !x.real || (x.o && x.date <= day)).sort((a, b) => (a.date < b.date ? -1 : 1)) : [];
    return [head, `<div class="in"><div class="card"><div class="accs">${chips}</div>${on.length ? `<div class="pair" style="margin:18px 4px 14px">${one(A0, at ? kit.dayMonth(at.d) : open.d < f.from ? kit.dayMonth(open.d) : kit.dayMonth(open.d), '')}<div><small class="note">${kit.dayMonth(end.d)}</small><b class="${tot(end) < 0 ? 'dn' : 'up'}" style="opacity:.72">${m(tot(end), true)}</b><small class="${diff < 0 ? 'dn' : 'up'}" style="font-weight:700">${signed(diff, true)}</small></div></div>${G.balance(bars, 'tahmin', labels)}${box}${warn.map((t) => `<div class="alert">${A.icon('warn')}<span>${esc(t)}</span></div>`).join('')}${soft.map((t) => `<div class="alert soft">${A.icon('bulb')}<span>${esc(t)}</span></div>`).join('')}` : '<div class="blank">Görmek istediğin hesapları yukarıdan seç.</div>'}${next.length ? `<h2 style="margin:22px 0 10px">Yaklaşan</h2>${rows(next, (x) => itemRow(x, { pre: 'w' }))}` : ''}</div></div>`];
  }

  VIEW.butce = () => {
    const b = ui.b, k = key(), y = +k.slice(0, 4), year = b.seg === 'takvim' && b.year;
    const [tools, ...rest] = b.seg === 'takvim' ? calendar() : b.seg === 'butce' ? budgetSeg() : forecastSeg();
    return [year ? strip('bmonth', String(y - 1), String(y), String(y + 1)) : strip('bmonth', mini(C.shiftKey(k, -1)), mini(k), mini(C.shiftKey(k, 1))),
      ['top', `<div class="in">${seg('bseg', [['takvim', 'Takvim', 'cal'], ['butce', 'Bütçe', 'memo', kit.overLimit() ? 'sınır aşıldı' : ''], ['tahmin', 'Tahmin', 'trend']], b.seg)}</div>${tools}`, 'head'], ...rest.map((html, i) => [b.seg + i, html])];
  };

  const redo = (change) => { Object.assign(ui.b, change); kit.render(); };
  Object.assign(DO, {
    bseg: (b) => { redo({ seg: b.dataset.v, at: null, ...(ui.b.key === here() ? { key: null } : {}) }); kit.come(); },
    bmonth: (b) => redo({ key: C.shiftKey(key(), +b.dataset.v * (ui.b.seg === 'takvim' && ui.b.year ? 12 : 1)), day: null, at: null }),
    btoday: () => redo({ key: null, day: null, at: null }),
    bpick: (b) => redo({ key: b.dataset.v, year: false, day: null }),
    byear: (b) => { redo({ year: b.dataset.v === 'yil' }); kit.come(); },
    breal: (b) => redo({ real: b.dataset.v === '1' }),
    bday: (b) => redo({ day: ui.b.day === b.dataset.v ? null : b.dataset.v }),
    bacc: (b) => { const a = now().data.accounts[b.dataset.v]; redo({ off: { ...ui.b.off, [a.id]: !isOff(a) } }); },
  });
  Object.assign(kit, { strip, budgetKey: key, mini });
})();
