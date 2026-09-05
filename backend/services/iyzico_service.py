"""iyzico Ödeme servisi — CheckoutForm (ödeme sayfası) API v2.

iyzico PKI imzalama kuralı: istek alanları (public olmayan + sabit sıra) ':' ile
birleştirilir, HMAC-SHA256(secret, concatenated) ile imzalanır ve
'Authorization: IYZWS <api_key>:' + base64(hmac) başlığıyla gönderilir.

Ayarlar (site_ayarlari):
  iyzico_aktif, iyzico_sandbox, iyzico_api_key, iyzico_secret_key,
  iyzico_base_url, iyzico_odeme_basligi

Kurulum adımı: Bu servis tam fonksiyonel bir başlangıç noktası sağlar.
Sandbox anahtarlarıyla test edilebilir; canlı modda üye işyeri hesabı gerekir.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import urllib.request
import urllib.parse
from typing import Any, Dict, List, Optional

from backend.repositories.misc_repository import AyarRepository


class IyzicoService:
    def __init__(self, ayarlar: Optional[AyarRepository] = None):
        self.ayarlar = ayarlar or AyarRepository()

    def _cfg(self) -> dict:
        a = self.ayarlar.get_all()
        return {
            "aktif": a.get("iyzico_aktif") == "1",
            "sandbox": a.get("iyzico_sandbox") == "1",
            "api_key": a.get("iyzico_api_key", ""),
            "secret": a.get("iyzico_secret_key", ""),
            "base_url": a.get("iyzico_base_url", "https://sandbox-api.iyzipay.com"),
            "baslik": a.get("iyzico_odeme_basligi", "Gayrimenkul Ödeme"),
        }

    def durum(self) -> dict:
        cfg = self._cfg()
        return {
            "aktif": cfg["aktif"],
            "sandbox": cfg["sandbox"],
            "yapilandirildi": bool(cfg["api_key"] and cfg["secret"]),
            "base_url": cfg["base_url"],
        }

    def _headers(self, secret: str, concat_str: str) -> dict:
        hmac_digest = hmac.new(
            secret.encode("utf-8"),
            concat_str.encode("utf-8"),
            hashlib.sha256,
        ).digest()
        b64 = base64.b64encode(hmac_digest).decode("utf-8")
        return {"Authorization": "IYZWS " + self._cfg()["api_key"] + ":" + b64}

    def _imzala(self, params: Dict[str, Any]) -> str:
        """PKI stringi: sabit alan sırasına göre ':' birleşimi."""
        key_order = [
            "locale", "conversationId", "price", "paidPrice", "currency",
            "basketId", "paymentGroup", "buyer", "shippingAddress",
            "billingAddress", "basketItems", "paymentSource", "callbackUrl",
            "enabledInstallments", "debitCardAllowed", "forceThreeDS",
        ]
        parts = [str(params.get(k, "")) for k in key_order if k in params]
        return ":".join(parts)

    def _post(self, path: str, params: Dict[str, Any]) -> Dict[str, Any]:
        cfg = self._cfg()
        if not cfg["api_key"] or not cfg["secret"]:
            raise ValueError("iyzico API anahtarları tanımlı değil")
        concat = self._imzala(params)
        headers = self._headers(cfg["secret"], concat)
        headers["Content-Type"] = "application/json"
        req = urllib.request.Request(
            cfg["base_url"] + path,
            data=json.dumps(params).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "ignore")
            try:
                return json.loads(body)
            except Exception:
                raise ValueError(f"iyzico HTTP {e.code}: {body}")

    def initialize(self, price: float, currency: str = "TRY",
                   ad_soyad: str = "", email: str = "", telefon: str = "",
                   callback_url: str = "", adres: str = "",
                   aciklama: str = "") -> dict:
        """CheckoutForm Initialize — ödeme sayfası token'i döner."""
        cfg = self._cfg()
        if not cfg["aktif"]:
            raise ValueError("iyzico ödemesi etkin değil")
        if not price or price <= 0:
            raise ValueError("Geçersiz tutar")
        import uuid
        conversation = "konv-" + uuid.uuid4().hex[:12]
        basket_id = "sepet-" + uuid.uuid4().hex[:10]
        price_str = f"{float(price):.2f}"

        buyer = {
            "id": email or "musteri-" + uuid.uuid4().hex[:8],
            "name": (ad_soyad or "Müşteri").split()[0][:30],
            "surname": ((ad_soyad or " ").split()[-1:] or [""])[0][:30] or "Müşteri",
            "email": email or "musteri@example.com",
            "identityNumber": "11111111111",
            "registrationAddress": adres or "Fethiye / Muğla",
            "city": "Muğla",
            "country": "Turkey",
            "ip": "85.100.0.1",
        }
        address = {
            "address": adres or "Fethiye / Muğla",
            "contactName": ad_soyad or "Müşteri",
            "city": "Muğla",
            "country": "Turkey",
        }
        basket_item = {
            "id": basket_id,
            "name": aciklama or cfg["baslik"],
            "category1": "Gayrimenkul",
            "itemType": "VIRTUAL",
            "price": price_str,
        }
        params = {
            "locale": "tr",
            "conversationId": conversation,
            "price": price_str,
            "paidPrice": price_str,
            "currency": currency,
            "basketId": basket_id,
            "paymentGroup": "PRODUCT",
            "buyer": buyer,
            "shippingAddress": address,
            "billingAddress": address,
            "basketItems": [basket_item],
            "callbackUrl": callback_url,
            "paymentSource": "WEB",
            "enabledInstallments": [1],
        }
        return self._post("/payment/iyzipos/checkoutform/initialize", params)

    def retrieve(self, token: str) -> dict:
        """CheckoutForm Result — ödeme sonucunu sorgula."""
        import uuid
        params = {
            "locale": "tr",
            "conversationId": "konv-" + uuid.uuid4().hex[:12],
            "token": token,
        }
        return self._post("/payment/iyzipos/checkoutform/initialize/ecom/retrieve", params)

    def test(self) -> dict:
        """Yapılandırma kontrolü + sahte initialize denemesi."""
        cfg = self._cfg()
        if not cfg["api_key"] or not cfg["secret"]:
            return {"success": False, "message": "API anahtarları tanımlı değil"}
        try:
            sonuc = self.initialize(
                price=1.0, ad_soyad="Test Müşteri", email="test@example.com",
                aciklama="iyzico entegrasyon testi",
            )
            durum = sonuc.get("status")
            if durum == "success":
                return {"success": True, "message": "iyzico bağlantısı başarılı (sandbox)", "veri": sonuc}
            return {"success": False, "message": sonuc.get("errorMessage", "Test başarısız"), "veri": sonuc}
        except Exception as e:
            return {"success": False, "message": str(e)}