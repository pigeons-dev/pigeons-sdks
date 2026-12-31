import { existsSync, readFileSync } from 'node:fs'
import { describe, it, expect, afterEach, vi } from 'vitest'
import { Pigeons } from '../pigeons.js'

// The other tests check what this SDK sends. These check that the server has such a route at all: the list in
// contract/api-routes.json is written by the server's own tests from the routes it really has.

const listed = new URL('../../../../contract/api-routes.json', import.meta.url)
const { routes } = JSON.parse(readFileSync(listed, 'utf8')) as { routes: string[] }
// Routes that neither SDK has a method for, each with the reason
const notInTheSdks = Object.keys(JSON.parse(readFileSync(new URL('../../../../contract/not-in-the-sdks.json', import.meta.url), 'utf8')) as Record<string, string>)

const pigeons = new Pigeons({ baseUrl: 'http://localhost:3891', apiKey: 'pgn_test' })
const file = { filename: 'a.txt', content: 'SGk=' }
const mail = { to: 'a@b.example', subject: 'S', text: 'T' }

/** One call of every method there is, by its name. */
const CALLS: Record<string, () => Promise<unknown>> = {
  'agents.directory': () => pigeons.agents.directory('atlas'),
  'agents.create': () => pigeons.agents.create({ handle: 'atlas', email: 'atlas@example.com' }),
  'agents.list': () => pigeons.agents.list({ label: 'support', limit: 5, cursor: 'c' }),
  'agents.get': () => pigeons.agents.get('atlas'),
  'agents.me': () => pigeons.agents.me(),
  'agents.update': () => pigeons.agents.update('atlas', { name: 'Atlas' }),
  'agents.delete': () => pigeons.agents.delete('atlas'),
  'agents.messages.send': () => pigeons.agents.messages.send('atlas', mail),
  'agents.messages.list': () => pigeons.agents.messages.list('atlas', { limit: 5 }),
  'agents.messages.get': () => pigeons.agents.messages.get('atlas', 'imsg_1'),
  'agents.messages.create': () => pigeons.agents.messages.create('atlas', mail),
  'agents.messages.forward': () => pigeons.agents.messages.forward('atlas', 'imsg_1', { to: 'a@b.example' }),
  'agents.messages.take': () => pigeons.agents.messages.take('atlas', 'imsg_1'),
  'agents.messages.attachment': () => pigeons.agents.messages.attachment('atlas', 'imsg_1', 'att_1'),
  'agents.messages.release': () => pigeons.agents.messages.release('atlas', 'imsg_1'),
  'agents.messages.drop': () => pigeons.agents.messages.drop('atlas', 'imsg_1'),
  'agents.messages.delete': () => pigeons.agents.messages.delete('atlas', 'imsg_1'),
  'agents.threads.list': () => pigeons.agents.threads.list('atlas', { limit: 5 }),
  'agents.threads.get': () => pigeons.agents.threads.get('atlas', 'thr_1'),
  'agents.threads.update': () => pigeons.agents.threads.update('atlas', 'thr_1', { status: 'closed' }),
  'agents.threads.delete': () => pigeons.agents.threads.delete('atlas', 'thr_1'),
  'agents.scheduled.list': () => pigeons.agents.scheduled.list('atlas', { limit: 5 }),
  'agents.scheduled.get': () => pigeons.agents.scheduled.get('atlas', 'sch_1'),
  'agents.scheduled.cancel': () => pigeons.agents.scheduled.cancel('atlas', 'sch_1'),
  'agents.rules.list': () => pigeons.agents.rules.list('atlas'),
  'agents.rules.create': () => pigeons.agents.rules.create('atlas', { action: 'allow', match: 'b.example' }),
  'agents.rules.delete': () => pigeons.agents.rules.delete('atlas', 'rul_1'),
  'agents.tasks.create': () => pigeons.agents.tasks.create('atlas', { to: 'billing', text: 'T' }),
  'agents.tasks.list': () => pigeons.agents.tasks.list('atlas', { role: 'received' }),
  'agents.tasks.get': () => pigeons.agents.tasks.get('atlas', 'tsk_1'),
  'agents.tasks.wait': () => pigeons.agents.tasks.wait('atlas', 'tsk_1', { timeoutMs: 1 }),
  'agents.tasks.reply': () => pigeons.agents.tasks.reply('atlas', 'tsk_1', { text: 'Done' }),
  'agents.tasks.cancel': () => pigeons.agents.tasks.cancel('atlas', 'tsk_1'),
  'agents.slack.connect': () => pigeons.agents.slack.connect('atlas', { configToken: 'x' }),
  'agents.slack.get': () => pigeons.agents.slack.get('atlas'),
  'agents.slack.installLink': () => pigeons.agents.slack.installLink('atlas'),
  'agents.slack.setTokens': () => pigeons.agents.slack.setTokens('atlas', { botToken: 'b' }),
  'agents.slack.update': () => pigeons.agents.slack.update('atlas', { channel: '#team' }),
  'agents.slack.disconnect': () => pigeons.agents.slack.disconnect('atlas'),
  'agents.slack.messages.send': () => pigeons.agents.slack.messages.send('atlas', { to: '#team', text: 'Hi' }),
  'agents.slack.messages.list': () => pigeons.agents.slack.messages.list('atlas', { status: 'new' }),
  'agents.slack.messages.get': () => pigeons.agents.slack.messages.get('atlas', 'smg_1'),
  'agents.slack.messages.take': () => pigeons.agents.slack.messages.take('atlas', 'smg_1'),
  'agents.slack.messages.working': () => pigeons.agents.slack.messages.working('atlas', 'smg_1'),
  'agents.a2a.get': () => pigeons.agents.a2a.get('atlas'),
  'agents.a2a.enable': () => pigeons.agents.a2a.enable('atlas'),
  'agents.a2a.disable': () => pigeons.agents.a2a.disable('atlas'),
  'agents.a2a.invite': () => pigeons.agents.a2a.invite('atlas', 'acme'),
  'agents.a2a.add': () => pigeons.agents.a2a.add('atlas', { name: 'acme', cardUrl: 'https://x.example/card' }),
  'agents.a2a.renewKey': () => pigeons.agents.a2a.renewKey('atlas', 'acme'),
  'agents.a2a.remove': () => pigeons.agents.a2a.remove('atlas', 'acme'),
  'approvals.list': () => pigeons.approvals.list({ status: 'pending', limit: 5 }),
  'approvals.get': () => pigeons.approvals.get('apr_1'),
  'approvals.attachment': () => pigeons.approvals.attachment('apr_1', 'att_1'),
  'approvals.wait': () => pigeons.approvals.wait('apr_1', { timeoutMs: 1 }),
  'approvals.approve': () => pigeons.approvals.approve('apr_1'),
  'approvals.reject': () => pigeons.approvals.reject('apr_1', { reason: 'No' }),
  'approvals.cancel': () => pigeons.approvals.cancel('apr_1'),
  'rules.list': () => pigeons.rules.list(),
  'rules.create': () => pigeons.rules.create({ action: 'block', match: 'b.example' }),
  'rules.delete': () => pigeons.rules.delete('rul_1'),
  'audit.list': () => pigeons.audit.list({ limit: 5 }),
  'emails.send': () => pigeons.emails.send({ ...mail, attachments: [file] }, { idempotencyKey: 'k1' }),
  'emails.attachment': () => pigeons.emails.attachment('msg_1', 'att_1'),
  'emails.get': () => pigeons.emails.get('msg_1'),
  'emails.list': () => pigeons.emails.list({ limit: 5, cursor: 'c', status: 'sent' }),
  'emails.cancel': () => pigeons.emails.cancel('msg_1'),
  'emails.batch': () => pigeons.emails.batch([mail]),
  'domains.add': () => pigeons.domains.add({ domain: 'b.example' }),
  'domains.list': () => pigeons.domains.list(),
  'domains.verify': () => pigeons.domains.verify('dom_1'),
  'domains.stats': () => pigeons.domains.stats('dom_1'),
  'domains.delete': () => pigeons.domains.delete('dom_1'),
  'apiKeys.create': () => pigeons.apiKeys.create({ name: 'one' }),
  'apiKeys.self': () => pigeons.apiKeys.self(),
  'apiKeys.list': () => pigeons.apiKeys.list(),
  'apiKeys.revoke': () => pigeons.apiKeys.revoke('key_1'),
  'templates.create': () => pigeons.templates.create({ slug: 'welcome', name: 'Welcome', subject: 'Hi', body: '<p>Hi</p>' }),
  'templates.get': () => pigeons.templates.get('welcome'),
  'templates.list': () => pigeons.templates.list({ limit: 5, cursor: 'c' }),
  'templates.update': () => pigeons.templates.update('welcome', { name: 'Hello' }),
  'templates.delete': () => pigeons.templates.delete('welcome'),
  'templates.preview': () => pigeons.templates.preview('welcome', { name: 'Ana' }),
  'contacts.create': () => pigeons.contacts.create({ email: 'a@b.example' }),
  'contacts.get': () => pigeons.contacts.get('ctc_1'),
  'contacts.list': () => pigeons.contacts.list({ limit: 5, cursor: 'c' }),
  'contacts.update': () => pigeons.contacts.update('ctc_1', { firstName: 'Ana' }),
  'contacts.delete': () => pigeons.contacts.delete('ctc_1'),
  'contacts.batch': () => pigeons.contacts.batch([{ email: 'a@b.example' }]),
  'contacts.unsubscribe': () => pigeons.contacts.unsubscribe('ctc_1'),
  'contacts.resubscribe': () => pigeons.contacts.resubscribe('ctc_1'),
  'suppressions.list': () => pigeons.suppressions.list({ limit: 5 }),
  'suppressions.add': () => pigeons.suppressions.add({ address: 'a@b.example' }),
  'suppressions.get': () => pigeons.suppressions.get('sup_1'),
  'suppressions.remove': () => pigeons.suppressions.remove('sup_1'),
  'inboxes.create': () => pigeons.inboxes.create({ name: 'Support', emailAddress: 's@example.com' }),
  'inboxes.list': () => pigeons.inboxes.list({ limit: 5, cursor: 'c' }),
  'inboxes.get': () => pigeons.inboxes.get('inb_1'),
  'inboxes.update': () => pigeons.inboxes.update('inb_1', { name: 'Help' }),
  'inboxes.delete': () => pigeons.inboxes.delete('inb_1'),
  'inboxes.pause': () => pigeons.inboxes.pause('inb_1'),
  'inboxes.resume': () => pigeons.inboxes.resume('inb_1'),
  'inboxes.setCatchAll': () => pigeons.inboxes.setCatchAll('inb_1'),
  'inboxes.messages.list': () => pigeons.inboxes.messages.list('inb_1', { limit: 5 }),
  'inboxes.messages.get': () => pigeons.inboxes.messages.get('inb_1', 'imsg_1'),
  'inboxes.messages.create': () => pigeons.inboxes.messages.create('inb_1', mail),
  'inboxes.messages.forward': () => pigeons.inboxes.messages.forward('inb_1', 'imsg_1', { to: 'a@b.example' }),
  'inboxes.messages.take': () => pigeons.inboxes.messages.take('inb_1', 'imsg_1'),
  'inboxes.messages.attachment': () => pigeons.inboxes.messages.attachment('inb_1', 'imsg_1', 'att_1'),
  'inboxes.messages.release': () => pigeons.inboxes.messages.release('inb_1', 'imsg_1'),
  'inboxes.messages.drop': () => pigeons.inboxes.messages.drop('inb_1', 'imsg_1'),
  'inboxes.messages.delete': () => pigeons.inboxes.messages.delete('inb_1', 'imsg_1'),
  'inboxes.threads.list': () => pigeons.inboxes.threads.list('inb_1', { limit: 5 }),
  'inboxes.threads.get': () => pigeons.inboxes.threads.get('inb_1', 'thr_1'),
  'inboxes.threads.update': () => pigeons.inboxes.threads.update('inb_1', 'thr_1', { status: 'closed' }),
  'inboxes.threads.delete': () => pigeons.inboxes.threads.delete('inb_1', 'thr_1'),
  'inboxes.scheduled.list': () => pigeons.inboxes.scheduled.list('inb_1', { limit: 5 }),
  'inboxes.scheduled.get': () => pigeons.inboxes.scheduled.get('inb_1', 'sch_1'),
  'inboxes.scheduled.cancel': () => pigeons.inboxes.scheduled.cancel('inb_1', 'sch_1'),
  'webhooks.create': () => pigeons.webhooks.create({ url: 'https://x.example/hook', events: ['email.sent'] }),
  'webhooks.list': () => pigeons.webhooks.list({ limit: 5, cursor: 'c' }),
  'webhooks.get': () => pigeons.webhooks.get('whk_1'),
  'webhooks.update': () => pigeons.webhooks.update('whk_1', { status: 'active' }),
  'webhooks.deliveries': () => pigeons.webhooks.deliveries('whk_1', { limit: 5, cursor: 'c' }),
  'webhooks.replay': () => pigeons.webhooks.replay('whk_1', 'whd_1'),
  'webhooks.rotateSecret': () => pigeons.webhooks.rotateSecret('whk_1'),
  'webhooks.delete': () => pigeons.webhooks.delete('whk_1'),
  'campaigns.create': () => pigeons.campaigns.create({ name: 'News' }),
  'campaigns.get': () => pigeons.campaigns.get('cmp_1'),
  'campaigns.list': () => pigeons.campaigns.list({ limit: 5, cursor: 'c', status: 'draft' }),
  'campaigns.update': () => pigeons.campaigns.update('cmp_1', { name: 'More news' }),
  'campaigns.send': () => pigeons.campaigns.send('cmp_1', { scheduledAt: '2027-01-05T09:30:00Z' }),
  'campaigns.cancel': () => pigeons.campaigns.cancel('cmp_1'),
  'campaigns.pause': () => pigeons.campaigns.pause('cmp_1'),
  'campaigns.resume': () => pigeons.campaigns.resume('cmp_1'),
  'sequences.create': () => pigeons.sequences.create({ name: 'Welcome' }),
  'sequences.get': () => pigeons.sequences.get('seq_1'),
  'sequences.list': () => pigeons.sequences.list({ limit: 5, cursor: 'c', status: 'active' }),
  'sequences.update': () => pigeons.sequences.update('seq_1', { name: 'Hello' }),
  'sequences.activate': () => pigeons.sequences.activate('seq_1'),
  'sequences.pause': () => pigeons.sequences.pause('seq_1'),
  'sequences.enroll': () => pigeons.sequences.enroll('seq_1', 'ctc_1'),
  'sequences.enrollments': () => pigeons.sequences.enrollments('seq_1', { limit: 5, cursor: 'c', status: 'active' }),
  'topics.create': () => pigeons.topics.create({ name: 'News' }),
  'topics.get': () => pigeons.topics.get('top_1'),
  'topics.list': () => pigeons.topics.list({ limit: 5, cursor: 'c' }),
  'topics.update': () => pigeons.topics.update('top_1', { name: 'More news' }),
  'topics.delete': () => pigeons.topics.delete('top_1'),
  'stats.get': () => pigeons.stats.get(),
  'organization.get': () => pigeons.organization.get(),
  'organization.update': () => pigeons.organization.update({ messageRetentionDays: 90 }),
  'organization.sending': () => pigeons.organization.sending(),
  'organization.pauseSending': () => pigeons.organization.pauseSending(),
  'organization.resumeSending': () => pigeons.organization.resumeSending(),
  'organization.export': () => pigeons.organization.export(),
  'organization.erase': () => pigeons.organization.erase('a@b.example'),
  'organizations.create': () => pigeons.organizations.create({ name: 'Acme' }),
  'organizations.list': () => pigeons.organizations.list({ limit: 5, cursor: 'c' }),
  'organizations.get': () => pigeons.organizations.get('org_1'),
  'organizations.update': () => pigeons.organizations.update('org_1', { name: 'Acme 2' }),
  'organizations.delete': () => pigeons.organizations.delete('org_1'),
  'organizations.createApiKey': () => pigeons.organizations.createApiKey('org_1', { name: 'one' }),
  'organizations.sending': () => pigeons.organizations.sending('org_1'),
  'organizations.pauseSending': () => pigeons.organizations.pauseSending('org_1'),
  'organizations.resumeSending': () => pigeons.organizations.resumeSending('org_1'),
  'organizations.removeDomain': () => pigeons.organizations.removeDomain('org_1', 'b.example'),
}

/** Every method of every resource, found by looking at the client and not by a list kept by hand. */
function methodsOf(thing: object, name: string): string[] {
  const found: string[] = []
  for (let proto = Object.getPrototypeOf(thing); proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto)) {
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (key !== 'constructor' && typeof (thing as Record<string, unknown>)[key] === 'function') found.push(`${name}.${key}`)
    }
  }
  for (const [key, value] of Object.entries(thing)) {
    if (value && typeof value === 'object' && value.constructor.name.endsWith('Resource')) found.push(...methodsOf(value, name ? `${name}.${key}` : key))
  }
  return found
}
const METHODS = [...new Set(methodsOf(pigeons, '').map((name) => name.replace(/^\./, '')))].sort()

const matcher = (route: string) => {
  const [method, path] = route.split(' ')
  return { route, method, pattern: new RegExp(`^${path.replace(/:[A-Za-z]+/g, '[^/]+')}$`) }
}
const known = routes.map(matcher)

/** Runs a call and returns the routes of the server that its requests reach. */
async function reached(call: () => Promise<unknown>): Promise<Array<{ request: string; route: string | undefined }>> {
  const requests: string[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    requests.push(`${init?.method ?? 'GET'} ${new URL(String(input)).pathname}`)
    return new Response('{}', { status: 200 })
  })
  await call()
  return requests.map((request) => {
    const [method, path] = request.split(' ')
    return { request, route: known.find((route) => route.method === method && route.pattern.test(path))?.route }
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the SDK and the routes of the server', () => {
  it('has a call here for every method, so that a new method cannot go unchecked', () => {
    expect(METHODS.length).toBeGreaterThan(150)
    expect(Object.keys(CALLS).sort()).toEqual(METHODS)
  })

  it.each(Object.entries(CALLS))('%s asks for a route the server has', async (_name, call) => {
    const made = await reached(call)
    expect(made.length).toBeGreaterThan(0)
    for (const { request, route } of made) expect(route, `${request} is not a route of the server`).toBeDefined()
  })

  it('reaches every route of the server, but for those that are left out on purpose', async () => {
    const used = new Set<string>()
    for (const call of Object.values(CALLS)) for (const { route } of await reached(call)) if (route) used.add(route)
    expect(routes.filter((route) => !used.has(route)).sort()).toEqual([...notInTheSdks].sort())
  })

  // On a machine that has the server's code beside this repository, as when both are worked on together
  const beside = new URL('../../../../../pigeons/packages/core/src/__tests__/api-routes.json', import.meta.url)
  it.skipIf(!existsSync(beside))('uses the list of routes that the server has now', () => {
    expect(JSON.parse(readFileSync(listed, 'utf8')).routes).toEqual(JSON.parse(readFileSync(beside, 'utf8')).routes)
  })
})
