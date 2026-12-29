from __future__ import annotations

from urllib.parse import urlencode

from .._http import HttpClient, route, with_files
from .._types import AttachmentFile, Email, SendEmailParams, ListEmailsParams, PaginatedResponse


class Emails:
    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def send(self, params: SendEmailParams, *, idempotency_key: str | None = None) -> Email:
        headers = {}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        return self._http.post("/v1/emails", json=with_files(params), headers=headers or None)

    def get(self, id: str) -> Email:
        return self._http.get(route("/v1/emails/{}", id))

    def attachment(self, id: str, attachment_id: str) -> AttachmentFile:
        """A file that was sent with an email, by the id the email lists it under."""
        return self._http.get_file(route("/v1/emails/{}/attachments/{}", id, attachment_id))

    def list(self, params: ListEmailsParams | None = None) -> PaginatedResponse[Email]:
        qs: dict[str, str] = {}
        if params:
            if "cursor" in params:
                qs["cursor"] = params["cursor"]
            if "limit" in params:
                qs["limit"] = str(params["limit"])
            if "status" in params:
                qs["status"] = params["status"]
        path = f"/v1/emails?{urlencode(qs)}" if qs else "/v1/emails"
        return self._http.get(path)

    def cancel(self, id: str) -> Email:
        return self._http.post(route("/v1/emails/{}/cancel", id), json={})

    def batch(self, emails: list[SendEmailParams]) -> list[Email]:
        return self._http.post("/v1/emails/batch", json=[with_files(e) for e in emails])
