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
  metadata: Record<string, unknown> | null
  createdAt: string
  updatedAt: string
}

export interface CreateOrganizationParams {
  name: string
  /** Your own id for it. Creating a second one with the same id fails with 409 */
  externalId?: string
  metadata?: Record<string, unknown>
}

export interface UpdateOrganizationParams {
  name?: string
  status?: 'active' | 'suspended'
  metadata?: Record<string, unknown>
}

export interface UpdateOrganizationSettingsParams {
  defaultDomain?: string | null
  fromEmail?: string | null
}

export interface ListOrganizationsParams {
  cursor?: string
  limit?: number
  externalId?: string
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
}

export interface UpdateAgentParams {
  handle?: string
  name?: string
  description?: string | null
  labels?: string[]
  metadata?: Record<string, unknown>
  status?: 'active' | 'paused'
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
  emailAddress?: string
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
    dmarcPolicy?: string
    spam?: string
    virus?: string
  }
  createdAt: string
}

export interface InboxMessageAttachment {
  filename: string
  contentType: string
  size: number
  url: string
}

export interface SendInboxMessageParams {
  to: string | string[]
  subject?: string
  html?: string
  text?: string
  inReplyTo?: string
  labels?: string[]
}

export interface ListInboxMessagesParams {
  cursor?: string
  limit?: number
  direction?: InboxMessage['direction']
  threadId?: string
  labels?: string[]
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
  url: string
  events: string[]
  secret?: string
  status: 'active' | 'disabled'
  failureCount: number
  lastTriggeredAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateWebhookParams {
  url: string
  events: string[]
  secret?: string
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
  audienceFilter?: Record<string, unknown>
  status: 'draft' | 'scheduled' | 'sending' | 'paused' | 'sent' | 'cancelled'
  scheduledAt?: string
  startedAt?: string
  completedAt?: string
  stats: { total: number; sent: number; delivered: number; opened: number; bounced: number; complained: number; failed: number }
  createdAt: string
  updatedAt: string
}

export interface CreateCampaignParams {
  name: string
  subject?: string
  topicId?: string
  templateId?: string
  templateData?: Record<string, unknown>
  fromName?: string
  fromEmail?: string
  audienceFilter?: Record<string, unknown>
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
  audienceFilter?: Record<string, unknown>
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
