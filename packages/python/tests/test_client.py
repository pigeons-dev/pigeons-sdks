import os

import httpx
import pytest
from pytest_httpx import HTTPXMock

from pigeons import (
    Pigeons,
    PigeonsError,
    ValidationError,
    AuthError,
    NotFoundError,
    RateLimitError,
)


class TestConstructor:
    def test_raises_when_base_url_missing(self):
        os.environ.pop("PIGEONS_URL", None)
        with pytest.raises(ValueError, match="base_url is required"):
            Pigeons(api_key="pgn_test")

    def test_raises_when_api_key_missing(self):
        os.environ.pop("PIGEONS_API_KEY", None)
        with pytest.raises(ValueError, match="api_key is required"):
            Pigeons(base_url="http://localhost:3891")

    def test_creates_instance_with_explicit_config(self):
        p = Pigeons(base_url="http://localhost:3891", api_key="pgn_test")
        assert p.emails is not None
        assert p.domains is not None
        assert p.api_keys is not None
        assert p.templates is not None
        assert p.contacts is not None
        assert p.inboxes is not None
        assert p.webhooks is not None
        assert p.campaigns is not None
        assert p.sequences is not None
        assert p.topics is not None
        assert p.stats is not None
        p.close()

    def test_reads_from_env_vars(self):
        os.environ["PIGEONS_URL"] = "http://localhost:3891"
        os.environ["PIGEONS_API_KEY"] = "pgn_test"
        try:
            p = Pigeons()
            assert p.emails is not None
            p.close()
        finally:
            del os.environ["PIGEONS_URL"]
            del os.environ["PIGEONS_API_KEY"]

    def test_strips_trailing_slashes(self):
        p = Pigeons(base_url="http://localhost:3891///", api_key="pgn_test")
        assert p.emails is not None
        p.close()

    def test_context_manager(self):
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            assert p.emails is not None


class TestErrors:
    def test_validation_error(self):
        err = ValidationError("bad input", "invalid_field")
        assert isinstance(err, PigeonsError)
        assert err.type == "validation_error"
        assert err.status_code == 400
        assert err.code == "invalid_field"
        assert str(err) == "bad input"

    def test_auth_error(self):
        err = AuthError()
        assert isinstance(err, PigeonsError)
        assert err.status_code == 401
        assert err.code == "unauthorized"

    def test_not_found_error(self):
        err = NotFoundError()
        assert isinstance(err, PigeonsError)
        assert err.status_code == 404

    def test_rate_limit_error(self):
        err = RateLimitError()
        assert isinstance(err, PigeonsError)
        assert err.status_code == 429


class TestEmails:
    def test_send(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails",
            method="POST",
            json={"id": "msg_123", "to": ["a@b.com"], "subject": "Hi", "status": "queued", "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            email = p.emails.send({"to": "a@b.com", "subject": "Hi", "html": "<p>Hello</p>"})
            assert email["id"] == "msg_123"
            assert email["status"] == "queued"

    def test_send_with_idempotency_key(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails",
            method="POST",
            json={"id": "msg_123", "to": ["a@b.com"], "subject": "Hi", "status": "queued", "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            email = p.emails.send({"to": "a@b.com", "subject": "Hi"}, idempotency_key="idem-1")
            assert email["id"] == "msg_123"
            request = httpx_mock.get_request()
            assert request.headers["idempotency-key"] == "idem-1"

    def test_get(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails/msg_123",
            json={"id": "msg_123", "to": ["a@b.com"], "subject": "Hi", "status": "sent", "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            email = p.emails.get("msg_123")
            assert email["id"] == "msg_123"

    def test_list(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails?status=sent&limit=10",
            json={"data": [], "has_more": False, "next_cursor": None},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            result = p.emails.list({"status": "sent", "limit": 10})
            assert result["data"] == []
            assert result["has_more"] is False

    def test_cancel(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails/msg_123/cancel",
            method="POST",
            json={"id": "msg_123", "to": ["a@b.com"], "subject": "Hi", "status": "failed", "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            email = p.emails.cancel("msg_123")
            assert email["status"] == "failed"

    def test_batch(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails/batch",
            method="POST",
            json=[{"id": "msg_1", "to": ["a@b.com"], "subject": "A", "status": "queued", "createdAt": "2024-01-01", "updatedAt": "2024-01-01"}],
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            emails = p.emails.batch([{"to": "a@b.com", "subject": "A"}])
            assert len(emails) == 1


class TestDomains:
    def test_add(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/domains",
            method="POST",
            json={"id": "dom_1", "domain": "example.com", "verificationStatus": "pending", "spfVerified": False, "dmarcVerified": False, "region": "us-east-1", "capabilities": {"sending": True, "receiving": False}, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            domain = p.domains.add({"domain": "example.com"})
            assert domain["id"] == "dom_1"

    def test_verify(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/domains/dom_1/verify",
            json={"id": "dom_1", "domain": "example.com", "verificationStatus": "verified", "spfVerified": True, "dmarcVerified": True, "region": "us-east-1", "capabilities": {"sending": True, "receiving": False}, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            domain = p.domains.verify("dom_1")
            assert domain["verificationStatus"] == "verified"

    def test_stats(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/domains/dom_1/stats",
            json={"domainId": "dom_1", "domain": "example.com", "last24h": {"sent": 10, "delivered": 9, "opened": 3, "bounced": 1, "complained": 0, "failed": 0, "deliveryRate": 0.9, "bounceRate": 0.1, "complaintRate": 0.0, "openRate": 0.3}, "last7d": {"sent": 0, "delivered": 0, "opened": 0, "bounced": 0, "complained": 0, "failed": 0, "deliveryRate": 0, "bounceRate": 0, "complaintRate": 0, "openRate": 0}, "last30d": {"sent": 0, "delivered": 0, "opened": 0, "bounced": 0, "complained": 0, "failed": 0, "deliveryRate": 0, "bounceRate": 0, "complaintRate": 0, "openRate": 0}, "warmup": {"phase": "new", "dailyLimit": 50, "recommendation": "Start slow"}},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            stats = p.domains.stats("dom_1")
            assert stats["warmup"]["phase"] == "new"

    def test_delete(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/domains/dom_1",
            method="DELETE",
            json={"id": "dom_1", "deleted": True},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            result = p.domains.delete("dom_1")
            assert result["deleted"] is True


class TestApiKeys:
    def test_create(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/api-keys",
            method="POST",
            json={"id": "key_1", "name": "test", "prefix": "pgn_abc", "key": "pgn_abc123full", "createdAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            key = p.api_keys.create({"name": "test"})
            assert key["key"] == "pgn_abc123full"

    def test_revoke(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/api-keys/key_1",
            method="DELETE",
            json={"id": "key_1", "deleted": True},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            result = p.api_keys.revoke("key_1")
            assert result["deleted"] is True


class TestContacts:
    def test_create(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/contacts",
            method="POST",
            json={"id": "ctc_1", "email": "a@b.com", "unsubscribed": False, "bounced": False, "complained": False, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            contact = p.contacts.create({"email": "a@b.com"})
            assert contact["email"] == "a@b.com"

    def test_get_by_email(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/contacts/a%40b.com",
            json={"id": "ctc_1", "email": "a@b.com", "unsubscribed": False, "bounced": False, "complained": False, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            contact = p.contacts.get("a@b.com")
            assert contact["id"] == "ctc_1"

    def test_unsubscribe(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/contacts/ctc_1/unsubscribe",
            method="POST",
            json={"id": "ctc_1", "email": "a@b.com", "unsubscribed": True, "bounced": False, "complained": False, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            contact = p.contacts.unsubscribe("ctc_1")
            assert contact["unsubscribed"] is True


class TestTemplates:
    def test_create(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/templates",
            method="POST",
            json={"id": "tpl_1", "slug": "welcome", "name": "Welcome", "subject": "Hi", "body": "<p>Hi</p>", "version": 1, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            tpl = p.templates.create({"slug": "welcome", "name": "Welcome", "subject": "Hi", "body": "<p>Hi</p>"})
            assert tpl["slug"] == "welcome"

    def test_preview(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/templates/welcome/preview",
            method="POST",
            json={"subject": "Hi John", "html": "<p>Hi John</p>", "text": "Hi John"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            preview = p.templates.preview("welcome", {"name": "John"})
            assert preview["subject"] == "Hi John"


class TestInboxes:
    def test_create(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/inboxes",
            method="POST",
            json={"id": "inb_1", "name": "Support", "emailAddress": "support@example.com", "autoReplyEnabled": False, "status": "active", "catchAll": False, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            inbox = p.inboxes.create({"name": "Support"})
            assert inbox["name"] == "Support"

    def test_pause(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/inboxes/inb_1/pause",
            method="POST",
            json={"id": "inb_1", "name": "Support", "emailAddress": "support@example.com", "autoReplyEnabled": False, "status": "paused", "catchAll": False, "createdAt": "2024-01-01", "updatedAt": "2024-01-01"},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            inbox = p.inboxes.pause("inb_1")
            assert inbox["status"] == "paused"

    def test_messages_list(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/inboxes/inb_1/messages",
            json={"data": [], "has_more": False, "next_cursor": None},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            result = p.inboxes.messages.list("inb_1")
            assert result["data"] == []

    def test_threads_list(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/inboxes/inb_1/threads",
            json={"data": [], "has_more": False, "next_cursor": None},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            result = p.inboxes.threads.list("inb_1")
            assert result["data"] == []


class TestHttpErrors:
    def test_400_raises_validation_error(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails",
            method="POST",
            status_code=400,
            json={"error": {"type": "validation_error", "message": "Missing subject", "code": "missing_field"}},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            with pytest.raises(ValidationError, match="Missing subject") as exc_info:
                p.emails.send({"to": "a@b.com"})
            assert exc_info.value.code == "missing_field"

    def test_401_raises_auth_error(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails",
            status_code=401,
            json={"error": {"type": "authentication_error", "message": "Bad key"}},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_bad") as p:
            with pytest.raises(AuthError):
                p.emails.list()

    def test_404_raises_not_found_error(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails/msg_nope",
            status_code=404,
            json={"error": {"type": "not_found", "message": "Not found"}},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            with pytest.raises(NotFoundError):
                p.emails.get("msg_nope")

    def test_429_raises_rate_limit_error(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails",
            status_code=429,
            json={"error": {"type": "rate_limit_error", "message": "Slow down", "code": "turn_limit"}},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            with pytest.raises(RateLimitError) as caught:
                p.emails.list()
        assert caught.value.code == "turn_limit"

    def test_500_raises_pigeons_error(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails",
            status_code=500,
            json={"error": {"type": "internal_error", "message": "Server error", "code": "internal"}},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            with pytest.raises(PigeonsError) as exc_info:
                p.emails.list()
            assert exc_info.value.status_code == 500


class TestAuthHeader:
    def test_sends_x_api_key_header(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(
            url="http://localhost:3891/v1/emails",
            json={"data": [], "has_more": False, "next_cursor": None},
        )
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_secret") as p:
            p.emails.list()
            request = httpx_mock.get_request()
            assert request.headers["x-api-key"] == "pgn_secret"


class TestInboxFilters:
    PAGE = {"data": [], "has_more": False, "next_cursor": None}

    def test_thread_filter_is_sent_as_thread_id(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(json=self.PAGE)
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            p.inboxes.messages.list("inb_1", {"threadId": "thr_1", "direction": "inbound"})
        query = httpx_mock.get_requests()[0].url.params
        assert query["thread_id"] == "thr_1"
        assert "threadId" not in query
        assert query["direction"] == "inbound"

    def test_one_label_is_sent_as_label(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(json=self.PAGE)
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            p.inboxes.messages.list("inb_1", {"labels": ["billing"]})
        query = httpx_mock.get_requests()[0].url.params
        assert query["label"] == "billing"
        assert "labels" not in query

    def test_several_labels_are_sent_as_labels(self, httpx_mock: HTTPXMock):
        httpx_mock.add_response(json=self.PAGE)
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as p:
            p.inboxes.list({"labels": ["team-a", "priority"]})
        query = httpx_mock.get_requests()[0].url.params
        assert query["labels"] == "team-a,priority"
        assert query["label"] == "team-a"


BASE = "http://localhost:3891"
RULE = {"action": "allow", "match": "example.com"}
MAIL = {"to": "user@example.com", "subject": "Hi", "text": "Hello"}

REQUESTS = [
    (lambda p: p.suppressions.list({"reason": "bounce", "limit": 5}), "GET", "/v1/suppressions?limit=5&reason=bounce", None),
    (lambda p: p.suppressions.add({"address": "a@b.example", "note": "Asked"}), "POST", "/v1/suppressions", {"address": "a@b.example", "note": "Asked"}),
    (lambda p: p.suppressions.get("sup_1"), "GET", "/v1/suppressions/sup_1", None),
    (lambda p: p.suppressions.remove("sup_1"), "DELETE", "/v1/suppressions/sup_1", None),
    (lambda p: p.organization.sending(), "GET", "/v1/organization/sending", None),
    (lambda p: p.organization.pause_sending(), "POST", "/v1/organization/sending/pause", {}),
    (lambda p: p.organization.resume_sending(), "POST", "/v1/organization/sending/resume", {}),
    (lambda p: p.organizations.sending("org_1"), "GET", "/v1/organizations/org_1/sending", None),
    (lambda p: p.organizations.pause_sending("org_1"), "POST", "/v1/organizations/org_1/sending/pause", {}),
    (lambda p: p.organizations.resume_sending("org_1"), "POST", "/v1/organizations/org_1/sending/resume", {}),
    (lambda p: p.organizations.update("org_1", {"dailyRecipientLimit": None}), "PATCH", "/v1/organizations/org_1", {"dailyRecipientLimit": None}),
    (lambda p: p.webhooks.rotate_secret("whk_1"), "POST", "/v1/webhooks/whk_1/rotate-secret", {}),
    (lambda p: p.agents.messages.list("atlas", {"held": True}), "GET", "/v1/agents/atlas/messages?held=true", None),
    (lambda p: p.agents.messages.release("atlas", "imsg_1"), "POST", "/v1/agents/atlas/messages/imsg_1/release", {}),
    (lambda p: p.inboxes.messages.drop("inb_1", "imsg_1"), "POST", "/v1/inboxes/inb_1/messages/imsg_1/drop", {}),
    (lambda p: p.api_keys.create({"name": "watch", "agent": "atlas", "readOnly": True}), "POST", "/v1/api-keys", {"name": "watch", "agent": "atlas", "readOnly": True}),
    (lambda p: p.agents.messages.delete("atlas", "imsg_1"), "DELETE", "/v1/agents/atlas/messages/imsg_1", None),
    (lambda p: p.agents.messages.list("me", {"new": True, "trust": ["allowed", "known"], "automatic": False, "wait": 60}), "GET", "/v1/agents/me/messages?new=true&trust=allowed%2Cknown&automatic=false&wait=25", None),
    (lambda p: p.agents.messages.take("me", "imsg_1"), "POST", "/v1/agents/me/messages/imsg_1/take", {}),
    (lambda p: p.agents.messages.list("me", {"q": '"net 30" invoic*', "from": "partner.example", "after": "2027-01-01", "before": "2027-02-01T00:00:00Z"}), "GET", "/v1/agents/me/messages?q=%22net+30%22+invoic%2A&from=partner.example&after=2027-01-01&before=2027-02-01T00%3A00%3A00Z", None),
    (lambda p: p.agents.messages.forward("me", "imsg_1", {"to": "boss@b.example", "text": "See below", "includeAttachments": False}), "POST", "/v1/agents/me/messages/imsg_1/forward", {"to": "boss@b.example", "text": "See below", "includeAttachments": False}),
    (lambda p: p.agents.messages.send("me", {"to": "a@b.example", "text": "T", "scheduledAt": "2027-01-05T09:30:00Z"}), "POST", "/v1/agents/me/messages", {"to": "a@b.example", "text": "T", "scheduledAt": "2027-01-05T09:30:00Z"}),
    (lambda p: p.agents.scheduled.list("me", {"status": "scheduled", "limit": 5}), "GET", "/v1/agents/me/scheduled?limit=5&status=scheduled", None),
    (lambda p: p.inboxes.scheduled.get("inb_1", "sch_1"), "GET", "/v1/inboxes/inb_1/scheduled/sch_1", None),
    (lambda p: p.agents.scheduled.cancel("me", "sch_1"), "DELETE", "/v1/agents/me/scheduled/sch_1", None),
    (lambda p: p.inboxes.threads.delete("inb_1", "thr_1"), "DELETE", "/v1/inboxes/inb_1/threads/thr_1", None),
    (lambda p: p.organization.export(), "GET", "/v1/organization/export", None),
    (lambda p: p.organization.erase("a@b.example"), "POST", "/v1/organization/erase", {"address": "a@b.example", "keepContactable": False}),
    (lambda p: p.organization.erase("a@b.example", keep_contactable=True), "POST", "/v1/organization/erase", {"address": "a@b.example", "keepContactable": True}),
    (lambda p: p.organization.update({"messageRetentionDays": 90}), "PATCH", "/v1/organization", {"messageRetentionDays": 90}),
    (lambda p: p.agents.messages.send("atlas", {"to": "a@b.example", "text": "T", "attachments": [{"filename": "a.pdf", "content": b"%PDF\x00\xff"}]}), "POST", "/v1/agents/atlas/messages", {"to": "a@b.example", "text": "T", "attachments": [{"filename": "a.pdf", "content": "JVBERgD/"}]}),
    (lambda p: p.emails.send({"to": "a@b.example", "subject": "S", "text": "T", "attachments": [{"filename": "a.txt", "contentType": "text/plain", "content": "SGk="}]}), "POST", "/v1/emails", {"to": "a@b.example", "subject": "S", "text": "T", "attachments": [{"filename": "a.txt", "contentType": "text/plain", "content": "SGk="}]}),
    (lambda p: p.emails.send(dict(from_="sales@b.example", to="a@b.example", subject="S", text="T")), "POST", "/v1/emails", {"from": "sales@b.example", "to": "a@b.example", "subject": "S", "text": "T"}),
    (lambda p: p.emails.batch([{"from_": "x@b.example", "from": "sales@b.example", "to": "a@b.example", "subject": "S", "text": "T"}]), "POST", "/v1/emails/batch", [{"from": "sales@b.example", "to": "a@b.example", "subject": "S", "text": "T"}]),
    (lambda p: p.emails.batch([{"to": "a@b.example", "subject": "S", "text": "T", "attachments": [{"filename": "a.bin", "content": bytearray(b"\x01\x02\x03")}]}]), "POST", "/v1/emails/batch", [{"to": "a@b.example", "subject": "S", "text": "T", "attachments": [{"filename": "a.bin", "content": "AQID"}]}]),
    (lambda p: p.inboxes.messages.create("inb_1", {"to": "a@b.example", "text": "T", "attachments": [{"filename": "a.txt", "content": b"Hi"}]}), "POST", "/v1/inboxes/inb_1/messages", {"to": "a@b.example", "text": "T", "attachments": [{"filename": "a.txt", "content": "SGk="}]}),
    (lambda p: p.agents.create({"handle": "atlas", "email": None}), "POST", "/v1/agents", {"handle": "atlas", "email": None}),
    (lambda p: p.agents.list({"label": "support", "limit": 5}), "GET", "/v1/agents?limit=5&label=support", None),
    (lambda p: p.agents.get("atlas"), "GET", "/v1/agents/atlas", None),
    (lambda p: p.agents.me(), "GET", "/v1/agents/me", None),
    (lambda p: p.agents.update("atlas", {"status": "paused"}), "PATCH", "/v1/agents/atlas", {"status": "paused"}),
    (lambda p: p.agents.delete("atlas"), "DELETE", "/v1/agents/atlas", None),
    (lambda p: p.agents.messages.send("atlas", MAIL), "POST", "/v1/agents/atlas/messages", MAIL),
    (lambda p: p.agents.messages.list("me"), "GET", "/v1/agents/me/messages", None),
    (lambda p: p.agents.threads.list("atlas", {"status": "open"}), "GET", "/v1/agents/atlas/threads?status=open", None),
    (lambda p: p.inboxes.messages.get("inb_1", "imsg_1"), "GET", "/v1/inboxes/inb_1/messages/imsg_1", None),
    (lambda p: p.api_keys.create({"name": "k", "agent": "atlas"}), "POST", "/v1/api-keys", {"name": "k", "agent": "atlas"}),
    (lambda p: p.api_keys.self(), "GET", "/v1/api-keys/self", None),
    (lambda p: p.organization.get(), "GET", "/v1/organization", None),
    (lambda p: p.organization.update({"fromEmail": "a@example.com"}), "PATCH", "/v1/organization", {"fromEmail": "a@example.com"}),
    (lambda p: p.organizations.create({"name": "Acme"}), "POST", "/v1/organizations", {"name": "Acme"}),
    (lambda p: p.organizations.list({"externalId": "acme-1"}), "GET", "/v1/organizations?external_id=acme-1", None),
    (lambda p: p.organizations.delete("org_1"), "DELETE", "/v1/organizations/org_1?confirm=org_1", None),
    (lambda p: p.organizations.create_api_key("org_1", "k"), "POST", "/v1/organizations/org_1/api-keys", {"name": "k"}),
    (lambda p: p.organizations.remove_domain("org_1", "example.com"), "DELETE", "/v1/organizations/org_1/domains/example.com", None),
    (lambda p: p.approvals.list({"status": "pending"}), "GET", "/v1/approvals?status=pending", None),
    (lambda p: p.approvals.approve("apr_1", {"allow": "domain"}), "POST", "/v1/approvals/apr_1/approve", {"allow": "domain"}),
    (lambda p: p.approvals.reject("apr_1", {"reason": "No"}), "POST", "/v1/approvals/apr_1/reject", {"reason": "No"}),
    (lambda p: p.approvals.cancel("apr_1"), "POST", "/v1/approvals/apr_1/cancel", None),
    (lambda p: p.agents.rules.list("me"), "GET", "/v1/agents/me/rules", None),
    (lambda p: p.agents.rules.create("atlas", RULE), "POST", "/v1/agents/atlas/rules", RULE),
    (lambda p: p.agents.rules.delete("atlas", "rul_1"), "DELETE", "/v1/agents/atlas/rules/rul_1", None),
    (lambda p: p.agents.a2a.get("atlas"), "GET", "/v1/agents/atlas/a2a", None),
    (lambda p: p.agents.a2a.enable("atlas"), "PATCH", "/v1/agents/atlas/a2a", {"enabled": True}),
    (lambda p: p.agents.a2a.disable("atlas"), "PATCH", "/v1/agents/atlas/a2a", {"enabled": False}),
    (lambda p: p.agents.a2a.invite("atlas", "acme"), "POST", "/v1/agents/atlas/a2a/contacts", {"name": "acme", "invite": True}),
    (lambda p: p.agents.a2a.add("atlas", {"name": "acme", "cardUrl": "https://x.example/card"}), "POST", "/v1/agents/atlas/a2a/contacts", {"name": "acme", "cardUrl": "https://x.example/card"}),
    (lambda p: p.agents.a2a.renew_key("atlas", "acme"), "POST", "/v1/agents/atlas/a2a/contacts/acme/key", None),
    (lambda p: p.agents.a2a.remove("atlas", "acme"), "DELETE", "/v1/agents/atlas/a2a/contacts/acme", None),
    (lambda p: p.agents.slack.connect("atlas", {"configToken": "x"}), "POST", "/v1/agents/atlas/slack", {"configToken": "x"}),
    (lambda p: p.agents.slack.get("me"), "GET", "/v1/agents/me/slack", None),
    (lambda p: p.agents.slack.install_link("atlas"), "POST", "/v1/agents/atlas/slack/install-link", None),
    (lambda p: p.agents.slack.set_tokens("atlas", {"botToken": "xoxb-1"}), "POST", "/v1/agents/atlas/slack/tokens", {"botToken": "xoxb-1"}),
    (lambda p: p.agents.slack.update("atlas", {"channel": "#team"}), "PATCH", "/v1/agents/atlas/slack", {"channel": "#team"}),
    (lambda p: p.agents.slack.disconnect("atlas"), "DELETE", "/v1/agents/atlas/slack", None),
    (lambda p: p.agents.slack.messages.send("me", {"to": "#team", "text": "Hi"}), "POST", "/v1/agents/me/slack/messages", {"to": "#team", "text": "Hi"}),
    (lambda p: p.agents.slack.messages.list("me", {"blocked": True, "wait": 20}), "GET", "/v1/agents/me/slack/messages?blocked=true&wait=20", None),
    (lambda p: p.agents.slack.messages.get("me", "smg_1"), "GET", "/v1/agents/me/slack/messages/smg_1", None),
    (lambda p: p.agents.slack.messages.take("me", "smg_1"), "POST", "/v1/agents/me/slack/messages/smg_1/take", None),
    (lambda p: p.agents.slack.messages.working("me", "smg_1"), "POST", "/v1/agents/me/slack/messages/smg_1/working", {"working": True}),
    (lambda p: p.agents.directory("me"), "GET", "/v1/agents/me/directory", None),
    (lambda p: p.agents.tasks.create("me", {"to": "billing", "text": "T"}), "POST", "/v1/agents/me/tasks", {"to": "billing", "text": "T"}),
    (lambda p: p.agents.tasks.list("me", {"role": "received", "contextId": "ctx_1", "wait": 20}), "GET", "/v1/agents/me/tasks?role=received&context_id=ctx_1&wait=20", None),
    (lambda p: p.agents.tasks.get("me", "tsk_1"), "GET", "/v1/agents/me/tasks/tsk_1", None),
    (lambda p: p.agents.tasks.wait("me", "tsk_1"), "GET", "/v1/agents/me/tasks/tsk_1?wait=25", None),
    (lambda p: p.agents.tasks.reply("me", "tsk_1", {"state": "completed"}), "POST", "/v1/agents/me/tasks/tsk_1/messages", {"state": "completed"}),
    (lambda p: p.agents.tasks.cancel("me", "tsk_1"), "POST", "/v1/agents/me/tasks/tsk_1/cancel", None),
    (lambda p: p.rules.create(RULE), "POST", "/v1/rules", RULE),
    (lambda p: p.audit.list({"agent": "atlas"}), "GET", "/v1/audit?agent=atlas", None),
    (lambda p: p.webhooks.deliveries("whk_1"), "GET", "/v1/webhooks/whk_1/deliveries", None),
    (lambda p: p.webhooks.replay("whk_1", "wdl_1"), "POST", "/v1/webhooks/whk_1/deliveries/wdl_1/replay", None),
]


@pytest.mark.parametrize("call,method,path,body", REQUESTS, ids=[f"{r[1]} {r[2]}" for r in REQUESTS])
def test_agent_and_organization_requests(httpx_mock: HTTPXMock, call, method, path, body):
    expected = {"match_json": body} if body else {}
    httpx_mock.add_response(method=method, url=BASE + path, json={"ok": True}, **expected)
    with Pigeons(base_url=BASE, api_key="pgn_test") as p:
        assert call(p) == {"ok": True}


def test_wait_returns_the_decision(httpx_mock: HTTPXMock):
    for status in ("pending", "approved"):
        httpx_mock.add_response(url=f"{BASE}/v1/approvals/apr_1?wait=25", json={"status": status})
    with Pigeons(base_url=BASE, api_key="pgn_test") as p:
        assert p.approvals.wait("apr_1")["status"] == "approved"


def test_wait_stops_when_the_time_is_up(httpx_mock: HTTPXMock):
    httpx_mock.add_response(url=f"{BASE}/v1/approvals/apr_1?wait=0", json={"status": "pending"})
    with Pigeons(base_url=BASE, api_key="pgn_test") as p:
        assert p.approvals.wait("apr_1", timeout=0)["status"] == "pending"


class TestIdsThatAreNotIds:
    """An id is often something a user of the product sent, such as the id in the address of a page."""

    @pytest.mark.parametrize(
        ("call", "method", "path"),
        [
            (lambda p: p.templates.delete("../api-keys/key_1"), "DELETE", "/v1/templates/..%2Fapi-keys%2Fkey_1"),
            (lambda p: p.emails.get("msg_1/cancel"), "GET", "/v1/emails/msg_1%2Fcancel"),
            (lambda p: p.inboxes.messages.get("inb_1", "imsg_1?blocked=true"), "GET", "/v1/inboxes/inb_1/messages/imsg_1%3Fblocked%3Dtrue"),
            (lambda p: p.webhooks.delete("whk_1#x"), "DELETE", "/v1/webhooks/whk_1%23x"),
            (lambda p: p.agents.tasks.get("atlas/../../rules", "tsk_1"), "GET", "/v1/agents/atlas%2F..%2F..%2Frules/tasks/tsk_1"),
            (lambda p: p.contacts.get("a+b@example.com"), "GET", "/v1/contacts/a%2Bb%40example.com"),
        ],
    )
    def test_stays_one_part_of_the_address(self, httpx_mock: HTTPXMock, call, method, path):
        httpx_mock.add_response(json={})
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as pigeons:
            call(pigeons)
        request = httpx_mock.get_request()
        assert (request.method, request.url.raw_path.decode()) == (method, path)

    @pytest.mark.parametrize("value", ["..", ".", ""])
    def test_is_refused_before_anything_is_sent(self, httpx_mock: HTTPXMock, value):
        with Pigeons(base_url="http://localhost:3891", api_key="pgn_test") as pigeons:
            for call in (lambda: pigeons.templates.delete(value), lambda: pigeons.agents.messages.list(value)):
                with pytest.raises(ValidationError) as refused:
                    call()
                assert refused.value.code == "invalid_id"
        assert httpx_mock.get_requests() == []


FILE = b"%PDF\x00\xff\xfe"
FILE_HEADERS = {
    "content-type": "application/octet-stream",
    "content-disposition": "attachment; filename=\"_bersicht.pdf\"; filename*=UTF-8''%C3%9Cbersicht.pdf",
    "x-attachment-content-type": "application/pdf",
}


@pytest.mark.parametrize(
    ("call", "path"),
    [
        (lambda p: p.agents.messages.attachment("atlas", "imsg_1", "0"), "/v1/agents/atlas/messages/imsg_1/attachments/0"),
        (lambda p: p.inboxes.messages.attachment("inb_1", "imsg_1", "att_1"), "/v1/inboxes/inb_1/messages/imsg_1/attachments/att_1"),
        (lambda p: p.emails.attachment("msg_1", "att_1"), "/v1/emails/msg_1/attachments/att_1"),
        (lambda p: p.approvals.attachment("apr_1", "att_1"), "/v1/approvals/apr_1/attachments/att_1"),
        (lambda p: p.emails.attachment("msg_1", "../../api-keys"), "/v1/emails/msg_1/attachments/..%2F..%2Fapi-keys"),
    ],
)
def test_a_file_comes_with_its_bytes_its_name_and_what_it_said_it_was(httpx_mock: HTTPXMock, call, path):
    httpx_mock.add_response(method="GET", url=BASE + path, content=FILE, headers=FILE_HEADERS)
    with Pigeons(base_url=BASE, api_key="pgn_test") as p:
        assert call(p) == {"filename": "\u00dcbersicht.pdf", "contentType": "application/pdf", "size": 7, "content": FILE}


def test_a_file_that_is_not_there_fails_like_any_other_call(httpx_mock: HTTPXMock):
    httpx_mock.add_response(url=f"{BASE}/v1/agents/atlas/messages/imsg_1/attachments/9", status_code=404, json={"error": {"type": "not_found", "code": "not_found", "message": "Attachment '9' not found"}})
    with Pigeons(base_url=BASE, api_key="pgn_test") as p, pytest.raises(NotFoundError, match="Attachment '9' not found"):
        p.agents.messages.attachment("atlas", "imsg_1", "9")


@pytest.mark.parametrize(
    ("take", "path"),
    [
        (lambda p: p.agents.messages.take("me", "imsg_1"), "/v1/agents/me/messages/imsg_1/take"),
        (lambda p: p.agents.slack.messages.take("me", "smg_1"), "/v1/agents/me/slack/messages/smg_1/take"),
        (lambda p: p.agents.tasks.reply("me", "tsk_1", {"state": "working"}), "/v1/agents/me/tasks/tsk_1/messages"),
    ],
)
def test_a_take_whose_answer_was_lost_is_asked_again_with_the_same_key(httpx_mock: HTTPXMock, monkeypatch, take, path):
    monkeypatch.setattr("time.sleep", lambda _: None)
    httpx_mock.add_exception(httpx.ReadError("gone"), url=BASE + path)
    httpx_mock.add_response(url=BASE + path, status_code=409, json={"error": {"type": "idempotency_error", "code": "request_in_progress", "message": "Wait"}})
    httpx_mock.add_response(url=BASE + path, json={"id": "x"})
    with Pigeons(base_url=BASE, api_key="pgn_test") as p:
        assert take(p) == {"id": "x"}
    keys = [request.headers["Idempotency-Key"] for request in httpx_mock.get_requests()]
    assert len(keys) == 3 and len(set(keys)) == 1 and keys[0].startswith("sdk-")


def test_a_take_is_not_asked_again_when_another_copy_has_the_message(httpx_mock: HTTPXMock):
    httpx_mock.add_response(status_code=409, json={"error": {"type": "conflict", "code": "message_taken", "message": "Taken"}})
    with Pigeons(base_url=BASE, api_key="pgn_test") as p, pytest.raises(PigeonsError, match="Taken"):
        p.agents.messages.take("me", "imsg_1")
    assert len(httpx_mock.get_requests()) == 1


def test_a_take_gives_up_when_the_server_stays_away(httpx_mock: HTTPXMock, monkeypatch):
    monkeypatch.setattr("time.sleep", lambda _: None)
    for _ in range(4):
        httpx_mock.add_exception(httpx.ConnectError("refused"))
    with Pigeons(base_url=BASE, api_key="pgn_test") as p, pytest.raises(httpx.ConnectError):
        p.agents.messages.take("me", "imsg_1")
