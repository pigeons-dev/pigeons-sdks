from __future__ import annotations

import base64
import re
import time
import uuid
from typing import Any, NoReturn
from urllib.parse import quote, unquote

import httpx

from ._errors import PigeonsError, ValidationError, AuthError, NotFoundError, RateLimitError
from ._types import AttachmentFile

# Seconds until a request that got no answer is sent again
AGAIN_AFTER = (0.5, 2.0, 5.0)


def with_files(params: Any) -> dict[str, Any]:
    """A request as the API takes it: the bytes of each file as base64. Text is taken to be base64 already."""
    body = dict(params)
    if "from_" in body:
        # Sent as it is, the server would not know the word, and use the default sender without a sign
        sender = body.pop("from_")
        body.setdefault("from", sender)
    if body.get("attachments"):
        body["attachments"] = [
            {**file, "content": base64.b64encode(file["content"]).decode()} if isinstance(file["content"], (bytes, bytearray)) else dict(file)
            for file in body["attachments"]
        ]
    return body


def route(template: str, *values: object) -> str:
    """Builds the path of a request. Each value becomes exactly one part of the path, whatever it holds.

    An id often comes from a user of the product that is built with this SDK, and one such as ``../api-keys`` or
    ``msg_1/cancel`` would otherwise lead the request, with the product's API key, to another endpoint.
    """
    parts = []
    for value in values:
        text = str(value)
        # Encoding does not help with these: an address treats ".." the same however it is written
        if text in ("", ".", ".."):
            raise ValidationError(f"'{text}' is not a valid id", "invalid_id")
        parts.append(quote(text, safe=""))
    return template.format(*parts)


class HttpClient:
    def __init__(self, base_url: str, api_key: str) -> None:
        self._client = httpx.Client(
            base_url=base_url,
            headers={"Content-Type": "application/json", "x-api-key": api_key},
            timeout=30.0,
        )

    def request(self, method: str, path: str, *, json: Any = None, headers: dict[str, str] | None = None) -> Any:
        response = self._client.request(method, path, json=json, headers=headers)
        data = response.json() if response.content else None

        if not response.is_success:
            self._fail(response.status_code, data)
        return data

    @staticmethod
    def _fail(status_code: int, data: Any) -> NoReturn:
        """Turns a refusal of the server into the error for it."""
        error = (data or {}).get("error", {}) if isinstance(data, dict) else {}
        message = error.get("message", f"HTTP {status_code}")
        error_type = error.get("type", "unknown_error")
        code = error.get("code", "unknown")

        match status_code:
            case 400:
                raise ValidationError(message, code)
            case 401:
                raise AuthError(message)
            case 404:
                raise NotFoundError(message)
            case 429:
                raise RateLimitError(message, error.get("code", "rate_limited"))
            case _:
                raise PigeonsError(error_type, message, code, status_code)

    def get_file(self, path: str) -> AttachmentFile:
        """Fetches a file. The answer is its bytes, and what the server says about them is in the headers."""
        response = self._client.get(path)
        if not response.is_success:
            try:
                data = response.json()
            except ValueError:
                data = None
            self._fail(response.status_code, data)
        named = re.search(r"filename\*=UTF-8''([^;]+)", response.headers.get("content-disposition", ""), re.IGNORECASE)
        return {
            "filename": unquote(named.group(1)) if named else "attachment",
            "contentType": response.headers.get("x-attachment-content-type", "application/octet-stream"),
            "size": len(response.content),
            "content": response.content,
        }

    def get(self, path: str) -> Any:
        return self.request("GET", path)

    def post(self, path: str, json: Any = None, headers: dict[str, str] | None = None) -> Any:
        return self.request("POST", path, json=json, headers=headers)

    def post_once(self, path: str, json: Any = None) -> Any:
        """For a request that succeeds only once, such as taking a message.

        When the connection drops before its answer arrives, it is sent again with the same key, and the server gives
        the same answer instead of "already taken".
        """
        headers = {"Idempotency-Key": f"sdk-{uuid.uuid4()}"}
        for pause in (*AGAIN_AFTER, None):
            try:
                return self.request("POST", path, json=json, headers=headers)
            except httpx.TransportError:
                if pause is None:
                    raise
            except PigeonsError as err:
                if pause is None or err.code != "request_in_progress":
                    raise
            time.sleep(pause)

    def patch(self, path: str, json: Any) -> Any:
        return self.request("PATCH", path, json=json)

    def delete(self, path: str) -> Any:
        return self.request("DELETE", path)

    def close(self) -> None:
        self._client.close()
