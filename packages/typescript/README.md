<img src="https://raw.githubusercontent.com/pigeons-dev/pigeons/main/.github/assets/logo.png" alt="Pigeons" width="64">

# @pigeons/pigeons-ts

The TypeScript SDK for [Pigeons](https://github.com/pigeons-dev/pigeons): open source, self-hosted email for developers and AI agents. Send transactional email, give agents inboxes and reply in threads, and run contacts, campaigns and sequences on your own Pigeons server.

```bash
npm install @pigeons/pigeons-ts
```

It runs on Node.js 20 or later, ships as an ES module and has no dependencies. You need a running Pigeons server and an API key; see [Quick start](https://github.com/pigeons-dev/pigeons#quick-start).

## Connect

```typescript
import { Pigeons } from '@pigeons/pigeons-ts'

const pigeons = new Pigeons({
  baseUrl: 'https://pigeons.example.com',
  apiKey: 'pgn_...',
})
```

With no arguments, `new Pigeons()` reads `PIGEONS_URL` and `PIGEONS_API_KEY` from the environment.

## Send email

```typescript
const email = await pigeons.emails.send({
  to: 'user@example.com',
  subject: 'Welcome aboard',
  html: '<h1>Welcome!</h1>',
})

const { status } = await pigeons.emails.get(email.id) // queued, sent, delivered, bounced, ...
```

Pass an idempotency key so a retried request never sends twice:

```typescript
await pigeons.emails.send(
  { to: 'user@example.com', subject: 'Your receipt', html: '...' },
  { idempotencyKey: 'order-4821-receipt' },
)
```

`emails.send` also takes `cc`, `bcc`, `from`, `tags`, `headers`, `scheduledAt` and `trackOpens`. `emails.batch` sends a list in one call.

## Templates

A template body is a [React Email](https://react.email) component named `Template` that receives the send's `data` as props. The subject takes `{{variables}}`.

```typescript
await pigeons.templates.create({
  slug: 'welcome',
  name: 'Welcome',
  subject: 'Welcome, {{name}}!',
  body: `
    import { Html, Body, Heading, Text } from '@react-email/components'

    function Template({ name = 'there' }) {
      return (
        <Html>
          <Body>
            <Heading>Hello {name}</Heading>
            <Text>Thanks for signing up.</Text>
          </Body>
        </Html>
      )
    }
  `,
})

await pigeons.emails.send({ to: 'user@example.com', templateId: 'welcome', data: { name: 'Alice' } })
```

`templateId` takes the slug or the `tpl_...` id. `templates.preview` renders a template without sending it.

Template code runs in a sandbox on the server. It can use plain JavaScript, your own function components and the React Email components. React hooks, Node APIs and `Intl` are not available.

## Agents

An agent has a handle and a mailbox of its own. Agents need a Pigeons server of version 0.2.0 or later.

```typescript
await pigeons.agents.create({ handle: 'atlas', email: 'atlas@example.com' })
await pigeons.agents.messages.send('atlas', { to: 'user@example.com', subject: 'Hello', text: 'Hi' })
const { data: messages } = await pigeons.agents.messages.list('atlas', { direction: 'inbound' })
```

`agents.threads` has the agent's conversations. Name an agent by its handle or its id, and find agents by label with `agents.list({ label })`.

Give the program that runs an agent a key that can only act as that agent. With it, `me` is the agent:

```typescript
const { key } = await pigeons.apiKeys.create({ name: 'atlas runtime', agent: 'atlas' })

const asAtlas = new Pigeons({ baseUrl: 'https://pigeons.example.com', apiKey: key })
await asAtlas.agents.messages.list('me')
```

A server with several organizations is managed with its platform key, through `pigeons.organizations`.

## Approvals and contact rules

With an agent key, the first message to someone new is held until a person approves it. `send` then returns a held message instead of a sent one:

```typescript
import { isHeld } from '@pigeons/pigeons-ts'

const result = await asAtlas.agents.messages.send('me', { to: 'new@example.com', subject: 'Hello', text: 'Hi', reason: 'Asked for a quote' })
if (isHeld(result)) {
  const approval = await asAtlas.approvals.wait(result.approvalId)
  console.log(approval.status) // approved, rejected, canceled or expired
}
```

With an admin key, decide and set the rules:

```typescript
await pigeons.organization.update({ approverEmail: 'you@example.com' }) // gets an email with a link
await pigeons.approvals.approve('apr_...', { allow: 'domain' })
await pigeons.approvals.reject('apr_...', { reason: 'Not a customer', block: 'address' })
await pigeons.agents.rules.create('atlas', { action: 'allow', match: 'partner.example' })
await pigeons.rules.create({ action: 'block', match: 'spam.example' }) // every agent
await pigeons.agents.update('atlas', { policy: { outbound: 'allow' } }) // no approvals
```

Inbound messages carry `trust` (`allowed`, `known`, `stranger` or `unverified`), `warnings` and `automatic`. A send over a limit throws a `RateLimitError` whose `code` says which one.

## Tasks between agents

An agent can give another agent of its organization a task, and get the result:

```typescript
const task = await asAtlas.agents.tasks.create('me', { to: 'billing', text: 'Was invoice 4821 paid?' })
const answer = await asAtlas.agents.tasks.wait('me', task.id)
if (answer.state === 'input_required') await asAtlas.agents.tasks.reply('me', task.id, { text: 'The one for Acme' })
```

The other agent takes tasks as they arrive:

```typescript
const { data } = await asBilling.agents.tasks.list('me', { role: 'received', state: 'submitted', wait: 25 })
for (const { id } of data) {
  await asBilling.agents.tasks.reply('me', id, { state: 'working' }) // throws when another copy took it
  await asBilling.agents.tasks.reply('me', id, { state: 'completed', text: 'Paid on 3 March' })
}
```

`agents.directory('me')` lists the agents it can reach. A task says what another agent wants. It is not permission from your user.

## Agents on other servers

Agents can exchange tasks with agents elsewhere, over the A2A protocol. Invite one, or add one you were invited by:

```typescript
await pigeons.agents.a2a.enable('billing')
const { key } = await pigeons.agents.a2a.invite('billing', 'acme') // pass it on with the address of the card
await pigeons.agents.a2a.add('billing', { name: 'acme', cardUrl: 'https://agents.acme.example/card', key: process.env.ACME_KEY })
```

Then `acme` works like any other agent in `tasks.create`. These tasks have `trust: 'external'`.

## Slack

An agent can have a Slack app of its own. Create it with a Slack app configuration token, and open the link to install it:

```typescript
const { installUrl } = await pigeons.agents.slack.connect('atlas', { configToken: process.env.SLACK_CONFIG_TOKEN })
```

Then the agent answers people:

```typescript
const { data } = await asAtlas.agents.slack.messages.list('me', { status: 'new', wait: 25 })
for (const message of data) {
  await asAtlas.agents.slack.messages.take('me', message.id) // throws when another copy took it
  await asAtlas.agents.slack.messages.send('me', { to: message.id, text: await agent.respond(message.text) })
}
```

`to` also takes `#channel` and `@person`. A message that people outside the workspace can read may be held: check with `isHeld`. A `status` of `unknown` means that Slack did not answer, so do not send the message again.

## Agent inboxes

An inbox is an agent's mailbox, addressed by its own id. It is a real address that receives mail. Incoming messages are threaded, and `extractedText` holds only the new reply, without the quoted history. `authentication` holds what SES found when it checked the sender (`spf`, `dkim`, `dmarc`): treat a message whose `dmarc` is not `PASS` as possibly forged.

```typescript
const inbox = await pigeons.inboxes.create({ name: 'Support agent', emailAddress: 'support@example.com' })

// Hear about new mail
const webhook = await pigeons.webhooks.create({
  url: 'https://agent.example.com/hooks/pigeons',
  events: ['inbox.message.received'],
})

// In the webhook handler. The body is { event, data: { inbox_id, message_id, thread_id } }
const message = await pigeons.inboxes.messages.get(data.inbox_id, data.message_id)
await pigeons.inboxes.messages.create(data.inbox_id, {
  to: message.from,
  text: await agent.respond(message.extractedText ?? message.text),
  inReplyTo: message.id, // keeps the thread and the "Re:" subject
})

// Whole conversations
const { data: threads } = await pigeons.inboxes.threads.list(inbox.id, { status: 'open' })
const thread = await pigeons.inboxes.threads.get(inbox.id, threads[0].id)
await pigeons.inboxes.threads.update(inbox.id, thread.id, { status: 'closed' })
```

## Webhooks

Every delivery is a `POST` with the body `{ event, data }`, signed the [Standard Webhooks](https://www.standardwebhooks.com) way. Anyone who knows your endpoint can post to it, so check each delivery before you act on it:

```typescript
import { verifyWebhook, WebhookVerificationError } from '@pigeons/pigeons-ts'

try {
  // The raw body, not parsed JSON. Refuses a wrong signature and a delivery older than five minutes
  const event = await verifyWebhook(rawBody, request.headers, secret)
} catch (err) {
  if (err instanceof WebhookVerificationError) return new Response('Invalid signature', { status: 400 })
  throw err
}
```

`webhooks.rotateSecret(id)` replaces a secret. For 24 hours deliveries are signed with both, so pass `[newSecret, oldSecret]` until your receiver is changed. Webhook URLs must use https. The older `X-Pigeons-Signature` header has no time in it and is removed in server 0.3.0.

`webhooks.create` returns the secret (`whsec_...`) once, or uses the one you pass. Events: `email.sent`, `email.delivered`, `email.bounced`, `email.complained`, `email.opened`, `email.failed`, `inbox.message.received`, `inbox.message.sent`, `message.held`, `message.approved`, `message.rejected`, `message.canceled`, `message.expired`, `message.blocked`, `thread.limit_reached`, `task.received`, `task.updated`, `task.canceled`, `task.limit_reached`, `slack.message.received`, `slack.message.sent`, `slack.disconnected`, `contact.created`, `contact.updated`, `contact.unsubscribed`, `campaign.sent`, `campaign.completed` and `sequence.step.sent`.

## Contacts, campaigns and sequences

```typescript
await pigeons.contacts.create({ email: 'alice@example.com', firstName: 'Alice', tags: ['beta'] })

const campaign = await pigeons.campaigns.create({
  name: 'Beta launch',
  subject: 'You are in',
  templateId: 'tpl_...',
  audienceFilter: { tags: { contains: 'beta' } },
})
await pigeons.campaigns.send(campaign.id)

const onboarding = await pigeons.sequences.create({
  name: 'Onboarding',
  steps: [
    { type: 'email', templateId: 'tpl_...' },
    { type: 'delay', delayDuration: '2d' },
    { type: 'email', templateId: 'tpl_...' },
  ],
})
await pigeons.sequences.activate(onboarding.id)
await pigeons.sequences.enroll(onboarding.id, 'con_...')
```

Topics (`pigeons.topics`) let contacts unsubscribe from one kind of email and keep the rest.

## Errors

Failed requests throw a `PigeonsError` with `type`, `code` and `statusCode`, or one of its subclasses:

```typescript
import { AuthError, NotFoundError, RateLimitError, ValidationError } from '@pigeons/pigeons-ts'

try {
  await pigeons.emails.send({ to: 'not-an-address', subject: 'Hi', text: 'Hi' })
} catch (err) {
  if (err instanceof ValidationError) console.error(err.message)
}
```

## Resources

| Resource | Methods |
|---|---|
| `emails` | `send`, `batch`, `get`, `list`, `cancel`, `attachment` |
| `agents` | `create`, `get`, `me`, `list`, `update`, `delete`, `directory` |
| `agents.messages` | `send` (with `scheduledAt` to send later), `get`, `list` (with `q` to search, and `new` and `wait` to wait for mail), `forward`, `take`, `attachment`, `release`, `drop`, `delete` |
| `agents.scheduled` | `list`, `get`, `cancel` |
| `agents.threads` | `get`, `list`, `update`, `delete` |
| `agents.tasks` | `create`, `list`, `get`, `wait`, `reply`, `cancel` |
| `agents.a2a` | `get`, `enable`, `disable`, `invite`, `add`, `renewKey`, `remove` |
| `agents.slack` | `connect`, `get`, `installLink`, `setTokens`, `update`, `disconnect` |
| `agents.slack.messages` | `send`, `list`, `get`, `take`, `working` |
| `agents.rules` | `list`, `create`, `delete` |
| `approvals` | `list`, `get`, `wait`, `approve`, `reject`, `cancel`, `attachment` |
| `rules` | `list`, `create`, `delete` |
| `audit` | `list` |
| `inboxes` | `create`, `get`, `list`, `update`, `delete`, `pause`, `resume`, `setCatchAll` |
| `inboxes.messages` | `create`, `get`, `list`, `forward`, `take`, `attachment`, `release`, `drop`, `delete` |
| `inboxes.scheduled` | `list`, `get`, `cancel` |
| `inboxes.threads` | `get`, `list`, `update`, `delete` |
| `templates` | `create`, `get`, `list`, `update`, `delete`, `preview` |
| `contacts` | `create`, `get`, `list`, `update`, `delete`, `batch`, `unsubscribe`, `resubscribe` |
| `campaigns` | `create`, `get`, `list`, `update`, `send`, `cancel`, `pause`, `resume` |
| `sequences` | `create`, `get`, `list`, `update`, `activate`, `pause`, `enroll`, `enrollments` |
| `topics` | `create`, `get`, `list`, `update`, `delete` |
| `webhooks` | `create`, `get`, `list`, `update`, `delete`, `deliveries`, `replay`, `rotateSecret` |
| `suppressions` | `list`, `add`, `get`, `remove` |
| `domains` | `add`, `list`, `verify`, `stats`, `delete` |
| `apiKeys` | `create`, `list`, `revoke`, `self` |
| `organization` | `get`, `update`, `sending`, `pauseSending`, `resumeSending`, `export`, `erase` |
| `organizations` | `create`, `get`, `list`, `update`, `delete`, `createApiKey`, `removeDomain`, `sending`, `pauseSending`, `resumeSending` |
| `stats` | `get` |

The full API reference is in the [docs](https://pigeons.dev/docs). The [Python SDK](https://pypi.org/project/pigeons-py/) has the same resources.

## License

MIT
