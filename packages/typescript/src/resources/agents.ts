import type { HttpClient } from '../http.js'
import type {
  Agent,
  CreateAgentParams,
  InboxMessage,
  ListAgentsParams,
  PaginatedResponse,
  SendInboxMessageParams,
  UpdateAgentParams,
} from '../types.js'
import { InboxMessagesResource, InboxThreadsResource, setLabels } from './inboxes.js'

export class AgentMessagesResource extends InboxMessagesResource {
  constructor(http: HttpClient) {
    super(http, '/v1/agents')
  }

  /** Sends an email as the agent. */
  send(agent: string, params: SendInboxMessageParams): Promise<InboxMessage> {
    return this.create(agent, params)
  }
}

/**
 * Agents, by handle or id. A client with an agent key can use `me` for its own agent, as in
 * `agents.messages.list('me')`.
 */
export class AgentsResource {
  public readonly messages: AgentMessagesResource
  public readonly threads: InboxThreadsResource

  constructor(private readonly http: HttpClient) {
    this.messages = new AgentMessagesResource(http)
    this.threads = new InboxThreadsResource(http, '/v1/agents')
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
    return this.http.get<Agent>(`/v1/agents/${agent}`)
  }

  /** The agent an agent key belongs to. */
  async me(): Promise<Agent> {
    return this.get('me')
  }

  async update(agent: string, params: UpdateAgentParams): Promise<Agent> {
    return this.http.patch<Agent>(`/v1/agents/${agent}`, params)
  }

  /** Deletes the agent and its keys. Its mail is kept, but the address cannot be used again. */
  async delete(agent: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(`/v1/agents/${agent}`)
  }
}
