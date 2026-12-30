export interface Email {
  id: string
  from: string
  to: string[]
  cc?: string[]
  bcc?: string[]
  subject: string
  html?: string
  text?: string
  status: 'queued' | 'sending' | 'sent' | 'delivered' | 'bounced' | 'complained' | 'failed'
  sesMessageId?: string
  tags?: string[]
  headers?: Record<string, string>
  attachments?: Attachment[]
  trackOpens?: boolean
  openCount?: number
  firstOpenedAt?: string
  lastOpenedAt?: string
  scheduledAt?: string
  createdAt: string
  updatedAt: string
}

export interface SendEmailParams {
  from?: string
  to: string | string[]
  cc?: string[]
  bcc?: string[]
  subject?: string
  html?: string
  text?: string
  templateId?: string
  data?: Record<string, unknown>
  tags?: string[]
  headers?: Record<string, string>
  scheduledAt?: string
  trackOpens?: boolean
  attachments?: AttachmentInput[]
}

export interface ListEmailsParams {
  cursor?: string
  limit?: number
  status?: Email['status']
}

export type BatchSendParams = SendEmailParams[]

export interface Domain {
  id: string
  domain: string
  verificationStatus: 'pending' | 'verified' | 'failed'
  dkimTokens?: string[]
  spfVerified: boolean
  dmarcVerified: boolean
  region: string
  capabilities: { sending: boolean; receiving: boolean }
  records?: DomainRecord[]
  createdAt: string
  updatedAt: string
}

export interface DomainRecord {
  type: string
  name: string
  value: string
  ttl: number
  status: string
  purpose: string
}

export interface AddDomainParams {
  domain: string
  capabilities?: { sending?: boolean; receiving?: boolean }
}

export interface ApiKey {
  id: string
  name: string
  prefix: string
  key?: string
  /** `admin` keys act on the organization within their scopes, `agent` keys act as one agent */
  kind?: 'admin' | 'agent'
  agentId?: string | null
  scopes?: string[]
  /** The key reads, and changes nothing */
  readOnly?: boolean
  expiresAt?: string
  lastUsedAt?: string
  createdAt: string
}

export interface CreateApiKeyParams {
  name: string
  scopes?: string[]
  expiresAt?: string
  /** Makes a key that acts as this agent (handle or id) and can do nothing else. Takes no scopes */
  agent?: string
  /** Makes a key that reads and changes nothing: every request other than GET answers 403 with `read_only_key` */
  readOnly?: boolean
}

export type ApiKeySelf =
  | { kind: 'platform' }
  | {
      id: string
      name: string
      prefix: string
      kind: 'admin' | 'agent'
      organizationId: string
      agentId: string | null
      scopes: string[] | null
      expiresAt: string | null
    }

export interface Organization {
  id: string
  name: string
  externalId: string | null
  status: 'active' | 'suspended'
  /** Domain for agents created without an address */
  defaultDomain: string | null
  /** Sender for email that does not name one */
  fromEmail: string | null
  /** Who gets an email with a link when a message waits for approval */
  approverEmail: string | null
  /** A line added to email sent with an agent key, such as one saying an AI wrote it */
  aiNotice: string | null
  /** Days after which mail, Slack messages and finished tasks are deleted. `null` keeps them for ever */
  messageRetentionDays: number | null
  /** `paused` means nothing it sends goes out, see `organization.sending()` */
  sendingStatus: 'active' | 'paused'
  /** Recipients outside its own domains that it may write to in a day. `null` is no limit. Only the platform key sets it */
  dailyRecipientLimit: number | null
  metadata: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

/** Whether an organization may send email, and how its mail has fared. */
export interface SendingStatus {
  status: 'active' | 'paused'
  /** `bounce_rate` and `complaint_rate` are pauses the server made by itself */
  pausedReason: 'bounce_rate' | 'complaint_rate' | 'operator' | null
  pausedAt: string | null
  dailyRecipientLimit: number | null
  today: { recipients: number; outsideRecipients: number }
  /** Counted since sending was last resumed, over at most `days` days. The rates are shares of `outsideRecipients` */
  lastDays: { days: number; recipients: number; outsideRecipients: number; bounces: number; complaints: number; bounceRate: number; complaintRate: number }
  /** Rates are shares between 0 and 1. Nothing is judged before `minimumRecipients` were written to */
  thresholds: { minimumRecipients: number; bounceRate: { warn: number; pause: number }; complaintRate: { warn: number; pause: number } }
}

export interface Suppression {
  id: string
  organizationId: string
  address: string
  /** `bounce`: the address does not exist. `complaint`: its owner reported a message as spam. `manual`: an operator added it */
  reason: 'bounce' | 'complaint' | 'manual'
  /** What the receiving server said about a bounce, or the operator's note */
  detail: string | null
  createdAt: string
}

export interface AddSuppressionParams {
  address: string
  note?: string
}

export interface ListSuppressionsParams {
  cursor?: string
  limit?: number
  reason?: Suppression['reason']
}

export interface CreateOrganizationParams {
  name: string
  /** Your own id for it. Creating a second one with the same id fails with 409 */
  externalId?: string
  metadata?: Record<string, unknown>
  /** Left out, a new organization may write to 200 recipients outside its own domains in a day. `null` is no limit */
  dailyRecipientLimit?: number | null
}

export interface UpdateOrganizationParams {
  name?: string
  status?: 'active' | 'suspended'
  metadata?: Record<string, unknown>
  dailyRecipientLimit?: number | null
}

export interface UpdateOrganizationSettingsParams {
  defaultDomain?: string | null
  fromEmail?: string | null
  approverEmail?: string | null
  aiNotice?: string | null
  /** Days after which mail, Slack messages and finished tasks are deleted. `null` keeps them for ever. Needs a key without scopes */
  messageRetentionDays?: number | null
}

/** What `organization.erase` took out. */
export interface ErasedPerson {
  erased: true
  /** The address stays on the suppression list, stored as a hash */
  suppressed: boolean
  contacts: number
  messages: number
  emails: number
  /** Held messages that named the address */
  approvals: number
  rules: number
  /** Original files of received mail that are still in the S3 bucket. Pigeons does not delete from the bucket */
  rawMessagesLeftInStorage: number
}

/** Everything an organization holds, as `organization.export` returns it. Each list holds the rows as the server keeps them. */
export interface OrganizationExport {
  exportedAt: string
  organization: Record<string, unknown>
  /** What is left out: keys, secrets and tokens, and the original files of received mail */
  notIncluded: string[]
  [table: string]: unknown
}

export interface ListOrganizationsParams {
  cursor?: string
  limit?: number
  externalId?: string
}

/** What happens when no contact rule matches. */
export interface AgentPolicy {
  /** `allow` everyone, labelled by trust, or `rules_only` */
  inbound?: 'allow' | 'verified_only' | 'rules_only'
  /** For the agent's own key: `allow` everyone, `approve_new` holds the first message to someone new, or `rules_only` */
  outbound?: 'allow' | 'approve_new' | 'rules_only'
  /**
   * Mail that looks like an attempt to steer the agent: `label` marks it in `warnings`, `hold` keeps it from the agent
   * until an operator releases it
   */
  screening?: 'label' | 'hold'
}

/** Limits on what the agent sends with its own key. */
export interface AgentLimits {
  perRecipientPerHour?: number
  newRecipientsPerDay?: number
  turnsPerThreadPerHour?: number
  messagesPerTask?: number
  tasksPerAgentPerHour?: number
  tasksPerHour?: number
  /** Everything the agent sends, by email and, counted apart, in Slack */
  messagesPerHour?: number
  messagesPerDay?: number
}

export interface Agent {
  id: string
  organizationId: string
  handle: string
  name: string
  description: string | null
  labels: string[]
  metadata: Record<string, unknown> | null
  status: 'active' | 'paused'
  policy: Required<AgentPolicy>
  limits: Required<AgentLimits>
  /** The agent's mailbox, or null when it has none */
  email: { address: string; inboxId: string } | null
  createdAt: string
  updatedAt: string
}

export interface CreateAgentParams {
  /** 2 to 40 lowercase letters, digits and hyphens, starting with a letter */
  handle: string
  /** An address, null for no mailbox, or left out to use the organization's default domain */
  email?: string | null
  name?: string
  description?: string
  labels?: string[]
  metadata?: Record<string, unknown>
  policy?: AgentPolicy
  limits?: AgentLimits
}

export interface UpdateAgentParams {
  handle?: string
  name?: string
  description?: string | null
  labels?: string[]
  metadata?: Record<string, unknown>
  status?: 'active' | 'paused'
  policy?: AgentPolicy
  /** Changes the ones given. Null goes back to the defaults */
  limits?: AgentLimits | null
  /** Gives a mailbox to an agent that has none */
  email?: string
}

export interface ListAgentsParams {
  cursor?: string
  limit?: number
  status?: 'active' | 'paused'
  label?: string
  /** Agents that carry all of these */
  labels?: string[]
}

export interface Template {
  id: string
  slug: string
  name: string
  subject: string
  body: string
  sampleData?: Record<string, unknown>
  version: number
  createdAt: string
  updatedAt: string
}

export interface CreateTemplateParams {
  slug: string
  name: string
  subject: string
  body: string
  sampleData?: Record<string, unknown>
}

export interface UpdateTemplateParams {
  name?: string
  subject?: string
  body?: string
  sampleData?: Record<string, unknown>
}

export interface TemplatePreview {
  subject: string
  html: string
  text: string
}

export interface Contact {
  id: string
  email: string
  firstName?: string
  lastName?: string
  tags?: string[]
  properties?: Record<string, unknown>
  unsubscribed: boolean
  unsubscribedAt?: string
  bounced: boolean
  bouncedAt?: string
  complained: boolean
  complainedAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateContactParams {
  email: string
  firstName?: string
  lastName?: string
  tags?: string[]
  properties?: Record<string, unknown>
}

export interface UpdateContactParams {
  firstName?: string
  lastName?: string
  tags?: string[]
  properties?: Record<string, unknown>
}

export interface BatchCreateContactsResult {
  created: number
  skipped: number
  contacts: Array<{ id: string; email: string }>
}

export interface ListContactsParams {
  cursor?: string
  limit?: number
  tag?: string
}

export interface Inbox {
  id: string
  /** The agent this is the mailbox of. Servers before 0.2.0 do not send it */
  agentId?: string | null
  name: string
  emailAddress: string
  description?: string
  webhookUrl?: string
  metadata?: Record<string, unknown>
  autoReplyEnabled: boolean
  labels?: string[]
  status: 'active' | 'paused' | 'archived'
  catchAll: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateInboxParams {
  name: string
  emailAddress: string
  description?: string
  webhookUrl?: string
  metadata?: Record<string, unknown>
  autoReplyEnabled?: boolean
  labels?: string[]
}

export interface UpdateInboxParams {
  name?: string
  description?: string
  webhookUrl?: string
  metadata?: Record<string, unknown>
  autoReplyEnabled?: boolean
  labels?: string[]
}

export interface ListInboxesParams {
  cursor?: string
  limit?: number
  status?: Inbox['status']
  labels?: string[]
}

export interface InboxMessage {
  id: string
  inboxId: string
  direction: 'inbound' | 'outbound'
  from: string
  to: string[]
  subject: string
  html?: string
  text?: string
  extractedHtml?: string
  extractedText?: string
  threadId: string
  inReplyTo?: string
  labels?: string[]
  attachments?: InboxMessageAttachment[]
  sesMessageId?: string
  /** What SES found when it checked the sender of an inbound message. Values are SES verdicts such as PASS and FAIL */
  authentication?: {
    spf?: string
    dkim?: string
    dmarc?: string
    /** SPF passed for exactly the domain in From, which confirms the sender when that domain has no DMARC */
    spfAligned?: boolean
    dmarcPolicy?: string
    spam?: string
    virus?: string
  }
  /**
   * How far the sender of an inbound message can be trusted. `allowed` matches a contact rule, `known` is someone
   * the agent has written to, `stranger` is anyone else, and `unverified` could not be confirmed as the sender.
   */
  trust?: 'allowed' | 'known' | 'stranger' | 'unverified' | null
  /** Such as `hidden_text`, `invisible_characters`, `reply_to_differs`, `sender_check_failed`, `instructions` (text that addresses an AI), `mixed_alphabets`, `parts_differ`, `lookalike_sender` and `truncated` */
  warnings?: string[]
  /** What became of a message that was sent: `delivered`, `bounced` or `complained`. Empty until SES reports it */
  deliveryStatus?: 'delivered' | 'bounced' | 'complained' | null
  deliveryUpdatedAt?: string | null
  /** The recipients that did not get it, or that reported it as spam */
  failedRecipients?: string[] | null
  /** Sent by a program, such as an out-of-office reply. Do not answer it */
  automatic?: boolean
  /** When an agent took a received message to deal with it, or answered it. `null` while it is new */
  takenAt?: string | null
  /** Stopped by a contact rule, or held by screening. Only admin keys see these */
  blocked?: boolean
  /** Set for mail that screening kept from the agent: `pending` until an operator releases or drops it */
  review?: 'pending' | 'released' | 'dropped' | null
  reviewedAt?: string | null
  /** The address the sending server gave. It can differ from `from`, which is what the message says about itself */
  envelopeFrom?: string | null
  createdAt: string
}

/** What sending returns when a person has to approve the message first. */
export interface HeldMessage {
  status: 'held'
  approvalId: string
  /** Why it was held, in a sentence */
  message: string
  expiresAt: string
}

export interface Approval {
  id: string
  agentId: string
  inboxId: string
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'canceled'
  why: 'new_recipient' | 'sender_check_failed' | 'sender_not_confirmed' | 'outside_workspace' | 'secret_found' | 'data_in_link'
  /** The addresses it was held for */
  recipients: string[]
  /** The agent's own explanation */
  reason: string | null
  message: { to: string[]; cc?: string[]; subject?: string; html?: string; text?: string; inReplyTo?: string; attachments?: Attachment[] }
  expiresAt: string
  decidedAt: string | null
  decidedBy: string | null
  decisionReason: string | null
  /** The message that was sent, once approved */
  messageId: string | null
  createdAt: string
  updatedAt: string
}

export interface ApproveParams {
  /** Never ask about this address, or its whole domain, again */
  allow?: 'address' | 'domain'
  /** Changes to make before sending */
  subject?: string
  text?: string
  html?: string
}

export interface RejectParams {
  /** The agent can read this */
  reason?: string
  /** Block this address, or its whole domain, from now on */
  block?: 'address' | 'domain'
}

export interface ListApprovalsParams {
  cursor?: string
  limit?: number
  status?: Approval['status']
  agent?: string
}

export interface ContactRule {
  id: string
  /** Null for a rule that applies to every agent */
  agentId: string | null
  channel: 'email'
  direction: 'inbound' | 'outbound' | 'both'
  action: 'allow' | 'block'
  matchType: 'address' | 'domain'
  match: string
  createdAt: string
  updatedAt: string
}

export interface CreateContactRuleParams {
  action: 'allow' | 'block'
  /** An address or a domain */
  match: string
  direction?: 'inbound' | 'outbound' | 'both'
}

export interface AuditEntry {
  id: string
  /** `key:<id>`, `person:<email>` or `system` */
  actor: string
  action: string
  agentId: string | null
  target: string | null
  detail: Record<string, unknown> | null
  createdAt: string
}

export interface ListAuditParams {
  cursor?: string
  limit?: number
  agent?: string
  action?: string
}

/** What a message says about a file that came or went with it. Fetch the file itself with `messages.attachment`. */
export interface Attachment {
  /** Of a sent file, an id starting with `att_`. Of a received one, its place in the message: `0`, `1`, ... */
  id: string
  filename: string
  contentType: string
  size: number
}

/** The old name of `Attachment` */
export type InboxMessageAttachment = Attachment

/** A file to send along. At most 10 files and 10 MB for one message. Programs and scripts are refused. */
export interface AttachmentInput {
  filename: string
  /** Such as `application/pdf`. Taken from the ending of the filename when left out */
  contentType?: string
  /** The bytes of the file, or the file as base64 text */
  content: Uint8Array | ArrayBuffer | string
}

/** A file as it was fetched */
export interface AttachmentFile {
  filename: string
  /** What the sender said the file is. Do not trust it for a file from a stranger */
  contentType: string
  size: number
  content: Uint8Array
}

export interface SendInboxMessageParams {
  to: string | string[]
  subject?: string
  html?: string
  text?: string
  inReplyTo?: string
  labels?: string[]
  cc?: string[]
  attachments?: AttachmentInput[]
  /** Send it at this time instead of now, up to 30 days ahead. The result is then a `ScheduledResult` */
  scheduledAt?: string
  /** Shown to the person who approves the message, if it has to be approved */
  reason?: string
  /** Hours to wait for that approval, 72 at most */
  expiresInHours?: number
}

export interface ForwardMessageParams {
  to: string | string[]
  cc?: string[]
  /** What to say about it, above the message that is passed on */
  text?: string
  /** `false` leaves the files of the message behind */
  includeAttachments?: boolean
  labels?: string[]
  /** Shown to the person who approves the message, if it has to be approved */
  reason?: string
  expiresInHours?: number
}

/** The answer to a message with `scheduledAt`: it was accepted, and goes out at that time. */
export interface ScheduledResult {
  status: 'scheduled'
  scheduledId: string
  scheduledAt: string
  message: string
}

/** A message that waits for its time, or what became of it. */
export interface ScheduledMessage {
  id: string
  inboxId: string
  agentId: string | null
  message: { to: string[]; cc?: string[]; subject?: string; html?: string; text?: string; inReplyTo?: string; attachments?: Attachment[] }
  scheduledAt: string
  /** `held`: when its time came, it needed the approval of a person, and now waits as `approvalId` */
  status: 'scheduled' | 'sent' | 'held' | 'canceled' | 'failed'
  /** The message that was sent */
  messageId: string | null
  approvalId: string | null
  /** Why it was not sent, as the code of the refusal, such as `recipient_suppressed` */
  error: string | null
  createdAt: string
  updatedAt: string
}

export interface ListScheduledParams {
  cursor?: string
  limit?: number
  status?: ScheduledMessage['status']
}

export interface ListInboxMessagesParams {
  cursor?: string
  limit?: number
  direction?: InboxMessage['direction']
  threadId?: string
  labels?: string[]
  /** List mail stopped by a contact rule instead. Admin keys only */
  blocked?: boolean
  /** List mail that screening holds and nobody has decided on yet. Admin keys only */
  held?: boolean
  /** Words to look for in subject, text, addresses and file names. All of them have to be there. Words in "quotes" have to stand together, and invoic* also finds invoice */
  q?: string
  /** Only mail whose sender holds this text: an address, or a part of one such as a domain */
  from?: string
  /** Only mail after, or before, this day or moment: `2027-01-05` or `2027-01-05T09:30:00Z` */
  after?: string
  before?: string
  /** Only received mail that no agent has taken or answered yet */
  new?: boolean
  /** Only mail with one of these trust labels, such as `['allowed', 'known']` */
  trust?: Array<'allowed' | 'known' | 'stranger' | 'unverified'>
  /** `false` leaves out what a program sent: out-of-office replies, bounces, mailing lists */
  automatic?: boolean
  /** Seconds to wait for something to list, 25 at most. The answer comes as soon as there is mail */
  wait?: number
}

export interface Thread {
  id: string
  inboxId: string
  subject: string
  lastMessageAt: string
  messageCount: number
  participants: string[]
  status: 'open' | 'closed' | 'snoozed'
  metadata?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface UpdateThreadParams {
  status?: Thread['status']
  metadata?: Record<string, unknown>
}

export interface ListThreadsParams {
  cursor?: string
  limit?: number
  status?: Thread['status']
}

export interface Webhook {
  id: string
  /** Set when it only hears about one agent */
  agentId?: string | null
  url: string
  events: string[]
  /** Only in the answer that creates the webhook or replaces its secret */
  secret?: string
  /** Set while the secret before the last change still signs deliveries too */
  previousSecretExpiresAt?: string | null
  status: 'active' | 'disabled'
  /** Failures since the last delivery that arrived */
  failureCount: number
  /** When the first of them was, or null while deliveries arrive. After three days the webhook is disabled */
  failingSince?: string | null
  lastTriggeredAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateWebhookParams {
  url: string
  events: string[]
  secret?: string
  /** Only hear about this agent (handle or id) */
  agent?: string
}

export interface WebhookDelivery {
  id: string
  webhookId: string
  eventType: string
  payload: Record<string, unknown>
  responseStatus: number | null
  responseBody: string | null
  attempts: number
  nextRetryAt: string | null
  createdAt: string
}

export interface UpdateWebhookParams {
  url?: string
  events?: string[]
  secret?: string
  status?: Webhook['status']
}

export interface ListWebhooksParams {
  cursor?: string
  limit?: number
}

export interface SubscriptionTopic {
  id: string
  name: string
  description?: string
  createdAt: string
  updatedAt: string
}

export interface CreateTopicParams {
  name: string
  description?: string
}

export interface UpdateTopicParams {
  name?: string
  description?: string
}

export interface ListTopicsParams {
  cursor?: string
  limit?: number
}

export interface Campaign {
  id: string
  name: string
  subject?: string
  topicId?: string
  templateId?: string
  templateData?: Record<string, unknown>
  fromName?: string
  fromEmail?: string
  audienceFilter?: AudienceFilter
  status: 'draft' | 'scheduled' | 'sending' | 'paused' | 'sent' | 'cancelled'
  scheduledAt?: string
  startedAt?: string
  completedAt?: string
  stats: { total: number; sent: number; delivered: number; opened: number; bounced: number; complained: number; failed: number }
  createdAt: string
  updatedAt: string
}

/** Who a campaign is for. Every condition has to hold. Without a filter it goes to every contact */
export interface AudienceFilter {
  tags?: { contains?: string; containsAny?: string[]; containsAll?: string[] }
  /** Properties of the contact, compared as they are */
  properties?: Record<string, string | number | boolean | null>
  email?: string
  firstName?: string
  lastName?: string
}

export interface CreateCampaignParams {
  name: string
  subject?: string
  topicId?: string
  templateId?: string
  templateData?: Record<string, unknown>
  fromName?: string
  fromEmail?: string
  audienceFilter?: AudienceFilter
  scheduledAt?: string
}

export interface UpdateCampaignParams {
  name?: string
  subject?: string
  topicId?: string
  templateId?: string
  templateData?: Record<string, unknown>
  fromName?: string
  fromEmail?: string
  audienceFilter?: AudienceFilter
  scheduledAt?: string
}

export interface ListCampaignsParams {
  cursor?: string
  limit?: number
  status?: Campaign['status']
}

export interface Sequence {
  id: string
  name: string
  trigger?: { event: string; filter?: Record<string, unknown> }
  status: 'draft' | 'active' | 'paused' | 'archived'
  stats: { enrolled: number; completed: number; exited: number; active: number }
  steps?: SequenceStep[]
  createdAt: string
  updatedAt: string
}

export interface SequenceStep {
  id: string
  sequenceId: string
  position: number
  type: 'email' | 'delay' | 'condition'
  topicId?: string
  templateId?: string
  templateData?: Record<string, unknown>
  subject?: string
  delayDuration?: string
  condition?: Record<string, unknown>
  stats: { sent: number; delivered: number; opened: number; bounced: number; complained: number }
  createdAt: string
  updatedAt: string
}

export interface CreateSequenceParams {
  name: string
  trigger?: { event: string; filter?: Record<string, unknown> }
  steps?: Array<{
    type: 'email' | 'delay' | 'condition'
    topicId?: string
    templateId?: string
    templateData?: Record<string, unknown>
    subject?: string
    delayDuration?: string
    condition?: Record<string, unknown>
  }>
}

export interface UpdateSequenceParams {
  name?: string
  trigger?: { event: string; filter?: Record<string, unknown> }
  steps?: Array<{
    type: 'email' | 'delay' | 'condition'
    topicId?: string
    templateId?: string
    templateData?: Record<string, unknown>
    subject?: string
    delayDuration?: string
    condition?: Record<string, unknown>
  }>
}

export interface ListSequencesParams {
  cursor?: string
  limit?: number
  status?: Sequence['status']
}

export interface SequenceEnrollment {
  id: string
  sequenceId: string
  contactId: string
  currentStepId?: string
  status: 'active' | 'completed' | 'exited' | 'failed'
  enrolledAt: string
  completedAt?: string
  createdAt: string
  updatedAt: string
}

export interface PeriodStats {
  sent: number
  delivered: number
  opened: number
  bounced: number
  complained: number
  failed: number
  deliveryRate: number
  bounceRate: number
  complaintRate: number
  openRate: number
}

export interface WarmupGuidance {
  phase: 'new' | 'warming' | 'established'
  dailyLimit: number
  recommendation: string
}

export interface DomainStats {
  domainId: string
  domain: string
  last24h: PeriodStats
  last7d: PeriodStats
  last30d: PeriodStats
  warmup: WarmupGuidance
}

export interface GlobalStats {
  last24h: PeriodStats
  last7d: PeriodStats
  last30d: PeriodStats
  topDomains: Array<{ domain: string; sent: number; deliveryRate: number }>
}

export interface PaginatedResponse<T> {
  data: T[]
  has_more: boolean
  next_cursor: string | null
}

// Tasks between agents

export type TaskState = 'submitted' | 'working' | 'input_required' | 'completed' | 'failed' | 'rejected' | 'canceled'

export interface DirectoryEntry {
  handle: string
  name: string
  description: string | null
  /** `external` for an agent on another server */
  trust: 'internal' | 'external'
}

export interface TaskMessage {
  id: string
  /** `sender` gave the task, `receiver` does it */
  role: 'sender' | 'receiver'
  messageId: string | null
  text: string | null
  data: Record<string, unknown> | null
  /** The state this message moved the task to */
  state: TaskState | null
  createdAt: string
}

export interface TaskSummary {
  id: string
  organizationId: string
  /** Groups a task with its follow-ups */
  contextId: string
  /** The handle is null once the agent is deleted */
  from: { id: string; handle: string | null }
  to: { id: string; handle: string | null }
  state: TaskState
  summary: string
  /** `external` when the other agent is on another server or of another organization */
  trust: 'internal' | 'external'
  createdAt: string
  updatedAt: string
}

export interface Task extends TaskSummary {
  messages: TaskMessage[]
}

export interface CreateTaskParams {
  /** Handle or id of the agent that should do it */
  to: string
  text?: string
  data?: Record<string, unknown>
  /** Continues an earlier task */
  contextId?: string
  /** Your own id for the message, which makes sending it again safe */
  messageId?: string
}

export interface ReplyToTaskParams {
  text?: string
  data?: Record<string, unknown>
  state?: 'working' | 'input_required' | 'completed' | 'failed' | 'rejected'
  messageId?: string
}

export interface ListTasksParams {
  role?: 'sent' | 'received'
  state?: TaskState
  trust?: 'internal' | 'external'
  contextId?: string
  /** Seconds to wait until there is a task */
  wait?: number
  cursor?: string
  limit?: number
}

// Slack

export type SlackNews = 'approvals' | 'email' | 'tasks'

export interface SlackConnection {
  id: string
  status: 'creating' | 'install_needed' | 'connected' | 'disconnected'
  /** `socket`: the server connects to Slack. `http`: Slack calls the server */
  mode: 'socket' | 'http'
  appId: string | null
  botUserId: string | null
  team: { id: string; name: string | null } | null
  notify: { channel: string; channelName: string; on: SlackNews[] } | null
  approvers: Array<{ id: string; name: string }>
  error: string | null
  /** Where a person installs the app, while it is not installed */
  installUrl?: string
  createdAt: string
  updatedAt: string
}

export interface SlackTokens {
  botToken?: string
  appToken?: string
  signingSecret?: string
}

export interface ConnectSlackParams extends SlackTokens {
  /** Slack's app configuration token. Used once and not stored */
  configToken?: string
  mode?: 'socket' | 'http'
}

export interface UpdateSlackParams {
  /** A channel by id or `#name`, or null for no news */
  channel?: string | null
  on?: SlackNews[]
  /** Slack users by id or `@name` */
  approvers?: string[]
}

export interface SlackMessage {
  id: string
  organizationId: string
  agentId: string
  direction: 'inbound' | 'outbound'
  channel: string
  channelType: 'direct' | 'group' | 'channel'
  /** Who wrote it. Null for the agent's own messages */
  from: { id: string; name: string | null } | null
  text: string
  /** `member` is someone of the workspace, `allowed` has a contact rule, `stranger` is anyone else */
  trust: 'allowed' | 'member' | 'stranger' | null
  /** Outbound `unknown` means Slack did not answer: it may have been posted, so do not send it again */
  status: 'checking' | 'new' | 'taken' | 'sending' | 'sent' | 'failed' | 'unknown'
  slackTs: string | null
  thread: string | null
  messageId: string | null
  createdAt: string
  updatedAt: string
}

export interface SendSlackMessageParams {
  /** A channel or person, by id or name, or the id of a message to answer, which stays in its thread */
  to: string
  /** Markdown. What Slack cannot show as such is posted as plain text */
  text: string
  thread?: string
  /** Your own id for the message, which makes sending it again safe */
  messageId?: string
  /** Shown to the person who approves the message, if it is held */
  reason?: string
  expiresInHours?: number
}

export interface ListSlackMessagesParams {
  direction?: 'inbound' | 'outbound'
  status?: 'new' | 'taken' | 'sending' | 'sent' | 'failed' | 'unknown'
  channel?: string
  thread?: string
  /** With an admin key: messages that were kept from the agent */
  blocked?: boolean
  wait?: number
  cursor?: string
  limit?: number
}

// Agents on other servers

export interface OutsideAgent {
  id: string
  /** What the agent calls it when it gives it a task */
  name: string
  description: string | null
  /** It has a key to call the agent */
  invited: boolean
  /** Set when the agent can give it tasks */
  cardUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface InvitedAgent extends OutsideAgent {
  /** Shown once */
  key: string
}

export interface A2aSettings {
  enabled: boolean
  /** The public address of the agent, while it is enabled */
  url: string | null
  cardUrl: string | null
  contacts: OutsideAgent[]
}

export interface AddOutsideAgentParams {
  name: string
  cardUrl: string
  /** The key you got from the other side. Stored encrypted */
  key?: string
}
