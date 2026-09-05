"""Rezervasyon, Ek Soru, SSS, Canlı Destek, CRM, Sayfa-Widget, E-posta servisleri."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from backend.core.errors import AppError, NotFoundError
from backend.repositories.modul_repository import (
    CanliDestekRepository, CrmRepository, EkSoruRepository, EmailLogRepository,
    RezervasyonRepository, SayfaWidgetRepository, SssRepository,
)
from backend.repositories.portfoy_repository import PortfoyRepository
from backend.repositories.misc_repository import AyarRepository
from backend.services.email_service import EmailService


# ─── Rezervasyon ─────────────────────────────────────────────────────────────
class RezervasyonService:
    def __init__(self, rezervasyonlar: Optional[RezervasyonRepository] = None,
                 ayarlar: Optional[AyarRepository] = None,
                 portfoyler: Optional[PortfoyRepository] = None):
        self.repo = rezervasyonlar or RezervasyonRepository()
        self.ayarlar = ayarlar or AyarRepository()
        self.portfoyler = portfoyler or PortfoyRepository()

    def listele(self, durum: str = "") -> List[dict]:
        return self.repo.listele(durum)

    def getir(self, rid: int) -> dict:
        r = self.repo.getir(rid)
        if not r:
            raise NotFoundError("Rezervasyon bulunamadı")
        return r

    def olustur(self, data: dict) -> dict:
        if not (data.get("ad_soyad") or "").strip():
            raise AppError("Ad soyad gerekli", 400)
        rid = self.repo.olustur(data)
        rez = self.repo.getir(rid)
        self._bildirim(rez)
        return rez

    def guncelle(self, rid: int, data: dict) -> dict:
        if not self.repo.getir(rid):
            raise NotFoundError("Rezervasyon bulunamadı")
        self.repo.guncelle(rid, data)
        return self.repo.getir(rid)

    def durum_degistir(self, rid: int, durum: str) -> dict:
        if not self.repo.getir(rid):
            raise NotFoundError("Rezervasyon bulunamadı")
        self.repo.durum_degistir(rid, durum)
        return self.repo.getir(rid)

    def sil(self, rid: int) -> dict:
        if not self.repo.getir(rid):
            raise NotFoundError("Rezervasyon bulunamadı")
        self.repo.sil(rid)
        return {"id": rid, "silindi": True}

    def _bildirim(self, rez: dict) -> None:
        """Yeni rezervasyonda admin e-postası gönder."""
        try:
            if self.ayarlar.get("email_aktif") != "1":
                return
            admin_mail = self.ayarlar.get("email") or self.ayarlar.get("email_gonderen_adres")
            if not admin_mail:
                return
            EmailService(self.ayarlar).gonder(
                admin_mail,
                f"Yeni Rezervasyon: {rez.get('ad_soyad', '')}",
                f"Rezervasyon No: {rez.get('rezervasyon_no')}\nAd Soyad: {rez.get('ad_soyad')}\n"
                f"Telefon: {rez.get('telefon')}\nE-posta: {rez.get('email')}\n"
                f"Tarih: {rez.get('tarih')} {rez.get('saat')}\nMesaj: {rez.get('mesaj')}\n",
            )
        except Exception:
            pass


# ─── Ek Sorular ──────────────────────────────────────────────────────────────
class EkSoruService:
    def __init__(self, sorular: Optional[EkSoruRepository] = None):
        self.repo = sorular or EkSoruRepository()

    def listele(self, aktif_only: bool = False) -> List[dict]:
        return self.repo.listele(aktif_only)

    def getir(self, sid: int) -> dict:
        s = self.repo.getir(sid)
        if not s:
            raise NotFoundError("Soru bulunamadı")
        return s

    def olustur(self, data: dict) -> dict:
        if not (data.get("soru") or "").strip():
            raise AppError("Soru metni gerekli", 400)
        sid = self.repo.olustur(data)
        return self.repo.getir(sid)

    def guncelle(self, sid: int, data: dict) -> dict:
        if not self.repo.getir(sid):
            raise NotFoundError("Soru bulunamadı")
        self.repo.guncelle(sid, data)
        return self.repo.getir(sid)

    def sil(self, sid: int) -> dict:
        if not self.repo.getir(sid):
            raise NotFoundError("Soru bulunamadı")
        self.repo.sil(sid)
        return {"id": sid, "silindi": True}

    def sayfa_icin(self, sayfa_id: Optional[int]) -> List[dict]:
        return self.repo.sayfa_icin(sayfa_id)


# ─── SSS ─────────────────────────────────────────────────────────────────────
class SssService:
    def __init__(self, sss: Optional[SssRepository] = None):
        self.repo = sss or SssRepository()

    def kategoriler(self, aktif_only: bool = False) -> List[dict]:
        return self.repo.kategoriler(aktif_only)

    def kategori_ekle(self, ad: str, sira: int = 0) -> dict:
        if not ad.strip():
            raise AppError("Kategori adı gerekli", 400)
        kid = self.repo.kategori_ekle(ad, sira)
        return {"id": kid, "ad": ad}

    def kategori_guncelle(self, kid: int, data: dict) -> dict:
        self.repo.kategori_guncelle(kid, data.get("ad", ""), int(data.get("sira", 0)), int(bool(data.get("aktif", True))))
        return {"id": kid}

    def kategori_sil(self, kid: int) -> dict:
        self.repo.kategori_sil(kid)
        return {"id": kid, "silindi": True}

    def sorulari(self, kategori_id: Optional[int] = None, aktif_only: bool = False) -> List[dict]:
        return self.repo.sorulari(kategori_id, aktif_only)

    def soru_ekle(self, data: dict) -> dict:
        if not (data.get("soru") or "").strip():
            raise AppError("Soru gerekli", 400)
        sid = self.repo.soru_ekle(data)
        return self.repo.getir_soru(sid)

    def soru_guncelle(self, sid: int, data: dict) -> dict:
        if not self.repo.getir_soru(sid):
            raise NotFoundError("Soru bulunamadı")
        self.repo.soru_guncelle(sid, data)
        return self.repo.getir_soru(sid)

    def soru_sil(self, sid: int) -> dict:
        self.repo.soru_sil(sid)
        return {"id": sid, "silindi": True}


# ─── Canlı Destek ────────────────────────────────────────────────────────────
class CanliDestekService:
    def __init__(self, destek: Optional[CanliDestekRepository] = None):
        self.repo = destek or CanliDestekRepository()

    def listele(self, durum: str = "") -> List[dict]:
        return self.repo.listele(durum)

    def olustur(self, data: dict) -> dict:
        if not (data.get("mesaj") or "").strip():
            raise AppError("Mesaj gerekli", 400)
        did = self.repo.olustur(data)
        return {"id": did, "mesaj": data.get("mesaj")}

    def yanitla(self, did: int, yanit: str) -> dict:
        self.repo.yanitla(did, yanit)
        return {"id": did, "yanit": yanit}

    def durum_degistir(self, did: int, durum: str) -> dict:
        self.repo.durum_degistir(did, durum)
        return {"id": did, "durum": durum}

    def sil(self, did: int) -> dict:
        self.repo.sil(did)
        return {"id": did, "silindi": True}

    def sayac(self, durum: str = "acik") -> int:
        return self.repo.sayac(durum)


# ─── CRM ─────────────────────────────────────────────────────────────────────
class CrmService:
    def __init__(self, crm: Optional[CrmRepository] = None,
                 ayarlar: Optional[AyarRepository] = None):
        self.repo = crm or CrmRepository()
        self.ayarlar = ayarlar or AyarRepository()

    def listele(self, durum: str = "", kaynak: str = "", arama: str = "") -> List[dict]:
        return self.repo.listele(durum, kaynak, arama)

    def getir(self, mid: int) -> dict:
        m = self.repo.getir(mid)
        if not m:
            raise NotFoundError("Müşteri bulunamadı")
        m["iletisimler"] = self.repo.iletisimler(mid)
        return m

    def olustur(self, data: dict) -> dict:
        if not (data.get("ad_soyad") or "").strip():
            raise AppError("Ad soyad gerekli", 400)
        mid = self.repo.olustur(data)
        return self.repo.getir(mid)

    def guncelle(self, mid: int, data: dict) -> dict:
        if not self.repo.getir(mid):
            raise NotFoundError("Müşteri bulunamadı")
        self.repo.guncelle(mid, data)
        return self.repo.getir(mid)

    def sil(self, mid: int) -> dict:
        self.repo.sil(mid)
        return {"id": mid, "silindi": True}

    def iletisim_ekle(self, data: dict) -> dict:
        if not self.repo.getir(int(data.get("musteri_id", 0) or 0)):
            raise NotFoundError("Müşteri bulunamadı")
        iid = self.repo.iletisim_ekle(data)
        return {"id": iid}

    def iletisimler(self, musteri_id: int) -> List[dict]:
        return self.repo.iletisimler(musteri_id)

    def istatistik(self) -> Dict[str, Any]:
        return self.repo.istatistik()

    def html_cikti(self) -> str:
        """CRM müşteri listesinin HTML tablo çıktısı."""
        musteri = self.listele()
        satirlar = ""
        for m in musteri:
            satirlar += (
                f"<tr><td>{self._h(m.get('ad_soyad'))}</td>"
                f"<td>{self._h(m.get('telefon'))}</td>"
                f"<td>{self._h(m.get('email'))}</td>"
                f"<td>{self._h(m.get('kaynak'))}</td>"
                f"<td>{self._h(m.get('durum'))}</td>"
                f"<td>{self._h(m.get('ilgilenilen'))}</td>"
                f"<td>{self._h(m.get('olusturma'))}</td></tr>"
            )
        return (
            "<!DOCTYPE html><html><head><meta charset='utf-8'>"
            "<title>CRM Müşteri Listesi</title>"
            "<style>body{font-family:sans-serif;padding:24px}table{border-collapse:collapse;"
            "width:100%;font-size:14px}th,td{border:1px solid #ddd;padding:8px;text-align:left}"
            "th{background:#f3f3f3}tr:nth-child(even){background:#fafafa}</style></head><body>"
            f"<h2>CRM Müşteri Listesi</h2><p>Toplam: {len(musteri)} müşteri</p>"
            "<table><thead><tr><th>Ad Soyad</th><th>Telefon</th><th>E-posta</th>"
            "<th>Kaynak</th><th>Durum</th><th>İlgilendiği</th><th>Oluşturma</th></tr></thead>"
            f"<tbody>{satirlar}</tbody></table></body></html>"
        )

    @staticmethod
    def _h(s: Any) -> str:
        return str(s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# ─── Sayfa-Widget Atama ──────────────────────────────────────────────────────
class SayfaWidgetService:
    def __init__(self, atamalar: Optional[SayfaWidgetRepository] = None):
        self.repo = atamalar or SayfaWidgetRepository()

    def listele(self, sayfa_id: Optional[int] = None) -> List[dict]:
        return self.repo.listele(sayfa_id)

    def atama_ekle(self, sayfa_id: int, widget_id: int) -> dict:
        self.repo.atama_ekle(sayfa_id, widget_id)
        return self.listele(sayfa_id)

    def atama_kaldir(self, sayfa_id: int, widget_id: int) -> dict:
        self.repo.atama_kaldir(sayfa_id, widget_id)
        return self.listele(sayfa_id)

    def atama_sira(self, atama_id: int, sira: int) -> dict:
        self.repo.atama_sira(atama_id, sira)
        return {"id": atama_id, "sira": sira}

    def atama_toggle(self, atama_id: int, aktif: int) -> dict:
        self.repo.atama_toggle(atama_id, aktif)
        return {"id": atama_id, "aktif": aktif}

    def sayfa_widgetleri(self, sayfa_id: int) -> List[dict]:
        return self.repo.sayfa_widgetleri(sayfa_id)