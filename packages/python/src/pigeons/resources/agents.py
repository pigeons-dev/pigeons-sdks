from __future__ import annotations

from urllib.parse import urlencode

from .._http import HttpClient, route, with_files
from .._types import (
    Agent,
    CreateAgentParams,
    HeldMessage,
    InboxMessage,
    ListAgentsParams,
    PaginatedResponse,
    SendInboxMessageParams,
    UpdateAgentParams,
)
from .approvals import AgentRules
from .inboxes import InboxMessages, InboxThreads, ScheduledMessages, _set_labels
from .a2a import AgentA2a
from .slack import AgentSlack
from .tasks import AgentTasks


class AgentMessages(InboxMessages):
    def __init__(self, http: HttpClient) -> None:
        super().__init__(http, "/v1/agents")

    def send(self, agent: str, params: SendInboxMessageParams) -> InboxMessage | HeldMessage:
        """Sends an email as the agent.

        With the agent's own key, a message to someone new can be held until a person approves it. The result then
        has `status` "held" and an `approvalId` for `approvals.wait`.
        """
        return self._http.post(route("/v1/agents/{}/messages", agent), json=with_files(params))


class Agents:
    """Agents, by handle or id. A client with an agent key can use "me" for its own agent."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http
        self.messages = AgentMessages(http)
        self.threads = InboxThreads(http, "/v1/agents")
        self.scheduled = ScheduledMessages(http, "/v1/agents")
        self.rules = AgentRules(http)
        self.tasks = AgentTasks(http)
        self.slack = AgentSlack(http)
        self.a2a = AgentA2a(http)

    def directory(self, agent: str) -> dict:
        """The agents this one can give tasks to, under "data"."""
        return self._http.get(route("/v1/agents/{}/directory", agent))

    def create(self, params: CreateAgentParams) -> Agent:
        return self._http.post("/v1/agents", json=dict(params))

    def list(self, params: ListAgentsParams | None = None) -> PaginatedResponse[Agent]:
        qs: dict[str, str] = {}
        if params:
            if "cursor" in params:
                qs["cursor"] = params["cursor"]
            if "limit" in params:
                qs["limit"] = str(params["limit"])
            if "status" in params:
                qs["status"] = params["status"]
            _set_labels(qs, params.get("labels") or ([params["label"]] if "label" in params else None))
        return self._http.get(f"/v1/agents?{urlencode(qs)}" if qs else "/v1/agents")

    def get(self, agent: str) -> Agent:
        return self._http.get(route("/v1/agents/{}", agent))

    def me(self) -> Agent:
        """The agent an agent key belongs to."""
        return self.get("me")

    def update(self, agent: str, params: UpdateAgentParams) -> Agent:
        return self._http.patch(route("/v1/agents/{}", agent), json=dict(params))

    def delete(self, agent: str) -> dict:
        """Deletes the agent and its keys. Its mail is kept, but the address cannot be used again."""
        return self._http.delete(route("/v1/agents/{}", agent))
