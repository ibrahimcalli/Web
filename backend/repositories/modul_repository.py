"""Rezervasyon, Ek Soru, SSS, Canlı Destek, CRM, Sayfa-Widget, E-posta Log Repository'leri."""
from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

from backend.db.database import row_to_dict, rows_to_dicts
from backend.repositories.base import BaseRepository


def _pjson(val: Any, d: Any = None) -> Any:
    if val is None or val == "":
        return d
    if isinstance(val, (dict, list)):
        return val
    try:
        return json.loads(val)
    except Exception:
        return d


def _generate_no() -> str:
    import datetime
    import random
    return "RZV-" + datetime.datetime.now().strftime("%Y%m%d%H%M%S") + str(random.randint(10, 99))


# ─── Rezervasyon ─────────────────────────────────────────────────────────────
class RezervasyonRepository(BaseRepository):
    def listele(self, durum: str = "") -> List[dict]:
        q = """SELECT r.*, p.baslik AS portfoy_baslik
               FROM rezervasyonlar r LEFT JOIN portfoyler p ON r.portfoy_id=p.id"""
        args: list = []
        if durum:
            q += " WHERE r.durum=?"
            args.append(durum)
        q += " ORDER BY r.olusturma DESC"
        return rows_to_dicts(self._fetchall(q, args))

    def getir(self, rid: int) -> Optional[dict]:
        return row_to_dict(self._fetchone("SELECT * FROM rezervasyonlar WHERE id=?", (rid,)))

    def olustur(self, data: dict) -> int:
        no = data.get("rezervasyon_no") or _generate_no()
        return self._execute(
            """INSERT INTO rezervasyonlar
               (rezervasyon_no,ad_soyad,telefon,email,tarih,saat,kisi,cocuk,mesaj,
                portfoy_id,tip,durum,cevap,kullanici_id)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                no, data.get("ad_soyad", ""), data.get("telefon", ""),
                data.get("email", ""), data.get("tarih", ""), data.get("saat", ""),
                data.get("kisi", ""), data.get("cocuk", ""), data.get("mesaj", ""),
                data.get("portfoy_id"), data.get("tip", "genel"),
                data.get("durum", "Beklemede"), data.get("cevap", ""),
                data.get("kullanici_id"),
            ),
        )

    def guncelle(self, rid: int, data: dict) -> bool:
        existing = self.getir(rid)
        if not existing:
            return False
        merged = {**existing, **data, "id": rid}
        self._execute(
            """UPDATE rezervasyonlar SET ad_soyad=?,telefon=?,email=?,tarih=?,saat=?,
               kisi=?,cocuk=?,mesaj=?,portfoy_id=?,tip=?,durum=?,cevap=?,
               guncelleme=datetime('now') WHERE id=?""",
            (
                merged["ad_soyad"], merged.get("telefon", ""), merged.get("email", ""),
                merged.get("tarih", ""), merged.get("saat", ""), merged.get("kisi", ""),
                merged.get("cocuk", ""), merged.get("mesaj", ""), merged.get("portfoy_id"),
                merged.get("tip", "genel"), merged.get("durum", "Beklemede"),
                merged.get("cevap", ""), rid,
            ),
        )
        return True

    def durum_degistir(self, rid: int, durum: str) -> bool:
        return self._execute(
            "UPDATE rezervasyonlar SET durum=?, guncelleme=datetime('now') WHERE id=?",
            (durum, rid),
        ) > 0

    def sil(self, rid: int) -> bool:
        return self._execute("DELETE FROM rezervasyonlar WHERE id=?", (rid,)) > 0


# ─── Ek Sorular ──────────────────────────────────────────────────────────────
class EkSoruRepository(BaseRepository):
    def listele(self, aktif_only: bool = False) -> List[dict]:
        q = "SELECT * FROM ek_sorular"
        if aktif_only:
            q += " WHERE aktif=1"
        q += " ORDER BY sira, id"
        sorular = rows_to_dicts(self._fetchall(q))
        for s in sorular:
            s["secenekler"] = _pjson(s.get("secenekler"), [])
            s["sayfalar"] = self._sayfa_ids(s["id"])
        return sorular

    def _sayfa_ids(self, soru_id: int) -> List[int]:
        rows = self._fetchall(
            "SELECT sayfa_id FROM soru_sayfalari WHERE soru_id=?", (soru_id,)
        )
        ids = []
        for r in rows:
            if r["sayfa_id"] is not None:
                ids.append(r["sayfa_id"])
        return ids

    def getir(self, sid: int) -> Optional[dict]:
        row = row_to_dict(self._fetchone("SELECT * FROM ek_sorular WHERE id=?", (sid,)))
        if row:
            row["secenekler"] = _pjson(row.get("secenekler"), [])
            row["sayfalar"] = self._sayfa_ids(sid)
        return row

    def olustur(self, data: dict) -> int:
        sayfalar = data.pop("sayfalar", None) or []
        sid = self._execute(
            """INSERT INTO ek_sorular (soru,tip,secenekler,zorunlu,aktif,sira)
               VALUES (?,?,?,?,?,?)""",
            (
                data.get("soru", ""), data.get("tip", "metin"),
                json.dumps(data.get("secenekler") or [], ensure_ascii=False),
                int(bool(data.get("zorunlu", False))),
                int(bool(data.get("aktif", True))),
                int(data.get("sira", 0)),
            ),
        )
        self._set_sayfalar(sid, sayfalar)
        return sid

    def guncelle(self, sid: int, data: dict) -> bool:
        sayfalar = data.pop("sayfalar", None)
        existing = self.getir(sid)
        if not existing:
            return False
        merged = {**existing, **data, "id": sid}
        self._execute(
            """UPDATE ek_sorular SET soru=?,tip=?,secenekler=?,zorunlu=?,aktif=?,sira=?
               WHERE id=?""",
            (
                merged["soru"], merged.get("tip", "metin"),
                json.dumps(merged.get("secenekler") or [], ensure_ascii=False),
                int(bool(merged.get("zorunlu", False))),
                int(bool(merged.get("aktif", True))),
                int(merged.get("sira", 0)), sid,
            ),
        )
        if sayfalar is not None:
            self._set_sayfalar(sid, sayfalar)
        return True

    def _set_sayfalar(self, sid: int, sayfalar: List[int]) -> None:
        conn = self._connect()
        try:
            conn.execute("DELETE FROM soru_sayfalari WHERE soru_id=?", (sid,))
            for pid in sayfalar:
                if pid is None:
                    continue
                conn.execute(
                    "INSERT OR IGNORE INTO soru_sayfalari (soru_id,sayfa_id) VALUES (?,?)",
                    (sid, pid),
                )
            conn.commit()
        finally:
            conn.close()

    def sil(self, sid: int) -> bool:
        return self._execute("DELETE FROM ek_sorular WHERE id=?", (sid,)) > 0

    def sayfa_icin(self, sayfa_id: Optional[int]) -> List[dict]:
        """Belirli sayfa (veya tüm sayfalar) için aktif sorular."""
        q = """SELECT DISTINCT s.* FROM ek_sorular s
               LEFT JOIN soru_sayfalari ss ON ss.soru_id=s.id
               WHERE s.aktif=1 AND (ss.sayfa_id IS NULL OR ss.sayfa_id=?)
               ORDER BY s.sira, s.id"""
        rows = rows_to_dicts(self._fetchall(q, (sayfa_id,)))
        for s in rows:
            s["secenekler"] = _pjson(s.get("secenekler"), [])
        return rows

    def yanit_kaydet(self, soru_id: int, deger: str, musteri_id: Optional[int]) -> int:
        return self._execute(
            "INSERT INTO soru_yanitlari (soru_id,musteri_id,deger) VALUES (?,?,?)",
            (soru_id, musteri_id, deger),
        )


# ─── SSS ─────────────────────────────────────────────────────────────────────
class SssRepository(BaseRepository):
    def kategoriler(self, aktif_only: bool = False) -> List[dict]:
        q = "SELECT * FROM sss_kategorileri"
        if aktif_only:
            q += " WHERE aktif=1"
        q += " ORDER BY sira, id"
        return rows_to_dicts(self._fetchall(q))

    def kategori_ekle(self, ad: str, sira: int = 0) -> int:
        return self._execute(
            "INSERT INTO sss_kategorileri (ad,sira,aktif) VALUES (?,?,1)", (ad, sira)
        )

    def kategori_guncelle(self, kid: int, ad: str, sira: int = 0, aktif: int = 1) -> bool:
        return self._execute(
            "UPDATE sss_kategorileri SET ad=?,sira=?,aktif=? WHERE id=?", (ad, sira, aktif, kid)
        ) > 0

    def kategori_sil(self, kid: int) -> bool:
        return self._execute("DELETE FROM sss_kategorileri WHERE id=?", (kid,)) > 0

    def sorulari(self, kategori_id: Optional[int] = None, aktif_only: bool = False) -> List[dict]:
        q = """SELECT s.*, k.ad AS kategori_ad FROM sss_sorulari s
               LEFT JOIN sss_kategorileri k ON s.kategori_id=k.id"""
        args: list = []
        cond = []
        if kategori_id is not None:
            cond.append("s.kategori_id=?")
            args.append(kategori_id)
        if aktif_only:
            cond.append("s.aktif=1")
        if cond:
            q += " WHERE " + " AND ".join(cond)
        q += " ORDER BY s.sira, s.id"
        return rows_to_dicts(self._fetchall(q, args))

    def soru_ekle(self, data: dict) -> int:
        return self._execute(
            """INSERT INTO sss_sorulari (kategori_id,soru,cevap,sira,aktif)
               VALUES (?,?,?,?,?)""",
            (
                data.get("kategori_id"), data.get("soru", ""), data.get("cevap", ""),
                int(data.get("sira", 0)), int(bool(data.get("aktif", True))),
            ),
        )

    def soru_guncelle(self, sid: int, data: dict) -> bool:
        existing = self.getir_soru(sid)
        if not existing:
            return False
        merged = {**existing, **data, "id": sid}
        self._execute(
            """UPDATE sss_sorulari SET kategori_id=?,soru=?,cevap=?,sira=?,aktif=? WHERE id=?""",
            (
                merged.get("kategori_id"), merged["soru"], merged.get("cevap", ""),
                int(merged.get("sira", 0)), int(bool(merged.get("aktif", True))), sid,
            ),
        )
        return True

    def getir_soru(self, sid: int) -> Optional[dict]:
        return row_to_dict(self._fetchone("SELECT * FROM sss_sorulari WHERE id=?", (sid,)))

    def soru_sil(self, sid: int) -> bool:
        return self._execute("DELETE FROM sss_sorulari WHERE id=?", (sid,)) > 0


# ─── Canlı Destek ────────────────────────────────────────────────────────────
class CanliDestekRepository(BaseRepository):
    def listele(self, durum: str = "") -> List[dict]:
        q = "SELECT * FROM canli_destek"
        if durum:
            q += " WHERE durum=?"
            qargs = [durum]
        else:
            qargs = []
        q += " ORDER BY olusturma DESC"
        return rows_to_dicts(self._fetchall(q, qargs))

    def olustur(self, data: dict) -> int:
        return self._execute(
            """INSERT INTO canli_destek (oturum,ad,email,mesaj,kullanici_id)
               VALUES (?,?,?,?,?)""",
            (
                data.get("oturum", ""), data.get("ad", ""), data.get("email", ""),
                data.get("mesaj", ""), data.get("kullanici_id"),
            ),
        )

    def yanitla(self, did: int, yanit: str) -> bool:
        return self._execute(
            """UPDATE canli_destek SET yanit=?,durum='yanitlandi',guncelleme=datetime('now')
               WHERE id=?""",
            (yanit, did),
        ) > 0

    def durum_degistir(self, did: int, durum: str) -> bool:
        return self._execute(
            "UPDATE canli_destek SET durum=?, guncelleme=datetime('now') WHERE id=?",
            (durum, did),
        ) > 0

    def sil(self, did: int) -> bool:
        return self._execute("DELETE FROM canli_destek WHERE id=?", (did,)) > 0

    def sayac(self, durum: str = "acik") -> int:
        row = self._fetchone(
            "SELECT COUNT(*) AS c FROM canli_destek WHERE durum=?", (durum,)
        )
        return int(row["c"]) if row else 0


# ─── CRM ─────────────────────────────────────────────────────────────────────
class CrmRepository(BaseRepository):
    def listele(self, durum: str = "", kaynak: str = "", arama: str = "") -> List[dict]:
        q = "SELECT * FROM crm_musteriler WHERE 1=1"
        args: list = []
        if durum:
            q += " AND durum=?"
            args.append(durum)
        if kaynak:
            q += " AND kaynak=?"
            args.append(kaynak)
        if arama:
            q += " AND (ad_soyad LIKE ? OR telefon LIKE ? OR email LIKE ?)"
            args += [f"%{arama}%"] * 3
        q += " ORDER BY guncelleme DESC"
        return rows_to_dicts(self._fetchall(q, args))

    def getir(self, mid: int) -> Optional[dict]:
        return row_to_dict(self._fetchone("SELECT * FROM crm_musteriler WHERE id=?", (mid,)))

    def olustur(self, data: dict) -> int:
        return self._execute(
            """INSERT INTO crm_musteriler
               (ad_soyad,telefon,email,kaynak,durum,ilgilenilen,butce,bolge,notlar,kullanici_id)
               VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (
                data.get("ad_soyad", ""), data.get("telefon", ""), data.get("email", ""),
                data.get("kaynak", "web"), data.get("durum", "Potansiyel"),
                data.get("ilgilenilen", ""), data.get("butce", ""), data.get("bolge", ""),
                data.get("notlar", ""), data.get("kullanici_id"),
            ),
        )

    def guncelle(self, mid: int, data: dict) -> bool:
        existing = self.getir(mid)
        if not existing:
            return False
        merged = {**existing, **data, "id": mid}
        self._execute(
            """UPDATE crm_musteriler SET ad_soyad=?,telefon=?,email=?,kaynak=?,durum=?,
               ilgilenilen=?,butce=?,bolge=?,notlar=?,guncelleme=datetime('now') WHERE id=?""",
            (
                merged["ad_soyad"], merged.get("telefon", ""), merged.get("email", ""),
                merged.get("kaynak", "web"), merged.get("durum", "Potansiyel"),
                merged.get("ilgilenilen", ""), merged.get("butce", ""),
                merged.get("bolge", ""), merged.get("notlar", ""), mid,
            ),
        )
        return True

    def sil(self, mid: int) -> bool:
        return self._execute("DELETE FROM crm_musteriler WHERE id=?", (mid,)) > 0

    def iletisim_ekle(self, data: dict) -> int:
        return self._execute(
            """INSERT INTO crm_iletisimler (musteri_id,tur,konu,icerik,kullanici_id)
               VALUES (?,?,?,?,?)""",
            (
                data.get("musteri_id"), data.get("tur", "not"), data.get("konu", ""),
                data.get("icerik", ""), data.get("kullanici_id"),
            ),
        )

    def iletisimler(self, musteri_id: int) -> List[dict]:
        return rows_to_dicts(
            self._fetchall(
                "SELECT * FROM crm_iletisimler WHERE musteri_id=? ORDER BY olusturma DESC",
                (musteri_id,),
            )
        )

    def istatistik(self) -> Dict[str, Any]:
        rows = self._fetchall(
            "SELECT durum, COUNT(*) AS c FROM crm_musteriler GROUP BY durum"
        )
        durumlar = {r["durum"]: int(r["c"]) for r in rows}
        toplam = sum(durumlar.values())
        return {
            "toplam": toplam,
            "durumlar": durumlar,
            "potansiyel": durumlar.get("Potansiyel", 0),
            "musteri": durumlar.get("Müşteri", 0),
            "kayip": durumlar.get("Kayıp", 0),
        }


# ─── Sayfa-Widget Atama ──────────────────────────────────────────────────────
class SayfaWidgetRepository(BaseRepository):
    def listele(self, sayfa_id: Optional[int] = None) -> List[dict]:
        q = """SELECT sw.id AS atama_id, sw.sayfa_id, sw.widget_id, sw.sira, sw.aktif AS atama_aktif,
               w.* FROM sayfa_widgetleri sw
               JOIN widgets w ON sw.widget_id=w.id"""
        args: list = []
        if sayfa_id is not None:
            q += " WHERE sw.sayfa_id=?"
            args.append(sayfa_id)
        q += " ORDER BY sw.sira, sw.id"
        return rows_to_dicts(self._fetchall(q, args))

    def atama_ekle(self, sayfa_id: int, widget_id: int, sira: int = 0) -> int:
        return self._execute(
            "INSERT OR IGNORE INTO sayfa_widgetleri (sayfa_id,widget_id,sira,aktif) VALUES (?,?,?,1)",
            (sayfa_id, widget_id, sira),
        )

    def atama_kaldir(self, sayfa_id: int, widget_id: int) -> bool:
        return self._execute(
            "DELETE FROM sayfa_widgetleri WHERE sayfa_id=? AND widget_id=?",
            (sayfa_id, widget_id),
        ) > 0

    def atama_sira(self, atama_id: int, sira: int) -> bool:
        return self._execute(
            "UPDATE sayfa_widgetleri SET sira=? WHERE id=?", (sira, atama_id)
        ) > 0

    def atama_toggle(self, atama_id: int, aktif: int) -> bool:
        return self._execute(
            "UPDATE sayfa_widgetleri SET aktif=? WHERE id=?", (int(aktif), atama_id)
        ) > 0

    def sayfa_widgetleri(self, sayfa_id: int) -> List[dict]:
        return rows_to_dicts(
            self._fetchall(
                """SELECT w.* FROM sayfa_widgetleri sw
                   JOIN widgets w ON sw.widget_id=w.id
                   WHERE sw.sayfa_id=? AND sw.aktif=1 AND w.aktif=1
                   ORDER BY sw.sira, sw.id""",
                (sayfa_id,),
            )
        )


# ─── E-posta Log ─────────────────────────────────────────────────────────────
class EmailLogRepository(BaseRepository):
    def ekle(self, alici: str, konu: str, icerik: str, durum: str = "hazir", hata: str = "") -> int:
        return self._execute(
            "INSERT INTO email_log (alici,konu,icerik,durum,hata) VALUES (?,?,?,?,?)",
            (alici, konu, icerik, durum, hata),
        )

    def guncelle(self, eid: int, durum: str, hata: str = "") -> bool:
        return self._execute(
            "UPDATE email_log SET durum=?,hata=? WHERE id=?", (durum, hata, eid)
        ) > 0

    def listele(self, limit: int = 100) -> List[dict]:
        return rows_to_dicts(
            self._fetchall("SELECT * FROM email_log ORDER BY olusturma DESC LIMIT ?", (limit,))
        )

    def temizle(self) -> bool:
        self._execute("DELETE FROM email_log")
        return True