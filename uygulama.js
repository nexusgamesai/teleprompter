(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { sade, Takipci } = Takip;
  const sinirla = (x, a, b) => Math.min(b, Math.max(a, x));

  /* ---------- Saklama ---------- */
  const oku = (ad, y) => { try { return JSON.parse(localStorage.getItem('suflor.' + ad)) ?? y; } catch { return y; } };
  const yaz = (ad, d) => { try { localStorage.setItem('suflor.' + ad, JSON.stringify(d)); return true; } catch { return false; } };

  const buyuk = Math.min(screen.width, screen.height) >= 600;
  const ayar = Object.assign({
    duzen: 'kamera', akis: 'sabit', hiz: 130, geriSayim: 3, renk: 'beyaz', yon: 'user', alan: 45, genislik: 90,
    // Yazı boyutu, çizgi yeri ve ayna her çekim biçimi için ayrı hatırlanır
    kamera: { boyut: buyuk ? 44 : 28, cizgi: 40, ayna: 'yok' },
    yazi: { boyut: buyuk ? 72 : 44, cizgi: 35, ayna: 'yok' },
    cam: { boyut: buyuk ? 72 : 44, cizgi: 45, ayna: 'yatay' },
  }, oku('ayar', {}));
  const DUZENE_BAGLI = ['boyut', 'cizgi', 'ayna'];
  const al = a => DUZENE_BAGLI.includes(a) ? ayar[ayar.duzen][a] : ayar[a];
  function koy(a, d) { (DUZENE_BAGLI.includes(a) ? ayar[ayar.duzen] : ayar)[a] = d; yaz('ayar', ayar); }

  /* ---------- Metin ekranı ---------- */
  const ORNEK = 'Merhaba! Bu bir deneme metni.\n\nSuflörü aç. Bu cihazla çekiyorsan kırmızı düğme kaydı başlatır, Prova kayıt yapmadan akıtır. Yazılar, kenardaki sarı işaretlere geldikçe oku.\n\nÇok hızlı gelirse eksiye, yavaş gelirse artıya bas. Durdurmak için ekrana dokun. Parmağınla metni ileri geri de kaydırabilirsin.\n\nHazır olunca bu yazıyı sil ve kendi metnini yapıştır. İyi çekimler!';
  let metinler = oku('metinler', null);
  if (!Array.isArray(metinler) || !metinler.length) metinler = [{ id: 1, m: ORNEK }];
  let secili = metinler.find(x => x.id === oku('secili', 0)) || metinler[0];

  const baslik = m => m.trim().split('\n')[0].slice(0, 40) || 'Boş metin';
  const sayi = m => (m.match(/\S*[\p{L}\p{N}]\S*/gu) || []).length;
  const sure = sn => `${Math.floor(sn / 60)}:${String(Math.floor(sn % 60)).padStart(2, '0')}`;

  function listele() {
    $('metinSec').replaceChildren(...metinler.map(x => new Option(baslik(x.m), x.id, false, x === secili)));
  }
  function sayimYaz() {
    const n = sayi(secili.m);
    $('sayim').textContent = n ? `${n} kelime, yaklaşık ${sure(n / ayar.hiz * 60)}` : '';
    $('ac').disabled = !n;
  }
  function metniKaydet() {
    const oldu = yaz('metinler', metinler) && yaz('secili', secili.id);
    if (!oldu) $('sayim').textContent = 'Yer kalmadı, metin saklanamadı';
  }
  function goster(x) { secili = x; $('metin').value = x.m; listele(); sayimYaz(); metniKaydet(); }
  function metniDegistir(m) { secili.m = m; listele(); sayimYaz(); metniKaydet(); }
  function yeni(m = '') {
    if (secili.m.trim()) { const x = { id: Date.now(), m }; metinler.unshift(x); goster(x); }
    else { secili.m = m; goster(secili); }
  }
  $('metin').oninput = e => metniDegistir(e.target.value);
  $('metinSec').onchange = e => goster(metinler.find(x => x.id === +e.target.value));
  $('yeniMetin').onclick = () => { yeni(); $('metin').focus(); };
  $('metinSil').onclick = () => {
    if (secili.m.trim() && !confirm(`“${baslik(secili.m)}” silinsin mi? Geri alınamaz.`)) return;
    metinler = metinler.filter(x => x !== secili);
    if (!metinler.length) metinler = [{ id: Date.now(), m: '' }];
    goster(metinler[0]);
  };
  $('yapistir').onclick = async () => {
    try {
      const p = await navigator.clipboard.readText();
      if (!p) return;
      const t = $('metin'); t.setRangeText(p, t.selectionStart, t.selectionEnd, 'end');
      metniDegistir(t.value);
    } catch { $('metin').focus(); alert('Metin kutusuna basılı tut, çıkan menüden Yapıştır’ı seç.'); }
  };
  $('dosyaAc').onclick = () => $('dosya').click();
  $('dosya').onchange = async e => {
    const d = e.target.files[0]; e.target.value = '';
    if (!d) return;
    try { yeni(await dosyaOku(d)); }
    catch { alert('Bu dosya açılamadı. Düz metin (.txt) veya Word (.docx) dosyası seç.'); }
  };

  async function dosyaOku(d) {
    const b = new Uint8Array(await d.arrayBuffer());
    if (b[0] === 0x50 && b[1] === 0x4b) return docxOku(b);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
    if (b.subarray(0, 4000).includes(0)) throw new Error('metin değil');
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
    catch { return new TextDecoder('windows-1254').decode(b); } // eski Türkçe dosyalar
  }
  async function docxOku(b) {
    const v = new DataView(b.buffer), ad = new TextDecoder();
    let s = b.length - 22; while (s >= 0 && v.getUint32(s, true) !== 0x06054b50) s--;
    if (s < 0) throw new Error('zip değil');
    let k = v.getUint32(s + 16, true);
    for (let n = v.getUint16(s + 10, true); n--;) {
      const adU = v.getUint16(k + 28, true), boy = v.getUint32(k + 20, true), yer = v.getUint32(k + 42, true);
      if (ad.decode(b.subarray(k + 46, k + 46 + adU)) === 'word/document.xml') {
        const bas = yer + 30 + v.getUint16(yer + 26, true) + v.getUint16(yer + 28, true);
        let ham = new Blob([b.subarray(bas, bas + boy)]);
        if (v.getUint16(k + 10, true) === 8) ham = await new Response(ham.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
        const x = new DOMParser().parseFromString(await ham.text(), 'application/xml');
        return [...x.getElementsByTagName('w:p')].map(p => [...p.getElementsByTagName('*')].map(e =>
          e.nodeName === 'w:t' ? e.textContent : e.nodeName === 'w:br' ? '\n' : e.nodeName === 'w:tab' ? ' ' : '').join('')).join('\n');
      }
      k += 46 + adU + v.getUint16(k + 30, true) + v.getUint16(k + 32, true);
    }
    throw new Error('Word belgesi değil');
  }

  // Telefonda kamera ve söz tanıma mikrofonu aynı anda kullanamaz: kamerada ses düzeyi izlenir
  const sozMu = () => Cihaz.sozTanimaVar && !(ayar.duzen === 'kamera' && Cihaz.mobil);
  function secimleriYaz() {
    for (const a of ['duzen', 'akis']) document.querySelector(`[name=${a}][value=${ayar[a]}]`).checked = true;
    $('sesAciklama').textContent = sozMu() ? 'Okuduğun kelimeyi takip eder' : 'Konuşunca akar, susunca bekler';
  }
  for (const r of document.querySelectorAll('.secim input')) r.onchange = () => { koy(r.name, r.value); secimleriYaz(); };

  /* ---------- Suflör ---------- */
  const S = $('suflor'), akan = $('akan');
  let kelimeler = [], tepeler = [], yukseklik = 0, konum = 0, hizAn = 0, cizgiY = 0;
  let akiyor = false, sayiyor = 0, sonKare = 0, takipci = null, soz = null, sozlu = false, sozDuydu = 0, mikrofon = null;
  let akis = null, kaydedici = null, parcalar = [], kayitBas = 0, sonDosya = null, acilis = 0;
  const duzey = new Cihaz.SesDuzeyi();

  let durumZ;
  function durum(m, ms = 2600) {
    $('durum').textContent = m; $('durum').classList.add('gor');
    clearTimeout(durumZ); durumZ = setTimeout(() => $('durum').classList.remove('gor'), ms);
  }

  function metniKur() {
    kelimeler = [];
    akan.replaceChildren(...secili.m.trim().split(/\r?\n/).map(satir => {
      const p = document.createElement('p');
      for (const k of satir.split(/\s+/).filter(Boolean)) {
        const i = document.createElement('i'); i.textContent = k;
        p.append(i, ' '); kelimeler.push(i);
      }
      return p;
    }));
    takipci = new Takipci(kelimeler.map(i => sade(i.textContent)));
  }

  // Yerleşim değişince (döndürme, yazı boyutu) okunan kelime çizgide kalır
  function yerlestir() {
    if (S.hidden) return;
    const capa = tepeler.length && konum > 0 ? kelimeAra(konum) : -1;
    const kameraMi = ayar.duzen === 'kamera';
    S.classList.toggle('kamerali', kameraMi);
    S.classList.toggle('sari', ayar.renk === 'sari');
    S.classList.toggle('sesli', ayar.akis === 'ses');
    const alanY = innerHeight * (kameraMi ? ayar.alan / 100 : 1);
    $('sahne').style.height = alanY + 'px';
    cizgiY = alanY * al('cizgi') / 100;
    akan.style.fontSize = al('boyut') + 'px';
    akan.style.width = `min(${ayar.genislik}%, calc(100% - 44px))`;
    akan.style.marginLeft = -akan.offsetWidth / 2 + 'px';
    const ayna = al('ayna');
    $('sahne').style.transform = $('sayac').style.transform = ayna === 'yatay' ? 'scaleX(-1)' : ayna === 'dikey' ? 'scaleY(-1)' : '';
    $('cizgi').style.top = (ayna === 'dikey' ? alanY - cizgiY : cizgiY) + 'px';
    yukseklik = akan.offsetHeight;
    tepeler = kelimeler.map(i => i.offsetTop + i.offsetHeight / 2);
    if (capa >= 0) konum = tepeler[capa];
    ciz();
    ayarlariYaz();
  }
  function kelimeAra(y) { // çizgideki satırın ilk kelimesi
    const yari = al('boyut') * 0.69;
    const i = tepeler.findIndex(t => t >= y - yari);
    return i < 0 ? tepeler.length - 1 : i;
  }
  const ilkKonum = () => tepeler[0] || 0;
  function ciz() { akan.style.transform = `translate3d(0,${cizgiY - konum}px,0)`; }
  function okunduYaz() {
    if (ayar.akis !== 'ses') return;
    const yer = sozlu ? takipci.yer : -1;
    kelimeler.forEach((i, n) => i.classList.toggle('okundu', n <= yer));
  }

  function kare(simdi) {
    if (S.hidden) return;
    requestAnimationFrame(kare);
    const dt = Math.min(0.1, (simdi - sonKare) / 1000); sonKare = simdi;
    if (kaydedici) $('kayitSure').textContent = sure((Date.now() - kayitBas) / 1000);
    if (!akiyor || parmak) return;
    if (sozlu) {
      const hedef = tepeler[Math.min(takipci.yer + 1, tepeler.length - 1)] ?? 0;
      konum += (hedef - konum) * (1 - Math.exp(-dt * 3.5));
      if (Date.now() - sozDuydu > 15000 && sozDuydu) sozdenDuzeye('Sözlerini duyamıyorum, sesine göre akıtıyorum');
    } else {
      const tam = yukseklik / (kelimeler.length / ayar.hiz * 60);
      const istenen = ayar.akis === 'ses' && !duzey.konusuyor(simdi) ? 0 : tam;
      hizAn += (istenen - hizAn) * (1 - Math.exp(-dt * 7));
      konum += hizAn * dt;
      const son = tepeler.at(-1) || 0;
      if (konum >= son + al('boyut')) { konum = son + al('boyut'); durdur(); durum(kaydedici ? 'Metin bitti. Kaydı kırmızı düğmeyle bitir' : 'Metin bitti'); }
    }
    ciz();
  }

  /* Akışı başlatma ve durdurma */
  async function baslat() {
    if (akiyor || sayiyor) return iptal();
    ayarlarKapat();
    if (konum >= (tepeler.at(-1) || 0)) basaAl();
    if (ayar.akis === 'ses') duzey.hazirla(); // iOS: dokunuş anında açılmalı
    const no = acilis;
    if (!await geriSay()) return;
    if (no !== acilis) return;
    akiyor = true; hizAn = 0; durumYaz();
    if (ayar.akis === 'ses') await dinle();
  }
  function iptal() { if (sayiyor) { sayiyor = 0; $('sayac').hidden = true; durumYaz(); } else durdur(); }
  function durdur() {
    akiyor = false; dinlemeyiBirak(); durumYaz();
  }
  async function geriSay() {
    const no = sayiyor = Date.now() + Math.random();
    durumYaz();
    for (let n = +ayar.geriSayim; n > 0; n--) {
      $('sayac').textContent = n; $('sayac').hidden = false;
      await new Promise(r => setTimeout(r, 1000));
      if (sayiyor !== no) return false;
    }
    $('sayac').hidden = true; sayiyor = 0;
    return true;
  }
  function durumYaz() {
    S.classList.toggle('akiyor', akiyor || !!sayiyor);
    $('oynat').textContent = akiyor || sayiyor ? 'Duraklat' : ayar.duzen === 'kamera' && !kaydedici ? 'Prova' : 'Başlat';
    $('kayit').hidden = ayar.duzen !== 'kamera' || !akis;
    $('kayit').classList.toggle('suruyor', !!kaydedici);
    $('kayit').setAttribute('aria-label', kaydedici ? 'Kaydı bitir' : 'Kaydı başlat');
    $('kayitBilgi').hidden = !kaydedici;
    $('geri').disabled = !!kaydedici;
    okunduYaz();
  }

  async function dinle() {
    if (sozMu()) {
      sozlu = true; sozDuydu = Date.now();
      takipci.git(kelimeAra(konum) - 1);
      soz = new Cihaz.SozTanima(s => {
        sozDuydu = Date.now();
        const once = takipci.yer; if (takipci.duy(s) !== once) okunduYaz();
      }, () => sozdenDuzeye('Söz tanıma çalışmadı, sesine göre akıtıyorum'));
      soz.basla();
    } else await duzeyDinle();
  }
  function sozdenDuzeye(neden) {
    if (soz) soz.dur();
    soz = null; sozlu = false; hizAn = 0; durum(neden, 4000); okunduYaz(); duzeyDinle();
  }
  async function duzeyDinle() {
    try {
      if (!akis) {
        const m = await Cihaz.mikrofon();
        if (!akiyor) return m.getTracks().forEach(t => t.stop());
        mikrofon = m;
      }
      duzey.hazirla(); duzey.bagla(akis || mikrofon);
    } catch { durdur(); durum('Mikrofona izin verilmedi. Tarayıcı ayarından izin ver ya da sabit hızı seç', 5000); }
  }
  function dinlemeyiBirak() {
    if (soz) soz.dur();
    soz = null; sozlu = false; duzey.kopar();
    if (mikrofon) mikrofon.getTracks().forEach(t => t.stop());
    mikrofon = null;
  }

  function basaAl() { konum = ilkKonum(); hizAn = 0; takipci.git(-1); okunduYaz(); ciz(); }
  function atla(px) {
    konum = sinirla(konum + px, ilkKonum(), tepeler.at(-1) || 0);
    if (sozlu) { takipci.git(kelimeAra(konum) - 1); okunduYaz(); }
    ciz();
  }
  function hizla(d) { koy('hiz', sinirla(ayar.hiz + d, 40, 300)); ayarlariYaz(); durum(`Dakikada ${ayar.hiz} kelime`, 900); }

  /* Dokunma: dokun = başlat/duraklat, sürükle = metni kaydır */
  let parmak = null;
  $('sahne').onpointerdown = e => { parmak = { y: e.clientY, bas: e.clientY, k: 0 }; $('sahne').setPointerCapture(e.pointerId); };
  $('sahne').onpointermove = e => {
    if (!parmak) return;
    if (Math.abs(e.clientY - parmak.bas) > 9) parmak.k = 1;
    if (parmak.k) atla((parmak.y - e.clientY) * (al('ayna') === 'dikey' ? -1 : 1));
    parmak.y = e.clientY;
  };
  $('sahne').onpointerup = () => {
    const p = parmak; parmak = null;
    if (!p || p.k) return;
    if (!$('ayarlar').hidden) return ayarlarKapat();
    baslat();
  };
  $('sahne').onpointercancel = () => { parmak = null; };
  $('sahne').onwheel = e => atla(e.deltaY);

  /* Kamera ve kayıt */
  async function kameraAc() {
    kameraKapat();
    const no = acilis;
    if (!navigator.mediaDevices) return durum('Kamera için sayfa güvenli (https) adresten açılmalı', 6000);
    try {
      const a = await Cihaz.kamera(ayar.yon);
      if (no !== acilis) return a.getTracks().forEach(t => t.stop());
      akis = a;
      $('kamera').srcObject = a;
      $('kamera').classList.toggle('on', ayar.yon === 'user');
      a.getVideoTracks()[0].onended = () => { if (akis === a) { kayitBitir(); durum('Kamera kapandı', 4000); } };
    } catch (h) {
      if (no !== acilis) return;
      durum(h.name === 'NotAllowedError' ? 'Kameraya izin verilmedi. Tarayıcı ayarından kamera ve mikrofona izin ver'
        : 'Kamera açılamadı. Başka bir uygulama kullanıyor olabilir', 7000);
    }
    durumYaz();
  }
  function kameraKapat() {
    if (akis) akis.getTracks().forEach(t => t.stop());
    akis = null; $('kamera').srcObject = null;
  }
  async function kayitDugmesi() {
    if (kaydedici) return kayitBitir();
    if (sayiyor) return iptal();
    if (akiyor) durdur();
    const tur = Cihaz.kayitTuru();
    if (!tur) return durum('Bu tarayıcı video kaydedemiyor. Tarayıcını güncelle', 5000);
    ayarlarKapat(); basaAl();
    if (ayar.akis === 'ses') duzey.hazirla();
    const no = acilis;
    if (!await geriSay() || no !== acilis || !akis) return;
    parcalar = [];
    let k;
    try {
      k = new MediaRecorder(akis, { mimeType: tur, videoBitsPerSecond: 8e6, audioBitsPerSecond: 128000 });
      k.ondataavailable = e => { if (e.data.size) parcalar.push(e.data); };
      k.onstop = () => kayitHazir(k.mimeType || tur);
      k.onerror = () => kayitBitir();
      k.start(1000);
    } catch { durumYaz(); return durum('Kayıt başlatılamadı', 4000); }
    kaydedici = k; kayitBas = Date.now();
    akiyor = true; hizAn = 0; durumYaz();
    if (ayar.akis === 'ses') await dinle();
  }
  function kayitBitir() {
    const k = kaydedici; if (!k) return;
    kaydedici = null; durdur();
    if (k.state !== 'inactive') k.stop();
  }
  function kayitHazir(tur) {
    kaydedici = null;
    const b = new Blob(parcalar, { type: tur.split(';')[0] }); parcalar = [];
    if (!b.size) { durumYaz(); return durum('Kayıt boş çıktı, yeniden dene', 4000); }
    const z = new Date(), iki = n => String(n).padStart(2, '0');
    const ad = `suflor-${z.getFullYear()}-${iki(z.getMonth() + 1)}-${iki(z.getDate())}-${iki(z.getHours())}${iki(z.getMinutes())}${iki(z.getSeconds())}`;
    sonDosya = new File([b], ad + (b.type.includes('mp4') ? '.mp4' : '.webm'), { type: b.type });
    sonDosya.alindi = false;
    kapat();
    $('yazEkrani').hidden = true; $('sonuc').hidden = false;
    $('sonucVideo').src = URL.createObjectURL(sonDosya);
    $('sonucBilgi').textContent = `${sure((Date.now() - kayitBas) / 1000)} uzunlukta, ${(b.size / 1e6).toFixed(1).replace('.', ',')} MB. Bu sayfadan çıkmadan kaydet.`;
    $('paylas').hidden = !Cihaz.paylasilir(sonDosya);
    $('indir').className = $('paylas').hidden ? 'ana' : 'ikincil';
  }
  $('paylas').onclick = async () => {
    try { await Cihaz.paylas(sonDosya); sonDosya.alindi = true; }
    catch (h) { if (h.name !== 'AbortError') { $('sonucBilgi').textContent = 'Paylaşım açılamadı. “Dosya olarak indir” düğmesini kullan.'; } }
  };
  $('indir').onclick = () => { Cihaz.indir(sonDosya); sonDosya.alindi = true; };
  $('tekrarCek').onclick = () => {
    if (!sonDosya.alindi && !confirm('Bu videoyu kaydetmedin. Yeniden çekersen silinir. Devam edilsin mi?')) return;
    URL.revokeObjectURL($('sonucVideo').src); $('sonucVideo').removeAttribute('src'); $('sonucVideo').load();
    sonDosya = null; $('sonuc').hidden = true; ac();
  };
  addEventListener('beforeunload', e => { if (kaydedici || (sonDosya && !sonDosya.alindi)) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || S.hidden) return;
    if (sayiyor) iptal();
    if (kaydedici) kayitBitir(); else if (akiyor) durdur();
  });

  /* Açma, kapama, ayarlar */
  function ac() {
    acilis++;
    $('yazEkrani').hidden = true; S.hidden = false;
    metniKur(); tepeler = []; konum = 0; yerlestir(); basaAl(); durumYaz();
    sonKare = performance.now(); requestAnimationFrame(kare);
    Cihaz.ekranAcikKalsin(true);
    if (ayar.duzen === 'kamera') kameraAc();
  }
  function kapat() {
    if (kaydedici) return;
    acilis++;
    if (sayiyor) iptal();
    durdur(); kameraKapat(); ayarlarKapat(); Cihaz.ekranAcikKalsin(false);
    if (document.fullscreenElement) document.exitFullscreen();
    S.hidden = true; $('yazEkrani').hidden = false; sayimYaz();
  }
  function ayarlarKapat() { $('ayarlar').hidden = true; }
  const tamVar = !!document.documentElement.requestFullscreen;
  function tamEkran() {
    if (!tamVar) return;
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
  }
  const BIRIM = { boyut: '', genislik: '%', cizgi: '%', alan: '%' };
  function ayarlariYaz() {
    $('hizYaz').textContent = `${ayar.hiz} kelime/dk`;
    for (const a in BIRIM) { const g = $('a_' + a); g.value = al(a); g.previousElementSibling.textContent = (BIRIM[a] ? '%' : '') + al(a); }
    for (const g of document.querySelectorAll('.grup[data-ayar]'))
      for (const b of g.children) { const s = String(al(g.dataset.ayar)) === b.value; b.classList.toggle('secili', s); b.setAttribute('aria-pressed', s); }
    $('alanSatiri').hidden = $('kameraSatiri').hidden = ayar.duzen !== 'kamera';
    $('tamSatiri').hidden = !tamVar;
  }
  for (const a in BIRIM) $('a_' + a).oninput = e => { koy(a, +e.target.value); yerlestir(); };
  for (const g of document.querySelectorAll('.grup[data-ayar]')) g.onclick = e => {
    if (e.target.tagName !== 'BUTTON') return;
    const a = g.dataset.ayar;
    if (a === 'yon' && kaydedici) return durum('Kayıt sürerken kamera değişmez');
    koy(a, e.target.value); yerlestir();
    if (a === 'yon') kameraAc();
  };
  $('ac').onclick = ac;
  $('geri').onclick = kapat;
  $('oynat').onclick = baslat;
  $('basaAl').onclick = basaAl;
  $('kayit').onclick = kayitDugmesi;
  $('hizAz').onclick = () => hizla(-10);
  $('hizCok').onclick = () => hizla(10);
  $('ayarAc').onclick = () => { $('ayarlar').hidden = !$('ayarlar').hidden; };
  $('ayarKapat').onclick = ayarlarKapat;
  $('tamEkran').onclick = tamEkran;

  addEventListener('keydown', e => {
    if (S.hidden || e.ctrlKey || e.altKey || e.metaKey) return;
    const satir = al('boyut') * 1.38;
    const is = {
      ' ': baslat, PageDown: baslat, ArrowUp: () => hizla(10), ArrowDown: () => hizla(-10),
      ArrowLeft: () => atla(-satir * 2), ArrowRight: () => atla(satir * 2), PageUp: () => atla(-satir * 4),
      '+': () => boyutla(4), '=': () => boyutla(4), '-': () => boyutla(-4),
      Home: basaAl, r: basaAl, k: () => { if (!$('kayit').hidden) kayitDugmesi(); }, f: tamEkran,
      m: () => { koy('ayna', al('ayna') === 'yok' ? 'yatay' : 'yok'); yerlestir(); },
      Escape: () => !$('ayarlar').hidden ? ayarlarKapat() : akiyor || sayiyor ? iptal() : kapat(),
    }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!is || (e.target.type === 'range' && e.key.startsWith('Arrow'))) return;
    e.preventDefault();
    if (!e.repeat || /Arrow|[-+=]/.test(e.key)) is();
  });
  function boyutla(d) { koy('boyut', sinirla(al('boyut') + d, 18, 140)); yerlestir(); }

  addEventListener('resize', yerlestir);
  goster(secili); secimleriYaz();
  if ('serviceWorker' in navigator && isSecureContext && !globalThis.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
