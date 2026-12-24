// Cihaza bağlı işler. Mağaza paketinde yalnız bu dosya yerel eklentilerle değiştirilir.
(function (kok) {
  const Tanima = kok.SpeechRecognition || kok.webkitSpeechRecognition;
  const mobil = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // Sözleri tanır. duy(metin) her ara sonuçta, bozuldu(neden) çalışamayacaksa çağrılır.
  class SozTanima {
    constructor(duy, bozuldu) { this.duy = duy; this.bozuldu = bozuldu; this.acik = false; }
    basla() {
      this.acik = true; this.hizliBitis = 0;
      const t = this.t = new Tanima();
      t.lang = 'tr-TR'; t.continuous = true; t.interimResults = true;
      t.onresult = e => {
        if (!this.acik || this.t !== t) return;
        this.hizliBitis = 0;
        let s = '';
        for (let i = Math.max(0, e.results.length - 3); i < e.results.length; i++) s += ' ' + e.results[i][0].transcript;
        this.duy(s);
      };
      t.onerror = e => {
        if (this.t !== t) return;
        if (['not-allowed', 'service-not-allowed', 'language-not-supported', 'audio-capture', 'network'].includes(e.error)) this.kir(e.error);
      };
      // Telefonlar her sessizlikte dinlemeyi keser: yeniden başlat
      t.onend = () => {
        if (!this.acik || this.t !== t) return;
        if (Date.now() - this.zaman < 700 && ++this.hizliBitis > 4) return this.kir('kesildi');
        setTimeout(() => { if (this.acik && this.t === t) this.dene(); }, 150);
      };
      this.dene();
    }
    dene() { this.zaman = Date.now(); try { this.t.start(); } catch { this.kir('baslamadi'); } }
    kir(neden) { if (this.acik) { this.dur(); this.bozuldu(neden); } }
    dur() { this.acik = false; const t = this.t; this.t = null; try { t && t.abort(); } catch {} }
  }

  // Ses düzeyini izler: konuşuyor mu, susuyor mu? İnternetsiz çalışır.
  class SesDuzeyi {
    constructor() { this.taban = 0.004; this.son = 0; }
    hazirla() { this.c = this.c || new (kok.AudioContext || kok.webkitAudioContext)(); this.c.resume(); }
    bagla(akis) {
      this.kopar();
      this.k = this.c.createMediaStreamSource(akis);
      this.a = this.c.createAnalyser(); this.a.fftSize = 1024;
      this.k.connect(this.a); this.v = new Float32Array(1024);
    }
    kopar() { if (this.k) this.k.disconnect(); this.k = this.a = null; }
    konusuyor(simdi) {
      if (!this.a) return false;
      this.a.getFloatTimeDomainData(this.v);
      let t = 0; for (const x of this.v) t += x * x;
      const g = Math.sqrt(t / this.v.length);
      // Taban gürültü: hızla iner, çok yavaş çıkar
      this.taban = g < this.taban ? this.taban * 0.9 + g * 0.1 : Math.min(this.taban * 1.0008 + 1e-7, 0.05);
      if (g > Math.max(0.008, this.taban * 3)) this.son = simdi;
      return simdi - this.son < 450;
    }
  }

  let kilit = null, kilitIste = false;
  async function ekranAcikKalsin(ac) {
    kilitIste = ac;
    try {
      if (ac && !kilit && navigator.wakeLock) {
        const k = await navigator.wakeLock.request('screen');
        if (!kilitIste) return void k.release();
        kilit = k; k.addEventListener('release', () => { if (kilit === k) kilit = null; });
      }
      if (!ac && kilit) { const k = kilit; kilit = null; await k.release(); }
    } catch {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && kilitIste) ekranAcikKalsin(true); });

  const Cihaz = {
    mobil, SozTanima, SesDuzeyi, ekranAcikKalsin,
    sozTanimaVar: !!Tanima,
    mikrofon: () => navigator.mediaDevices.getUserMedia({ audio: true }),
    kamera: yon => navigator.mediaDevices.getUserMedia({
      video: { facingMode: yon, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
    }),
    kayitTuru: () => !kok.MediaRecorder ? null :
      ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
        .find(t => MediaRecorder.isTypeSupported(t)) || null,
    paylasilir: d => !!(navigator.canShare && navigator.canShare({ files: [d] })),
    paylas: d => navigator.share({ files: [d] }),
    indir(d) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(d); a.download = d.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    },
  };
  kok.Cihaz = Cihaz;
})(globalThis);
