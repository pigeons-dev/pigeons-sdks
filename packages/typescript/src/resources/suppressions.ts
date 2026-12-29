import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type { AddSuppressionParams, ListSuppressionsParams, PaginatedResponse, Suppression } from '../types.js'

/**
 * The addresses an organization no longer writes to. Hard bounces and spam reports add to the list by themselves,
 * and every way of sending refuses an address on it with the code `recipient_suppressed`.
 */
export class SuppressionsResource {
  constructor(private readonly http: HttpClient) {}

  async list(params?: ListSuppressionsParams): Promise<PaginatedResponse<Suppression>> {
    const searchParams = new URLSearchParams()
    if (params?.cursor) searchParams.set('cursor', params.cursor)
    if (params?.limit) searchParams.set('limit', String(params.limit))
    if (params?.reason) searchParams.set('reason', params.reason)

    const query = searchParams.toString()
    return this.http.get<PaginatedResponse<Suppression>>(query ? `/v1/suppressions?${query}` : '/v1/suppressions')
  }

  /** Stops sending to an address, for example because its owner asked for it. */
  async add(params: AddSuppressionParams): Promise<Suppression> {
    return this.http.post<Suppression>('/v1/suppressions', params)
  }

  async get(idOrAddress: string): Promise<Suppression> {
    return this.http.get<Suppression>(path`/v1/suppressions/${idOrAddress}`)
  }

  /** Lets an address be written to again. If it bounces once more, it comes back and counts against the organization. */
  async remove(idOrAddress: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(path`/v1/suppressions/${idOrAddress}`)
  }
}
