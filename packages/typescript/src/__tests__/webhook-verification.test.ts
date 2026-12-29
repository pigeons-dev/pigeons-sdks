import { describe, it, expect, afterEach, vi } from 'vitest'
import { createHmac } from 'node:crypto'
import { verifyWebhook, WebhookVerificationError } from '../index.js'

// Signed by the server's own code, so the two cannot drift apart unnoticed
const body = '{"event":"email.sent","data":{"email_id":"msg_1"}}'
// Made here from plain words, so that no line of this file looks like a real secret
const secretOf = (words: string) => `whsec_${Buffer.from(words).toString('base64')}`
const VECTORS = [
  { secret: secretOf('0123456789abcdef0123456789abcdef'), signature: 'v1,E6wcHGUSszqsKV6KI7VKr7fUMxdLF1Mi1waUTnqjOoQ=' },
  { secret: 'a-plain-secret-of-16+', signature: 'v1,7+8bU7+E5qMXG82kGyiMBUkP8ohLMA1FNGR9kt2qR5g=' },
]
const at = (seconds: number) => vi.spyOn(Date, 'now').mockReturnValue(seconds * 1000)
const headers = (signature: string, more: Record<string, string> = {}) => ({ 'webhook-id': 'wdl_1', 'webhook-timestamp': '1800000000', 'webhook-signature': signature, ...more })

afterEach(() => vi.restoreAllMocks())

describe('verifyWebhook', () => {
  it.each(VECTORS)('accepts what the server signed with $secret', async ({ secret, signature }) => {
    at(1800000060)
    expect(await verifyWebhook(body, headers(signature), secret)).toEqual({ event: 'email.sent', data: { email_id: 'msg_1' } })
    expect(await verifyWebhook(new TextEncoder().encode(body), new Headers(headers(signature)), secret)).toMatchObject({ event: 'email.sent' })
    // Node gives header names in lower case, other frameworks as they were sent
    expect(await verifyWebhook(body, { 'Webhook-Id': 'wdl_1', 'Webhook-Timestamp': '1800000000', 'Webhook-Signature': [signature] }, secret)).toBeTruthy()
  })

  it('accepts either secret while one is being replaced', async () => {
    at(1800000000)
    const both = `${VECTORS[1].signature} ${VECTORS[0].signature}`
    expect(await verifyWebhook(body, headers(both), VECTORS[0].secret)).toBeTruthy()
    expect(await verifyWebhook(body, headers(VECTORS[0].signature), [secretOf('new-secret-new-secret-new-secret'), VECTORS[0].secret])).toBeTruthy()
  })

  it.each<[string, () => Promise<unknown>, string]>([
    ['a body that was changed', () => verifyWebhook(body.replace('msg_1', 'msg_2'), headers(VECTORS[0].signature), VECTORS[0].secret), 'invalid_signature'],
    ['another id', () => verifyWebhook(body, headers(VECTORS[0].signature, { 'webhook-id': 'wdl_2' }), VECTORS[0].secret), 'invalid_signature'],
    ['a wrong secret', () => verifyWebhook(body, headers(VECTORS[0].signature), secretOf('wrong-wrong-wrong-wrong-wrong')), 'invalid_signature'],
    ['a signature that is not one', () => verifyWebhook(body, headers('v1,!!! v2,abc nonsense'), VECTORS[0].secret), 'invalid_signature'],
    ['the old signature of the body alone', () => verifyWebhook(body, headers(createHmac('sha256', VECTORS[0].secret).update(body).digest('hex')), VECTORS[0].secret), 'invalid_signature'],
    ['no signature', () => verifyWebhook(body, { 'webhook-id': 'wdl_1', 'webhook-timestamp': '1800000000' }, VECTORS[0].secret), 'missing_headers'],
    ['no secret', () => verifyWebhook(body, headers(VECTORS[0].signature), []), 'missing_secret'],
  ])('refuses %s', async (_what, verify, code) => {
    at(1800000000)
    await expect(verify()).rejects.toMatchObject({ name: 'WebhookVerificationError', code })
    await expect(verify()).rejects.toBeInstanceOf(WebhookVerificationError)
  })

  it.each<[string, string | Uint8Array, Record<string, unknown>]>([
    ['bytes that are not text', new Uint8Array([0xff, 0xfe, 0x20, 0x80]), headers(VECTORS[0].signature)],
    ['a time of thousands of digits', body, headers(VECTORS[0].signature, { 'webhook-timestamp': '9'.repeat(5000) })],
    ['a number for a signature', body, { ...headers(VECTORS[0].signature), 'webhook-signature': 12345 }],
    ['empty lists for headers', body, { 'webhook-id': [], 'webhook-timestamp': [], 'webhook-signature': [] }],
    ['an object for a header', body, { ...headers(VECTORS[0].signature), 'webhook-id': { toString: () => 'wdl_1' } }],
  ])('refuses %s as a bad delivery, and never with another error', async (_what, sent, given) => {
    at(1800000060)
    await expect(verifyWebhook(sent, given as never, VECTORS[0].secret)).rejects.toBeInstanceOf(WebhookVerificationError)
  })

  it('refuses a delivery that is sent again later, or that claims to be from the future', async () => {
    at(1800000000 + 301)
    await expect(verifyWebhook(body, headers(VECTORS[0].signature), VECTORS[0].secret)).rejects.toMatchObject({ code: 'timestamp_out_of_range' })
    at(1800000000 - 301)
    await expect(verifyWebhook(body, headers(VECTORS[0].signature), VECTORS[0].secret)).rejects.toMatchObject({ code: 'timestamp_out_of_range' })
    at(1800000000 + 301)
    expect(await verifyWebhook(body, headers(VECTORS[0].signature), VECTORS[0].secret, { toleranceSeconds: 600 })).toBeTruthy()
    await expect(verifyWebhook(body, headers(VECTORS[0].signature, { 'webhook-timestamp': '1e9' }), VECTORS[0].secret)).rejects.toMatchObject({ code: 'timestamp_out_of_range' })
  })
})
