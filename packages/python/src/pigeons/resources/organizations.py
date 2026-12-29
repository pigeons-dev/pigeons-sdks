from __future__ import annotations

from typing import Any
from urllib.parse import urlencode

from .._http import HttpClient, route
from .._types import (
    ApiKey,
    CreatedOrganization,
    CreateOrganizationParams,
    ErasedPerson,
    ListOrganizationsParams,
    Organization,
    PaginatedResponse,
    SendingStatus,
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

    def sending(self, id: str) -> SendingStatus:
        """Whether the organization may send email, and how much of its mail bounced or was reported as spam."""
        return self._http.get(route("/v1/organizations/{}/sending", id))

    def pause_sending(self, id: str) -> SendingStatus:
        """Stops all email the organization sends. Its keys go on working."""
        return self._http.post(route("/v1/organizations/{}/sending/pause", id), json={})

    def resume_sending(self, id: str) -> SendingStatus:
        """Lets a paused organization send again. Its bounces and complaints are counted afresh."""
        return self._http.post(route("/v1/organizations/{}/sending/resume", id), json={})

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

    def sending(self) -> SendingStatus:
        """Whether the organization may send email, its daily limit, and how its mail has fared. Needs an admin key."""
        return self._http.get("/v1/organization/sending")

    def pause_sending(self) -> SendingStatus:
        """Stops all email the organization sends. With several organizations on a server only the platform key can."""
        return self._http.post("/v1/organization/sending/pause", json={})

    def resume_sending(self) -> SendingStatus:
        return self._http.post("/v1/organization/sending/resume", json={})

    def export(self) -> dict[str, Any]:
        """Everything the organization holds: agents, mail, contacts, rules, tasks and the log.

        Keys, secrets and tokens are left out. Needs a key without scopes. The answer can be large: it holds
        every message.
        """
        return self._http.get("/v1/organization/export")

    def erase(self, address: str, keep_contactable: bool = False) -> ErasedPerson:
        """Deletes what the organization holds about one address.

        That is the contact, mail to and from it, held messages and rules. The address stays on the suppression
        list, as a hash, unless keep_contactable is set. This cannot be undone. Needs a key without scopes.
        """
        return self._http.post("/v1/organization/erase", json={"address": address, "keepContactable": keep_contactable})
