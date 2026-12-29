"""The other tests check what this SDK sends. These check that the server has such a route at all.

The list in contract/api-routes.json is written by the server's own tests from the routes it really has.
"""

import inspect
import json
import re
from pathlib import Path

import httpx
import pytest
from pytest_httpx import HTTPXMock

from pigeons import Pigeons

BASE = "http://localhost:3891"
CONTRACT = Path(__file__).resolve().parents[3] / "contract"
ROUTES: list[str] = json.loads((CONTRACT / "api-routes.json").read_text())["routes"]
# Routes that neither SDK has a method for, each with the reason
NOT_IN_THE_SDKS: dict[str, str] = json.loads((CONTRACT / "not-in-the-sdks.json").read_text())

FILE = {"filename": "a.txt", "content": "SGk="}
MAIL = {"to": "a@b.example", "subject": "S", "text": "T"}

# One call of every method there is, by its name
CALLS = {
    "agents.directory": lambda p: p.agents.directory("atlas"),
    "agents.create": lambda p: p.agents.create({"handle": "atlas", "email": "atlas@example.com"}),
    "agents.list": lambda p: p.agents.list({"label": "support", "limit": 5, "cursor": "c"}),
    "agents.get": lambda p: p.agents.get("atlas"),
    "agents.me": lambda p: p.agents.me(),
    "agents.update": lambda p: p.agents.update("atlas", {"name": "Atlas"}),
    "agents.delete": lambda p: p.agents.delete("atlas"),
    "agents.messages.send": lambda p: p.agents.messages.send("atlas", MAIL),
    "agents.messages.list": lambda p: p.agents.messages.list("atlas", {"limit": 5}),
    "agents.messages.get": lambda p: p.agents.messages.get("atlas", "imsg_1"),
    "agents.messages.create": lambda p: p.agents.messages.create("atlas", MAIL),
    "agents.messages.forward": lambda p: p.agents.messages.forward("atlas", "imsg_1", {"to": "a@b.example"}),
    "agents.messages.take": lambda p: p.agents.messages.take("atlas", "imsg_1"),
    "agents.messages.attachment": lambda p: p.agents.messages.attachment("atlas", "imsg_1", "att_1"),
    "agents.messages.release": lambda p: p.agents.messages.release("atlas", "imsg_1"),
    "agents.messages.drop": lambda p: p.agents.messages.drop("atlas", "imsg_1"),
    "agents.messages.delete": lambda p: p.agents.messages.delete("atlas", "imsg_1"),
    "agents.threads.list": lambda p: p.agents.threads.list("atlas", {"limit": 5}),
    "agents.threads.get": lambda p: p.agents.threads.get("atlas", "thr_1"),
    "agents.threads.update": lambda p: p.agents.threads.update("atlas", "thr_1", {"status": "closed"}),
    "agents.threads.delete": lambda p: p.agents.threads.delete("atlas", "thr_1"),
    "agents.scheduled.list": lambda p: p.agents.scheduled.list("atlas", {"limit": 5}),
    "agents.scheduled.get": lambda p: p.agents.scheduled.get("atlas", "sch_1"),
    "agents.scheduled.cancel": lambda p: p.agents.scheduled.cancel("atlas", "sch_1"),
    "agents.rules.list": lambda p: p.agents.rules.list("atlas"),
    "agents.rules.create": lambda p: p.agents.rules.create("atlas", {"action": "allow", "match": "b.example"}),
    "agents.rules.delete": lambda p: p.agents.rules.delete("atlas", "rul_1"),
    "agents.tasks.create": lambda p: p.agents.tasks.create("atlas", {"to": "billing", "text": "T"}),
    "agents.tasks.list": lambda p: p.agents.tasks.list("atlas", {"role": "received"}),
    "agents.tasks.get": lambda p: p.agents.tasks.get("atlas", "tsk_1"),
    "agents.tasks.wait": lambda p: p.agents.tasks.wait("atlas", "tsk_1", timeout=0),
    "agents.tasks.reply": lambda p: p.agents.tasks.reply("atlas", "tsk_1", {"text": "Done"}),
    "agents.tasks.cancel": lambda p: p.agents.tasks.cancel("atlas", "tsk_1"),
    "agents.slack.connect": lambda p: p.agents.slack.connect("atlas", {"configToken": "x"}),
    "agents.slack.get": lambda p: p.agents.slack.get("atlas"),
    "agents.slack.install_link": lambda p: p.agents.slack.install_link("atlas"),
    "agents.slack.set_tokens": lambda p: p.agents.slack.set_tokens("atlas", {"botToken": "b"}),
    "agents.slack.update": lambda p: p.agents.slack.update("atlas", {"channel": "#team"}),
    "agents.slack.disconnect": lambda p: p.agents.slack.disconnect("atlas"),
    "agents.slack.messages.send": lambda p: p.agents.slack.messages.send("atlas", {"to": "#team", "text": "Hi"}),
    "agents.slack.messages.list": lambda p: p.agents.slack.messages.list("atlas", {"status": "new"}),
    "agents.slack.messages.get": lambda p: p.agents.slack.messages.get("atlas", "smg_1"),
    "agents.slack.messages.take": lambda p: p.agents.slack.messages.take("atlas", "smg_1"),
    "agents.slack.messages.working": lambda p: p.agents.slack.messages.working("atlas", "smg_1"),
    "agents.a2a.get": lambda p: p.agents.a2a.get("atlas"),
    "agents.a2a.enable": lambda p: p.agents.a2a.enable("atlas"),
    "agents.a2a.disable": lambda p: p.agents.a2a.disable("atlas"),
    "agents.a2a.invite": lambda p: p.agents.a2a.invite("atlas", "acme"),
    "agents.a2a.add": lambda p: p.agents.a2a.add("atlas", {"name": "acme", "cardUrl": "https://x.example/card"}),
    "agents.a2a.renew_key": lambda p: p.agents.a2a.renew_key("atlas", "acme"),
    "agents.a2a.remove": lambda p: p.agents.a2a.remove("atlas", "acme"),
    "approvals.list": lambda p: p.approvals.list({"status": "pending", "limit": 5}),
    "approvals.get": lambda p: p.approvals.get("apr_1"),
    "approvals.attachment": lambda p: p.approvals.attachment("apr_1", "att_1"),
    "approvals.wait": lambda p: p.approvals.wait("apr_1", timeout=0),
    "approvals.approve": lambda p: p.approvals.approve("apr_1"),
    "approvals.reject": lambda p: p.approvals.reject("apr_1", {"reason": "No"}),
    "approvals.cancel": lambda p: p.approvals.cancel("apr_1"),
    "rules.list": lambda p: p.rules.list(),
    "rules.create": lambda p: p.rules.create({"action": "block", "match": "b.example"}),
    "rules.delete": lambda p: p.rules.delete("rul_1"),
    "audit.list": lambda p: p.audit.list({"limit": 5}),
    "emails.send": lambda p: p.emails.send({**MAIL, "attachments": [FILE]}, idempotency_key="k1"),
    "emails.attachment": lambda p: p.emails.attachment("msg_1", "att_1"),
    "emails.get": lambda p: p.emails.get("msg_1"),
    "emails.list": lambda p: p.emails.list({"limit": 5, "cursor": "c", "status": "sent"}),
    "emails.cancel": lambda p: p.emails.cancel("msg_1"),
    "emails.batch": lambda p: p.emails.batch([MAIL]),
    "domains.add": lambda p: p.domains.add({"domain": "b.example"}),
    "domains.list": lambda p: p.domains.list(),
    "domains.verify": lambda p: p.domains.verify("dom_1"),
    "domains.stats": lambda p: p.domains.stats("dom_1"),
    "domains.delete": lambda p: p.domains.delete("dom_1"),
    "api_keys.create": lambda p: p.api_keys.create({"name": "one"}),
    "api_keys.self": lambda p: p.api_keys.self(),
    "api_keys.list": lambda p: p.api_keys.list(),
    "api_keys.revoke": lambda p: p.api_keys.revoke("key_1"),
    "templates.create": lambda p: p.templates.create({"slug": "welcome", "name": "Welcome", "subject": "Hi", "body": "<p>Hi</p>"}),
    "templates.get": lambda p: p.templates.get("welcome"),
    "templates.list": lambda p: p.templates.list(limit=5, cursor="c"),
    "templates.update": lambda p: p.templates.update("welcome", {"name": "Hello"}),
    "templates.delete": lambda p: p.templates.delete("welcome"),
    "templates.preview": lambda p: p.templates.preview("welcome", {"name": "Ana"}),
    "contacts.create": lambda p: p.contacts.create({"email": "a@b.example"}),
    "contacts.get": lambda p: p.contacts.get("ctc_1"),
    "contacts.list": lambda p: p.contacts.list({"limit": 5, "cursor": "c"}),
    "contacts.update": lambda p: p.contacts.update("ctc_1", {"firstName": "Ana"}),
    "contacts.delete": lambda p: p.contacts.delete("ctc_1"),
    "contacts.batch": lambda p: p.contacts.batch([{"email": "a@b.example"}]),
    "contacts.unsubscribe": lambda p: p.contacts.unsubscribe("ctc_1"),
    "contacts.resubscribe": lambda p: p.contacts.resubscribe("ctc_1"),
    "suppressions.list": lambda p: p.suppressions.list({"limit": 5}),
    "suppressions.add": lambda p: p.suppressions.add({"address": "a@b.example"}),
    "suppressions.get": lambda p: p.suppressions.get("sup_1"),
    "suppressions.remove": lambda p: p.suppressions.remove("sup_1"),
    "inboxes.create": lambda p: p.inboxes.create({"name": "Support", "emailAddress": "s@example.com"}),
    "inboxes.list": lambda p: p.inboxes.list({"limit": 5, "cursor": "c"}),
    "inboxes.get": lambda p: p.inboxes.get("inb_1"),
    "inboxes.update": lambda p: p.inboxes.update("inb_1", {"name": "Help"}),
    "inboxes.delete": lambda p: p.inboxes.delete("inb_1"),
    "inboxes.pause": lambda p: p.inboxes.pause("inb_1"),
    "inboxes.resume": lambda p: p.inboxes.resume("inb_1"),
    "inboxes.set_catch_all": lambda p: p.inboxes.set_catch_all("inb_1"),
    "inboxes.messages.list": lambda p: p.inboxes.messages.list("inb_1", {"limit": 5}),
    "inboxes.messages.get": lambda p: p.inboxes.messages.get("inb_1", "imsg_1"),
    "inboxes.messages.create": lambda p: p.inboxes.messages.create("inb_1", MAIL),
    "inboxes.messages.forward": lambda p: p.inboxes.messages.forward("inb_1", "imsg_1", {"to": "a@b.example"}),
    "inboxes.messages.take": lambda p: p.inboxes.messages.take("inb_1", "imsg_1"),
    "inboxes.messages.attachment": lambda p: p.inboxes.messages.attachment("inb_1", "imsg_1", "att_1"),
    "inboxes.messages.release": lambda p: p.inboxes.messages.release("inb_1", "imsg_1"),
    "inboxes.messages.drop": lambda p: p.inboxes.messages.drop("inb_1", "imsg_1"),
    "inboxes.messages.delete": lambda p: p.inboxes.messages.delete("inb_1", "imsg_1"),
    "inboxes.threads.list": lambda p: p.inboxes.threads.list("inb_1", {"limit": 5}),
    "inboxes.threads.get": lambda p: p.inboxes.threads.get("inb_1", "thr_1"),
    "inboxes.threads.update": lambda p: p.inboxes.threads.update("inb_1", "thr_1", {"status": "closed"}),
    "inboxes.threads.delete": lambda p: p.inboxes.threads.delete("inb_1", "thr_1"),
    "inboxes.scheduled.list": lambda p: p.inboxes.scheduled.list("inb_1", {"limit": 5}),
    "inboxes.scheduled.get": lambda p: p.inboxes.scheduled.get("inb_1", "sch_1"),
    "inboxes.scheduled.cancel": lambda p: p.inboxes.scheduled.cancel("inb_1", "sch_1"),
    "webhooks.create": lambda p: p.webhooks.create({"url": "https://x.example/hook", "events": ["email.sent"]}),
    "webhooks.list": lambda p: p.webhooks.list({"limit": 5, "cursor": "c"}),
    "webhooks.get": lambda p: p.webhooks.get("whk_1"),
    "webhooks.update": lambda p: p.webhooks.update("whk_1", {"status": "active"}),
    "webhooks.deliveries": lambda p: p.webhooks.deliveries("whk_1", {"limit": 5, "cursor": "c"}),
    "webhooks.replay": lambda p: p.webhooks.replay("whk_1", "whd_1"),
    "webhooks.rotate_secret": lambda p: p.webhooks.rotate_secret("whk_1"),
    "webhooks.delete": lambda p: p.webhooks.delete("whk_1"),
    "campaigns.create": lambda p: p.campaigns.create({"name": "News"}),
    "campaigns.get": lambda p: p.campaigns.get("cmp_1"),
    "campaigns.list": lambda p: p.campaigns.list({"limit": 5, "cursor": "c", "status": "draft"}),
    "campaigns.update": lambda p: p.campaigns.update("cmp_1", {"name": "More news"}),
    "campaigns.send": lambda p: p.campaigns.send("cmp_1", scheduled_at="2027-01-05T09:30:00Z"),
    "campaigns.cancel": lambda p: p.campaigns.cancel("cmp_1"),
    "campaigns.pause": lambda p: p.campaigns.pause("cmp_1"),
    "campaigns.resume": lambda p: p.campaigns.resume("cmp_1"),
    "sequences.create": lambda p: p.sequences.create({"name": "Welcome"}),
    "sequences.get": lambda p: p.sequences.get("seq_1"),
    "sequences.list": lambda p: p.sequences.list({"limit": 5, "cursor": "c", "status": "active"}),
    "sequences.update": lambda p: p.sequences.update("seq_1", {"name": "Hello"}),
    "sequences.activate": lambda p: p.sequences.activate("seq_1"),
    "sequences.pause": lambda p: p.sequences.pause("seq_1"),
    "sequences.enroll": lambda p: p.sequences.enroll("seq_1", "ctc_1"),
    "sequences.enrollments": lambda p: p.sequences.enrollments("seq_1", limit=5, cursor="c", status="active"),
    "topics.create": lambda p: p.topics.create({"name": "News"}),
    "topics.get": lambda p: p.topics.get("top_1"),
    "topics.list": lambda p: p.topics.list({"limit": 5, "cursor": "c"}),
    "topics.update": lambda p: p.topics.update("top_1", {"name": "More news"}),
    "topics.delete": lambda p: p.topics.delete("top_1"),
    "stats.get": lambda p: p.stats.get(),
    "organization.get": lambda p: p.organization.get(),
    "organization.update": lambda p: p.organization.update({"messageRetentionDays": 90}),
    "organization.sending": lambda p: p.organization.sending(),
    "organization.pause_sending": lambda p: p.organization.pause_sending(),
    "organization.resume_sending": lambda p: p.organization.resume_sending(),
    "organization.export": lambda p: p.organization.export(),
    "organization.erase": lambda p: p.organization.erase("a@b.example"),
    "organizations.create": lambda p: p.organizations.create({"name": "Acme"}),
    "organizations.list": lambda p: p.organizations.list({"limit": 5, "cursor": "c"}),
    "organizations.get": lambda p: p.organizations.get("org_1"),
    "organizations.update": lambda p: p.organizations.update("org_1", {"name": "Acme 2"}),
    "organizations.delete": lambda p: p.organizations.delete("org_1"),
    "organizations.create_api_key": lambda p: p.organizations.create_api_key("org_1", "one"),
    "organizations.sending": lambda p: p.organizations.sending("org_1"),
    "organizations.pause_sending": lambda p: p.organizations.pause_sending("org_1"),
    "organizations.resume_sending": lambda p: p.organizations.resume_sending("org_1"),
    "organizations.remove_domain": lambda p: p.organizations.remove_domain("org_1", "b.example"),
}


def methods_of(thing: object, name: str = "") -> list[str]:
    """Every method of every resource, found by looking at the client and not by a list kept by hand."""
    found = [f"{name}.{method}" for method, _ in inspect.getmembers(type(thing), inspect.isfunction) if name and not method.startswith("_")]
    for key, value in vars(thing).items():
        if not key.startswith("_") and type(value).__module__.startswith("pigeons.resources"):
            found += methods_of(value, f"{name}.{key}" if name else key)
    return found


KNOWN = [(route, route.split(" ")[0], re.compile("^" + re.sub(r":[A-Za-z]+", "[^/]+", route.split(" ")[1]) + "$")) for route in ROUTES]


def reached(httpx_mock: HTTPXMock, call) -> list[tuple[str, str | None]]:
    """Runs a call and returns the routes of the server that its requests reach."""
    # An answer that ends every wait at once
    httpx_mock.add_callback(lambda request: httpx.Response(200, json={"status": "approved", "state": "completed"}), is_reusable=True)
    with Pigeons(base_url=BASE, api_key="pgn_test") as p:
        call(p)
    made = []
    for request in httpx_mock.get_requests():
        route = next((route for route, method, pattern in KNOWN if method == request.method and pattern.match(request.url.path)), None)
        made.append((f"{request.method} {request.url.path}", route))
    httpx_mock.reset()
    return made


def test_there_is_a_call_here_for_every_method():
    with Pigeons(base_url=BASE, api_key="pgn_test") as p:
        methods = sorted(set(methods_of(p)))
    assert len(methods) > 150
    assert sorted(CALLS) == methods


@pytest.mark.parametrize("name", sorted(CALLS))
def test_a_method_asks_for_a_route_the_server_has(httpx_mock: HTTPXMock, name):
    made = reached(httpx_mock, CALLS[name])
    assert made
    for request, route in made:
        assert route is not None, f"{request} is not a route of the server"


def test_every_route_of_the_server_is_reached_but_for_those_left_out_on_purpose(httpx_mock: HTTPXMock):
    used = {route for call in CALLS.values() for _, route in reached(httpx_mock, call)}
    assert sorted(route for route in ROUTES if route not in used) == sorted(NOT_IN_THE_SDKS)


# On a machine that has the server's code beside this repository, as when both are worked on together
BESIDE = Path(__file__).resolve().parents[4] / "pigeons" / "packages" / "core" / "src" / "__tests__" / "api-routes.json"


@pytest.mark.skipif(not BESIDE.exists(), reason="the server's code is not beside this repository")
def test_the_list_of_routes_is_the_one_the_server_has_now():
    assert ROUTES == json.loads(BESIDE.read_text())["routes"]
