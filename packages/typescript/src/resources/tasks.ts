import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type { CreateTaskParams, ListTasksParams, PaginatedResponse, ReplyToTaskParams, Task, TaskSummary } from '../types.js'

/** Work that agents of one organization give each other. With an agent key, the agent is `me`. */
export class AgentTasksResource {
  constructor(private readonly http: HttpClient) {}

  /** Gives another agent a task. It is stored, so the other agent does not have to be running. */
  async create(agent: string, params: CreateTaskParams): Promise<Task> {
    return this.http.post<Task>(path`/v1/agents/${agent}/tasks`, params)
  }

  /** Tasks the agent gave or was given, newest first. `wait` holds the answer back until there is one, up to 30 seconds. */
  async list(agent: string, params?: ListTasksParams): Promise<PaginatedResponse<TaskSummary>> {
    const query = new URLSearchParams()
    if (params?.role) query.set('role', params.role)
    if (params?.state) query.set('state', params.state)
    if (params?.trust) query.set('trust', params.trust)
    if (params?.contextId) query.set('context_id', params.contextId)
    if (params?.wait) query.set('wait', String(params.wait))
    if (params?.cursor) query.set('cursor', params.cursor)
    if (params?.limit) query.set('limit', String(params.limit))
    return this.http.get<PaginatedResponse<TaskSummary>>(`${path`/v1/agents/${agent}/tasks`}${query.size ? `?${query}` : ''}`)
  }

  async get(agent: string, id: string): Promise<Task> {
    return this.http.get<Task>(path`/v1/agents/${agent}/tasks/${id}`)
  }

  /**
   * Waits for the agent that does the task, and returns when it finished or asked something (`input_required`).
   * When the time is up first, the task is returned as it is.
   */
  async wait(agent: string, id: string, options: { timeoutMs?: number } = {}): Promise<Task> {
    const until = Date.now() + (options.timeoutMs ?? Infinity)
    for (;;) {
      const seconds = Math.max(0, Math.min(25, Math.ceil((until - Date.now()) / 1000)))
      const task = await this.http.get<Task>(`${path`/v1/agents/${agent}/tasks/${id}`}?wait=${seconds}`)
      if ((task.state !== 'submitted' && task.state !== 'working') || Date.now() >= until) return task
    }
  }

  /** Adds a message. The agent that does the task also sets the state: `working`, `input_required`, `completed` and so on. */
  async reply(agent: string, id: string, params: ReplyToTaskParams): Promise<Task> {
    return this.http.postOnce<Task>(path`/v1/agents/${agent}/tasks/${id}/messages`, params)
  }

  /** Withdraws a task the agent gave. */
  async cancel(agent: string, id: string): Promise<Task> {
    return this.http.post<Task>(path`/v1/agents/${agent}/tasks/${id}/cancel`, {})
  }
}
