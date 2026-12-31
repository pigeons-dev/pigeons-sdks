import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type {
  ConnectSlackParams,
  HeldMessage,
  ListSlackMessagesParams,
  PaginatedResponse,
  SendSlackMessageParams,
  SlackConnection,
  SlackMessage,
  SlackTokens,
  UpdateSlackParams,
} from '../types.js'

/** Messages between an agent and people in Slack. */
export class SlackMessagesResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * Writes to a channel or a person, or answers a message when `to` is its id. With the agent's own key, a message
   * that people outside the workspace can read is held until a person approves it: check the result with `isHeld`.
   */
  async send(agent: string, params: SendSlackMessageParams): Promise<SlackMessage | HeldMessage> {
    return this.http.post(path`/v1/agents/${agent}/slack/messages`, params)
  }

  /** Newest first. `wait` holds the answer back until there is a message, up to 30 seconds. */
  async list(agent: string, params: ListSlackMessagesParams = {}): Promise<PaginatedResponse<SlackMessage>> {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) if (value !== undefined) query.set(key, String(value))
    return this.http.get(`${path`/v1/agents/${agent}/slack/messages`}${query.size ? `?${query}` : ''}`)
  }

  async get(agent: string, id: string): Promise<SlackMessage> {
    return this.http.get(path`/v1/agents/${agent}/slack/messages/${id}`)
  }

  /** Takes a new message, so that only one copy of the agent answers it. Throws when another one was first. */
  async take(agent: string, id: string): Promise<SlackMessage> {
    return this.http.postOnce(path`/v1/agents/${agent}/slack/messages/${id}/take`, {})
  }

  /** Shows in Slack that the agent is working on a message, or stops showing it. */
  async working(agent: string, id: string, working = true): Promise<{ shown: boolean }> {
    return this.http.post(path`/v1/agents/${agent}/slack/messages/${id}/working`, { working })
  }
}

/** The Slack app of an agent. Everything but reading it needs an admin key. */
export class AgentSlackResource {
  public readonly messages: SlackMessagesResource

  constructor(private readonly http: HttpClient) {
    this.messages = new SlackMessagesResource(http)
  }

  /** Creates the app with a Slack app configuration token. A person then opens `installUrl`. */
  async connect(agent: string, params: ConnectSlackParams): Promise<SlackConnection> {
    return this.http.post(path`/v1/agents/${agent}/slack`, params)
  }

  async get(agent: string): Promise<SlackConnection> {
    return this.http.get(path`/v1/agents/${agent}/slack`)
  }

  /** A new link to install the app. The last one stops working. */
  async installLink(agent: string): Promise<SlackConnection> {
    return this.http.post(path`/v1/agents/${agent}/slack/install-link`, {})
  }

  /** Hands over tokens copied from Slack, which finishes an installation on a server without a public address. */
  async setTokens(agent: string, tokens: SlackTokens): Promise<SlackConnection> {
    return this.http.post(path`/v1/agents/${agent}/slack/tokens`, tokens)
  }

  /** Chooses where approvals and news are posted, and who may press the approval buttons. */
  async update(agent: string, params: UpdateSlackParams): Promise<SlackConnection> {
    return this.http.patch(path`/v1/agents/${agent}/slack`, params)
  }

  async disconnect(agent: string): Promise<{ appId: string | null; uninstalled: boolean; deleted: boolean }> {
    return this.http.delete(path`/v1/agents/${agent}/slack`)
  }
}
