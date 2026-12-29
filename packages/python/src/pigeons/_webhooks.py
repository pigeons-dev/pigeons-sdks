from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import re
import time
from collections.abc import Mapping, Sequence
from typing import Any

from ._errors import PigeonsError


class WebhookVerificationError(PigeonsError):
    """A delivery that is not from your Pigeons server, or that someone sent again later.

    Answer it with 400 and do nothing else.
    """

    def __init__(self, message: str, code: str) -> None:
        super().__init__("webhook_verification_error", message, code, 400)


def _header(headers: Mapping[str, Any], name: str) -> str | None:
    for key, value in headers.items():
        if str(key).lower() == name:
            first = value[0] if isinstance(value, (list, tuple)) and value else value
            # A stranger writes these. Anything that is not text counts as missing
            return first if isinstance(first, str) else None
    return None


def _key_of(secret: str) -> bytes:
    """The key a secret signs with: the bytes after ``whsec_`` when they are base64, as Standard Webhooks defines it."""
    encoded = secret.removeprefix("whsec_")
    if len(encoded) % 4 == 0 and re.fullmatch(r"[A-Za-z0-9+/]+={0,2}", encoded):
        return base64.b64decode(encoded)
    return encoded.encode()


def verify_webhook(
    body: str | bytes,
    headers: Mapping[str, Any],
    secret: str | Sequence[str],
    tolerance_seconds: int = 300,
) -> dict[str, Any]:
    """Checks that a webhook delivery came from your Pigeons server and is not an old one sent again.

    Returns its event as a dict with ``event`` and ``data``, and raises ``WebhookVerificationError`` otherwise.

    Pass the body exactly as it arrived, as text or bytes, not parsed JSON. ``secret`` is the ``whsec_...`` value you
    got when the webhook was created. While you replace a secret, pass the old and the new one as a list.
    """
    message_id = _header(headers, "webhook-id")
    timestamp = _header(headers, "webhook-timestamp")
    signatures = _header(headers, "webhook-signature")
    if not message_id or not timestamp or not signatures:
        raise WebhookVerificationError(
            "The webhook-id, webhook-timestamp and webhook-signature headers are needed", "missing_headers"
        )
    secrets = [value for value in ([secret] if isinstance(secret, str) else list(secret)) if value]
    if not secrets:
        raise WebhookVerificationError("No secret was given to check the signature with", "missing_secret")

    if not re.fullmatch(r"[0-9]{1,12}", timestamp) or abs(time.time() - int(timestamp)) > tolerance_seconds:
        raise WebhookVerificationError("The delivery is too old, or its time is not valid", "timestamp_out_of_range")

    # The signature is over the bytes that arrived, whatever they are
    raw = bytes(body) if isinstance(body, (bytes, bytearray)) else body.encode()
    signed = f"{message_id}.{timestamp}.".encode() + raw
    given: list[bytes] = []
    for entry in signatures.split(" "):
        if not entry.startswith("v1,"):
            continue
        try:
            given.append(base64.b64decode(entry[3:], validate=True))
        except (binascii.Error, ValueError):
            continue

    valid = False
    for candidate in secrets:
        expected = hmac.new(_key_of(candidate), signed, hashlib.sha256).digest()
        # Every candidate is compared, also after a match
        for signature in given:
            if hmac.compare_digest(signature, expected):
                valid = True
    if not valid:
        raise WebhookVerificationError("The signature does not match", "invalid_signature")

    try:
        return json.loads(raw)
    except ValueError as err:
        raise WebhookVerificationError("The body is not JSON", "invalid_body") from err
