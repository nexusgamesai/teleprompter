// Konuşmayı metinle eşleştiren saf mantık (tarayıcıya bağlı değil, test/takip-test.mjs sınar).
(function (kok) {
  function sade(s) {
    return s.toLocaleLowerCase('tr').normalize('NFC')
      .replace(/[âàá]/g, 'a').replace(/[îíì]/g, 'i').replace(/[ûúù]/g, 'u')
      .replace(/['’`].*$/u, m => m.slice(1))
      .replace(/[^\p{L}\p{N}]/gu, '');
  }
  function kelimeler(metin) {
    return metin.split(/\s+/).map(sade).filter(Boolean);
  }
  function mesafe(a, b) {
    let onceki = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const satir = [i];
      for (let j = 1; j <= b.length; j++) {
        satir[j] = Math.min(onceki[j] + 1, satir[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      onceki = satir;
    }
    return onceki[b.length];
  }
  function benzer(a, b) {
    if (a === b) return 1;
    const u = Math.max(a.length, b.length);
    if (u < 4) return 0;
    const o = 1 - mesafe(a, b) / u;
    return o >= 0.65 ? o : 0;
  }

  class Takipci {
    // metinKelimeleri: ekrandaki sıra ile sadeleştirilmiş kelimeler (boş olabilir: "—" gibi)
    constructor(metinKelimeleri) {
      this.m = metinKelimeleri;
      this.yer = -1; // en son okunan kelime
      this.sonKuyruk = '';
    }
    git(i) { this.yer = i; this.sonKuyruk = ''; }

    // duyulan: tanıyıcının verdiği son sözler. Yeni yer döner.
    duy(duyulan) {
      const h = kelimeler(duyulan).slice(-6);
      const kuyruk = h.join(' ');
      if (!h.length || kuyruk === this.sonKuyruk) return this.yer;
      this.sonKuyruk = kuyruk;

      const bas = Math.max(0, this.yer - 40);
      const son = Math.min(this.m.length - 1, this.yer + 40);
      const p = []; // metin penceresi, boşlar atılmış
      for (let i = Math.max(0, bas - 8); i <= son; i++) if (this.m[i]) p.push(i);

      // Yerel hizalama: hücre = {puan, eşleşme}
      let ust = p.map(() => ({ s: 0, n: 0 }));
      let enIyi = null;
      for (let a = 0; a < h.length; a++) {
        const satir = [];
        for (let b = 0; b < p.length; b++) {
          const capraz = b ? ust[b - 1] : { s: 0, n: 0 };
          const o = benzer(h[a], this.m[p[b]]);
          let c = o ? { s: capraz.s + o, n: capraz.n + 1 } : { s: capraz.s - 0.5, n: capraz.n };
          if (ust[b].s - 0.4 > c.s) c = { s: ust[b].s - 0.4, n: ust[b].n };
          if (b && satir[b - 1].s - 0.4 > c.s) c = { s: satir[b - 1].s - 0.4, n: satir[b - 1].n };
          if (c.s <= 0) c = { s: 0, n: 0 };
          satir.push(c);
          // Duyulan son iki kelimeden biri burada eşleşmeli
          if (o && a >= h.length - 2 && p[b] >= bas) {
            const uzak = p[b] - this.yer;
            const gerekli = uzak < 0 ? 4 : uzak <= 3 ? 1 : uzak <= 10 ? 2 : 3;
            if (c.n < gerekli) continue;
            if (c.n === 1 && uzak > 1 && h[a].length < 4) continue;
            const puan = c.s - 0.03 * Math.abs(uzak) - (h.length - 1 - a) * 0.3;
            if (!enIyi || puan > enIyi.puan) enIyi = { puan, i: p[b] };
          }
        }
        ust = satir;
      }
      if (enIyi) this.yer = enIyi.i;
      return this.yer;
    }
  }
  kok.Takip = { sade, kelimeler, benzer, Takipci };
})(globalThis);
