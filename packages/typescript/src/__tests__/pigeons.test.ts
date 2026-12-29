import { describe, it, expect, vi } from 'vitest'
import { Pigeons } from '../pigeons.js'
import { PigeonsError, ValidationError, AuthError, NotFoundError, RateLimitError } from '../errors.js'

describe('Pigeons constructor', () => {
  it('throws when baseUrl is missing', () => {
    delete process.env.PIGEONS_URL
    expect(() => new Pigeons({ apiKey: 'pgn_test' })).toThrow('baseUrl is required')
  })

  it('throws when apiKey is missing', () => {
    delete process.env.PIGEONS_API_KEY
    expect(() => new Pigeons({ baseUrl: 'http://localhost:3891' })).toThrow('apiKey is required')
  })

  it('creates instance with explicit config', () => {
    const p = new Pigeons({ baseUrl: 'http://localhost:3891', apiKey: 'pgn_test' })
    expect(p.emails).toBeDefined()
    expect(p.domains).toBeDefined()
    expect(p.apiKeys).toBeDefined()
  })

  it('reads from env vars', () => {
    process.env.PIGEONS_URL = 'http://localhost:3891'
    process.env.PIGEONS_API_KEY = 'pgn_test'
    const p = new Pigeons()
    expect(p.emails).toBeDefined()
    delete process.env.PIGEONS_URL
    delete process.env.PIGEONS_API_KEY
  })

  it('strips trailing slashes from baseUrl', () => {
    const p = new Pigeons({ baseUrl: 'http://localhost:3891///', apiKey: 'pgn_test' })
    expect(p.emails).toBeDefined()
  })
})

describe('error classes', () => {
  it('ValidationError has correct properties', () => {
    const err = new ValidationError('bad input', 'invalid_field')
    expect(err).toBeInstanceOf(PigeonsError)
    expect(err.name).toBe('ValidationError')
    expect(err.type).toBe('validation_error')
    expect(err.statusCode).toBe(400)
    expect(err.code).toBe('invalid_field')
  })

  it('AuthError has correct properties', () => {
    const err = new AuthError()
    expect(err).toBeInstanceOf(PigeonsError)
    expect(err.name).toBe('AuthError')
    expect(err.statusCode).toBe(401)
  })

  it('NotFoundError has correct properties', () => {
    const err = new NotFoundError()
    expect(err).toBeInstanceOf(PigeonsError)
    expect(err.name).toBe('NotFoundError')
    expect(err.statusCode).toBe(404)
  })

  it('RateLimitError has correct properties', () => {
    const err = new RateLimitError()
    expect(err).toBeInstanceOf(PigeonsError)
    expect(err.name).toBe('RateLimitError')
    expect(err.statusCode).toBe(429)
    expect(err.code).toBe('rate_limited')
    expect(new RateLimitError('Too many', 'turn_limit').code).toBe('turn_limit')
  })
})

// An id is often something a user of the product sent, such as the id in the address of a page.
describe('an id that is not an id', () => {
  const pigeons = new Pigeons({ baseUrl: 'http://localhost:3891', apiKey: 'pgn_test' })
  const requested = async (call: () => Promise<unknown>) => {
    let request = ''
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      // What the server sees, after the address was read the way fetch reads it
      request = `${init?.method} ${new URL(String(input)).pathname}${new URL(String(input)).search}`
      return new Response('{}', { status: 200 })
    })
    try {
      await call()
    } finally {
      spy.mockRestore()
    }
    return request
  }

  it.each<[string, () => Promise<unknown>, string]>([
    ['a path to another endpoint', () => pigeons.templates.delete('../api-keys/key_1'), 'DELETE /v1/templates/..%2Fapi-keys%2Fkey_1'],
    ['a longer path', () => pigeons.emails.get('msg_1/cancel'), 'GET /v1/emails/msg_1%2Fcancel'],
    ['a query', () => pigeons.inboxes.messages.get('inb_1', 'imsg_1?blocked=true'), 'GET /v1/inboxes/inb_1/messages/imsg_1%3Fblocked%3Dtrue'],
    ['a fragment', () => pigeons.webhooks.delete('whk_1#x'), 'DELETE /v1/webhooks/whk_1%23x'],
    ['an agent that is a path', () => pigeons.agents.tasks.get('atlas/../../rules', 'tsk_1'), 'GET /v1/agents/atlas%2F..%2F..%2Frules/tasks/tsk_1'],
    ['an address', () => pigeons.contacts.get('a+b@example.com'), 'GET /v1/contacts/a%2Bb%40example.com'],
    ['a confirmation', () => pigeons.organizations.delete('org_1&x=1'), 'DELETE /v1/organizations/org_1%26x%3D1?confirm=org_1%26x%3D1'],
  ])('stays one part of the address: %s', async (_what, call, expected) => {
    expect(await requested(call)).toBe(expected)
  })

  it.each([['..'], ['.'], ['']])('is refused before anything is sent: "%s"', async (id) => {
    const spy = vi.spyOn(globalThis, 'fetch')
    await expect(pigeons.templates.delete(id)).rejects.toMatchObject({ code: 'invalid_id' })
    await expect(pigeons.agents.messages.list(id)).rejects.toMatchObject({ code: 'invalid_id' })
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('suppressions and sending', () => {
  const pigeons = new Pigeons({ baseUrl: 'http://localhost:3891', apiKey: 'pgn_test' })

  it.each<[string, () => Promise<unknown>, string, unknown?]>([
    ['list', () => pigeons.suppressions.list({ reason: 'bounce', limit: 5 }), 'GET /v1/suppressions?limit=5&reason=bounce'],
    ['add', () => pigeons.suppressions.add({ address: 'a@b.example', note: 'Asked' }), 'POST /v1/suppressions', { address: 'a@b.example', note: 'Asked' }],
    ['get', () => pigeons.suppressions.get('a+b@b.example'), 'GET /v1/suppressions/a%2Bb%40b.example'],
    ['remove', () => pigeons.suppressions.remove('sup_1'), 'DELETE /v1/suppressions/sup_1'],
    ['own status', () => pigeons.organization.sending(), 'GET /v1/organization/sending'],
    ['own pause', () => pigeons.organization.pauseSending(), 'POST /v1/organization/sending/pause', {}],
    ['own resume', () => pigeons.organization.resumeSending(), 'POST /v1/organization/sending/resume', {}],
    ['status of one', () => pigeons.organizations.sending('org_1'), 'GET /v1/organizations/org_1/sending'],
    ['pause one', () => pigeons.organizations.pauseSending('org_1'), 'POST /v1/organizations/org_1/sending/pause', {}],
    ['resume one', () => pigeons.organizations.resumeSending('org_1'), 'POST /v1/organizations/org_1/sending/resume', {}],
    ['limit of one', () => pigeons.organizations.update('org_1', { dailyRecipientLimit: null }), 'PATCH /v1/organizations/org_1', { dailyRecipientLimit: null }],
    ['a new webhook secret', () => pigeons.webhooks.rotateSecret('whk_1'), 'POST /v1/webhooks/whk_1/rotate-secret', {}],
    ['held mail', () => pigeons.agents.messages.list('atlas', { held: true }), 'GET /v1/agents/atlas/messages?held=true'],
    ['release held mail', () => pigeons.agents.messages.release('atlas', 'imsg_1'), 'POST /v1/agents/atlas/messages/imsg_1/release', {}],
    ['drop held mail', () => pigeons.inboxes.messages.drop('inb_1', 'imsg_1'), 'POST /v1/inboxes/inb_1/messages/imsg_1/drop', {}],
    ['a key that only reads', () => pigeons.apiKeys.create({ name: 'watch', agent: 'atlas', readOnly: true }), 'POST /v1/api-keys', { name: 'watch', agent: 'atlas', readOnly: true }],
    ['delete a message', () => pigeons.agents.messages.delete('atlas', 'imsg_1'), 'DELETE /v1/agents/atlas/messages/imsg_1'],
    ['delete a conversation', () => pigeons.inboxes.threads.delete('inb_1', 'thr_1'), 'DELETE /v1/inboxes/inb_1/threads/thr_1'],
    ['export', () => pigeons.organization.export(), 'GET /v1/organization/export'],
    ['erase a person', () => pigeons.organization.erase('a@b.example'), 'POST /v1/organization/erase', { address: 'a@b.example' }],
    ['erase, but keep reachable', () => pigeons.organization.erase('a@b.example', { keepContactable: true }), 'POST /v1/organization/erase', { address: 'a@b.example', keepContactable: true }],
    ['how long messages are kept', () => pigeons.organization.update({ messageRetentionDays: 90 }), 'PATCH /v1/organization', { messageRetentionDays: 90 }],
  ])('%s', async (_what, call, request, body) => {
    let seen: unknown[] = []
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(String(input))
      seen = [`${init?.method} ${url.pathname}${url.search}`, ...(init?.body ? [JSON.parse(String(init.body))] : [])]
      return new Response('{}', { status: 200 })
    })
    await call()
    spy.mockRestore()
    expect(seen).toEqual(body === undefined ? [request] : [request, body])
  })
})
