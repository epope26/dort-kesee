/* Dört Kese: gündüz ve gece. Sayfa çizilmeden önce çalışır ki ekran yanlış renkte açılmasın.
   Seçim yapılmadıysa sayfayı açan uygulamanın (data-theme), o da yoksa cihazın ayarına uyulur. Seçim `prefs` belgesindedir; buradaki kopya yalnız ilk an içindir. */
(() => {
  'use strict';
  const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)'), KEY = 'dortkese:gorunum';
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* bellek kapalı */ }
  const theme = { mode: saved?.mode || '', tint: saved?.tint || 'krem', dark: false, onchange: null };
  function paint() {
    const host = root.dataset.theme, mode = theme.mode || (host === 'dark' || host === 'light' ? host : night.matches ? 'dark' : 'light');
    theme.dark = mode === 'dark';
    if (root.dataset.mode === mode && root.dataset.tint === theme.tint) return;
    Object.assign(root.dataset, { mode, tint: theme.tint });
    theme.onchange?.();
  }
  /* mode: 'light', 'dark' ya da '' (kendiliğinden). */
  theme.set = (mode, tint) => {
    if (theme.mode === mode && theme.tint === tint) return;
    Object.assign(theme, { mode, tint });
    try { localStorage.setItem(KEY, JSON.stringify({ mode, tint })); } catch { /* yalnız kolaylık bilgisi */ }
    paint();
  };
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  night.addEventListener('change', paint);
  paint();
  (window.DK ??= {}).theme = theme;
})();
