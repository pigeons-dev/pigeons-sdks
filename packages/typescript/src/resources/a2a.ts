import type { HttpClient } from '../http.js'
import { path } from '../http.js'
import type { A2aSettings, AddOutsideAgentParams, InvitedAgent, OutsideAgent } from '../types.js'

/** The agents on other servers that one of ours works with, over the A2A protocol. Needs an admin key. */
export class AgentA2aResource {
  constructor(private readonly http: HttpClient) {}

  /** Whether the agent can be reached from other servers, its address there, and the outside agents it knows. */
  async get(agent: string): Promise<A2aSettings> {
    return this.http.get(path`/v1/agents/${agent}/a2a`)
  }

  /** Makes the agent reachable for outside agents that are invited. */
  async enable(agent: string): Promise<A2aSettings> {
    return this.http.patch(path`/v1/agents/${agent}/a2a`, { enabled: true })
  }

  async disable(agent: string): Promise<A2aSettings> {
    return this.http.patch(path`/v1/agents/${agent}/a2a`, { enabled: false })
  }

  /** Lets an outside agent give this one tasks. The key is shown once: pass it on with the address of the card. */
  async invite(agent: string, name: string): Promise<InvitedAgent> {
    return this.http.post(path`/v1/agents/${agent}/a2a/contacts`, { name, invite: true })
  }

  /** Lets this agent give tasks to an outside agent, by the name you choose. */
  async add(agent: string, params: AddOutsideAgentParams): Promise<OutsideAgent> {
    return this.http.post(path`/v1/agents/${agent}/a2a/contacts`, params)
  }

  /** A new key for an invited agent. The old one stops working at once. */
  async renewKey(agent: string, name: string): Promise<InvitedAgent> {
    return this.http.post(path`/v1/agents/${agent}/a2a/contacts/${name}/key`, {})
  }

  /** Ends the contact in both directions, and cancels the tasks that are open. */
  async remove(agent: string, name: string): Promise<{ id: string; deleted: boolean }> {
    return this.http.delete(path`/v1/agents/${agent}/a2a/contacts/${name}`)
  }
}
