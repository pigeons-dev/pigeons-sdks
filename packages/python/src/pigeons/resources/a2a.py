from __future__ import annotations

from .._http import HttpClient, route
from .._types import A2aSettings, AddOutsideAgentParams, OutsideAgent


class AgentA2a:
    """The agents on other servers that one of ours works with, over the A2A protocol. Needs an admin key."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def get(self, agent: str) -> A2aSettings:
        """Whether the agent can be reached from other servers, its address there, and the outside agents it knows."""
        return self._http.get(route("/v1/agents/{}/a2a", agent))

    def enable(self, agent: str) -> A2aSettings:
        """Makes the agent reachable for outside agents that are invited."""
        return self._http.patch(route("/v1/agents/{}/a2a", agent), json={"enabled": True})

    def disable(self, agent: str) -> A2aSettings:
        return self._http.patch(route("/v1/agents/{}/a2a", agent), json={"enabled": False})

    def invite(self, agent: str, name: str) -> OutsideAgent:
        """Lets an outside agent give this one tasks. "key" is shown once: pass it on with the address of the card."""
        return self._http.post(route("/v1/agents/{}/a2a/contacts", agent), json={"name": name, "invite": True})

    def add(self, agent: str, params: AddOutsideAgentParams) -> OutsideAgent:
        """Lets this agent give tasks to an outside agent, by the name you choose."""
        return self._http.post(route("/v1/agents/{}/a2a/contacts", agent), json=dict(params))

    def renew_key(self, agent: str, name: str) -> OutsideAgent:
        """A new key for an invited agent. The old one stops working at once."""
        return self._http.post(route("/v1/agents/{}/a2a/contacts/{}/key", agent, name), json={})

    def remove(self, agent: str, name: str) -> dict:
        """Ends the contact in both directions, and cancels the tasks that are open."""
        return self._http.delete(route("/v1/agents/{}/a2a/contacts/{}", agent, name))
