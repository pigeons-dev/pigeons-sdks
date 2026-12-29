from __future__ import annotations

import math
import time
from urllib.parse import urlencode

from .._http import HttpClient
from .._types import CreateTaskParams, ListTasksParams, PaginatedResponse, ReplyToTaskParams, Task, TaskSummary


class AgentTasks:
    """Work that agents of one organization give each other. With an agent key, the agent is "me"."""

    def __init__(self, http: HttpClient) -> None:
        self._http = http

    def create(self, agent: str, params: CreateTaskParams) -> Task:
        """Gives another agent a task. It is stored, so the other agent does not have to be running."""
        return self._http.post(f"/v1/agents/{agent}/tasks", json=dict(params))

    def list(self, agent: str, params: ListTasksParams | None = None) -> PaginatedResponse[TaskSummary]:
        """Tasks the agent gave or was given, newest first."""
        names = {"contextId": "context_id"}
        query = urlencode({names.get(key, key): value for key, value in (params or {}).items()})
        return self._http.get(f"/v1/agents/{agent}/tasks{'?' + query if query else ''}")

    def get(self, agent: str, id: str) -> Task:
        return self._http.get(f"/v1/agents/{agent}/tasks/{id}")

    def wait(self, agent: str, id: str, timeout: float | None = None) -> Task:
        """Waits for the agent that does the task, and returns when it finished or asked something ("input_required").

        When `timeout` seconds pass first, the task is returned as it is.
        """
        until = None if timeout is None else time.monotonic() + timeout
        while True:
            left = 25.0 if until is None else max(0.0, min(25.0, until - time.monotonic()))
            task = self._http.get(f"/v1/agents/{agent}/tasks/{id}?wait={math.ceil(left)}")
            if task.get("state") not in ("submitted", "working") or (until is not None and time.monotonic() >= until):
                return task

    def reply(self, agent: str, id: str, params: ReplyToTaskParams) -> Task:
        """Adds a message. The agent that does the task also sets the state."""
        return self._http.post(f"/v1/agents/{agent}/tasks/{id}/messages", json=dict(params))

    def cancel(self, agent: str, id: str) -> Task:
        """Withdraws a task the agent gave."""
        return self._http.post(f"/v1/agents/{agent}/tasks/{id}/cancel", json={})
