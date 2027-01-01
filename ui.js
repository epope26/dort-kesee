/* Dört Kese: ekranların ortak parçaları: durum, hesaplanan veri, yazma ve geri alma, satırlar, kart kutuları, pencereler. */
(() => {
  'use strict';
  const { core: C, logos: L, art: A, store: S } = window.DK;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const low = (s) => String(s ?? '').toLocaleLowerCase('tr');
  const tidy = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const inClaude = typeof window.claude?.use === 'function';
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  /* Sayfa nerede açık? Ana ekrana ekleme adımları buna göre yazılır. inApp: başka bir uygulamanın içindeki pencere (orada ana ekrana ekleme yoktur). */
  const UA = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const place = { ios, android: /Android/.test(UA), inApp: /\bClaude\/|; wv\)/.test(UA) || (ios && !/Safari\//.test(UA)), safari: ios && !/CriOS|FxiOS|EdgiOS|GSA\//.test(UA) };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let box = null;
  try { box = window.localStorage; } catch { /* bellek kapalı */ }
  const recall = (k) => { try { return JSON.parse(box.getItem(S.PRE + k)); } catch { return null; } };
  const remember = (k, v) => { try { box.setItem(S.PRE + k, JSON.stringify(v)); } catch { /* yalnız kolaylık bilgisi */ } };

  /* Görünüm durumu. key/ay boşken içinde bulunulan dönem gösterilir; ay dönünce kendiliğinden ilerler. */
  const ui = {
    tab: 'hareketler', acc: null, hide: Boolean(recall('gizle')), q: '', keep: {}, shown: 60, finding: false,
    b: { seg: 'takvim', key: null, day: null, reg: true, year: false, real: false, off: {}, at: null },
    s: { y: 'spend', span: 'ay', key: null, by: 'grup', at: null, keep: {} },
    v: { span: 'tum', by: 'kategori', line: 'total', stack: Boolean(recall('renkli')), at: null, open: {} },
    h: { seg: 'hedefler', more: false, at: null },
  };
  const DO = {}; // data-do adı -> iş
  const DEF = {}; // pencere adı -> tanım
  const kit = {};
  const store = S.createStore({ claude: inClaude ? window.claude : null, storage: box, onChange: () => kit.refresh?.() });

  /* ---------- hesaplanan veri ---------- */
  const memo = { docs: null, day: '', data: null, kept: {} };
  function now() {
    const day = C.today();
    if (memo.docs !== store.docs) { memo.docs = store.docs; memo.data = C.read(store.docs); memo.kept = {}; }
    if (memo.day !== day) { memo.day = day; memo.kept = {}; }
    return memo;
  }
  /* Ağır hesaplar kayıtlar ya da gün değişene kadar bir kez yapılır. */
  const once = (key, f) => (now().kept[key] ??= f(memo.data, memo.day));
  const period = () => C.periodOf(now().day, now().data.prefs.startDay);
  const spare = () => once('spare', (d, day) => C.spare(d, period(), day));
  const budget = (key) => once('b' + key, (d, day) => C.budget(d, key, day));
  const vals = () => once('vals', (d, day) => C.values(d, day));
  const asks = () => once('asks', (d, day) => C.dueNow(d, day).ask);
  const opening = () => store.status === 'opening' && !Object.keys(store.docs).length;
  const cur = () => now().data.prefs.currency;
  const sign = () => C.SIGN[cur()];
  const wide = () => Math.min(560, window.innerWidth) - 32; // içerik genişliği; kartın içinde 32 daha dar

  /* ---------- para ---------- */
  const DOTS = '•••';
  const m = (k, whole) => (ui.hide ? `${DOTS}\u00a0${sign()}` : C.money(k, cur(), whole));
  const signed = (k, whole) => (k > 0 && !ui.hide ? '+' : '') + m(k, whole);
  /* Kuruşu küçük yazılan büyük tutar. */
  function amt(k, whole) {
    if (ui.hide) return `${DOTS}\u00a0${sign()}`;
    const [s, n, r] = C.split(k, whole);
    return `${s}${n}${r ? `<small>${r}</small>` : ''}\u00a0${sign()}`;
  }
  const len = (k, whole) => `style="--len:${Math.max(6, (ui.hide ? 6 : C.money(k, cur(), whole).length))}"`;
  const short = (k) => (ui.hide ? DOTS : C.compact(k));

  /* ---------- sözler ---------- */
  const TA = ['ta', 'ta', 'ta', 'da', 'ta', 'da', 'da', 'ta', 'de', 'de', 'da', 'ta'];
  const TAN = ['tan', 'tan', 'tan', 'dan', 'tan', 'dan', 'dan', 'tan', 'den', 'den', 'dan', 'tan'];
  const mon = (d) => +d.slice(5, 7) - 1;
  const dayMonth = (d) => `${+d.slice(8, 10)} ${C.MONTHS[mon(d)]}`;
  const yearOf = (d) => (d.slice(0, 4) === now().day.slice(0, 4) ? '' : ' ' + d.slice(0, 4));
  const onDay = (d) => `${dayMonth(d)}'${TA[mon(d)]}`; // 15 Ocak'ta
  const sinceDay = (d) => `${dayMonth(d)}'${TAN[mon(d)]}`; // 15 Ocak'tan
  const ofMonth = (n) => `${n}'${n === 20 ? 'si' : ['u', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n % 10]}`; // ayın 15'i
  const fullDay = (d) => `${dayMonth(d)}${yearOf(d)} ${C.WEEKDAYS[C.weekday(d)]}`;
  function dayName(d) {
    const n = C.daysBetween(now().day, d);
    return n === 0 ? 'Bugün' : n === -1 ? 'Dün' : n === 1 ? 'Yarın' : C.shortDay(d) + yearOf(d);
  }
  const dayHead = (d) => { const n = C.daysBetween(now().day, d); return n === 0 ? 'Bugün' : n === -1 ? 'Dün' : fullDay(d); };
  function freqText(r) {
    const dom = ofMonth(+r.d.slice(8, 10));
    return r.once ? 'Bir kez' : r.f === 'm' ? `Her ayın ${dom}` : r.f === 'y' ? `Her yıl ${dayMonth(r.d)}` : r.f === 'w' ? `Her ${low(C.WEEKDAYS[C.weekday(r.d)])}` : `${C.FREQ_NAME[r.f]}, ayın ${dom}`;
  }
  const name = (id) => C.accName(now().data, id || C.CASH);

  /* ---------- çizim ---------- */
  /* Değişmeyen bölüm yeniden çizilmez; odak bölümün içindeyse aynı kimlikteki öğeye döner. */
  function swap(el, html) {
    if (typeof el === 'string') el = $(el);
    if (!el || el._html === html) return;
    const focus = el.contains(document.activeElement) ? document.activeElement.id : '';
    el._html = html;
    el.innerHTML = html;
    if (focus) el.querySelector('#' + CSS.escape(focus))?.focus({ preventScroll: true });
  }
  /* parts: [[anahtar, html, sınıf]]. Aynı bölümler duruyorsa yalnız değişenler yazılır. keep: dokunulmayacak bölüm. */
  function blocks(host, parts, keep) {
    const keys = parts.map(([k]) => k).join(' ');
    if (host._keys !== keys) {
      host.innerHTML = parts.map(([k, , cls]) => `<div data-b="${k}" class="part${cls ? ' ' + cls : ''}"></div>`).join('');
      host._keys = keys;
    }
    parts.forEach(([k, html, cls], i) => {
      const el = host.children[i], c = 'part' + (cls ? ' ' + cls : '');
      if (el.className !== c) el.className = c;
      if (k === keep) { el._html = html; tune(el, html); } else swap(el, html);
    });
  }
  /* Yazılmakta olan bölümde yalnız düğmelerin durumu yenilenir; giriş kutusuna dokunulmaz. */
  function tune(el, html) {
    if (!html.includes('<button')) return;
    const next = document.createElement('template');
    next.innerHTML = html;
    for (const b of next.content.querySelectorAll('button[id]')) {
      const at = el.querySelector('#' + CSS.escape(b.id));
      if (!at) continue;
      at.disabled = b.disabled;
      if (b.hasAttribute('aria-pressed')) at.setAttribute('aria-pressed', b.getAttribute('aria-pressed'));
    }
  }
  const press = (on) => `aria-pressed="${on ? 'true' : 'false'}"`;
  const seg = (act, list, at, cls = '') => `<div class="seg ${cls}" role="group">${list.map(([v, text, ico, dot]) => `<button type="button" id="${act}-${v}" data-do="${act}" data-v="${v}" ${press(v === at)}>${ico ? A.icon(ico) : ''}${text}${dot ? `<i title="${esc(dot)}"></i><span class="sr">, ${esc(dot)}</span>` : ''}</button>`).join('')}</div>`;
  const toggle = (attrs, on, label) => `<span class="sw"><input type="checkbox" role="switch" ${attrs} ${on ? 'checked' : ''} aria-label="${esc(label)}"><i></i></span>`;
  const meter = (v, c) => `<span class="meter" style="--c:${c}"><i style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(1)}%"></i></span>`;
  const round = (act, ico, label, cls = '', v = '') => `<button type="button" class="round ${cls}" id="r-${act}${v}" data-do="${act}"${v !== '' ? ` data-v="${esc(v)}"` : ''} aria-label="${esc(label)}">${A.icon(ico)}</button>`;

  /* ---------- logolar ve simge kareleri ---------- */
  const tone = (a) => 'c' + (a.c ?? { cash: 5, bank: 3, meal: 4, save: 1, invest: 9 }[a.k] ?? 0);
  const first = (s) => esc([...tidy(s)][0]?.toLocaleUpperCase('tr') || '•');
  /* Hesabın adı bilinen bir banka ya da kartsa onun işareti. Nakit hiçbir markanın değildir. */
  const markOf = (a) => (a.k === 'cash' ? '' : L.markOf(a.n || '', true));
  const badge = (a, cls = '') => { const id = a && markOf(a); return !a ? '' : id ? L.box(id, 'av ' + cls) : `<span class="av ${tone(a)} ${cls}" aria-hidden="true">${a.k === 'cash' ? A.icon('cash') : first(a.n || C.ownName(now().data, a.id))}</span>`; };
  const catOf = (ct) => now().data.cats.cat[ct] || now().data.cats.cat.diger;
  const groupOf = (ct) => now().data.cats.group[catOf(ct).g];
  const ic = (icon, c, cls = '', mark = '') => `<span class="ic ${cls}" style="--c:${c}" aria-hidden="true">${A.icon(icon)}${mark}</span>`;
  /* Bilinen bir adın logosu, bilinmeyende kategorinin simgesi. */
  function face(title, ct, cls, mark) {
    const id = L.markOf(title);
    return id ? L.box(id, `ic ${cls || ''}`, mark) : ic(catOf(ct).i, groupOf(ct).c, cls, mark);
  }
  const MOVE_C = '#8a5f16', GROW_C = '#14693a';
  function faceOf(y, e, cls, mark) {
    if (y === 'move') return ic('swap', MOVE_C, cls, mark);
    if (y === 'invest') return ic('grow', GROW_C, cls, mark);
    return face(e.n || '', e.ct, cls, mark);
  }
  const YOF = { out: 'spend', in: 'income', inv: 'invest', mv: 'move' };

  /* ---------- satırlar ---------- */
  const accChip = (id) => { const a = now().data.accounts[id || C.CASH]; return a ? `${badge(a)}<span class="sr">${esc(C.accName(now().data, a.id))}</span>` : ''; };
  const chips = (list) => { const on = list.filter(Boolean); return `<span class="chips${on.length < 3 ? ' one' : ''}">${on.join('')}</span>`; };
  const sg = (s) => (s ? `<i class="sg">${s}</i>` : ''); // işaretle tutar arasında ince boşluk
  const chip = (text, cls = '') => `<span class="chip ${cls}">${esc(text)}</span>`;
  const rowBox = (id, act, look, face, title, sub, pill) => { const tag = act ? 'button' : 'div', n = pill.replace(/<[^>]*>/g, '').length; return `<li><${tag} ${act ? `type="button" id="${esc(id)}" ${act}` : ''} class="row ${look}">${face}<span class="tx"><b>${esc(title)}</b>${sub}</span><span class="pill${n > 17 ? ' long two' : n > 13 ? ' long' : ''}">${pill}</span></${tag}></li>`; };
  /* Deftere yazılmış hareket. acc: o hesabın sayfasında, tutarın işareti hesaba göredir. act: düzeltmeyi açmak yerine yapılacak iş; pill: tutarın yerine. */
  function entryRow(r, { pre = 'a', date = false, acc = null, flat = false, trip = true, more = [], act = '', pill = '' } = {}) {
    const { y, e } = r, { data } = now(), tags = [], reg = e.r ? `<u>${A.icon('again')}</u>` : '', title = C.titleOf(data, y, e);
    if (date) tags.push(chip(dayName(r.date)));
    if (!date && (y === 'spend' || y === 'income')) { const c = catOf(e.ct).n; if (low(c) !== low(title)) tags.push(chip(c)); }
    if (acc !== (e.s || C.CASH)) tags.push(accChip(e.s));
    if (e.h && e.h !== acc) tags.push(accChip(e.h));
    if (e.i > 1) tags.push(chip(r.k ? `${r.k}/${r.n} taksit` : `${e.i} taksit`));
    if (e.bk) tags.push(chip(`${m(e.bk)} geri ${y === 'spend' ? 'gelecek' : 'verilecek'}`));
    if (e.fr) tags.push(chip('bakiye dışı'));
    if (trip && e.tr && data.trip[e.tr]) tags.push(chip(data.trip[e.tr].n));
    if (e.nt) tags.push(chip(e.nt));
    tags.push(...more.map((t) => chip(t)));
    const v = r.amount ?? e.a, plus = acc ? r.sign > 0 : y === 'income', minus = acc ? r.sign < 0 : y === 'spend';
    const look = (plus ? 'in-' : minus ? 'out' : y === 'invest' ? 'in-' : 'mv-') + (r.date <= now().day ? ' did' : '');
    return rowBox(`${pre}-${e.id}-${r.k || 0}`, flat ? '' : act || `data-do="edit" data-y="${y}" data-v="${esc(e.id)}"`, look, faceOf(y, e, '', reg), title, chips(tags), pill || sg(plus ? '+' : minus ? '−' : '') + m(v));
  }
  /* Beklenen: düzenli ya da ertelenmiş ödeme, kart ekstresi, ileri tarihli kayıt. ask: onay bekliyor. */
  function soonRow(o, { pre = 's', ask = false, date = false, plain = false } = {}) {
    const { data, day } = now();
    if (o.y === 'card') return rowBox(`${pre}-k${o.acc.id}`, `data-do="paycard" data-v="${esc(o.acc.id)}"`, 'mv-', markOf(o.acc) ? L.box(markOf(o.acc), 'ic') : ic('credit', MOVE_C), `${C.accName(data, o.acc.id)} ekstresi`, chips([chip(o.late ? `${C.shortDay(o.date)}, gecikti` : date ? C.shortDay(o.date) : C.inDays(day, o.date), o.late ? 'late' : ''), o.closed ? '' : chip('kesilmedi')]), m(o.amount));
    if (!o.rule) return entryRow({ y: YOF[o.y], e: o.e, date: o.date }, { pre, date: true });
    const r = o.rule, y = YOF[r.y], title = C.titleOf(data, y, r), look = { out: 'out', in: 'in-', inv: 'in-', mv: 'mv-' }[r.y];
    const mark = (r.once ? '' : `<u>${A.icon('again')}</u>`) + (ask ? '<s></s>' : '');
    const when = o.date < day ? chip(`${C.shortDay(o.date)}, ${C.inDays(day, o.date)}`, plain ? '' : 'late') : chip(date ? C.shortDay(o.date) : C.inDays(day, o.date));
    const sub = ask ? `<small>Onaylamak için dokun</small>${chips([chip(dayName(o.date)), accChip(r.s)])}` : chips([when, accChip(r.s), r.h ? accChip(r.h) : '']);
    const plus = r.y === 'in' ? '+' : r.y === 'out' ? '−' : '';
    return rowBox(`${pre}-${r.id}-${o.k}`, `data-do="occ" data-v="${esc(r.id)}" data-k="${o.k}"`, look + (ask ? ' did' : ''), faceOf(y, r, '', mark), title, sub, o.amount ? sg(plus) + m(o.amount) : 'tutar?');
  }
  const rows = (list, f) => `<ul class="rows">${list.map(f).join('')}</ul>`;
  const net = (k) => `<span class="net ${k > 0 ? 'up' : k < 0 ? 'dn' : ''}">${signed(k)}</span>`;

  /* ---------- hesap kartı ----------
     Bilinen banka ve kartlar kendi renginde, yazısı ve filigranıyla görünür; ötekiler ve rengi elle seçilenler (nb) o renkte.
     Hesaba bankanın adından başka bir ad verildiyse yazının yerine küçük logo ve o ad gelir. */
  const lookOf = (a) => { const id = markOf(a); return a.nb || !id ? null : L.card(id, a.k === 'credit', !L.isName(a.n, id)); };
  function tileIn(a, value, look = lookOf(a)) {
    const { data } = now(), sure = C.known(a), credit = a.k === 'credit', v = credit ? -value : value, id = markOf(a), name = a.n || C.ownName(data, a.id), word = look?.word;
    /* Limit, borcun yanına sığmayacak kadar uzunsa yazılmaz; doluluk çizgisi yine görünür. */
    const lim = credit && a.lim ? (ui.hide ? DOTS : C.split(a.lim, true)[1]) : '', own = sure ? (ui.hide ? DOTS : C.money(v, cur())).length : 14, both = own + (lim ? lim.length * 0.62 + 1.5 : 0), fits = lim && both <= 19;
    const sum = sure ? `<span>${amt(v)}</span>${fits ? ` <i>/ ${lim}</i>` : ''}` : 'bakiye yazılmadı';
    return `${look ? (look.mark ? L.svg(look.mark, 't-m') : '') : A.pattern(a.q ?? (tone(a).slice(1) % A.PATTERNS))}${word ? `${L.svg(word, 't-w')}<span class="sr">${esc(name)}</span><span class="t-c"></span>` : `<span class="t-n">${id ? L.box(id, 't-l') : ''}<span${look?.bare ? ' class="sr"' : ''}>${esc(name)}</span></span>${id ? '' : '<span class="t-c"></span>'}`}<span class="t-k">${esc(credit ? 'Kredi kartı borcu' : C.kindName(a))}</span><span class="t-s" style="--len:${Math.ceil(fits ? both : own)}">${sum}</span>${credit && a.lim ? `<span class="t-b"><i style="width:${Math.max(0, Math.min(100, (v / a.lim) * 100)).toFixed(1)}%"></i></span>` : ''}`;
  }
  /* attrs verilirse düğme, verilmezse yalnız görüntü. */
  function tileBox(a, value, { big = false, attrs = '' } = {}) {
    const look = lookOf(a), tag = attrs ? 'button' : 'div';
    return `<${tag}${attrs ? ` type="button" ${attrs}` : ''} class="tile${big ? ' big' : ''} ${look ? 'brand' + (look.light ? ' light' : '') + (look.fx ? ' fx' : '') : tone(a)}"${look ? ` style="background:${look.bg}${look.ink ? `;color:${look.ink}` : ''}"` : ''}>${tileIn(a, value, look)}</${tag}>`;
  }
  const tile = (a, act = 'open') => tileBox(a, vals()[a.id], { attrs: `id="t-${act}-${esc(a.id)}" data-do="${act}" data-v="${esc(a.id)}"` });
  const addTile = (k = '') => `<button type="button" class="tile add" id="t-add${k}" data-do="newacc" data-v="${k}"><span>${A.icon('plus')}</span>Hesap ekle</button>`;
  /* Nakit, ancak takip ediliyorsa ya da kullanıldıysa listede yer kaplar. */
  const usesCash = (x) => (x.s || C.CASH) === C.CASH || x.h === C.CASH;
  const shownAccs = () => once('accs', (d) => d.wallet.filter((a) => a.id !== C.CASH || a.b != null || d.list.some((r) => usesCash(r.e)) || d.rules.some(usesCash)));

  /* ---------- yazma ---------- */
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  /* Bir değişikliğin tersi: dokunulan her alanın önceki değeri, yoksa null (silinir). */
  const MAPS = ['x', 'g', 'j', 'h', 'in', 'ev', 'limits'];
  const invert = (old, change) => Object.fromEntries(Object.entries(change).map(([k, v]) => [k, isObj(v) && (isObj(old?.[k]) || MAPS.includes(k)) ? invert(old?.[k], v) : old?.[k] ?? null]));
  let held = null; // tam ekran pencere kapanınca gösterilecek bildirim
  function commit(ops, text, hold) {
    const back = ops.map(([id, p]) => [id, p ? invert(store.docs[id], p) : store.docs[id] || null]);
    if (toastAct) { toastAct = null; $('toast').classList.remove('on'); } // önceki kaydın "Geri al"ı, bu yenisinin üstüne yazmasın
    store.patch(...ops);
    if (!inClaude) navigator.storage?.persist?.().catch(() => {});
    if (!text) return;
    const say = () => toast(text, 'Geri al', () => store.patch(...back));
    if (hold) held = say; else say();
  }
  const flushHeld = () => { const f = held; held = null; f?.(); };
  /* Kayıt tam olarak `rec` olsun: eskisinin onda bulunmayan alanları silinir, iç içe olanlar da. */
  const over = (old, rec) => ({ ...Object.fromEntries(Object.keys(old || {}).filter((k) => k !== 'id').map((k) => [k, null])), ...Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, isObj(v) && isObj(old?.[k]) ? over(old[k], v) : v])) });
  /* Kaydı yazar; tarih başka belgeye taşındıysa ya da türü değiştiyse eskisi silinir. */
  function recordOps(y, id, rec, old, oldY = y) {
    const to = C.docOf(y, rec.d), from = old ? C.docOf(oldY, old.d) : to, moved = old && (from !== to || old.id !== id);
    return [...(moved ? [[from, { x: { [old.id]: null } }]] : []), [to, { x: { [id]: moved ? rec : over(old, rec) } }]];
  }
  const accountOps = (id, a) => ['wallet', { x: { [id]: a } }];
  const ruleOps = (id, r) => ['rules', { x: { [id]: r } }];
  /* Günü gelen düzenlileri deftere geçirir. Zaten yazılmış olan (başka cihazda düzeltilmiş olabilir) ellenmez. */
  function dueOps(list) {
    const ops = [], done = {};
    for (const o of list) {
      const { y, id, rec } = C.recordOf(o, Date.now()), doc = C.docOf(y, rec.d);
      if (!store.docs[doc]?.x?.[id]) ops.push([doc, { x: { [id]: rec } }]);
      if (!(done[o.rule.id] > o.on)) done[o.rule.id] = o.on;
    }
    return [...ops, ...Object.entries(done).map(([id, on]) => ruleOps(id, now().data.rule[id]?.once ? null : { done: on }))];
  }

  /* ---------- pencereler ----------
     d-flow tam ekran ve adımlı, d-sheet alttan açılan, d-pick onların üstüne açılan seçim.
     Tanım: { head(p), body(p) -> [[anahtar, html, sınıf]], foot(p), on:{ iş(p, düğme) }, change(p, alan), bar(p) 0…1, back(p) }
     p = { name, d taslak, step, ... }. data-f taşıyan girişler doğrudan p.d'ye yazılır. */
  const live = {};
  function show(dlg, id, d = {}, more = {}) {
    live[dlg] = { from: JSON.stringify(d), name: id, d, ...more };
    draw(dlg);
    const el = $(dlg);
    if (!el.open) el.showModal(); else if (dlg === 'd-flow') glide('fwd');
    top(dlg);
    const h = el.querySelector('h2');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  /* Adım değişince içerik gidilen yönden gelir; son sayfada (fin) parçalar sırayla belirir. */
  let settled = 0;
  function glide(way) {
    const b = $('d-flow-body');
    b.classList.remove('fwd', 'bwd', 'fin');
    void b.offsetWidth; // aynı canlandırma baştan başlasın
    b.classList.add(way);
    clearTimeout(settled);
    settled = setTimeout(() => b.classList.remove(way), way === 'fin' ? 2600 : 400); // sonradan yazılan parça yeniden canlanmasın
  }
  const top = (dlg) => { const b = $(dlg).querySelector('.p-body'); if (b) b.scrollTop = 0; };
  function draw(dlg, keep) {
    const p = live[dlg];
    if (!p) return;
    const def = DEF[p.name], el = $(dlg), title = def.head(p);
    if (dlg === 'd-flow') {
      const look = [def.look?.(p), p.step === 'done' && 'bare end'].filter(Boolean).join(' ');
      if (el.className !== look) el.className = look;
      swap(dlg + '-head', `${def.canBack?.(p) ? `<button type="button" class="round" id="p-back" data-do="pback" aria-label="Geri">${A.icon('back')}</button>` : '<span></span>'}${def.bar?.(p) != null ? `<span class="prog" role="progressbar" aria-label="İlerleme" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(def.bar(p) * 100)}"><i style="width:${Math.round(def.bar(p) * 100)}%"></i></span>` : '<span></span>'}<button type="button" class="round" id="p-close" data-do="close" aria-label="Kapat">${A.icon('close')}</button>`);
    } else swap(dlg + '-head', `<h2 id="${dlg}-t">${esc(title)}</h2><button type="button" class="round" data-do="close" id="${dlg}-x" aria-label="Kapat">${A.icon('close')}</button>`);
    blocks($(dlg + '-body'), def.body(p), keep);
    swap(dlg + '-foot', def.foot?.(p) || '');
    kit.touched?.();
  }
  const redraw = () => { for (const dlg of Object.keys(live)) draw(dlg); };
  /* Tam ekran akışta adım değiştirir. İleri giderken gelinen adım hatırlanır; geri düğmesi oraya döner. */
  function go(p, step, back) {
    if (step) { (p.hist ??= []).push(p.step); p.step = step; }
    if (live['d-flow'] !== p) return false;
    draw('d-flow');
    glide(p.step === 'done' ? 'fin' : back ? 'bwd' : 'fwd');
    top('d-flow');
    const h = $('d-flow-body').querySelector('h2');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    return false;
  }
  /* Bir akışın içinden başka bir akış (yeni hesap) açılır, bitince kaldığı yere döner. */
  const push = (id, d, more) => { live['d-flow'] = { from: JSON.stringify(d), name: id, d, up: live['d-flow'], ...more }; return go(live['d-flow']); };
  function pop(result) {
    const p = live['d-flow'], up = p?.up;
    if (!up) return false;
    live['d-flow'] = up;
    if (result !== undefined) DEF[up.name].resume?.(up, result);
    return go(up, null, true);
  }
  /* Bir önceki adıma ya da çağıran akışa döner. */
  const stepBack = (p) => { p.open = false; if (p.hist?.length) { p.step = p.hist.pop(); go(p, null, true); } else if (p.up) pop(); return false; };
  const flowBase = { canBack: (p) => p.step !== 'done' && Boolean(p.hist?.length || p.up), back: stepBack };
  /* İş bitince kapatma. Kapat düğmesi, geri tuşu ve dışına dokunma buradan geçmez; onlarda yazılanlara left() bakar. */
  const shut = (dlg) => { if ($(dlg).open) { if (live[dlg]) live[dlg].ok = true; $(dlg).close(); } };

  /* ---------- sürekli kaydetme ----------
     Kapatılan düzeltme, eksiği yoksa kendiliğinden kaydedilir; yarıda bırakılan yeni kayda "Devam et" önerilir.
     Tanımda draft(p): yazılanın kısa adı, saklamaya değmezse ''. bad(p): kaydı engelleyen eksik. fixes: form her zaman var olan bir şeyi düzeltir. */
  const draftName = (p) => (p.step !== 'done' && JSON.stringify(p.d) !== p.from && DEF[p.name].draft?.(p)) || (p.up ? draftName(p.up) : '');
  function left(dlg, p) {
    if (!draftName(p)) return;
    const def = DEF[p.name], fix = !p.up && (p.id || p.edit || p.rule || def.fixes), why = fix && def.bad?.(p);
    if (fix && !why) { def.on.save(p); return; }
    const { name, d, ...more } = p;
    toast(why ? `Kaydedilmedi. ${why}.` : 'Kaydın yarım kaldı', 'Devam et', () => show(dlg, name, d, more), 'pen');
  }
  for (const dlg of ['d-flow', 'd-sheet', 'd-pick']) {
    $(dlg).addEventListener('close', () => {
      if ($(dlg).open) return; // hemen yeniden açıldı: geç gelen kapanış yeni taslağı silmesin
      const p = live[dlg];
      delete live[dlg];
      if (p) DEF[p.name].closed?.(p);
      if (p && !p.ok) left(dlg, p);
      kit.touched?.();
      for (const part of ['-head', '-foot', '-body']) { const el = $(dlg + part); el.innerHTML = ''; el._html = el._keys = null; } // aynı kimlik iki pencerede birden durmasın
      if (!live['d-flow'] && !live['d-sheet']) flushHeld();
      $('app').classList.remove('tuck'); // iş bitti: alttaki sekmeler geri gelsin
    });
  }
  /* Bir alan değişince taslağa yazılır; içinde yazılan bölüm yeniden çizilmez ki imleç yerinde kalsın. */
  function typed(el) {
    const dlg = el.closest('dialog')?.id, p = live[dlg], f = el.dataset.f;
    if (!p) return;
    p.d[f] = el.type === 'checkbox' ? el.checked : el.value;
    DEF[p.name].change?.(p, f, el);
    if (el.classList.contains('cover')) el.parentElement.querySelector('small').textContent = el.value ? dayHead(el.value) : el.dataset.none || 'Seçilmedi';
    draw(dlg, el.type === 'checkbox' ? undefined : el.closest('[data-b]')?.dataset.b);
  }

  /* ---------- giriş parçaları ---------- */
  const text = (f, label, v, o = {}) => `<label class="field"><span class="label">${esc(label)}</span><input id="f-${f}" data-f="${f}" type="${o.type || 'text'}" value="${esc(v ?? '')}" placeholder="${esc(o.ph || '')}" maxlength="${o.max || 60}" autocomplete="off" ${o.mode ? `inputmode="${o.mode}"` : ''} ${o.attrs || ''}></label>`;
  const date = (f, label, v, o = {}) => `<label class="field"><span class="label">${esc(label)}</span><input id="f-${f}" data-f="${f}" type="date" value="${esc(v ?? '')}" ${o.attrs || ''}></label>`;
  /* Tamamı tarih kutusu olan liste satırı. */
  const dayRow = (f, face, title, v, none = 'Seçilmedi') => `<div class="li">${face}<span class="tx"><b>${esc(title)}</b><small>${v ? dayHead(v) : none}</small></span>${A.icon('next')}<input class="cover" type="date" id="f-${f}" data-f="${f}" data-none="${esc(none)}" value="${esc(v || '')}" aria-label="${esc(title)}"></div>`;
  /* Azalt, değer, artır. */
  const stepper = (act, value, label, down = true, up = true) => `<span class="step" role="group" aria-label="${esc(label)}"><button type="button" id="st-${act}-0" data-act="${act}" data-v="-1" aria-label="Azalt" ${down ? '' : 'disabled'}>${A.icon('minus')}</button><b aria-live="polite">${value}</b><button type="button" id="st-${act}-1" data-act="${act}" data-v="1" aria-label="Artır" ${up ? '' : 'disabled'}>${A.icon('plus')}</button></span>`;
  const cash = (f, label, v, o = {}) => `<label class="field"><span class="label">${esc(label)}</span><span class="money"><input id="f-${f}" data-f="${f}" type="text" inputmode="decimal" value="${esc(v ?? '')}" placeholder="${esc(o.ph || '0')}" maxlength="16" autocomplete="off"><em>${sign()}</em></span></label>`;
  const picks = (act, list, at, cls = '') => `<div class="opts ${cls}" role="group">${list.map(([v, t]) => `<button type="button" id="o-${act}-${esc(v)}" data-act="${act}" data-v="${esc(v)}" ${press(String(v) === String(at))}>${esc(t)}</button>`).join('')}</div>`;
  const cta = (act, label, cls = '', off = false) => `<button type="button" class="cta ${cls}" id="c-${act}" data-act="${act}" ${off ? 'disabled' : ''}>${label}</button>`;
  /* Açık renkli simge kutuları: [gündüz zemini, işareti, gece zemini, işareti] */
  const HUE = { blue: ['#e4ecfb', '#2b57a8', '#24324d', '#a9c4f7'], gold: ['#fae9d8', '#93500f', '#443019', '#f0bd86'], red: ['#fbdfe2', '#a01f30', '#4a2629', '#ffa9a4'], green: ['#def2e4', '#14693a', '#213d2b', '#8cd8a5'], plum: ['#efe5fa', '#6a3fa6', '#392b4d', '#cdb2f2'], grey: ['#ebe5d9', '#5f523c', '#3b3427', '#cbbfa8'] };
  const pic = (icon, hue) => { const [b, f, db, df] = HUE[hue]; return `<span class="ic p" style="--b:${b};--f:${f};--db:${db};--df:${df}" aria-hidden="true">${A.icon(icon)}</span>`; };
  /* Liste satırı: simge kutusu, ad, açıklama, sağda değer ya da anahtar. */
  const item = (act, face, title, sub, right = '', attrs = '') => `<button type="button" class="li" id="i-${act}${attrs.replace(/\W+/g, '')}" data-act="${act}" ${attrs}>${face}<span class="tx"><b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}${A.icon('next')}</button>`;
  const flip = (f, face, title, sub, on) => `<div class="li">${face}<span class="tx"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${toggle(`id="f-${f}" data-f="${f}"`, on, title)}</div>`;

  /* Kaydın nerede durduğu; gönderilmeyi bekleyen kayıt "kaydedildi" diye geçmez. */
  const SAVED = { cloud: ['check', 'Hesabına kaydedildi'], local: ['check', 'Bu cihaza kaydedildi'], device: ['check', 'Bu cihaza kaydedildi'], waiting: ['again', 'Bu cihazda, hesabına gönderiliyor'], late: ['again', 'Bu cihazda, bağlanınca hesabına gönderilecek'], stuck: ['warn', 'Yalnız bu cihaza kaydedilebildi'], volatile: ['warn', 'Bu tarayıcı kayıt tutamıyor'] };
  const savedLine = (cls = '') => { const [i, t] = SAVED[store.status] || ['again', 'Kaydediliyor']; return `<p class="saved ${i} ${cls}" role="status">${A.icon(i)}${t}</p>`; };

  /* ---------- bildirim ve soru ---------- */
  let toastTimer = 0, toastAct = null;
  function toast(msg, label, act, icon = 'undo') {
    $('toast-text').innerHTML = (act && icon === 'undo' ? A.icon('check') : '') + esc(msg);
    toastAct = act || null;
    $('toast-act').innerHTML = act ? A.icon(icon) + esc(label) : '';
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), act ? 7000 : 3500);
  }
  let answer = null;
  function ask(title, body, yes, danger) {
    $('ask-title').textContent = title;
    $('ask-text').textContent = body;
    $('ask-yes').textContent = yes;
    $('ask-yes').className = 'cta' + (danger ? ' red' : '');
    $('d-ask').returnValue = '';
    $('d-ask').showModal();
    $('ask-title').focus({ preventScroll: true });
    return new Promise((r) => { answer = r; });
  }
  $('d-ask').addEventListener('close', () => { answer?.($('d-ask').returnValue === 'yes'); answer = null; });
  /* Kısa seçim listesi: açık pencerenin üstüne gelir. list: [[değer, ad, açıklama, yüz]] */
  DEF.pick = {
    stay: false, head: (p) => p.title,
    body: (p) => [['list', `<div class="list" style="box-shadow:none;background:var(--sunk)">${p.list.map(([v, t, sub, f]) => `<button type="button" class="li" id="k-${esc(v)}" data-act="pick" data-v="${esc(v)}" ${v === p.at ? 'aria-current="true"' : ''}>${f || ''}<span class="tx"><b>${esc(t)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${v === p.at ? `<span style="color:var(--acc-ink)">${A.icon('check')}</span>` : ''}</button>`).join('')}</div>${p.note ? `<p class="note" style="margin:12px 4px 0">${p.note}</p>` : ''}`]],
    on: { pick: (p, b) => { shut('d-pick'); p.done(b.dataset.v); return false; } },
  };
  const pick = (title, list, done, at, note) => show('d-pick', 'pick', {}, { title, list, done, at, note });

  Object.assign(DO, {
    close: (b) => b.closest('dialog').close(),
    pback: () => { const p = live['d-flow']; if (p) DEF[p.name].back(p); },
    yes: () => $('d-ask').close('yes'),
    hush: () => $('toast').classList.remove('on'), // altındaki satıra dokunmak isteyen bekletilmesin
    toast: () => { $('toast').classList.remove('on'); toastAct?.(); },
  });

  /* ---------- grafik üzerinde gezinme ----------
     data-scrub taşıyan kutuda parmağın geldiği yer 0…n-1 arası bir sıraya çevrilir ve SCRUB[ad](sıra) çağrılır. */
  const SCRUB = {};
  function scrubAt(el, x) {
    const r = el.getBoundingClientRect(), n = +el.dataset.n, i = Math.max(0, Math.min(n - 1, el.dataset.fit === 'line' ? Math.round(((x - r.left) / r.width) * (n - 1)) : Math.floor(((x - r.left) / r.width) * n)));
    if (el._at !== i) { el._at = i; SCRUB[el.dataset.scrub]?.(i); }
  }
  document.addEventListener('pointerdown', (ev) => { const el = ev.target.closest?.('[data-scrub]'); if (el) { el._at = null; scrubAt(el, ev.clientX); } });
  document.addEventListener('pointermove', (ev) => { const el = ev.target.closest?.('[data-scrub]'); if (el && (ev.buttons || ev.pointerType === 'mouse')) scrubAt(el, ev.clientX); });
  document.addEventListener('keydown', (ev) => {
    const el = ev.target.closest?.('[data-scrub]'), step = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (!el || !step) return;
    ev.preventDefault();
    el._at = Math.max(0, Math.min(+el.dataset.n - 1, (el._at ?? (step > 0 ? -1 : +el.dataset.n)) + step));
    SCRUB[el.dataset.scrub]?.(el._at);
  });

  Object.assign(kit, {
    $, esc, low, tidy, newId, inClaude, standalone, place, calm, recall, remember, ui, DO, DEF, SCRUB, store, memo, now, once, period, spare, budget, vals, asks, opening, cur, sign, wide,
    m, signed, amt, len, short, dayMonth, yearOf, onDay, sinceDay, ofMonth, fullDay, dayName, dayHead, freqText, name, swap, blocks, press, seg, toggle, meter, round,
    tone, first, badge, markOf, lookOf, catOf, groupOf, ic, face, faceOf, YOF, MOVE_C, GROW_C, accChip, chip, chips, entryRow, soonRow, rows, net, tile, tileBox, addTile, shownAccs,
    commit, over, recordOps, accountOps, ruleOps, dueOps, live, draftName, left, savedLine, show, draw, redraw, go, push, pop, stepBack, flowBase, shut, top, typed, text, date, cash, dayRow, stepper, picks, cta, pic, item, flip, toast, ask, pick,
  });
  window.DK.kit = kit;
})();
