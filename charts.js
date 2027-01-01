/* Dört Kese: grafikler. Her biri veriyi alıp SVG ya da HTML yazısı döndürür; ekrana kendisi dokunmaz.
   w: piksel cinsinden genişlik. Yazılar gerçek boyutta kalsın diye çizim o genişliğe göre kurulur. */
(function (root) {
  'use strict';
  const { icon } = root.DK.art;
  const f = (n) => Math.round(n * 10) / 10;
  const sum = (list, k) => list.reduce((t, x) => t + (k ? x[k] : x), 0);

  /* ---------- halka: Bütçe ----------
     parts: [{ v, c renk, i simge }]; simgeler halkanın dışında, dilimin ortasına denk gelen yerde durur. */
  function donut(parts, center) {
    const total = sum(parts, 'v'), R = 72, W = 21.5, len = 2 * Math.PI * R, gap = parts.length > 1 ? 2.5 : 0;
    let at = 0;
    const arcs = parts.map((p) => {
      const part = total ? p.v / total : 0, a = { ...p, from: at, part, mid: (at + part / 2) * 360 };
      at += part;
      return a;
    });
    /* Yan yana ince dilimlerin simgeleri üst üste binmesin. */
    const marks = arcs.filter((a) => a.i && a.part > 0.004).map((a) => ({ ...a, deg: a.mid })), near = Math.min(21, 350 / marks.length);
    if (marks.length > 1) for (let n = 0; n < 200; n++) marks.forEach((a, k) => {
      const b = marks[(k + 1) % marks.length], d = k === marks.length - 1 ? b.deg + 360 - a.deg : b.deg - a.deg; // sıra bozulmadan aralanır
      if (d < near) { a.deg -= (near - d) / 2; b.deg += (near - d) / 2; }
    });
    const ring = arcs.map((a) => `<circle r="${R}" cx="120" cy="120" fill="none" stroke="${a.c}" stroke-width="${W}" stroke-dasharray="${f(Math.max(0.6, a.part * len - gap))} ${f(len)}" stroke-dashoffset="${f(-a.from * len)}" transform="rotate(-90 120 120)"/>`).join('');
    const tags = marks.map((a) => { const t = ((a.deg - 90) * Math.PI) / 180; return `<span class="d-mark" style="left:${f(50 + 44.2 * Math.cos(t))}%;top:${f(50 + 44.2 * Math.sin(t))}%;background:${a.c}">${icon(a.i)}</span>`; }).join('');
    return `<div class="donut"><svg viewBox="0 0 240 240" aria-hidden="true"><circle class="d-bed" r="${R}" cx="120" cy="120" stroke-width="${W}"/>${ring}</svg>${tags}<div class="d-mid">${center}</div></div>`;
  }

  /* ---------- kutucuk haritası ----------
     Alanı tutarla orantılı dikdörtgenler; kareye yakın kalacak biçimde satır satır yerleşir. */
  function squares(items, w, h) {
    const total = sum(items, 'v'), out = [];
    let x = 0, y = 0, W = w, H = h, rest = total, i = 0;
    while (i < items.length) {
      const side = Math.min(W, H), scale = (W * H) / rest;
      let row = [], area = 0, worst = Infinity;
      for (let k = i; k < items.length; k++) {
        const next = [...row, items[k]], a = area + items[k].v * scale, thick = a / side;
        const bad = Math.max(...next.map((q) => { const l = (q.v * scale) / thick; return Math.max(l / thick, thick / l); }));
        if (bad > worst) break;
        row = next; area = a; worst = bad;
      }
      const thick = area / side, wide = W >= H;
      let at = 0;
      for (const q of row) {
        const l = (q.v * scale) / thick;
        out.push({ ...q, x: wide ? x : x + at, y: wide ? y + at : y, w: wide ? thick : l, h: wide ? l : thick });
        at += l;
      }
      if (wide) { x += thick; W -= thick; } else { y += thick; H -= thick; }
      rest -= sum(row, 'v');
      i += row.length;
    }
    return out;
  }
  /* items: [{ id, v, c, i, n ad, t tutar yazısı }] büyükten küçüğe; act: dokununca yapılacak iş */
  function treemap(items, w, h, act) {
    const total = sum(items, 'v'), shown = items.filter((x) => x.v > 0);
    if (!shown.length) return '';
    return `<div class="tree" style="height:${h}px">` + squares(shown, w, h).map((q) => {
      const p = Math.round((q.v / total) * 100), pct = p || q.v === 0 ? `%${p}` : "%1'den az", big = q.w > 84 && q.h > 58, mid = q.w > 40 && q.h > 34;
      const tag = act ? `button type="button" data-do="${act}" data-v="${q.id}"` : 'div';
      return `<${tag} class="t-box" aria-label="${q.n}: ${q.t}, ${pct}" style="left:${f(q.x)}px;top:${f(q.y)}px;width:${f(q.w)}px;height:${f(q.h)}px;background-color:${q.c}">`
        + (big ? `<b>${q.t}</b><small>${q.n} · ${pct}</small>` : mid ? icon(q.i) : '') + `</${act ? 'button' : 'div'}>`;
    }).join('') + '</div>';
  }

  /* ---------- sütunlar: İstatistik ----------
     bars: [{ v, l etiket (boş olabilir), at seçili }]; tip: [soldan uzaklık, yazı] seçili sütunun değeri. */
  function bars(list, id, tip) {
    const max = Math.max(1, ...list.map((b) => b.v));
    return `<div class="bars" data-scrub="${id}" data-n="${list.length}" tabindex="0" role="group" aria-label="Sütunlar. Değerleri görmek için parmağını gezdir ya da ok tuşlarını kullan."><div class="b-area" id="${id}-area">`
      + list.map((b) => `<i${b.at ? ' class="at"' : ''} style="height:${b.v ? Math.max(1.500, (b.v / max) * 100).toFixed(1) : 0}%"></i>`).join('') + `</div><div class="b-axis">${list.map((b) => `<span>${b.l || ''}</span>`).join('')}</div><div class="tip-box"${tip ? ` style="left:${tip[0]}px"` : ''}>${tip ? tip[1] : ''}</div></div>`;
  }

  /* ---------- çizgi: Varlıkların gelişimi ----------
     points: [{ x 0…1, v }]. Taban çizgisi sıfır değil, en düşük değerin biraz altıdır; bu yüzden ekseni yazıyla belirtilir. */
  function area(points, w, h, id) {
    const lo = Math.min(...points.map((p) => p.v)), hi = Math.max(...points.map((p) => p.v)), span = hi - lo || Math.abs(hi) || 1, top = 16, bed = h - 30;
    const X = (x) => f(6 + x * (w - 12)), Y = (v) => f(hi === lo ? (top + bed) / 2 : bed - 8 - ((v - lo) / span) * (bed - top - 14));
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x)} ${Y(p.v)}`).join('');
    return { X, Y, html: `<svg class="line" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop class="l-a" offset="0"/><stop class="l-b" offset="1"/></linearGradient></defs>`
      + `<path fill="url(#${id}-g)" d="${line}L${X(points.at(-1).x)} ${bed}L${X(points[0].x)} ${bed}Z"/><path class="l-bed" d="M0 ${bed}H${w}"/><path class="l-line" d="${line}"/>`
      + [points[0], points.at(-1)].map((p) => `<circle class="l-dot" cx="${X(p.x)}" cy="${Y(p.v)}" r="4"/>`).join('') + '</svg>' };
  }

  /* ---------- renk renk: Varlıkların gelişimi ----------
     points: [{ x 0…1, up: [günlük para, birikim, yatırım], down: borç }], hepsi sıfır ya da üstü. Varlıklar sıfırın üstünde yığılır, borç altında durur. */
  function stack(points, w, h) {
    const hi = Math.max(1, ...points.map((p) => sum(p.up))), lo = Math.max(0, ...points.map((p) => p.down)), top = 8, k = (h - 30 - top) / (hi + lo), zero = top + hi * k;
    const X = (x) => f(x * w), Y = (v) => f(zero - v * k), at = (p, n) => sum(p.up.slice(0, n));
    const band = (cls, a, b) => `<path class="${cls}" d="M${points.map((p) => `${X(p.x)} ${Y(a(p))}`).join('L')}L${points.slice().reverse().map((p) => `${X(p.x)} ${Y(b(p))}`).join('L')}Z"/>`;
    return { X, html: `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><g class="s-all">${['s1', 's2', 's3'].map((cls, i) => (points.some((p) => p.up[i]) ? band(cls, (p) => at(p, i + 1), (p) => at(p, i)) : '')).join('')}${lo ? band('s4', () => 0, (p) => -p.down) : ''}</g><path class="l-bed" d="M0 ${f(zero)}H${w}"/></svg>` };
  }

  /* ---------- akış: Paran nereye gidiyor ----------
     cols: soldan sağa sütunlar, her biri [{ id, v, c, i, t }]; links: [{ a, b, v, c }] (kimlikten kimliğe). */
  function flow(cols, links, w, h) {
    const NODE = 7, GAP = 7, total = Math.max(...cols.map((c) => sum(c, 'v')));
    const room = Math.min(...cols.map((c, ci) => h - GAP * (c.length - 1) - (c.length === 1 && ci ? 26 : 0))), k = total ? (room * 0.96) / total : 0, pos = {};
    cols.forEach((col, ci) => {
      const x = cols.length > 1 ? (ci / (cols.length - 1)) * (w - NODE) : 0;
      let y = 0;
      for (const n of col) { const size = Math.max(1.500, n.v * k); pos[n.id] = { ...n, x, y, size, out: 0, into: 0, ci }; y += size + GAP; }
    });
    const ribbons = links.map((l) => {
      const a = pos[l.a], b = pos[l.b], t = Math.max(1, l.v * k), y1 = a.y + a.out, y2 = b.y + b.into, x1 = a.x + NODE, x2 = b.x, m = (x1 + x2) / 2;
      a.out += t; b.into += t;
      return `<path fill="${l.c}" d="M${f(x1)} ${f(y1)}C${f(m)} ${f(y1)} ${f(m)} ${f(y2)} ${f(x2)} ${f(y2)}V${f(y2 + t)}C${f(m)} ${f(y2 + t)} ${f(m)} ${f(y1 + t)} ${f(x1)} ${f(y1 + t)}Z"/>`;
    }).join('');
    const nodes = Object.values(pos).map((n) => `<rect x="${f(n.x)}" y="${f(n.y)}" width="${NODE}" height="${f(n.size)}" rx="${Math.min(3, n.size / 2).toFixed(1)}" fill="${n.c}"/>`).join('');
    /* Etiketler sütun sütun yerleşir; sığmayan ince dilimlerde aşağı kayar, birbirinin üstüne binmez. */
    const LH = 23, long = (t) => 28 + t.length * 6.200, put = (n, y, x) => `<span class="f-tag" style="top:${f(y)}px;${x}"><i style="background:${n.c}">${icon(n.i)}</i><b>${n.t}</b></span>`, near = [];
    let tags = '';
    cols.forEach((col, ci) => {
      if (ci && col.length === 1 && ci < cols.length - 1) return;
      const list = col.map((n) => pos[n.id]).filter((n) => n.t).map((n) => ({ n, y: Math.max(0, n.y + n.size / 2 - LH / 2) }));
      for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + LH);
      const over = list.length ? list.at(-1).y + LH - h : 0;
      if (over > 0) { list.at(-1).y -= over; for (let i = list.length - 2; i >= 0; i--) list[i].y = Math.max(0, Math.min(list[i].y, list[i + 1].y - LH)); }
      for (const { n, y } of list) {
        if (n.short && near.some((q) => Math.abs(q.y - y) < LH && NODE + 3 + long(q.t) > n.x - 3 - long(n.t))) n.t = n.short; // soldaki etikete değecekse kısa hâli
        tags += put(n, y, ci < cols.length / 2 - 0.5 || (cols.length === 3 && ci === 1) ? `left:${f(n.x + NODE + 3)}px` : `right:${f(w - n.x + 3)}px`);
        if (ci < 3) near.push({ y, t: n.t });
      }
    });
    /* Toplamın etiketi çubuğunun altında durur; yanındaki etiketlerin de altına iner, çizim gerekirse uzar. */
    cols.forEach((col, ci) => {
      if (!ci || col.length !== 1 || ci === cols.length - 1) return;
      const n = pos[col[0].id];
      let y = n.y + n.size + 4;
      for (const q of near.sort((a, b) => a.y - b.y)) if (y < q.y + LH && q.y < y + LH) y = q.y + LH;
      tags += put(n, y, `left:${f(Math.max(0, n.x - 42))}px`);
      h = Math.max(h, Math.ceil(y + LH));
    });
    return `<div class="flow" style="height:${h}px"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><g class="f-links">${ribbons}</g>${nodes}</svg>${tags}</div>`;
  }

  /* ---------- gün gün bakiye: Tahmin ----------
     days: [{ up artı toplam, down eksi toplam (pozitif sayı), real }] */
  function balance(days, id, labels) {
    const up = Math.max(0, ...days.map((d) => d.up)), down = Math.max(0, ...days.map((d) => d.down)), all = up + down || 1, zero = (up / all) * 100;
    return `<div class="bal" data-scrub="${id}" data-n="${days.length}" tabindex="0" role="group" aria-label="Gün gün hesap toplamı. Bir günü görmek için parmağını gezdir ya da ok tuşlarını kullan."><div class="b-area" id="${id}-area">`
      + days.map((d) => `<i class="${d.real ? 'real' : ''}${d.at ? ' at' : ''}"><s class="u" style="bottom:${f(100 - zero)}%;height:${f((d.up / all) * 100)}%"></s><s class="n" style="top:${f(zero)}%;height:${f((d.down / all) * 100)}%"></s></i>`).join('')
      + `<em style="top:${f(zero)}%"></em></div><div class="b-axis">${labels.map((l) => `<span>${l}</span>`).join('')}</div><div id="${id}-tip" class="bal-tip"></div></div>`;
  }

  /* ---------- gidişat: aralığı ve getirisiz çizgisiyle birlikte ---------- */
  function growth({ main, high, low, flat }, w, h, labels) {
    const all = [...main, ...high, ...flat, 0], lo = Math.min(...all), hi = Math.max(...all), n = main.length - 1, bed = h - 26, top = 43, step = Math.max(1, Math.round(n / 60));
    const X = (m) => f(4 + (m / n) * (w - 22)), Y = (v) => f(bed - ((v - lo) / (hi - lo || 1)) * (bed - top));
    const path = (list, from = 0) => { const p = []; for (let m = from; m <= n; m += step) p.push(`${X(m)} ${Y(list[m])}`); if (n % step) p.push(`${X(n)} ${Y(list[n])}`); return p; };
    return { X, Y, html: `<svg class="grow" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="g-band" d="M${path(high).join('L')}L${path(low).reverse().join('L')}Z"/>${lo < 0 ? `<path class="l-bed" d="M0 ${Y(0)}H${w}"/>` : ''}`
      + `<path class="g-flat" d="M${path(flat).join('L')}"/><path class="g-line" d="M${path(main).join('L')}"/><circle class="g-end" cx="${X(n)}" cy="${Y(main[n])}" r="4.500"/></svg><div class="b-axis g-axis" style="padding:0 12px">${labels.map((l) => `<span>${l}</span>`).join('')}</div>` };
  }

  root.DK.charts = { donut, treemap, bars, area, stack, flow, balance, growth };
})(globalThis);
