from __future__ import annotations

from urllib.parse import urlencode

from .._http import HttpClient, route
from .._types import AddSuppressionParams, ListSuppressionsParams, PaginatedResponse, Suppression


class Suppressions:
    """The addresses an organization no longer writes to.

    Hard bounces and spam reports add to the list by themselves, and every way of sending refuses an address on it
    with the code ``recipient_suppressed``.
    """

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def list(self, params: ListSuppressionsParams | None = None) -> PaginatedResponse[Suppression]:
        qs: dict[str, str] = {}
        if params:
            if "cursor" in params:
                qs["cursor"] = params["cursor"]
            if "limit" in params:
                qs["limit"] = str(params["limit"])
            if "reason" in params:
                qs["reason"] = params["reason"]
        return self._http.get(f"/v1/suppressions?{urlencode(qs)}" if qs else "/v1/suppressions")

    def add(self, params: AddSuppressionParams) -> Suppression:
        """Stops sending to an address, for example because its owner asked for it."""
        return self._http.post("/v1/suppressions", json=dict(params))

    def get(self, id_or_address: str) -> Suppression:
        return self._http.get(route("/v1/suppressions/{}", id_or_address))

    def remove(self, id_or_address: str) -> dict:
        """Lets an address be written to again. If it bounces once more, it comes back and counts against the organization."""
        return self._http.delete(route("/v1/suppressions/{}", id_or_address))
