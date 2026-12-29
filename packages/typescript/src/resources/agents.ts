import type { HttpClient } from '../http.js'
import { encodeAttachments, path } from '../http.js'
import { AgentA2aResource } from './a2a.js'
import { AgentSlackResource } from './slack.js'
import { AgentTasksResource } from './tasks.js'
import type {
  Agent,
  CreateAgentParams,
  HeldMessage,
  InboxMessage,
  ScheduledResult,
  ListAgentsParams,
  PaginatedResponse,
  SendInboxMessageParams,
  UpdateAgentParams,
  DirectoryEntry,
} from '../types.js'
import { AgentRulesResource } from './approvals.js'
import { InboxMessagesResource, InboxThreadsResource, ScheduledMessagesResource, setLabels } from './inboxes.js'

export class AgentMessagesResource extends InboxMessagesResource {
  constructor(http: HttpClient) {
    super(http, '/v1/agents')
  }

  /**
   * Sends an email as the agent. With the agent's own key, a message to someone new can be held until a person
   * approves it: check the result with `isHeld`, and wait with `approvals.wait`.
   */
  send(agent: string, params: SendInboxMessageParams): Promise<InboxMessage | HeldMessage | ScheduledResult> {
    return this.http.post<InboxMessage | HeldMessage | ScheduledResult>(path`/v1/agents/${agent}/messages`, encodeAttachments(params))
  }
}

/**
 * Agents, by handle or id. A client with an agent key can use `me` for its own agent, as in
 * `agents.messages.list('me')`.
 */
export class AgentsResource {
  public readonly messages: AgentMessagesResource
  public readonly threads: InboxThreadsResource
  public readonly scheduled: ScheduledMessagesResource
  public readonly rules: AgentRulesResource
  public readonly tasks: AgentTasksResource
  public readonly slack: AgentSlackResource
  public readonly a2a: AgentA2aResource

  constructor(private readonly http: HttpClient) {
    this.messages = new AgentMessagesResource(http)
    this.threads = new InboxThreadsResource(http, '/v1/agents')
    this.scheduled = new ScheduledMessagesResource(http, '/v1/agents')
    this.rules = new AgentRulesResource(http)
    this.tasks = new AgentTasksResource(http)
    this.slack = new AgentSlackResource(http)
    this.a2a = new AgentA2aResource(http)
  }

  /** The agents this one can give tasks to. */
  async directory(agent: string): Promise<{ data: DirectoryEntry[] }> {
    return this.http.get(path`/v1/agents/${agent}/directory`)
  }

  async create(params: CreateAgentParams): Promise<Agent> {
    return this.http.post<Agent>('/v1/agents', params)
  }

  async list(params?: ListAgentsParams): Promise<PaginatedResponse<Agent>> {
    const searchParams = new URLSearchParams()
    if (params?.cursor) searchParams.set('cursor', params.cursor)
    if (params?.limit) searchParams.set('limit', String(params.limit))
    if (params?.status) searchParams.set('status', params.status)
    setLabels(searchParams, params?.labels ?? (params?.label ? [params.label] : undefined))

    const query = searchParams.toString()
    return this.http.get<PaginatedResponse<Agent>>(query ? `/v1/agents?${query}` : '/v1/agents')
  }

  async get(agent: string): Promise<Agent> {
    return this.http.get<Agent>(path`/v1/agents/${agent}`)
  }

  /** The agent an agent key belongs to. */
  async me(): Promise<Agent> {
    return this.get('me')
  }

  async update(agent: string, params: UpdateAgentParams): Promise<Agent> {
    return this.http.patch<Agent>(path`/v1/agents/${agent}`, params)
  }

  /** Deletes the agent and its keys. Its mail is kept, but the address cannot be used again. */
  async delete(agent: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(path`/v1/agents/${agent}`)
  }
}
