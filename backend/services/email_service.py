"""E-posta servisi — SMTP ile gerçek gönderim + DB log kaydı.

Ayarlar (site_ayarlari):
  email_aktif, email_smtp_host, email_smtp_port, email_smtp_ssl,
  email_smtp_user, email_smtp_pass, email_gonderen, email_gonderen_adres

Test için SMTP devre dışıyken gönderim taklit edilir (log'a yazılır) — böylece
panel üzerinden "Test E-postası Gönder" butonu her zaman çalışır ve sonucu
email_log tablosuna yazar.
"""
from __future__ import annotations

import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

from backend.repositories.misc_repository import AyarRepository
from backend.repositories.modul_repository import EmailLogRepository

logger = logging.getLogger(__name__)


class EmailService:
    def __init__(self, ayarlar: Optional[AyarRepository] = None):
        self.ayarlar = ayarlar or AyarRepository()
        self.log = EmailLogRepository()

    def _konfig(self) -> dict:
        a = self.ayarlar.get_all()
        return {
            "aktif": a.get("email_aktif") == "1",
            "host": a.get("email_smtp_host", ""),
            "port": int(a.get("email_smtp_port") or "587"),
            "ssl": a.get("email_smtp_ssl") == "1",
            "user": a.get("email_smtp_user", ""),
            "pass": a.get("email_smtp_pass", ""),
            "gonderen": a.get("email_gonderen", ""),
            "gonderen_adres": a.get("email_gonderen_adres", ""),
        }

    def gonder(self, alici: str, konu: str, icerik: str, html: Optional[str] = None) -> dict:
        """E-posta gönder. Başarılı/Hata durumunu email_log'a yazar."""
        if not alici:
            return {"success": False, "message": "Alıcı adresi gerekli"}
        cfg = self._konfig()
        gonderen_adres = cfg["gonderen_adres"] or cfg["user"] or "noreply@localhost"
        gonderen_adi = cfg["gonderen"] or "Portföy Gayrimenkul"

        try:
            if not cfg["aktif"] or not cfg["host"] or not cfg["user"]:
                # SMTP yapılandırılmamış → test modu: sadece log
                eid = self.log.ekle(alici, konu, icerik, "hazir", "SMTP yapılandırılmamış (test modu)")
                self.log.guncelle(eid, "gonderildi", "test modu (SMTP devre dışı)")
                return {"success": True, "message": "Test modunda loglandı (SMTP ayarlanmamış)", "eid": eid}

            msg = MIMEMultipart("alternative")
            msg["From"] = f"{gonderen_adi} <{gonderen_adres}>"
            msg["To"] = alici
            msg["Subject"] = konu
            msg.attach(MIMEText(icerik, "plain", "utf-8"))
            if html:
                msg.attach(MIMEText(html, "html", "utf-8"))

            if cfg["ssl"]:
                server = smtplib.SMTP_SSL(cfg["host"], cfg["port"], timeout=30)
            else:
                server = smtplib.SMTP(cfg["host"], cfg["port"], timeout=30)
                server.ehlo()
                server.starttls()
                server.ehlo()
            try:
                server.login(cfg["user"], cfg["pass"])
                server.sendmail(gonderen_adres, [alici], msg.as_string())
            finally:
                try:
                    server.quit()
                except Exception:
                    pass

            eid = self.log.ekle(alici, konu, icerik, "gonderildi")
            return {"success": True, "message": "E-posta gönderildi", "eid": eid}
        except Exception as e:
            logger.error("E-posta gönderilemedi: %s", e)
            eid = self.log.ekle(alici, konu, icerik, "hata", str(e))
            return {"success": False, "message": f"E-posta gönderilemedi: {e}", "eid": eid}

    def test(self) -> dict:
        """Yapılandırmayı kontrol eder ve test e-postası gönderir."""
        cfg = self._konfig()
        alici = self.ayarlar.get("email") or cfg["gonderen_adres"]
        if not alici:
            return {"success": False, "message": "E-posta adresi (Site Ayarları) tanımlı değil"}
        return self.gonder(
            alici,
            "E-posta Test Mesajı",
            "Bu bir test mesajıdır. E-posta sistemi çalışıyor.",
        )