/* Dört Kese: açılış, adres, çizim döngüsü, dokunuşlar ve günü gelen düzenlilerin kendiliğinden yazılması. */
(() => {
  'use strict';
  const { core: C, art: A, theme, kit } = window.DK;
  const { $, inClaude, recall, remember, ui, DO, DEF, VIEW, store, memo, now, live, commit, dueOps, toast, m } = kit;
  const TABS = ['varliklar', 'hedefler', 'hareketler', 'butce', 'istatistik'], main = $('main'), scroll = $('scroll');
  let ready = false; // önceki taslak okundu, ekran açıldı

  /* ---------- çizim ---------- */
  const LOOK = { istatistik: () => (ui.s.y === 'income' ? 't-in' : 't-out') };
  function render(keep) {
    const tab = ui.tab, look = LOOK[tab]?.() || 't-' + tab, { prefs } = now().data;
    if (main._tab !== tab + (ui.acc || '')) { main._keys = null; main._tab = tab + (ui.acc || ''); }
    if (main._look !== look) { main.classList.remove(main._look); main.classList.add(look); main._look = look; }
    kit.blocks(main, VIEW[tab](), keep || kit.keepPart);
    if (tab === 'hedefler') kit.after?.();
    main.setAttribute('aria-label', { hesap: 'Hesap', varliklar: 'Varlıklar', hedefler: 'Hedefler', hareketler: 'Hareketler', butce: 'Bütçe', istatistik: 'İstatistik' }[tab]);
    for (const t of TABS) if (t === tab || (tab === 'hesap' && t === (ui.from || 'hareketler'))) $('n-' + t).setAttribute('aria-current', 'page'); else $('n-' + t).removeAttribute('aria-current');
    const over = kit.overLimit?.() || 0, wait = kit.asks().length;
    dot('hareketler', wait, 'dot-r', `${wait} kayıt onay bekliyor`);
    dot('butce', over, 'dot-y', `${over} grupta sınır aşıldı`);
    /* Bankalarda ay geçişi ve başlık koyu zemindedir; üstteki düğmeler buna göre renk alır. */
    $('app').classList.toggle('lit', Boolean(main.querySelector('.head')));
    if (!kit.opening()) theme.set(prefs.mode || '', kit.tintOf(prefs));
    kit.swap('me', A.mascot(ui.hide));
    drawSky();
    drawSync();
    paintBar();
    if (!kit.opening()) lift();
  }
  /* Açılış resmi kayıtlar gelince çekilir; gelmeseler de ekranı 1,5 saniyeden uzun kapatmaz. */
  function lift() {
    const el = $('splash');
    if (!el || el.className) return;
    el.className = 'off';
    setTimeout(() => el.remove(), 400);
  }
  setTimeout(lift, 1500);
  /* Sekme ya da bölüm değişince içerik yumuşakça gelir. Süre dolunca kalkar ki sonradan yazılan parçalar oynamasın. */
  let coming = 0;
  kit.come = () => {
    main.classList.remove('come');
    void main.offsetWidth;
    main.classList.add('come');
    clearTimeout(coming);
    coming = setTimeout(() => main.classList.remove('come'), 400);
  };
  function drawSky() {
    kit.swap('sky', A.icon(theme.dark ? 'sun' : 'moon'));
    $('sky').setAttribute('aria-label', theme.dark ? 'Gündüz görünümüne geç' : 'Gece görünümüne geç');
  }
  /* Gündüzden geceye geçerken renkler birden değil, kısa bir geçişle değişir. */
  let shifting = 0;
  theme.onchange = () => {
    if (ready) { document.documentElement.classList.add('shift'); clearTimeout(shifting); shifting = setTimeout(() => document.documentElement.classList.remove('shift'), 450); }
    drawSky(); paintBar(); kit.redraw();
  };
  function dot(tab, n, cls, label) {
    const el = $('n-' + tab), old = el.querySelector('i');
    if (!n) { old?.remove(); el.removeAttribute('aria-label'); return; }
    if (!old) el.insertAdjacentHTML('beforeend', `<i class="${cls}"></i>`);
    el.setAttribute('aria-label', `${el.querySelector('span').textContent}, ${label}`);
  }
  /* Tarayıcının üst çubuğu açık bölümün rengini alır. */
  function paintBar() {
    const el = main.querySelector('.strip, .head'), c = getComputedStyle(el || document.body).getPropertyValue(el ? '--h0' : '--paper').trim(), meta = document.querySelector('meta[name=theme-color]');
    if (c && meta.content !== c) meta.content = c;
  }
  const SYNC = { waiting: 'Kaydın bu cihazda, hesabına gönderiliyor.', late: 'Hesabına ulaşılamadı. Yazdıkların bu cihazda duruyor, bağlanınca gönderilecek.', stuck: 'Hesabın bir kaydı kabul etmedi; bu cihazda duruyor. Ayarlardan yedek al.', device: 'Bu görünümde hesabına kayıt yapılamıyor; yazdıkların yalnızca bu cihazda.', volatile: 'Bu tarayıcı kayıt tutmuyor. Sayfayı kapatınca yazdıkların silinir.' };
  let waitFrom = 0;
  function drawSync() {
    const s = store.status;
    if (s !== 'waiting') waitFrom = 0; else if (!waitFrom) waitFrom = Date.now();
    const text = s === 'waiting' && Date.now() - waitFrom < 4000 ? '' : SYNC[s] || '';
    if ($('sync').textContent !== text) $('sync').textContent = text;
    $('sync').hidden = !text;
  }
  kit.render = render;

  /* ---------- kayıtlar değişince ---------- */
  let settling = false;
  /* Günü gelen "onay istemeden yaz" kayıtları deftere geçer.
     Hesaptaki defter kesin olarak okunmadan yapılmaz: başka cihazda silinen bir kayıt geri gelmesin. */
  function settle() {
    if (settling || store.status === 'opening' || store.status === 'late') return;
    settling = true;
    const { auto } = C.dueNow(now().data, C.today());
    if (auto.length) {
      const ops = dueOps(auto), posts = ops.filter(([id]) => id !== 'rules');
      commit(ops);
      /* Geri alınınca kayıt silinir ama günü işlenmiş kalır; yoksa hemen yeniden yazılırdı. */
      if (posts.length) toast(auto.length === 1 ? `${C.titleOf(now().data, C.RULE_KIND[auto[0].rule.y], auto[0].rule)} yazıldı: ${m(auto[0].amount)}` : `Günü gelen ${auto.length} düzenli kayıt yazıldı`, 'Geri al', () => store.patch(...posts.map(([id, { x }]) => [id, { x: Object.fromEntries(Object.keys(x).map((k) => [k, null])) }])));
    }
    settling = false;
  }
  /* ---------- yarım kalan kayıt ----------
     Açık formda yazılanlar her dokunuştan sonra cihazda saklanır ('taslak'). Uygulama kapanıp yarım saat içinde yeniden açılırsa form kaldığı yerden açılır;
     daha eskisi kenara alınır ('yarim') ve İşlemler'in başında "Devam et" diye durur. */
  let writing = 0;
  const copyOpen = (want) => JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(live).filter(([, p]) => want(p)))));
  function keepDraft() {
    clearTimeout(writing);
    if (!ready) return; // önceki taslak okunmadan üstüne yazılmasın
    const open = copyOpen(kit.draftName), [first] = Object.values(open);
    if (first || recall('taslak')) remember('taslak', first ? { at: Date.now(), what: kit.draftName(first), open } : null);
  }
  kit.touched = () => { clearTimeout(writing); writing = setTimeout(keepDraft, 300); };
  /* Düzeltilen kayıt bu arada silindiyse taslağı da geçersizdir. */
  function alive({ name, id, edit, rule, up }) {
    const { data } = now(), { x: goals = {} } = store.docs.goals || {}, { x: loans = {} } = store.docs.loans || {};
    return (up ? alive(up) : true) && (edit ? data[edit.y].some((e) => e.id === edit.id) : rule ? Boolean(data.rule[rule.id]) : !id || Boolean({ account: data.accounts, trip: data.trip, goal: goals, loan: loans }[name]?.[id] ?? !['account', 'trip', 'goal', 'loan'].includes(name)));
  }
  function reopen(open) {
    for (const [dlg, { name, d, ...more }] of Object.entries(open || {})) if (DEF[name] && alive({ name, ...more })) try { kit.show(dlg, name, d, more); } catch { delete live[dlg]; if ($(dlg).open) $(dlg).close(); } // önceki sürümden kalmış, bu sürümün tanımadığı taslak
  }
  function revive() {
    if (ready || kit.opening()) return;
    ready = true;
    const t = recall('taslak');
    if (t?.open && !Object.keys(live).length) if (Date.now() - t.at < 30 * 60000) reopen(t.open); else { remember('yarim', t); remember('taslak', null); render(); }
    kit.arrive();
  }
  kit.leftover = () => recall('yarim');
  for (const [name, when] of [['pagehide', () => true], ['visibilitychange', () => document.visibilityState === 'hidden']]) (name === 'pagehide' ? window : document).addEventListener(name, () => { if (when()) keepDraft(); });

  let drawing = false;
  kit.refresh = () => {
    if (drawing) return;
    drawing = true;
    settle();
    drawing = false;
    render();
    kit.redraw();
    revive();
    if (store.status === 'waiting') setTimeout(drawSync, 4200);
  };

  /* ---------- dokunuşlar ---------- */
  Object.assign(DO, {
    hide: () => { ui.hide = !ui.hide; remember('gizle', ui.hide); render(); kit.redraw(); },
    sky: () => store.patch(['prefs', { mode: theme.dark ? 'light' : 'dark' }]),
    resume: () => { const t = recall('yarim'); remember('yarim', null); reopen(t?.open); render(); },
    forget: () => { const t = recall('yarim'); remember('yarim', null); render(); toast('Yarım kalan kayıt silindi', 'Geri al', () => { remember('yarim', t); render(); }); },
    back: () => { if (ui.came) history.back(); else location.hash = '#' + (ui.from || 'hareketler'); },
    open: (b) => { location.hash = '#hesap-' + b.dataset.v; },
  });
  document.addEventListener('click', (ev) => {
    const el = ev.target, act = el.closest('[data-act]');
    if (act && !act.disabled) {
      const dlg = act.closest('dialog')?.id, p = live[dlg], f = p && DEF[p.name].on?.[act.dataset.act];
      if (f) { const quiet = f(p, act); if (live[dlg] === p && quiet !== false) kit.draw(dlg); }
      return;
    }
    const b = el.closest('[data-do]');
    if (el.closest('#nav a[aria-current]')) scroll.scrollTo({ top: 0, behavior: 'smooth' }); // açık sekmeye yeniden dokunmak başa döndürür
    if (b) { if (!b.disabled) DO[b.dataset.do]?.(b); } else if (el.tagName === 'DIALOG' && el.id !== 'd-flow') el.close(); // pencerenin dışına dokunuldu
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.id === 'q') { ui.q = el.value; ui.shown = 60; render('find'); } else if (el.dataset?.f && el.type !== 'date' && el.type !== 'checkbox') kit.typed(el);
    else if (el.dataset?.v2) kit.pageInput?.(el);
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.dataset?.f && (el.type === 'date' || el.type === 'checkbox')) kit.typed(el);
    else if (el.dataset?.set === 'reg') { ui.b.reg = el.checked; render(); }
    else if (el.dataset?.set) kit.pageSet?.(el);
  });
  /* Pencerelerdeki alanlara girilip çıkıldığını tanım da bilsin (öneri listesi açılıp kapansın). */
  for (const kind of ['focusin', 'focusout']) document.addEventListener(kind, (ev) => {
    const el = ev.target, dlg = el.dataset?.f && el.closest('dialog')?.id, p = live[dlg];
    if (p) DEF[p.name][kind]?.(p, el.dataset.f, el);
  });
  /* Satırın tamamı tarih kutusu olduğunda masaüstünde de takvim açılsın. */
  document.addEventListener('click', (ev) => { if (ev.target.matches?.('.cover')) try { ev.target.showPicker?.(); } catch { /* tarayıcı izin vermedi: kutu yine yazılabilir */ } });
  /* Para kutusundan çıkınca binlikler ayrılır. */
  document.addEventListener('focusout', (ev) => {
    const el = ev.target;
    if (el.inputMode !== 'decimal' || el.dataset.raw != null) return;
    const k = C.parseAmount(el.value), v = k === null ? '' : C.plain(k);
    if (v !== el.value) { el.value = v; if (el.dataset.f) kit.typed(el); }
  });
  document.addEventListener('keydown', (ev) => {
    const dlg = ['d-ask', 'd-pick', 'd-sheet', 'd-flow'].find((id) => $(id).open), p = live[dlg];
    if (p) DEF[p.name].key?.(p, ev);
    if (p && ev.key === 'Enter' && ev.target.tagName === 'INPUT' && ev.target.type !== 'checkbox') { ev.preventDefault(); $(dlg).querySelector('.p-foot .cta:not(:disabled):not(.line):not(.text)')?.click(); }
    if (!dlg && ev.key === 'Enter' && ev.target.id === 'q') ev.target.blur();
  });

  /* ---------- kaydırma: aşağı inerken alt çubuk çekilir, arama satırı üste yapışır ---------- */
  let last = 0;
  function onScroll() {
    const max = scroll.scrollHeight - scroll.clientHeight, y = Math.max(0, Math.min(max, scroll.scrollTop)), app = $('app'), stick = main.querySelector('.stick');
    app.classList.toggle('deep', y > 40);
    app.classList.toggle('stuck', Boolean(stick) && y > 20 && stick.getBoundingClientRect().top <= scroll.getBoundingClientRect().top + 1);
    if (y < 60 || y < last - 8 || y >= max - 2) app.classList.remove('tuck'); else if (y > last + 8) app.classList.add('tuck');
    if (Math.abs(y - last) > 8 || y < 60) last = y;
  }
  scroll.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- parmakla ---------- */
  /* Bu dinleyici olmadan iPhone, dokunulan düğmenin basılı görünümünü (:active) göstermez. */
  document.addEventListener('touchstart', () => {}, { passive: true });
  /* Ay şeridi, renkli başlık ve takvim yana kaydırılınca önceki ya da sonraki aya geçilir. Ekranın kenarından başlayan hareket telefonun kendi geri hareketidir. */
  let from = null;
  main.addEventListener('touchstart', (ev) => {
    const t = ev.touches[0], on = ev.touches.length === 1 && ev.target.closest('.strip, .head, .week, .month') && !ev.target.closest('[data-scrub]');
    from = on && t.clientX > 24 && t.clientX < window.innerWidth - 24 ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  main.addEventListener('touchend', (ev) => {
    if (!from) return;
    const t = ev.changedTouches[0], x = t.clientX - from.x, y = t.clientY - from.y;
    from = null;
    if (Math.abs(x) > 50 && Math.abs(x) > 1.8 * Math.abs(y)) { const b = main.querySelector(`.strip button:${x > 0 ? 'first' : 'last'}-child`); if (b) { if (ev.cancelable) ev.preventDefault(); b.click(); } }
  });
  main.addEventListener('touchcancel', () => { from = null; }, { passive: true });
  /* iPhone'da klavye sayfayı daraltmaz, altını örter. Tam ekran formun örtülen yüksekliği --kb'ye yazılır. */
  const view = window.visualViewport, flow = $('d-flow');
  function keyboard() {
    const el = document.activeElement, on = flow.open && flow.contains(el) && /^(?:INPUT|TEXTAREA)$/.test(el.tagName) && !/^(?:checkbox|date)$/.test(el.type) && view.scale < 1.05;
    const h = on ? Math.round(flow.offsetHeight - view.offsetTop - view.height) : 0, kb = h > 60 ? h : 0;
    if (kb === +(flow.dataset.kb || 0)) return;
    if (kb) flow.dataset.kb = kb; else delete flow.dataset.kb;
    flow.style.setProperty('--kb', kb + 'px');
    const body = $('d-flow-body'), low = kb ? el.getBoundingClientRect().bottom + 12 - body.getBoundingClientRect().bottom : 0;
    if (low > 0) body.scrollTop += low; // yazılan kutu düğmenin altında kalmasın
  }
  if (view) { for (const k of ['resize', 'scroll']) view.addEventListener(k, keyboard); for (const k of ['focusin', 'focusout']) document.addEventListener(k, () => setTimeout(keyboard)); }
  $('nav').addEventListener('focusin', () => $('app').classList.remove('tuck'));
  let width = window.innerWidth;
  addEventListener('resize', () => { if (window.innerWidth !== width) { width = window.innerWidth; render(); kit.redraw(); } onScroll(); });

  /* ---------- adres, zaman, bağlantı ---------- */
  const OLD = { ozet: 'hareketler', hareket: 'hareketler', cuzdan: 'varliklar', duzenli: 'butce', harcama: 'hareketler', aylar: 'istatistik', yatirim: 'varliklar' }; // önceki sürümlerin adresleri
  const START = { yeni: 'spend', gelir: 'income', kur: 'home' };
  const plain = (s) => { try { return decodeURIComponent(s); } catch { return ''; } }; // bozuk bir adres açılışı durdurmasın
  function route() {
    const h = plain(location.hash.slice(1));
    if (START[h]) { location.replace('#hareketler'); DO[START[h]]({ dataset: {} }); return; } // ana ekrandaki kısayol, kurulum bağlantısı
    const [, acc] = h.match(/^(?:hesap|kart)-(.+)$/) || [], tab = acc ? 'hesap' : TABS.includes(h) ? h : OLD[h] || 'hareketler';
    if (acc && ui.tab !== 'hesap') ui.from = ui.tab;
    if (!acc) ui.from = null;
    const moved = tab !== ui.tab || (acc || null) !== ui.acc;
    Object.assign(ui, { acc: acc || null, tab });
    if (moved) { ui.shown = 60; ui.at = null; }
    render();
    if (moved) { scroll.scrollTop = 0; last = 0; $('app').classList.remove('tuck', 'stuck', 'deep'); if (ready) kit.come(); }
  }
  addEventListener('hashchange', () => { ui.came = true; route(); }); // uygulama içinden gelindi: geri düğmesi oraya döner
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { kit.refresh(); store.retry(); } });
  addEventListener('online', () => store.retry());
  addEventListener('storage', () => store.reload());
  setInterval(() => { if (C.today() !== memo.day) kit.refresh(); }, 60000);
  for (const [t, icon] of [['varliklar', 'purse'], ['hedefler', 'target'], ['hareketler', 'moves'], ['butce', 'cal'], ['istatistik', 'bars']]) $('n-' + t).insertAdjacentHTML('afterbegin', A.icon(icon));

  /* Yeni sürüm arkada iner (sw.js). Ekrana daha dokunulmadıysa hemen, yoksa uygulamaya dönüldüğünde açılır; açık pencere varken beklenir. */
  function keepFresh(sw) {
    let had = Boolean(sw.controller), next = false, used = false, asked = Date.now();
    const swap = () => { if (next && !document.querySelector('dialog[open]') && Date.now() - (recall('tazelendi') || 0) > 6e4) { remember('tazelendi', Date.now()); location.reload(); } };
    addEventListener('pointerdown', () => { used = true; }, { capture: true, once: true });
    sw.addEventListener('controllerchange', () => { next = had; had = true; if (!used) swap(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      swap();
      if (Date.now() - asked > 36e5) { asked = Date.now(); sw.ready.then((r) => r.update()).catch(() => {}); }
    });
    sw.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
  kit.version = 9;
  /* Kendi adresinde: ana ekrana kurulabilir ve bağlantısız açılır. */
  if (!inClaude && /^https?:$/.test(location.protocol)) {
    if (!kit.place.ios) document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest">'); // iPhone'da simge sayfanın o anki adresiyle açılsın (home.js)
    if ('serviceWorker' in navigator) keepFresh(navigator.serviceWorker);
    addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); kit.install = ev; kit.redraw(); });
  }

  /* Yeni sürüm sayfayı yenilediğinde kalınan yer ve yarım kalan kayıt geri gelsin. */
  const hot = window.claude?.hot;
  function boot(saved) {
    const back = saved?.v === 3 ? saved : {};
    if (back.view) Object.assign(ui, back.view);
    store.start();
    route();
    reopen(back.open);
    revive();
  }
  hot?.snapshot?.(() => { const { q, keep, b, s, v, h } = ui; return { v: 3, view: JSON.parse(JSON.stringify({ q, keep, b, s, v, h })), open: copyOpen((p) => DEF[p.name].stay !== false) }; });
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
})();
