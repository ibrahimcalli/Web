"""Modül Router — Rezervasyon, Ek Soru, SSS, Canlı Destek, CRM, Sayfa-Widget,
iyzico, E-posta, İletme bilgileri ve Ana sayfa düzeni.

Tüm bu modüller admin panelden yönetilir. Public endpoint'ler (öne çıkan)
şunlardır:
  /modul/sss, /modul/ek-sorular, /modul/rezervasyonlar (POST), /modul/canli-destek (POST)
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse

from backend.core.dependencies import require_admin, get_current_user
from backend.db.database import db
from backend.repositories.modul_repository import (
    CanliDestekRepository, CrmRepository, EkSoruRepository, RezervasyonRepository,
    SayfaWidgetRepository, SssRepository,
)
from backend.repositories.misc_repository import AyarRepository
from backend.repositories.page_repository import PageRepository
from backend.repositories.portfoy_repository import PortfoyRepository
from backend.repositories.widget_repository import WidgetRepository
from backend.services.modul_service import (
    CanliDestekService, CrmService, EkSoruService, RezervasyonService,
    SayfaWidgetService, SssService,
)
from backend.services.email_service import EmailService
from backend.services.iyzico_service import IyzicoService
from backend.schemas.response import ok, fail

router = APIRouter(tags=["Modüller"])

DURUMLAR_REZERVASYON = ["Beklemede", "Onaylandı", "Reddedildi", "Tamamlandı", "İptal"]


def _g(user):
    kullanici_id = user.get("id") if user else None
    return kullanici_id


# ─── Rezervasyon ─────────────────────────────────────────────────────────────
@router.post("/modul/rezervasyonlar")
async def rezervasyon_olustur(request: Request, data: dict, user=Depends(get_current_user)):
    try:
        svc = RezervasyonService()
        if user:
            data["kullanici_id"] = user.get("id")
        sonuc = svc.olustur(data)
        return ok(sonuc, "Rezervasyon alındı")
    except Exception as e:
        return fail(str(e))


@router.get("/admin/rezervasyonlar", dependencies=[Depends(require_admin)])
async def rezervasyon_liste(durum: str = ""):
    try:
        return ok(RezervasyonService().listele(durum))
    except Exception as e:
        return fail(str(e))


@router.get("/admin/rezervasyonlar/{rid}", dependencies=[Depends(require_admin)])
async def rezervasyon_getir(rid: int):
    try:
        return ok(RezervasyonService().getir(rid))
    except Exception as e:
        return fail(str(e))


@router.put("/admin/rezervasyonlar/{rid}", dependencies=[Depends(require_admin)])
async def rezervasyon_guncelle(rid: int, data: dict):
    try:
        return ok(RezervasyonService().guncelle(rid, data))
    except Exception as e:
        return fail(str(e))


@router.patch("/admin/rezervasyonlar/{rid}/durum", dependencies=[Depends(require_admin)])
async def rezervasyon_durum(rid: int, data: dict):
    try:
        durum = data.get("durum", "Beklemede")
        return ok(RezervasyonService().durum_degistir(rid, durum))
    except Exception as e:
        return fail(str(e))


@router.delete("/admin/rezervasyonlar/{rid}", dependencies=[Depends(require_admin)])
async def rezervasyon_sil(rid: int):
    try:
        return ok(RezervasyonService().sil(rid))
    except Exception as e:
        return fail(str(e))


# ─── Ek Sorular ──────────────────────────────────────────────────────────────
@router.get("/modul/ek-sorular")
async def ek_sorular_sayfa(sayfa_id: int = 0):
    """Belirli sayfa (veya tüm) için aktif ek sorular."""
    try:
        sid = sayfa_id or None
        return ok(EkSoruService().sayfa_icin(sid))
    except Exception as e:
        return fail(str(e))


@router.get("/admin/ek-sorular", dependencies=[Depends(require_admin)])
async def ek_soru_liste():
    try:
        return ok(EkSoruService().listele())
    except Exception as e:
        return fail(str(e))


@router.get("/admin/ek-sorular/{sid}", dependencies=[Depends(require_admin)])
async def ek_soru_getir(sid: int):
    try:
        return ok(EkSoruService().getir(sid))
    except Exception as e:
        return fail(str(e))


@router.post("/admin/ek-sorular", dependencies=[Depends(require_admin)])
async def ek_soru_olustur(data: dict):
    try:
        return ok(EkSoruService().olustur(data))
    except Exception as e:
        return fail(str(e))


@router.put("/admin/ek-sorular/{sid}", dependencies=[Depends(require_admin)])
async def ek_soru_guncelle(sid: int, data: dict):
    try:
        return ok(EkSoruService().guncelle(sid, data))
    except Exception as e:
        return fail(str(e))


@router.delete("/admin/ek-sorular/{sid}", dependencies=[Depends(require_admin)])
async def ek_soru_sil(sid: int):
    try:
        return ok(EkSoruService().sil(sid))
    except Exception as e:
        return fail(str(e))


# ─── SSS ─────────────────────────────────────────────────────────────────────
@router.get("/modul/sss")
async def sss_public():
    try:
        svc = SssService()
        return ok({
            "kategoriler": svc.kategoriler(aktif_only=True),
            "sorular": svc.sorulari(aktif_only=True),
        })
    except Exception as e:
        return fail(str(e))


@router.get("/admin/sss", dependencies=[Depends(require_admin)])
async def sss_admin():
    try:
        svc = SssService()
        return ok({
            "kategoriler": svc.kategoriler(),
            "sorular": svc.sorulari(),
        })
    except Exception as e:
        return fail(str(e))


@router.post("/admin/sss/kategoriler", dependencies=[Depends(require_admin)])
async def sss_kategori_ekle(data: dict):
    try:
        return ok(SssService().kategori_ekle(data.get("ad", ""), int(data.get("sira", 0))))
    except Exception as e:
        return fail(str(e))


@router.put("/admin/sss/kategoriler/{kid}", dependencies=[Depends(require_admin)])
async def sss_kategori_guncelle(kid: int, data: dict):
    try:
        return ok(SssService().kategori_guncelle(kid, data))
    except Exception as e:
        return fail(str(e))


@router.delete("/admin/sss/kategoriler/{kid}", dependencies=[Depends(require_admin)])
async def sss_kategori_sil(kid: int):
    try:
        return ok(SssService().kategori_sil(kid))
    except Exception as e:
        return fail(str(e))


@router.post("/admin/sss/sorular", dependencies=[Depends(require_admin)])
async def sss_soru_ekle(data: dict):
    try:
        return ok(SssService().soru_ekle(data))
    except Exception as e:
        return fail(str(e))


@router.put("/admin/sss/sorular/{sid}", dependencies=[Depends(require_admin)])
async def sss_soru_guncelle(sid: int, data: dict):
    try:
        return ok(SssService().soru_guncelle(sid, data))
    except Exception as e:
        return fail(str(e))


@router.delete("/admin/sss/sorular/{sid}", dependencies=[Depends(require_admin)])
async def sss_soru_sil(sid: int):
    try:
        return ok(SssService().soru_sil(sid))
    except Exception as e:
        return fail(str(e))


# ─── Canlı Destek ────────────────────────────────────────────────────────────
@router.post("/modul/canli-destek")
async def canli_destek_gonder(request: Request, data: dict, user=Depends(get_current_user)):
    try:
        svc = CanliDestekService()
        if user:
            data["kullanici_id"] = user.get("id")
        return ok(svc.olustur(data), "Mesajınız alındı")
    except Exception as e:
        return fail(str(e))


@router.get("/admin/canli-destek", dependencies=[Depends(require_admin)])
async def canli_destek_liste(durum: str = ""):
    try:
        svc = CanliDestekService()
        return ok({"mesajlar": svc.listele(durum), "acik_sayi": svc.sayac("acik")})
    except Exception as e:
        return fail(str(e))


@router.post("/admin/canli-destek/{did}/yanit", dependencies=[Depends(require_admin)])
async def canli_destek_yanit(did: int, data: dict):
    try:
        return ok(CanliDestekService().yanitla(did, data.get("yanit", "")))
    except Exception as e:
        return fail(str(e))


@router.patch("/admin/canli-destek/{did}/durum", dependencies=[Depends(require_admin)])
async def canli_destek_durum(did: int, data: dict):
    try:
        return ok(CanliDestekService().durum_degistir(did, data.get("durum", "kapali")))
    except Exception as e:
        return fail(str(e))


@router.delete("/admin/canli-destek/{did}", dependencies=[Depends(require_admin)])
async def canli_destek_sil(did: int):
    try:
        return ok(CanliDestekService().sil(did))
    except Exception as e:
        return fail(str(e))


# ─── CRM ─────────────────────────────────────────────────────────────────────
@router.get("/admin/crm", dependencies=[Depends(require_admin)])
async def crm_liste(durum: str = "", kaynak: str = "", arama: str = ""):
    try:
        svc = CrmService()
        return ok({"musteriler": svc.listele(durum, kaynak, arama), "istatistik": svc.istatistik()})
    except Exception as e:
        return fail(str(e))


@router.get("/admin/crm/{mid}", dependencies=[Depends(require_admin)])
async def crm_getir(mid: int):
    try:
        return ok(CrmService().getir(mid))
    except Exception as e:
        return fail(str(e))


@router.post("/admin/crm", dependencies=[Depends(require_admin)])
async def crm_olustur(data: dict, user=Depends(require_admin)):
    try:
        data["kullanici_id"] = user.get("id")
        return ok(CrmService().olustur(data))
    except Exception as e:
        return fail(str(e))


@router.put("/admin/crm/{mid}", dependencies=[Depends(require_admin)])
async def crm_guncelle(mid: int, data: dict):
    try:
        return ok(CrmService().guncelle(mid, data))
    except Exception as e:
        return fail(str(e))


@router.delete("/admin/crm/{mid}", dependencies=[Depends(require_admin)])
async def crm_sil(mid: int):
    try:
        return ok(CrmService().sil(mid))
    except Exception as e:
        return fail(str(e))


@router.post("/admin/crm/{mid}/iletisim", dependencies=[Depends(require_admin)])
async def crm_iletisim_ekle(mid: int, data: dict, user=Depends(require_admin)):
    try:
        data["musteri_id"] = mid
        data["kullanici_id"] = user.get("id")
        return ok(CrmService().iletisim_ekle(data))
    except Exception as e:
        return fail(str(e))


@router.get("/admin/crm/rapor/html", dependencies=[Depends(require_admin)])
async def crm_html_cikti():
    """CRM müşteri listesini HTML tablo olarak döndürür (admin)."""
    return HTMLResponse(CrmService().html_cikti(), media_type="text/html")


# ─── Sayfa-Widget Atama ──────────────────────────────────────────────────────
@router.get("/admin/sayfa-widgetler", dependencies=[Depends(require_admin)])
async def sayfa_widget_liste(sayfa_id: int = 0):
    try:
        svc = SayfaWidgetService()
        sayfalar = PageRepository().get_all()
        widgetlar = WidgetRepository(db).get_all()
        data = {"sayfalar": sayfalar, "widgetlar": widgetlar}
        if sayfa_id:
            data["atamalar"] = svc.listele(sayfa_id)
        else:
            data["atamalar"] = svc.listele()
        return ok(data)
    except Exception as e:
        return fail(str(e))


@router.post("/admin/sayfa-widgetler", dependencies=[Depends(require_admin)])
async def sayfa_widget_ekle(data: dict):
    try:
        sayfa_id = int(data.get("sayfa_id", 0))
        widget_id = int(data.get("widget_id", 0))
        return ok(SayfaWidgetService().atama_ekle(sayfa_id, widget_id))
    except Exception as e:
        return fail(str(e))


@router.delete("/admin/sayfa-widgetler", dependencies=[Depends(require_admin)])
async def sayfa_widget_kaldir(data: dict):
    try:
        sayfa_id = int(data.get("sayfa_id", 0))
        widget_id = int(data.get("widget_id", 0))
        return ok(SayfaWidgetService().atama_kaldir(sayfa_id, widget_id))
    except Exception as e:
        return fail(str(e))


@router.get("/public/sayfa-widgetler/{sayfa_id}")
async def sayfa_widgetler_public(sayfa_id: int):
    """Belirli sayfaya atanmış aktif widget'lar (öne çıkan)."""
    try:
        return ok(SayfaWidgetService().sayfa_widgetleri(sayfa_id))
    except Exception as e:
        return fail(str(e))


# ─── E-posta ─────────────────────────────────────────────────────────────────
@router.post("/admin/eposta/test", dependencies=[Depends(require_admin)])
async def eposta_test():
    try:
        return ok(EmailService().test())
    except Exception as e:
        return fail(str(e))


@router.post("/admin/eposta/gonder", dependencies=[Depends(require_admin)])
async def eposta_gonder(data: dict):
    try:
        sonuc = EmailService().gonder(
            data.get("alici", ""), data.get("konu", ""),
            data.get("icerik", ""), data.get("html", None),
        )
        if sonuc["success"]:
            return ok(sonuc)
        return fail(sonuc["message"])
    except Exception as e:
        return fail(str(e))


@router.get("/admin/eposta/log", dependencies=[Depends(require_admin)])
async def eposta_log():
    try:
        from backend.repositories.modul_repository import EmailLogRepository
        return ok(EmailLogRepository().listele())
    except Exception as e:
        return fail(str(e))


# ─── iyzico ──────────────────────────────────────────────────────────────────
@router.post("/admin/iyzico/test", dependencies=[Depends(require_admin)])
async def iyzico_test():
    try:
        return ok(IyzicoService().test())
    except Exception as e:
        return fail(str(e))


@router.get("/admin/iyzico/durum", dependencies=[Depends(require_admin)])
async def iyzico_durum():
    try:
        return ok(IyzicoService().durum())
    except Exception as e:
        return fail(str(e))


# ─── İletme bilgileri + Genel bilgiler (koda gömülü → admin'den düzenlenebilir)
# ─────────────────────────────────────────────────────────────────────────────
@router.get("/modul/iletme-bilgileri")
async def iletme_bilgileri_public():
    try:
        a = AyarRepository().get_all()
        import json as _json
        maddeler = []
        try:
            maddeler = _json.loads(a.get("iletme_maddeler", "[]"))
        except Exception:
            maddeler = []
        return ok({
            "baslik": a.get("iletme_baslik", ""),
            "aciklama": a.get("iletme_aciklama", ""),
            "maddeler": maddeler,
        })
    except Exception as e:
        return fail(str(e))


# ─── Ana sayfa düzeni (portföy sıralama + sayfa ana sayfada yayınlama) ──────
@router.get("/admin/ana-sayfa/duzen", dependencies=[Depends(require_admin)])
async def ana_sayfa_duzen():
    try:
        pr = PortfoyRepository(db)
        import json as _json
        portfoyler = []
        for r in pr.list(is_admin=True, durum=""):
            if r.get("ana_sayfa"):
                portfoyler.append({
                    "id": r["id"], "baslik": r.get("baslik"), "fiyat": r.get("fiyat"),
                    "ana_sira": r.get("ana_sira", 0), "durum": r.get("durum"),
                    "resimler": _json.loads(r.get("resimler") or "[]") if isinstance(r.get("resimler"), str) else (r.get("resimler") or []),
                })
        portfoyler.sort(key=lambda x: x["ana_sira"])
        sayfalar = [
            {"id": p["id"], "baslik": p["baslik"], "slug": p["slug"], "ana_sayfa": p.get("ana_sayfa", 0), "ana_sira": p.get("ana_sira", 0)}
            for p in PageRepository().get_all()
        ]
        sayfalar.sort(key=lambda x: x["ana_sira"])
        return ok({"portfoyler": portfoyler, "sayfalar": sayfalar})
    except Exception as e:
        return fail(str(e))


@router.post("/admin/ana-sayfa/portfoy/{pid}", dependencies=[Depends(require_admin)])
async def ana_sayfa_portfoy(pid: int, data: dict):
    try:
        aktif = 1 if data.get("ana_sayfa") else 0
        sira = int(data.get("ana_sira", 0))
        conn = db.connect()
        try:
            conn.execute("UPDATE portfoyler SET ana_sayfa=?, ana_sira=? WHERE id=?", (aktif, sira, pid))
            conn.commit()
        finally:
            conn.close()
        return ok({"id": pid, "ana_sayfa": aktif, "ana_sira": sira})
    except Exception as e:
        return fail(str(e))


@router.post("/admin/ana-sayfa/sayfa/{sid}", dependencies=[Depends(require_admin)])
async def ana_sayfa_sayfa(sid: int, data: dict):
    try:
        aktif = 1 if data.get("ana_sayfa") else 0
        sira = int(data.get("ana_sira", 0))
        conn = db.connect()
        try:
            conn.execute("UPDATE pages SET ana_sayfa=?, ana_sira=? WHERE id=?", (aktif, sira, sid))
            conn.commit()
        finally:
            conn.close()
        return ok({"id": sid, "ana_sayfa": aktif, "ana_sira": sira})
    except Exception as e:
        return fail(str(e))


@router.get("/modul/ana-sayfa/portfoyler")
async def ana_sayfa_portfoyler_public():
    """Ana sayfada yayınlanan portföyler (sıralı)."""
    try:
        pr = PortfoyRepository(db)
        import json as _json
        sonuc = []
        for r in pr.list(is_admin=False):
            if r.get("ana_sayfa") and r.get("durum") == "Aktif":
                r2 = dict(r)
                resim = _json.loads(r2.get("resimler") or "[]") if isinstance(r2.get("resimler"), str) else (r2.get("resimler") or [])
                sonuc.append({
                    "id": r2["id"], "baslik": r2.get("baslik"), "fiyat": r2.get("fiyat"),
                    "ana_kategori": r2.get("ana_kategori"), "alt_kategori": r2.get("alt_kategori"),
                    "ilce": r2.get("ilce"), "mahalle": r2.get("mahalle"),
                    "resimler": resim, "ana_sira": r2.get("ana_sira", 0),
                })
        sonuc.sort(key=lambda x: x["ana_sira"])
        return ok(sonuc)
    except Exception as e:
        return fail(str(e))