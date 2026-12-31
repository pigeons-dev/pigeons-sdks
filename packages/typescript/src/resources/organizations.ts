import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type {
  ApiKey,
  CreateOrganizationParams,
  ErasedPerson,
  OrganizationExport,
  ListOrganizationsParams,
  Organization,
  PaginatedResponse,
  SendingStatus,
  UpdateOrganizationParams,
  UpdateOrganizationSettingsParams,
} from '../types.js'

/** Every organization on a server. Needs a client with the server's platform key. */
export class OrganizationsResource {
  constructor(private readonly http: HttpClient) {}

  /** `apiKey` is the organization's first admin key. It is only returned here. */
  async create(params: CreateOrganizationParams): Promise<Organization & { apiKey: string }> {
    return this.http.post<Organization & { apiKey: string }>('/v1/organizations', params)
  }

  async list(params?: ListOrganizationsParams): Promise<PaginatedResponse<Organization>> {
    const searchParams = new URLSearchParams()
    if (params?.cursor) searchParams.set('cursor', params.cursor)
    if (params?.limit) searchParams.set('limit', String(params.limit))
    if (params?.externalId) searchParams.set('external_id', params.externalId)

    const query = searchParams.toString()
    return this.http.get<PaginatedResponse<Organization>>(query ? `/v1/organizations?${query}` : '/v1/organizations')
  }

  async get(id: string): Promise<Organization> {
    return this.http.get<Organization>(path`/v1/organizations/${id}`)
  }

  async update(id: string, params: UpdateOrganizationParams): Promise<Organization> {
    return this.http.patch<Organization>(path`/v1/organizations/${id}`, params)
  }

  /** Deletes the organization and everything in it. This cannot be undone. */
  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(`${path`/v1/organizations/${id}`}?confirm=${encodeURIComponent(id)}`)
  }

  /** Another admin key for the organization, for when its keys are lost. */
  async createApiKey(id: string, params: { name: string }): Promise<ApiKey & { key: string }> {
    return this.http.post<ApiKey & { key: string }>(path`/v1/organizations/${id}/api-keys`, params)
  }

  /** Whether the organization may send email, and how much of its mail bounced or was reported as spam. */
  async sending(id: string): Promise<SendingStatus> {
    return this.http.get<SendingStatus>(path`/v1/organizations/${id}/sending`)
  }

  /** Stops all email the organization sends. Its keys go on working. */
  async pauseSending(id: string): Promise<SendingStatus> {
    return this.http.post<SendingStatus>(path`/v1/organizations/${id}/sending/pause`, {})
  }

  /** Lets a paused organization send again. Its bounces and complaints are counted afresh. */
  async resumeSending(id: string): Promise<SendingStatus> {
    return this.http.post<SendingStatus>(path`/v1/organizations/${id}/sending/resume`, {})
  }

  /** Takes a domain away from the organization. */
  async removeDomain(id: string, domain: string): Promise<{ domain: string; deleted: boolean }> {
    return this.http.delete<{ domain: string; deleted: boolean }>(path`/v1/organizations/${id}/domains/${domain}`)
  }
}

/** The organization the client's own key belongs to. */
export class OrganizationResource {
  constructor(private readonly http: HttpClient) {}

  async get(): Promise<Organization> {
    return this.http.get<Organization>('/v1/organization')
  }

  /** Sets the domain new agents get their address on, and the default sender. */
  async update(params: UpdateOrganizationSettingsParams): Promise<Organization> {
    return this.http.patch<Organization>('/v1/organization', params)
  }

  /** Whether the organization may send email, its daily limit, and how its mail has fared. Needs an admin key. */
  async sending(): Promise<SendingStatus> {
    return this.http.get<SendingStatus>('/v1/organization/sending')
  }

  /** Stops all email the organization sends. On a server with several organizations only the platform key can, see `organizations.pauseSending`. */
  async pauseSending(): Promise<SendingStatus> {
    return this.http.post<SendingStatus>('/v1/organization/sending/pause', {})
  }

  async resumeSending(): Promise<SendingStatus> {
    return this.http.post<SendingStatus>('/v1/organization/sending/resume', {})
  }

  /**
   * Everything the organization holds: agents, mail, contacts, rules, tasks and the log. Keys, secrets and tokens are
   * left out. Needs a key without scopes. The answer can be large: it holds every message.
   */
  async export(): Promise<OrganizationExport> {
    return this.http.get<OrganizationExport>('/v1/organization/export')
  }

  /**
   * Deletes what the organization holds about one address: the contact, mail to and from it, held messages and rules.
   * The address stays on the suppression list, as a hash, unless `keepContactable` is set. This cannot be undone.
   * Needs a key without scopes.
   */
  async erase(address: string, options?: { keepContactable?: boolean }): Promise<ErasedPerson> {
    return this.http.post<ErasedPerson>('/v1/organization/erase', { address, ...options })
  }
}
