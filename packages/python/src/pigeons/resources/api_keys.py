from __future__ import annotations

from .._http import HttpClient, route
from .._types import ApiKey, ApiKeySelf, CreateApiKeyParams


class ApiKeys:
    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def create(self, params: CreateApiKeyParams) -> ApiKey:
        return self._http.post("/v1/api-keys", json=dict(params))

    def self(self) -> ApiKeySelf:
        """What the client's own key is: its type, organization, agent and scopes."""
        return self._http.get("/v1/api-keys/self")

    def list(self) -> dict:
        return self._http.get("/v1/api-keys")

    def revoke(self, id: str) -> dict:
        return self._http.delete(route("/v1/api-keys/{}", id))
