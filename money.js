/* Dört Kese: Hareketler, Varlıklar ve hesap sayfası. Her sekme [[bölüm, html, sınıf]] listesi döndürür. */
(() => {
  'use strict';
  const { core: C, cats: K, art: A, charts: G, kit } = window.DK;
  const { esc, ui, DO, SCRUB, now, once, m, amt, len, signed, seg, round, tone, catOf, groupOf, entryRow, soonRow, rows, net, tile, addTile, swap, wide, $ } = kit;
  const VIEW = (kit.VIEW = {});
  const TONES = (kit.TONES = ['#8a3a7c', '#0e7568', '#b23428', '#2f5cb0', '#8f5a08', '#56607a', '#ac2f66', '#443c4d', '#5a43ac', '#1f7646']);
  const eye = () => round('hide', ui.hide ? 'eyeoff' : 'eye', ui.hide ? 'Tutarları göster' : 'Tutarları gizle', 'small bare');
  /* Toplam: solda gizleme düğmesi, ortada tutar, sağda para birimi. */
  const total = (k, tag, attrs = '') => `<div class="sumline">${eye()}<${tag} class="huge" ${attrs} ${len(k, true)}>${amt(k, true).replace(/\u00a0[^\u00a0]*$/, '')}<span class="sr"> ${esc(kit.sign())}</span></${tag}><span class="coin" aria-hidden="true">${esc(kit.sign())}</span></div>`;
  const worth = () => once('worth', (d, day) => C.worth(d, day));
  const sum = (list) => list.reduce((t, x) => t + x, 0);

  /* ---------- Hareketler ---------- */
  /* Yatırıma ne kalır: yalnız para ya da gelir biliniyorsa yazılır, bilinmiyorsa ne eksik olduğu söylenir. */
  function spareLine() {
    const s = kit.spare(), d = now().data;
    if (!s.ready) return d.wallet.length > 1 || d.rules.length ? `<button type="button" class="sparebtn no" id="sparebtn" data-do="spare"><span>Yatırıma ne kalır görmek için bankadaki paranı yaz</span>${A.icon('next')}</button>` : '';
    return s.amount > 0 ? `<button type="button" class="sparebtn" id="sparebtn" data-do="spare"><span>Yatırıma ayırabileceğin <b>${m(s.amount, true)}</b></span>${A.icon('next')}</button>`
      : `<button type="button" class="sparebtn no" id="sparebtn" data-do="spare"><span>Bu ay yatırıma yer yok${s.amount < 0 ? `, <b>${m(-s.amount, true)}</b> açık` : ''}</span>${A.icon('next')}</button>`;
  }
  function setup() {
    const { data } = now();
    if (data.prefs.setup === 'off') return '';
    const list = [
      [data.wallet.length > 1, 'newacc', '', 'Kartlarını ve hesaplarını ekle', 'credit'], [data.wallet.some((a) => C.isMoney(a.k) && a.b != null), 'newacc', 'bank', 'Bankada ne kadar paran olduğunu yaz', 'bank'],
      [data.rules.some((r) => r.y === 'in' && !r.once), 'regular', 'in', 'Maaşını ve gününü yaz', 'cash'], [data.rules.some((r) => r.y === 'out' && !r.once), 'regular', 'out', 'Aboneliklerini ve kiranı yaz', 'again'], [data.spend.length > 0, 'spend', '', 'İlk harcamanı yaz', 'out'],
    ], left = list.filter(([ok]) => !ok);
    if (!left.length) return '';
    return `<section class="group"><div class="dayline"><h2>Başlarken</h2><span class="net">${list.length - left.length}/${list.length}</span></div><ul class="rows">${left.map(([, act, v, t, i]) => `<li><button type="button" class="row" id="set-${act}${v}" data-do="${act}" data-v="${v}">${kit.ic(i, 'var(--acc)')}<span class="tx"><b>${t}</b></span>${A.icon('next')}</button></li>`).join('')}</ul><button type="button" class="cta text" id="set-off" data-do="setupoff">Bu listeyi kaldır</button></section>`;
  }
  /* Yazılan tutarla başlayanlar: '12' hem 12 hem 1.250'yi bulur, kuruş yazılınca kuruşa da bakılır. */
  const digits = (s) => s.replace(/\./g, ''), asked = () => { const s = digits(C.plain(C.parseAmount(ui.q))); return s.includes(',') ? s.replace(/0+$/, '') : s; };
  /* Arama: ad, kategori, grup, hesap, not ya da tutar. */
  function match(r) {
    const { y, e } = r, d = now().data, f = ui.keep;
    if (f.y && f.y !== y) return false;
    if (f.acc && (e.s || C.CASH) !== f.acc && e.h !== f.acc) return false;
    if (f.g && (!e.ct || catOf(e.ct).g !== f.g)) return false;
    if (f.reg && !e.r) return false;
    if (f.inst && !(e.i > 1)) return false;
    if ((f.from && e.d < f.from) || (f.to && e.d > f.to)) return false;
    const q = K.fold(ui.q);
    if (!q) return true;
    const hay = K.fold([C.titleOf(d, y, e), e.ct && catOf(e.ct).n, e.ct && groupOf(e.ct).n, C.accName(d, e.s || C.CASH), e.h && C.accName(d, e.h), e.nt, e.tr && d.trip[e.tr]?.n].filter(Boolean).join(' '));
    return q.split(' ').every((w) => hay.includes(w)) || (/^[\d.,\s₺]+$/.test(ui.q) && digits(C.plain(e.a)).startsWith(asked()));
  }
  const filters = () => Object.values(ui.keep).filter(Boolean).length;
  const netOf = (list) => sum(list.map(({ y, e }) => (e.fr ? 0 : y === 'income' ? e.a : y === 'spend' ? -e.a : 0)));
  function dayGroups(list, opt) {
    let html = '', at = 0;
    const cut = list.slice(0, ui.shown);
    while (at < cut.length) {
      const day = cut[at].date, group = [];
      while (at < cut.length && cut[at].date === day) group.push(cut[at++]);
      html += `<div class="dayline"><span>${esc(kit.dayHead(day))}</span>${opt?.acc ? '' : net(netOf(group))}</div>` + rows(group, (r) => entryRow(r, opt));
    }
    if (list.length > ui.shown) html += `<button type="button" class="cta soft more" id="more" data-do="more">Daha eski ${list.length - ui.shown} kaydı göster</button>`;
    return html;
  }
  function history() {
    const { data, day } = now(), busy = ui.q.trim() || filters();
    if (busy) {
      const list = data.list.filter(match), out = sum(list.map(({ y, e }) => (y === 'spend' ? e.a : 0))), into = sum(list.map(({ y, e }) => (y === 'income' ? e.a : 0)));
      return `<div class="dayline"><span>${list.length} kayıt</span>${out ? net(-out) : ''}${into ? net(into) : ''}<button type="button" class="net" id="q-clear" data-do="clearfind" style="margin-left:auto;min-height:32px">Temizle</button></div>` + (list.length ? dayGroups(list) : `<div class="blank">${A.emptyPurse}<b>Eşleşen kayıt yok</b>Başka bir ad, tutar ya da hesap dene.</div>`);
    }
    const asks = kit.asks(), week = C.upcoming(data, day, C.addDays(day, 7)).filter((o) => !o.rule || o.date > day), past = data.list.filter((r) => r.date <= day);
    return setup() + (asks.length ? `<section class="group"><h3 class="over r">ONAYLANACAK</h3>${rows(asks, (o) => soonRow(o, { pre: 'o', ask: true }))}</section>` : '')
      + (week.length ? `<section class="group"><h3 class="over">YAKLAŞAN</h3>${rows(week, (o) => soonRow(o))}</section>` : '')
      + `<section class="group"><h3 class="over k">İŞLEMLER</h3>${past.length ? dayGroups(past) : `<div class="blank">${A.emptyPurse}<b>Henüz hareket yok</b>Yukarıdaki Harcama ya da Gelir düğmesiyle ilk kaydını yaz.</div>`}</section>`;
  }
  /* Eski bir günden yarım kalan kayıt: kaldığı yerden sürer ya da silinir. */
  function restRow() {
    const t = kit.leftover();
    return t ? `<div class="rest"><button type="button" id="r-resume" data-do="resume">${kit.pic('pen', 'gold')}<span class="tx"><b>Yarım kalan kaydın var</b><small>${esc(t.what || '')}</small></span><span class="pill">Devam et</span></button><button type="button" class="round small" id="r-forget" data-do="forget" aria-label="Yarım kalan kaydı sil">${A.icon('close')}</button></div>` : '';
  }
  VIEW.hareketler = () => {
    const w = worth();
    const act = (id, icon, look, label) => `<button type="button" id="go-${id}" data-do="${id}"><span class="${look}">${A.icon(icon)}</span>${label}</button>`;
    return [
      ['top', `<div class="in"><p class="lead">Toplam varlık</p>${total(w.total, 'a', 'href="#varliklar"')}${spareLine()}</div>`, 'plain'],
      ['home', kit.homeRow()],
      ['cards', `<div class="in"><div class="tiles">${kit.shownAccs().map((a) => tile(a)).join('')}${addTile()}</div></div>`],
      ['acts', `<div class="three four">${act('spend', 'out', 'k-out', 'Harcama')}${act('income', 'in', 'k-in', 'Gelir')}${act('move', 'swap', 'k-mv', 'Virman')}${act('say', 'mic', 'k-say', 'Söyle')}</div>`],
      ['find', `<div class="in">${ui.finding || ui.q ? '' : '<h2>İşlemler</h2>'}<label class="find${ui.finding || ui.q ? ' on' : ''}" for="q">${A.icon('find')}<input id="q" type="search" value="${esc(ui.q)}" placeholder="Market, YouTube, 1.250" autocomplete="off" enterkeyhint="search" aria-label="Hareketlerde ara"></label>`
        + `<button type="button" class="round edge" id="r-find" data-do="find" aria-label="Ara">${A.icon('find')}</button><button type="button" class="round edge badge${filters() ? ' on' : ''}" id="r-filter" data-do="filter" aria-label="Süz${filters() ? `, ${filters()} süzgeç açık` : ''}">${A.icon('filter')}${filters() ? `<i>${filters()}</i>` : ''}</button></div>`, 'stick' + (ui.finding || ui.q ? ' open' : '')],
      ['list', `<div class="in">${kit.opening() ? '<div class="blank">Kayıtların açılıyor</div>' : restRow() + history()}</div>`, 'sheet'],
    ];
  };

  /* ---------- Varlıklar ---------- */
  const PARTS = [['daily', 'Günlük para', '#2f5cb0', 'cash', 'bank'], ['save', 'Birikim', '#0e7568', 'jar', 'save'], ['invest', 'Yatırımlar', '#7a5d2b', 'grow', 'invest'], ['debt', 'Kredi kartları', '#b23428', 'credit', 'credit']];
  const LINES = { total: 'Varlıkların gelişimi', daily: 'Günlük para', save: 'Birikim', invest: 'Yatırımlar', debt: 'Kart borcu', loan: 'Krediler' };
  function trend(points, id, h = 230) {
    const w = wide(), n = points.length, step = Math.max(1, Math.ceil(n / 180)), list = points.filter((_, i) => i % step === 0 || i === n - 1);
    const pts = list.map((p, i) => ({ x: list.length > 1 ? i / (list.length - 1) : 0.5, v: p.v })), g = G.area(pts, w, h, id);
    SCRUB[id] = (i) => {
      const p = list[i], x = g.X(pts[i].x);
      swap(id + '-tip', `<div class="cross" style="left:${x - 1}px"><i style="top:${g.Y(p.v)}px"></i></div><div class="tip-box" style="left:${Math.max(72, Math.min(w - 72, x))}px;top:-2px">${esc(kit.fullDay(p.d))}<b>${m(p.v)}</b></div>`);
    };
    return `<div class="scrub" data-scrub="${id}" data-n="${list.length}" data-fit="line" tabindex="0" role="group" aria-label="Çizgi grafik: ${esc(kit.sinceDay(points[0].d))} bugüne. Bir günü görmek için parmağını gezdir ya da ok tuşlarını kullan.">${g.html}<div id="${id}-tip"></div></div><div class="b-axis g-axis" style="padding:0 12px;margin-top:-20px"><span>${esc(C.shortDay(points[0].d))}</span><span>${n > 1 ? esc(C.shortDay(points.at(-1).d)) : ''}</span></div>`;
  }
  /* Aynı gelişim renk renk. Kredi kartı, kredi ve eksiye düşen hesaplar borçtur; üsttekiler eksi borç, net varlığı verir. */
  const KINDS = ['Günlük para', 'Birikim', 'Yatırımlar', 'Borçlar'];
  function layers(all) {
    const w = wide(), n = all.length, step = Math.max(1, Math.ceil(n / 180)), list = all.filter((_, i) => i % step === 0 || i === n - 1);
    const pts = list.map((p, i) => { const up = [p.daily, p.save, p.invest].map((v) => Math.max(0, v)); return { x: i / (list.length - 1), up, down: sum(up) - p.total }; }), g = G.stack(pts, w, 236), seen = KINDS.map((_, i) => pts.some((p) => [...p.up, p.down][i]));
    const read = (i) => `<small>${esc(kit.fullDay(list[i].d))}</small>${KINDS.map((t, k) => (seen[k] ? `<p><i class="s${k + 1}"></i><span>${t}</span><b class="num">${m(k < 3 ? pts[i].up[k] : -pts[i].down, true)}</b></p>` : '')).join('')}<p class="tot"><span>Net varlık</span><b class="num">${m(list[i].total, true)}</b></p>`;
    SCRUB.varlik = (i) => { swap('varlik-tip', `<div class="cross" style="left:${g.X(pts[i].x) - 1}px"></div>`); swap('varlik-keys', read(i)); };
    return `<div class="scrub" data-scrub="varlik" data-n="${list.length}" data-fit="line" tabindex="0" role="group" aria-label="Renk renk varlıklar: ${esc(kit.sinceDay(list[0].d))} bugüne. Bir günü görmek için parmağını gezdir ya da ok tuşlarını kullan.">${g.html}<div id="varlik-tip"></div></div><div class="b-axis g-axis" style="padding:0 12px;margin-top:-22px"><span>${esc(C.shortDay(list[0].d))}</span><span>${esc(C.shortDay(list.at(-1).d))}</span></div><div class="kinds" id="varlik-keys" aria-live="polite">${read(list.length - 1)}</div>`;
  }
  function growth() {
    const { day } = now(), v = ui.v, from = { ay: C.addMonths(day, -1), yil: C.addMonths(day, -12), ytd: day.slice(0, 4) + '-01-01' }[v.span], all = once('line' + v.span, (d, t) => C.timeline(d, t, from));
    const has = LINES[v.line] && !v.stack ? v.line : 'total', title = `<div class="linehead"><button type="button" id="r-line" data-do="line" class="linebtn">${LINES[has]}${A.icon('down')}</button>${all.length > 1 ? `<button type="button" id="r-stack" data-do="stack" class="tri" aria-pressed="${Boolean(v.stack)}" aria-label="Renklerine ayır: günlük para, birikim, yatırım, borç"><i class="s1"></i><i class="s2"></i><i class="s3"></i></button>` : ''}</div>`;
    if (all.length < 2) return `<div style="padding:0 16px">${title}<div class="blank">${all.length ? `<b>${m(all[0][has])}</b>` : ''}Çizgi, en az iki günün kaydı olunca oluşur.</div></div>`;
    const pts = all.map((p) => ({ d: p.d, v: p[has] })), diff = pts.at(-1).v - pts[0].v;
    return `<div style="padding:0 16px">${title}<p class="big-t">${signed(diff)}</p><p class="note" style="margin-bottom:12px">${esc(kit.sinceDay(pts[0].d))} beri</p></div>${v.stack ? layers(all) : trend(pts, 'varlik')}`;
  }
  function spread() {
    const w = worth(), d = now().data, by = ui.v.by;
    const list = by === 'kategori' ? PARTS.slice(0, 3).map(([id, n, c, i]) => ({ id, n, c, i, v: w[id] })) : d.wallet.filter((a) => a.k !== 'credit' && C.known(a)).map((a) => ({ id: a.id, n: esc(C.accName(d, a.id)), c: TONES[+tone(a).slice(1)], i: { bank: 'bank', cash: 'cash', meal: 'meal', save: 'jar', invest: 'grow' }[a.k], v: w.acc[a.id] }));
    const items = list.filter((x) => x.v > 0).sort((a, b) => b.v - a.v).map((x) => ({ ...x, t: m(x.v, true) })), debt = -(w.debt + w.loan);
    return `<div class="titled"><h2>Dağılım</h2>${seg('vby', [['kategori', 'Kategori'], ['hesap', 'Hesap']], by, 'mini paperseg')}</div>`
      + (items.length ? G.treemap(items, wide(), items.length > 1 ? 210 : 150, by === 'hesap' ? 'open' : '') : '<div class="card"><div class="blank">Banka, nakit, birikim ya da yatırım hesabı ekleyince burada payları görünür.</div></div>')
      + (debt > 0 ? `<p class="note" style="margin:10px 4px 0">Borçlar dağılıma girmez: ${m(debt)}</p>` : '');
  }
  function sections() {
    const d = now().data, w = worth(), loans = d.loans.filter((l) => !l.z);
    return PARTS.map(([id, n, , , kind]) => {
      const list = kit.shownAccs().filter((a) => C.CLASS[a.k] === id);
      return `<div class="titled l"><h2>${n}</h2>${list.some(C.known) ? `<span>${m(w[id], true)}</span>` : ''}${list.length ? `<button type="button" class="round small lift" id="add-${id}" data-do="newacc" data-v="${kind}" aria-label="${n}: hesap ekle">${A.icon('plus')}</button>` : ''}</div><div class="tiles">${list.length ? list.map((a) => tile(a)).join('') : addTile(kind)}</div>`;
    }).join('') + (loans.length ? `<div class="titled"><h2>Krediler</h2><span>${m(w.loan)}</span></div><div class="list">${loans.map((l) => kit.loanItem(l)).join('')}</div>` : '');
  }
  function past() {
    const all = once('line-all', (d, day) => C.timeline(d, day)), months = new Map();
    let prev = null;
    for (const p of all) {
      const key = p.d.slice(0, 7), month = months.get(key) || months.set(key, { key, start: prev ?? p.total, end: p.total, days: [] }).get(key), diff = prev == null ? null : p.total - prev;
      if (diff || p.moved || prev == null) month.days.push({ ...p, diff });
      month.end = p.total;
      prev = p.total;
    }
    const list = [...months.values()].reverse().slice(0, 36);
    if (!list.length) return '';
    return `<div class="titled"><h2>Geçmiş</h2></div>` + list.map((mo, i) => {
      const open = ui.v.open[mo.key] ?? i === 0, diff = mo.end - mo.start;
      return `<div class="list" style="margin-bottom:10px"><button type="button" class="acchead" id="mo-${mo.key}" data-do="histmonth" data-v="${mo.key}" aria-expanded="${open}"><span>${C.monthTitle(mo.key)}</span><span class="${diff > 0 ? 'up' : diff < 0 ? 'dn' : ''} num">${signed(diff)}</span>${A.icon('down')}</button>`
        + (open ? mo.days.slice().reverse().map((p) => `<button type="button" class="hist" id="h-${p.d}" data-do="dayinfo" data-v="${p.d}"><span><small>${C.WEEKDAYS[C.weekday(p.d)].slice(0, 3)}</small>${+p.d.slice(8)}</span><span>${m(p.total)}</span>${p.diff == null ? '<span class="net">ilk gün</span>' : net(p.diff)}${A.icon('next')}</button>`).join('') || '<p class="note" style="padding:12px 14px">Bu ay değişiklik yok.</p>' : '') + '</div>';
    }).join('');
  }
  VIEW.varliklar = () => {
    const w = worth(), loose = now().data.wallet.filter((a) => a.id !== C.CASH && !C.known(a));
    return [
      ['top', `<div class="in"><p class="lead">VARLIKLAR</p>${total(w.total, 'h1')}<div class="mid" style="margin-top:14px">${seg('vspan', [['ay', '1 ay'], ['ytd', 'Bu yıl'], ['yil', '1 yıl'], ['tum', 'Tümü']], ui.v.span, 'mini')}</div></div>`, 'head tall'],
      ['chart', `<div class="in"><div class="card flush">${growth()}</div></div>`],
      ['spread', `<div class="in">${spread()}</div>`],
      ['accs', `<div class="in">${sections()}${loose.length ? `<p class="note" style="margin:14px 4px 0">Bakiyesi yazılmamış hesaplar toplama girmez: ${esc(loose.map((a) => C.accName(now().data, a.id)).join(', '))}.</p>` : ''}</div>`],
      ['past', `<div class="in">${past()}</div>`],
    ];
  };

  /* ---------- hesap sayfası ---------- */
  VIEW.hesap = () => {
    const { data, day } = now(), a = data.accounts[ui.acc];
    if (!a) return [['top', `<div class="in"><div class="titled">${round('back', 'back', 'Geri', 'edge')}</div><div class="blank"><b>Bu hesap bulunamadı</b>Silinmiş olabilir.</div></div>`]];
    const credit = a.k === 'credit', invest = a.k === 'invest', st = credit ? C.cardState(data, a, day) : null, box = (t, v, x = '') => `<div class="box"><small>${t}</small><b>${v}</b>${x ? `<small>${x}</small>` : ''}</div>`;
    const boxes = [];
    if (credit) {
      if (st.due) boxes.push(box(st.closed ? 'Ödenecek ekstre' : 'Sıradaki ekstre, şimdilik', m(st.owed), `son gün ${C.shortDay(st.due)}${st.late ? ', geçti' : `, ${C.inDays(day, st.due)}`}`)); else boxes.push(box('Son ödeme günü', 'yazılmadı', 'Düzenle ile ekleyebilirsin'));
      if (st.room != null) boxes.push(box('Kullanılabilir limit', m(st.room, true), `${m(a.lim, true)} limitin`));
      const later = C.cardState(data, a, day, C.addDays(C.addMonths(day, 1), 0)).later;
      if (later) boxes.push(box('Bir aydan sonraya kalan', m(later), 'taksitler'));
      if (a.cut) boxes.push(box('Hesap kesimi', `ayın ${kit.ofMonth(a.cut)}`, `sıradaki ${C.shortDay(C.nextOn(a.cut, day))}`));
    } else if (invest) {
      const x = C.walletOf(data, day).list.find((q) => q.acc.id === a.id);
      if (x) boxes.push(box('Koyduğun para', m(x.cost)), box('Kazanç ya da kayıp', `<span class="${x.gain > 0 ? 'up' : x.gain < 0 ? 'dn' : ''}">${signed(x.gain)}</span>`, x.cost > 0 ? `%${C.plain(Math.round((x.gain / x.cost) * 10000))}` : ''));
    }
    const act = (id, icon, text) => `<button type="button" class="cta small soft" id="a-${id}" data-do="${id}" data-v="${esc(a.id)}">${A.icon(icon)}${text}</button>`;
    const acts = credit ? [act('paycard', 'swap', 'Borç öde'), act('spend', 'out', 'Harcama yaz'), act('fix', 'pen', 'Borcu düzelt')] : invest ? [act('movein', 'grow', 'Yatır'), act('moveout', 'swap', 'Bozdur'), act('fix', 'pen', 'Değerini yaz')] : [act('spend', 'out', 'Harcama'), act('income', 'in', 'Gelir'), act('moveout', 'swap', 'Aktar'), act('fix', 'pen', C.known(a) ? 'Bakiyeyi düzelt' : 'Bakiyesini yaz')];
    const line = C.known(a) ? once('line-90', (d, t) => C.timeline(d, t, C.addDays(t, -90))).filter((p) => a.id in p.acc).map((p) => ({ d: p.d, v: credit ? -p.acc[a.id] : p.acc[a.id] })) : [], moving = line.length > 1 && line.some((p) => p.v !== line[0].v);
    const inst = C.instalments(data, day, a.id), list = C.touching(data, a.id);
    return [
      ['top', `<div class="in"><div style="display:flex;align-items:center;gap:8px">${round('back', 'back', 'Geri', 'edge')}<h1 style="flex:1;padding-right:52px">${esc(C.accName(data, a.id))}</h1></div></div>`, 'plain'],
      ['card', `<div class="in" style="margin-top:14px">${kit.tileBox(a, kit.vals()[a.id], { big: true })}${boxes.length ? `<div class="box2" style="margin-top:12px">${boxes.join('').replace(/class="box"/g, 'class="box" style="background:var(--card);box-shadow:var(--shade)"')}</div>` : ''}<div class="ctas" style="margin:14px 0 4px">${acts.join('')}<button type="button" class="cta small line" id="a-edit" data-do="editacc" data-v="${esc(a.id)}">${A.icon('gear')}Düzenle</button></div></div>`],
      ['line', moving ? `<div class="in"><div class="titled"><h2>${credit ? 'Borcun seyri' : 'Bakiyenin seyri'}</h2></div><div class="card flush" style="--c:${credit ? 'var(--down)' : 'var(--up)'}">${trend(line, 'hesap', 190)}</div></div>` : ''],
      ['inst', inst.length ? `<div class="in"><div class="titled"><h2>Süren taksitler</h2><span>${m(sum(inst.map((x) => x.left)))}</span></div><ul class="rows">${inst.map((x) => entryRow({ y: 'spend', e: x.e, date: x.e.d, amount: x.rest[0].amount, k: x.rest[0].k, n: x.rest[0].n }, { pre: 'n', acc: null })).join('')}</ul></div>` : ''],
      ['list', `<div class="in"><div class="titled"><h2>Hareketleri</h2></div>${list.length ? dayGroups(list, { pre: 'h', acc: a.id }) : '<div class="card"><div class="blank">Bu hesapta henüz hareket yok.</div></div>'}</div>`],
    ];
  };

  Object.assign(DO, {
    more: () => { ui.shown += 120; kit.render(); },
    clearfind: () => { Object.assign(ui, { q: '', keep: {}, finding: false }); kit.render(); },
    find: () => { ui.finding = true; kit.render(); $('q').focus(); },
    vspan: (b) => { ui.v.span = b.dataset.v; kit.render(); },
    vby: (b) => { ui.v.by = b.dataset.v; kit.render(); },
    stack: () => { ui.v.stack = !ui.v.stack; kit.remember('renkli', ui.v.stack); kit.render(); },
    histmonth: (b) => { ui.v.open[b.dataset.v] = b.getAttribute('aria-expanded') !== 'true'; kit.render(); },
    setupoff: () => kit.commit([['prefs', { setup: 'off' }]], 'Liste kaldırıldı'),
  });
  Object.assign(kit, { worth, dayGroups, trend, LINES, PARTS, sum, netOf });
})();
