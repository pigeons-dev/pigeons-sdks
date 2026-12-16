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

Every delivery is signed the [Standard Webhooks](https://www.standardwebhooks.com) way. The `webhook-id`, `webhook-timestamp` and `webhook-signature` headers cover the delivery id, the time and the body, so a receiver can reject forged, old and repeated deliveries. Verify them with the `standardwebhooks` package:

```python
from standardwebhooks import Webhook

webhook = Webhook(secret)  # the whsec_... secret from webhooks.create

# Raises if the signature is wrong or the delivery is more than five minutes old
event = webhook.verify(raw_body, request.headers)
```

Pass the raw request body, not parsed JSON. Servers before 0.1.4 only send the older `X-Pigeons-Signature` header, the hex HMAC-SHA256 of the body, which has no timestamp. Webhook URLs must use https.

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
| `emails` | `send`, `batch`, `get`, `list`, `cancel` |
| `inboxes` | `create`, `get`, `list`, `update`, `delete`, `pause`, `resume`, `set_catch_all` |
| `inboxes.messages` | `create`, `get`, `list` |
| `inboxes.threads` | `get`, `list`, `update` |
| `templates` | `create`, `get`, `list`, `update`, `delete`, `preview` |
| `contacts` | `create`, `get`, `list`, `update`, `delete`, `batch`, `unsubscribe`, `resubscribe` |
| `campaigns` | `create`, `get`, `list`, `update`, `send`, `cancel`, `pause`, `resume` |
| `sequences` | `create`, `get`, `list`, `update`, `activate`, `pause`, `enroll`, `enrollments` |
| `topics` | `create`, `get`, `list`, `update`, `delete` |
| `webhooks` | `create`, `get`, `list`, `update`, `delete` |
| `domains` | `add`, `list`, `verify`, `stats`, `delete` |
| `api_keys` | `create`, `list`, `revoke` |
| `stats` | `get` |

The full API reference is in the [docs](https://pigeons.dev/docs). The [TypeScript SDK](https://www.npmjs.com/package/@pigeons/pigeons-ts) has the same resources.

## License

MIT
