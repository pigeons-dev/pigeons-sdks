from __future__ import annotations

from urllib.parse import urlencode

from .._http import HttpClient, route
from .._types import (
    ConnectSlackParams,
    HeldMessage,
    ListSlackMessagesParams,
    PaginatedResponse,
    SendSlackMessageParams,
    SlackConnection,
    SlackMessage,
    SlackTokens,
    UpdateSlackParams,
)


class SlackMessages:
    """Messages between an agent and people in Slack."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def send(self, agent: str, params: SendSlackMessageParams) -> SlackMessage | HeldMessage:
        """Writes Markdown to a channel or a person, or answers a message in its thread when "to" is its id.

        With the agent's own key, a message that people outside the workspace can read is held until a person
        approves it. The result then has `status` "held" and an `approvalId` for `approvals.wait`.
        """
        return self._http.post(route("/v1/agents/{}/slack/messages", agent), json=dict(params))

    def list(self, agent: str, params: ListSlackMessagesParams | None = None) -> PaginatedResponse[SlackMessage]:
        """Newest first. "wait" holds the answer back until there is a message."""
        values = {key: str(value).lower() if isinstance(value, bool) else value for key, value in (params or {}).items()}
        return self._http.get(route("/v1/agents/{}/slack/messages", agent) + ("?" + urlencode(values) if values else ""))

    def get(self, agent: str, id: str) -> SlackMessage:
        return self._http.get(route("/v1/agents/{}/slack/messages/{}", agent, id))

    def take(self, agent: str, id: str) -> SlackMessage:
        """Takes a new message, so that only one copy of the agent answers it. Raises when another one was first."""
        return self._http.post_once(route("/v1/agents/{}/slack/messages/{}/take", agent, id), json={})

    def working(self, agent: str, id: str, working: bool = True) -> dict:
        """Shows in Slack that the agent is working on a message, or stops showing it."""
        return self._http.post(route("/v1/agents/{}/slack/messages/{}/working", agent, id), json={"working": working})


class AgentSlack:
    """The Slack app of an agent. Everything but reading it needs an admin key."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http
        self.messages = SlackMessages(http)

    def connect(self, agent: str, params: ConnectSlackParams) -> SlackConnection:
        """Creates the app with a Slack app configuration token. A person then opens "installUrl"."""
        return self._http.post(route("/v1/agents/{}/slack", agent), json=dict(params))

    def get(self, agent: str) -> SlackConnection:
        return self._http.get(route("/v1/agents/{}/slack", agent))

    def install_link(self, agent: str) -> SlackConnection:
        """A new link to install the app. The last one stops working."""
        return self._http.post(route("/v1/agents/{}/slack/install-link", agent), json={})

    def set_tokens(self, agent: str, tokens: SlackTokens) -> SlackConnection:
        """Hands over tokens copied from Slack, which finishes an installation on a server without a public address."""
        return self._http.post(route("/v1/agents/{}/slack/tokens", agent), json=dict(tokens))

    def update(self, agent: str, params: UpdateSlackParams) -> SlackConnection:
        """Chooses where approvals and news are posted, and who may press the approval buttons."""
        return self._http.patch(route("/v1/agents/{}/slack", agent), json=dict(params))

    def disconnect(self, agent: str) -> dict:
        return self._http.delete(route("/v1/agents/{}/slack", agent))
