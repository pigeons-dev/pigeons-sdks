import { describe, it, expect, afterEach, vi } from 'vitest'
import { Pigeons } from '../pigeons.js'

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
