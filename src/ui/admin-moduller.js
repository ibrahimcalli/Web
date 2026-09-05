/**
 * Admin Modüller Paneli — Rezervasyon, CRM, SSS, Canlı Destek, Ek Sorular,
 * İletme Bilgileri, Sayfa-Widget Atama, Ana Sayfa Düzeni, iyzico, E-Posta.
 */
(function () {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const safeJson = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
  function daAttr(fn, args, confirmMsg) {
    const a = esc(JSON.stringify(args === undefined ? [] : args));
    return `data-action="${esc(fn)}" data-action-args="${a}"${confirmMsg ? ` data-confirm="${esc(confirmMsg)}"` : ''}`;
  }
  function bildirim(msg, tip = 'bilgi') {
    const el = document.createElement('div');
    el.className = `bildirim bil-${tip === 'hata' ? 'hata' : tip === 'basari' ? 'basari' : 'bilgi'}`;
    el.textContent = msg;
    const kont = document.getElementById('bil-kont');
    if (kont) { kont.appendChild(el); setTimeout(() => el.remove(), 3500); }
  }
  const icEl = () => document.getElementById('admin-ic');
  const yukle = () => { const e = icEl(); if (e) e.innerHTML = '<div class="yukleniyor"><div class="spinner"></div></div>'; };
  const req = (p, o = {}) => window.api.request(p, o);
  const post = (p, d) => req(p, { method: 'POST', body: JSON.stringify(d || {}) });
  const put = (p, d) => req(p, { method: 'PUT', body: JSON.stringify(d || {}) });
  const del = (p) => req(p, { method: 'DELETE' });
  const patch = (p, d) => req(p, { method: 'PATCH', body: JSON.stringify(d || {}) });
  function alan(id, tip = 'value') {
    const e = document.getElementById(id);
    if (!e) return '';
    if (tip === 'checked') return e.checked ? 1 : 0;
    if (tip === 'int') return parseInt(e.value || '0', 10) || 0;
    return e.value || '';
  }

  // ═══════════ REZERVASYONLAR ═══════════
  window.adminRezervasyonlar = async function () {
    yukle();
    let list = [];
    try { list = await req('/api/admin/rezervasyonlar') || []; } catch (e) {}
    const renk = { 'Beklemede': '#FEF3C7;color:#92400E', 'Onaylandı': '#D1FAE5;color:#065F46', 'Reddedildi': '#FEE2E2;color:#991B1B', 'Tamamlandı': '#DBEAFE;color:#1E40AF', 'İptal': '#F3F4F6;color:#374151' };
    let html = `<div class="admin-baslik">📅 Rezervasyonlar <span style="font-size:.8rem;color:var(--gri-metin);font-weight:400">Toplam: ${list.length}</span></div>`;
    if (!list.length) html += '<div class="bos-durum"><div class="bos-ikon">📅</div><h3>Henüz rezervasyon yok</h3><p>Web üzerinden gelen rezervasyonlar burada görünür</p></div>';
    else {
      html += '<div class="tablo-kont"><table class="tablo"><thead><tr><th>No</th><th>Ad Soyad</th><th>İletişim</th><th>Tarih</th><th>Tip</th><th>Durum</th><th></th></tr></thead><tbody>';
      list.forEach(r => {
        html += `<tr><td><code style="font-size:.72rem">${esc(r.rezervasyon_no)}</code></td>
          <td><strong style="font-size:.85rem">${esc(r.ad_soyad)}</strong>${r.portfoy_baslik ? `<div style="font-size:.72rem;color:var(--gri-metin)">🏠 ${esc(r.portfoy_baslik)}</div>` : ''}</td>
          <td style="font-size:.78rem">${esc(r.telefon||'')}<br>${esc(r.email||'')}</td>
          <td style="font-size:.8rem">${esc(r.tarih||'')} ${esc(r.saat||'')}${r.kisi?`<br>👤 ${esc(r.kisi)}`:''}</td>
          <td><span style="font-size:.74rem;background:var(--krem);padding:.15rem .5rem;border-radius:4px">${esc(r.tip)}</span></td>
          <td><span class="durum-pill" style="background:${renk[r.durum]||'var(--krem)'}">${esc(r.durum)}</span></td>
          <td><div class="tablo-eylemler">
            <button class="btn btn-sm btn-cik" ${daAttr('adminRezervasyonDetay',[r.id])}>👁</button>
            <button class="btn btn-hat btn-sm" ${daAttr('adminRezervasyonSil',[r.id],'Rezervasyon silinsin mi?')}>🗑</button>
          </div></td></tr>`;
      });
      html += '</tbody></table></div>';
    }
    icEl().innerHTML = html;
  };
  window.adminRezervasyonSil = async function (id) {
    try { await del('/api/admin/rezervasyonlar/' + id); bildirim('Rezervasyon silindi','basari'); adminRezervasyonlar(); } catch (e) { bildirim(e.message,'hata'); }
  };
  window.adminRezervasyonDetay = async function (id) {
    yukle();
    let r = null;
    try { r = await req('/api/admin/rezervasyonlar/' + id); } catch (e) { bildirim(e.message,'hata'); return; }
    const durumlar = ['Beklemede','Onaylandı','Reddedildi','Tamamlandı','İptal'];
    const bilgi = (et, deger) => `<div class="form-grup"><label class="form-etiket">${et}</label><div style="font-size:.9rem;background:var(--krem);padding:.55rem .75rem;border-radius:6px">${esc(deger||'—')}</div></div>`;
    icEl().innerHTML = `<div class="admin-baslik" style="display:flex;align-items:center;gap:.75rem">
        <button class="btn btn-sm btn-ntr" ${daAttr('adminRezervasyonlar',[])}>← Geri</button><span>Rezervasyon #${esc(r.rezervasyon_no)}</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;max-width:800px">
        <div>${bilgi('Ad Soyad',r.ad_soyad)}${bilgi('Telefon',r.telefon)}${bilgi('E-posta',r.email)}${bilgi('Tarih',(r.tarih||'')+' '+(r.saat||''))}${bilgi('Kişi / Çocuk',(r.kisi||'')+(r.cocuk?' / '+r.cocuk:''))}</div>
        <div>
          <div class="form-grup"><label class="form-etiket">Durum</label><select class="form-girdi" id="rz-durum">${durumlar.map(d=>`<option value="${d}"${d===r.durum?' selected':''}>${d}</option>`).join('')}</select></div>
          ${bilgi('Tip',r.tip)}${bilgi('Oluşturma',r.olusturma)}
          <div class="form-grup"><label class="form-etiket">Mesaj</label><div style="font-size:.85rem;background:var(--krem);padding:.55rem .75rem;border-radius:6px;white-space:pre-wrap">${esc(r.mesaj||'—')}</div></div>
          <div class="form-grup"><label class="form-etiket">Cevap / Not</label><textarea class="form-girdi" id="rz-cevap" rows="3">${esc(r.cevap||'')}</textarea></div>
          <button class="btn btn-kirm btn-sm" style="margin-top:.5rem" ${daAttr('adminRezervasyonDurumKaydet',[r.id])}>💾 Kaydet</button>
        </div></div>`;
  };
  window.adminRezervasyonDurumKaydet = async function (id) {
    try {
      await patch('/api/admin/rezervasyonlar/' + id + '/durum', { durum: alan('rz-durum') });
      await put('/api/admin/rezervasyonlar/' + id, { cevap: alan('rz-cevap') });
      bildirim('Rezervasyon güncellendi','basari'); adminRezervasyonlar();
    } catch (e) { bildirim(e.message,'hata'); }
  };

  // ═══════════ CRM ═══════════
  window.adminCrm = async function (durum = '', arama = '') {
    yukle();
    let data = { musteriler: [], istatistik: {} };
    try {
      const qs = new URLSearchParams();
      if (durum) qs.set('durum', durum);
      if (arama) qs.set('arama', arama);
      data = await req('/api/admin/crm?' + qs.toString()) || data;
    } catch (e) {}
    const st = data.istatistik || {};
    const durumRenk = { 'Potansiyel':'#FEF3C7;color:#92400E','Müşteri':'#D1FAE5;color:#065F46','Kayıp':'#FEE2E2;color:#991B1B','Arşiv':'#F3F4F6;color:#374151' };
    let html = `<div class="admin-baslik">📇 CRM
      <button class="btn btn-kirm btn-sm" ${daAttr('adminCrmYeni',[])}>+ Yeni Müşteri</button>
      <button class="btn btn-sm btn-cik" ${daAttr('adminCrmHtmlIndir',[])}>⬇ HTML Çıktı</button></div>
      <div class="stat-grid">
        <div class="stat-kart"><div class="stat-sayi">${st.toplam||0}</div><div class="stat-etiket">Toplam</div></div>
        <div class="stat-kart"><div class="stat-sayi">${st.potansiyel||0}</div><div class="stat-etiket">Potansiyel</div></div>
        <div class="stat-kart z"><div class="stat-sayi">${st.musteri||0}</div><div class="stat-etiket">Müşteri</div></div>
        <div class="stat-kart k"><div class="stat-sayi">${st.kayip||0}</div><div class="stat-etiket">Kayıp</div></div>
      </div>
      <div style="display:flex;gap:.5rem;margin-bottom:.75rem;flex-wrap:wrap">
        <input class="form-girdi" id="crm-arama" placeholder="Ara..." style="max-width:260px" value="${esc(arama)}">
        <button class="btn btn-sm btn-ntr" ${daAttr('adminCrm',['', '__EL__'])}>Ara</button>
      </div>`;
    if (!data.musteriler.length) html += '<div class="bos-durum"><div class="bos-ikon">📇</div><h3>Müşteri yok</h3></div>';
    else {
      html += '<div class="tablo-kont"><table class="tablo"><thead><tr><th>Ad Soyad</th><th>İletişim</th><th>Kaynak</th><th>Durum</th><th>İlgilendiği</th><th></th></tr></thead><tbody>';
      data.musteriler.forEach(m => {
        html += `<tr><td><strong style="font-size:.85rem">${esc(m.ad_soyad)}</strong></td>
          <td style="font-size:.78rem">${esc(m.telefon||'')}<br>${esc(m.email||'')}</td>
          <td><span style="font-size:.74rem;background:var(--krem);padding:.15rem .5rem;border-radius:4px">${esc(m.kaynak)}</span></td>
          <td><span class="durum-pill" style="background:${durumRenk[m.durum]||'var(--krem)'}">${esc(m.durum)}</span></td>
          <td style="font-size:.78rem">${esc(m.ilgilenilen||'—')}</td>
          <td><div class="tablo-eylemler"><button class="btn btn-sm btn-cik" ${daAttr('adminCrmDetay',[m.id])}>👁</button>
          <button class="btn btn-hat btn-sm" ${daAttr('adminCrmSil',[m.id],'Müşteri silinsin mi?')}>🗑</button></div></td></tr>`;
      });
      html += '</tbody></table></div>';
    }
    icEl().innerHTML = html;
  };
  window.adminCrmSil = async function (id) { try { await del('/api/admin/crm/' + id); bildirim('Müşteri silindi','basari'); adminCrm(); } catch (e) { bildirim(e.message,'hata'); } };
  window.adminCrmYeni = function () { adminCrmDuzenle(null); };
  window.adminCrmDuzenle = async function (id) {
    yukle();
    let m = null;
    if (id) { try { m = await req('/api/admin/crm/' + id); } catch (e) {} }
    const d = m || {};
    const dlg = (et,idn,val) => `<div class="form-grup"><label class="form-etiket">${et}</label><input class="form-girdi" id="${idn}" value="${esc(val||'')}"></div>`;
    icEl().innerHTML = `<div class="admin-baslik" style="display:flex;align-items:center;gap:.75rem">
        <button class="btn btn-sm btn-ntr" ${daAttr('adminCrm',[])}>← Geri</button><span>${m?'Müşteri Düzenle':'Yeni Müşteri'}</span></div>
      <div style="max-width:620px;display:flex;flex-direction:column;gap:.9rem">
        <div class="form-grup"><label class="form-etiket">Ad Soyad *</label><input class="form-girdi" id="cm-ad" value="${esc(d.ad_soyad||'')}"></div>
        <div class="form-ikili">${dlg('Telefon','cm-telefon',d.telefon)}${dlg('E-posta','cm-email',d.email)}</div>
        <div class="form-ikili">
          <div class="form-grup"><label class="form-etiket">Kaynak</label><select class="form-girdi" id="cm-kaynak">${['web','telefon','referans','reklam','birebir','diğer'].map(k=>`<option value="${k}"${d.kaynak===k?' selected':''}>${k}</option>`).join('')}</select></div>
          <div class="form-grup"><label class="form-etiket">Durum</label><select class="form-girdi" id="cm-durum">${['Potansiyel','Müşteri','Kayıp','Arşiv'].map(k=>`<option value="${k}"${d.durum===k?' selected':''}>${k}</option>`).join('')}</select></div>
        </div>
        <div class="form-ikili">${dlg('İlgilendiği Mülk','cm-ilgi',d.ilgilenilen)}${dlg('Bütçe','cm-butce',d.butce)}</div>
        ${dlg('Bölge','cm-bolge',d.bolge)}
        <div class="form-grup"><label class="form-etiket">Notlar</label><textarea class="form-girdi" id="cm-notlar" rows="3">${esc(d.notlar||'')}</textarea></div>
        <button class="btn btn-kirm" ${daAttr('adminCrmKaydet',[id])}>💾 Kaydet</button>
      </div>`;
  };
  window.adminCrmKaydet = async function (id) {
    const data = { ad_soyad: alan('cm-ad'), telefon: alan('cm-telefon'), email: alan('cm-email'), kaynak: alan('cm-kaynak'), durum: alan('cm-durum'), ilgilenilen: alan('cm-ilgi'), butce: alan('cm-butce'), bolge: alan('cm-bolge'), notlar: alan('cm-notlar') };
    try { if (id) await put('/api/admin/crm/' + id, data); else await post('/api/admin/crm', data); bildirim('Müşteri kaydedildi','basari'); adminCrm(); } catch (e) { bildirim(e.message,'hata'); }
  };
  window.adminCrmDetay = async function (id) {
    yukle();
    let m = null;
    try { m = await req('/api/admin/crm/' + id); } catch (e) { return; }
    const iletisimler = m.iletisimler || [];
    const turIkon = { 'arama':'📞','email':'📧','toplanti':'🤝','not':'📝','sms':'📱','whatsapp':'💬' };
    icEl().innerHTML = `<div class="admin-baslik" style="display:flex;align-items:center;gap:.75rem">
        <button class="btn btn-sm btn-ntr" ${daAttr('adminCrm',[])}>← Geri</button>
        <button class="btn btn-sm btn-cik" ${daAttr('adminCrmDuzenle',[id])}>✏️ Düzenle</button><span>${esc(m.ad_soyad)}</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;max-width:800px">
        <div style="display:flex;flex-direction:column;gap:.6rem">
          <div style="font-weight:600">Bilgiler</div>
          <div style="font-size:.85rem">📞 ${esc(m.telefon||'—')}</div>
          <div style="font-size:.85rem">📧 ${esc(m.email||'—')}</div>
          <div style="font-size:.85rem">🔀 ${esc(m.kaynak||'—')} · <span class="durum-pill">${esc(m.durum)}</span></div>
          <div style="font-size:.85rem">🏠 ${esc(m.ilgilenilen||'—')}</div>
          <div style="font-size:.85rem">💰 ${esc(m.butce||'—')} · 📍 ${esc(m.bolge||'—')}</div>
          <div style="font-size:.85rem;white-space:pre-wrap">📝 ${esc(m.notlar||'')}</div>
          <div style="font-size:.75rem;color:var(--gri-metin)">Eklendi: ${esc(m.olusturma)}</div>
        </div>
        <div><div style="font-weight:600;margin-bottom:.5rem">Etkileşim Geçmişi</div>
          <div style="display:flex;flex-direction:column;gap:.4rem;margin-bottom:.75rem;max-height:240px;overflow:auto">
            ${iletisimler.length ? iletisimler.map(i=>`<div style="background:var(--krem);border:1px solid var(--kumtasi);border-radius:6px;padding:.5rem .7rem">
              <div style="font-size:.78rem;font-weight:600">${turIkon[i.tur]||'•'} ${esc(i.tur)} — ${esc(i.konu||'')} <span style="color:var(--gri-metin);font-weight:400">· ${esc(i.olusturma)}</span></div>
              <div style="font-size:.8rem;margin-top:.2rem;white-space:pre-wrap">${esc(i.icerik||'')}</div></div>`).join('') : '<div style="color:var(--gri-metin);font-size:.8rem">Henüz etkileşim yok</div>'}
          </div>
          <div class="form-grup"><label class="form-etiket">Yeni Etkileşim</label></div>
          <div style="display:flex;gap:.5rem;margin-bottom:.5rem">
            <select class="form-girdi" id="cm-ilet-tur" style="flex:1">${['not','arama','email','toplanti','sms','whatsapp'].map(t=>`<option value="${t}">${t}</option>`).join('')}</select>
            <input class="form-girdi" id="cm-ilet-konu" placeholder="Konu" style="flex:2">
          </div>
          <textarea class="form-girdi" id="cm-ilet-icerik" rows="2" placeholder="İçerik..."></textarea>
          <button class="btn btn-kirm btn-sm" style="margin-top:.5rem" ${daAttr('adminCrmIletisimEkle',[id])}>➕ Ekle</button>
        </div></div>`;
  };
  window.adminCrmIletisimEkle = async function (id) {
    try { await post('/api/admin/crm/' + id + '/iletisim', { tur: alan('cm-ilet-tur'), konu: alan('cm-ilet-konu'), icerik: alan('cm-ilet-icerik') }); bildirim('Etkileşim eklendi','basari'); adminCrmDetay(id); } catch (e) { bildirim(e.message,'hata'); }
  };
  window.adminCrmHtmlIndir = function () {
    fetch('/api/admin/crm/rapor/html', { headers: { Authorization: 'Bearer ' + window.api.getToken() } })
      .then(r => r.text()).then(html => {
        const blob = new Blob([html], { type: 'text/html' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'crm_rapor_' + new Date().toISOString().slice(0,10) + '.html';
        a.click(); URL.revokeObjectURL(a.href);
        bildirim('CRM HTML çıktısı indirildi','basari');
      }).catch(e => bildirim(e.message,'hata'));
  };

  // ═══════════ SSS ═══════════
  window.adminSss = async function () {
    yukle();
    let data = { kategoriler: [], sorular: [] };
    try { data = await req('/api/admin/sss') || data; } catch (e) {}
    const katMap = {};
    (data.kategoriler||[]).forEach(k => katMap[k.id] = k.ad);
    let html = `<div class="admin-baslik">❓ SSS (Sıkça Sorulan Sorular)
      <button class="btn btn-kirm btn-sm" ${daAttr('adminSssYeni',[])}>+ Yeni Soru</button>
      <button class="btn btn-sm btn-cik" ${daAttr('adminSssYeniKategori',[])}>+ Kategori</button></div>
      <div style="display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.75rem">${(data.kategoriler||[]).map(k=>`<span style="font-size:.78rem;background:var(--krem);border:1px solid var(--kumtasi);padding:.25rem .6rem;border-radius:20px">${esc(k.ad)} (${(data.sorular||[]).filter(s=>s.kategori_id===k.id).length})</span>`).join('')}</div>`;
    if (!(data.sorular||[]).length) html += '<div class="bos-durum"><div class="bos-ikon">❓</div><h3>Henüz soru yok</h3></div>';
    else {
      html += '<div class="tablo-kont"><table class="tablo"><thead><tr><th>Soru</th><th>Kategori</th><th>Aktif</th><th></th></tr></thead><tbody>';
      (data.sorular||[]).forEach(s => {
        html += `<tr><td><strong style="font-size:.85rem">${esc(s.soru)}</strong><div style="font-size:.76rem;color:var(--gri-metin);max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.cevap||'')}</div></td>
          <td><span style="font-size:.74rem;background:var(--krem);padding:.15rem .5rem;border-radius:4px">${esc(katMap[s.kategori_id]||'Genel')}</span></td>
          <td>${s.aktif?'✅':'❌'}</td>
          <td><div class="tablo-eylemler"><button class="btn btn-sm btn-cik" ${daAttr('adminSssDuzenle',[s.id])}>✏️</button>
          <button class="btn btn-hat btn-sm" ${daAttr('adminSssSil',[s.id],'Soru silinsin mi?')}>🗑</button></div></td></tr>`;
      });
      html += '</tbody></table></div>';
    }
    icEl().innerHTML = html;
  };
  window.adminSssSil = async function (id) { try { await del('/api/admin/sss/sorular/' + id); bildirim('Soru silindi','basari'); adminSss(); } catch (e) { bildirim(e.message,'hata'); } };
  window.adminSssYeni = function () { adminSssDuzenle(null); };
  window.adminSssYeniKategori = function () {
    const ad = prompt('Kategori adı:');
    if (!ad) return;
    post('/api/admin/sss/kategoriler', { ad }).then(() => { bildirim('Kategori eklendi','basari'); adminSss(); }).catch(e => bildirim(e.message,'hata'));
  };
  window.adminSssDuzenle = async function (id) {
    yukle();
    let s = null, data = { kategoriler: [] };
    try { data = await req('/api/admin/sss') || data; s = id ? (data.sorular||[]).find(x=>x.id===id) || null : null; } catch (e) {}
    const d = s || {};
    icEl().innerHTML = `<div class="admin-baslik" style="display:flex;align-items:center;gap:.75rem">
        <button class="btn btn-sm btn-ntr" ${daAttr('adminSss',[])}>← Geri</button><span>${id?'Soru Düzenle':'Yeni Soru'}</span></div>
      <div style="max-width:640px;display:flex;flex-direction:column;gap:.9rem">
        <div class="form-grup"><label class="form-etiket">Soru *</label><input class="form-girdi" id="ss-soru" value="${esc(d.soru||'')}"></div>
        <div class="form-grup"><label class="form-etiket">Cevap</label><textarea class="form-girdi" id="ss-cevap" rows="5">${esc(d.cevap||'')}</textarea></div>
        <div class="form-ikili">
          <div class="form-grup"><label class="form-etiket">Kategori</label><select class="form-girdi" id="ss-kat"><option value="">Genel</option>${(data.kategoriler||[]).map(k=>`<option value="${k.id}"${d.kategori_id===k.id?' selected':''}>${esc(k.ad)}</option>`).join('')}</select></div>
          <div class="form-grup"><label class="form-etiket">Sıra</label><input class="form-girdi" id="ss-sira" type="number" value="${d.sira||0}"></div>
        </div>
        <label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="ss-aktif" ${d.aktif===undefined||d.aktif?'checked':''}> Aktif</label>
        <button class="btn btn-kirm" ${daAttr('adminSssKaydet',[id])}>💾 Kaydet</button>
      </div>`;
  };
  window.adminSssKaydet = async function (id) {
    const data = { soru: alan('ss-soru'), cevap: alan('ss-cevap'), kategori_id: alan('ss-kat') ? parseInt(alan('ss-kat')) : null, sira: alan('ss-sira','int'), aktif: alan('ss-aktif','checked') };
    try { if (id) await put('/api/admin/sss/sorular/' + id, data); else await post('/api/admin/sss/sorular', data); bildirim('SSS kaydedildi','basari'); adminSss(); } catch (e) { bildirim(e.message,'hata'); }
  };

  // ═══════════ CANLI DESTEK ═══════════
  window.adminCanliDestek = async function () {
    yukle();
    let data = { mesajlar: [], acik_sayi: 0 };
    try { data = await req('/api/admin/canli-destek') || data; } catch (e) {}
    const renk = { 'acik':'#FEF3C7;color:#92400E','yanitlandi':'#D1FAE5;color:#065F46','kapali':'#F3F4F6;color:#374151' };
    let html = `<div class="admin-baslik">💬 Canlı Destek <span style="font-size:.8rem;color:var(--gri-metin);font-weight:400">${data.acik_sayi} açık mesaj</span></div>`;
    if (!(data.mesajlar||[]).length) html += '<div class="bos-durum"><div class="bos-ikon">💬</div><h3>Mesaj yok</h3></div>';
    else {
      html += '<div class="tablo-kont"><table class="tablo"><thead><tr><th>Gönderen</th><th>Mesaj</th><th>Durum</th><th></th></tr></thead><tbody>';
      (data.mesajlar||[]).forEach(x => {
        html += `<tr><td style="font-size:.82rem"><strong>${esc(x.ad||'Anonim')}</strong><div style="color:var(--gri-metin);font-size:.72rem">${esc(x.email||'')}<br>${esc(x.olusturma)}</div></td>
          <td style="font-size:.82rem;max-width:340px">${esc(x.mesaj)}${x.yanit?`<div style="color:var(--zeytun);margin-top:.3rem">↩ ${esc(x.yanit)}</div>`:''}</td>
          <td><span class="durum-pill" style="background:${renk[x.durum]||'var(--krem)'}">${esc(x.durum)}</span></td>
          <td><div class="tablo-eylemler">
            ${x.durum==='acik'?`<button class="btn btn-sm btn-yes" ${daAttr('adminCanliDestekYanit',[x.id])}>↩ Yanıtla</button>`:''}
            <button class="btn btn-sm btn-cik" ${daAttr('adminCanliDestekKapat',[x.id])}>✓ Kapat</button>
            <button class="btn btn-hat btn-sm" ${daAttr('adminCanliDestekSil',[x.id],'Mesaj silinsin mi?')}>🗑</button>
          </div></td></tr>`;
      });
      html += '</tbody></table></div>';
    }
    icEl().innerHTML = html;
  };
  window.adminCanliDestekSil = async function (id) { try { await del('/api/admin/canli-destek/' + id); bildirim('Mesaj silindi','basari'); adminCanliDestek(); } catch (e) { bildirim(e.message,'hata'); } };
  window.adminCanliDestekKapat = async function (id) { try { await patch('/api/admin/canli-destek/' + id + '/durum', { durum:'kapali' }); bildirim('Kapatıldı','basari'); adminCanliDestek(); } catch (e) { bildirim(e.message,'hata'); } };
  window.adminCanliDestekYanit = async function (id) {
    const yanit = prompt('Yanıt metni:');
    if (yanit === null) return;
    try { await post('/api/admin/canli-destek/' + id + '/yanit', { yanit }); bildirim('Yanıt gönderildi','basari'); adminCanliDestek(); } catch (e) { bildirim(e.message,'hata'); }
  };
  // ═══════════ EK SORULAR ═══════════
  window.adminEkSorular = async function () {
    yukle();
    let sorular = [], sayfalar = [];
    try { sorular = await req('/api/admin/ek-sorular') || []; } catch (e) {}
    try { sayfalar = await req('/api/admin/sayfalar') || []; } catch (e) {}
    const tipAd = { 'metin':'Metin','textarea':'Çok satır','telefon':'Telefon','email':'E-posta','select':'Seçim','checkbox':'Onay','tarih':'Tarih' };
    let html = `<div class="admin-baslik">📝 Ek Sorular (Özel Form Alanları)
      <button class="btn btn-kirm btn-sm" ${daAttr('adminEkSoruYeni',[])}>+ Yeni Soru</button></div>
      <div style="font-size:.8rem;color:var(--gri-metin);margin-bottom:.75rem">İletişim/rezervasyon formlarına eklenen sorular. Sayfalara atanabilir; atanmayanlar tüm sayfalarda görünür.</div>`;
    if (!sorular.length) html += '<div class="bos-durum"><div class="bos-ikon">📝</div><h3>Henüz ek soru yok</h3></div>';
    else {
      html += '<div class="tablo-kont"><table class="tablo"><thead><tr><th>Soru</th><th>Tip</th><th>Sayfalar</th><th>Zorunlu</th><th>Aktif</th><th></th></tr></thead><tbody>';
      sorular.forEach(s => {
        const sf = (s.sayfalar||[]).map(id => { const pg = sayfalar.find(x=>x.id===id); return pg ? pg.baslik : '#'+id; }).join(', ');
        html += `<tr><td><strong style="font-size:.85rem">${esc(s.soru)}</strong>${(s.secenekler||[]).length?`<div style="font-size:.72rem;color:var(--gri-metin)">Seçenekler: ${esc((s.secenekler||[]).join(', '))}</div>`:''}</td>
          <td><span style="font-size:.74rem;background:var(--krem);padding:.15rem .5rem;border-radius:4px">${tipAd[s.tip]||s.tip}</span></td>
          <td style="font-size:.76rem;max-width:200px">${esc(sf||'🌐 Tüm sayfalar')}</td>
          <td>${s.zorunlu?'✔':'—'}</td><td>${s.aktif?'✅':'❌'}</td>
          <td><div class="tablo-eylemler"><button class="btn btn-sm btn-cik" ${daAttr('adminEkSoruDuzenle',[s.id])}>✏️</button>
          <button class="btn btn-hat btn-sm" ${daAttr('adminEkSoruSil',[s.id],'Soru silinsin mi?')}>🗑</button></div></td></tr>`;
      });
      html += '</tbody></table></div>';
    }
    icEl().innerHTML = html;
  };
  window.adminEkSoruSil = async function (id) { try { await del('/api/admin/ek-sorular/' + id); bildirim('Soru silindi','basari'); adminEkSorular(); } catch (e) { bildirim(e.message,'hata'); } };
  window.adminEkSoruYeni = function () { adminEkSoruDuzenle(null); };
  window.adminEkSoruDuzenle = async function (id) {
    yukle();
    let s = null, sayfalar = [];
    if (id) { try { s = await req('/api/admin/ek-sorular/' + id); } catch (e) {} }
    try { sayfalar = await req('/api/admin/sayfalar') || []; } catch (e) {}
    const d = s || {};
    icEl().innerHTML = `<div class="admin-baslik" style="display:flex;align-items:center;gap:.75rem">
        <button class="btn btn-sm btn-ntr" ${daAttr('adminEkSorular',[])}>← Geri</button><span>${id?'Soru Düzenle':'Yeni Soru'}</span></div>
      <div style="max-width:640px;display:flex;flex-direction:column;gap:.9rem">
        <div class="form-grup"><label class="form-etiket">Soru *</label><input class="form-girdi" id="es-soru" value="${esc(d.soru||'')}"></div>
        <div class="form-ikili">
          <div class="form-grup"><label class="form-etiket">Tip</label><select class="form-girdi" id="es-tip">${[['metin','Metin'],['textarea','Çok satır'],['telefon','Telefon'],['email','E-posta'],['select','Seçim (liste)'],['checkbox','Onay kutusu'],['tarih','Tarih']].map(([v,l])=>`<option value="${v}"${d.tip===v?' selected':''}>${l}</option>`).join('')}</select></div>
          <div class="form-grup"><label class="form-etiket">Sıra</label><input class="form-girdi" id="es-sira" type="number" value="${d.sira||0}"></div>
        </div>
        <div class="form-grup"><label class="form-etiket">Seçenekler (select/checkbox — her satıra bir)</label><textarea class="form-girdi" id="es-secenekler" rows="3">${esc((d.secenekler||[]).join('\n'))}</textarea></div>
        <div class="form-grup"><label class="form-etiket">Görüneceği sayfalar</label>
          <select class="form-girdi" id="es-sayfalar" multiple size="6">${sayfalar.map(p=>`<option value="${p.id}"${(d.sayfalar||[]).includes(p.id)?' selected':''}>${esc(p.baslik)} (/${esc(p.slug)})</option>`).join('')}</select>
          <div style="font-size:.73rem;color:var(--gri-metin)">Hiçbiri seçilmezse tüm sayfalarda görünür. Ctrl+klik ile çoklu seçin.</div></div>
        <div style="display:flex;gap:1.5rem">
          <label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="es-zorunlu" ${d.zorunlu?'checked':''}> Zorunlu</label>
          <label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="es-aktif" ${d.aktif===undefined||d.aktif?'checked':''}> Aktif</label>
        </div>
        <button class="btn btn-kirm" ${daAttr('adminEkSoruKaydet',[id])}>💾 Kaydet</button>
      </div>`;
  };
  window.adminEkSoruKaydet = async function (id) {
    const secenekler = alan('es-secenekler').split('\n').map(s=>s.trim()).filter(Boolean);
    const sel = document.getElementById('es-sayfalar');
    const sayfalar = sel ? Array.from(sel.selectedOptions).map(o=>parseInt(o.value)) : [];
    const data = { soru: alan('es-soru'), tip: alan('es-tip'), sira: alan('es-sira','int'), secenekler, sayfalar, zorunlu: alan('es-zorunlu','checked'), aktif: alan('es-aktif','checked') };
    try { if (id) await put('/api/admin/ek-sorular/' + id, data); else await post('/api/admin/ek-sorular', data); bildirim('Soru kaydedildi','basari'); adminEkSorular(); } catch (e) { bildirim(e.message,'hata'); }
  };

  // ═══════════ İLETME BİLGİLERİ ═══════════
  window.adminIletmeBilgileri = async function () {
    yukle();
    const ay = await window.api.getAyarlar() || {};
    let maddeler = [];
    try { maddeler = safeJson(ay.iletme_maddeler, []); } catch (e) {}
    const md = maddeler.map((m,i) => `<div class="iletme-madde" style="display:flex;gap:.5rem;margin-bottom:.5rem"><input class="form-girdi" id="im-madde-${i}" value="${esc(m)}" placeholder="İletme maddesi..."><button class="btn btn-hat btn-sm" ${daAttr('adminIletmeMaddeSil',[i])}>✕</button></div>`).join('');
    icEl().innerHTML = `<div class="admin-baslik">📦 İletme Bilgileri</div>
      <div style="max-width:700px;display:flex;flex-direction:column;gap:1rem">
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1.25rem">
          <div style="font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gri-metin);margin-bottom:1rem">İletişim Bilgileri</div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">Telefon</label><input class="form-girdi" id="im-telefon" value="${esc(ay.iletisim_telefon||'')}"></div><div class="form-grup"><label class="form-etiket">Telefon 2</label><input class="form-girdi" id="im-telefon2" value="${esc(ay.iletisim_telefon2||'')}"></div></div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">WhatsApp</label><input class="form-girdi" id="im-whatsapp" value="${esc(ay.iletisim_whatsapp||'')}"></div><div class="form-grup"><label class="form-etiket">E-posta</label><input class="form-girdi" id="im-email" value="${esc(ay.iletisim_email||'')}"></div></div>
          <div class="form-grup"><label class="form-etiket">Adres</label><input class="form-girdi" id="im-adres" value="${esc(ay.iletisim_adres||'')}"></div>
          <div class="form-grup"><label class="form-etiket">Harita URL</label><input class="form-girdi" id="im-harita" value="${esc(ay.iletisim_harita_url||'')}" placeholder="https://maps.google.com/?q=..."></div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">Çalışma Saatleri</label><input class="form-girdi" id="im-saatler" value="${esc(ay.iletisim_calisma_saatleri||'')}"></div><div class="form-grup"><label class="form-etiket">Açılış Metni</label><input class="form-girdi" id="im-acilis" value="${esc(ay.iletisim_acilis_metni||'')}"></div></div>
        </div>
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1.25rem">
          <div style="font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gri-metin);margin-bottom:1rem">İletme / Teslim Bilgileri</div>
          <div class="form-grup"><label class="form-etiket">Başlık</label><input class="form-girdi" id="im-baslik" value="${esc(ay.iletme_baslik||'')}"></div>
          <div class="form-grup"><label class="form-etiket">Açıklama</label><textarea class="form-girdi" id="im-aciklama" rows="2">${esc(ay.iletme_aciklama||'')}</textarea></div>
          <div class="form-grup"><label class="form-etiket">Maddeler</label><div id="im-maddeler">${md||'<div style="color:var(--gri-metin);font-size:.8rem">Henüz madde yok</div>'}</div>
          <button class="btn btn-sm btn-ntr" style="margin-top:.5rem" ${daAttr('adminIletmeMaddeEkle',[])}>+ Madde Ekle</button></div>
        </div>
        <button class="btn btn-kirm btn-lg" ${daAttr('adminIletmeBilgileriKaydet',[])}>💾 Kaydet</button>
      </div>`;
  };
  window.adminIletmeMaddeEkle = function () {
    const kont = document.getElementById('im-maddeler');
    if (!kont) return;
    if (!kont.querySelector('.iletme-madde')) kont.innerHTML = '';
    const i = kont.querySelectorAll('.iletme-madde').length;
    kont.insertAdjacentHTML('beforeend', `<div class="iletme-madde" style="display:flex;gap:.5rem;margin-bottom:.5rem"><input class="form-girdi" id="im-madde-${i}" placeholder="İletme maddesi..."><button class="btn btn-hat btn-sm" ${daAttr('adminIletmeMaddeSil',[i])}>✕</button></div>`);
  };
  window.adminIletmeMaddeSil = function (i) { const el = document.getElementById('im-madde-' + i); if (el && el.closest('.iletme-madde')) el.closest('.iletme-madde').remove(); };
  window.adminIletmeBilgileriKaydet = async function () {
    const maddeler = [];
    const alanlar = { iletisim_telefon: alan('im-telefon'), iletisim_telefon2: alan('im-telefon2'), iletisim_whatsapp: alan('im-whatsapp'), iletisim_email: alan('im-email'), iletisim_adres: alan('im-adres'), iletisim_harita_url: alan('im-harita'), iletisim_calisma_saatleri: alan('im-saatler'), iletisim_acilis_metni: alan('im-acilis'), iletme_baslik: alan('im-baslik'), iletme_aciklama: alan('im-aciklama') };
    document.querySelectorAll('.iletme-madde input').forEach(inp => { if (inp.value.trim()) maddeler.push(inp.value.trim()); });
    alanlar.iletme_maddeler = JSON.stringify(maddeler);
    try { await window.api.update('ayarlar', null, { ayarlar: alanlar }); bildirim('İletme bilgileri kaydedildi','basari'); } catch (e) { bildirim(e.message,'hata'); }
  };

  // ═══════════ SAYFA-WIDGET ATAMA ═══════════
  window.adminSayfaWidgetler = async function (sayfaId) {
    yukle();
    let data = { sayfalar: [], widgetlar: [], atamalar: [] };
    try { data = await req('/api/admin/sayfa-widgetler' + (sayfaId ? '?sayfa_id=' + sayfaId : '')) || data; } catch (e) {}
    const sayfalar = data.sayfalar || [];
    const widgetlar = data.widgetlar || [];
    const atamalar = data.atamalar || [];
    const aktifSayfa = sayfaId || (sayfalar[0] && sayfalar[0].id);
    const secAtamalar = sayfaId ? atamalar : atamalar.filter(a => a.sayfa_id === aktifSayfa);
    const atanmis = new Set(secAtamalar.map(a => a.widget_id));
    let html = `<div class="admin-baslik">🔗 Sayfa Widget Atama
      <select class="form-girdi" id="sw-sayfa" style="max-width:240px" onchange="window.adminSayfaWidgetler(parseInt(this.value))">${sayfalar.map(p=>`<option value="${p.id}"${p.id===aktifSayfa?' selected':''}>${esc(p.baslik)}</option>`).join('')}</select></div>`;
    if (!sayfalar.length) html += '<div class="bos-durum"><div class="bos-ikon">📄</div><h3>Önce bir sayfa oluşturun</h3></div>';
    else {
      html += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;max-width:820px">
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1rem">
          <div style="font-weight:600;margin-bottom:.75rem">📄 Bu Sayfada Aktif</div>
          ${secAtamalar.length ? secAtamalar.map(a=>`<div style="display:flex;align-items:center;gap:.5rem;background:var(--krem);border:1px solid var(--kumtasi);border-radius:6px;padding:.45rem .7rem;margin-bottom:.4rem"><span style="flex:1;font-size:.82rem">${esc(a.ad)}</span><span style="font-size:.72rem;color:var(--gri-metin)">${a.tip}</span><button class="btn btn-hat btn-sm" ${daAttr('adminSayfaWidgetKaldir',[aktifSayfa,a.widget_id])}>✕</button></div>`).join('') : '<div style="color:var(--gri-metin);font-size:.8rem">Bu sayfaya atanmış widget yok</div>'}
        </div>
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1rem">
          <div style="font-weight:600;margin-bottom:.75rem">🧩 Kullanılabilir Widget'lar</div>
          <div style="max-height:340px;overflow:auto;display:flex;flex-direction:column;gap:.4rem">
            ${widgetlar.filter(w=>!atanmis.has(w.id)).map(w=>`<div style="display:flex;align-items:center;gap:.5rem;background:var(--krem);border:1px solid var(--kumtasi);border-radius:6px;padding:.45rem .7rem"><span style="flex:1;font-size:.82rem">${esc(w.ad)}</span><span style="font-size:.72rem;color:var(--gri-metin)">${w.tip}</span><button class="btn btn-sm btn-yes" ${daAttr('adminSayfaWidgetEkle',[aktifSayfa,w.id])}>+ Ekle</button></div>`).join('') || '<div style="color:var(--gri-metin);font-size:.8rem">Tüm widget\'lar bu sayfada</div>'}
          </div>
        </div></div>`;
    }
    icEl().innerHTML = html;
  };
  window.adminSayfaWidgetEkle = async function (sayfaId, widgetId) {
    try { await post('/api/admin/sayfa-widgetler', { sayfa_id: sayfaId, widget_id: widgetId }); bildirim('Widget eklendi','basari'); adminSayfaWidgetler(sayfaId); } catch (e) { bildirim(e.message,'hata'); }
  };
  window.adminSayfaWidgetKaldir = async function (sayfaId, widgetId) {
    try { await req('/api/admin/sayfa-widgetler', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ sayfa_id: sayfaId, widget_id: widgetId }) }); bildirim('Widget kaldırıldı','basari'); adminSayfaWidgetler(sayfaId); } catch (e) { bildirim(e.message,'hata'); }
  };

  // ═══════════ ANA SAYFA DÜZENİ ═══════════
  window.adminAnaSayfa = async function () {
    yukle();
    let data = { portfoyler: [], sayfalar: [] };
    try { data = await req('/api/admin/ana-sayfa/duzen') || data; } catch (e) {}
    const kart = (item, tip) => `<div style="display:flex;align-items:center;gap:.75rem;background:var(--krem);border:1px solid var(--kumtasi);border-radius:8px;padding:.6rem .75rem">
      ${tip==='portfoy' && item.resimler && item.resimler[0] ? `<img src="${esc(item.resimler[0])}" style="width:52px;height:40px;object-fit:cover;border-radius:4px;flex-shrink:0">` : `<div style="width:52px;height:40px;background:var(--kumtasi);border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0">${tip==='portfoy'?'🏠':'📄'}</div>`}
      <div style="flex:1;min-width:0"><div style="font-size:.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.baslik||'')}</div><div style="font-size:.72rem;color:var(--gri-metin)">${tip==='portfoy'?esc(item.fiyat||''):'/'+esc(item.slug||'')}</div></div>
      <label style="display:flex;align-items:center;gap:.35rem;font-size:.78rem;flex-shrink:0"><input type="checkbox" data-kat="anhs" data-id="${item.id}" data-tip="${tip}" ${item.ana_sayfa?'checked':''}> Yayında</label>
      <input type="number" data-sira="anhs" data-id="${item.id}" data-tip="${tip}" value="${item.ana_sira||0}" style="width:60px" class="form-girdi" title="Sıra"></div>`;
    let html = `<div class="admin-baslik">🏡 Ana Sayfa Düzeni</div>
      <div style="font-size:.8rem;color:var(--gri-metin);margin-bottom:1rem">Ana sayfada yayınlanacak ürünleri (portföy) ve sayfaları seçin, sıralarını belirleyin. Küçük sayı daha önce görünür.</div>
      <div style="max-width:760px;display:flex;flex-direction:column;gap:1rem">
        <div><div style="font-weight:600;margin-bottom:.5rem">🏠 Portföyler</div><div style="display:flex;flex-direction:column;gap:.5rem">${(data.portfoyler||[]).map(p=>kart(p,'portfoy')).join('') || '<div style="color:var(--gri-metin);font-size:.82rem">Yayınlanacak portföy yok</div>'}</div></div>
        <div><div style="font-weight:600;margin-bottom:.5rem">📄 Sayfalar</div><div style="display:flex;flex-direction:column;gap:.5rem">${(data.sayfalar||[]).map(s=>kart(s,'sayfa')).join('') || '<div style="color:var(--gri-metin);font-size:.82rem">Sayfa yok</div>'}</div></div>
        <button class="btn btn-kirm btn-lg" ${daAttr('adminAnaSayfaKaydet',[])}>💾 Tümünü Kaydet</button>
      </div>`;
    icEl().innerHTML = html;
  };
  window.adminAnaSayfaKaydet = async function () {
    const istekler = [];
    document.querySelectorAll('[data-kat="anhs"]').forEach(chk => {
      const id = chk.dataset.id, tip = chk.dataset.tip;
      const siraEl = document.querySelector(`[data-sira="anhs"][data-id="${id}"][data-tip="${tip}"]`);
      istekler.push({ tip, id: parseInt(id), ana_sayfa: chk.checked ? 1 : 0, ana_sira: siraEl ? parseInt(siraEl.value||'0')||0 : 0 });
    });
    try {
      for (const i of istekler) await post('/api/admin/ana-sayfa/' + (i.tip==='portfoy'?'portfoy':'sayfa') + '/' + i.id, { ana_sayfa: i.ana_sayfa, ana_sira: i.ana_sira });
      bildirim('Ana sayfa düzeni kaydedildi','basari'); adminAnaSayfa();
    } catch (e) { bildirim(e.message,'hata'); }
  };

  // ═══════════ iyzico ═══════════
  window.adminIyzico = async function () {
    yukle();
    const ay = await window.api.getAyarlar() || {};
    let durum = {};
    try { durum = await req('/api/admin/iyzico/durum') || {}; } catch (e) {}
    icEl().innerHTML = `<div class="admin-baslik">💳 iyzico Ödeme</div>
      <div style="max-width:700px;display:flex;flex-direction:column;gap:1rem">
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1.25rem">
          <div style="font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gri-metin);margin-bottom:1rem">Entegrasyon Durumu</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:.6rem">
            <div style="background:var(--krem);border-radius:6px;padding:.75rem;text-align:center"><div style="font-size:.72rem;color:var(--gri-metin)">Durum</div><div style="font-weight:600;font-size:.95rem;color:${durum.aktif?'var(--zeytun)':'var(--kiremit-k)'}">${durum.aktif?'✔ Aktif':'✖ Pasif'}</div></div>
            <div style="background:var(--krem);border-radius:6px;padding:.75rem;text-align:center"><div style="font-size:.72rem;color:var(--gri-metin)">Mod</div><div style="font-weight:600;font-size:.95rem">${durum.sandbox?'🧪 Sandbox':'🏦 Canlı'}</div></div>
            <div style="background:var(--krem);border-radius:6px;padding:.75rem;text-align:center"><div style="font-size:.72rem;color:var(--gri-metin)">Anahtar</div><div style="font-weight:600;font-size:.95rem;color:${durum.yapilandirildi?'var(--zeytun)':'var(--kiremit-k)'}">${durum.yapilandirildi?'✔ Tanımlı':'✖ Eksik'}</div></div>
          </div>
          <button class="btn btn-sm btn-cik" style="margin-top:.75rem" ${daAttr('adminIyzicoTest',[])}>🔌 Test Et</button>
          <div id="iyzico-test-sonuc" style="margin-top:.5rem"></div>
        </div>
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1.25rem">
          <div style="font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gri-metin);margin-bottom:1rem">iyzico Ayarları</div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">API Key</label><input class="form-girdi" id="iy-api" value="${esc(ay.iyzico_api_key||'')}" placeholder="sandbox-..."></div><div class="form-grup"><label class="form-etiket">Secret Key</label><input class="form-girdi" id="iy-secret" type="password" value="${esc(ay.iyzico_secret_key||'')}"></div></div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">Base URL</label><input class="form-girdi" id="iy-url" value="${esc(ay.iyzico_base_url||'https://sandbox-api.iyzipay.com')}"></div><div class="form-grup"><label class="form-etiket">Ödeme Başlığı</label><input class="form-girdi" id="iy-baslik" value="${esc(ay.iyzico_odeme_basligi||'')}"></div></div>
          <div style="display:flex;gap:1.5rem;margin-top:.75rem">
            <label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="iy-sandbox" ${ay.iyzico_sandbox==='1'?'checked':''}> Sandbox (test) modu</label>
            <label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="iy-aktif" ${ay.iyzico_aktif==='1'?'checked':''}> Ödemeyi etkinleştir</label>
          </div>
          <button class="btn btn-kirm btn-sm" style="margin-top:1rem" ${daAttr('adminIyzicoKaydet',[])}>💾 Kaydet</button>
        </div>
        <div style="font-size:.78rem;color:var(--gri-metin);background:var(--krem);border:1px solid var(--kumtasi);border-radius:6px;padding:.75rem"><strong>Kurulum:</strong> iyzico üye işyeri panelinden API anahtarlarınızı alın. Sandbox için <code>sandbox-api.iyzipay.com</code>, canlı için <code>api.iyzipay.com</code>.</div>
      </div>`;
  };
  window.adminIyzicoTest = async function () {
    const sonuc = document.getElementById('iyzico-test-sonuc');
    if (sonuc) sonuc.innerHTML = '<div class="yukleniyor"><div class="spinner"></div>Test ediliyor...</div>';
    try { const r = await post('/api/admin/iyzico/test', {}); if (sonuc) sonuc.innerHTML = `<div style="padding:.6rem;border-radius:6px;background:${r.success?'var(--zeytun-a)':'var(--kiremit-a)'};color:${r.success?'var(--zeytun)':'var(--kiremit-k)'}">${r.success?'✅':'❌'} ${esc(r.message)}</div>`; } catch (e) { if (sonuc) sonuc.innerHTML = `<div class="hata">${esc(e.message)}</div>`; }
  };
  window.adminIyzicoKaydet = async function () {
    const ayarlar = { iyzico_api_key: alan('iy-api'), iyzico_secret_key: alan('iy-secret'), iyzico_base_url: alan('iy-url'), iyzico_odeme_basligi: alan('iy-baslik'), iyzico_sandbox: alan('iy-sandbox','checked') ? '1' : '0', iyzico_aktif: alan('iy-aktif','checked') ? '1' : '0' };
    try { await window.api.update('ayarlar', null, { ayarlar }); bildirim('iyzico ayarları kaydedildi','basari'); adminIyzico(); } catch (e) { bildirim(e.message,'hata'); }
  };

  // ═══════════ E-POSTA ═══════════
  window.adminEposta = async function () {
    yukle();
    const ay = await window.api.getAyarlar() || {};
    let log = [];
    try { log = await req('/api/admin/eposta/log') || []; } catch (e) {}
    icEl().innerHTML = `<div class="admin-baslik">📧 E-Posta Sistemi</div>
      <div style="max-width:720px;display:flex;flex-direction:column;gap:1rem">
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1.25rem">
          <div style="font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gri-metin);margin-bottom:1rem">SMTP Ayarları</div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">SMTP Host</label><input class="form-girdi" id="ep-host" value="${esc(ay.email_smtp_host||'')}"></div><div class="form-grup"><label class="form-etiket">Port</label><input class="form-girdi" id="ep-port" value="${esc(ay.email_smtp_port||'587')}"></div></div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">Kullanıcı (e-posta)</label><input class="form-girdi" id="ep-user" value="${esc(ay.email_smtp_user||'')}"></div><div class="form-grup"><label class="form-etiket">Şifre / App Password</label><input class="form-girdi" id="ep-pass" type="password" value="${esc(ay.email_smtp_pass||'')}"></div></div>
          <div class="form-ikili"><div class="form-grup"><label class="form-etiket">Gönderen Adı</label><input class="form-girdi" id="ep-gonderen" value="${esc(ay.email_gonderen||'')}"></div><div class="form-grup"><label class="form-etiket">Gönderen Adresi</label><input class="form-girdi" id="ep-adres" value="${esc(ay.email_gonderen_adres||'')}"></div></div>
          <div style="display:flex;gap:1.5rem;margin-top:.75rem">
            <label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="ep-ssl" ${ay.email_smtp_ssl==='1'?'checked':''}> SSL/TLS</label>
            <label style="display:flex;align-items:center;gap:.5rem;font-size:.85rem"><input type="checkbox" id="ep-aktif" ${ay.email_aktif==='1'?'checked':''}> E-postayı etkinleştir</label>
          </div>
          <div style="display:flex;gap:.5rem;margin-top:1rem;flex-wrap:wrap">
            <button class="btn btn-kirm btn-sm" ${daAttr('adminEpostaKaydet',[])}>💾 Kaydet</button>
            <button class="btn btn-sm btn-cik" ${daAttr('adminEpostaTest',[])}>🔌 Test E-postası Gönder</button>
          </div>
          <div id="ep-test-sonuc" style="margin-top:.5rem"></div>
        </div>
        <div style="background:var(--beyaz);border:1px solid var(--kumtasi);border-radius:var(--r);padding:1.25rem">
          <div style="font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--gri-metin);margin-bottom:1rem">📨 Gönderim Geçmişi</div>
          ${log.length ? `<div style="max-height:280px;overflow:auto"><table class="tablo"><thead><tr><th>Alıcı</th><th>Konu</th><th>Durum</th><th>Tarih</th></tr></thead><tbody>${log.map(l=>`<tr><td style="font-size:.76rem">${esc(l.alici)}</td><td style="font-size:.78rem">${esc(l.konu)}</td><td><span style="font-size:.72rem;color:${l.durum==='gonderildi'?'var(--zeytun)':'var(--kiremit-k)'}">${esc(l.durum)}</span></td><td style="font-size:.72rem;color:var(--gri-metin)">${esc(l.olusturma)}</td></tr>`).join('')}</tbody></table></div>` : '<div style="color:var(--gri-metin);font-size:.8rem">Henüz e-posta gönderilmedi</div>'}
        </div>
      </div>`;
  };
  window.adminEpostaKaydet = async function () {
    const ayarlar = { email_smtp_host: alan('ep-host'), email_smtp_port: alan('ep-port'), email_smtp_user: alan('ep-user'), email_smtp_pass: alan('ep-pass'), email_gonderen: alan('ep-gonderen'), email_gonderen_adres: alan('ep-adres'), email_smtp_ssl: alan('ep-ssl','checked') ? '1' : '0', email_aktif: alan('ep-aktif','checked') ? '1' : '0' };
    try { await window.api.update('ayarlar', null, { ayarlar }); bildirim('E-posta ayarları kaydedildi','basari'); adminEposta(); } catch (e) { bildirim(e.message,'hata'); }
  };
  window.adminEpostaTest = async function () {
    const sonuc = document.getElementById('ep-test-sonuc');
    if (sonuc) sonuc.innerHTML = '<div class="yukleniyor"><div class="spinner"></div>Gönderiliyor...</div>';
    try { const r = await post('/api/admin/eposta/test', {}); if (sonuc) sonuc.innerHTML = `<div style="padding:.6rem;border-radius:6px;background:${r.success?'var(--zeytun-a)':'var(--kiremit-a)'};color:${r.success?'var(--zeytun)':'var(--kiremit-k)'}">${r.success?'✅':'❌'} ${esc(r.message)}</div>`; } catch (e) { if (sonuc) sonuc.innerHTML = `<div class="hata">${esc(e.message)}</div>`; }
  };

  console.log('Admin Modüller modülü yüklendi ✅');
})();
