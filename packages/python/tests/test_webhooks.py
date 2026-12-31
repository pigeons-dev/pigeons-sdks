import base64
import hashlib
import hmac

import pytest

from pigeons import WebhookVerificationError, verify_webhook

# Signed by the server's own code, so the two cannot drift apart unnoticed
BODY = '{"event":"email.sent","data":{"email_id":"msg_1"}}'


def secret_of(words):
    """Made here from plain words, so that no line of this file looks like a real secret."""
    return "whsec_" + base64.b64encode(words.encode()).decode()


VECTORS = [
    (secret_of("0123456789abcdef0123456789abcdef"), "v1,E6wcHGUSszqsKV6KI7VKr7fUMxdLF1Mi1waUTnqjOoQ="),
    ("a-plain-secret-of-16+", "v1,7+8bU7+E5qMXG82kGyiMBUkP8ohLMA1FNGR9kt2qR5g="),
]
SECRET, SIGNATURE = VECTORS[0]


def headers(signature, **more):
    return {"webhook-id": "wdl_1", "webhook-timestamp": "1800000000", "webhook-signature": signature, **more}


@pytest.fixture
def at(monkeypatch):
    def set_time(seconds):
        monkeypatch.setattr("pigeons._webhooks.time.time", lambda: seconds)

    set_time(1800000000)
    return set_time


@pytest.mark.parametrize(("secret", "signature"), VECTORS)
def test_accepts_what_the_server_signed(at, secret, signature):
    assert verify_webhook(BODY, headers(signature), secret) == {"event": "email.sent", "data": {"email_id": "msg_1"}}
    assert verify_webhook(BODY.encode(), headers(signature), secret)["event"] == "email.sent"
    mixed = {"Webhook-Id": "wdl_1", "Webhook-Timestamp": "1800000000", "Webhook-Signature": [signature]}
    assert verify_webhook(BODY, mixed, secret)


def test_accepts_either_secret_while_one_is_replaced(at):
    assert verify_webhook(BODY, headers(f"{VECTORS[1][1]} {SIGNATURE}"), SECRET)
    assert verify_webhook(BODY, headers(SIGNATURE), [secret_of("new-secret-new-secret-new-secret"), SECRET])


@pytest.mark.parametrize(
    ("body", "given", "secret", "code"),
    [
        (BODY.replace("msg_1", "msg_2"), headers(SIGNATURE), SECRET, "invalid_signature"),
        (BODY, headers(SIGNATURE, **{"webhook-id": "wdl_2"}), SECRET, "invalid_signature"),
        (BODY, headers(SIGNATURE), secret_of("wrong-wrong-wrong-wrong-wrong"), "invalid_signature"),
        (BODY, headers("v1,!!! v2,abc nonsense"), SECRET, "invalid_signature"),
        # the old signature of the body alone
        (BODY, headers(hmac.new(SECRET.encode(), BODY.encode(), hashlib.sha256).hexdigest()), SECRET, "invalid_signature"),
        (BODY, {"webhook-id": "wdl_1", "webhook-timestamp": "1800000000"}, SECRET, "missing_headers"),
        (BODY, headers(SIGNATURE), [], "missing_secret"),
    ],
)
def test_refuses(at, body, given, secret, code):
    with pytest.raises(WebhookVerificationError) as refused:
        verify_webhook(body, given, secret)
    assert refused.value.code == code


def test_refuses_a_delivery_sent_again_later_or_from_the_future(at):
    for now in (1800000000 + 301, 1800000000 - 301):
        at(now)
        with pytest.raises(WebhookVerificationError) as refused:
            verify_webhook(BODY, headers(SIGNATURE), SECRET)
        assert refused.value.code == "timestamp_out_of_range"
    at(1800000000 + 301)
    assert verify_webhook(BODY, headers(SIGNATURE), SECRET, tolerance_seconds=600)
    with pytest.raises(WebhookVerificationError):
        verify_webhook(BODY, headers(SIGNATURE, **{"webhook-timestamp": "1e9"}), SECRET)


@pytest.mark.parametrize(
    ("body", "given"),
    [
        (b"\xff\xfe not text \x80", headers(SIGNATURE)),
        (BODY, {**headers(SIGNATURE), "webhook-timestamp": "9" * 5000}),
        (BODY, {**headers(SIGNATURE), "webhook-timestamp": "\u0661\u0668\u0660\u0660\u0660\u0660\u0660\u0660\u0660\u0660"}),
        (BODY, {**headers(SIGNATURE), "webhook-signature": 12345}),
        (BODY, {**headers(SIGNATURE), "webhook-id": ["wdl_1", "wdl_2"], "webhook-timestamp": None}),
    ],
)
def test_whatever_a_stranger_sends_is_refused_as_a_bad_delivery_and_never_another_error(at, body, given):
    with pytest.raises(WebhookVerificationError):
        verify_webhook(body, given, SECRET)


def test_checks_the_bytes_that_arrived(at):
    assert verify_webhook(BODY.encode(), headers(SIGNATURE), SECRET)["event"] == "email.sent"
