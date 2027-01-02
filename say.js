/* Dört Kese: cümleden kayıt. "Dün Migros 450 lira Ziraat kartıyla" gibi yazılan ya da klavyenin mikrofonuyla söylenen sözleri kayda çevirir.
   Saf fonksiyonlar: ekrana, ağa, saate dokunmaz. Anlaşılmayan söz atılmaz, adın içinde kalır. Eksik olan `ask` ile sorulur; söylenmeyip
   seçilenler `said` ile belli olur ki ekran bunu kullanıcıya açıkça yazabilsin.
   Dönen her kayıt: { y out/in/mv, a kuruş, n ad, ct kategori, s hesap, h hedef hesap, d gün, i taksit, f sıklık ya da '', late sonra ödenecek, said:{ s, h, d, a } (s: 'prev' ise önceki kayıttan), ask, g yatırım türü, no kişinin hesapları arasında olmayan banka } */
(function (root) {
  'use strict';
  const K = root.DK?.cats || require('./cats.js'), C = root.DK?.core || require('./core.js');
  const { fold } = K, low = (s) => s.toLocaleLowerCase('tr'), any = (list) => new RegExp(`^(?:${list.split(' ').join('|')})$`);

  /* ---------- cümleyi sözlere ayırma ----------
     w yazıldığı gibi, k sadeleşmiş, x kesme işaretinden sonraki ek, num rakamla yazılmış sayı (kuruş), cut önünde virgül ya da satır sonu var,
     as sözün ne olduğu (boşsa adın parçası) */
  const SIGNS = { '₺': 'TL', $: 'dolar', '€': 'euro', '£': 'sterlin' };
  function tokens(text) {
    const out = [];
    let cut = false;
    const clean = String(text ?? '').normalize('NFC').replace(/[₺$€£]/g, (c) => ` ${SIGNS[c]} `).replace(/(\d)(tl|lira|bin|milyon|dolar|euro|taksit)(?!\p{L})/giu, '$1 $2').replace(/[\n;]|,(?!\d)/g, ' ; ');
    for (const part of clean.split(/\s+/)) {
      if (part === ';') { cut = true; continue; }
      const raw = part.replace(/^[("'“”‘’«[]+|[)"“”»\]!?:….'’]+$/gu, ''), dot = /\.$/.test(part);
      if (!raw) continue;
      const [, base, tail] = raw.match(/^(.+)['’‘`´](\p{L}{1,7})$/u) || [], own = tail && fold(tail) !== 's'; // Domino's bir addır
      const w = own ? base : raw, day = /^\d{1,2}([./-]\d{1,2}[./-]\d{4}|\/\d{1,2})$/.test(w);
      out.push({ raw, w, k: fold(w), x: own ? fold(tail) : '', num: !day && /^\d[\d.,]*$/.test(w) ? C.parseAmount(w) : null, cut: cut && out.length > 0, dot, as: '' });
      cut = dot;
    }
    return out;
  }
  const mark = (T, from, to, as) => { for (let i = from; i < to; i += 1) T[i].as = as; };

  /* ---------- sayılar: 450 · 1.250,50 · 12 bin · bin beş yüz · iki buçuk milyon ---------- */
  const NUM = { sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90, yuz: 100, bin: 1000, milyon: 1e6, bucuk: 0.5 };
  const LIST = Object.keys(NUM).sort((a, b) => b.length - a.length).join('|'), GLUED = new RegExp(`^(?:${LIST})+$`), EACH = new RegExp(LIST, 'g');
  function numberWords(k) {
    const m = GLUED.test(k) ? [k, k] : k.match(/^(.*(?:bin|yuz|milyon|yirmi|otuz|elli|altmis|yetmis|seksen|doksan))(?:y?[aeiu]|l[iu]k|[dt][ae]n)$/); // 'on bine aldım'
    return m && GLUED.test(m[1]) ? m[1].match(EACH).map((w) => NUM[w]) : null;
  }
  function numberAt(T, i) {
    let st = { sum: 0, cur: null, cap: Infinity, lit: false, rough: false }, to = i;
    while (to < T.length && !T[to].as && !(to > i && (T[to].cut || T[to - 1].x))) {
      const list = T[to].num != null ? [T[to].num / 100] : numberWords(T[to].k), s = { ...st };
      if (!list || !list.every((v) => put(s, v, T[to].num != null))) break;
      st = s;
      to += 1;
    }
    return to > i ? { from: i, to, lit: st.lit, v: Math.min(C.MAX, Math.round((st.sum + (st.cur ?? 0)) * 100)) } : null;
  }
  /* Sayıya bir parça ekler; dil bilgisine uymuyorsa (450 50) yeni bir sayı başlar. rough: şimdiki parça rakamla yazıldı. */
  function put(s, v, digits) {
    const c = s.cur, none = c === null;
    if (digits ? !none || v >= s.cap : v === 0.5 ? none && !s.sum : v === 100 ? !none && !(c >= 1 && c < 10) : v >= 1000 ? v >= s.cap : !none && (s.rough || (v < 10 ? c < 10 || c % 10 : c < 100 || c % 100))) return false;
    if (digits) Object.assign(s, { cur: v, lit: true, rough: true });
    else if (v === 0.5) { if (none) s.sum += s.cap / 2; else s.cur += 0.5; } // 'üç buçuk bin', 'üç bin buçuk'
    else if (v === 100) Object.assign(s, { cur: (c ?? 1) * 100, rough: false });
    else if (v >= 1000) Object.assign(s, { sum: s.sum + (c ?? 1) * v, cur: null, cap: v, rough: false });
    else s.cur = (c ?? 0) + v;
    return true;
  }

  /* ---------- gün ---------- */
  const MONTH = C.MONTHS.map(fold), WEEK = C.WEEKDAYS.map(fold), CASE = '(?:[dt][ae]n?|y?[aeiu]|[iu]n|n[iu]n)?';
  const isMonth = (t) => (t ? MONTH.findIndex((m) => new RegExp(`^${m}${CASE}$`).test(t.k)) : -1);
  const isWeek = (t) => (t ? WEEK.findIndex((d) => new RegExp(`^${d}${CASE}$`).test(t.k)) : -1);
  const TIME = any('sabah sabahi sabahleyin ogle ogleyin oglen ogleni aksam aksami aksamustu gece gecesi gun gunu'), PAST = any('gecen gectigimiz onceki evvelki'), COMING = any('gelecek onumuzdeki haftaya');
  /* 1…31 arası gün sayısı; 'on beşinde' gibi ekli de olabilir. Dönen: [sayı, kaç söz] */
  function dayNumber(T, i) {
    for (const n of [2, 1]) {
      const list = T.slice(i, i + n);
      if (list.length < n || list.some((t) => t.as)) continue;
      if (n === 1 && list[0].num != null) { const v = list[0].num / 100; if (Number.isInteger(v) && v >= 1 && v <= 31) return [v, 1]; continue; }
      const k = list.map((t) => t.k).join(''), m = [k, k.replace(/s[iu](?:nd[ae]|n[ae]|n[iu]n)?$/, ''), k.replace(/[iu](?:nd[ae]|n[ae]|n[iu]n)?$/, '')].find((x) => GLUED.test(x));
      const v = m && list.every((t) => t.num == null) ? m.match(EACH).reduce((t, w) => t + NUM[w], 0) : 0;
      if (v >= 1 && v <= 31 && !/yuz|bin|milyon|bucuk/.test(m)) return [v, n];
    }
    return null;
  }
  const nearest = (day, dm) => [-1, 0, 1].map((n) => `${+day.slice(0, 4) + n}-${dm}`).filter(C.isDay).sort((a, b) => Math.abs(C.daysBetween(day, a)) - Math.abs(C.daysBetween(day, b)))[0];
  const two = (n) => String(n).padStart(2, '0');
  /* Bulunan her gün için { i, d }. ahead: cümle ileriden söz ediyor ('ödenecek'); o zaman 'ayın 5'i' gelecek olan 5'tir. */
  function days(T, day, ahead) {
    const out = [], put1 = (from, to, d, more) => { if (!C.isDay(d)) return; mark(T, from, to, 'day'); out.push({ i: from, d, ...more }); };
    const dom = (n, prev) => (prev ? C.domIn(C.shiftKey(day.slice(0, 7), -1), n) : ahead ? C.nextOn(n, day) : C.lastOn(n, day));
    const tail = (j) => (T[j] && !T[j].as && TIME.test(T[j].k) && !food(T[j + 1]) ? j + 1 : j);
    for (let i = 0; i < T.length; i += 1) {
      const t = T[i], b = T[i + 1], k = t.k;
      if (t.as) continue;
      const full = t.w.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/), half = t.w.match(/^(\d{1,2})\/(\d{1,2})$/), told = k !== 'saat' && T[i - 1]?.k === 'saat' && !T[i - 1].as;
      if (/^(?:\d|1\d|2[0-4])(?:[.:]\d\d)?$/.test(t.w) && (/^[dt][ae]$/.test(t.x) || (told && !money(b))) || (told && /^(?:bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)(?:bir|iki)?(?:[dt][ae])?$/.test(k) && !money(b))) { mark(T, told ? i - 1 : i, i + (/^bucuk/.test(b?.k || '') ? 2 : 1), 'skip'); continue; } // 2'de, saat 14.30'da
      if (full) { put1(i, i + 1, `${full[3]}-${two(full[2])}-${two(full[1])}`); continue; }
      if (half) { put1(i, i + 1, nearest(day, `${two(half[2])}-${two(half[1])}`)); continue; }
      if (/^bugun(?:ku|un)?$/.test(k)) { put1(i, tail(i + 1), day); continue; }
      if (k === 'bu' && b && TIME.test(b.k) && !food(T[i + 2])) { put1(i, i + 2, day); continue; }
      if (/^dun(?:ku)?$/.test(k)) { put1(i, tail(i + 1), C.addDays(day, -1)); continue; }
      if (/^yarin(?:ki)?$/.test(k)) { put1(i, tail(i + 1), C.addDays(day, 1)); continue; }
      if (/^(?:evvelsi|evvelki|onceki)$/.test(k) && b?.k === 'gun') { put1(i, i + 2, C.addDays(day, -2)); continue; }
      if (k === 'obur' && b?.k === 'gun') { put1(i, i + 2, C.addDays(day, 2)); continue; }
      /* her ay, her ayın 5'i, her cuma, 3 ayda bir */
      if (k === 'her' && b) {
        const w = isWeek(b), n = b.k === 'ayin' ? (T[i + 2]?.k === 'son' && /^gun/.test(T[i + 3]?.k || '') ? [31, 2] : dayNumber(T, i + 2)) : b.k === 'ay' && /^s?[iu]nd[ae]$/.test(T[i + 2]?.x || '') && dayNumber(T, i + 2);
        if (n) { put1(i, i + 2 + n[1], C.nextOn(n[0], day), { f: 'm' }); continue; }
        if (w >= 0) { put1(i, tail(i + 2), C.addDays(day, (w - C.weekday(day) + 7) % 7), { f: 'w' }); continue; }
        const f = { ay: 'm', hafta: 'w', yil: 'y', sene: 'y' }[b.k];
        if (f) { mark(T, i, i + 2, 'day'); out.push({ i, f }); continue; }
      }
      if (/^(?:aylik|yillik|senelik|haftalik|duzenli)$/.test(k) && !numberWords(T[i - 1]?.k || '') && T[i - 1]?.num == null) { const to = b?.k === 'olarak' ? i + 2 : i + 1; mark(T, i, to, 'day'); out.push({ i, f: { a: 'm', y: 'y', s: 'y', h: 'w', d: 'm' }[k[0]], word: t }); continue; }
      if (k === 'ayin' || ((PAST.test(k) || k === 'bu') && b?.k === 'ayin')) {
        const at = k === 'ayin' ? i + 1 : i + 2, n = dayNumber(T, at);
        if (n) { put1(i, at + n[1], dom(n[0], PAST.test(k))); continue; }
      }
      const w = isWeek(t), led = PAST.test(T[i - 1]?.k) || COMING.test(T[i - 1]?.k) || T[i - 1]?.k === 'bu';
      if (w >= 0 && !/^pazar/.test(b?.k || '') && (w !== 6 || led || TIME.test(b?.k || ''))) { // 'salı pazarı' ve 'pazardan' gün değildir
        const gap = (C.weekday(day) - w + 7) % 7, lead = T[i - 1]?.k || '', from = led && !T[i - 1].as ? i - 1 : i;
        const d = lead === 'haftaya' ? C.addDays(day, 7 - C.weekday(day) + w) : COMING.test(lead) || (ahead && !PAST.test(lead)) ? C.addDays(day, 7 - gap || 7) : C.addDays(day, -(gap || (PAST.test(lead) ? 7 : 0)));
        put1(from, tail(i + 1), d);
        continue;
      }
      const lead = PAST.test(k) || COMING.test(k) || k === 'bu', s = PAST.test(k) ? -1 : k === 'bu' ? 0 : 1, c = T[lead ? i + 2 : i + 1];
      if ((lead ? b?.k : k) === 'hafta' && /^sonu(?:nda|nu)?$/.test(c?.k || '')) { const wd = C.weekday(day), to = lead && s === 0 ? 5 - wd : lead && s > 0 ? 12 - wd : -((wd + 2) % 7) - (s < 0 && lead && wd > 4 ? 7 : 0); put1(i, lead ? i + 3 : i + 2, C.addDays(day, to)); continue; } // hafta sonu: cumartesi
      if (lead && b?.k === 'hafta' && isWeek(c) >= 0) { put1(i, tail(i + 3), C.addDays(day, 7 * s - C.weekday(day) + isWeek(c))); continue; } // geçen hafta pazartesi
      if (k === 'bu' && /^(?:hafta|ay|yil|sene)$/.test(b?.k || '')) { mark(T, i, i + 2, 'skip'); continue; }
      if (lead && s && /^(?:hafta|ay)$/.test(b?.k || '')) {
        const n = b.k === 'ay' && dayNumber(T, i + 2);
        if (n && /^s?[iu]nd[ae]$/.test(T[i + 1 + n[1]].x)) put1(i, i + 2 + n[1], C.domIn(C.shiftKey(day.slice(0, 7), s), n[0])); else put1(i, i + 2, b.k === 'ay' ? C.addMonths(day, s) : C.addDays(day, 7 * s));
        continue;
      }
      const n = dayNumber(T, i);
      if (!n) continue;
      const at = i + n[1], next = T[at], m = isMonth(next), v = n[0];
      if (m >= 0 && !next.as) {
        const y = T[at + 1], year = y?.num >= 200000 && y.num < 210000 && !money(T[at + 2]) ? y.num / 100 : 0;
        put1(i, at + (year ? 2 : 1), year ? `${year}-${two(m + 1)}-${two(v)}` : nearest(day, `${two(m + 1)}-${two(v)}`));
        continue;
      }
      if (/^(?:gun|hafta|ay)$/.test(next?.k || '') && /^(?:once|sonra)$/.test(T[at + 1]?.k || '')) { const s = T[at + 1].k === 'once' ? -v : v; put1(i, at + 2, next.k === 'ay' ? C.addMonths(day, s) : C.addDays(day, next.k === 'gun' ? s : 7 * s)); continue; }
      if ((v === 3 || v === 6) && next?.k === 'ayda' && T[at + 1]?.k === 'bir') { mark(T, i, at + 2, 'day'); out.push({ i, f: v === 3 ? 'q' : 'h' }); continue; }
      if (/^s?[iu]nd[ae]$/.test(T[at - 1].x)) { put1(i, at, dom(v)); continue; }
    }
    return out;
  }
  const food = (t) => /^(?:yemeg|kahvaltis|kahves|cayi)/.test(t?.k || ''); // 'akşam yemeği' bir addır, 'akşam Migros' değil

  /* ---------- hesaplar ---------- */
  /* Bankaların ve kartların konuşurken söylenen ya da mikrofonun yanlış duyduğu adları. */
  const SPOKEN = ['ziraat bankasi,ziraat,tc ziraat bankasi', 'is bankasi,isbank,is bank,isbankasi,turkiye is bankasi', 'garanti bbva,garanti,garanti bankasi,bbva', 'yapi kredi,yapikredi,yapi kredi bankasi,ykb', 'vakifbank,vakif bank,vakif,vakiflar,vakiflar bankasi', 'qnb,qnb finansbank,finansbank', 'denizbank,deniz bank,deniz bankasi', 'halkbank,halk bank,halk bankasi', 'akbank,ak bank', 'kuveyt turk,kuveyt', 'sekerbank,seker bank', 'fibabanka,fiba', 'odeabank,odea', 'getirfinans,getir finans', 'enpara,en para', 'papara,papara kart', 'multinet,multi net,multimet,maltinet,multinet kart', 'pluxee,sodexo,pluksi', 'edenred,ticket,ticket restaurant', 'setcard,set card,setkart,set kart', 'tokenflex,token flex,token', 'metropol,metropol kart'].map((l) => l.split(','));
  const WEAK = any('is ak halk deniz yapi vakif param file mavi token ticket'), PLAIN = any('banka bankasi bank kredi kart karti kartim hesap hesabi hesabim vadesiz');
  /* Bilinen bankalardan, kendi başına söylenince banka sayılabilecek olanlar. 'garanti' ya da 'param' tek başına yetmez. */
  const BANKS = [...SPOKEN, ...[...K.BANKS, ...K.MEALS].map(([n]) => [fold(n)]).filter(([n]) => !SPOKEN.some((g) => g.includes(n)))], LOOSE = any('garanti metropol kuveyt fiba odea sodexo');
  const ENDING = /^(?:[iu]m)?(?:s?[iu])?[ny]?(?:[dt][ae]n?|l[ae]|[aeiu]|[iu]n)?$/;
  const way = (s, named) => (/[dt][ae]n$/.test(s) ? 'from' : /l[ae]$/.test(s) ? 'with' : /[dt][ae]$/.test(s) ? 'at' : /[ae]$/.test(s) ? 'to' : /[iu]n$/.test(s) ? 'of' : (named ? /[iu]$/ : /[nm][iu]$/).test(s) ? 'obj' : '');
  /* Hesabın hangi sözlerle anılabileceği. sure değilse yanında "kartı", "hesabı" ya da kesme işaretli ek aranır: 'İş'ten', 'mavi kartla'. */
  function callsOf(a) {
    const n = fold(a.n);
    if (!n || a.k === 'cash') return [];
    const bank = SPOKEN.find((g) => g.some((x) => n === x || n.startsWith(x + ' '))), bare = n.split(' ').filter((w) => !PLAIN.test(w)).join(' ');
    const list = new Map([[n, true], ...(bank || []).map((x) => [x, true])]);
    if (bare && !list.has(bare)) list.set(bare, false);
    return [...list].map(([x, sure]) => ({ id: a.id, w: x.split(' '), sure: sure && !WEAK.test(x) && !(x.length < 3) }));
  }
  const fee = (t) => /^(?:aidat|ucret|yenile)/.test(t?.k || ''); // 'kart aidatı' hesap değil, harcamanın adıdır
  const DEBT = /^(?:borc|ekstre|asgari)/, debtWord = (t) => t.some((x) => DEBT.test(x.k));
  function accounts(T, data) {
    const mine = data.wallet.flatMap(callsOf), own = new Set(mine.map((c) => c.w.join(' '))), refs = [],
      calls = [...mine, ...BANKS.filter((g) => !g.some((x) => own.has(x))).flatMap((g) => g.map((x) => ({ id: '', w: x.split(' '), sure: !WEAK.test(x) && !LOOSE.test(x) })))], of = (kind) => data.wallet.filter((a) => a.k === kind).map((a) => a.id);
    /* Hesabın adından sonra gelen "bankası kredi kartıyla" gibi sözler türünü ve yönünü söyler. */
    const rest = (ref, j) => {
      const eat = (n, want, stem) => { mark(T, j, j + n, 'acc'); j += n; if (want) ref.want = want; const t = T[j - 1]; ref.dir = way(t.k.slice(stem) + t.x) || (t.x ? '' : ref.dir === 'with' || ref.dir === 'from' ? ref.dir : ''); ref.more = true; };
      for (; j < T.length && !T[j].as && !T[j].cut;) {
        const k = T[j].k, card = /^kart/.test(T[j + 1]?.k || '') && !fee(T[j + 2]);
        if (/^bankasi/.test(k)) eat(1, '', 7); else if (k === 'kredi' && card) eat(2, 'credit', 4); else if (k === 'banka' && card) eat(2, 'bank', 4); else if (k === 'yemek' && card) eat(2, 'meal', 4); else if (/^kart/.test(k) && !fee(T[j + 1])) eat(1, ref.want || 'card', 4); else if (k === 'vadesiz') eat(1, 'bank', 8); else if (/^hesa[pb]/.test(k)) eat(1, 'bank', 5); else break;
      }
      refs.push({ ...ref, to: j });
      return j;
    };
    for (let i = 0; i < T.length; i += 1) {
      if (T[i].as) continue;
      let best = null;
      for (const c of calls) {
        const n = c.w.length, last = T[i + n - 1], w = c.w[n - 1];
        if (!last || T.slice(i, i + n).some((t, j) => t.as || (j && t.cut) || (j < n - 1 && (t.k !== c.w[j] || t.x))) || !(last.k === w || (w.length > 3 && last.k.startsWith(w) && ENDING.test(last.k.slice(w.length))))) continue;
        if (!best || n > best.n) best = { n, ids: c.id ? [c.id] : [], sure: c.sure, stem: w.length }; else if (c.id && n === best.n) { if (!best.ids.includes(c.id)) best.ids.push(c.id); best.sure ||= c.sure; }
      }
      if (!best) continue;
      const end = T[i + best.n - 1], tail = end.k.slice(best.stem) + end.x, next = T[i + best.n], called = next && !next.as && !next.cut && (/^(?:bankasi|kart|hesa[pb])/.test(next.k) || (/^(?:kredi|banka)$/.test(next.k) && /^kart/.test(T[i + best.n + 1]?.k || '')));
      if ((!best.sure && !end.x && !called) || (!best.ids.length && /^hisse/.test(next?.k || ''))) continue;
      mark(T, i, i + best.n, 'acc');
      i = rest({ i, ids: best.ids, want: '', dir: way(tail, true), no: best.ids.length ? '' : title(T.slice(i, i + best.n).map((t) => t.w).join(' ')) }, i + best.n) - 1; // no: hesapları arasında olmayan banka; adın parçası sanılmaz, hesap sorulur
    }
    /* Adı söylenmeyenler: 'nakit', 'kartla', 'bankadan', 'yemek kartıyla'. */
    for (let i = 0; i < T.length; i += 1) {
      const t = T[i], k = t.k, b = T[i + 1], card = b && !b.as && /^kart/.test(b.k) && !fee(T[i + 2]);
      if (t.as) continue;
      const whose = T[i - 1];
      if (/^hesa[pb]/.test(k) && whose && !whose.as && whose.num == null && !assetOf(whose) && (/^n?[iu]n$/.test(whose.x) || (!whose.x && /[iu]n$/.test(whose.k)))) { t.as = 'skip'; whose.of = true; continue; } // 'babamın hesabına': benim hesabım değil
      const add = (n, ids, want, tail, dir) => { if (!ids.length && want !== 'save') return; mark(T, i, i + n, 'acc'); refs.push({ i, to: i + n, ids, want, any: true, dir: dir || way(tail + T[i + n - 1].x) }); };
      if (/^na(?:kit|kt|kd)/.test(k)) add(1, [C.CASH], 'cash', k.slice(k.startsWith('nakit') ? 5 : 4)); else if (k === 'elden' || /^(?:cuzdan(?:im)?(?:dan|da|la)|ceb?im?(?:den|de)|cep(?:ten|te))$/.test(k)) add(1, [C.CASH], 'cash', '', 'with');
      else if (k === 'kredi' && card) add(2, of('credit'), 'credit', b.k.slice(4)); else if (k === 'banka' && card) add(2, of('bank'), 'bank', b.k.slice(4)); else if (k === 'yemek' && card) add(2, of('meal'), 'meal', b.k.slice(4));
      else if (/^(?:banka|maas|vadesiz)$/.test(k) && b && !b.as && /^hesa[pb]/.test(b.k)) add(2, of('bank'), 'bank', b.k.slice(5));
      else if (/^kart/.test(k) && !fee(b) && (/^(?:[iu]m|[iu]n|s?[iu])?(?:l[ae]|[iu]yl[ae]|yl[ae]|t[ae]n|d[ae]n|[aiu])$/.test(k.slice(4)) || DEBT.test(b?.k || '') || b?.k === 'odemesi')) add(1, of('credit'), 'credit', k.slice(4));
      else if (/^(?:atm|bankamatik)/.test(k)) add(1, of('bank'), 'bank', k.replace(/^(?:atm|bankamatik)/, '') || 'den');
      else if (/^banka(?:m)?(?:dan|da|ya|a)$/.test(k) || /^hesa(?:p|b[iu]m?|bim)?(?:tan|a|dan|na|ndan)$/.test(k)) add(1, of('bank'), 'bank', k.replace(/^(?:banka|hesa[pb])/, ''));
      else if (/^(?:kenar|birikim|kumbara)(?:im|m)?(?:a|e|ya|da|de|dan|den)$/.test(k)) add(1, of('save'), 'save', k.replace(/^(?:kenar|birikim|kumbara)/, ''));
    }
    return refs.sort((a, b) => a.i - b.i);
  }

  /* ---------- tutarlar ---------- */
  const MONEY = { TRY: /^(?:lira|tl(?:y[aeiu]|l[iu]k|d[ae]n)?$|try$)/, EUR: /^(?:euro|avro|eur$)/, USD: /^(?:dolar|usd$)/, GBP: /^(?:sterlin|gbp$|pound)/, CHF: /^(?:frank|chf$)/ };
  const money = (t) => Boolean(t) && Object.values(MONEY).some((re) => re.test(t.k));
  const COUNT = /^(?:ay|ayda|ayi|aylik|gun|gunluk|hafta|haftalik|yil|yillik|kisi|kisilik|tane|adet|kilo|kg|litre|lt|gram|gr|porsiyon|bardak|fincan|paket|kutu|sise|saat|saatlik|gece|gecelik|numara|cift|koli|gb|mb|tb|km|yas|sayfa|seans|ders|dakika|dk|metre|metrekare|kez|kere|defa|taksit\w*)$/;
  function amounts(T, currency) {
    const out = [], local = MONEY[currency] || MONEY.TRY;
    for (let i = 0; i < T.length; i += 1) {
      const n = T[i].as ? null : numberAt(T, i);
      if (!n) continue;
      const last = T[n.to - 1], next = T[n.to]?.cut ? null : T[n.to], before = T[i - 1], prev = out.at(-1);
      i = n.to - 1;
      if (n.to - n.from === 1 && last.k === 'bir' && !money(next) && !/^kurus/.test(next?.k || '')) { last.as = 'skip'; continue; }
      if (before?.k === 'yuzde' || /^(?:[dt][ae]|s?[iu]nd[ae])$/.test(last.x) || (next && !next.as && COUNT.test(next.k))) continue;
      if (/^kurus/.test(next?.k || '')) {
        n.v = Math.round(n.v / 100); mark(T, n.from, n.to + 1, 'num'); i = n.to;
        if (prev && prev.to === n.from) { prev.v = Math.min(C.MAX, prev.v + n.v); prev.to = n.to + 1; } else out.push({ ...n, to: n.to + 1, cur: true });
        continue;
      }
      const turk = next?.k === 'turk' && /^lira/.test(T[n.to + 1]?.k || '') ? 1 : 0, unit = T[n.to + turk];
      if (next && money(unit)) {
        if (!local.test(unit.k)) { out.fx = true; i = n.to; continue; } // başka para: tutar sayılmaz, adın içinde kalır
        n.cur = true; n.to += 1 + turk; i = n.to - 1;
      } else if (before && !before.as && local.test(before.k)) { n.cur = true; before.as = 'num'; }
      out.push(n);
    }
    for (const n of out) n.rank = (n.cur ? 4 : 0) + (n.lit ? 2 : 0) + (n.v >= 1000 ? 1 : 0);
    return out;
  }

  /* ---------- eylemler ve dolgu sözler ---------- */
  const ACT = {};
  for (const [c, list] of Object.entries({
    out: 'odedim odedik odendi verdim verdik verildi harcadim harcadik harcandi aldim aldik alindi yaptim yaptik yapildi yaptirdim yaptirdik yedim yedik ictim ictik gittim gittik gitti tuttu tutmus oldu olmus etti ettim ettik bindim bindik ismarladim taktim taktik kesildi cekildi cekti kesti cektirdim cektirdik gider giderim harcama harcamam aldi aldilar cikti soyledim soyledik kestirdim kestirdik boyattim taktirdim taktirdik yikattim yikattik ettirdim ettirdik kiraladim kiraladik izledim izledik oynadim oynadik yeniledim yeniledik yazildim kaydoldum bagisladim bagisladik yenilendi bitti bozuldu kirildi uzatildi',
    in: 'buldum bulduk aktardi aktardilar yukledi yuklediler yatti yatmis yatirildi geldi gelmis girdi gecti kazandim kazandik verdi verdiler gonderdi gonderdiler yolladi yolladilar odedi odediler atti attilar yatirdi yatirdilar yuklendi yuklenmis tahsil gelir gelirim',
    sell: 'sattim sattik satildi bozdurdum bozdurduk', move: 'aktardim aktardik aktarildi aktarma aktarim virman transfer havale eft gonderdim gonderdik yolladim yolladik attim attik gecirdim gecirdik',
    draw: 'cektim cektik', put: 'yatirdim yatirdik koy koydum koyduk ekledim ekledik ayirdim ayirdik', load: 'yukledim yukledik doldurdum doldurduk', shut: 'kapattim kapattik kapadim',
    late: 'odenecek verilecek cekilecek kesilecek', due: 'yatacak gelecek',
  })) for (const w of list.split(' ')) ACT[w] = c;
  const SKIP = any('lira tl de da bir bu o sey seyi seye falan filan ama sonra ayrica yani iste hani tam simdi demin az once bana benim bize uzerinden ustunden olarak para parayi otomatik tutar tutari toplam toplami odeme odemesi odemesini odemem fiyat fiyati fiyatina pesin hepsi hepsini hepsine gibi ya kaydet yaz ekle lutfen edildi ettim hadi tamam evet peki kanka kanki var param paramiz paramin once erken olan yaninda aldigim aldigimiz odedigim verdigim yaptigim ettigim');
  const LINK = any('ve ile icin'), SOFT = /^(?:alisveris(?:i|im|imiz)?|harcamasi|masraf[iu]?|parasi|ucreti?|bedeli|gideri|hesap|hesabi)$/;
  const ASSET = [['altin', /^(?:altin|bilezik)/], ['doviz', /^(?:dolar|euro|avro|sterlin|doviz)/], ['hisse', /^(?:hisse|borsa)/], ['fon', /^fon(?:a|u|lar)?$/], ['kripto', /^(?:kripto|bitcoin|btc|ethereum|coin)/], ['bes', /^(?:bes|emeklilik)/], ['mevduat', /^(?:mevduat|vadeli)/]];
  /* Geçmiş zaman dışındaki söyleyişler geçmişteki karşılığına çevrilir: 'her ay 1.200 ödüyorum' -> ödedim, 'yarın göndereceğim' -> gönderdim (sonra). */
  const STEMS = { od: 'odedi', ode: 'odedi', ver: 'verdi', harc: 'harcadi', harca: 'harcadi', al: 'aldi', yatir: 'yatirdi', yat: 'yatti', gel: 'geldi', gonder: 'gonderdi', yoll: 'yolladi', yolla: 'yolladi', at: 'atti', cek: 'cekti', kes: 'kesti', koy: 'koydu', ekl: 'ekledi', ekle: 'ekledi', ayir: 'ayirdi', yukl: 'yukledi', yukle: 'yukledi', kapat: 'kapatti', sat: 'satti', kazan: 'kazandi', aktar: 'aktardi', yap: 'yapti', gid: 'gitti', yi: 'yedi', ic: 'icti', bin: 'bindi' };
  function pastOf(k) {
    const [, stem, now, me, we] = k.match(/^(.+?)(?:([iu]?yor)(u[mz]|lar)?|y?[ae]c[ae][kg]([iu][mz])?)$/) || [], base = Object.hasOwn(STEMS, stem || '') && STEMS[stem];
    if (!base || ACT[k] || (!now && !we && !/^(?:odedi|verdi|gonderdi|yatirdi)$/.test(base))) return null; // 'alacak', 'yiyecek' addır
    return { k: /^u?[iu]?[mz]$/.test(me || we || '') ? `${base}m` : base, later: !now };
  }
  /* Listede olmayan birinci kişi geçmiş zaman: 'değiştirdim', 'topladık'. Ad olup öyle bitenler ayrı tutulur. */
  const NOT_VERB = any('didim yardim dostum yudum vucudum umudum kendim efendim derdim cildim sahidim evladim kagidim senedim ustum testim pendik venedik gedik ivedik ladik findik sandik yastik tasdik .*istik .*pedik');
  const verbal = (t, signed) => { const w = K.flat(t.w); return !t.x && t.num == null && w.length > 4 && /(?:[pçtkfhsş]t|[^pçtkfhsş]d)[ıiuü][mk]$/.test(w) && !NOT_VERB.test(t.k) && K.fits(w.slice(0, -3), w.slice(-3), '', signed); };
  const assetOf = (t) => (K.flat(t.w) === 'beş' ? '' : ASSET.find(([, re]) => re.test(t.k))?.[0] || ''), GOODS = /^(?:bireysel|altin|dolar|euro|avro|sterlin|doviz|hisse|senedi|borsa|fon|kripto|bitcoin|btc|ethereum|coin|bes|emeklilik|mevduat|vadeli|yatirim|gram|ceyrek|tam|yarim|tane|adet|hesab)/;

  /* ---------- ad ---------- */
  const title = (s) => (s && !/^\p{Ll}\p{Lu}/u.test(s) ? s[0].toLocaleUpperCase('tr') + s.slice(1) : s); // iPhone olduğu gibi kalır
  /* 'ekmeğ' -> ekmek, 'borc' -> borç */
  function soften(w, hit) {
    const last = low(w.at(-1)), end = { ğ: 'k', g: 'k', b: 'p', d: 't' }[last];
    return hit.hard || (last === 'c' && hit.face?.endsWith('ç')) ? w.slice(0, -1) + (last === w.at(-1) ? end || 'ç' : (end || 'ç').toLocaleUpperCase('tr')) : w;
  }
  const BACK = /[aıou][^aıoueiöü]*$/, VOICELESS = /[pçtkfhsş]$/;
  /* 'kasaptan' -> kasap: bilinmeyen sözde yalnızca ünlü ve ünsüz uyumuna uyan -dan/-den eki ayrılır. */
  function offFrom(w) {
    const m = low(w).match(/^(.+?)(n?)([dt])([ae])n$/);
    if (!m) return w;
    const poss = m[2] && /[ıiuü]$/.test(m[1]) && m[1].length > 4, base = poss ? m[1] : m[1] + m[2];
    if (base.length < 4 || BACK.test(base) !== (m[4] === 'a') || (!poss && VOICELESS.test(base) !== (m[3] === 't'))) return w;
    return w.slice(0, base.length);
  }
  function wordOf(t, i, list, known, signed) {
    const next = list[i + 1];
    if (t.x) return next && !t.of && (!/^(?:[ny]?[ae]|n?[dt][ae]n?)$/.test(t.x) || /^borc/.test(next.k)) ? t.raw : t.w; // 'Migros'tan ekmek' -> Migros ekmek, 'Ali'nin hediyesi' olduğu gibi
    if (t.of) return t.w.replace(/n?[ıiuü]n$/u, ''); // 'babamın hesabına' -> Babam
    if (next && /^(?:doktora|kasaba)$/.test(t.k)) return t.w; // 'doktora harcı', 'kasaba pidesi'
    const hit = t.num == null && K.rootOf(t.k, known, t.w, signed);
    if (!hit) return t.num == null ? offFrom(t.w) : t.w + (t.dot && next ? '.' : '');
    const tail = t.k.slice(hit.cut), own = i && tail.match(/^((?:l[ae]r)?s?[iu])(?:n(?:[iu]|[ae]|d[ae]n?))?$/); // 'elektrik faturasını' -> elektrik faturası
    if (next && /^(?:l[ae]r)?n?[iu]n$/.test(tail)) return t.w; // 'kredinin 3. taksiti', 'çocukların servisi'
    return own ? t.w.slice(0, hit.cut + own[1].length) : soften(t.w.slice(0, hit.cut), hit);
  }
  /* Birkaç sözden oluşan bilinen ad bütün kalır: 'diş macununu' -> diş macunu, 'Amazon Prime'ı' -> Amazon Prime. Dönen: [ad, kaç söz] */
  function phraseAt(list, i, known, signed) {
    for (let n = Math.min(4, list.length - i); n > 1; n -= 1) {
      const part = list.slice(i, i + n), last = part.at(-1), from = part.slice(0, -1).map((t) => t.k).join(' ').length + 1, next = list[i + n];
      if (part.some((t, j) => t.num != null || (j && t.as) || (j < n - 1 && t.x))) continue;
      const hit = K.rootOf(part.map((t) => t.k).join(' '), known, part.map((t) => t.w).join(' '), signed);
      if (!hit || hit.cut <= from || last.k.length !== K.flat(last.w).length || (next && /^n?[iu]n$/.test(last.k.slice(hit.cut - from)))) continue;
      return [[...part.slice(0, -1).map((t) => t.w), soften(last.w.slice(0, hit.cut - from), hit)].join(' '), n];
    }
    return null;
  }
  function memory(data) {
    const out = { spend: new Map(), income: new Map() };
    for (const y of ['spend', 'income']) for (const e of [...data[y], ...data.rules.filter((r) => C.RULE_KIND[r.y] === y && !r.once)]) { const k = fold(e.n); if (k && !out[y].has(k)) out[y].set(k, e); }
    return out;
  }

  /* ---------- cümleden kayıtlara ---------- */
  /* sides: kullanıcının kendi seçtiği yönler, kayıt sırasıyla ('in' gelir, 'out' harcama); seçmediği boştur. */
  function parse(data, day, text, sides = []) {
    const T = tokens(text);
    if (!T.length) return [];
    /* İçinde rakam geçen adlar tutar sanılmasın. */
    for (let i = 0; i < T.length; i += 1) for (const [w, n] of [['microsoft 365', 'Microsoft 365'], ['a 101', 'A101'], ['n 11', 'n11']]) if (`${T[i].k} ${T[i + 1]?.k}` === w) { T[i] = { ...T[i], w: n, raw: n, k: fold(n), x: T[i + 1].x, num: null }; T.splice(i + 1, 1); }
    for (const t of T) { const v = t.x || t.num != null ? null : pastOf(t.k); if (v) Object.assign(t, { k: v.k, as: 'act', later: v.later }); }
    const signed = K.SIGNED.test(K.flat(text)), known = memory(data), ahead = T.some((t) => t.later || ACT[t.k] === 'late' || t.k === 'yatacak' || (t.k === 'gelecek' && !/^(?:hafta|ay|yil)$/.test(T[T.indexOf(t) + 1]?.k || '') && isWeek(T[T.indexOf(t) + 1]) < 0));
    const parts = instalments(T), when = days(T, day, ahead), refs = accounts(T, data), nums = amounts(T, data.prefs.currency);
    /* Bilinen bir adın içindeki söz eylem ya da dolgu sayılmaz: 'doğum günü', 'ek ödeme', 'gelir vergisi'. */
    const word = (k) => K.named(k, 'out') || K.named(k, 'in');
    T.forEach((t, i) => { for (const n of [3, 2]) { const part = T.slice(i, i + n); if (part.length === n && part.every((x, j) => !x.as && x.num == null && !(j && x.cut)) && phraseAt(part, 0, word, signed)?.[1] === n) part.forEach((x) => { x.keep = true; }); } });
    T.forEach((t, i) => {
      t.at = i;
      if (t.as || t.num != null || t.keep) return;
      if (ACT[t.k] || (verbal(t, signed) && !K.rootOf(t.k, (k) => word(k) || known.spend.has(k) || known.income.has(k), t.w, signed))) t.as = 'act'; else if (t.k === 'ilk' && /^(?:once|olarak)$/.test(T[i + 1]?.k || '')) t.as = 'skip'; else if (SKIP.test(t.k) || low(t.w) === 'şu' || (TIME.test(t.k) && !food(T[i + 1]))) t.as = 'skip'; else if (LINK.test(t.k)) t.as = 'link';
    });
    const seen = { data, day, T, refs, when, parts, nums, sides, signed, known };
    return pieces(T, nums).reduce((out, p, i) => [...out, record(seen, { ...p, side: sides[i] }, out.at(-1))], []).map((r, _, all) => together(r, all, day));
  }
  /* '6 taksit', '6 taksitle', 'altı ay taksit'; '3. taksit' sayı değil sıradır. */
  function instalments(T) {
    const out = [];
    for (let i = 0; i < T.length; i += 1) {
      const n = T[i].as ? null : numberAt(T, i), at = n && /^ay(?:a)?$/.test(T[n.to]?.k || '') ? n.to + 1 : n?.to, v = n ? n.v / 100 : 0;
      if (n && /^taksit(?:le|li|te|e|lik|ten)?$/.test(T[at]?.k || '') && !T[n.to - 1].dot && Number.isInteger(v) && v > 1 && v <= 60) { mark(T, i, at + 1, 'part'); out.push({ i, n: v }); i = at; } else if (/^taksitl[ei]$/.test(T[i].k)) { T[i].as = 'part'; out.push({ i, n: 0 }); }
    }
    return out;
  }
  /* Bir cümlede birden çok kayıt: 'Migros 450, kahve 120'. Her parçanın kendi adı ve tutarı olmalı; yoksa bütün cümle tek kayıttır. */
  function pieces(T, nums) {
    const solid = nums.filter((n) => n.cur || (n.v >= 1000 && (n.lit || n.to - n.from > 1))), all = [{ from: 0, to: T.length }], isName = (i) => !T[i].as && !solid.some((n) => i >= n.from && i < n.to);
    if (solid.length < 2) return all;
    const first = T.findIndex((_, i) => isName(i)), lead = first > solid[0].from, cuts = []; // lead: '450 Migros 120 kahve'
    for (let n = 1; n < solid.length; n += 1) {
      const a = solid[n - 1].to, b = solid[n].from, span = Array.from({ length: b - a }, (_, i) => a + i), name = span.find(isName), sep = [...span, b].find((i) => T[i].cut);
      if (name == null && (sep == null || lead) && !(lead && span.some((i) => T[i].as === 'act'))) continue;
      let at = sep ?? (lead ? b : name);
      if (sep == null && !lead && T.slice(cuts.at(-1) ?? 0, a).some((t) => t.as === 'day')) while (at > a && T[at - 1].as === 'day') at -= 1; // 'dün Migros 450 bugün kahve 120'
      cuts.push(at);
    }
    return [0, ...cuts].map((from, i) => ({ from, to: cuts[i] ?? T.length }));
  }

  const inside = (list, p) => list.filter((x) => (x.i ?? x.from) >= p.from && (x.i ?? x.from) < p.to);
  /* En son kullanılan önde; hiç kullanılmamışlar türlerinin sırasıyla. */
  function newest(data, ids, order) {
    const at = {}, rank = (id) => { const i = order ? order.indexOf(C.kindOf(data, id)) : 0; return i < 0 ? 99 : i; };
    data.list.forEach(({ e }, i) => { for (const id of [e.s || C.CASH, e.h]) if (id) at[id] ??= i; });
    return [...ids].sort((a, b) => rank(a) - rank(b) || (at[a] ?? 1e9) - (at[b] ?? 1e9) || KINDS.indexOf(C.kindOf(data, a)) - KINDS.indexOf(C.kindOf(data, b)));
  }
  /* Söylenen hesap birden çok olabilir (aynı bankanın kartı ve hesabı): önce söylenen tür, sonra işin gereği, sonra en son kullanılan. */
  function chosen(data, ref, order) {
    const kinds = { card: ['credit', 'meal', 'bank'], credit: ['credit'], bank: ['bank', 'save'], meal: ['meal'], save: ['save'] }[ref.want], fit = kinds ? ref.ids.filter((id) => kinds.includes(C.kindOf(data, id))) : [];
    return newest(data, fit.length ? fit : ref.ids, ref.want === 'card' ? kinds : order)[0] || '';
  }
  const KINDS = Object.keys(C.ACCOUNTS), FROM = ['bank', 'cash', 'save', 'credit', 'meal', 'invest'], INTO = ['bank', 'save', 'meal', 'cash', 'invest', 'credit'];

  function record(seen, p, prev) {
    const { data, day, T, known } = seen, t = T.slice(p.from, p.to), refs = inside(seen.refs, p), nums = inside(seen.nums, p), when = inside(seen.when, p), part = inside(seen.parts, p)[0];
    const acts = new Set(t.filter((x) => x.as === 'act').map((x) => ACT[x.k] || 'out')), later = t.some((x) => x.later), say = (re) => t.some((x) => re.test(x.k)), best = [...nums].sort((a, b) => b.rank - a.rank || b.v - a.v)[0];
    if (best) mark(T, best.from, best.to, 'num');
    const every = when.find((w) => w.f), at = when.find((w) => w.d), words = t.filter((x) => !x.as || x.as === 'link');
    const r = { y: 'out', a: best?.v || 0, n: '', ct: '', s: '', h: '', d: at?.d || (prev?.said.d ? prev.d : day), i: part ? part.n : 1, f: every?.f || '', late: false, said: { s: refs.length > 0, h: false, d: Boolean(at) || Boolean(prev?.said.d), a: Boolean(best) }, ask: '', g: '' };
    if (every?.word && !words.some((x) => !x.as) && !refs.length) { words.push(every.word); r.f = ''; } // 'aylık 40 bin': ad budur

    const one = (kind, not) => { const l = data.wallet.filter((a) => a.k === kind && a.id !== not); return l.length === 1 ? l[0].id : ''; };
    const payer = (not) => newest(data, data.wallet.filter((a) => (a.k === 'bank') && a.id !== not).map((a) => a.id))[0] || '', plain = words.filter((x) => !x.as);
    const move = (s, h, more) => Object.assign(r, { y: 'mv', s, h, n: '', ct: '', i: 1, late: false }, more);
    const state = say(/^bakiye/) || (say(/^var$/) && refs.length && best && !acts.size && !debtWord(t)) ? 'bakiye' : say(/^borcu(?:m|muz)$/) && !acts.size ? 'borç' : '', debt = say(DEBT), credit = refs.find((x) => { const n = x.ids.filter((id) => C.kindOf(data, id) === 'credit').length; return n && (debt || n === x.ids.length || x.want === 'credit' || x.want === 'card'); }), paid = acts.has('out') || acts.has('shut') || acts.has('put') || acts.has('move') || say(/^odeme/);
    const g = plain.map(assetOf).find(Boolean) || '', growth = refs.find((x) => C.kindOf(data, x.ids[0]) === 'invest'), goods = plain.every((x) => GOODS.test(x.k) || x.num != null), invested = (g || say(/^yatirim(?:a|i|im)?$/)) && (goods || say(/^hisse/)) && (acts.size > 0 || g === 'bes' || say(/^yatirim/));
    const ids = refs.map((x) => chosen(data, x, x.dir === 'to' ? INTO : FROM)), twice = new Set(ids).size > 1;

    if (state) Object.assign(r, { s: refs.length ? chosen(data, refs[0], state === 'borç' ? ['credit'] : ['bank', 'cash', 'save', 'meal', 'invest', 'credit']) : '', i: 1 }); else if (credit && (debt || acts.has('shut') || (!twice && paid && !plain.some((x) => !DEBT.test(x.k)) && (credit.dir === 'obj' || credit.dir === 'to' || say(/^odeme(?:si|m)/) || (acts.has('out') && !['with', 'from', 'at'].includes(credit.dir) && !acts.has('in')))))) {
      const list = credit.ids.filter((id) => C.kindOf(data, id) === 'credit'), h = list.length === 1 || !credit.any ? chosen(data, credit, ['credit']) : '', other = refs.find((x) => x !== credit), pay = data.accounts[data.accounts[h]?.pay];
      move(other ? chosen(data, other, FROM) : pay && !pay.z ? pay.id : payer(), h, { said: { ...r.said, s: Boolean(other), h: true } });
      if (!r.a && h) { const c = C.cardState(data, data.accounts[h], day); r.a = c.owed || Math.max(0, c.debt); }
    } else if (growth || invested) {
      const own = growth ? chosen(data, growth) : '', list = data.wallet.filter((a) => a.k === 'invest' && (!g || a.g === g)), h = own || (list.length === 1 ? list[0].id : ''), other = refs.find((x) => x !== growth), bank = other ? chosen(data, other, acts.has('sell') ? INTO : FROM) : payer();
      move(acts.has('sell') ? h : bank, acts.has('sell') ? bank : h, { g: h ? '' : g || 'diger', said: { ...r.said, s: acts.has('sell') ? Boolean(h) : Boolean(other), h: acts.has('sell') ? Boolean(other) : Boolean(h) } });
    } else if (twice && (acts.has('move') || acts.has('put') || acts.has('load') || acts.has('draw') || !plain.length || refs.some((x) => x.dir === 'to'))) {
      const a = refs.findIndex((x) => x.dir === 'to'), b = refs.findIndex((x) => x.dir === 'from' || x.dir === 'with'), to = a >= 0 ? a : b === 1 ? 0 : 1, from = b >= 0 && b !== to ? b : to ? 0 : 1;
      move(chosen(data, refs[from], FROM), chosen(data, refs[to], INTO), { said: { ...r.said, s: true, h: true } });
    } else if (acts.has('draw') && !say(/^kredi$/) && (refs.length || !plain.length)) {
      const from = refs.find((x) => x.no || C.kindOf(data, x.ids[0]) !== 'cash');
      move(from ? chosen(data, from, FROM) : payer(), C.CASH, { said: { ...r.said, s: Boolean(from), h: true } });
    } else if ((acts.has('put') || acts.has('load')) && refs.length && (!plain.length || (refs[0].dir === 'to' && C.kindOf(data, ids[0]) === 'save'))) { // 'maaşımın 5.000 lirasını kenara koydum'
      const to = refs[0], kind = C.kindOf(data, ids[0]), h = ids[0];
      move(kind === 'bank' && acts.has('put') ? C.CASH : payer(h), h, { said: { ...r.said, s: false, h: Boolean(h) } });
      if (to.dir === 'from' || to.dir === 'with') move(h, '', { said: { ...r.said, s: true, h: false } });
    } else if (acts.has('move') && refs.length === 1 && !plain.length) {
      const to = refs[0].dir === 'to', id = ids[0], mate = one('bank', id);
      move(to ? mate : id, to ? id : mate, { said: { ...r.said, s: !to, h: to } });
    } else {
      const verb = t.find((x) => x.as === 'act')?.at ?? -1, full = nameOf(words, known, seen.signed, verb, acts.has('sell')), k = fold(full), forOut = K.guess(full, 'out') || known.spend.has(k), forIn = K.guess(full, 'in') || known.income.has(k), paidIt = acts.has('late') || say(/^(?:odedi[mk]|verdi[mk]|harcadi[mk]|harcama|harcamam|gider|giderim|aldi|aldilar)$/), given = paidIt || (say(/^(?:odendi|verildi)$/) && !(forIn && !forOut));
      const source = plain.length > 0 && /^(?:n?[dt][ae]n)$/.test(plain.at(-1).x || (offFrom(plain.at(-1).w) !== plain.at(-1).w ? 'dan' : '')), pay = say(/^(?:ucret|paras|bedel|odeme)/), came = say(/^gel(?:di|mis)$/) && !source && !pay && (say(/^(?:fatura|ceza|aidat|ekstre|vergi)/) || (forOut && !forIn && !say(/^kredi$/)));
      /* 'Annemden 2000 lira aldım' gelirdir; 'Migros'tan 450 aldım', 'kuyumcudan aldım', 'birinden 2000 liraya aldım' değil. */
      const took = say(/^ald[iu][mk]$/), shop = forOut || /c[iu](?:l[ae]r)?$|dukkan|magaza|market|avm|site|istasyon/.test(k.replace(/^(?:kiraci|ogrenci)/, '')), into = t.some((x) => x.as === 'num' && (x.k === 'liraya' || /^y?[ae]$/.test(x.x))), take = took && !into && (/\b(?:maas|avans|kira|burs|prim|ikramiye|harclik|telif|temettu|iade|borc)(?:s?[iu])?\b/.test(k) || say(/^ucret/) || (source && !shop));
      const income = p.side ? p.side === 'in' : (acts.has('in') && !paidIt && !came) || acts.has('sell') || acts.has('due') || say(/^(?:iade|geliri$)/) || (acts.has('draw') && say(/^kredi$/)) || take || (forIn && !forOut && !given) || (known.income.has(k) && !known.spend.has(k) && !given);
      r.y = income ? 'in' : 'out';
      const y = income ? 'income' : 'spend', brand = K.brandOf(full), mine = known[y].get(k) || (brand?.sure && known[y].get(fold(brand.n))) || undefined, meal = income && refs.length && C.kindOf(data, ids[0]) === 'meal' && !full;
      r.n = mine ? mine.n : brand?.sure ? brand.n : title(full);
      r.ct = meal ? 'yemekk' : mine?.ct || goodsOf(full, r.y) || K.guess(full, r.y) || '';
      if (k === 'telefon' && !income && !mine) r.ct = r.i !== 1 || r.a >= 300000 ? 'elektronik' : 'telefon'; // hat faturası değil, aygıt
      if (k === 'su' && !income && !mine && (took || r.a < 10000)) r.ct = 'market'; // fatura değil, içme suyu
      const sent = !income && acts.has('move');
      r.s = refs.length ? chosen(data, refs[0], income ? INTO : sent ? FROM : null) : prev && prev.y === r.y && prev.said.s ? prev.s : (sent && payer()) || usual(data, y, mine?.n, r.ct);
      if (!refs.length && prev && prev.y === r.y && prev.said.s) r.said.s = 'prev';
      const ahead = later || acts.has('late') || acts.has('due') || (r.said.d && r.d > day);
      if (ahead && !r.f) { r.late = true; r.i = 1; }
      if (income) r.i = 1; else if (part) r.f = ''; // 'yıllık üyelik 12 taksit' taksitlidir
      if (r.f) r.i = 1;
    }
    Object.assign(r, { all: say(/^hepsi/) && refs.length > 0, fx: Boolean(seen.nums.fx), state, no: refs.find((x) => x.no)?.no || '' });
    return { ...r, ask: lack(r, day) };
  }
  /* Kaydı engelleyen ilk eksik. Kullanıcı ekranda tamamladıkça yeniden sorulur. */
  const lack = (r, day) => (r.state ? 'bakiye' : !r.a ? (r.fx ? 'döviz' : 'tutar') : !r.s ? 'hesap' : r.y === 'mv' && (!r.h || r.s === r.h) ? 'hedef' : r.late && !(r.said.d && r.d > day) ? 'gün' : !r.i ? 'taksit' : '');
  /* 'Migros 450, kahve 120, hepsi nakit' */
  const together = (r, all, day) => { const boss = all.find((x) => x.all), x = boss && !r.said.s && r.y === boss.y ? { ...r, s: boss.s, said: { ...r.said, s: true } } : r; return { ...x, ask: lack(x, day) }; };
  /* Hesap söylenmediyse aynı adın, sonra aynı kategorinin, sonra herhangi bir kaydın son hesabı; hiç kayıt yoksa ancak tek seçenek varsa o. */
  function usual(data, y, n, ct) {
    const open = [...data[y], ...data.rules.filter((e) => C.RULE_KIND[e.y] === y)].filter((e) => data.accounts[e.s || C.CASH] && !data.accounts[e.s || C.CASH].z), last = (n && open.find((e) => fold(e.n) === fold(n))) || (ct && open.find((e) => e.ct === ct)) || open[0];
    const list = data.wallet.filter((a) => a.id !== C.CASH && a.k !== 'invest' && (y === 'spend' || a.k === 'bank'));
    return last ? last.s || C.CASH : list.length === 1 ? list[0].id : data.wallet.length === 1 ? C.CASH : '';
  }
  /* Ne alındığı, nereden alındığından çok şey söylüyorsa kategori ondan çıkar: 'Trendyol köpek maması', 'Türk Telekom internet faturası'. */
  function goodsOf(full, side) {
    const b = K.brandOf(full), n = b && fold(b.n), rest = b && fold(full).startsWith(n + ' ') ? full.slice(n.length + 1) : '';
    return rest && (b.ct === 'netalis' ? K.guess(rest, side) : rest.includes(' ') && K.named(fold(rest), side));
  }
  const AMBIGUOUS = any('mavi file tabii getir marti karaca jolly gain zoom puma tod'), CASED = /(?:^|[^aeiu])(?:[ny]?[ae]|n?[dt][ae]n?)$/;
  function nameOf(words, known, signed, verb, sold) {
    const isBrand = (k) => { const b = K.brandOf(k); return Boolean(b?.sure && !b.common); }, is = (k) => K.named(k, 'out') || K.named(k, 'in') || known.spend.has(k) || known.income.has(k) || k === 'telefon' || isBrand(k), list = words.filter((x, i) => x.as !== 'link' || (i && words[i + 1] && !words[i + 1].as && !words[i - 1].as)), at = (l) => {
      let out = [];
      for (let i = 0; i < l.length;) { const [n, step] = phraseAt(l, i, is, signed) || [wordOf(l[i], i, l, is, signed), 1], k = fold(n), b = isBrand(k) && K.brandOf(k), sure = b && !AMBIGUOUS.test(k); out.push({ n: sure ? b.n : n, at: l[i].at, brand: Boolean(sure), last: l[i + step - 1] }); i += step; }
      const first = out[0], back = out.findIndex((x) => x.at > verb), end = out.at(-1);
      if (verb >= 0 && back > 0 && (end.last.x ? /^(?:[ny]?[ae]|n?[dt][ae]n?)$/ : CASED).test(end.last.x || (is(end.last.k) ? '' : end.last.k))) out = [...out.slice(back), ...out.slice(0, back)]; // 'çiçek aldım anneme' -> anneme çiçek
      const b = out.findIndex((x) => x.brand);
      if (b > 0 && !out[0].brand) out = [out[b], ...out.filter((_, i) => i !== b)]; // 'benzin aldım Opet'ten' -> Opet benzin
      if (first && out[0] !== first && !first.brand && /^\p{Lu}[\p{Ll}\d]/u.test(first.n) && (is(fold(first.n)) || K.rootOf(fold(first.n).split(' ')[0], is))) first.n = first.n[0].toLocaleLowerCase('tr') + first.n.slice(1);
      if (sold && out.length && end.last.num == null && !end.last.x && !K.rootOf(end.last.k, is, end.last.w, signed)) end.n = end.n.replace(/(\p{L}{3,}?)(?:[ıiuü]m[ıiuü]|m[ıiuü]|[ny]?[ıiuü])$/u, '$1'); // 'bisikletimi sattım' -> bisiklet
      return out.map((x) => x.n).join(' ').slice(0, 60).trim();
    };
    const full = at(list), k = fold(full), hard = list.filter((x) => !SOFT.test(x.k));
    return is(k) || !hard.length || hard.length === list.length ? full : at(hard);
  }

  const api = { parse, lack };
  (root.DK ??= {}).say = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
