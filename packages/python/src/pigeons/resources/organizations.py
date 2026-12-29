from __future__ import annotations

from urllib.parse import urlencode

from .._http import HttpClient, route
from .._types import (
    ApiKey,
    CreatedOrganization,
    CreateOrganizationParams,
    ListOrganizationsParams,
    Organization,
    PaginatedResponse,
    UpdateOrganizationParams,
    UpdateOrganizationSettingsParams,
)


class Organizations:
    """Every organization on a server. Needs a client with the server's platform key."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def create(self, params: CreateOrganizationParams) -> CreatedOrganization:
        """`apiKey` in the result is the organization's first admin key. It is only returned here."""
        return self._http.post("/v1/organizations", json=dict(params))

    def list(self, params: ListOrganizationsParams | None = None) -> PaginatedResponse[Organization]:
        qs: dict[str, str] = {}
        if params:
            if "cursor" in params:
                qs["cursor"] = params["cursor"]
            if "limit" in params:
                qs["limit"] = str(params["limit"])
            if "externalId" in params:
                qs["external_id"] = params["externalId"]
        return self._http.get(f"/v1/organizations?{urlencode(qs)}" if qs else "/v1/organizations")

    def get(self, id: str) -> Organization:
        return self._http.get(route("/v1/organizations/{}", id))

    def update(self, id: str, params: UpdateOrganizationParams) -> Organization:
        return self._http.patch(route("/v1/organizations/{}", id), json=dict(params))

    def delete(self, id: str) -> dict:
        """Deletes the organization and everything in it. This cannot be undone."""
        return self._http.delete(route("/v1/organizations/{}", id) + "?" + urlencode({"confirm": id}))

    def create_api_key(self, id: str, name: str) -> ApiKey:
        """Another admin key for the organization, for when its keys are lost."""
        return self._http.post(route("/v1/organizations/{}/api-keys", id), json={"name": name})

    def remove_domain(self, id: str, domain: str) -> dict:
        """Takes a domain away from the organization."""
        return self._http.delete(route("/v1/organizations/{}/domains/{}", id, domain))


class OwnOrganization:
    """The organization the client's own key belongs to."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def get(self) -> Organization:
        return self._http.get("/v1/organization")

    def update(self, params: UpdateOrganizationSettingsParams) -> Organization:
        """Sets the domain new agents get their address on, and the default sender."""
        return self._http.patch("/v1/organization", json=dict(params))
