<p align="center">
  <img src=".github/assets/logo.png" alt="Pigeons" width="120">
</p>

<h1 align="center">Pigeons SDKs</h1>

<p align="center">
  The TypeScript and Python SDKs for <a href="https://github.com/pigeons-dev/pigeons">Pigeons</a>, open source, self-hosted email for developers and AI agents.
</p>

<p align="center">
  <a href="packages/typescript"><b>TypeScript</b></a> ·
  <a href="packages/python"><b>Python</b></a> ·
  <a href="https://pigeons.dev/docs">Docs</a> ·
  <a href="https://github.com/pigeons-dev/pigeons#quick-start">Run a server</a>
</p>

<br>

| Package | Install | Guide |
|---|---|---|
| [`@pigeons/pigeons-ts`](https://www.npmjs.com/package/@pigeons/pigeons-ts) | `npm install @pigeons/pigeons-ts` | [packages/typescript](packages/typescript) |
| [`pigeons-py`](https://pypi.org/project/pigeons-py/) | `pip install pigeons-py` | [packages/python](packages/python) |

Both SDKs cover the whole Pigeons API with the same resources: email, agent inboxes with their messages and threads, templates, contacts, campaigns, sequences, topics, webhooks, domains, API keys and stats. They are released together and share one version.

You need a running Pigeons server and an API key. [Quick start](https://github.com/pigeons-dev/pigeons#quick-start) gets one running on your AWS account.

## TypeScript

```typescript
import { Pigeons } from '@pigeons/pigeons-ts'

const pigeons = new Pigeons({ baseUrl: 'https://pigeons.example.com', apiKey: 'pgn_...' })

await pigeons.emails.send({ to: 'user@example.com', subject: 'Welcome aboard', html: '<h1>Welcome!</h1>' })

// An agent inbox, and a reply in the thread of a message it received
const inbox = await pigeons.inboxes.create({ name: 'Support agent', emailAddress: 'support@example.com' })
const { data: [message] } = await pigeons.inboxes.messages.list(inbox.id, { direction: 'inbound' })
await pigeons.inboxes.messages.create(inbox.id, { to: message.from, text: 'Thanks, on it.', inReplyTo: message.id })
```

## Python

```python
from pigeons import Pigeons

pigeons = Pigeons(base_url="https://pigeons.example.com", api_key="pgn_...")

pigeons.emails.send({"to": "user@example.com", "subject": "Welcome aboard", "html": "<h1>Welcome!</h1>"})

inbox = pigeons.inboxes.create({"name": "Support agent", "emailAddress": "support@example.com"})
message = pigeons.inboxes.messages.list(inbox["id"], {"direction": "inbound"})["data"][0]
pigeons.inboxes.messages.create(inbox["id"], {"to": message["from"], "text": "Thanks, on it.", "inReplyTo": message["id"]})
```

Both read `PIGEONS_URL` and `PIGEONS_API_KEY` from the environment when you leave them out.

## Development

```bash
git clone https://github.com/pigeons-dev/pigeons-sdks.git
cd pigeons-sdks
pnpm install
pnpm build
pnpm test                                       # TypeScript
cd packages/python && pip install -e ".[dev]" && pytest   # Python
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project layout and how releases work.

## License

MIT, see [LICENSE](LICENSE).
