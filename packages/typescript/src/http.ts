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

const AGAIN_AFTER_MS = [500, 2000, 5000]
const BYTES_AT_ONCE = 0x8000

/** A file to send, as the API takes it: its bytes as base64. Text is taken to be base64 already. */
export function encodeAttachments<T extends { attachments?: Array<{ filename: string; contentType?: string; content: Uint8Array | ArrayBuffer | string }> }>(params: T): T {
  if (!params.attachments) return params
  const attachments = params.attachments.map((file) => {
    if (typeof file.content === 'string') return file
    const bytes = file.content instanceof Uint8Array ? file.content : new Uint8Array(file.content)
    let text = ''
    for (let at = 0; at < bytes.length; at += BYTES_AT_ONCE) text += String.fromCharCode(...bytes.subarray(at, at + BYTES_AT_ONCE))
    return { ...file, content: btoa(text) }
  })
  return { ...params, attachments }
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

    const data = await res.json().catch((err: unknown) => {
      // An answer without content is no answer to read. One that was cut off is not the answer, and is not passed off as one
      if (res.ok && !(err instanceof SyntaxError)) throw err
      return null
    })
    if (!res.ok) this.fail(res.status, data)
    return data as T
  }

  /** Turns a refusal of the server into the error for it. */
  private fail(status: number, data: unknown): never {
    const error = (data as any)?.error
    const message = error?.message ?? `HTTP ${status}`
    const type = error?.type ?? 'unknown_error'
    const code = error?.code ?? 'unknown'

    switch (status) {
      case 400:
        throw new ValidationError(message, code)
      case 401:
        throw new AuthError(message)
      case 404:
        throw new NotFoundError(message)
      case 429:
        throw new RateLimitError(message, error?.code)
      default:
        throw new PigeonsError(type, message, code, status)
    }
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path)
  }

  /** Fetches a file. The answer is its bytes, and what the server says about them is in the headers. */
  async getFile(path: string): Promise<{ filename: string; contentType: string; size: number; content: Uint8Array }> {
    const res = await fetch(`${this.baseUrl}${path}`, { headers: { 'x-api-key': this.apiKey } })
    // A refusal is JSON, like that of every other call
    if (!res.ok) this.fail(res.status, await res.json().catch(() => null))
    const content = new Uint8Array(await res.arrayBuffer())
    const named = /filename\*=UTF-8''([^;]+)/i.exec(res.headers.get('content-disposition') ?? '')
    return {
      filename: named ? decodeURIComponent(named[1]) : 'attachment',
      contentType: res.headers.get('x-attachment-content-type') ?? 'application/octet-stream',
      size: content.length,
      content,
    }
  }

  post<T>(path: string, body: unknown, headers?: Record<string, string>): Promise<T> {
    return this.request<T>('POST', path, body, headers)
  }

  /**
   * For a request that succeeds only once, such as taking a message. When the connection drops before its answer
   * arrives, it is sent again with the same key, and the server gives the same answer instead of "already taken".
   */
  async postOnce<T>(path: string, body: unknown): Promise<T> {
    const headers = { 'Idempotency-Key': `sdk-${crypto.randomUUID()}` }
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.request<T>('POST', path, body, headers)
      } catch (err) {
        const refused = err instanceof PigeonsError && err.code !== 'request_in_progress'
        if (refused || attempt >= AGAIN_AFTER_MS.length) throw err
        await new Promise((resolve) => setTimeout(resolve, AGAIN_AFTER_MS[attempt]))
      }
    }
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body)
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>('DELETE', path)
  }
}
