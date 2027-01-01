/* Dört Kese: kayıt katmanı.
   İki yerde çalışır:
     - Claude içinde: kayıtlar hesabın özel bölümünde (data/users/<sen>/) durur, cihazlar arasında eşitlenir.
     - Kendi adresinde: kayıtlar yalnızca o tarayıcının belleğinde durur.
   Her değişiklik önce bu cihaza yazılır, sonra gönderilir. Gönderilemeyen değişiklik kuyrukta (outbox) bekler. */
(function (root) {
  'use strict';

  const PRE = 'dortkese:';
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  /* db.update ile aynı birleştirme: iç içe nesneler birleşir, gerisi olduğu gibi değişir. null silinmiş demektir. */
  function merge(base, change) {
    const out = { ...base };
    for (const [k, v] of Object.entries(change)) out[k] = isObj(v) ? merge(isObj(out[k]) ? out[k] : {}, v) : v;
    return out;
  }
  const clean = (v) => (isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, clean(x)])) : v);

  /* status: opening açılıyor | cloud hesapta | waiting gönderilmeyi bekleyen var | late hesaba henüz ulaşılamadı
             device hesap deposu bu görünümde yok | stuck hesap kaydı kabul etmedi | local kendi adresinde | volatile bellek kapalı */
  function createStore({ claude, storage, onChange = () => {}, openLimit = 8000, retryAfter = [3000, 10000, 30000, 60000] } = {}) {
    let uid = null, docs = {}, outbox = [], col = null, status = 'opening';
    let known = null; // hesapta var olduğu doğrulanmış belge adları; ilk kesin okumaya kadar null
    let flushing = false, timer = null, attempt = 0, at = 0; // at: son kaydın yerine ulaştığı an
    const typed = new Set(); // bu açılışta eklenen kuyruk satırları

    const key = (name) => `${PRE}${uid}:${name}`;
    const load = (k) => { try { return JSON.parse(storage.getItem(k)); } catch { return null; } };
    const save = (k, v) => {
      try {
        if (v === null) storage.removeItem(k); else storage.setItem(k, JSON.stringify(v));
        return true;
      } catch { return false; }
    };
    const saveOutbox = () => save(key('o'), outbox.length ? outbox : null);
    const notify = () => onChange({ docs, status, pending: outbox.length });
    const apply = (map, op) => {
      if (op.del) { const { [op.id]: gone, ...rest } = map; return rest; }
      return { ...map, [op.id]: clean(merge(map[op.id] || {}, op.patch)) };
    };

    function openCache(id) {
      uid = id;
      docs = {};
      outbox = load(key('o')) || [];
      const pre = key('d:');
      try {
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i);
          if (k.startsWith(pre)) { const d = load(k); if (d) docs[k.slice(pre.length)] = d; }
        }
      } catch { /* bellek kapalı: boş defterle başla */ }
    }
    function show(next) {
      for (const id of new Set([...Object.keys(docs), ...Object.keys(next)])) {
        if (!next[id]) save(key('d:' + id), null);
        else if (JSON.stringify(next[id]) !== JSON.stringify(docs[id])) save(key('d:' + id), next[id]);
      }
      docs = next;
    }

    async function start() {
      if (!claude || typeof claude.use !== 'function') {
        openCache('me');
        status = save(PRE + 'try', 1) ? 'local' : 'volatile';
        save(PRE + 'try', null);
        notify();
        return;
      }
      const last = load(PRE + 'last') || 'anon';
      const slow = setTimeout(() => {
        if (known) return;
        if (uid === null) openCache(last);
        status = 'late';
        notify();
      }, openLimit);
      let db = null, id = null;
      try {
        const [d, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        db = d;
        id = user ? await user.id() : null;
      } catch { /* aşağıda 'device' olarak ele alınır */ }
      if (!db || !id) {
        clearTimeout(slow);
        if (uid === null) openCache(last);
        status = 'device';
        notify();
        return;
      }
      if (uid !== id) {
        /* Hesap geç tanındıysa bu açılışta yazılanlar doğru hesaba taşınır; öncekinin bekleyenleri yerinde kalır. */
        const mine = outbox.filter((op) => typed.has(op));
        if (mine.length) { outbox = outbox.filter((op) => !typed.has(op)); saveOutbox(); }
        openCache(id);
        if (mine.length) {
          outbox.push(...mine);
          saveOutbox();
          show(mine.reduce(apply, docs));
        }
      }
      save(PRE + 'last', id);
      if (Object.keys(docs).length) notify(); // cihazdaki kopya hemen görünsün
      col = db.collection('data/users/' + id);
      listen(slow);
    }

    function listen(slow) {
      col.onSnapshot((snap) => {
        const sure = !snap.metadata.fromCache;
        /* Kesin olmayan kopya, ancak gösterecek başka bir şey yokken kullanılır. */
        if (!sure && (known || Object.keys(docs).length)) return;
        const map = {};
        snap.docs.forEach((d) => { map[d.id] = clean(d.data()); });
        if (sure) {
          known = new Set(Object.keys(map));
          clearTimeout(slow);
        }
        show(outbox.reduce(apply, map));
        if (sure && status !== 'stuck') status = outbox.length ? 'waiting' : 'cloud';
        notify();
        flush();
      }, (err) => {
        clearTimeout(slow);
        if (status !== 'stuck') status = 'late';
        notify();
        if (err?.code === 'unavailable' || err?.code === 'resource_exhausted') setTimeout(() => listen(null), 15000);
      });
    }

    /* Belge hesapta var mı? Kesin olmayan "yok" yanıtına güvenilmez, sonra yeniden denenir. */
    async function exists(ref) {
      const now = await ref.get();
      if (!now.exists && now.metadata?.fromCache) throw { code: 'unavailable' };
      return now.exists;
    }

    async function send(id) {
      const batch = outbox.filter((op) => op.id === id && !op.stuck);
      const cut = batch.findLastIndex((op) => op.del);
      const patches = batch.slice(cut + 1);
      const ref = col.doc(id);
      if (cut >= 0) { await ref.delete(); known.delete(id); }
      if (patches.length) {
        const change = patches.reduce((t, op) => merge(t, op.patch), {});
        /* set belgeyi baştan yazar; bu cihaz çevrimdışıyken başka cihaz açmış olabilir, önce sor. */
        if (!known.has(id) && await exists(ref)) known.add(id);
        if (known.has(id)) {
          try { await ref.update(change); } catch (e) {
            if (e?.code !== 'invalid_argument' || await exists(ref)) throw e;
            known.delete(id); // başka cihazda silinmiş: yeniden oluştur
          }
        }
        if (!known.has(id)) { await ref.set(clean(change)); known.add(id); }
      }
      outbox = outbox.filter((op) => !batch.includes(op));
      saveOutbox();
    }

    async function flush() {
      if (flushing || !col || !known) return;
      const next = () => outbox.find((op) => !op.stuck);
      if (!next()) return;
      flushing = true;
      clearTimeout(timer);
      try {
        while (next()) {
          const { id } = next();
          try { await send(id); attempt = 0; } catch (e) {
            if (e?.code !== 'invalid_argument' && e?.code !== 'quota_exceeded') throw e;
            for (const op of outbox) if (op.id === id) op.stuck = true; // yeniden denemek işe yaramaz; cihazda kalsın
          }
        }
        status = outbox.length ? 'stuck' : 'cloud';
        at = Date.now();
      } catch {
        status = 'waiting';
        timer = setTimeout(flush, retryAfter[Math.min(attempt++, retryAfter.length - 1)]);
      }
      flushing = false;
      notify();
    }

    function change(ops) {
      const before = docs;
      const next = ops.reduce(apply, docs);
      show(next);
      if (status === 'local' || status === 'volatile') {
        const kept = ops.every((op) => save(key('d:' + op.id), docs[op.id] || null));
        if (!kept && status === 'local') status = 'volatile';
        at = Date.now();
      } else {
        for (const op of ops) { outbox.push(op); typed.add(op); }
        saveOutbox();
        flush();
      }
      notify();
      return before;
    }

    return {
      start,
      get docs() { return docs; },
      get status() { return status; },
      get pending() { return outbox.length; },
      get at() { return at; },
      /* ops: [belge adı, değişiklik] çiftleri; hepsi tek seferde ekrana ve cihaza yazılır. Değişiklik null ise belge silinir. */
      patch: (...ops) => change(ops.map(([id, p]) => (p === null ? { id, del: true } : { id, patch: p }))),
      wipe: () => {
        outbox = [];
        change(Object.keys(docs).map((id) => ({ id, del: true })));
      },
      retry: () => { clearTimeout(timer); flush(); },
      /* Kendi adresinde açık ikinci sekme yazınca bu sekme de yeniden okur. */
      reload: () => { if (status === 'local') { openCache('me'); notify(); } },
    };
  }

  const api = { createStore, merge, clean, PRE };
  (root.DK ??= {}).store = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
