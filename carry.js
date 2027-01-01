/* Dört Kese: kayıtları Claude'daki sürümden ana ekrandaki uygulamaya taşıyan kod.
   Yedek metni sıkıştırılıp harflere çevrilir; bağlantının # bölümünde ya da panoda taşınır. Tarayıcı # bölümünü sunucuya göndermez. */
(function (root) {
  'use strict';
  const LONGEST = 30000; // bağlantıya konan en uzun kod; daha uzunu panoyla taşınır

  function letters(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  const bytesOf = (code) => Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

  /* İlk harf biçimi söyler: z sıkıştırılmış, d düz (sıkıştırma bilmeyen eski tarayıcıda). */
  async function pack(text) {
    const bytes = new TextEncoder().encode(text);
    try { return 'z' + letters(await through(bytes, new CompressionStream('deflate-raw'))); } catch { return 'd' + letters(bytes); }
  }
  /* Yapıştırılan şey bağlantının tamamı, yalnız kodu ya da yedek dosyasının içi olabilir. Okunamayan ya da eksik gelen kod için ''. */
  async function unpack(given) {
    const s = String(given ?? '').trim();
    if (s.startsWith('{')) return s;
    const [, kind, code] = s.replace(/\s+/g, '').match(/(?:^|#k=|^k=)([zd])([\w-]{8,})$/) || [];
    if (!kind) return '';
    try {
      const bytes = bytesOf(code);
      return new TextDecoder('utf-8', { fatal: true }).decode(kind === 'z' ? await through(bytes, new DecompressionStream('deflate-raw')) : bytes);
    } catch { return ''; }
  }

  const api = { LONGEST, pack, unpack };
  (root.DK ??= {}).carry = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
