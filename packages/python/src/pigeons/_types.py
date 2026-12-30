from __future__ import annotations

from typing import Any, Generic, Literal, TypeVar
from typing_extensions import NotRequired, TypedDict

T = TypeVar("T")


# --- Pagination ---


class PaginatedResponse(TypedDict, Generic[T]):
    data: list[T]
    has_more: bool
    next_cursor: str | None


# --- Emails ---


# "from" is a word of Python and cannot be the name of a field in a class, so it comes from here
_From = TypedDict("_From", {"from": NotRequired[str]})


class Email(_From):
    id: str
    to: list[str]
    cc: NotRequired[list[str]]
    bcc: NotRequired[list[str]]
    subject: str
    html: NotRequired[str]
    text: NotRequired[str]
    status: Literal["queued", "sending", "sent", "delivered", "bounced", "complained", "failed"]
    sesMessageId: NotRequired[str]
    tags: NotRequired[list[str]]
    headers: NotRequired[dict[str, str]]
    trackOpens: NotRequired[bool]
    openCount: NotRequired[int]
    firstOpenedAt: NotRequired[str]
    lastOpenedAt: NotRequired[str]
    scheduledAt: NotRequired[str]
    createdAt: str
    updatedAt: str


class SendEmailParams(_From):
    to: str | list[str]
    # The same as "from", for dict(from_=...). "from" is what counts when both are given
    from_: NotRequired[str]
    cc: NotRequired[list[str]]
    bcc: NotRequired[list[str]]
    subject: NotRequired[str]
    html: NotRequired[str]
    text: NotRequired[str]
    templateId: NotRequired[str]
    data: NotRequired[dict[str, Any]]
    tags: NotRequired[list[str]]
    headers: NotRequired[dict[str, str]]
    scheduledAt: NotRequired[str]
    trackOpens: NotRequired[bool]
    attachments: NotRequired[list[AttachmentInput]]


class ListEmailsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[str]


# --- Domains ---


class DomainRecord(TypedDict):
    type: str
    name: str
    value: str
    ttl: int
    status: str
    purpose: str


class DomainCapabilities(TypedDict):
    sending: bool
    receiving: bool


class Domain(TypedDict):
    id: str
    domain: str
    verificationStatus: Literal["pending", "verified", "failed"]
    dkimTokens: NotRequired[list[str]]
    spfVerified: bool
    dmarcVerified: bool
    region: str
    capabilities: DomainCapabilities
    records: NotRequired[list[DomainRecord]]
    createdAt: str
    updatedAt: str


class AddDomainParams(TypedDict):
    domain: str
    capabilities: NotRequired[dict[str, bool]]


# --- API Keys ---


class ApiKey(TypedDict):
    id: str
    name: str
    prefix: str
    key: NotRequired[str]
    kind: NotRequired[Literal["admin", "agent"]]
    agentId: NotRequired[str | None]
    scopes: NotRequired[list[str]]
    # The key reads, and changes nothing
    readOnly: NotRequired[bool]
    expiresAt: NotRequired[str]
    lastUsedAt: NotRequired[str]
    createdAt: str


class CreateApiKeyParams(TypedDict):
    name: str
    scopes: NotRequired[list[str]]
    expiresAt: NotRequired[str]
    agent: NotRequired[str]
    # Makes a key that reads and changes nothing: every request other than GET answers 403 with read_only_key
    readOnly: NotRequired[bool]


class ApiKeySelf(TypedDict):
    kind: Literal["platform", "admin", "agent"]
    id: NotRequired[str]
    name: NotRequired[str]
    prefix: NotRequired[str]
    organizationId: NotRequired[str]
    agentId: NotRequired[str | None]
    scopes: NotRequired[list[str] | None]
    expiresAt: NotRequired[str | None]


# --- Organizations ---


class Organization(TypedDict):
    id: str
    name: str
    externalId: str | None
    status: Literal["active", "suspended"]
    defaultDomain: str | None
    fromEmail: str | None
    approverEmail: str | None
    aiNotice: str | None
    # Days after which mail, Slack messages and finished tasks are deleted. None keeps them for ever
    messageRetentionDays: int | None
    # "paused" means nothing it sends goes out, see organization.sending()
    sendingStatus: Literal["active", "paused"]
    # Recipients outside its own domains that it may write to in a day. None is no limit. Only the platform key sets it
    dailyRecipientLimit: int | None
    metadata: dict[str, Any] | None
    createdAt: str
    updatedAt: str


class SendingToday(TypedDict):
    recipients: int
    outsideRecipients: int


class SendingLastDays(TypedDict):
    days: int
    recipients: int
    # Those outside the organization's own domains. The rates are shares of these
    outsideRecipients: int
    bounces: int
    complaints: int
    bounceRate: float
    complaintRate: float


class SendingStatus(TypedDict):
    """Whether an organization may send email, and how its mail has fared."""

    status: Literal["active", "paused"]
    # "bounce_rate" and "complaint_rate" are pauses the server made by itself
    pausedReason: Literal["bounce_rate", "complaint_rate", "operator"] | None
    pausedAt: str | None
    dailyRecipientLimit: int | None
    today: SendingToday
    # Counted since sending was last resumed
    lastDays: SendingLastDays
    # Rates are shares between 0 and 1
    thresholds: dict[str, Any]


class Suppression(TypedDict):
    id: str
    organizationId: str
    address: str
    # "bounce": the address does not exist. "complaint": its owner reported a message as spam. "manual": an operator added it
    reason: Literal["bounce", "complaint", "manual"]
    detail: str | None
    createdAt: str


class AddSuppressionParams(TypedDict):
    address: str
    note: NotRequired[str]


class ListSuppressionsParams(TypedDict, total=False):
    cursor: str
    limit: int
    reason: Literal["bounce", "complaint", "manual"]


class CreatedOrganization(Organization):
    apiKey: str


class CreateOrganizationParams(TypedDict):
    name: str
    externalId: NotRequired[str]
    metadata: NotRequired[dict[str, Any]]
    # Left out, a new organization may write to 200 recipients outside its own domains in a day. None is no limit
    dailyRecipientLimit: NotRequired[int | None]


class UpdateOrganizationParams(TypedDict):
    name: NotRequired[str]
    status: NotRequired[Literal["active", "suspended"]]
    metadata: NotRequired[dict[str, Any]]
    dailyRecipientLimit: NotRequired[int | None]


class UpdateOrganizationSettingsParams(TypedDict):
    defaultDomain: NotRequired[str | None]
    fromEmail: NotRequired[str | None]
    approverEmail: NotRequired[str | None]
    aiNotice: NotRequired[str | None]
    # Days after which mail, Slack messages and finished tasks are deleted. None keeps them for ever.
    # Needs a key without scopes
    messageRetentionDays: NotRequired[int | None]


class ErasedPerson(TypedDict):
    """What organization.erase took out."""

    erased: bool
    # The address stays on the suppression list, stored as a hash
    suppressed: bool
    contacts: int
    messages: int
    emails: int
    # Held messages that named the address
    approvals: int
    rules: int
    # Original files of received mail that are still in the S3 bucket. Pigeons does not delete from the bucket
    rawMessagesLeftInStorage: int


class ListOrganizationsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    externalId: NotRequired[str]


# --- Agents ---


class AgentPolicy(TypedDict):
    inbound: NotRequired[Literal["allow", "verified_only", "rules_only"]]
    outbound: NotRequired[Literal["allow", "approve_new", "rules_only"]]
    # Mail that looks like an attempt to steer the agent: "label" marks it in warnings, "hold" keeps it from the agent
    # until an operator releases it
    screening: NotRequired[Literal["label", "hold"]]


class AgentLimits(TypedDict):
    perRecipientPerHour: NotRequired[int]
    newRecipientsPerDay: NotRequired[int]
    turnsPerThreadPerHour: NotRequired[int]
    messagesPerTask: NotRequired[int]
    tasksPerAgentPerHour: NotRequired[int]
    tasksPerHour: NotRequired[int]
    # Everything the agent sends, by email and, counted apart, in Slack
    messagesPerHour: NotRequired[int]
    messagesPerDay: NotRequired[int]


class AgentMailbox(TypedDict):
    address: str
    inboxId: str


class Agent(TypedDict):
    id: str
    organizationId: str
    handle: str
    name: str
    description: str | None
    labels: list[str]
    metadata: dict[str, Any] | None
    status: Literal["active", "paused"]
    policy: AgentPolicy
    limits: AgentLimits
    email: AgentMailbox | None
    createdAt: str
    updatedAt: str


class CreateAgentParams(TypedDict):
    handle: str
    # An address, None for no mailbox, or left out to use the organization's default domain
    email: NotRequired[str | None]
    name: NotRequired[str]
    description: NotRequired[str]
    labels: NotRequired[list[str]]
    metadata: NotRequired[dict[str, Any]]
    policy: NotRequired[AgentPolicy]
    limits: NotRequired[AgentLimits]


class UpdateAgentParams(TypedDict):
    handle: NotRequired[str]
    name: NotRequired[str]
    description: NotRequired[str | None]
    labels: NotRequired[list[str]]
    metadata: NotRequired[dict[str, Any]]
    status: NotRequired[Literal["active", "paused"]]
    policy: NotRequired[AgentPolicy]
    limits: NotRequired[AgentLimits | None]
    # Gives a mailbox to an agent that has none
    email: NotRequired[str]


class ListAgentsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[Literal["active", "paused"]]
    label: NotRequired[str]
    labels: NotRequired[list[str]]


# --- Templates ---


class Template(TypedDict):
    id: str
    slug: str
    name: str
    subject: str
    body: str
    sampleData: NotRequired[dict[str, Any]]
    version: int
    createdAt: str
    updatedAt: str


class CreateTemplateParams(TypedDict):
    slug: str
    name: str
    subject: str
    body: str
    sampleData: NotRequired[dict[str, Any]]


class UpdateTemplateParams(TypedDict):
    name: NotRequired[str]
    subject: NotRequired[str]
    body: NotRequired[str]
    sampleData: NotRequired[dict[str, Any]]


class TemplatePreview(TypedDict):
    subject: str
    html: str
    text: str


# --- Contacts ---


class Contact(TypedDict):
    id: str
    email: str
    firstName: NotRequired[str]
    lastName: NotRequired[str]
    tags: NotRequired[list[str]]
    properties: NotRequired[dict[str, Any]]
    unsubscribed: bool
    unsubscribedAt: NotRequired[str]
    bounced: bool
    bouncedAt: NotRequired[str]
    complained: bool
    complainedAt: NotRequired[str]
    createdAt: str
    updatedAt: str


class CreateContactParams(TypedDict):
    email: str
    firstName: NotRequired[str]
    lastName: NotRequired[str]
    tags: NotRequired[list[str]]
    properties: NotRequired[dict[str, Any]]


class UpdateContactParams(TypedDict):
    firstName: NotRequired[str]
    lastName: NotRequired[str]
    tags: NotRequired[list[str]]
    properties: NotRequired[dict[str, Any]]


class BatchCreateContactsResult(TypedDict):
    created: int
    skipped: int
    contacts: list[dict[str, str]]


class ListContactsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    tag: NotRequired[str]


# --- Inboxes ---


class Inbox(TypedDict):
    id: str
    agentId: NotRequired[str | None]
    name: str
    emailAddress: str
    description: NotRequired[str]
    webhookUrl: NotRequired[str]
    metadata: NotRequired[dict[str, Any]]
    autoReplyEnabled: bool
    labels: NotRequired[list[str]]
    status: Literal["active", "paused", "archived"]
    catchAll: bool
    createdAt: str
    updatedAt: str


class CreateInboxParams(TypedDict):
    name: str
    emailAddress: str
    description: NotRequired[str]
    webhookUrl: NotRequired[str]
    metadata: NotRequired[dict[str, Any]]
    autoReplyEnabled: NotRequired[bool]
    labels: NotRequired[list[str]]


class UpdateInboxParams(TypedDict):
    name: NotRequired[str]
    description: NotRequired[str]
    webhookUrl: NotRequired[str]
    metadata: NotRequired[dict[str, Any]]
    autoReplyEnabled: NotRequired[bool]
    labels: NotRequired[list[str]]


class ListInboxesParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[str]
    labels: NotRequired[list[str]]


class Attachment(TypedDict):
    """What a message says about a file that came or went with it. Fetch the file itself with messages.attachment."""

    # Of a sent file, an id starting with att_. Of a received one, its place in the message: "0", "1", ...
    id: str
    filename: str
    contentType: str
    size: int


# The old name of Attachment
InboxMessageAttachment = Attachment


class AttachmentInput(TypedDict):
    """A file to send along. At most 10 files and 10 MB for one message. Programs and scripts are refused."""

    filename: str
    # Such as "application/pdf". Taken from the ending of the filename when left out
    contentType: NotRequired[str]
    # The bytes of the file, or the file as base64 text
    content: bytes | str


class AttachmentFile(TypedDict):
    """A file as it was fetched."""

    filename: str
    # What the sender said the file is. Do not trust it for a file from a stranger
    contentType: str
    size: int
    content: bytes


class MessageAuthentication(TypedDict):
    """What SES found when it checked the sender of an inbound message. Values are SES verdicts such as PASS and FAIL."""

    spf: NotRequired[str]
    dkim: NotRequired[str]
    dmarc: NotRequired[str]
    # SPF passed for exactly the domain in From, which confirms the sender when that domain has no DMARC
    spfAligned: NotRequired[bool]
    dmarcPolicy: NotRequired[str]
    spam: NotRequired[str]
    virus: NotRequired[str]


class InboxMessage(_From):
    id: str
    inboxId: str
    direction: Literal["inbound", "outbound"]
    to: list[str]
    subject: str
    html: NotRequired[str]
    text: NotRequired[str]
    extractedHtml: NotRequired[str]
    extractedText: NotRequired[str]
    threadId: str
    inReplyTo: NotRequired[str]
    labels: NotRequired[list[str]]
    attachments: NotRequired[list[InboxMessageAttachment]]
    sesMessageId: NotRequired[str]
    authentication: NotRequired[MessageAuthentication]
    # How far an inbound sender can be trusted
    trust: NotRequired[Literal["allowed", "known", "stranger", "unverified"] | None]
    # Such as "hidden_text", "invisible_characters", "reply_to_differs", "sender_check_failed" and "truncated"
    # (only the first megabyte of the text or the HTML is kept)
    warnings: NotRequired[list[str]]
    # What became of a message that was sent. Empty until SES reports it
    deliveryStatus: NotRequired[Literal["delivered", "bounced", "complained"] | None]
    deliveryUpdatedAt: NotRequired[str | None]
    # The recipients that did not get it, or that reported it as spam
    failedRecipients: NotRequired[list[str] | None]
    # Sent by a program, such as an out-of-office reply. Do not answer it
    automatic: NotRequired[bool]
    # When an agent took a received message to deal with it, or answered it. None while it is new
    takenAt: NotRequired[str | None]
    # Stopped by a contact rule. Only admin keys see these
    blocked: NotRequired[bool]
    # Set for mail that screening kept from the agent: "pending" until an operator releases or drops it
    review: NotRequired[Literal["pending", "released", "dropped"] | None]
    reviewedAt: NotRequired[str | None]
    # The address the sending server gave. It can differ from `from`, which is what the message says about itself
    envelopeFrom: NotRequired[str | None]
    createdAt: str


class HeldMessage(TypedDict):
    """What sending returns when a person has to approve the message first."""

    status: Literal["held"]
    approvalId: str
    message: str
    expiresAt: str


# --- Approvals, contact rules and the audit log ---


class Approval(TypedDict):
    id: str
    agentId: str
    inboxId: str
    status: Literal["pending", "approved", "rejected", "expired", "canceled"]
    why: Literal[
        "new_recipient", "sender_check_failed", "sender_not_confirmed", "outside_workspace", "secret_found", "data_in_link"
    ]
    recipients: list[str]
    reason: str | None
    message: dict[str, Any]
    expiresAt: str
    decidedAt: str | None
    decidedBy: str | None
    decisionReason: str | None
    messageId: str | None
    createdAt: str
    updatedAt: str


class ApproveParams(TypedDict):
    # Never ask about this address, or its whole domain, again
    allow: NotRequired[Literal["address", "domain"]]
    # Changes to make before sending
    subject: NotRequired[str]
    text: NotRequired[str]
    html: NotRequired[str]


class RejectParams(TypedDict):
    reason: NotRequired[str]
    block: NotRequired[Literal["address", "domain"]]


class ListApprovalsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[Literal["pending", "approved", "rejected", "expired", "canceled"]]
    agent: NotRequired[str]


class ContactRule(TypedDict):
    id: str
    agentId: str | None
    channel: Literal["email"]
    direction: Literal["inbound", "outbound", "both"]
    action: Literal["allow", "block"]
    matchType: Literal["address", "domain"]
    match: str
    createdAt: str
    updatedAt: str


class CreateContactRuleParams(TypedDict):
    action: Literal["allow", "block"]
    match: str
    direction: NotRequired[Literal["inbound", "outbound", "both"]]


class AuditEntry(TypedDict):
    id: str
    actor: str
    action: str
    agentId: str | None
    target: str | None
    detail: dict[str, Any] | None
    createdAt: str


class ListAuditParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    agent: NotRequired[str]
    action: NotRequired[str]


class SendInboxMessageParams(TypedDict):
    to: str | list[str]
    subject: NotRequired[str]
    html: NotRequired[str]
    text: NotRequired[str]
    inReplyTo: NotRequired[str]
    labels: NotRequired[list[str]]
    cc: NotRequired[list[str]]
    attachments: NotRequired[list[AttachmentInput]]
    # Send it at this time instead of now, up to 30 days ahead. The result is then a ScheduledResult
    scheduledAt: NotRequired[str]
    # Shown to the person who approves the message, if it has to be approved
    reason: NotRequired[str]
    expiresInHours: NotRequired[float]


class ForwardMessageParams(TypedDict):
    to: str | list[str]
    cc: NotRequired[list[str]]
    # What to say about it, above the message that is passed on
    text: NotRequired[str]
    # False leaves the files of the message behind
    includeAttachments: NotRequired[bool]
    labels: NotRequired[list[str]]
    # Shown to the person who approves the message, if it has to be approved
    reason: NotRequired[str]
    expiresInHours: NotRequired[float]


class ScheduledResult(TypedDict):
    """The answer to a message with scheduledAt: it was accepted, and goes out at that time."""

    status: Literal["scheduled"]
    scheduledId: str
    scheduledAt: str
    message: str


class ScheduledMessage(TypedDict):
    """A message that waits for its time, or what became of it."""

    id: str
    inboxId: str
    agentId: str | None
    message: dict[str, Any]
    scheduledAt: str
    # "held": when its time came, it needed the approval of a person, and now waits as approvalId
    status: Literal["scheduled", "sent", "held", "canceled", "failed"]
    # The message that was sent
    messageId: str | None
    approvalId: str | None
    # Why it was not sent, as the code of the refusal, such as "recipient_suppressed"
    error: str | None
    createdAt: str
    updatedAt: str


class ListScheduledParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[str]


class ListInboxMessagesParams(_From):
    # "from" finds only mail whose sender holds this text, an address or a part of one such as a domain
    cursor: NotRequired[str]
    limit: NotRequired[int]
    direction: NotRequired[str]
    threadId: NotRequired[str]
    labels: NotRequired[list[str]]
    # List mail stopped by a contact rule instead. Admin keys only
    blocked: NotRequired[bool]
    # List mail that screening holds and nobody has decided on yet. Admin keys only
    held: NotRequired[bool]
    # Words to look for in subject, text, addresses and file names. All of them have to be there.
    # Words in "quotes" have to stand together, and invoic* also finds invoice
    q: NotRequired[str]
    # Only mail after, or before, this day or moment: "2027-01-05" or "2027-01-05T09:30:00Z"
    after: NotRequired[str]
    before: NotRequired[str]
    # Only received mail that no agent has taken or answered yet
    new: NotRequired[bool]
    # Only mail with one of these trust labels, such as ["allowed", "known"]
    trust: NotRequired[list[str]]
    # False leaves out what a program sent: out-of-office replies, bounces, mailing lists
    automatic: NotRequired[bool]
    # Seconds to wait for something to list, 25 at most. The answer comes as soon as there is mail
    wait: NotRequired[int]


class Thread(TypedDict):
    id: str
    inboxId: str
    subject: str
    lastMessageAt: str
    messageCount: int
    participants: list[str]
    status: Literal["open", "closed", "snoozed"]
    metadata: NotRequired[dict[str, Any]]
    createdAt: str
    updatedAt: str


class UpdateThreadParams(TypedDict):
    status: NotRequired[str]
    metadata: NotRequired[dict[str, Any]]


class ListThreadsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[str]


# --- Webhooks ---


class Webhook(TypedDict):
    id: str
    agentId: NotRequired[str | None]
    url: str
    events: list[str]
    # Only in the answer that creates the webhook or replaces its secret
    secret: NotRequired[str]
    # Set while the secret before the last change still signs deliveries too
    previousSecretExpiresAt: NotRequired[str | None]
    status: Literal["active", "disabled"]
    # Failures since the last delivery that arrived
    failureCount: int
    # When the first of them was, or None while deliveries arrive. After three days the webhook is disabled
    failingSince: NotRequired[str | None]
    lastTriggeredAt: NotRequired[str]
    createdAt: str
    updatedAt: str


class CreateWebhookParams(TypedDict):
    url: str
    events: list[str]
    secret: NotRequired[str]
    # Only hear about this agent (handle or id)
    agent: NotRequired[str]


class WebhookDelivery(TypedDict):
    id: str
    webhookId: str
    eventType: str
    payload: dict[str, Any]
    responseStatus: int | None
    responseBody: str | None
    attempts: int
    nextRetryAt: str | None
    createdAt: str


class UpdateWebhookParams(TypedDict):
    url: NotRequired[str]
    events: NotRequired[list[str]]
    secret: NotRequired[str]
    status: NotRequired[str]


class ListWebhooksParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]


# --- Topics ---


class SubscriptionTopic(TypedDict):
    id: str
    name: str
    description: NotRequired[str]
    createdAt: str
    updatedAt: str


class CreateTopicParams(TypedDict):
    name: str
    description: NotRequired[str]


class UpdateTopicParams(TypedDict):
    name: NotRequired[str]
    description: NotRequired[str]


class ListTopicsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]


# --- Campaigns ---


class CampaignStats(TypedDict):
    total: int
    sent: int
    delivered: int
    opened: int
    bounced: int
    complained: int
    failed: int


class AudienceTags(TypedDict, total=False):
    contains: str
    containsAny: list[str]
    containsAll: list[str]


class AudienceFilter(TypedDict, total=False):
    """Who a campaign is for. Every condition has to hold. Without a filter it goes to every contact."""

    tags: AudienceTags
    properties: dict[str, Any]
    email: str
    firstName: str
    lastName: str


class Campaign(TypedDict):
    id: str
    name: str
    subject: NotRequired[str]
    topicId: NotRequired[str]
    templateId: NotRequired[str]
    templateData: NotRequired[dict[str, Any]]
    fromName: NotRequired[str]
    fromEmail: NotRequired[str]
    audienceFilter: NotRequired[AudienceFilter]
    status: Literal["draft", "scheduled", "sending", "paused", "sent", "cancelled"]
    scheduledAt: NotRequired[str]
    startedAt: NotRequired[str]
    completedAt: NotRequired[str]
    stats: CampaignStats
    createdAt: str
    updatedAt: str


class CreateCampaignParams(TypedDict):
    name: str
    subject: NotRequired[str]
    topicId: NotRequired[str]
    templateId: NotRequired[str]
    templateData: NotRequired[dict[str, Any]]
    fromName: NotRequired[str]
    fromEmail: NotRequired[str]
    audienceFilter: NotRequired[AudienceFilter]
    scheduledAt: NotRequired[str]


class UpdateCampaignParams(TypedDict):
    name: NotRequired[str]
    subject: NotRequired[str]
    topicId: NotRequired[str]
    templateId: NotRequired[str]
    templateData: NotRequired[dict[str, Any]]
    fromName: NotRequired[str]
    fromEmail: NotRequired[str]
    audienceFilter: NotRequired[AudienceFilter]
    scheduledAt: NotRequired[str]


class ListCampaignsParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[str]


# --- Sequences ---


class SequenceStepStats(TypedDict):
    sent: int
    delivered: int
    opened: int
    bounced: int
    complained: int


class SequenceStep(TypedDict):
    id: str
    sequenceId: str
    position: int
    type: Literal["email", "delay", "condition"]
    topicId: NotRequired[str]
    templateId: NotRequired[str]
    templateData: NotRequired[dict[str, Any]]
    subject: NotRequired[str]
    delayDuration: NotRequired[str]
    condition: NotRequired[dict[str, Any]]
    stats: SequenceStepStats
    createdAt: str
    updatedAt: str


class SequenceStats(TypedDict):
    enrolled: int
    completed: int
    exited: int
    active: int


class SequenceTrigger(TypedDict):
    event: str
    filter: NotRequired[dict[str, Any]]


class Sequence(TypedDict):
    id: str
    name: str
    trigger: NotRequired[SequenceTrigger]
    status: Literal["draft", "active", "paused", "archived"]
    stats: SequenceStats
    steps: NotRequired[list[SequenceStep]]
    createdAt: str
    updatedAt: str


class CreateSequenceStepParams(TypedDict):
    type: Literal["email", "delay", "condition"]
    topicId: NotRequired[str]
    templateId: NotRequired[str]
    templateData: NotRequired[dict[str, Any]]
    subject: NotRequired[str]
    delayDuration: NotRequired[str]
    condition: NotRequired[dict[str, Any]]


class CreateSequenceParams(TypedDict):
    name: str
    trigger: NotRequired[SequenceTrigger]
    steps: NotRequired[list[CreateSequenceStepParams]]


class UpdateSequenceParams(TypedDict):
    name: NotRequired[str]
    trigger: NotRequired[SequenceTrigger]
    steps: NotRequired[list[CreateSequenceStepParams]]


class ListSequencesParams(TypedDict):
    cursor: NotRequired[str]
    limit: NotRequired[int]
    status: NotRequired[str]


class SequenceEnrollment(TypedDict):
    id: str
    sequenceId: str
    contactId: str
    currentStepId: NotRequired[str]
    status: Literal["active", "completed", "exited", "failed"]
    enrolledAt: str
    completedAt: NotRequired[str]
    createdAt: str
    updatedAt: str


# --- Stats ---


class PeriodStats(TypedDict):
    sent: int
    delivered: int
    opened: int
    bounced: int
    complained: int
    failed: int
    deliveryRate: float
    bounceRate: float
    complaintRate: float
    openRate: float


class WarmupGuidance(TypedDict):
    phase: Literal["new", "warming", "established"]
    dailyLimit: int
    recommendation: str


class DomainStats(TypedDict):
    domainId: str
    domain: str
    last24h: PeriodStats
    last7d: PeriodStats
    last30d: PeriodStats
    warmup: WarmupGuidance


class TopDomain(TypedDict):
    domain: str
    sent: int
    deliveryRate: float


class GlobalStats(TypedDict):
    last24h: PeriodStats
    last7d: PeriodStats
    last30d: PeriodStats
    topDomains: list[TopDomain]


# --- Tasks between agents ---


class DirectoryEntry(TypedDict):
    handle: str
    name: str
    description: str | None
    # "external" for an agent on another server
    trust: str


class TaskParty(TypedDict):
    id: str
    # None once the agent is deleted
    handle: str | None


class TaskMessage(TypedDict):
    id: str
    # "sender" gave the task, "receiver" does it
    role: str
    messageId: str | None
    text: str | None
    data: dict[str, Any] | None
    # The state this message moved the task to
    state: str | None
    createdAt: str


# "from" is a Python keyword, so this type is written as a call
TaskSummary = TypedDict(
    "TaskSummary",
    {
        "id": str,
        "organizationId": str,
        "contextId": str,
        "from": TaskParty,
        "to": TaskParty,
        # submitted, working, input_required, completed, failed, rejected or canceled
        "state": str,
        "summary": str,
        "trust": str,
        "createdAt": str,
        "updatedAt": str,
    },
)


class Task(TaskSummary):
    messages: list[TaskMessage]


class CreateTaskParams(TypedDict):
    # Handle or id of the agent that should do it
    to: str
    text: NotRequired[str]
    data: NotRequired[dict[str, Any]]
    # Continues an earlier task
    contextId: NotRequired[str]
    # Your own id for the message, which makes sending it again safe
    messageId: NotRequired[str]


class ReplyToTaskParams(TypedDict):
    text: NotRequired[str]
    data: NotRequired[dict[str, Any]]
    # working, input_required, completed, failed or rejected
    state: NotRequired[str]
    messageId: NotRequired[str]


class ListTasksParams(TypedDict):
    # "sent" or "received"
    role: NotRequired[str]
    state: NotRequired[str]
    # "internal" or "external"
    trust: NotRequired[str]
    contextId: NotRequired[str]
    # Seconds to wait until there is a task
    wait: NotRequired[int]
    cursor: NotRequired[str]
    limit: NotRequired[int]


# --- Slack ---


class SlackConnection(TypedDict):
    id: str
    # creating, install_needed, connected or disconnected
    status: str
    # "socket": the server connects to Slack. "http": Slack calls the server
    mode: str
    appId: str | None
    botUserId: str | None
    team: dict[str, Any] | None
    notify: dict[str, Any] | None
    approvers: list[dict[str, str]]
    error: str | None
    # Where a person installs the app, while it is not installed
    installUrl: NotRequired[str]
    createdAt: str
    updatedAt: str


class SlackTokens(TypedDict):
    botToken: NotRequired[str]
    appToken: NotRequired[str]
    signingSecret: NotRequired[str]


class ConnectSlackParams(SlackTokens):
    # Slack's app configuration token. Used once and not stored
    configToken: NotRequired[str]
    mode: NotRequired[str]


class UpdateSlackParams(TypedDict):
    # A channel by id or "#name", or None for no news
    channel: NotRequired[str | None]
    # Any of "approvals", "email" and "tasks"
    on: NotRequired[list[str]]
    # Slack users by id or "@name"
    approvers: NotRequired[list[str]]


# "from" is a Python keyword, so this type is written as a call
SlackMessage = TypedDict(
    "SlackMessage",
    {
        "id": str,
        "organizationId": str,
        "agentId": str,
        "direction": str,
        "channel": str,
        # direct, group or channel
        "channelType": str,
        # None for the agent's own messages
        "from": "dict[str, Any] | None",
        "text": str,
        # allowed, member or stranger
        "trust": str | None,
        # "unknown" means Slack did not answer: it may have been posted, so do not send it again
        "status": str,
        "slackTs": str | None,
        "thread": str | None,
        "messageId": str | None,
        "createdAt": str,
        "updatedAt": str,
    },
)


class SendSlackMessageParams(TypedDict):
    # A channel or person, by id or name, or the id of a message to answer
    to: str
    text: str
    thread: NotRequired[str]
    # Your own id for the message, which makes sending it again safe
    messageId: NotRequired[str]
    # Shown to the person who approves the message, if it is held
    reason: NotRequired[str]
    expiresInHours: NotRequired[float]


class ListSlackMessagesParams(TypedDict):
    direction: NotRequired[str]
    status: NotRequired[str]
    channel: NotRequired[str]
    thread: NotRequired[str]
    # With an admin key: messages that were kept from the agent
    blocked: NotRequired[bool]
    wait: NotRequired[int]
    cursor: NotRequired[str]
    limit: NotRequired[int]


# --- Agents on other servers ---


class OutsideAgent(TypedDict):
    id: str
    # What the agent calls it when it gives it a task
    name: str
    description: str | None
    # It has a key to call the agent
    invited: bool
    # Set when the agent can give it tasks
    cardUrl: str | None
    # Only in the answer to an invitation, and shown once
    key: NotRequired[str]
    createdAt: str
    updatedAt: str


class A2aSettings(TypedDict):
    enabled: bool
    # The public address of the agent, while it is enabled
    url: str | None
    cardUrl: str | None
    contacts: list[OutsideAgent]


class AddOutsideAgentParams(TypedDict):
    name: str
    cardUrl: str
    # The key you got from the other side. Stored encrypted
    key: NotRequired[str]
