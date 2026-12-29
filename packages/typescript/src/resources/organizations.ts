import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type {
  ApiKey,
  CreateOrganizationParams,
  ListOrganizationsParams,
  Organization,
  PaginatedResponse,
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
}
