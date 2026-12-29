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
    ['wait for new mail from people it knows', () => pigeons.agents.messages.list('me', { new: true, trust: ['allowed', 'known'], automatic: false, wait: 60 }), 'GET /v1/agents/me/messages?new=true&trust=allowed%2Cknown&automatic=false&wait=25'],
    ['take a message', () => pigeons.agents.messages.take('me', 'imsg_1'), 'POST /v1/agents/me/messages/imsg_1/take', {}],
    ['search a mailbox', () => pigeons.agents.messages.list('me', { q: '"net 30" invoic*', from: 'partner.example', after: '2027-01-01', before: '2027-02-01T00:00:00Z' }), 'GET /v1/agents/me/messages?q=%22net+30%22+invoic*&from=partner.example&after=2027-01-01&before=2027-02-01T00%3A00%3A00Z'],
    ['pass a message on', () => pigeons.agents.messages.forward('me', 'imsg_1', { to: 'boss@b.example', text: 'See below', includeAttachments: false }), 'POST /v1/agents/me/messages/imsg_1/forward', { to: 'boss@b.example', text: 'See below', includeAttachments: false }],
    ['send later', () => pigeons.agents.messages.send('me', { to: 'a@b.example', text: 'T', scheduledAt: '2027-01-05T09:30:00Z' }), 'POST /v1/agents/me/messages', { to: 'a@b.example', text: 'T', scheduledAt: '2027-01-05T09:30:00Z' }],
    ['what waits for its time', () => pigeons.agents.scheduled.list('me', { status: 'scheduled', limit: 5 }), 'GET /v1/agents/me/scheduled?limit=5&status=scheduled'],
    ['one that waits', () => pigeons.inboxes.scheduled.get('inb_1', 'sch_1'), 'GET /v1/inboxes/inb_1/scheduled/sch_1'],
    ['take one back', () => pigeons.agents.scheduled.cancel('me', 'sch_1'), 'DELETE /v1/agents/me/scheduled/sch_1'],
    ['delete a conversation', () => pigeons.inboxes.threads.delete('inb_1', 'thr_1'), 'DELETE /v1/inboxes/inb_1/threads/thr_1'],
    ['export', () => pigeons.organization.export(), 'GET /v1/organization/export'],
    ['erase a person', () => pigeons.organization.erase('a@b.example'), 'POST /v1/organization/erase', { address: 'a@b.example' }],
    ['erase, but keep reachable', () => pigeons.organization.erase('a@b.example', { keepContactable: true }), 'POST /v1/organization/erase', { address: 'a@b.example', keepContactable: true }],
    ['how long messages are kept', () => pigeons.organization.update({ messageRetentionDays: 90 }), 'PATCH /v1/organization', { messageRetentionDays: 90 }],
    ['a file as bytes', () => pigeons.agents.messages.send('atlas', { to: 'a@b.example', text: 'T', attachments: [{ filename: 'a.pdf', content: new Uint8Array([37, 80, 68, 70, 0, 255]) }] }), 'POST /v1/agents/atlas/messages', { to: 'a@b.example', text: 'T', attachments: [{ filename: 'a.pdf', content: 'JVBERgD/' }] }],
    ['a file as base64', () => pigeons.emails.send({ to: 'a@b.example', subject: 'S', text: 'T', attachments: [{ filename: 'a.txt', contentType: 'text/plain', content: 'SGk=' }] }), 'POST /v1/emails', { to: 'a@b.example', subject: 'S', text: 'T', attachments: [{ filename: 'a.txt', contentType: 'text/plain', content: 'SGk=' }] }],
    ['a file from an array buffer, in a batch', () => pigeons.emails.batch([{ to: 'a@b.example', subject: 'S', text: 'T', attachments: [{ filename: 'a.bin', content: new Uint8Array([1, 2, 3]).buffer }] }]), 'POST /v1/emails/batch', [{ to: 'a@b.example', subject: 'S', text: 'T', attachments: [{ filename: 'a.bin', content: 'AQID' }] }]],
    ['a file from an inbox', () => pigeons.inboxes.messages.create('inb_1', { to: 'a@b.example', text: 'T', attachments: [{ filename: 'a.txt', content: new TextEncoder().encode('Hi') }] }), 'POST /v1/inboxes/inb_1/messages', { to: 'a@b.example', text: 'T', attachments: [{ filename: 'a.txt', content: 'SGk=' }] }],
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

describe('fetching a file', () => {
  const pigeons = new Pigeons({ baseUrl: 'http://localhost:3891', apiKey: 'pgn_test' })
  const bytes = new Uint8Array([37, 80, 68, 70, 0, 255, 254])

  it.each<[string, () => Promise<{ filename: string; contentType: string; size: number; content: Uint8Array }>, string]>([
    ['of a message of an agent', () => pigeons.agents.messages.attachment('atlas', 'imsg_1', '0'), '/v1/agents/atlas/messages/imsg_1/attachments/0'],
    ['of a message of an inbox', () => pigeons.inboxes.messages.attachment('inb_1', 'imsg_1', 'att_1'), '/v1/inboxes/inb_1/messages/imsg_1/attachments/att_1'],
    ['of an email', () => pigeons.emails.attachment('msg_1', 'att_1'), '/v1/emails/msg_1/attachments/att_1'],
    ['of a message that waits', () => pigeons.approvals.attachment('apr_1', 'att_1'), '/v1/approvals/apr_1/attachments/att_1'],
    ['with an id that tries to lead elsewhere', () => pigeons.emails.attachment('msg_1', '../../api-keys'), '/v1/emails/msg_1/attachments/..%2F..%2Fapi-keys'],
  ])('%s gives its bytes, its name and what it said it was', async (_what, call, asked) => {
    let seen = ''
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      seen = `${new URL(String(input)).pathname} ${(init?.headers as Record<string, string>)['x-api-key']}`
      return new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename="_bersicht.pdf"; filename*=UTF-8''${encodeURIComponent('Übersicht.pdf')}`, 'x-attachment-content-type': 'application/pdf' } })
    })
    const file = await call()
    spy.mockRestore()
    expect(seen).toBe(`${asked} pgn_test`)
    expect(file).toEqual({ filename: 'Übersicht.pdf', contentType: 'application/pdf', size: 7, content: bytes })
  })

  it('fails like any other call when the file is not there', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ error: { type: 'not_found', code: 'not_found', message: "Attachment '9' not found" } }), { status: 404 }))
    await expect(pigeons.agents.messages.attachment('atlas', 'imsg_1', '9')).rejects.toMatchObject({ name: 'NotFoundError', message: "Attachment '9' not found" })
    spy.mockRestore()
  })
})

describe('telling the answers to a send apart', () => {
  it('knows a message that waits for approval from one that waits for its time, and both from one that went', async () => {
    const { isHeld, isScheduled } = await import('../index.js')
    const held = { status: 'held' as const, approvalId: 'apr_1', message: 'Not sent yet', expiresAt: '2027-01-08T00:00:00Z' }
    const later = { status: 'scheduled' as const, scheduledId: 'sch_1', scheduledAt: '2027-01-05T09:30:00Z', message: 'Not sent yet' }
    const sent = { id: 'imsg_1', direction: 'outbound' } as never
    expect([isHeld(held), isScheduled(held), isHeld(later), isScheduled(later), isHeld(sent), isScheduled(sent)]).toEqual([true, false, false, true, false, false])
  })
})
