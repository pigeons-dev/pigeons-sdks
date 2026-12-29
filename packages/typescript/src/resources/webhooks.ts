import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type {
  Webhook,
  WebhookDelivery,
  CreateWebhookParams,
  UpdateWebhookParams,
  ListWebhooksParams,
  PaginatedResponse,
} from '../types.js'

export class WebhooksResource {
  constructor(private readonly http: HttpClient) {}

  async create(params: CreateWebhookParams): Promise<Webhook> {
    return this.http.post<Webhook>('/v1/webhooks', params)
  }

  async list(params?: ListWebhooksParams): Promise<PaginatedResponse<Webhook>> {
    const searchParams = new URLSearchParams()
    if (params?.cursor) searchParams.set('cursor', params.cursor)
    if (params?.limit) searchParams.set('limit', String(params.limit))

    const query = searchParams.toString()
    const path = query ? `/v1/webhooks?${query}` : '/v1/webhooks'
    return this.http.get<PaginatedResponse<Webhook>>(path)
  }

  async get(id: string): Promise<Webhook> {
    return this.http.get<Webhook>(path`/v1/webhooks/${id}`)
  }

  async update(id: string, params: UpdateWebhookParams): Promise<Webhook> {
    return this.http.patch<Webhook>(path`/v1/webhooks/${id}`, params)
  }

  /** What was sent to a webhook and how it answered, newest first. */
  async deliveries(id: string, params?: ListWebhooksParams): Promise<PaginatedResponse<WebhookDelivery>> {
    const searchParams = new URLSearchParams()
    if (params?.cursor) searchParams.set('cursor', params.cursor)
    if (params?.limit) searchParams.set('limit', String(params.limit))
    const query = searchParams.toString()
    return this.http.get<PaginatedResponse<WebhookDelivery>>(`${path`/v1/webhooks/${id}/deliveries`}${query ? `?${query}` : ''}`)
  }

  /** Sends a delivery again, with the same `webhook-id`. */
  async replay(id: string, deliveryId: string): Promise<{ id: string; status: string }> {
    return this.http.post<{ id: string; status: string }>(path`/v1/webhooks/${id}/deliveries/${deliveryId}/replay`, {})
  }

  /**
   * Gives the webhook a new secret, returned here and nowhere else. Deliveries are signed with the old one too for
   * 24 hours: pass both to `verifyWebhook` until you have changed your receiver.
   */
  async rotateSecret(id: string): Promise<Webhook & { secret: string }> {
    return this.http.post<Webhook & { secret: string }>(path`/v1/webhooks/${id}/rotate-secret`, {})
  }

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete<{ id: string; deleted: boolean }>(path`/v1/webhooks/${id}`)
  }
}
