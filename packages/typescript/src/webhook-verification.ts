import { PigeonsError } from './errors.js'

/** A delivery that is not from your Pigeons server, or that someone sent again later. Answer it with 400 and do nothing else. */
export class WebhookVerificationError extends PigeonsError {
  constructor(message: string, code: string) {
    super('webhook_verification_error', message, code, 400)
    this.name = 'WebhookVerificationError'
  }
}

export interface WebhookEvent<Data = Record<string, unknown>> {
  /** Such as `inbox.message.received` */
  event: string
  data: Data
}

/** The headers of the request: a `Headers` object, or the plain object Node and most frameworks give */
export type WebhookHeaders = { get(name: string): string | null } | Record<string, string | string[] | undefined>

export interface VerifyWebhookOptions {
  /** How old, or how far ahead, a delivery may be. 300 seconds when left out */
  toleranceSeconds?: number
}

/** A stranger writes these. Anything that is not text counts as missing */
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

function header(headers: WebhookHeaders, name: string): string | undefined {
  if (typeof (headers as { get?: unknown }).get === 'function') return text((headers as { get(name: string): string | null }).get(name))
  for (const [key, value] of Object.entries(headers as Record<string, string | string[] | undefined>)) {
    if (key.toLowerCase() === name) return text(Array.isArray(value) ? value[0] : value)
  }
  return undefined
}

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))

/** The key a secret signs with: the bytes after `whsec_` when they are base64, as Standard Webhooks defines it. */
function keyOf(secret: string): Uint8Array {
  const encoded = secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret
  const isBase64 = encoded.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
  return isBase64 ? bytesOf(encoded) : new TextEncoder().encode(encoded)
}

/** Compares without stopping at the first difference, so the time it takes says nothing about the signature. */
function same(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i]
  return difference === 0
}

/**
 * Checks that a webhook delivery came from your Pigeons server and is not an old one sent again, and returns its
 * event. Throws `WebhookVerificationError` otherwise.
 *
 * Pass the body exactly as it arrived, as text or bytes, not parsed JSON. `secret` is the `whsec_...` value you got
 * when the webhook was created. While you replace a secret, pass the old and the new one as a list.
 */
export async function verifyWebhook<Data = Record<string, unknown>>(
  body: string | Uint8Array,
  headers: WebhookHeaders,
  secret: string | string[],
  options: VerifyWebhookOptions = {},
): Promise<WebhookEvent<Data>> {
  const id = header(headers, 'webhook-id')
  const timestamp = header(headers, 'webhook-timestamp')
  const signatures = header(headers, 'webhook-signature')
  if (!id || !timestamp || !signatures) {
    throw new WebhookVerificationError('The webhook-id, webhook-timestamp and webhook-signature headers are needed', 'missing_headers')
  }
  const secrets = (Array.isArray(secret) ? secret : [secret]).filter(Boolean)
  if (secrets.length === 0) throw new WebhookVerificationError('No secret was given to check the signature with', 'missing_secret')

  const sentAt = /^[0-9]{1,12}$/.test(timestamp) ? Number(timestamp) : NaN
  const tolerance = options.toleranceSeconds ?? 300
  if (!Number.isFinite(sentAt) || Math.abs(Date.now() / 1000 - sentAt) > tolerance) {
    throw new WebhookVerificationError('The delivery is too old, or its time is not valid', 'timestamp_out_of_range')
  }

  // The signature is over the bytes that arrived, whatever they are
  const raw = typeof body === 'string' ? new TextEncoder().encode(body) : body
  const start = new TextEncoder().encode(`${id}.${timestamp}.`)
  const signed = new Uint8Array(start.length + raw.length)
  signed.set(start)
  signed.set(raw, start.length)
  const given = signatures
    .split(' ')
    .filter((entry) => entry.startsWith('v1,'))
    .flatMap((entry) => {
      try {
        return [bytesOf(entry.slice(3))]
      } catch {
        return []
      }
    })

  let valid = false
  for (const candidate of secrets) {
    const key = await crypto.subtle.importKey('raw', keyOf(candidate), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const expected = new Uint8Array(await crypto.subtle.sign('HMAC', key, signed))
    // Every candidate is compared, also after a match
    for (const signature of given) if (same(signature, expected)) valid = true
  }
  if (!valid) throw new WebhookVerificationError('The signature does not match', 'invalid_signature')

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)) as WebhookEvent<Data>
  } catch {
    throw new WebhookVerificationError('The body is not JSON', 'invalid_body')
  }
}
