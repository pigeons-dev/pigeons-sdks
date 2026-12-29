import { PigeonsError, ValidationError, AuthError, NotFoundError, RateLimitError } from './errors.js'

/**
 * Builds the path of a request. Each value becomes exactly one part of the path, whatever it holds. An id often comes
 * from a user of the product that is built with this SDK, and one such as `../api-keys` or `msg_1/cancel` would
 * otherwise lead the request, with the product's API key, to another endpoint.
 */
export function path(strings: TemplateStringsArray, ...values: Array<string | number>): string {
  return strings.reduce((out, part, i) => {
    if (i >= values.length) return out + part
    const value = String(values[i])
    // Encoding does not help with these: an address treats `..` the same however it is written
    if (value === '' || value === '.' || value === '..') throw new ValidationError(`'${value}' is not a valid id`, 'invalid_id')
    return out + part + encodeURIComponent(value)
  }, '')
}

export class HttpClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
  ) {}

  async request<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
    const url = `${this.baseUrl}${path}`

    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    const data = await res.json().catch(() => null)

    if (!res.ok) {
      const error = (data as any)?.error
      const message = error?.message ?? `HTTP ${res.status}`
      const type = error?.type ?? 'unknown_error'
      const code = error?.code ?? 'unknown'

      switch (res.status) {
        case 400:
          throw new ValidationError(message, code)
        case 401:
          throw new AuthError(message)
        case 404:
          throw new NotFoundError(message)
        case 429:
          throw new RateLimitError(message, error?.code)
        default:
          throw new PigeonsError(type, message, code, res.status)
      }
    }

    return data as T
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path)
  }

  post<T>(path: string, body: unknown, headers?: Record<string, string>): Promise<T> {
    return this.request<T>('POST', path, body, headers)
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body)
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>('DELETE', path)
  }
}
