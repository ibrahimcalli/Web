/**
 * Modüller Ön Yüz Renderer — Canlı Destek, SSS, Rezervasyon formu (ek sorularla),
 * Ana sayfa "Öne Çıkan Ürünler" sıralaması.
 *
 * Classic script — window.api üzerinden çalışır. DOM hazır olunca başlar.
 */
(function () {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const fiyatGoster = (f, birim) => f ? (f.includes(birim || 'TL') ? f : f + ' ' + (birim || 'TL')) : 'Fiyat sorunuz';

  function bildirim(msg, tip = 'bilgi') {
    const el = document.createElement('div');
    el.className = `bildirim bil-${tip === 'hata' ? 'hata' : tip === 'basari' ? 'basari' : 'bilgi'}`;
    el.textContent = msg;
    const kont = document.getElementById('bil-kont');
    if (kont) { kont.appendChild(el); setTimeout(() => el.remove(), 3500); }
  }

  async function req(path, opts = {}) {
    const r = await window.api.request(path, opts);
    return r;
  }

  // ═══════════ CANLI DESTEK ═══════════
  function canliDestekKur() {
    const btn = document.getElementById('livedestek-btn');
    const panel = document.getElementById('livedestek-panel');
    if (!btn || !panel) return;
    btn.style.display = 'flex';
    btn.onclick = () => { panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex'; };
    const kapat = document.getElementById('livedestek-kapat');
    if (kapat) kapat.onclick = () => { panel.style.display = 'none'; };
    const gonder = document.getElementById('ld-gonder');
    if (gonder) gonder.onclick = async () => {
      const ad = document.getElementById('ld-ad').value;
      const email = document.getElementById('ld-email').value;
      const mesaj = document.getElementById('ld-mesaj').value;
      if (!mesaj.trim()) { bildirim('Mesaj giriniz', 'hata'); return; }
      try {
        await req('/api/modul/canli-destek', { method: 'POST', body: JSON.stringify({ ad, email, mesaj }) });
        document.getElementById('ld-mesaj').value = '';
        bildirim('Mesajınız alındı, teşekkürler!', 'basari');
        panel.style.display = 'none';
      } catch (e) { bildirim(e.message, 'hata'); }
    };
    // Açık mesaj sayacı
    try {
      req('/api/admin/canli-destek?durum=acik').then(d => {
        if (d && d.acik_sayi > 0) {
          const s = document.getElementById('livedestek-sayi');
          if (s) { s.textContent = d.acik_sayi; s.style.display = 'flex'; }
        }
      }).catch(() => {});
    } catch (e) {}
  }

  // ═══════════ ÖNE ÇIKAN ÜRÜNLER (ana sayfa sıralama) ═══════════
  async function onCikanYukle() {
    const kont = document.getElementById('on-cikan-kont');
    const grid = document.getElementById('on-cikan-grid');
    if (!kont || !grid) return;
    let liste = [];
    try { liste = await req('/api/modul/ana-sayfa/portfoyler') || []; } catch (e) {}
    if (!liste.length) return;
    kont.style.display = '';
    grid.innerHTML = '';
    liste.forEach(i => {
      const el = document.createElement('div');
      el.className = 'ilan-kart';
      const fotograf = (i.resimler && i.resimler.length)
        ? `<img src="${i.resimler[0]}" alt="${esc(i.baslik)}" loading="lazy">`
        : `<div class="ilan-kart-foto-bos">🏠<span>Fotoğraf yok</span></div>`;
      el.innerHTML = `
        <div class="ilan-kart-foto"><div class="ilan-serit"></div>${fotograf}
          <div class="ilan-etiket">${esc(i.alt_kategori||'')}</div></div>
        <div class="ilan-kart-bilgi">
          <div class="ilan-kart-kategori">${esc(i.ana_kategori||'')}</div>
          <div class="ilan-kart-baslik">${esc(i.baslik)}</div>
          <div class="ilan-kart-konum">📍 ${esc([i.mahalle,i.ilce].filter(Boolean).join(', '))}</div>
          <div class="ilan-kart-alt">
            <div class="ilan-kart-fiyat">${fiyatGoster(i.fiyat, i.para_birimi)}</div>
          </div>
        </div>`;
      el.style.cursor = 'pointer';
      el.onclick = async () => {
        try {
          const tam = await window.api.getPortfoy(i.id);
          if (tam && window.sayfaGit) window.sayfaGit('detay', tam);
          else if (window.sayfaGit) window.sayfaGit('detay', i);
        } catch (e) { if (window.sayfaGit) window.sayfaGit('detay', i); }
      };
      grid.appendChild(el);
    });
  }

  // ═══════════ SSS ═══════════
  async function sssYukle() {
    const kont = document.getElementById('sss-kont');
    const liste = document.getElementById('sss-liste');
    if (!kont || !liste) return;
    let data = { kategoriler: [], sorular: [] };
    try { data = await req('/api/modul/sss') || data; } catch (e) {}
    const sorular = (data.sorular || []).filter(s => s.aktif);
    if (!sorular.length) return;
    kont.style.display = '';
    const katMap = {};
    (data.kategoriler || []).forEach(k => katMap[k.id] = k.ad);
    liste.innerHTML = sorular.map(s => `
      <details style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:8px;margin-bottom:.5rem;overflow:hidden">
        <summary style="cursor:pointer;padding:.9rem 1.1rem;font-weight:600;font-size:.92rem;list-style:none;display:flex;justify-content:space-between;align-items:center">
          <span>${esc(s.soru)}</span>
          ${s.kategori_id ? `<span style="font-size:.7rem;color:var(--gri-metin);font-weight:400">${esc(katMap[s.kategori_id]||'')}</span>` : ''}
        </summary>
        <div style="padding:0 1.1rem 1rem;font-size:.88rem;color:var(--toprak);white-space:pre-wrap">${esc(s.cevap||'')}</div>
      </details>`).join('');
  }

  // ═══════════ REZERVASYON FORMU (ek sorularla) ═══════════
  async function rezervasyonYukle() {
    const kont = document.getElementById('rezervasyon-kont');
    const form = document.getElementById('rezervasyon-form');
    if (!kont || !form) return;
    let sorular = [];
    try { sorular = await req('/api/modul/ek-sorular') || []; } catch (e) {}
    kont.style.display = '';
    const alanUret = (s) => {
      const z = s.zorunlu ? ' required' : '';
      const sec = (s.secenekler || []).map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('');
      switch (s.tip) {
        case 'textarea': return `<textarea class="form-girdi" id="rz-soru-${s.id}" rows="2"${z}></textarea>`;
        case 'telefon': return `<input class="form-girdi" id="rz-soru-${s.id}" type="tel"${z}>`;
        case 'email': return `<input class="form-girdi" id="rz-soru-${s.id}" type="email"${z}>`;
        case 'select': return `<select class="form-girdi" id="rz-soru-${s.id}"${z}><option value="">Seçiniz...</option>${sec}</select>`;
        case 'checkbox': return `<label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="rz-soru-${s.id}"${z}> Evet</label>`;
        case 'tarih': return `<input class="form-girdi" id="rz-soru-${s.id}" type="date"${z}>`;
        default: return `<input class="form-girdi" id="rz-soru-${s.id}"${z}>`;
      }
    };
    form.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem">
        <div class="form-grup"><label class="form-etiket">Ad Soyad *</label><input class="form-girdi" id="rz-ad"></div>
        <div class="form-grup"><label class="form-etiket">Telefon *</label><input class="form-girdi" id="rz-tel" type="tel"></div>
        <div class="form-grup"><label class="form-etiket">E-posta</label><input class="form-girdi" id="rz-email" type="email"></div>
        <div class="form-grup"><label class="form-etiket">Tercih Tarihi</label><input class="form-girdi" id="rz-tarih" type="date"></div>
        <div class="form-grup"><label class="form-etiket">Saat</label><input class="form-girdi" id="rz-saat" type="time"></div>
        <div class="form-grup"><label class="form-etiket">Kişi Sayısı</label><input class="form-girdi" id="rz-kisi" type="number" min="1"></div>
      </div>
      ${sorular.map(s => `<div class="form-grup" style="margin-top:.75rem"><label class="form-etiket">${esc(s.soru)}${s.zorunlu?' *':''}</label>${alanUret(s)}</div>`).join('')}
      <div class="form-grup" style="margin-top:.75rem"><label class="form-etiket">Mesajınız</label><textarea class="form-girdi" id="rz-mesaj" rows="3"></textarea></div>
      <button class="btn btn-kirm btn-lg" id="rz-gonder" style="width:100%;margin-top:1rem">Rezervasyon Talep Et</button>
      <div id="rz-sonuc" style="margin-top:.75rem"></div>`;
    const gonder = document.getElementById('rz-gonder');
    gonder.onclick = async () => {
      const ad = document.getElementById('rz-ad').value;
      const tel = document.getElementById('rz-tel').value;
      if (!ad.trim() || !tel.trim()) { bildirim('Ad soyad ve telefon zorunlu', 'hata'); return; }
      const sonuc = document.getElementById('rz-sonuc');
      sonuc.innerHTML = '<div class="yukleniyor"><div class="spinner"></div></div>';
      const data = {
        ad_soyad: ad, telefon: tel, email: document.getElementById('rz-email').value,
        tarih: document.getElementById('rz-tarih').value, saat: document.getElementById('rz-saat').value,
        kisi: document.getElementById('rz-kisi').value, mesaj: document.getElementById('rz-mesaj').value,
        tip: 'genel',
      };
      try {
        await req('/api/modul/rezervasyonlar', { method: 'POST', body: JSON.stringify(data) });
        sonuc.innerHTML = '<div style="padding:.75rem;border-radius:6px;background:var(--zeytun-a);color:var(--zeytun);font-weight:600">✅ Rezervasyon talebiniz alındı! Size en kısa sürede dönüş yapacağız.</div>';
        form.querySelectorAll('input,textarea').forEach(e => { if (e.id !== 'rz-kisi') e.value = ''; });
        gonder.disabled = true;
      } catch (e) {
        sonuc.innerHTML = `<div class="hata">${esc(e.message)}</div>`;
      }
    };
  }

  // ═══════════ Başlat ═══════════
  function baslat() {
    canliDestekKur();
    onCikanYukle();
    sssYukle();
    rezervasyonYukle();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', baslat);
  } else {
    baslat();
  }
})();