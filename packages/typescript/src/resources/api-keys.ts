import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type { ApiKey, ApiKeySelf, CreateApiKeyParams } from '../types.js'

export class ApiKeysResource {
  constructor(private readonly http: HttpClient) {}

  async create(params: CreateApiKeyParams): Promise<ApiKey & { key: string }> {
    return this.http.post<ApiKey & { key: string }>('/v1/api-keys', params)
  }

  /** What the client's own key is: its type, organization, agent and scopes. */
  async self(): Promise<ApiKeySelf> {
    return this.http.get<ApiKeySelf>('/v1/api-keys/self')
  }

  async list(): Promise<{ data: ApiKey[] }> {
    return this.http.get<{ data: ApiKey[] }>('/v1/api-keys')
  }

  async revoke(id: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(path`/v1/api-keys/${id}`)
  }
}
