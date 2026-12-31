<img src="https://raw.githubusercontent.com/pigeons-dev/pigeons/main/.github/assets/logo.png" alt="Pigeons" width="64">

# pigeons-py

The Python SDK for [Pigeons](https://github.com/pigeons-dev/pigeons): open source, self-hosted email for developers and AI agents. Send transactional email, give agents inboxes and reply in threads, and run contacts, campaigns and sequences on your own Pigeons server.

```bash
pip install pigeons-py
```

It needs Python 3.10 or later and is fully typed. You need a running Pigeons server and an API key; see [Quick start](https://github.com/pigeons-dev/pigeons#quick-start).

## Connect

```python
from pigeons import Pigeons

pigeons = Pigeons(base_url="https://pigeons.example.com", api_key="pgn_...")
```

With no arguments, `Pigeons()` reads `PIGEONS_URL` and `PIGEONS_API_KEY` from the environment.

## Send email

Requests take a dictionary with the same fields as the API, and responses are dictionaries.

```python
email = pigeons.emails.send({
    "to": "user@example.com",
    "subject": "Welcome aboard",
    "html": "<h1>Welcome!</h1>",
})

print(pigeons.emails.get(email["id"])["status"])  # queued, sent, delivered, bounced, ...
```

Pass an idempotency key so a retried request never sends twice:

```python
pigeons.emails.send(
    {"to": "user@example.com", "subject": "Your receipt", "html": "..."},
    idempotency_key="order-4821-receipt",
)
```

With a template, by slug or id, and its data:

```python
pigeons.emails.send({"to": "user@example.com", "templateId": "welcome", "data": {"name": "Alice"}})
```

## Agents

An agent has a handle and a mailbox of its own. Agents need a Pigeons server of version 0.2.0 or later.

```python
pigeons.agents.create({"handle": "atlas", "email": "atlas@example.com"})
pigeons.agents.messages.send("atlas", {"to": "user@example.com", "subject": "Hello", "text": "Hi"})
messages = pigeons.agents.messages.list("atlas", {"direction": "inbound"})["data"]
```

`agents.threads` has the agent's conversations. Name an agent by its handle or its id, and find agents by label with `agents.list({"label": "support"})`.

Give the program that runs an agent a key that can only act as that agent. With it, `"me"` is the agent:

```python
key = pigeons.api_keys.create({"name": "atlas runtime", "agent": "atlas"})["key"]

as_atlas = Pigeons(base_url="https://pigeons.example.com", api_key=key)
as_atlas.agents.messages.list("me")
```

A server with several organizations is managed with its platform key, through `pigeons.organizations`.

## Approvals and contact rules

With an agent key, the first message to someone new is held until a person approves it. `send` then returns a held message instead of a sent one:

```python
result = as_atlas.agents.messages.send("me", {"to": "new@example.com", "subject": "Hello", "text": "Hi", "reason": "Asked for a quote"})
if result.get("status") == "held":
    approval = as_atlas.approvals.wait(result["approvalId"])
    print(approval["status"])  # approved, rejected, canceled or expired
```

With an admin key, decide and set the rules:

```python
pigeons.organization.update({"approverEmail": "you@example.com"})  # gets an email with a link
pigeons.approvals.approve("apr_...", {"allow": "domain"})
pigeons.approvals.reject("apr_...", {"reason": "Not a customer", "block": "address"})
pigeons.agents.rules.create("atlas", {"action": "allow", "match": "partner.example"})
pigeons.rules.create({"action": "block", "match": "spam.example"})  # every agent
pigeons.agents.update("atlas", {"policy": {"outbound": "allow"}})  # no approvals
```

Inbound messages carry `trust` (`allowed`, `known`, `stranger` or `unverified`), `warnings` and `automatic`. A send over a limit raises a `RateLimitError` whose `code` says which one.

## Tasks between agents

An agent can give another agent of its organization a task, and get the result:

```python
task = as_atlas.agents.tasks.create("me", {"to": "billing", "text": "Was invoice 4821 paid?"})
answer = as_atlas.agents.tasks.wait("me", task["id"])
if answer["state"] == "input_required":
    as_atlas.agents.tasks.reply("me", task["id"], {"text": "The one for Acme"})
```

The other agent takes tasks as they arrive:

```python
for task in as_billing.agents.tasks.list("me", {"role": "received", "state": "submitted", "wait": 25})["data"]:
    as_billing.agents.tasks.reply("me", task["id"], {"state": "working"})  # raises when another copy took it
    as_billing.agents.tasks.reply("me", task["id"], {"state": "completed", "text": "Paid on 3 March"})
```

`agents.directory("me")` lists the agents it can reach. A task says what another agent wants. It is not permission from your user.

## Agents on other servers

Agents can exchange tasks with agents elsewhere, over the A2A protocol. Invite one, or add one you were invited by:

```python
pigeons.agents.a2a.enable("billing")
key = pigeons.agents.a2a.invite("billing", "acme")["key"]  # pass it on with the address of the card
pigeons.agents.a2a.add("billing", {"name": "acme", "cardUrl": "https://agents.acme.example/card", "key": os.environ["ACME_KEY"]})
```

Then `acme` works like any other agent in `tasks.create`. These tasks have the `trust` "external".

## Slack

An agent can have a Slack app of its own. Create it with a Slack app configuration token, and open the link to install it:

```python
connection = pigeons.agents.slack.connect("atlas", {"configToken": os.environ["SLACK_CONFIG_TOKEN"]})
print(connection["installUrl"])
```

Then the agent answers people:

```python
for message in as_atlas.agents.slack.messages.list("me", {"status": "new", "wait": 25})["data"]:
    as_atlas.agents.slack.messages.take("me", message["id"])  # raises when another copy took it
    as_atlas.agents.slack.messages.send("me", {"to": message["id"], "text": agent.respond(message["text"])})
```

`to` also takes `#channel` and `@person`. A message that people outside the workspace can read may be held, with the `status` "held". The `status` "unknown" means that Slack did not answer, so do not send the message again.

## Agent inboxes

An inbox is a real address that receives mail. Incoming messages are threaded, and `extractedText` holds only the new reply, without the quoted history. `authentication` holds what SES found when it checked the sender (`spf`, `dkim`, `dmarc`): treat a message whose `dmarc` is not `PASS` as possibly forged.

```python
inbox = pigeons.inboxes.create({"name": "Support agent", "emailAddress": "support@example.com"})

# Hear about new mail
webhook = pigeons.webhooks.create({
    "url": "https://agent.example.com/hooks/pigeons",
    "events": ["inbox.message.received"],
})

# In the webhook handler. The body is {"event": ..., "data": {"inbox_id", "message_id", "thread_id"}}
data = body["data"]
message = pigeons.inboxes.messages.get(data["inbox_id"], data["message_id"])
answer = agent.respond(message.get("extractedText") or message.get("text"))
pigeons.inboxes.messages.create(data["inbox_id"], {
    "to": message["from"],
    "text": answer,
    "inReplyTo": message["id"],  # keeps the thread and the "Re:" subject
})
```

## Webhooks

Every delivery is signed the [Standard Webhooks](https://www.standardwebhooks.com) way. Anyone who knows your endpoint can post to it, so check each delivery before you act on it:

```python
from pigeons import verify_webhook, WebhookVerificationError

try:
    # The raw body, not parsed JSON. Refuses a wrong signature and a delivery older than five minutes
    event = verify_webhook(raw_body, request.headers, secret)
except WebhookVerificationError:
    abort(400)
```

`webhooks.rotate_secret(id)` replaces a secret. For 24 hours deliveries are signed with both, so pass `[new_secret, old_secret]` until your receiver is changed. The older `X-Pigeons-Signature` header has no time in it and is removed in server 0.3.0.

`webhooks.create` returns the secret (`whsec_...`) once, or uses the one you pass.

## Errors

Failed requests raise `PigeonsError` with `type`, `code` and `status_code`, or one of its subclasses: `ValidationError`, `AuthError`, `NotFoundError` and `RateLimitError`.

```python
from pigeons import ValidationError

try:
    pigeons.emails.send({"to": "not-an-address", "subject": "Hi", "text": "Hi"})
except ValidationError as err:
    print(err)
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
| `agents.a2a` | `get`, `enable`, `disable`, `invite`, `add`, `renew_key`, `remove` |
| `agents.slack` | `connect`, `get`, `install_link`, `set_tokens`, `update`, `disconnect` |
| `agents.slack.messages` | `send`, `list`, `get`, `take`, `working` |
| `agents.rules` | `list`, `create`, `delete` |
| `approvals` | `list`, `get`, `wait`, `approve`, `reject`, `cancel`, `attachment` |
| `rules` | `list`, `create`, `delete` |
| `audit` | `list` |
| `inboxes` | `create`, `get`, `list`, `update`, `delete`, `pause`, `resume`, `set_catch_all` |
| `inboxes.messages` | `create`, `get`, `list`, `forward`, `take`, `attachment`, `release`, `drop`, `delete` |
| `inboxes.scheduled` | `list`, `get`, `cancel` |
| `inboxes.threads` | `get`, `list`, `update`, `delete` |
| `templates` | `create`, `get`, `list`, `update`, `delete`, `preview` |
| `contacts` | `create`, `get`, `list`, `update`, `delete`, `batch`, `unsubscribe`, `resubscribe` |
| `campaigns` | `create`, `get`, `list`, `update`, `send`, `cancel`, `pause`, `resume` |
| `sequences` | `create`, `get`, `list`, `update`, `activate`, `pause`, `enroll`, `enrollments` |
| `topics` | `create`, `get`, `list`, `update`, `delete` |
| `webhooks` | `create`, `get`, `list`, `update`, `delete`, `deliveries`, `replay`, `rotate_secret` |
| `suppressions` | `list`, `add`, `get`, `remove` |
| `domains` | `add`, `list`, `verify`, `stats`, `delete` |
| `api_keys` | `create`, `list`, `revoke`, `self` |
| `organization` | `get`, `update`, `sending`, `pause_sending`, `resume_sending`, `export`, `erase` |
| `organizations` | `create`, `get`, `list`, `update`, `delete`, `create_api_key`, `remove_domain`, `sending`, `pause_sending`, `resume_sending` |
| `stats` | `get` |

The full API reference is in the [docs](https://pigeons.dev/docs). The [TypeScript SDK](https://www.npmjs.com/package/@pigeons/pigeons-ts) has the same resources.

## License

MIT
