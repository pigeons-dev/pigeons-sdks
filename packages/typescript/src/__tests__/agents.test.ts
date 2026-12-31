import { describe, it, expect, afterEach, vi } from 'vitest'
import { Pigeons } from '../pigeons.js'
import { isHeld } from '../resources/approvals.js'

const pigeons = new Pigeons({ baseUrl: 'http://localhost:3891', apiKey: 'pgn_test' })

/** Runs a call and returns the request it made. */
async function requestOf(call: () => Promise<unknown>) {
  let request = ''
  let body: unknown
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    request = `${init?.method} ${String(input).replace('http://localhost:3891', '')}`
    body = init?.body ? JSON.parse(String(init.body)) : undefined
    return new Response('{}', { status: 200 })
  })
  await call()
  return body === undefined ? [request] : [request, body]
}

afterEach(() => {
  vi.restoreAllMocks()
})

const mail = { to: 'user@example.com', subject: 'Hi', text: 'Hello' }

describe('agents', () => {
  it.each<[string, () => Promise<unknown>, unknown[]]>([
    ['create', () => pigeons.agents.create({ handle: 'atlas', email: 'atlas@example.com' }), ['POST /v1/agents', { handle: 'atlas', email: 'atlas@example.com' }]],
    ['create without a mailbox', () => pigeons.agents.create({ handle: 'atlas', email: null }), ['POST /v1/agents', { handle: 'atlas', email: null }]],
    ['directory', () => pigeons.agents.directory('me'), ['GET /v1/agents/me/directory']],
    ['a2a.get', () => pigeons.agents.a2a.get('atlas'), ['GET /v1/agents/atlas/a2a']],
    ['a2a.enable', () => pigeons.agents.a2a.enable('atlas'), ['PATCH /v1/agents/atlas/a2a', { enabled: true }]],
    ['a2a.disable', () => pigeons.agents.a2a.disable('atlas'), ['PATCH /v1/agents/atlas/a2a', { enabled: false }]],
    ['a2a.invite', () => pigeons.agents.a2a.invite('atlas', 'acme'), ['POST /v1/agents/atlas/a2a/contacts', { name: 'acme', invite: true }]],
    ['a2a.add', () => pigeons.agents.a2a.add('atlas', { name: 'acme', cardUrl: 'https://x.example/card' }), ['POST /v1/agents/atlas/a2a/contacts', { name: 'acme', cardUrl: 'https://x.example/card' }]],
    ['a2a.renewKey', () => pigeons.agents.a2a.renewKey('atlas', 'acme'), ['POST /v1/agents/atlas/a2a/contacts/acme/key', {}]],
    ['a2a.remove', () => pigeons.agents.a2a.remove('atlas', 'acme'), ['DELETE /v1/agents/atlas/a2a/contacts/acme']],
    ['tasks.list from outside', () => pigeons.agents.tasks.list('me', { trust: 'external' }), ['GET /v1/agents/me/tasks?trust=external']],
    ['slack.connect', () => pigeons.agents.slack.connect('atlas', { configToken: 'x' }), ['POST /v1/agents/atlas/slack', { configToken: 'x' }]],
    ['slack.get', () => pigeons.agents.slack.get('me'), ['GET /v1/agents/me/slack']],
    ['slack.installLink', () => pigeons.agents.slack.installLink('atlas'), ['POST /v1/agents/atlas/slack/install-link', {}]],
    ['slack.setTokens', () => pigeons.agents.slack.setTokens('atlas', { botToken: 'xoxb-1' }), ['POST /v1/agents/atlas/slack/tokens', { botToken: 'xoxb-1' }]],
    ['slack.update', () => pigeons.agents.slack.update('atlas', { channel: '#team' }), ['PATCH /v1/agents/atlas/slack', { channel: '#team' }]],
    ['slack.disconnect', () => pigeons.agents.slack.disconnect('atlas'), ['DELETE /v1/agents/atlas/slack']],
    ['slack.messages.send', () => pigeons.agents.slack.messages.send('me', { to: '#team', text: 'Hi' }), ['POST /v1/agents/me/slack/messages', { to: '#team', text: 'Hi' }]],
    ['slack.messages.list', () => pigeons.agents.slack.messages.list('me', { status: 'new', wait: 20 }), ['GET /v1/agents/me/slack/messages?status=new&wait=20']],
    ['slack.messages.get', () => pigeons.agents.slack.messages.get('me', 'smg_1'), ['GET /v1/agents/me/slack/messages/smg_1']],
    ['slack.messages.take', () => pigeons.agents.slack.messages.take('me', 'smg_1'), ['POST /v1/agents/me/slack/messages/smg_1/take', {}]],
    ['slack.messages.working', () => pigeons.agents.slack.messages.working('me', 'smg_1'), ['POST /v1/agents/me/slack/messages/smg_1/working', { working: true }]],
    ['tasks.create', () => pigeons.agents.tasks.create('me', { to: 'billing', text: 'T' }), ['POST /v1/agents/me/tasks', { to: 'billing', text: 'T' }]],
    ['tasks.list', () => pigeons.agents.tasks.list('me', { role: 'received', state: 'submitted', contextId: 'ctx_1', wait: 20 }), ['GET /v1/agents/me/tasks?role=received&state=submitted&context_id=ctx_1&wait=20']],
    ['tasks.get', () => pigeons.agents.tasks.get('me', 'tsk_1'), ['GET /v1/agents/me/tasks/tsk_1']],
    ['tasks.wait', () => pigeons.agents.tasks.wait('me', 'tsk_1'), ['GET /v1/agents/me/tasks/tsk_1?wait=25']],
    ['tasks.reply', () => pigeons.agents.tasks.reply('me', 'tsk_1', { state: 'completed', text: 'Done' }), ['POST /v1/agents/me/tasks/tsk_1/messages', { state: 'completed', text: 'Done' }]],
    ['tasks.cancel', () => pigeons.agents.tasks.cancel('me', 'tsk_1'), ['POST /v1/agents/me/tasks/tsk_1/cancel', {}]],
    ['list', () => pigeons.agents.list(), ['GET /v1/agents']],
    ['list by label', () => pigeons.agents.list({ label: 'support', limit: 5 }), ['GET /v1/agents?limit=5&label=support']],
    ['get', () => pigeons.agents.get('atlas'), ['GET /v1/agents/atlas']],
    ['me', () => pigeons.agents.me(), ['GET /v1/agents/me']],
    ['update', () => pigeons.agents.update('atlas', { status: 'paused' }), ['PATCH /v1/agents/atlas', { status: 'paused' }]],
    ['delete', () => pigeons.agents.delete('atlas'), ['DELETE /v1/agents/atlas']],
    ['send', () => pigeons.agents.messages.send('atlas', mail), ['POST /v1/agents/atlas/messages', mail]],
    ['messages', () => pigeons.agents.messages.list('me', { direction: 'inbound' }), ['GET /v1/agents/me/messages?direction=inbound']],
    ['message', () => pigeons.agents.messages.get('atlas', 'imsg_1'), ['GET /v1/agents/atlas/messages/imsg_1']],
    ['threads', () => pigeons.agents.threads.list('atlas', { status: 'open' }), ['GET /v1/agents/atlas/threads?status=open']],
    ['close a thread', () => pigeons.agents.threads.update('atlas', 'thr_1', { status: 'closed' }), ['PATCH /v1/agents/atlas/threads/thr_1', { status: 'closed' }]],
    ['agent key', () => pigeons.apiKeys.create({ name: 'runtime', agent: 'atlas' }), ['POST /v1/api-keys', { name: 'runtime', agent: 'atlas' }]],
    ['own key', () => pigeons.apiKeys.self(), ['GET /v1/api-keys/self']],
    ['inbox messages', () => pigeons.inboxes.messages.get('inb_1', 'imsg_1'), ['GET /v1/inboxes/inb_1/messages/imsg_1']],
  ])('%s', async (_name, call, expected) => {
    expect(await requestOf(call)).toEqual(expected)
  })
})

describe('organizations', () => {
  it.each<[string, () => Promise<unknown>, unknown[]]>([
    ['create', () => pigeons.organizations.create({ name: 'Acme', externalId: 'acme-1' }), ['POST /v1/organizations', { name: 'Acme', externalId: 'acme-1' }]],
    ['find by own id', () => pigeons.organizations.list({ externalId: 'acme-1' }), ['GET /v1/organizations?external_id=acme-1']],
    ['get', () => pigeons.organizations.get('org_1'), ['GET /v1/organizations/org_1']],
    ['suspend', () => pigeons.organizations.update('org_1', { status: 'suspended' }), ['PATCH /v1/organizations/org_1', { status: 'suspended' }]],
    ['delete', () => pigeons.organizations.delete('org_1'), ['DELETE /v1/organizations/org_1?confirm=org_1']],
    ['new key', () => pigeons.organizations.createApiKey('org_1', { name: 'k' }), ['POST /v1/organizations/org_1/api-keys', { name: 'k' }]],
    ['remove a domain', () => pigeons.organizations.removeDomain('org_1', 'example.com'), ['DELETE /v1/organizations/org_1/domains/example.com']],
    ['own', () => pigeons.organization.get(), ['GET /v1/organization']],
    ['own settings', () => pigeons.organization.update({ defaultDomain: 'example.com' }), ['PATCH /v1/organization', { defaultDomain: 'example.com' }]],
  ])('%s', async (_name, call, expected) => {
    expect(await requestOf(call)).toEqual(expected)
  })
})

describe('approvals, rules and the audit log', () => {
  it.each<[string, () => Promise<unknown>, unknown[]]>([
    ['pending approvals', () => pigeons.approvals.list({ status: 'pending', agent: 'atlas' }), ['GET /v1/approvals?status=pending&agent=atlas']],
    ['approve', () => pigeons.approvals.approve('apr_1', { allow: 'domain' }), ['POST /v1/approvals/apr_1/approve', { allow: 'domain' }]],
    ['reject', () => pigeons.approvals.reject('apr_1', { reason: 'No' }), ['POST /v1/approvals/apr_1/reject', { reason: 'No' }]],
    ['cancel', () => pigeons.approvals.cancel('apr_1'), ['POST /v1/approvals/apr_1/cancel', {}]],
    ['agent rule', () => pigeons.agents.rules.create('atlas', { action: 'allow', match: 'example.com' }), ['POST /v1/agents/atlas/rules', { action: 'allow', match: 'example.com' }]],
    ['agent rules', () => pigeons.agents.rules.list('me'), ['GET /v1/agents/me/rules']],
    ['delete an agent rule', () => pigeons.agents.rules.delete('atlas', 'rul_1'), ['DELETE /v1/agents/atlas/rules/rul_1']],
    ['organization rule', () => pigeons.rules.create({ action: 'block', match: 'a@example.com' }), ['POST /v1/rules', { action: 'block', match: 'a@example.com' }]],
    ['audit', () => pigeons.audit.list({ agent: 'atlas' }), ['GET /v1/audit?agent=atlas']],
    ['blocked mail', () => pigeons.agents.messages.list('atlas', { blocked: true }), ['GET /v1/agents/atlas/messages?blocked=true']],
    ['deliveries', () => pigeons.webhooks.deliveries('whk_1'), ['GET /v1/webhooks/whk_1/deliveries']],
    ['replay', () => pigeons.webhooks.replay('whk_1', 'wdl_1'), ['POST /v1/webhooks/whk_1/deliveries/wdl_1/replay', {}]],
  ])('%s', async (_name, call, expected) => {
    expect(await requestOf(call)).toEqual(expected)
  })

  it('waits until there is a decision', async () => {
    const answers = ['pending', 'pending', 'approved']
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ status: answers.shift() })))
    expect((await pigeons.approvals.wait('apr_1')).status).toBe('approved')
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(String(fetch.mock.calls[0][0])).toContain('/v1/approvals/apr_1?wait=25')
  })

  it('stops waiting when the time is up', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ status: 'pending' })))
    expect((await pigeons.approvals.wait('apr_1', { timeoutMs: 0 })).status).toBe('pending')
  })

  it('tells a held message from a sent one', () => {
    expect(isHeld({ status: 'held', approvalId: 'apr_1', message: '', expiresAt: '' })).toBe(true)
    expect(isHeld({ id: 'imsg_1' } as any)).toBe(false)
  })
})

describe('taking a message when the connection drops', () => {
  const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
  /** What the server answers, one after the other. An Error stands for a connection that broke */
  function server(...answers: Array<Response | Error>) {
    const keys: string[] = []
    vi.useFakeTimers()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      keys.push((init?.headers as Record<string, string>)['Idempotency-Key'])
      const next = answers.shift()!
      if (next instanceof Error) throw next
      return next
    })
    return keys
  }
  const settled = async <T>(call: Promise<T>) => {
    const end = call.then((value) => ({ value }), (error) => ({ error }))
    await vi.runAllTimersAsync()
    vi.useRealTimers()
    return end
  }

  it.each([
    ['an email', () => pigeons.agents.messages.take('me', 'imsg_1')],
    ['a Slack message', () => pigeons.agents.slack.messages.take('me', 'smg_1')],
    ['a task', () => pigeons.agents.tasks.reply('me', 'tsk_1', { state: 'working' })],
  ])('asks again with the same key, for %s', async (_what, take) => {
    const busy = answer(409, { error: { type: 'idempotency_error', code: 'request_in_progress', message: 'Wait' } })
    const keys = server(new TypeError('fetch failed'), busy, answer(200, { id: 'x' }))
    expect(await settled(take() as Promise<unknown>)).toEqual({ value: { id: 'x' } })
    expect(keys).toHaveLength(3)
    expect(keys[0]).toMatch(/^sdk-/)
    expect(new Set(keys).size).toBe(1)
  })

  it('does not take half an answer for one', async () => {
    const half = new ReadableStream({
      start: (body) => body.enqueue(new TextEncoder().encode('{"id":')),
      pull: (body) => body.error(new TypeError('terminated')),
    })
    const keys = server(new Response(half, { status: 200 }), answer(200, { id: 'x' }))
    expect(await settled(pigeons.agents.messages.take('me', 'imsg_1'))).toEqual({ value: { id: 'x' } })
    expect(keys).toHaveLength(2)
  })

  it('does not ask again when another copy has it, and gives up in the end', async () => {
    let keys = server(answer(409, { error: { type: 'conflict', code: 'message_taken', message: 'Taken' } }))
    expect(await settled(pigeons.agents.messages.take('me', 'imsg_1'))).toMatchObject({ error: { code: 'message_taken' } })
    expect(keys).toHaveLength(1)
    vi.restoreAllMocks()
    keys = server(...Array.from({ length: 4 }, () => new TypeError('fetch failed')))
    expect(await settled(pigeons.agents.messages.take('me', 'imsg_1'))).toMatchObject({ error: { message: 'fetch failed' } })
    expect(keys).toHaveLength(4)
  })
})
