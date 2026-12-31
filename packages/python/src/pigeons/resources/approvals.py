from __future__ import annotations

import time
from urllib.parse import urlencode

from .._http import HttpClient, route
from .._types import (
    Approval,
    ApproveParams,
    AttachmentFile,
    AuditEntry,
    ContactRule,
    CreateContactRuleParams,
    ListApprovalsParams,
    ListAuditParams,
    PaginatedResponse,
    RejectParams,
)


def _query(params: dict | None) -> str:
    return f"?{urlencode({k: str(v) for k, v in params.items()})}" if params else ""


class Approvals:
    """Messages waiting for a person. With an agent key: its own, to read, wait for and withdraw."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def list(self, params: ListApprovalsParams | None = None) -> PaginatedResponse[Approval]:
        return self._http.get("/v1/approvals" + _query(dict(params) if params else None))

    def attachment(self, id: str, attachment_id: str) -> AttachmentFile:
        """A file of a message that waits, by the id under message.attachments: what would be sent along."""
        return self._http.get_file(route("/v1/approvals/{}/attachments/{}", id, attachment_id))

    def get(self, id: str) -> Approval:
        return self._http.get(route("/v1/approvals/{}", id))

    def wait(self, id: str, timeout: float | None = None) -> Approval:
        """Waits until someone decides, and returns the approval.

        When `timeout` seconds pass first, it is returned still "pending": nothing was sent, and it can be waited
        for again. Without a timeout it waits until the approval expires.
        """
        until = None if timeout is None else time.monotonic() + timeout
        while True:
            left = 25.0 if until is None else max(0.0, min(25.0, until - time.monotonic()))
            approval = self._http.get(route("/v1/approvals/{}", id) + f"?wait={int(left + 0.999)}")
            if approval["status"] != "pending" or (until is not None and time.monotonic() >= until):
                return approval

    def approve(self, id: str, params: ApproveParams | None = None) -> Approval:
        """Sends the message. Needs an admin key."""
        return self._http.post(route("/v1/approvals/{}/approve", id), json=dict(params or {}))

    def reject(self, id: str, params: RejectParams | None = None) -> Approval:
        """Drops the message. Needs an admin key."""
        return self._http.post(route("/v1/approvals/{}/reject", id), json=dict(params or {}))

    def cancel(self, id: str) -> Approval:
        """Withdraws the message."""
        return self._http.post(route("/v1/approvals/{}/cancel", id), json={})


class Rules:
    """Contact rules that apply to every agent. Those of one agent are under `agents.rules`."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def list(self) -> dict:
        return self._http.get("/v1/rules")

    def create(self, params: CreateContactRuleParams) -> ContactRule:
        return self._http.post("/v1/rules", json=dict(params))

    def delete(self, id: str) -> dict:
        return self._http.delete(route("/v1/rules/{}", id))


class AgentRules:
    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def list(self, agent: str) -> dict:
        """The agent's rules, and those of the organization, which apply to it too."""
        return self._http.get(route("/v1/agents/{}/rules", agent))

    def create(self, agent: str, params: CreateContactRuleParams) -> ContactRule:
        return self._http.post(route("/v1/agents/{}/rules", agent), json=dict(params))

    def delete(self, agent: str, id: str) -> dict:
        return self._http.delete(route("/v1/agents/{}/rules/{}", agent, id))


class Audit:
    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def list(self, params: ListAuditParams | None = None) -> PaginatedResponse[AuditEntry]:
        return self._http.get("/v1/audit" + _query(dict(params) if params else None))
