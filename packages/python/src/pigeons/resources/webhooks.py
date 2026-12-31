from __future__ import annotations

from urllib.parse import urlencode

from .._http import HttpClient, route
from .._types import (
    Webhook,
    CreateWebhookParams,
    UpdateWebhookParams,
    ListWebhooksParams,
    PaginatedResponse,
    WebhookDelivery,
)


class Webhooks:
    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def create(self, params: CreateWebhookParams) -> Webhook:
        return self._http.post("/v1/webhooks", json=dict(params))

    def list(self, params: ListWebhooksParams | None = None) -> PaginatedResponse[Webhook]:
        qs: dict[str, str] = {}
        if params:
            if "cursor" in params:
                qs["cursor"] = params["cursor"]
            if "limit" in params:
                qs["limit"] = str(params["limit"])
        path = f"/v1/webhooks?{urlencode(qs)}" if qs else "/v1/webhooks"
        return self._http.get(path)

    def get(self, id: str) -> Webhook:
        return self._http.get(route("/v1/webhooks/{}", id))

    def update(self, id: str, params: UpdateWebhookParams) -> Webhook:
        return self._http.patch(route("/v1/webhooks/{}", id), json=dict(params))

    def deliveries(self, id: str, params: ListWebhooksParams | None = None) -> PaginatedResponse[WebhookDelivery]:
        """What was sent to a webhook and how it answered, newest first."""
        qs = {key: str(value) for key, value in (params or {}).items()}
        return self._http.get(route("/v1/webhooks/{}/deliveries", id) + (f"?{urlencode(qs)}" if qs else ""))

    def replay(self, id: str, delivery_id: str) -> dict:
        """Sends a delivery again, with the same `webhook-id`."""
        return self._http.post(route("/v1/webhooks/{}/deliveries/{}/replay", id, delivery_id), json={})

    def rotate_secret(self, id: str) -> Webhook:
        """Gives the webhook a new secret, returned here and nowhere else.

        Deliveries are signed with the old one too for 24 hours: pass both to ``verify_webhook`` until you have
        changed your receiver.
        """
        return self._http.post(route("/v1/webhooks/{}/rotate-secret", id), json={})

    def delete(self, id: str) -> dict:
        return self._http.delete(route("/v1/webhooks/{}", id))
