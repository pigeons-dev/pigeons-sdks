import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type {
  AttachmentFile,
  Approval,
  ApproveParams,
  AuditEntry,
  ContactRule,
  CreateContactRuleParams,
  HeldMessage,
  ScheduledResult,
  InboxMessage,
  ListApprovalsParams,
  ListAuditParams,
  PaginatedResponse,
  RejectParams,
  SlackMessage,
} from '../types.js'

/** Whether a send is waiting for a person instead of having gone out. */
export function isHeld(result: InboxMessage | SlackMessage | HeldMessage | ScheduledResult): result is HeldMessage {
  return 'status' in result && result.status === 'held'
}

/** Whether a send was accepted for a later time, and has not gone yet. */
export function isScheduled(result: InboxMessage | SlackMessage | HeldMessage | ScheduledResult): result is ScheduledResult {
  return (result as ScheduledResult).status === 'scheduled' && 'scheduledId' in result
}

/** Messages waiting for a person. With an agent key: its own, to read, wait for and withdraw. */
export class ApprovalsResource {
  constructor(private readonly http: HttpClient) {}

  async list(params?: ListApprovalsParams): Promise<PaginatedResponse<Approval>> {
    const searchParams = new URLSearchParams()
    if (params?.cursor) searchParams.set('cursor', params.cursor)
    if (params?.limit) searchParams.set('limit', String(params.limit))
    if (params?.status) searchParams.set('status', params.status)
    if (params?.agent) searchParams.set('agent', params.agent)
    const query = searchParams.toString()
    return this.http.get<PaginatedResponse<Approval>>(query ? `/v1/approvals?${query}` : '/v1/approvals')
  }

  async get(id: string): Promise<Approval> {
    return this.http.get<Approval>(path`/v1/approvals/${id}`)
  }

  /** A file of a message that waits, by the `id` under `message.attachments`: what would be sent along. */
  async attachment(id: string, attachmentId: string): Promise<AttachmentFile> {
    return this.http.getFile(path`/v1/approvals/${id}/attachments/${attachmentId}`)
  }

  /**
   * Waits until someone decides, and returns the approval. When the time is up first, it is returned still
   * `pending`: nothing was sent, and it can be waited for again. Without `timeoutMs` it waits until it expires.
   */
  async wait(id: string, options: { timeoutMs?: number } = {}): Promise<Approval> {
    const until = Date.now() + (options.timeoutMs ?? Infinity)
    for (;;) {
      const seconds = Math.max(0, Math.min(25, Math.ceil((until - Date.now()) / 1000)))
      const approval = await this.http.get<Approval>(`${path`/v1/approvals/${id}`}?wait=${seconds}`)
      if (approval.status !== 'pending' || Date.now() >= until) return approval
    }
  }

  /** Sends the message. Needs an admin key. */
  async approve(id: string, params: ApproveParams = {}): Promise<Approval> {
    return this.http.post<Approval>(path`/v1/approvals/${id}/approve`, params)
  }

  /** Drops the message. Needs an admin key. */
  async reject(id: string, params: RejectParams = {}): Promise<Approval> {
    return this.http.post<Approval>(path`/v1/approvals/${id}/reject`, params)
  }

  /** Withdraws the message. */
  async cancel(id: string): Promise<Approval> {
    return this.http.post<Approval>(path`/v1/approvals/${id}/cancel`, {})
  }
}

/** Contact rules that apply to every agent. Those of one agent are under `agents.rules`. */
export class RulesResource {
  constructor(private readonly http: HttpClient) {}

  async list(): Promise<{ data: ContactRule[] }> {
    return this.http.get<{ data: ContactRule[] }>('/v1/rules')
  }

  async create(params: CreateContactRuleParams): Promise<ContactRule> {
    return this.http.post<ContactRule>('/v1/rules', params)
  }

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(path`/v1/rules/${id}`)
  }
}

export class AgentRulesResource {
  constructor(private readonly http: HttpClient) {}

  /** The agent's rules, and those of the organization, which apply to it too. */
  async list(agent: string): Promise<{ data: ContactRule[] }> {
    return this.http.get<{ data: ContactRule[] }>(path`/v1/agents/${agent}/rules`)
  }

  async create(agent: string, params: CreateContactRuleParams): Promise<ContactRule> {
    return this.http.post<ContactRule>(path`/v1/agents/${agent}/rules`, params)
  }

  async delete(agent: string, id: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(path`/v1/agents/${agent}/rules/${id}`)
  }
}

export class AuditResource {
  constructor(private readonly http: HttpClient) {}

  async list(params?: ListAuditParams): Promise<PaginatedResponse<AuditEntry>> {
    const searchParams = new URLSearchParams()
    if (params?.cursor) searchParams.set('cursor', params.cursor)
    if (params?.limit) searchParams.set('limit', String(params.limit))
    if (params?.agent) searchParams.set('agent', params.agent)
    if (params?.action) searchParams.set('action', params.action)
    const query = searchParams.toString()
    return this.http.get<PaginatedResponse<AuditEntry>>(query ? `/v1/audit?${query}` : '/v1/audit')
  }
}
